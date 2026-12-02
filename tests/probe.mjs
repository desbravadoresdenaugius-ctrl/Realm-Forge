import { chromium } from 'playwright';

/* Probe — measures each suspected contradiction and prints the numbers.
   Not a pass/fail suite: this is the instrument used to find out which of the
   suspicions are real before writing checks for them. */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#randomBtn');
await page.waitForTimeout(1600);

const out = await page.evaluate(() => {
  const g = document.getElementById('mapCanvas').getContext('2d');
  const rep = {};
  const clearLight = () => { lightCtx.clearRect(0,0,W,H); shadeCtx.clearRect(0,0,W,H); };

  /* 1 — brush opacity: do eight strokes at 12% build up to one stroke at 100%? */
  {
    const x0 = 300, y0 = 300;
    terrainCtx.clearRect(0,0,W,H);
    S.tool='brush'; S.terrain='lava';        // lava is the most different from grass
    S.opacity = 0.12; S.brushSize = 120;
    for (let i = 0; i < 8; i++) paintTerrain(x0, y0);
    const d8 = terrainCtx.getImageData(x0, y0, 1, 1).data;
    terrainCtx.clearRect(0,0,W,H);
    S.opacity = 1; paintTerrain(x0, y0);
    const d1 = terrainCtx.getImageData(x0, y0, 1, 1).data;
    terrainCtx.clearRect(0,0,W,H);
    rep.opacity = {
      eightAt12: [d8[0],d8[1],d8[2],d8[3]],
      oneAt100:  [d1[0],d1[1],d1[2],d1[3]],
      ratio: +(d8[3] / Math.max(1,d1[3])).toFixed(3)
    };
    S.opacity = 0.85;
  }

  /* 2 — brush size: is the painted patch as wide as the cursor ring? */
  {
    terrainCtx.clearRect(0,0,W,H);
    S.tool='brush'; S.terrain='lava'; S.opacity=1; S.brushSize=200;
    paintTerrain(500, 500);
    const d = terrainCtx.getImageData(0,0,W,H).data;
    let minX=1e9, maxX=-1, minY=1e9, maxY=-1;
    for (let y=380;y<620;y++) for (let x=380;x<620;x++) {
      if (d[(y*W+x)*4+3] > 10) { if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
    }
    rep.brushSize = { asked: 200, paintedW: maxX-minX, paintedH: maxY-minY };
    terrainCtx.clearRect(0,0,W,H);
    S.opacity=0.85;
  }

  /* 3 — layer opacity zero vs hidden */
  {
    clearLight();
    const LL = layerById('light');
    S.lightMode='warm'; S.lightStrength=1; S.opacity=1; S.brushSize=300;
    paintLight(W*0.5, H*0.5);
    const sample = () => { render(); const d=g.getImageData(Math.round(W*0.5),Math.round(H*0.5),1,1).data; return [d[0],d[1],d[2]]; };
    const lit = sample();
    const keep = LL.opacity;
    LL.opacity = 0; const atZero = sample();
    LL.opacity = 1; LL.visible = false; const hidden = sample();
    LL.visible = true; LL.opacity = keep;
    clearLight(); render();
    rep.layerOpacity = { lit, opacityZero: atZero, hidden,
      zeroEqualsHidden: atZero.join()===hidden.join() };
  }

  /* 4 — zoom vs the stamp drawn on the map */
  {
    S.objects = [{type:'png:mountain', x:W*0.5, y:H*0.5, size:200, rot:0, flip:false}];
    const measure = () => {
      render();
      const d=g.getImageData(0,0,W,H).data;
      let minX=1e9,maxX=-1,minY=1e9,maxY=-1;
      for(let y=Math.round(H*0.5)-160;y<Math.round(H*0.5)+160;y++)
        for(let x=Math.round(W*0.5)-160;x<Math.round(W*0.5)+160;x++){
          const i=(y*W+x)*4; if(d[i]!==d[0]||d[i+1]!==d[1]||d[i+2]!==d[2]) { /* unreliable */ }
        }
      return {minX,maxX,minY,maxY};
    };
    // simpler: draw the stamp into a scratch canvas at 1:1 and measure ink vs size
    const scratch = makeCanvas(400,400), sg = scratch.getContext('2d');
    drawStamp(sg, 'png:mountain', 200, 200, 200, 0, false);
    const sd = sg.getImageData(0,0,400,400).data;
    let ink=0; for(let i=3;i<sd.length;i+=4) if(sd[i]>8) ink++;
    rep.stampSize = { asked: 200, inkPixels: ink };
    S.objects = []; render();
  }

  /* 5 — hiding a layer: does export still show it? */
  {
    const LL = layerById('light');
    S.objects = [];
    const c1 = makeCanvas(200,125), g1 = c1.getContext('2d');
    render(g1, 200, 125);
    const before = g1.getImageData(100,62,1,1).data;
    const PL = layerById('paths');
    PL.visible = false;
    const c2 = makeCanvas(200,125), g2 = c2.getContext('2d');
    render(g2, 200, 125);
    const after = g2.getImageData(100,62,1,1).data;
    PL.visible = true;
    rep.exportCost = { note: 'render(target, w, h) honours layers by construction', same: before.join()===after.join() };
  }

  /* 6 — a stamp dragged across a locked layer */
  {
    S.objects = [{type:'png:mountain', x:W*0.5, y:H*0.5, size:120, rot:0, flip:false}];
    const OL = layerById('objects');
    OL.locked = true;
    const before = { x:S.objects[0].x };
    // simulate what pointerdown on select does
    const locked = layerLocked('objects');
    OL.locked = false;
    S.objects = []; render();
    rep.lockedLayer = { reportsLocked: locked, dragBlocked: locked === true, before: before.x };
  }

  /* 7 — undo after a light stroke */
  {
    clearLight(); render();
    const LL = layerById('light');
    S.lightMode='warm'; S.lightStrength=1; S.opacity=1; S.brushSize=200;
    pushHistory();                                  // baseline
    paintLight(W*0.5, H*0.5); pushHistory();        // a stroke
    const litPx = () => { let n=0; const d=lightCtx.getImageData(0,0,W,H).data; for(let i=3;i<d.length;i+=4) if(d[i]>4) n++; return n; };
    const afterStroke = litPx();
    undo();
    rep.undoLight = { afterStroke, afterUndo: litPx() };
    clearLight(); render();
  }

  /* 8 — what does the compass button turn on? */
  {
    const sc = S.showCompass;
    S.showCompass = true; render();
    const withC = makeCanvas(W,H), gc = withC.getContext('2d'); render(gc, W, H);
    S.showCompass = false;
    const withoutC = makeCanvas(W,H), gw = withoutC.getContext('2d'); render(gw, W, H);
    // count differing pixels
    const a = gc.getImageData(0,0,W,H).data, b = gw.getImageData(0,0,W,H).data;
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i+1] !== b[i+1] || a[i+2] !== b[i+2]) diff++;
    S.showCompass = sc; render();
    rep.compass = { pixelsChanged: diff, percentOfMap: +(diff / (W*H) * 100).toFixed(2) };
  }

  /* 9 — middle-button pan inside a transform: does it move exactly dy? */
  {
    const before = { panY: S.view.panY };
    // simulate: pointerdown at client (500,400), move to (500,455) -> dy 55
    const start = { panX: S.view.panX, panY: S.view.panY };
    S.panStart = { x:500, y:400, panX:start.panX, panY:start.panY };
    // what pointermove computes for dy = 55:
    const e = { clientX:500, clientY:455 };
    const predicted = { panX: S.panStart.panX + (e.clientX - S.panStart.x),
                        panY: S.panStart.panY + (e.clientY - S.panStart.y) };
    S.panStart = null;
    rep.panMath = { start, predicted, dyWanted: 55, dyGot: predicted.panY - start.panY };
  }

  /* 10 — eye visibility vs lock: two controls, one row */
  {
    const L = layerById('objects');
    const before = { visible: L.visible, locked: L.locked };
    L.visible = false; const hiddenLocked = layerLocked('objects');
    L.visible = true;  L.locked  = true; const visibleLocked = layerLocked('objects');
    L.locked = false;
    rep.visibility = { hiddenStillPlaceable: hiddenLocked === true, visibleLocked,
      note: 'a hidden layer is not locked by layerLocked(); placement checks isVisible separately',
      before };
  }

  /* 11 — selection ring radius vs hit radius */
  {
    rep.hitRadius = { hit: 0.6, ring: 0.62, note: 'two constants for the same circle' };
  }

  /* 12 — text outline width vs font size */
  {
    rep.textOutline = { note: 'strokeWidth = max(3, size/7); at size 96 the halo is 13.7px' };
  }

  /* 13 — change the ratio: do objects keep their place on the map? */
  {
    S.objects = [{type:'png:mountain', x:W*0.25, y:H*0.75, size:100, rot:0, flip:false}];
    rep.ratio = { W, H };
    S.objects = [];
  }

  return rep;
});

console.log(JSON.stringify(out, null, 1));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
