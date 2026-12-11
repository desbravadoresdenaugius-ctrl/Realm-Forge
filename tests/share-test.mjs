import { chromium } from 'playwright';

// The share code is the only way a generated world travels between people, so
// it has to carry the whole configuration, not just the terrain knobs.

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

// localStorage is per origin and every suite ends by writing an autosave draft;
// without this the next suite opens with that draft offered over its map, and
// a suite turns red tomorrow for something no commit did.
await page.addInitScript(() => {
  // Only on the first load of this tab: suites that prove a save survives a
  // reload would lose the save if this ran again on every navigation.
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});

const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
let pass = 0, fail = 0;
const check = (n, ok, x='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${x?' — '+x:''}`); };

const openAcc = async (name) => {
  const acc = page.locator(`.lw-acc[data-acc="${name}"]`);
  if (!(await acc.evaluate(a => a.classList.contains('open')))) {
    await acc.locator('.lw-acc-head').click();
    await page.waitForTimeout(200);
  }
};

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1300);
await page.getByRole('button', { name: /^Living world$/i }).first().click();
await page.waitForTimeout(800);

// --- build a distinctive world ---
await openAcc('world');
await page.fill('#lwSeed', '4242');
await openAcc('peoples');
await page.selectOption('#lwTemper', 'warlike');
await page.check('#lwCultManual');
await page.waitForTimeout(500);
const rowsBefore = await page.locator('#lwCultRows .cult-row').count();
// name the first culture by hand so we can prove it survives
await page.fill('#lwCultRows input[type=text]', 'Verathians');
await openAcc('history');
await page.selectOption('#lwTheme', 'coastal');

const code = await page.evaluate(() => lwShareEncode());
const payload = await page.evaluate(c => JSON.parse(decodeURIComponent(escape(atob(c.replace(/^RF2-/,''))))), code);

check('Code carries the temperament', payload.temper === 'warlike', payload.temper);
check('Code carries the theme', payload.theme === 'coastal', payload.theme);
check('Code carries hand-written cultures', !!payload.manualCults && payload.manualCults.rows.length >= 2,
  `${payload.manualCults ? payload.manualCults.rows.length : 0} rows`);
check('Code carries the custom culture name',
  payload.manualCults.rows.some(r => r.name === 'Verathians'));
check('Code is versioned', code.startsWith('RF2-'), code.slice(0, 4));

// --- wreck the configuration, then import ---
await openAcc('peoples');
await page.selectOption('#lwTemper', 'balanced');
await page.uncheck('#lwCultManual');
await openAcc('history');
await page.selectOption('#lwTheme', 'classic');
await openAcc('world');
await page.fill('#lwSeed', '1');

await page.evaluate(() => { document.querySelector('details').open = true; });
await page.waitForTimeout(150);
await page.fill('#lwShareCode', code);
await page.click('#lwImportBtn');
await page.waitForTimeout(3000);

await openAcc('peoples');
const temperBack = await page.locator('#lwTemper').inputValue();
const manualBack = await page.locator('#lwCultManual').isChecked();
const nameBack = await page.locator('#lwCultRows input[type=text]').first().inputValue().catch(()=>'');
await openAcc('world');
const seedBack = await page.locator('#lwSeed').inputValue();

check('Seed comes back', seedBack === '4242', seedBack);
check('Temperament comes back', temperBack === 'warlike', temperBack);
check('Manual cultures come back enabled', manualBack === true);
check('The hand-written culture name survives', nameBack === 'Verathians', nameBack);

// --- a version 1 code must still import ---
const v1 = await page.evaluate(() => {
  const cfg = { seed: 99, plates: 12, land: 0.4, tect: 0.5, ero: 0.5, clim: 0.5, cult: 4, hist: 800, name: 'Old World' };
  return 'RF1-' + btoa(unescape(encodeURIComponent(JSON.stringify(cfg)))).replace(/=/g, '');
});
await openAcc('world');
await page.fill('#lwSeed', '5');
await page.evaluate(() => { document.querySelector('details').open = true; });
await page.fill('#lwShareCode', v1);
await page.click('#lwImportBtn');
await page.waitForTimeout(2500);
await openAcc('world');
check('Old RF1 codes still import', (await page.locator('#lwSeed').inputValue()) === '99');

check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));
console.log(`\n${pass}/${pass+fail} share checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
