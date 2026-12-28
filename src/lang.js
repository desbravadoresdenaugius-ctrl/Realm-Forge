/* RealmForge — lang
   Two native languages: English and Brazilian Portuguese.

   Why this file exists, and why it is the FIRST module in the bundle: the app is
   a single HTML file that draws and names a world in front of the person, and
   until now every word in it — the buttons, the stage names, and the names the
   generator invents — was English. A Brazilian opens it and reads a foreign
   language on the screen and foreign names on the map. This module is the one
   place that knows which language that is, and the one place a string is looked
   up.

   The rules it enforces, in order of how much they cost to break:

   1. NOTHING IS TRANSLATED TWICE. A string lives once, in both languages, side
      by side (see T below). Code asks for a key; it never concatenates a
      sentence out of translated pieces, because word order differs between the
      two languages and a sentence assembled from parts reads as neither.

   2. A MISSING KEY IS LOUD IN DEVELOPMENT AND SAFE IN PRODUCTION. t() falls back
      to the other language and then to the key itself instead of printing
      "undefined" on a button. A screen with one English word on it is a defect
      somebody will report; a screen with `btn.save` on it is a defect nobody
      can describe.

   3. THE LANGUAGE IS A DECISION, NOT A GUESS. It is stored (localStorage), then
      taken from the browser's own languages, then English. `?lang=pt` forces it,
      which is what the test suites use — a suite that inherits the runner's
      language is a suite that passes in Rio and fails in Berlin.

   4. THE PICKER REMEMBERS. setLang() rewrites the DOM's own [data-i18n] nodes in
      place, so a language switch does not require a reload and does not lose the
      map being drawn.

   What this module deliberately does NOT do: translate the invented proper
   nouns. "Kaldur" is a place in a made-up world, and a place in a made-up world
   does not have a translation — it has a pronunciation. What changes language is
   the FRAME around those names: "Duchy of X" becomes "Ducado de X", "Kingdom of
   Y" becomes "Reino de Y", and the syllable pools that build the names are
   Portuguese-sounding when the language is Portuguese (see PT_SYL in the
   generator's vocabulary). A Portuguese reader gets "Reino de Savelha", not
   "Reino de Kaldur" spelled the same in both. */

const LANG_KEY = 'realmforge.lang';
const LANGS_AVAILABLE = [
  { id: 'en', name: 'English', short: 'EN' },
  { id: 'pt', name: 'Português (Brasil)', short: 'PT' },
];

/* The dictionary. Keys are flat and named by where they appear, so a missing
   translation is easy to find: `lw.stage.plates`, `btn.restore`, `toast.saved`.
   Both languages sit together on purpose — a translator (or a person fixing a
   wrong word) should never have to open two files and hope they line up. */
const T = {
  // ---- dashboard ----
  'app.tagline':            { en: 'Fantasy map maker',                    pt: 'Gerador de mapas de fantasia' },
  'app.title':              { en: 'RealmForge — a fantasy map maker that draws its own art',
                              pt: 'RealmForge — um gerador de mapas de fantasia que desenha a própria arte' },
  'nav.skills':             { en: 'Built with',    pt: 'Feito com' },
  'nav.help':               { en: 'Help',          pt: 'Ajuda' },
  'nav.selftest':           { en: 'Self-test',     pt: 'Diagnóstico' },
  'nav.livingworld':        { en: 'Living world',  pt: 'Mundo vivo' },
  'nav.citygen':            { en: 'City generator', pt: 'Gerador de cidade' },
  'nav.newmap':             { en: '+ New map',     pt: '+ Novo mapa' },

  'hero.badge.coast':       { en: 'Draw your own coast', pt: 'Desenhe seu próprio litoral' },
  'hero.badge.noinstall':   { en: 'No install',          pt: 'Sem instalação' },
  'hero.badge.noaccount':   { en: 'No account',          pt: 'Sem conta' },
  'hero.badge.onefile':     { en: 'One file',            pt: 'Um arquivo só' },
  'hero.title.a':           { en: 'Draw a map',          pt: 'Desenhe um mapa' },
  'hero.title.b':           { en: 'for your world',      pt: 'para o seu mundo' },
  'hero.lead':              { en: 'Sculpt the coastline, paint the ground, raise castles and name the cities. Everything you see is drawn by code the moment you ask for it, then saved in this browser and exported as a PNG.',
                              pt: 'Esculpa o litoral, pinte o terreno, erga castelos e nomeie as cidades. Tudo o que você vê é desenhado por código no momento em que você pede, depois salvo neste navegador e exportado como PNG.' },
  'hero.cta.create':        { en: 'Create a world map',  pt: 'Criar um mapa-múndi' },
  'hero.cta.city':          { en: 'Create a city map',   pt: 'Criar um mapa de cidade' },
  'hero.cta.citygen':       { en: 'City generator',      pt: 'Gerador de cidade' },
  'hero.cta.roll':          { en: 'Roll a world',        pt: 'Sortear um mundo' },
  'hero.cta.hero':          { en: 'Draw a hero',         pt: 'Desenhar um herói' },
  'hero.footnote':          { en: 'Original map maker. Every coastline, glyph and label is drawn in code — no shared art, nothing uploaded.',
                              pt: 'Gerador original. Cada litoral, glifo e rótulo é desenhado em código — sem arte de terceiros, nada é enviado a servidor.' },
  'hero.caption':           { en: 'A plate from the drawing table. The maps inside are generated, not painted.',
                              pt: 'Uma prancha da mesa de desenho. Os mapas aqui dentro são gerados, não pintados.' },

  'cityhome.heading':       { en: 'City maps, top-down', pt: 'Mapas de cidade, vistos de cima' },
  'cityhome.lead':          { en: 'Build harbours, plazas, bridges, fields and fortified quarters across six historical eras — with dedicated top-down stamps, a deterministic generator and full 3D view.',
                              pt: 'Construa portos, praças, pontes, campos e quarteirões fortificados em seis eras históricas — com estampas de topo dedicadas, gerador determinístico e visão 3D completa.' },
  'cityhome.badge':         { en: 'Featured studio',     pt: 'Estúdio em destaque' },
  'cityhome.title':         { en: 'Top-Down City Studio', pt: 'Estúdio de Cidades (Topo)' },
  'cityhome.desc':          { en: 'Open a blank top-down drafting table with the urban stamp catalog ready, or launch the generator directly to lay down a living town with roads, docks, crops and era-authentic architecture.',
                              pt: 'Abra uma prancheta de topo já com o catálogo urbano pronto ou inicie diretamente o gerador para criar uma cidade viva com estradas, docas, plantações e arquitetura da era escolhida.' },
  'cityhome.feat1':         { en: '36 top-down urban stamps organised into 6 categories',
                              pt: '36 estampas urbanas de topo organizadas em 6 categorias' },
  'cityhome.feat2':         { en: '6 historical eras with matching roofs, walls and bridges',
                              pt: '6 eras históricas com telhados, muralhas e pontes coerentes' },
  'cityhome.feat3':         { en: 'Editable layers, Undo/Redo, high-res export and 3D explorer',
                              pt: 'Camadas editáveis, Desfazer/Refazer, exportação em alta resolução e explorador 3D' },
  'cityhome.cta.editor':    { en: 'Create a city map',   pt: 'Criar um mapa de cidade' },
  'cityhome.cta.gen':       { en: 'Open City Generator', pt: 'Abrir Gerador de Cidade' },
  'cityhome.eras.heading':  { en: 'Quick start by era',  pt: 'Início rápido por era' },
  'cityhome.era.frontier':  { en: 'Frontier',            pt: 'Fronteira' },
  'cityhome.era.frontier.sub':     { en: 'Sawmills, timber piers & dirt roads',       pt: 'Serrarias, píeres de madeira e estradas de terra' },
  'cityhome.era.medieval':  { en: 'Medieval',            pt: 'Medieval' },
  'cityhome.era.medieval.sub':     { en: 'Walls, cobbles & market quarters',          pt: 'Muralhas, calçamento e praças de mercado' },
  'cityhome.era.classical': { en: 'Classical',           pt: 'Clássica' },
  'cityhome.era.classical.sub':    { en: 'Temples, atrium villas & stone bridges',    pt: 'Templos, villas com átrio e pontes de pedra' },
  'cityhome.era.renaissance': { en: 'Renaissance',       pt: 'Renascentista' },
  'cityhome.era.renaissance.sub':  { en: 'Bastion forts, plazas & tiled roofs',       pt: 'Fortes bastião, praças e telhados cerâmicos' },
  'cityhome.era.modern':    { en: 'Modern',              pt: 'Moderna' },
  'cityhome.era.modern.sub':       { en: 'Rail stations, factories & steel spans',    pt: 'Estações ferroviárias, fábricas e pontes metálicas' },
  'cityhome.era.contemporary': { en: 'Contemporary',     pt: 'Contemporânea' },
  'cityhome.era.contemporary.sub': { en: 'High-rises, avenues & suburbs',             pt: 'Arranha-céus, avenidas e bairros residenciais' },

  'styles.heading':         { en: 'Pick a style',  pt: 'Escolha um estilo' },
  'styles.lead':            { en: 'Six fixed showcase plates generated by RealmForge. Choose one and the editor opens that exact map ready to edit.',
                              pt: 'Seis pranchas fixas de referência geradas pelo próprio RealmForge. Escolha uma e o editor abre esse mapa pronto para editar.' },

  // ---- the six styles ----
  'style.fantasy':          { en: 'Fantasy World',  pt: 'Mundo Fantástico' },
  'style.fantasy.desc':     { en: 'Green continents in a warm sea. The all-purpose map, and the fastest one to finish.',
                              pt: 'Continentes verdes num mar quente. O mapa coringa, e o mais rápido de terminar.' },
  'style.dark':             { en: 'Dark Fantasy',   pt: 'Fantasia Sombria' },
  'style.dark.desc':        { en: 'Black water, close horizons, coastlines that keep a secret.',
                              pt: 'Água preta, horizontes fechados, litorais que guardam segredo.' },
  'style.vintage':          { en: 'Vintage Map',    pt: 'Mapa Antigo' },
  'style.vintage.desc':     { en: 'Sepia, worn at the folds. A chart somebody drew in a cluttered study.',
                              pt: 'Sépia, gasta nas dobras. Uma carta que alguém desenhou num gabinete entulhado.' },
  'style.arctic':           { en: 'Arctic Realm',   pt: 'Reino Ártico' },
  'style.arctic.desc':      { en: 'Ice seas and pale ground. Long shadows, short summers, stubborn kingdoms.',
                              pt: 'Mares de gelo e terra pálida. Sombras longas, verões curtos, reinos teimosos.' },
  'style.desert':           { en: 'Desert World',   pt: 'Mundo Desértico' },
  'style.desert.desc':      { en: 'Sun-bleached sands, dry riverbeds, and the roads between the wells.',
                              pt: 'Areias branqueadas de sol, leitos secos e as estradas entre os poços.' },
  'style.forest':           { en: 'Elven Forest',   pt: 'Floresta Élfica' },
  'style.forest.desc':      { en: 'Canopy over everything. Paths that only make sense from above.',
                              pt: 'Dossel sobre tudo. Trilhas que só fazem sentido vistas de cima.' },
  'style.tag.standard':     { en: 'The standard',    pt: 'O padrão' },
  'style.tag.drawnbyhand':  { en: 'Drawn by hand',   pt: 'Desenhado à mão' },
  'style.tag.goldfrontier': { en: 'Gold frontier',   pt: 'Fronteira dourada' },
  'style.tag.open':         { en: 'Open',            pt: 'Aberto' },
  'style.plate':            { en: 'Plate',           pt: 'Prancha' },

  // ---- editor chrome ----
  'editor.back':            { en: 'Back',           pt: 'Voltar' },
  'editor.randomize':       { en: 'Randomize',      pt: 'Sortear' },
  'editor.seed':            { en: 'Seed',           pt: 'Semente' },
  'editor.mapname':         { en: 'Map name',       pt: 'Nome do mapa' },
  'editor.untilerealm':     { en: 'Untitled Realm', pt: 'Reino Sem Nome' },
  'editor.save':            { en: 'Save',           pt: 'Salvar' },
  'editor.load':            { en: 'Load',           pt: 'Carregar' },
  'editor.export':          { en: 'Export',         pt: 'Exportar' },
  'editor.view3d':          { en: 'View in 3D',     pt: 'Ver em 3D' },
  'editor.regionalCrop':    { en: 'Regional Crop',  pt: 'Recorte Regional' },
  'editor.undo':            { en: 'Undo (Ctrl+Z)',  pt: 'Desfazer (Ctrl+Z)' },
  'editor.redo':            { en: 'Redo (Ctrl+Y)',  pt: 'Refazer (Ctrl+Y)' },
  'editor.menu.generate':   { en: 'Generate',       pt: 'Gerar' },
  'editor.menu.file':       { en: 'File',           pt: 'Arquivo' },
  'editor.menu.generate.aria': { en: 'Generate menu', pt: 'Menu de geração' },
  'editor.menu.file.aria':  { en: 'File menu',      pt: 'Menu de arquivo' },
  'editor.zoom.controls':   { en: 'Zoom controls',  pt: 'Controles de zoom' },
  'editor.zoom.out':        { en: 'Zoom out',       pt: 'Afastar zoom' },
  'editor.zoom.in':         { en: 'Zoom in',        pt: 'Aproximar zoom' },
  'editor.zoom.fit':        { en: 'Fit to screen',  pt: 'Ajustar à tela' },
  'regional.title':         { en: 'Regional Sub-map Crop', pt: 'Recorte de Sub-mapa Regional' },
  'regional.desc':          { en: 'Crop a region of the world map into a detailed local map.', pt: 'Recorte uma região do mapa-múndi em um mapa local detalhado.' },
  'regional.presets':       { en: 'Presets', pt: 'Predefinições' },
  'regional.preset.center': { en: 'Center (50%)', pt: 'Centro (50%)' },
  'regional.preset.tl':     { en: 'Top-Left', pt: 'Superior Esq.' },
  'regional.preset.tr':     { en: 'Top-Right', pt: 'Superior Dir.' },
  'regional.preset.bl':     { en: 'Bottom-Left', pt: 'Inferior Esq.' },
  'regional.preset.br':     { en: 'Bottom-Right', pt: 'Inferior Dir.' },
  'regional.x':             { en: 'X', pt: 'X' },
  'regional.y':             { en: 'Y', pt: 'Y' },
  'regional.w':             { en: 'Width', pt: 'Largura' },
  'regional.h':             { en: 'Height', pt: 'Altura' },
  'regional.apply':         { en: 'Crop to Region', pt: 'Recortar Região' },
  'regional.cancel':        { en: 'Cancel', pt: 'Cancelar' },
  'regional.done':          { en: 'Cropped to regional sub-map', pt: 'Recortado para sub-mapa regional' },
  'explorer3d.title':       { en: '3D Map Explorer', pt: 'Explorador 3D do Mapa' },
  'explorer3d.exag':        { en: 'Elevation',      pt: 'Elevação' },
  'explorer3d.water':       { en: 'Sea Level',      pt: 'Nível do Mar' },
  'explorer3d.objects':     { en: '3D Objects',     pt: 'Objetos 3D' },
  'explorer3d.reset':       { en: 'Reset Camera',   pt: 'Resetar Câmera' },
  'explorer3d.hint':        { en: 'Drag: orbit · Right-drag / Shift+drag: pan · Scroll: zoom', pt: 'Arrastar: orbitar · Botão direito / Shift+arrastar: mover · Roda: zoom' },

  // ---- autosave bar ----
  'autosave.found':         { en: 'An autosave from an earlier session was found.',
                              pt: 'Foi encontrado um rascunho de uma sessão anterior.' },
  'autosave.restore':       { en: 'Restore',  pt: 'Restaurar' },
  'autosave.discard':       { en: 'Discard',  pt: 'Descartar' },

  // ---- living world: chrome ----
  'lw.title':               { en: 'Living World',   pt: 'Mundo Vivo' },
  'lw.generate':            { en: 'Generate world', pt: 'Gerar mundo' },
  'lw.cancel':              { en: 'Cancel',         pt: 'Cancelar' },
  'lw.name':                { en: 'World name',     pt: 'Nome do mundo' },
  'lw.untitled':            { en: 'Untitled World', pt: 'Mundo Sem Nome' },
  'lw.theme':               { en: 'Theme',          pt: 'Tema' },
  'lw.temper':              { en: 'Temperament',    pt: 'Temperamento' },
  'lw.cultures':            { en: 'Cultures',       pt: 'Culturas' },
  'lw.stages':              { en: 'Stages',         pt: 'Etapas' },
  'lw.events':              { en: 'History',        pt: 'História' },
  'lw.summary':             { en: 'Summary',        pt: 'Resumo' },
  'lw.openineditor':        { en: 'Open in the editor', pt: 'Abrir no editor' },
  'lw.export':              { en: 'Export',         pt: 'Exportar' },
  'lw.sharecode':           { en: 'Share code',     pt: 'Código de compartilhamento' },
  'lw.heightmap':           { en: 'Height map',     pt: 'Mapa de altura' },
  'lw.timeline':            { en: 'Timeline',       pt: 'Linha do tempo' },
  'lw.debug':               { en: 'Debug views',    pt: 'Vistas de depuração' },
  'lw.seed':                { en: 'Seed',           pt: 'Semente' },
  'lw.worldseed':           { en: 'World seed',     pt: 'Semente do mundo' },
  'lw.dice':                { en: 'Roll a seed',    pt: 'Sortear semente' },

  // ---- living world: the eleven stages ----
  'lw.stage.plates':        { en: 'Continents',       pt: 'Continentes' },
  'lw.stage.plates.desc':   { en: 'The land broken into shifting plates',
                              pt: 'A terra dividida em placas que se movem' },
  'lw.stage.height':        { en: 'Height',           pt: 'Relevo' },
  'lw.stage.height.desc':   { en: 'Mountains, valleys and the shape of the relief',
                              pt: 'Montanhas, vales e a forma do relevo' },
  'lw.stage.erosion':       { en: 'Weathering',       pt: 'Intemperismo' },
  'lw.stage.erosion.desc':  { en: 'Rain and gravity wearing the high ground down',
                              pt: 'Chuva e gravidade desgastando as terras altas' },
  'lw.stage.climate':       { en: 'Climate',          pt: 'Clima' },
  'lw.stage.climate.desc':  { en: 'Cold to hot, dry to wet, by latitude',
                              pt: 'Do frio ao quente, do seco ao úmido, pela latitude' },
  'lw.stage.rivers':        { en: 'Rivers & Lakes',   pt: 'Rios e Lagos' },
  'lw.stage.rivers.desc':   { en: 'Water gathering into valleys and basins',
                              pt: 'Água juntando-se em vales e bacias' },
  'lw.stage.biomes':        { en: 'Landscapes',       pt: 'Paisagens' },
  'lw.stage.biomes.desc':   { en: 'Forest, desert, tundra, swamp',
                              pt: 'Floresta, deserto, tundra, pântano' },
  'lw.stage.peoples':       { en: 'Peoples',          pt: 'Povos' },
  'lw.stage.peoples.desc':  { en: 'Cultures and the settlements they found',
                              pt: 'Culturas e os assentamentos que fundam' },
  'lw.stage.realms':        { en: 'Realms',           pt: 'Reinos' },
  'lw.stage.realms.desc':   { en: 'Borders, capitals and governments',
                              pt: 'Fronteiras, capitais e governos' },
  'lw.stage.roads':         { en: 'Roads',            pt: 'Estradas' },
  'lw.stage.roads.desc':    { en: 'Trade routes between the settlements',
                              pt: 'Rotas de comércio entre os assentamentos' },
  'lw.stage.history':       { en: 'History',          pt: 'História' },
  'lw.stage.history.desc':  { en: 'A thousand years of war and succession',
                              pt: 'Mil anos de guerra e sucessão' },
  'lw.stage.final':         { en: 'Finished Map',     pt: 'Mapa Pronto' },
  'lw.stage.final.desc':    { en: 'Everything together, ready to label',
                              pt: 'Tudo junto, pronto para receber nomes' },

  // ---- living world: the six themes ----
  'lw.theme.classic':       { en: 'Classic fantasy',  pt: 'Fantasia clássica' },
  'lw.theme.classic.note':  { en: 'high fantasy',     pt: 'alta fantasia' },
  'lw.theme.nordic':        { en: 'Nordic',           pt: 'Nórdico' },
  'lw.theme.nordic.note':   { en: 'frost, longships and runes', pt: 'gelo, drakkars e runas' },
  'lw.theme.desert':        { en: 'Desert',           pt: 'Deserto' },
  'lw.theme.desert.note':   { en: 'caravans, oases and djinn',   pt: 'caravanas, oásis e gênios' },
  'lw.theme.arcane':        { en: 'Arcane',           pt: 'Arcano' },
  'lw.theme.arcane.note':   { en: 'floating towers and ley lines', pt: 'torres flutuantes e linhas de força' },
  'lw.theme.fallen':        { en: 'Fallen empire',    pt: 'Império caído' },
  'lw.theme.fallen.note':   { en: 'a collapsed empire and its scavengers', pt: 'um império desabado e os que o saqueiam' },
  'lw.theme.coastal':       { en: 'Coastal',          pt: 'Litorâneo' },
  'lw.theme.coastal.note':  { en: 'islands, sea kings and trade winds', pt: 'ilhas, reis do mar e ventos de comércio' },

  // ---- living world: the six temperaments ----
  'lw.temper.balanced':     { en: 'Balanced',   pt: 'Equilibrado' },
  'lw.temper.balanced.note':{ en: 'a bit of everything', pt: 'um pouco de tudo' },
  'lw.temper.warlike':      { en: 'Warlike',    pt: 'Guerreiro' },
  'lw.temper.warlike.note': { en: 'frequent wars, few treaties', pt: 'guerras frequentes, poucos tratados' },
  'lw.temper.mercantile':   { en: 'Mercantile', pt: 'Mercantil' },
  'lw.temper.mercantile.note': { en: 'trade routes and city leagues', pt: 'rotas de comércio e ligas de cidades' },
  'lw.temper.scholarly':    { en: 'Scholarly',  pt: 'Erudito' },
  'lw.temper.scholarly.note': { en: 'slow expansion, many discoveries', pt: 'expansão lenta, muitas descobertas' },
  'lw.temper.mystic':       { en: 'Mystic',     pt: 'Místico' },
  'lw.temper.mystic.note':  { en: 'omens, cults and strange ruins', pt: 'presságios, seitas e ruínas estranhas' },
  'lw.temper.isolated':     { en: 'Isolated',   pt: 'Isolado' },
  'lw.temper.isolated.note':{ en: 'few contacts, long peace', pt: 'poucos contatos, longa paz' },

  // ---- living world: cultures (traits) ----
  'lw.trait.seafaring':     { en: 'Seafaring',  pt: 'Marítimo' },
  'lw.trait.warlike':       { en: 'Warlike',    pt: 'Belicoso' },
  'lw.trait.scholarly':     { en: 'Scholarly',  pt: 'Erudito' },
  'lw.trait.nomadic':       { en: 'Nomadic',    pt: 'Nômade' },
  'lw.trait.devout':        { en: 'Devout',     pt: 'Devoto' },
  'lw.trait.mercantile':    { en: 'Mercantile', pt: 'Mercantil' },

  // ---- living world: governments ----
  'lw.gov.kingdom':         { en: 'Kingdom',        pt: 'Reino' },
  'lw.gov.empire':          { en: 'Empire',         pt: 'Império' },
  'lw.gov.republic':        { en: 'Republic',       pt: 'República' },
  'lw.gov.theocracy':       { en: 'Theocracy',      pt: 'Teocracia' },
  'lw.gov.confederacy':     { en: 'Confederacy',    pt: 'Confederação' },
  'lw.gov.freecities':      { en: 'Free Cities',    pt: 'Cidades Livres' },
  'lw.gov.sultanate':       { en: 'Sultanate',      pt: 'Sultanato' },
  'lw.gov.clans':           { en: 'Clans',          pt: 'Clãs' },
  'lw.gov.duchy':           { en: 'Duchy',          pt: 'Ducado' },
  'lw.gov.realm':           { en: 'Realm',          pt: 'Reino' },
  'lw.gov.march':           { en: 'March',          pt: 'Marca' },
  'lw.gov.jarldom':         { en: 'Jarldom',        pt: 'Jarlado' },
  'lw.gov.clan':            { en: 'Clan',           pt: 'Clã' },
  'lw.gov.hold':            { en: 'Hold',           pt: 'Domínio' },
  'lw.gov.thing':           { en: 'Thing',          pt: 'Assembleia' },
  'lw.gov.emirate':         { en: 'Emirate',        pt: 'Emirado' },
  'lw.gov.caravanleague':   { en: 'Caravan League', pt: 'Liga das Caravanas' },
  'lw.gov.tribe':           { en: 'Tribe',          pt: 'Tribo' },
  'lw.gov.conclave':        { en: 'Conclave',       pt: 'Conclave' },
  'lw.gov.arcanum':         { en: 'Arcanum',        pt: 'Arcano' },
  'lw.gov.circle':          { en: 'Circle',         pt: 'Círculo' },
  'lw.gov.dominion':        { en: 'Dominion',       pt: 'Domínio' },
  'lw.gov.remnant':         { en: 'Remnant',        pt: 'Remanescente' },
  'lw.gov.successorstate':  { en: 'Successor State', pt: 'Estado Sucessor' },
  'lw.gov.exarchate':       { en: 'Exarchate',      pt: 'Exarcado' },
  'lw.gov.freecompany':     { en: 'Free Company',   pt: 'Companhia Franca' },
  'lw.gov.seakingdom':      { en: 'Sea Kingdom',    pt: 'Reino do Mar' },
  'lw.gov.tradeleague':     { en: 'Trade League',   pt: 'Liga de Comércio' },
  'lw.gov.admiralty':       { en: 'Admiralty',      pt: 'Almirantado' },
  'lw.gov.isles':           { en: 'Isles',          pt: 'Ilhas' },
  'lw.gov.dynasty':         { en: 'Dynasty',        pt: 'Dinastia' },

  // ---- living world: place words ----
  'lw.place.keep':          { en: 'Keep',     pt: 'Forte' },
  'lw.place.vale':          { en: 'Vale',     pt: 'Vale' },
  'lw.place.hollow':        { en: 'Hollow',   pt: 'Covão' },
  'lw.place.crossing':      { en: 'Crossing', pt: 'Vau' },
  'lw.place.fjord':         { en: 'Fjord',    pt: 'Fiorde' },
  'lw.place.skar':          { en: 'Skar',     pt: 'Escarpa' },
  'lw.place.holm':          { en: 'Holm',     pt: 'Ilhote' },
  'lw.place.vik':           { en: 'Vik',      pt: 'Enseada' },
  'lw.place.oasis':         { en: 'Oasis',    pt: 'Oásis' },
  'lw.place.wadi':          { en: 'Wadi',     pt: 'Uádi' },
  'lw.place.souk':          { en: 'Souk',     pt: 'Souq' },
  'lw.place.erg':           { en: 'Erg',      pt: 'Ergue' },
  'lw.place.spire':         { en: 'Spire',    pt: 'Torre' },
  'lw.place.ley':           { en: 'Ley',      pt: 'Linha' },
  'lw.place.sigil':         { en: 'Sigil',    pt: 'Sigilo' },
  'lw.place.aether':        { en: 'Aether',   pt: 'Éter' },
  'lw.place.ruin':          { en: 'Ruin',     pt: 'Ruína' },
  'lw.place.ash':           { en: 'Ash',      pt: 'Cinza' },
  'lw.place.barren':        { en: 'Barren',   pt: 'Ermo' },
  'lw.place.relic':         { en: 'Relic',    pt: 'Relíquia' },
  'lw.place.harbour':       { en: 'Harbour',  pt: 'Porto' },
  'lw.place.sound':         { en: 'Sound',    pt: 'Estreito' },
  'lw.place.reach':         { en: 'Reach',    pt: 'Enseada' },
  'lw.place.bay':           { en: 'Bay',      pt: 'Baía' },

  // ---- living world: history events ----
  'lw.event.dynasty':       { en: '{y}, {old} ends; {house} takes the throne of {realm}.',
                              pt: '{y}, termina {old}; {house} sobe ao trono de {realm}.' },
  'lw.event.frontier':      { en: '{y}, {realm} expands its frontier ({n} districts).',
                              pt: '{y}, {realm} avança a fronteira ({n} distritos).' },
  'lw.event.population.grow':   { en: '{y}, {place} grows to {n} souls.',
                                  pt: '{y}, {place} cresce para {n} almas.' },
  'lw.event.population.decline':{ en: '{y}, {place} declines to {n} souls.',
                                  pt: '{y}, {place} murcha para {n} almas.' },
  'lw.event.conquest':      { en: '{y}, {strong} conquers {n} districts from {weak}.',
                              pt: '{y}, {strong} conquista {n} distritos de {weak}.' },
  'lw.event.council':       { en: '{y}, a great council convenes in {capital}; envoys from {n} realms attend.',
                              pt: '{y}, um grande conselho se reúne em {capital}; enviados de {n} reinos comparecem.' },

  // ---- living world: status lines ----
  'lw.status.done':         { en: 'Done, {name} generated. Open it in the editor or inspect stages.',
                              pt: 'Pronto, {name} foi gerado. Abra no editor ou inspecione as etapas.' },

  // ---- toasts ----
  'toast.generated':        { en: 'Random world generated, edit it freely!',
                              pt: 'Mundo sorteado, edite à vontade!' },
  'toast.saved':            { en: 'Saved to this browser', pt: 'Salvo neste navegador' },
  'toast.spriteuploaded':   { en: 'Sprite uploaded, click the map to place it',
                              pt: 'Estampa carregada, clique no mapa para posicionar' },
  'toast.autosaverestored': { en: 'Autosave restored from {time}',
                              pt: 'Rascunho restaurado de {time}' },

  // ---- the picker itself ----
  'lang.label':             { en: 'Language', pt: 'Idioma' },
  'lang.switched':          { en: 'Language: English', pt: 'Idioma: Português' },
};

/* ------------------------------- the engine ------------------------------- */

let _lang = null;

/* Which language this page runs in. Stored choice wins over the browser's own,
   because a person who picked Portuguese once should not have to pick it again
   every time the browser updates its locale. */
function detectLang(){
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if(q && LANGS_AVAILABLE.some(l => l.id === q)) return q;
  } catch(e){ /* a file:// URL with a strange query is not worth an exception */ }
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if(stored && LANGS_AVAILABLE.some(l => l.id === stored)) return stored;
  } catch(e){ /* private mode: storage can throw, and the app must still run */ }
  try {
    const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    for(const raw of list){
      const l = String(raw).toLowerCase();
      if(l.startsWith('pt')) return 'pt';
      if(l.startsWith('en')) return 'en';
    }
  } catch(e){}
  return 'en';
}
function getLang(){ if(!_lang) _lang = detectLang(); return _lang; }

/* t('key') is the whole API for static strings. t('key', {n: 3}) fills {n}.
   Falls back: chosen language -> English -> the key, so a missing translation
   degrades to a foreign word rather than to "undefined" or a blank button. */
function t(key, vars){
  const row = T[key];
  let s;
  if(!row) s = key;
  else s = row[getLang()] ?? row.en ?? key;
  if(vars) for(const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

/* Units, numbers and dates differ between the two languages, and "1,204 souls"
   written the Brazilian way is "1.204 almas". Everything that formats a count for
   a human goes through here. */
function fmtNum(n){ return Number(n).toLocaleString(getLang() === 'pt' ? 'pt-BR' : 'en-US'); }
function fmtList(items, conj){
  const c = conj ?? (getLang() === 'pt' ? ' e ' : ' and ');
  if(items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + c + items[items.length - 1];
}

/* The generated map has labels on it, and the article in front of a place name
   depends on the place: "Reino de Savelha" takes "de", "Ilhas de X" takes "das".
   A generator that concatenates "de " + name produces "de Ilhas de X". These
   helpers pick the preposition from the word the name starts with. */
function ptDe(name){
  const w = String(name).trim().toLowerCase();
  if(/^ilhas?\b/.test(w)) return 'das';
  if(/^(cidades|terras|marcas|terras altas|montanhas)\b/.test(w)) return 'das';
  if(/^clãs\b/.test(w)) return 'dos';
  if(/^(estados?|domínios?|reinos?|impérios?)\b/.test(w)) return 'dos';
  return 'de';
}
/* "Reino de X", "Reino das Ilhas de Y" — the one place a Portuguese title and a
   Portuguese place name are glued together. */
function ptTitle(titleKey, name){
  const title = t(titleKey);
  return title + ' ' + ptDe(name) + ' ' + name;
}

/* Applies the language to the DOM: every [data-i18n] node gets its text, every
   [data-i18n-attr] node gets its attribute (aria-label/title/placeholder). A
   language switch is a repaint, not a reload — the map being drawn must survive
   somebody flipping the language. */
function applyLang(root){
  const doc = root || (typeof document !== 'undefined' ? document : null);
  if(!doc) return;
  const lang = getLang();
  try { doc.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'; } catch(e){}
  doc.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    if(!k) return;
    const v = t(k);
    if(el.children.length === 0) el.textContent = v;
    else el.textContent = v;      // a translated string replaces its children by design
  });
  doc.querySelectorAll('[data-i18n-attr]').forEach(el => {
    // "aria-label:key.title;title:key.tip"
    el.getAttribute('data-i18n-attr').split(';').forEach(pair => {
      const [attr, key] = pair.split(':').map(s => s && s.trim());
      if(!attr || !key) return;
      /* A field's VALUE is translated only while it still holds the default:
         once somebody types a map name, no language switch may overwrite it. The
         default is remembered on the element the first time this runs. */
      if(attr === 'value'){
        if(el.__i18nDefault === undefined) el.__i18nDefault = el.value;
        const isDefault = el.value === el.__i18nDefault || el.value === '';
        el.__i18nDefault = t(key);
        if(isDefault) el.value = t(key);
        return;
      }
      el.setAttribute(attr, t(key));
    });
  });
  doc.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
  if(typeof translateEditorUi === 'function') translateEditorUi(doc);
  if(typeof translateDashboardUi === 'function') translateDashboardUi(doc);
  const heroImg = doc.getElementById && doc.getElementById('heroImg');
  if(heroImg){
    const wantSrc = getLang() === 'pt'
      ? (heroImg.dataset && heroImg.dataset.srcPt ? heroImg.dataset.srcPt : 'assets/hero-map-pt.jpg')
      : (heroImg.dataset && heroImg.dataset.srcEn ? heroImg.dataset.srcEn : 'assets/hero-map.jpg');
    const curSrc = heroImg.getAttribute('src');
    if(!curSrc || curSrc !== wantSrc) heroImg.setAttribute('src', wantSrc);
    heroImg.setAttribute('alt', getLang() === 'pt'
      ? 'Um mapa antigo de um mundo fictício, desenhado em tinta e aquarela'
      : 'An antique map of a made-up world, drawn in ink and watercolour');
  }
  // the title of the document too — it is the name in the browser tab
  try { doc.title = t('app.title'); } catch(e){}
  if(typeof refreshLangPicker === 'function') refreshLangPicker();
}

function setLang(id){
  if(!LANGS_AVAILABLE.some(l => l.id === id)) return false;
  _lang = id;
  try { localStorage.setItem(LANG_KEY, id); } catch(e){}
  applyLang();
  // anything that is not a DOM node with data-i18n has to be told: the generated
  // panel, the status bar, a selected object's name in the inspector
  if(typeof relayoutAfterLang === 'function') relayoutAfterLang();
  if(typeof render === 'function' && typeof S !== 'undefined' && S.objects) render();
  return true;
}

/* The picker. A <select> because it is one control, keyboard-native, and reads
   the same in both languages; it is filled from LANGS_AVAILABLE rather than
   hard-coded so a third language is a data change. */
function refreshLangPicker(){
  const sels = (typeof document !== 'undefined')
    ? document.querySelectorAll('#langSelect, #editorLangSelect') : [];
  sels.forEach(sel => {
    sel.innerHTML = '';
    LANGS_AVAILABLE.forEach(l => {
      const o = document.createElement('option');
      o.value = l.id; o.textContent = l.short;
      if(l.id === getLang()) o.selected = true;
      sel.appendChild(o);
    });
    sel.setAttribute('aria-label', t('lang.label'));
    sel.title = t('lang.label');
  });
}

/* Auto-detect at load. Deferred by a tick on purpose: this module runs before
   the template exists, so the DOM it wants to translate is not there yet. */
if(typeof document !== 'undefined'){
  const boot = () => {
    applyLang();
    document.querySelectorAll('#langSelect, #editorLangSelect').forEach(sel =>
      sel.addEventListener('change', () => setLang(sel.value)));
    const editor = document.getElementById('editor');
    const dashboard = document.getElementById('dashboard');
    if(typeof MutationObserver !== 'undefined'){
      if(editor){
        const mo = new MutationObserver(() => translateEditorUi(document));
        mo.observe(editor, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['title','aria-label','placeholder'] });
      }
      if(dashboard){
        const mo = new MutationObserver(() => translateDashboardUi(document));
        mo.observe(dashboard, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['title','aria-label','placeholder'] });
      }
    }
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
}
try {
  if(typeof window !== 'undefined'){
    window.t = t; window.setLang = setLang; window.getLang = getLang;
    window.applyLang = applyLang; window.fmtNum = fmtNum; window.fmtList = fmtList;
    window.ptDe = ptDe; window.ptTitle = ptTitle;
    window.LANGS_AVAILABLE = LANGS_AVAILABLE; window.T = T;
    window.refreshLangPicker = refreshLangPicker;
  }
} catch(e){}

/* --------------------- Portuguese-sounding names --------------------------

   The syllable pools the generator builds place names from are English-shaped:
   "Ael", "dor", "mir", "wyn", "eth". A Portuguese world does not borrow those
   sounds, it has its own: open vowels, "lh" and "nh", "-ão" endings, and names
   that end on the stressed vowel ("Savelha", "Corval", "Mirem").

   These pools are used ONLY when the language is Portuguese. That is the whole
   point of "sabor": the map a Brazilian generates is named in Portuguese sounds,
   while the same seed in English keeps the names it always had. The seed still
   decides everything else — the coastline, the number of settlements, the
   history — so a shared seed across the two languages makes the SAME world with
   a different accent, which is the honest behaviour for a bilingual app. */

/* A Portuguese toponym is a STEM plus an ENDING, not a stack of syllables.

   The generator's English names are built by concatenating syllables ("Kor" +
   "zan" + "ul" + "ak"). Run that recipe on Portuguese syllables and you get
   "Dracorrresinho" and "Lubeirial" — the vowel of one syllable collides with the
   vowel of the next, and the result reads as neither language. Portuguese
   toponyms are morphological: a stem that almost always ends in a consonant or a
   closed vowel, and a productive ending (-eiro, -al, -ão, -inha, -ada, -edo).

   So the pools below are stems, and the builder joins one, sometimes two, with a
   single ending. The stems are checked to end in a consonant or a nasal so the
   join never produces "aa" or "eia" by accident. */
const PT_STEM = ['Savelh','Corv','Mirel','Port','Barroc','Gav','Queir','Tav','Mont','Alvor','Castel','Font','Serr','Camp','Ribei','Estrel','Far','Luz','Marinh','Vilh','Redond','Granh','Torr','Prad','Avel','Siqueir','Fregues','Orvalh','Pedralh','Curvalh','Espinh','Zambuj','Alandr','Borb','Cerdeir','Douro','Fal','Figueir','Galeg','Junc','Louz','Maced','Noronh','Oliveir','Pereir','Quaresm','Rosmaninh','Sout','Tom','Val','Xav','Azeiteir','Bragan','Caminh','Dur','Ermid','Ferrei','Guimar','Herv','Lameir','Mend','Neiv','Odemir','Pinheir','Queim','Resend','Salv','Tavare','Urr','Vasc','Zebr'];
const PT_END = ['a','o','as','os','al','ais','ão','ões','inha','inho','ada','ado','edo','eda','eira','eiro','ela','elo','ense','ana','ânia','ura','agem','il','ilha','ume'];
/* Per-culture phonetic clusters (FB3): each culture favors a coherent subset of
   stems and endings so places belonging to the same people share an accent. */
const PT_CULTURES = [
  { stems:['Marinh','Port','Far','Ribei','Avel','Douro','Neiv','Luz','Salv','Vasc','Galeg','Fal','Alandr','Caminh'], ends:['eira','eiro','ilha','inha','inho','al','a','o','agem'] },
  { stems:['Serr','Mont','Pedralh','Barroc','Castel','Torr','Bragan','Dur','Redond','Granh','Ferrei','Maced','Tom'], ends:['edo','eda','al','ão','ões','ura','o','os','a'] },
  { stems:['Camp','Prad','Val','Font','Oliveir','Pinheir','Sout','Herv','Azeiteir','Pereir','Ermid','Fregues','Quaresm'], ends:['ada','ado','ela','elo','al','ais','a','as','eira'] },
  { stems:['Alvor','Estrel','Mirel','Savelh','Guimar','Noronh','Tavare','Vilh','Siqueir','Resend','Mend','Odemir','Borb'], ends:['ânia','ana','ense','il','a','o','eira','ela'] },
  { stems:['Corv','Espinh','Zambuj','Queim','Curvalh','Urr','Zebr','Xav','Gav','Queir','Tav','Barroc','Dur'], ends:['ão','ões','ume','agem','os','as','edo','o'] },
  { stems:['Figueir','Cerdeir','Lameir','Orvalh','Junc','Louz','Rosmaninh','Ribei','Font','Avel','Pinheir','Sout','Val'], ends:['eira','eiro','inha','inho','ais','al','edo','a'] }
];
/* Two stems only join cleanly when the first one ENDS in a vowel and the second
   does not double it: "Siqueira" + "Brandão" works, "Torres" + "Resende" gives
   "Torrresend". So the pair is filtered, not patched after the fact — fixing a
   name with a regex is how you get "Caminhão" out of "Caminho" + "ão". */
function ptName(r, lang){
  const endsVowel = s => /[aeiouáéíóúâêôãõ]$/i.test(s);
  const startsVowel = s => /^[aeiouáéíóúâêôãõ]/i.test(s);
  const cluster = (typeof lang === 'number' && isFinite(lang)) ? PT_CULTURES[Math.abs(lang) % PT_CULTURES.length] : null;
  const pickStem = () => (cluster && r() < 0.8) ? cluster.stems[Math.floor(r()*cluster.stems.length)] : PT_STEM[Math.floor(r()*PT_STEM.length)];
  const pickEnd = () => (cluster && r() < 0.8) ? cluster.ends[Math.floor(r()*cluster.ends.length)] : PT_END[Math.floor(r()*PT_END.length)];
  let stem = pickStem();
  if(r() < 0.24){
    const sLow = stem.toLowerCase();
    for(let t=0; t<12; t++){
      const two = pickStem();
      const tLow = two.toLowerCase();
      // Never repeat the same stem or share a 4-char prefix (prevents "Odemirodemiro").
      if(tLow === sLow || sLow.includes(tLow) || tLow.includes(sLow) || (sLow.length >= 4 && tLow.startsWith(sLow.slice(0,4)))) continue;
      // the join is clean when exactly one of the two sides is a vowel boundary
      if(endsVowel(stem) !== startsVowel(two)){ stem = stem + tLow; break; }
    }
  }
  let end = pickEnd();
  // Avoid echoing the end of the stem in the ending (e.g. "Vilhilha", "Oliveireira").
  const stLow = stem.toLowerCase();
  for(let t=0; t<8; t++){
    const eLow = end.toLowerCase();
    const echo = (eLow.length >= 3 && stLow.endsWith(eLow.slice(0, 3))) || (eLow.length >= 4 && stLow.endsWith(eLow.slice(1, 4)));
    if(!echo) break;
    end = pickEnd();
  }
  let n = stem + end;
  // one collision only, and only where it is a geminate the language allows
  n = n.replace(/([aeiouáéíóúâêôãõ])\1+/gi, '$1');
  // "Caminhão" is a word, not a myth: -inho/-ão stems keep their own vowel
  if(/nhão$/i.test(n)) n = n.slice(0, -4) + 'inhão';
  return n.charAt(0).toUpperCase() + n.slice(1);
}
// the words that go in front of a place: the vocabulary of a Portuguese map
const PT_REALM = ['Reino','Império','Ducado','Condado','Principado','República','Teocracia','Confederação','Cidades Livres','Sultanato','Marca','Senhorio','Coroa','Domínio','Jarlado','Assembleia','Emirado','Liga das Caravanas','Tribo','Conclave','Círculo','Estado Sucessor','Exarcado','Companhia Franca','Reino do Mar','Liga de Comércio','Almirantado','Ilhas'];
const PT_PLACE = ['Forte','Vale','Covão','Vau','Fiorde','Escarpa','Ilhote','Enseada','Oásis','Uádi','Souq','Torre','Ruína','Cinza','Ermo','Relíquia','Porto','Estreito','Baía','Serra','Campina','Ribeira','Foz','Cabo','Ponta','Lagoa','Charneca','Bosque','Passo','Refúgio'];
try { if(typeof window !== 'undefined'){ window.PT_STEM = PT_STEM; window.PT_END = PT_END; window.ptName = ptName; window.PT_REALM = PT_REALM; window.PT_PLACE = PT_PLACE; } } catch(e){}

/* The title in front of a realm's name. English glues with a space ("Duchy of
   Kaldur" is already inside the culture name in some paths, so here it is just
   "Duchy Kaldur"); Portuguese needs the article and the preposition, and which
   one depends on the name — "Reino de Kaldur", "Reino das Ilhas de Govailm". */
function govTitle(name, govKey){
  const title = t('lw.gov.' + govKey);
  if(getLang() === 'pt') return ptTitle('lw.gov.' + govKey, name);
  return title + ' ' + name;
}
try { if(typeof window !== 'undefined') window.govTitle = govTitle; } catch(e){}

/* Temperament traits are stored as the English word (it is a key: 'Seafaring'),
   and shown in the reader's language. Keeping the stored value English means a
   saved world keeps its meaning when the language is switched. */
function traitName(word){
  const map = { Seafaring:'seafaring', Warlike:'warlike', Scholarly:'scholarly',
                Nomadic:'nomadic', Devout:'devout', Mercantile:'mercantile' };
  const k = map[word];
  return k ? t('lw.trait.' + k) : word;
}
try { if(typeof window !== 'undefined') window.traitName = traitName; } catch(e){}

/* A themed world should not call every polity a "Kingdom": the theme's own words
   stand in (Jarldom, Emirate, Conclave...), translated. 'themed' is resolved here
   rather than in the generator so the generator never holds a word — it holds a
   choice. */
function themeTitle(name){
  const themeWords = {
    classic:['realm','march'], nordic:['jarldom','clan','hold','thing'],
    desert:['emirate','caravanleague','tribe'], arcane:['conclave','arcanum','circle','dominion'],
    fallen:['remnant','successorstate','exarchate','freecompany'],
    coastal:['seakingdom','tradeleague','admiralty','isles'],
  };
  const id = (typeof document !== 'undefined' && document.getElementById('lwTheme')?.value) || 'classic';
  const list = themeWords[id] || themeWords.classic;
  return govTitle(name, list[Math.floor(Math.random()*list.length)]);
}
try { if(typeof window !== 'undefined') window.themeTitle = themeTitle; } catch(e){}

T['lw.event.yearzero'] = { en: 'Year 0', pt: 'Ano 0' };
T['lw.event.founded'] = { en: '{list} founded.',
                          pt: 'fundam-se {list}.' };

/* A ruling house. English appends the word ("Kaldur Dynasty"); Portuguese puts it
   in front and links it: "Dinastia de Kaldur", "Dinastia dos Corval". The name the
   generator produced is a place-sounding stem, so the article is chosen the same
   way a title's is. */
function houseName(stem){
  if(getLang() === 'pt') return 'Dinastia ' + ptDe(stem) + ' ' + stem;
  return stem + ' Dynasty';
}
try { if(typeof window !== 'undefined') window.houseName = houseName; } catch(e){}

T['style.tag.grim']         = { en: 'For the grim ones',  pt: 'Para os sombrios' };
T['style.tag.coldfrontier'] = { en: 'Cold frontier',      pt: 'Fronteira fria' };
T['style.tag.sunandsand']   = { en: 'Sun and sand',       pt: 'Sol e areia' };
T['style.tag.deepcanopy']   = { en: 'Deep canopy',        pt: 'Dossel fechado' };
T['style.opens']            = { en: 'Opens the editor in this style.', pt: 'Abre o editor neste estilo.' };
T['style.dark.desc']        = { en: 'Black water, close horizons, coastlines that look like they bite.',
                                pt: 'Água preta, horizontes fechados, litorais que parecem morder.' };
T['style.desert.desc']      = { en: 'Sun-baked ground ringed by deep water. Empires living off rivers and wells.',
                                pt: 'Terra assada de sol cercada de água funda. Impérios que vivem de rios e poços.' };
T['style.forest.desc']      = { en: 'Woodland thick enough to hide a realm in. Green seas, greener land.',
                                pt: 'Mata fechada o bastante para esconder um reino. Mares verdes, terra mais verde ainda.' };

T['autosave.founddetail'] = { en: 'Draft found: {name}, saved {age} ({kb} KB).',
                              pt: 'Rascunho encontrado: {name}, salvo {age} ({kb} KB).' };

/* ---- the editor's map labels -------------------------------------------------
   The generated map names its six regions with the same vocabulary as the Living
   World's realms, because two naming systems in one app is one too many. */
T['map.kind.kingdom']       = { en: 'Kingdom of',       pt: 'Reino' };
T['map.kind.duchy']         = { en: 'Duchy of',         pt: 'Ducado' };
T['map.kind.freecities']    = { en: 'Free Cities of',   pt: 'Cidades Livres' };
T['map.kind.realm']         = { en: 'Realm of',         pt: 'Reino' };
T['map.kind.isles']         = { en: 'Isles of',         pt: 'Ilhas' };
T['map.kind.principality']  = { en: 'Principality of',  pt: 'Principado' };
T['map.kind.the']           = { en: 'The',              pt: 'As' };
T['map.suffix.wastes']      = { en: ', Wastes',   pt: ' Ermas' };
T['map.suffix.marches']     = { en: ', Marches',  pt: ' Fronteiriças' };
T['map.suffix.reach']       = { en: ', Reach',    pt: ' Distantes' };
T['map.suffix.expanse']     = { en: ', Expanse',  pt: ' Amplas' };
T['map.suffix.hinterland']  = { en: ', Hinterland', pt: ' do Interior' };
T['map.suffix.shore']       = { en: ', Shore',    pt: ' Costeiras' };

/* ---- the inventory (Objects panel) ---- */
T['obj.river']       = { en: 'River',   pt: 'Rio' };
T['obj.road']        = { en: 'Road',    pt: 'Estrada' };
T['road.track']      = { en: 'Cart track', pt: 'Trilha de carro' };
T['road.road']       = { en: 'Road',       pt: 'Estrada' };
T['road.highway']    = { en: 'Highway',    pt: 'Via principal' };
T['obj.labelkind']   = { en: 'Label',   pt: 'Texto' };
T['obj.roadkind']    = { en: 'Road',    pt: 'Estrada' };
T['obj.riverkind']   = { en: 'River',   pt: 'Rio' };
T['obj.nomatch']     = { en: 'Nothing matches {what}.',  pt: 'Nada corresponde a {what}.' };
T['obj.thisfilter']  = { en: 'this filter', pt: 'este filtro' };
T['obj.empty']       = { en: 'Nothing on the map yet. Pick a tool and click the map.',
                         pt: 'Nada no mapa ainda. Escolha uma ferramenta e clique no mapa.' };
T['obj.count']       = { en: '— {n} of {total}', pt: '— {n} de {total}' };

/* ---- living world: the configuration panel ---- */
T['lw.subtitle']       = { en: 'Living world generator', pt: 'Gerador de mundo vivo' };
T['lw.copyshare']      = { en: 'Copy Share Code',  pt: 'Copiar código' };
T['lw.exportmap']      = { en: 'Export Map PNG',   pt: 'Exportar mapa PNG' };
T['lw.exportpeoples']  = { en: 'Export Peoples PNG', pt: 'Exportar povos (PNG)' };
T['lw.exportrealms']   = { en: 'Export Realms PNG',  pt: 'Exportar reinos (PNG)' };
T['lw.exportheight']   = { en: 'Export Heightmap', pt: 'Exportar mapa de altura' };
T['toast.k.lw_map_exported'] = { en: 'Stylized map exported: {view}', pt: 'Mapa estilizado exportado: {view}' };
T['lw.openeditor']     = { en: 'Open in Editor →', pt: 'Abrir no editor →' };
T['lw.back']           = { en: '← Dashboard',      pt: '← Início' };
T['lw.name']           = { en: 'World name',       pt: 'Nome do mundo' };
T['lw.diceroll']       = { en: 'Roll a new seed',  pt: 'Sortear uma semente nova' };
T['lw.seednote']       = { en: 'The seed decides the world. Type a number to revisit a world you liked, or press Dice for a new one.',
                           pt: 'A semente decide o mundo. Digite um número para voltar a um mundo de que gostou, ou pressione Dado para uma nova.' };
T['lw.scalelabel']     = { en: 'Map proportion', pt: 'Proporção de mapa' };
T['lw.scale.continent']= { en: 'Continent — kingdoms & open seas', pt: 'Continente — reinos e mares abertos' };
T['lw.scale.regional'] = { en: 'Regional — valleys, provinces & roads', pt: 'Regional — vales, províncias e estradas' };
T['lw.scale.island']   = { en: 'Island — single isolated landmass', pt: 'Ilha — massa principal isolada' };
T['lw.scale.archipelago'] = { en: 'Archipelago — island chains & straits', pt: 'Arquipélago — cadeia de ilhas e estreitos' };
T['lw.scale.world']    = { en: 'World — multiple continents & oceans', pt: 'Mundo — vários continentes e oceanos' };
T['lw.plates']         = { en: 'Tectonic plates',   pt: 'Placas tectônicas' };
T['lw.plates.hint']    = { en: 'More plates means more, smaller land masses. The number of continents you get is shown in the summary.', pt: 'Mais placas significam mais massas de terra, menores. O número de continentes obtido aparece no resumo.' };
T['lw.land']           = { en: 'Land coverage',     pt: 'Cobertura de terra' };
T['lw.tect']           = { en: 'Mountain building', pt: 'Formação de montanhas' };
T['lw.ero']            = { en: 'Weathering',        pt: 'Intemperismo' };
T['lw.clim']           = { en: 'Climate (cold ↔ hot)', pt: 'Clima (frio ↔ quente)' };
T['lw.peoples']        = { en: 'Peoples',           pt: 'Povos' };
T['lw.cultmanual']     = { en: 'Create cultures by hand', pt: 'Criar culturas à mão' };
T['lw.culthint']       = { en: 'Leave this off and the generator invents the cultures. Turn it on to name them, choose their temperament and set how they regard one another.',
                           pt: 'Deixe desligado e o gerador inventa as culturas. Ligue para nomeá-las, escolher o temperamento e definir como elas se enxergam.' };
T['lw.cultadd']        = { en: '+ Add culture',    pt: '+ Adicionar cultura' };
T['lw.relations']      = { en: 'Relations',        pt: 'Relações' };
T['lw.histlen']        = { en: 'History length',   pt: 'Duração da história' };
T['lw.years']          = { en: 'years',            pt: 'anos' };
T['lw.temperlabel']    = { en: 'Civilisation temperament', pt: 'Temperamento da civilização' };
T['lw.themelabel']     = { en: 'Fantasy theme',    pt: 'Tema de fantasia' };
T['lw.acc.world']      = { en: 'World shape',      pt: 'Forma do mundo' };
T['lw.acc.world.sub']  = { en: 'plates, land, climate', pt: 'placas, terra, clima' };
T['lw.acc.peoples']    = { en: 'Peoples & temperament', pt: 'Povos e temperamento' };
T['lw.acc.peoples.sub']= { en: 'cultures, relations', pt: 'culturas, relações' };
T['lw.acc.history']    = { en: 'History',          pt: 'História' };
T['lw.acc.history.sub']= { en: 'length and tone',  pt: 'duração e tom' };
T['lw.ready']          = { en: 'Ready. Configure, then Generate.', pt: 'Pronto. Configure e depois gere.' };
T['lw.shareworld']     = { en: 'Share a world',    pt: 'Compartilhar um mundo' };
T['lw.pastecode']      = { en: 'Paste a code to import…', pt: 'Cole um código para importar…' };
T['lw.importlabel']    = { en: 'Share code to import', pt: 'Código de compartilhamento para importar' };
T['lw.import']         = { en: 'Import Code',      pt: 'Importar código' };
T['lw.sharehint']      = { en: 'Code = seed + settings. Same code → same world.',
                           pt: 'Código = semente + ajustes. Mesmo código → mesmo mundo.' };
T['lw.temper.balanced.opt']  = { en: 'Balanced — a bit of everything', pt: 'Equilibrado — um pouco de tudo' };
T['lw.temper.warlike.opt']   = { en: 'Warlike — many wars, few treaties', pt: 'Guerreiro — muitas guerras, poucos tratados' };
T['lw.temper.mercantile.opt']= { en: 'Mercantile — trade routes and city leagues', pt: 'Mercantil — rotas de comércio e ligas de cidades' };
T['lw.temper.scholarly.opt'] = { en: 'Scholarly — many discoveries, slow expansion', pt: 'Erudito — muitas descobertas, expansão lenta' };
T['lw.temper.mystic.opt']    = { en: 'Mystic — omens, cults, strange ruins', pt: 'Místico — presságios, seitas, ruínas estranhas' };
T['lw.temper.isolated.opt']  = { en: 'Isolated — few contacts, long peace', pt: 'Isolado — poucos contatos, longa paz' };
T['lw.theme.classic.opt']    = { en: 'Classic high fantasy', pt: 'Alta fantasia clássica' };
T['lw.theme.nordic.opt']     = { en: 'Nordic — frost, longships, runes', pt: 'Nórdico — gelo, drakkars, runas' };
T['lw.theme.desert.opt']     = { en: 'Desert — caravans, oases, djinn', pt: 'Deserto — caravanas, oásis, gênios' };
T['lw.theme.arcane.opt']     = { en: 'Arcane — floating towers, ley lines', pt: 'Arcano — torres flutuantes, linhas de força' };
T['lw.theme.fallen.opt']     = { en: 'Fallen empire — ruins, recolonisation', pt: 'Império caído — ruínas, recolonização' };
T['lw.theme.coastal.opt']    = { en: 'Coastal — islands, sea kings, trade winds', pt: 'Litorâneo — ilhas, reis do mar, ventos de comércio' };

/* ---- toasts ---- */
T['toast.k.built_in_layers_cannot_be_removed'] = { en: 'Built-in layers cannot be removed — hide or rename them in the Map tab', pt: 'Camadas nativas não podem ser removidas — oculte ou renomeie na aba Mapa' };
T['toast.k.light_shadow_layer_is_locked_unloc'] = { en: 'Light & Shadow layer is locked — unlock it in the Map tab', pt: 'A camada de luz e sombra está travada — destrave na aba Mapa' };
T['toast.k.living_world_opened_in_editor_scul'] = { en: 'Living world opened in editor, sculpt & label freely', pt: 'Mundo vivo aberto no editor, esculpa e rotule à vontade' };
T['toast.k.paths_layer_is_locked_or_hidden_ch'] = { en: 'Paths layer is locked or hidden — check the Map tab', pt: 'A camada de caminhos está travada ou oculta — confira na aba Mapa' };
T['toast.k.saved_the_autosave_draft_was_clear'] = { en: 'Saved (the autosave draft was cleared to make room)', pt: 'Salvo (o rascunho foi apagado para abrir espaço)' };
T['toast.k.no_map_saved_in_this_browser_yet_u'] = { en: 'No map saved in this browser yet — use Save first', pt: 'Nenhum mapa salvo neste navegador — use Salvar primeiro' };
T['toast.k.code_imported_press_generate_to_bu'] = { en: 'Code imported — press Generate to build the world', pt: 'Código importado — pressione Gerar para construir o mundo' };
T['toast.k.browser_storage_is_full_export_the'] = { en: 'Browser storage is full. Export the JSON instead.', pt: 'O armazenamento do navegador está cheio. Exporte o JSON.' };
T['toast.k.land_layer_is_locked_unlock_it_in'] = { en: 'Land layer is locked — unlock it in the Map tab', pt: 'A camada de terra está travada — destrave na aba Mapa' };
T['toast.k.pixel_sprite_saved_click_the_map_t'] = { en: 'Pixel sprite saved, click the map to place it', pt: 'Estampa de pixels salva, clique no mapa para posicionar' };
T['toast.k.random_world_generated_edit_it_fre'] = { en: 'Random world generated, edit it freely!', pt: 'Mundo sorteado, edite à vontade!' };
T['toast.k.label_removed_ctrl_z_brings_it_bac'] = { en: 'Label removed — Ctrl+Z brings it back', pt: 'Rótulo removido — Ctrl+Z traz de volta' };
T['toast.k.line_removed_ctrl_z_brings_it_back'] = { en: 'Line removed — Ctrl+Z brings it back', pt: 'Linha removida — Ctrl+Z traz de volta' };
T['help.title']       = { en: 'Help & Shortcuts', pt: 'Ajuda e atalhos' };
T['help.start.title'] = { en: 'Getting started:', pt: 'Para começar:' };
T['help.start.body']  = { en: 'Randomize for a ready-made world, or Land+ to sculpt. Paint terrain, place stamps/sprites, add labels, Export PNG.', pt: 'Use Sortear para um mundo pronto, ou Terra+ para esculpir. Pinte o terreno, posicione estampas, adicione rótulos e exporte em PNG.' };
T['help.spritepack']  = { en: 'Sprite Pack: click a PNG sprite, then click the map to place it. Scroll over a placed stamp to resize it. Upload your own PNG or draw one in the Pixel Editor.', pt: 'Pacote de estampas: clique em uma estampa e depois no mapa para posicioná-la. Use a roda do mouse sobre uma estampa para redimensionar. Envie seu PNG ou desenhe no Editor de Pixels.' };
T['help.naming.title'] = { en: 'How names are invented:', pt: 'Como os nomes são gerados:' };
T['help.naming.body']  = { en: 'each culture has its own phonetic signature (stems and endings) combined deterministically from the world seed, so the same seed always reproduces the same names.', pt: 'cada povo tem sua própria assinatura sonora (radicais e terminações) combinados de forma determinística a partir da seed do mundo, assim a mesma seed sempre reproduz os mesmos nomes.' };
T['lw.prog.plates']  = { en: 'Stage 1/10, Tectonic plates…', pt: 'Etapa 1/10, Placas tectônicas…' };
T['lw.prog.height']  = { en: 'Stage 2/10, Elevation & coastlines…', pt: 'Etapa 2/10, Relevo e litorais…' };
T['lw.prog.erosion'] = { en: 'Stage 3/10, Weathering & erosion…', pt: 'Etapa 3/10, Erosão e desgaste…' };
T['lw.prog.climate'] = { en: 'Stage 4/10, Climate (temp, winds, rain)…', pt: 'Etapa 4/10, Clima (temperatura, ventos, chuva)…' };
T['lw.prog.rivers']  = { en: 'Stage 5/10, Rivers & lakes…', pt: 'Etapa 5/10, Rios e lagos…' };
T['lw.prog.biomes']  = { en: 'Stage 6/10, Biomes…', pt: 'Etapa 6/10, Biomas…' };
T['lw.prog.peoples'] = { en: 'Stage 7/10, Peoples & settlements…', pt: 'Etapa 7/10, Povos e assentamentos…' };
T['lw.prog.realms']  = { en: 'Stage 8/10, Realms & borders…', pt: 'Etapa 8/10, Reinos e fronteiras…' };
T['lw.prog.roads']   = { en: 'Stage 9/10, Roads and trade routes…', pt: 'Etapa 9/10, Estradas e rotas comerciais…' };
T['lw.prog.history'] = { en: 'Stage 10/10, History simulation…', pt: 'Etapa 10/10, Simulação de história…' };
T['lw.targetcont']      = { en: 'Target continents', pt: 'Continentes alvo' };
T['lw.targetcont.auto'] = { en: 'Auto (from plates & land)', pt: 'Automático (pelas placas e terra)' };
T['lw.desc.title']      = { en: 'Describe your world (beta)', pt: 'Descrever seu mundo (beta)' };
T['lw.desc.ph']         = { en: 'Ex: 2 continents, C-shaped, mountains in the north, desert in the south, 4 peoples...', pt: 'Ex: 2 continentes, forma de C, montanhas ao norte, deserto ao sul, 4 povos...' };
T['lw.desc.apply']      = { en: 'Interpret & Generate', pt: 'Interpretar e gerar' };
T['lw.desc.clear']      = { en: 'Reset', pt: 'Limpar' };
T['lw.desc.aiopt']      = { en: 'Optional free AI key (uses your own key)', pt: 'Chave de IA gratuita opcional (sua própria chave)' };
T['lw.desc.aionlyrules']= { en: 'Offline rules only (no key)', pt: 'Apenas regras offline (sem chave)' };
T['lw.namelock']         = { en: 'Lock world name', pt: 'Travar nome do mundo' };
T['lw.namestyle']        = { en: 'Naming style', pt: 'Estilo de nomes' };
T['lw.namestyle.auto']   = { en: 'Auto (follows language & theme)', pt: 'Automático (segue idioma e tema)' };
T['lw.namestyle.pt']     = { en: 'Lusophone / Medieval PT', pt: 'Lusófono / Medieval PT' };
T['lw.namestyle.classic']= { en: 'High Fantasy', pt: 'Alta Fantasia' };
T['lw.namestyle.nordic'] = { en: 'Nordic / Runic', pt: 'Nórdico / Rúnico' };
T['lw.namestyle.desert'] = { en: 'Desert / Sands', pt: 'Deserto / Areias' };
T['lw.namestyle.arcane'] = { en: 'Arcane / Mystic', pt: 'Arcano / Místico' };
T['lw.desc.aiproxy']     = { en: 'Custom AI Proxy URL (no key)', pt: 'URL de Proxy de IA (sem chave)' };
T['lw.desc.proxyph']     = { en: 'https://your-worker.workers.dev/describe', pt: 'https://seu-worker.workers.dev/describe' };
T['lw.desc.keyph']       = { en: 'Paste your API key (stored only in this browser)', pt: 'Cole sua chave de API (salva apenas neste navegador)' };
T['roll.seed']           = { en: 'seed {seed}', pt: 'semente {seed}' };
T['roll.first']          = { en: 'first roll', pt: 'primeiro sorteio' };
T['roll.count']          = { en: '{n} rolls', pt: '{n} sorteios' };
T['roll.after']          = { en: 'Not the coast you wanted? Roll again, hold the dice down, or keep this one and edit it.', pt: 'Não era o litoral que você queria? Lance novamente, segure o botão ou mantenha este mapa para editar.' };
T['roll.preset.label']       = { en: 'World style', pt: 'Estilo do mundo' };
T['roll.preset.illustrated'] = { en: 'Illustrated Fantasy', pt: 'Fantasia Ilustrada' };
T['roll.preset.atlas_biomes'] = { en: 'Biome Atlas', pt: 'Atlas de Biomas' };
T['roll.preset.engraved']    = { en: 'Engraved Parchment', pt: 'Pergaminho Gravado' };
T['roll.preset.continental'] = { en: 'Continental Realism', pt: 'Realismo Continental' };
T['roll.preset.random']      = { en: 'Surprise me', pt: 'Sortear estilo' };
T['lw.canvas.ready']     = { en: 'Configure a world, then press Generate', pt: 'Configure o mundo e clique em Gerar' };
T['lw.cancelled']        = { en: 'Cancelled — the world was not finished. Press Generate to start again.', pt: 'Cancelado — o mundo não foi concluído. Clique em Gerar para recomeçar.' };
T['toast.k.desc_empty']       = { en: 'Write a short description of your world first', pt: 'Escreva uma breve descrição do seu mundo primeiro' };
T['toast.k.desc_nothing']     = { en: 'No known terms matched — try words like continents, archipelago, mountains north, desert, 4 peoples', pt: 'Nenhum termo reconhecido — tente palavras como continentes, arquipélago, montanhas ao norte, deserto, 4 povos' };
T['toast.k.desc_applied']     = { en: 'Applied {n} traits from your description', pt: '{n} características aplicadas a partir da descrição' };
T['toast.k.desc_ai_fallback'] = { en: 'AI unavailable — used offline rules instead', pt: 'IA indisponível — aplicadas as regras offline' };
T['toast.k.extmap_loaded']    = { en: 'External map loaded as tracing overlay', pt: 'Mapa externo carregado como camada de decalque' };
T['toast.k.extmap_invalid']   = { en: 'Could not read that image file', pt: 'Não foi possível ler esse arquivo de imagem' };
T['toast.k.extmap_extracted'] = { en: 'Land mask extracted from external map', pt: 'Máscara de terra extraída do mapa externo' };
T['toast.k.extmap_removed']   = { en: 'External map overlay removed', pt: 'Camada de mapa externo removida' };
T['toast.k.compass_move_armed'] = { en: 'Drag anywhere on the map to place the compass', pt: 'Arraste em qualquer ponto do mapa para posicionar a rosa dos ventos' };
T['toast.k.compass_moved_to_the_open_sea'] = { en: 'Compass moved to the open sea', pt: 'Rosa dos ventos movida para o mar aberto' };
T['toast.k.no_autosave_draft_to_restore'] = { en: 'No autosave draft to restore', pt: 'Não há rascunho para restaurar' };
T['toast.k.could_not_draw_the_hero'] = { en: "Could not draw the hero: ", pt: "Não foi possível desenhar o herói: " };
T['toast.k.autosave_restored_from'] = { en: "Autosave restored from ", pt: "Rascunho restaurado de " };
T['toast.k.new_world_seed'] = { en: "New world — seed ", pt: "Mundo novo — semente " };
T['toast.k.map_shape_set_to'] = { en: "Map shape set to ", pt: "Forma do mapa definida: " };
T['toast.k.heightmap_exported'] = { en: 'Heightmap exported', pt: 'Mapa de altura exportado' };
T['toast.k.loaded_saved_map'] = { en: 'Loaded saved map', pt: 'Mapa salvo carregado' };
T['toast.k.draft_discarded'] = { en: 'Draft discarded', pt: 'Rascunho descartado' };
T['toast.k.hero_drawn'] = { en: "Hero drawn: ", pt: "Herói desenhado: " };
T['toast.k.map_cleared'] = { en: 'Map cleared', pt: 'Mapa limpo' };
T['toast.k.layer_added'] = { en: 'Layer added', pt: 'Camada adicionada' };
T['toast.k.exported'] = { en: "Exported ", pt: "Exportado " };
T['toast.k.locked'] = { en: "Locked — ", pt: "Travado — " };
T['toast.k.removed'] = { en: "Removed ", pt: "Removido " };

T['toast.k.autosave_unreadable']            = { en: 'The autosave draft could not be read and was ignored', pt: 'O rascunho não pôde ser lido e foi ignorado' };
T['toast.k.text_tool_type_in_the_panel_th'] = { en: 'Text tool — type in the panel, then click where you want it', pt: 'Ferramenta Texto — digite no painel e clique onde quiser o rótulo' };
T['toast.k.unlocked']                       = { en: 'Unlocked — ',  pt: 'Destravado — ' };
T['toast.k.stamp_removed_ctrl_z_brings']    = { en: 'Stamp removed — Ctrl+Z brings it back', pt: 'Estampa removida — Ctrl+Z traz de volta' };
T['toast.k.shape_removed_ctrl_z_brings']    = { en: 'Shape removed — Ctrl+Z brings it back', pt: 'Forma removida — Ctrl+Z traz de volta' };
T['toast.k.world_unfinished']               = { en: 'That world was not finished — press Generate and let it reach the last stage', pt: 'Aquele mundo não terminou — pressione Gerar e deixe chegar à última etapa' };
T['toast.k.share_code_ready']               = { en: 'Share code ready: ', pt: 'Código pronto: ' };
T['toast.k.can_move_again'] = { en: ' can be moved again', pt: ' pode ser movido de novo' };

/* ---- editor surface ----------------------------------------------------
   The editor predates the language dictionary and writes many controls from
   small HTML strings in the tool panels. Keep the words and their translations
   here, and translate text nodes in place so ranges, live counters and controls
   keep their DOM and state. User-authored map labels and object-list rows are
   deliberately excluded. */
const UI_TEXT = {
  'Randomize':'Sortear','Save':'Salvar','Load':'Carregar','Clear':'Limpar','Export PNG':'Exportar PNG','← Dashboard':'← Início',
  'Undo':'Desfazer','↩ Undo':'↩ Desfazer','↪ Redo':'↪ Refazer','Select':'Selecionar','Pan':'Mover','Land +':'Terra +','Land −':'Terra −',
  'Brush':'Pincel','Erase':'Apagar','Stamp':'Estampa','Text':'Texto','River':'Rio','Road':'Estrada','Light':'Luz','Line':'Linha','Shape':'Forma','Grid':'Grade','Compass':'Bússola',
  'Select:':'Selecionar:','Tool':'Ferramenta','Map':'Mapa','Scene':'Cena','Brush size:':'Tamanho do pincel:','Land brush shape':'Formato do pincel de terra',
  'Edge — uneven outline, like a coastline':'Borda — contorno irregular, como um litoral','Circle — round, even outline':'Círculo — contorno redondo e regular',
  'Island — places a whole island at once':'Ilha — posiciona uma ilha inteira de uma vez','Edge roughness:':'Irregularidade da borda:',
  'Edge and Island paint a solid land mask, so the Opacity slider is ignored — a coastline is a silhouette, not a wash.':'Borda e Ilha pintam uma máscara sólida de terra; o controle de opacidade é ignorado — um litoral é uma silhueta, não uma mancha.',
  'Edge draws a ragged outline in two scales: long sweeps and small rocks. Drag slowly for detail, quickly to lay down a whole coast.':'Borda desenha um contorno irregular em duas escalas: trechos longos e pequenas rochas. Arraste devagar para detalhar; rápido para traçar um litoral inteiro.',
  'Opacity:':'Opacidade:','Hardness':'Dureza','Grassland':'Pradaria','Forest':'Floresta','Sand':'Areia','Desert':'Deserto','Snow':'Neve','Rock':'Rocha','Tundra':'Tundra','Swamp':'Pântano','Lava':'Lava','Shallows':'Águas rasas','Parchment':'Pergaminho',
  'Custom colour':'Cor personalizada','Paints with the same grain as the palette':'Pinta com a mesma textura da paleta','Paint only affects land. Sand works best along coasts.':'A pintura só afeta a terra. Areia funciona melhor junto ao litoral.',
  'Light type':'Tipo de luz','Warm glow — firelight, windows':'Brilho quente — fogo, janelas','Cold glow — moonlight, magic':'Brilho frio — luar, magia','Shade — darken an area':'Sombra — escurecer uma área','Paint':'Pintar','Light strength:':'Intensidade da luz:',
  'Light sits on its own layer above the map. Use Paint to add a glow or a shade, and Erase to remove either one. Stack several to build a night map or a lit harbour.':'A luz fica numa camada própria acima do mapa. Use Pintar para adicionar brilho ou sombra e Apagar para remover. Sobreponha várias marcas para criar um mapa noturno ou um porto iluminado.',
  'Stamp history':'Histórico de estampas','Place a stamp and it lands here, newest first, with its layer and how many times you used it. Click one to see every placement, each at its own size.':'Ao posicionar uma estampa, ela aparece aqui, da mais recente à mais antiga, com sua camada e quantidade de usos. Clique para ver cada ocorrência e seu tamanho.',
  'Find a stamp':'Encontrar uma estampa','All':'Todas','Camps':'Acampamentos','City Top-Down':'Cidade (Topo)','Flora':'Flora','Landforms':'Formas do relevo','Landmarks':'Marcos','Mythic':'Míticos','Regional':'Regional','Settlements':'Assentamentos','Travel':'Viagem',
  'Size':'Tamanho','Placement':'Posicionamento','Place: many':'Posicionar: vários','Tilt':'Inclinação','Mirror':'Espelhar','Depth':'Profundidade','Stamp depth layer':'Camada de profundidade da estampa',
  'Ground — under everything':'Solo — abaixo de tudo','Props — the standing objects':'Elementos — objetos em pé','Detail — small marks on top':'Detalhes — pequenas marcas por cima','Overlay — never covered':'Sobreposição — nunca coberta',
  'Place trees, rocks, buildings and ships — the things standing on the ground.':'Posicione árvores, rochas, construções e navios — elementos sobre o solo.',
  'Mountain':'Montanha','Snow Peak':'Pico nevado','Volcano':'Vulcão','Pine':'Pinheiro','Tree':'Árvore','Castle':'Castelo','City':'Cidade','Tower':'Torre','Bridge':'Ponte','Ship':'Navio','Dragon':'Dragão','Ruins':'Ruínas','Tent':'Tenda','Lighthouse':'Farol','Windmill':'Moinho de vento','Anchor':'Âncora','Village':'Vila','Town':'Povoado','Hamlet':'Aldeia','Gate':'Portão','Walls':'Muralhas','Obelisk':'Obelisco','Hills':'Colinas','Dunes':'Dunas','Mesa':'Meseta','Canyon':'Cânion','Cliffs':'Falésias','Glacier':'Geleira',
  'Detailed Village':'Vila Detalhada','Farmstead':'Fazenda','Crossroads':'Entroncamento','Enlarged Docks':'Docas Ampliadas','Local Landmark':'Marco Local',
  'Gable House':'Casa de Duas Águas','Thatch Cottage':'Cabana de Palha','L-Shaped House':'Casa em L','Sawmill':'Serraria','Warehouse':'Armazém','Timber Barn':'Celeiro de Madeira','Stone Watchtower':'Torre de Vigia','Atrium Villa':'Villa com Átrio','Classical Temple':'Templo Clássico','Bastion Fort':'Forte Bastião','Industrial Factory':'Fábrica Industrial','Rail Station':'Estação Ferroviária','High-Rise Tower':'Arranha-céu','Suburban House':'Casa Suburbana','Market Stalls':'Barracas de Mercado','Town Windmill':'Moinho de Vento (Topo)','Log Pile':'Pilha de Toras','Lumber Stack':'Tábuas Empilhadas','Log Raft':'Jangada de Toras','Timber Crane':'Guindaste de Madeira','Wooden Pier':'Píer de Madeira','River Barge':'Barcaça Fluvial','River Skiff':'Barco Fluvial','Freight Cart':'Carroça de Carga','Timber Bridge':'Ponte de Madeira','Stone Bridge':'Ponte de Pedra','Steel Truss Bridge':'Ponte Metálica','Plowed Field':'Campo Arado','Orchard Grove':'Pomar em Grade','Pine Cluster':'Bosque de Pinheiros','Tree Cluster':'Bosque de Árvores','Cliff Outcrop':'Afloramento de Falésia','Boulder Cluster':'Pedregulhos','Stone Well':'Poço de Pedra','Plaza Fountain':'Fonte de Praça','Chimney Smoke':'Fumaça de Chaminé',
  'Map subtheme':'Subtema do mapa','Standard — fantasy & world':'Padrão — fantasia e mundo','City Top-Down — hand-inked region':'Cidade (Topo) — região a nanquim','Choose City Top-Down to use slate water, worn dirt roads, soft ridge mist and matching vector stamps.':'Escolha Cidade (Topo) para usar água ardósia, estradas de terra com sulcos, névoa suave e estampas vetoriais correspondentes.',
  'Watercolour stamp pack — hand-painted, 256/128 px, in':'Pacote de estampas em aquarela — pintadas à mão, 256/128 px, em','Switching packs redraws the map with the other art; nothing you placed is lost.':'Trocar o pacote redesenha o mapa com a outra arte; nada do que você posicionou será perdido.',
  'Arrow keys walk the catalogue, Enter places the focused stamp and starts the Stamp tool.':'As setas percorrem o catálogo; Enter posiciona a estampa em foco e ativa a ferramenta Estampa.',
  'Upload Sprite':'Enviar estampa','Pixel Editor':'Editor de pixels','Selected stamp':'Estampa selecionada','Lock':'Travar','Duplicate':'Duplicar','Flip':'Espelhar','Delete':'Excluir','Scale':'Escala','Rotation':'Rotação','Move selected stamp to depth layer':'Mover a estampa selecionada para a camada de profundidade',
  'Cinzel, carved capitals':'Cinzel, capitulares entalhadas','IM Fell English, old print':'IM Fell English, impressão antiga','Uncial Antiqua, manuscript':'Uncial Antiqua, manuscrito','Pirata One, pirate hand':'Pirata One, escrita pirata','Georgia, book serif':'Georgia, serifada de livro','Palatino, humanist serif':'Palatino, serifada humanista',
  'Font size:':'Tamanho da fonte:','Label text':'Texto do rótulo','Size:':'Tamanho:','Colour':'Cor','Double-click any label on the map to edit it in place. Enter keeps the change, Escape drops it.':'Dê dois cliques em qualquer rótulo no mapa para editá-lo. Enter confirma a alteração; Esc cancela.','Delete label':'Excluir rótulo',
  'Drag on the map to draw a road. Each class has its own width, colour and surface, so a highway can be told from a farm track at a glance.':'Arraste no mapa para desenhar uma estrada. Cada classe tem largura, cor e superfície próprias, para distinguir uma rodovia de uma trilha de carroça.',
  'Road class':'Classe da estrada','Cart track':'Trilha de carroça','Light, winding':'Leve, sinuosa','Paved, dashed':'Pavimentada, tracejada','Highway':'Rodovia','Wide, solid':'Larga, contínua','Width:':'Largura:','Let roads wander':'Deixar as estradas sinuosas','A long road wanders more than a short one. Turn this off for a surveyed, straight road.':'Estradas longas ficam mais sinuosas que as curtas. Desative para traçar uma estrada reta e planejada.',
  'Drag on the map to draw. Lines take their colour and dash from below.':'Arraste no mapa para desenhar. As linhas usam a cor e o padrão definidos abaixo.','Line style':'Estilo da linha','Solid colour':'Cor sólida','Dashed':'Tracejada','Dotted':'Pontilhada','Line colour':'Cor da linha','Outline style':'Estilo do contorno','Outline colour':'Cor do contorno','Fill (shapes)':'Preenchimento (formas)','No fill':'Sem preenchimento','Terrain texture':'Textura do terreno','Forest Floor':'Chão de floresta','Parchment Land':'Terra de pergaminho','Fill opacity':'Opacidade do preenchimento','Texture scale':'Escala da textura',
  'Shape: click and drag to outline a region. Line: drag to draw. Shift+click an edge to add a point.':'Forma: clique e arraste para contornar uma região. Linha: arraste para desenhar. Shift+clique numa borda para adicionar um ponto.','Delete selected shape':'Excluir forma selecionada','Click and drag to outline a region. Shift+click an edge to add a point.':'Clique e arraste para contornar uma região. Shift+click an edge to add a point.',
  'Show grid':'Exibir grade','Grid shape':'Formato da grade','Square':'Quadrado','Diamond (45° rhombus)':'Losango (45°)','Hexagon':'Hexágono','Bubble (round)':'Bolhas (redondas)','Grid size':'Tamanho da grade','The grid is a guide, not ink: it never exports. Turn on Show grid, pick the cell shape and drag the size to fit the scale of your world.':'A grade é uma guia, não tinta: nunca aparece na exportação. Ative Exibir grade, escolha o formato das células e ajuste o tamanho à escala do mundo.',
  'Pan moves the view. Drag anywhere on the map to slide it, scroll to zoom at the pointer, and double-click to fit the whole sheet back in the window.':'Mover desloca a visualização. Arraste o mapa para movê-lo, role para aproximar no ponteiro e dê dois cliques para ajustar a folha à janela.','Fit to window':'Ajustar à janela','Reset zoom':'Redefinir zoom','Shortcuts':'Atalhos','Scroll':'Rolar','Zoom at pointer':'Zoom no ponteiro','Dbl-click':'Dois cliques',
  'Select moves what is already on the map. Click a stamp or a label to pick it up, drag to move it, and the arrows nudge it one pixel at a time.':'Selecionar move o que já está no mapa. Clique numa estampa ou num rótulo para selecioná-lo; arraste para mover ou use as setas para deslocar um pixel.',
  'Map element':'Elemento do mapa','Stamp options':'Opções da estampa','Shape options':'Opções da forma','Scroll over a stamp to resize it, or press Delete to remove the selection.':'Role sobre uma estampa para redimensioná-la ou pressione Delete para remover a seleção.','On the selected stamp':'Na estampa selecionada','Right-click':'Clique direito','Every verb on it':'Todas as ações','Lock / unlock':'Travar / destravar','Rename':'Renomear','Add to the selection':'Adicionar à seleção','Marquee':'Seleção retangular','Tools':'Ferramentas','Land':'Terra','Move view':'Mover visualização','This sheet':'Ajuda e atalhos',
  'Light & Shadow':'Luz e sombra','Open':'Visível','Locked':'Travado','Blend':'Mesclagem','Normal':'Normal','Multiply':'Multiplicar','Screen':'Tela','Overlay':'Sobrepor','Darken':'Escurecer','Filter':'Filtro','None':'Nenhum','Sepia':'Sépia','Grayscale':'Escala de cinza','Vintage':'Antigo','Cold':'Frio','Warm':'Quente','Inky':'Tinta','Faded':'Desbotado','Soft blur':'Desfoque suave','Night':'Noite','Labels':'Rótulos','Rivers & Roads':'Rios e estradas','Land & Terrain':'Terra e terreno','Water':'Água','+ Add layer':'+ Adicionar camada','Drag to reorder. Click a layer to select it, then set opacity and blending.':'Arraste para reordenar. Clique numa camada para selecioná-la e ajuste opacidade e mesclagem.',
  'Objects':'Objetos','Everything':'Tudo','Stamps':'Estampas','Roads & rivers':'Estradas e rios','Nothing on the map yet. Pick a tool and click the map.':'Ainda não há nada no mapa. Escolha uma ferramenta e clique no mapa.',
  'Frame':'Moldura','Gold — warm paper, scroll corners':'Dourada — papel quente, cantos enrolados','Ink — narrow, printed, corner ticks':'Tinta — estreita, impressa, cantos marcados','Plate mark — wide cream, fine double rule':'Prancha — creme larga, filete duplo','None — the map runs to the edge':'Nenhuma — o mapa vai até a borda','Choose a frame to set the paper margin as well as the rules — your drawing area changes with it.':'Escolha uma moldura para definir as margens do papel e os filetes — a área de desenho também muda.',
  'Compass size:':'Tamanho da bússola:','% of the width':'% da largura','Compass rotation:':'Rotação da bússola:','Rhumb lines':'Linhas de rumo','With the Select tool, drag the ring of the rose. With any other tool, press "Move on the map" and drag anywhere. It stays inside the frame.':'Com a ferramenta Selecionar, arraste o anel da rosa. Com qualquer outra ferramenta, toque em "Mover no mapa" e arraste em qualquer ponto. Ela permanece dentro da moldura.','Move on the map':'Mover no mapa','Compass position X:':'Posição X da rosa:','Compass position Y:':'Posição Y da rosa:','Place at the open sea':'Posicionar em mar aberto','Grid: off. Turn it on with the Grid tool in the toolbar.':'Grade: desligada. Ative-a na ferramenta Grade da barra de ferramentas.','Compass rose':'Rosa dos ventos','Map title cartouche':'Cartucho do título do mapa','Aged parchment (grain, folds, stains)':'Pergaminho envelhecido (textura, dobras, manchas)',
  'Map shape':'Formato do mapa','16:10 landscape (default)':'16:10 paisagem (padrão)','16:9 widescreen':'16:9 panorâmico','4:3 classic':'4:3 clássico','2:1 panorama':'2:1 panorama','1:1 square (city maps)':'1:1 quadrado (mapas de cidades)','3:4 portrait (book page)':'3:4 retrato (página de livro)','Export width':'Largura da exportação','2048 px (fast)':'2048 px (rápido)','4096 px (4K, print)':'4096 px (4K, impressão)','6144 px':'6144 px','8000 px (8K, poster)':'8000 px (8K, pôster)','Export JPG':'Exportar JPG','Save JSON':'Salvar JSON','Save stores to this browser. Changing map shape resizes the canvas and clears the current drawing. Uploaded custom sprites persist for this session.':'Salvar guarda os dados neste navegador. Mudar o formato redimensiona a tela e apaga o desenho atual. Estampas enviadas ficam disponíveis nesta sessão.',
  'Stamp':'Estampa','Text':'Texto','River':'Rio','Road':'Estrada','Light':'Luz','Line':'Linha','Shape':'Forma','Select':'Selecionar','Pan':'Mover','Grid':'Grade','Compass':'Bússola',
  'Fantasy World, teal seas, parchment land':'Mundo fantástico, mares verde-azulados, terra de pergaminho','Dark Fantasy, midnight seas':'Fantasia sombria, mares da meia-noite','Vintage, sepia old map':'Antigo, mapa sépia','Arctic, pale ice seas':'Ártico, mares de gelo pálido','Desert World, warm seas':'Mundo desértico, mares quentes','Elven Forest, deep green seas':'Floresta élfica, mares verde-escuros'
};
function _uiTextPt(s){
  s = String(s).replace(/\s+/g,' ').trim();
  if(UI_TEXT[s]) return UI_TEXT[s];
  let m = s.match(/^(All|Camps|City Top-Down|Flora|Landforms|Landmarks|Mythic|Regional|Settlements|Travel|Buildings|Civic & Defense|Harbour & Industry|Bridges & Transport|Fields & Nature|Props & FX|Custom) \((\d+)\)$/);
  if(m){
    const names={
      All:'Todas',
      Camps:'Acampamentos',
      'City Top-Down':'Cidade (Topo)',
      Flora:'Flora',
      Landforms:'Relevo',
      Landmarks:'Marcos',
      Mythic:'Míticos',
      Regional:'Regional',
      Settlements:'Assentamentos',
      Travel:'Viagem',
      Buildings:'Edifícios',
      'Civic & Defense':'Cívico & Defesa',
      'Harbour & Industry':'Porto & Indústria',
      'Bridges & Transport':'Pontes & Transporte',
      'Fields & Nature':'Campos & Natureza',
      'Props & FX':'Detalhes & Efeitos',
      Custom:'Personalizadas'
    };
    return names[m[1]]+' ('+m[2]+')';
  }
  m = s.match(/^seed (\d+)$/i);
  if(m) return 'semente '+m[1];
  if(s==='first roll') return 'primeiro sorteio';
  m = s.match(/^(\d+) stamps?( shown)?$/);
  if(m) return m[1] + (m[1]==='1' ? ' estampa' : ' estampas') + (m[2] ? (m[1]==='1' ? ' exibida' : ' exibidas') : '');
  m = s.match(/^(All bands|Ground|Props|Detail|Heraldry|Overlay) \((\d+)\)$/);
  if(m){ const names={'All bands':'Todas as camadas',Ground:'Solo',Props:'Elementos',Detail:'Detalhes',Heraldry:'Heráldica',Overlay:'Sobreposição'}; return names[m[1]]+' ('+m[2]+')'; }
  return s;
}
function translateEditorUi(root){
  const editor = (root && root.nodeType === 1 && root.id !== 'editor' && root.closest && root.closest('#editor'))
    ? root
    : (root || document).querySelector('#editor');
  if(!editor) return;
  const excluded = n => n && n.closest('#objectList, #recentStamps, .obj-row, .map-label, #mapName');
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  for(const node of nodes){
    if(excluded(node.parentElement)) continue;
    if(node.__rfEditorSource === undefined ||
       (node.__rfEditorLast !== undefined && node.nodeValue !== node.__rfEditorLast))
      node.__rfEditorSource = node.nodeValue;  // app code changed this live label
    const source = node.__rfEditorSource;
    const leading = (source.match(/^\s*/) || [''])[0], trailing=(source.match(/\s*$/)||[''])[0];
    const core = source.trim(); if(!core) continue;
    const translated = getLang()==='pt' ? _uiTextPt(core) : core;
    const target = leading + translated + trailing;
    if(node.nodeValue !== target) node.nodeValue = target;
    node.__rfEditorLast = target;
  }
  const attrNames=['title','aria-label','placeholder'];
  editor.querySelectorAll('*').forEach(el=>{
    if(excluded(el)) return;
    el.__rfEditorAttrs ||= {}; el.__rfEditorLastAttrs ||= {};
    for(const a of attrNames){
      if(!el.hasAttribute(a)) continue;
      const current=el.getAttribute(a);
      if(el.__rfEditorAttrs[a] === undefined ||
         (el.__rfEditorLastAttrs[a] !== undefined && current !== el.__rfEditorLastAttrs[a]))
        el.__rfEditorAttrs[a]=current;
      const original=el.__rfEditorAttrs[a], value=getLang()==='pt' ? _uiTextPt(original) : original;
      if(current!==value) el.setAttribute(a,value);
      el.__rfEditorLastAttrs[a]=value;
    }
  });
}
Object.assign(UI_TEXT, {
  'drag a box over empty ground to catch every stamp inside it, Shift+click to add one by one, Delete to remove them all. Click empty space to deselect.':'arraste um retângulo sobre uma área vazia para selecionar todas as estampas dentro dele; Shift+clique para adicionar uma a uma; Delete para removê-las. Clique no vazio para cancelar a seleção.',
  'Ground':'Solo','Props':'Elementos','Detail':'Detalhes','Heraldry':'Heráldica','Overlay':'Sobreposição','Del':'Delete','Shift+click':'Shift+clique','Drag':'Arrastar','Space':'Espaço',
  'Options':'Opções','Actions':'Ações','Tool:':'Ferramenta:','Cursor:':'Cursor:','Objects:':'Objetos:','Labels:':'Rótulos:','Sprites loaded:':'Estampas carregadas:',
  'lock':'travar','rename':'renomear','delete':'excluir','add':'adicionar','all keys':'todas as teclas','undo':'desfazer','Ctrl+Z':'Ctrl+Z','select':'selecionar',
  'Arctic':'Ártico','Parchment Land':'Terra de pergaminho','Dunes':'Dunas','Mesa':'Meseta','Canyon':'Cânion','Cliffs':'Falésias','Glacier':'Geleira',
  'Pan moves the view.':'Mover desloca a visualização.'
});
Object.assign(UI_TEXT, {
  'Opacity':'Opacidade','Stamps: Overlay':'Estampas: sobreposição','Stamps: Detail':'Estampas: detalhes',
  'Stamps: Props':'Estampas: elementos','Stamps: Heraldry':'Estampas: heráldica','Stamps: Ground':'Estampas: solo',
  'Presentation mode (F)':'Modo apresentação (F)',
  'Exit presentation (Esc)':'Sair da apresentação (Esc)',
  'Exit presentation mode (Esc / F)':'Sair do modo apresentação (Esc / F)',
  'Presentation mode':'Modo apresentação',
  'Measure distance (M)':'Medir distância (M)',
  'Measure distance':'Medir distância',
  'Click points on the map to measure distance':'Clique em pontos no mapa para medir a distância',
  'Exit ruler (Esc / M)':'Sair da régua (Esc / M)',
  'Done':'Concluir',
  'Import Heightmap':'Importar mapa de altura',
  'Lore':'Lore',
  'Atlas index':'Índice do Atlas',
  '+ New entry':'+ Nova ficha',
  'Search places, tags…':'Buscar locais, tags…',
  'All types':'Todos os tipos',
  'Realm':'Reino',
  'City':'Cidade',
  'Location':'Local',
  'Landmark':'Marco',
  'Faction':'Facção',
  'Character':'Personagem',
  'Mystery':'Mistério',
  'No lore entries yet. Select a place or click New entry to attach notes to this map.':'Nenhuma ficha ainda. Selecione um local ou clique em + Nova ficha para anexar notas ao mapa.',
  'Title':'Título',
  'Place or character name':'Nome do local ou personagem',
  'Category':'Categoria',
  'Tags':'Tags',
  'port, trade':'porto, comércio',
  'Public lore (use @Name to link)':'Lore pública (use @Nome para ligar)',
  'History, landmarks, rumours…':'História, marcos, rumores…',
  'GM Secrets (private)':'Segredos do Mestre (privado)',
  'Hidden plots, traps, true motives…':'Tramas ocultas, armadilhas, segredos…',
  'Select a stamp or label and click Link selection to pin this card on the map.':'Selecione uma estampa ou rótulo e clique em Vincular seleção para fixar esta ficha no mapa.',
  'Focus on map':'Focar no mapa',
  'Link selection':'Vincular seleção',
  'Pick an entry above to read or edit its card.':'Escolha uma ficha acima para ler ou editar.',
  'Pinned routes':'Rotas fixadas',
  'Use the ruler (M) and click Pin route to draw a journey with travel days on the map.':'Use a régua (M) e clique em Fixar rota para desenhar uma jornada com dias de viagem no mapa.',
  'Gazetteer':'Gazetteer',
  'Include GM secrets':'Incluir segredos do Mestre',
  'Export Gazetteer (.md)':'Exportar Gazetteer (.md)',
  'Map style':'Estilo do mapa',
  'Map look':'Estilo visual',
  'Vivid — full colour watercolour':'Colorido — aquarela completa',
  'Ink — black & white book map':'Tinta — mapa de livro em P&B',
  'Engraved — old copper etching':'Gravura — água-forte antiga',
  'Parchment — warm hand-tinted sepia':'Pergaminho — sépia suave',
  'Political Atlas — vivid borders & tones':'Atlas político — fronteiras vivas',
  'Switch the look at any time without losing your coastline, stamps or labels.':'Troque o estilo visual a qualquer hora sem perder litoral, estampas ou rótulos.',
  'Pin route':'Fixar rota',
  'Save this journey on the map':'Salvar esta jornada no mapa',
  'Horse':'Cavalo',
  'Foot':'A pé',
  'Ship':'Navio',
  'Export Pack':'Exportar pacote',
  'Import Pack':'Importar pacote',
  'Export Preset':'Exportar preset',
  'Import Preset':'Importar preset',
  'Open external map':'Abrir mapa externo',
  'Show tracing overlay':'Mostrar camada de decalque',
  'Overlay opacity:':'Opacidade do decalque:',
  'Include in export':'Incluir na exportação',
  'Land/sea threshold:':'Limiar terra/mar:',
  'Invert (dark = land)':'Inverter (escuro = terra)',
  'Extract land':'Extrair terra',
  'Remove image':'Remover imagem',
  'Free position (outside frame)':'Posição livre (fora da moldura)',
  'Custom palette':'Paleta personalizada',
  'Shallow water':'Água rasa',
  'Mid water':'Água média',
  'Deep sea':'Mar profundo',
  'Border':'Moldura',
  'Reset palette':'Restaurar paleta',
  'Help & Shortcuts':'Ajuda e atalhos',
  'Toggle tools drawer':'Abrir/fechar gaveta de ferramentas',
  'Toggle options drawer':'Abrir/fechar gaveta de opções',
  'Getting started:':'Para começar:',
  'Randomize for a ready-made world, or Land+ to sculpt. Paint terrain, place stamps/sprites, add labels, Export PNG.':'Use Sortear para um mundo pronto, ou Terra+ para esculpir. Pinte o terreno, posicione estampas, adicione rótulos e exporte em PNG.',
  'Sprite Pack: click a PNG sprite, then click the map to place it. Scroll over a placed stamp to resize it. Upload your own PNG or draw one in the Pixel Editor.':'Pacote de estampas: clique em uma estampa e depois no mapa para posicioná-la. Use a roda do mouse sobre uma estampa para redimensionar. Envie seu PNG ou desenhe no Editor de Pixels.',
  'Follow relief automatically (click source)':'Seguir relevo automaticamente (clique na nascente)',
  'Turn this on and click a mountain or ridge to trace a river downhill to the sea.':'Ative esta opção e clique em uma montanha ou crista para traçar um rio descendo até o mar.',
  'Book print studio (300 DPI)':'Estúdio de impressão de livro (300 DPI)',
  'Print format':'Formato de impressão',
  '6×9" Double spread (3600×2700)':'6×9" Página dupla (3600×2700)',
  '6×9" Single page (1800×2700)':'6×9" Página simples (1800×2700)',
  'A4 Landscape (3508×2480)':'A4 Paisagem (3508×2480)',
  'A5 Landscape (2480×1748)':'A5 Paisagem (2480×1748)',
  'Show spine fold guide':'Mostrar guia da dobra da lombada',
  'High-contrast B&W interior':'Miolo P&B de alto contraste',
  'Export for print (300 DPI)':'Exportar para impressão (300 DPI)',
  'Turn on Show spine fold guide to keep town names clear of the book crease before exporting.':'Ative Mostrar guia da dobra da lombada para manter nomes de cidades longe do vinco do livro antes de exportar.'
});
T['print.spine_badge'] = { en:'Spine fold', pt:'Dobra da lombada' };
T['toast.k.river_start_on_land'] = { en:'Click on land (a mountain or ridge) to start a river', pt:'Clique em terra (uma montanha ou crista) para iniciar o rio' };
T['toast.k.river_traced'] = { en:'River traced downhill to the coast ({pts} points)', pt:'Rio traçado relevo abaixo até a costa ({pts} pontos)' };
T['toast.k.print_exported'] = { en:'Book print exported at 300 DPI ({w} × {h} px)', pt:'Impressão de livro exportada em 300 DPI ({w} × {h} px)' };
T['toast.k.heightmap_imported'] = { en:'Heightmap imported — coastline & relief sculpted', pt:'Mapa de altura importado — litoral e relevo esculpidos' };
T['toast.k.heightmap_invalid']  = { en:'That file could not be read as a heightmap image', pt:'Não foi possível ler esse arquivo como imagem de mapa de altura' };
T['toast.k.stamp_pack_empty']    = { en:'Upload or draw at least one custom stamp before exporting a pack', pt:'Envie ou desenhe ao menos uma estampa personalizada antes de exportar o pacote' };
T['toast.k.stamp_pack_exported'] = { en:'Stamp pack exported ({count} custom stamps)', pt:'Pacote de estampas exportado ({count} estampas personalizadas)' };
T['toast.k.stamp_pack_imported'] = { en:'Imported {count} custom stamp(s) from pack', pt:'{count} estampa(s) personalizada(s) importada(s) do pacote' };
T['toast.k.stamp_pack_invalid']  = { en:'Could not read that stamp pack — export a pack from RealmForge and try again', pt:'Não foi possível ler este pacote de estampas — exporte um pacote pelo RealmForge e tente novamente' };
T['toast.k.preset_exported']     = { en:'Style preset exported: {name}', pt:'Preset de estilo exportado: {name}' };
T['toast.k.preset_imported']     = { en:'Style preset applied: {name}', pt:'Preset de estilo aplicado: {name}' };
T['toast.k.preset_invalid']      = { en:'Could not read that style preset — export a preset from RealmForge and try again', pt:'Não foi possível ler este preset de estilo — exporte um preset pelo RealmForge e tente novamente' };
T['measure.prompt'] = { en:'Click points on the map to measure distance', pt:'Clique em pontos no mapa para medir a distância' };
T['measure.readout'] = { en:'{dist} {unit} · Foot {foot} · Horse {horse} · Ship {ship}', pt:'{dist} {unit} · A pé {foot} · Cavalo {horse} · Navio {ship}' };
T['measure.days'] = { en:'{n} d', pt:'{n} d' };
T['measure.hours'] = { en:'{n} h', pt:'{n} h' };
T['measure.unit.mi'] = { en:'mi', pt:'mi' };
T['measure.unit.km'] = { en:'km', pt:'km' };
T['measure.unit.leagues'] = { en:'leagues', pt:'léguas' };
T['route.mode.horse'] = { en:'Horse', pt:'Cavalo' };
T['route.mode.foot']  = { en:'Foot',  pt:'A pé' };
T['route.mode.ship']  = { en:'Ship',  pt:'Navio' };
T['lore.cat.location']  = { en:'Location',  pt:'Local' };
T['lore.cat.realm']     = { en:'Realm',     pt:'Reino' };
T['lore.cat.city']      = { en:'City',      pt:'Cidade' };
T['lore.cat.landmark']  = { en:'Landmark',  pt:'Marco' };
T['lore.cat.faction']   = { en:'Faction',   pt:'Facção' };
T['lore.cat.character'] = { en:'Character', pt:'Personagem' };
T['lore.cat.mystery']   = { en:'Mystery',   pt:'Mistério' };
T['lore.empty'] = { en:'No lore entries yet. Select a place or click New entry to attach notes to this map.', pt:'Nenhuma ficha ainda. Selecione um local ou clique em + Nova ficha para anexar notas ao mapa.' };
T['lore.no_matches'] = { en:'No lore entries match that filter.', pt:'Nenhuma ficha corresponde a esse filtro.' };
T['lore.untitled'] = { en:'Untitled entry', pt:'Ficha sem título' };
T['lore.new_default_title'] = { en:'New place', pt:'Novo local' };
T['lore.linked_at'] = { en:'Pinned at ({x}, {y}) on the map.', pt:'Fixado em ({x}, {y}) no mapa.' };
T['lore.unlinked'] = { en:'Not pinned on map yet. Select a stamp or label and click Link selection.', pt:'Ainda não vinculado ao mapa. Selecione uma estampa ou rótulo e clique em Vincular seleção.' };
T['lore.mentions'] = { en:'Links', pt:'Ligações' };
T['lore.route_default'] = { en:'Journey', pt:'Jornada' };
T['lore.show'] = { en:'Show', pt:'Mostrar' };
T['lore.hide'] = { en:'Hide', pt:'Ocultar' };
T['lore.delete_route'] = { en:'Delete route', pt:'Excluir rota' };
T['lore.secret_label'] = { en:'GM Secret', pt:'Segredo do Mestre' };
T['lore.routes_heading'] = { en:'Travel Routes', pt:'Rotas de Viagem' };
T['lore.toponyms_heading'] = { en:'Map Toponyms', pt:'Topônimos do Mapa' };
T['lore.lw_realm_desc'] = { en:'Capital: {cap}. Culture trait: {trait}. Holds {count} settlements across the realm.', pt:'Capital: {cap}. Traço cultural: {trait}. Reúne {count} assentamentos pelo reino.' };
T['lore.lw_city_desc'] = { en:'Settlement ({type}) belonging to {realm}.', pt:'Assentamento ({type}) pertencente a {realm}.' };
T['toast.k.route_need_two_points'] = { en:'Click at least two points with the ruler before pinning a route', pt:'Marque pelo menos dois pontos com a régua antes de fixar uma rota' };
T['toast.k.route_pinned'] = { en:'Route pinned on the map ({dist} · {days})', pt:'Rota fixada no mapa ({dist} · {days})' };
T['toast.k.gazetteer_exported'] = { en:'Gazetteer Markdown (.md) exported', pt:'Gazetteer em Markdown (.md) exportado' };
T['toast.k.lore_select_element'] = { en:'Select a stamp or label on the map first', pt:'Selecione primeiro uma estampa ou rótulo no mapa' };
T['toast.k.lore_linked'] = { en:'Lore card linked to the selected map element', pt:'Ficha de Lore vinculada ao elemento selecionado no mapa' };
T['toast.k.locked_until_unlocked'] = { en:'{name} stays put until you unlock it', pt:'{name} fica no lugar até você destravá-lo' };
T['toast.k.bad_share_code'] = { en:'That code could not be read — check it was copied whole', pt:'Não foi possível ler o código — confira se ele foi copiado por inteiro' };
T['toast.k.select_shape_first'] = { en:'Select a shape first, then open its options', pt:'Selecione uma forma antes de abrir as opções' };
T['toast.k.select_stamp_first'] = { en:'Select a stamp first, then open its options', pt:'Selecione uma estampa antes de abrir as opções' };
T['toast.k.stamp_moved_to'] = { en:'Stamp moved to {band}', pt:'Estampa movida para {band}' };
T['toast.k.locked_stays_put'] = { en:'{name} stays put', pt:'{name} está travado' };
T['toast.k.unlocked_can_move'] = { en:'{name} can be moved', pt:'{name} pode ser movido' };
T['toast.k.saved_to_browser'] = { en:'Saved to this browser', pt:'Salvo neste navegador' };
T['toast.k.export_size_too_large'] = { en:'That size is too large — pick the next size down', pt:'Esse tamanho é grande demais — escolha o próximo menor' };
T['toast.k.exported_size'] = { en:'Exported {size} × {height} {type}', pt:'Exportado {size} × {height} {type}' };
T['toast.k.map_shape_set_to'] = { en:'Map shape set to {shape}', pt:'Formato do mapa definido: {shape}' };
T['toast.k.sprite_uploaded'] = { en:'Sprite uploaded, click the map to place it', pt:'Estampa enviada; clique no mapa para posicioná-la' };
T['toast.k.stamp_is_locked'] = { en:'That stamp is locked — press L to unlock it', pt:'Essa estampa está travada — pressione L para destravá-la' };
T['toast.k.removed_count'] = { en:'Removed {count} — Ctrl+Z brings it back', pt:'{count} removido(s) — Ctrl+Z traz de volta' };
T['toast.k.stamp_no_longer_on_map'] = { en:'That stamp is no longer on the map', pt:'Essa estampa não está mais no mapa' };
T['toast.k.world_kept_seed'] = { en:'World kept — seed {seed}', pt:'Mundo mantido — semente {seed}' };
T['editor.layer.water'] = { en:'Water', pt:'Água' };
T['editor.layer.paths'] = { en:'Paths', pt:'Caminhos' };
T['toast.k.layer_locked_hidden'] = { en:'{layer} layer is locked or hidden', pt:'A camada de {layer} está travada ou oculta' };
T['editor.band.ground'] = { en:'Ground', pt:'Solo' };
T['editor.band.props'] = { en:'Props', pt:'Elementos' };
T['editor.band.detail'] = { en:'Detail', pt:'Detalhes' };
T['editor.band.heraldry'] = { en:'Heraldry', pt:'Heráldica' };
T['editor.band.overlay'] = { en:'Overlay', pt:'Sobreposição' };
T['editor.band.stamps'] = { en:'Stamps', pt:'Estampas' };
T['toast.k.band_locked_hidden'] = { en:'{band} layer is locked or hidden — check the Map tab', pt:'A camada {band} está travada ou oculta — confira a aba Mapa' };
Object.assign(UI_TEXT, {
  'Roll a world':'Sortear um mundo','Half the charm of a coast is that nobody planned it. One press draws land, rivers, mountains and towns; hold to keep rolling until something looks shipwrecked in a good way.':'Metade do encanto de um litoral é ninguém tê-lo planejado. Um toque desenha terra, rios, montanhas e cidades; segure para sortear de novo até surgir algo que pareça naufragado na medida certa.',
  'Roll the dice':'Lançar os dados','Keep this world':'Manter este mundo','Press the dice, or hold them down to keep rolling. Keeping a world opens it in the editor with its seed already in the name.':'Clique nos dados ou mantenha-os pressionados para sortear de novo. Ao manter um mundo, ele abre no editor com a semente no nome.',
  'Seed':'Semente','Land':'Terra','Rivers':'Rios','Towns':'Cidades','How it works':'Como funciona','Four passes, in this order. Most maps are done by the third.':'Quatro etapas, nesta ordem. A maioria dos mapas fica pronta na terceira.',
  '1. Sculpt Land':'1. Esculpir a terra','Land+ / Land− brushes draw continents, islands, bays and lakes.':'Os pincéis Terra + / Terra − desenham continentes, ilhas, baías e lagos.',
  '2. Paint Terrain':'2. Pintar o terreno','Brush grassland, desert, snow, rock & swamp textures onto land.':'Pinte texturas de pradaria, deserto, neve, rocha e pântano sobre a terra.',
  '3. Stamp Sprites':'3. Posicionar estampas','Place PNG sprites & vector stamps. Move, scale, rotate, flip.':'Posicione estampas PNG e vetoriais. Mova, redimensione, gire e espelhe.',
  '4. Label & Export':'4. Rotular e exportar','Add place names, then export a PNG.':'Adicione nomes aos lugares e exporte um PNG.',
  'Where the worlds come from':'De onde vêm os mundos','The living world generator runs a full simulation: plates drift, mountains erode, climate bands the land, rivers find the sea, peoples settle, realms rise and fall across a thousand years. Each stage has a debug view, so you can watch the world happen instead of only seeing it arrive.':'O gerador de mundo vivo executa uma simulação completa: placas se deslocam, montanhas sofrem erosão, faixas climáticas cobrem a terra, rios encontram o mar, povos se estabelecem e reinos surgem e caem ao longo de mil anos. Cada etapa tem uma visualização para acompanhar o mundo em formação.',
  'Open the generator':'Abrir o gerador','Simulate a world now':'Simular um mundo agora','What it is built with':'Como foi construído','The techniques behind the map, for anyone who wants to know what is drawing the pixels.':'As técnicas por trás do mapa, para quem quer saber como cada pixel é desenhado.',
  'Canvas layer compositing':'Composição de camadas no canvas','Water, land mask, terrain, stamps and labels are separate offscreen canvases, composited in order. A layer is a real layer: hide it, lock it, blend it, filter it, and nothing else changes.':'Água, máscara de terra, terreno, estampas e rótulos usam canvases fora da tela, compostos em ordem. Cada camada é independente: oculte, trave, mescle ou filtre sem alterar as demais.',
  'Procedural Generation':'Geração procedural','Seeded RNG + noise for organic continents, biome auto-painting, and stamp scatter.':'Sorteio com semente e ruído para continentes orgânicos, pintura automática de biomas e distribuição de estampas.',
  'Sprite Creation Skills':'Criação de estampas','Applied the':'Aplicamos as regras de','skill rules: fixed 128px grid, one shared palette, 3-shade lighting, transparent PNGs, sprite sheet +':': grade fixa de 128 px, paleta compartilhada, iluminação em três tons, PNGs transparentes e folha de estampas +',
  '(Pillow). Try the in-app Pixel Editor to draw your own.':'(Pillow). Use o Editor de pixels do app para desenhar as suas.',
  'Brush Engine':'Motor do pincel','Dab interpolation, jittered coastlines, procedural terrain textures.':'Interpolação de pinceladas, litorais irregulares e texturas procedurais de terreno.',
  'Editor UX + Testing':'Experiência e testes do editor','Undo/redo, zoom/pan, layers, plus a Playwright browser test suite (': 'Desfazer/refazer, zoom e navegação, camadas e uma suíte de testes Playwright no navegador (',
  ') and an in-app self-test.':') e um autoteste integrado ao app.',
  'Export & Persistence':'Exportação e persistência','PNG/JPG export, JSON projects, localStorage saves.':'Exportação PNG/JPG, projetos JSON e salvamento no armazenamento local.',
  'No server, no account, no upload.':'Sem servidor, conta ou envio de dados.','Desbravadores de Naugius · No server, no account, no upload.':'Desbravadores de Naugius · Sem servidor, conta ou envio de dados.','RealmForge — one HTML file, drawn in code, running in your browser.':'RealmForge — um arquivo HTML, desenhado em código e executado no seu navegador.',
  'Roll the dice, or hold to keep rolling.':'Lance os dados ou mantenha pressionado para continuar sorteando.'
});
function translateDashboardUi(root){
  const dash=(root||document).querySelector('#dashboard'); if(!dash) return;
  const walker=document.createTreeWalker(dash,NodeFilter.SHOW_TEXT), nodes=[];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  for(const node of nodes){
    if(node.__rfEditorSource===undefined || (node.__rfEditorLast!==undefined && node.nodeValue!==node.__rfEditorLast))
      node.__rfEditorSource=node.nodeValue;
    const source=node.__rfEditorSource, leading=(source.match(/^\s*/)||[''])[0], trailing=(source.match(/\s*$/)||[''])[0], core=source.trim();
    if(!core) continue;
    let translated=core;
    if(getLang()==='pt'){
      translated=_uiTextPt(core);
      const m=core.match(/^seed (\d+)$/i); if(m) translated='semente '+m[1];
      if(core==='first roll') translated='primeiro sorteio';
    }
    const target=leading+translated+trailing;
    if(node.nodeValue!==target) node.nodeValue=target;
    node.__rfEditorLast=target;
  }
  dash.querySelectorAll('*').forEach(el=>{
    el.__rfEditorAttrs ||= {}; el.__rfEditorLastAttrs ||= {};
    for(const a of ['title','aria-label','placeholder']){
      if(!el.hasAttribute(a)) continue;
      const cur=el.getAttribute(a);
      if(el.__rfEditorAttrs[a]===undefined || (el.__rfEditorLastAttrs[a]!==undefined && cur!==el.__rfEditorLastAttrs[a])) el.__rfEditorAttrs[a]=cur;
      const original=el.__rfEditorAttrs[a], value=getLang()==='pt' ? _uiTextPt(original) : original;
      if(cur!==value) el.setAttribute(a,value);
      el.__rfEditorLastAttrs[a]=value;
    }
  });
}
T['lw.defaultname'] = { en:'World of Alden', pt:'Mundo de Alden' };
Object.assign(UI_TEXT, { 'Draw a hero':'Desenhar um herói','Drawing…':'Desenhando…' });
Object.assign(UI_TEXT, {
  'Autosaved to this browser':'Salvo automaticamente neste navegador','Undo (Ctrl+Z)':'Desfazer (Ctrl+Z)','Redo (Ctrl+Y)':'Refazer (Ctrl+Y)',
  'Zoom out':'Afastar zoom','Zoom in':'Aproximar zoom','Fit to screen':'Ajustar à tela','More actions (Save, Load, Export…)':'Mais ações (Salvar, Carregar, Exportar…)','More actions':'Mais ações',
  'Select / Move (V)':'Selecionar / Mover (V)','Pan (H)':'Mover (H)','Add Land (L)':'Adicionar terra (L)','Subtract Land':'Remover terra','Paint Terrain (B)':'Pintar terreno (B)','Erase Terrain (E)':'Apagar terreno (E)','Stamp Objects (S)':'Posicionar estampas (S)','Text Labels (T)':'Rótulos de texto (T)','River (R)':'Rio (R)','Light (warm glow, shade, night)':'Luz (brilho quente, sombra, noite)','Line (borders, walls, rays)':'Linha (fronteiras, muralhas, raios)','Shape (regions, lakes, forests)':'Forma (regiões, lagos, florestas)','Grid — cell shape and size (G)':'Grade — formato e tamanho das células (G)','Grid (G)':'Grade (G)','Toggle compass':'Ativar/desativar bússola',
  'Brush size':'Tamanho do pincel','Edge roughness':'Irregularidade da borda','Terrain brush size':'Tamanho do pincel de terreno','Brush opacity':'Opacidade do pincel','Brush hardness':'Dureza do pincel','Light brush size':'Tamanho do pincel de luz','Pick any colour':'Escolher qualquer cor','Erase light and shade (X)':'Apagar luz e sombra (X)','Light strength':'Intensidade da luz',
  'Search stamps':'Buscar estampas','Search stamps…':'Buscar estampas…','Stamp category':'Categoria de estampa','Stamp size':'Tamanho da estampa','Name this stamp':'Nomear esta estampa','Lock this stamp (L)':'Travar esta estampa (L)','Stamp scale':'Escala da estampa','Stamp rotation':'Rotação da estampa','Type label, then click map…':'Digite o rótulo e clique no mapa…','Label font':'Fonte do rótulo','Label colour':'Cor do rótulo','Font size':'Tamanho da fonte','Name on the map':'Nome no mapa',
  'Select / Move':'Selecionar / Mover','Add Land':'Adicionar terra','Subtract Land':'Remover terra','Paint Terrain':'Pintar terreno','Erase Terrain':'Apagar terreno','Stamp Objects':'Posicionar estampas','Text Labels':'Rótulos de texto','Toggle compass':'Ativar/desativar bússola',
  'Landforms':'Relevo','Settlements':'Assentamentos','Travel':'Viagem','Mythic':'Míticos','Camps':'Acampamentos','Landmarks':'Marcos','Flora':'Flora',
  'Pine Tree':'Pinheiro','Oasis':'Oásis','Fort':'Forte','Docks':'Docas','Farm':'Fazenda','Cairn':'Marco de pedras','Ruined Tower':'Torre em ruínas','Standing Stones':'Pedras erguidas','Cave':'Caverna','Waterfall':'Cachoeira','Reef':'Recife','Whirlpool':'Redemoinho','Sea Monster':'Monstro marinho','Snow Peak':'Pico nevado','Windmill':'Moinho de vento','Lighthouse':'Farol','Village':'Vila','Town':'Povoado','Hamlet':'Aldeia','Walls':'Muralhas','Obelisk':'Obelisco','Cliffs':'Falésias','Glacier':'Geleira','Mesa':'Meseta','Canyon':'Cânion','Dunes':'Dunas',
  'Cursor:':'Cursor:'
});
const _baseUiTextPt=_uiTextPt;
_uiTextPt=function(value){
  const s=String(value).replace(/\s+/g,' ').trim();
  let m=s.match(/^(.+?) stamp, (.+?) category, id (.+)$/i);
  if(m) return _baseUiTextPt(m[1])+' estampa, categoria '+_baseUiTextPt(m[2])+', id '+m[3];
  m=s.match(/^(.+?) · (.+)$/);
  if(m && UI_TEXT[m[1]] && UI_TEXT[m[2]]) return UI_TEXT[m[1]]+' · '+UI_TEXT[m[2]];
  return _baseUiTextPt(value);
};
Object.assign(UI_TEXT, {
  'A fresh world, generated now, with a name of its own':'Um mundo novo, gerado agora e com nome próprio',
  'A finished 4096 px map, named and downloaded — one press':'Um mapa finalizado de 4096 px, nomeado e baixado com um toque'
});
Object.assign(UI_TEXT, { 'Generated by':'Gerado por' });
Object.assign(UI_TEXT, { '. Generated by':'. Gerado por' });
// Improvements & L7 audit: dialogs, scale bar, JSON import, Living World right panel & dock
T['dialog.rename_stamp'] = { en:'Name this stamp', pt:'Nomear esta estampa' };
T['dialog.clear_map'] = { en:'Clear the whole map?', pt:'Limpar o mapa inteiro?' };
T['dialog.change_ratio'] = { en:'Change the map shape? The current drawing will be cleared.', pt:'Alterar o formato do mapa? O desenho atual será apagado.' };
T['removed.stamps'] = { en:'{n} stamps', pt:'{n} estampas' };
T['removed.label'] = { en:'label', pt:'rótulo' };
T['removed.road'] = { en:'road', pt:'estrada' };
T['removed.river'] = { en:'river', pt:'rio' };
T['removed.line'] = { en:'line', pt:'linha' };
T['removed.shape'] = { en:'shape', pt:'forma' };
T['toast.k.json_loaded'] = { en:'Project loaded from JSON', pt:'Projeto carregado do JSON' };
T['toast.k.json_invalid'] = { en:'Could not read that JSON file — export a project from RealmForge and try again', pt:'Não foi possível ler este arquivo JSON — exporte um projeto pelo RealmForge e tente novamente' };
T['scale.unit.mi'] = { en:'mi', pt:'mi' };
T['scale.unit.km'] = { en:'km', pt:'km' };
T['scale.unit.leagues'] = { en:'leagues', pt:'léguas' };
T['lw.centerhint'] = { en:'Click a stage (right) to inspect its debug map. Final view is the antique map.', pt:'Clique em uma etapa (à direita) para inspecionar seu mapa. A visualização final é o mapa antigo.' };
T['lw.stages.head'] = { en:'Generation stages', pt:'Etapas da geração' };
T['lw.heraldry.head'] = { en:'Heraldry', pt:'Heráldica' };
T['lw.summary.head'] = { en:'World Summary', pt:'Resumo do mundo' };
T['lw.summary.empty'] = { en:'No world generated yet.', pt:'Nenhum mundo gerado ainda.' };
T['lw.timeline.head'] = { en:'History Timeline', pt:'Linha do tempo' };
T['lw.year'] = { en:'Year', pt:'Ano' };
T['lw.events.empty'] = { en:'No history yet, generate a world.', pt:'Sem história ainda — gere um mundo.' };
T['lw.dock.world'] = { en:'World', pt:'Mundo' };
T['lw.dock.settings'] = { en:'settings', pt:'ajustes' };
T['lw.dock.peoples'] = { en:'Peoples', pt:'Povos' };
T['lw.dock.actions'] = { en:'Actions', pt:'Ações' };
Object.assign(UI_TEXT, {
  'Light (G) — warm glow, shade, night':'Luz (G) — brilho quente, sombra, noite',
  'Grid — cell shape and size':'Grade — formato e tamanho das células',
  'Load JSON':'Abrir JSON',
  'Scale bar':'Barra de escala',
  'Show scale bar':'Mostrar barra de escala',
  'Map width':'Largura do mapa',
  'Scale unit':'Unidade da escala',
  'Miles (mi)':'Milhas (mi)',
  'Kilometres (km)':'Quilômetros (km)',
  'Leagues':'Léguas',
  // Tool hints (#hintBox)
  'Select:':'Selecionar:',
  'Land+:':'Terra +:',
  'Land−:':'Terra −:',
  'Brush:':'Pincel:',
  'Erase:':'Apagar:',
  'Stamp:':'Estampa:',
  'Text:':'Texto:',
  'River:':'Rio:',
  'Road:':'Estrada:',
  'Line:':'Linha:',
  'Shape:':'Forma:',
  'Pan:':'Mover:',
  'Grid:':'Grade:',
  'Erase light:':'Apagar luz:',
  'Light:':'Luz:',
  'drag to sculpt continents.':'arraste para esculpir continentes.',
  'drag to carve bays, lakes & rivers.':'arraste para cavar baías, lagos e rios.',
  'paint terrain textures onto land.':'pinte texturas de terreno sobre a terra.',
  'remove terrain paint.':'remova a pintura de terreno.',
  'click to place. Drag placed stamps to move, scroll over one to scale.':'clique para posicionar. Arraste estampas para mover ou role sobre uma para escalar.',
  'type in panel, click map to place label.':'digite no painel e clique no mapa para posicionar o rótulo.',
  'drag to draw a river.':'arraste para desenhar um rio.',
  'drag to draw a road.':'arraste para desenhar uma estrada.',
  'drag to draw a wall, border or ray. Style it in the panel.':'arraste para desenhar muralha, fronteira ou raio. Ajuste o estilo no painel.',
  'drag a rough outline, the corners snap as you go. Pick a texture fill in the panel.':'arraste um contorno aproximado; os cantos se ajustam. Escolha o preenchimento no painel.',
  'drag to move the view. Scroll to zoom.':'arraste para mover a visualização. Role para aproximar ou afastar.',
  'pick the cell shape and size in the panel. The grid guides the eye and never exports.':'escolha o formato e tamanho da célula no painel. A grade serve de guia e nunca é exportada.',
  'drag to remove glow and shade together. Works whatever light type is selected.':'arraste para remover brilho e sombra juntos, qualquer que seja o tipo de luz selecionado.',
  'drag to paint a glow or a shade. Pick the type in the panel, and use Erase to take it away.':'arraste para pintar brilho ou sombra. Escolha o tipo no painel e use Apagar para remover.',
  // Statusbar context keys (#statusKeys)
  'stamp':'estampa',
  'Scroll on it':'Rolar sobre',
  'resize':'escalar',
  'Click':'Clique',
  'place':'posicionar',
  'text':'texto',
  'Double-click a label':'Duplo clique no rótulo',
  'edit it':'editar',
  'brush':'pincel',
  'erase':'apagar',
  'land':'terra',
  'land −':'terra −',
  'river':'rio',
  'draw':'desenhar',
  'outline':'contornar',
  'pan':'mover',
  'hold':'segurar',
  'Scroll':'Rolar',
  'zoom':'zoom',
  'light':'luz',
  'Panel':'Painel',
  'cell shape and size':'formato e tamanho da grade'
});
// Living World legend & biome labels
Object.assign(T, {
  'lw.legend.Ocean':           { en:'Ocean',           pt:'Oceano' },
  'lw.legend.Ice Cap':         { en:'Ice Cap',         pt:'Calota polar' },
  'lw.legend.Tundra':          { en:'Tundra',          pt:'Tundra' },
  'lw.legend.Alpine / Rock':   { en:'Alpine / Rock',   pt:'Alpino / Rocha' },
  'lw.legend.Boreal Forest':   { en:'Boreal Forest',   pt:'Floresta boreal' },
  'lw.legend.Temperate Forest':{ en:'Temperate Forest',pt:'Floresta temperada' },
  'lw.legend.Grassland':       { en:'Grassland',       pt:'Pradaria' },
  'lw.legend.Desert':          { en:'Desert',          pt:'Deserto' },
  'lw.legend.Savanna':         { en:'Savanna',         pt:'Savana' },
  'lw.legend.Jungle':          { en:'Jungle',          pt:'Selva' },
  'lw.legend.Swamp':           { en:'Swamp',           pt:'Pântano' },
  'lw.legend.Mangrove':        { en:'Mangrove',        pt:'Manguezal' },
  'lw.legend.Biome land':      { en:'Biome land',      pt:'Terra (biomas)' },
  'lw.legend.Realm tint':      { en:'Realm tint',      pt:'Domínio de reino' },
  'lw.legend.River':           { en:'River',           pt:'Rio' },
  'lw.legend.Lake':            { en:'Lake',            pt:'Lago' },
  'lw.legend.Land':            { en:'Land',            pt:'Terra' },
  'lw.legend.Convergent':      { en:'Convergent',      pt:'Convergente' },
  'lw.legend.Divergent':       { en:'Divergent',       pt:'Divergente' },
  'lw.legend.Transform':       { en:'Transform',       pt:'Transformante' },
  'lw.legend.Plate interior':  { en:'Plate interior',  pt:'Interior de placa' },
  'lw.legend.Deep ocean':      { en:'Deep ocean',      pt:'Oceano profundo' },
  'lw.legend.Coast':           { en:'Coast',           pt:'Litoral' },
  'lw.legend.Highland':        { en:'Highland',        pt:'Planalto' },
  'lw.legend.Peak':            { en:'Peak',            pt:'Pico' },
  'lw.legend.Eroded (red)':    { en:'Eroded (red)',    pt:'Erodido (vermelho)' },
  'lw.legend.Deposited (blue)':{ en:'Deposited (blue)',pt:'Depositado (azul)' },
  'lw.legend.Height (faint)':  { en:'Height (faint)',  pt:'Altitude (suave)' },
  'lw.legend.Cold':            { en:'Cold',            pt:'Frio' },
  'lw.legend.Temperate':       { en:'Temperate',       pt:'Temperado' },
  'lw.legend.Hot':             { en:'Hot',             pt:'Quente' },
  // Living World summary lines
  'lw.sum.seed':               { en:'seed {seed}', pt:'semente {seed}' },
  'lw.sum.geo':                { en:'Continents: {continents} · Plates: {plates} · Land: {land}% · Longest river: {river} cells', pt:'Continentes: {continents} · Placas: {plates} · Terra: {land}% · Maior rio: {river} células' },
  'lw.sum.biomes':             { en:'Biomes: {list}', pt:'Biomas: {list}' },
  'lw.sum.cultures':           { en:'Cultures: {list}', pt:'Culturas: {list}' },
  'lw.sum.settlements':        { en:'Settlements: {total} ({cities} cities)', pt:'Assentamentos: {total} ({cities} cidades)' },
  'lw.sum.realms':             { en:'Realms: {list}', pt:'Reinos: {list}' },
  'lw.sum.history':            { en:'History: {events} events over {years} years', pt:'História: {events} eventos em {years} anos' },
  'lw.events.none':            { en:'No events.', pt:'Nenhum evento.' }
});

// Multi-Era Top-Down City Generator (M3)
Object.assign(T, {
  'editor.cityGen':              { en:'City Generator', pt:'Gerador de Cidade' },
  'citygen.title':               { en:'Top-Down City Generator', pt:'Gerador de Cidade (Topo)' },
  'citygen.desc':                { en:'Build a deterministic city map with roads, bridges, docks, fields, forests, and era architecture.', pt:'Gere um mapa de cidade determinístico com estradas, pontes, docas, campos, florestas e arquitetura da era.' },
  'citygen.era':                 { en:'Era', pt:'Era' },
  'citygen.era.frontier':        { en:'Frontier (Lumber)', pt:'Fronteira Madeireira' },
  'citygen.era.medieval':        { en:'Medieval', pt:'Medieval' },
  'citygen.era.classical':       { en:'Classical (Roman)', pt:'Clássica (Romana)' },
  'citygen.era.renaissance':     { en:'Renaissance / Colonial', pt:'Renascentista / Colonial' },
  'citygen.era.modern':          { en:'Modern (Industrial / Rail)', pt:'Moderna (Industrial / Ferroviária)' },
  'citygen.era.contemporary':    { en:'Contemporary', pt:'Contemporânea' },
  'citygen.archetype':           { en:'Terrain archetype', pt:'Arquétipo de terreno' },
  'citygen.arch.river_bend':     { en:'River bend', pt:'Curva de rio' },
  'citygen.arch.gorge_crossing': { en:'Gorge crossing', pt:'Travessia de desfiladeiro' },
  'citygen.arch.coastal_bay':    { en:'Coastal bay', pt:'Baía costeira' },
  'citygen.arch.hilltop_valley': { en:'Hilltop valley', pt:'Vale com colina central' },
  'citygen.arch.flat_plain':     { en:'Flat plain', pt:'Planície' },
  'citygen.arch.twin_rivers':    { en:'Twin rivers', pt:'Confluência de rios' },
  'citygen.density':             { en:'Density / size', pt:'Densidade / tamanho' },
  'citygen.density.compact':     { en:'Compact', pt:'Compacta' },
  'citygen.density.medium':      { en:'Medium', pt:'Média' },
  'citygen.density.large':       { en:'Large', pt:'Grande' },
  'citygen.seed':                { en:'Seed', pt:'Semente' },
  'citygen.roll':                { en:'Roll', pt:'Sortear' },
  'citygen.applySubtheme':       { en:'Apply City Top-Down subtheme', pt:'Aplicar subtema Cidade (Topo)' },
  'citygen.hint':                { en:'Every building, road, field, and tree stays editable and supports Undo and 3D view.', pt:'Cada edifício, estrada, campo e árvore continua editável, com Desfazer e visão 3D.' },
  'citygen.useTerrain':          { en:'Use current terrain', pt:'Usar recorte atual' },
  'citygen.close':               { en:'Close', pt:'Fechar' },
  'citygen.generate':            { en:'Generate City', pt:'Gerar Cidade' },
  'citygen.toast.done':          { en:'Generated {name} ({count} objects)', pt:'Cidade gerada: {name} ({count} objetos)' }
});
Object.assign(UI_TEXT, {
  'City Generator': 'Gerador de Cidade',
  'Close city generator': 'Fechar gerador de cidade',
  'City era': 'Era da cidade',
  'Terrain archetype': 'Arquétipo de terreno',
  'City density': 'Densidade da cidade',
  'City seed': 'Semente da cidade',
  'Roll random seed': 'Sortear semente aleatória',
  'Apply City Top-Down subtheme': 'Aplicar subtema Cidade (Topo)',
  'Use current terrain': 'Usar recorte atual',
  'Generate City': 'Gerar Cidade',
  'Close': 'Fechar',
  'Roll': 'Sortear',
  'Top-Down City Generator': 'Gerador de Cidade (Topo)',
  'Stamp catalog scope': 'Escopo do catálogo de estampas',
  'World Map': 'Mapa-Múndi',
  'City Map': 'Mapa de Cidade',
  'World Map stamps': 'Estampas de Mapa-Múndi',
  'City Map stamps': 'Estampas de Mapa de Cidade',
  'All stamps': 'Todas as estampas',
  'Buildings': 'Edifícios',
  'Civic & Defense': 'Cívico & Defesa',
  'Harbour & Industry': 'Porto & Indústria',
  'Bridges & Transport': 'Pontes & Transporte',
  'Fields & Nature': 'Campos & Natureza',
  'Props & FX': 'Detalhes & Efeitos',
  'Custom': 'Personalizadas',
  'Open City Generator in Frontier era': 'Abrir Gerador de Cidade na era Fronteira',
  'Open City Generator in Medieval era': 'Abrir Gerador de Cidade na era Medieval',
  'Open City Generator in Classical era': 'Abrir Gerador de Cidade na era Clássica',
  'Open City Generator in Renaissance era': 'Abrir Gerador de Cidade na era Renascentista',
  'Open City Generator in Modern era': 'Abrir Gerador de Cidade na era Moderna',
  'Open City Generator in Contemporary era': 'Abrir Gerador de Cidade na era Contemporânea',
  'Find a stamp by name…': 'Buscar estampa pelo nome…',
  'Find a stamp by name or type': 'Buscar estampa pelo nome ou tipo',
  'Atlas cartography preset': 'Estilo cartográfico Atlas',
  'Standard — classic editor': 'Padrão — editor clássico',
  'Engraved — sepia parchment & ripples': 'Gravado — pergaminho sépia e ondas',
  'Biome Atlas — rain shadow & slate sea': 'Atlas de Biomas — sombra de chuva e mar ardósia',
  'Illustrated Fantasy — turquoise shelf & mist': 'Fantasia Ilustrada — plataforma turquesa e névoa',
  'Macro Continental — polar to volcanic': 'Continental Macro — polar ao vulcânico',
  'Pick a preset to set matching water, terrain, rivers, compass and label styling.': 'Escolha um estilo para aplicar água, terreno, rios, bússola e rótulos harmonizados.',
  'Title banner style': 'Estilo da cartela de título',
  'Classic plate': 'Placa clássica',
  'Scroll banner': 'Faixa enrolada',
  'Show cartographic legend': 'Mostrar legenda cartográfica',
  'Map legend box': 'Caixa de legenda do mapa',
  'Show dashed region borders': 'Mostrar fronteiras regionais tracejadas',
  'Dashed region borders': 'Fronteiras regionais tracejadas',
  'Generate': 'Gerar',
  'File': 'Arquivo',
  'Generate menu': 'Menu de geração',
  'File menu': 'Menu de arquivo',
  'Zoom controls': 'Controles de zoom',
  // 25 procedural rl_* relief stamp names (aligned with explorer_relief_s1 / Worker M2A)
  'Mountain Spire': 'Agulha de Montanha',
  'Twin Peaks': 'Picos Gêmeos',
  'Mountain Ridge': 'Crista de Montanha',
  'Broad Mountain': 'Montanha Larga',
  'Mountain Crag': 'Penhasco de Montanha',
  'Snowpeak Horn': 'Corno Nevado',
  'Twin Snowpeaks': 'Picos Nevados Gêmeos',
  'Snowpeak Ridge': 'Crista Nevada',
  'Broad Snowpeak': 'Pico Nevado Largo',
  'Snow Arête': 'Aresta Nevada',
  'Rolling Hill': 'Colina Suave',
  'Twin Hills': 'Colinas Gêmeas',
  'Hill Ridge': 'Crista de Colinas',
  'Hill Cluster': 'Grupo de Colinas',
  'Wooded Hill': 'Colina Arborizada',
  'Rocky Spur': 'Contraforte Rochoso',
  'Foothill Slope': 'Encosta de Sopé',
  'Rocky Knoll': 'Cômoro Rochoso',
  'Mountain Saddle': 'Sela de Montanha',
  'Scree Apron': 'Talude de Cascalho',
  'Mountain Pass': 'Passo de Montanha',
  'Canyon Gorge': 'Desfiladeiro',
  'High Plateau': 'Planalto Alto',
  'Basin Hollow': 'Bacia Escavada',
  'Cliff Escarpment': 'Escarpa de Falésia'
});
Object.assign(T, {
  'lw.atlaspreset':             { en:'Atlas preset', pt:'Estilo Atlas' },
  'lw.atlas.none':              { en:'Standard (classic)', pt:'Padrão (clássico)' },
  'lw.atlas.engraved':          { en:'Engraved Parchment (ripples & sea lanes)', pt:'Pergaminho Gravado (ondas e rotas marítimas)' },
  'lw.atlas.biomes':            { en:'Biome Atlas (rain shadow & borders)', pt:'Atlas de Biomas (sombra de chuva e fronteiras)' },
  'lw.atlas.illustrated':       { en:'Illustrated Fantasy (turquoise shelf & mist)', pt:'Fantasia Ilustrada (plataforma turquesa e névoa)' },
  'lw.atlas.continental':       { en:'Macro Continental (polar to volcanic)', pt:'Continental Macro (polar ao vulcânico)' },
  'lw.showborders':             { en:'Dashed region borders', pt:'Fronteiras regionais tracejadas' },
  'lw.showlegend':              { en:'Cartographic legend box', pt:'Caixa de legenda cartográfica' }
});



