import { chromium } from 'playwright';

/* RealmForge — accessibility
 *
 * A check that the interface can be operated without seeing it: every control
 * has a name, every state change is announced, focus is always visible, and the
 * text is legible. These are the rules from the Vercel Web Interface Guidelines
 * that apply to an editor built out of native controls.
 *
 * The value of this suite is that it fails when a NEW control is added without
 * a name — which is how all 65 of them were nameless before. */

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

/* ------------------------------------------------------- landing page ---- */
console.log('\n— Names on every control —');
const landing = await page.evaluate(() => {
  const controls = [...document.querySelectorAll('button, a[href], input:not([type=file]):not([hidden]), select, textarea')];
  const nameless = controls.filter(el => {
    const text = (el.textContent || '').trim();
    const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
    const label = (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label');
    const title = el.getAttribute('title');
    return !text && !aria && !label && !title;
  });
  return { total: controls.length, nameless: nameless.map(e => e.outerHTML.slice(0, 70)) };
});
check('every control on the landing page has an accessible name',
  landing.nameless.length === 0,
  `${landing.nameless.length} of ${landing.total} nameless${landing.nameless.length ? ': ' + landing.nameless[0] : ''}`);

/* -------------------------------------------------------------- editor ---- */
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#randomBtn');
/* Randomize is asynchronous: the generated world waits for the stamp art before
   it paints (generator.js), about 1.7 s from cold and longer when the machine is
   holding other suites. The fixed 1400 ms audited an editor with no world in it,
   which is not the screen this audit is about. */
await page.waitForFunction(() => typeof S !== 'undefined' && S.objects.length > 40 && !worldPending(),
  null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(300);

console.log('\n— The editor —');
const editor = await page.evaluate(() => {
  const tools = [...document.querySelectorAll('.tool-btn')];
  const inputs = [...document.querySelectorAll('.panel input:not([type=file]):not([hidden]), .panel select')];
  const namelessInputs = inputs.filter(i => {
    const label = (i.id && document.querySelector(`label[for="${i.id}"]`)) || i.closest('label');
    return !label && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby');
  });
  return {
    tools: tools.length,
    toolsNamed: tools.filter(t => t.getAttribute('aria-label')).length,
    inputs: inputs.length,
    namelessInputs: namelessInputs.map(i => i.id || i.type),
  };
});
check('all 15 tool buttons carry aria-label', editor.toolsNamed === editor.tools && editor.tools === 15,
  `${editor.toolsNamed}/${editor.tools}`);
check('no panel control is missing a label',
  editor.namelessInputs.length === 0,
  `${editor.namelessInputs.length} of ${editor.inputs}${editor.namelessInputs.length ? ': ' + editor.namelessInputs.slice(0,4).join(', ') : ''}`);

/* ------------------------------------------- three screens, same rules ---- */
// The a11y pass this suite was written for only ever opened the editor, so the
// home and the Living World were never held to the same bar. Measured here.
console.log('\n— All three screens —');
const screenAudit = async (label) => {
  const r = await page.evaluate(() => {
    const vis = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const controls = [...document.querySelectorAll('button, a[href], input:not([type=file]):not([hidden]), select, textarea')].filter(vis);
    const nameless = controls.filter(el => {
      const text = (el.textContent || '').trim();
      const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
      const lab = (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label');
      return !text && !aria && !lab && !el.getAttribute('title');
    });
    // anything clickable that is not a real control cannot be reached by Tab
    const fake = [...document.querySelectorAll('[onclick], .card')].filter(el =>
      vis(el) && !['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName));
    return { controls: controls.length, nameless: nameless.length,
             fake: fake.length, fakeFocusable: fake.filter(e => e.tabIndex >= 0).length };
  });
  check(`${label}: every visible control has a name`, r.nameless === 0,
    `${r.nameless} of ${r.controls} nameless`);
  check(`${label}: nothing clickable is a bare div`, r.fake === 0,
    `${r.fake} non-control click targets`);
  return r;
};

await page.evaluate(() => {
  document.getElementById('editor').hidden = true;
  document.getElementById('livingWorld').hidden = true;
  document.getElementById('dashboard').style.display = 'block';
});
await page.waitForTimeout(400);
const homeAudit = await screenAudit('Home');

// the nine home cards must be reachable and openable from the keyboard alone
const cardKeys = await page.evaluate(() => {
  const card = document.querySelector('#styleCards .card');
  return { tag: card.tagName, focusable: card.tabIndex >= 0, label: (card.getAttribute('aria-label') || '').slice(0, 40) };
});
check('home cards are real buttons', cardKeys.tag === 'BUTTON' && cardKeys.focusable,
  `${cardKeys.tag}, tabIndex ${cardKeys.focusable}`);
check('…and carry the world name in their accessible name',
  /Fantasy World/.test(cardKeys.label), cardKeys.label);

// Enter on a focused card opens the editor. The card is an entry point, not a
// generator, so the editor arrives open and empty on purpose — what is being
// tested is that the keyboard can walk through the door at all.
// What the keyboard needs is a card, not its art: the plates are baked in a worker
// and arrive over a few seconds, and this audit re-shows the home directly instead
// of rebuilding it, so waiting for six canvases would wait forever.
await page.waitForFunction(() => document.querySelectorAll('#styleCards .card').length === 6,
  null, { timeout: 10000 });
await page.focus('#styleCards .card');
await page.keyboard.press('Enter');
/* the card opens its own style and its own world, asynchronously, for the same
   reason as the Randomize above */
await page.waitForFunction(() => !document.getElementById('editor').hidden
  && typeof S !== 'undefined' && S.style === 'fantasy' && S.objects.length > 20,
  null, { timeout: 60000 }).catch(() => {});
const openedByKeyboard = await page.evaluate(() => ({
  editor: !document.getElementById('editor').hidden,
  style: S.style,
}));
check('Enter on a focused card opens that style in the editor',
  openedByKeyboard.editor === true && openedByKeyboard.style === 'fantasy',
  JSON.stringify(openedByKeyboard));

await page.evaluate(() => { openLivingWorld(); });
await page.waitForTimeout(1200);
await screenAudit('Living World');

// the Living World's own buttons work from the keyboard
const lwKeys = await page.evaluate(() => {
  const btn = document.getElementById('lwDiceBtn');
  const before = document.getElementById('lwSeed').value;
  btn.focus();
  return { focused: document.activeElement === btn, before };
});
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const lwAfter = await page.evaluate(() => document.getElementById('lwSeed').value);
check('a Living World button responds to Enter',
  lwKeys.focused && lwAfter !== lwKeys.before, `${lwKeys.before} -> ${lwAfter}`);

/* -------------------------------------------------- announcement of state ---- */
const live = await page.evaluate(() => {
  const t = document.getElementById('toast');
  return { role: t.getAttribute('role'), live: t.getAttribute('aria-live') };
});
check('the toast is a polite live region',
  live.role === 'status' && live.live === 'polite', `${live.role}/${live.live}`);

const announced = await page.evaluate(async () => {
  toast('Test message');
  await new Promise(r => setTimeout(r, 50));
  return document.getElementById('toast').textContent;
});
check('a message actually reaches the live region', /Test message/.test(announced), announced);

/* ------------------------------------------------------------- keyboard ---- */
console.log('\n— Keyboard —');
// :focus-visible only engages for keyboard interaction, so the ring has to be
// tested by tabbing to a control, not by calling .focus() from script.
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
const focusRing = await page.evaluate(() => {
  const el = document.activeElement;
  const cs = getComputedStyle(el);
  return { tag: el.tagName, cls: el.className, style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor };
});
check('tabbing to a control shows an explicit ring',
  focusRing.style !== 'none' && parseFloat(focusRing.width) >= 2,
  `${focusRing.tag} → ${focusRing.style} ${focusRing.width} ${focusRing.color}`);

// '?' is documentation, so it belongs to every screen and not only the editor.
for (const where of ['home', 'living', 'editor']) {
  await page.evaluate(w => {
    document.getElementById('dashboard').style.display = w === 'home' ? 'block' : 'none';
    document.getElementById('editor').hidden = w !== 'editor';
    document.getElementById('livingWorld').hidden = w !== 'living';
    if (w === 'editor') openEditor('fantasy');
    if (w === 'living') openLivingWorld();
    document.getElementById('helpModal').classList.remove('open');
  }, where);
  await page.waitForTimeout(800);
  await page.keyboard.press('?');
  await page.waitForTimeout(300);
  const opens = await page.evaluate(() => document.getElementById('helpModal').classList.contains('open'));
  const label = where === 'home' ? 'the home' : 'the ' + where;
  check(`? opens the help on ${label}`, opens === true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
}
const helpOpen = true;

const helpText = await page.evaluate(() => document.getElementById('helpModal').textContent);
const listed = ['V','H','L','B','E','S','T','R','G','X','?','Ctrl+Z','Middle-drag'];
const missing = listed.filter(k => !helpText.includes(k));
check('the panel lists every shortcut the app actually has',
  missing.length === 0, missing.length ? 'missing: ' + missing.join(' ') : `${listed.length} listed`);

await page.keyboard.press('Escape');
await page.waitForTimeout(250);
check('Esc closes it',
  !(await page.evaluate(() => document.getElementById('helpModal').classList.contains('open'))));

// Every tool must be reachable from the keyboard, not just by mouse. Done the way
// a person does it: on the editor, focus in the document (not in a field),
// pressing real keys. The previous version dispatched a synthetic event on the
// window and, once the three-screen section above put the page into the Living
// World, every key was correctly ignored — so it reported nine dead shortcuts
// that all work. A synthetic event was never the question being asked.
await page.evaluate(() => {
  document.getElementById('livingWorld').hidden = true;
  document.getElementById('editor').hidden = true;
  openEditor('fantasy');
});
await page.waitForTimeout(1200);
const canvasBox = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(canvasBox.x + canvasBox.width * 0.7, canvasBox.y + canvasBox.height * 0.6);
await page.waitForTimeout(200);
const toolKeys = { h: 'pan', l: 'landAdd', b: 'brush', e: 'erase', s: 'stamp',
                   t: 'text', r: 'river', g: 'light', x: 'lightErase', v: 'select' };
const viaKeyboard = {};
for (const [k, tool] of Object.entries(toolKeys)) {
  await page.keyboard.press(k);
  await page.waitForTimeout(120);
  viaKeyboard[k] = (await page.evaluate(() => S.tool)) === tool;
}
const failedKeys = Object.entries(viaKeyboard).filter(([, ok]) => !ok).map(([k]) => k);
check('every tool has a working keyboard shortcut', failedKeys.length === 0,
  failedKeys.length ? 'dead: ' + failedKeys.join(' ') : `${Object.keys(toolKeys).length} keys`);

/* -------------------------------------------------------------- contrast ---- */
console.log('\n— Legibility —');
const contrast = await page.evaluate(() => {
  // Colours arrive as "rgb(30, 24, 17)" or "rgba(..., 1)"; split on non-digits
  // rather than matching \d+ runs, which also picked up the alpha.
  const parse = c => c.replace(/[^0-9.,]/g, '').split(',').slice(0,3).map(Number);
  const lum = c => {
    const [r,g,b] = parse(c).map(v => {
      v /= 255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
    });
    return 0.2126*r + 0.7152*g + 0.0722*b;
  };
  const ratio = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la,lb) + 0.05) / (Math.min(la,lb) + 0.05);
  };
  // The panel background is transparent on these elements, so the colour they
  // sit on has to be supplied explicitly.
  const PANEL = 'rgb(36, 28, 18)';
  const out = {};
  for (const [name, sel] of [['pane note', '.pane-note']]) {
    const el = document.querySelector(sel);
    if (!el) { out[name] = null; continue; }
    const cs = getComputedStyle(el);
    const bg = cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? PANEL : cs.backgroundColor;
    out[name] = { ratio: +ratio(cs.color, bg).toFixed(2), size: parseFloat(cs.fontSize) };
  }
  // the hint class exists in the stylesheet but has no element on this screen;
  // assert the rule's colour directly rather than inventing a node for it
  out.hintRule = null;
  for (const sheet of document.styleSheets) {
    try { for (const rule of sheet.cssRules) {
      if (rule.selectorText && rule.selectorText.includes('.pane-head-hint')) {
        // The rule sets its colour through a variable, so `rule.style.color`
        // comes back as "var(--muted-old)" and the old parser returned NaN. No
        // element carries this class any more, so there is nothing to measure —
        // resolve the variable against :root instead of inventing an element.
        let c = rule.style.color || '';
        const m = c.match(/var\(\s*(--[\w-]+)\s*\)/);
        if (m) c = getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim();
        if (!c) c = rule.style.color;
        if (!c) { /* a later rule with no colour must not erase the one that has it */ }
        else {
          // a rule with no colour of its own inherits the panel's text colour
          // This block works on *stylesheet* colours, which come as #hex, and
          // the ratio helper was written for computed rgb() strings. Normalise
          // through a one-element canvas: let the browser resolve any form —
          // hex, named, rgba, var() — into the same rgb() the rest of the suite
          // compares.
          const toRgb = v => {
            const el = document.createElement('span');
            el.style.color = 'rgb(1,1,1)';
            el.style.color = v;                    // invalid values leave the sentinel
            document.body.appendChild(el);
            const got = getComputedStyle(el).color;
            el.remove();
            return got;
          };
          out.hintRule = { ratio: +ratio(toRgb(c), PANEL).toFixed(2), size: 11, raw: c };
        }
      }
    } } catch (e) {}
  }
  return out;
});
check('the pane note clears AA', contrast['pane note'] && contrast['pane note'].ratio >= 4.5,
  `ratio ${contrast['pane note'] ? contrast['pane note'].ratio : 'element missing'}`);
check('the pane head hint rule clears AA', contrast.hintRule && contrast.hintRule.ratio >= 4.5,
  `ratio ${contrast.hintRule ? contrast.hintRule.ratio + ' (' + contrast.hintRule.raw + ')' : 'rule missing'}`);

/* ---------------------------------------------------------------- motion ---- */
const motion = await page.evaluate(() => {
  let found = false;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule.conditionText && /prefers-reduced-motion/.test(rule.conditionText)) found = true;
        if (rule.cssText && /prefers-reduced-motion/.test(rule.cssText)) found = true;
      }
    } catch (e) {}
  }
  return found;
});
check('a prefers-reduced-motion rule exists', motion);

/* ------------------------------------------------- every text node, all screens ---- */
// The suite used to check two colours it knew about by name. That is how a real
// failure hides: the comparison was correct, the coverage was not. This sweeps
// every visible piece of text on all three screens, resolves the effective
// background by walking up the tree, and applies the WCAG thresholds that
// actually apply (4.5:1 body, 3:1 for large or bold text).
const contrastSweep = async (label) => {
  // Controls that live in a bar which is hidden most of the time were never
  // measured, because the sweep skips zero-size elements. The autosave bar is
  // one: it only appears when a draft exists. Its two buttons sat at 2.18:1
  // against AA for as long as the bar has existed, and no suite could see it.
  // Revealing the bar for the sweep costs nothing and closes the hole.
  await page.evaluate(() => {
    const bar = document.getElementById('autosaveBar');
    if (bar) bar.classList.add('show');
  });
  const bad = await page.evaluate(() => {
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const parse = s => { const m = s.match(/\d+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; };
    const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
    const bgOf = el => { let e = el; while (e && e !== document.documentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (c && !/rgba\(0,\s*0,\s*0,\s*0\)|transparent/.test(c)) return parse(c);
      e = e.parentElement; } return [255, 255, 255]; };
    const vis = el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const out = [];
    // buttons are text too, and a filled button is exactly where a passing
    // contrast check fails quietly: the background is the button, not the page
    document.querySelectorAll('label, .pane-note, .pane-head-hint, .tag, p, small, .card-body p, .card-body h4, .statusbar, .kb-grid em, .btn, .tool-btn').forEach(el => {
      if (!vis(el) || !el.textContent.trim()) return;
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
      const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
      const cr = ratio(parse(cs.color), bgOf(el));
      if (cr < need) out.push(`${cr.toFixed(2)}:1 (need ${need}) ${size}px "${el.textContent.trim().slice(0, 26)}"`);
    });
    return out;
  });
  check(`${label}: every visible text meets WCAG AA`, bad.length === 0,
    bad.length ? bad.slice(0, 3).join(' | ') : 'clean');
  return bad.length;
};

let contrastTotal = 0;
await page.evaluate(() => {
  document.getElementById('dashboard').style.display = 'block';
  document.getElementById('editor').hidden = true;
  document.getElementById('livingWorld').hidden = true;
});
await page.waitForTimeout(400);
contrastTotal += await contrastSweep('Home');
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(1200);
contrastTotal += await contrastSweep('Editor');
await page.evaluate(() => openLivingWorld());
await page.waitForTimeout(1200);
contrastTotal += await contrastSweep('Living World');

/* -------------------------------------------- colour controls, as components ---- */
// The A2 debt, written down in PENDENCIAS.md: the native colour pickers never
// entered the contrast sweep, because the sweep reads text and background
// colours and a swatch is neither. WCAG 1.4.11 asks 3:1 of the boundary of a
// component against what is next to it, and the two ways to lose that here are
// different shapes of the same mistake:
//
//   - the free-colour well drew its ring ON the colour (2 px border, no gap),
//     so a cream #e8dfb8 put --gold against itself at 1.69:1 — the "active"
//     edge was decoration that vanished;
//   - the ring's alpha was invisible to the sweep: the COMPUTED --line is
//     rgba(201,168,106,.35) and the sweep would have called it 8.08:1 by
//     reading the three colour channels and dropping the alpha. Composited, it
//     is 2.06:1.
//
// So this measures the ring COMPOSITED over the panel (the way terrain-color
// measures the swatch scrim over white and black), with the worst colours
// chosen by hand — the ones that vanish against gold are the creams.
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(800);
const wells = await page.evaluate(() => {
  setTool('brush');
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const over = s => {
    const n = s.match(/[\d.]+/g).map(Number);
    const a = n.length > 3 ? n[3] : 1;
    const bg = [26, 20, 13];             // --panel / the dark the editor uses
    return n.slice(0, 3).map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
  };
  const well = document.querySelector('.custom-terrain-well');
  const bw = parseFloat(getComputedStyle(well).paddingLeft) + parseFloat(getComputedStyle(well).borderTopWidth);
  const out = { gap: bw, rings: {}, sizes: [] };
  for (const hex of ['#e8dfb8', '#fffbe6', '#fffdf7', '#2b2118', '#6d7642']) {
    pickTerrain('custom:' + hex);
    const cs = getComputedStyle(well);
    out.rings[hex] = {
      active: +ratio(over(cs.borderTopColor), [26, 20, 13]).toFixed(2),
      resting: +ratio(over('rgba(201,168,106,.35)'), [26, 20, 13]).toFixed(2),
    };
    const b = well.getBoundingClientRect();
    out.sizes.push([Math.round(b.width), Math.round(b.height)]);
  }
  return out;
});
const worstRing = Object.entries(wells.rings).sort((a, b) => a[1].active - b[1].active)[0];
check('the free-colour ring clears 3:1 against the panel at every colour',
  Object.values(wells.rings).every(r => r.active >= 3),
  `worst ${worstRing[1].active}:1 on ${worstRing[0]} — measured composited, ` +
  `because the ring is rgba and a reader that drops alpha calls it 8.08:1`);
// the ring is SEPARATED from the colour: padding + border is the gap between the
// gold and the swatch, and without it the check above measures the wrong pair
check('…and the ring sits outside the colour, not on it',
  wells.gap >= 3,
  `${wells.gap} px between the ring and the swatch (0 px was the bug: the border was the swatch edge)`);
check('…with the well the size it claims, in every state',
  wells.sizes.every(([w, h]) => w >= 40 && h >= 30),
  'measured ' + JSON.stringify([...new Set(wells.sizes.map(String))]) + ' — the well was an inline span ' +
  'and its 46x34 did nothing until `.custom-terrain .custom-terrain-label` beat `.panel label`');
// the other native picker: the label-colour well, visible with the Text tool
const textWell = await page.evaluate(() => {
  setTool('text');
  const tc = document.getElementById('textColor');
  const b = tc.getBoundingClientRect();
  const cs = getComputedStyle(tc);
  const n = cs.borderTopColor.match(/[\d.]+/g).map(Number);
  const a = n.length > 3 ? n[3] : 1;
  const bg = [26, 20, 13];
  const comp = n.slice(0, 3).map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const L1 = lum(comp), L2 = lum(bg);
  return { visible: b.width > 0 && b.height > 0,
           contrast: +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2) };
});
check('the label-colour well is visible when Text is the tool, with a 3:1 edge',
  textWell.visible && textWell.contrast >= 3,
  `${textWell.contrast}:1 composited`);

/* ---------------------------------------------------------------- runtime ---- */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

console.log(`\n${pass}/${pass+fail} accessibility checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
