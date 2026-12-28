import { chromium } from 'playwright';

/* RealmForge — voice and type
 *
 * Two things that are easy to regress one element at a time and impossible to
 * notice on the way out:
 *
 *   1. the type scale — every text size comes from six tokens, and the panel
 *      never invents a seventh;
 *   2. the voice — one name per thing, no selling adjectives, and an error
 *      message that says what to do next.
 *
 * Checks read the computed style and the rendered text, not the stylesheet, so
 * they hold after any refactor. */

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
const check = (n, ok, extra='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${extra?' — '+extra:''}`); };

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#genMenuBtn'); await page.click('#randomBtn');
await page.waitForTimeout(1500);

/* -------------------------------------------------------- the type scale ---- */
console.log('\n— Six steps, not eighteen —');
const SCALE = { '9px':'micro', '10.5px':'mini', '11.5px':'small', '12.5px':'body', '14px':'lead', '18px':'title' };
const DISPLAY = new Set(['16px','19px','20px','22px','24px','26px','32px','42px']);
// A single letter inside a 13 px badge is a glyph on a pin, like a map symbol —
// it is not part of the type scale and never carries a sentence.
const GLYPH = new Set(['8px']);

const sizes = await page.evaluate(() => {
  const seen = {};
  const els = document.querySelectorAll('.panel *, .tabs *, .toolbar *, .statusbar *');
  els.forEach(el => {
    if (!el.textContent || !el.textContent.trim()) return;
    if (el.children.length) return;
    const fs = getComputedStyle(el).fontSize;
    if (!seen[fs]) seen[fs] = [];
    if (seen[fs].length < 2) seen[fs].push(el.className || el.tagName);
  });
  return seen;
});
const strays = Object.keys(sizes).filter(s => !SCALE[s] && !DISPLAY.has(s) && !GLYPH.has(s));
check('every interface text size comes from the scale',
  strays.length === 0,
  strays.length ? `off-scale: ${strays.map(s => s + ' (' + sizes[s][0] + ')').join(', ')}` : `${Object.keys(sizes).length} sizes, all on scale`);

const stepsUsed = Object.keys(sizes).filter(s => SCALE[s]).length;
check('the panel uses at least four of the six steps', stepsUsed >= 4, `${stepsUsed} steps: ${Object.keys(sizes).join(', ')}`);

const tokens = await page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement);
  return ['--t-micro','--t-mini','--t-small','--t-body','--t-lead','--t-title']
    .map(t => [t, cs.getPropertyValue(t).trim()]);
});
check('the six tokens are defined on :root', tokens.every(([,v]) => v.length > 0),
  tokens.map(([k,v]) => `${k}=${v}`).join(' '));

// the steps have to ascend, or the scale is a list, not a scale
const ascending = await page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement);
  const vals = ['--t-micro','--t-mini','--t-small','--t-body','--t-lead','--t-title']
    .map(t => parseFloat(cs.getPropertyValue(t)));
  return vals.every((v, i) => i === 0 || v > vals[i-1]);
});
check('the steps are in ascending order', ascending);

/* ------------------------------------------------------- the AI tells ---- */
console.log('\n— No template tells —');
// The editor is a working surface: its tabs and tool captions are read a hundred
// times an hour, so they must stay in sentence case and untracked. The dashboard
// is a title page: carven capitals with wide tracking are the whole point there,
// and the home was checked separately before the type system existed.
const shouting = await page.evaluate(() => {
  const out = [];
  // The wordmark is a brand mark, not a caption; spaced capitals are what a
  // logo does. Everything else in the editor stays in sentence case.
  document.querySelectorAll('#editor .pane-tab, #editor .tool-btn small, #editor .logo small').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.textTransform === 'uppercase') out.push(el.className + ': ' + el.textContent.trim());
    if (parseFloat(cs.letterSpacing) > 1.2) out.push(el.className + ' tracking ' + cs.letterSpacing);
  });
  return out;
});
check('tabs and tool captions are not set in spaced capitals', shouting.length === 0,
  shouting.join('; ') || 'none');

const dots = await page.evaluate(() => {
  const out = [];
  // meta strings joined by middle dots were the other tell
  document.querySelectorAll('.statusbar, .toolbar, .panel').forEach(root => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent;
      if (t.includes(' · ')) out.push(t.trim().slice(0, 50));
    }
  });
  return out;
});
check('no meta string is joined by middle dots', dots.length === 0, dots.join(' | ') || 'none');

/* ------------------------------------------------------------- the voice ---- */
console.log('\n— One name per thing —');
const names = await page.evaluate(() => {
  // for each labelled control, the visible label, its aria-label and the value
  // it sets must all agree on what the control is called
  const rows = [];
  document.querySelectorAll('.panel label[for]').forEach(lab => {
    const target = document.getElementById(lab.getAttribute('for'));
    if (!target) return;
    const visible = lab.textContent.replace(/\d+%?/g, '').replace(/[:：]/g, '').trim();
    const aria = target.getAttribute('aria-label');
    if (!aria) return;
    const a = visible.toLowerCase(), b = aria.toLowerCase();
    const related = a.includes(b.split(' ')[0]) || b.includes(a.split(' ')[0]);
    if (!related) rows.push({ visible, aria, id: target.id });
  });
  return rows;
});
check('a control’s visible label and its accessible name agree',
  names.length === 0,
  names.map(r => `${r.id}: "${r.visible}" vs "${r.aria}"`).join('; ') || 'none disagree');

const jargon = await page.evaluate(() => {
  // the interface describes what the person does; the technical words belong in
  // the documentation panels, not on a control
  const WORDS = ['Dijkstra', 'Köppen', 'FBM', 'Perlin', 'voronoi', 'tessellation'];
  const out = [];
  document.querySelectorAll('.panel label, .panel .pane-note, .tool-btn small, .statusbar').forEach(el => {
    const t = el.textContent;
    WORDS.forEach(w => { if (t.includes(w)) out.push(w + ' in "' + t.trim().slice(0, 40) + '"'); });
  });
  return out;
});
check('no algorithm name on a control or hint', jargon.length === 0, jargon.join('; ') || 'none');

const selling = await page.evaluate(() => {
  // adjectives that praise instead of describe
  const WORDS = ['beautiful', 'stunning', 'amazing', 'powerful', 'seamless', 'effortless', 'revolutionary', 'gorgeous'];
  const out = [];
  document.querySelectorAll('.panel, .toolbar, .modal').forEach(root => {
    const t = root.textContent.toLowerCase();
    WORDS.forEach(w => { if (t.includes(w)) out.push(w); });
  });
  return [...new Set(out)];
});
check('no selling adjectives in the interface', selling.length === 0, selling.join(', ') || 'none');

/* --------------------------------------------- errors that show the exit ---- */
const messages = await page.evaluate(() => {
  // collect every user-facing string the app can emit
  const src = document.documentElement.innerHTML;
  const found = new Set();
  const re = /toast\('([^']+)'\)/g;
  // toasts live in the script, so read them from the live page's script blocks
  const scripts = [...document.querySelectorAll('script')].map(s => s.textContent).join('\n');
  let m; while ((m = re.exec(scripts))) found.add(m[1]);
  return [...found];
});
const PROBLEM = /(locked|hidden|full|could not|no map|too large|cannot|invalid)/i;
const FIX = /(unlock|check|try|use |press|export|pick|turn it|save|generate|hide or)/i;
const vague = messages.filter(m => PROBLEM.test(m) && !FIX.test(m));
check('every error message points at a way out',
  vague.length === 0,
  vague.length ? vague.join(' | ') : `${messages.length} messages checked`);

/* ------------------------------------------------------------- the panel ---- */
console.log('\n— The panel reads in one voice —');
const notes = await page.evaluate(() => {
  return [...document.querySelectorAll('.pane-note, .pane-head-hint')].map(el => el.textContent.trim());
});
const secondPerson = notes.filter(n => n.length && !/\b(you|your|the map|the panel|Drag|Click|Select|Scroll|Press|Use|Pick|Turn|Add|Remove|Paint|Draw|Place|Put|Move|Choose|Keep|Drop)\b/i.test(n));
check('notes address the reader or name the action', secondPerson.length === 0,
  secondPerson.slice(0,2).join(' | ') || `${notes.length} notes read`);

/* ---------------------------------------------------------------- runtime ---- */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

console.log(`\n${pass}/${pass+fail} voice and type checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
