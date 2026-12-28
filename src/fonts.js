/* RealmForge — fonts
   Font faces, served from fonts/.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- bundled fantasy fonts (SIL Open Font License) ---------- */
const FONTS = [
  {id:'Cinzel', label:'Cinzel, carved capitals', file:'fonts/Cinzel.ttf', embedded:true},
  {id:'IMFellEnglish', label:'IM Fell English, old print', file:'fonts/IMFellEnglish.ttf', embedded:true},
  {id:'UncialAntiqua', label:'Uncial Antiqua, manuscript', file:'fonts/UncialAntiqua.ttf'},
  {id:'PirataOne', label:'Pirata One, pirate hand', file:'fonts/PirataOne.ttf'},
  {id:'Georgia', label:'Georgia, book serif', system:true},
  {id:"'Palatino Linotype',Georgia,serif", label:'Palatino, humanist serif', system:true}
];
const fontsLoaded = {};
let _canvasFontsPromise = null;

function _familyLoaded(id){
  if(!HAS_DOM || !document.fonts) return false;
  for(const face of document.fonts){
    const name = String(face.family || '').replace(/^['"]|['"]$/g, '');
    if(name === id && face.status === 'loaded') return true;
  }
  return false;
}

function ensureCanvasFonts(){
  if(!HAS_DOM) return Promise.resolve();
  if(_canvasFontsPromise) return _canvasFontsPromise;
  _canvasFontsPromise = (async () => {
    const tasks = [];
    for(const f of FONTS){
      if(f.system){ fontsLoaded[f.id] = true; continue; }
      if(f.embedded){
        // Embedded as base64 woff2 in src/fonts.woff2.css; ensure loaded without fetching .ttf.
        if(document.fonts && typeof document.fonts.load === 'function'){
          tasks.push(
            document.fonts.load(`16px "${f.id}"`)
              .then(() => { fontsLoaded[f.id] = true; })
              .catch(() => { fontsLoaded[f.id] = _familyLoaded(f.id); })
          );
        } else {
          fontsLoaded[f.id] = true;
        }
        continue;
      }
      if(_familyLoaded(f.id)){ fontsLoaded[f.id] = true; continue; }
      tasks.push((async () => {
        try{
          const face = new FontFace(f.id, `url(${f.file})`);
          await face.load();
          document.fonts.add(face);
          fontsLoaded[f.id] = true;
        }catch(e){ /* fall back to Georgia silently */ }
      })());
    }
    await Promise.all(tasks);
  })();
  return _canvasFontsPromise;
}

function loadFonts(){
  return ensureCanvasFonts();
}

function buildFontSelect(){
  const sel=document.getElementById('fontSelect'); if(!sel) return;
  const cur=sel.value;
  sel.innerHTML='';
  FONTS.forEach(f=>{
    const o=document.createElement('option'); o.value=f.id; o.textContent=f.label; sel.appendChild(o);
  });
  sel.value=cur||'Cinzel';
  if(!sel.value) sel.value='Cinzel';
}

if(HAS_DOM){
  if(document.getElementById('fontSelect')) buildFontSelect();
  else document.addEventListener('DOMContentLoaded', buildFontSelect, { once: true });
}
if(typeof window !== 'undefined') window.ensureCanvasFonts = ensureCanvasFonts;


