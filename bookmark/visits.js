// Counts visits to the page. The server gets one word and keeps only daily totals.
const VISITS_URL = 'https://qec-usage.ahmad-kaleem-apps.workers.dev/v1/visits';
const VISIT_KEY = 'qecVisitDay';
const VISIT_TIMEOUT_MS = 10000;

// The server uses the Pakistan day too.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());

function visitKind() {
  try {
    const lastDay = localStorage.getItem(VISIT_KEY);
    if (!lastDay) {
      return 'first';
    }
    return lastDay === today ? 'repeat' : 'daily';
  } catch {
    // Without storage, each visit would look like a new person.
    return 'repeat';
  }
}

try {
  const response = await fetch(VISITS_URL, {
    method: 'POST',
    body: visitKind(),
    signal: AbortSignal.timeout(VISIT_TIMEOUT_MS)
  });
  if (response.ok) {
    localStorage.setItem(VISIT_KEY, today);
  }
} catch {
  // A lost count must not affect the page.
}
