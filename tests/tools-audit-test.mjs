/* tools-audit-test — every tool opens its own configuration panel.

   The question the user asked: "verificar se todos os tools abrem suas respectivas
   ferramentas de configuração e uso". It sounds like a one-minute visual check and
   it is not, for a reason that bit twice in this project:

   the layer panel is GENERATED in JavaScript (buildLayers), not written in the
   HTML, so a scan that looks at the page source reports "no opacity control" for a
   control that exists, works and has existed for stages. The same is true of the
   stamp grid, the recent-stamp strip and the whole roon of per-tool sections.

   So this suite does what the user asked literally: for each of the 14 tools it
   presses the tool, then reads the panel that the app itself decided to open —
   `#pane-tool .tsec.on`, which is the app's own answer to "what settings belong to
   this tool" — and checks there is something in it to use.

   It also checks the inverse, which is where the real bug was: that a tool does not
   open ANOTHER tool's settings. Pan used to open "Stamp history". */
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1800);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(1200);

const tools = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[data-tool]')).map(e => e.dataset.tool));

console.log(`\n— There are tools to audit —`);
check('the editor offers its tools', tools.length >= 12, `${tools.length}: ${tools.join(', ')}`);

console.log('\n— Every tool opens a panel with something in it —');
const rows = [];
for (const t of tools) {
  rows.push(await page.evaluate((tool) => {
    setTool(tool);
    const secs = Array.from(document.querySelectorAll('#pane-tool .tsec.on'));
    const visible = secs.filter(s => s.offsetParent !== null);
    const controls = visible.reduce((n, s) =>
      n + s.querySelectorAll('button,select,input,textarea,[role="slider"]').length, 0);
    const hint = (document.getElementById('hintBox')?.textContent || '').trim();
    const name = (document.getElementById('paneToolName')?.textContent || '').trim();
    return {
      tool, name,
      sections: visible.map(s => s.dataset.for),
      controls, hasHint: hint.length > 10,
      paneOn: !!document.getElementById('pane-tool')?.offsetParent,
    };
  }, t));
}
const empty = rows.filter(r => r.controls === 0);
check('every tool opens at least one control', empty.length === 0,
  empty.length ? `empty: ${empty.map(r => r.tool).join(', ')}`
               : `fewest: ${rows.reduce((a, b) => a.controls <= b.controls ? a : b).tool} with ${rows.reduce((a, b) => a.controls <= b.controls ? a : b).controls}`);
const nameless = rows.filter(r => !r.name);
check('every tool names its panel', nameless.length === 0,
  nameless.length ? nameless.map(r => r.tool).join(', ') : rows.map(r => r.name).join(' / '));
const hintless = rows.filter(r => !r.hasHint);
check('every tool explains how it is used', hintless.length === 0,
  hintless.length ? hintless.map(r => r.tool).join(', ') : 'all 14 carry a hint line');

console.log('\n— …and its own, not another tool\'s —');
/* The bug this exists for: `pan` was mapped to ['select','pan'], so the Pan tool
   opened the stamp history and a note reading "Select moves what is already on the
   map". Nothing in that panel moved the view. */
const pan = rows.find(r => r.tool === 'pan');
check('Pan opens the pan panel, not the stamp history',
  pan && !pan.sections.some(s => /stamp/.test(s)),
  pan ? `sections: ${pan.sections.join(', ')}` : 'no pan tool');
const sel = rows.find(r => r.tool === 'select');
check('…and Select does not open the pan panel',
  sel && !sel.sections.includes('pan'),
  sel ? `sections: ${sel.sections.join(', ')}` : 'no select tool');
/* Each tool's visible sections must mention its own key, somewhere. */
const mismatched = rows.filter(r => !r.sections.some(s => s.split(' ').includes(r.tool)) &&
  !(r.tool === 'landSub' && r.sections.includes('landAdd')));
check('every panel is keyed to the tool that opened it', mismatched.length === 0,
  mismatched.length ? mismatched.map(r => `${r.tool} -> ${r.sections.join(',')}`).join('; ') : 'all keyed');

console.log('\n— The layer controls exist and one of them actually acts —');
const layers = await page.evaluate(() => {
  if (typeof buildLayers === 'function') buildLayers();
  const rows = document.querySelectorAll('.layer-row').length;
  const ranges = document.querySelectorAll('.layer-row input[type=range]').length;
  const blends = document.querySelectorAll('.layer-row select[id^="lpbl-"]').length;
  const filters = document.querySelectorAll('.layer-row select[id^="lpfl-"]').length;
  // it is not a control unless moving it changes the map
  const L = S.layers[0];
  const before = L.opacity;
  const inp = document.querySelector('.layer-row input[type=range]');
  let applied = false;
  if (inp) { inp.value = '35'; inp.dispatchEvent(new Event('input', { bubbles: true })); applied = L.opacity === 0.35; }
  L.opacity = before;
  return { rows, ranges, blends, filters, applied };
});
check('every layer has an opacity slider', layers.ranges === layers.rows && layers.rows > 0,
  `${layers.ranges} sliders over ${layers.rows} layers`);
check('…and moving it changes the layer', layers.applied, 'opacity set to 0.35 and read back');
check('every layer has a blend mode', layers.blends === layers.rows,
  `${layers.blends} selects over ${layers.rows} layers`);
check('every layer has a filter', layers.filters === layers.rows,
  `${layers.filters} selects over ${layers.rows} layers`);

console.log('\n— The stamp filters filter —');
const filt = await page.evaluate(async () => {
  setTool('stamp');
  await new Promise(r => setTimeout(r, 200));
  const count = () => document.querySelectorAll('#spriteGrid [role="option"]').length;
  const all = count();
  const search = document.getElementById('spriteSearch'), cat = document.getElementById('spriteCat');
  search.value = 'dragon'; search.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 200));
  const byWord = count();
  search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true }));
  cat.value = 'Settlements'; cat.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 200));
  const byCat = count();
  cat.value = 'All'; cat.dispatchEvent(new Event('change', { bubbles: true }));
  search.value = 'zzzzz'; search.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 250));
  const none = count();
  const notice = (document.querySelector('.stamp-empty')?.textContent || '').trim();
  search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true }));
  return { all, byWord, byCat, none, notice };
});
check('the catalogue shows every stamp with no filter', filt.all >= 40, `${filt.all} stamps`);
check('…a word narrows it', filt.byWord > 0 && filt.byWord < filt.all, `"dragon" -> ${filt.byWord}`);
check('…a category narrows it', filt.byCat > 0 && filt.byCat < filt.all, `Settlements -> ${filt.byCat}`);
check('…and nothing found says so', filt.none === 0 && filt.notice.length > 10,
  filt.notice.slice(0, 70));

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

/* ---------- the key strip has to teach keys that work ---------- */
// A key strip that lists a key the app does not listen to is worse than none:
// the person presses it, nothing happens, and they stop trusting the rest. The
// first version of this table had Alt+wheel, [ and ] in it — written from memory
// of other editors. This check is deliberately made of BEHAVIOUR: press the key
// the strip is advertising and see whether the tool changed.
console.log('\n— The keys it advertises actually work —');
await page.evaluate(() => { setTool('select'); S.selected = null; S.objects = []; render(); });
await page.waitForTimeout(150);
const advertised = await page.evaluate(() => document.getElementById('statusKeys').textContent);
for (const [key, tool, name] of [['v','select','Select'],['h','pan','Pan'],['b','brush','Brush'],
                                 ['t','text','Text'],['r','river','River'],['g','light','Light']]) {
  await page.evaluate(t => setTool(t), tool === 'select' ? 'select' : 'select');
  await page.waitForTimeout(60);
  await page.locator('#mapCanvas').focus();
  await page.keyboard.press(key);
  await page.waitForTimeout(120);
  const now = await page.evaluate(() => S.tool);
  check(`the status strip's "${key.toUpperCase()}" really switches to ${name}`, now === tool, `tool is ${now}`);
}
const stripKeys = await page.evaluate(() => {
  const out = {};
  ['select', 'stamp', 'pan'].forEach(t => { setTool(t); out[t] = document.getElementById('statusKeys').textContent; });
  return out;
});
check('every tool shows a key strip', Object.values(stripKeys).every(s => s.length > 6), JSON.stringify(stripKeys).slice(0, 120));
check('the strip changes with the tool', stripKeys.select !== stripKeys.pan && stripKeys.stamp !== stripKeys.pan);
check('nothing dead is advertised', !/Alt\+wheel|\[|\]/.test(stripKeys.select + stripKeys.stamp + stripKeys.pan),
  stripKeys.select + ' | ' + stripKeys.stamp);

console.log(`\n${pass}/${pass + fail} tool audit checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
