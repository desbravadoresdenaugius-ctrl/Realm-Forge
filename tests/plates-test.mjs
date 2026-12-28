/* home-city-showcase (plates-test) — verifies the approved Home layout after removing #styleCards.

   Asserts:
     1. no main-thread task over 550 ms while the Home boots;
     2. zero #styleCards and zero plate-*.jpg requests (saves ~862 KB);
     3. City showcase is present with 6 era quick-launch buttons;
     4. Create a world map opens blank editor in `world` stamp scope;
     5. Create a city map opens editor in `cityTopdown` with `city` stamp scope (36 td_*);
     6. clicking an era shortcut opens #cityGenModal pre-selected to that era;
     7. zero console or page errors.

   Run: node tests/plates-test.mjs   (needs a server on 8001)
*/
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});

const errors = [];
const plateReqs = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('request', r => { if (/\/plate-[a-z]+\.jpg/i.test(r.url())) plateReqs.push(r.url()); });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

await page.addInitScript(() => {
  window.__lt = [];
  try {
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration))))
      .observe({ entryTypes: ['longtask'] });
  } catch (e) {}
});

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('#cityShowcase .city-era-btn', { timeout: 15000 });

const boot = await page.evaluate(() => ({
  tasks: window.__lt,
  styleCards: document.querySelectorAll('#styleCards .card').length,
  cityShowcase: !!document.getElementById('cityShowcase'),
  eraBtns: [...document.querySelectorAll('#cityShowcase .city-era-btn')].map(b => b.dataset.era),
  navCityGen: !!document.querySelector('.dash-nav button[onclick*="openCityGeneratorFromHome"]'),
  heroCityEditor: !!document.querySelector('.hero-acts button[onclick*="openCityEditor"]'),
  heroCityGen: !!document.querySelector('.hero-acts button[onclick*="openCityGeneratorFromHome"]'),
  platesTotal: typeof platesState === 'function' ? platesState().total : -1,
}));
const maxTask = Math.max(0, ...boot.tasks);
check('no main-thread task over 550 ms while the home boots', maxTask < 550, `worst ${maxTask} ms`);
check('zero #styleCards rendered on home', boot.styleCards === 0 && boot.platesTotal === 0, JSON.stringify({ cards: boot.styleCards, platesTotal: boot.platesTotal }));
check('zero plate-*.jpg requests made on home', plateReqs.length === 0, plateReqs.join(', ') || '0 plate requests');
check('City showcase present with 6 era shortcuts',
  boot.cityShowcase && boot.eraBtns.length === 6 &&
  ['frontier','medieval','classical','renaissance','modern','contemporary'].every(e => boot.eraBtns.includes(e)),
  boot.eraBtns.join(', '));
check('City doors wired in dash-nav and hero-acts',
  boot.navCityGen && boot.heroCityEditor && boot.heroCityGen);

// Create a world map opens blank editor in world scope
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(400);
const worldOpened = await page.evaluate(() => ({
  visible: !document.getElementById('editor').hidden,
  objects: S.objects.length,
  subtheme: S.subtheme,
  scope: window.getStampScope && window.getStampScope(),
}));
check('Create a world map opens blank editor in world scope',
  worldOpened.visible && worldOpened.objects === 0 && !worldOpened.subtheme && worldOpened.scope === 'world',
  JSON.stringify(worldOpened));

// Returning home and clicking Create a city map
await page.evaluate(() => document.getElementById('backBtn').click());
await page.waitForTimeout(250);
await page.locator('#cityShowcase button[onclick*="openCityEditor"]').click();
await page.waitForTimeout(400);
const cityOpened = await page.evaluate(() => ({
  visible: !document.getElementById('editor').hidden,
  subtheme: S.subtheme,
  scope: window.getStampScope && window.getStampScope(),
  cityCount: document.querySelectorAll('#spriteGrid .stamp-item').length,
}));
check('Create a city map opens editor in cityTopdown with 36 urban stamps',
  cityOpened.visible && cityOpened.subtheme === 'cityTopdown' && cityOpened.scope === 'city' && cityOpened.cityCount === 36,
  JSON.stringify(cityOpened));

// Returning home and clicking a specific era shortcut opens #cityGenModal on that era
await page.evaluate(() => document.getElementById('backBtn').click());
await page.waitForTimeout(250);
await page.click('#cityShowcase .city-era-btn[data-era="classical"]');
await page.waitForTimeout(250);
const genOpened = await page.evaluate(() => ({
  editorVisible: !document.getElementById('editor').hidden,
  modalOpen: !!document.getElementById('cityGenModal')?.classList.contains('open'),
  era: document.getElementById('cgEra')?.value,
  subtheme: S.subtheme,
  scope: window.getStampScope && window.getStampScope(),
}));
check('Era shortcut opens #cityGenModal pre-selected to Classical',
  genOpened.editorVisible && genOpened.modalOpen && genOpened.era === 'classical' && genOpened.subtheme === 'cityTopdown' && genOpened.scope === 'city',
  JSON.stringify(genOpened));

check('no console or page errors', errors.length === 0, errors.slice(0, 2).join(' | ') || 'clean');

await browser.close();
console.log(`\n${pass}/${pass + fail} home-showcase checks passed`);
process.exit(fail ? 1 : 0);
