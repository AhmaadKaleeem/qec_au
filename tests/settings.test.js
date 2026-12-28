// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const Q = require('../content/settings.js');

const names = { teacher: 'CS101 - Dr. Sara Khan', subject: 'CS101 - Programming' };
const other = { teacher: 'Mr. Ali', subject: 'MA201' };
const sara = {
  matchType: 'teacher',
  matchValue: 'sara',
  answer: 'B',
  questions: { p10: { 3: 'C' } },
  comments: { q14: 'Great mentor.' }
};

test('every ready comment fits the 100 character box', () => {
  for (const { presets } of Object.values(Q.COMMENT_BOXES)) {
    for (const preset of presets) {
      assert.ok(preset.length <= Q.MAX_COMMENT_CHARS, preset);
    }
  }
});

test('a teacher exception sets all answers, single questions and comments', () => {
  const settings = { globalDefault: 'A', exceptions: [sara] };
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 0, ''), 'B');
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 2, ''), 'C');
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10a', 2, ''), 'B');
  assert.strictEqual(Q.resolveComment(settings, names, 'q14'), 'Great mentor.');
  assert.strictEqual(Q.resolveComment(settings, names, 'q15'), Q.COMMENT_BOXES.q15.presets[0]);
  assert.strictEqual(Q.resolveComment(settings, names, 'q16'), Q.COMMENT_BOXES.q16.presets[0]);
});

test('other teachers get the defaults', () => {
  const settings = { globalDefault: 'D', comments: { q14: 'My own.' }, exceptions: [sara] };
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p10', 2, ''), 'D');
  assert.strictEqual(Q.resolveComment(settings, other, 'q14'), 'My own.');
});

test('a teacher exception beats an "every form" exception saved later', () => {
  const every = { matchType: 'all', matchValue: '', answer: 'D' };
  const settings = { exceptions: [sara, every] };
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 0, ''), 'B');
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p10', 0, ''), 'D');
});

test('exceptions saved by version 1.0 still work', () => {
  const settings = {
    exceptions: [
      { matchType: 'teacher', matchValue: 'sara', overrideAnswer: 'C', overrideComment: 'Old.', questionNumber: '2' },
      { matchType: 'question_text', matchValue: 'attendance', overrideAnswer: 'D' }
    ]
  };
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 1, ''), 'C');
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 0, ''), 'A');
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p10', 0, 'Marks attendance'), 'D');
  assert.strictEqual(Q.resolveComment(settings, names, 'q14'), 'Old.');
});

test('form is read from the page address', () => {
  assert.strictEqual(Q.formOf('https://portals.au.edu.pk/qec/p10.aspx?x=1'), 'p10');
  assert.strictEqual(Q.formOf('https://portals.au.edu.pk/qec/p10a_learning_online_form.aspx'), 'p10a');
  assert.strictEqual(Q.formOf('https://portals.au.edu.pk/qec/p1.aspx'), 'p1');
  assert.strictEqual(Q.formOf('https://portals.au.edu.pk/qec/default.aspx'), '');
});

test('a name matches a teacher or a course', () => {
  const settings = { exceptions: [{ matchType: 'any', matchValue: 'programming', answer: 'C' }] };
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p1', 0, ''), 'C');
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p1', 0, ''), 'A');
});

test('a picked exception applies to one form and to the exact name', () => {
  const course = 'F-26-Full Stack Web Development-576';
  const settings = { exceptions: [{ form: 'p1', matchType: 'subject', matchValue: course, answer: 'C', comments: { q9: 'Mine.' } }] };
  const on = (form, ...chosen) => ({ form, chosen, teacher: chosen.join(' '), subject: chosen.join(' ') });
  assert.strictEqual(Q.resolveAnswer(settings, on('p1', course), 'p1', 0, ''), 'C');
  assert.strictEqual(Q.resolveComment(settings, on('p1', course), 'q9'), 'Mine.');
  assert.strictEqual(Q.resolveAnswer(settings, on('p1', `${course} Lab`), 'p1', 0, ''), 'A');
  assert.strictEqual(Q.resolveAnswer(settings, on('p10', 'Mr. A', course), 'p10', 0, ''), 'A');
});

test('the short name drops the portal codes only', () => {
  assert.strictEqual(Q.shortName('F-26-Operating Systems-570'), 'Operating Systems');
  assert.strictEqual(Q.shortName('Mr. Ali'), 'Mr. Ali');
});

test('a default for one question applies, and a teacher exception beats it', () => {
  const settings = { globalDefault: 'A', questions: { p1: { 2: 'D' }, p10: { 1: 'D' } }, exceptions: [sara] };
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p1', 1, ''), 'D');
  assert.strictEqual(Q.resolveAnswer(settings, other, 'p1', 0, ''), 'A');
  assert.strictEqual(Q.resolveAnswer(settings, names, 'p10', 0, ''), 'B');
});

test('picker ignores placeholders and preserves course-specific teacher choices', () => {
  assert.equal(Q.isEntry({ text: 'SELECT TEACHER', value: '0' }), false);
  assert.equal(Q.isEntry({ text: 'Selective Topics', value: '1' }), true);
  const target = { form: 'p10', matchType: 'teacher', matchValue: 'Dr Sara', courseValue: 'CS101' };
  const selected = { form: 'p10', chosen: ['Dr Sara'], primaryValue: 'CS102' };
  assert.deepEqual(Q.matchingExceptions([target], selected), []);
  assert.deepEqual(Q.matchingExceptions([target], { ...selected, primaryValue: 'CS101' }), [target]);
});

test('manual course names match a portal title only on the chosen form', () => {
  const target = { form: 'p1', manual: true, matchType: 'subject', matchValue: 'operating systems' };
  const selected = { form: 'p1', chosen: ['F-26-Operating Systems-570'] };
  assert.deepEqual(Q.matchingExceptions([target], selected), [target]);
  assert.deepEqual(Q.matchingExceptions([target], { ...selected, form: 'p10a' }), []);
});

test('both extension scripts run on both portal path variants', () => {
  const manifest = require('../manifest.json');
  for (const script of manifest.content_scripts) {
    for (const path of ['QEC', 'qec']) {
      assert.ok(script.matches.includes('https://portals.au.edu.pk/' + path + '/*'));
    }
  }
});

test('speed controls both question and form pacing, with a safe default', () => {
  const normal = Q.paceFor('normal');
  assert.deepEqual(Q.paceFor('unknown'), normal);
  assert.deepEqual(Q.paceFor(undefined), normal);
  for (const step of ['question', 'select', 'submit', 'next']) {
    assert.ok(Q.paceFor('slow')[step] > normal[step]);
    assert.ok(normal[step] > Q.paceFor('fast')[step]);
    assert.ok(Q.paceFor('fast')[step] >= 0);
  }
});
