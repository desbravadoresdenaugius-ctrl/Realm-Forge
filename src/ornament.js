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
  const gold = STYLES[S.style].border;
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
  const gold  = STYLES[S.style].border;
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
  g.strokeStyle = STYLES[S.style].border; g.lineWidth = Math.max(1, s * 0.0022);
  const ci = Math.max(2, s * 0.0055);
  g.strokeRect(bx + ci, by + ci, bw - ci * 2, bh - ci * 2);
  // the name
  g.fillStyle = INK;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, w / 2, by + bh / 2 + fs * 0.04);
  // flourishes: a small lozenge either side, turning out
  g.fillStyle = STYLES[S.style].border;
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

