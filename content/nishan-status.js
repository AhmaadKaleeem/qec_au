/* ============================================================
   QEC Auto-Filler — Nishan on the portal
   ============================================================
   Nishan stands on the Fill QEC button and shows the state of
   the run. The message box beside Nishan gives the words.
   build.mjs also puts this file into the bookmark link.
   ============================================================ */

(async () => {
  const { makeNishan } = await import(chrome.runtime.getURL('bookmark/nishan.js'));
  if (document.readyState === 'loading') {
    await new Promise(done => document.addEventListener('DOMContentLoaded', done, { once: true }));
  }
  if (document.getElementById('qec-nishan')) return;
  const toast = document.getElementById('qec-toast');
  const fillButton = document.getElementById('qec-autofill-fab');
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WORRIED = { lookX: -1, brow: 3, tilt: -9, mw: 11, mt: -14, mb: -9 };

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'qec-nishan';
  svg.dataset.state = '';
  svg.setAttribute('viewBox', '-122 -266 244 270');
  svg.setAttribute('aria-hidden', 'true');
  toast.before(svg);
  const nishan = makeNishan(svg);
  let isRunning = false;
  let state = '';
  let before = 0;
  let frameId = 0;

  function findState() {
    if (fillButton.dataset.review === 'paused') return 'sleep';
    if (fillButton.dataset.review === 'ready') return 'point';
    if (fillButton.classList.contains('qec-fab--loading')) return 'work';
    // The pause message marks the point where the run waits.
    if (isRunning && toast.textContent) return toast.textContent.startsWith('Paused') ? 'sleep' : 'work';
    if (toast.classList.contains('qec-toast--error')) return 'worried';
    return toast.classList.contains('qec-toast--success') ? 'done' : '';
  }

  function update() {
    const next = findState();
    if (next === state) return;
    const wasHidden = !state;
    state = next;
    svg.dataset.state = state;
    if (!state) return;
    nishan.mood = state === 'worried' ? 'idle' : state;
    nishan.extra = state === 'worried' ? WORRIED : {};
    if (isCalm || wasHidden) nishan.snap();
    if (!isCalm && wasHidden) {
      before = performance.now();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    if (!state) return;
    if (state === 'work') {
      nishan.extra = { lx: -80 + Math.sin(now / 90) * 7, ly: -60 + Math.sin(now / 45) * 3 };
    }
    nishan.step(Math.min(.034, Math.max(0, now - before) / 1000));
    before = now;
    frameId = requestAnimationFrame(frame);
  }

  new MutationObserver(update).observe(toast, { attributeFilter: ['class'], childList: true });
  new MutationObserver(update).observe(fillButton, { attributeFilter: ['class', 'data-review'] });
  async function syncRun() {
    isRunning = !!await activeRun();
    update();
  }
  chrome.storage.onChanged.addListener(({ qecAutoMode }) => {
    if (qecAutoMode) syncRun();
  });
  await syncRun();
})();
