// Shows the reviews from the server and sends a new one.
const REVIEWS_URL = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/reviews';
const REVIEW_KEY = 'qecReview';
const REFRESH_MS = 30000;
const REQUEST_TIMEOUT_MS = 10000;
const FIRST_SHOWN = 6;
const MIN_REVIEW_CHARS = 10;

const section = document.getElementById('reviews');
const list = document.getElementById('reviewList');
const listStatus = document.getElementById('reviewListStatus');
const showAll = document.getElementById('showAllReviews');
const form = document.getElementById('write-review');
const nameInput = document.getElementById('reviewName');
const textInput = document.getElementById('reviewText');
const formStatus = document.getElementById('reviewStatus');
const submitButton = form.querySelector('button');

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let reviews = [];
let isExpanded = false;
let refreshTimer;

function reviewItem({ name, text, date }) {
  const item = document.createElement('li');
  const quote = document.createElement('p');
  quote.textContent = text;
  const author = document.createElement('p');
  author.className = 'author';
  author.textContent = `${name}, ${dateFormat.format(new Date(date))}`;
  item.append(quote, author);
  return item;
}

function render() {
  list.replaceChildren(...reviews.slice(0, isExpanded ? reviews.length : FIRST_SHOWN).map(reviewItem));
  listStatus.textContent = reviews.length ? '' : 'No reviews here yet. Yours can be the first.';
  showAll.hidden = isExpanded || reviews.length <= FIRST_SHOWN;
}

async function loadReviews() {
  try {
    const response = await fetch(REVIEWS_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) {
      throw new Error(`Status ${response.status}`);
    }
    ({ reviews } = await response.json());
    render();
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

function useSaved({ name, text }) {
  if (name && text) {
    nameInput.value = name;
    textInput.value = text;
    submitButton.textContent = 'Update your review';
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(nameInput, nameError());
  showError(textInput, textError());
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.focus();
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
      body: JSON.stringify({ id, name: nameInput.value, text: textInput.value }),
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
        const input = result.field === 'name' ? nameInput : textInput;
        showError(input, result.error);
        input.focus();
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

showAll.addEventListener('click', () => {
  isExpanded = true;
  render();
});

// Ask the server only while a person can see the reviews.
let isInView = false;
function updateRefresh() {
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
// The link after a finished run opens the form, ready to type.
// The browser moves the focus to the form itself, so wait until the page is loaded.
if (location.hash === '#write-review') {
  addEventListener('load', () => setTimeout(() => nameInput.focus()));
}
