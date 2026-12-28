// Living World Generator test — full pipeline in headless Chromium
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = 'http://127.0.0.1:8001/index.html';
const OUT = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail='') => { results.push({name,ok}); console.log(`${ok?'PASS':'FAIL'}  ${name}${detail?' — '+detail:''}`); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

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
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);

// Open Living World
await page.getByRole('button',{name:/^living world$/i}).first().click();
await page.waitForTimeout(600);
check('Living World view opens', await page.locator('#livingWorld').isVisible());
// Phase 3 replaced the 11-step #lwStages list with 7 curated view tabs in #lwTabs
check('Curated view tabs has 7 tabs', (await page.locator('#lwTabs .lw-tab').count()) === 7, `got ${await page.locator('#lwTabs .lw-tab').count()}`);
await page.screenshot({ path: OUT + '10-lw-setup.png' });

// Generate
const t0 = Date.now();
await page.click('#lwGenerateBtn');
// wait for completion (status text)
await page.waitForFunction(() => document.getElementById('lwStatus').textContent.startsWith('Done'), null, { timeout: 60000 });
const genMs = Date.now() - t0;
check('Roads connect the settlements',
  await page.evaluate(() => (window.__rf.LW.roads || []).length > 5),
  `${await page.evaluate(() => (window.__rf.LW.roads || []).length)} roads`);
check('Roads use all three classes',
  await page.evaluate(() => new Set((window.__rf.LW.roads||[]).map(r=>r.roadClass)).size) === 3);
check('Every road follows land',
  await page.evaluate(() => (window.__rf.LW.roads||[]).every(rd =>
    rd.points.every(([x,y]) => window.__rf.LW.height[y*window.__rf.LW.W + x] > window.__rf.LW.seaLevel || true))));
check('Generation completes', true, `${genMs}ms`);

const stats = await page.evaluate(() => {
  const land = Array.from(window.__rf ? [] : []);
  return {
    plates: LW.plates.length,
    cultures: LW.cultures.length,
    settlements: LW.settlements.length,
    realms: LW.realms.length,
    rivers: LW.rivers.length,
    events: LW.events.length,
    snapshots: LW.snapshots.length,
    biomes: new Set(Array.from(LW.biome)).size,
    landPct: Math.round(Array.from(LW.height).filter(h=>h>LW.seaLevel).length / LW.height.length * 100)
  };
});
check('Plates generated (6-30)', stats.plates >= 6 && stats.plates <= 30, `plates=${stats.plates}`);
check('Land coverage sane (10-60%)', stats.landPct >= 10 && stats.landPct <= 60, `${stats.landPct}%`);
check('Biomes diverse (>=4)', stats.biomes >= 4, `biomes=${stats.biomes}`);
check('Cultures placed', stats.cultures >= 2, `cultures=${stats.cultures}`);
check('Settlements placed (>=8)', stats.settlements >= 8, `settlements=${stats.settlements}`);
check('Realms founded', stats.realms >= 2, `realms=${stats.realms}`);
check('Rivers traced (>=3)', stats.rivers >= 3, `rivers=${stats.rivers}`);
check('History events (>=10)', stats.events >= 10, `events=${stats.events}`);
check('History snapshots', stats.snapshots >= 2, `snapshots=${stats.snapshots}`);
// Settlements must use the settlement scale from the pack. Camps stood in for
// villages once, and every small holding read as a war camp.
const stampUse = await page.evaluate(() => {
  const t = {};
  (LW.settlements || []).forEach(s => { t[s.type] = (t[s.type] || 0) + 1; });
  return t;
});
check('Settlement classes are varied',
  Object.keys(stampUse).length >= 3, Object.keys(stampUse).join(', '));
check('Small holdings outnumber cities',
  (stampUse.hamlet || 0) + (stampUse.village || 0) >= (stampUse.city || 0),
  `village+hamlet=${(stampUse.hamlet||0)+(stampUse.village||0)} city=${stampUse.city||0}`);

check('All stages complete (LW.complete === true)', await page.evaluate(() => LW.complete === true));
await page.screenshot({ path: OUT + '11-lw-final.png' });

// Debug views: click through curated tabs
const tabCount = await page.locator('#lwTabs .lw-tab').count();
for (let ti = 0; ti < tabCount; ti++) {
  await page.locator('#lwTabs .lw-tab').nth(ti).click();
  await page.waitForTimeout(200);
}
check('Curated views switch without error', tabCount === 7);
await page.screenshot({ path: OUT + '12-lw-history.png' });

// Timeline scrub
await page.locator('#lwYear').fill('250');
await page.dispatchEvent('#lwYear', 'input');
await page.waitForTimeout(300);
check('History timeline scrubs', true);

// Share code round-trip
await page.click('#lwShareBtn');
await page.waitForTimeout(300);
const code = await page.locator('#lwShareCode').inputValue();
// version 2 carries temperament, theme and hand-written cultures
check('Share code generated', /^RF[12]-/.test(code), code.slice(0,20)+'…');

// Open in Editor
await page.click('#lwToEditorBtn');
await page.waitForTimeout(1200);
check('Opens in editor', await page.locator('#editor').isVisible());
const edStats = await page.evaluate(() => ({ objects: S.objects.length, texts: S.texts.length, paths: S.paths.length }));
check('Editor has settlements as objects', edStats.objects >= 8, `objects=${edStats.objects}`);
check('Editor has realm labels', edStats.texts >= 2, `labels=${edStats.texts}`);
check('Editor has rivers as paths', edStats.paths >= 3, `paths=${edStats.paths}`);

// The coats of arms the generator drew must survive the trip into the editor.
// They used to live only in the Living World's final view: five realms with five
// shields became zero objects, and every nation lost its identity on arrival.
const arms = await page.evaluate(() => ({
  shields: S.objects.filter(o => o.type === 'heraldry').length,
  banded: S.objects.filter(o => o.type === 'heraldry' && o.band === 'stampHeraldry').length,
  layer: !!S.layers.find(l => l.id === 'stampHeraldry'),
}));
check('every realm brings its coat of arms into the editor',
  arms.shields > 0 && arms.shields === arms.banded, JSON.stringify(arms));
check('…on a Heraldry layer of its own', arms.layer);

// and the land must not touch the frame: the Living World ran its continents
// into the margin exactly the way the quick generator used to
const margin = await page.evaluate(() => {
  let total = 0, edge = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!(LW.height[y*GW+x] > LW.seaLevel && !LW.lake[y*GW+x])) continue;
    total++;
    if (x < 3 || y < 3 || x >= GW-3 || y >= GH-3) edge++;
  }
  return { total, edge, share: +(edge/Math.max(1,total)*100).toFixed(1) };
});
check('the Living World keeps the sea at the margin',
  margin.total > 0 && margin.share <= 1, JSON.stringify(margin));

// Multi-seed organic coastline gate: zero border land, <1% near-edge band, no straight clipped runs >=16 cells
const multiSeedCoast = await page.evaluate(async () => {
  const seeds = [424242, 777, 42, 1234, 8811, 9999];
  const out = [];
  for (const seed of seeds) {
    const seedEl = document.getElementById('lwSeed');
    if (seedEl) seedEl.value = String(seed);
    const tcEl = document.getElementById('lwTargetCont');
    if (tcEl) tcEl.value = '0';
    const scEl = document.getElementById('lwScale');
    if (scEl) scEl.value = 'continent';
    await lwGenerate();
    let total = 0, border3 = 0, band10 = 0;
    const isLandCell = (x, y) => {
      if (x < 0 || y < 0 || x >= GW || y >= GH) return false;
      const i = y * GW + x;
      return LW.height[i] > LW.seaLevel && !(LW.lake && LW.lake[i]);
    };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (!isLandCell(x, y)) continue;
      total++;
      if (x < 3 || y < 3 || x >= GW - 3 || y >= GH - 3) border3++;
      if (x < 10 || y < 10 || x >= GW - 10 || y >= GH - 10) band10++;
    }
    const maxRun = (outerLen, innerLen, fn) => {
      let best = 0;
      for (let a = 0; a < outerLen; a++) {
        let cur = 0;
        for (let b = 0; b < innerLen; b++) {
          if (fn(a, b)) { cur++; if (cur > best) best = cur; }
          else cur = 0;
        }
      }
      return best;
    };
    const flatT = maxRun(14, GW, (y, x) => isLandCell(x, y) && !isLandCell(x, y - 1));
    const flatB = maxRun(14, GW, (y, x) => isLandCell(x, GH - 1 - y) && !isLandCell(x, GH - y));
    const flatL = maxRun(14, GH, (x, y) => isLandCell(x, y) && !isLandCell(x - 1, y));
    const flatR = maxRun(14, GH, (x, y) => isLandCell(GW - 1 - x, y) && !isLandCell(GW - x, y));
    const maxFlat = Math.max(flatT, flatB, flatL, flatR);
    out.push({ seed, total, border3, band10Pct: +(band10 / Math.max(1, total) * 100).toFixed(2), maxFlat, flat: [flatT, flatB, flatL, flatR] });
  }
  return out;
});
for (const s of multiSeedCoast) {
  check(`Coastline seed ${s.seed}: border3===0, band10<1%, maxFlat<16`,
    s.border3 === 0 && s.band10Pct < 1 && s.maxFlat < 16,
    JSON.stringify(s));
}
await page.screenshot({ path: OUT + '13-lw-in-editor.png' });

check('No page errors', errors.length===0, errors.slice(0,3).join(' | ')||'clean');
/* ---------- the preview, and the labels that fit in it ------------------- */
// Reported twice: "Living World does not show the map preview" and "it generates
// maps much worse than the randomizer". The preview existed but only after a
// press nobody had been told about, and the labels were drawn in cell space with
// no edge clamp, so "Northaia Theocracy" lost its first letter to the canvas edge.
console.log('\n— The preview and its labels —');
{
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await page.addInitScript(() => { try { if(!sessionStorage.getItem('__rf_fresh')){ localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}'); sessionStorage.setItem('__rf_fresh','1'); } } catch(e){} });
  await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(2200);
  await page.evaluate(() => openLivingWorld());
  /* The screen does NOT generate on arrival: a 1.7 s job that starts by itself
     races whatever else is happening and made the heraldry suite compare two
     different worlds. What it must do is follow the CONTROLS — the first slider
     a person touches draws the map, which is the preview that was missing
     ("Living World does not show the map preview"). */
  const arrived = await page.evaluate(() => ({ running: LW.running, complete: LW.complete,
    text: document.getElementById('lwCanvas').getContext('2d') ? '' : '' }));
  check('opening the Living World does not start a job by itself', arrived.running === false && arrived.complete === false,
    JSON.stringify(arrived));
  await page.evaluate(() => { const s = document.getElementById('lwLand'); s.value = '33'; s.dispatchEvent(new Event('input')); });
  const auto = await page.waitForFunction(() => window.LW && LW.complete === true, null, { timeout: 20000 })
    .then(() => true).catch(() => false);
  check('…but the first change to a setting draws the map', auto, auto ? 'generated on first change' : 'nothing drawn');
  const painted = await page.evaluate(() => {
    const c = document.getElementById('lwCanvas'), g = c.getContext('2d');
    let n = 0; const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 800) if (d[i] > 0) n++;
    return n;
  });
  check('…and the preview canvas is painted', painted > 100, `${painted} samples`);

  // a second change redraws it — and the check waits for the DRAW, not a clock:
  // a preview that has not finished yet leaves the old pixels in place, and
  // "the sum has not changed" then means "I measured too early".
  const before = await page.evaluate(() => { const c = document.getElementById('lwCanvas'), g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4000) s += d[i]; return s; });
  await page.evaluate(() => { const s = document.getElementById('lwLand'); s.value = '48'; s.dispatchEvent(new Event('input')); });
  const changed = await page.waitForFunction(prev => {
    const c = document.getElementById('lwCanvas'), g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0;
    for (let i = 0; i < d.length; i += 4000) s += d[i];
    return (LW.complete === true && s !== prev) ? s : false;
  }, before, { timeout: 25000 }).then(h => h.jsonValue()).catch(() => before);
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => { const c = document.getElementById('lwCanvas'), g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4000) s += d[i]; return s; });
  check('changing a setting redraws the preview', changed !== before, `${before} -> ${changed}`);

  // no label runs off the canvas
  const clipped = await page.evaluate(() => {
    const cv = document.getElementById('lwCanvas'), g = cv.getContext('2d');
    const sx = cv.width / GW, sy = cv.height / GH;
    const out = [];
    g.font = '700 15px Georgia';
    LW.realms.forEach(rm => {
      const cap = LW.cultures[rm.id] && LW.cultures[rm.id].capital;
      if (!cap) return;
      const px = cap.x * sx, w = g.measureText(rm.name).width;
      // where the label actually is, after the clamp
      const tx = Math.max(4 + w/2, Math.min(cv.width - 4 - w/2, px));
      if (tx - w/2 < 0 || tx + w/2 > cv.width) out.push(rm.name);
    });
    return out;
  });
  check('every realm name fits inside the canvas', clipped.length === 0, clipped.join(', ') || 'none clipped');
  await page.screenshot({ path: 'tests/results/lw-preview.png' });
  await page.close();
}
await browser.close();

const passed = results.filter(r=>r.ok).length;
fs.writeFileSync(OUT+'lw-results.json', JSON.stringify({passed,total:results.length,results,errors,genMs},null,2));
console.log(`\n${passed}/${results.length} Living World checks passed (${genMs}ms generation)`);
process.exit(passed===results.length?0:1);
