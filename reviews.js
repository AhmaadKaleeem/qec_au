// Shows the reviews from the server and sends a new one.
import { departmentError, isNewDepartment, setAddedDepartments } from './department-box.js';
import { orderReviews } from './review-order.js';

const REVIEWS_URL = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/reviews';
const REVIEW_KEY = 'qecReview';
const REFRESH_MS = 30000;
const RETRY_MS = 5000;
const REQUEST_TIMEOUT_MS = 10000;
const LATEST_SHOWN = 6;
const STEP_MS = 2000;
const LONG_REVIEW_CHARS = 90;
const MOVE_MS = 600;
// One step of the list, with its move.
const QUEUE_STEP_MS = 4000;
const QUEUE_MOVE_MS = 1100;
const SWIPE_PX = 40;
const DRAG_PX = 6;
// Spaces do not count.
const MIN_NAME_CHARS = 2;
const MAX_NAME_CHARS = 100;
const MIN_REVIEW_CHARS = 5;

const section = document.getElementById('reviews');
const list = document.getElementById('reviewList');
const latestWindow = list.parentElement;
const pageReviews = document.getElementById('pageReviews');
// These came by message, so the server does not have them. They go after the reviews from the server.
const pageItems = [...pageReviews.children];
const listStatus = document.getElementById('reviewListStatus');
const showAll = document.getElementById('showAllReviews');
const form = document.getElementById('write-review');
const nameInput = document.getElementById('reviewName');
const textInput = document.getElementById('reviewText');
const departmentInput = document.getElementById('reviewDepartment');
const classInput = document.getElementById('reviewClass');
const emailInput = document.getElementById('reviewEmail');
const usedField = document.getElementById('reviewUsed');
const strip = document.getElementById('reviewStrip');
const track = document.getElementById('stripTrack');
const reviewCount = document.getElementById('reviewCount');
const formStatus = document.getElementById('reviewStatus');
const submitButton = form.querySelector('[type="submit"]');

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let reviews = [];
let postedCount = 0;
let isExpanded = false;
let isInView = false;
let isQueueMoving = false;
let latestItems = [];
let queueTimer;
let refreshTimer;
let retryTimer;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let isStripInView = false;
let isMoving = false;
let stepTimer;
let isStripOrdered = false;
const stripItems = new Map();

function sourceText(used, isFinished) {
  return isFinished ? `Through a live ${used} run` : `Through the ${used}`;
}

function textSpan(className, text) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

function fillAuthor(author, name, details, source) {
  const person = document.createElement('span');
  person.className = 'person';
  person.append(textSpan('name', name), details);
  author.className = 'author';
  author.append(person, textSpan('source', source));
}

function placeText({ department, class: className }) {
  return className ? `${department}, ${className}` : department;
}

function reviewItem({ name, text, used, finished, date, reply, ...place }) {
  const item = document.createElement('li');
  const quote = document.createElement('p');
  quote.textContent = text;
  const author = document.createElement('p');
  fillAuthor(author, name, `${placeText(place)}, ${dateFormat.format(new Date(date))}`, sourceText(used, finished));
  item.append(quote, author);
  if (reply) {
    const answer = document.createElement('p');
    answer.className = 'reply';
    answer.append(textSpan('name', 'Ahmad replied'), reply);
    item.append(answer);
  }
  return item;
}

function stripItem({ name, text, used, finished, ...place }) {
  const item = document.createElement('li');
  const quote = document.createElement('blockquote');
  quote.classList.toggle('long', text.length > LONG_REVIEW_CHARS);
  const paragraph = document.createElement('p');
  paragraph.textContent = `“${text}”`;
  quote.append(paragraph);
  const author = document.createElement('p');
  fillAuthor(author, name, placeText(place), sourceText(used, finished));
  item.append(quote, author);
  return item;
}

// The reviews that came by message are in the page. Mix them with the reviews from the server.
function orderStrip() {
  const fromPage = [...track.children].map((item) => ({ item, text: item.querySelector('blockquote').textContent }));
  const fromServer = reviews.map((review) => ({ item: stripItems.get(JSON.stringify(review)), text: review.text }));
  track.replaceChildren(...orderReviews([...fromPage, ...fromServer], fromServer[0]).map(({ item }) => item));
}

// A review that arrives after the first load slides in as the first one.
async function renderStrip() {
  await Promise.all(track.getAnimations().map((animation) => animation.finished));
  const latest = new Map(reviews.map((review) => [JSON.stringify(review), review]));
  for (const [key, item] of stripItems) {
    if (!latest.has(key)) {
      item.remove();
      stripItems.delete(key);
    }
  }
  const added = [];
  for (const [key, review] of latest) {
    if (!stripItems.has(key)) {
      const item = stripItem(review);
      stripItems.set(key, item);
      added.push(item);
    }
  }
  if (!isStripOrdered) {
    isStripOrdered = true;
    orderStrip();
  } else if (added.length) {
    track.append(...added.reverse());
    moveStrip(false);
  }
  // The reviews that came by message are only in the page. The server counts all the others.
  const fromPage = track.children.length - stripItems.size;
  reviewCount.textContent = `${fromPage + postedCount} reviews so far`;
}

// The reviews go in a row on a laptop and in a column on a phone, so measure both directions.
async function moveStrip(isForward) {
  if (isMoving) {
    return;
  }
  isMoving = true;
  const [first, second] = track.children;
  const from = first.getBoundingClientRect();
  const to = second.getBoundingClientRect();
  const away = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
  const options = { duration: reducedMotion.matches ? 0 : MOVE_MS, easing: 'cubic-bezier(.22, 1, .36, 1)' };
  if (isForward) {
    await track.animate({ transform: ['none', away] }, options).finished;
    track.append(first);
  } else {
    track.prepend(track.lastElementChild);
    await track.animate({ transform: [away, 'none'] }, options).finished;
  }
  isMoving = false;
}

function updateStepTimer() {
  clearInterval(stepTimer);
  if (!reducedMotion.matches && isStripInView && !document.hidden) {
    stepTimer = setInterval(() => moveStrip(true), STEP_MS);
  }
}

function render() {
  list.getAnimations().forEach((animation) => animation.cancel());
  list.replaceChildren(...reviews.map(reviewItem), ...pageItems);
  latestItems = [...list.children].slice(0, LATEST_SHOWN);
  pageReviews.hidden = true;
  listStatus.textContent = '';
  fitQueue();
}

// The window keeps one height, so the page below never moves: the height of the six latest reviews.
// Next to the form it stops where the form stops, so neither side has an empty space.
function fitQueue() {
  const items = [...list.children];
  const isQueue = !isExpanded && items.length > LATEST_SHOWN;
  latestWindow.classList.toggle('moving', isQueue);
  showAll.hidden = items.length <= LATEST_SHOWN;
  showAll.textContent = isExpanded ? 'Hide all reviews' : 'Show all reviews';
  showAll.ariaExpanded = String(isExpanded);
  const frame = latestWindow.offsetHeight - latestWindow.clientHeight;
  const sixLatest = latestItems.reduce((sum, item) => sum + item.offsetHeight, 0);
  // Above the reviews, as on a phone, the form gives a negative number.
  const besideForm = submitButton.offsetTop + submitButton.offsetHeight - latestWindow.offsetTop
    - frame - showAll.offsetHeight - parseFloat(getComputedStyle(showAll).marginTop);
  const height = besideForm > 0 ? Math.min(sixLatest, besideForm) : sixLatest;
  latestWindow.style.height = isQueue ? `${height + frame}px` : '';
  // A link in a review that is out of view must not get the focus.
  let top = 0;
  const tops = items.map((item) => (top += item.offsetHeight) - item.offsetHeight);
  items.forEach((item, index) => { item.inert = isQueue && tops[index] >= height; });
}

// The first review goes into the tunnel at the top, and the next one comes in at the bottom.
async function moveQueue() {
  if (isQueueMoving) {
    return;
  }
  isQueueMoving = true;
  const first = list.firstElementChild;
  const options = { duration: reducedMotion.matches ? 0 : QUEUE_MOVE_MS, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' };
  const animations = [
    list.animate({ transform: ['none', `translateY(${-first.offsetHeight}px)`] }, options),
    first.animate({ transform: ['none', 'scale(.9)'], opacity: [1, 0] }, options)
  ];
  // A new list from the server cancels the move.
  const isDone = await Promise.all(animations.map((animation) => animation.finished)).then(() => true, () => false);
  if (isDone && !isExpanded) {
    list.append(first);
    fitQueue();
  }
  animations.forEach((animation) => animation.cancel());
  isQueueMoving = false;
}

function updateQueueTimer() {
  clearInterval(queueTimer);
  if (!reducedMotion.matches && !isExpanded && isInView && !document.hidden) {
    queueTimer = setInterval(() => {
      // A link with the keyboard focus must not move away.
      if (list.children.length > LATEST_SHOWN && !latestWindow.querySelector(':focus-visible')) {
        moveQueue();
      }
    }, QUEUE_STEP_MS);
  }
}

async function loadReviews() {
  try {
    const response = await fetch(REVIEWS_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) {
      throw new Error(`Status ${response.status}`);
    }
    const { reviews: latest, posted, departments = [] } = await response.json();
    setAddedDepartments(departments);
    // The same reviews keep their place in the queue. A new one starts it again from the top.
    const isChanged = JSON.stringify(latest) !== JSON.stringify(reviews);
    reviews = latest;
    postedCount = posted;
    if (isChanged) {
      render();
    }
    renderStrip();
  } catch {
    // Keep the reviews that are on the page. Without reviews, do not wait for the next refresh.
    if (!reviews.length) {
      listStatus.textContent = 'The reviews did not load. The page tries again every 5 seconds.';
      clearTimeout(retryTimer);
      retryTimer = setTimeout(updateRefresh, RETRY_MS);
    }
  }
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(REVIEW_KEY)) || {};
  } catch {
    return {};
  }
}

function save(review) {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify(review));
  } catch {
    // Without storage, a second post makes a second review.
  }
}

function showError(input, message) {
  const error = document.getElementById(`${input.id}Error`);
  error.textContent = message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function nameError() {
  const name = nameInput.value.replace(/[\s\p{C}]/gu, '');
  const isValid = /^(?=.*\p{L})[\p{L}\p{M}\p{P}\p{S}]+$/u.test(name) && name.length >= MIN_NAME_CHARS && name.length <= MAX_NAME_CHARS;
  return isValid ? '' : `Enter your name in ${MIN_NAME_CHARS} to ${MAX_NAME_CHARS} letters or symbols, without numbers.`;
}

function textError() {
  return textInput.value.trim().length >= MIN_REVIEW_CHARS ? '' : `Write ${MIN_REVIEW_CHARS} characters or more.`;
}

function emailError() {
  return emailInput.validity.typeMismatch ? 'Check your email address, or leave it empty.' : '';
}

function usedError() {
  return form.elements.used.value ? '' : 'Choose the bookmark or the extension.';
}

function useSaved({ name, department, class: className, used }) {
  if (used) {
    form.elements.used.value = used;
  }
  if (name) {
    nameInput.value = name;
    departmentInput.value = department || '';
    classInput.value = className || '';
  }
}

function focusField(field) {
  (field === usedField ? field.querySelector('input') : field).focus();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(nameInput, nameError());
  showError(departmentInput, departmentError());
  showError(classInput, '');
  showError(usedField, usedError());
  showError(textInput, textError());
  showError(emailInput, emailError());
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    focusField(invalid);
    return;
  }

  const id = readSaved().id || crypto.randomUUID();
  // If the answer is lost, the next try must use the same ID.
  save({ ...readSaved(), id });
  submitButton.disabled = true;
  formStatus.textContent = 'Posting your review.';
  try {
    // A plain text body needs no extra CORS request.
    const response = await fetch(REVIEWS_URL, {
      method: 'POST',
      body: JSON.stringify({
        id,
        run: readSaved().run,
        name: nameInput.value,
        department: departmentInput.value,
        addDepartment: isNewDepartment(),
        class: classInput.value,
        text: textInput.value,
        email: emailInput.value,
        used: form.elements.used.value
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const result = await response.json();
    if (response.ok) {
      save({ id, ...result });
      useSaved(result);
      textInput.value = '';
      formStatus.textContent = result.finished
        ? `Your review is on the page with the label “${sourceText(form.elements.used.value, true)}”. Thank you.`
        : 'Your review is on the page. Thank you.';
      await loadReviews();
    } else {
      formStatus.textContent = result.field ? '' : result.error;
      if (result.field) {
        const input = { name: nameInput, department: departmentInput, class: classInput, used: usedField, text: textInput, email: emailInput }[result.field];
        showError(input, result.error);
        focusField(input);
      }
    }
  } catch {
    formStatus.textContent = 'Your review was not posted. Check your connection, then try again. Your text is still here.';
  } finally {
    submitButton.disabled = false;
  }
});

for (const [input, findError] of [[nameInput, nameError], [departmentInput, departmentError], [textInput, textError], [emailInput, emailError]]) {
  input.addEventListener('blur', () => {
    if (input.value) {
      showError(input, findError());
    }
  });
}

usedField.addEventListener('change', () => showError(usedField, ''));
departmentInput.addEventListener('change', () => showError(departmentInput, departmentError()));

document.getElementById('previousReview').addEventListener('click', () => {
  moveStrip(false);
  updateStepTimer();
});
document.getElementById('nextReview').addEventListener('click', () => {
  moveStrip(true);
  updateStepTimer();
});

const sizes = new ResizeObserver(() => {
  if (!isQueueMoving) {
    fitQueue();
  }
});
sizes.observe(list);
sizes.observe(form);

let touchStart;
track.addEventListener('touchstart', ({ touches: [touch] }) => {
  touchStart = touch.clientX;
}, { passive: true });
track.addEventListener('touchend', ({ changedTouches: [touch] }) => {
  const distance = touch.clientX - touchStart;
  if (Math.abs(distance) > SWIPE_PX) {
    moveStrip(distance < 0);
    updateStepTimer();
  }
});

// The browser's own jump can stop at the wrong place while the fonts load.
document.getElementById('writeYours').addEventListener('click', async (event) => {
  event.preventDefault();
  nameInput.focus({ preventScroll: true });
  await document.fonts.ready;
  form.scrollIntoView();
});

// The hide button stays over the long list, so a person can drag it away from the text.
let drag = null;
let place = { x: 0, y: 0 };
let wasDragged = false;

function placeButton(x, y) {
  place = { x, y };
  showAll.style.translate = `${x}px ${y}px`;
}

showAll.addEventListener('pointerdown', (event) => {
  wasDragged = false;
  if (isExpanded && event.button === 0) {
    drag = { x: event.clientX, y: event.clientY, place, box: showAll.getBoundingClientRect() };
    showAll.setPointerCapture(event.pointerId);
  }
});
showAll.addEventListener('pointermove', (event) => {
  if (!drag) {
    return;
  }
  const x = event.clientX - drag.x;
  const y = event.clientY - drag.y;
  // A small move is a shaky click.
  wasDragged ||= Math.hypot(x, y) > DRAG_PX;
  if (wasDragged) {
    // Keep the full button on the screen.
    const { left, right, top, bottom } = drag.box;
    placeButton(
      drag.place.x + Math.max(-left, Math.min(x, document.documentElement.clientWidth - right)),
      drag.place.y + Math.max(-top, Math.min(y, innerHeight - bottom))
    );
  }
});
showAll.addEventListener('lostpointercapture', () => { drag = null; });
addEventListener('resize', () => placeButton(0, 0));

function toggleAll() {
  placeButton(0, 0);
  isExpanded = !isExpanded;
  render();
  updateQueueTimer();
  if (!isExpanded) {
    // The page is much shorter now, so go back to the start of the list.
    document.querySelector('.latest-head').scrollIntoView({ block: 'start' });
  }
}

// A browser can drop the click of a tap that comes soon after a drag, so use the end of the touch.
showAll.addEventListener('touchend', (event) => {
  if (isExpanded) {
    event.preventDefault();
    if (!wasDragged) {
      toggleAll();
    }
  }
});
showAll.addEventListener('click', (event) => {
  // The end of a drag is not a click. A click from the keyboard has no detail.
  if (!wasDragged || !event.detail) {
    toggleAll();
  }
});

// Ask the server only while a person can see the reviews.
function updateRefresh() {
  clearInterval(refreshTimer);
  if ((isInView || isStripInView) && !document.hidden) {
    loadReviews();
    refreshTimer = setInterval(loadReviews, REFRESH_MS);
  }
}
new IntersectionObserver(([entry]) => {
  isInView = entry.isIntersecting;
  updateRefresh();
  updateQueueTimer();
}, { rootMargin: '300px' }).observe(section);
new IntersectionObserver(([entry]) => {
  isStripInView = entry.isIntersecting;
  updateRefresh();
  updateStepTimer();
}).observe(strip);
document.addEventListener('visibilitychange', () => {
  updateRefresh();
  updateStepTimer();
  updateQueueTimer();
});

useSaved(readSaved());
const address = new URL(location.href);
const usedNow = address.searchParams.get('used');
const runCode = address.searchParams.get('run');
if (runCode) {
  save({ ...readSaved(), run: runCode });
  // The code works one time, so keep it out of an address that a person can share.
  address.searchParams.delete('run');
  history.replaceState(null, '', address);
}
if (['bookmark', 'extension'].includes(usedNow)) {
  form.elements.used.value = usedNow;
}
// The link after a finished run opens the form, ready to type.
// The browser moves the focus to the target of the address, so make the name box the target.
if (location.hash === '#write-review') {
  addEventListener('load', () => location.replace('#reviewName'));
}
