const usageEndpoint = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/profile';
const runEndpoint = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/runs';
const reviewEndpoint = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/reviews';
const departmentEndpoint = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/departments';
let pendingCount;

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL('popup/popup.html')) return;
  if (message?.type !== 'QEC_USAGE_OPEN') return;

  // Concurrent opens share the same request and persisted profile ID.
  pendingCount ??= countProfile().finally(() => { pendingCount = undefined; });
  pendingCount.then(() => respond(), () => respond());
  return true;
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'QEC_RUN_DONE') return;

  requestRunCode().then(respond, () => respond());
  return true;
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'QEC_REVIEW') return;

  postText(reviewEndpoint, JSON.stringify(message.review)).then(respond, () => respond());
  return true;
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'QEC_DEPARTMENTS') return;

  postText(departmentEndpoint, message.typed).then(respond, () => respond());
  return true;
});

// The server answers with the saved review or the departments, or with an error to show.
async function postText(endpoint, body) {
  const response = await fetch(endpoint, {
    method: 'POST',
    body,
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000)
  });
  return response.json();
}

async function requestRunCode() {
  const response = await fetch(runEndpoint, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  });
  return response.status === 201 ? response.text() : undefined;
}

async function countProfile() {
  const { qecUsage = {} } = await chrome.storage.local.get('qecUsage');
  if (qecUsage.counted || qecUsage.enabled === false) return;

  const id = qecUsage.id || crypto.randomUUID();
  if (!qecUsage.id) await chrome.storage.local.set({ qecUsage: { id } });

  const response = await fetch(usageEndpoint, {
    method: 'POST',
    body: id,
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  });

  // Retry with the same ID on the next open if delivery fails.
  if (response.status === 204) await chrome.storage.local.set({ qecUsage: { id, counted: true } });
}
