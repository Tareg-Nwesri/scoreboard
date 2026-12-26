// Opens the packed or installed app the way a new user would and goes through the first steps:
//   node test/smoke.js "<path to the program>" [screenshot folder]
// It uses the real data folder of this user account, so run it on a clean computer (CI does).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const [exe, shots = 'dist/smoke'] = process.argv.slice(2);
const DEBUG_PORT = 9333;
const base = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(shots, { recursive: true });

async function launch() {
  const args = [`--remote-debugging-port=${DEBUG_PORT}`];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const child = spawn(exe, args, { stdio: 'inherit' });
  const t0 = Date.now();
  let browser;
  while (!browser) {
    if (child.exitCode !== null) throw new Error(`The app closed by itself (code ${child.exitCode})`);
    if (Date.now() - t0 > 60_000) throw new Error('The app did not open in 60 seconds');
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${DEBUG_PORT}`).catch(() => null);
    const open = browser?.contexts()[0]?.pages().find((p) => p.url().startsWith(base));
    if (!open) { await browser?.close(); browser = null; await sleep(300); }
  }
  const page = browser.contexts()[0].pages().find((p) => p.url().startsWith(base));
  page.setDefaultTimeout(15_000);
  console.log(`window open after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return { child, page };
}

// Ends the program at once, like a power cut: what was saved must still be there afterwards.
async function kill({ child }) {
  const gone = new Promise((r) => child.once('exit', r));
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f']);
  else child.kill('SIGKILL');
  await gone;
  await sleep(1000);
}

let app = await launch();
try {
  let { page } = app;
  await page.waitForURL(`${base}/admin/events`);
  await page.locator('h1, h2').first().waitFor();
  console.log('ok: opens signed in, on the Events page');
  await page.screenshot({ path: path.join(shots, '1-first-open.png') });

  const call = (method, url, body) => page.evaluate(async ([m, u, b]) => {
    const r = await fetch(`/api${u}`, { method: m, headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) });
    if (!r.ok) throw new Error(`${m} ${u}: ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  }, [method, url, body]);

  const ev = await call('POST', '/events', { name: 'Test event', slug: 'test-event', language: 'en' });
  const logo = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 600, height: 400 });
    c.getContext('2d').fillRect(50, 50, 300, 300);
    const form = new FormData();
    form.append('file', await new Promise((r) => c.toBlob(r)), 'logo.png');
    const r = await fetch('/api/uploads/logo', { method: 'POST', body: form });
    return { status: r.status, body: await r.json() };
  });
  assert.ok(logo.status < 300, JSON.stringify(logo));
  console.log('ok: a logo can be uploaded');

  const ref = await call('POST', `/events/${ev.id}/staff`, { name: 'Referee', role: 'referee' });
  const link = new URL(ref.link);
  assert.ok(!['localhost', '127.0.0.1'].includes(link.hostname), `phones can't open ${link.origin}`);
  assert.equal((await fetch(link)).status, 200);
  const auth = await fetch(`${link.origin}/api/auth/link`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: link.pathname.split('/').pop() }) });
  assert.equal(auth.status, 200);
  console.log(`ok: the referee link works on the network address ${link.hostname}`);
  assert.equal((await fetch(`${base}/overlay/current?layout=full`)).status, 200);
  assert.equal((await fetch(`${base}/api/auth/desktop`, { method: 'POST' })).status, 404);

  await page.goto(`${base}/admin/settings`);
  await page.locator('input[autocomplete="new-password"]').fill('smoke-pass-1');
  assert.equal(await page.locator('input[autocomplete="current-password"]').count(), 0);
  await page.screenshot({ path: path.join(shots, '2-settings.png') });
  await page.locator('input[autocomplete="new-password"]').press('Enter');
  await page.waitForFunction(() => !document.querySelector('input[autocomplete="new-password"]').value);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'smoke-pass-1' }) });
  assert.equal(login.status, 204);
  console.log('ok: a password for phones and OBS can be set without knowing an old one');

  await page.getByRole('button', { name: /خروج|Sign out/ }).click();
  await page.waitForURL(`${base}/admin`);
  console.log('ok: signing out signs straight back in');

  await kill(app);
  app = await launch();
  ({ page } = app);
  await page.waitForURL(`${base}/admin`);
  await page.getByText('Test event').first().waitFor();
  await sleep(500); // let the live preview draw before the picture
  await page.screenshot({ path: path.join(shots, '3-second-open.png') });
  console.log('ok: everything is still there after a sudden stop');
} finally {
  await kill(app);
}
console.log('smoke test passed');
process.exit(0);
