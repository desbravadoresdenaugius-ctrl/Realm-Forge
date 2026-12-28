import { chromium } from 'playwright';

// The side panel is tabbed now: Tool follows the toolbar, Map holds layers,
// Scene holds style and export. Controls in a hidden pane cannot be clicked, so
// a test has to open the pane its control lives in first.
async function openPane(page, name, tool){
  if (tool){
    const btn = page.locator(`.tool-btn[data-tool="${tool}"]`);
    await btn.click();
    await page.waitForTimeout(150);
  }
  if (name === 'tool') return;
  const tab = page.locator(`.pane-tab[data-pane="${name}"]`);
  await tab.click();
  await page.waitForTimeout(140);
}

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
await page.waitForTimeout(400);
await page.click('text=Create a world map');
await page.waitForTimeout(2500);

const loaded = await page.evaluate(() => Object.keys(window.__rf.spriteImages).length);
check('All 52 PNG stamps load', loaded === 52, String(loaded));
await openPane(page, 'tool', 'stamp');
const count = await page.locator('#spriteGrid .stamp-item').count();
check('World scope grid shows 82 stamps (52 PNG + 5 Regional + 25 Relief rl_*)', count === 82, String(count));
check('Counter text present', (await page.locator('#spriteCount').textContent()).includes('82'));
const rlCount = await page.$$eval('#spriteGrid .stamp-item', els => els.filter(e => /^(?:png:)?rl_/.test(e.dataset.stampId || '')).length);
check('World scope includes 25 procedural rl_* relief stamps', rlCount === 25, String(rlCount));

// categories in World scope
const cats = await page.locator('#spriteCat option').allTextContents();
const names = cats.map(c => c.replace(/\s*\(\d+\)$/, ''));
const nums = cats.map(c => { const m = c.match(/\((\d+)\)$/); return m ? +m[1] : null; });
const sum = cats.slice(1).reduce((n, c) => { const m = c.match(/\((\d+)\)$/); return n + (m ? +m[1] : 0); }, 0);
const allNum = nums[0];
check('World scope category list built', names.length >= 9 && names.includes('Landforms') && names.includes('Settlements') && names.includes('Regional'), names.join(','));
check('…and each World category sums to 82',
  sum === allNum && allNum === 82, `categories sum to ${sum}, All says ${allNum}`);

// City scope via #stampScopeSwitch
await page.click('#stampScopeSwitch [data-scope="city"]');
await page.waitForTimeout(250);
const cityCats = await page.locator('#spriteCat option').allTextContents();
const cityNames = cityCats.map(c => c.replace(/\s*\(\d+\)$/, ''));
const citySum = cityCats.slice(1).reduce((n, c) => { const m = c.match(/\((\d+)\)$/); return n + (m ? +m[1] : 0); }, 0);
const cityCount = await page.locator('#spriteGrid .stamp-item').count();
check('City scope shows 36 td_* stamps in 6 urban categories',
  cityCount === 36 && citySum === 36 && cityNames.length === 7 &&
  ['Buildings','Civic & Defense','Harbour & Industry','Bridges & Transport','Fields & Nature','Props & FX'].every(c => cityNames.includes(c)),
  cityCats.join(', '));

// All scope
await page.click('#stampScopeSwitch [data-scope="all"]');
await page.waitForTimeout(250);
const allScopeCount = await page.locator('#spriteGrid .stamp-item').count();
check('All scope shows all 118 stamps together', allScopeCount === 118, String(allScopeCount));

// Switch back to World scope for filter & tag checks
await page.click('#stampScopeSwitch [data-scope="world"]');
await page.waitForTimeout(200);
await openPane(page, 'tool', 'stamp');
await page.selectOption('#spriteCat', 'Settlements');
await page.waitForTimeout(300);
const sett = await page.locator('#spriteGrid .stamp-item').count();
check('Category filter works', sett > 5 && sett < 82, String(sett));

// search
await page.selectOption('#spriteCat', 'All');
await openPane(page, 'tool', 'stamp');
await page.fill('#spriteSearch', 'glac');
await page.waitForTimeout(300);
check('Search filters to Glacier', await page.locator('#spriteGrid .stamp-item').count() === 1);

// place a new v3 sprite
await page.locator('#spriteGrid .stamp-item').first().click();
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.5);
await page.waitForTimeout(300);
const placed = await page.evaluate(() => window.__rf.S.objects[window.__rf.S.objects.length-1].type);
check('New sprite places on map', placed === 'png:glacier', placed);
/* ---------- tags: the words people type, not the names we gave ---------- */
console.log('\n— Searching by what it is, not what it is called —');
const byTag = async (q) => {
  await page.fill('#spriteSearch', q);
  await page.waitForTimeout(200);
  return page.$$eval('#spriteGrid .stamp-item', els => els.map(e => e.dataset.stampId));
};
const winter = await byTag('winter');
check('"winter" finds the cold things', winter.includes('png:snowpeak') && winter.includes('png:glacier'), winter.join(','));
check('"winter" does not find everything', winter.length < 82, String(winter.length));
const graves = await byTag('grave');
check('"grave" finds the cemetery', graves.includes('png:cemetery'), graves.join(','));
const lava = await byTag('lava');
check('"lava" finds the volcano', lava.includes('png:volcano'), lava.join(','));
await page.fill('#spriteSearch', 'mountain');
await page.waitForTimeout(200);
const byName = await page.$$eval('#spriteGrid .stamp-item', els => els.map(e => e.dataset.stampId));
check('a name still finds its stamp now that tags exist', byName.includes('png:mountain'), byName.join(','));
await page.fill('#spriteSearch', '');
await page.waitForTimeout(200);

await page.screenshot({ path: 'tests/results/18-catalog.png' });
console.log(`\n${pass}/${pass+fail} catalog checks passed`);
if (errors.length) { console.log('ERRORS:\n'+errors.join('\n')); process.exit(1); } else console.log('No console/page errors');
await browser.close();
