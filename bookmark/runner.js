/* ============================================================
   QEC Auto-Filler — Bookmark Runner
   ============================================================
   build.mjs puts this file and the extension's own popup and
   content scripts into one javascript: link. The runner gives
   those scripts the chrome.* calls that they need.
   The build defines SETTINGS_JS, POPUP_HTML, CONTENT_JS, INJECT_JS, CONTENT_CSS, LOGO, pageScale.
   ============================================================ */

const PORTAL_ORIGIN = 'https://portals.au.edu.pk';
const START_URL = `${PORTAL_ORIGIN}/qec/p1.aspx`;
const SERVER = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1';
const STORE_KEY = 'qecAutoFiller';
const LOAD_TIMEOUT_MS = 60000;
const NARROW_PX = 840;
const POPUP_PX = 560;

// Other portal pages, such as the student home page, have no evaluation form.
if (location.origin !== PORTAL_ORIGIN || !location.pathname.toLowerCase().startsWith('/qec/')) {
  location.href = START_URL;
} else if (window.qecBookmark) {
  window.qecBookmark.show();
} else {
  startBookmark();
}

function startBookmark() {
  // The run state stays in memory, so a page reload always ends a run.
  let runState = {};
  let frame = null;
  let loadTimer;
  let hasSubmitted = false;
  let knownAlerts = new Set();
  let pendingCount;
  let tellRunChange = () => {}; // The newest page listens here, so Nishan knows when a run ends.

  // ── Storage ──────────────────────────────────────────────
  const isRunKey = key => key.startsWith('qecAuto');

  function readStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function get(keys, done) {
    const all = { ...readStore(), ...runState };
    const found = Object.fromEntries(keys.filter(key => key in all).map(key => [key, all[key]]));
    queueMicrotask(() => done(found));
  }

  function set(values, done) {
    const saved = {};
    for (const [key, value] of Object.entries(values)) {
      (isRunKey(key) ? runState : saved)[key] = value;
    }
    updatePauseButton();
    if ('qecAutoMode' in values) {
      tellRunChange({ qecAutoMode: { newValue: values.qecAutoMode } });
    }
    let lastError;
    if (Object.keys(saved).length) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ ...readStore(), ...saved }));
      } catch (error) {
        lastError = error;
      }
    }
    queueMicrotask(() => {
      runtime.lastError = lastError;
      done?.();
      runtime.lastError = undefined;
    });
  }

  // ── chrome.* for the popup and the content script ────────
  const runtime = {
    lastError: undefined,
    async sendMessage(message) {
      if (message.type === 'QEC_USAGE_OPEN') {
        pendingCount ??= countBrowser().finally(() => { pendingCount = undefined; });
        await pendingCount;
      }
      if (message.type === 'QEC_RUN_DONE') {
        const response = await post('/runs');
        return response.status === 201 ? response.text() : undefined;
      }
      if (message.type === 'QEC_REVIEW') {
        const response = await post('/reviews', JSON.stringify(message.review));
        return response.json();
      }
      if (message.type === 'QEC_DEPARTMENTS') {
        const response = await post('/departments', message.typed);
        return response.json();
      }
    }
  };
  const popupChrome = {
    runtime,
    storage: { local: { get, set }, sync: { get, set } },
    tabs: {
      query: (_, done) => done([{ id: 0 }]),
      update: (_, { url }) => openFrame(url)
    }
  };
  const contentChrome = {
    runtime,
    storage: {
      onChanged: { addListener(listener) { tellRunChange = listener; } },
      sync: { get, set },
      local: {
        get,
        set(values, done) {
          const isEnding = runState.qecAutoMode && values.qecAutoMode === false;
          if (values.qecAutoLastSubmit) {
            hasSubmitted = true;
          }
          set(values, done);
          if (isEnding) {
            endRun();
          }
        }
      }
    }
  };

  function post(path, body) {
    return fetch(SERVER + path, {
      method: 'POST',
      body,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(5000)
    });
  }

  // One random ID per browser. A failed request uses the same ID on the next open.
  async function countBrowser() {
    const { qecUsage = {} } = readStore();
    if (qecUsage.counted) {
      return;
    }
    const id = qecUsage.id || crypto.randomUUID();
    set({ qecUsage: { id } });
    const response = await post('/profile', id);
    if (response.status === 204) {
      set({ qecUsage: { id, counted: true } });
    }
  }

  // ── Panel ────────────────────────────────────────────────
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { all: initial; }
    .run { position: fixed; inset: 0; z-index: 2147483000; width: 100%; height: 100%; border: 0; background: #fff; }
    .panel { position: fixed; top: 0; left: 0; z-index: 2147483001; width: 408px; transform-origin: 0 0;
      overflow: hidden; border: 1px solid #7f6ea8; border-radius: 10px; background: #07050b; color: #f5f1ff;
      box-shadow: 0 8px 28px rgb(7 5 11 / 40%); font: 14px/1.4 "Segoe UI", system-ui, sans-serif; }
    .panel:has(.popup[hidden]) { width: auto; max-width: 408px; }
    .bar { display: flex; align-items: center; padding: 4px 8px 4px 14px; cursor: grab; touch-action: none; user-select: none; }
    .bar:active { cursor: grabbing; }
    .bar::before { content: ""; width: 10px; height: 18px; background: radial-gradient(#7f6ea8 1.5px, #0000 2px) 0 0 / 5px 6px; }
    .bar img { margin: 0 8px 0 10px; filter: grayscale(1) invert(1) sepia(1) saturate(2.5); mix-blend-mode: screen; }
    .bar b { flex: 1; padding-right: 8px; font: 600 20px/1 Georgia, serif; letter-spacing: -.02em; white-space: nowrap; }
    button { min-height: 44px; padding: 0 9px; border: 0; background: none; color: #ddccff; font: inherit; font-weight: 600; cursor: pointer; }
    button:hover { text-decoration: underline; }
    button:focus-visible { outline: 2px solid #c3a6ff; outline-offset: -4px; }
    .message { margin: 0; padding: 10px 14px; background: #1a1427; color: #ff9c93; }
    .popup { display: block; width: 100%; border: 0; border-top: 1px solid #33294a; background: #0d0a14; }
    [hidden] { display: none !important; }
  </style>
  <section class="panel" aria-label="QEC Auto Filler">
    <div class="bar" title="Drag to move"><img src="${LOGO}" alt="" width="28" height="28" draggable="false"><b>QEC Auto Filler</b><button type="button" class="pause" hidden>Pause</button><button type="button" class="toggle" aria-expanded="true">Hide</button><button type="button" class="close">Close</button></div>
    <p class="message" role="alert" hidden></p>
    <iframe class="popup" title="QEC Auto Filler settings"></iframe>
  </section>`;
  const panel = root.querySelector('.panel');
  const bar = root.querySelector('.bar');
  const popup = root.querySelector('.popup');
  const toggle = root.querySelector('.toggle');
  const messageBox = root.querySelector('.message');
  const pauseButton = root.querySelector('.pause');

  // The place is in panel pixels, so the panel stays in the same place when the page zoom changes.
  const EDGE_PX = 12;
  let scale = 1;
  let spot = [EDGE_PX, EDGE_PX];
  let grab = null;

  /** Moves the panel. The part that must stay in the window is the full panel, or only its bar during a drag. */
  function place([left, top], mustShow = panel) {
    const limit = (value, room, size) => Math.max(0, Math.min(value, room / scale - size));
    spot = [limit(left, innerWidth, panel.offsetWidth), limit(top, innerHeight, mustShow.offsetHeight)];
    panel.style.transform = `scale(${scale}) translate(${spot[0]}px, ${spot[1]}px)`;
  }

  function fitToZoom() {
    scale = pageScale(window);
    popup.style.height = `${Math.min(POPUP_PX, innerHeight / scale - 80)}px`;
    for (const page of [document, frame?.contentDocument]) {
      page?.documentElement.style.setProperty('--qec-zoom', scale);
    }
    place(spot);
  }

  bar.addEventListener('pointerdown', event => {
    if (event.button === 0 && !event.target.closest('button')) {
      bar.setPointerCapture(event.pointerId);
      grab = [event.clientX / scale - spot[0], event.clientY / scale - spot[1]];
    }
  });
  bar.addEventListener('pointermove', event => {
    if (grab) {
      place([event.clientX / scale - grab[0], event.clientY / scale - grab[1]], bar);
    }
  });
  bar.addEventListener('lostpointercapture', () => { grab = null; });
  addEventListener('resize', fitToZoom);

  function showPopup(isOpen) {
    popup.hidden = !isOpen;
    toggle.textContent = isOpen ? 'Hide' : 'Show';
    toggle.setAttribute('aria-expanded', String(isOpen));
    place(spot);
  }

  function showMessage(text) {
    messageBox.textContent = text;
    messageBox.hidden = !text;
  }

  function updatePauseButton() {
    pauseButton.hidden = !runState.qecAutoMode;
    pauseButton.textContent = runState.qecAutoPaused ? 'Start' : 'Pause';
  }

  // A new document makes the popup read the run state again.
  function loadPopup() {
    popup.srcdoc = POPUP_HTML.replace('SETTINGS_JS', () => SETTINGS_JS);
  }

  toggle.addEventListener('click', () => showPopup(popup.hidden));
  // The popup owns the pause state, so press its button. It also works while the popup is hidden.
  pauseButton.addEventListener('click', () => {
    const isPausing = !runState.qecAutoPaused;
    popup.contentDocument.getElementById('pauseBtn').click();
    showMessage(isPausing && popup.hidden ? 'Pausing after the current form.' : '');
  });
  root.querySelector('.close').addEventListener('click', () => {
    stopRun('');
    frame?.remove();
    frame = null;
    host.remove();
  });

  // ── Run frame ────────────────────────────────────────────
  // The portal loads a new page after each form, and that would end a bookmark.
  // The run uses a frame, so this script stays alive in the page around it.
  function openFrame(url) {
    frame?.remove();
    showMessage('');
    hasSubmitted = false;
    knownAlerts = new Set();
    frame = document.createElement('iframe');
    frame.className = 'run';
    frame.title = 'QEC forms';
    // No allow-modals: a portal alert must not block the page before this script can read it.
    // The popup permissions let the link to the reviews open a normal tab.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
    frame.addEventListener('load', onFrameLoad);
    // An empty frame fires its own load event, so set the address first.
    frame.src = url;
    root.prepend(frame);
    startLoadTimer();
    if (innerWidth / scale < NARROW_PX) {
      showPopup(false);
    }
  }

  function startLoadTimer() {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => stopRun('The portal did not answer. Auto-fill stopped.'), LOAD_TIMEOUT_MS);
  }

  function onFrameLoad() {
    clearTimeout(loadTimer);
    const page = frame.contentDocument;
    if (!page || page.location.origin !== PORTAL_ORIGIN) {
      stopRun('The portal asked for a login or blocked this page. Log in to the portal, then click the bookmark again.');
      return;
    }

    const alerts = alertTexts(page);
    const newAlerts = alerts.filter(text => !knownAlerts.has(text));
    knownAlerts = new Set(alerts);
    if (hasSubmitted && runState.qecAutoMode) {
      hasSubmitted = false;
      if (newAlerts.length && !newAlerts.some(text => /saved successfully/i.test(text))) {
        stopRun(`Auto-fill stopped. The portal says: ${newAlerts[0]}`);
        return;
      }
      // Get a clean page. The content script stops if the portal still lists the same form.
      startLoadTimer();
      page.location.replace(page.location.href.split('#')[0]);
      return;
    }

    frame.contentWindow.addEventListener('pagehide', () => {
      if (runState.qecAutoMode) {
        startLoadTimer();
      }
    });
    addContentScript(page, INJECT_JS);
  }

  // The sandbox drops an alert that runs while the page loads, so read it from the page source.
  function alertTexts(page) {
    const calls = Array.from(page.scripts)
      .flatMap(script => Array.from(script.textContent.matchAll(/\balert\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)));
    return calls.map(call => call[2].replace(/\\[nr]/g, ' ').replace(/\\(.)/g, '$1').trim());
  }

  function addContentScript(page, before = '') {
    if (page.getElementById('qec-autofill-fab')) {
      return;
    }
    const style = page.createElement('style');
    style.textContent = CONTENT_CSS;
    const script = page.createElement('script');
    script.textContent = `${before}{${SETTINGS_JS}${CONTENT_JS}}`;
    page.documentElement.style.setProperty('--qec-zoom', scale);
    page.head.append(style, script);
  }

  function endRun() {
    clearTimeout(loadTimer);
    loadPopup();
  }

  function stopRun(message) {
    runState = {};
    tellRunChange({ qecAutoMode: {} });
    updatePauseButton();
    showMessage(message);
    if (message) {
      showPopup(true);
    }
    endRun();
  }

  // The frame and the popup read their chrome.* object from here.
  window.qecBookmark = {
    popupChrome,
    contentChrome,
    show() {
      if (!host.isConnected) {
        document.documentElement.append(host);
        loadPopup();
      }
      showPopup(true);
    }
  };
  fitToZoom();
  addContentScript(document);
  window.qecBookmark.show();
}
