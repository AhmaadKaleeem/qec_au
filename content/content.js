/* ============================================================
   QEC Auto-Filler — Content Script
   ============================================================
   Injected into https://portals.au.edu.pk/qec/* pages.
   Runs in the ISOLATED WORLD.  Talks to inject.js (MAIN WORLD)
   via window.postMessage.
   ============================================================ */

const AUTO_URLS = [
  "https://portals.au.edu.pk/qec/p1.aspx",
  "https://portals.au.edu.pk/qec/p10.aspx",
  "https://portals.au.edu.pk/qec/p10a_learning_online_form.aspx"
];

// ── Alert listener (inject.js posts this back) ─────────────
window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.type !== 'QEC_ALERT') return;
  console.log('[QEC] Content script received alert:', event.data.msg);

  chrome.storage.local.get(['qecAutoMode'], (data) => {
    if (data.qecAutoMode) {
      // Not reload(): on a POST result it asks "Confirm Form Resubmission"
      setTimeout(() => window.location.replace(window.location.href.split('#')[0]), 1000);
    } else {
      // The native popup is suppressed, so show its text. The UI may not exist yet.
      const show = () => { initUI(); showToast(event.data.msg, 'info', 6000); };
      if (document.body && document.readyState !== 'loading') show();
      else document.addEventListener('DOMContentLoaded', show);
    }
  });
});

// ── Wait for DOM ───────────────────────────────────────────
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', onReady);
} else {
  onReady();
}

function onReady() {
  initUI();
  chrome.storage.local.get(['qecAutoMode', 'qecAutoStarted', 'qecAutoCat'], (data) => {
    if (data.qecAutoMode && data.qecAutoStarted) {
      // Only auto-run if the user already triggered the first fill
      runAutonomousLoop(data.qecAutoCat || 0);
    }
  });
}

// ── UI ─────────────────────────────────────────────────────
let fab, toast;

function initUI() {
  if (document.getElementById('qec-autofill-fab')) return;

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

// ── Detection Helpers ──────────────────────────────────────

function detectTeacherName() {
  const kws = ['teacher', 'instructor', 'faculty'];
  for (const kw of kws) {
    const el = document.querySelector(`[id*="${kw}" i]`);
    if (el && el.textContent.trim()) {
      return el.textContent.trim().replace(/^(teacher|instructor|faculty)\s*:?\s*/i, '').trim();
    }
  }
  for (const el of document.querySelectorAll('label, span, td, th, div')) {
    const m = el.textContent.trim().match(/(?:teacher|instructor|faculty)\s*:?\s*(.+)/i);
    if (m && m[1].trim().length > 2 && m[1].trim().length < 100) return m[1].trim();
  }
  return '';
}

function detectSubjectName() {
  const kws = ['subject', 'course'];
  for (const kw of kws) {
    const el = document.querySelector(`[id*="${kw}" i]`);
    if (el && el.textContent.trim()) {
      return el.textContent.trim().replace(/^(subject|course)\s*:?\s*/i, '').trim();
    }
  }
  for (const el of document.querySelectorAll('label, span, td, th, div')) {
    const m = el.textContent.trim().match(/(?:subject|course)\s*:?\s*(.+)/i);
    if (m && m[1].trim().length > 2 && m[1].trim().length < 100) return m[1].trim();
  }
  return '';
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
      radioGroup: radios.map(r => ({ value: (r.value || '').trim().toUpperCase(), element: r }))
    });
    idx++;
  });
  return questions;
}

function findQuestionText(radio, fallback) {
  if (radio.id) {
    const lbl = document.querySelector(`label[for="${radio.id}"]`);
    if (lbl) return lbl.textContent.trim();
  }
  const row = radio.closest('tr');
  if (row) {
    for (const c of row.querySelectorAll('td')) {
      if (c.querySelector('input[type="radio"]')) continue;
      const t = c.textContent.trim();
      if (t.length > 3) return t;
    }
  }
  return `Question ${fallback + 1}`;
}

function resolveAnswer(question, teacher, subject, settings) {
  const { globalDefault = 'A', exceptions = [] } = settings;
  for (let i = exceptions.length - 1; i >= 0; i--) {
    const e = exceptions[i];
    if (!e || !e.matchType || !e.matchValue || !e.overrideAnswer) continue;
    const mv = e.matchValue.toLowerCase().trim();

    if (e.matchType === 'question_text') {
      const qm = mv.match(/^(?:question\s*)?(\d+)$/);
      if (qm) { if (question.questionIndex === parseInt(qm[1], 10) - 1) return e.overrideAnswer; }
      else if (question.questionText.toLowerCase().includes(mv)) return e.overrideAnswer;
    }
    if (e.matchType === 'teacher' && teacher.toLowerCase().includes(mv)) {
      if (!e.questionNumber || question.questionIndex === parseInt(e.questionNumber, 10) - 1) return e.overrideAnswer;
    }
    if (e.matchType === 'subject' && subject.toLowerCase().includes(mv)) {
      if (!e.questionNumber || question.questionIndex === parseInt(e.questionNumber, 10) - 1) return e.overrideAnswer;
    }
  }
  return globalDefault;
}

function selectRadio(el) {
  el.checked = true;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('click', { bubbles: true }));
  const p = el.closest('td') || el.parentElement;
  if (p) { p.classList.add('qec-filled-highlight'); setTimeout(() => p.classList.remove('qec-filled-highlight'), 2000); }
}

// ── Comment Filling ────────────────────────────────────────

function fillTextAreas(teacher, subject, settings) {
  const { globalDefaultComment = '', exceptions = [] } = settings;

  // AI-drafted contextual defaults
  const INSTRUCTOR_DEFAULTS = [
    'The instructor demonstrated strong command over the subject and explained concepts clearly. Very approachable and supportive throughout the course.',
    'The teacher was well-prepared for every lecture and encouraged class participation. Assignments and assessments were fair and well-structured.',
    'A knowledgeable and dedicated instructor who made the subject engaging. Provided helpful feedback on assignments and was always available for consultation.',
    'The instructor maintained a professional and encouraging learning environment. Course material was delivered effectively with practical examples.'
  ];

  const COURSE_DEFAULTS = [
    'The course content was well-organized and aligned with the learning objectives. Grading criteria were transparent and the workload was manageable.',
    'Course material was relevant and up-to-date. The assessments fairly reflected the topics covered in lectures and the overall structure was good.',
    'Well-structured course with clear objectives. The grading was fair and consistent, and the course resources provided were helpful.',
    'The course was well-designed with a good balance of theory and practice. Learning outcomes were clearly defined and achieved through the curriculum.'
  ];

  const ONLINE_DEFAULTS = [
    'The online classes were conducted smoothly. The platform used was effective for learning and the instructor ensured students were engaged.',
    'Virtual sessions were interactive and well-managed. Course materials and recorded lectures were easily accessible online.',
    'Online assessments were fair and technical issues were handled promptly. A great virtual learning experience.',
    'The transition to online learning was handled well. The online resources provided were sufficient to cover the syllabus effectively.'
  ];

  const GENERIC_DEFAULT = 'The teaching methodology was effective and the course content was well-aligned with the objectives. Overall a good learning experience.';

  // Pick a consistent but varied comment based on a simple hash of teacher+subject
  function pickDefault(arr, seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    return arr[Math.abs(hash) % arr.length];
  }

  const seed = (teacher + subject).toLowerCase();

  const textareas = document.querySelectorAll('textarea');
  textareas.forEach(ta => {
    if (ta.value && ta.value.trim().length > 0) return;

    // Determine context from placeholder, label, or nearby text
    const ph = (ta.placeholder || '').toLowerCase();
    const tid = (ta.id || '').toLowerCase();
    const label = getFieldLabel(ta).toLowerCase();
    const context = ph + ' ' + tid + ' ' + label;

    // Check for exception override first
    let comment = '';
    for (let i = exceptions.length - 1; i >= 0; i--) {
      const e = exceptions[i];
      if (!e || !e.overrideComment) continue;
      const mv = e.matchValue.toLowerCase().trim();
      if (e.matchType === 'teacher' && teacher.toLowerCase().includes(mv)) { comment = e.overrideComment; break; }
      if (e.matchType === 'subject' && subject.toLowerCase().includes(mv)) { comment = e.overrideComment; break; }
    }

    // If no exception, use global default or contextual fallback
    if (!comment) {
      if (globalDefaultComment) {
        comment = globalDefaultComment;
      } else if (context.includes('online') || window.location.href.includes('online')) {
        comment = pickDefault(ONLINE_DEFAULTS, seed + 'online');
      } else if (context.includes('instructor') || context.includes('teacher') || context.includes('faculty')) {
        comment = pickDefault(INSTRUCTOR_DEFAULTS, seed + 'instr');
      } else if (context.includes('course') || context.includes('subject') || context.includes('program')) {
        comment = pickDefault(COURSE_DEFAULTS, seed + 'course');
      } else {
        comment = GENERIC_DEFAULT;
      }
    }

    ta.value = comment;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

// Helper: find the label text for a form element
function getFieldLabel(el) {
  // Check for a <label> pointing to this element
  if (el.id) {
    const lbl = document.querySelector('label[for="' + el.id + '"]');
    if (lbl) return lbl.textContent.trim();
  }
  // Check parent/sibling text
  const parent = el.closest('td') || el.closest('div') || el.parentElement;
  if (parent) {
    const spans = parent.querySelectorAll('span, label, b, strong');
    for (const s of spans) {
      const t = s.textContent.trim();
      if (t.length > 2 && t.length < 80) return t;
    }
  }
  return '';
}

// ── Core Fill Logic ────────────────────────────────────────

async function executeFillPass() {
  const settings = await new Promise(r => {
    chrome.storage.sync.get(['globalDefault', 'globalDefaultComment', 'exceptions'], d => {
      r({ globalDefault: d.globalDefault || 'A', globalDefaultComment: d.globalDefaultComment || '', exceptions: d.exceptions || [] });
    });
  });

  const teacher = detectTeacherName();
  const subject = detectSubjectName();
  const questions = discoverQuestions();
  if (questions.length === 0) return 0;

  let filled = 0;
  for (const q of questions) {
    const ans = resolveAnswer(q, teacher, subject, settings).toUpperCase();
    let target = null;
    for (const r of q.radioGroup) { if (r.value.toUpperCase() === ans) { target = r.element; break; } }
    if (!target) { const i = ans.charCodeAt(0) - 65; if (i >= 0 && i < q.radioGroup.length) target = q.radioGroup[i].element; }
    if (target) { selectRadio(target); filled++; await new Promise(r => setTimeout(r, 20)); }
  }

  fillTextAreas(teacher, subject, settings);
  return filled;
}

// ── Manual Fill ────────────────────────────────────────────

async function doManualFill() {
  fab.classList.add('qec-fab--loading');
  fab.innerHTML = '';
  try {
    const c = await executeFillPass();
    if (c > 0) { showToast(`Filled ${c} questions!`, 'success'); chrome.runtime.sendMessage({ type: 'FILL_COMPLETE', count: c }); }
    else showToast('No questions found.', 'error');
  } catch (err) { showToast('Error: ' + err.message, 'error'); }
  finally { fab.classList.remove('qec-fab--loading'); fab.textContent = 'Fill QEC'; }
}

// ── Helper: trigger ASP.NET postback via inject.js ─────────
function triggerPostBack(controlName) {
  window.postMessage({ type: 'QEC_DO_POSTBACK', target: controlName }, '*');
}

// ── Autonomous Loop ────────────────────────────────────────

async function runAutonomousLoop(currentCat) {
  if (!(await getFlag('qecAutoMode'))) {
    stopAutoMode();
    return;
  }

  const currentUrl = window.location.href.split('?')[0].toLowerCase();
  
  // Check if user is logged out
  if (document.querySelector('input[type="password"]') || currentUrl.includes('login')) {
    showToast('User not logged in. Stopping Auto-Fill.', 'error');
    stopAutoMode();
    return;
  }

  // Check if paused
  const paused = await getFlag('qecAutoPaused');
  if (paused) {
    showToast('Paused. Waiting to resume...', 'info', 5000);
    while (await getFlag('qecAutoPaused') && await getFlag('qecAutoMode')) {
      await sleep(2000);
    }
    if (!(await getFlag('qecAutoMode'))) {
      stopAutoMode();
      return;
    }
    showToast('Resumed.', 'info');
  }

  const expectedUrl = AUTO_URLS[currentCat].toLowerCase();

  if (!currentUrl.includes(expectedUrl)) {
    window.location.href = AUTO_URLS[currentCat];
    return;
  }

  showToast('Category ' + (currentCat + 1) + ' of ' + AUTO_URLS.length + ' — working...', 'info', 3000);

  await sleep(1500);
  
  if (!(await getFlag('qecAutoMode'))) { stopAutoMode(); return; }

  // Find subject dropdown
  const selects = document.querySelectorAll('select');
  let subjectSelect = null;
  for (const s of selects) {
    if (!s.id.toLowerCase().includes('theme')) { subjectSelect = s; break; }
  }

  let currentlyHasSubject = false;
  if (subjectSelect && subjectSelect.options.length > 0) {
    const sel = subjectSelect.options[subjectSelect.selectedIndex];
    currentlyHasSubject = sel && sel.value && !sel.text.includes('Select') && !sel.text.includes('---');
  }

  // If the dropdown is missing, empty, or no valid options left
  if (!subjectSelect || subjectSelect.options.length === 0 || (!currentlyHasSubject && findNextValidOption(subjectSelect) === -1)) {
    const next = currentCat + 1;
    if (next < AUTO_URLS.length) {
      showToast('Category ' + (currentCat + 1) + ' done. Moving to next...', 'success');
      chrome.storage.local.set({ qecAutoCat: next }, () => {
        setTimeout(() => { window.location.href = AUTO_URLS[next]; }, 1500);
      });
    } else {
      showToast('All categories completed.', 'success', 8000);
      stopAutoMode();
    }
    return;
  }

  if (currentlyHasSubject) {
    const questions = await waitForQuestions();
    if (questions.length > 0) {
      const sel = subjectSelect.options[subjectSelect.selectedIndex];
      showToast('Filling: ' + sel.text, 'info');
      await executeFillPass();

      if (!(await getFlag('qecAutoMode'))) { stopAutoMode(); return; }

      const btn = findSubmitButton();
      if (btn) {
        showToast('Submitting...', 'success');
        await sleep(800);
        btn.click();
        return;
      } else {
        showToast('Submit button not found. Stopping.', 'error');
        stopAutoMode();
      }
      return;
    } else {
      showToast('No questions loaded for this subject. Try selecting manually.', 'error');
      stopAutoMode();
      return;
    }
  }

  // No subject or no questions — pick the first valid option
  const nextIdx = findNextValidOption(subjectSelect);

  if (nextIdx !== -1) {
    // Short delay before selecting next subject
    const delay = randomInt(500, 1000);
    await sleep(delay);

    // Re-check mode and pause after the delay
    if (!(await getFlag('qecAutoMode'))) { stopAutoMode(); return; }
    if (await getFlag('qecAutoPaused')) {
      showToast('Paused.', 'info', 5000);
      while (await getFlag('qecAutoPaused') && await getFlag('qecAutoMode')) { await sleep(2000); }
      if (!(await getFlag('qecAutoMode'))) { stopAutoMode(); return; }
      showToast('Resumed.', 'info');
    }

    showToast('Selecting subject...', 'info');
    subjectSelect.selectedIndex = nextIdx;
    subjectSelect.dispatchEvent(new Event('change', { bubbles: true }));

    await sleep(300);
    triggerPostBack(subjectSelect.name || subjectSelect.id);

    const questions = await waitForQuestions();
    if (questions.length > 0) {
      await runAutonomousLoop(currentCat);
    } else {
      showToast('Questions failed to load. Stopping.', 'error');
      stopAutoMode();
    }
  }
}

// ── Helpers ────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function getFlag(key) {
  return new Promise(r => {
    chrome.storage.local.get([key], d => r(!!d[key]));
  });
}

function stopAutoMode() {
  chrome.storage.local.set({ qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0 });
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
  for (let i = 0; i < sel.options.length; i++) {
    const o = sel.options[i];
    if (o.value && !o.text.includes('Select') && !o.text.includes('---')) return i;
  }
  return -1;
}
