import { chromium } from 'playwright';

/* RealmForge — FB2b: automated PT-BR language leak audit across Home, Editor & Living World.
 * Flags common English UI phrases that must never appear when ?lang=pt is active. */
const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}'); } catch (e) {} });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); };

const BANNED_EN = [
  /\bCreate a world map\b/i,
  /\bRoll a world\b/i,
  /\bLiving world generator\b/i,
  /\bOpen in Editor\b/i,
  /\bExport Map PNG\b/i,
  /\bCopy Share Code\b/i,
  /\bTectonic plates\b/i,
  /\bTarget continents\b/i,
  /\bDescribe your world\b/i,
  /\bInterpret & Generate\b/i,
  /\bHelp & Shortcuts\b/i,
  /\bGetting started:\b/i,
  /\bOpen external map\b/i,
  /\bShow tracing overlay\b/i,
  /\bExtract land\b/i,
  /\bRemove image\b/i,
  /\bFree position \(outside frame\)\b/i,
  /\bMove on the map\b/i,
  /\bPlace at the open sea\b/i,
  /\bExport Preset\b/i,
  /\bImport Preset\b/i,
  /\bExport Pack\b/i,
  /\bImport Pack\b/i,
  /\bStage \d+\/\d+/i
];

async function scanVisible(screenName) {
  const txt = await page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest('script,style,[hidden],code,.modal-back:not(.open)')) continue;
      const st = getComputedStyle(p);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const s = n.textContent.trim();
      if (s.length > 1) out.push(s);
    }
    return out.join('\n');
  });
  const hits = [];
  for (const re of BANNED_EN) {
    const m = txt.match(re);
    if (m) hits.push(m[0]);
  }
  check(`${screenName}: zero English UI leaks in PT-BR`, hits.length === 0, hits.join(' | ') || 'clean');
}

await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(700);
await scanVisible('Home');
const heroSrc = await page.evaluate(() => document.getElementById('heroImg')?.getAttribute('src'));
check('Home Hero image switches to Portuguese version (assets/hero-map-pt.jpg)', heroSrc === 'assets/hero-map-pt.jpg', String(heroSrc));

// Open Help modal
await page.click('.dash-nav button');
await page.waitForTimeout(250);
await scanVisible('Help modal');
await page.keyboard.press('Escape');
await page.waitForTimeout(150);

// Open Editor & check Scene tab
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(700);
await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(200);
await scanVisible('Editor (Cena)');

// Open Living World
await page.evaluate(() => openLivingWorld());
await page.waitForTimeout(400);
await page.evaluate(() => { const d = document.getElementById('lwDescribeBox'); if (d) d.open = true; });
await page.waitForTimeout(150);
await scanVisible('Living World');

await browser.close();
console.log(`\n${pass}/${pass + fail} no-english-pt checks passed.`);
process.exit(fail ? 1 : 0);
