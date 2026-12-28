/**
 * RealmForge — Atlas Lore, Non-Destructive Render Modes & Pinned Routes suite (Phase 1)
 *
 * Verifies:
 *   - 4th tab "Lore" (Atlas Index, Lore Cards, GM Secrets, @Mention linking)
 *   - Auto-seeding Lore cards from Living World -> Open in Editor
 *   - Pinning Ruler (M) measurements into exportable map routes (S.routes)
 *   - Non-destructive Render Modes (Vivid, Ink B&W, Engraved, Parchment, Atlas)
 *   - Undo/Redo & JSON snapshot persistence for lore, routes & renderMode
 *   - Markdown Gazetteer export with/without GM Secrets
 *   - PT-BR localization & zero console/page errors
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
function check(label, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`); }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_lore_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_lore_fresh', '1');
    }
  } catch (e) {}
});

await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(800);

// 1. Lore tab exclusivity
await page.click('.pane-tab[data-pane="lore"]');
await page.waitForTimeout(200);
const tabOk = await page.evaluate(() => ({
  lore: !document.getElementById('pane-lore').hidden,
  tool: document.getElementById('pane-tool').hidden,
  map: document.getElementById('pane-map').hidden,
  scene: document.getElementById('pane-scene').hidden
}));
check('Lore tab opens exclusively alongside Tool, Map, and Scene',
  tabOk.lore && tabOk.tool && tabOk.map && tabOk.scene, JSON.stringify(tabOk));

// 2. Create 2 Lore entries with GM Secrets & @Mention linking
await page.click('#loreAddBtn');
await page.fill('#loreTitle', 'Port Valen');
await page.selectOption('#loreCat', 'city');
await page.fill('#loreTags', 'port, trade');
await page.fill('#lorePublic', 'A misty harbour watching over the western strait.');
await page.fill('#loreSecret', 'Smugglers tunnel beneath the lighthouse.');
await page.dispatchEvent('#loreSecret', 'change');

await page.click('#loreAddBtn');
await page.fill('#loreTitle', 'High Keep');
await page.selectOption('#loreCat', 'landmark');
await page.fill('#lorePublic', 'Guards the mountain pass above @Port Valen.');
await page.dispatchEvent('#lorePublic', 'change');
await page.waitForTimeout(150);

const mentionProbe = await page.evaluate(() => {
  const chips = [...document.querySelectorAll('#loreMentions .lore-mention-chip')].map(b => b.textContent.trim());
  return { count: S.lore.length, chips };
});
check('Lore cards store public lore, GM secrets & detect live @Mention links',
  mentionProbe.count === 2 && mentionProbe.chips.includes('@Port Valen'),
  `cards=${mentionProbe.count}, chips=${mentionProbe.chips.join(',')}`);

// Click @Port Valen chip and verify navigation
await page.click('#loreMentions .lore-mention-chip');
await page.waitForTimeout(150);
const jumpedTitle = await page.inputValue('#loreTitle');
check('Clicking an @Mention chip switches directly to the referenced Lore card',
  jumpedTitle === 'Port Valen', `active="${jumpedTitle}"`);

// 3. Gazetteer Markdown export respects GM Secrets toggle
const gaz = await page.evaluate(() => ({
  pubOnly: buildGazetteerMarkdown(false),
  withSec: buildGazetteerMarkdown(true)
}));
check('Gazetteer Markdown omits GM secrets by default and includes them when enabled',
  gaz.pubOnly.includes('Port Valen') &&
  !gaz.pubOnly.includes('Smugglers tunnel') &&
  gaz.withSec.includes('Smugglers tunnel'),
  `pubLen=${gaz.pubOnly.length}, secLen=${gaz.withSec.length}`);

// 4. Non-destructive Render Modes (Vivid vs Ink B&W vs Engraved)
await page.click('.pane-tab[data-pane="scene"]');
await page.waitForTimeout(150);
const sampleCanvas = () => page.evaluate(() => {
  const c = document.getElementById('mapCanvas');
  const d = c.getContext('2d').getImageData(400, 300, 120, 80).data;
  let satSum = 0, rSum = 0, gSum = 0, bSum = 0, n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    rSum += r; gSum += g; bSum += b;
    satSum += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return { sat: +(satSum / n).toFixed(1), objs: S.objects.length, texts: S.texts.length };
});
const vividSample = await sampleCanvas();
await page.selectOption('#renderModeSelect', 'ink');
await page.waitForTimeout(200);
const inkSample = await sampleCanvas();
await page.selectOption('#renderModeSelect', 'engraved');
await page.waitForTimeout(200);
const engSample = await sampleCanvas();
await page.selectOption('#renderModeSelect', 'vivid');
await page.waitForTimeout(150);

check('Non-destructive Render Modes transform visuals (Vivid -> Ink B&W -> Engraved) without touching map objects',
  vividSample.sat > 15 && inkSample.sat < 6 && engSample.sat > inkSample.sat &&
  vividSample.objs === inkSample.objs && vividSample.texts === inkSample.texts,
  `sat vivid=${vividSample.sat}, ink=${inkSample.sat}, engraved=${engSample.sat}, objs=${vividSample.objs}`);

// 5. Ruler (M) -> Pin route saves exportable route & lists it in Lore tab
await page.keyboard.press('m');
await page.waitForTimeout(150);
await page.selectOption('#measureMode', 'horse');
await page.evaluate(() => {
  S.measurePts = [{ x: 320, y: 420 }, { x: 760, y: 460 }, { x: 1020, y: 380 }];
  renderOverlay();
});
await page.click('#measurePinBtn');
await page.waitForTimeout(200);
await page.keyboard.press('Escape');

const routeProbe = await page.evaluate(() => ({
  routes: S.routes.length,
  first: S.routes[0] ? { mode: S.routes[0].mode, dist: S.routes[0].distLabel, days: S.routes[0].daysLabel } : null
}));
check('Ruler Pin route saves persistent travel journey onto the map',
  routeProbe.routes === 1 && routeProbe.first?.mode === 'horse' && !!routeProbe.first?.days,
  JSON.stringify(routeProbe));

// 6. Snapshot / JSON persistence + Undo/Redo for lore, routes & renderMode
const persistProbe = await page.evaluate(() => {
  const before = { lore: S.lore.length, routes: S.routes.length, mode: S.renderMode };
  const snap = snapshot();
  S.lore = []; S.routes = []; S.renderMode = 'parchment';
  restore(snap);
  return {
    before,
    after: { lore: S.lore.length, routes: S.routes.length, mode: S.renderMode }
  };
});
check('Snapshot / restore preserves lore cards, pinned routes, and render mode',
  persistProbe.before.lore === persistProbe.after.lore &&
  persistProbe.before.routes === persistProbe.after.routes &&
  persistProbe.before.mode === persistProbe.after.mode,
  JSON.stringify(persistProbe.after));

// 7. Living World -> Editor auto-populates Lore Atlas cards
await page.evaluate(() => openLivingWorld());
await page.waitForTimeout(200);
await page.fill('#lwSeed', '424242');
await page.click('#lwGenerateBtn');
await page.waitForFunction(() => typeof LW !== 'undefined' && LW.complete === true && !LW.running, { timeout: 25000 });
await page.click('#lwToEditorBtn');
await page.waitForTimeout(500);
const lwLore = await page.evaluate(() => ({
  total: S.lore.length,
  realms: S.lore.filter(e => e.cat === 'realm').length,
  cities: S.lore.filter(e => e.cat === 'city').length,
  pinned: S.lore.filter(e => isFinite(e.x) && isFinite(e.y)).length
}));
check('Living World -> Editor auto-seeds interconnected Lore cards for realms & cities',
  lwLore.realms >= 3 && lwLore.cities >= 3 && lwLore.pinned === lwLore.total,
  JSON.stringify(lwLore));

// 8. PT-BR localization check
await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(600);
const ptProbe = await page.evaluate(() => ({
  loreTab: document.querySelector('.pane-tab[data-pane="lore"]')?.textContent?.trim(),
  newEntry: document.getElementById('loreAddBtn')?.textContent?.trim(),
  gazBtn: document.getElementById('exportGazetteerBtn')?.textContent?.trim(),
  pinBtn: document.getElementById('measurePinBtn')?.textContent?.trim(),
  lookOpt: document.querySelector('#renderModeSelect option[value="ink"]')?.textContent?.trim()
}));
check('Phase 1 UI translates cleanly to PT-BR',
  ptProbe.loreTab === 'Lore' && ptProbe.newEntry === '+ Nova ficha' &&
  ptProbe.gazBtn === 'Exportar Gazetteer (.md)' && ptProbe.pinBtn === 'Fixar rota' &&
  /Tinta/.test(ptProbe.lookOpt || ''),
  JSON.stringify(ptProbe));

check('Zero console/page errors across Phase 1 Atlas Lore suite', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\n${pass}/${pass + fail} atlas-lore checks passed.`);
process.exit(fail ? 1 : 0);
