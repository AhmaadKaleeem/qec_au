// Builds the bookmark link and its page into dist/bookmark.
// Run: node bookmark/build.mjs
import { exec } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'dist/bookmark');
// Firefox rejects a longer bookmark address.
const MAX_LINK_CHARS = 65536;

const read = file => readFileSync(path.join(root, file), 'utf8');

function minify(source, loader = 'js') {
  const command = `npx --yes esbuild@0.25.12 --minify --charset=ascii --loader=${loader}`;
  return new Promise((resolve, reject) => {
    const child = exec(command, (error, output) => (error ? reject(error) : resolve(output.trim())));
    child.stdin.end(source);
  });
}

function replaceOnce(text, from, to) {
  if (text.split(from).length !== 2) {
    throw new Error(`Expected one match: ${from}`);
  }
  return text.replace(from, () => to);
}

async function buildPopup() {
  const css = read('popup/popup.css').replace(/@font-face\s*{[^}]*}/, '')
    // The bookmark has its name and logo in the bar, so the popup header goes out.
    .replace(/^ *(h1|\.header( \w+)?) {[^}]*}/gm, '')
    + '.developer { grid-template-columns: 1fr; }';
  const popupSource = `(chrome => { ${read('popup/popup.js')} })(parent.qecBookmark.popupChrome);`;
  const [style, script] = await Promise.all([minify(css, 'css'), minify(popupSource)]);
  let html = read('popup/popup.html');
  html = replaceOnce(html, '<link rel="stylesheet" href="popup.css">', `<style>${style}</style>`);
  html = replaceOnce(html, '<script src="../content/settings.js" defer></script>', '');
  html = replaceOnce(html, '<script src="popup.js" defer></script>', '');
  html = replaceOnce(html, 'Opening the extension counts this browser profile once.', 'Opening the bookmark on the portal counts this browser once.');
  html = replaceOnce(html, 'The extension fills', 'The bookmark fills');
  html = replaceOnce(html, 'aria-label="Extension information"', 'aria-label="Bookmark information"');
  html = html.replace(/<header.*?<\/header>/s, '');
  // The portrait would make the link too long.
  html = html.replace(/<img src="ahmad[^>]*>/g, '').replace(/>\s+</g, '> <').replace(/\s*\n\s*/g, ' ');
  if (/extension/i.test(html)) {
    throw new Error('The popup text still names the extension.');
  }
  return replaceOnce(html, '</body>', `<script>{SETTINGS_JS${script}}</script></body>`);
}

/** The panel that visitors can use in the hero. It has the real popup code and a pretend portal. */
// The panel on the page is lower than the real one, so the speed goes beside the button and all ratings show.
const PANEL_DEMO_CSS = `
body { width: 100%; height: 100dvh; }
main { padding: 8px 16px; }
.answer-grid label { min-height: 36px; padding: 4px 8px; line-height: 1.2; }
.footer { padding-inline: 16px; }
.footer nav, .pace label { display: none; }
.run { grid-template-columns: auto minmax(0, 1fr); padding-bottom: 4px; }
.pace select { height: 100%; }
@media (max-width: 330px) { #fillMode legend { font-size: 15px; } #fillMode label { font-size: 12px; } }
`;

async function buildPanelDemo() {
  const css = read('popup/popup.css').replace(/@font-face\s*{[^}]*}/, '') + PANEL_DEMO_CSS;
  const popup = replaceOnce(read('popup/popup.js'), '../bookmark/nishan.js', './nishan.js');
  const [style, script] = await Promise.all([
    minify(css, 'css'),
    minify(`(() => { ${read('bookmark/panel-demo.js')}\n${read('content/settings.js')}\n${popup} })();`)
  ]);
  let html = read('popup/popup.html');
  html = replaceOnce(html, '<link rel="stylesheet" href="popup.css">', `<meta name="robots" content="noindex"><style>${style}</style>`);
  html = replaceOnce(html, '<script src="../content/settings.js" defer></script>', '');
  html = replaceOnce(html, '<script src="popup.js" defer></script>', '');
  html = html.replaceAll('ahmad-kaleem-bhatti.webp', 'ahmad-face.webp');
  return replaceOnce(html, '</body>', `<script>${script}</script></body>`);
}

async function buildLink() {
  const mascot = read('bookmark/nishan.js').replaceAll('export function', 'function');
  const mascotStatus = replaceOnce(read('content/nishan-status.js'), "const { makeNishan } = await import(chrome.runtime.getURL('bookmark/nishan.js'));", 'const { makeNishan } = parent.qecBookmark;');
  const content = `(chrome => { ${read('content/content.js')}\n${mascotStatus} })(parent.qecBookmark.contentChrome);`;
  const [settingsJs, popupHtml, contentJs, injectJs, contentCss] = await Promise.all([
    minify(read('content/settings.js')),
    buildPopup(),
    minify(content),
    minify(read('content/inject.js')),
    minify(read('content/content.css') + read('content/nishan-status.css'), 'css')
  ]);
  const parts = { SETTINGS_JS: settingsJs, POPUP_HTML: popupHtml, CONTENT_JS: contentJs, INJECT_JS: `${injectJs}\n`, CONTENT_CSS: contentCss };
  const constants = Object.entries(parts).map(([name, text]) => `const ${name} = ${JSON.stringify(text)};`).join('\n');
  const code = await minify(`(() => { ${mascot}\n${constants}\n${replaceOnce(read('bookmark/page-scale.js'), 'export function', 'function')}\n${read('bookmark/runner.js')} })();`);
  const launcher = await minify(replaceOnce(read('bookmark/launcher.js'), 'atob(PACKED)', `atob('${deflateRawSync(code, { level: 9 }).toString('base64')}')`));
  const link = `javascript:${launcher.replace(/[%#"\t\r\n]/g, encodeURIComponent)}`;
  if (link.length > MAX_LINK_CHARS) {
    throw new Error(`The link has ${link.length} characters. The limit is ${MAX_LINK_CHARS}.`);
  }
  return link;
}

/** Adds the visible questions and reviews to the structured data, so both always have the same words. */
function buildStructuredData(page) {
  const toText = html => html.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
  const questions = [...page.matchAll(/<summary>(.*?)<\/summary>(.*?)<\/details>/gs)].map(([, question, answer]) => ({
    '@type': 'Question',
    name: toText(question),
    acceptedAnswer: { '@type': 'Answer', text: toText(answer) }
  }));
  const structuredData = JSON.parse(read('bookmark/structured-data.json'));
  // Only people who finished a run. Nobody gave stars, so there is no rating.
  const app = structuredData['@graph'].find(item => item['@type'] === 'WebApplication');
  app.review = [...page.matchAll(/<li data-finished>.*?<blockquote><p>“(.*?)”<.*?class="name">(.*?)<.*?datetime="(.*?)"/gs)].map(([, text, name, date]) => ({
    '@type': 'Review',
    author: { '@type': 'Person', name: toText(name) },
    datePublished: date,
    reviewBody: toText(text)
  }));
  if (app.review.length !== page.split('<li data-finished>').length - 1) {
    throw new Error('A review in "Reviews that changed the tool" has no text, name or date.');
  }
  structuredData['@graph'].push({
    '@type': 'FAQPage',
    '@id': 'https://qec.ahmadkaleem.tech/#faq',
    about: { '@id': 'https://qec.ahmadkaleem.tech/#app' },
    mainEntity: questions
  });
  return JSON.stringify(structuredData).replaceAll('<', '\\u003c');
}

const link = await buildLink();
const attribute = link.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
mkdirSync(outDir, { recursive: true });
const source = read('bookmark/index.html');
const page = replaceOnce(source, '{{STRUCTURED_DATA}}', buildStructuredData(source));
writeFileSync(path.join(outDir, 'panel.html'), await buildPanelDemo());
writeFileSync(path.join(outDir, 'index.html'), replaceOnce(page, '{{BOOKMARK_LINK}}', attribute));
for (const file of ['style.css', 'reviews.js', 'review-order.js', 'departments.js', 'department-box.js', 'maker.js', 'nishan.js', 'mascot.js', 'metal.js', 'visits.js', 'panel.webp', 'ahmad.webp', 'ahmad-face.webp', 'demo.mp4', 'demo.webp', 'young-serif.woff2', 'hanken-grotesk.woff2', 'fonts-OFL.txt', 'share.jpg', 'robots.txt', 'sitemap.xml', 'llms.txt', '7badd5cb81724fe6ba2d847e944b507e.txt']) {
  cpSync(path.join(root, 'bookmark', file), path.join(outDir, file));
}
cpSync(path.join(root, 'icons/icon128.png'), path.join(outDir, 'icon.png'));
writeFileSync(path.join(outDir, '.nojekyll'), '');
console.log(`Bookmark link: ${link.length} characters`);
