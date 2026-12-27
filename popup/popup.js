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
  const startAutonomousBtn  = document.getElementById('startAutonomousBtn');
  const pauseBtn            = document.getElementById('pauseBtn');
  const stopBtn             = document.getElementById('stopBtn');
  const matchValueInput     = document.getElementById('matchValue');
  const overrideAnswerSelect = document.getElementById('overrideAnswer');
  const exceptionsList      = document.getElementById('exceptionsList');
  const emptyState          = document.getElementById('emptyState');
  const exceptionCount = document.getElementById('exceptionCount');
  const statusText          = document.getElementById('statusText');
  const exceptionEditor     = document.getElementById('exceptionEditor');
  const editorSummary       = document.getElementById('editorSummary');
  const cancelEditButton    = document.getElementById('cancelEdit');

  const { FORMS, COMMENT_BOXES, MAX_COMMENT_CHARS, normalizeException, defaultComment } = QecSettings;
  const ANSWERS = ['A', 'B', 'C', 'D'];
  const SAVE_DELAY_MS = 300;

  // ── State ──────────────────────────────────────────────────
  let exceptions = [];
  let editingId = null;
  let saveTimer;
  let legacyComment = '';

  let defaultForms;
  let exceptionForms;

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
    defaultForms.refresh();
    exceptionForms.refresh();
    saveSettings(() => flashStatus('Saved.'));
  });
  overrideAnswerSelect.addEventListener('change', () => exceptionForms.refresh());

  startAutonomousBtn.addEventListener('click', () => {
    saveSettings();
    chrome.storage.local.set({ qecAutoMode: true, qecAutoPaused: false, qecAutoStarted: true, qecAutoStartedAt: Date.now(), qecAutoCat: 0, qecAutoRedirects: 0, qecAutoLastSubmit: '' }, () => {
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
          pauseBtn.textContent = 'Start';
          flashStatus('Pausing after the current form.');
        });
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0, qecAutoRedirects: 0, qecAutoLastSubmit: '' }, () => {
      startAutonomousBtn.hidden = false;
      startAutonomousBtn.textContent = 'Fill all forms';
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
      pauseBtn.textContent = data.qecAutoPaused ? 'Start' : 'Pause';
      stopBtn.hidden = false;
    } else {
      startAutonomousBtn.hidden = false;
      pauseBtn.hidden = true;
      stopBtn.hidden = true;
    }
  });

  document.getElementById('exceptionForm').addEventListener('submit', (event) => {
    event.preventDefault();
    addException();
  });
  matchValueInput.addEventListener('input', () => matchValueInput.removeAttribute('aria-invalid'));
  cancelEditButton.addEventListener('click', () => {
    resetEditor();
    exceptionEditor.open = false;
  });

  // ── Functions ──────────────────────────────────────────────

  /**
   * Load settings from chrome.storage.sync and populate the UI.
   */
  function loadSettings() {
    const textKeys = Object.keys(FORMS).map(form => `qecQuestions_${form}`);
    const settingKeys = ['globalDefault', 'globalDefaultComment', 'comments', 'questions', 'exceptions'];
    chrome.storage.local.get(textKeys, (live) => {
      chrome.storage.sync.get(settingKeys, (data) => {
        // Older or invalid settings fall back to the first answer.
        const choices = Array.from(defaultAnswers.querySelectorAll('input'));
        const savedAnswer = choices.find(choice => choice.value === data.globalDefault);
        (savedAnswer || choices[0]).checked = true;
        defaultAnswers.disabled = false;

        defaultForms = buildForms('defaultForms', live, {
          isException: false,
          baseAnswer: mainAnswer,
          onChange: saveSettingsSoon
        });
        exceptionForms = buildForms('exceptionForms', live, {
          isException: true,
          baseAnswer: () => overrideAnswerSelect.value || mainAnswer()
        });
        defaultForms.setQuestions(data.questions);
        const comments = Object.fromEntries(Object.keys(COMMENT_BOXES).map(box => [box, defaultComment(data, box)]));
        defaultForms.setComments(comments);
        exceptionForms.setComments({});
        legacyComment = data.globalDefaultComment || '';

        exceptions = Array.isArray(data.exceptions) ? data.exceptions.map(normalizeException) : [];
        renderExceptions();
        startAutonomousBtn.disabled = false;
      });
    });
  }

  function mainAnswer() {
    return defaultAnswers.querySelector(':checked').value;
  }

  /**
   * Save current settings to chrome.storage.sync.
   */
  function saveSettings(onSaved) {
    clearTimeout(saveTimer);
    chrome.storage.sync.set({
      globalDefault: mainAnswer(),
      globalDefaultComment: legacyComment,
      comments: defaultForms.getComments(),
      questions: defaultForms.getQuestions(),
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

  // Chrome limits how often an extension can write to sync storage.
  function saveSettingsSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveSettings, SAVE_DELAY_MS);
  }

  /**
   * Build one section per form: its questions and its comment boxes.
   * Text read from the portal replaces the built-in question text.
   */
  function buildForms(containerId, live, { isException, baseAnswer, onChange }) {
    const container = document.getElementById(containerId);
    const questionRows = {};
    const comments = {};
    const sections = [];

    for (const [form, { label, boxes, questions }] of Object.entries(FORMS)) {
      const details = document.createElement('details');
      details.className = 'form-section';
      const summary = document.createElement('summary');
      const name = document.createElement('span');
      name.textContent = label;
      const state = document.createElement('span');
      state.className = 'hint';
      summary.append(name, state);
      const key = document.createElement('p');
      key.className = 'hint answer-key';
      key.textContent = ANSWERS.map(answer => `${answer} ${getAnswerLabel(answer)}`).join(' · ');
      details.append(summary, key);

      const liveTexts = live[`qecQuestions_${form}`];
      const count = liveTexts?.length || questions.length;
      questionRows[form] = [];
      for (let i = 0; i < count; i++) {
        const text = `${i + 1}. ${liveTexts?.[i] || questions[i]}`;
        const row = createQuestionRow(`${containerId}-${form}-${i}`, text, baseAnswer, () => {
          updateState();
          onChange?.();
        });
        questionRows[form].push(row);
        details.append(row.element);
      }

      const heading = document.createElement('h3');
      heading.className = 'comments-title';
      heading.textContent = 'Comments';
      details.append(heading);
      for (const box of boxes) {
        comments[box] = createCommentField(`${containerId}-${box}`, box, isException, onChange);
        details.append(comments[box].element);
      }
      container.append(details);

      function updateState() {
        const changed = questionRows[form].filter(row => row.isChanged()).length;
        state.textContent = changed ? `${changed} changed` : `${count} questions`;
      }
      sections.push(updateState);
    }

    const allRows = () => Object.values(questionRows).flat();
    function refresh() {
      allRows().forEach(row => row.refresh());
      sections.forEach(updateState => updateState());
    }

    return {
      refresh,
      getQuestions() {
        const chosen = {};
        for (const [form, rows] of Object.entries(questionRows)) {
          rows.forEach((row, i) => {
            if (row.get()) {
              (chosen[form] ??= {})[i + 1] = row.get();
            }
          });
        }
        return chosen;
      },
      // Version 1.0 rules under "*" apply to every form.
      setQuestions(chosen) {
        for (const [form, rows] of Object.entries(questionRows)) {
          rows.forEach((row, i) => row.set(chosen?.[form]?.[i + 1] || chosen?.['*']?.[i + 1] || ''));
        }
        refresh();
      },
      getComments() {
        const written = {};
        for (const [box, field] of Object.entries(comments)) {
          if (field.get()) {
            written[box] = field.get();
          }
        }
        return written;
      },
      setComments(written) {
        for (const [box, field] of Object.entries(comments)) {
          field.set(written[box]);
        }
      },
      close() {
        container.querySelectorAll('details').forEach(details => { details.open = false; });
      }
    };
  }

  // A row stores a choice only when it differs from the answer it would get anyway.
  function createQuestionRow(groupName, text, baseAnswer, onChange) {
    const element = document.createElement('fieldset');
    element.className = 'question';
    const legend = document.createElement('legend');
    legend.textContent = text;
    const chips = document.createElement('div');
    chips.className = 'chips';
    let choice = '';

    const isChanged = () => choice !== '' && choice !== baseAnswer();
    const refresh = () => {
      const shown = choice || baseAnswer();
      for (const input of chips.querySelectorAll('input')) {
        input.checked = input.value === shown;
      }
      element.classList.toggle('changed', isChanged());
    };

    for (const answer of ANSWERS) {
      const label = document.createElement('label');
      label.title = getAnswerLabel(answer);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = groupName;
      input.value = answer;
      input.setAttribute('aria-label', getAnswerLabel(answer));
      input.addEventListener('change', () => {
        choice = answer === baseAnswer() ? '' : answer;
        refresh();
        onChange();
      });
      const letter = document.createElement('span');
      letter.textContent = answer;
      label.append(input, letter);
      chips.append(label);
    }
    element.append(legend, chips);

    return {
      element,
      refresh,
      isChanged,
      get: () => choice,
      set: (answer) => { choice = answer; }
    };
  }

  // The box shows the whole comment. The student edits it or picks a ready one.
  function createCommentField(id, box, isException, onChange) {
    const { label, presets } = COMMENT_BOXES[box];
    const element = document.createElement('div');
    const title = document.createElement('label');
    title.htmlFor = id;
    title.textContent = label;
    const text = document.createElement('textarea');
    text.id = id;
    text.rows = 2;
    text.maxLength = MAX_COMMENT_CHARS;
    text.placeholder = isException ? 'Same as everyone' : presets[0];
    const ready = document.createElement('select');
    ready.className = 'ready';
    ready.setAttribute('aria-label', `${label}: ready comments`);
    ready.append(new Option('Pick a ready comment', ''));
    for (const preset of presets) {
      ready.append(new Option(preset, preset));
    }
    ready.addEventListener('change', () => {
      text.value = ready.value;
      ready.value = '';
      onChange?.();
    });
    if (onChange) {
      text.addEventListener('input', onChange);
    }
    element.append(title, text, ready);

    return {
      element,
      get: () => text.value.trim(),
      set: (comment) => { text.value = comment ?? ''; }
    };
  }

  function resetEditor() {
    editingId = null;
    document.getElementById('exceptionForm').reset();
    exceptionForms.setQuestions({});
    exceptionForms.setComments({});
    exceptionForms.close();
    editorSummary.textContent = 'Add a teacher or course';
    cancelEditButton.hidden = true;
  }

  function editException(entry) {
    resetEditor();
    editingId = entry.id;
    matchValueInput.value = entry.matchValue;
    overrideAnswerSelect.value = entry.answer || '';
    exceptionForms.setQuestions(entry.questions);
    const written = Object.keys(COMMENT_BOXES).map(box => [box, entry.comments?.[box] ?? entry.comments?.all]);
    exceptionForms.setComments(Object.fromEntries(written));
    editorSummary.textContent = `Edit ${entry.matchValue}`;
    cancelEditButton.hidden = false;
    exceptionEditor.open = true;
    matchValueInput.focus();
  }

  /**
   * Save the editor as an exception. One teacher or course keeps one entry.
   */
  function addException() {
    const matchValue = matchValueInput.value.trim();
    const answer = overrideAnswerSelect.value;

    if (!matchValue) {
      matchValueInput.setAttribute('aria-invalid', 'true');
      matchValueInput.focus();
      flashStatus('Enter a teacher or course name.', true);
      return;
    }

    const questions = exceptionForms.getQuestions();
    const comments = exceptionForms.getComments();
    if (!answer && !Object.keys(questions).length && !Object.keys(comments).length) {
      overrideAnswerSelect.focus();
      flashStatus('Choose an answer or a comment.', true);
      return;
    }

    const isSameTarget = entry => entry.id === editingId
      || (entry.matchType !== 'all' && entry.matchValue.toLowerCase() === matchValue.toLowerCase());
    const previous = exceptions.find(isSameTarget);
    // Version 1.0 allowed rules for any form. The editor keeps the ones it does not show.
    if (previous?.questions?.['*'] && previous.id !== editingId) {
      questions['*'] = previous.questions['*'];
    }
    const entry = {
      id: previous?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      matchType: 'any',
      matchValue,
      answer,
      questions,
      comments
    };
    exceptions = [...exceptions.filter(other => !isSameTarget(other)), entry];
    saveSettings(() => flashStatus('Saved.'));
    renderExceptions();
    resetEditor();
    exceptionEditor.open = false;
    editorSummary.focus();
  }

  /**
   * Delete an exception by its ID.
   */
  function deleteException(id) {
    exceptions = exceptions.filter(e => e.id !== id);
    if (id === editingId) {
      resetEditor();
    }
    saveSettings(() => flashStatus('Removed.'));
    renderExceptions();
    const nextButton = exceptionsList.querySelector('button') || editorSummary;
    nextButton.focus();
  }

  /**
   * Render the exceptions list in the UI.
   */
  function renderExceptions() {
    exceptionCount.textContent = exceptions.length ? `${exceptions.length} saved` : '';
    emptyState.hidden = exceptions.length > 0;
    exceptionsList.replaceChildren();

    for (const exception of exceptions) {
      const item = document.createElement('li');
      item.className = 'exception-item';
      const details = document.createElement('div');
      const name = document.createElement('p');
      const title = document.createElement('strong');
      const meta = document.createElement('p');
      meta.className = 'hint';
      title.textContent = exception.matchValue || exception.questionText || 'Every form';
      name.append(title);
      meta.textContent = describeException(exception);
      details.append(name, meta);

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'text-button';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit ${title.textContent}`);
      edit.addEventListener('click', () => editException(exception));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button danger';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${title.textContent}`);
      remove.addEventListener('click', () => deleteException(exception.id));
      const actions = document.createElement('div');
      actions.className = 'item-actions';
      // A version 1.0 rule for every form has no editor. It can only be removed.
      actions.append(...(exception.matchType === 'all' ? [remove] : [edit, remove]));
      item.append(details, actions);
      exceptionsList.append(item);
    }
  }

  function describeException(exception) {
    const parts = [];
    if (exception.answer) {
      parts.push(getAnswerLabel(exception.answer));
    }
    const singles = Object.values(exception.questions || {}).flatMap(Object.keys).length;
    if (singles) {
      parts.push(`${singles} ${singles === 1 ? 'question' : 'questions'} changed`);
    }
    if (Object.keys(exception.comments || {}).length) {
      parts.push('Own comments');
    }
    return parts.join(' · ');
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
