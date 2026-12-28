import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const launcher = readFileSync(new URL('../bookmark/launcher.js', import.meta.url), 'utf8');
const login = 'https://portals.au.edu.pk/students/Accounts/_redirectoQEC';

test('the bookmark enters through student sign-in before opening a QEC form', async () => {
  for (const url of ['https://qec.ahmadkaleem.tech/', 'https://portals.au.edu.pk/students/login']) {
    const location = new URL(url);
    await runInNewContext(launcher, { location, URL });
    assert.equal(location.href, login);
  }
});

test('both website links use the same sign-in route in the current tab', () => {
  const html = readFileSync(new URL('../bookmark/index.html', import.meta.url), 'utf8');
  const links = html.match(/<a [^>]*href="https:\/\/portals\.au\.edu\.pk[^>]*>/g);
  assert.equal(links.length, 2);
  for (const link of links) {
    assert.ok(link.includes('href="' + login + '"'));
    assert.ok(!link.includes('_blank'));
  }
});

test('the signed-in dashboard starts the panel without leaving the tab', async () => {
  const location = new URL('https://portals.au.edu.pk/students/Home/Index');
  const scripts = [];
  const document = {
    querySelector: () => ({ href: login }),
    createElement: () => ({}),
    head: { append: script => scripts.push(script.textContent) }
  };
  const { deflateRawSync } = await import('node:zlib');
  const PACKED = deflateRawSync('panel').toString('base64');
  await runInNewContext(launcher, { location, URL, document, PACKED, atob, Blob, Response, DecompressionStream });
  assert.deepEqual(scripts, ['panel']);
  assert.equal(location.pathname, '/students/Home/Index');
});
