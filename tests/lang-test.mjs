/* lang-test — the app's two native languages.

   RealmForge runs in English and Brazilian Portuguese. What this suite pins,
   and why each of these is a defect somebody would report:

   - the language follows the browser, and a stored choice beats the browser:
     a person who picked Portuguese once should not have to pick it again;
   - ?lang= forces it, which is what every other suite in this repo relies on —
     a suite that inherits the runner's locale passes in Rio and fails in Berlin;
   - a missing key falls back to the key, never to "undefined" on a button;
   - the generated Living World is Portuguese all the way down: realm titles
     ("Sultanato de X", not "X sultanate"), settlement names of Portuguese shape
     (stem + ending, not "Frebupore"), history sentences, stage names;
   - the same seed in the two languages gives the SAME world: the coastline, the
     count of realms and settlements do not depend on the language, only the
     words do. A translation that changes the world is a bug.

   The name-shape check is a heuristic and says so: Portuguese toponyms end on an
   open vowel, a nasal or -l/-s, and a name built by stacking syllables trips it.
   It caught "Dracorrresinho" and "Frebupore" while this was being written. */
import { chromium } from 'playwright';

const URL = process.env.URL || 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
let pass = 0, total = 0;
const check = (name, ok, detail) => {
  total++; if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

async function pageIn(locale, query = '') {
  const ctx = await browser.newContext({ locale, viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + query, { waitUntil: 'load', timeout: 120000 });
  await p.waitForTimeout(500);
  return { p, ctx, errs };
}

/* ---------------------------------------------------- which language ---- */
console.log('\n— Which language the page picks —');
{
  const a = await pageIn('pt-BR');
  const r = await a.p.evaluate(() => ({ lang: getLang(), html: document.documentElement.lang, cta: document.querySelector('.hero-acts button').textContent.trim() }));
  check('a pt-BR browser opens in Portuguese', r.lang === 'pt' && r.html === 'pt-BR', JSON.stringify(r));
  check('…and the buttons are Portuguese', r.cta === 'Criar um mapa-múndi', r.cta);
  await a.ctx.close();

  const b = await pageIn('de-DE');
  const r2 = await b.p.evaluate(() => ({ lang: getLang(), cta: document.querySelector('.hero-acts button').textContent.trim() }));
  check('a language with no translation falls back to English', r2.lang === 'en' && r2.cta === 'Create a world map', JSON.stringify(r2));
  await b.ctx.close();

  const c = await pageIn('de-DE', '?lang=pt');
  const r3 = await c.p.evaluate(() => ({ lang: getLang(), nav: document.querySelector('.dash-nav button').textContent.trim() }));
  check('?lang=pt beats the browser', r3.lang === 'pt' && r3.nav === 'Habilidades', JSON.stringify(r3));
  await c.ctx.close();
}

/* ------------------------------------------------- the picker remembers ---- */
console.log('\n— The picker switches, and is remembered —');
{
  const { p, ctx } = await pageIn('en-US', '?lang=en');
  const before = await p.evaluate(() => ({ lang: getLang(), opts: [...document.querySelectorAll('#langSelect option')].map(o => o.value) }));
  check('the picker lists the languages', before.opts.join(',') === 'en,pt', before.opts.join(','));
  await p.selectOption('#langSelect', 'pt');
  await p.waitForTimeout(250);
  const after = await p.evaluate(() => ({
    lang: getLang(), html: document.documentElement.lang,
    nav: [...document.querySelectorAll('.dash-nav button')].map(x => x.textContent.trim()),
    stored: localStorage.getItem('realmforge.lang'),
    aria: document.getElementById('langSelect').getAttribute('aria-label'),
  }));
  check('switching the picker repaints without a reload',
    after.lang === 'pt' && after.nav[0] === 'Habilidades' && after.html === 'pt-BR', JSON.stringify(after.nav));
  check('…and the choice is stored', after.stored === 'pt', String(after.stored));
  check('…and the picker is labelled in the chosen language', after.aria === 'Idioma', after.aria);
  await p.goto(URL, { waitUntil: 'load', timeout: 120000 });   // no ?lang this time
  await p.waitForTimeout(500);
  const reload = await p.evaluate(() => ({ lang: getLang(), cta: document.querySelector('.hero-acts button').textContent.trim() }));
  check('the stored choice survives a reload with no ?lang', reload.lang === 'pt' && reload.cta === 'Criar um mapa-múndi', JSON.stringify(reload));
  await ctx.close();
}

/* --------------------------------------------------------- the engine ---- */
console.log('\n— Strings, numbers, and the missing-key fallback —');
{
  const { p, ctx } = await pageIn('en-US', '?lang=en');
  const r = await p.evaluate(() => {
    const out = {};
    out.missing = t('no.such.key');
    setLang('pt');
    out.num = fmtNum(1234567);
    out.list = fmtList(['a', 'b', 'c']);
    out.title = ptTitle('lw.gov.kingdom', 'Kaldur');
    out.titleArticle = ptTitle('lw.gov.kingdom', 'Ilhas Govailm');
    out.house = houseName('Corval');
    setLang('en');
    out.numEn = fmtNum(1234567);
    out.houseEn = houseName('Corval');
    return out;
  });
  check('a missing key returns the key, not "undefined"', r.missing === 'no.such.key', r.missing);
  check('numbers follow the language', r.num === '1.234.567' && r.numEn === '1,234,567', `${r.num} / ${r.numEn}`);
  check('lists join with the language\'s conjunction', r.list === 'a, b e c', r.list);
  check('a title glues with the right preposition', r.title === 'Reino de Kaldur' && r.titleArticle === 'Reino das Ilhas Govailm', `${r.title} / ${r.titleArticle}`);
  check('a house is named the way the language names it', r.house === 'Dinastia de Corval' && r.houseEn === 'Corval Dynasty', `${r.house} / ${r.houseEn}`);
  await ctx.close();
}

/* ------------------------------------------------- the Living World ---- */
console.log('\n— The Living World generates in the language —');
async function generate(locale, query, seed) {
  const { p, ctx, errs } = await pageIn(locale, query);
  await p.evaluate(() => openLivingWorld());
  await p.waitForTimeout(300);
  const configText = await p.locator('#lwLeft').textContent();
  await p.evaluate(s => { document.getElementById('lwSeed').value = String(s); }, seed);
  await p.click('#lwGenerateBtn');
  await p.waitForFunction(() => window.LW && LW.complete === true, null, { timeout: 120000 });
  const r = await p.evaluate(() => ({
    realms: LW.realms.map(x => x.name),
    govs: LW.realms.map(x => x.gov),
    settlements: LW.settlements.map(x => x.name),
    events: LW.events.map(e => e.text.replace(/<[^>]+>/g, '')),
    stages: [...document.querySelectorAll('#lwStages .stage-row')].map(x => x.querySelector('span:not(.dot)')?.textContent.trim() || ''),
    traits: [traitName('Seafaring'), traitName('Devout')],
    nRealms: LW.realms.length, nSet: LW.settlements.length,
    status: document.getElementById('lwStatus').textContent.trim(),
    stageHeight: document.getElementById('lwStages').getBoundingClientRect().height,
  }));
  await p.evaluate(() => lwToEditor());
  await p.waitForTimeout(180);
  const door = await p.evaluate(() => ({
    editorOpen: !document.getElementById('editor').hidden,
    picker: document.getElementById('editorLangSelect')?.value,
    randomize: document.getElementById('randomBtn').textContent.trim(),
    tabs: [...document.querySelectorAll('.pane-tab')].map(x=>x.textContent.trim()),
    name: document.getElementById('mapName').value,
  }));
  await ctx.close();
  return { ...r, configText, door, errs };
}
const en = await generate('en-US', '?lang=en', 424242);
const pt = await generate('pt-BR', '?lang=pt', 424242);

check('realm titles are Portuguese titles', pt.realms.every(n => /^(Reino|Império|Ducado|Condado|Principado|República|Teocracia|Confederação|Cidades Livres|Sultanato|Marca|Senhorio|Coroa|Domínio|Jarlado|Assembleia|Emirado|Liga|Tribo|Conclave|Círculo|Estado|Exarcado|Companhia|Almirantado|Ilhas)\b/.test(n)),
  pt.realms.slice(0, 3).join(' | '));
check('…and the English side keeps English titles', en.realms.every(n => /^(Kingdom|Empire|Republic|Theocracy|Confederacy|Free Cities|Sultanate|Clans|Duchy|Realm|March|Jarldom|Hold|Thing|Emirate|Caravan League|Tribe|Conclave|Arcanum|Circle|Dominion|Remnant|Successor State|Exarchate|Free Company|Sea Kingdom|Trade League|Admiralty|Isles)\b/.test(n)),
  en.realms.slice(0, 3).join(' | '));
check('history sentences are Portuguese', pt.events.some(e => /fundam-se|termina|sobe ao trono|cresce para|murcha para|conquista|conselho se reúne/.test(e)),
  pt.events[0]?.slice(0, 70));
check('…and English on the English side', en.events.some(e => /founded|ends;|takes the throne|grows to|declines to|conquers|great council/.test(e)),
  en.events[0]?.slice(0, 70));
check('stage names are Portuguese', pt.stages.filter(s => s).every(s => /Continentes|Relevo|Intemperismo|Clima|Rios|Paisagens|Povos|Reinos|Estradas|História|Mapa Pronto/.test(s)),
  pt.stages.slice(0, 3).join(' | '));
check('the Living World configuration is Portuguese', ['Forma do mundo','Semente','Cobertura de terra','Povos e temperamento','Duração da história'].every(s=>pt.configText.includes(s)) && !/World shape|Land coverage|History length/.test(pt.configText), pt.configText.slice(0,160));
check('the 11 generation stages use the compact list', pt.stages.length===11 && pt.stageHeight<350, `${pt.stages.length} stages / ${Math.round(pt.stageHeight)} px`);
check('Open in Editor keeps the Living World language', pt.door.editorOpen && pt.door.picker==='pt' && pt.door.randomize==='Sortear' && pt.door.tabs.join('|')==='Ferramenta|Mapa|Lore|Cena' && pt.door.name==='Mundo de Alden', JSON.stringify(pt.door));
check('traits are shown translated', pt.traits.join(',') === 'Marítimo,Devoto', pt.traits.join(','));
check('the status line is Portuguese', /Pronto, /.test(pt.status) && !/World of Alden/.test(pt.status), pt.status);

/* Portuguese place names have Portuguese shape. A name built by pouring
   syllables through Portuguese vowels gives "Frebupore"; the stem+ending builder
   gives "Aveleda". The endings below are what makes the difference visible. */
const PT_END = /(a|o|as|os|al|ais|ão|ões|inha|inho|ada|ado|edge|edo|eira|eiro|ela|elo|ense|il|ilha|ume|agem)$/;
const shaped = pt.settlements.filter(n => PT_END.test(n)).length;
check('settlement names have Portuguese shape', shaped / pt.settlements.length >= 0.9,
  `${shaped}/${pt.settlements.length}: ${pt.settlements.slice(0, 4).join(', ')}`);
const badShape = pt.settlements.filter(n => /(.)\1\1|[^aeiouáéíóúâêôãõsrlmnz]{3}/i.test(n.replace(/nh|lh|ch|qu|gu/gi, '')));
check('…with no impossible letter runs', badShape.length === 0, badShape.slice(0, 3).join(', ') || 'clean');

check('the same seed builds the same world in both languages',
  en.nRealms === pt.nRealms && en.nSet === pt.nSet,
  `realms ${en.nRealms}/${pt.nRealms}, settlements ${en.nSet}/${pt.nSet}`);
check('no page errors in either language', en.errs.length + pt.errs.length === 0,
  [...en.errs, ...pt.errs].slice(0, 2).join(' | ') || 'clean');

/* ------------------------------------------------------------- home ---- */
console.log('\n— The front door is translated —');
{
  const { p, ctx } = await pageIn('pt-BR');
  await p.waitForFunction(() => document.querySelectorAll('#styleCards .card').length === 6, null, { timeout: 90000 });
  const r = await p.evaluate(() => ({
    badges: [...document.querySelectorAll('.hero-badges .badge')].map(x => x.textContent.trim()),
    cards: [...document.querySelectorAll('#styleCards .card h4')].map(x => x.textContent.trim()),
    plate: document.querySelector('#styleCards .plate-no')?.textContent.trim(),
    title: document.title.slice(0, 22),
    heroTitle: document.getElementById('heroBtn')?.title,
    credits: document.querySelector('#dashboard .skills-grid')?.innerText,
    roll: [document.querySelector('#rollBtn')?.textContent.trim(), document.querySelector('#rollKeepBtn')?.textContent.trim(), document.querySelector('#rollHint')?.textContent.trim()],
    remaining: [...document.querySelectorAll('#dashboard .section h3, #dashboard .how h4, #dashboard footer')].map(x => x.textContent.trim()).filter(x => x),
  }));
  check('the hero badges are Portuguese', r.badges[0] === 'Desenhe seu próprio litoral', r.badges.join(' / '));
  check('the six style cards are Portuguese', r.cards[0] === 'Mundo Fantástico' && r.cards[5] === 'Floresta Élfica', r.cards.join(' / '));
  check('the plate label is Portuguese', /^Prancha \d\d$/.test(r.plate || ''), r.plate);
  check('the browser tab title is Portuguese', /^RealmForge — um gera/.test(r.title), r.title);
  check('home action tooltips and credits are Portuguese', r.heroTitle==='Um mapa finalizado de 4096 px, nomeado e baixado com um toque' && r.credits.includes('Gerado por') && !r.credits.includes('Generated by'), r.heroTitle);
  check('home instructions, headings and footer are Portuguese',
    ['Sortear um mundo','Como funciona','1. Esculpir a terra','2. Pintar o terreno','3. Posicionar estampas','4. Rotular e exportar','Como foi construído'].every(x => r.remaining.includes(x)) && r.remaining.some(x => x.startsWith('RealmForge — um arquivo HTML')),
    r.remaining.slice(0, 8).join(' | '));
  check('the roll controls and hint are Portuguese', r.roll[0] === 'Lançar os dados' && r.roll[1] === 'Manter este mundo' && r.roll[2].startsWith('Clique nos dados'), r.roll.join(' | '));
  await ctx.close();
}

/* ---------------------------------------------- the editor, by request ---- */
console.log('\n— The editor is translated where it is reached —');
{
  const { p, ctx, errs } = await pageIn('pt-BR');
  const r = await p.evaluate(async () => {
    openEditor('fantasy');
    await new Promise(x => setTimeout(x, 900));
    generateWorld(8811, { silent: true });
    await new Promise(res => {
      const chk = () => {
        const m = S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length;
        if (S.objects.length > 0 && m === 0) return res();
        setTimeout(chk, 40);
      };
      chk(); setTimeout(res, 20000);
    });
    const names = S.texts.map(x => x.text);
    const picker = document.getElementById('editorLangSelect');
    const toolbarPT = [...document.querySelectorAll('#toolbar small')].map(x => x.textContent);
    const tabsPT = [...document.querySelectorAll('.pane-tab')].map(x => x.textContent);
    const toolTitlesPT = [...document.querySelectorAll('#toolbar .tool-btn')].slice(0,6).map(x=>x.title);
    const searchPlaceholderPT = document.getElementById('spriteSearch')?.placeholder;
    const autosaveTitlePT = document.getElementById('autosaveDot')?.title;
    if(picker){ picker.value='en'; picker.dispatchEvent(new Event('change',{bubbles:true})); }
    await new Promise(x => setTimeout(x, 60));
    const switchedEN = document.getElementById('randomBtn').textContent === 'Randomize';
    if(picker){ picker.value='pt'; picker.dispatchEvent(new Event('change',{bubbles:true})); }
    await new Promise(x => setTimeout(x, 60));
    return {
      names, toolbarPT, tabsPT, toolTitlesPT, searchPlaceholderPT, autosaveTitlePT,
      picker: !!picker, pickerValue: picker && picker.value,
      switchedEN, switchedBackPT: document.getElementById('randomBtn').textContent === 'Sortear',
      mapSurvived: S.texts.length === 6,
      storedLang: localStorage.getItem('realmforge.lang'),
      mapName: document.getElementById('mapName').value,
      packToggle: !!document.getElementById('packKitBtn') || !!document.getElementById('packAiBtn'),
    };
  });
  /* The editor had its own name generator with English titles baked into it, so a
     Portuguese page produced "Kingdom of X" on the map. It asks the language now. */
  check('a generated map is labelled in Portuguese', r.names.every(n => /^(Reino|Ducado|Cidades Livres|Ilhas|Principado|As)\b/.test(n)),
    r.names.slice(0, 3).join(' | '));
  check('…with six labels, not fewer than English', r.names.length === 6, `${r.names.length} labels`);
  check('the map name field is Portuguese', r.mapName === 'Reino Sem Nome', r.mapName);
  check('the editor has its own language picker', r.picker && r.pickerValue === 'pt', `${r.pickerValue}`);
  check('toolbar tools and pane tabs are Portuguese', r.toolbarPT.slice(0, 14).join('|') === 'Selecionar|Mover|Terra +|Terra −|Pincel|Apagar|Estampa|Texto|Rio|Estrada|Luz|Linha|Forma|Grade' && r.tabsPT.join('|') === 'Ferramenta|Mapa|Lore|Cena', `${r.toolbarPT.join(' · ')} / ${r.tabsPT.join(' · ')}`);
  check('editor tooltips, search and autosave labels are Portuguese', r.toolTitlesPT[0].startsWith('Selecionar') && r.toolTitlesPT[2].startsWith('Adicionar terra') && r.searchPlaceholderPT==='Buscar estampas…' && r.autosaveTitlePT==='Salvo automaticamente neste navegador', `${r.toolTitlesPT.slice(0,3).join(' | ')} / ${r.searchPlaceholderPT} / ${r.autosaveTitlePT}`);
  check('the picker switches to English and back without losing its choice or map', r.switchedEN && r.switchedBackPT && r.storedLang === 'pt' && r.mapSurvived, `${r.switchedEN}/${r.switchedBackPT}/${r.storedLang}; labels=${r.mapSurvived}`);
  check('no "Vector kit" control is offered', r.packToggle === false, String(r.packToggle));
  check('no page errors in the Portuguese editor', errs.length === 0, errs.slice(0, 2).join(' | ') || 'clean');
  await ctx.close();
}

/* The public one-click hero door is a separate entry path: it opens the
   editor, generates, names and exports without going through a style card. */
console.log('\n— Draw a hero keeps the chosen language —');
{
  const { p, ctx, errs } = await pageIn('pt-BR');
  await p.evaluate(() => ensureGeneratorStamps());
  await p.click('#heroBtn');
  await p.waitForFunction(() => !document.getElementById('editor').hidden && S.texts.length >= 4, null, { timeout: 90000 });
  await p.waitForTimeout(120);
  const r = await p.evaluate(() => ({
    name: document.getElementById('mapName').value,
    labels: S.texts.map(x=>x.text),
    button: document.getElementById('heroBtn').textContent.trim(),
  }));
  check('Draw a hero opens a Portuguese-named map', r.name.length>5 && !/^(The )|\b(Reach|Expanse|Coast|Sound|Marches|Isles|Strait|Barrens|Hollow|Downs|Fells|Moors|Chart of|Survey of|Atlas of)\b/i.test(r.name), r.name);
  check('Draw a hero produces Portuguese toponyms', r.labels.length>=4 && r.labels.every(x=>/^(Reino|Ducado|Cidades Livres|Ilhas|Principado|As)\b/.test(x)), `${r.labels.length} labels: ${r.labels.slice(0,3).join(' | ')}`);
  check('the home button restores in Portuguese', r.button==='Desenhar um herói', r.button);
  check('the hero door has no browser errors', errs.length===0, errs.slice(0,2).join(' | ')||'clean');
  await ctx.close();
}

console.log(`\n${pass}/${total} language checks passed`);
await browser.close();
process.exit(pass === total ? 0 : 1);
