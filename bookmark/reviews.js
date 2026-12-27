// Shows the reviews from the server and sends a new one.
import { orderReviews } from './review-order.js';

const REVIEWS_URL = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/reviews';
const REVIEW_KEY = 'qecReview';
const REFRESH_MS = 30000;
const REQUEST_TIMEOUT_MS = 10000;
const FIRST_SHOWN = 6;
const STEP_MS = 2000;
const LONG_REVIEW_CHARS = 90;
const MOVE_MS = 600;
const SWIPE_PX = 40;
// Spaces do not count.
const MIN_NAME_CHARS = 2;
const MAX_NAME_CHARS = 100;
const MIN_REVIEW_CHARS = 10;

const section = document.getElementById('reviews');
const list = document.getElementById('reviewList');
const listStatus = document.getElementById('reviewListStatus');
const showAll = document.getElementById('showAllReviews');
const form = document.getElementById('write-review');
const nameInput = document.getElementById('reviewName');
const textInput = document.getElementById('reviewText');
const departmentInput = document.getElementById('reviewDepartment');
const usedField = document.getElementById('reviewUsed');
const strip = document.getElementById('reviewStrip');
const track = document.getElementById('stripTrack');
const pauseButton = document.getElementById('pauseReviews');
const reviewCount = document.getElementById('reviewCount');
const formStatus = document.getElementById('reviewStatus');
const submitButton = form.querySelector('button');

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let reviews = [];
let postedCount = 0;
let isExpanded = false;
let isInView = false;
let refreshTimer;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let isPaused = reducedMotion.matches;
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

function reviewItem({ name, department, text, used, finished, date }) {
  const item = document.createElement('li');
  const quote = document.createElement('p');
  quote.textContent = text;
  const author = document.createElement('p');
  fillAuthor(author, name, `${department}, ${dateFormat.format(new Date(date))}`, sourceText(used, finished));
  item.append(quote, author);
  return item;
}

function stripItem({ name, department, text, used, finished }) {
  const item = document.createElement('li');
  const quote = document.createElement('blockquote');
  quote.classList.toggle('long', text.length > LONG_REVIEW_CHARS);
  const paragraph = document.createElement('p');
  paragraph.textContent = `“${text}”`;
  quote.append(paragraph);
  const author = document.createElement('p');
  fillAuthor(author, name, department, sourceText(used, finished));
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
  pauseButton.textContent = isPaused ? 'Play' : 'Pause';
  if (!isPaused && isStripInView && !document.hidden) {
    stepTimer = setInterval(() => moveStrip(true), STEP_MS);
  }
}

function render() {
  list.replaceChildren(...reviews.slice(0, isExpanded ? reviews.length : FIRST_SHOWN).map(reviewItem));
  listStatus.textContent = '';
  showAll.hidden = isExpanded || reviews.length <= FIRST_SHOWN;
}

async function loadReviews() {
  try {
    const response = await fetch(REVIEWS_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) {
      throw new Error(`Status ${response.status}`);
    }
    const { reviews: latest, posted } = await response.json();
    reviews = latest;
    postedCount = posted;
    render();
    renderStrip();
  } catch {
    // Keep the reviews that are on the page. The next refresh tries again.
    if (!reviews.length) {
      listStatus.textContent = 'The reviews did not load. The page tries again every 30 seconds.';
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

function departmentError() {
  return departmentInput.value.trim().length >= 2 ? '' : 'Enter your department in 2 to 50 letters.';
}

function textError() {
  return textInput.value.trim().length >= MIN_REVIEW_CHARS ? '' : `Write ${MIN_REVIEW_CHARS} characters or more.`;
}

function usedError() {
  return form.elements.used.value ? '' : 'Choose the bookmark or the extension.';
}

function useSaved({ name, department, text, used }) {
  if (used) {
    form.elements.used.value = used;
  }
  if (name && text) {
    nameInput.value = name;
    departmentInput.value = department || '';
    textInput.value = text;
    submitButton.textContent = 'Update your review';
  }
}

function focusField(field) {
  (field === usedField ? field.querySelector('input') : field).focus();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(nameInput, nameError());
  showError(departmentInput, departmentError());
  showError(usedField, usedError());
  showError(textInput, textError());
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
        text: textInput.value,
        used: form.elements.used.value
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const result = await response.json();
    if (response.ok) {
      save({ id, ...result });
      useSaved(result);
      formStatus.textContent = result.finished
        ? `Your review is on the page with the label “${sourceText(form.elements.used.value, true)}”. Thank you.`
        : 'Your review is on the page. Thank you.';
      await loadReviews();
    } else {
      formStatus.textContent = result.field ? '' : result.error;
      if (result.field) {
        const input = { name: nameInput, department: departmentInput, used: usedField, text: textInput }[result.field];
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

for (const [input, findError] of [[nameInput, nameError], [departmentInput, departmentError], [textInput, textError]]) {
  input.addEventListener('blur', () => {
    if (input.value) {
      showError(input, findError());
    }
  });
}

usedField.addEventListener('change', () => showError(usedField, ''));

document.getElementById('previousReview').addEventListener('click', () => {
  moveStrip(false);
  updateStepTimer();
});
document.getElementById('nextReview').addEventListener('click', () => {
  moveStrip(true);
  updateStepTimer();
});
pauseButton.addEventListener('click', () => {
  isPaused = !isPaused;
  updateStepTimer();
});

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

showAll.addEventListener('click', () => {
  isExpanded = true;
  render();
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
}, { rootMargin: '300px' }).observe(section);
new IntersectionObserver(([entry]) => {
  isStripInView = entry.isIntersecting;
  updateRefresh();
  updateStepTimer();
}).observe(strip);
document.addEventListener('visibilitychange', () => {
  updateRefresh();
  updateStepTimer();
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
