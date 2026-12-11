import { chromium } from 'playwright';

// A realm with a shield is a nation, a realm with only a name is a label.
// These checks make sure the shield exists, is deterministic for a seed, and
// actually differs between realms.

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });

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

const generate = async (seed) => {
  // 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(1300);
  await page.getByRole('button', { name: /^Living world$/i }).first().click();
  await page.waitForTimeout(700);
  await page.evaluate(() => { document.querySelector('details').open = true; });
  /* A test of determinism has to hold every input still. The screen previews on
     its own, and the seed is only one of the settings: the first visit had
     generated a world from the default seed and defaults, and the second call
     inherited whatever the previous run left in the panel. Two generations with
     the same seed then produced different worlds — not because the heraldry is
     not deterministic, but because the test compared two different setups.
     So: stop the debounced preview, fix the settings the way the panel reads
     them, then press Generate. */
  await page.evaluate(s => {
    if (typeof lwPreviewTimer !== 'undefined' && lwPreviewTimer) clearTimeout(lwPreviewTimer);
    const set = (id, v) => { const el = document.getElementById(id); if (el) { el.value = v; el.dispatchEvent(new Event('input')); } };
    set('lwSeed', s);
    set('lwPlates', '14'); set('lwLand', '32'); set('lwTect', '70'); set('lwEro', '55'); set('lwClim', '50');
    if (typeof lwPreviewTimer !== 'undefined' && lwPreviewTimer) clearTimeout(lwPreviewTimer);
  }, seed);
  await page.waitForTimeout(120);
  await page.click('#lwGenerateBtn');
  /* Wait for the run, not for the word "Done". Since the Living World previews
     on its own, the status line already says "Done" when the screen opens — so
     waiting for the TEXT returned immediately and the comparison below read the
     previous world. Waiting on LW.complete with the run finished is the state
     that means what the old check believed the text meant. */
  await page.waitForFunction(seed => {
    const st = document.getElementById('lwStatus');
    if (st && /^Error/.test(st.textContent)) return true;
    return !!(window.LW && LW.complete === true && LW.running === false
              && +document.getElementById('lwSeed').value === seed);
  }, seed, { timeout: 90000 });
  await page.waitForTimeout(800);
  return page.evaluate(() => (window.__rf.LW.realms || []).map(r => ({
    name: r.name, color: r.color, heraldry: r.heraldry })));
};

const realms = await generate(777);
check('Every realm has a coat of arms',
  realms.length > 0 && realms.every(r => r.heraldry && r.heraldry.charge),
  `${realms.filter(r=>r.heraldry).length}/${realms.length}`);
check('Each shield has a division',
  realms.every(r => r.heraldry.division));
check('The shield keeps the realm colour as its field',
  realms.every(r => r.heraldry.field === r.color));
check('Charges are drawn from the heraldry catalogue',
  await page.evaluate(() => (window.__rf.LW.realms).every(r => !!HERALDRY[r.heraldry.charge])));
check('Shields differ between realms',
  new Set(realms.map(r => r.heraldry.charge + r.heraldry.division + r.heraldry.field)).size > 1,
  realms.map(r => r.heraldry.charge).join(','));

// --- the shield actually puts ink on a canvas ---
const ink = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 120; c.height = 140;
  const g = c.getContext('2d');
  drawHeraldry(g, window.__rf.LW.realms[0].heraldry, 60, 70, 100);
  const d = g.getImageData(0, 0, 120, 140).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
  return n;
});
check('The shield paints pixels', ink > 4000, `${ink} px`);

// --- the panel lists one cell per realm ---
const cells = await page.locator('#lwHeraldry .heraldry-cell').count();
check('The panel shows one shield per realm', cells === realms.length, `${cells} cells`);

// --- the same seed produces the same shields ---
const again = await generate(777);
check('Heraldry is deterministic for a seed',
  JSON.stringify(again.map(r => r.heraldry)) === JSON.stringify(realms.map(r => r.heraldry)));

const other = await generate(4242);
check('A different seed changes the shields',
  JSON.stringify(other.map(r => r.heraldry)) !== JSON.stringify(realms.map(r => r.heraldry)));

check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));
console.log(`\n${pass}/${pass+fail} heraldry checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
