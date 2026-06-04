/* ============================================================
   QEC Auto-Filler — Page-Context Injected Script
   ============================================================
   This file runs in the MAIN WORLD (page context), not the
   content-script isolated world.  It can access page globals
   like __doPostBack and override window.alert.
   ============================================================ */

// 1. Override window.alert so post-submission popups don't block
window.originalAlert = window.alert;
window.alert = function (msg) {
  console.log('[QEC] Intercepted alert:', msg);
  window.postMessage({ type: 'QEC_ALERT', msg: msg }, '*');
};

// 2. Listen for postback requests from the content script
window.addEventListener('message', function (event) {
  if (event.source !== window) return;
  if (!event.data || event.data.type !== 'QEC_DO_POSTBACK') return;

  var target = event.data.target;
  if (typeof __doPostBack === 'function' && target) {
    console.log('[QEC] Forcing __doPostBack for:', target);
    __doPostBack(target, '');
  }
});
