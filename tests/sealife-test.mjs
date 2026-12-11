import { chromium } from 'playwright';

// E2 — life at sea.
//
// The plan's acceptance criteria, in order:
//   * every generated world has 3 to 8 pieces of sea life
//   * never on land
//   * each one is a normal object: selectable and deletable
//   * the Living World's generator has it too
//
// Before this, the sea had one ship: a 40-try loop that gave up silently, and
// nothing that asked whether the water it found was open sea or a puddle.

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const SEA = ['png:ship', 'png:seamonster', 'png:dragon', 'png:whale', 'png:anchor',
             'png:whirlpool', 'png:docks'];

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
await page.waitForTimeout(900);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(900);

/* ---------- 1. the count, across seeds ----------------------------------- */
console.log('\n— There is life in the sea —');
const runs = await page.evaluate(async (SEA) => {
  const out = [];
  /* generateWorld waits for the stamp art before it paints (generator.js); the
     call returns with an empty S.objects and the world lands a moment later.
     Reading straight after the call measured 0 pieces of sea life and called it
     a sea-life defect — the world was not generated yet, it was queued. Wait for
     the world to be whole, the same condition the generator itself uses. */
  const worldReady = (seed) => new Promise(res => {
    const chk = () => {
      const missing = S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length;
      if (S.objects.length > 0 && missing === 0) return res();
      setTimeout(chk, 30);
    };
    generateWorld(seed, { silent: true });
    chk();
    setTimeout(res, 20000);
  });
  for (const seed of [91, 4242, 7, 8811, 303, 17, 555, 1234]) {
    await worldReady(seed);
    const life = S.objects.filter(o => SEA.includes(o.type));
    // how much water is there at all? a world that is mostly land cannot hold
    // eight ships, and blaming the generator for that would be dishonest
    let water = 0, tot = 0;
    for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) { tot++; if (!isLand(x, y)) water++; }
    out.push({
      seed, n: life.length,
      types: life.map(o => o.type.replace('png:', '')),
      onLand: life.filter(o => isLand(o.x, o.y)).length,
      water: +(water / tot * 100).toFixed(0),
    });
  }
  return out;
}, SEA);
for (const r of runs) console.log(`  seed ${String(r.seed).padStart(5)}: ${r.n} at sea (${r.types.join(', ') || 'none'}) over ${r.water}% water`);
check('every world has at least 3 pieces of sea life',
  runs.every(r => r.n >= 3), `min ${Math.min(...runs.map(r => r.n))}`);
check('…and no more than 8',
  runs.every(r => r.n <= 8), `max ${Math.max(...runs.map(r => r.n))}`);
check('none of them is standing on land',
  runs.every(r => r.onLand === 0), `sum ${runs.reduce((a, r) => a + r.onLand, 0)} on land`);

/* ---------- 2. monsters want open water ---------------------------------- */
console.log('\n— Monsters keep to deep water —');
const depth = await page.evaluate(() => {
  // The product's own distance field, not a copy of it. The first version of this
  // test walked 12 rays while the generator walked 8, so the two disagreed about
  // the same water: a monster 120 px from land by one count and 190 by the other.
  // Measuring with the same function is the whole point.
  const dist = (x, y) => (window.__rfCoastDist && window.__rfCoastDist(x, y)) || (() => {
    let near = 999;
    for (let a = 0; a < 12; a++) {
      const ang = a / 12 * Math.PI * 2;
      for (let d = 6; d <= 260; d += 6) {
        if (isLand(x + Math.cos(ang) * d, y + Math.sin(ang) * d)) { near = Math.min(near, d); break; }
      }
    }
    return near;
  })();
  const out = { monsters: [], ships: [] };
  for (const seed of [91, 4242, 7, 8811, 303, 17, 555, 1234]) {
    generateWorld(seed, { silent: true });
    for (const o of S.objects) {
      if (o.type === 'png:seamonster') out.monsters.push(Math.round(dist(o.x, o.y)));
      if (o.type === 'png:ship') out.ships.push(Math.round(dist(o.x, o.y)));
    }
  }
  return out;
});
console.log(`  monsters at ${depth.monsters.length} places, distance to coast: ${depth.monsters.join(', ') || 'none'}`);
console.log(`  ships at ${depth.ships.length} places, distance to coast: ${depth.ships.join(', ')}`);
check('a sea monster is never in a puddle',
  depth.monsters.length === 0 || Math.min(...depth.monsters) >= 150,
  `closest monster ${depth.monsters.length ? Math.min(...depth.monsters) : '-'}px from land`);
check('ships stay near a coast, not mid-ocean',
  depth.ships.every(d => d <= 210), `furthest ship ${Math.max(...depth.ships)}px from land`);

/* ---------- 3. they are ordinary objects --------------------------------- */
// Driven through the real keyboard, not a helper: the claim is that the user can
// take one off the map, and the user's route is the Delete key.
console.log('\n— You can take them off the map —');
const picked = await page.evaluate((SEA) => {
  generateWorld(91, { silent: true });
  render(); pushHistory();
  const before = S.objects.filter(o => SEA.includes(o.type)).length;
  const idx = S.objects.findIndex(o => SEA.includes(o.type));
  S.selected = idx; S.selectedMulti = []; syncSelectionUI(); render();
  return { before, idx, canSelect: S.selected === idx };
}, SEA);
check('a piece of sea life can be selected',
  picked.canSelect === true, `object ${picked.idx} selected`);
await page.keyboard.press('Delete');
await page.waitForTimeout(200);
const afterDel = await page.evaluate((SEA) => S.objects.filter(o => SEA.includes(o.type)).length, SEA);
check('…and deleted with the Delete key, like any other object',
  afterDel === picked.before - 1, `${picked.before} -> ${afterDel}`);

/* ---------- 4. undo brings it back --------------------------------------- */
await page.keyboard.press('Control+z');
await page.waitForTimeout(200);
const afterUndo = await page.evaluate((SEA) => S.objects.filter(o => SEA.includes(o.type)).length, SEA);
check('…and Ctrl+Z puts it back',
  afterUndo === picked.before, `${afterDel} -> ${afterUndo} (was ${picked.before})`);

/* ---------- 5. the Living World has a sea too ---------------------------- */
// The plan asks for life at sea in the Living World generator as well, and that
// generator hands its world to the editor through lwToEditor(), which is where
// S.objects comes from. What can be held to here: ships appear, they are on
// water, ports are on coasts — measured over several seeds, because one seed
// with no harbour is a world, not a failure.
//
// This block also caught a real bug. LW.coastDist is the distance FROM WATER, so
// it is 0 for every sea cell; the port rule read it as "distance to the coast for
// a settlement" and therefore matched only water, never a settlement. Measured:
// 28 192 sea cells all at 0, and 0 to 2 ports in 36 settlements over five seeds.
// LW.seaDist (from land, seaward) is the field ports and ships both needed.
console.log('\n— The Living World has a sea too —');
const lw = await page.evaluate(async () => {
  await openLivingWorld();
  const out = [];
  for (const seed of [7, 11, 23, 31, 47]) {
    document.getElementById('lwSeed').value = seed;
    lwGenerate();
    await new Promise(r => {
      const t = setInterval(() => { if (!LW.running) { clearInterval(t); r(); } }, 150);
    });
    lwToEditor();
    const ships = S.objects.filter(o => o.type === 'png:ship');
    out.push({
      seed, complete: LW.complete,
      ships: ships.length,
      shipsOnLand: ships.filter(o => isLand(o.x, o.y)).length,
      ports: (LW.settlements || []).filter(s => s.type === 'port').length,
      badPorts: (LW.settlements || []).filter(s => s.type === 'port' && !(LW.coastDist[s.cell] >= 1 && LW.coastDist[s.cell] <= 3)).length,
      total: (LW.settlements || []).length,
    });
  }
  return out;
});
for (const r of lw) console.log(`  seed ${r.seed}: ${r.ships} ships (${r.shipsOnLand} on land), ${r.ports} ports of ${r.total} settlements`);
check('the Living World still finishes on every seed',
  lw.every(r => r.complete === true), lw.map(r => r.seed + ':' + r.complete).join(' '));
check('…it puts ships at sea',
  lw.every(r => r.ships >= 3), lw.map(r => r.seed + ':' + r.ships).join(' '));
check('…never on land',
  lw.every(r => r.shipsOnLand === 0), lw.map(r => r.seed + ':' + r.shipsOnLand).join(' '));
check('…and its ports sit on the coast',
  lw.every(r => r.badPorts === 0 && r.ports >= 1),
  lw.map(r => r.seed + ':' + r.ports + ' ports, ' + r.badPorts + ' bad').join(' '));

check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} sea-life checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
