/* ============================================================
   QEC Auto-Filler — Background Service Worker
   ============================================================
   Handles first-install defaults and badge updates.
   ============================================================ */

importScripts('usage.js');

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
  if (message.type === 'QEC_TAB_ID') {
    sendResponse(sender.tab?.id);
  }
  if (message.type === 'FILL_COMPLETE') {
    // Briefly flash the badge to confirm fill was applied
    chrome.action.setBadgeText({ text: '✓', tabId: sender.tab.id });
    chrome.action.setBadgeBackgroundColor({ color: '#10b981', tabId: sender.tab.id });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '', tabId: sender.tab.id });
    }, 2500);
    sendResponse({ status: 'ok' });
  }
});

// Closing the active tab ends the run, including while it is paused.
chrome.tabs.onRemoved.addListener(async tabId => {
  const { qecAutoTab, qecAutoMode } = await chrome.storage.local.get(['qecAutoTab', 'qecAutoMode']);
  if (qecAutoMode && qecAutoTab === tabId) {
    await chrome.storage.local.set({ qecAutoMode: false, qecAutoStarted: false, qecAutoPaused: false });
  }
});
