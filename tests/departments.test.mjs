// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert';
import { DEPARTMENTS, departmentKey, departmentName, searchDepartments } from '../bookmark/departments.js';

const only = (typed) => searchDepartments(typed, DEPARTMENTS).matches;

test('every department finds itself and has its own key', () => {
  for (const name of DEPARTMENTS) {
    assert.deepStrictEqual(only(name), [name]);
  }
  assert.strictEqual(new Set(DEPARTMENTS.map(departmentKey)).size, DEPARTMENTS.length);
});

test('short names, other words and typing mistakes find the same department', () => {
  const expected = {
    'Department of Computer Science': ['CS', 'cs', 'BSCS', 'BS CS', 'computer science', 'Computer Sciences', 'Dept. of Comp Sci', 'compter sciense', 'Science Computer'],
    'National Cyber Security Academy (NCSA)': ['ncsa', 'NSCA', 'Cyber Security', 'cybersecurity', 'Department of Cyber Security', 'cyber'],
    'Department of Creative Technologies': ['CT', 'Creative Technology', 'artificial intelligence', 'BSAI'],
    'Department of Mechanical & Aerospace Engineering': ['Mechanical', 'aerospace and mechanical engineering', 'mechnical'],
    'Department of Computer & Software Engineering': ['software engineering', 'SE', 'BSSE', 'Computer and Software Engg'],
    'Department of Information Technology': ['IT', 'BS IT', 'bsit', 'Info Tech', 'infromation technology'],
    'Department of Aviation Management': ['aviation', 'Aviation Management'],
    'Department of Mathematics': ['math', 'Maths', 'mathmatics'],
    'Department of Statistics and Data Analytical Sciences (SDAS)': ['sdas', 'stats']
  };
  for (const [name, all] of Object.entries(expected)) {
    for (const typed of all) {
      assert.deepStrictEqual(only(typed), [name], typed);
    }
  }
});

test('a name that fits two departments gives both, so the student chooses', () => {
  assert.strictEqual(only('Electrical Engineering').length, 2);
  assert.strictEqual(only('Computer Engineering').length, 2);
  assert.strictEqual(only('data science').length, 2);
});

test('a missing department has no match', () => {
  for (const typed of ['Civil Engineering', 'Law', 'Economics', 'Chemistry', 'Optional', '...', '']) {
    assert.deepStrictEqual(only(typed), [], typed);
  }
});

test('a new department gets the same form as the others', () => {
  assert.strictEqual(departmentName('civil engineering'), 'Department of Civil Engineering');
  assert.strictEqual(departmentName('Dept of information technology'), 'Department of Information Technology');
  assert.strictEqual(departmentName('IT'), 'Department of Information Technology');
  assert.strictEqual(departmentName('law department'), 'Department of Law');
  assert.strictEqual(departmentName('Institute of Avionics'), 'Institute of Avionics');
});

test('a student cannot add a department again in other words', () => {
  const names = [...DEPARTMENTS, departmentName('civil engineering')];
  for (const typed of ['Civil', 'civil engg', 'Dept of Civil Engineering', 'civil enginering', 'Engineering, Civil']) {
    assert.deepStrictEqual(searchDepartments(typed, names).matches, ['Department of Civil Engineering'], typed);
  }
});
