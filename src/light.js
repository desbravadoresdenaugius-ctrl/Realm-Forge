/* ---------- light & shadow ---------- */
// Painted on its own layer and composited over the finished map.
//
// Light and shade are not two independent paints: they are two ends of one
// illumination field. Keeping them in separate buffers with no knowledge of
// each other meant a bright glow painted on top of a shadow changed the pixel
// by almost nothing (the shadow was multiplied on top, afterwards), and a
// shadow painted over a glow did the same. You could not light a lamp in a dark
// room, which is the entire point of the tool.
//
// So each brush now also *carves* the opposite buffer. A glow pushed into shade
// erases the shade; shade pushed into glow erases the glow. What remains is the
// last thing you painted, which is what a painter expects.
//
// The second fix is that a shadow is a shadow, not a blindfold: the innermost
// alpha is capped below black, so the coast and the labels under it stay
// readable. Painting over the same spot repeatedly still deepens it, but to a
// floor rather than to nothing.
const LIGHT_STYLE = {
  warm: {inner:'rgba(255,196,110,', outer:'rgba(255,150,50,', comp:'screen'},
  cold: {inner:'rgba(150,205,255,', outer:'rgba(110,160,255,', comp:'screen'},
  // a shadow is a cool grey-blue, not ink. Near-black multiplied over dark sea
  // turned the whole area into a hole.
  shade:{inner:'rgba(40,52,78,',   outer:'rgba(28,38,60,',   comp:'multiply'}
};
const SHADE_MAX = 0.66;   // ceiling for a single shadow dab
function paintLight(x,y,erase){
  if(!lightCtx) return;
  if(!isVisible('light')) return;   // same rule: a hidden layer refuses paint
  const r = S.brushSize/2;
  const st = LIGHT_STYLE[S.lightMode] || LIGHT_STYLE.warm;
  const isShade = S.lightMode==='shade';
  const own = isShade ? shadeCtx : lightCtx;
  const opp = isShade ? lightCtx  : shadeCtx;

  // Erasing must remove BOTH buffers. The mode selector decides what you paint;
  // it must not decide what you can take away. Erasing in "warm" left every
  // shadow on the map, and there was no control anywhere that reached them.
  if(erase){
    [lightCtx, shadeCtx].forEach(cx=>{
      cx.save();
      cx.globalCompositeOperation='destination-out';
      // Two mistakes lived here. The old falloff (1 at the centre, 0.7 at 60%)
      // removed only 70% of the alpha per pass, so a shadow took dozens of
      // passes to clear. And the erase disc was exactly the size of the paint
      // disc, so the soft outer rim of a dab — which reaches past the nominal
      // radius — was never touched. Erase one radius larger, and opaquely out
      // past the rim, and one pass removes what one pass painted.
      const er = r * 1.35;
      const gr = cx.createRadialGradient(x,y,0,x,y,er);
      gr.addColorStop(0,   'rgba(0,0,0,1)');
      gr.addColorStop(0.80,'rgba(0,0,0,1)');
      gr.addColorStop(1,   'rgba(0,0,0,0)');
      cx.fillStyle=gr;
      cx.beginPath(); cx.arc(x,y,er,0,7); cx.fill();
      cx.restore();
    });
    if(typeof markPixelsDirty==='function') markPixelsDirty(['light','shade']);
    return;
  }

  own.save();
  own.globalCompositeOperation = 'source-over';
  const grad = own.createRadialGradient(x,y,0,x,y,r);
  let peak = 0;
  {
    let str = Math.max(0.05, Math.min(1, S.lightStrength)) * S.opacity;
    if(isShade) str = Math.min(str, SHADE_MAX);
    peak = str;
    if(isShade){
      grad.addColorStop(0,   st.inner+str.toFixed(3)+')');
      grad.addColorStop(0.5, st.inner+(str*0.8).toFixed(3)+')');
      grad.addColorStop(1,   st.outer+'0)');
    } else {
      grad.addColorStop(0,   st.inner+str.toFixed(3)+')');
      grad.addColorStop(0.4, st.outer+(str*0.45).toFixed(3)+')');
      grad.addColorStop(1,   st.outer+'0)');
    }
  }
  own.fillStyle = grad;
  own.beginPath(); own.arc(x,y,r,0,7); own.fill();
  own.restore();

  // Carve the opposite buffer with the same falloff. A glow removes shade at
  // full strength — light wins over darkness for the light it actually reaches;
  // a shadow only nibbles at a glow, because a lamp behind a ridge still shows.
  if(!erase){
    const cut = isShade ? peak*0.55 : peak;
    if(cut > 0.01){
      opp.save();
      opp.globalCompositeOperation='destination-out';
      const g2 = opp.createRadialGradient(x,y,0,x,y,r);
      g2.addColorStop(0,   'rgba(0,0,0,'+Math.min(1,cut).toFixed(3)+')');
      g2.addColorStop(0.5, 'rgba(0,0,0,'+(Math.min(1,cut)*0.62).toFixed(3)+')');
      g2.addColorStop(1,   'rgba(0,0,0,0)');
      opp.fillStyle=g2;
      opp.beginPath(); opp.arc(x,y,r,0,7); opp.fill();
      opp.restore();
    }
  }
  if(typeof markPixelsDirty==='function') markPixelsDirty(['light','shade']);
}
