/* RealmForge — fonts
   Font faces, served from fonts/.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- bundled fantasy fonts (SIL Open Font License) ---------- */
const FONTS = [
  {id:'Cinzel', label:'Cinzel, carved capitals', file:'fonts/Cinzel.ttf'},
  {id:'IMFellEnglish', label:'IM Fell English, old print', file:'fonts/IMFellEnglish.ttf'},
  {id:'UncialAntiqua', label:'Uncial Antiqua, manuscript', file:'fonts/UncialAntiqua.ttf'},
  {id:'PirataOne', label:'Pirata One, pirate hand', file:'fonts/PirataOne.ttf'},
  {id:'Georgia', label:'Georgia, book serif', system:true},
  {id:"'Palatino Linotype',Georgia,serif", label:'Palatino, humanist serif', system:true}
];
const fontsLoaded = {};
async function loadFonts(){
  if(!HAS_DOM) return;
  for(const f of FONTS){
    if(f.system) { fontsLoaded[f.id]=true; continue; }
    try{
      const face = new FontFace(f.id, `url(${f.file})`);
      await face.load();
      document.fonts.add(face);
      fontsLoaded[f.id]=true;
    }catch(e){ /* fall back to Georgia silently */ }
  }
  buildFontSelect();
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
loadFonts();

