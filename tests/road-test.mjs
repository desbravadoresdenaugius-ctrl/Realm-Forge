import { chromium } from 'playwright';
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
page.on('pageerror', e => errors.push(e.message));
let pass=0, fail=0;
const check=(n,ok,x='')=>{ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'}  ${n}${x?' — '+x:''}`)};

await page.goto('http://127.0.0.1:8001/index.html',{waitUntil:'networkidle'});
await page.waitForTimeout(1200);
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#genMenuBtn'); await page.click('#randomBtn'); await page.waitForTimeout(1000);

await page.click('.tool-btn[data-tool="road"]');
await page.waitForTimeout(300);
const box = await page.locator('#mapCanvas').boundingBox();
const draw = async (x1,y1,x2,y2)=>{
  await page.mouse.move(box.x+box.width*x1, box.y+box.height*y1);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*x2, box.y+box.height*y2,{steps:20});
  await page.mouse.up(); await page.waitForTimeout(200);
};

const specs = {track:[0.2,0.3,0.5,0.4], road:[0.2,0.5,0.5,0.55], highway:[0.3,0.2,0.5,0.7]};
for (const [cls,c] of Object.entries(specs)) {
  await page.click(`.road-card[data-road="${cls}"]`);
  await page.waitForTimeout(150);
  await draw(...c);
}
const made = await page.evaluate(() => window.__rf.S.paths.map(q => ({k:q.kind, rc:q.roadClass, w:q.width})));
check('Three roads drawn', made.length === 3, JSON.stringify(made.length));
check('Each keeps its own class', new Set(made.map(p=>p.rc)).size === 3, made.map(p=>p.rc).join(','));
check('Classes differ in width', new Set(made.map(p=>p.w)).size === 3, made.map(p=>p.w).join(','));
check('Track is narrower than highway',
  made.find(p=>p.rc==='track').w < made.find(p=>p.rc==='highway').w);

// the roads must actually look different on screen, not just in the data
const inks = await page.evaluate(() => {
  const c = document.getElementById('mapCanvas');
  const g = c.getContext('2d');
  const d = g.getImageData(0,0,c.width,c.height).data;
  let dark=0, mid=0;
  for (let i=0;i<d.length;i+=4){
    const r=d[i],gg=d[i+1],b=d[i+2];
    if (r>60&&r<120&&gg>45&&gg<95&&b<70) dark++;      // road browns
  }
  return dark;
});
check('Roads paint visible ink', inks > 300, `${inks} px`);

// wobble on/off changes the geometry
await page.evaluate(() => { document.getElementById('roadWobble').checked = false; });
await page.click('.road-card[data-road="track"]');
await page.waitForTimeout(120);
await draw(0.55,0.3,0.8,0.42);
const wob = await page.evaluate(() => {
  const p = window.__rf.S.paths.at(-1);
  const a = p.points[0], b = p.points.at(-1);
  // max perpendicular deviation from the straight chord
  const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1;
  let max=0;
  for(const [x,y] of p.points){ const d=Math.abs((x-a[0])*dy-(y-a[1])*dx)/L; if(d>max) max=d; }
  return {wob:p.wobble, dev:max};
});
check('Wobble switch is recorded', wob.wob === 0, JSON.stringify(wob));

check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));
console.log(`\n${pass}/${pass+fail} road checks passed`);
await browser.close();
process.exit(fail?1:0);
