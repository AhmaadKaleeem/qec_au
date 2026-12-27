// Run: node --test tests/review-order.test.js
const test = require('node:test');
const assert = require('node:assert');

const TEXTS = [
  'It honestly made filling out the form so easy it was actually done in under 2 minutes',
  'really saved my time and taught me a new way of thinking',
  'great thanks god work has become easier',
  'besttttt, made this annoying process so easy',
  'Nailed Man!!',
  'PEAKKKKKKKK',
  'It is not easy and it did not save time, 30 minutes wasted'
];

test('reviews that name a result come first, and none is lost', async () => {
  const { orderReviews } = await import('../bookmark/review-order.js');
  const reviews = TEXTS.map((text) => ({ text })).reverse();
  const newest = reviews.find(({ text }) => text === 'Nailed Man!!');
  const texts = orderReviews(reviews, newest).map(({ text }) => text);
  assert.deepStrictEqual(texts.slice(0, 4).sort(), TEXTS.slice(0, 4).sort());
  assert.strictEqual(texts[0], TEXTS[0]);
  assert.strictEqual(texts[4], newest.text);
  assert.deepStrictEqual([...texts].sort(), [...TEXTS].sort());
});

test('a complaint does not get a place in the best four', async () => {
  const { scoreReview } = await import('../bookmark/review-order.js');
  assert.ok(scoreReview(TEXTS[6]) < scoreReview('PEAKKKKKKKK'));
  assert.ok(scoreReview("doesn't save time") < 0);
});
