import { chromium } from 'playwright';

/* RealmForge — feedback FB1/FB4/FB5 (2026-12-03):
 * FB1 compass: X/Y sliders, "Move on the map" under a non-Select tool, hover cursor on ring
 * FB4 dashboard nav keeps only Help; Skills/Self-test live in the footer
 * FB5 Living World slider is "Tectonic plates"; summary reports detected continents */
const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.addInitScript(() => { try { if (!sessionStorage.getItem('__f')) { localStorage.clear(); sessionStorage.setItem('__f', '1'); } } catch (e) {} });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let pass = 0, fail = 0;
const check = (n, ok, x = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? ' — ' + x : ''}`); };

await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(600);

// FB4
const nav = await page.evaluate(() => [...document.querySelectorAll('.dash-nav button')].map(b => b.textContent.trim()));
check('FB4 dashboard nav has no Skills / Self-test', !nav.includes('Skills') && !nav.includes('Self-test') && nav.includes('Help'), nav.join('|'));
const foot = await page.evaluate(() => [...document.querySelectorAll('footer .foot-links a')].map(a => a.textContent.trim()));
check('FB4 footer carries the two demoted links', foot.length === 2, foot.join('|'));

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

// FB5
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

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(`\n${pass}/${pass + fail} feedback-cheap checks passed.`);
process.exit(fail ? 1 : 0);
