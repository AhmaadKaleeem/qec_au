// The department box: a list with a search, and a way to add a missing department.
import { departmentOptions, searchDepartments, shortName } from './departments.js';

const input = document.getElementById('reviewDepartment');
const list = document.getElementById('departmentList');
const openButton = document.getElementById('openDepartments');

let added = [];
let newName = '';
let options = [];
let active = -1;

function allNames() {
  return departmentOptions('', added).names;
}

/** The departments that students added, from the server. */
export function setAddedDepartments(names) {
  added = names;
}

/** True when the student chose to add the name that is in the box. */
export function isNewDepartment() {
  return Boolean(newName) && input.value === newName;
}

/** Changes text such as "cs" to the full name. Returns an error text when the department is not clear. */
export function departmentError() {
  const typed = input.value.trim();
  if (allNames().includes(typed) || isNewDepartment()) {
    return '';
  }
  const { matches } = searchDepartments(typed, allNames());
  if (matches.length === 1) {
    [input.value] = matches;
    return '';
  }
  return typed ? 'Choose your department from the list, or add it if it is missing.' : 'Choose your department from the list.';
}

function optionItem(name, index, isNew) {
  const item = document.createElement('li');
  item.id = `department${index}`;
  item.role = 'option';
  item.ariaSelected = 'false';
  item.textContent = isNew ? `Add “${name}”` : shortName(name);
  item.classList.toggle('add', isNew);
  // The box keeps the focus, so a click does not close the list first.
  item.addEventListener('mousedown', (event) => event.preventDefault());
  item.addEventListener('click', () => choose(index));
  return item;
}

function noteItem(text) {
  const item = document.createElement('li');
  item.role = 'presentation';
  item.className = 'note';
  item.textContent = text;
  item.addEventListener('mousedown', (event) => event.preventDefault());
  return item;
}

function open(isFiltered) {
  const { names, newName: nameToAdd } = departmentOptions(isFiltered ? input.value : '', added);
  options = names.map((name) => ({ name, isNew: false }));
  if (nameToAdd) {
    options.push({ name: nameToAdd, isNew: true });
  }
  const items = options.map(({ name, isNew }, index) => optionItem(name, index, isNew));
  if (nameToAdd) {
    items.splice(-1, 0, noteItem(names.length ? 'Not one of these?' : 'Not on the list yet.'));
    if (names.length) {
      items.unshift(noteItem('Did you mean?'));
    }
  }
  list.replaceChildren(...items);
  list.scrollTop = 0;
  list.hidden = !options.length;
  input.ariaExpanded = String(!list.hidden);
  setActive(-1);
}

function closeList() {
  list.hidden = true;
  input.ariaExpanded = 'false';
  input.removeAttribute('aria-activedescendant');
}

function setActive(index) {
  active = index;
  list.querySelectorAll('[role="option"]').forEach((item, i) => {
    item.ariaSelected = String(i === index);
    if (i === index) {
      input.setAttribute('aria-activedescendant', item.id);
      item.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  });
  if (index < 0) {
    input.removeAttribute('aria-activedescendant');
  }
}

function choose(index) {
  const { name, isNew } = options[index];
  input.value = name;
  newName = isNew ? name : '';
  closeList();
  input.dispatchEvent(new Event('change'));
}

input.addEventListener('input', () => open(true));
input.addEventListener('click', () => {
  if (list.hidden) {
    open(false);
  }
});
input.addEventListener('blur', closeList);
input.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (list.hidden) {
      open(false);
    }
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive(active < 0 && step < 0 ? options.length - 1 : (active + step + options.length) % options.length);
  } else if (event.key === 'Enter' && !list.hidden) {
    // Enter chooses from the open list and does not post the review.
    event.preventDefault();
    if (active >= 0 || options.length === 1) {
      choose(Math.max(active, 0));
    }
  } else if (event.key === 'Escape' && !list.hidden) {
    event.preventDefault();
    closeList();
  }
});
openButton.addEventListener('mousedown', (event) => {
  event.preventDefault();
  if (list.hidden) {
    input.focus();
    open(false);
  } else {
    closeList();
  }
});
