// Puts the best reviews first in the strip. It moves reviews and never hides one.
const BEST_COUNT = 4;
const MIN_DETAIL_CHARS = 30;

const RESULT = /\b(eas(y|ier|ily)|fast(er)?|quick(ly)?|sav(e|ed|es|ing)|time|minutes?)\b/i;
const PRAISE = /\b(best|great|thank(s|ful)?|love(d|ly)?|amazing|fantastic|nice|good|helpful|useful|skills?)/i;
const COMPLAINT = /\b(not|no|never|nahi|bad|worst|waste|useless|bekaa?r|bakwas|hate|slow|fail(s|ed)?|broken|fake|scam|\w+n['’]t)\b/i;
const NOISE = /(.)\1{3}/i;

// shortcut: word matching misses jokes and sarcasm, use a person's choice if a bad one gets in the first four.
export function scoreReview(text) {
  let score = 0;
  if (RESULT.test(text)) {
    score += 3;
  }
  if (/\d/.test(text)) {
    score += 2;
  }
  if (PRAISE.test(text)) {
    score += 1;
  }
  if (text.length >= MIN_DETAIL_CHARS) {
    score += 1;
  }
  if (NOISE.test(text)) {
    score -= 1;
  }
  if (COMPLAINT.test(text)) {
    score -= 10;
  }
  return score;
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// The best reviews, then the newest one, then the others in a new order on each visit.
export function orderReviews(reviews, newest) {
  const best = [...reviews].sort((a, b) => scoreReview(b.text) - scoreReview(a.text)).slice(0, BEST_COUNT);
  const next = reviews.filter((review) => review === newest && !best.includes(review));
  const others = reviews.filter((review) => !best.includes(review) && !next.includes(review));
  return [...best, ...next, ...shuffle(others)];
}
