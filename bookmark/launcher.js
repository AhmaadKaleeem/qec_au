// The bookmark link holds this file. PACKED is the runner, compressed to fit the link limit of Firefox.
(async () => {
  const start = new URL('https://portals.au.edu.pk/students/Accounts/_redirectoQEC');
  // The student portal checks sign-in before opening QEC. Direct form URLs show a blocking alert.
  const path = location.pathname.toLowerCase();
  const dashboard = location.origin === start.origin && path.startsWith('/students/home/')
    && document.querySelector('a[href$="/students/Accounts/_redirectoQEC" i]');
  if (location.origin !== start.origin || (!path.startsWith('/qec/') && !dashboard)) {
    location.href = start;
    return;
  }
  const bytes = Uint8Array.from(atob(PACKED), letter => letter.charCodeAt());
  const code = new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
  const script = document.createElement('script');
  script.textContent = await code.text();
  document.head.append(script);
})();
