/* ============================================================
   QEC Auto-Filler — Popup Script
   ============================================================
   Manages the popup UI: global default selection, exception
   CRUD operations, and persistence via chrome.storage.sync.
   ============================================================ */

(function () {
  'use strict';

  // ── DOM References ─────────────────────────────────────────
  const defaultAnswers = document.getElementById('globalDefault');
  const globalDefaultCommentInput = document.getElementById('globalDefaultComment');
  const startAutonomousBtn  = document.getElementById('startAutonomousBtn');
  const pauseBtn            = document.getElementById('pauseBtn');
  const stopBtn             = document.getElementById('stopBtn');
  const matchTypeSelect     = document.getElementById('matchType');
  const matchValueInput     = document.getElementById('matchValue');
  const questionNumberInput = document.getElementById('questionNumber');
  const overrideAnswerSelect = document.getElementById('overrideAnswer');
  const overrideCommentInput = document.getElementById('overrideComment');
  const exceptionsList      = document.getElementById('exceptionsList');
  const emptyState          = document.getElementById('emptyState');
  const exceptionCount = document.getElementById('exceptionCount');
  const statusText          = document.getElementById('statusText');

  // ── State ──────────────────────────────────────────────────
  let exceptions = [];

  // ── Initialize ─────────────────────────────────────────────
  loadSettings();

  // ── Event Listeners ────────────────────────────────────────

  const main = document.querySelector('main');
  const settingsView = document.getElementById('settingsView');
  const aboutView = document.getElementById('aboutView');
  const aboutButton = document.getElementById('aboutButton');
  const runControls = document.getElementById('runControls');
  let settingsScroll = 0;

  function showAbout(open) {
    if (open) settingsScroll = main.scrollTop;
    settingsView.hidden = open;
    runControls.hidden = open;
    aboutView.hidden = !open;
    aboutButton.setAttribute('aria-expanded', String(open));
    document.getElementById(open ? 'aboutTitle' : 'aboutButton').focus({ preventScroll: true });
    main.scrollTop = open ? 0 : settingsScroll;
  }

  aboutButton.setAttribute('aria-controls', 'aboutView');
  aboutButton.setAttribute('aria-expanded', 'false');
  aboutButton.addEventListener('click', () => showAbout(aboutView.hidden));
  document.getElementById('backButton').addEventListener('click', () => showAbout(false));

  chrome.runtime.sendMessage({ type: 'QEC_USAGE_OPEN' }).catch(() => {});

  // Global default change
  defaultAnswers.addEventListener('change', () => {
    saveSettings(() => flashStatus('Default answer saved.'));
  });

  globalDefaultCommentInput.addEventListener('input', () => {
    saveSettings();
  });

  startAutonomousBtn.addEventListener('click', () => {
    saveSettings();
    chrome.storage.local.set({ qecAutoMode: true, qecAutoPaused: false, qecAutoStarted: true, qecAutoCat: 0 }, () => {
      startAutonomousBtn.hidden = true;
      pauseBtn.hidden = false;
      pauseBtn.textContent = 'Pause';
      stopBtn.hidden = false;
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) {
          chrome.tabs.update(tabs[0].id, { url: "https://portals.au.edu.pk/qec/p1.aspx" });
        } else {
          chrome.tabs.create({ url: "https://portals.au.edu.pk/qec/p1.aspx" });
        }
      });
    });
  });

  pauseBtn.addEventListener('click', () => {
    chrome.storage.local.get(['qecAutoPaused'], (data) => {
      const wasPaused = data.qecAutoPaused || false;
      if (wasPaused) {
        // Resume
        chrome.storage.local.set({ qecAutoPaused: false }, () => {
          pauseBtn.textContent = 'Pause';
          flashStatus('Resumed');
        });
      } else {
        // Pause
        chrome.storage.local.set({ qecAutoPaused: true }, () => {
          pauseBtn.textContent = 'Resume';
          flashStatus('Pausing after the current form.');
        });
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0 }, () => {
      startAutonomousBtn.hidden = false;
      startAutonomousBtn.textContent = 'Start filling';
      startAutonomousBtn.disabled = false;
      pauseBtn.hidden = true;
      stopBtn.hidden = true;
      flashStatus('Stopped');
    });
  });

  // On popup open, reflect current state
  chrome.storage.local.get(['qecAutoMode', 'qecAutoPaused'], (data) => {
    if (data.qecAutoMode) {
      startAutonomousBtn.hidden = true;
      pauseBtn.hidden = false;
      pauseBtn.textContent = data.qecAutoPaused ? 'Resume' : 'Pause';
      stopBtn.hidden = false;
    } else {
      startAutonomousBtn.hidden = false;
      pauseBtn.hidden = true;
      stopBtn.hidden = true;
    }
  });

  // Update placeholder text based on match type
  matchTypeSelect.addEventListener('change', () => {
    const type = matchTypeSelect.value;
    const placeholders = {
      teacher: 'e.g. Dr. Smith',
      subject: 'e.g. Calculus',
      question_text: 'e.g. attendance'
    };
    matchValueInput.placeholder = placeholders[type] || '';
  });

  document.getElementById('exceptionForm').addEventListener('submit', (event) => {
    event.preventDefault();
    addException();
  });
  matchValueInput.addEventListener('input', () => matchValueInput.removeAttribute('aria-invalid'));
  questionNumberInput.addEventListener('input', () => questionNumberInput.removeAttribute('aria-invalid'));

  // ── Functions ──────────────────────────────────────────────

  /**
   * Load settings from chrome.storage.sync and populate the UI.
   */
  function loadSettings() {
    chrome.storage.sync.get(['globalDefault', 'globalDefaultComment', 'exceptions'], (data) => {
      // Older or invalid settings fall back to the first answer.
      const choices = Array.from(defaultAnswers.querySelectorAll('input'));
      const savedAnswer = choices.find(choice => choice.value === data.globalDefault);
      (savedAnswer || choices[0]).checked = true;
      defaultAnswers.disabled = false;

      globalDefaultCommentInput.value = data.globalDefaultComment || '';

      // Exceptions
      exceptions = Array.isArray(data.exceptions) ? data.exceptions : [];
      renderExceptions();

      startAutonomousBtn.disabled = false;
    });
  }

  /**
   * Save current settings to chrome.storage.sync.
   */
  function saveSettings(onSaved) {
    chrome.storage.sync.set({
      globalDefault: defaultAnswers.querySelector(':checked').value,
      globalDefaultComment: globalDefaultCommentInput.value.trim(),
      exceptions: exceptions
    }, () => {
      if (chrome.runtime.lastError) {
        console.error('[QEC Popup] Save error:', chrome.runtime.lastError);
        flashStatus('Could not save your settings.', true);
      } else {
        onSaved?.();
      }
    });
  }

  /**
   * Add a new exception from the form inputs.
   */
  function addException() {
    const matchType = matchTypeSelect.value;
    const matchValue = matchValueInput.value.trim();
    const overrideAnswer = overrideAnswerSelect.value;
    const overrideComment = overrideCommentInput.value.trim();
    const questionNumber = questionNumberInput.value.trim();

    if (!matchValue) {
      matchValueInput.setAttribute('aria-invalid', 'true');
      matchValueInput.focus();
      flashStatus('Enter the text to match.', true);
      return;
    }
    if (!questionNumberInput.validity.valid) {
      questionNumberInput.setAttribute('aria-invalid', 'true');
      questionNumberInput.focus();
      flashStatus('Enter a question number from 1 to 50.', true);
      return;
    }

    // Build exception object
    const exception = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      matchType,
      matchValue,
      overrideAnswer,
      overrideComment,
      questionNumber: questionNumber || null,
      createdAt: new Date().toISOString()
    };

    exceptions.push(exception);
    saveSettings(() => flashStatus('Exception saved.'));
    renderExceptions();

    // Clear form
    matchValueInput.value = '';
    questionNumberInput.value = '';
    overrideCommentInput.value = '';
    matchValueInput.focus();

  }

  /**
   * Delete an exception by its ID.
   */
  function deleteException(id) {
    exceptions = exceptions.filter(e => e.id !== id);
    saveSettings(() => flashStatus('Exception removed.'));
    renderExceptions();
    const nextButton = exceptionsList.querySelector('button') || document.querySelector('#exceptionEditor summary');
    nextButton.focus();
  }

  /**
   * Render the exceptions list in the UI.
   */
  function renderExceptions() {
    exceptionCount.textContent = exceptions.length ? `${exceptions.length} saved` : '';
    emptyState.hidden = exceptions.length > 0;
    exceptionsList.replaceChildren();

    const typeLabels = { teacher: 'Teacher', subject: 'Course', question_text: 'Question' };
    for (const exception of exceptions) {
      const item = document.createElement('li');
      item.className = 'exception-item';
      const details = document.createElement('div');
      const name = document.createElement('p');
      const title = document.createElement('strong');
      const meta = document.createElement('p');
      meta.className = 'hint';
      title.textContent = exception.matchValue;
      name.append(title);
      const question = exception.questionNumber ? ` · Question ${exception.questionNumber}` : '';
      const comment = exception.overrideComment ? ` · ${exception.overrideComment}` : '';
      meta.textContent = `${typeLabels[exception.matchType] || 'Match'}${question} · ${getAnswerLabel(exception.overrideAnswer)}${comment}`;
      details.append(name, meta);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button danger';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove exception for ${exception.matchValue}`);
      remove.addEventListener('click', () => deleteException(exception.id));
      item.append(details, remove);
      exceptionsList.append(item);
    }
  }

  function flashStatus(message, isError = false) {
    clearTimeout(flashStatus.timer);
    statusText.textContent = message;
    statusText.toggleAttribute('data-error', isError);
    statusText.hidden = false;
    flashStatus.timer = setTimeout(() => {
      statusText.hidden = true;
      statusText.textContent = '';
    }, 4000);
  }

  /**
   * Get human-readable label for an answer code.
   */
  function getAnswerLabel(code) {
    const labels = {
      A: 'Strongly Agree',
      B: 'Agree',
      C: 'Disagree',
      D: 'Strongly Disagree'
    };
    return labels[code] || code;
  }

})();
