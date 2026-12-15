// SNS で共有されたときの絵（og.png、1200×630）を、本物のタイトル画面から撮る。
// メニューと版の表記は隠し、タイトル・お店の絵・キャラ・ひとことだけを残す。
//   NODE_PATH=<playwright の入った node_modules> node art/mk-og.cjs
//   （Chrome の場所は GSI_CHROME で変えられる。文字は Google Fonts の DotGothic16 を読み込むので、ネットにつないで撮る）
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.GSI_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  await page.waitForSelector('#title .tname');
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '#title .menu,#title .tver{display:none!important}.top,#musicSw{visibility:hidden}' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(ROOT, 'og.png') });
  await browser.close();
  console.log('-> og.png');
})();
