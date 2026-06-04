/* ============================================================
   QEC Auto-Filler — Popup Script
   ============================================================
   Manages the popup UI: global default selection, exception
   CRUD operations, and persistence via chrome.storage.sync.
   ============================================================ */

(function () {
  'use strict';

  // ── DOM References ─────────────────────────────────────────
  const globalDefaultSelect = document.getElementById('globalDefault');
  const globalDefaultCommentInput = document.getElementById('globalDefaultComment');
  const defaultIndicator    = document.getElementById('defaultIndicator');
  const startAutonomousBtn  = document.getElementById('startAutonomousBtn');
  const pauseBtn            = document.getElementById('pauseBtn');
  const stopBtn             = document.getElementById('stopBtn');
  const matchTypeSelect     = document.getElementById('matchType');
  const matchValueInput     = document.getElementById('matchValue');
  const questionNumberInput = document.getElementById('questionNumber');
  const overrideAnswerSelect = document.getElementById('overrideAnswer');
  const overrideCommentInput = document.getElementById('overrideComment');
  const addExceptionBtn     = document.getElementById('addExceptionBtn');
  const exceptionsList      = document.getElementById('exceptionsList');
  const emptyState          = document.getElementById('emptyState');
  const exceptionCountBadge = document.getElementById('exceptionCount');
  const statusText          = document.getElementById('statusText');

  // ── State ──────────────────────────────────────────────────
  let exceptions = [];

  // ── Initialize ─────────────────────────────────────────────
  loadSettings();

  // ── Event Listeners ────────────────────────────────────────

  // Global default change
  globalDefaultSelect.addEventListener('change', () => {
    const value = globalDefaultSelect.value;
    defaultIndicator.textContent = value;
    saveSettings();
    flashStatus(`Default set to ${value} — ${getAnswerLabel(value)}`);
  });

  globalDefaultCommentInput.addEventListener('input', () => {
    saveSettings();
  });

  startAutonomousBtn.addEventListener('click', () => {
    saveSettings();
    chrome.storage.local.set({ qecAutoMode: true, qecAutoPaused: false, qecAutoStarted: true, qecAutoCat: 0 }, () => {
      startAutonomousBtn.style.display = 'none';
      pauseBtn.style.display = '';
      pauseBtn.textContent = 'Pause';
      stopBtn.style.display = '';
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
          flashStatus('Paused - will stop after current form');
        });
      }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ qecAutoMode: false, qecAutoPaused: false, qecAutoStarted: false, qecAutoCat: 0 }, () => {
      startAutonomousBtn.style.display = '';
      startAutonomousBtn.textContent = 'Start Filling';
      startAutonomousBtn.disabled = false;
      pauseBtn.style.display = 'none';
      stopBtn.style.display = 'none';
      flashStatus('Stopped');
    });
  });

  // On popup open, reflect current state
  chrome.storage.local.get(['qecAutoMode', 'qecAutoPaused'], (data) => {
    if (data.qecAutoMode) {
      startAutonomousBtn.style.display = 'none';
      pauseBtn.style.display = '';
      pauseBtn.textContent = data.qecAutoPaused ? 'Resume' : 'Pause';
      stopBtn.style.display = '';
    } else {
      startAutonomousBtn.style.display = '';
      pauseBtn.style.display = 'none';
      stopBtn.style.display = 'none';
    }
  });

  // Update placeholder text based on match type
  matchTypeSelect.addEventListener('change', () => {
    const type = matchTypeSelect.value;
    const placeholders = {
      teacher: 'e.g. "Dr. Smith" or "Ahmed"',
      subject: 'e.g. "Calculus" or "CS101"',
      question_text: 'e.g. "attendance" or "3" (question #)'
    };
    matchValueInput.placeholder = placeholders[type] || '';
  });

  // Add exception
  addExceptionBtn.addEventListener('click', addException);

  // Allow Enter key to add exception
  matchValueInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addException();
  });
  questionNumberInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addException();
  });

  // ── Functions ──────────────────────────────────────────────

  /**
   * Load settings from chrome.storage.sync and populate the UI.
   */
  function loadSettings() {
    chrome.storage.sync.get(['globalDefault', 'globalDefaultComment', 'exceptions'], (data) => {
      // Global default
      const gd = data.globalDefault || 'A';
      globalDefaultSelect.value = gd;
      defaultIndicator.textContent = gd;
      
      globalDefaultCommentInput.value = data.globalDefaultComment || '';

      // Exceptions
      exceptions = Array.isArray(data.exceptions) ? data.exceptions : [];
      renderExceptions();

      flashStatus('Settings loaded');
    });
  }

  /**
   * Save current settings to chrome.storage.sync.
   */
  function saveSettings() {
    chrome.storage.sync.set({
      globalDefault: globalDefaultSelect.value,
      globalDefaultComment: globalDefaultCommentInput.value.trim(),
      exceptions: exceptions
    }, () => {
      if (chrome.runtime.lastError) {
        console.error('[QEC Popup] Save error:', chrome.runtime.lastError);
        flashStatus('Error saving!', true);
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

    // Validation
    if (!matchValue) {
      matchValueInput.classList.add('shake');
      matchValueInput.focus();
      setTimeout(() => matchValueInput.classList.remove('shake'), 400);
      flashStatus('Please enter a match value', true);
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
    saveSettings();
    renderExceptions();

    // Clear form
    matchValueInput.value = '';
    questionNumberInput.value = '';
    overrideCommentInput.value = '';
    matchValueInput.focus();

    flashStatus(`Exception added: ${matchType} → ${overrideAnswer}`);
  }

  /**
   * Delete an exception by its ID.
   */
  function deleteException(id) {
    exceptions = exceptions.filter(e => e.id !== id);
    saveSettings();
    renderExceptions();
    flashStatus('Exception removed');
  }

  /**
   * Render the exceptions list in the UI.
   */
  function renderExceptions() {
    // Update badge
    exceptionCountBadge.textContent = exceptions.length;

    // Clear existing items (preserve empty state element)
    const items = exceptionsList.querySelectorAll('.exception-item');
    items.forEach(item => item.remove());

    // Show/hide empty state
    if (exceptions.length === 0) {
      emptyState.style.display = '';
      return;
    }
    emptyState.style.display = 'none';

    // Render each exception
    exceptions.forEach(exc => {
      const item = document.createElement('div');
      item.className = 'exception-item';
      item.dataset.id = exc.id;

      const typeLabels = {
        teacher: 'Teacher',
        subject: 'Subject',
        question_text: 'Question'
      };

      const qInfo = exc.questionNumber ? ` (Q${exc.questionNumber})` : '';
      const commentInfo = exc.overrideComment ? ` | Comment: ${escapeHtml(exc.overrideComment)}` : '';

      item.innerHTML = `
        <span class="exception-item__type exception-item__type--${exc.matchType}">
          ${typeLabels[exc.matchType] || exc.matchType}
        </span>
        <div class="exception-item__details">
          <div class="exception-item__value" title="${escapeHtml(exc.matchValue)}">${escapeHtml(exc.matchValue)}${qInfo}</div>
          <div class="exception-item__meta">Override → ${getAnswerLabel(exc.overrideAnswer)}${commentInfo}</div>
        </div>
        <div class="exception-item__answer">${exc.overrideAnswer}</div>
        <button class="exception-item__delete" title="Remove exception">✕</button>
      `;

      // Delete button handler
      item.querySelector('.exception-item__delete').addEventListener('click', () => {
        item.style.opacity = '0';
        item.style.transform = 'translateX(10px)';
        item.style.transition = 'all 0.2s ease';
        setTimeout(() => deleteException(exc.id), 200);
      });

      exceptionsList.appendChild(item);
    });
  }

  /**
   * Flash a status message in the status bar (now disabled/silent).
   */
  function flashStatus(message, isError = false) {
    if (!statusText) return; // Status bar was removed
    statusText.textContent = message;
    const dot = document.querySelector('.status-bar__dot');
    if (!dot) return;
    if (isError) {
      dot.style.background = '#ef4444';
      dot.style.boxShadow = '0 0 6px rgba(239, 68, 68, 0.5)';
    } else {
      dot.style.background = '#10b981';
      dot.style.boxShadow = '0 0 6px rgba(16, 185, 129, 0.5)';
    }
    // Reset after a few seconds
    clearTimeout(flashStatus._timer);
    flashStatus._timer = setTimeout(() => {
      if (statusText) statusText.textContent = 'Ready';
      if (dot) {
        dot.style.background = '#10b981';
        dot.style.boxShadow = '0 0 6px rgba(16, 185, 129, 0.5)';
      }
    }, 3000);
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

  /**
   * Escape HTML to prevent XSS in rendered exception values.
   */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

})();
