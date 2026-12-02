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
function rosePoint(g, r, n, w, ang, dark, light){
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
  g.strokeStyle = 'rgba(60,42,16,0.75)'; g.lineWidth = Math.max(0.5, r * 0.012); g.stroke();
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
  const gold = STYLES[S.style].border;
  // Opaque, not translucent. Measured on the first version: 0.4% of the rose's
  // box read as gold against the reference's 15%, because every fill was at 0.85
  // alpha over dark sea — the rose was there and the water ate it. A chart
  // engraves a rose in solid ink on paper; this is the same call.
  const dark = opts.dark || '#7a561e';
  const light = opts.light || '#efd696';
  const ink = '#3a2a12';
  g.save();
  g.translate(x, y);
  // The whole rose turns as one rigid body — points, ring, letters and the
  // fleur-de-lis — which is what S.rot means on a compass: the chart is oriented
  // to a different north, not the decoration rotated under a fixed N.
  if (opts.rot) g.rotate(opts.rot * Math.PI / 180);

  // The gold ring the points sit inside, with a hagched band between two circles.
  // A paper disc under the rose, like the reference's pale ground: the points
  // need something to read against, and on dark water translucent gold does not.
  // A pale disc UNDER the points only — 0.28, not 0.55: measured, the first value
  // turned the rose into a paper medallion that hid the sea and the coast behind
  // it, and on the reference the water still reads between the points. Enough
  // ground for the gold to read, not enough to punch a hole in the chart.
  g.beginPath(); g.arc(0, 0, r * 1.02, 0, 7);
  g.fillStyle = 'rgba(239,227,194,0.28)'; g.fill();
  g.strokeStyle = ink; g.lineWidth = Math.max(1, r * 0.030);
  g.beginPath(); g.arc(0, 0, r * 1.00, 0, 7); g.stroke();
  g.strokeStyle = gold; g.lineWidth = Math.max(1, r * 0.045);
  g.beginPath(); g.arc(0, 0, r * 0.94, 0, 7); g.stroke();
  g.strokeStyle = ink; g.lineWidth = Math.max(0.6, r * 0.014);
  g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.stroke();

  // Points, shortest first so the long ones sit on top.
  for (let fam = ROSE_POINTS.length - 1; fam >= 0; fam--) {
    const p = ROSE_POINTS[fam];
    const count = fam === 0 ? 4 : fam === 1 ? 4 : fam === 2 ? 8 : 16;
    const offset = fam === 0 ? 0 : fam === 1 ? Math.PI / 4 : fam === 2 ? Math.PI / 8 : Math.PI / 16;
    for (let i = 0; i < count; i++) {
      const ang = offset + i * (Math.PI * 2 / count);
      rosePoint(g, r, p.n, p.w, ang,
                fam === 0 ? dark : (fam === 1 ? '#966e2a' : '#a88440'),
                fam === 0 ? light : (fam === 1 ? '#f6e0a8' : '#f0dcaa'));
    }
  }

  // North point in the reference's red, over the rest.
  g.save();
  g.rotate(0);
  const nr = r * 1.04;
  g.beginPath();
  g.moveTo(0, -nr); g.lineTo(r * 0.062, 0); g.lineTo(0, r * 0.06); g.lineTo(-r * 0.062, 0);
  g.closePath();
  g.fillStyle = '#962a1c'; g.fill();
  g.strokeStyle = ink; g.lineWidth = Math.max(0.6, r * 0.014); g.stroke();
  g.restore();

  // Hatched core.
  g.beginPath(); g.arc(0, 0, r * 0.20, 0, 7);
  g.fillStyle = light; g.fill();
  g.strokeStyle = ink; g.lineWidth = Math.max(0.8, r * 0.022); g.stroke();
  g.strokeStyle = 'rgba(120,88,34,0.55)'; g.lineWidth = Math.max(0.5, r * 0.010);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.045, Math.sin(a) * r * 0.045);
    g.lineTo(Math.cos(a) * r * 0.185, Math.sin(a) * r * 0.185);
    g.stroke();
  }
  g.beginPath(); g.arc(0, 0, r * 0.045, 0, 7); g.fillStyle = gold; g.fill();

  // Fleur-de-lis above north — the reference has one, and it is what makes the
  // rose read as a cartographic instrument rather than a decoration.
  g.save();
  g.translate(0, -r * 1.16);
  g.fillStyle = gold; g.strokeStyle = ink; g.lineWidth = Math.max(0.5, r * 0.012);
  const f = r * 0.46;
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

  // The four letters, in the reference's italic serif, just outside the ring.
  // At 1.30 r they floated a finger's width away from the compass and read as
  // stray marks on the map rather than as part of the rose; the reference has
  // them touching the ring, so they move in to 1.12 r and carry a thin paper
  // halo, which is what lets them stay legible over dark land.
  const fsL = Math.max(7, Math.round(r * 0.30));
  g.font = `italic 700 ${fsL}px Georgia, serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const lr = r * 1.12;
  const put = (ch, x, y) => {
    g.lineWidth = Math.max(2, fsL * 0.30);
    g.strokeStyle = 'rgba(238,226,196,0.80)';
    g.lineJoin = 'round';
    g.strokeText(ch, x, y);
    g.fillStyle = INK;
    g.fillText(ch, x, y);
  };
  put('N', 0, -lr);
  put('E', lr, 0);
  put('S', 0, lr);
  put('W', -lr, 0);
  g.restore();
}

/* Rhumb lines: the web of straight lines radiating from the rose across the whole
   chart. The reference draws 32 of them faint; on our maps they sit under the
   land and stamps, at low alpha, so they read as engraving rather than clutter. */
function drawRhumbLines(g, x, y, w, h, count){
  count = count || 32;
  const reach = Math.hypot(w, h);
  g.save();
  g.strokeStyle = ink(0.22);
  g.lineWidth = Math.max(0.8, Math.min(w, h) * 0.0016);
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    // The reference's lines stop short of full length on the minor points, which
    // is what keeps the web from looking like a grid.
    const len = reach * (i % 4 === 0 ? 1 : (i % 2 === 0 ? 0.82 : 0.62));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  g.restore();
}
