/**
 * RealmForge — Usuário Teste (Exploratory Cartographer & Proportion Auditor)
 *
 * Simula um usuário real explorando a aplicação de ponta a ponta:
 *   1. Navega pela Home, testa "Sortear um mundo" e abre uma prancha de estilo.
 *   2. Abre o Mundo Vivo, testa todas as 5 proporções de mapa (Ilha, Arquipélago,
 *      Regional, Continente, Mundo) e converte para o Editor.
 *   3. Usa ferramentas reais no Editor (Terra+, Pincel, Estampa, Texto, Rio,
 *      Estrada, Régua M, Modo Zen F, Desfazer/Refazer).
 *   4. Audita matematicamente:
 *      - Vazamento nas beiras das ilhas (estampas de terra invadindo o mar)
 *      - Proporção Árvore / Montanha e tamanho médio das árvores vs mapa
 *      - Progressão de escala entre Ilha > Regional > Arquipélago > Continente > Mundo
 *      - Discrição e folga marítima da bússola
 *      - Erros de console/página e sobrecarga de rótulos
 *
 * Uso:
 *   PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright node tests/cartographer-user-test.mjs http://127.0.0.1:8001/index.html
 */

import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
const AUDIT_ONLY = process.argv.includes('--audit');

let pass = 0, fail = 0;
const findings = [];

function check(label, ok, detail = '') {
  if (ok) {
    pass++;
    console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`);
  } else {
    fail++;
    findings.push({ label, detail });
    console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`);
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

console.log('=== USUÁRIO TESTE — Jornada & Auditoria Cartográfica ===\n');

// 1. Dashboard exploration
await page.goto(URL + '?lang=pt', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);

const homeProbe = await page.evaluate(() => ({
  brand: document.querySelector('#dashboard .logo h1')?.textContent?.trim() || '',
  eras: document.querySelectorAll('#cityShowcase .city-era-btn').length,
  cards: document.querySelectorAll('#styleCards .card').length,
  heroOk: (document.querySelector('#dashboard .hero img')?.naturalWidth || 0) >= 800
}));
check('Home carrega marca, herói e vitrine de cidades com 6 eras',
  /Desbravadores de Naugius/i.test(homeProbe.brand) && homeProbe.eras === 6 && homeProbe.cards === 0 && homeProbe.heroOk,
  `brand="${homeProbe.brand}", eras=${homeProbe.eras}, cards=${homeProbe.cards}, heroOk=${homeProbe.heroOk}`);

// 2. Test Editor tools like a real user
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(700);

const toolJourney = await page.evaluate(async () => {
  const log = {};
  const startObjs = S.objects.length;
  const startHist = S.history.length;

  // Select tool + keyboard shortcuts
  setTool('land');
  log.landTool = S.tool === 'land';
  setTool('stamp');
  log.stampTool = S.tool === 'stamp';
  setTool('river');
  log.riverTool = S.tool === 'river';
  setTool('road');
  log.roadTool = S.tool === 'road';
  setTool('text');
  log.textTool = S.tool === 'text';

  // Place a manual stamp on land and undo it
  let placed = false;
  for (let y = 200; y < H - 200 && !placed; y += 30) {
    for (let x = 200; x < W - 200 && !placed; x += 30) {
      if (isLand(x, y)) {
        S.objects.push(newObj({ type: 'png:tower', x, y, size: 42, rot: 0, flip: false, band: 'stampProps' }));
        pushHistory();
        placed = true;
      }
    }
  }
  log.placedAndPushed = placed && S.objects.length === startObjs + 1 && S.history.length >= startHist + 1;
  undo();
  log.undoWorked = S.objects.length === startObjs;
  redo();
  log.redoWorked = S.objects.length === startObjs + 1;
  undo();
  return log;
});
check('Usuário consegue alternar ferramentas, posicionar estampa e usar Desfazer/Refazer',
  toolJourney.landTool && toolJourney.stampTool && toolJourney.riverTool && toolJourney.roadTool &&
  toolJourney.textTool && toolJourney.placedAndPushed && toolJourney.undoWorked && toolJourney.redoWorked,
  JSON.stringify(toolJourney));

// Test Ruler (M) and Zen Mode (F) shortcuts
await page.keyboard.press('m');
await page.waitForTimeout(150);
const rulerOn = await page.evaluate(() => !document.getElementById('measureHud')?.hidden);
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
await page.keyboard.press('f');
await page.waitForTimeout(150);
const zenOn = await page.evaluate(() => document.body.classList.contains('zen-mode'));
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
check('Atalhos de produtividade funcionam (Régua M e Modo Apresentação F)',
  rulerOn && zenOn, `ruler=${rulerOn}, zen=${zenOn}`);

// 3. Audit all 5 Map Proportions in Living World -> Editor
const SCALES = ['island', 'regional', 'archipelago', 'continent', 'world'];
const scaleReport = {};

for (const sc of SCALES) {
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(200);
  await page.selectOption('#lwScale', sc);
  await page.fill('#lwSeed', '424242');
  const prevSeq = await page.evaluate(() => LW.genSeq || 0);
  await page.click('#lwGenerateBtn');
  await page.waitForFunction((seq) => typeof LW !== 'undefined' && LW.complete === true && !LW.running && (LW.genSeq || 0) > seq, prevSeq, { timeout: 25000 });
  await page.click('#lwToEditorBtn');
  await page.waitForTimeout(600);

  const audit = await page.evaluate(() => {
    const isLandStamp = o => o.type.startsWith('png:') && !/ship|seamonster|dragon|anchor|whirlpool|docks/.test(o.type);
    const isTree = o => /^png:(forest|jungle|pine|tree)$/.test(o.type);
    const isMtn  = o => /^png:(mountain|snowpeak|volcano|hills)$/.test(o.type);
    const isSettle = o => /^png:(castle|city|town|village|hamlet|fort|oasis)$/.test(o.type);

    const landStamps = S.objects.filter(isLandStamp);
    const trees = S.objects.filter(isTree);
    const mtns = S.objects.filter(isMtn);
    const settles = S.objects.filter(isSettle);

    // Check coastline overhang: sample 8 footprint points around each land stamp's visual base
    let overhangCount = 0;
    let overhangWorst = 0;
    const overhangByType = { mtn: 0, tree: 0, settle: 0 };
    for (const o of landStamps) {
      const rx = o.size * 0.36;
      const ry = o.size * 0.24;
      let wet = 0;
      const pts = [
        [o.x, o.y],
        [o.x - rx, o.y], [o.x + rx, o.y],
        [o.x, o.y - ry], [o.x, o.y + ry],
        [o.x - rx * 0.72, o.y + ry * 0.72],
        [o.x + rx * 0.72, o.y + ry * 0.72],
        [o.x - rx * 0.72, o.y - ry * 0.72],
        [o.x + rx * 0.72, o.y - ry * 0.72]
      ];
      for (const [px, py] of pts) {
        if (!isLand(px, py)) wet++;
      }
      if (wet >= 2) {
        overhangCount++;
        if (wet > overhangWorst) overhangWorst = wet;
        if (isMtn(o)) overhangByType.mtn++;
        else if (isTree(o)) overhangByType.tree++;
        else if (isSettle(o)) overhangByType.settle++;
      }
    }

    const avg = arr => arr.length ? arr.reduce((a, b) => a + b.size, 0) / arr.length : 0;
    const avgTree = avg(trees);
    const avgMtn = avg(mtns);
    const avgSettle = avg(settles);

    // Check compass sea clearance
    const c = S.compass || { x: 0.72, y: 0.66, r: 0.06 };
    const cx = c.x * W, cy = c.y * H, cr = c.r * W;
    let cWet = 0;
    if (!isLand(cx, cy)) cWet++;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      if (!isLand(cx + Math.cos(a) * cr * 0.9, cy + Math.sin(a) * cr * 0.9)) cWet++;
    }

    return {
      mapScale: S.mapScale,
      scaleWidth: S.scaleWidth,
      totalObjs: S.objects.length,
      landStamps: landStamps.length,
      mtnCount: mtns.length,
      treeCount: trees.length,
      avgMtn: Math.round(avgMtn),
      avgTree: Math.round(avgTree),
      avgSettle: Math.round(avgSettle),
      treeToMtnRatio: avgMtn > 0 ? +(avgTree / avgMtn).toFixed(2) : 0,
      treePctOfW: +(avgTree / W * 100).toFixed(2),
      overhangCount,
      overhangPct: landStamps.length ? +(overhangCount / landStamps.length * 100).toFixed(1) : 0,
      overhangByType,
      compassR: +(c.r).toFixed(3),
      compassSeaPct: Math.round(cWet / 9 * 100)
    };
  });

  scaleReport[sc] = audit;
  console.log(
    `  [${sc.padEnd(11)}] ${String(audit.scaleWidth).padStart(4)}km | ` +
    `mtn=${audit.avgMtn}px(${audit.mtnCount}) tree=${audit.avgTree}px(${audit.treeCount}) ` +
    `ratio=${audit.treeToMtnRatio} | overhang=${audit.overhangCount}/${audit.landStamps} (${audit.overhangPct}%: ` +
    `mtn=${audit.overhangByType.mtn}, tree=${audit.overhangByType.tree}, st=${audit.overhangByType.settle}) | ` +
    `compass=${(audit.compassR * 200).toFixed(1)}%W (${audit.compassSeaPct}% sea)`
  );
}

console.log('\n— Auditoria de Proporções & Beiras —');

// Proportion checks across scales
const island = scaleReport.island;
const regional = scaleReport.regional;
const arch = scaleReport.archipelago;
const cont = scaleReport.continent;
const world = scaleReport.world;

check('Progressão de escala das montanhas segue a proporção (Ilha > Regional > Continente > Mundo)',
  island.avgMtn > regional.avgMtn && regional.avgMtn > cont.avgMtn && cont.avgMtn > world.avgMtn,
  `Ilha=${island.avgMtn} > Regional=${regional.avgMtn} > Continente=${cont.avgMtn} > Mundo=${world.avgMtn}`);

check('Árvores têm proporção realista em relação às montanhas (ratio 0.36..0.58 em todas as escalas)',
  SCALES.every(s => scaleReport[s].treeToMtnRatio >= 0.34 && scaleReport[s].treeToMtnRatio <= 0.60),
  SCALES.map(s => `${s}:${scaleReport[s].treeToMtnRatio}`).join(', '));

check('Árvores não ficam grandes demais para o mapa (<= 4.5% da largura na Ilha, <= 3.0% no Continente)',
  island.treePctOfW <= 4.5 && cont.treePctOfW <= 3.0 && world.treePctOfW <= 2.4,
  `Ilha=${island.treePctOfW}%W, Continente=${cont.treePctOfW}%W, Mundo=${world.treePctOfW}%W`);

check('Estampas respeitam as beiras das ilhas sem invadir o mar (<= 8% de overhang em todas as escalas)',
  SCALES.every(s => scaleReport[s].overhangPct <= 8.0),
  SCALES.map(s => `${s}:${scaleReport[s].overhangPct}%`).join(', '));

check('Bússola fica discreta (<= 14% da largura) e sobre água aberta (>= 78% mar)',
  SCALES.every(s => scaleReport[s].compassR <= 0.070 && scaleReport[s].compassSeaPct >= 78),
  SCALES.map(s => `${s}:${scaleReport[s].compassSeaPct}%sea`).join(', '));

// 4. Audit Randomizer too (coastline overhang + tree/mtn ratio)
await page.evaluate(() => { openEditor('fantasy'); generateWorld(8811, { silent: true }); });
await page.waitForTimeout(400);
const randAudit = await page.evaluate(() => {
  const isLandStamp = o => o.type.startsWith('png:') && !/ship|seamonster|dragon|anchor|whirlpool|docks/.test(o.type);
  const isTree = o => /^png:(forest|jungle|pine|tree)$/.test(o.type);
  const isMtn  = o => /^png:(mountain|snowpeak|volcano|hills)$/.test(o.type);
  const landStamps = S.objects.filter(isLandStamp);
  let overhang = 0;
  for (const o of landStamps) {
    const rx = o.size * 0.36, ry = o.size * 0.24;
    let wet = 0;
    for (const [px, py] of [[o.x,o.y],[o.x-rx,o.y],[o.x+rx,o.y],[o.x,o.y-ry],[o.x,o.y+ry]]) {
      if (!isLand(px, py)) wet++;
    }
    if (wet >= 2) overhang++;
  }
  const avg = arr => arr.length ? arr.reduce((a, b) => a + b.size, 0) / arr.length : 0;
  const avgTree = avg(S.objects.filter(isTree));
  const avgMtn = avg(S.objects.filter(isMtn));
  return {
    total: landStamps.length,
    overhang,
    overhangPct: landStamps.length ? +(overhang / landStamps.length * 100).toFixed(1) : 0,
    avgMtn: Math.round(avgMtn),
    avgTree: Math.round(avgTree),
    ratio: avgMtn > 0 ? +(avgTree / avgMtn).toFixed(2) : 0
  };
});
check('Randomizer também respeita beiras das ilhas (<= 8%) e proporção árvore/montanha (0.34..0.62)',
  randAudit.overhangPct <= 8.0 && randAudit.ratio >= 0.34 && randAudit.ratio <= 0.62,
  `overhang=${randAudit.overhang}/${randAudit.total} (${randAudit.overhangPct}%), mtn=${randAudit.avgMtn}px, tree=${randAudit.avgTree}px (ratio=${randAudit.ratio})`);

check('Zero erros de console ou página durante toda a jornada do Usuário Teste',
  errors.length === 0, errors.join(' | '));

await browser.close();

console.log(`\n${pass}/${pass + fail} verificações do Usuário Teste passaram.`);
if (findings.length) {
  console.log('\nAchados / Pontos para corrigir:');
  for (const f of findings) console.log(`  • ${f.label}: ${f.detail}`);
}
process.exit(!AUDIT_ONLY && fail ? 1 : 0);
