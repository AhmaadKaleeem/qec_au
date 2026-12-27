// The Air University departments, and the word matching that keeps one name for each department.
// The page and the server both use this file.
export const DEPARTMENTS = [
  'Department of Aerospace Sciences & Strategic Studies',
  'Department of Aviation Management',
  'Department of Biomedical Engineering',
  'Department of Business Studies',
  'Department of Computer Games Development',
  'Department of Computer & Software Engineering',
  'Department of Computer Science',
  'Department of Creative Technologies',
  'Department of Electrical & Avionics Engineering',
  'Department of Electrical & Computer Engineering',
  'Department of English',
  'Department of Graduate Management Studies',
  'Department of Humanities',
  'Department of Information Technology',
  'Department of Management Sciences',
  'Department of Mathematics',
  'Department of Mechanical & Aerospace Engineering',
  'Department of Mechatronics Engineering',
  'Department of Physics',
  'Department of Psychology',
  'Department of Statistics and Data Analytical Sciences (SDAS)',
  'National Cyber Security Academy (NCSA)'
];

// Programs that a department teaches. A student often knows the program name only.
const PROGRAMS = { 'Department of Creative Technologies': 'artificial intelligence data science' };
const IGNORED = new Set(['department', 'departments', 'dept', 'deptt', 'depart', 'faculty', 'of', 'and', 'the', 'in', 'air', 'university', 'au',
  'islamabad', 'bs', 'ms', 'bsc', 'msc', 'be', 'phd', 'mphil', 'bachelor', 'bachelors', 'master', 'masters']);
const MEANINGS = {
  cs: 'computer science', se: 'software engineering', ce: 'computer engineering', cse: 'computer software engineering',
  csse: 'computer software engineering', it: 'information technology', ai: 'artificial intelligence', ds: 'data science',
  ct: 'creative technology', ee: 'electrical engineering', ece: 'electrical computer engineering', me: 'mechanical engineering',
  bme: 'biomedical engineering', gd: 'games development', nsca: 'ncsa', cyber: 'cyber security', cybersecurity: 'cyber security',
  bba: 'business', mba: 'business', math: 'mathematics', maths: 'mathematics', stats: 'statistics', engg: 'engineering', engr: 'engineering',
  eng: 'engineering', sci: 'science', tech: 'technology', mgmt: 'management', comp: 'computer', computing: 'computer', gaming: 'games', dev: 'development'
};

function stem(word) {
  return word.replace(/ies$/, 'y').replace(/(?<=\w{3}[^s])s$/, '');
}

/** Returns the words that tell one department from another. */
function wordsOf(text) {
  const words = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const found = words
    .map((word) => (MEANINGS[word.replace(/^[bm]s(?=.{2})/, '')] ? word.replace(/^[bm]s(?=.{2})/, '') : word))
    .filter((word) => !IGNORED.has(word))
    .flatMap((word) => (Object.hasOwn(MEANINGS, word) ? MEANINGS[word] : word).split(' '))
    .map(stem);
  return [...new Set(found)];
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** A typed word is the start of the word, or has one or two wrong letters after the first one. */
function isSameWord(typed, word) {
  if (word.startsWith(typed)) {
    return true;
  }
  if (typed[0] !== word[0]) {
    return false;
  }
  const allowed = typed.length >= 8 ? 2 : Number(typed.length >= 5);
  return allowed > 0 && editDistance(typed, word) <= allowed;
}

/** Returns a key that is the same for the same words in any order. */
export function departmentKey(name) {
  return wordsOf(name).sort().join(' ');
}

/**
 * Finds the departments that a student can mean.
 * `matches` have every typed word. `close` have some of the words.
 * @param {string} typed
 * @param {string[]} names
 */
export function searchDepartments(typed, names) {
  const words = wordsOf(typed);
  if (!words.length) {
    return { matches: [], close: [] };
  }
  const key = departmentKey(typed);
  const same = names.filter((name) => departmentKey(name) === key);
  const matches = [];
  const close = [];
  for (const name of names) {
    const nameWords = [...wordsOf(name), ...wordsOf(PROGRAMS[name] || '')];
    const count = words.filter((word) => nameWords.some((nameWord) => isSameWord(word, nameWord))).length;
    if (count === words.length) {
      matches.push(name);
    } else if (count) {
      close.push(name);
    }
  }
  // "Computer Science" is one department, also when a longer name has the same two words.
  return same.length ? { matches: same, close: [...matches, ...close].filter((name) => !same.includes(name)) } : { matches, close };
}

/** Writes a new department in the same form as the others. */
export function departmentName(typed) {
  const text = typed.replace(/\s+/g, ' ').trim();
  if (/\b(academy|institute|school|cent(er|re)|college|faculty)\b/i.test(text)) {
    return text;
  }
  const short = text.replace(/^(department|dept|deptt)\.?( of)? /i, '').replace(/ (department|dept|deptt)\.?$/i, '');
  const full = Object.hasOwn(MEANINGS, short.toLowerCase()) ? MEANINGS[short.toLowerCase()] : short;
  const isOneCase = full === full.toLowerCase() || (full === full.toUpperCase() && full.includes(' '));
  const cased = isOneCase ? full.toLowerCase().replace(/(?<![\p{L}'’])\p{L}/gu, (letter) => letter.toUpperCase()).replace(/ (And|Of|The|In) /g, (word) => word.toLowerCase()) : full;
  return `Department of ${cased}`;
}

/** Writes a name without "Department of", because each line in a list starts with it. */
export function shortName(name) {
  return name.replace(/^Department of /, '');
}

/**
 * The list under a department box.
 * `newName` is the name to add, only when no department has all the typed words.
 * @param {string} typed
 * @param {string[]} added
 */
export function departmentOptions(typed, added) {
  const all = [...DEPARTMENTS, ...added].sort((a, b) => shortName(a).localeCompare(shortName(b)));
  const text = typed.trim();
  if (!text) {
    return { names: all, newName: '' };
  }
  const { matches, close } = searchDepartments(text, all);
  if (matches.length) {
    return { names: matches, newName: '' };
  }
  return { names: close, newName: /\p{L}{2}/u.test(text) ? departmentName(text) : '' };
}
