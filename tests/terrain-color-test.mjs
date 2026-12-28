import { chromium } from 'playwright';

// A2: the free colour in the terrain brush.
//
// The promise: the palette of 11 stays, and any colour can be painted with it —
// and the free colour is not a flat fill dropped next to painted ground. It
// carries the same grain, derives its own speckles, gets its own cached texture,
// and never touches the shared TERRAINS table (the plate worker on the home
// screen reads that table; a colour written into it would leak into the
// thumbnails).
//
// What is checked here:
//   1. the palette still works exactly as it did;
//   2. a custom colour paints in that colour, with grain;
//   3. two custom colours are two textures, not one reused;
//   4. the palette is untouched afterwards (11 entries, no contamination);
//   5. the choice survives save/load, including the panel it drives;
//   6. the label on a swatch meets AA at every palette colour.

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};
const errors = [];

const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(900);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(1200);
await page.evaluate(() => setTool('brush'));
await page.waitForTimeout(300);

// reads a patch of the terrain canvas: how much was painted, its mean colour,
// and how much the channel varies (grain). A flat fill has sd ≈ 0.
const patch = (x, y) => page.evaluate(([px, py]) => {
  const d = window.__rf.terrainCtx.getImageData(px - 20, py - 20, 40, 40).data;
  let n = 0, sr = 0, sg = 0, sb = 0; const ch = [];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 200) { n++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; ch.push(d[i]); }
  }
  const mean = ch.length ? ch.reduce((a, b) => a + b, 0) / ch.length : 0;
  const sd = ch.length ? Math.sqrt(ch.reduce((a, b) => a + (b - mean) ** 2, 0) / ch.length) : 0;
  return { n, rgb: n ? [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)] : null, sd: +sd.toFixed(1) };
}, [x, y]);

/* ---------- 1. the palette, unchanged ------------------------------------- */
console.log('\n— The palette of 11 —');
const boot = await page.evaluate(() => ({
  terrains: Object.keys(TERRAINS).length,
  swatches: document.querySelectorAll('#terrainSwatches .swatch').length,
  picker: !!document.getElementById('terrainColor'),
}));
check('the palette still has its 11 terrains', boot.terrains === 11, String(boot.terrains));
check('…and 11 swatches on screen, plus the free colour', boot.swatches === 11 && boot.picker);

await page.evaluate(() => { S.opacity = 1; S.brushSize = 200; pickTerrain('grass'); paintTerrain(300, 300); });
const grass = await patch(300, 300);
// the tile's own mean, sampled now: this is what "the same grassland" means
const grassTex = await page.evaluate(() => {
  const d = getTexCanvas('grass').getContext('2d').getImageData(0, 0, 512, 512).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; n++; }
  return { rgb: [Math.round(r/n), Math.round(g/n), Math.round(b/n)] };
});
check('painting grassland works and has grain', grass.n > 1000 && grass.sd > 3,
  `${grass.rgb} sd ${grass.sd}`);

/* ---------- 2. a custom colour paints with grain -------------------------- */
console.log('\n— A colour of your own —');
await page.evaluate(() => {
  const el = document.getElementById('terrainColor');
  el.value = '#c03020';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(250);
const picked = await page.evaluate(() => ({
  key: S.terrain,
  name: document.getElementById('customTerrainName').textContent,
  customActive: document.getElementById('customTerrainSwatch').classList.contains('active'),
  paletteActive: document.querySelectorAll('#terrainSwatches .swatch.active').length,
  tool: S.tool,
}));
check('picking a colour puts it in the brush', picked.key === 'custom:#c03020', picked.key);
check('…the panel says which colour, in words', /^Custom — \w/.test(picked.name), picked.name);
check('…the custom swatch is the active one, no palette swatch is',
  picked.customActive && picked.paletteActive === 0);

await page.evaluate(() => paintTerrain(700, 300));
const red = await patch(700, 300);
check('the custom colour paints in that colour', red.n > 1000 && red.rgb[0] > 140 && red.rgb[1] < 90,
  `${red.rgb}`);
check('…with grain, not as a flat fill', red.sd > 3, `sd ${red.sd}`);
// the chosen colour is dominant, the grain is a variation on it
const hueOk = await page.evaluate(() => {
  const { h } = hexToHsl('#c03020');
  const spec = customTerrainColours('#c03020');
  return spec.speck.every(s => { const d = Math.abs(hexToHsl(s).h - h); return Math.min(d, 360 - d) < 40; });
});
check('the grain keeps the hue it was given', hueOk === true);

/* ---------- 3. two colours, two textures --------------------------------- */
await page.evaluate(() => {
  const el = document.getElementById('terrainColor');
  el.value = '#2040c0';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  paintTerrain(1100, 300);
});
const blue = await patch(1100, 300);
check('a second colour is its own texture, not the first one reused',
  blue.rgb && blue.rgb[2] > 140 && blue.rgb[0] < 90, `${blue.rgb}`);
const distinctTex = await page.evaluate(() => {
  const a = getTexCanvas('custom:#c03020'), b = getTexCanvas('custom:#2040c0');
  const da = a.getContext('2d').getImageData(0, 0, 160, 160).data;
  const db = b.getContext('2d').getImageData(0, 0, 160, 160).data;
  // compare a strip: two different colours must differ in most pixels
  let diff = 0, tot = 0;
  for (let y = 0; y < 160; y++) {
    const i = (y * 160 + 40) * 4;
    tot++;
    if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 40) diff++;
  }
  return { diff, tot };
});
check('…because the two textures are actually different', distinctTex.diff === distinctTex.tot,
  `${distinctTex.diff}/${distinctTex.tot} pixels differ`);

/* ---------- 4. the palette is not contaminated --------------------------- */
console.log('\n— The palette stays the palette —');
const after = await page.evaluate(() => ({
  terrains: Object.keys(TERRAINS).length,
  grassBase: TERRAINS.grass.base,
  hasCustomKey: Object.keys(TERRAINS).some(k => k.startsWith('custom:')),
}));
check('a session of custom colours leaves TERRAINS with its 11 entries', after.terrains === 11);
check('…none of them a custom key', !after.hasCustomKey);
// E6 changed the factory colour on purpose: the reference's land averages
  // 148/136/94 (an olive-khaki) and ours was 127/174/76 (a lawn green). What this
  // check is FOR is that a session of custom colours never writes into the shared
  // palette — so it pins today's value, whatever it is, and would still fail if
  // custom painting leaked.
  check('…and the factory colours are untouched', after.grassBase === '#b3b473',
  after.grassBase + ' (E6: was #7fae4c, moved to match the reference\'s olive)');

// the same palette colour after a custom one still paints the same way
await page.evaluate(() => { pickTerrain('lava'); paintTerrain(300, 700); });
const lava = await patch(300, 700);
check('the palette still paints after a custom colour', lava.n > 1000 && lava.rgb[0] > 60, `${lava.rgb}`);
await page.evaluate(() => { pickTerrain('grass'); paintTerrain(700, 700); });
const grass2 = await patch(700, 700);
/* The claim is that the PALETTE is uncontaminated: painting lava in between must
   not change what grass is made of. The first form of this check compared two
   spots on the map (300,300 and 700,700) and allowed 12 — which quietly assumed
   the tile is flat. It is not, and since E3 it is deliberately not: the wash that
   gives the land its tonal range is a low-frequency field, so two 40x40 windows a
   quarter of the map apart land on different parts of it. Measured before this
   rewrite: 109,153,62 against 126,174,72 — a 21-point gap that says nothing about
   the palette and everything about where the brush landed.
   The palette is the TILE, so the tile is what gets compared: the whole texture's
   mean must be the same texture mean as before the custom colour was used. */
const texNow = await page.evaluate(() => {
  const d = getTexCanvas('grass').getContext('2d').getImageData(0, 0, 512, 512).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; n++; }
  return [Math.round(r/n), Math.round(g/n), Math.round(b/n)];
});
check('…and grassland is the same grassland as before',
  Math.abs(texNow[0] - grassTex.rgb[0]) < 6 && Math.abs(texNow[1] - grassTex.rgb[1]) < 6,
  `texture ${grassTex.rgb} → ${texNow}`);

/* ---------- 5. the choice survives a save -------------------------------- */
console.log('\n— The colour in your hand is part of the map —');
await page.evaluate(() => {
  const el = document.getElementById('terrainColor');
  el.value = '#3f7a4a';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(200);
await page.click('#fileMenuBtn'); await page.click('#saveBtn'); await page.waitForTimeout(500);
await page.evaluate(() => pickTerrain('grass'));
await page.waitForTimeout(200);
await page.click('#fileMenuBtn'); await page.click('#loadBtn'); await page.waitForTimeout(900);
const loaded = await page.evaluate(() => ({
  key: S.terrain,
  name: document.getElementById('customTerrainName').textContent,
  customActive: document.getElementById('customTerrainSwatch').classList.contains('active'),
  // the painting itself has to come back too: this is the field the brush
  // key must never be written into
  painted: (() => {
    const d = window.__rf.terrainCtx.getImageData(660, 260, 40, 40).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) n++;
    return n;
  })(),
}));
check('a saved map remembers the custom colour', loaded.key === 'custom:#3f7a4a', loaded.key);
check('…and the panel shows it as the active one', loaded.customActive, loaded.name);
check('…and the painting on the map came back with it', loaded.painted > 1000,
  `${loaded.painted}/1600 pixels`);

// The snapshot already had a field called `terrain`, and it holds the painted
// layer's IMAGE. A brush key written into that name replaces a data URL with
// the word "grass": the load silently paints nothing and the whole map's
// terrain is gone. This check exists because that happened.
const collision = await page.evaluate(() => {
  pickTerrain('custom:#3f7a4a');
  const snap = JSON.parse(snapshot());
  return {
    brushField: snap.terrainKey,
    imageField: typeof snap.terrain === 'string' && snap.terrain.startsWith('data:image'),
    distinct: snap.terrainKey !== snap.terrain,
  };
});
check('the brush colour is saved under its own name, not over the painted layer',
  collision.brushField === 'custom:#3f7a4a' && collision.imageField && collision.distinct,
  JSON.stringify(collision));

// A save made before the free colour has no key. The brush keeps what it was
// holding — the brush is the state of the hand, not part of the document — and
// a junk key is ignored rather than trusted.
const legacy = await page.evaluate(() => {
  pickTerrain('custom:#3f7a4a');
  const snap = JSON.parse(snapshot());
  delete snap.terrainKey;
  restore(JSON.stringify(snap));
  const kept = S.terrain;
  const snap2 = JSON.parse(snapshot());
  snap2.terrainKey = 'not-a-terrain';
  restore(JSON.stringify(snap2));
  return { kept, afterJunk: S.terrain, stillPaintable: (() => {
    try { paintTerrain(100, 100); return true; } catch (e) { return String(e.message); }
  })() };
});
check('a save with no brush colour leaves the brush alone',
  legacy.kept === 'custom:#3f7a4a' && legacy.afterJunk === 'custom:#3f7a4a' && legacy.stillPaintable === true,
  JSON.stringify(legacy));

/* ---------- 6. a plate finishing does not erase the map ------------------ */
// The home screen bakes plates in a worker. A plate can land AFTER the editor
// is open, and the code that rebuilds it borrows the editor's canvases. The
// first version borrowed them by replacing them: the live drawing was left in
// the old canvases, unreachable. Nothing threw. The layer just went empty on
// the next click, which looked exactly like a failed save.
console.log('\n— A plate finishing in the background —');
const plate = await page.evaluate(async () => {
  S.opacity = 1; S.brushSize = 200;
  pickTerrain('custom:#c03020');
  paintTerrain(500, 500);
  const liveTerrain = window.__rf.terrainCtx.canvas;
  const liveLand = window.__rf.landCtx.canvas;
  const before = (() => { const d = window.__rf.terrainCtx.getImageData(480, 480, 40, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) n++; return n; })();
  const payload = {
    style: 'fantasy', seed: 424242, ratio: MAP_RATIO, w: 320, h: 200,
    land: new Uint8ClampedArray(320 * 200 * 4).buffer,
    terrain: new Uint8ClampedArray(320 * 200 * 4).buffer,
    water: new Uint8ClampedArray(320 * 200 * 4).buffer,
    objects: [], texts: [],
  };
  const cv = thumbFromPayload(payload);
  const after = (() => { const d = window.__rf.terrainCtx.getImageData(480, 480, 40, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) n++; return n; })();
  return {
    thumb: !!(cv && cv.width), before, after,
    sameTerrain: window.__rf.terrainCtx.canvas === liveTerrain,
    sameLand: window.__rf.landCtx.canvas === liveLand,
    size: [W, H], ratio: MAP_RATIO,
  };
});
check('a plate baked in the background still produces its thumbnail', plate.thumb);
check('…and the map being edited keeps its painted layer',
  plate.before > 1000 && plate.after === plate.before,
  `${plate.before} → ${plate.after} pixels`);
check('…on the same canvases, at the same map size',
  plate.sameTerrain && plate.sameLand && plate.size[0] === 1600 && plate.size[1] === 1000,
  JSON.stringify(plate.size));

/* ---------- 7. the label is legible on every swatch ---------------------- */
console.log('\n— The label on a swatch is readable at any colour —');
const labels = await page.evaluate(() => {
  // the scrim is what the label actually sits on; measure it against the
  // lightest and darkest swatch, then against a pure white custom well
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const over = (fg, a, bg) => fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
  // getComputedStyle gives "rgba(14, 10, 6, 0.72)": the alpha is the FOURTH
  // channel, and a parser that takes the first four numbers as [r,g,b] and then
  // reads index 3 as alpha gets 0.72 right by luck and the colour wrong by 9.
  const rgba = s => {
    const n = s.match(/[\d.]+/g).map(Number);
    return { rgb: [n[0], n[1], n[2]], a: n.length > 3 ? n[3] : 1 };
  };
  const span = document.querySelector('#terrainSwatches .swatch span');
  const cs = getComputedStyle(span);
  const scrim = rgba(cs.backgroundColor).rgb;
  const alpha = rgba(cs.backgroundColor).a;
  const text = rgba(cs.color).rgb;
  // worst case is the lightest possible ground under the scrim
  const onWhite = over(scrim, alpha, [255, 255, 255]);
  const onBlack = over(scrim, alpha, [0, 0, 0]);
  return {
    white: +ratio(text, onWhite).toFixed(2),
    black: +ratio(text, onBlack).toFixed(2),
  };
});
check('the swatch label clears AA on the lightest and darkest ground',
  labels.white >= 4.5 && labels.black >= 4.5, `${labels.white}:1 on white, ${labels.black}:1 on black`);

console.log('');
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); fail++; }
else console.log('No console or page errors');
console.log(`\n${pass}/${pass + fail} terrain colour checks passed`);
await browser.close();
if (fail) process.exit(1);
