/* RealmForge — ornament (E4)
   The paper margin and the frame that a chart sits in.

   Why this file exists: measured against the reference, the single largest
   structural difference was not in the map at all. The reference keeps ~32 px of
   bare paper between the edge of the image and the chart — luminance 146 rising
   to 180, colour rgb(214,176,117) — and then a dark rule at 34 px. The generated
   map had NO margin: the first 8 px were near-black (luminance 1-75) and the
   water started immediately. Side by side, that reads as a screenshot of a map
   versus a sheet of paper with a map on it, and no amount of terrain detail
   closes that gap.

   So the frame is drawn as a band of paper, in map space, before the map itself.
   Everything the map draws is then clipped to the window inside it, which is why
   the sea cannot leak onto the margin.

   The ornament is drawn procedurally — this project has no painted assets and
   will not acquire any — but it is drawn in the same visual language as the
   reference: a gold rule, a corner block, and a cartouche for the name. The
   corner is a stylised scroll rather than the reference's engraved gryphon;
   that is a limit of the medium, stated plainly rather than hidden behind a
   texture that pretends to be a painting.
*/

// All four in map pixels, at the map's own scale. The reference is 1408 wide and
// keeps 32 px; the ratios are what matter, so they are given as fractions of the
// short side and multiplied by the current map size at draw time.
const FRAME = {
  paper: 0.038,     // width of the bare paper band, as a fraction of the short side
  rule:  0.0055,    // the dark rule just inside it
  gold:  0.010,     // the gold line inside the rule
  corner: 0.092,    // size of the corner block (reference: ~14% of the height)
};

/* The four values above, resolved for the current W/H. Every caller uses this so
   a plate at 420x260 and a full map at 1600x1000 get the same proportions. */
function frameMetrics(w, h){
  const spec = (typeof frameSpec === 'function') ? frameSpec() : { band: 0.038, lip: 0.008 };
  const s = Math.min(w, h);
  // `band` is the width of the paper, `lip` the strip of paper between the rule
  // and the chart. Both are fractions of the short side, so a 420x260 plate and a
  // 1600x1000 map get the same proportions. `none` gives zero for both and every
  // reader below copes with that, which is what the cartography checks prove.
  //
  // The rule and the gold line live INSIDE the paper band, not between the paper
  // and the sea. Measured on the first version: band 34 px, rules at its inner
  // edge, so x=0..29 was paper, 31..34 the rule and 36 was already sea — a mat
  // with a line on its lip, and no rule at all in the part the eye reads as paper.
  const band = Math.round(s * (spec.band || 0));
  const lip  = Math.round(s * (spec.lip || 0));
  const rule = Math.max(1, Math.round(s * FRAME.rule));
  const gold = Math.max(1, Math.round(s * FRAME.gold));
  const corner = Math.round(s * FRAME.corner);
  return { paper: band, band, rule, gold, lip, corner, none: band === 0,
           x0: band + lip, y0: band + lip, x1: w - band - lip, y1: h - band - lip };
}

/* The paper band. Drawn first, under everything. Its colour is the reference's
   measured border paper, rgb(214,176,117), but aged: the tile is used as a soft
   multiply so the band is not a flat fill, which is what would give it away as a
   generated edge. */
function drawPaperMargin(g, w, h){
  const m = frameMetrics(w, h);
  const spec = frameSpec();
  if (m.none || !spec.paper) return;
  const [pr, pg, pb] = spec.paper;
  g.save();
  g.fillStyle = `rgb(${pr},${pg},${pb})`;
  g.fillRect(0, 0, w, h);
  // A wash of the same parchment the aged overlay builds, at the frame's own
  // alpha: `ink` and `plate` want much less of it than `gold` does, or a modern
  // frame ends up looking like the old one.
  const tex = (typeof parchmentTexture === 'function') ? parchmentTexture() : null;
  if (tex && spec.paperAlpha > 0){
    g.globalAlpha = spec.paperAlpha;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = g.createPattern(tex, 'repeat');
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  // The edge of the sheet shades inward, as the reference's does: brightest at
  // the very edge, darker just before the rule.
  const vig = Math.max(2, m.band * 2.2);
  const vg = g.createLinearGradient(0, 0, 0, vig);
  vg.addColorStop(0, 'rgba(255,250,235,0.55)');
  vg.addColorStop(1, 'rgba(255,250,235,0)');
  g.fillStyle = vg;
  g.fillRect(0, 0, w, vig);
  g.save(); g.translate(0, h); g.scale(1, -1);
  g.fillStyle = vg; g.fillRect(0, 0, w, vig);
  g.restore();
  g.restore();
}

/* The rules and the corner ornaments, drawn ON TOP of the map's edge so they sit
   crisply against the sea. */
function drawFrameRules(g, w, h){
  const m = frameMetrics(w, h);
  const spec = frameSpec();
  if (m.none || !spec.ruleInk) return;
  const [ir, ig, ib] = spec.ruleInk;
  const ink = `rgba(${ir},${ig},${ib},0.90)`;
  const gold = activeStyle().border;
  g.save();
  if (spec.gold){
    // gold line just outside the rule, then the dark rule, then a fine gold line
    // on the chart side of the lip — the reference's doubled frame.
    g.strokeStyle = gold; g.lineWidth = m.gold;
    g.strokeRect(m.band - m.gold * 2.2, m.band - m.gold * 2.2,
                 w - 2 * (m.band - m.gold * 2.2), h - 2 * (m.band - m.gold * 2.2));
    g.strokeStyle = ink; g.lineWidth = m.rule;
    g.strokeRect(m.band, m.band, w - 2 * m.band, h - 2 * m.band);
    g.strokeStyle = gold; g.lineWidth = Math.max(1, m.gold * 0.7);
    g.strokeRect(m.x0 - m.lip * 0.35, m.y0 - m.lip * 0.35,
                 m.x1 - m.x0 + m.lip * 0.7, m.y1 - m.y0 + m.lip * 0.7);
  } else {
    // ink and plate: one rule, plus a fine second one for the plate mark.
    g.strokeStyle = ink; g.lineWidth = m.rule;
    g.strokeRect(m.band, m.band, w - 2 * m.band, h - 2 * m.band);
    if (spec.hairline){
      g.lineWidth = Math.max(1, m.rule * 0.5);
      g.strokeRect(m.band + m.rule * 2.4, m.band + m.rule * 2.4,
                   w - 2 * (m.band + m.rule * 2.4), h - 2 * (m.band + m.rule * 2.4));
      g.strokeStyle = 'rgba(120,88,40,0.35)'; g.lineWidth = 1;
      g.strokeRect(1.5, 1.5, w - 3, h - 3);
    }
    if (spec.ticks){
      // Four straight corner ticks turning inward: on a printed frame the rule
      // and these are the entire ornament.
      const t = Math.max(6, Math.min(w, h) * 0.030);
      g.lineWidth = Math.max(1.5, m.rule * 1.4);
      for (const [cx, cy, dx, dy] of [[m.band, m.band, 1, 1], [w - m.band, m.band, -1, 1],
                                      [m.band, h - m.band, 1, -1], [w - m.band, h - m.band, -1, -1]]){
        g.beginPath();
        g.moveTo(cx + dx * t, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * t);
        g.stroke();
      }
    }
  }
  g.restore();
}

/* A corner block in the manner of the reference: not a bracket but a spray of
   acanthus. Two mirrored stems leave the corner, each curling into spirals at
   both ends, with filled leaves hanging off them and a dark engraved edge all
   round — the reference's gryphons are too literal to copy at 0.075 of the
   sheet, but their DENSITY of gold and their inked outline is the thing that
   makes the corner read as illumination rather than as a line. */
function drawCorner(g, cx, cy, size, sx, sy){
  const gold  = activeStyle().border;
  const edge  = 'rgba(43,30,14,0.92)';       // the engraver's outline
  const inner = 'rgba(255,238,185,0.50)';    // highlight on the spine
  g.save();
  g.translate(cx, cy); g.scale(sx, sy);       // sx/sy flip the block into its corner
  g.lineCap = 'round'; g.lineJoin = 'round';
  const r = size;

  // A gold wash on the paper behind the block, so the corner sits on warmth
  // rather than on bare parchment.
  g.globalAlpha = 0.14;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(r * 1.30, 0);
  g.quadraticCurveTo(r * 0.40, r * 0.40, 0, r * 1.30); g.closePath();
  g.fillStyle = gold; g.fill();
  g.globalAlpha = 1;

  // The two arms of the corner: they hug the rules and run the length of the
  // block, which is what makes it read as a CORNER and not as a blob. Each arm
  // is stroked dark, then gold, then a fine highlight — the engraved look.
  const arm = (from, ctrl, to) => {
    g.beginPath(); g.moveTo(from[0], from[1]);
    g.quadraticCurveTo(ctrl[0], ctrl[1], to[0], to[1]);
  };
  const strokes = [];
  const paint = (path) => {
    g.strokeStyle = edge;  g.lineWidth = Math.max(2.6, r * 0.21); path(); g.stroke();
    g.strokeStyle = gold;  g.lineWidth = Math.max(1.8, r * 0.130); path(); g.stroke();
    g.strokeStyle = inner; g.lineWidth = Math.max(0.8, r * 0.038); path(); g.stroke();
  };
  // along the top edge, coming in from the right and turning up at the corner
  paint(() => arm([r * 1.34, r * 0.13], [r * 0.34, r * 0.13], [r * 0.13, r * 0.34]));
  // along the left edge
  paint(() => arm([r * 0.13, r * 1.34], [r * 0.13, r * 0.34], [r * 0.34, r * 0.13]));

  // The principal volute, in the corner itself: a big spiral whose tail is the
  // join of the two arms, turning outward.
  const spiral = (x, y, rad, a0, dir, turns) => {
    const path = () => {
      g.beginPath();
      const n = 48;
      for(let i = 0; i <= n; i++){
        const t = i / n, a = a0 + dir * t * Math.PI * 2 * (turns || 1.9);
        const rr = rad * (1 - t * 0.74);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
    };
    g.strokeStyle = edge; g.lineWidth = Math.max(2.2, r * 0.185); path(); g.stroke();
    g.strokeStyle = gold; g.lineWidth = Math.max(1.5, r * 0.115); path(); g.stroke();
  };
  spiral(r * 0.40, r * 0.40, r * 0.24, Math.PI * 0.90,  1, 2.0);
  // two smaller counter-volutes at the far ends of the arms
  spiral(r * 1.10, r * 0.17, r * 0.12, Math.PI * 1.05, -1, 1.7);
  spiral(r * 0.17, r * 1.10, r * 0.12, Math.PI * 0.05,  1, 1.7);

  // Leaves hanging off the arms, filled and outlined — acanthus, not geometry.
  const leaf = (x, y, len, ang, wid) => {
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    const nx = Math.cos(ang - Math.PI / 2) * wid, ny = Math.sin(ang - Math.PI / 2) * wid;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + nx - Math.cos(ang) * len * 0.18, y + ny - Math.sin(ang) * len * 0.18, ex, ey);
    g.quadraticCurveTo(x - nx - Math.cos(ang) * len * 0.18, y - ny - Math.sin(ang) * len * 0.18, x, y);
    g.closePath();
    g.fillStyle = gold; g.fill();
    g.strokeStyle = edge; g.lineWidth = Math.max(1.0, r * 0.060); g.stroke();
  };
  // off the top arm, curving into the map
  leaf(r * 0.92, r * 0.16, r * 0.36, Math.PI * 0.24, r * 0.075);
  leaf(r * 0.66, r * 0.155, r * 0.27, Math.PI * 0.12, r * 0.060);
  // off the left arm
  leaf(r * 0.16, r * 0.92, r * 0.36, Math.PI * 0.76, r * 0.075);
  leaf(r * 0.155, r * 0.66, r * 0.27, Math.PI * 0.88, r * 0.060);
  // and one springing from the heart of the volute
  
  // The hollow of the corner carries a small medallion — a gilt disc ringed
  // with dark. The reference fills this space with a gryphon; at this size a
  // disc is honest, and it gives the corner the weight that a thin line cannot.
  const mx = r * 0.42, my = r * 0.42, mr = r * 0.200;
  g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2);
  g.fillStyle = 'rgba(120,88,30,0.85)'; g.fill();
  g.beginPath(); g.arc(mx, my, mr * 0.80, 0, Math.PI * 2);
  g.fillStyle = gold; g.fill();
  g.beginPath(); g.arc(mx, my, mr * 0.34, 0, Math.PI * 2);
  g.fillStyle = 'rgba(96,66,20,0.9)'; g.fill();
  g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2);
  g.strokeStyle = edge; g.lineWidth = Math.max(1.1, r * 0.065); g.stroke();
  // rays, like a small star, turning the disc into an ornament
  g.strokeStyle = 'rgba(70,48,14,0.75)'; g.lineWidth = Math.max(0.8, r * 0.030);
  for(let i = 0; i < 12; i++){
    const a = i * Math.PI / 6;
    g.beginPath();
    g.moveTo(mx + Math.cos(a) * mr * 0.42, my + Math.sin(a) * mr * 0.42);
    g.lineTo(mx + Math.cos(a) * mr * 0.74, my + Math.sin(a) * mr * 0.74);
    g.stroke();
  }

  // A gilt bead where the arms meet, the point the eye lands on.
  g.beginPath(); g.arc(r * 0.20, r * 0.20, Math.max(1.6, r * 0.075), 0, Math.PI * 2);
  g.fillStyle = gold; g.fill();
  g.strokeStyle = edge; g.lineWidth = Math.max(1.0, r * 0.055); g.stroke();

  g.restore();
}

/* The cartouche: an oblong of paper holding the map's name, with a doubled gold
   rule and small flourishes left and right — the reference's title plate is the
   same idea at the top of the sheet. */
function drawCartouche(g, w, h, title){
  const m = frameMetrics(w, h);
  const s = Math.min(w, h);
  g.save();
  const fs = Math.max(9, Math.round(s * 0.036));
  g.font = `700 ${fs}px Georgia, serif`;
  const tw = g.measureText(title).width;
  const padX = fs * 1.15, padY = fs * 0.62;
  const bw = tw + padX * 2, bh = fs + padY * 2;
  const bx = w / 2 - bw / 2;
  const by = m.y1 - bh - Math.round(s * 0.020);
  // paper plate
  g.fillStyle = 'rgba(239,227,194,0.96)';
  g.strokeStyle = 'rgba(43,30,14,0.85)'; g.lineWidth = Math.max(1.5, s * 0.004);
  g.fillRect(bx, by, bw, bh); g.strokeRect(bx, by, bw, bh);
  g.strokeStyle = activeStyle().border; g.lineWidth = Math.max(1, s * 0.0022);
  const ci = Math.max(2, s * 0.0055);
  g.strokeRect(bx + ci, by + ci, bw - ci * 2, bh - ci * 2);
  // the name
  g.fillStyle = INK;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, w / 2, by + bh / 2 + fs * 0.04);
  // flourishes: a small lozenge either side, turning out
  g.fillStyle = activeStyle().border;
  const fy = by + bh / 2, fr = Math.max(2, s * 0.006);
  for (const dir of [-1, 1]){
    const fx = dir < 0 ? bx - fr * 2.4 : bx + bw + fr * 2.4;
    g.beginPath();
    g.moveTo(fx, fy - fr); g.lineTo(fx + fr, fy); g.lineTo(fx, fy + fr); g.lineTo(fx - fr, fy);
    g.closePath(); g.fill();
  }
  g.restore();
}

/* Cartographic scale bar (P3): a graduated alternating ink/parchment rule placed
   inside the lower-left sheet margin so it never collides with the bottom-centre
   cartouche or the frame rules. Picks a clean rounded span (~18% of map width)
   from the user's configured full-map width and unit. */
function drawScaleBar(g, w, h){
  const m = frameMetrics(w, h);
  const s = Math.min(w, h);
  const mapSpan = Math.max(10, Number(S.scaleWidth) || 1000);
  const unitKey = S.scaleUnit || 'mi';
  const unitLabel = (typeof t === 'function')
    ? t('scale.unit.' + unitKey)
    : (unitKey === 'km' ? 'km' : unitKey === 'leagues' ? 'leagues' : 'mi');

  // Target ~18% of the inner chart width, snapped to a clean cartographic step.
  const chartW = Math.max(100, m.x1 - m.x0);
  const rawUnits = mapSpan * 0.18;
  const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawUnits))));
  const norm = rawUnits / pow10;
  const nice = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  const barUnits = Math.max(2, nice * pow10);
  const barW = Math.max(48, Math.min(chartW * 0.28, (barUnits / mapSpan) * chartW));

  const fs = Math.max(8, Math.round(s * 0.017));
  const barH = Math.max(4, Math.round(s * 0.0085));
  const padX = Math.round(fs * 0.85);
  const padY = Math.round(fs * 0.55);
  const boxW = barW + padX * 2;
  const boxH = barH + fs * 1.45 + padY * 2;
  const bx = m.x0 + Math.round(s * 0.022);
  const by = m.y1 - boxH - Math.round(s * 0.020);
  const x0 = bx + padX;
  const y0 = by + padY + fs * 1.15;

  g.save();
  // subtle parchment backing plate matching the cartouche
  g.fillStyle = 'rgba(239,227,194,0.92)';
  g.strokeStyle = 'rgba(43,30,14,0.75)';
  g.lineWidth = Math.max(1, s * 0.0022);
  g.fillRect(bx, by, boxW, boxH);
  g.strokeRect(bx, by, boxW, boxH);

  // four alternating segments (0, 25%, 50%, 75%, 100%)
  const segs = 4, segW = barW / segs;
  for(let i = 0; i < segs; i++){
    g.fillStyle = (i % 2 === 0) ? INK : 'rgba(239,227,194,0.98)';
    g.fillRect(x0 + i * segW, y0, segW, barH);
  }
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, s * 0.0018);
  g.strokeRect(x0, y0, barW, barH);
  for(let i = 1; i < segs; i++){
    const tx = x0 + i * segW;
    g.beginPath(); g.moveTo(tx, y0 - barH * 0.35); g.lineTo(tx, y0 + barH); g.stroke();
  }

  // labels: 0, midpoint, and full span + unit
  g.fillStyle = INK;
  g.font = `700 ${fs}px Georgia, serif`;
  g.textBaseline = 'bottom';
  const fmt = n => (typeof fmtNum === 'function') ? fmtNum(n) : String(n);
  const ly = y0 - Math.max(2, barH * 0.35);
  g.textAlign = 'left';
  g.fillText('0', x0, ly);
  g.textAlign = 'center';
  g.fillText(fmt(Math.round(barUnits / 2)), x0 + barW / 2, ly);
  g.textAlign = 'right';
  g.fillText(`${fmt(Math.round(barUnits))} ${unitLabel}`, x0 + barW, ly);
  g.restore();
}

/* Scroll banner title plate (Aram-Qaru / Eldoria style): folded parchment ribbon
   with curled rear tails, shaded creases, double ink rule, and spaced serif capitals. */
function drawScrollBanner(g, w, h, title, opts){
  opts = opts || {};
  const m = frameMetrics(w, h);
  const s = Math.min(w, h);
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  const isEngraved = atlas && atlas.id === 'engraved';
  const pos = opts.pos || (atlas && atlas.bannerPos) || 'bottom-right';
  const label = String(title || 'Untitled Realm').toUpperCase();
  g.save();
  const fs = Math.max(11, Math.round(s * (isEngraved ? 0.036 : 0.038)));
  g.font = `700 ${fs}px Cinzel, Georgia, serif`;
  const chars = Array.from(label);
  const track = fs * (isEngraved ? 0.14 : 0.08);
  let tw = 0;
  for(let i = 0; i < chars.length; i++){
    tw += g.measureText(chars[i]).width + (i < chars.length - 1 ? track : 0);
  }
  const bw = Math.max(fs * 5.6, Math.min((m.x1 - m.x0) * 0.44, tw + fs * 1.9));
  const bh = Math.round(fs * 1.62);
  const tailW = Math.round(bh * 0.72);
  const marginX = Math.round(s * 0.038);
  const marginY = Math.round(s * 0.032);
  let cx = w / 2, cy = m.y1 - bh / 2 - marginY;
  if (pos === 'top-left') {
    cx = m.x0 + tailW + bw / 2 + marginX * 0.6;
    cy = m.y0 + bh / 2 + marginY;
  } else if (pos === 'bottom-right') {
    cx = m.x1 - tailW - bw / 2 - marginX * 0.6;
    cy = m.y1 - bh / 2 - marginY - (S.showScale ? Math.round(s * 0.056) : 0);
  }
  const bx = cx - bw / 2, by = cy - bh / 2;

  // Color ramp (warm aged sepia for engraved, ivory-gold parchment for illustrated)
  const faceTop = isEngraved ? '#cbb894' : '#e6d6aa';
  const faceBot = isEngraved ? '#a9936d' : '#c4aa6d';
  const foldDark = isEngraved ? '#6d5c43' : '#7b6334';
  const tailCol = isEngraved ? '#9a8460' : '#a99056';
  const inkCol = isEngraved ? '#261a0e' : '#2a1d0d';

  g.lineJoin = 'round';
  g.lineCap = 'round';

  // Soft drop shadow
  g.save();
  g.shadowColor = 'rgba(20,14,8,0.42)';
  g.shadowBlur = Math.max(6, s * 0.014);
  g.shadowOffsetY = Math.max(3, s * 0.006);

  // Back curled ribbon tails (left & right)
  for (const dir of [-1, 1]) {
    const tx0 = dir < 0 ? bx + bh * 0.14 : bx + bw - bh * 0.14;
    const tx1 = dir < 0 ? bx - tailW : bx + bw + tailW;
    const ty = by + bh * 0.24;
    g.beginPath();
    g.moveTo(tx0, ty);
    g.quadraticCurveTo(tx0 + dir * tailW * 0.55, ty - bh * 0.08, tx1, ty + bh * 0.06);
    g.lineTo(tx1 - dir * tailW * 0.26, ty + bh * 0.44);
    g.lineTo(tx1, ty + bh * 0.80);
    g.quadraticCurveTo(tx0 + dir * tailW * 0.52, ty + bh * 0.90, tx0, ty + bh * 0.72);
    g.closePath();
    g.fillStyle = tailCol;
    g.fill();
    g.strokeStyle = inkCol;
    g.lineWidth = Math.max(1.4, s * 0.0028);
    g.stroke();

    // Inner ribbon fold shadow triangle
    g.beginPath();
    g.moveTo(tx0, by + bh * 0.84);
    g.lineTo(dir < 0 ? bx : bx + bw, by + bh * 0.98);
    g.lineTo(tx0 - dir * bh * 0.18, by + bh * 0.98);
    g.closePath();
    g.fillStyle = foldDark;
    g.fill();
    g.stroke();
  }

  // Main gently arched ribbon body
  const arch = Math.round(bh * 0.11);
  const bodyGrad = g.createLinearGradient(0, by - arch, 0, by + bh + arch);
  bodyGrad.addColorStop(0, faceTop);
  bodyGrad.addColorStop(0.55, faceTop);
  bodyGrad.addColorStop(1, faceBot);

  g.beginPath();
  g.moveTo(bx, by + bh * 0.06);
  g.quadraticCurveTo(cx, by - arch, bx + bw, by + bh * 0.06);
  g.lineTo(bx + bw, by + bh * 0.98);
  g.quadraticCurveTo(cx, by + bh - arch * 1.1, bx, by + bh * 0.98);
  g.closePath();
  g.fillStyle = bodyGrad;
  g.fill();
  g.restore();

  g.strokeStyle = inkCol;
  g.lineWidth = Math.max(1.8, s * 0.0032);
  g.beginPath();
  g.moveTo(bx, by + bh * 0.06);
  g.quadraticCurveTo(cx, by - arch, bx + bw, by + bh * 0.06);
  g.lineTo(bx + bw, by + bh * 0.98);
  g.quadraticCurveTo(cx, by + bh - arch * 1.1, bx, by + bh * 0.98);
  g.closePath();
  g.stroke();

  // Inner double rule
  const inset = Math.max(4, bh * 0.11);
  g.strokeStyle = isEngraved ? 'rgba(42,28,14,0.52)' : 'rgba(66,46,16,0.55)';
  g.lineWidth = Math.max(1, s * 0.0016);
  g.beginPath();
  g.moveTo(bx + inset, by + bh * 0.06 + inset);
  g.quadraticCurveTo(cx, by - arch + inset, bx + bw - inset, by + bh * 0.06 + inset);
  g.lineTo(bx + bw - inset, by + bh * 0.98 - inset);
  g.quadraticCurveTo(cx, by + bh - arch * 1.1 - inset, bx + inset, by + bh * 0.98 - inset);
  g.closePath();
  g.stroke();

  // Spaced serif title following the subtle arch
  g.fillStyle = inkCol;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let curX = cx - tw / 2;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = g.measureText(ch).width;
    const midX = curX + cw / 2;
    const u = (midX - cx) / Math.max(1, bw / 2);
    const dy = u * u * (arch * 0.45) - arch * 0.18;
    if (!isEngraved) {
      g.strokeStyle = 'rgba(255,248,224,0.65)';
      g.lineWidth = Math.max(1.5, fs * 0.08);
      g.strokeText(ch, midX, cy + dy + fs * 0.04);
    }
    g.fillText(ch, midX, cy + dy + fs * 0.04);
    curX += cw + track;
  }
  g.restore();
}

/* Cartographic Legend Box (Aram-Qaru style): double-bordered parchment or slate card
   displaying code-drawn symbols for Capital, City, Port, Fortress, Road and Sea Lane.
   Positioned safely clear of drawScaleBar() in the lower-left margin. */
function drawCartoLegend(g, w, h, opts){
  opts = opts || {};
  const m = frameMetrics(w, h);
  const s = Math.min(w, h);
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  const isDark = atlas && (atlas.id === 'atlas_biomes' || atlas.id === 'continental');
  const isEngraved = atlas && atlas.id === 'engraved';
  const isPt = (typeof getLang === 'function' && getLang() === 'pt');
  const L = (en, pt) => isPt ? pt : en;

  const items = [
    { kind: 'capital',  label: L('Great City', 'Capital') },
    { kind: 'city',     label: L('City / Town', 'Cidade / Vila') },
    { kind: 'port',     label: L('Port', 'Porto') },
    { kind: 'fort',     label: L('Fortress', 'Fortaleza') },
    { kind: 'road',     label: L('Road', 'Estrada') },
    { kind: 'seaLane',  label: L('Sea Lane', 'Rota marítima') }
  ];

  const fsHead = Math.max(11, Math.round(s * 0.024));
  const fs = Math.max(9, Math.round(s * 0.016));
  const padX = Math.round(fs * 1.15);
  const padY = Math.round(fs * 0.9);
  const rowH = Math.round(fs * 1.72);
  const boxW = Math.round(Math.max(148, s * 0.185));
  const headH = Math.round(fsHead * 1.55);
  const boxH = padY * 2 + headH + items.length * rowH;

  const bx = m.x0 + Math.round(s * 0.022);
  // Reserve room above drawScaleBar() when scale bar is visible
  const scaleReserve = S.showScale ? Math.round(s * 0.088) : Math.round(s * 0.022);
  const by = isEngraved
    ? Math.max(m.y0 + Math.round(s * 0.04), Math.min(m.y1 - boxH - scaleReserve, Math.round(h * 0.44)))
    : Math.max(m.y0 + Math.round(s * 0.04), m.y1 - boxH - scaleReserve);

  const bg = isDark ? 'rgba(30,44,50,0.88)' : (isEngraved ? 'rgba(202,184,150,0.92)' : 'rgba(239,227,194,0.92)');
  const borderOut = isDark ? 'rgba(182,202,208,0.82)' : 'rgba(43,30,14,0.86)';
  const borderIn = isDark ? 'rgba(142,166,174,0.55)' : (isEngraved ? 'rgba(72,52,28,0.62)' : 'rgba(164,132,74,0.72)');
  const textCol = isDark ? '#eff4f4' : '#261a0e';

  g.save();
  g.shadowColor = 'rgba(0,0,0,0.32)';
  g.shadowBlur = Math.max(5, s * 0.01);
  g.shadowOffsetY = 2;
  g.fillStyle = bg;
  g.fillRect(bx, by, boxW, boxH);
  g.restore();

  g.save();
  g.strokeStyle = borderOut;
  g.lineWidth = Math.max(1.8, s * 0.0028);
  g.strokeRect(bx, by, boxW, boxH);
  const ins = Math.max(4, s * 0.0055);
  g.strokeStyle = borderIn;
  g.lineWidth = Math.max(1, s * 0.0014);
  g.strokeRect(bx + ins, by + ins, boxW - ins * 2, boxH - ins * 2);

  // Header
  g.fillStyle = textCol;
  g.font = `700 ${fsHead}px Cinzel, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(L('Legend', 'Legenda'), bx + boxW / 2, by + padY + headH * 0.44);
  g.strokeStyle = borderIn;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(bx + padX, by + padY + headH * 0.88);
  g.lineTo(bx + boxW - padX, by + padY + headH * 0.88);
  g.stroke();

  // Icon + label rows
  const iconX = bx + padX + Math.round(fs * 1.1);
  const textX = bx + padX + Math.round(fs * 2.55);
  g.font = `600 ${fs}px Georgia, serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';

  items.forEach((it, idx) => {
    const ry = by + padY + headH + idx * rowH + rowH * 0.52;
    g.save();
    g.fillStyle = textCol;
    g.strokeStyle = textCol;
    if (it.kind === 'capital') {
      const ro = fs * 0.42, ri = ro * 0.46;
      g.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 6;
        const rr = k % 2 === 0 ? ro : ri;
        k ? g.lineTo(iconX + Math.cos(a) * rr, ry + Math.sin(a) * rr) : g.moveTo(iconX + Math.cos(a) * rr, ry + Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = isDark ? '#f2d98e' : textCol;
      g.fill();
    } else if (it.kind === 'city') {
      g.beginPath();
      g.arc(iconX, ry, fs * 0.23, 0, Math.PI * 2);
      g.fill();
    } else if (it.kind === 'port') {
      const ar = fs * 0.36;
      g.lineWidth = Math.max(1.2, fs * 0.10);
      g.beginPath();
      g.moveTo(iconX, ry - ar); g.lineTo(iconX, ry + ar * 0.75);
      g.moveTo(iconX - ar * 0.58, ry - ar * 0.35); g.lineTo(iconX + ar * 0.58, ry - ar * 0.35);
      g.stroke();
      g.beginPath();
      g.arc(iconX, ry + ar * 0.18, ar * 0.62, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    } else if (it.kind === 'fort') {
      const fs2 = fs * 0.30;
      g.fillRect(iconX - fs2, ry - fs2, fs2 * 2, fs2 * 2);
      g.strokeStyle = isDark ? '#1a262c' : '#efe3c2';
      g.lineWidth = 1;
      g.strokeRect(iconX - fs2 * 0.48, ry - fs2 * 0.48, fs2 * 0.96, fs2 * 0.96);
    } else if (it.kind === 'road') {
      g.lineWidth = Math.max(1.4, fs * 0.12);
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(iconX - fs * 0.85, ry + 1);
      g.quadraticCurveTo(iconX, ry - fs * 0.24, iconX + fs * 0.85, ry + 1);
      g.stroke();
    } else if (it.kind === 'seaLane') {
      g.strokeStyle = isEngraved ? '#f6edd8' : (isDark ? '#cfe4ea' : '#2a6f8f');
      g.lineWidth = Math.max(1.4, fs * 0.12);
      g.setLineDash([2, 4]);
      g.beginPath();
      g.moveTo(iconX - fs * 0.85, ry + 1);
      g.quadraticCurveTo(iconX, ry - fs * 0.24, iconX + fs * 0.85, ry + 1);
      g.stroke();
    }
    g.restore();

    g.fillStyle = textCol;
    g.fillText(it.label, textX, ry + 0.5);
  });
  g.restore();
}

