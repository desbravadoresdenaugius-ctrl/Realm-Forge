/* RealmForge — responsive
   The editor under 900 px: a bottom sheet for the tools, a side drawer for the
   options, a dock to reach both. Spliced into index.html by tools/build.py.

   The rule this file keeps: it does not own a single control. Every button it
   opens is the button that already existed — `.toolbar`, `.panel`, `.top-actions`.
   A second toolbar for phones would duplicate ids, duplicate listeners, and be
   one commit behind forever. So the layout moves; the interface does not. */

/* ---------- the switch ---------------------------------------------------
   matchMedia, not a media query, because half of this is behaviour (which
   drawer closes when the other opens, what Escape does, where focus goes).
   The CSS keys off `body.small-ui`, which this sets — so there is exactly one
   source of truth for "we are small", and CSS cannot disagree with JS. */
const SMALL_QUERY = '(max-width: 899px)';
const smallMQ = window.matchMedia(SMALL_QUERY);

const Small = {
  open: null,          // 'tools' | 'options' | 'actions', or null
  ui: 'editor',        // which screen the drawers belong to
};

const $ = id => document.getElementById(id);

function dockEls(ui){
  return ui === 'living'
    ? { dock: $('lwDock'), veil: $('lwVeil'), tools: $('lwLeft'), options: $('lwRight'),
        actions: $('lwActions'), more: $('lwMoreBtn'),
        toolsBtn: $('lwPanelBtn'), optionsBtn: $('lwRightBtn'), actionsBtn: $('lwMenuBtn') }
    : { dock: $('editorDock'), veil: $('editorVeil'), tools: $('toolbar'), options: $('panel'),
        actions: $('topActions'), more: $('topMoreBtn'),
        toolsBtn: $('dockToolBtn'), optionsBtn: $('dockOptionsBtn'), actionsBtn: $('dockMenuBtn') };
}

function setSmallUI(on){
  document.body.classList.toggle('small-ui', on);
  if(!on) closeDrawer();          // a phone rotation to landscape must not leave a veil
}

/* ---------- open and close ----------------------------------------------- */
function openDrawer(which){
  const el = dockEls(Small.ui);
  const map = { tools: [el.tools, el.toolsBtn], options: [el.options, el.optionsBtn],
                actions: [el.actions, el.actionsBtn] };
  // one at a time: two drawers over a 390 px canvas is a stack of nothing
  closeDrawer();
  const [panel, btn] = map[which] || [];
  if(!panel) return;
  Small.open = which;
  panel.classList.add('open');
  if(btn) btn.setAttribute('aria-expanded', 'true');
  if(el.veil){ el.veil.hidden = false; requestAnimationFrame(() => el.veil.classList.add('show')); }
  // the options drawer needs a visible way out that is not a gesture
  if(which === 'options') ensurePanelClose(panel);
  // focus follows the drawer, or a keyboard user is stranded behind the veil
  const focusable = panel.querySelector('button, [href], input, select, [tabindex]:not([tabindex="-1"])');
  if(focusable && which !== 'tools') setTimeout(() => focusable.focus({ preventScroll: true }), 40);
}

function closeDrawer(){
  const el = dockEls(Small.ui);
  const which = Small.open;
  if(Small.open){
    const map = { tools: [el.tools, el.toolsBtn], options: [el.options, el.optionsBtn],
                  actions: [el.actions, el.actionsBtn] };
    const [panel, btn] = map[Small.open] || [];
    if(panel) panel.classList.remove('open');
    if(btn) btn.setAttribute('aria-expanded', 'false');
  }
  Small.open = null;
  if(el.veil){
    el.veil.classList.remove('show');
    // hidden only after the fade, so the map does not flash through the veil
    setTimeout(() => { if(!Small.open) el.veil.hidden = true; }, 200);
  }
  // put the focus back where the drawer came from, never on the body
  const back = { tools: el.toolsBtn, options: el.optionsBtn, actions: el.actionsBtn };
  const target = back[which] || el.toolsBtn || el.more;
  if(target && document.body.classList.contains('small-ui')) target.focus({ preventScroll: true });
  return back;
}

/* The close button is created here rather than in the template because the
   panel is also a permanent sidebar above 900 px, where a close button would
   be a control that does nothing. CSS hides it there. */
function ensurePanelClose(panel){
  if(panel.querySelector('.panel-close')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'panel-close';
  b.innerHTML = '<span>Options</span><span aria-hidden="true">✕</span>';
  b.setAttribute('aria-label', 'Close options');
  b.addEventListener('click', () => { const back = closeDrawer(); const t = back && back.options; t && t.focus({ preventScroll: true }); });
  panel.insertBefore(b, panel.firstChild);
}

/* ---------- the dock ------------------------------------------------------ */
function wireDock(){
  // Called from two places on purpose — straight away, because this script sits
  // at the end of the body and DOMContentLoaded may already have fired, and again
  // on DOMContentLoaded for the case where it has not. Without this guard both
  // runs bind a listener to the same dock button, and the second click handler
  // undoes the first: the sheet opens and closes in the same tick and the button
  // looks dead.
  if(wireDock.done) return;
  wireDock.done = true;
  const e = dockEls('editor');
  if(e.toolsBtn) e.toolsBtn.addEventListener('click', () => {
    Small.open === 'tools' ? closeDrawer() : openDrawer('tools');
  });
  if(e.optionsBtn) e.optionsBtn.addEventListener('click', () => {
    Small.open === 'options' ? closeDrawer() : openDrawer('options');
  });
  if(e.actionsBtn) e.actionsBtn.addEventListener('click', () => {
    Small.open === 'actions' ? closeDrawer() : openDrawer('actions');
  });
  if(e.more) e.more.addEventListener('click', () => {
    Small.ui = 'editor';
    Small.open === 'actions' ? closeDrawer() : openDrawer('actions');
  });
  if(e.veil) e.veil.addEventListener('click', () => { const b = closeDrawer(); const t = b && b[Small.lastOpen]; });

  const lw = dockEls('living');
  if(lw.toolsBtn) lw.toolsBtn.addEventListener('click', () => {
    Small.ui = 'living'; Small.open === 'tools' ? closeDrawer() : openDrawer('tools');
  });
  if(lw.optionsBtn) lw.optionsBtn.addEventListener('click', () => {
    Small.ui = 'living'; Small.open === 'options' ? closeDrawer() : openDrawer('options');
  });
  if(lw.actionsBtn) lw.actionsBtn.addEventListener('click', () => {
    Small.ui = 'living'; Small.open === 'actions' ? closeDrawer() : openDrawer('actions');
  });
  if(lw.more) lw.more.addEventListener('click', () => {
    Small.ui = 'living'; Small.open === 'actions' ? closeDrawer() : openDrawer('actions');
  });
  if(lw.veil) lw.veil.addEventListener('click', () => closeDrawer());
}

/* ---------- picking a tool closes the sheet ------------------------------
   The whole point of the sheet is to get a tool into your hand and get out of
   the way. Listening here (capture, before setTool) keeps this file free of
   any knowledge of what a tool is. */
document.addEventListener('click', ev => {
  const btn = ev.target.closest && ev.target.closest('#toolbar .tool-btn[data-tool], #toolbar .tool-btn');
  if(btn && document.body.classList.contains('small-ui') && Small.ui === 'editor') closeDrawer();
}, true);

/* ---------- Escape, and the keyboard shortcut that opens the sheet ------- */
document.addEventListener('keydown', ev => {
  if(ev.key === 'Escape' && Small.open){ ev.stopPropagation(); closeDrawer(); return; }
  // T is Text in the editor, so the sheet gets its own key.
  if(document.body.classList.contains('small-ui') && ev.target === document.body){
    if(ev.key === '?' ) return;         // the help modal has its own handler
  }
});

/* ---------- the dock must name the tool you are holding ------------------ */
// setTool() already writes #statusTool for the status bar; the dock reads the
// same text, so there is one name for a tool, not two that disagree.
function syncDock(){
  const name = $('dockToolName');
  // #paneToolName is the human name ("Land +", "Erase terrain"); #statusTool is
  // the internal id ("landAdd"). The dock is seen by people, so it reads the
  // same string the panel head does and never invents a third name.
  const src = $('paneToolName') || $('statusTool');
  if(name && src && name.textContent !== src.textContent) name.textContent = src.textContent;
}

/* ---------- the Actions sheet is the topbar, folded ---------------------- */
// Buttons carry their own labels; the sheet only needs them to be big enough to
// hit. Nothing is moved or cloned: CSS lifts #topActions out of the bar.

/* ---------- a brush a finger can aim -------------------------------------
   The map is fitted whole on a phone (~0.23 scale), and the brush is measured in
   map pixels: the 80 px default lands 19 px wide on screen, which is smaller than
   the fingertip hiding it. On a small screen the default becomes 160 map px —
   about 44 screen px, a fingertip — and is written to the same three sliders the
   panel shows, so the number on screen is the number being painted with. The
   user's own choice is never overwritten: this only runs while the value is
   still the stock 80. */
function fitBrushToFinger(){
  if(!document.body.classList.contains('small-ui')) return;
  const el = $('brushSize');
  if(!el || +el.value !== 80) return;      // already chosen by hand
  S.brushSize = 160;
  ['brushSize', 'brushSize2', 'brushSize3'].forEach(id => {
    const s = $(id); if(s) s.value = 160;
  });
  ['sizeVal', 'size2Val', 'size3Val'].forEach(id => {
    const s = $(id); if(s) s.textContent = '160';
  });
  if(typeof syncLandOpts === 'function') syncLandOpts();
  if(typeof syncLightModeUI === 'function') syncLightModeUI();
}

/* ---------- start -------------------------------------------------------- */
/* Desktop-only for now (product decision, Phase 3): the bottom-sheet + dock
   layout stays in the code but is never switched on. Flip to false to restore. */
const DESKTOP_ONLY = true;
function applySmallUI(){
  const on = DESKTOP_ONLY ? false : smallMQ.matches;
  setSmallUI(on);
  // the canvas measures the wrapper, so it must be told the layout changed;
  // fitView() reads clientWidth/clientHeight and would otherwise keep the scale
  // from the three-column layout and leave the map small in a big room.
  if(on && !$('editor').hidden && typeof fitView === 'function') requestAnimationFrame(fitView);
  if(!on && typeof fitView === 'function' && !$('editor').hidden) requestAnimationFrame(fitView);
  if(typeof syncDock === 'function') syncDock();
  if(on) fitBrushToFinger();
}

if(smallMQ.addEventListener) smallMQ.addEventListener('change', applySmallUI);
else if(smallMQ.addListener) smallMQ.addListener(applySmallUI);   // older Safari

document.addEventListener('DOMContentLoaded', () => { wireDock(); applySmallUI(); });
// the script is at the end of the body in the built file, so DOMContentLoaded
// has usually already fired; run once directly as well and let the guard in
// wireDock's listeners be the only effect.
wireDock();
applySmallUI();
setInterval(syncDock, 400);          // cheap, and it cannot miss a tool change
