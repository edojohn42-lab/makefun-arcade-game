// playtest-v8.mjs — Chromium session on the v8 tree: boot self-check,
// title -> run, live economy sampling, console-error watch.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const GAME = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const data = await readFile(join(GAME, p));
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
const exe = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForTimeout(2500);
const boot = await page.evaluate(() => ({
  checks: window.__EMBER.checks,
  snap: window.__EMBER.snapshot(),
}));
console.log('self-check failed:', JSON.stringify(boot.checks.failed));
console.log('CONTENT.guard:', boot.checks.content.guard, 'PROMISED.guard:', boot.checks.promised.guard);
console.log('title snapshot:', JSON.stringify({ screen: boot.snap.screen, scoop: boot.snap.scoop }));
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
await page.mouse.move(900, 300);
await page.mouse.down();
await page.keyboard.down('a');
await page.waitForTimeout(4000);
await page.keyboard.up('a');
await page.mouse.up();
const mid = await page.evaluate(() => window.__EMBER.snapshot());
console.log('play snapshot:', JSON.stringify({ screen: mid.screen, wave: mid.wave, foes: mid.foes, score: mid.score, scoop: mid.scoop, pot: mid.pot, guard: mid.guard, guardsEarned: mid.guardsEarned }));
await page.waitForTimeout(6000);
const late = await page.evaluate(() => window.__EMBER.snapshot());
console.log('later snapshot:', JSON.stringify({ screen: late.screen, lives: late.lives, core: late.core, embersThrown: late.embersThrown, incidents: late.incidents }));
console.log('console errors/warnings:', errs.length ? errs : 'none');
await browser.close();
srv.close();
