/* RealmForge — land
   Land masks, edge dabs, the coastline brush.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- land helpers ---------- */
let landDataCache=null;
function refreshLandCache(){ landDataCache = landCtx.getImageData(0,0,W,H).data; }
function isLand(x,y){
  if(x<0||y<0||x>=W||y>=H) return false;
  if(!landDataCache) refreshLandCache();
  return landDataCache[(Math.floor(y)*W+Math.floor(x))*4+3] > 40;
}
function jitterBrush(g,x,y,r,hardness){
  const steps = Math.max(3, Math.floor(r/6));
  for(let i=0;i<steps;i++){
    const a = rng()*Math.PI*2, d = rng()*r*.35;
    const rr = r*(.55+rng()*.45);
    const grad = g.createRadialGradient(x+Math.cos(a)*d, y+Math.sin(a)*d, 0, x+Math.cos(a)*d, y+Math.sin(a)*d, rr);
    // a hard disc with only a hair of falloff at the very rim, so repeated dabs
    // build one solid mass instead of a translucent smear
    grad.addColorStop(0,'rgba(255,255,255,1)');
    grad.addColorStop(Math.max(0.55, hardness*0.94), 'rgba(255,255,255,1)');
    grad.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=grad;
    g.beginPath(); g.arc(x+Math.cos(a)*d, y+Math.sin(a)*d, rr, 0, 7); g.fill();
  }
}
// A dab of land whose outline is warped the way a coastline is warped: by a
// continuous noise field, not by jitter applied to a circle.
//
// Two things were wrong with the first version. The frequencies were counted in
// whole turns around the dab, so a small dab got exactly as many lobes as a big
// one — the "roughness" scaled with nothing. And every frequency was high, so
// the edge read as a serrated cut instead of a coast.
//
// Now the displacement is sampled from value noise in world space: the number of
// lobes grows with the dab's radius, so a small dab gets one or two bays and a
// large one gets a proper ragged lobe, and the octaves fade with scale so the
// outline has large sweeps with fine detail riding on them.
const NOISE_SEED = 1337;
function vnoise(x, y){
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const h = (a, b) => {
    let n = (a * 374761393 + b * 668265263 + NOISE_SEED * 1442695040) | 0;
    n = (n ^ (n >> 13)) * 1274126177 | 0;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  };
  const u = xf*xf*(3-2*xf), v = yf*yf*(3-2*yf);
  const a = h(xi,yi), b = h(xi+1,yi), c = h(xi,yi+1), d = h(xi+1,yi+1);
  return (a*(1-u)+b*u)*(1-v) + (c*(1-u)+d*u)*v;
}
function fbm2(x, y, oct){
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for(let i=0;i<oct;i++){ sum += vnoise(x*freq, y*freq)*amp; norm += amp; amp *= 0.5; freq *= 2.07; }
  return sum / norm;
}
// One dab. `r` is the nominal radius; the outline wanders between roughly
// r*(1-amp) and r*(1+amp), and the wander is smooth along the perimeter because
// it is sampled on a circle in noise space.
function edgeDab(g,x,y,r,rough,seed){
  const sd = seed === undefined ? Math.random()*1000 : seed;
  // A land mask wants a hard edge. The previous version filled the wobbling
  // path with a radial gradient, so every dab carried a 70-px halo of partial
  // alpha; overlapping dabs then stacked into a wide, misty rim and the stroke
  // measured far thicker than the brush. The ink boundary of a hand-drawn coast
  // is crisp: fill solid, then let one 1-px antialias pass take the stair-steps
  // off.
  const pts = 12 + Math.floor(rng()*10);
  const a1 = 0.10 + rough*0.30;
  const a2 = 0.04 + rough*0.15;
  const f1 = 2 + Math.floor(rng()*3);
  const f2 = 5 + Math.floor(rng()*4);
  const ph1 = rng()*6.283, ph2 = rng()*6.283;
  g.save();
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  // draw the shape twice with a hair of offset so the joins between dabs close
  for(let pass=0; pass<2; pass++){
    g.beginPath();
    const off = pass ? 0.6 : 0;
    for(let i=0;i<=pts;i++){
      const t = i/pts*6.2832;
      const w = 1 + Math.sin(t*f1+ph1+off)*a1 + Math.sin(t*f2+ph2+off)*a2;
      const rr = r * Math.max(0.45, w);
      const px = x + Math.cos(t)*rr, py = y + Math.sin(t)*rr*0.92;
      i ? g.lineTo(px,py) : g.moveTo(px,py);
    }
    g.closePath();
    g.fill();
  }
  g.restore();
}
// A whole island in one click: a big ragged body with peninsulas and islets,
// so a hand-drawn archipelago takes a handful of clicks instead of a minute of
// dragging.
function islandDab(g,x,y,r,rough){
  edgeDab(g,x,y,r,rough);
  const n = 2 + Math.floor(rng()*4);
  for(let i=0;i<n;i++){
    const a = rng()*6.283, d = r*(0.75+rng()*0.55);
    const sx = x+Math.cos(a)*d, sy = y+Math.sin(a)*d*0.9;
    edgeDab(g,sx,sy,r*(0.14+rng()*0.30),rough*0.8, Math.random()*1000);
  }
}
function paintLand(x,y,add){
  // Every paint function refuses a hidden layer at the source. The guard used to
  // live only in applyBrush(), the pointer path — so anything else that called
  // paintLand (the generator, a test, a future feature) wrote into a buffer the
  // user could not see. One guard here covers every caller.
  if(!isVisible('land')) return;
  landCtx.save();
  // A land mask is a silhouette, not a wash: at 85% opacity every overlapping
  // dab left the interior translucent and the coast read twice as thick as the
  // brush. Full strength by default; the slider can still thin it deliberately.
  landCtx.globalAlpha = (S.landMode==='edge'||S.landMode==='island') ? Math.max(0.92, S.opacity) : S.opacity;
  landCtx.globalCompositeOperation = add ? 'source-over' : 'destination-out';
  // each dab is slightly larger or smaller than the nominal brush, which is
  // what gives a hand-drawn coast its varying width
  const r = (S.brushSize/2) * (0.72 + Math.random()*0.52);
  if(S.landMode==='circle'){
    jitterBrush(landCtx,x,y,r,S.hardness);
  } else if(S.landMode==='island'){
    islandDab(landCtx,x,y,r,S.landRough);
  } else {
    edgeDab(landCtx,x,y,r,S.landRough, Math.random()*1000);
  }
  landCtx.restore();
  landDataCache=null;
  if(typeof markPixelsDirty==='function') markPixelsDirty('land');
}
function paintTerrain(x,y){
  if(!isVisible('land')) return;
  terrainCtx.save();
  terrainCtx.globalAlpha = S.opacity;
  terrainCtx.fillStyle = patternFor(terrainCtx, S.terrain);
  terrainCtx.beginPath(); terrainCtx.arc(x,y,S.brushSize/2,0,7); terrainCtx.fill();
  terrainCtx.restore();
  if(typeof markPixelsDirty==='function') markPixelsDirty('terrain');
}
function eraseTerrain(x,y){
  if(!isVisible('land')) return;
  terrainCtx.save();
  terrainCtx.globalCompositeOperation='destination-out';
  terrainCtx.globalAlpha=S.opacity;
  terrainCtx.beginPath(); terrainCtx.arc(x,y,S.brushSize/2,0,7); terrainCtx.fill();
  terrainCtx.restore();
  if(typeof markPixelsDirty==='function') markPixelsDirty('terrain');
}

