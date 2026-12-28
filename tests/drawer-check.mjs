// Quick check: desktop-only layout (no bottom dock even when narrow), drawers toggle,
// 3D open/close without console errors. Usage: node tests/drawer-check.mjs URL OUTDIR
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:8002/index.html?lang=pt';
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 820, height: 700 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(url);
await page.waitForTimeout(800);
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(900);
const state = () => page.evaluate(() => ({
  smallUI: document.body.classList.contains('small-ui'),
  dockVisible: !!document.getElementById('editorDock') && getComputedStyle(document.getElementById('editorDock')).display !== 'none',
  toolbarW: document.getElementById('toolbar').getBoundingClientRect().width,
  panelW: document.getElementById('panel').getBoundingClientRect().width,
  editorHidden: document.getElementById('editor').hidden,
}));
console.log('initial', await state());
await page.screenshot({ path: out + '/drawer-closed.png' });
await page.click('#toolsDrawerTab');
await page.click('#optionsDrawerTab');
await page.waitForTimeout(400);
console.log('opened', await state());
await page.screenshot({ path: out + '/drawer-open.png' });
await page.click('.tool-btn[data-tool]:nth-of-type(2)').catch(() => {});
await page.waitForTimeout(300);
console.log('flyout', await page.evaluate(() => { const f = document.getElementById('toolFlyout'); return f ? !f.hidden : null; }));
await page.screenshot({ path: out + '/drawer-flyout.png' });
await page.click('#toolsDrawerTab');
await page.click('#optionsDrawerTab');
await page.waitForTimeout(400);
console.log('closed again', await state());
console.log('errors', errors);
await browser.close();
