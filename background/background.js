/* ============================================================
   QEC Auto-Filler — Background Service Worker
   ============================================================
   Handles first-install defaults and badge updates.
   ============================================================ */

// Set sensible defaults when the extension is first installed
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.sync.set({
      globalDefault: 'A',   // Strongly Agree
      exceptions: []         // No exceptions initially
    }, () => {
      console.log('[QEC Auto-Filler] Default settings initialized.');
    });
  }
});

// Listen for messages from content script (e.g. status updates)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FILL_COMPLETE') {
    // Briefly flash the badge to confirm fill was applied
    chrome.action.setBadgeText({ text: '✓', tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#10b981', tabId: sender.tab.id });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '', tabId: sender.tab.id });
    }, 2500);
    sendResponse({ status: 'ok' });
  }
  return true; // keep channel open for async response
});
