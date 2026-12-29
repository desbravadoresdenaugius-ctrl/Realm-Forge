/* RealmForge — ui
   Panel tabs, tool sections, stroke controls, pixel editor, panel builders.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- UI wiring ---------- */
/* State for the object list. Declared here, at the top, and not next to the
   functions that use it: `updateStatus()` and `paneSetTab()` run during boot,
   before the module body has reached the list's section, and `let` is in the
   temporal dead zone until its declaration is evaluated — a function declaration
   hoists, a `let` does not. The symptom was a list that only rebuilt when the
   search box was touched, and an empty-state that never appeared. */
let objListKey = null;
let objFilterKey = '';
function toast(msg){ if(S.silent) return; const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2600); }
function updateStatus(){
  // The object list is a view of S.objects; the status bar is repainted on the
  // same events, so it is the one place that always knows the set changed.
  if(typeof syncObjectList==='function' && document.getElementById('objectList')) syncObjectList();
  const paneName = document.getElementById('paneToolName');
  document.getElementById('statusTool').textContent = (paneName && paneName.textContent.trim()) || S.tool;
  document.getElementById('statusObj').textContent=S.objects.length;
  document.getElementById('statusTxt').textContent=S.texts.length;
  document.getElementById('statusSprites').textContent=Object.keys(spriteImages).length;
}
function bandName(id){
  const b=STAMP_BANDS.find(x=>x.id===id);
  return b ? t('editor.band.'+({stampGround:'ground',stampProps:'props',stampDetail:'detail',stampHeraldry:'heraldry',stampOverlay:'overlay'}[id] || 'props')) : t('editor.band.stamps');
}
function bandHint(id){
  const b=STAMP_BANDS.find(x=>x.id===id);
  return b ? b.hint : '';
}

function syncSelectionUI(){
  const sp=document.getElementById('stampProps'), tp=document.getElementById('textProps'), shp=document.getElementById('shapeProps');
  const hasShape=S.selectedShape!=null&&S.shapes[S.selectedShape];
  if(shp) shp.style.display=hasShape?'block':'none';
  if(hasShape){
    const s=S.shapes[S.selectedShape];
    document.getElementById('lsColor').value=s.color||'#2b2118';
    document.getElementById('lsWidth').value=s.width||3;
    document.getElementById('lsWidthVal').textContent=(s.width||3)+'px';
    document.getElementById('lsStroke').value=s.stroke||'solid';
    document.getElementById('lsFill').value=s.fill||'none';
    document.getElementById('lsFillOpts').style.display=s.fill==='none'?'none':'block';
    if(s.tex) document.getElementById('lsTex').value=s.tex;
    if(s.fillColor) document.getElementById('lsFillColor').value=s.fillColor;
    if(s.fillOp!=null) document.getElementById('lsFillOp').value=Math.round(s.fillOp*100);
    if(s.texScale) document.getElementById('lstexScale').value=s.texScale;
  }
  if(S.selected!=null&&S.objects[S.selected]){
    sp.style.display='block'; tp.style.display='none';
    const o=S.objects[S.selected];
    document.getElementById('stampScale').value=o.size;
    const sv=document.getElementById('stampScaleVal'); if(sv) sv.textContent=Math.round(o.size);
    document.getElementById('stampRot').value=o.rot;
    const nm=document.getElementById('stampName');
    if(nm && document.activeElement!==nm) nm.value = o.name || '';
    const locked = objLocked(o);
    const lk=document.getElementById('stampLock');
    if(lk){ lk.textContent = locked ? 'Unlock' : 'Lock';
            lk.setAttribute('aria-pressed', locked ? 'true' : 'false'); }
    ['stampScale','stampRot','stampName','selBand','flipStamp','delStamp'].forEach(id => {
      const ctrl = document.getElementById(id);
      if(ctrl) ctrl.disabled = locked;
    });
    const row=document.getElementById('selBandRow'), pick=document.getElementById('selBand');
    if(row&&pick){ row.hidden=false; pick.value=bandOf(o); }
  } else {
    const row=document.getElementById('selBandRow'); if(row) row.hidden=true;
  }
  if(S.selected!=null&&S.objects[S.selected]){
    // a selected stamp already has its block open above; nothing more to show
  } else if(S.selectedText!=null){
    tp.style.display='block'; sp.style.display='none';
    // fill the editor from the label that is selected, every time the selection
    // changes — the panel is a view of the object, not a form that keeps state
    const t = S.texts[S.selectedText];
    if (t){
      const et = document.getElementById('editText');
      const es = document.getElementById('editTextSize');
      const ec = document.getElementById('editTextColor');
      if (et) et.value = t.text;
      if (es){ es.value = t.size; document.getElementById('editTextSizeVal').textContent = t.size; }
      if (ec) ec.value = t.color;
    }
  } else { sp.style.display='none'; tp.style.display='none'; }
}

// Living World: one configuration group open at a time, so the eye lands on the
// six knobs that matter instead of scrolling past twenty.
document.querySelectorAll('.lw-acc-head').forEach(h=>{
  h.addEventListener('click',()=>{
    const acc=h.parentElement;
    const wasOpen=acc.classList.contains('open');
    document.querySelectorAll('.lw-acc').forEach(a=>a.classList.remove('open'));
    if(!wasOpen) acc.classList.add('open');
  });
});

/* ---------- the panel shows the active tool, nothing else ---------- */
// Before this, every control for every tool was stacked in one column, so
// choosing "Text" scrolled the stamp catalogue past to reach a font menu. The
// panel now has three tabs: Tool (follows the toolbar), Map (layers) and Scene
// (style and export). Selecting a tool switches to Tool and reveals only its
// own block.
const TOOL_SECTIONS = {
  landAdd:['landAdd','landSub'], landSub:['landAdd','landSub'],
  brush:['brush','erase'], erase:['brush','erase'],
  light:['light','lightErase'], lightErase:['light','lightErase'],
  stamp:['stamp'], text:['text'],
  river:['river','line'], road:['road'], line:['river','line'],
  shape:['shape'], select:['select'],
  // Pan is navigation, not selection. It shared the `select` sections, so the
  // panel for the Pan tool showed "Stamp history" — a list of stamps placed on
  // the map — and a note reading "Select moves what is already on the map".
  // Nothing in that panel had anything to do with moving the view. It now has
  // its own section, and only its own.
  pan:['pan'], grid:['grid']
};
const PaneUI = { tab:'map' };

function paneSetTab(name){
  if(name==='tool'){
    // the tool's options slide out next to the tools drawer — never while it is closed
    const fl = document.getElementById('toolFlyout');
    const tb = document.getElementById('toolbar');
    if(fl && !(tb && tb.classList.contains('collapsed'))) fl.hidden = false;
    return;
  }
  PaneUI.tab = name;
  document.querySelectorAll('.pane-tab').forEach(b=>b.classList.toggle('active', b.dataset.pane===name));
  document.getElementById('pane-map').hidden  = name!=='map';
  const lp = document.getElementById('pane-lore');
  if(lp) lp.hidden = name!=='lore';
  document.getElementById('pane-scene').hidden= name!=='scene';
  // The Map tab holds the object list, and it is built from S.objects — a list
  // that is only correct if it is rebuilt when the tab is opened, because a
  // stamp can be placed from the canvas while another tab is showing.
  if(name==='map' && typeof buildObjectPanel==='function') buildObjectPanel();
  if(name==='lore' && typeof buildLorePanel==='function') buildLorePanel();
  if(typeof renderOverlay==='function') renderOverlay();
}

{
  // "Gavetas": tools slide out on the left, options on the right. Both start
  // closed on a first visit and remember their state afterwards.
  const tTab = document.getElementById('toolsDrawerTab');
  const oTab = document.getElementById('optionsDrawerTab');
  const tb = document.getElementById('toolbar');
  const pn = document.getElementById('panel');
  const KEY = 'rf_drawers_v1';
  let saved = {};
  try{ saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }catch(e){ saved = {}; }
  const save = ()=>{
    try{ localStorage.setItem(KEY, JSON.stringify({
      tools: tb && !tb.classList.contains('collapsed'),
      options: pn && !pn.classList.contains('collapsed')
    })); }catch(e){}
  };
  const refit = ()=>{ if(typeof fitView==='function') setTimeout(()=>{ try{ fitView(); }catch(e){} }, 190); };
  const setDrawer = (panel, tab, open)=>{
    panel.classList.toggle('collapsed', !open);
    tab.setAttribute('aria-expanded', String(open));
    tab.classList.toggle('is-open', open);
    if(!open && panel === tb){
      const fo = document.getElementById('toolFlyout');
      if(fo) fo.hidden = true;
    }
  };
  if(tTab && tb){
    setDrawer(tb, tTab, saved.tools === true);
    tTab.addEventListener('click', ()=>{
      setDrawer(tb, tTab, tb.classList.contains('collapsed'));
      save(); refit();
    });
  }
  if(oTab && pn){
    setDrawer(pn, oTab, saved.options === true);
    oTab.addEventListener('click', ()=>{
      setDrawer(pn, oTab, pn.classList.contains('collapsed'));
      save(); refit();
    });
  }
}

function paneFollowTool(tool){
  // a manual tab choice wins until the tool changes
  if(PaneUI.tab!=='tool') paneSetTab('tool');
  const want = TOOL_SECTIONS[tool] || [tool] || [];
  document.querySelectorAll('#pane-tool .tsec').forEach(sec=>{
    const keys = (sec.dataset.for||'').split(' ');
    sec.classList.toggle('on', keys.some(k=>want.includes(k)));
  });
  const names = {select:'Select',pan:'Pan',landAdd:'Land +',landSub:'Land −',brush:'Terrain brush',
    erase:'Erase terrain',stamp:'Stamps',text:'Text label',river:'River',road:'Road',line:'Line',
    shape:'Shape',light:'Light & shadow',grid:'Grid'};
  const el = document.getElementById('paneToolName');
  if(el) el.textContent = names[tool] || 'Tool';
  // the hint line in the canvas already explains the interaction; mirror it here
  const hb = document.getElementById('hintBox');
  const ph = document.getElementById('paneToolHint');
  if(ph && hb) ph.textContent = hb.textContent.replace(/^[^:]*:\s*/,'').trim();
}

document.querySelectorAll('.pane-tab').forEach(b=>b.addEventListener('click',()=>paneSetTab(b.dataset.pane)));
// "Stamp options" and "Shape options" sit in the Select tool and promise the
// options of the thing you have selected. Both used to call setTool(), and
// setTool() clears the selection — so clicking the button cleared S.selected,
// syncSelectionUI() then hid the very panel the button was meant to reveal, and
// the panel that had been open before the click was closed. The button now keeps
// the selection and opens the options in place.
['selEditStamp','selEditShape'].forEach(id=>{
  const b=document.getElementById(id);
  if(!b) return;
  b.addEventListener('click',()=>{
    const wantShape = id==='selEditShape';
    // The options live inside the tool's own section, which is display:none while
    // Select is active — so revealing them means moving to that tool. setTool()
    // cannot do it: it clears the selection, which is the thing the options are
    // about. This keeps whatever is selected and switches the panel only.
    if(wantShape && S.selectedShape==null){ toast(t('toast.k.select_shape_first')); return; }
    if(!wantShape && (S.selected==null || !S.objects[S.selected])){ toast(t('toast.k.select_stamp_first')); return; }
    openToolOptions(wantShape?'shape':'stamp');
  });
});

// The brush size slider was a single control used by five tools, so choosing a
// 40 px brush for terrain also shrank the land brush and the light brush. Each
// fine-tuning tool now has its own slider; all of them write S.brushSize and
// mirror each other, but the value you pick per tool is remembered.
const sizeMirrors = ['brushSize','brushSize2','brushSize3'];
sizeMirrors.forEach(id=>{
  const el = document.getElementById(id);
  if(!el) return;
  el.addEventListener('input',()=>{
    S.brushSize = +el.value;
    sizeMirrors.forEach(other=>{
      const o = document.getElementById(other);
      if(o && o!==el) o.value = el.value;
    });
    ['sizeVal','size2Val','size3Val'].forEach(v=>{ const n=document.getElementById(v); if(n) n.textContent=el.value; });
  });
});

// Road class picker: the cards are the control, S.roadClass is the state.
document.querySelectorAll('.road-card').forEach(card=>{
  card.addEventListener('click',()=>{
    S.roadClass = card.dataset.road;
    document.querySelectorAll('.road-card').forEach(c=>c.classList.toggle('active', c===card));
    const cls = ROAD_CLASSES[S.roadClass];
    const w = document.getElementById('roadWidth');
    if(w && cls){ w.value = cls.width; document.getElementById('roadWidthVal').textContent = cls.width; }
  });
});
(function(){
  const w = document.getElementById('roadWidth');
  if(w) w.addEventListener('input',()=>{
    const cls = ROAD_CLASSES[S.roadClass];
    if(cls) cls.width = +w.value;
    document.getElementById('roadWidthVal').textContent = w.value;
  });
})();

// Line and Shape share a stroke, but each tool shows its own copy of the
// controls. Editing either one writes the same three inputs.
(function(){
  const pairs=[['lsStrokeLine','lsStroke'],['lsColorLine','lsColor'],['lsWidthLine','lsWidth']];
  pairs.forEach(([own,shared])=>{
    const a=document.getElementById(own), b=document.getElementById(shared);
    if(!a||!b) return;
    const sync=()=>{ b.value=a.value; b.dispatchEvent(new Event('input',{bubbles:true})); };
    a.addEventListener(a.tagName==='SELECT'?'change':'input',sync);
  });
  const wl=document.getElementById('lsWidthLine'), wv=document.getElementById('lsWidthValLine');
  if(wl&&wv) wl.addEventListener('input',()=>{ wv.textContent=wl.value+'px';
    const shared=document.getElementById('lsWidth'); if(shared) shared.value=wl.value; });
})();

// The depth band for the stamp about to be placed. It lives in the state rather
// than the DOM so a reload keeps it, and the layer panel follows it: choosing
// Overlay here selects the Overlay row over there, which is how a user finds out
// the band is a real layer and not a dropdown that does nothing visible.
(function(){
  const sel=document.getElementById('stampBand'), hint=document.getElementById('bandHint');
  if(!sel) return;
  const sync=()=>{
    const v=STAMP_BAND_IDS.includes(S.stampBand)?S.stampBand:'stampProps';
    sel.value=v;
    if(hint) hint.textContent=bandHint(v);
  };
  // Clicking an entry in the stamp history sets S.stampBand directly; without a
  // named hook the dropdown and its hint line would keep showing the old band,
  // and the panel would contradict the thing that was just clicked.
  window.syncBandHint=sync;
  sel.value=STAMP_BAND_IDS.includes(S.stampBand)?S.stampBand:'stampProps';
  sel.addEventListener('change',e=>{
    S.stampBand=STAMP_BAND_IDS.includes(e.target.value)?e.target.value:'stampProps';
    sync();
    if(S.tool==='stamp'){
      const idx=S.layers.findIndex(l=>l.id===S.stampBand);
      if(idx>=0){ S.activeLayer=idx; buildLayers(); }
    }
  });
  window.syncStampBandUI=sync;
})();

// stamp tool: a size slider for the stamp about to be placed
(function(){
  const r = document.getElementById('stampSizeRange');
  if(!r) return;
  r.addEventListener('input',()=>{
    S.stampSize = +r.value;
    const v = document.getElementById('stampSizeVal'); if(v) v.textContent = r.value;
  });
})();

// Tool switch that keeps the selection. Everything setTool does except the two
// lines that clear it, because these options exist to edit the thing selected.
function openToolOptions(t){
  S.tool=t;
  const wants={stamp:(STAMP_BAND_IDS.includes(S.stampBand)?S.stampBand:'stampProps'),shape:'paths'}[t];
  if(wants){
    const idx=S.layers.findIndex(l=>l.id===wants||l.kind===wants);
    if(idx>=0) S.activeLayer=idx;
  }
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));
  canvas.style.cursor='crosshair';
  syncSelectionUI();
  if(typeof paneFollowTool==='function') paneFollowTool(t);
  if(typeof buildLayers==='function') buildLayers();
  render();
}

function setTool(t, opts){
  S.tool=t;
  S._hoverPt = null; S._hoverGizmo = null;
  if(S.measuring && typeof setMeasureMode==='function') setMeasureMode(false);
  if(t==='stamp' && typeof buildSpriteGrid==='function' && document.querySelector('#spriteGrid img[data-defer-thumb]')){
    requestAnimationFrame(()=>buildSpriteGrid());
  }
  /* Picking a tool normally drops the selection — switching to Land+ with a
     castle "selected" would leave the property panel editing something the tool
     cannot touch. The object list is the exception: choosing a row sets the
     selection AND the Select tool, and dropping the selection on the way would
     undo the click that just happened. */
  if(!(opts && opts.keepSelection)){
    S.selected=null; S.selectedText=null; S.selectedPath=-1; S.selectedShape=null; S.selectedLine=-1; S.selectedMulti=[];
  }
  S.marquee=null; syncSelectionUI();
  // Bring the layer this tool paints on to the front of the selection. Without
  // this, opening a map saved with the Labels layer active leaves Land+ and
  // Brush locked out — the tools appear dead for no visible reason.
  const stampBand = STAMP_BAND_IDS.includes(S.stampBand) ? S.stampBand : 'stampProps';
  const wants={landAdd:'land',landSub:'land',brush:'land',erase:'land',stamp:stampBand,text:'labels',river:'water',road:'paths',line:'paths',shape:'paths',light:'light',lightErase:'light'}[t];
  if(wants){
    const idx=S.layers.findIndex(l=>l.kind===wants);
    if(idx>=0 && S.activeLayer!==idx){ S.activeLayer=idx; if(typeof buildLayers==='function') buildLayers(); }
  }
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));
  canvas.style.cursor = t==='pan'?'grab':(t==='select'?'default':'crosshair');
  const hints={select:'<b>Select:</b> drag a box over empty ground to catch every stamp inside it, Shift+click to add one by one, Delete to remove them all. Click empty space to deselect.',landAdd:'<b>Land+:</b> drag to sculpt continents.',landSub:'<b>Land−:</b> drag to carve bays, lakes & rivers.',brush:'<b>Brush:</b> paint terrain textures onto land.',erase:'<b>Erase:</b> remove terrain paint.',stamp:'<b>Stamp:</b> click to place. Drag placed stamps to move, scroll over one to scale.',text:'<b>Text:</b> type in panel, click map to place label.',river:'<b>River:</b> drag to draw a river.',road:'<b>Road:</b> drag to draw a road.',line:'<b>Line:</b> drag to draw a wall, border or ray. Style it in the panel.',shape:'<b>Shape:</b> drag a rough outline, the corners snap as you go. Pick a texture fill in the panel.',pan:'<b>Pan:</b> drag to move the view. Scroll to zoom.',grid:'<b>Grid:</b> pick the cell shape and size in the panel. The grid guides the eye and never exports.',lightErase:'<b>Erase light:</b> drag to remove glow and shade together. Works whatever light type is selected.',light:'<b>Light:</b> drag to paint a glow or a shade. Pick the type in the panel, and use Erase to take it away.'};
  const hbEl=document.getElementById('hintBox');
  hbEl.innerHTML=hints[t]||'';
  /* Three or four keys per tool, in the status bar. Not a second copy of the ?
     sheet: the sheet answers "everything you could do", this answers "what works
     right now", and a tool with nothing specific shows the ones that always do. */
  const keyBar = document.getElementById('statusKeys');
  if(keyBar){
    /* Only what the code actually does. The first draft of this table listed
       Alt+wheel, [ and ] and Shift-to-subtract — none of which exist, because I
       wrote the table from memory of other editors rather than from the file.
       A key strip that teaches a dead key is worse than an empty one: the person
       presses it, nothing happens, and they stop believing the other four. */
    const KEYS = {
      select: [['V','select'],['L','lock'],['F2','rename'],['Del','delete'],['Shift+click','add']],
      stamp:  [['S','stamp'],['Scroll on it','resize'],['Click','place'],['Del','delete']],
      text:   [['T','text'],['Double-click a label','edit it']],
      brush:  [['B','brush'],['E','erase']],
      landAdd:[['L','land']],
      landSub:[['L','land −']],
      erase:  [['E','erase']],
      river:  [['R','river'],['Drag','draw']],
      road:   [['Drag','draw']],
      line:   [['Drag','draw']],
      shape:  [['Drag','outline']],
      pan:    [['H','pan'],['Space','hold'],['Scroll','zoom']],
      light:  [['G','light'],['X','erase']],
      grid:   [['Panel','cell shape and size']],
    };
    const base = [['?','all keys'],['Ctrl+Z','undo']];
    const list = (KEYS[t] || []).concat(base);
    keyBar.innerHTML = list.map(([k, what]) =>
      '<span class="sk"><span class="kbd">' + k + '</span>' + what + '</span>').join('');
    if(typeof translateEditorUi==='function') translateEditorUi(keyBar);
  }
  if(typeof translateEditorUi==='function') translateEditorUi(hbEl);
  hbEl.classList.remove('faded');
  if(typeof syncLandOpts==='function') syncLandOpts();
  if(typeof syncLightModeUI==='function') syncLightModeUI();
  if(typeof syncGridUI==='function') syncGridUI();
  /* paneFollowTool pulls the pane back to Tool, which is right for a tool button
     and wrong when the tool was changed BY the pane: choosing a row in the object
     list sets Select, and the pane the person is looking at would close under
     their hand. `keepSelection` marks that path. */
  if(!(opts && opts.keepSelection) && typeof paneFollowTool==='function') paneFollowTool(t);
  updateStatus();
  if(!(opts && opts.skipRender)) render();
}
document.querySelectorAll('.tool-btn[data-tool]').forEach(b=>b.addEventListener('click',()=>{
  setTool(b.dataset.tool);
  const fl = document.getElementById('toolFlyout');
  if(fl) fl.hidden = false;
}));
const _flyClose = document.getElementById('toolFlyoutClose');
if(_flyClose) _flyClose.addEventListener('click',()=>{ const fl=document.getElementById('toolFlyout'); if(fl) fl.hidden=true; });
document.getElementById('brushSize').addEventListener('input',e=>{S.brushSize=+e.target.value;document.getElementById('sizeVal').textContent=e.target.value});
document.getElementById('brushOpacity').addEventListener('input',e=>{S.opacity=+e.target.value/100;document.getElementById('opVal').textContent=e.target.value});
document.getElementById('brushHard').addEventListener('input',e=>{S.hardness=+e.target.value/100});
document.getElementById('landMode').addEventListener('change',e=>{S.landMode=e.target.value;});
document.getElementById('lightMode').addEventListener('change',e=>{S.lightMode=e.target.value;});
// Paint/Erase for the light layer. Erasing had no control at all: the only way
// to remove a glow or a shadow was the lightErase tool, which was wired into
// the code but never given a button.
function syncLightModeUI(){
  const paint=document.getElementById('lightPaintBtn'), erase=document.getElementById('lightEraseBtn');
  const erasing = S.tool==='lightErase';
  if(paint) paint.classList.toggle('active', !erasing);
  if(erase) erase.classList.toggle('active', erasing);
}
const lpb=document.getElementById('lightPaintBtn'), leb=document.getElementById('lightEraseBtn');
if(lpb) lpb.onclick=()=>{ setTool('light'); syncLightModeUI(); };
if(leb) leb.onclick=()=>{ setTool('lightErase'); syncLightModeUI(); };
document.getElementById('lightStr').addEventListener('input',e=>{S.lightStrength=+e.target.value/100;document.getElementById('lightStrVal').textContent=e.target.value});
document.getElementById('landRough').addEventListener('input',e=>{S.landRough=+e.target.value/100;document.getElementById('roughVal').textContent=e.target.value});
// show the land controls only while a land tool is active
function syncLandOpts(){
  const el=document.getElementById('landOpts');
  if(el) el.style.display=(S.tool==='landAdd'||S.tool==='landSub')?'block':'none';
  const lo=document.getElementById('lightOpts');
  if(lo) lo.style.display=(S.tool==='light'||S.tool==='lightErase')?'block':'none';
}
document.getElementById('fontSize').addEventListener('input',e=>document.getElementById('fontSizeVal').textContent=e.target.value);
document.getElementById('styleSelect').addEventListener('change',e=>{S.style=e.target.value;S.customPalette=null;paintWater();if(typeof paintShelf==='function')paintShelf();if(typeof buildSpriteGrid==='function')buildSpriteGrid();render();pushHistory()});
const _subSel = document.getElementById('subthemeSelect');
if(_subSel){
  _subSel.value = S.subtheme || '';
  _subSel.addEventListener('change', e=>{
    const v = e.target.value;
    S.subtheme = (v && typeof SUBTHEMES !== 'undefined' && SUBTHEMES[v]) ? v : null;
    S.customPalette = null;
    paintWater();
    if(typeof paintShelf==='function') paintShelf();
    if(typeof syncStampScopeToMap==='function') syncStampScopeToMap();
    else if(typeof buildSpriteGrid==='function') buildSpriteGrid();
    render();
    pushHistory();
  });
}
// E4b — frame style is a named model, not a line weight. The old select had three
// values that only changed the stroke; these four change the margin, the paper,
// the rules and the corners together. `S.border` is kept in step because the
// save format and several calls still speak it ('thin' is now 'ink').
function setFrame(id){
  S.frame = id;
  /* S.border used to be set to 'gold' for every frame except 'none', so `ink`
     and `plate` were saved as gold and came back gold. It only has to be
     truthful for the two legacy values it was invented for. */
  S.border = id === 'none' ? 'none' : id === 'ink' ? 'thin' : 'gold';
  render(); pushHistory();
}
function syncFrameUI(){
  const sel = document.getElementById('frameSelect');
  if (sel) sel.value = frameStyle();
  const cb = document.getElementById('showCompass');
  if (cb) cb.checked = S.showCompass;
  const block = document.getElementById('compassBlock');
  if (block) block.hidden = !S.showCompass;
  const C = compassState();
  const sz = document.getElementById('compassSize'), rot = document.getElementById('compassRot');
  if (sz){ sz.value = (C.r * 100).toFixed(1);
           document.getElementById('compassSizeVal').textContent = (C.r * 100).toFixed(1); }
  if (rot){ rot.value = C.rot;
            document.getElementById('compassRotVal').textContent = C.rot; }
  const rh = document.getElementById('compassRhumb');
  if (rh) rh.checked = C.rhumb;
  const fr = document.getElementById('compassFree');
  if (fr) fr.checked = !!C.free;
  const cxs = document.getElementById('compassX'), cys = document.getElementById('compassY');
  if (cxs){ cxs.value = (C.x*100).toFixed(1); document.getElementById('compassXVal').textContent = (C.x*100).toFixed(0); }
  if (cys){ cys.value = (C.y*100).toFixed(1); document.getElementById('compassYVal').textContent = (C.y*100).toFixed(0); }
  const st = document.getElementById('showTitle');
  if (st) st.checked = S.showTitle;
  const ap = document.getElementById('atlasPresetSelect');
  if (ap) ap.value = S.atlasPreset || '';
  const ts = document.getElementById('titleStyleSelect');
  if (ts) ts.value = S.titleStyle || 'box';
  const sl = document.getElementById('showLegend');
  if (sl) sl.checked = !!S.showLegend;
  const sb2 = document.getElementById('showRegionBorders');
  if (sb2) sb2.checked = !!S.showRegionBorders;
  const ag = document.getElementById('agedCheck');
  if (ag) ag.checked = S.aged;
  const ss = document.getElementById('showScale');
  if (ss) ss.checked = !!S.showScale;
  const sb = document.getElementById('scaleBlock');
  if (sb) sb.hidden = !S.showScale;
  const sw = document.getElementById('scaleWidth');
  if (sw) sw.value = Number(S.scaleWidth) || 1000;
  const su = document.getElementById('scaleUnit');
  if (su) su.value = S.scaleUnit || 'mi';
  if (typeof activeStyle === 'function') {
    const stPal = activeStyle();
    const setPal = (id, v) => { const el = document.getElementById(id); if (el && /^#[0-9a-f]{6}$/i.test(v || '')) el.value = v; };
    setPal('palWaterTop', stPal.waterTop);
    setPal('palWaterBot', stPal.waterBot);
    setPal('palWaterDeep', stPal.waterDeep);
    setPal('palBorder', stPal.border);
  }
}
document.getElementById('frameSelect').addEventListener('change',e=>{ setFrame(e.target.value); });
{
  const sz = document.getElementById('compassSize');
  if (sz) sz.addEventListener('input', e=>{
    S.compass = Object.assign(compassState(), { r: +e.target.value / 100 });
    document.getElementById('compassSizeVal').textContent = (+e.target.value).toFixed(1);
    render();
  });
  if (sz) sz.addEventListener('change', ()=>pushHistory());
  const rot = document.getElementById('compassRot');
  if (rot) rot.addEventListener('input', e=>{
    S.compass = Object.assign(compassState(), { rot: +e.target.value });
    document.getElementById('compassRotVal').textContent = e.target.value;
    render();
  });
  if (rot) rot.addEventListener('change', ()=>pushHistory());
  const rh = document.getElementById('compassRhumb');
  if (rh) rh.addEventListener('change', e=>{
    S.compass = Object.assign(compassState(), { rhumb: e.target.checked });
    render(); pushHistory();
  });
  const fr = document.getElementById('compassFree');
  if (fr) fr.addEventListener('change', e=>{
    S.compass = Object.assign(compassState(), { free: e.target.checked });
    syncFrameUI(); render(); pushHistory();
  });
  ['X','Y'].forEach(ax=>{
    const el = document.getElementById('compass'+ax);
    if(!el) return;
    el.addEventListener('input', e=>{
      S.compass = Object.assign(compassState(), ax==='X' ? { x: +e.target.value/100 } : { y: +e.target.value/100 });
      document.getElementById('compass'+ax+'Val').textContent = (+e.target.value).toFixed(0);
      render();
    });
    el.addEventListener('change', ()=>{ syncFrameUI(); pushHistory(); });
  });
  const mv = document.getElementById('compassMove');
  if (mv) mv.addEventListener('click', ()=>{
    S._compassArm = true; mv.classList.add('active');
    toast(t('toast.k.compass_move_armed'));
  });
  const place = document.getElementById('compassPlace');
  if (place) place.addEventListener('click', ()=>{
    S.compass = Object.assign(compassState(), seaSpotForCompass());
    render(); pushHistory(); toast(t('toast.k.compass_moved_to_the_open_sea'));
  });
}
/* Finds the emptiest patch of water for the rose: the map mask is sampled on a
   coarse grid and the point furthest from any land wins, with the frame's own
   window taken into account so the rose cannot be pushed onto the margin. */
function seaSpotForCompass(targetR){
  const m = frameMetrics(W, H);
  const rFrac = (typeof targetR === 'number' && targetR > 0) ? targetR : compassState().r;
  const r = rFrac * W;
  const need = r * 1.42;
  let best = { x: 0.72, y: 0.66 }, bestScore = -1;
  for (let i = 0; i < 320; i++){
    const x = m.x0 + need + Math.random() * Math.max(1, (W - m.x0 - need) - (m.x0 + need));
    const y = m.y0 + need + Math.random() * Math.max(1, (H - m.y0 - need) - (m.y0 + need));
    // water at the centre and at eight points around the ring: the rose needs
    // the whole disc clear, not just its centre
    let water = 0;
    if (!isLand(x, y)) water++;
    for (let k = 0; k < 8; k++){
      const a = k * Math.PI / 4;
      if (!isLand(x + Math.cos(a) * need * 0.7, y + Math.sin(a) * need * 0.7)) water++;
    }
    // Prefer outer-edge open sea so the compass never crowds the map's center.
    const edgeDist = Math.hypot((x / W) - 0.5, (y / H) - 0.5);
    const score = water * 10 + edgeDist * 2.5;
    if (score > bestScore){ bestScore = score; best = { x: x / W, y: y / H }; }
  }
  return best;
}
function syncGridUI(){
  const cb=document.getElementById('showGrid'), btn=document.getElementById('gridToggle');
  if(cb) cb.checked=S.showGrid;
  // The button is lit while the Grid tool is selected, not while the grid is
  // visible: every other tool button means "this is the tool in your hand".
  // Whether the grid is drawn is shown by the checkbox inside its own section.
  if(btn){ btn.classList.toggle('active',S.tool==='grid'); btn.classList.toggle('on',S.showGrid); }
  const note = document.getElementById('gridMapNote');
  if(note) note.textContent = 'Grid: ' + (S.showGrid?'on — ':'off. ') +
    (S.showGrid ? S.gridShape + ', ' + S.gridSize + 'px cells.' : 'Turn it on with the Grid tool in the toolbar.');
}
document.getElementById('showGrid').addEventListener('change',e=>{S.showGrid=e.target.checked;syncGridUI();render()});
document.getElementById('gridShape').addEventListener('change',e=>{S.gridShape=e.target.value;render()});
document.getElementById('gridSize').addEventListener('input',e=>{S.gridSize=+e.target.value;document.getElementById('gridSizeVal').textContent=e.target.value;render()});
// One state, three places that show it: the checkbox, the toolbar button, and
// the map. They were written independently, so the button could sit unlit while
// the compass was drawn. syncCompassUI() is the only writer now.
function syncCompassUI(){
  const cb=document.getElementById('showCompass'), btn=document.getElementById('compassToggle');
  if(cb) cb.checked=S.showCompass;
  if(btn) btn.classList.toggle('active',S.showCompass);
  if(typeof syncFrameUI==='function') syncFrameUI();
}
document.getElementById('showCompass').addEventListener('change',e=>{S.showCompass=e.target.checked;syncCompassUI();render();pushHistory()});
document.getElementById('showTitle').addEventListener('change',e=>{S.showTitle=e.target.checked;render();pushHistory()});
{
  const ap = document.getElementById('atlasPresetSelect');
  if(ap) ap.addEventListener('change', e=>{
    if(typeof applyAtlasPreset === 'function') applyAtlasPreset(e.target.value, { syncDefaults: false });
    else { S.atlasPreset = e.target.value || null; paintWater(); if(typeof paintShelf==='function') paintShelf(); render(); pushHistory(); }
    if(typeof buildSpriteGrid === 'function') buildSpriteGrid();
  });
  const ts = document.getElementById('titleStyleSelect');
  if(ts) ts.addEventListener('change', e=>{ S.titleStyle = e.target.value === 'scroll' ? 'scroll' : 'box'; render(); pushHistory(); });
  const sl = document.getElementById('showLegend');
  if(sl) sl.addEventListener('change', e=>{ S.showLegend = e.target.checked; render(); pushHistory(); });
  const sb = document.getElementById('showRegionBorders');
  if(sb) sb.addEventListener('change', e=>{ S.showRegionBorders = e.target.checked; render(); pushHistory(); });
}
document.getElementById('agedCheck').addEventListener('change',e=>{S.aged=e.target.checked;render();pushHistory()});
{
  const ss = document.getElementById('showScale');
  const sw = document.getElementById('scaleWidth');
  const su = document.getElementById('scaleUnit');
  if(ss) ss.addEventListener('change', e=>{ S.showScale=e.target.checked; syncFrameUI(); render(); pushHistory(); });
  if(sw) sw.addEventListener('input', e=>{ const v=Number(e.target.value); if(v>=10){ S.scaleWidth=v; render(); } });
  if(sw) sw.addEventListener('change', ()=>pushHistory());
  if(su) su.addEventListener('change', e=>{ S.scaleUnit=e.target.value; render(); pushHistory(); });
}
// The toolbar button used to be a bare toggle: it flipped visibility and left the
// Brush selected, so the panel never showed the grid's own options — the tool
// appeared to do nothing. It is a tool now (its options follow it); turning the
// grid on and off is the checkbox in that tool's section, and the map is not
// redrawn by a stray click any more.
document.querySelector('.tool-btn[data-tool="grid"]').addEventListener('click',()=>{
  if(S.tool==='grid'){ S.showGrid=!S.showGrid; }  // second press on the active tool flips it
  setTool('grid');
});
document.getElementById('compassToggle').addEventListener('click',()=>{S.showCompass=!S.showCompass;syncCompassUI();render()});
document.getElementById('mapName').addEventListener('input',()=>render());
document.getElementById('undoBtn').onclick=undo; document.getElementById('redoBtn').onclick=redo;
document.getElementById('zoomInBtn').onclick=()=>setZoom(S.view.scale*1.2);
document.getElementById('zoomOutBtn').onclick=()=>setZoom(S.view.scale*.83);
function setZenMode(on){
  const ed = document.getElementById('editor');
  const active = !!on && ed && !ed.hidden;
  if(active && typeof closeAllTopMenus === 'function') closeAllTopMenus();
  document.body.classList.toggle('zen-mode', active);
  const zb = document.getElementById('zenBtn');
  if(zb){ zb.classList.toggle('active', active); zb.setAttribute('aria-pressed', active ? 'true' : 'false'); }
  const eb = document.getElementById('zenExitBtn');
  if(eb) eb.hidden = !active;
  requestAnimationFrame(()=>{ if(ed && !ed.hidden) fitView(); });
}
function setMeasureMode(on){
  const ed = document.getElementById('editor');
  const active = !!on && ed && !ed.hidden;
  S.measuring = active;
  if(!active){ S.measurePts = []; S.measureLocked = false; }
  else { S.measurePts = S.measurePts || []; S.measureLocked = false; }
  const mb = document.getElementById('measureBtn');
  if(mb){ mb.classList.toggle('active', active); mb.setAttribute('aria-pressed', active ? 'true' : 'false'); }
  const hud = document.getElementById('measureHud');
  if(hud) hud.hidden = !active;
  if(canvas) canvas.style.cursor = active ? 'crosshair' : (S.tool==='pan'?'grab':(S.tool==='select'?'default':'crosshair'));
  if(typeof updateMeasureHud==='function') updateMeasureHud();
  if(typeof renderOverlay==='function') renderOverlay();
}
document.getElementById('fitBtn').onclick=fitView;
{
  const zb = document.getElementById('zenBtn');
  const eb = document.getElementById('zenExitBtn');
  if(zb) zb.onclick = ()=>setZenMode(!document.body.classList.contains('zen-mode'));
  if(eb) eb.onclick = ()=>setZenMode(false);
  const mb = document.getElementById('measureBtn');
  const sm = document.getElementById('scaleMeasureBtn');
  const mc = document.getElementById('measureClearBtn');
  const mx = document.getElementById('measureCloseBtn');
  if(mb) mb.onclick = ()=>setMeasureMode(!S.measuring);
  if(sm) sm.onclick = ()=>setMeasureMode(true);
  if(mc) mc.onclick = ()=>{ S.measurePts=[]; S.measureLocked=false; if(typeof updateMeasureHud==='function') updateMeasureHud(); if(typeof renderOverlay==='function') renderOverlay(); };
  if(mx) mx.onclick = ()=>setMeasureMode(false);
}
document.getElementById('randomBtn').onclick=()=>generateWorld();
document.getElementById('clearBtn').onclick=()=>{ if(confirm(t('dialog.clear_map'))){landCtx.clearRect(0,0,W,H);terrainCtx.clearRect(0,0,W,H);S.objects=[];S.texts=[];S.paths=[];S.lines=[];S.shapes=[];S.lore=[];S.routes=[];S.selectedLore=null;landDataCache=null;lightCtx.clearRect(0,0,W,H);shadeCtx.clearRect(0,0,W,H);if(typeof markPixelsDirty==='function') markPixelsDirty('all');if(typeof buildLorePanel==='function') buildLorePanel();render();pushHistory();toast(t('toast.k.map_cleared'))} };
document.getElementById('backBtn').onclick=()=>{if(typeof closeAllTopMenus==='function') closeAllTopMenus();setMeasureMode(false);setZenMode(false);document.getElementById('editor').hidden=true;document.getElementById('dashboard').style.display='flex'; buildDashboard();};

/* ---- Topbar dropdown menus (.top-menu) ---- */
function _topMenuItems(panel){
  return panel ? [...panel.querySelectorAll('[role="menuitem"]:not([disabled])')] : [];
}
function closeAllTopMenus(opts){
  const menus = [...document.querySelectorAll('#editor .top-menu')];
  let restoreTrigger = null;
  let closed = false;
  menus.forEach(menu => {
    const trig = menu.querySelector('.top-menu-trigger');
    const panel = menu.querySelector('.top-menu-panel');
    if(!panel || panel.hidden) return;
    panel.hidden = true;
    if(trig){
      trig.setAttribute('aria-expanded', 'false');
      if(!restoreTrigger) restoreTrigger = trig;
    }
    closed = true;
  });
  if(closed && opts && opts.restoreFocus && restoreTrigger){
    restoreTrigger.focus();
  }
  return closed;
}
function openTopMenu(menu, opts){
  if(!menu) return;
  const trig = menu.querySelector('.top-menu-trigger');
  const panel = menu.querySelector('.top-menu-panel');
  if(!trig || !panel) return;
  closeAllTopMenus();
  panel.hidden = false;
  trig.setAttribute('aria-expanded', 'true');
  const items = _topMenuItems(panel);
  if(items.length && opts && opts.focusLast) items[items.length - 1].focus();
  else if(items.length && opts && opts.focusFirst) items[0].focus();
}
{
  const menus = [...document.querySelectorAll('#editor .top-menu')];
  menus.forEach(menu => {
    const trig = menu.querySelector('.top-menu-trigger');
    const panel = menu.querySelector('.top-menu-panel');
    if(!trig || !panel) return;
    trig.addEventListener('click', () => {
      if(panel.hidden) openTopMenu(menu);
      else closeAllTopMenus();
    });
    trig.addEventListener('keydown', e => {
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        if(panel.hidden) openTopMenu(menu, { focusFirst: true });
        else closeAllTopMenus({ restoreFocus: true });
      } else if(e.key === 'ArrowDown'){
        e.preventDefault();
        openTopMenu(menu, { focusFirst: true });
      } else if(e.key === 'ArrowUp'){
        e.preventDefault();
        openTopMenu(menu, { focusLast: true });
      }
    });
    panel.addEventListener('keydown', e => {
      const items = _topMenuItems(panel);
      if(!items.length) return;
      const idx = items.indexOf(document.activeElement);
      if(e.key === 'ArrowDown'){
        e.preventDefault();
        items[(idx + 1 + items.length) % items.length].focus();
      } else if(e.key === 'ArrowUp'){
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if(e.key === 'Home'){
        e.preventDefault();
        items[0].focus();
      } else if(e.key === 'End'){
        e.preventDefault();
        items[items.length - 1].focus();
      } else if(e.key === 'Escape'){
        e.preventDefault();
        e.stopPropagation();
        closeAllTopMenus({ restoreFocus: true });
      } else if(e.key === 'Tab'){
        closeAllTopMenus();
      }
    });
    // Capture phase closes menu before the action handler moves focus to modals/canvas.
    panel.addEventListener('click', e => {
      const tgt = e.target;
      if(tgt && typeof tgt.closest === 'function' && tgt.closest('[role="menuitem"]')){
        closeAllTopMenus();
      }
    }, true);
  });
  document.addEventListener('pointerdown', e => {
    const tgt = e.target;
    if(tgt && typeof tgt.closest === 'function' && tgt.closest('#editor .top-menu')) return;
    closeAllTopMenus();
  });
}
// The Scale slider promised a placed stamp's size and delivered nothing visible:
// it wrote S.objects[i].size, but `render()` is the *editor* render and reads the
// canvas at editor zoom — and `input` fires on every pixel of the drag, so each
// event also re-rendered a 1600x1000 composite. Measured, dragging it from 24 to
// 320 left the stamp the size it was. It now redraws on the live canvas and
// commits one history entry when the hand stops.
document.getElementById('stampScale').addEventListener('input',e=>{
  if(S.selected==null) return;
  S.objects[S.selected].size=+e.target.value;
  const v=document.getElementById('stampScaleVal'); if(v) v.textContent=e.target.value;
  render();
});
document.getElementById('stampScale').addEventListener('change',()=>{pushHistory()});
document.getElementById('stampRot').addEventListener('input',e=>{if(S.selected!=null){S.objects[S.selected].rot=+e.target.value;render()}});
// Moving a placed stamp between bands is a real edit, so it goes through
// pushHistory: without it an accidental move would be instantly permanent and
// the only way back would be to undo something else entirely.
document.getElementById('selBand').addEventListener('change',e=>{
  if(S.selected==null) return;
  const o=S.objects[S.selected];
  const to=STAMP_BAND_IDS.includes(e.target.value)?e.target.value:'stampProps';
  if(bandOf(o)===to) return;
  o.band=to;
  render(); pushHistory();
  const idx=S.layers.findIndex(l=>l.id===to);
  if(idx>=0){ S.activeLayer=idx; buildLayers(); }
  toast(t('toast.k.stamp_moved_to', {band: bandName(to)}));
});
document.getElementById('delStamp').onclick=()=>{if(S.selected!=null){S.objects.splice(S.selected,1);S.selected=null;syncSelectionUI();render();pushHistory()}};
document.getElementById('dupStamp').onclick=()=>{if(S.selected!=null){const o=S.objects[S.selected];S.objects.push(newObj({...o,id:undefined,x:o.x+24,y:o.y+24,band:bandOf(o)}));S.selected=S.objects.length-1;syncSelectionUI();render();pushHistory()}};
/* The name is written on blur and on Enter, not on every keystroke: one undo
   step per rename, not one per letter. */
{
  const nm=document.getElementById('stampName');
  if(nm){
    const commit=()=>{
      if(S.selected==null||!S.objects[S.selected]) return;
      const o=S.objects[S.selected];
      const clean=String(nm.value||'').trim().slice(0,60);
      if((o.name||'')===clean) return;
      o.name = clean || undefined;
      render(); pushHistory();
    };
    nm.addEventListener('blur', commit);
    nm.addEventListener('keydown', e=>{
      if(e.key==='Enter'){ e.preventDefault(); nm.blur(); }
      if(e.key==='Escape'){ nm.value = (S.objects[S.selected]||{}).name || ''; nm.blur(); }
      e.stopPropagation();     // L and F2 must not be read as tool shortcuts here
    });
  }
  const lk=document.getElementById('stampLock');
  if(lk) lk.onclick=()=>{
    if(S.selected==null||!S.objects[S.selected]) return;
    const o=S.objects[S.selected];
    o.locked=!o.locked;
    if(o.locked) S.selected=null;
    syncSelectionUI(); render(); pushHistory();
    toast(o.locked ? t('toast.k.locked_stays_put', {name: objName(o)}) : t('toast.k.unlocked_can_move', {name: objName(o)}));
  };
}
document.getElementById('flipStamp').onclick=()=>{if(S.selected!=null){S.objects[S.selected].flip=!S.objects[S.selected].flip;render();pushHistory()}};
document.getElementById('delText').onclick=()=>{if(S.selectedText!=null){S.texts.splice(S.selectedText,1);S.selectedText=null;syncSelectionUI();render();pushHistory()}};
/* Editing a label in place. Every control writes straight into S.texts and
   repaints; history is pushed on `change` (end of the interaction) rather than on
   every keystroke, so one edit is one undo, not forty. */
{
  const live = (fn) => (e) => {
    if (S.selectedText == null || !S.texts[S.selectedText]) return;
    fn(S.texts[S.selectedText], e.target);
    render();
  };
  const et = document.getElementById('editText');
  if (et){
    et.addEventListener('input', live((t, el) => { t.text = el.value || ' '; }));
    et.addEventListener('change', () => pushHistory());
  }
  const es = document.getElementById('editTextSize');
  if (es){
    es.addEventListener('input', live((t, el) => {
      t.size = +el.value;
      document.getElementById('editTextSizeVal').textContent = el.value;
    }));
    es.addEventListener('change', () => pushHistory());
  }
  const ec = document.getElementById('editTextColor');
  if (ec){
    ec.addEventListener('input', live((t, el) => { t.color = el.value; }));
    ec.addEventListener('change', () => pushHistory());
  }
}
/* Double-click a label on the map: select it, open the tool pane and put the
   caret in the text field. This is the gesture people try first, and it did
   nothing before. */
function editLabelAt(p){
  /* Which label is under the point? The handler that calls this fires before the
     pointer machinery has necessarily committed a selection, so the function
     finds the label itself instead of demanding that one is already selected.
     That was the first version's bug: it required `S.selectedText != null`, ran
     before the selection was made, and therefore always returned false — while
     the panel still opened (the sync ran a moment later), so it looked like it
     worked until measured. */
  const hit = (t) => Math.abs(t.x - p.x) <= 160 &&
                      Math.abs(t.y - p.y) <= Math.max(30, t.size * 0.9);
  let idx = -1;
  for (let i = S.texts.length - 1; i >= 0; i--) if (hit(S.texts[i])) { idx = i; break; }
  if (idx < 0) return false;
  S.selectedText = idx; S.selected = null; S.selectedShape = null;
  S.selectedPath = -1; S.selectedLine = -1;
  // The panel follows the TOOL and the tool is still whatever it was; the label
  // editor lives in the text section, so that is the one that has to be shown.
  paneSetTab('tool');
  document.querySelectorAll('#pane-tool .tsec').forEach(sec => {
    const keys = (sec.dataset.for || '').split(' ');
    sec.classList.toggle('on', keys.includes('text'));
  });
  syncSelectionUI();
  render();
  const et = document.getElementById('editText');
  if (et){ et.focus(); et.select(); }
  return true;
}
/* ---------- Line & Shape panel ---------- */
(function(){
  const texSel=document.getElementById('lsTex');
  Object.entries(TERRAINS).forEach(([id,t])=>{ const o=document.createElement('option'); o.value=id; o.textContent=t.name; texSel.appendChild(o); });
  const fillSel=document.getElementById('lsFill'), fillOpts=document.getElementById('lsFillOpts');
  fillSel.addEventListener('change',()=>{ fillOpts.style.display=fillSel.value==='none'?'none':'block'; });
  document.getElementById('lsWidth').addEventListener('input',e=>document.getElementById('lsWidthVal').textContent=e.target.value+'px');
  // live edit of selected shape
  const applyShape=fn=>{ if(S.selectedShape==null||!S.shapes[S.selectedShape]) return; fn(S.shapes[S.selectedShape]); render(); };
  document.getElementById('lsColor').addEventListener('input',e=>applyShape(s=>s.color=e.target.value));
  document.getElementById('lsWidth').addEventListener('input',e=>applyShape(s=>s.width=+e.target.value));
  document.getElementById('lsStroke').addEventListener('change',e=>applyShape(s=>s.stroke=e.target.value));
  document.getElementById('lsFill').addEventListener('change',e=>applyShape(s=>s.fill=e.target.value));
  document.getElementById('lsTex').addEventListener('change',e=>applyShape(s=>s.tex=e.target.value));
  document.getElementById('lsFillColor').addEventListener('input',e=>applyShape(s=>s.fillColor=e.target.value));
  document.getElementById('lsFillOp').addEventListener('input',e=>applyShape(s=>s.fillOp=+e.target.value/100));
  document.getElementById('lstexScale').addEventListener('input',e=>applyShape(s=>s.texScale=+e.target.value));
  document.getElementById('delShape').onclick=()=>{ if(S.selectedShape!=null){ S.shapes.splice(S.selectedShape,1); S.selectedShape=null; syncSelectionUI(); render(); pushHistory(); } };
})();
document.getElementById('addLayerBtn').onclick=()=>{
  // A layer the user adds is a stamp band: it is the only thing in the app that
  // stacks by band. Naming it 'objects' made a second objects layer that the
  // draw pass could never reach.
  S.layerSeq++;
  const L={id:'stampLayer'+S.layerSeq, name:'Stamps: Layer '+S.layerSeq, kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none', band:S.stampBand||'stampProps'};
  S.layers.unshift(L); S.activeLayer=0; buildLayers(); toast(t('toast.k.layer_added')); pushHistory();
};
document.getElementById('delLayerBtn').onclick=()=>{
  const L=activeLayer();
  if(!L) return;
  const core=['water','land','objects','labels','paths'];
  if(core.includes(L.id)){ toast(t('toast.k.built_in_layers_cannot_be_removed')); return }
  if(S.layers.length<=1) return;
  S.layers.splice(S.activeLayer,1); S.activeLayer=0; buildLayers(); render(); pushHistory();
};

function saveProject(){
  const data={name:document.getElementById('mapName').value, snap:snapshot()};
  const payload=JSON.stringify(data);
  try{
    localStorage.setItem('realmforge-save', payload);
    toast(t('toast.k.saved_to_browser'));
  }catch(e){
    // The autosave draft competes for the same quota. An explicit save always
    // wins: drop the draft and retry before telling the user anything failed.
    try{
      localStorage.removeItem(AUTOSAVE_KEY);
      localStorage.setItem('realmforge-save', payload);
      toast(t('toast.k.saved_the_autosave_draft_was_clear'));
    }catch(e2){
      toast(t('toast.k.browser_storage_is_full_export_the'));
    }
  }
}
function loadProject(){
  const raw=localStorage.getItem('realmforge-save');
  if(!raw){toast(t('toast.k.no_map_saved_in_this_browser_yet_u'));return}
  const d=JSON.parse(raw);
  document.getElementById('mapName').value=d.name||'Untitled Realm';
  restore(d.snap); pushHistory(); toast(t('toast.k.loaded_saved_map'));
}
function downloadCanvas(canvas, filename, mimeType, quality){
  const trigger = (href, revoke) => {
    const a = document.createElement('a');
    a.download = filename;
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if(revoke) setTimeout(() => URL.revokeObjectURL(href), 1500);
  };
  if(canvas.toBlob){
    canvas.toBlob(blob => {
      if(blob) trigger(URL.createObjectURL(blob), true);
      else trigger(canvas.toDataURL(mimeType || 'image/png', quality), false);
    }, mimeType || 'image/png', quality);
  } else {
    trigger(canvas.toDataURL(mimeType || 'image/png', quality), false);
  }
}
function exportImage(type, size){
  size = size || +document.getElementById('exportSize').value || 2048;
  const outH = Math.round(size * H / W);
  if(size*outH > 64e6){ toast(t('toast.k.export_size_too_large')); return; }
  const out=makeCanvas(size,outH), g=out.getContext('2d');
  g.imageSmoothingEnabled = true;
  if('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
  render(g,size,outH);
  const filename=(document.getElementById('mapName').value||'realm-map').replace(/\s+/g,'-').toLowerCase()+'-'+size+'px.'+(type==='jpeg'?'jpg':'png');
  downloadCanvas(out, filename, 'image/'+type, .92);
  toast(t('toast.k.exported_size', {size, height: outH, type: type.toUpperCase()}));
}
document.getElementById('statusbarHelp').onclick=()=>showHelp();
document.getElementById('saveBtn').onclick=saveProject;
document.getElementById('loadBtn').onclick=loadProject;
document.getElementById('exportBtn').onclick=()=>exportImage('png');
document.getElementById('exportJpgBtn').onclick=()=>exportImage('jpeg');
document.getElementById('exportJsonBtn').onclick=()=>{
  const blob=new Blob([snapshot()],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='realmforge-project.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
};
{
  const imp = document.getElementById('importJsonInput');
  if(imp) imp.addEventListener('change', e=>{
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      try{
        const raw = String(reader.result || '');
        const parsed = JSON.parse(raw);
        if(!parsed || typeof parsed !== 'object' || typeof parsed.land !== 'string' || typeof parsed.terrain !== 'string' || !Array.isArray(parsed.objects) || !Array.isArray(parsed.texts)){
          toast(t('toast.k.json_invalid'));
          return;
        }
        restore(raw);
        S.selected = null; S.selectedText = null; S.selectedShape = null; S.selectedMulti = [];
        syncSelectionUI();
        if(typeof buildObjectList === 'function') buildObjectList();
        pushHistory();
        toast(t('toast.k.json_loaded'));
      }catch(err){
        toast(t('toast.k.json_invalid'));
      }
    };
    reader.readAsText(file);
  });
}

/* Import Heightmap (P7): sculpts land mask, elevation biomes, coastal shelf & 3D hillshade relief
 * from any grayscale heightmap PNG/JPG (including Living World's Export Heightmap). */
function importHeightmapImage(img, seaOverride){
  if(!img || !img.width || !img.height) return false;
  const NX = 640, NY = Math.round(640 * H / W);
  const srcC = makeCanvas(NX, NY), sg = srcC.getContext('2d', READ_FAST);
  sg.imageSmoothingEnabled = true;
  sg.drawImage(img, 0, 0, NX, NY);
  const raw = sg.getImageData(0, 0, NX, NY).data;
  const flat = new Float32Array(NX * NY);
  let above = 0;
  for(let i = 0; i < flat.length; i++){
    const lum = (0.299 * raw[i*4] + 0.587 * raw[i*4 + 1] + 0.114 * raw[i*4 + 2]) / 255;
    flat[i] = lum;
    if(lum > 0.48) above++;
  }
  let seaLevel = typeof seaOverride === 'number' ? seaOverride : 0.48;
  const frac = above / flat.length;
  if(typeof seaOverride !== 'number' && (frac < 0.03 || frac > 0.97)){
    const sorted = Float32Array.from(flat).sort();
    seaLevel = sorted[Math.floor(sorted.length * 0.45)];
  }
  // Smooth anti-aliased land mask
  const mSmall = makeCanvas(NX, NY), mg = mSmall.getContext('2d');
  const mImg = mg.createImageData(NX, NY);
  const band = 0.010;
  for(let i = 0; i < flat.length; i++){
    const d = flat[i] - seaLevel;
    const a = d <= -band ? 0 : d >= band ? 255 : Math.round((d + band) / (2 * band) * 255);
    mImg.data[i*4] = 255; mImg.data[i*4 + 1] = 255; mImg.data[i*4 + 2] = 255; mImg.data[i*4 + 3] = a;
  }
  mg.putImageData(mImg, 0, 0);
  landCtx.clearRect(0, 0, W, H);
  landCtx.imageSmoothingEnabled = true;
  landCtx.drawImage(mSmall, 0, 0, W, H);
  landDataCache = null; refreshLandCache();

  // Elevation-based terrain tint blended over parchment grass grain
  const tSmall = makeCanvas(NX, NY), tg = tSmall.getContext('2d');
  const tImg = tg.createImageData(NX, NY);
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n>>16)&255, (n>>8)&255, n&255]; };
  const cSand = hexRgb(TERRAINS.sand.base), cGrass = hexRgb(TERRAINS.grass.base),
        cForest = hexRgb(TERRAINS.forest.base), cRock = hexRgb(TERRAINS.rock.base), cSnow = hexRgb(TERRAINS.snow.base);
  const mix = (a, b, k) => [a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k, a[2]+(b[2]-a[2])*k];
  const span = Math.max(0.05, 1 - seaLevel);
  for(let i = 0; i < flat.length; i++){
    const e = Math.max(0, Math.min(1, (flat[i] - seaLevel) / span));
    let rgb;
    if(e < 0.08) rgb = mix(cSand, cGrass, e / 0.08);
    else if(e < 0.36) rgb = mix(cGrass, cForest, (e - 0.08) / 0.28);
    else if(e < 0.68) rgb = mix(cForest, cRock, (e - 0.36) / 0.32);
    else rgb = mix(cRock, cSnow, (e - 0.68) / 0.32);
    tImg.data[i*4] = rgb[0]; tImg.data[i*4 + 1] = rgb[1]; tImg.data[i*4 + 2] = rgb[2]; tImg.data[i*4 + 3] = 255;
  }
  tg.putImageData(tImg, 0, 0);
  terrainCtx.save();
  terrainCtx.clearRect(0, 0, W, H);
  terrainCtx.fillStyle = patternFor(terrainCtx, 'grass');
  terrainCtx.fillRect(0, 0, W, H);
  terrainCtx.globalAlpha = 0.78;
  terrainCtx.imageSmoothingEnabled = true;
  terrainCtx.drawImage(tSmall, 0, 0, W, H);
  terrainCtx.globalAlpha = 1;
  terrainCtx.globalCompositeOperation = 'destination-in';
  terrainCtx.drawImage(landMask, 0, 0);
  terrainCtx.restore();

  LW_WORLD.height = flat; LW_WORLD.heightW = NX; LW_WORLD.heightH = NY;
  LW_WORLD.seaLevel = seaLevel;
  if(typeof markPixelsDirty === 'function') markPixelsDirty('all');
  paintWater();
  if(typeof paintShelf === 'function') paintShelf();
  render();
  pushHistory();
  toast(t('toast.k.heightmap_imported'));
  return true;
}
{
  const ih = document.getElementById('importHeightInput');
  if(ih) ih.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => importHeightmapImage(img);
      img.onerror = () => toast(t('toast.k.heightmap_invalid'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- External Map Image: Tracing Overlay & Land Extraction (FB7) ---------- */
function syncExtMapUI(){
  const box = document.getElementById('extMapControls');
  const r = S.refImage;
  if(box) box.hidden = !(r && r.img);
  if(!r) return;
  const sh = document.getElementById('extMapShow');
  if(sh) sh.checked = !!r.visible;
  const op = document.getElementById('extMapOpacity'), opv = document.getElementById('extMapOpacityVal');
  const pct = Math.round((r.opacity ?? 0.45) * 100);
  if(op) op.value = pct;
  if(opv) opv.textContent = pct;
  const ex = document.getElementById('extMapExport');
  if(ex) ex.checked = !!r.includeExport;
}
function loadExternalMapImage(img){
  if(!img || !img.width || !img.height){ toast(t('toast.k.extmap_invalid')); return false; }
  S.refImage = {
    img,
    visible: true,
    opacity: (Number(document.getElementById('extMapOpacity')?.value) || 45) / 100,
    includeExport: !!document.getElementById('extMapExport')?.checked
  };
  syncExtMapUI();
  render();
  toast(t('toast.k.extmap_loaded'));
  return true;
}
function clearExternalMap(){
  S.refImage = null;
  syncExtMapUI();
  render();
  toast(t('toast.k.extmap_removed'));
}
function extractExternalMapLand(opts){
  const r = S.refImage;
  if(!r || !r.img) return false;
  const o = opts || {};
  const thresh = (typeof o.threshold === 'number' ? o.threshold : (Number(document.getElementById('extMapThresh')?.value) || 50)) / 100;
  const invert = typeof o.invert === 'boolean' ? o.invert : !!document.getElementById('extMapInvert')?.checked;
  const tmp = makeCanvas(W, H), tg = tmp.getContext('2d');
  tg.clearRect(0, 0, W, H);
  const img = r.img;
  const sc = Math.min(W / img.width, H / img.height);
  const dw = img.width * sc, dh = img.height * sc;
  const dx = (W - dw) / 2, dy = (H - dh) / 2;
  tg.drawImage(img, dx, dy, dw, dh);
  const src = tg.getImageData(0, 0, W, H).data;
  const out = landCtx.createImageData(W, H);
  const dst = out.data;
  let landPx = 0;
  for(let i = 0; i < src.length; i += 4){
    const a = src[i + 3];
    if(a < 32) continue;
    const R = src[i], G = src[i + 1], B = src[i + 2];
    const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
    const blueDom = (B - Math.max(R, G)) / 255;
    const isBlueWater = blueDom > 0.08;
    const isLand = invert ? (!isBlueWater && lum < thresh) : (!isBlueWater && lum >= thresh);
    if(isLand){
      dst[i] = 255; dst[i + 1] = 255; dst[i + 2] = 255; dst[i + 3] = 255;
      landPx++;
    }
  }
  landCtx.clearRect(0, 0, W, H);
  landCtx.putImageData(out, 0, 0);
  landDataCache = null;
  if(typeof refreshLandCache === 'function') refreshLandCache();
  if(typeof markPixelsDirty === 'function') markPixelsDirty('land');
  terrainCtx.clearRect(0, 0, W, H);
  terrainCtx.save();
  terrainCtx.fillStyle = (typeof TERRAINS !== 'undefined' && TERRAINS.grass ? TERRAINS.grass.base : '#b3b473');
  terrainCtx.fillRect(0, 0, W, H);
  terrainCtx.globalCompositeOperation = 'destination-in';
  terrainCtx.drawImage(landCtx.canvas, 0, 0);
  terrainCtx.restore();
  if(typeof markPixelsDirty === 'function') markPixelsDirty('terrain');
  if(typeof paintWater === 'function') paintWater();
  if(typeof paintShelf === 'function') paintShelf();
  render();
  pushHistory();
  toast(t('toast.k.extmap_extracted'));
  return landPx;
}
/* ---------- Custom Palette UI (UX1) ---------- */
{
  const map = [['palWaterTop','waterTop'],['palWaterBot','waterBot'],['palWaterDeep','waterDeep'],['palBorder','border']];
  map.forEach(([id, key]) => {
    const el = document.getElementById(id);
    if(!el) return;
    el.addEventListener('input', e => {
      S.customPalette = Object.assign({}, S.customPalette || {}, { [key]: e.target.value });
      if(typeof paintWater === 'function') paintWater();
      render();
    });
    el.addEventListener('change', () => pushHistory());
  });
  const rst = document.getElementById('resetPaletteBtn');
  if(rst) rst.addEventListener('click', () => {
    S.customPalette = null;
    if(typeof paintWater === 'function') paintWater();
    syncFrameUI(); render(); pushHistory();
  });
}
{
  const inp = document.getElementById('importExtMapInput');
  if(inp) inp.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => loadExternalMapImage(img);
      img.onerror = () => toast(t('toast.k.extmap_invalid'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  const sh = document.getElementById('extMapShow');
  if(sh) sh.addEventListener('change', e => { if(S.refImage){ S.refImage.visible = e.target.checked; render(); } });
  const op = document.getElementById('extMapOpacity');
  if(op) op.addEventListener('input', e => {
    document.getElementById('extMapOpacityVal').textContent = e.target.value;
    if(S.refImage){ S.refImage.opacity = +e.target.value / 100; render(); }
  });
  const ex = document.getElementById('extMapExport');
  if(ex) ex.addEventListener('change', e => { if(S.refImage) S.refImage.includeExport = e.target.checked; });
  const th = document.getElementById('extMapThresh');
  if(th) th.addEventListener('input', e => { document.getElementById('extMapThreshVal').textContent = e.target.value; });
  const btnEx = document.getElementById('extMapExtractBtn');
  if(btnEx) btnEx.addEventListener('click', () => extractExternalMapLand());
  const btnCl = document.getElementById('extMapClearBtn');
  if(btnCl) btnCl.addEventListener('click', () => clearExternalMap());
}

/* ---------- Style Presets (Onda 3 part 2) ---------- */
const _HEX6_RE = /^#[0-9a-f]{6}$/i;
function exportStylePreset(opts){
  opts = opts || {};
  const st = typeof activeStyle === 'function' ? activeStyle() : (STYLES[S.style] || STYLES.fantasy);
  const mapNameEl = document.getElementById('mapName');
  const presetName = String(opts.name || (mapNameEl && mapNameEl.value.trim()) || st.name || S.style).trim().slice(0, 64);
  const C = typeof compassState === 'function' ? compassState() : (S.compass || { r: 0.088, rot: 0, rhumb: true });
  const preset = {
    format: 'realmforge-style-preset',
    version: 1,
    name: presetName,
    createdAt: new Date().toISOString(),
    style: S.style,
    palette: {
      waterTop: st.waterTop,
      waterBot: st.waterBot,
      waterDeep: st.waterDeep,
      border: st.border
    },
    frame: typeof frameStyle === 'function' ? frameStyle() : (S.frame || 'none'),
    aged: !!S.aged,
    showCompass: !!S.showCompass,
    compass: { r: Number(C.r) || 0.088, rot: Number(C.rot) || 0, rhumb: C.rhumb !== false },
    showTitle: !!S.showTitle,
    atlasPreset: S.atlasPreset || null,
    titleStyle: S.titleStyle || 'box',
    showLegend: !!S.showLegend,
    showRegionBorders: !!S.showRegionBorders,
    showScale: !!S.showScale,
    scaleWidth: Number(S.scaleWidth) || 1000,
    scaleUnit: S.scaleUnit || 'mi',
    grid: { show: !!S.showGrid, shape: S.gridShape || 'square', size: Number(S.gridSize) || 100 },
    terrainKey: S.terrain
  };
  const json = JSON.stringify(preset, null, 2);
  if(!opts.noDownload){
    const slug = presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'style';
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `realmforge-preset-${slug}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  toast(t('toast.k.preset_exported', { name: preset.name }));
  return json;
}
function importStylePreset(rawOrObj){
  let parsed;
  try {
    parsed = typeof rawOrObj === 'string' ? JSON.parse(rawOrObj) : rawOrObj;
  } catch(e){
    toast(t('toast.k.preset_invalid'));
    return false;
  }
  if(!parsed || typeof parsed !== 'object' || parsed.format !== 'realmforge-style-preset' || typeof parsed.style !== 'string' || !STYLES[parsed.style]){
    toast(t('toast.k.preset_invalid'));
    return false;
  }
  S.style = parsed.style;
  const base = STYLES[S.style];
  if(parsed.palette && typeof parsed.palette === 'object'){
    const p = parsed.palette;
    const ok = ['waterTop','waterBot','waterDeep','border'].every(k => typeof p[k] === 'string' && _HEX6_RE.test(p[k]));
    if(ok){
      const differs = ['waterTop','waterBot','waterDeep','border'].some(k => p[k].toLowerCase() !== base[k].toLowerCase());
      S.customPalette = differs ? { waterTop: p.waterTop, waterBot: p.waterBot, waterDeep: p.waterDeep, border: p.border } : null;
    } else {
      S.customPalette = null;
    }
  } else {
    S.customPalette = null;
  }
  if(typeof parsed.frame === 'string' && typeof FRAME_STYLES !== 'undefined' && FRAME_STYLES[parsed.frame]){
    S.frame = parsed.frame;
    S.border = parsed.frame === 'none' ? 'none' : parsed.frame === 'ink' ? 'thin' : 'gold';
  }
  if(typeof parsed.aged === 'boolean') S.aged = parsed.aged;
  if(typeof parsed.showCompass === 'boolean') S.showCompass = parsed.showCompass;
  if(parsed.compass && typeof parsed.compass === 'object'){
    const C = typeof compassState === 'function' ? compassState() : Object.assign({ x:0.72, y:0.66, r:0.088, rot:0, rhumb:true }, S.compass);
    if(typeof parsed.compass.r === 'number' && isFinite(parsed.compass.r)) C.r = Math.max(0.03, Math.min(0.20, parsed.compass.r));
    if(typeof parsed.compass.rot === 'number' && isFinite(parsed.compass.rot)) C.rot = Math.max(-180, Math.min(180, Math.round(parsed.compass.rot)));
    if(typeof parsed.compass.rhumb === 'boolean') C.rhumb = parsed.compass.rhumb;
    S.compass = C;
  }
  if(typeof parsed.showTitle === 'boolean') S.showTitle = parsed.showTitle;
  if(parsed.atlasPreset === null || (typeof parsed.atlasPreset === 'string' && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[parsed.atlasPreset])){
    S.atlasPreset = parsed.atlasPreset || null;
  }
  if(typeof parsed.titleStyle === 'string' && ['box','scroll'].includes(parsed.titleStyle)) S.titleStyle = parsed.titleStyle;
  if(typeof parsed.showLegend === 'boolean') S.showLegend = parsed.showLegend;
  if(typeof parsed.showRegionBorders === 'boolean') S.showRegionBorders = parsed.showRegionBorders;
  if(typeof parsed.showScale === 'boolean') S.showScale = parsed.showScale;
  if(typeof parsed.scaleWidth === 'number' && isFinite(parsed.scaleWidth) && parsed.scaleWidth >= 10 && parsed.scaleWidth <= 50000) S.scaleWidth = Math.round(parsed.scaleWidth);
  if(typeof parsed.scaleUnit === 'string' && ['mi','km','leagues'].includes(parsed.scaleUnit)) S.scaleUnit = parsed.scaleUnit;
  if(parsed.grid && typeof parsed.grid === 'object'){
    if(typeof parsed.grid.show === 'boolean') S.showGrid = parsed.grid.show;
    if(typeof parsed.grid.shape === 'string' && ['square','hex'].includes(parsed.grid.shape)) S.gridShape = parsed.grid.shape;
    if(typeof parsed.grid.size === 'number' && isFinite(parsed.grid.size)) S.gridSize = Math.max(20, Math.min(400, Math.round(parsed.grid.size)));
    const gs = document.getElementById('gridShape'), gz = document.getElementById('gridSize'), gv = document.getElementById('gridSizeVal'), cg = document.getElementById('showGrid');
    if(gs) gs.value = S.gridShape;
    if(gz) gz.value = S.gridSize;
    if(gv) gv.textContent = S.gridSize;
    if(cg) cg.checked = S.showGrid;
  }
  if(typeof parsed.terrainKey === 'string' && (TERRAINS[parsed.terrainKey] || (typeof isCustomTerrain === 'function' && isCustomTerrain(parsed.terrainKey)))){
    S.terrain = parsed.terrainKey;
    if(typeof syncCustomTerrain === 'function') syncCustomTerrain();
  }
  const stSel = document.getElementById('styleSelect');
  if(stSel) stSel.value = S.style;
  if(typeof syncFrameUI === 'function') syncFrameUI();
  if(typeof syncGridNote === 'function') syncGridNote();
  paintWater();
  if(typeof paintShelf === 'function') paintShelf();
  render();
  pushHistory();
  const label = String(parsed.name || base.name || S.style).trim().slice(0, 64);
  toast(t('toast.k.preset_imported', { name: label }));
  return true;
}
{
  const ep = document.getElementById('exportPresetBtn');
  if(ep) ep.onclick = () => exportStylePreset();
  const ip = document.getElementById('importPresetInput');
  if(ip) ip.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => importStylePreset(String(reader.result || ''));
    reader.readAsText(file);
  });
}

/* ---------- Custom Stamp Packs (Onda 3 part 2) ---------- */
const _IMG_DATAURL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
function _imgToDataUrl(img){
  try {
    if(img && typeof img.src === 'string' && _IMG_DATAURL_RE.test(img.src)) return img.src;
    if(img && img.naturalWidth > 0 && img.naturalHeight > 0){
      const c = makeCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      return c.toDataURL('image/png');
    }
  } catch(e){}
  return null;
}
function exportStampPack(opts){
  opts = opts || {};
  const stamps = [];
  const seen = new Set();
  if(typeof customSprites !== 'undefined'){
    Object.values(customSprites).forEach(cs => {
      if(!cs || !cs.id || !cs.dataUrl) return;
      seen.add(cs.id);
      stamps.push({ id: cs.id, name: cs.name, cat: cs.cat || 'Custom', tags: cs.tags || 'custom', dataUrl: cs.dataUrl });
    });
  }
  Object.keys(spriteImages).forEach(id => {
    if(seen.has(id) || SPRITE_IDS.includes(id)) return;
    const dataUrl = _imgToDataUrl(spriteImages[id]);
    if(!dataUrl) return;
    const meta = SPRITE_META[id] || { name: id, cat: 'Custom', tags: 'custom' };
    stamps.push({ id, name: meta.name, cat: meta.cat || 'Custom', tags: meta.tags || 'custom', dataUrl });
  });
  if(!stamps.length){
    toast(t('toast.k.stamp_pack_empty'));
    return null;
  }
  const packName = String(opts.name || 'Custom Stamp Pack').trim().slice(0, 64) || 'Custom Stamp Pack';
  const payload = {
    format: 'realmforge-stamp-pack',
    version: 1,
    name: packName,
    createdAt: new Date().toISOString(),
    stamps
  };
  const json = JSON.stringify(payload, null, 2);
  if(!opts.noDownload){
    const slug = packName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stamps';
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `realmforge-pack-${slug}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  toast(t('toast.k.stamp_pack_exported', { count: stamps.length }));
  return json;
}
async function importStampPack(rawOrObj){
  let parsed;
  try {
    parsed = typeof rawOrObj === 'string' ? JSON.parse(rawOrObj) : rawOrObj;
  } catch(e){
    toast(t('toast.k.stamp_pack_invalid'));
    return { imported: 0, ids: [], error: true };
  }
  if(!parsed || typeof parsed !== 'object' || parsed.format !== 'realmforge-stamp-pack' || !Array.isArray(parsed.stamps) || !parsed.stamps.length){
    toast(t('toast.k.stamp_pack_invalid'));
    return { imported: 0, ids: [], error: true };
  }
  const valid = parsed.stamps.slice(0, 200).filter(st =>
    st && typeof st === 'object' && typeof st.dataUrl === 'string' &&
    st.dataUrl.length <= 7_000_000 && _IMG_DATAURL_RE.test(st.dataUrl)
  );
  if(!valid.length){
    toast(t('toast.k.stamp_pack_invalid'));
    return { imported: 0, ids: [], error: true };
  }
  const loaded = await Promise.all(valid.map(st => registerCustomSprite({
    id: st.id, name: st.name, cat: st.cat || 'Custom', tags: st.tags || 'custom', dataUrl: st.dataUrl
  })));
  const ids = loaded.filter(Boolean);
  if(!ids.length){
    toast(t('toast.k.stamp_pack_invalid'));
    return { imported: 0, ids: [], error: true };
  }
  S.stamp = 'png:' + ids[0];
  buildSpriteCatSelect(true);
  buildSpriteGrid();
  setTool('stamp');
  render();
  toast(t('toast.k.stamp_pack_imported', { count: ids.length }));
  return { imported: ids.length, ids, error: false };
}
{
  const epack = document.getElementById('exportPackBtn');
  if(epack) epack.onclick = () => exportStampPack();
  const ipack = document.getElementById('importPackInput');
  if(ipack) ipack.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => { importStampPack(String(reader.result || '')); };
    reader.readAsText(file);
  });
}

/* map shape */
document.getElementById('ratioSelect').addEventListener('change',e=>{
  const r=e.target.value; if(r===MAP_RATIO) return;
  if(!confirm(t('dialog.change_ratio'))){ e.target.value=MAP_RATIO; return; }
  MAP_RATIO=r; H=RATIOS[r].h;
  allocateCanvases();
  paintWater();
  S.objects=[]; S.texts=[]; S.paths=[]; S.lines=[]; S.shapes=[]; S.history=[]; S.hIndex=-1;
  S.selected=null; S.selectedText=null; S.selectedShape=null;
  canvas.width=W; canvas.height=H;
  if(overlayCanvas){ overlayCanvas.width=W; overlayCanvas.height=H; }
  fitView(); render(); pushHistory();
  toast(t('toast.k.map_shape_set_to', {shape: RATIOS[r].label}));
});

/* sprite upload */
document.getElementById('spriteUpload').addEventListener('change', e=>{
  const file=e.target.files[0];
  e.target.value = '';
  if(!file) return;
  const rawName = (file.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const displayName = rawName ? rawName.replace(/\b\w/g, c => c.toUpperCase()) : '';
  const reader=new FileReader();
  reader.onload=()=>{
    const dataUrl = String(reader.result || '');
    customCount++;
    const id = 'custom' + customCount;
    registerCustomSprite({ id, name: displayName || ('Custom ' + customCount), cat: 'Custom', tags: 'custom upload ' + rawName.toLowerCase(), dataUrl }).then(regId => {
      if(!regId) return;
      S.stamp = 'png:' + regId;
      buildSpriteCatSelect(true);
      buildSpriteGrid(); setTool('stamp');
      toast(t('toast.k.sprite_uploaded'));
    });
  };
  reader.readAsDataURL(file);
});

/* ---------- pixel sprite editor ---------- */
const PX = { size:16, grid:new Array(256).fill(null), color:'#c0392b', erase:false, drawing:false };
const pxCanvas = document.getElementById('pixelCanvas');
const pxCtx = pxCanvas.getContext('2d');
const PX_COLORS = ['#2b2118','#8a8378','#c0392b','#e67e22','#f1c40f','#7fae4c','#3a7ca5','#efe3c2'];
function buildPalette(){
  const el=document.getElementById('pixelPalette'); el.innerHTML='';
  PX_COLORS.forEach(c=>{
    const d=document.createElement('div'); d.style.background=c; if(c===PX.color)d.classList.add('active');
    d.onclick=()=>{PX.color=c;PX.erase=false;buildPalette()};
    el.appendChild(d);
  });
}
function drawPixelEditor(){
  const cell=320/PX.size;
  pxCtx.clearRect(0,0,320,320);
  pxCtx.fillStyle='#2e2416'; pxCtx.fillRect(0,0,320,320);
  for(let y=0;y<PX.size;y++) for(let x=0;x<PX.size;x++){
    const v=PX.grid[y*PX.size+x];
    if(v){ pxCtx.fillStyle=v; pxCtx.fillRect(x*cell,y*cell,cell,cell); }
  }
  pxCtx.strokeStyle='rgba(255,255,255,.12)'; pxCtx.lineWidth=1;
  for(let i=0;i<=PX.size;i++){
    pxCtx.beginPath(); pxCtx.moveTo(i*cell,0); pxCtx.lineTo(i*cell,320); pxCtx.stroke();
    pxCtx.beginPath(); pxCtx.moveTo(0,i*cell); pxCtx.lineTo(320,i*cell); pxCtx.stroke();
  }
}
function pxPoint(e){
  const r=pxCanvas.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*PX.size);
  const y=Math.floor((e.clientY-r.top)/r.height*PX.size);
  if(x>=0&&y>=0&&x<PX.size&&y<PX.size){ PX.grid[y*PX.size+x]=PX.erase?null:PX.color; drawPixelEditor(); }
}
pxCanvas.addEventListener('pointerdown',e=>{pxCanvas.setPointerCapture(e.pointerId);PX.drawing=true;pxPoint(e)});
pxCanvas.addEventListener('pointermove',e=>{if(PX.drawing)pxPoint(e)});
pxCanvas.addEventListener('pointerup',()=>PX.drawing=false);
document.getElementById('pixelErase').onclick=()=>{PX.erase=true;buildPalette()};
document.getElementById('pixelClear').onclick=()=>{PX.grid=new Array(256).fill(null);drawPixelEditor()};
document.getElementById('pixelEditorBtn').onclick=()=>{document.getElementById('pixelModal').classList.add('open');buildPalette();drawPixelEditor()};
function pixelToDataURL(){
  const out=makeCanvas(128,128), g=out.getContext('2d');
  const cell=128/PX.size;
  for(let y=0;y<PX.size;y++) for(let x=0;x<PX.size;x++){
    const v=PX.grid[y*PX.size+x];
    if(v){ g.fillStyle=v; g.fillRect(x*cell,y*cell,cell,cell); }
  }
  return out.toDataURL('image/png');
}
document.getElementById('pixelSave').onclick=()=>{
  const url=pixelToDataURL();
  customCount++;
  const id='custom'+customCount;
  registerCustomSprite({ id, name:'Pixel Stamp ' + customCount, cat:'Custom', tags:'custom pixel', dataUrl:url }).then(regId => {
    if(!regId) return;
    S.stamp='png:'+regId;
    buildSpriteCatSelect(true);
    buildSpriteGrid(); setTool('stamp');
    closeModal('pixelModal');
    toast(t('toast.k.pixel_sprite_saved_click_the_map_t'));
  });
};
document.getElementById('pixelDownload').onclick=()=>{
  const a=document.createElement('a'); a.href=pixelToDataURL(); a.download='realmforge-sprite.png'; a.click();
};

/* keyboard */
// Escape belongs to the whole app, not to the editor. The early return below
// used to fire before the Escape branch, so on the dashboard and in the Living
// World a modal could only be closed by finding its × — even though the Help
// panel advertises Escape. Close first, then decide whether the rest of the
// shortcuts apply.
window.addEventListener('keydown',e=>{
  // e.target is not always an element: synthetic events are dispatched on the
  // window, and window (like document) has no closest(). Guarding costs one
  // check and removes a class of runtime error that the tests found immediately.
  const tgt = e.target;
  const inField = !!(tgt && typeof tgt.closest === 'function' && tgt.closest('input,select,textarea'));
  if(e.key==='Escape' && !inField){
    if(typeof closeAllTopMenus === 'function' && closeAllTopMenus({ restoreFocus: true })){
      e.preventDefault();
      return;
    }
    const modalIds = ['helpModal','skillsModal','testModal','pixelModal'];
    const hadModal = modalIds.some(id => { const el=document.getElementById(id); return el && el.classList.contains('open'); });
    if(hadModal){
      modalIds.forEach(closeModal);
    } else if(S.measuring){
      setMeasureMode(false);
    } else if(document.body.classList.contains('zen-mode')){
      setZenMode(false);
    }
    return;
  }
  // '?' is documentation, not an editing command: it belongs to every screen.
  // It used to sit below the editor check, so on the dashboard and in the
  // Living World the one key that explains the app did nothing.
  if((e.key==='?' || (e.key==='/' && e.shiftKey)) && !inField){
    showHelp(); e.preventDefault(); return;
  }
  if(document.getElementById('editor').hidden) return;
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA') return;
  if(e.code==='Space'){S.spaceDown=true;canvas.style.cursor='grab';e.preventDefault()}
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='z'){undo();e.preventDefault();return}
  if((e.ctrlKey||e.metaKey)&&k==='y'){redo();e.preventDefault();return}
  if(k==='f' && !e.ctrlKey && !e.metaKey && !e.altKey){
    setZenMode(!document.body.classList.contains('zen-mode'));
    e.preventDefault(); return;
  }
  if(k==='m' && !e.ctrlKey && !e.metaKey && !e.altKey){
    setMeasureMode(!S.measuring);
    e.preventDefault(); return;
  }
  if(k==='delete'||k==='backspace'){
    // Delete used to know about stamps and labels only. A river, a road, a line
    // or a shape could be drawn and then never removed except by undo — the
    // single most common thing a person tries on a misplaced stroke.
    let removed = '';
    if((S.selectedMulti||[]).length > 1){
      // descending, so every index is still valid when its turn comes
      // Locked stamps are skipped, not silently deleted with the rest: a
      // pinned castle in the middle of a marquee is exactly what locking is for.
      /* Positions are the source of truth here, on purpose. The ids recorded by
         the marquee can go stale in ways the code cannot see: anything that
         reassigns S.objects (a generate, a restore, the test fixtures) leaves a
         list of ids that no longer describes the selection. What the user sees
         highlighted is S.selectedMulti, so deleting it is what the screen
         promises. (The context menu had the opposite problem — its items are
         built BEFORE the action runs, which is why that one resolves by id.) */
      const idx = [...S.selectedMulti].sort((a,b)=>b-a).filter(i=>S.objects[i] && !objLocked(S.objects[i]));
      idx.forEach(i=>{ if(S.objects[i]) S.objects.splice(i,1); });
      removed = t('removed.stamps', {n: idx.length});
      S.selectedMulti = []; S.selected = null;
    } else if(S.selected!=null&&S.objects[S.selected]){
      if(objLocked(S.objects[S.selected])){
        toast(t('toast.k.stamp_is_locked'));
        e.preventDefault(); return;
      }
      removed = (S.objects[S.selected].name || S.objects[S.selected].type.replace('png:',''));
      S.objects.splice(S.selected,1); S.selected=null; S.selectedMulti=[];
    } else if(S.selectedText!=null&&S.texts[S.selectedText]){
      removed = t('removed.label'); S.texts.splice(S.selectedText,1); S.selectedText=null;
    } else if(S.selectedPath>=0&&S.paths[S.selectedPath]){
      if(objLocked(S.paths[S.selectedPath])){
        toast(t('toast.k.stamp_is_locked'));
        e.preventDefault(); return;
      }
      removed = S.paths[S.selectedPath].kind==='road' ? t('removed.road')
              : S.paths[S.selectedPath].kind==='river' ? t('removed.river') : t('removed.line');
      S.paths.splice(S.selectedPath,1); S.selectedPath=-1;
    } else if(S.selectedLine>=0&&S.lines[S.selectedLine]){
      removed = t('removed.line'); S.lines.splice(S.selectedLine,1); S.selectedLine=-1;
    } else if(S.selectedShape!=null&&S.shapes[S.selectedShape]){
      removed = t('removed.shape'); S.shapes.splice(S.selectedShape,1); S.selectedShape=null;
    }
    if(removed) toast(t('toast.k.removed_count', {count: removed}));
    syncSelectionUI();render();pushHistory();return;
  }
  if(k==='l'&&S.selected!=null&&S.objects[S.selected]){
    const o=S.objects[S.selected];
    o.locked=!o.locked;
    if(o.locked) S.selected=null;
    syncSelectionUI(); render(); pushHistory();
    toast(o.locked ? t('toast.k.locked_stays_put', {name: objName(o)}) : t('toast.k.unlocked_can_move', {name: objName(o)}));
  } else if(k==='l'&&S.selectedPath>=0&&S.paths[S.selectedPath]){
    const p=S.paths[S.selectedPath];
    p.locked=!p.locked;
    if(p.locked) S.selectedPath=-1;
    syncSelectionUI(); render(); pushHistory();
    toast(p.locked ? 'Path locked' : 'Path unlocked');
    e.preventDefault(); return;
  }
  if(e.key==='F2'&&S.selected!=null&&S.objects[S.selected]){
    const o=S.objects[S.selected];
    const next=window.prompt(t('dialog.rename_stamp'), o.name || objName(o));
    if(next!==null){ const clean=String(next).trim().slice(0,60); o.name=clean||undefined; syncSelectionUI(); render(); pushHistory(); }
    e.preventDefault(); return;
  }
  const map={v:'select',h:'pan',l:'landAdd',b:'brush',e:'erase',s:'stamp',t:'text',r:'river',g:'light',x:'lightErase'};
  if(map[k]) setTool(map[k]);
});
window.addEventListener('keyup',e=>{if(e.code==='Space'){S.spaceDown=false;canvas.style.cursor=S.tool==='pan'?'grab':'crosshair'}});
window.addEventListener('resize',()=>{if(!document.getElementById('editor').hidden) fitView()});

/* ---------- build panel UI ---------- */
// The initial state has to be reflected in the controls, not just in the model.
if(typeof syncCompassUI==='function') syncCompassUI();
if(typeof syncGridUI==='function') syncGridUI();
if(typeof syncStampBandUI==='function') syncStampBandUI();
// the recents strip is built from state, so it has to be drawn once at boot and
// not only when a stamp is placed
if(typeof buildRecentStamps==='function') buildRecentStamps();
// The panel opens on whatever tool the editor starts with, not on an empty tab.
if(typeof paneFollowTool==='function') paneFollowTool(S.tool);
function buildTerrainSwatches(){
  const el=document.getElementById('terrainSwatches'); el.innerHTML='';
  Object.entries(TERRAINS).forEach(([id,t])=>{
    const d=document.createElement('div'); d.className='swatch'+(id===S.terrain?' active':'');
    d.style.background=t.base; d.title=t.name; d.innerHTML=`<span>${t.name.split(' ')[0]}</span>`;
    d.dataset.terrain=id;
    d.onclick=()=>pickTerrain(id);
    el.appendChild(d);
  });
  syncCustomTerrain();
}
/* ---------- the free colour ------------------------------------------------
   `pickTerrain` is the only writer of S.terrain, palette or custom. That is the
   point: a second writer would be one more place to forget to sync the panel,
   and the panel is what tells you which colour is in your hand. */
function pickTerrain(key){
  S.terrain = key;
  if(typeof syncCustomTerrain === 'function') syncCustomTerrain();
  if(S.tool!=='brush') setTool('brush');
  else if(typeof render === 'function') render();
}
function syncCustomTerrain(){
  const custom = typeof isCustomTerrain === 'function' && isCustomTerrain(S.terrain);
  document.querySelectorAll('#terrainSwatches .swatch').forEach(d=>{
    d.classList.toggle('active', !custom && d.dataset.terrain === S.terrain);
  });
  const wrap = document.getElementById('customTerrainSwatch');
  if(wrap) wrap.classList.toggle('active', custom);
  // the plus is "add a colour"; once a colour is in the hand the well shows the
  // colour itself and the plus would sit on top of it like a speck of dirt
  const plus = wrap && wrap.querySelector('.custom-terrain-plus');
  if(plus) plus.style.display = custom ? 'none' : '';
  const name = document.getElementById('customTerrainName');
  const hint = document.getElementById('customTerrainHint');
  const picker = document.getElementById('terrainColor');
  const well = wrap && wrap.querySelector('.custom-terrain-well');
  const fill = document.getElementById('customTerrainFill');
  if(custom){
    const hex = customTerrainHex(S.terrain);
    if(picker) picker.value = hex;
    if(name) name.textContent = 'Custom — ' + colourName(hex);
    if(hint) hint.textContent = 'Painting with this colour, with the same grain';
    /* The colour goes on its own layer, not on the well: the well's background
       also carries the conic "add a colour" gradient and a content-box clip that
       insets the colour behind the ring, and an inline background on the well
       erases both. The fill sits inside the ring and under the native input,
       which still owns the click. */
    if(fill) fill.style.background = hex;
  } else {
    if(name) name.textContent = 'Custom colour';
    if(hint) hint.textContent = 'Paints with the same grain as the palette';
    if(fill) fill.style.background = '';
  }
}
/* A hex value is not a name. The panel says "rust", not "#8f4a20": the person
   painting is choosing a colour, not typing one. Nearest of a small set of
   ground words — deliberately short, because a wrong-but-specific name is worse
   than a right-and-vague one. */
const COLOUR_WORDS = [
  [0,'crimson'],[18,'rust'],[32,'ochre'],[45,'gold'],[58,'olive'],[75,'moss'],
  [95,'forest'],[140,'jade'],[165,'teal'],[190,'slate blue'],[215,'indigo'],
  [250,'violet'],[285,'plum'],[320,'rose']
];
function colourName(hex){
  const {h,s,l} = hexToHsl(hex);
  if(l < 12) return 'near black';
  if(l > 90) return 'near white';
  if(s < 12) return l < 45 ? 'iron grey' : 'ash grey';
  let best = COLOUR_WORDS[0], bd = 999;
  for(const [hh,name] of COLOUR_WORDS){
    let d = Math.abs(hh - h); if(d > 180) d = 360 - d;
    if(d < bd){ bd = d; best = [hh,name]; }
  }
  const tail = l < 32 ? 'deep ' : l > 72 ? 'pale ' : '';
  return tail + best[1];
}
// the colour well: picking a colour paints with it immediately, the way a
// palette swatch does — the picker is not a preference, it is the brush
document.addEventListener('DOMContentLoaded', () => {
  const picker = document.getElementById('terrainColor');
  if(!picker) return;
  picker.addEventListener('input', e => {
    pickTerrain(CUSTOM_PREFIX + e.target.value);
  });
});
const CITY_STAMP_SUBCATS = {
  // Buildings (7)
  td_house_gable: 'Buildings',
  td_house_thatch: 'Buildings',
  td_house_lshape: 'Buildings',
  td_suburb_house: 'Buildings',
  td_villa_atrium: 'Buildings',
  td_barn: 'Buildings',
  td_skyscraper: 'Buildings',
  // Civic & Defense (4)
  td_temple: 'Civic & Defense',
  td_watchtower: 'Civic & Defense',
  td_fort_bastion: 'Civic & Defense',
  td_market_stall: 'Civic & Defense',
  // Harbour & Industry (9)
  td_warehouse: 'Harbour & Industry',
  td_sawmill: 'Harbour & Industry',
  td_factory: 'Harbour & Industry',
  td_windmill: 'Harbour & Industry',
  td_log_pile: 'Harbour & Industry',
  td_lumber_stack: 'Harbour & Industry',
  td_log_raft: 'Harbour & Industry',
  td_crane: 'Harbour & Industry',
  td_pier_dock: 'Harbour & Industry',
  // Bridges & Transport (7)
  td_station: 'Bridges & Transport',
  td_barge: 'Bridges & Transport',
  td_boat: 'Bridges & Transport',
  td_cart: 'Bridges & Transport',
  td_bridge_wood: 'Bridges & Transport',
  td_bridge_stone: 'Bridges & Transport',
  td_bridge_steel: 'Bridges & Transport',
  // Fields & Nature (6)
  td_field_plowed: 'Fields & Nature',
  td_orchard: 'Fields & Nature',
  td_pine_cluster: 'Fields & Nature',
  td_tree_cluster: 'Fields & Nature',
  td_cliff_outcrop: 'Fields & Nature',
  td_boulder: 'Fields & Nature',
  // Props & FX (3)
  td_well: 'Props & FX',
  td_fountain: 'Props & FX',
  td_smoke_wisp: 'Props & FX'
};
const CITY_CAT_ORDER = [
  'Buildings',
  'Civic & Defense',
  'Harbour & Industry',
  'Bridges & Transport',
  'Fields & Nature',
  'Props & FX'
];
let _stampScope = 'world';

function stampBelongsToScope(id, scope){
  const isCity = typeof id === 'string' && id.startsWith('td_');
  if(scope === 'city') return isCity;
  if(scope === 'world') return !isCity;
  return true;
}
function stampCategoryForScope(id, meta, scope){
  if(typeof id === 'string' && id.startsWith('td_') && CITY_STAMP_SUBCATS[id]){
    if(scope === 'city' || scope === 'all') return CITY_STAMP_SUBCATS[id];
  }
  return (meta && meta.cat) || 'Custom';
}
function _allKnownStampIds(){
  return [...new Set([
    ...SPRITE_IDS,
    ...Object.keys(SPRITE_META),
    ...Object.keys(spriteImages)
  ])];
}
function _bindStampScopeSwitch(){
  const sw = document.getElementById('stampScopeSwitch');
  if(!sw || sw.dataset.bound === '1') return;
  sw.dataset.bound = '1';
  const tabs = [...sw.querySelectorAll('.stamp-scope-tab[data-scope]')];
  tabs.forEach((btn, idx) => {
    btn.addEventListener('click', () => setStampScope(btn.dataset.scope));
    btn.addEventListener('keydown', e => {
      if(e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      let ni = idx;
      if(e.key === 'ArrowRight') ni = (idx + 1) % tabs.length;
      else if(e.key === 'ArrowLeft') ni = (idx - 1 + tabs.length) % tabs.length;
      else if(e.key === 'Home') ni = 0;
      else if(e.key === 'End') ni = tabs.length - 1;
      tabs[ni].focus();
      setStampScope(tabs[ni].dataset.scope);
    });
  });
}
function _syncStampScopeTabs(){
  const sw = document.getElementById('stampScopeSwitch');
  if(!sw) return;
  _bindStampScopeSwitch();
  sw.dataset.scope = _stampScope;
  sw.querySelectorAll('.stamp-scope-tab[data-scope]').forEach(btn => {
    const active = btn.dataset.scope === _stampScope;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
  });
}
function setStampScope(scope, opts){
  const norm = (scope === 'world' || scope === 'city' || scope === 'all') ? scope : 'world';
  const changed = norm !== _stampScope;
  _stampScope = norm;
  _syncStampScopeTabs();
  const sel = document.getElementById('spriteCat');
  if(changed && sel) sel.value = 'All';
  buildSpriteCatSelect(true);
  if(!(opts && opts.skipGrid)) buildSpriteGrid();
  return _stampScope;
}
function syncStampScopeToMap(forceScope){
  const target = (forceScope === 'world' || forceScope === 'city' || forceScope === 'all')
    ? forceScope
    : ((typeof S !== 'undefined' && S.subtheme === 'cityTopdown') ? 'city' : 'world');
  return setStampScope(target);
}
if(typeof window !== 'undefined'){
  window.setStampScope = setStampScope;
  window.syncStampScopeToMap = syncStampScopeToMap;
  window.getStampScope = () => _stampScope;
  window.CITY_STAMP_SUBCATS = CITY_STAMP_SUBCATS;
}

function spriteCategories(scope){
  const useScope = scope || _stampScope;
  const set = new Set();
  _allKnownStampIds().forEach(id => {
    if(!stampBelongsToScope(id, useScope)) return;
    const meta = SPRITE_META[id];
    const isCustom = !SPRITE_IDS.includes(id) && !meta;
    if(!meta && !isCustom) return;
    set.add(stampCategoryForScope(id, meta, useScope));
  });
  const ordered = [];
  if(useScope === 'city'){
    CITY_CAT_ORDER.forEach(c => { if(set.has(c)) { ordered.push(c); set.delete(c); } });
  }
  [...set].sort().forEach(c => ordered.push(c));
  return ['All', ...ordered];
}
function buildSpriteCatSelect(force){
  const sel=document.getElementById('spriteCat'); if(!sel) return;
  _syncStampScopeTabs();
  const alreadyBound = !!sel.dataset.built;
  if(alreadyBound && !force) return;
  const prevVal = sel.value || 'All';
  sel.innerHTML = '';
  /* Count the CATALOGUE for the active scope (world / city / all), not what
     has finished downloading. */
  const counts={};
  const all = _allKnownStampIds();
  all.forEach(id => {
    if(!stampBelongsToScope(id, _stampScope)) return;
    const meta = SPRITE_META[id];
    const isCustom = !SPRITE_IDS.includes(id) && !!spriteImages[id];
    if(!meta && !isCustom) return;
    const c = stampCategoryForScope(id, meta, _stampScope);
    counts[c] = (counts[c]||0)+1;
    counts.__all = (counts.__all||0)+1;
  });
  const cats = spriteCategories(_stampScope);
  cats.forEach(c=>{
    const o=document.createElement('option'); o.value=c;
    o.textContent = c + ' (' + (c==='All' ? (counts.__all||0) : (counts[c]||0)) + ')';
    sel.appendChild(o);
  });
  sel.value = cats.includes(prevVal) ? prevVal : 'All';
  if(typeof translateEditorUi === 'function') translateEditorUi(sel);
  if(alreadyBound) return;
  sel.dataset.built='1';
  sel.addEventListener('change',buildSpriteGrid);
  document.getElementById('spriteSearch').addEventListener('input',buildSpriteGrid);
  /* Place: many and Tilt — the two placement behaviours Inkarnate's Stamp Tool has
     and this one did not. Both are map properties, not session state, so they ride
     along in the snapshot with everything else. */
  const pm = document.getElementById('placeMany');
  if(pm){
    pm.checked = !!S.placeMany;
    pm.addEventListener('change', e => { S.placeMany = e.target.checked; });
  }
  const sj = document.getElementById('stampJitter');
  if(sj){
    sj.checked = (S.stampJitter ?? 7) > 0;
    sj.addEventListener('change', e => { S.stampJitter = e.target.checked ? 7 : 0; });
  }
  const sf = document.getElementById('stampFlip');
  if(sf){
    sf.checked = !!S.stampFlip;
    sf.addEventListener('change', e => {
      S.stampFlip = e.target.checked;
      if(typeof renderOverlay === 'function') renderOverlay();
    });
  }
}
const _vecThumbCache = {};
function buildSpriteGrid(){
  const el=document.getElementById('spriteGrid'); if(!el) return; el.innerHTML='';
  if(typeof spritesStarted!=='undefined' && !spritesStarted && typeof ensureSpritesScheduled==='function' && typeof homeOnScreen==='function' && !homeOnScreen()){
    ensureSpritesScheduled('stampGrid');
  }
  buildSpriteCatSelect();
  const q=(document.getElementById('spriteSearch').value||'').toLowerCase().trim();
  const cat=document.getElementById('spriteCat').value||'All';
  const ids=[...SPRITE_IDS, ...Object.keys(spriteImages).filter(k=>!SPRITE_IDS.includes(k))];
  const gridHidden = (el.offsetParent === null);
  const frag = document.createDocumentFragment();
  let shown=0;
  ids.forEach(id=>{
    if(!stampBelongsToScope(id, _stampScope)) return;
    const isVec = (typeof isVectorStamp === 'function') ? isVectorStamp(id) : (typeof id === 'string' && (id.startsWith('regional_') || id.startsWith('td_') || id.startsWith('rl_')));
    const img = spriteImages[id];
    const isMissing = !isVec && !img && spriteSource[id]==='missing';
    const started = (typeof spritesStarted !== 'undefined') && spritesStarted;
    if(!img && !isMissing && !isVec && !started) return;
    if(isVec && !spriteSource[id]) spriteSource[id] = 'vector';
    const meta=SPRITE_META[id]||{name:id.charAt(0).toUpperCase()+id.slice(1),cat:'Custom'};
    const displayCat = stampCategoryForScope(id, meta, _stampScope);
    if(cat!=='All'&&displayCat!==cat) return;
    // tags go last, in the same lowercase haystack: a name or category match
    // still wins, and an entry with no tags behaves exactly as before.
    if(q&&!(meta.name+' '+id+' '+displayCat+' '+(meta.cat||'')+' '+(meta.tags||'')).toLowerCase().includes(q)) return;
    shown++;
    const d=document.createElement('div');
    const isCityPx = typeof id === 'string' && id.startsWith('td_');
    const isCityWc = isCityPx && (typeof CITY_WATERCOLOUR_IDS !== 'undefined' && CITY_WATERCOLOUR_IDS.has(id));
    const isRelief = typeof id === 'string' && id.startsWith('rl_');
    const isReg = typeof id === 'string' && id.startsWith('regional_');
    const isWatercolourExtra = isRelief || isReg || isCityWc;
    d.className='stamp-item'+((isCityPx && !isCityWc)?' is-pixel':'')+(isRelief?' is-relief':'')+(('png:'+id)===S.stamp?' active':'');
    d.dataset.stampId='png:'+id;
    d.setAttribute('role','option');
    d.tabIndex=-1;
    d.setAttribute('aria-selected',('png:'+id)===S.stamp ? 'true' : 'false');
    d.setAttribute('aria-label', meta.name + ' stamp, ' + displayCat + ' category, id ' + 'png:'+id);
    const im=document.createElement('img');
    im.alt=''; im.loading='lazy'; im.title=meta.name+' \u00b7 '+displayCat;
    if(!isVec && img){
      im.src=img.src;
    } else if(!isVec && !isMissing && started){
      im.src=spriteUrl(id);
    } else if(isWatercolourExtra){
      if(gridHidden){
        im.dataset.deferThumb = id;
      } else {
        im.src = `sprites/ai/${id}-128.png`;
      }
    } else if(isVec){
      // Lazy thumbnail generation: only renders city stamps visible in active scope/filter.
      const cityEra = (S.cityMeta && S.cityMeta.era) || 'frontier';
      const atlasPreset = S.atlasPreset || '';
      const thumbKey = (isCityPx ? 'px2|' : '') + (S.style || 'fantasy') + '|' + atlasPreset + '|' + (S.subtheme || '') + '|' + cityEra + '|' + id;
      if(!_vecThumbCache[thumbKey]){
        if(gridHidden){
          im.dataset.deferThumb = id;
        } else {
          const tc=document.createElement('canvas'); tc.width=isCityPx ? 128 : 96; tc.height=isCityPx ? 128 : 96;
          const tg=tc.getContext('2d');
          tg.imageSmoothingEnabled=!isCityPx;
          if(!isCityPx && 'imageSmoothingQuality' in tg) tg.imageSmoothingQuality='high';
          if(typeof drawStamp==='function') drawStamp(tg, id, tc.width/2, tc.height/2, isCityPx ? tc.width : 72, 0, false, isCityPx ? { era: cityEra } : undefined);
          _vecThumbCache[thumbKey]=tc.toDataURL('image/png');
        }
      }
      if(_vecThumbCache[thumbKey]) im.src=_vecThumbCache[thumbKey];
    } else {
      const tc=document.createElement('canvas'); tc.width=48; tc.height=48;
      if(typeof drawStamp==='function') drawStamp(tc.getContext('2d'), id, 24, 24, 34, 0, false);
      im.src=tc.toDataURL('image/png');
    }
    d.appendChild(im);
    if(spriteSource[id]==='classic' || isMissing){
      const badge=document.createElement('span'); badge.className='kit-badge';
      badge.textContent = 'kit';
      badge.title='Classic sprite pack';
      d.appendChild(badge);
    }
    const lab=document.createElement('div'); lab.textContent=meta.name; lab.setAttribute('aria-hidden','true'); d.appendChild(lab);
    d.addEventListener('click',()=>pickStamp('png:'+id));
    d.addEventListener('keydown',e=>gridKey(e, el));
    d.addEventListener('focus',()=>{
      el.querySelectorAll('.stamp-item.focus-ring').forEach(x=>x.classList.remove('focus-ring'));
      d.classList.add('focus-ring');
    });
    frag.appendChild(d);
  });
  el.appendChild(frag);
  // one tab stop: the first visible item, or the selected one if it is on screen
  const items=[...el.querySelectorAll('.stamp-item')];
  if(items.length){
    const selIdx=items.findIndex(x=>x.dataset.stampId===S.stamp);
    items[Math.max(0,selIdx)].tabIndex=0;
  }
  if(!items.length){
    const empty=document.createElement('p');
    empty.className='stamp-empty';
    empty.setAttribute('role','status');
    empty.textContent = q
      ? 'No stamp matches "'+q+'"'+(cat!=='All'?' in '+cat:'')+'. Try a shorter word, or clear the category filter.'
      : 'No stamps in '+cat+'.';
    el.appendChild(empty);
  }
  const cnt=document.getElementById('spriteCount');
  if(cnt) cnt.textContent=shown+' stamp'+(shown===1?'':'s')+(cat!=='All'||q?' shown':'');
  refreshPackNote();
  buildRecentStamps();
}
// Arrow keys move the focus, Enter/Space picks. Home and End jump to the ends,
// which is the cheapest way through a catalogue this long.
function gridKey(e, el){
  const items=[...el.querySelectorAll('.stamp-item')];
  const i=items.indexOf(e.currentTarget);
  if(i<0) return;
  const cols=4;                                  // matches .stamp-grid
  let to=-1;
  if(e.key==='ArrowRight') to=i+1;
  else if(e.key==='ArrowLeft') to=i-1;
  else if(e.key==='ArrowDown') to=i+cols;
  else if(e.key==='ArrowUp') to=i-cols;
  else if(e.key==='Home') to=0;
  else if(e.key==='End') to=items.length-1;
  else if(e.key==='Enter'||e.key===' '){ e.preventDefault(); e.currentTarget.click(); return; }
  if(to<0 || to>=items.length) return;
  e.preventDefault();
  items.forEach(x=>x.tabIndex=-1);
  items[to].tabIndex=0; items[to].focus();
}
function pickStamp(fullId){
  S.stamp=fullId;
  buildSpriteGrid(); setTool('stamp');
  // a fresh pick is not yet "used": it enters recents when it lands on the map
}
function rememberStamp(fullId, size, band, at){
  if(!fullId) return;
  const entry={id:fullId, size:size||S.stampSize||52, band:band||S.stampBand||'stampProps'};
  // One line per id+band, holding every placement. Placing a second tree must
  // not silently overwrite the first one's record — that was the complaint, and
  // it was true: the entry was keyed by id alone and replaced on every click.
  // The band is part of the key because the same sprite on Overlay and on Ground
  // are two different habits; the size is part of the *placement*, not the key.
  const same = r => r.id===fullId && (r.band||'stampProps')===entry.band;
  const prev = S.recentStamps.find(same);
  const next = {
    id: entry.id, band: entry.band, size: entry.size,
    count: (prev ? (prev.count||1) : 0) + 1,
    placements: [...((prev && prev.placements) || []), { size: entry.size, x: at && at.x, y: at && at.y }],
  };
  S.recentStamps=[next, ...S.recentStamps.filter(r=>!same(r))].slice(0,10);
  buildRecentStamps();
}
// Bulk entry point for the generator. It records each distinct stamp once, in
// placement order, and keeps whatever size was used most recently — so the
// history after a Randomize reads like a legend for the map on screen instead
// of eight copies of the same mountain.
function rememberStampCatalogue(objects){
  if(!Array.isArray(objects) || !objects.length) return;
  // Most recent placement per type, where "recent" is its position in the
  // array: the generator pushes stamps in the order it draws them, so the
  // highest index is the one it placed last.
  // Keyed by id AND band, so the history is a legend of what is on the map:
  // a generator that puts trees on Ground and deer on Props shows both, each
  // labelled with the layer you would go back and add to.
  // One entry per type+band (the key the strip is built on), but every placement
  // is kept under it: three trees are still one line in the strip and three rows
  // when you open it, each with its own size. The strip stays a legend of what the
  // map is made of; opening it answers "how many, and how big".
  const groups = new Map();
  objects.forEach((o,i)=>{
    if(!o || !o.type) return;
    const b = o.band || 'stampProps';
    const k = o.type + '|' + b;
    if(!groups.has(k)) groups.set(k, { id:o.type, band:b, size:o.size||52, i, placements:[] });
    const g = groups.get(k);
    g.placements.push({ i, size: o.size||52, x: o.x, y: o.y });
    if(i > g.i){ g.i = i; g.size = o.size||52; }
  });
  const entries=[...groups.values()]
    .sort((a,b)=>b.i - a.i)                // last placed first
    .map(v=>({ id:v.id, size:v.size, band:v.band, count:v.placements.length, placements:v.placements }));
  S.recentStamps=entries.slice(0,10);
  buildRecentStamps();
}
// The strip under a chip: every placement of that stamp on that band, largest
// first, each row a button that selects the object on the map so the Scale
// slider and Delete act on that one placement and not on "the tree".
function buildHistoryDetail(entry, idx){
  const host = document.getElementById('recentDetail');
  if(!entry || !host){ if(host) host.innerHTML=''; return; }
  const wrap = document.getElementById('recentDetail');
  if(!wrap) return;
  if(wrap.dataset.open === String(idx)){
    wrap.innerHTML=''; wrap.dataset.open=''; return;   // second click closes
  }
  wrap.dataset.open = String(idx);
  const key=String(entry.id).replace(/^png:/,'');
  const meta=SPRITE_META[key]||{name:key,cat:'Custom'};
  const bandShort=(entry.band||'stampProps').replace('stamp','');
  const rows=(entry.placements||[]).slice().sort((a,b)=>b.size-a.size);
  wrap.innerHTML='';
  const head=document.createElement('p');
  head.className='recent-detail-head';
  head.textContent = rows.length + (rows.length===1?' placement':' placements') + ' of ' + meta.name + ' on ' + bandShort;
  wrap.appendChild(head);
  const list=document.createElement('div'); list.className='recent-detail-list';
  rows.forEach((pl, n)=>{
    const row=document.createElement('button');
    row.type='button'; row.className='recent-detail-row';
    row.setAttribute('aria-label','Select placement '+(n+1)+' of '+meta.name+', '+pl.size+' pixels');
    const at = (pl.i != null && S.objects[pl.i]) ? S.objects[pl.i] : pl;
    row.innerHTML = '<span class="n">'+(n+1)+'</span><span class="sz">'+Math.round(pl.size)+' px</span>'+
      '<span class="pos">'+Math.round(at.x||0)+', '+Math.round(at.y||0)+'</span>';
    if(pl.i == null) row.classList.add('no-jump');
    row.addEventListener('click',()=>{
      // A manual placement is recorded before the object exists; resolve it by
      // its position on the map, which is what the person is looking at.
      let idx = pl.i;
      if(idx == null) idx = S.objects.findIndex(o => o.type === entry.id && Math.abs(o.x-(pl.x||0)) < 1 && Math.abs(o.y-(pl.y||0)) < 1);
      if(idx < 0){ toast(t('toast.k.stamp_no_longer_on_map')); return; }
      S.selected = idx; S.selectedText=null; S.selectedPath=-1; S.selectedShape=null; S.selectedLine=-1;
      syncSelectionUI(); render();
      toast(meta.name + ' selected at ' + Math.round(pl.size) + 'px');
    });
    list.appendChild(row);
  });
  wrap.appendChild(list);
}

function buildRecentStamps(){
  const wrap=document.getElementById('recentWrap'), el=document.getElementById('recentStamps');
  if(!wrap||!el) return;
  el.innerHTML='';
  // The strip used to be hidden until the first stamp was placed, which meant a
  // first-time user saw no history at all and had no way to learn it existed.
  // It is always on screen now, with a sentence in place of the thumbnails.
  const empty=document.getElementById('recentEmpty');
  if(!S.recentStamps.length){
    if(empty) empty.hidden=false;
    return;
  }
  if(empty) empty.hidden=true;
  S.recentStamps.forEach((r,idx)=>{
    const key=String(r.id).replace(/^png:/,'');
    const img=spriteImages[key];
    if(!img) return;
    const meta=SPRITE_META[key]||{name:key,cat:'Custom'};
    const band = r.band || 'stampProps';
    // The layer name is short on purpose: "Props", "Ground", "Detail",
    // "Overlay". The band is the thing you forget after a Randomize, and the
    // history is the only place that can tell you where that mountain went.
    const bandShort = band.replace('stamp','');
    const b=document.createElement('button');
    b.className='recent-stamp'; b.type='button';
    b.setAttribute('aria-label', 'Use recent stamp ' + meta.name + ' on the ' + bandShort + ' layer');
    b.title=meta.name+' on '+bandShort+' \u2014 '+r.id;
    const im=document.createElement('img'); im.src=img.src; im.alt='';
    b.appendChild(im);
    const bandTag=document.createElement('span'); bandTag.className='recent-band';
    bandTag.textContent=bandShort[0];  // G, P, H, D, O — read at a glance, spelled out in the title
    b.appendChild(bandTag);
    const count=(r.count||1);
    if(count>1){
      const ct=document.createElement('span'); ct.className='recent-count';
      ct.textContent='\u00d7'+count; b.appendChild(ct);
    }
    b.dataset.count = count;
    // A single placement is still just "use this stamp": one click picks the
    // sprite and its band, which is the old, fast habit. Two or more open the
    // list instead, because that is where the difference between the five trees
    // lives. (Before, one placement also opened a one-row list — a dead stop.)
    b.addEventListener('click',()=>{
      if((r.count||1) > 1){ buildHistoryDetail(r, idx); return; }
      // pick the sprite and the band it lived on, and put the list away
      S.stamp = r.id; S.stampBand = r.band;
      const bandSel = document.getElementById('stampBand'); if(bandSel) bandSel.value = r.band;
      if(r.size) S.stampSize = r.size;
      const sizeIn = document.getElementById('stampSize'); if(sizeIn) sizeIn.value = S.stampSize;
      buildHistoryDetail(null);
      render();
    });
    b.title = meta.name + ' on ' + bandShort + ' \u2014 ' + count +
      (count===1 ? ' placement; click to stamp again' : ' placements; open the list');
    el.appendChild(b);
  });
}
/* ---------- the object list ----------
   S.objects holds eighty stamps on a generated map, drawn in one canvas with no
   handle on any of them individually. Every question a person asks — "where is
   that bridge", "which ships are on the overlay band", "what did I name this" —
   is a question about WHICH one, and the canvas only answers WHERE.

   The list is a listbox with a roving tabindex: one Tab stop for the whole
   panel, arrows inside it, Enter/Space to select. Rendering it in full on every
   change is fine at this size (eighty rows of four elements), but it must not
   be done per frame: `syncObjectList` is called from the places that change the
   set, not from render(). */
/* One inventory for everything that is ON the map.
   It used to list S.objects only — the stamps — while a finished map also has
   labels (S.texts) and roads and rivers (S.paths), and neither could be reached
   from a list: you found a label by hunting for it on the canvas. Each row now
   carries `kind` ('stamp' | 'text' | 'path') and its index in its own array, and
   selRow() below is what selects it. Stamps keep their ids untouched, because a
   stamp's id is what the context menu and the lock act on. */
function objectRows(){
  const q = (document.getElementById('objSearch').value || '').toLowerCase().trim();
  const band = (document.getElementById('objBandFilter') || {}).value || 'all';
  const kind = (document.getElementById('objKindFilter') || {}).value || 'all';
  const rows = [];
  if (kind === 'all' || kind === 'stamp') {
    S.objects.forEach(o => {
      if (band !== 'all' && bandOf(o) !== band) return false;
      if (q) {
        const hay = (objName(o) + ' ' + String(o.type || '').replace(/^png:/, '') + ' ' + (o.type || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      rows.push({ kind: 'stamp', ref: o, id: o.id, label: objName(o), band: bandOf(o) });
    });
  }
  if (kind === 'all' || kind === 'text') {
    if (band === 'all' || band === 'text') S.texts.forEach((tx, i) => {
      if (q && !(tx.text || '').toLowerCase().includes(q)) return;
      rows.push({ kind: 'text', ref: tx, id: 'text:' + i, label: tx.text || '(label)', band: 'text' });
    });
  }
  if (kind === 'all' || kind === 'path') {
    if (band === 'all' || band === 'path') S.paths.forEach((pa, i) => {
      const what = pathLabel(pa, i);
      if (q && !what.toLowerCase().includes(q)) return;
      rows.push({ kind: 'path', ref: pa, id: 'path:' + i, label: what, band: 'path' });
    });
  }
  return rows;
}
/* What a road or river is called in the list. It has no name of its own — it is a
   line — so the row says what kind of line it is and how long it runs, which is
   what a person uses to tell two roads apart. */
function pathLabel(pa, i){
  const n = (pa.points || []).length;
  if (pa.kind === 'river') return t('obj.river') + ' ' + (i + 1) + ' · ' + n;
  const cls = (typeof ROAD_CLASSES !== 'undefined' && ROAD_CLASSES[pa.roadClass]) || null;
  const name = cls ? t('road.' + (pa.roadClass || 'road')) : t('obj.road');
  return name + ' ' + (i + 1) + ' · ' + n;
}
function syncObjectList(){
  const el = document.getElementById('objectList');
  if (!el) return;
  buildObjFilters();
  // The query and the band are read here as well as in objectRows(): the empty
  // state has to say WHICH of the two filters left it empty, and `q` was only in
  // scope inside objectRows — an empty search result used to print "No stamps
  // yet" and a ReferenceError.
  const q = (document.getElementById('objSearch').value || '').toLowerCase().trim();
  const rows = objectRows();
  const totalAll = S.objects.length + S.texts.length + S.paths.length;
  const cnt = document.getElementById('objCount');
  if (cnt) cnt.textContent = totalAll ? t('obj.count', { n: rows.length, total: totalAll }) : '';
  const empty = document.getElementById('objEmpty');

  // The list is rebuilt only when what it shows changed: rebuilding on every
  // mousemove of a drag would throw the focus away mid-keyboard.
  const key = rows.map(r => r.kind + ':' + r.id + ':' + r.label + ':' + (r.ref.locked ? 1 : 0)).join('|');
  /* An empty list must NOT compare equal to "nothing computed yet". The first
     version initialised the memo to '' and joined an empty set to '' as well, so
     emptying the map left the last set of rows on screen and hid the empty-state
     message — the list said "Ship #1" about a map with no ships. The sentinel is
     null, and empty is its own value: 'empty'. */
  const stamp = rows.length ? key : 'empty';
  if (stamp === objListKey) { paintObjSelection(); return; }
  objListKey = stamp;

  el.innerHTML = '';
  if (!rows.length){
    if (empty){ empty.hidden = false; empty.textContent = totalAll
      ? t('obj.nomatch', { what: q ? '"' + q + '"' : t('obj.thisfilter') })
      : t('obj.empty'); }
    return;
  }
  if (empty) empty.hidden = true;

  rows.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'obj-row';
    row.dataset.id = r.id;
    row.dataset.kind = r.kind;
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    row.setAttribute('aria-selected', 'false');

    /* A lock button belongs to a STAMP: it is the stamp that can be locked so the
       pointer cannot pick it up. A label and a road have no lock of their own —
       they live on the labels/paths layer, and that layer's lock (in the layer
       panel) is the one that governs them. Showing a dead button here would say
       otherwise. */
    if (r.kind === 'stamp') {
      const o = r.ref;
      const lock = document.createElement('button');
      lock.type = 'button';
      lock.className = 'icobtn' + (o.locked ? ' btn-gold' : '');
      lock.textContent = o.locked ? 'L' : '·';
      lock.title = o.locked ? 'Locked — click to unlock' : 'Unlocked — click to lock';
      lock.setAttribute('aria-label', (o.locked ? 'Unlock ' : 'Lock ') + objName(o));
      lock.addEventListener('click', e => {
        e.stopPropagation();
        o.locked = !o.locked;
        if (o.locked && S.selected === S.objects.indexOf(o)) S.selected = null;
        objListKey = null; syncObjectList(); syncSelectionUI(); render(); pushHistory();
      });
      row.appendChild(lock);
    } else {
      // a glyph of the kind, in the lock's column, so the three kinds line up
      const tick = document.createElement('span');
      tick.className = 'obj-kind';
      tick.textContent = r.kind === 'text' ? 'A' : '≈';
      tick.setAttribute('aria-hidden', 'true');
      row.appendChild(tick);
    }

    const name = document.createElement('span');
    name.className = 'obj-name';
    name.textContent = r.label;
    if (r.ref && r.ref.locked) name.classList.add('is-locked');

    const where = document.createElement('em');
    where.className = 'obj-band';
    where.textContent = r.kind === 'stamp'
      ? bandName(bandOf(r.ref)).replace(/^Stamps: /, '')
      : (r.kind === 'text' ? t('obj.labelkind') : (r.ref.kind === 'river' ? t('obj.riverkind') : t('obj.roadkind')));

    row.append(name, where);

    row.addEventListener('click', () => selectRow(r));
    row.addEventListener('keydown', e => {
      const list = [...el.querySelectorAll('.obj-row')];
      const at = list.indexOf(row);
      if (e.key === 'ArrowDown'){ e.preventDefault(); (list[at + 1] || list[0]).focus(); }
      else if (e.key === 'ArrowUp'){ e.preventDefault(); (list[at - 1] || list[list.length - 1]).focus(); }
      else if (e.key === 'Home'){ e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End'){ e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); selectFromList(o); }
      else if (e.key === 'Delete'){ e.preventDefault(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); }
    });
    el.appendChild(row);
  });
  paintObjSelection();
}
/* Selecting from the list does what selecting on the canvas does: sets the one
   selection, opens its properties, and centres the view on it. Centring is the
   point — the row is how you find a stamp that is off screen. */
/* Selecting a row of any kind. A stamp selects and centres as it always did; a
   label sets S.selectedText and brings the Text tool up so the panel shows the
   label's own controls; a road or river sets S.selectedPath index. The point of
   an inventory is that the row IS the way in — the person should not have to know
   which tool owns the thing to reach it. */
function selectRow(r){
  if (!r) return;
  if (r.kind === 'stamp' || !r.kind) return selectFromList(r.ref || r);
  S.selected = null; S.selectedText = null; S.selectedPath = -1;
  S.selectedShape = null; S.selectedLine = -1; S.selectedMulti = [];
  if (r.kind === 'text') {
    const i = S.texts.indexOf(r.ref);
    if (i < 0) return;
    S.selectedText = i;
    setTool('text', { keepSelection: true });
    centreOn(r.ref);
  } else if (r.kind === 'path') {
    const i = S.paths.indexOf(r.ref);
    if (i < 0) return;
    S.selectedPath = i;
    const pa = r.ref;
    const pts = pa.points || [];
    if (pts.length) {
      const mid = pts[Math.floor(pts.length / 2)];
      centreOn({ x: mid[0], y: mid[1] });
    }
  }
  syncObjectList(); syncSelectionUI(); render();
}
function selectFromList(o){
  const i = S.objects.indexOf(o);
  if (i < 0) return;
  S.selected = i; S.selectedText = null; S.selectedPath = -1; S.selectedShape = null; S.selectedLine = -1;
  S.selectedMulti = [];
  setTool('select', { keepSelection: true });
  centreOn(o);
  syncObjectList(); syncSelectionUI(); render();
}
function centreOn(o){
  const v = S.view;
  if (!v) return;
  v.panX = W / 2 - o.x; v.panY = H / 2 - o.y;
  render();
}
function paintObjSelection(){
  const el = document.getElementById('objectList');
  if (!el) return;
  const cur = S.selected != null && S.objects[S.selected] ? S.objects[S.selected].id : null;
  const curText = (S.selectedText != null && S.selectedText >= 0) ? 'text:' + S.selectedText : null;
  const curPath = (S.selectedPath != null && S.selectedPath >= 0) ? 'path:' + S.selectedPath : null;
  let firstVisible = null;
  el.querySelectorAll('.obj-row').forEach(r => {
    const on = (cur != null && +r.dataset.id === cur) ||
               (curText != null && r.dataset.id === curText) ||
               (curPath != null && r.dataset.id === curPath);
    r.classList.toggle('sel', on);
    r.setAttribute('aria-selected', on ? 'true' : 'false');
    r.tabIndex = on ? 0 : -1;
    if (on) firstVisible = r;
  });
  // One Tab stop: if nothing in the list is selected, the first row takes it, so
  // the panel is reachable without tabbing through eighty rows.
  if (!firstVisible){ const f = el.querySelector('.obj-row'); if (f) f.tabIndex = 0; }
  /* Scroll the selected row into view. Clicking a stamp on the canvas selects it
     here too, and on a map with ninety stamps that row is usually below the fold:
     a highlight nobody can see is the same as no highlight. `block:'nearest'`
     means an already-visible row does not move the list. */
  if (firstVisible) firstVisible.scrollIntoView({ block: 'nearest' });
}
function buildObjFilters(){
  const sel = document.getElementById('objBandFilter');
  if (!sel) return;
  const counts = {};
  S.objects.forEach(o => { const b = bandOf(o); counts[b] = (counts[b] || 0) + 1; });
  const key = JSON.stringify(counts);
  if (key === objFilterKey) return;
  objFilterKey = key;
  const keep = sel.value;
  const opts = [['all', 'All bands (' + S.objects.length + ')']].concat(
    STAMP_BAND_IDS.map(b => [b, bandName(b).replace(/^Stamps: /, '') + ' (' + (counts[b] || 0) + ')']));
  sel.innerHTML = '';
  opts.forEach(([v, label]) => {
    const o = document.createElement('option');
    o.value = v; o.textContent = label;
    if (v === keep) o.selected = true;
    sel.appendChild(o);
  });
}
function buildObjectPanel(){
  const s = document.getElementById('objSearch'), b = document.getElementById('objBandFilter');
  if (s && !s.dataset.wired){ s.dataset.wired = '1'; s.addEventListener('input', () => { objListKey = null; syncObjectList(); }); }
  if (b && !b.dataset.wired){ b.dataset.wired = '1'; b.addEventListener('change', () => { objListKey = null; syncObjectList(); }); }
  const k = document.getElementById('objKindFilter');
  if (k && !k.dataset.wired){ k.dataset.wired = '1'; k.addEventListener('change', () => { objListKey = null; syncObjectList(); }); }
  syncObjectList();
}

function buildLayers(){
  const el=document.getElementById('layersList'); el.innerHTML='';
  const stampLayers = S.layers.filter(l => l.kind === 'objects');
  let stampRowRendered = false;
  S.layers.forEach((L,idx)=>{
    const isStampGroup = L.kind === 'objects';
    if(isStampGroup){
      if(stampRowRendered) return;
      stampRowRendered = true;
    }
    const targets = isStampGroup ? stampLayers : [L];
    const displayName = isStampGroup ? 'Stamps' : L.name;

    const row=document.createElement('div');
    row.className='layer-row'+(idx===S.activeLayer?' sel':'');
    row.draggable=!isStampGroup; row.dataset.idx=idx;

    const main=document.createElement('div'); main.className='layer-main';

    const vis=document.createElement('input'); vis.type='checkbox';
    vis.checked = isStampGroup ? targets.some(t=>t.visible) : L.visible;
    vis.title='Show or hide layer';
    vis.setAttribute('aria-label', 'Show '+displayName+' layer');
    vis.addEventListener('change',e=>{targets.forEach(t=>{t.visible=e.target.checked;});render()});
    vis.addEventListener('click',e=>e.stopPropagation());

    const name=document.createElement('span'); name.className='lyr-name'; name.textContent=displayName;
    if(!isStampGroup){
      name.title='Double-click to rename';
      name.addEventListener('dblclick',e=>{
        e.stopPropagation();
        const inp=document.createElement('input'); inp.type='text'; inp.value=L.name;
        inp.style.cssText='flex:1;font-size:var(--t-body);padding:1px 3px;min-width:0';
        main.replaceChild(inp,name); inp.focus(); inp.select();
        let done=false;
        const commit=()=>{ if(done)return; done=true; L.name=inp.value.trim()||L.name; buildLayers(); };
        inp.addEventListener('blur',commit);
        inp.addEventListener('keydown',ev=>{ if(ev.key==='Enter'){commit()} else if(ev.key==='Escape'){done=true;buildLayers()} ev.stopPropagation(); });
      });
    }

    const isLocked = isStampGroup ? targets.every(t=>t.locked) : L.locked;
    const lock=document.createElement('button'); lock.className='icobtn'+(isLocked?' btn-gold':''); lock.textContent=isLocked?'Locked':'Open'; lock.title=isLocked?'Locked, click to unlock':'Unlocked, click to lock';
    lock.addEventListener('click',e=>{e.stopPropagation();const next=!isLocked;targets.forEach(t=>{t.locked=next;});buildLayers();});

    main.appendChild(vis); main.appendChild(name); main.appendChild(lock);
    main.addEventListener('click',()=>{
      S.activeLayer=idx;
      el.querySelectorAll('.layer-row').forEach(r=>r.classList.remove('sel'));
      row.classList.add('sel');
    });
    row.appendChild(main);

    const props=document.createElement('div'); props.className='layer-props';
    const orow=document.createElement('div'); orow.className='lp-row';
    const olab=document.createElement('label'); olab.textContent='Opacity';
    const op=document.createElement('input'); op.type='range'; op.min='0'; op.max='100'; op.value=Math.round(L.opacity*100);
    op.id='lpop-'+L.id; olab.setAttribute('for',op.id);
    op.setAttribute('aria-label','Opacity of '+displayName+' layer');
    const opv=document.createElement('span'); opv.style.cssText='font-size:var(--t-mini);color:var(--muted);width:28px;text-align:right'; opv.textContent=Math.round(L.opacity*100)+'%';
    op.addEventListener('input',e=>{const val=+e.target.value/100;targets.forEach(t=>{t.opacity=val;});opv.textContent=op.value+'%';render();});
    op.addEventListener('pointerdown',e=>e.stopPropagation());
    orow.append(olab,op,opv);

    const brow=document.createElement('div'); brow.className='lp-row';
    const blab=document.createElement('label'); blab.textContent='Blend';
    const bl=document.createElement('select');
    bl.id='lpbl-'+L.id; blab.setAttribute('for',bl.id);
    bl.setAttribute('aria-label','Blend mode of '+displayName+' layer');
    [['normal','Normal'],['multiply','Multiply'],['screen','Screen'],['overlay','Overlay'],['darken','Darken']].forEach(([v,t])=>{
      const o=document.createElement('option'); o.value=v; o.textContent=t; if(L.blend===v)o.selected=true; bl.appendChild(o);
    });
    bl.addEventListener('change',e=>{targets.forEach(t=>{t.blend=e.target.value;});render()});
    bl.addEventListener('pointerdown',e=>e.stopPropagation());
    brow.append(blab,bl);

    const frow=document.createElement('div'); frow.className='lp-row';
    const flab=document.createElement('label'); flab.textContent='Filter';
    const fl=document.createElement('select');
    fl.id='lpfl-'+L.id; flab.setAttribute('for',fl.id);
    fl.setAttribute('aria-label','Filter of '+displayName+' layer');
    [['none','None'],['sepia','Sepia'],['grayscale','Grayscale'],['vintage','Vintage'],['cold','Cold'],
     ['warm','Warm'],['inky','Inky'],['faded','Faded'],['blur','Soft blur'],['night','Night']].forEach(([v,t])=>{
      const o=document.createElement('option'); o.value=v; o.textContent=t; if((L.filter||'none')===v)o.selected=true; fl.appendChild(o);
    });
    fl.addEventListener('change',e=>{targets.forEach(t=>{t.filter=e.target.value;});render()});
    fl.addEventListener('pointerdown',e=>e.stopPropagation());
    frow.append(flab,fl);

    props.append(orow,brow,frow);
    row.appendChild(props);
    el.appendChild(row);
  });
  let dragIdx=-1;
  el.querySelectorAll('.layer-row').forEach(row=>{
    row.addEventListener('dragstart',e=>{dragIdx=+row.dataset.idx;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(dragIdx))}catch(_){}});
    row.addEventListener('dragover',e=>{e.preventDefault();row.classList.add('dragover')});
    row.addEventListener('dragleave',()=>row.classList.remove('dragover'));
    row.addEventListener('drop',e=>{
      e.preventDefault(); row.classList.remove('dragover');
      const to=+row.dataset.idx;
      if(dragIdx<0||dragIdx===to) return;
      const moved=S.layers.splice(dragIdx,1)[0];
      S.layers.splice(to,0,moved);
      S.activeLayer=to; buildLayers(); render(); pushHistory();
    });
    row.addEventListener('dragend',()=>{el.querySelectorAll('.dragover').forEach(r=>r.classList.remove('dragover'))});
  });
}


/* ---------- autosave controls ---------- */
document.getElementById('autosaveRestoreBtn').onclick = () => {
  document.getElementById('autosaveBar').classList.remove('show');
  autosaveRestore();
};
document.getElementById('autosaveDiscardBtn').onclick = () => {
  document.getElementById('autosaveBar').classList.remove('show');
  autosaveClear();
  toast(t('toast.k.draft_discarded'));
};
// Ctrl/Cmd+S keeps working as the explicit save, and also clears the doubt
// about whether the draft is current.
