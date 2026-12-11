import { chromium } from 'playwright';

// D3: the classic vector kit was unreachable.
//
// Both packs ship in the repo. `setArtPack` existed and worked, and was wired
// only to window.__rf — the test hook. So a person could not choose the kit,
// and AUDIT.md §3 listed it as dead weight: a pack nobody can reach is either a
// missing control or code to delete. This makes it a control.
//
// What has to be true:
//   * both packs are choosable from the stamp pane, with the current one marked;
//   * switching really switches the art — the stamp grid draws different files,
//     not the same cached pictures under a new label;
//   * the choice survives a reload (it is a preference, not a session state);
//   * nothing placed on the map is lost when the pack changes.

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1100);

/* ---------- 1. one pack is offered, not two ------------------------------ */
console.log('\n— One pack, no toggle —');
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(1200);
await page.evaluate(() => setTool('stamp'));
await page.waitForTimeout(400);

const ctrl = await page.evaluate(() => ({
  ai: !!document.getElementById('packAiBtn'),
  kit: !!document.getElementById('packKitBtn'),
  pack: window.__rf.artPack,
  note: document.getElementById('spritePackNote')?.textContent.trim() || '',
  catalogue: document.querySelectorAll('#spriteGrid .stamp-item').length,
}));
/* The "Vector kit" toggle was removed on request: an art pack nobody would pick
   on purpose is a control that only invites a worse-looking map. The kit still
   exists in the build as the fallback for a failed fetch, and setArtPack('classic')
   still works — but the PANEL offers one pack, and this check is what keeps a
   second toggle from creeping back in. */
check('the panel offers no second art pack', ctrl.ai === false && ctrl.kit === false,
  `packAiBtn=${ctrl.ai}, packKitBtn=${ctrl.kit}`);
check('the watercolour pack is the one that is on', ctrl.pack === 'ai', String(ctrl.pack));
check('the note describes the watercolour pack', /watercolour/i.test(ctrl.note), ctrl.note.slice(0, 60));
/* The catalogue fills a moment after the editor opens, because the stamp art is
   fetched on demand now (sprites.js defers it until something will draw it).
   Waiting for the count instead of sampling it was always right; the old version
   of this check only passed because clicking a pack button re-triggered the load,
   and those buttons are gone. */
await page.waitForFunction(() => document.querySelectorAll('#spriteGrid .stamp-item').length > 40,
  null, { timeout: 30000 }).catch(() => {});
const filled = await page.evaluate(() => document.querySelectorAll('#spriteGrid .stamp-item').length);
check('the catalogue is full', filled > 40, `${filled} stamps`);

/* ---------- 2. switching really switches the art ------------------------- */
console.log('\n— The other pack is really the other art —');
// The catalogue fills as sprite files arrive, so its count is only meaningful
// once it stops changing. Measured: comparing a count taken mid-load against one
// taken later made this suite pass alone and fail inside the battery (loaded
// CPU, slower image decode) — the suite blamed the product for its own timing.
/* The catalogue is built when the Stamp tool first makes its section visible
   (see loadSprites in src/sprites.js: the 52 images are not fetched on the home
   any more). A person switching packs in this panel has the tool open, so the
   test opens it too — measuring a grid that nobody has asked to see was
   measuring the old eager build, not the catalogue. */
await page.evaluate(() => { if (typeof setTool === 'function') setTool('stamp'); });
await page.waitForTimeout(400);
const settle = async () => {
  await page.waitForFunction(() => {
    const n = document.querySelectorAll('#spriteGrid .stamp-item').length;
    if (window.__settleN === n) { window.__settleT = (window.__settleT || 0) + 1; }
    else { window.__settleN = n; window.__settleT = 0; }
    return window.__settleT >= 3;
  }, null, { timeout: 30000, polling: 100 });
  return page.evaluate(() => document.querySelectorAll('#spriteGrid .stamp-item').length);
};
await settle();
const before = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('#spriteGrid img')].slice(0, 6).map(i => i.getAttribute('src'));
  return {
    srcs: imgs,
    count: document.querySelectorAll('#spriteGrid .stamp-item').length,
    ids: [...document.querySelectorAll('#spriteGrid .stamp-item')].map(d => d.dataset.stampId).sort(),
  };
});
await page.evaluate(() => setArtPack('classic'));
await page.waitForTimeout(1200);
await settle();
const after = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('#spriteGrid img')].slice(0, 6).map(i => i.getAttribute('src'));
  return {
    srcs: imgs,
    count: document.querySelectorAll('#spriteGrid .stamp-item').length,
    ids: [...document.querySelectorAll('#spriteGrid .stamp-item')].map(d => d.dataset.stampId).sort(),
    pack: window.__rf.artPack,
    note: document.getElementById('spritePackNote').textContent.trim(),
    stored: localStorage.getItem('realmforge.artPack'),
  };
});
check('the pack really changed', after.pack === 'classic');
// the stronger claim: the same stamps, not merely the same number of them
check('the catalogue still shows every stamp, the same ones',
  after.count === before.count && after.count > 40 &&
  after.ids.join(',') === before.ids.join(','),
  `${before.count} → ${after.count}` +
  (after.ids.join(',') !== before.ids.join(',')
    ? `; missing: ${before.ids.filter(i => !after.ids.includes(i)).join(', ') || 'none'}`
    : ''));
check('the art files are different files, not the same ones relabelled',
  after.srcs.every((s, i) => s !== before.srcs[i]),
  `${before.srcs[0]} → ${after.srcs[0]}`);
check('the pack is stored', after.stored === 'classic', String(after.stored));
check('the note describes the pack that is on', /classic|vector/i.test(after.note), after.note.slice(0, 60));

/* ---------- 3. nothing already placed is lost ---------------------------- */
console.log('\n— A pack is a change of art, not a change of document —');
const placed = await page.evaluate(() => {
  generateWorld(2024); render();
  return { objects: S.objects.length, texts: S.texts.length };
});
await page.waitForTimeout(400);
await page.evaluate(() => setArtPack('ai'));
await page.waitForTimeout(1600);
const survived = await page.evaluate(() => ({
  objects: S.objects.length, texts: S.texts.length, pack: window.__rf.artPack,
}));
check('a map keeps every stamp and label across a pack switch',
  survived.objects === placed.objects && survived.texts === placed.texts && survived.objects > 0,
  `${placed.objects}/${placed.texts} → ${survived.objects}/${survived.texts}`);

/* ---------- 4. the choice survives a reload ------------------------------ */
console.log('\n— A preference, not a session —');
await page.evaluate(() => setArtPack('classic'));
await page.waitForTimeout(1200);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1400);
const reloaded = await page.evaluate(() => ({
  pack: window.__rf.artPack,
  kit: (document.getElementById('packKitBtn') || {}).getAttribute?.('aria-pressed'),
  stored: localStorage.getItem('realmforge.artPack'),
}));
/* The kit is not on the panel any more, so there is no button to read back: the
   claim is that the CHOICE survives a reload, which is what the stored key and
   the live pack say. */
check('the pack is remembered after a reload',
  reloaded.pack === 'classic' && reloaded.stored === 'classic',
  JSON.stringify({ pack: reloaded.pack, stored: reloaded.stored }));

// leave the browser on the shipped default so later suites see what a first
// visitor sees
await page.evaluate(() => window.__rf.setArtPack('ai'));
await page.waitForTimeout(600);

/* ---------- 5. a bad value is refused, not stored ------------------------ */
const refused = await page.evaluate(() => {
  const before = window.__rf.artPack;
  const r = window.__rf.setArtPack('oil-painting');
  return { r, before, after: window.__rf.artPack, stored: localStorage.getItem('realmforge.artPack') };
});
check('an unknown pack name is refused instead of stored',
  refused.r === false && refused.after === refused.before && refused.stored !== 'oil-painting',
  JSON.stringify(refused));

console.log('');
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); fail++; }
else console.log('No console or page errors');
console.log(`\n${pass}/${pass + fail} art pack checks passed`);
await browser.close();
if (fail) process.exit(1);
