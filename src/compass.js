/* RealmForge — compass (E4)
   The compass rose, drawn rather than stamped.

   What was there: a cream disc with two circles, a red lozenge for north and the
   four letters. Measured against the reference, that is a different object — the
   reference's rose is a 32-point star: eight long points (N, NE, E, SE, S, SW, W,
   NW), eight medium, sixteen short, a hatched core, a gold ring, a fleur-de-lis
   above N, and a spray of rhumb lines across the whole chart.

   The rose is drawn from one polygon generator, which is why this is a file and
   not six lines in drawFrame(): each point of each family is the same shape at a
   different length and width, and getting the four cardinal points longer than
   the four ordinal ones is what makes it read as a compass instead of a star.

   Everything scales from `r` so the same code draws a 40 px rose on a 420x260
   plate and a 90 px rose on a full map.
*/

/* The points, as data. `n` = length as a fraction of the rose radius,
   `w` = half-width at the base as a fraction of the radius. The reference's
   proportions, read off the crop: cardinals reach the ring, ordinals about 0.78,
   the intercardinals about 0.55, and the sixteen quarter-points about 0.34. */
const ROSE_POINTS = [
  { n: 1.00, w: 0.083, family: 0 },   // N E S W
  { n: 0.78, w: 0.070, family: 1 },   // NE SE SW NW
  { n: 0.55, w: 0.052, family: 2 },   // NNE ENE ESE ...
  { n: 0.34, w: 0.036, family: 3 },   // the sixteen quarter-points
];

/* One point, pointing up, rotated by `ang`. Half of each point is filled dark and
   half light, which is what gives an engraved rose its faceted look — the same
   trick the reference's gold star uses to look three-dimensional. */
function rosePoint(g, r, n, w, ang, dark, light, edgeCol){
  const tipX = Math.sin(ang) * r * n, tipY = -Math.cos(ang) * r * n;
  const baseX = Math.sin(ang + Math.PI / 2) * r * w;
  const baseY = -Math.cos(ang + Math.PI / 2) * r * w;
  const topX = Math.sin(ang) * r * 0.06, topY = -Math.cos(ang) * r * 0.06;
  // left half
  g.beginPath();
  g.moveTo(topX, topY);
  g.lineTo(tipX, tipY);
  g.lineTo(-baseX + Math.sin(ang) * r * 0.10, -baseY - Math.cos(ang) * r * 0.10);
  g.closePath();
  g.fillStyle = dark; g.fill();
  g.strokeStyle = edgeCol || 'rgba(60,42,16,0.75)'; g.lineWidth = Math.max(0.5, r * 0.012); g.stroke();
  // right half
  g.beginPath();
  g.moveTo(topX, topY);
  g.lineTo(tipX, tipY);
  g.lineTo(baseX + Math.sin(ang) * r * 0.10, baseY - Math.cos(ang) * r * 0.10);
  g.closePath();
  g.fillStyle = light; g.fill();
  g.stroke();
}

/* The rose. `x`,`y` is its centre, `r` its radius in map pixels. */
function drawCompassRose(g, x, y, r, opts){
  opts = opts || {};
  const style = opts.style || 'gold';
  const alpha = (typeof opts.alpha === 'number') ? Math.max(0.08, Math.min(1, opts.alpha)) : 1;
  const pal = style === 'engraved' ? {
    gold: '#6e583b', dark: '#3c2c1b', light: '#9f8762',
    f1Dark: '#4a3824', f1Light: '#aa926c', f2Dark: '#5b4730', f2Light: '#b39d78',
    ink: '#2b1e10', edge: 'rgba(43,30,16,0.82)', disc: 'rgba(182,160,124,0.0)',
    north: '#4a2b1a', coreHatch: 'rgba(48,34,18,0.58)', letter: '#2c1f11', letterHalo: 'rgba(220,198,158,0.38)'
  } : style === 'silver' ? {
    gold: '#a6b6ba', dark: '#54666c', light: '#dce4e6',
    f1Dark: '#63767d', f1Light: '#d0dadc', f2Dark: '#70848b', f2Light: '#c8d2d5',
    ink: '#253136', edge: 'rgba(30,42,46,0.80)', disc: 'rgba(216,228,230,0.12)',
    north: '#9cb0b6', coreHatch: 'rgba(54,70,76,0.55)', letter: '#edf2f3', letterHalo: 'rgba(22,32,36,0.82)'
  } : {
    gold: activeStyle().border || '#c9a86a',
    dark: opts.dark || '#7a561e', light: opts.light || '#efd696',
    f1Dark: '#966e2a', f1Light: '#f6e0a8', f2Dark: '#a88440', f2Light: '#f0dcaa',
    ink: '#3a2a12', edge: 'rgba(60,42,16,0.75)', disc: 'rgba(239,227,194,0.28)',
    north: '#962a1c', coreHatch: 'rgba(120,88,34,0.55)', letter: INK, letterHalo: 'rgba(238,226,196,0.80)'
  };
  const gold = pal.gold;
  const dark = pal.dark;
  const light = pal.light;
  const inkCol = pal.ink;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (opts.rot) g.rotate(opts.rot * Math.PI / 180);

  if (style !== 'engraved') {
    g.beginPath(); g.arc(0, 0, r * 1.02, 0, 7);
    g.fillStyle = pal.disc; g.fill();
  }
  g.strokeStyle = inkCol; g.lineWidth = Math.max(1, r * 0.030);
  g.beginPath(); g.arc(0, 0, r * 1.00, 0, 7); g.stroke();
  g.strokeStyle = gold; g.lineWidth = Math.max(1, r * (style === 'engraved' ? 0.022 : 0.045));
  g.beginPath(); g.arc(0, 0, r * 0.94, 0, 7); g.stroke();
  g.strokeStyle = inkCol; g.lineWidth = Math.max(0.6, r * 0.014);
  g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.stroke();

  if (style === 'engraved') {
    // Engraved compass degree ticks between outer rings
    g.strokeStyle = pal.edge;
    g.lineWidth = Math.max(0.6, r * 0.008);
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI * 2 / 64;
      const inner = i % 4 === 0 ? 0.86 : 0.90;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * inner, Math.sin(a) * r * inner);
      g.lineTo(Math.cos(a) * r * 1.00, Math.sin(a) * r * 1.00);
      g.stroke();
    }
  }

  // Points, shortest first so the long ones sit on top.
  for (let fam = ROSE_POINTS.length - 1; fam >= 0; fam--) {
    const p = ROSE_POINTS[fam];
    const count = fam === 0 ? 4 : fam === 1 ? 4 : fam === 2 ? 8 : 16;
    const offset = fam === 0 ? 0 : fam === 1 ? Math.PI / 4 : fam === 2 ? Math.PI / 8 : Math.PI / 16;
    for (let i = 0; i < count; i++) {
      const ang = offset + i * (Math.PI * 2 / count);
      rosePoint(g, r, p.n, p.w, ang,
                fam === 0 ? dark : (fam === 1 ? pal.f1Dark : pal.f2Dark),
                fam === 0 ? light : (fam === 1 ? pal.f1Light : pal.f2Light),
                pal.edge);
    }
  }

  // North point accent
  g.save();
  g.rotate(0);
  const nr = r * (style === 'engraved' ? 1.18 : 1.04);
  g.beginPath();
  g.moveTo(0, -nr); g.lineTo(r * 0.062, 0); g.lineTo(0, r * 0.06); g.lineTo(-r * 0.062, 0);
  g.closePath();
  g.fillStyle = pal.north; g.fill();
  g.strokeStyle = inkCol; g.lineWidth = Math.max(0.6, r * 0.014); g.stroke();
  g.restore();

  // Hatched core.
  g.beginPath(); g.arc(0, 0, r * 0.20, 0, 7);
  g.fillStyle = light; g.fill();
  g.strokeStyle = inkCol; g.lineWidth = Math.max(0.8, r * 0.022); g.stroke();
  g.strokeStyle = pal.coreHatch; g.lineWidth = Math.max(0.5, r * 0.010);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.045, Math.sin(a) * r * 0.045);
    g.lineTo(Math.cos(a) * r * 0.185, Math.sin(a) * r * 0.185);
    g.stroke();
  }
  g.beginPath(); g.arc(0, 0, r * 0.045, 0, 7); g.fillStyle = gold; g.fill();

  // Fleur-de-lis above north
  if (style !== 'silver') {
    g.save();
    g.translate(0, -r * 1.16);
    g.fillStyle = gold; g.strokeStyle = inkCol; g.lineWidth = Math.max(0.5, r * 0.012);
    const f = r * 0.44;
    g.beginPath();
    g.moveTo(0, -f * 0.95);
    g.quadraticCurveTo(f * 0.30, -f * 0.10, 0, f * 0.15);
    g.quadraticCurveTo(-f * 0.30, -f * 0.10, 0, -f * 0.95);
    g.closePath(); g.fill(); g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * f * 0.10, f * 0.05);
      g.quadraticCurveTo(s * f * 0.55, -f * 0.25, s * f * 0.42, f * 0.30);
      g.quadraticCurveTo(s * f * 0.20, f * 0.30, s * f * 0.10, f * 0.05);
      g.closePath(); g.fill(); g.stroke();
    }
    g.beginPath();
    g.moveTo(-f * 0.22, f * 0.18); g.lineTo(f * 0.22, f * 0.18);
    g.lineTo(0, f * 0.52); g.closePath();
    g.fill(); g.stroke();
    g.restore();
  }

  // Cardinal letters (skipped for giant watermarked engraved compass to keep it pure engraving)
  if (style !== 'engraved') {
    const fsL = Math.max(7, Math.round(r * 0.30));
    g.font = `italic 700 ${fsL}px Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const lr = r * 1.12;
    const put = (ch, lx, ly) => {
      g.lineWidth = Math.max(2, fsL * 0.30);
      g.strokeStyle = pal.letterHalo;
      g.lineJoin = 'round';
      g.strokeText(ch, lx, ly);
      g.fillStyle = pal.letter;
      g.fillText(ch, lx, ly);
    };
    put('N', 0, -lr);
    put('E', lr, 0);
    put('S', 0, lr);
    put('W', -lr, 0);
  }
  g.restore();
}

/* Rhumb lines: the web of straight lines radiating from the rose across the whole
   chart. */
function drawRhumbLines(g, x, y, w, h, count, opts){
  count = count || 32;
  opts = opts || {};
  const style = opts.style || 'gold';
  const alpha = (typeof opts.alpha === 'number') ? opts.alpha : (style === 'engraved' ? 0.14 : style === 'silver' ? 0.10 : 0.22);
  const reach = Math.hypot(w, h);
  g.save();
  g.strokeStyle = style === 'silver' ? `rgba(218,232,236,${alpha})` : ink(alpha);
  g.lineWidth = Math.max(0.7, Math.min(w, h) * (style === 'engraved' ? 0.0010 : 0.0016));
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    const len = reach * (i % 4 === 0 ? 1 : (i % 2 === 0 ? 0.82 : 0.62));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  g.restore();
}
