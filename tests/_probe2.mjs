import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const t0 = Date.now();
await p.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'domcontentloaded', timeout: 200000 });
await p.waitForTimeout(2000);
for (let i = 0; i < 22; i++) {
  await p.waitForTimeout(5000);
  const s = await p.evaluate(() => {
    const st = window.platesState ? window.platesState() : null;
    return st ? { ...st, ready: document.readyState } : { err: 'sem platesState' };
  });
  console.log(`${Math.round((Date.now()-t0)/1000)}s`, JSON.stringify(s));
  if (s.painted >= 6) break;
}
await b.close();
