// The bookmark link holds this file. PACKED is the runner, compressed to fit the link limit of Firefox.
(async () => {
  const start = new URL('https://portals.au.edu.pk/qec/p1.aspx');
  // Other portal pages, such as the student home page, have no evaluation form.
  if (location.origin !== start.origin || !location.pathname.toLowerCase().startsWith('/qec/')) {
    location.href = start;
    return;
  }
  const bytes = Uint8Array.from(atob(PACKED), letter => letter.charCodeAt());
  const code = new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
  const script = document.createElement('script');
  script.textContent = await code.text();
  document.head.append(script);
})();
