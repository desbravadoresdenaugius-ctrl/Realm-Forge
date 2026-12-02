import { chromium } from 'playwright';
const which = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage();
const t0 = Date.now();
await p.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'domcontentloaded', timeout: 200000 });
const started = Date.now() - t0;
let t6 = null;
for (let i = 0; i < 60; i++) {
  await p.waitForTimeout(2000);
  const n = await p.evaluate(() => document.querySelectorAll('#styleCards .card canvas').length);
  if (n === 6) { t6 = Date.now() - t0; break; }
}
console.log(`${which}: load ${started}ms, 6 placas em ${t6 ? t6 + 'ms' : 'NAO em 120s'}`);
await b.close();
