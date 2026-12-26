// Shows the reviews from the server and sends a new one.
const REVIEWS_URL = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/reviews';
const REVIEW_KEY = 'qecReview';
const REFRESH_MS = 30000;
const REQUEST_TIMEOUT_MS = 10000;
const FIRST_SHOWN = 6;
const MAX_SLIDES = 8;
const SLIDE_MS = 7000;
const LONG_REVIEW_CHARS = 120;
const MIN_REVIEW_CHARS = 10;

const section = document.getElementById('reviews');
const list = document.getElementById('reviewList');
const listStatus = document.getElementById('reviewListStatus');
const showAll = document.getElementById('showAllReviews');
const form = document.getElementById('write-review');
const nameInput = document.getElementById('reviewName');
const textInput = document.getElementById('reviewText');
const usedField = document.getElementById('reviewUsed');
const slides = document.getElementById('reviewSlides');
const slideControls = document.getElementById('slideControls');
const slideCount = document.getElementById('slideCount');
const pauseButton = document.getElementById('pauseReviews');
const formStatus = document.getElementById('reviewStatus');
const submitButton = form.querySelector('button');
// The first review came by message, so it is in the page and not on the server.
const firstSlide = slides.firstElementChild;

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let reviews = [];
let isExpanded = false;
let isInView = false;
let refreshTimer;
let slideIndex = 0;
let slideTimer;
let isPaused = matchMedia('(prefers-reduced-motion: reduce)').matches;

function reviewItem({ name, text, used, date }) {
  const item = document.createElement('li');
  const quote = document.createElement('p');
  quote.textContent = text;
  const author = document.createElement('p');
  author.className = 'author';
  author.textContent = `${name}, used the ${used}, ${dateFormat.format(new Date(date))}`;
  item.append(quote, author);
  return item;
}

function reviewSlide({ name, text, used }) {
  const slide = document.createElement('figure');
  const quote = document.createElement('blockquote');
  const paragraph = document.createElement('p');
  paragraph.textContent = `“${text}”`;
  quote.classList.toggle('long', text.length > LONG_REVIEW_CHARS);
  quote.append(paragraph);
  const author = document.createElement('figcaption');
  author.textContent = `${name}, who used the ${used}`;
  slide.append(quote, author);
  return slide;
}

function showSlide(index) {
  const all = [...slides.children];
  slideIndex = (index + all.length) % all.length;
  all.forEach((slide, i) => {
    slide.classList.toggle('before', i < slideIndex);
    slide.classList.toggle('after', i > slideIndex);
    slide.inert = i !== slideIndex;
  });
  slideCount.textContent = `${slideIndex + 1} of ${all.length}`;
}

function updateSlideTimer() {
  clearInterval(slideTimer);
  pauseButton.textContent = isPaused ? 'Play' : 'Pause';
  const isBusy = slides.matches(':hover') || slideControls.matches(':hover');
  if (!isPaused && !isBusy && isInView && !document.hidden && slides.children.length > 1) {
    slideTimer = setInterval(() => showSlide(slideIndex + 1), SLIDE_MS);
  }
}

function renderSlides() {
  slides.replaceChildren(...reviews.slice(0, MAX_SLIDES).map(reviewSlide), firstSlide);
  slideControls.hidden = !reviews.length;
  showSlide(0);
  updateSlideTimer();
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
    const { reviews: latest } = await response.json();
    const isNew = JSON.stringify(latest) !== JSON.stringify(reviews);
    reviews = latest;
    render();
    // An unchanged list must not send the slides back to the start.
    if (isNew) {
      renderSlides();
    }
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
  return /^\p{L}[\p{L}\p{M} .'’-]+$/u.test(nameInput.value.trim()) ? '' : 'Enter your name in 2 to 40 letters.';
}

function textError() {
  return textInput.value.trim().length >= MIN_REVIEW_CHARS ? '' : `Write ${MIN_REVIEW_CHARS} characters or more.`;
}

function usedError() {
  return form.elements.used.value ? '' : 'Choose the bookmark or the extension.';
}

function useSaved({ name, text, used }) {
  if (used) {
    form.elements.used.value = used;
  }
  if (name && text) {
    nameInput.value = name;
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
      body: JSON.stringify({ id, name: nameInput.value, text: textInput.value, used: form.elements.used.value }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const result = await response.json();
    if (response.ok) {
      save({ id, ...result });
      useSaved(result);
      formStatus.textContent = 'Your review is on the page. Thank you.';
      await loadReviews();
    } else {
      formStatus.textContent = result.field ? '' : result.error;
      if (result.field) {
        const input = { name: nameInput, used: usedField, text: textInput }[result.field];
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

for (const [input, findError] of [[nameInput, nameError], [textInput, textError]]) {
  input.addEventListener('blur', () => {
    if (input.value) {
      showError(input, findError());
    }
  });
}

usedField.addEventListener('change', () => showError(usedField, ''));

document.getElementById('previousReview').addEventListener('click', () => {
  showSlide(slideIndex - 1);
  updateSlideTimer();
});
document.getElementById('nextReview').addEventListener('click', () => {
  showSlide(slideIndex + 1);
  updateSlideTimer();
});
pauseButton.addEventListener('click', () => {
  isPaused = !isPaused;
  updateSlideTimer();
});
for (const part of [slides, slideControls]) {
  part.addEventListener('mouseenter', updateSlideTimer);
  part.addEventListener('mouseleave', updateSlideTimer);
}

showAll.addEventListener('click', () => {
  isExpanded = true;
  render();
});

// Ask the server only while a person can see the reviews.
function updateRefresh() {
  updateSlideTimer();
  clearInterval(refreshTimer);
  if (isInView && !document.hidden) {
    loadReviews();
    refreshTimer = setInterval(loadReviews, REFRESH_MS);
  }
}
new IntersectionObserver(([entry]) => {
  isInView = entry.isIntersecting;
  updateRefresh();
}, { rootMargin: '300px' }).observe(section);
document.addEventListener('visibilitychange', updateRefresh);

useSaved(readSaved());
const usedNow = new URLSearchParams(location.search).get('used');
if (['bookmark', 'extension'].includes(usedNow)) {
  form.elements.used.value = usedNow;
}
// The link after a finished run opens the form, ready to type.
// The browser moves the focus to the target of the address, so make the name box the target.
if (location.hash === '#write-review') {
  addEventListener('load', () => location.replace('#reviewName'));
}
