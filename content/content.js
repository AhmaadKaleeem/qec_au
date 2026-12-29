/* ============================================================
   QEC Auto-Filler — Content Script
   ============================================================
   Injected into https://portals.au.edu.pk/qec/* pages.
   Runs in the ISOLATED WORLD.  Talks to inject.js (MAIN WORLD)
   via window.postMessage.
   ============================================================ */

const AUTO_URLS = Object.values(QecSettings.FORMS).map(({ page }) => QecSettings.QEC_URL + page);

const MAX_REDIRECTS = 2;
const STOP_TOAST_MS = 15000;
const PAGE_TIMEOUT_MS = 30000;
const POLL_MS = 500;
const BY_HAND_MINUTES = 30;
const REVIEWS_URL = 'https://qec.ahmadkaleem.tech/#reviews';
let isLeaving = false;
let runStartedAt;
const tabId = chrome.runtime.onMessage
  ? chrome.runtime.sendMessage({ type: 'QEC_TAB_ID' })
  : Promise.resolve(0);
let lastChoice = '';
let fab, toast;

// ── Alert listener (inject.js posts this back) ─────────────
window.addEventListener('message', async (event) => {
  if (event.source !== window || !event.data || event.data.type !== 'QEC_ALERT') return;
  const message = String(event.data.msg);
  console.log('[QEC] Content script received alert:', message);

  const isSaved = /saved successfully/i.test(message);
  if (isSaved) {
    isLeaving = true;
  }
  const isAuto = await activeRun();
  if (isAuto && isSaved) {
    // Not reload(): on a POST result it asks "Confirm Form Resubmission".
    setTimeout(() => window.location.replace(window.location.href.split('#')[0]), 1000);
    return;
  }
  // Any other popup can be an error or a block, so auto mode must not request the page again.
  if (isAuto) {
    stopAutoMode();
  }
  // The native popup is suppressed, so show its text. The UI may not exist yet.
  const show = () => {
    initUI();
    showToast(isAuto ? `Auto-fill stopped. The portal says: ${message}` : message, isAuto ? 'error' : 'info', STOP_TOAST_MS);
  };
  if (document.body && document.readyState !== 'loading') show();
  else document.addEventListener('DOMContentLoaded', show);
});

// ── Wait for DOM ───────────────────────────────────────────
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', onReady);
} else {
  onReady();
}

async function handlePortalRequest(message) {
  if (message.type === 'QEC_SINGLE') return doManualFill();
  if (message.type !== 'QEC_OPTIONS') return;
  if (!message.refresh && QecSettings.formOf(location.href) === message.form) {
    const options = QecSettings.readOptions(document, message.form);
    if (options?.length) return options;
  }
  return QecSettings.fetchOptions(message.form);
}

if (chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!['QEC_SINGLE', 'QEC_OPTIONS'].includes(message.type)) return;
    handlePortalRequest(message).then(respond, () => respond(null));
    return true;
  });
} else {
  chrome.runtime.portal = handlePortalRequest;
}

function onReady() {
  initUI();
  rememberQuestions(QecSettings.formOf(window.location.href), discoverQuestions());
  activeRun().then(run => {
    if (!run) {
      // The portal returns here after sign-in. Form postbacks must not reopen settings.
      if (chrome.runtime.onMessage && location.pathname.toLowerCase().endsWith('/student-perfomas.aspx')
          && !document.querySelector('input[type=password]') && document.querySelector('a[href$="p1.aspx" i]')) {
        const open = () => chrome.runtime.sendMessage({ type: 'QEC_OPEN_PANEL' });
        if (document.visibilityState === 'visible') open();
        else document.addEventListener('visibilitychange', open, { once: true });
      }
      return;
    }
    runStartedAt = run.qecAutoStartedAt;
    runAutonomousLoop(run.qecAutoCat || 0);
  });
}

async function activeRun() {
  const id = await tabId;
  const keys = ['qecAutoMode', 'qecAutoTab', 'qecAutoStartedAt', 'qecAutoCat', 'qecAutoPaused'];
  const run = await new Promise(resolve => chrome.storage.local.get(keys, resolve));
  if (run.qecAutoMode && run.qecAutoTab === id &&
      (!runStartedAt || run.qecAutoStartedAt === runStartedAt)) return run;
}

async function canContinue() {
  const run = await activeRun();
  if (!run) return false;
  if (!run.qecAutoPaused) return true;
  showToast('Paused. Press Resume to continue.', 'info', 5000);
  await waitWhilePaused();
  if (!await activeRun()) return false;
  showToast('Resumed.', 'info');
  return true;
}

// ── UI ─────────────────────────────────────────────────────
function initUI() {
  fab = document.getElementById('qec-autofill-fab');
  toast = document.getElementById('qec-toast');
  if (fab && toast) return;

  fab = document.createElement('button');
  fab.id = 'qec-autofill-fab';
  fab.textContent = 'Fill QEC';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Auto-fill QEC form');
  document.body.appendChild(fab);

  toast = document.createElement('div');
  toast.id = 'qec-toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);

  fab.addEventListener('click', () => doManualFill());
}

function showToast(msg, type = 'info', duration = 3500) {
  toast.textContent = msg;
  toast.className = 'qec-toast--visible qec-toast--' + type;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = ''; }, duration);
}

// The student writes the review here, so nobody has to open another page.
function showFinished(runCode, runMs) {
  showToast("Your forms are done. Did it work well for you? Tell the next student in a few words, good or bad.", 'success');
  // The form stays open until the student posts it or closes it.
  clearTimeout(toast._timer);
  const form = document.createElement('form');
  form.innerHTML = `
    <label>How well did QEC Auto-Filler work?<textarea name="text" rows="2" minlength="5" maxlength="280" required></textarea></label>
    <label class="qec-half">Your name<input name="name" autocomplete="name" minlength="2" maxlength="200" required></label>
    <label class="qec-half">Email (optional)<input name="email" type="email" autocomplete="email" maxlength="100"></label>
    <div class="qec-half"><label>Department (search or add)<input name="department" autocomplete="off" minlength="2" maxlength="100" required></label><div class="qec-options"></div></div>
    <label class="qec-half">Class (optional)<input name="class" autocomplete="off" maxlength="30"></label>
    <small>A review is optional. It shows on qec.ahmadkaleem.tech with your name, department and class. Have a suggestion? Leave your email so Ahmad can discuss it with you. Only Ahmad sees it. This is not a review of your teachers or university.</small>
    <p role="alert"></p>
    <button class="qec-post">Post review</button>
    <button type="button">No thanks</button>`;
  form.lastElementChild.addEventListener('click', () => { toast.className = ''; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    postReview(form, runCode);
  });
  addDepartmentSearch(form.department);
  toast.append(form);
  if (runMs) {
    const time = document.createElement('p');
    time.className = 'qec-time';
    // Rounds the run time up, so the box never claims too much.
    const savedMinutes = BY_HAND_MINUTES - Math.ceil(runMs / 60000);
    const saved = savedMinutes > 1 ? `<strong>You saved about ${savedMinutes} minutes</strong><b>A review takes less than 1 minute</b>` : '';
    const width = Math.min(100, runMs / 600 / BY_HAND_MINUTES);
    time.innerHTML = `${saved}<span>Your forms today</span><i style="width:${width}%"></i><span>${formatTime(runMs)}</span><span>Same forms by hand</span><i></i><span>about ${BY_HAND_MINUTES} min</span>`;
    toast.prepend(time);
  }
}

// The server has the list, because the bookmark link has no room for it.
function addDepartmentSearch(input) {
  const list = input.parentElement.nextElementSibling;
  const search = async () => {
    const typed = input.value;
    const found = await chrome.runtime.sendMessage({ type: 'QEC_DEPARTMENTS', typed }).catch(() => undefined);
    // An answer to older text, or after the student left the box, is of no use.
    if (!found?.names || typed !== input.value || !list.parentElement.contains(document.activeElement)) return;
    const { names, newName } = found;
    list.replaceChildren(...[...names, newName].filter(Boolean).map((name) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = name === newName ? `Add "${name}"` : name.replace('Department of ', '');
      option.addEventListener('click', () => {
        clearTimeout(input._timer);
        input.focus();
        input.value = name;
        input.dataset.added = newName;
        list.replaceChildren();
      });
      return option;
    }));
  };
  input.addEventListener('focus', search);
  input.addEventListener('input', () => {
    clearTimeout(input._timer);
    input._timer = setTimeout(search, 200);
  });
  // The box keeps the focus, so a click does not close the list first.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  list.parentElement.addEventListener('focusout', (event) => {
    if (!list.parentElement.contains(event.relatedTarget)) list.replaceChildren();
  });
}

async function postReview(form, runCode) {
  const postButton = form.querySelector('.qec-post');
  const error = form.querySelector('[role="alert"]');
  postButton.disabled = true;
  error.textContent = 'Posting your review.';
  // One ID per browser, so a second try of the same review does not post it twice.
  const id = (await getValue('qecReviewId')) || crypto.randomUUID();
  await setValues({ qecReviewId: id });
  const fields = Object.fromEntries(new FormData(form));
  // The bookmark has no extension ID.
  const used = chrome.runtime.id ? 'extension' : 'bookmark';
  const review = { id, run: await runCode, ...fields, addDepartment: form.department.dataset.added === fields.department, used };
  const result = await chrome.runtime.sendMessage({ type: 'QEC_REVIEW', review }).catch(() => undefined);
  if (!result || result.error) {
    error.textContent = result?.error || 'Your review was not posted. Check your connection, then try again.';
    postButton.disabled = false;
    return;
  }
  showToast('Your review is posted. Thank you.', 'success', STOP_TOAST_MS);
  const link = document.createElement('a');
  link.href = REVIEWS_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'See it on the page';
  toast.append(link);
}

// ── Detection Helpers ──────────────────────────────────────

// The portal names the course and teacher in the dropdowns and in "label | value" cells.
function detectNames() {
  const options = dropdowns().filter(isChosen).map(select => select.options[select.selectedIndex]);
  const chosen = options.map(option => `${option.text} ${option.value}`).join(' ');
  const cellValue = (label) => Array.from(document.querySelectorAll('td, th'))
    .filter(cell => label.test(cell.textContent.trim()))
    .map(cell => cell.nextElementSibling?.textContent.trim() ?? '')
    .join(' ');
  return {
    form: QecSettings.formOf(window.location.href),
    primaryValue: options[0]?.value,
    chosen: options.map(option => option.text),
    teacher: `${chosen} ${cellValue(/^teacher name\s*:?$/i)}`,
    subject: `${chosen} ${cellValue(/^course (no|code|title)\s*:?$/i)}`
  };
}

function dropdowns() {
  return QecSettings.dropdowns(document);
}

function isChosen(select) {
  return QecSettings.isEntry(select.options[select.selectedIndex]);
}

function discoverQuestions() {
  const allRadios = document.querySelectorAll('input[type="radio"]');
  const groupMap = new Map();
  allRadios.forEach(r => {
    const n = r.name || r.getAttribute('name');
    if (!n) return;
    if (!groupMap.has(n)) groupMap.set(n, []);
    groupMap.get(n).push(r);
  });

  const questions = [];
  let idx = 0;
  groupMap.forEach((radios, groupName) => {
    if (radios.length < 2) return;
    questions.push({
      questionText: findQuestionText(radios[0], idx),
      questionIndex: idx,
      groupName,
      radioGroup: radios.filter(r => r.value).map(r => ({ value: (r.value || '').trim().toUpperCase(), element: r }))
    });
    idx++;
  });
  return questions;
}

// The portal nests each answer row in a table. The question is in the row above it.
function findQuestionText(radio, fallback) {
  for (let row = radio.closest('tr'); row; row = row.parentElement.closest('tr')) {
    const hasNoRadio = el => el && !el.querySelector('input[type="radio"]');
    const candidates = [...Array.from(row.cells), row.previousElementSibling].filter(hasNoRadio);
    const text = candidates.map(el => el.textContent.trim()).find(t => t.length > 10);
    if (text) return text.replace(/^\d+\.\s*/, '');
  }
  return `Question ${fallback + 1}`;
}

function selectRadio(el) {
  el.checked = true;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('click', { bubbles: true }));
  const p = el.closest('td') || el.parentElement;
  if (p) { p.classList.add('qec-filled-highlight'); setTimeout(() => p.classList.remove('qec-filled-highlight'), 2000); }
}

// ── Comment Filling ────────────────────────────────────────

function setComment(textarea, comment) {
  textarea.value = comment;
  for (const type of ['input', 'keyup', 'change']) {
    textarea.dispatchEvent(new Event(type, { bubbles: true }));
  }
}

function remarkFields() {
  return Array.from(document.querySelectorAll('textarea')).filter(field =>
    !field.disabled && !field.readOnly && field.getClientRects().length > 0 && !toast.contains(field));
}

function fillTextAreas(names, form, settings) {
  if (!form) return;
  const { boxes } = QecSettings.FORMS[form];
  remarkFields().forEach((ta, i) => {
    if (!boxes[i] || ta.value.trim()) return;
    const comment = QecSettings.resolveComment(settings, names, boxes[i]);
    setComment(ta, comment.slice(0, QecSettings.MAX_COMMENT_CHARS));
  });
}

// ── Core Fill Logic ────────────────────────────────────────

// The popup lists these so a student can pick single questions.
function rememberQuestions(form, questions) {
  if (!form || questions.length === 0) return;
  const texts = questions.map(q => (/^Question \d+$/.test(q.questionText) ? '' : q.questionText));
  chrome.storage.local.set({ [`qecQuestions_${form}`]: texts });
}

async function executeFillPass(pace) {
  const settings = await new Promise(r => {
    chrome.storage.sync.get(['fillSpeed', 'globalDefault', 'globalDefaultComment', 'comments', 'questions', 'exceptions'], d => {
      r({ ...d, exceptions: d.exceptions || [] });
    });
  });

  const names = detectNames();
  const { form } = names;
  const questions = discoverQuestions();
  if (questions.length === 0) return 0;
  rememberQuestions(form, questions);

  const own = QecSettings.matchingExceptions(settings.exceptions, names).find(e => e.matchType !== 'all');
  if (own) showToast(`Using your exception for ${QecSettings.shortName(own.matchValue)}.`, 'info', 5000);

  const delay = (pace || QecSettings.paceFor(settings.fillSpeed)).question;
  let filled = 0;
  for (const q of questions) {
    if (pace && !await canContinue()) return 0;
    const ans = QecSettings.resolveAnswer(settings, names, form, q.questionIndex, q.questionText).toUpperCase();
    let target = null;
    for (const r of q.radioGroup) { if (r.value.toUpperCase() === ans) { target = r.element; break; } }
    if (!target) { const i = ans.charCodeAt(0) - 65; if (i >= 0 && i < q.radioGroup.length) target = q.radioGroup[i].element; }
    if (target) {
      selectRadio(target);
      filled++;
      if (delay) await sleep(delay);
    }
  }

  if (pace && !await canContinue()) return 0;
  fillTextAreas(names, form, settings);
  return filled;
}

// ── Manual Fill ────────────────────────────────────────────

async function doManualFill() {
  if (fab.disabled || await activeRun()) return 0;
  if (dropdowns().some(select => !isChosen(select))) {
    showToast('Choose a course or teacher on the portal first.', 'info');
    return 0;
  }
  fab.disabled = true;
  fab.classList.add('qec-fab--loading');
  fab.innerHTML = '';
  try {
    const c = await executeFillPass();
    if (c > 0) { showToast(`Filled ${c} ${c === 1 ? 'question' : 'questions'}!`, 'success'); chrome.runtime.sendMessage({ type: 'FILL_COMPLETE', count: c }); }
    else showToast('No questions found.', 'error');
    return c;
  } catch (err) { showToast('Error: ' + err.message, 'error'); }
  finally { fab.disabled = false; fab.classList.remove('qec-fab--loading'); fab.textContent = 'Fill QEC'; }
}

// ── Helper: trigger ASP.NET postback via inject.js ─────────
function triggerPostBack(controlName) {
  window.postMessage({ type: 'QEC_DO_POSTBACK', target: controlName }, '*');
}

// ── Autonomous Loop ────────────────────────────────────────

async function runAutonomousLoop(currentCat) {
  if (!await canContinue()) return;
  const speed = await new Promise(resolve => {
    chrome.storage.sync.get(['fillSpeed'], data => resolve(data.fillSpeed));
  });
  const pace = QecSettings.paceFor(speed);
  const category = Object.values(QecSettings.FORMS)[currentCat].label;
  const currentUrl = window.location.href.split('?')[0].toLowerCase();
  
  // Check if user is logged out
  if (document.querySelector('input[type="password"]') || currentUrl.includes('login')) {
    showToast('You are not logged in. Auto-fill stopped.', 'error');
    stopAutoMode();
    return;
  }

  const expectedUrl = AUTO_URLS[currentCat].toLowerCase();

  if (!currentUrl.includes(expectedUrl)) {
    const redirects = (await getValue('qecAutoRedirects')) || 0;
    if (redirects >= MAX_REDIRECTS) {
      stopWith('The portal keeps opening another page. Auto-fill stopped.');
      return;
    }
    await setValues({ qecAutoRedirects: redirects + 1 });
    window.location.href = AUTO_URLS[currentCat];
    return;
  }
  await setValues({ qecAutoRedirects: 0 });

  showToast('Checking ' + category + ' forms…', 'info', 3000);

  await sleep(pace.next);
  // A reload is already on its way after a save.
  if (isLeaving) return;

  if (!await canContinue()) return;

  const selects = dropdowns();
  const pending = selects.find(select => !isChosen(select));
  const isFirst = pending === selects[0];

  // No dropdown, or no entry left in the first one: this category is done.
  if (selects.length === 0 || (pending && isFirst && findNextValidOption(pending) === -1)) {
    const next = currentCat + 1;
    if (next < AUTO_URLS.length) {
      showToast(category + ' complete. Opening the next form…', 'success');
      await sleep(pace.next);
      if (!await canContinue()) return;
      await setValues({ qecAutoCat: next });
      window.location.href = AUTO_URLS[next];
    } else {
      const hasSubmitted = await getFlag('qecAutoLastSubmit');
      // The server gives one code for a finished run. The review sends it back.
      const runCode = hasSubmitted ? chrome.runtime.sendMessage({ type: 'QEC_RUN_DONE' }).catch(() => undefined) : undefined;
      const startedAt = await getValue('qecAutoStartedAt');
      // A run that submitted nothing saved no time.
      if (hasSubmitted) showFinished(runCode, startedAt ? Date.now() - startedAt : 0);
      else showToast('The portal lists no forms to fill.', 'info', 10000);
      stopAutoMode();
    }
    return;
  }

  if (pending) {
    const nextIdx = findNextValidOption(pending);
    if (nextIdx === -1) {
      stopWith('The portal did not list a course for this teacher. Auto-fill stopped.');
      return;
    }
    await sleep(pace.select);
    if (!await canContinue()) return;

    // The same choice twice means the portal dropped it. Do not request it again.
    const choice = `${selects.indexOf(pending)}|${pending.name || pending.id}|${pending.options[nextIdx].value}`;
    if (choice === lastChoice) {
      stopWith('The portal did not keep your choice. Auto-fill stopped.');
      return;
    }
    lastChoice = choice;

    showToast('Selecting...', 'info');
    pending.selectedIndex = nextIdx;
    // A dropdown with its own postback sends it on change. A second one doubles the request.
    const hasOwnPostBack = (pending.getAttribute('onchange') || '').includes('__doPostBack');
    pending.dispatchEvent(new Event('change', { bubbles: true }));
    if (!hasOwnPostBack && !isFirst) {
      await runAutonomousLoop(currentCat);
      return;
    }
    if (!hasOwnPostBack) {
      await sleep(300);
      if (!await canContinue()) return;
      triggerPostBack(pending.name || pending.id);
    }
    // The portal replaces the dropdown in place, or loads a new page.
    // A new page ends this script, and onReady continues there.
    if (await waitForReplaced(pending)) {
      await runAutonomousLoop(currentCat);
    } else if (await activeRun()) {
      stopWith('The portal did not load the form. Auto-fill stopped.');
    }
    return;
  }

  const chosen = selects.map(select => QecSettings.shortName(select.options[select.selectedIndex].text)).join(' · ');
  const questions = await waitForQuestions();
  if (!await canContinue()) return;
  if (questions.length === 0) {
    stopWith('No questions loaded. Auto-fill stopped.');
    return;
  }
  // The same entry twice means the portal did not save it. Do not submit it again.
  const submitKey = formKey();
  if ((await getValue('qecAutoLastSubmit')) === submitKey) {
    stopWith(`The portal did not save ${chosen}. Auto-fill stopped.`);
    return;
  }
  showToast('Filling: ' + chosen, 'info');
  const filled = await executeFillPass(pace);
  if (!await canContinue()) return;
  if (filled !== questions.length) {
    stopWith('The questions changed. Auto-fill stopped.');
    return;
  }

  const btn = findSubmitButton();
  if (!btn) {
    stopWith('Submit button not found. Auto-fill stopped.');
    return;
  }
  if (await getFlag('qecAutoReview')) {
    if (!await reviewForm(chosen)) return;
  } else {
    showToast('Sending ' + chosen + '…', 'info');
    await sleep(pace.submit);
  }
  if (!await canContinue()) return;
  if (!btn.isConnected || btn.disabled || submitKey !== formKey()) {
    stopWith('The selected form changed. Auto-fill stopped.');
    return;
  }
  await setValues({ qecAutoLastSubmit: submitKey });
  btn.click();
  // The portal blocks the click when a required field is empty.
  stopIfPageStays(`The portal did not accept ${chosen}. Check the page for red messages.`);
}

function formKey() {
  return [location.href.split('?')[0].toLowerCase(), ...dropdowns().map(select => select.value)].join('|');
}

async function reviewForm(chosen) {
  const review = document.createElement('aside');
  review.id = 'qec-review';
  review.setAttribute('aria-label', 'Review this form');
  const name = document.createElement('strong');
  name.textContent = chosen;
  name.setAttribute('role', 'status');
  const send = document.createElement('button');
  send.type = 'button';
  send.textContent = 'Send and continue';
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.textContent = 'Stop';
  const instruction = document.createElement('p');
  const [field] = remarkFields();
  function showInstruction(paused) {
    if (paused) {
      instruction.textContent = 'Paused. Press Resume to continue reviewing.';
      return;
    }
    instruction.textContent = 'Check your ratings before sending.';
    if (!field) return;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'qec-edit-remarks';
    edit.textContent = 'Edit remarks';
    edit.addEventListener('click', () => {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    instruction.append(edit);
  }
  showInstruction(false);
  const actions = document.createElement('div');
  actions.append(send, stop);
  review.append(name, instruction, actions);
  document.body.append(review);
  fab.hidden = true;
  fab.dataset.review = 'ready';
  clearTimeout(toast._timer);
  toast.className = '';
  let decision;
  send.onclick = () => { send.disabled = true; decision = true; };
  stop.onclick = () => { decision = false; stopAutoMode(); };
  while (decision === undefined) {
    const run = await activeRun();
    if (!run) break;
    if (send.disabled !== !!run.qecAutoPaused) {
      send.disabled = !!run.qecAutoPaused;
      fab.dataset.review = send.disabled ? 'paused' : 'ready';
      showInstruction(send.disabled);
    }
    await sleep(250);
  }
  review.remove();
  fab.hidden = false;
  delete fab.dataset.review;
  if (decision) showToast('Sending ' + chosen + '…', 'info');
  else showToast('Stopped. This form was not sent.', 'info');
  return decision === true;
}

// ── Helpers ────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Moves the start time, so the run time does not include a pause.
async function waitWhilePaused() {
  const pausedAt = Date.now();
  while ((await activeRun())?.qecAutoPaused) {
    await sleep(200);
  }
  if (await activeRun()) {
    runStartedAt += Date.now() - pausedAt;
    await setValues({ qecAutoStartedAt: runStartedAt });
  }
}

function formatTime(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}


function getValue(key) {
  return new Promise(r => {
    chrome.storage.local.get([key], d => r(d[key]));
  });
}

async function getFlag(key) {
  return !!(await getValue(key));
}

function setValues(values) {
  return new Promise(r => chrome.storage.local.set(values, r));
}

function stopAutoMode() {
  chrome.storage.local.set({
    qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0,
    qecAutoRedirects: 0, qecAutoLastSubmit: ''
  });
}

async function waitForReplaced(element) {
  for (let waited = 0; waited < PAGE_TIMEOUT_MS; waited += POLL_MS) {
    if (!await activeRun()) return false;
    if (!element.isConnected) return true;
    await sleep(POLL_MS);
  }
  return false;
}

// A new page ends this script, so the timer fires only when the page stayed.
function stopIfPageStays(message) {
  setTimeout(async () => {
    if (!isLeaving && await activeRun()) stopWith(message);
  }, PAGE_TIMEOUT_MS);
}

function stopWith(message) {
  stopAutoMode();
  showToast(message, 'error', STOP_TOAST_MS);
}

async function waitForQuestions(maxAttempts = 15, interval = 500) {
  for (let i = 0; i < maxAttempts; i++) {
    const q = discoverQuestions();
    if (q.length > 0) return q;
    await sleep(interval);
  }
  return [];
}

function findSubmitButton() {
  return Array.from(document.querySelectorAll('input[type="submit"], input[type="button"], button')).find(b => {
    const t = (b.value || b.textContent || '').toLowerCase();
    return t.includes('submit') || t.includes('save proforma') || t.includes('save');
  });
}

function findNextValidOption(sel) {
  return Array.from(sel.options).findIndex(QecSettings.isEntry);
}
