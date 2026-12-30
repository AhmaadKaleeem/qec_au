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
  const exceptionTarget     = document.getElementById('exceptionTarget');
  const formChoice          = document.getElementById('formChoice');
  const matchValueSelect    = document.getElementById('matchValue');
  const matchNote           = document.getElementById('matchNote');
  const overrideAnswer      = document.getElementById('overrideAnswer');
  const exceptionsList      = document.getElementById('exceptionsList');
  const welcome = document.getElementById('welcomeNishan');
  if (welcome) {
    import('../bookmark/nishan.js').then(({ greetWithNishan }) => greetWithNishan(welcome));
  }
  const statusText          = document.getElementById('statusText');
  const exceptionEditor     = document.getElementById('exceptionEditor');
  const editorSummary       = document.getElementById('editorSummary');
  const cancelEditButton    = document.getElementById('cancelEdit');

  const { FORMS, COMMENT_BOXES, MAX_COMMENT_CHARS, QEC_URL, normalizeException, defaultComment, shortName } = QecSettings;
  const ANSWERS = ['A', 'B', 'C', 'D'];
  const SAVE_DELAY_MS = 300;

  // ── State ──────────────────────────────────────────────────
  let exceptions = [];
  let editingId = null;
  let saveTimer;
  let legacyComment = '';
  let listRequest = 0;
  const typedName = document.getElementById('typedName');
  const toggleName = document.getElementById('toggleName');
  const refreshNames = document.getElementById('refreshNames');
  const fillMode = document.getElementById('fillMode');
  const fillSpeed = document.getElementById('fillSpeed');
  const modes = {
    review: ['Start', 'It waits at each form. You press Send.'],
    single: ['Fill this form', 'It fills the open form. You send it on the portal.'],
    auto: ['Fill and send all forms', 'It sends every form without waiting. You cannot undo this.']
  };

  function selectedMode() {
    return document.querySelector('[name=mode]:checked').value;
  }

  function showMode() {
    const [action, description] = modes[selectedMode()];
    startAutonomousBtn.textContent = action;
    document.getElementById('runDescription').textContent = description;
  }

  fillMode.addEventListener('change', showMode);
  fillSpeed.addEventListener('change', () => {
    saveSettings(() => flashStatus(fillMode.disabled ? 'Speed changes on the next form.' : 'Speed saved.'));
  });
  showMode();

  async function askPortal(message) {
    if (chrome.runtime.portal) return chrome.runtime.portal(message);
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return chrome.tabs.sendMessage(tab.id, message);
  }

  let defaultForms;
  let exceptionForms;

  // ── Initialize ─────────────────────────────────────────────
  loadSettings();

  // ── Event Listeners ────────────────────────────────────────

  const main = document.querySelector('main');
  const settingsView = document.getElementById('settingsView');
  const aboutView = document.getElementById('aboutView');
  const aboutButton = document.getElementById('aboutButton');
  const guide = document.getElementById('guide');
  const guideTitle = document.getElementById('guideTitle');
  const guideButton = document.getElementById('guideButton');
  const guideNext = document.getElementById('guideNext');
  const guideSkip = document.getElementById('guideSkip');
  const runControls = document.getElementById('runControls');
  const guideParts = [document.getElementById('ratingChoice'), document.getElementById('modeChoice'), runControls];
  let guideStep = 0;
  let settingsScroll = 0;

  function showAbout(isOpen) {
    if (isOpen) settingsScroll = main.scrollTop;
    settingsView.hidden = runControls.hidden = isOpen;
    aboutView.hidden = !isOpen;
    aboutButton.setAttribute('aria-expanded', String(isOpen));
    main.scrollTop = isOpen ? 0 : settingsScroll;
  }

  aboutButton.setAttribute('aria-controls', aboutView.id);
  aboutButton.setAttribute('aria-expanded', 'false');
  aboutButton.addEventListener('click', () => {
    const isOpening = aboutView.hidden;
    showAbout(isOpening);
    if (isOpening) aboutView.querySelector('h2').focus({ preventScroll: true });
  });
  document.getElementById('backButton').addEventListener('click', () => {
    showAbout(false);
    aboutButton.focus({ preventScroll: true });
  });

  /** Points at one real control at a time. The other controls wait. */
  function showGuide(step) {
    guideStep = step;
    guide.hidden = false;
    guideParts.forEach((part, i) => { part.inert = i !== step; });
    const [title, text] = [
      ['Pick your rating.', 'Press the one you want. It fills every question for you.'],
      ['Pick how to send.', 'Keep Check each form if you want to look before you send.'],
      [`Press ${startAutonomousBtn.textContent}.`, selectedMode() === 'single' ? modes.single[1] : `Your forms open and fill. ${modes[selectedMode()][1]}`]
    ][step];
    document.getElementById('guideCount').textContent = `Step ${step + 1} of ${guideParts.length}`;
    guideTitle.textContent = title;
    document.getElementById('guideText').textContent = text;
    const isLast = step === guideParts.length - 1;
    guideNext.textContent = isLast ? 'Got it' : 'Next';
    guideSkip.hidden = isLast;
    guideParts[step].scrollIntoView({ block: 'nearest' });
  }

  function hideGuide() {
    guide.hidden = true;
    guideParts.forEach(part => { part.inert = false; });
  }

  // The saved rating tells the next visit that this student has seen the guide.
  function finishGuide() {
    hideGuide();
    saveSettings();
    startAutonomousBtn.focus();
  }

  guideButton.addEventListener('click', () => {
    if (hasOpenEditor()) return;
    showAbout(false);
    showGuide(0);
    guideTitle.focus({ preventScroll: true });
  });
  guideNext.addEventListener('click', () => {
    if (guideStep === guideParts.length - 1) {
      finishGuide();
      return;
    }
    showGuide(guideStep + 1);
    guideTitle.focus({ preventScroll: true });
  });
  guideSkip.addEventListener('click', finishGuide);

  function hasOpenEditor() {
    if (!exceptionEditor.open && !editingId) return false;
    exceptionEditor.open = true;
    flashStatus('Save or cancel this change first.', true);
    editorSummary.scrollIntoView();
    return true;
  }

  chrome.runtime.sendMessage({ type: 'QEC_USAGE_OPEN' }).catch(() => {});

  // Global default change
  defaultAnswers.addEventListener('change', () => {
    defaultForms.refresh();
    exceptionForms.refresh();
    saveSettings(() => flashStatus('Saved.'));
  });
  overrideAnswer.addEventListener('change', () => exceptionForms.refresh());

  startAutonomousBtn.addEventListener('click', () => {
    if (hasOpenEditor()) return;
    hideGuide();
    startAutonomousBtn.disabled = true;
    saveSettings(startRun);
  });

  async function startRun() {
    if (selectedMode() === 'single') {
      startAutonomousBtn.disabled = true;
      try {
        const count = await askPortal({ type: 'QEC_SINGLE' });
        flashStatus(count ? 'Filled. Review the form on the portal.' : 'Choose a course or teacher on the portal first.', !count);
      } catch {
        flashStatus('Open a QEC form and refresh the tab first.', true);
      } finally {
        startAutonomousBtn.disabled = false;
      }
      return;
    }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      startAutonomousBtn.disabled = false;
      flashStatus('Open the QEC portal in this window first.', true);
      return;
    }
    fillMode.disabled = true;
    chrome.storage.local.set({ qecAutoTab: tab.id, qecAutoMode: true, qecAutoReview: selectedMode() === 'review', qecAutoPaused: false, qecAutoStarted: true, qecAutoStartedAt: Date.now(), qecAutoCat: 0, qecAutoRedirects: 0, qecAutoLastSubmit: '' }, () => {
      startAutonomousBtn.hidden = true;
      pauseBtn.hidden = false;
      pauseBtn.textContent = 'Pause';
      stopBtn.hidden = false;
      chrome.tabs.update(tab.id, { url: QEC_URL + FORMS.p1.page });
    });
  }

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
          flashStatus('Paused. Press Resume to continue.');
        });
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0, qecAutoRedirects: 0, qecAutoLastSubmit: '' }, () => {
      startAutonomousBtn.hidden = false;
      fillMode.disabled = false;
      showMode();
      startAutonomousBtn.disabled = false;
      pauseBtn.hidden = true;
      stopBtn.hidden = true;
      flashStatus('Stopped');
    });
  });

  // On popup open, reflect current state
  chrome.storage.local.get(['qecAutoMode', 'qecAutoPaused', 'qecAutoReview'], (data) => {
    if (data.qecAutoMode) {
      fillMode.querySelector(data.qecAutoReview ? '[value=review]' : '[value=auto]').checked = true;
      fillMode.disabled = true;
      showMode();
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

  // The review card can stop the run while the panel is still open.
  chrome.storage.onChanged?.addListener((changes, area) => {
    if (area === 'local' && changes.qecAutoMode?.newValue === false) {
      fillMode.disabled = false;
      startAutonomousBtn.hidden = false;
      startAutonomousBtn.disabled = false;
      pauseBtn.hidden = stopBtn.hidden = true;
      showMode();
    }
  });

  document.getElementById('exceptionForm').addEventListener('submit', (event) => {
    event.preventDefault();
    addException();
  });
  matchValueSelect.addEventListener('change', () => matchValueSelect.removeAttribute('aria-invalid'));
  formChoice.addEventListener('change', () => {
    typedName.value = '';
    showList();
  });
  refreshNames.onclick = () => showList(matchValueSelect.value, matchValueSelect.selectedOptions[0]?.dataset.course, true);
  toggleName.onclick = () => {
    if (typedName.hidden) enterName();
    else showList();
  };
  exceptionEditor.addEventListener('toggle', () => {
    if (!exceptionEditor.open && editingId) resetEditor();
    if (exceptionEditor.open && !editingId) {
      if (typedName.hidden) showList(matchValueSelect.value, matchValueSelect.selectedOptions[0]?.dataset.course);
      editorSummary.scrollIntoView({ block: 'start' });
    }
  });
  for (const section of [document.getElementById('moreOptions'), document.getElementById('customize')]) {
    section.addEventListener('toggle', () => {
      if (section.open) section.scrollIntoView({ block: 'start' });
    });
  }
  cancelEditButton.addEventListener('click', () => {
    resetEditor();
    exceptionEditor.open = false;
    editorSummary.focus();
  });

  // ── Functions ──────────────────────────────────────────────

  /**
   * Load settings from chrome.storage.sync and populate the UI.
   */
  function loadSettings() {
    const textKeys = Object.keys(FORMS).map(form => `qecQuestions_${form}`);
    const settingKeys = ['fillSpeed', 'globalDefault', 'globalDefaultComment', 'comments', 'questions', 'exceptions'];
    chrome.storage.local.get(textKeys, (live) => {
      chrome.storage.sync.get(settingKeys, (data) => {
        // Older or invalid settings fall back to the first answer.
        const choices = Array.from(defaultAnswers.querySelectorAll('input'));
        const savedAnswer = choices.find(choice => choice.value === data.globalDefault);
        (savedAnswer || choices[0]).checked = true;
        if (['slow', 'normal', 'fast'].includes(data.fillSpeed)) fillSpeed.value = data.fillSpeed;
        defaultAnswers.disabled = false;
        if (!savedAnswer) showGuide(0);

        defaultForms = buildForms('defaultForms', live, {
          isException: false,
          baseAnswer: mainAnswer,
          onChange: saveSettingsSoon
        });
        exceptionForms = buildForms('exceptionForms', live, {
          isException: true,
          baseAnswer: () => pickedAnswer() || mainAnswer()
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

  function pickedAnswer() {
    return overrideAnswer.querySelector(':checked').value;
  }

  /**
   * Save current settings to chrome.storage.sync.
   */
  function saveSettings(onSaved) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    chrome.storage.sync.set({
      fillSpeed: fillSpeed.value,
      globalDefault: mainAnswer(),
      globalDefaultComment: legacyComment,
      comments: defaultForms.getComments(),
      questions: defaultForms.getQuestions(),
      exceptions: exceptions
    }, () => {
      if (chrome.runtime.lastError) {
        startAutonomousBtn.disabled = false;
        console.error('[QEC Popup] Save error:', chrome.runtime.lastError);
        flashStatus('Could not save your settings.', true);
      } else {
        onSaved?.();
      }
    });
  }

  window.addEventListener('pagehide', () => {
    if (saveTimer) saveSettings();
  });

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
      details.name = containerId;
      const summary = document.createElement('summary');
      const name = document.createElement('span');
      name.textContent = label;
      const state = document.createElement('span');
      state.className = 'hint';
      summary.append(name, state);
      const key = document.createElement('p');
      key.className = 'hint answer-key';
      key.textContent = ANSWERS.map(answer => `${answer} ${getAnswerLabel(answer)}`).join(' · ');
      details.append(summary);
      const heading = document.createElement('h3');
      heading.className = 'comments-title';
      heading.textContent = 'Remarks';
      details.append(heading);
      for (const box of boxes) {
        comments[box] = createCommentField(`${containerId}-${box}`, box, isException, onChange);
        details.append(comments[box].element);
      }
      const single = document.createElement('details');
      single.className = 'single-questions';
      const singleSummary = document.createElement('summary');
      const singleState = document.createElement('span');
      singleState.className = 'hint';
      singleSummary.append('Change single questions ', singleState);
      single.append(singleSummary, key);
      details.append(single);

      const liveTexts = live[`qecQuestions_${form}`];
      const count = Math.max(liveTexts?.length || 0, questions.length);
      questionRows[form] = [];
      for (let i = 0; i < count; i++) {
        const text = `${i + 1}. ${liveTexts?.[i] || questions[i]}`;
        const row = createQuestionRow(`${containerId}-${form}-${i}`, text, baseAnswer, () => {
          updateState();
          onChange?.();
        });
        questionRows[form].push(row);
        single.append(row.element);
      }

      container.append(details);

      function updateState() {
        const changed = questionRows[form].filter(row => row.isChanged()).length;
        state.textContent = changed ? `${changed} changed` : '';
        singleState.textContent = state.textContent || `${count} questions`;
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
            if (row.get() && !row.element.closest('.form-section').hidden) {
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
          if (field.get() && !field.element.parentElement.hidden) {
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
      },
      // Without a form, all three sections show.
      showOnly(form) {
        Array.from(container.children).forEach((details, i) => {
          details.hidden = !!form && Object.keys(FORMS)[i] !== form;
        });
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
    text.placeholder = isException ? 'Use my default remarks' : presets[0];
    const ready = document.createElement('select');
    ready.className = 'ready';
    ready.setAttribute('aria-label', `${label}: ready comments`);
    ready.append(new Option('Choose a suggested remark', ''));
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

  async function readList(form, refresh) {
    try {
      const list = await askPortal({ type: 'QEC_OPTIONS', form, refresh });
      if (Array.isArray(list)) return list;
    } catch { /* The extension can also open the form from another tab. */ }
    return QecSettings.fetchOptions(form);
  }

  function setManual(manual) {
    typedName.hidden = !manual;
    refreshNames.hidden = manual;
    matchValueSelect.hidden = manual;
    toggleName.textContent = manual ? 'Choose from list' : 'Enter manually';
    document.getElementById('matchLabel').htmlFor = manual ? 'typedName' : 'matchValue';
  }

  function enterName() {
    listRequest++;
    setManual(true);
    matchNote.textContent = 'Type the full name as shown on the form.';
    typedName.focus();
  }

  async function showList(chosen = '', course = '', refresh = false) {
    const request = ++listRequest;
    const form = formChoice.querySelector(':checked').value;
    const kind = form === 'p10' ? 'teacher' : 'course';
    setManual(false);
    exceptionForms.showOnly(form);
    document.getElementById('matchLabel').textContent = form === 'p10' ? 'Teacher' : 'Course';
    matchValueSelect.removeAttribute('aria-invalid');
    matchNote.textContent = 'Reading the portal…';
    matchValueSelect.disabled = true;
    matchValueSelect.replaceChildren(new Option('Loading…', ''));
    const list = await readList(form, refresh).catch(() => undefined);
    if (request !== listRequest) return;
    matchValueSelect.replaceChildren(new Option('Choose a ' + kind, ''));
    function add(text, value) {
      const option = new Option(shortName(text) + (value ? ' · ' + shortName(value) : ''), text);
      if (value) option.dataset.course = value;
      matchValueSelect.add(option);
      if (text === chosen && (!course || value === course)) option.selected = true;
    }
    for (const { text, value } of list || []) add(text, form === 'p10' && value !== text ? value : '');
    if (chosen && !matchValueSelect.value) add(chosen, course);
    matchValueSelect.disabled = matchValueSelect.length === 1;
    matchNote.textContent = !list ? 'Couldn’t read this form. Open it in the portal or enter a name.'
      : list.length ? '' : 'No pending ' + kind + 's listed. Refresh or enter a name.';
    if (kind === 'course' && list?.length) {
      const teachers = await readList('p10', refresh).catch(() => undefined);
      if (request !== listRequest || !teachers) return;
      for (const option of matchValueSelect.options) {
        const teacher = teachers.find(item => item.value === option.value);
        if (teacher && option.value) option.text += ' · ' + teacher.text;
      }
    }
  }

  function resetEditor() {
    editingId = null;
    document.getElementById('exceptionForm').reset();
    exceptionTarget.hidden = false;
    exceptionForms.setQuestions({});
    exceptionForms.setComments({});
    exceptionForms.close();
    editorSummary.textContent = 'Rate one course or teacher differently';
    setManual(false);
    matchValueSelect.replaceChildren();
    typedName.removeAttribute('aria-invalid');
  }

  function editException(entry) {
    resetEditor();
    editingId = entry.id;
    // An older exception has a typed name for all three forms, so there is no list to pick from.
    exceptionTarget.hidden = !entry.form;
    if (entry.form) {
      formChoice.querySelector(`[value=${entry.form}]`).checked = true;
      if (entry.manual) {
        exceptionForms.showOnly(entry.form);
        document.getElementById('matchLabel').textContent = entry.form === 'p10' ? 'Teacher' : 'Course';
        typedName.value = entry.matchValue;
        enterName();
      } else showList(entry.matchValue, entry.courseValue);
    } else {
      exceptionForms.showOnly();
    }
    overrideAnswer.querySelector(`[value="${entry.answer || ''}"]`).checked = true;
    exceptionForms.setQuestions(entry.questions);
    const written = Object.keys(COMMENT_BOXES).map(box => [box, entry.comments?.[box] ?? entry.comments?.all]);
    exceptionForms.setComments(Object.fromEntries(written));
    editorSummary.textContent = `Edit ${shortName(entry.matchValue)}`;
    exceptionEditor.open = true;
    if (!entry.manual) overrideAnswer.querySelector(':checked').focus();
    editorSummary.scrollIntoView({ block: 'start' });
  }

  /**
   * Save the editor as an exception. One teacher or course keeps one entry per form.
   */
  function addException() {
    const form = formChoice.querySelector(':checked').value;
    const older = exceptions.find(entry => entry.id === editingId && !entry.form);
    if (!older && typedName.hidden && matchValueSelect.disabled) {
      flashStatus('Choose a name from the list or enter it manually.', true);
      toggleName.focus();
      return;
    }
    const target = older
      ? { matchType: older.matchType, matchValue: older.matchValue }
      : { form, matchType: form === 'p10' ? 'teacher' : 'subject', matchValue: typedName.hidden ? matchValueSelect.value : typedName.value.trim() };
    if (!older && !typedName.hidden) target.manual = true;
    const course = matchValueSelect.selectedOptions[0]?.dataset.course;
    if (!older && typedName.hidden && course) target.courseValue = course;
    const answer = pickedAnswer();

    if (!target.matchValue) {
      const field = typedName.hidden ? matchValueSelect : typedName;
      field.setAttribute('aria-invalid', 'true');
      (field.disabled ? toggleName : field).focus();
      flashStatus(`Choose a ${form === 'p10' ? 'teacher' : 'course'} first.`, true);
      return;
    }

    const questions = exceptionForms.getQuestions();
    const comments = exceptionForms.getComments();
    if (!answer && !Object.keys(questions).length && !Object.keys(comments).length) {
      overrideAnswer.querySelector(':checked').focus();
      flashStatus('Choose a rating or write a remark first.', true);
      return;
    }

    const isSameTarget = entry => entry.id === editingId
      || (!older && entry.form === form && entry.matchValue === target.matchValue && entry.courseValue === target.courseValue);
    const entry = {
      id: exceptions.find(isSameTarget)?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ...target,
      answer,
      questions,
      comments
    };
    exceptions = [...exceptions.filter(other => !isSameTarget(other)), entry];
    saveSettings(() => {
      flashStatus('Saved.');
      renderExceptions();
      resetEditor();
      exceptionEditor.open = false;
      editorSummary.focus();
    });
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
    exceptionsList.replaceChildren();
    document.getElementById('optionsHint').textContent = exceptions.length ? `${exceptions.length} rated differently` : 'One teacher, remarks, speed';

    for (const exception of exceptions) {
      const item = document.createElement('li');
      item.className = 'exception-item';
      const details = document.createElement('div');
      const name = document.createElement('p');
      const title = document.createElement('strong');
      const meta = document.createElement('p');
      meta.className = 'hint';
      title.textContent = shortName(exception.matchValue) || exception.questionText || 'Every form';
      if (exception.courseValue) title.textContent += ' · ' + shortName(exception.courseValue);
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
    const parts = exception.form ? [FORMS[exception.form].label] : [];
    if (exception.answer) {
      parts.push(getAnswerLabel(exception.answer));
    }
    const singles = Object.values(exception.questions || {}).flatMap(Object.keys).length;
    if (singles) {
      parts.push(`${singles} ${singles === 1 ? 'question' : 'questions'} changed`);
    }
    if (Object.keys(exception.comments || {}).length) {
      parts.push('Custom remarks');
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
      A: 'Strongly agree',
      B: 'Agree',
      C: 'Disagree',
      D: 'Strongly disagree'
    };
    return labels[code] || code;
  }

})();
