// アプリ編（4〜11日目）の『Cithub』：同じ穴に、直し方のちがうプルリクエストが3つ並ぶ。
// 確かめること（各日、その日の朝の設定・対策フェーズから）：
//   ・プルリクエストが3つ並び、それぞれに差分が出ている
//   ・効かない案をマージすると、ほかの2つはマージできない。確かめるとクリアにならず、トラップとして記録される
//   ・取り消す（revert）と、コードが元に戻り、コミット履歴に「Revert」が残る。ほかの案をまたマージできる
//   ・正しい案をマージして確かめると、クリアになる
//   node test/smoke-app.cjs <index.html のあるフォルダ または URL> <スクショの出力先> [日,日,...]
const { chromium } = require('playwright');
const path = require('path');
const DIR = process.argv[2], OUT = process.argv[3], ONLY = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
const URL = /^https?:/.test(DIR) ? DIR : 'file://' + path.join(DIR, 'index.html');
const log = (...a) => console.log('[app]', ...a);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.GSI_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const errors = [], fails = [];
  let ran = 0;
  // その日の朝の設定と、プルリクエストの正解・誤答（ゲーム本体の定義から取る）
  const plan = await (async () => {
    const p = await browser.newPage(); await p.goto(URL + '#debug');
    const r = await p.evaluate(() => { const G = window.GSI_DEBUG, D = window.GSI_DAYS.days, o = {};
      for (let n = 4; n <= 11; n++) { const f = D[n].fix; o[n] = { cfg: G.cfgForDay(n), dns: G.dnsForDay(n), key: f.key, good: f.value, alts: (f.alts || []).map(a => a.value) }; }
      return o; });
    await p.close(); return r;
  })();
  for (let day = 4; day <= 11; day++) {
    if (ONLY && !ONLY.includes(day)) continue;
    ran++;
    const P = plan[day], tag = day + '日目';
    const check = (what, ok) => { if (!ok) { fails.push(tag + '：' + what); log('NG', tag, what); } };
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    page.on('pageerror', e => errors.push(tag + ': ' + String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(tag + ': ' + m.text()); });
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('gsi-demo-v2') || 'null'));
    const winUp = () => page.locator('#win').isVisible();
    const clearWin = async () => { for (let i = 0; i < 80; i++) { if (!(await winUp())) return; await page.click('#win', { position: { x: 24, y: 16 } }); await page.waitForTimeout(40); } };
    const until = async (what, fn) => { for (let i = 0; i < 200; i++) { if (await fn(await state())) return true; if (await winUp()) await page.click('#win', { position: { x: 24, y: 16 } }); await page.waitForTimeout(50); } check(what, false); return false; };
    const viewport = () => page.locator('#p-console .viewport').innerText();
    const merge = async v => { await clearWin(); await page.click(`[data-act="applyFix"][data-v="${v}"]`); await page.waitForTimeout(80); await clearWin(); };
    const verify = async () => { await clearWin(); await page.click('#verifyBtn');
      await until('確かめ終わる', async s => s.phase === 'clear' || (!(await page.locator('#verifyBtn').isDisabled()) && (await page.locator('#verifyBtn').innerText()) === '防げたか確かめる' && (await winUp())));
      await clearWin(); await page.waitForTimeout(80); await clearWin();
      if ((await state()).phase !== 'clear') await page.click('.tabs button[data-tab="console"]'); await page.waitForTimeout(80); await clearWin(); };   // 確かめると通信タブに移るので、管理タブへ戻る

    await page.goto(URL);
    await page.evaluate(x => localStorage.setItem('gsi-demo-v2', x), JSON.stringify({ rev: 4, day, phase: 'fix', tab: 'console', voices: [], badge: {}, traps: [], cart: 0, chatLog: [], last: null, domain: 'pixeldo.shop', ds: null, whois: true, dnsOk: true, dns: [P.dns], svc: 'hub', sub: 'server', cfg: P.cfg, hubLog: [] }));
    await page.reload(); await page.click('.menu button[data-t="cont"]'); await clearWin();

    check('プルリクエストが3つ並ぶ', (await page.locator('[data-act="applyFix"]').count()) === 3 && P.alts.length === 2);
    check('それぞれに差分が出ている', (await page.locator('#p-console .prdiff').count()) === 3 && (await page.locator('#p-console .prdiff .add').count()) >= 3);
    if (day === 4) await page.screenshot({ path: path.join(OUT, 'app-4-hub.png'), fullPage: true });

    for (const alt of P.alts) {
      await merge(alt);
      let s = await state();
      check(alt + '：マージすると、コードに入る', s.cfg.code[P.key] === alt);
      check(alt + '：マージ中は、ほかの案をマージできない', (await page.locator('[data-act="applyFix"]').count()) === 0 && /先にマージした変更とぶつかります/.test(await viewport()));
      await verify();
      s = await state();
      check(alt + '：確かめても、クリアにならない', s.phase === 'fix');
      check(alt + '：トラップとして記録される', s.traps.some(x => x.day === day));
      await page.locator('#p-console [data-act="undoFix"]').first().click(); await page.waitForTimeout(80); await clearWin();
      s = await state();
      check(alt + '：取り消すと、コードが元に戻る', s.cfg.code[P.key] === undefined);
      check(alt + '：取り消しも、コミット履歴に残る', /Revert/.test(await viewport()) && s.hubLog.some(e => /^Revert/.test(e.t)));
      check(alt + '：取り消したあとは、また3つともマージできる', (await page.locator('[data-act="applyFix"]').count()) === 3);
    }
    await merge(P.good);
    check('正解をマージしても、シロは正解とは言わない（確かめて分かる）', /防げたか確かめる/.test((await state()).chatLog.slice(-1)[0].t));
    await verify();
    check('正解をマージして確かめると、クリアになる', (await state()).phase === 'clear');
    await page.close();
  }
  if (!ran) fails.push('確かめる日が1つもない（指定：' + (ONLY || []).join(',') + '）');
  log('page errors:', errors.length ? errors.join('\n') : 'none');
  log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
})();
