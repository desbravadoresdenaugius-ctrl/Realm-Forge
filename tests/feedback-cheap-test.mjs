import { chromium } from 'playwright';

/* RealmForge — feedback FB1/FB4/FB5 (2026-12-03):
 * FB1 compass: X/Y sliders, "Move on the map" under a non-Select tool, hover cursor on ring
 * FB4 dashboard nav keeps only Help; Skills/Self-test live in the footer
 * FB5 Living World slider is "Tectonic plates"; summary reports detected continents */
const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.addInitScript(() => { try { if (!sessionStorage.getItem('__f')) { localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}'); sessionStorage.setItem('__f', '1'); } } catch (e) {} });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let pass = 0, fail = 0;
const check = (n, ok, x = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? ' — ' + x : ''}`); };

await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(600);

// FB4
const nav = await page.evaluate(() => [...document.querySelectorAll('.dash-nav button')].map(b => b.textContent.trim()));
check('FB4 dashboard nav has no Skills / Self-test', !nav.includes('Skills') && !nav.includes('Self-test') && nav.includes('Help'), nav.join('|'));
const devVisible = await page.evaluate(() => ({
  footLinks: document.querySelectorAll('footer .foot-links a').length,
  skillsSection: !!document.getElementById('skillsSection')
}));
check('FB4 no dev links in footer and no #skillsSection on home', devVisible.footLinks === 0 && !devVisible.skillsSection, JSON.stringify(devVisible));

// FB3 — naming quality & explanation in Help
const fb3 = await page.evaluate(() => {
  const rng = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(12345);
  const ptNames = [];
  for (let i = 0; i < 200; i++) ptNames.push(ptName(rng, i % 6));
  const doubled = ptNames.filter(n => /([a-zà-ú]{4,})\1/i.test(n));
  const c0 = [], c1 = [];
  const r0 = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(777);
  const r1 = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(777);
  for (let i = 0; i < 20; i++) { c0.push(ptName(r0, 0)); c1.push(ptName(r1, 1)); }
  const helpNaming = document.querySelector('[data-i18n="help.naming.body"]')?.textContent || '';
  return { doubled, diffCultures: c0.join(',') !== c1.join(','), helpOk: helpNaming.length > 30, sample: ptNames.slice(0, 5) };
});
check('FB3 ptName has zero doubled stems across 200 samples', fb3.doubled.length === 0, fb3.doubled.slice(0, 3).join(',') || fb3.sample.join(', '));
check('FB3 different cultures get distinct phonetic signatures', fb3.diffCultures);
check('FB3 Help modal explains naming criteria', fb3.helpOk);

// FB1
await page.click('text=Create a world map');
await page.waitForTimeout(700);
await page.locator('.pane-tab[data-pane="scene"]').click().catch(() => {});
await page.waitForTimeout(150);
const hasUI = await page.evaluate(() => !!(document.getElementById('compassX') && document.getElementById('compassY') && document.getElementById('compassMove')));
check('FB1 compass X/Y + Move controls exist', hasUI);
await page.evaluate(() => { const x = document.getElementById('compassX'); x.value = 30; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); });
const x30 = await page.evaluate(() => compassState().x);
check('FB1 X slider moves the rose', Math.abs(x30 - 0.30) < 0.02, 'x=' + x30.toFixed(3));

await page.click('.tool-btn[data-tool="land"]').catch(async () => { await page.evaluate(() => setTool && setTool('land')); });
const tool = await page.evaluate(() => S.tool);
await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(150);
await page.click('#compassMove');
const box = await page.locator('#mapCanvas').boundingBox();
const before = await page.evaluate(() => ({ ...compassState() }));
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.5, { steps: 4 });
await page.mouse.up();
await page.waitForTimeout(200);
const after = await page.evaluate(() => ({ ...compassState(), arm: !!S._compassArm }));
check('FB1 Move-on-the-map drags the rose under the ' + tool + ' tool', Math.abs(after.x - before.x) > 0.05 && after.arm === false, `x ${before.x.toFixed(2)}→${after.x.toFixed(2)}`);

// FB7 — External map tracing overlay & land extraction
const fb7 = await page.evaluate(async () => {
  // Synthetic external map: blue ocean background with warm tan island in center
  const c = document.createElement('canvas'); c.width = 320; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#2a6aa8'; g.fillRect(0, 0, 320, 200);
  g.fillStyle = '#d9c39a'; g.beginPath(); g.arc(160, 100, 60, 0, Math.PI * 2); g.fill();
  const img = new Image();
  await new Promise(res => { img.onload = res; img.src = c.toDataURL('image/png'); });
  const loaded = window.__rf.loadExternalMapImage(img);
  const st = window.__rf.refImageState();
  const controlsVisible = !document.getElementById('extMapControls').hidden;
  const histBefore = window.__rf.S.history.length;
  const landPx = window.__rf.extractExternalMapLand({ threshold: 45, invert: false });
  const cornerA = window.__rf.landCtx.getImageData(20, 20, 1, 1).data[3];
  const centerA = window.__rf.landCtx.getImageData(800, 500, 1, 1).data[3];
  const histAfter = window.__rf.S.history.length;
  window.__rf.clearExternalMap();
  const cleared = window.__rf.refImageState() === null && document.getElementById('extMapControls').hidden;
  return { loaded, st, controlsVisible, landPx, cornerA, centerA, histDelta: histAfter - histBefore, cleared };
});
check('FB7 external map loads as tracing overlay (excluded from export by default)', fb7.loaded && fb7.controlsVisible && fb7.st.visible && !fb7.st.includeExport);
check('FB7 Extract land turns tan island into land mask & blue into sea', fb7.landPx > 50000 && fb7.cornerA === 0 && fb7.centerA > 200 && fb7.histDelta === 1, `landPx=${fb7.landPx} corner=${fb7.cornerA} center=${fb7.centerA}`);
check('FB7 Remove image clears overlay & hides controls', fb7.cleared);

// UX1 — Custom palette color pickers & reset
const ux1 = await page.evaluate(() => {
  const box = document.getElementById('paletteBox'); if (box) box.open = true;
  const el = document.getElementById('palWaterTop');
  el.value = '#123456';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  const applied = window.__rf.activeStyle().waterTop;
  document.getElementById('resetPaletteBtn').click();
  const afterReset = window.__rf.S.customPalette;
  return { applied, afterReset };
});
check('UX1 visual palette picker updates activeStyle & Reset clears customPalette',
  ux1.applied === '#123456' && ux1.afterReset === null, JSON.stringify(ux1));

// FB1 free position outside frame
const fb1Free = await page.evaluate(() => {
  const cb = document.getElementById('compassFree');
  cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true }));
  const x = document.getElementById('compassX');
  x.value = 4; x.dispatchEvent(new Event('input', { bubbles: true }));
  return { free: compassState().free, x: compassState().x };
});
check('FB1 free position lets compass move near edge (outside frame)', fb1Free.free && fb1Free.x < 0.06, JSON.stringify(fb1Free));

// FB5 + FB2 + FB6 + FB3b + R4
await page.evaluate(() => { if (typeof backToDashboard === 'function') backToDashboard(); });
await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(500);
await page.evaluate(() => openLivingWorld());
await page.click('#lwGenerateBtn');
await page.waitForFunction(() => window.LW && LW.genSeq >= 1, null, { timeout: 90000 });
const lbl = await page.evaluate(() => document.querySelector('label[for="lwPlates"] span').textContent.trim());
check('FB5 slider label says Tectonic plates', lbl === 'Tectonic plates', lbl);
const sum = await page.evaluate(() => document.getElementById('lwSummary').textContent);
check('FB5 summary reports continents', /Continents: \d+/.test(sum), sum.slice(0, 80));
const n = +(sum.match(/Continents: (\d+)/) || [0, 0])[1];
check('FB5 at least one continent detected', n >= 1, 'n=' + n);

// FB3b — Naming style selector & world name lock
const fb3b = await page.evaluate(() => {
  const rng = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(999);
  const sel = document.getElementById('lwNameStyle');
  sel.value = 'pt';
  const ptSample = lwRandName(0, rng);
  sel.value = 'nordic';
  const noSample = lwRandName(0, rng);
  sel.value = 'auto';
  const lockBtn = document.getElementById('lwNameLock');
  lockBtn.click();
  const locked = document.getElementById('lwName').readOnly && lockBtn.getAttribute('aria-pressed') === 'true';
  lockBtn.click();
  return { ptSample, noSample, locked };
});
check('FB3b naming style overrides generator & name lock protects world name',
  fb3b.ptSample !== fb3b.noSample && fb3b.locked, JSON.stringify(fb3b));

// R4 — AI Proxy provider toggles proxy URL input
const r4 = await page.evaluate(() => {
  const p = document.getElementById('lwAiProvider');
  p.value = 'proxy'; p.dispatchEvent(new Event('change', { bubbles: true }));
  const proxyVisible = !document.getElementById('lwAiProxyUrl').hidden;
  const keyHidden = document.getElementById('lwAiKey').hidden;
  p.value = 'none'; p.dispatchEvent(new Event('change', { bubbles: true }));
  return { proxyVisible, keyHidden };
});
check('R4 AI Proxy provider shows proxy URL field and hides API key field', r4.proxyVisible && r4.keyHidden, JSON.stringify(r4));

// FB6 — Describe your world (offline parser + UI apply + shape/climate generation)
const fb6Parse = await page.evaluate(() => window.__rf.lwParseDescription('Um continente em forma de C, montanhoso ao norte, deserto ao sul, 4 povos'));
check('FB6 offline parser extracts shape, relief, climate, continents & peoples',
  fb6Parse.targetContinents === 1 && fb6Parse.shape === 'cshape' && fb6Parse.reliefDir === 'north' && fb6Parse.climDir === 'south_dry' && fb6Parse.cult === 4 && fb6Parse.chips.length >= 5,
  JSON.stringify(fb6Parse));

const seqBefore = await page.evaluate(() => LW.genSeq);
await page.evaluate(() => {
  const det = document.getElementById('lwDescribeBox');
  if (det) det.open = true;
  document.getElementById('lwDescInput').value = '2 continents, mountains in the north, 3 peoples';
});
await page.click('#lwDescApplyBtn');
await page.waitForFunction((prev) => window.LW && LW.genSeq > prev, seqBefore, { timeout: 90000 });
const fb6Applied = await page.evaluate(() => ({
  target: +document.getElementById('lwTargetCont').value,
  cult: +document.getElementById('lwCult').value,
  chips: document.querySelectorAll('#lwDescChips .badge').length,
  detected: lwCountContinents()
}));
check('FB6 Interpret & Generate updates controls, renders chips and produces exact 2 continents',
  fb6Applied.target === 2 && fb6Applied.cult === 3 && fb6Applied.chips >= 3 && fb6Applied.detected === 2,
  JSON.stringify(fb6Applied));

// FB5 exact count check for K=3 (independent of tectonic plates slider)
const seq3 = await page.evaluate(() => LW.genSeq);
await page.selectOption('#lwTargetCont', '3');
await page.click('#lwGenerateBtn');
await page.waitForFunction((prev) => window.LW && LW.genSeq > prev, seq3, { timeout: 90000 });
const k3 = await page.evaluate(() => lwCountContinents());
check('FB5 targetContinents=3 produces exactly 3 continents', k3 === 3, 'detected=' + k3);

// FB6b — clicking a chip removes that trait
await page.click('#lwDescChips button[data-chip-key="targetContinents"]');
const fb6AfterRemove = await page.evaluate(() => ({
  target: +document.getElementById('lwTargetCont').value,
  chips: document.querySelectorAll('#lwDescChips .badge').length
}));
check('FB6b clicking a chip removes it and resets target continents',
  fb6AfterRemove.target === 0 && fb6AfterRemove.chips === fb6Applied.chips - 1,
  JSON.stringify(fb6AfterRemove));

// FB2 — PT-BR progress messages, theme words, canvas ready & roll strings
const fb2 = await page.evaluate(() => {
  setLang('pt');
  const prog = t('lw.prog.plates');
  const realm = lwThemeRealm();
  const ready = t('lw.canvas.ready');
  const rollAfter = t('roll.after');
  setLang('en');
  return { prog, realm, ready, rollAfter };
});
check('FB2 Living World progress, canvas ready, theme & roll strings localize to PT-BR',
  /^Etapa 1\/10/.test(fb2.prog) && !/^(Kingdom|Duchy|Realm|March|Jarldom)$/.test(fb2.realm) && /Configure o mundo/.test(fb2.ready) && /Não era o litoral/.test(fb2.rollAfter),
  JSON.stringify(fb2));

// River meander check: rollRivers must produce curved organic rivers, never straight lines
const rivCheck = await page.evaluate(async () => {
  if (typeof ensureGeneratorStamps === 'function') await ensureGeneratorStamps();
  generateWorld(123456, { silent: true, _waited: true });
  landDataCache = null;
  const paths = rollRivers(123456, 6);
  const devs = paths.map(p => {
    const a = p.points[0], b = p.points[p.points.length - 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let mx = 0;
    for (const pt of p.points) {
      const d = Math.abs((b[1] - a[1]) * pt[0] - (b[0] - a[0]) * pt[1] + b[0] * a[1] - b[1] * a[0]) / len;
      if (d > mx) mx = d;
    }
    return Math.round(mx);
  });
  return { count: paths.length, minDev: devs.length ? Math.min(...devs) : 0, devs };
});
check('rollRivers generates organic meandering rivers (no straight lines)',
  rivCheck.count >= 2 && rivCheck.minDev >= 10, JSON.stringify(rivCheck));

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(`\n${pass}/${pass + fail} feedback-cheap checks passed.`);
process.exit(fail ? 1 : 0);
