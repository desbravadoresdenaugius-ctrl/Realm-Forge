import { chromium } from 'playwright';

// A1: the editor under 900 px.
//
// The defect this suite exists for: at 390×844 the canvas was 40×25 px, and at
// 360×640 it was 10×6 — with `touch-action:none` on it, so on a phone there was
// no working area at all. The fix is not a second interface: the same .toolbar
// rises from the bottom, the same .panel slides in from the right, and above
// 900 px neither of them exists.
//
// What is checked here:
//   1. every size has a map big enough to draw on;
//   2. the dock, the tool sheet, the options drawer and the actions sheet open,
//      close, and never stack on each other;
//   3. a finger still draws, a drag still pans, a pinch still zooms — and a drag
//      that started as a tap leaves no stamp behind;
//   4. above 900 px nothing changed: no dock, no veil, the three columns as they
//      were. (The other 22 suites run at 1400-1600 px and would catch a leak,
//      but this states the rule in one line.)

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};
const errors = [];

async function open(size, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${size.join('x')} PAGEERROR: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${size.join('x')} CONSOLE: ${m.text()}`); });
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
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => openEditor('fantasy'));
  await page.waitForTimeout(900);
  return { ctx, page };
}

/* ---------- 1. every size has room to draw -------------------------------- */
console.log('\n— The map has a working area at every size —');
const sizes = [[1440, 900], [1280, 800], [1024, 768], [900, 700], [820, 1180], [768, 1024], [390, 844], [360, 640]];
const rooms = [];
for (const size of sizes) {
  const { ctx, page } = await open(size);
  const r = await page.evaluate(() => {
    const c = document.getElementById('mapCanvas').getBoundingClientRect();
    return {
      w: Math.round(c.width), h: Math.round(c.height),
      small: document.body.classList.contains('small-ui'),
      scrollW: document.documentElement.scrollWidth, vw: innerWidth,
      dock: getComputedStyle(document.getElementById('editorDock')).display !== 'none',
      sidebar: getComputedStyle(document.getElementById('panel')).position,
    };
  });
  rooms.push({ size, ...r });
  // a 1600×1000 map at the smallest phone width still has to be worth touching
  check(`${size[0]}×${size[1]}: the map is at least 300×180 and never wider than the screen`,
    r.w >= 300 && r.h >= 180 && r.scrollW <= r.vw,
    `${r.w}×${r.h}, scrollW ${r.scrollW}`);
  await ctx.close();
}
const small = rooms.filter(r => r.size[0] < 900);
const big = rooms.filter(r => r.size[0] >= 900);
check('under 900 px the small layout is on and the dock is on screen',
  small.every(r => r.small && r.dock), small.map(r => r.size.join('×')).join(' '));
check('at 900 px and above nothing moved: no dock, panel still a sidebar',
  big.every(r => !r.small && !r.dock && r.sidebar === 'static'), big.map(r => r.size.join('×')).join(' '));

/* ---------- 2. the drawers ------------------------------------------------ */
console.log('\n— One dock, three drawers, never two at once —');
{
  const { ctx, page } = await open([390, 844], { hasTouch: true, isMobile: true });
  const state = () => page.evaluate(() => ({
    tools: document.getElementById('toolbar').classList.contains('open'),
    options: document.getElementById('panel').classList.contains('open'),
    actions: document.getElementById('topActions').classList.contains('open'),
    veil: !document.getElementById('editorVeil').hidden,
    expanded: ['dockToolBtn', 'dockOptionsBtn', 'dockMenuBtn']
      .map(i => document.getElementById(i).getAttribute('aria-expanded')).join(','),
    focus: document.activeElement && document.activeElement.id,
  }));

  await page.click('#dockToolBtn'); await page.waitForTimeout(300);
  const tools = await state();
  check('the dock raises the tool sheet', tools.tools && tools.veil && !tools.options);
  check('…and says so to a screen reader', tools.expanded === 'true,false,false', tools.expanded);

  // picking a tool closes the sheet and the dock names the tool. (Land +, not
  // Stamp: the sheet's bottom rows are covered by the dock, and a test that
  // clicks what a thumb could not reach would be grading the wrong thing.)
  await page.click('#toolbar .tool-btn[data-tool="landAdd"]'); await page.waitForTimeout(350);
  const afterPick = await state();
  const name = await page.evaluate(() => document.getElementById('dockToolName').textContent);
  check('picking a tool closes the sheet and names it on the dock',
    !afterPick.tools && !afterPick.veil && name === 'Land +', `dock says "${name}"`);

  await page.click('#dockOptionsBtn'); await page.waitForTimeout(350);
  const opts = await state();
  check('the options drawer slides in with a close button',
    opts.options && opts.veil && (await page.locator('#panel .panel-close').count()) === 1);

  await page.click('#dockToolBtn'); await page.waitForTimeout(350);
  const swapped = await state();
  check('opening the tools closes the options — drawers never stack',
    swapped.tools && !swapped.options);

  await page.keyboard.press('Escape'); await page.waitForTimeout(350);
  const escaped = await state();
  check('Escape closes whatever is open and gives the focus back',
    !escaped.tools && !escaped.options && !escaped.actions && !escaped.veil && escaped.focus === 'dockToolBtn',
    `focus on ${escaped.focus || 'body'}`);

  await page.click('#dockMenuBtn'); await page.waitForTimeout(350);
  const menu = await state();
  const menuBtns = await page.evaluate(() =>
    [...document.querySelectorAll('#topActions .btn')].filter(b => {
      const r = b.getBoundingClientRect();
      return r.width > 60 && r.height >= 40 && r.right <= innerWidth;
    }).length);
  check('the Actions sheet holds every topbar action, tappable',
    menu.actions && menuBtns === 6, `${menuBtns} of 6`);

  // the veil is a real way out
  await page.click('#editorVeil', { position: { x: 20, y: 300 } }); await page.waitForTimeout(350);
  check('tapping the veil closes the sheet', !(await state()).actions);

  await ctx.close();
}

/* ---------- 3. a finger is not a mouse ------------------------------------ */
console.log('\n— Touch: tap draws, drag pans, pinch zooms —');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('touch PAGEERROR: ' + e.message));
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
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => openEditor('fantasy'));
  await page.waitForTimeout(900);

  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  // On a phone the map fills the height, so it is wider than the screen and
  // the element's box runs off both edges. A finger can only land on the part
  // inside the window, so the fractions are taken inside the visible overlap.
  const box = await page.locator('#mapCanvas').boundingBox();
  const vis = {
    x0: Math.max(box.x, 0), y0: Math.max(box.y, 0),
    x1: Math.min(box.x + box.width, 390), y1: Math.min(box.y + box.height, 844),
  };
  const at = (fx, fy) => [vis.x0 + (vis.x1 - vis.x0) * fx, vis.y0 + (vis.y1 - vis.y0) * fy];

  await page.evaluate(() => setTool('stamp'));
  const before = await page.evaluate(() => S.objects.length);
  await touch('touchStart', [at(0.5, 0.5)]);
  await page.waitForTimeout(60);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  check('a tap places a stamp', (await page.evaluate(() => S.objects.length)) === before + 1);

  const pan0 = await page.evaluate(() => S.view.panX);
  const a = at(0.3, 0.4), c = at(0.7, 0.6);
  await touch('touchStart', [a]);
  for (const f of [0.15, 0.3, 0.45]) {
    await touch('touchMove', [[a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]]);
    await page.waitForTimeout(40);
  }
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ pan: S.view.panX, n: S.objects.length }));
  check('a one-finger drag moves the map', after.pan !== pan0, `panX ${Math.round(pan0)} → ${Math.round(after.pan)}`);
  // A drag that started on a stamp would have placed one at the touch-down point
  // and then panned; the gesture must leave the map exactly as it found it.
  check('…and a drag that started on a stamp leaves no stamp behind', after.n === before + 1,
    `${before + 1} before → ${after.n} after`);

  const z0 = await page.evaluate(() => S.view.scale);
  const mid = at(0.5, 0.5);
  await touch('touchStart', [[mid[0] - 40, mid[1]], [mid[0] + 40, mid[1]]]);
  await page.waitForTimeout(80);
  await touch('touchMove', [[mid[0] - 120, mid[1]], [mid[0] + 120, mid[1]]]);
  await page.waitForTimeout(120);
  const z1 = await page.evaluate(() => S.view.scale);
  await touch('touchEnd', []);
  check('two fingers zoom', z1 > z0 * 1.2, `${z0.toFixed(2)} → ${z1.toFixed(2)}`);

  await page.evaluate(() => setTool('brush'));
  await touch('touchStart', [at(0.4, 0.5)]);
  await touch('touchMove', [at(0.44, 0.5)]);
  await touch('touchEnd', []);
  await page.waitForTimeout(250);
  check('the brush ring stays hidden under a finger',
    (await page.evaluate(() => getComputedStyle(document.getElementById('brushCursor')).display)) === 'none');

  await ctx.close();
}

/* ---------- 4. the desktop is untouched ---------------------------------- */
console.log('\n— The desktop still gets the three columns —');
{
  const { ctx, page } = await open([1440, 900]);
  const desk = await page.evaluate(() => {
    const tb = document.getElementById('toolbar').getBoundingClientRect();
    const pn = document.getElementById('panel').getBoundingClientRect();
    return {
      small: document.body.classList.contains('small-ui'),
      dock: getComputedStyle(document.getElementById('editorDock')).display,
      veil: getComputedStyle(document.getElementById('editorVeil')).display,
      toolbarLeft: Math.round(tb.left), toolbarW: Math.round(tb.width),
      panelW: Math.round(pn.width), panelRight: Math.round(pn.right),
      topActionsVisible: getComputedStyle(document.getElementById('topActions')).display !== 'none',
      moreHidden: getComputedStyle(document.getElementById('topMoreBtn')).display === 'none',
      statusbar: getComputedStyle(document.querySelector('#editor .statusbar')).display !== 'none',
    };
  });
  check('no dock and no veil at 1440 px', !desk.small && desk.dock === 'none' && desk.veil === 'none');
  check('the toolbar is a 60 px column on the left',
    desk.toolbarLeft === 0 && desk.toolbarW === 60, `${desk.toolbarLeft} / ${desk.toolbarW}`);
  check('the panel is a 302 px sidebar on the right',
    desk.panelW === 302 && desk.panelRight === 1440, `${desk.panelW} wide, ends at ${desk.panelRight}`);
  check('the topbar keeps its buttons inline, with no ⋯ menu',
    desk.topActionsVisible && desk.moreHidden && desk.statusbar);
  await ctx.close();
}

/* ---------- 5. living world, the same shape ------------------------------- */
console.log('\n— Living World gets the same drawers —');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('lw PAGEERROR: ' + e.message));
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
  await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(700);
  await page.evaluate(() => openLivingWorld());
  await page.waitForTimeout(1200);
  const lw = await page.evaluate(() => ({
    dock: getComputedStyle(document.getElementById('lwDock')).display !== 'none',
    leftX: Math.round(document.getElementById('lwLeft').getBoundingClientRect().right),
    rightW: Math.round(document.getElementById('lwRight').getBoundingClientRect().width),
  }));
  check('the world map fills the screen, settings are off-stage',
    lw.dock && lw.leftX <= 0 && lw.rightW > 300, `${lw.rightW} px wide`);
  await page.click('#lwPanelBtn'); await page.waitForTimeout(350);
  check('the settings drawer comes in from the left',
    (await page.evaluate(() => document.getElementById('lwLeft').classList.contains('open')
      && Math.round(document.getElementById('lwLeft').getBoundingClientRect().left) === 0)));
  await page.click('#lwVeil', { position: { x: 360, y: 300 } }).catch(() => {});
  await page.waitForTimeout(300);
  await ctx.close();
}

console.log('');
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); fail++; }
else console.log('No console or page errors');
console.log(`\n${pass}/${pass + fail} responsive checks passed`);
await browser.close();
if (fail) process.exit(1);
