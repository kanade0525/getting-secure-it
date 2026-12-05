// アプリ編：誤った修正PR→取り消し→正しいPR（4日目）
//   node test/smoke-app.cjs <index.html のあるフォルダ または URL>
const { chromium } = require('playwright'); const path = require('path');
const DIR = process.argv[2]; if (!DIR) { console.error('フォルダまたはURLを指定してください'); process.exit(1); }
const URL = /^https?:/.test(DIR) ? DIR : 'file://' + path.join(DIR, 'index.html');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const fails = []; const ok = (w, c) => { console.log(c ? 'ok  ' : 'NG  ', w); if (!c) fails.push(w); };
  await page.goto(URL + '#debug');
  const cfg = await page.evaluate(() => window.GSI_DEBUG.cfgForDay(4));
  const seed = { rev: 4, day: 4, phase: 'fix', step: 'net', tab: 'console', voices: [], badge: {}, traps: [], cart: 0, chatLog: [], last: null, domain: 'pixeldo.shop', ds: null, whois: true, dnsOk: true, dns: [{ type: 'A', name: '@', value: '203.0.113.24' }], svc: 'hub', sub: 'server', cfg };
  await page.evaluate(x => localStorage.setItem('gsi-demo-v2', x), JSON.stringify(seed)); await page.reload();
  await page.click('.menu button[data-t="cont"]'); await page.waitForTimeout(100);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('gsi-demo-v2')));
  ok('修正PRが3件並ぶ', await page.locator('[data-act="applyFix"]').count() === 3);
  await page.click('[data-act="applyFix"][data-v="strip"]'); await page.waitForTimeout(100);
  ok('誤った修正が入る', (await state()).cfg.code.search === 'strip');
  ok('取り消しPRが出る', await page.locator('[data-act="undoFix"]').count() >= 1);
  await page.click('[data-act="undoFix"]'); await page.waitForTimeout(100);
  ok('取り消せる', !(await state()).cfg.code.search);
  await page.click('[data-act="applyFix"][data-v="param"]'); await page.waitForTimeout(100);
  ok('正しい修正が入る', (await state()).cfg.code.search === 'param');
  console.log(fails.length ? 'FAIL ' + fails.length : 'ALL PASS');
  await browser.close(); if (fails.length) process.exit(1);
})().catch(e => { console.error('[app] FAIL', e); process.exit(1); });
