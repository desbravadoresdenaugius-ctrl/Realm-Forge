/* RealmForge — lore, pinned routes & Gazetteer export
   Interconnected Atlas Wiki cards (public lore + GM secrets + @mentions),
   persistent travel routes pinned from the Ruler (M), and Markdown Gazetteer export.
   Spliced into index.html by tools/build.py; do not edit the built file. */

let nextLoreId = 1;
let nextRouteId = 1;

const LORE_CATS = ['location', 'realm', 'city', 'landmark', 'faction', 'character', 'mystery'];

function loreNewId(){
  let max = nextLoreId - 1;
  (S.lore || []).forEach(e => {
    const n = Number(String(e.id || '').replace(/\D+/g, ''));
    if(isFinite(n) && n > max) max = n;
  });
  nextLoreId = max + 2;
  return 'lore-' + (max + 1);
}

function routeNewId(){
  let max = nextRouteId - 1;
  (S.routes || []).forEach(r => {
    const n = Number(String(r.id || '').replace(/\D+/g, ''));
    if(isFinite(n) && n > max) max = n;
  });
  nextRouteId = max + 2;
  return 'route-' + (max + 1);
}

function loreCatLabel(cat){
  const key = 'lore.cat.' + (cat || 'location');
  return (typeof t === 'function' && T && T[key]) ? t(key) : (cat || 'location');
}

function loreById(id){
  return (S.lore || []).find(e => e.id === id) || null;
}

function loreSelectedMapTarget(){
  if(S.selected != null && S.objects[S.selected]){
    const o = S.objects[S.selected];
    return {
      kind: 'stamp',
      objId: o.id,
      title: objName(o),
      x: Math.round(o.x),
      y: Math.round(o.y)
    };
  }
  if(S.selectedText != null && S.texts[S.selectedText]){
    const tx = S.texts[S.selectedText];
    return {
      kind: 'text',
      title: tx.text || 'Place',
      x: Math.round(tx.x),
      y: Math.round(tx.y)
    };
  }
  return null;
}

function focusMapPoint(x, y){
  if(!isFinite(x) || !isFinite(y) || !wrap) return;
  const sc = Math.max(1.0, S.view.scale || 1);
  S.view.scale = sc;
  S.view.panX = wrap.clientWidth / 2 - x * sc;
  S.view.panY = wrap.clientHeight / 2 - y * sc;
  if(typeof applyView === 'function') applyView();
  if(typeof render === 'function') render();
}

function extractLoreMentions(entry){
  if(!entry) return [];
  const text = (entry.publicText || '') + '\n' + (entry.secretText || '');
  const found = [];
  const seen = new Set();
  const list = S.lore || [];
  for(const other of list){
    if(!other || other.id === entry.id || !other.title) continue;
    const needle = '@' + other.title.toLowerCase();
    if(text.toLowerCase().includes(needle) && !seen.has(other.id)){
      seen.add(other.id);
      found.push(other);
    }
  }
  return found;
}

function syncLoreEditor(){
  const box = document.getElementById('loreEditor');
  const emptyNote = document.getElementById('loreEditorEmpty');
  if(!box) return;
  const entry = loreById(S.selectedLore);
  if(!entry){
    box.hidden = true;
    if(emptyNote) emptyNote.hidden = false;
    return;
  }
  box.hidden = false;
  if(emptyNote) emptyNote.hidden = true;
  const ti = document.getElementById('loreTitle');
  const ca = document.getElementById('loreCat');
  const tg = document.getElementById('loreTags');
  const pu = document.getElementById('lorePublic');
  const se = document.getElementById('loreSecret');
  const ln = document.getElementById('loreLinkNote');
  const fc = document.getElementById('loreCenterBtn');
  if(ti && ti !== document.activeElement) ti.value = entry.title || '';
  if(ca) ca.value = LORE_CATS.includes(entry.cat) ? entry.cat : 'location';
  if(tg && tg !== document.activeElement) tg.value = (entry.tags || []).join(', ');
  if(pu && pu !== document.activeElement) pu.value = entry.publicText || '';
  if(se && se !== document.activeElement) se.value = entry.secretText || '';
  const hasPos = isFinite(entry.x) && isFinite(entry.y);
  if(ln){
    ln.textContent = hasPos
      ? t('lore.linked_at', { x: Math.round(entry.x), y: Math.round(entry.y) })
      : t('lore.unlinked');
  }
  if(fc) fc.disabled = !hasPos;

  // Render @mention chips
  const mWrap = document.getElementById('loreMentions');
  if(mWrap){
    const mentions = extractLoreMentions(entry);
    mWrap.innerHTML = '';
    if(mentions.length){
      const lbl = document.createElement('span');
      lbl.className = 'lore-mentions-lbl';
      lbl.textContent = t('lore.mentions') + ':';
      mWrap.appendChild(lbl);
      mentions.forEach(m => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lore-mention-chip';
        b.textContent = '@' + m.title;
        b.onclick = () => {
          S.selectedLore = m.id;
          buildLorePanel();
          if(isFinite(m.x) && isFinite(m.y)) focusMapPoint(m.x, m.y);
        };
        mWrap.appendChild(b);
      });
      mWrap.hidden = false;
    } else {
      mWrap.hidden = true;
    }
  }
}

function buildLoreRoutesList(){
  const el = document.getElementById('loreRoutesList');
  const empty = document.getElementById('loreRoutesEmpty');
  if(!el) return;
  const routes = S.routes || [];
  el.innerHTML = '';
  if(empty) empty.hidden = routes.length > 0;
  routes.forEach((rt, idx) => {
    const isLocked = !!rt.locked;
    const row = document.createElement('div');
    row.className = 'route-row' + (isLocked ? ' is-locked' : '');
    const meta = document.createElement('div');
    meta.className = 'route-meta';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'route-name-input';
    nameInput.value = rt.name || (t('lore.route_default') + ' #' + (idx + 1));
    nameInput.disabled = isLocked;
    nameInput.setAttribute('aria-label', 'Route name');
    nameInput.onchange = () => {
      if(rt.locked) return;
      rt.name = nameInput.value.trim() || (t('lore.route_default') + ' #' + (idx + 1));
      render();
      pushHistory();
    };

    const modeSel = document.createElement('select');
    modeSel.className = 'route-mode-select';
    modeSel.disabled = isLocked;
    modeSel.setAttribute('aria-label', 'Travel mode');
    if(typeof ROUTE_MODES !== 'undefined'){
      Object.keys(ROUTE_MODES).forEach(k => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = t('route.mode.' + k);
        if((rt.mode || 'horse') === k) opt.selected = true;
        modeSel.appendChild(opt);
      });
    }
    modeSel.onchange = () => {
      if(rt.locked) return;
      const mode = (typeof ROUTE_MODES !== 'undefined' && ROUTE_MODES[modeSel.value]) ? modeSel.value : 'horse';
      const cfg = ROUTE_MODES[mode];
      rt.mode = mode;
      rt.color = cfg.color;
      rt.dash = cfg.dash.slice();
      const pts = rt.points || [];
      let totalPx = 0;
      for(let i = 1; i < pts.length; i++){
        totalPx += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      }
      const span = parseFloat(S.measureSpan) || 200;
      const unitKey = S.measureUnit || 'mi';
      const unitLbl = t('measure.unit.' + unitKey);
      const dist = totalPx / W * span;
      const distMi = unitKey === 'km' ? dist * 0.621371 : (unitKey === 'leagues' ? dist * 3 : dist);
      const days = distMi / cfg.miPerDay;
      const fmt = d => d < 1
        ? t('measure.hours', { n: Math.max(1, Math.round(d * 24)) })
        : t('measure.days', { n: d >= 10 ? Math.round(d) : d.toFixed(1) });
      rt.distLabel = (dist >= 100 ? Math.round(dist) : dist.toFixed(1)) + ' ' + unitLbl;
      rt.daysLabel = fmt(days);
      buildLoreRoutesList();
      render();
      pushHistory();
    };

    const sub = document.createElement('span');
    const modeLbl = t('route.mode.' + (rt.mode || 'horse'));
    sub.textContent = `${modeLbl} · ${rt.distLabel || ''} (${rt.daysLabel || ''})`;
    meta.appendChild(nameInput);
    meta.appendChild(modeSel);
    meta.appendChild(sub);

    const acts = document.createElement('div');
    acts.className = 'route-acts';
    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'btn btn-sm ghost';
    lockBtn.textContent = isLocked ? '🔒' : '🔓';
    lockBtn.title = isLocked ? 'Unlock route' : 'Lock route';
    lockBtn.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
    lockBtn.onclick = () => {
      rt.locked = !rt.locked;
      buildLoreRoutesList();
      pushHistory();
    };

    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.className = 'btn btn-sm ghost';
    visBtn.textContent = rt.visible === false ? t('lore.show') : t('lore.hide');
    visBtn.onclick = () => {
      rt.visible = rt.visible === false ? true : false;
      buildLoreRoutesList();
      render();
      pushHistory();
    };
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-sm ghost';
    delBtn.textContent = '×';
    delBtn.disabled = isLocked;
    delBtn.setAttribute('aria-label', t('lore.delete_route'));
    delBtn.onclick = () => {
      if(rt.locked) return;
      S.routes.splice(idx, 1);
      buildLoreRoutesList();
      render();
      pushHistory();
    };
    acts.appendChild(lockBtn);
    acts.appendChild(visBtn);
    acts.appendChild(delBtn);
    row.appendChild(meta);
    row.appendChild(acts);
    el.appendChild(row);
  });
}

function buildLorePanel(){
  const listEl = document.getElementById('loreList');
  const emptyEl = document.getElementById('loreListEmpty');
  const countEl = document.getElementById('loreCount');
  if(!listEl) return;
  const q = (document.getElementById('loreSearch')?.value || '').trim().toLowerCase();
  const cat = document.getElementById('loreCatFilter')?.value || 'all';
  const all = S.lore || [];
  if(countEl) countEl.textContent = all.length ? `(${all.length})` : '';

  const filtered = all.filter(e => {
    if(cat !== 'all' && e.cat !== cat) return false;
    if(q){
      const hay = ((e.title || '') + ' ' + (e.tags || []).join(' ') + ' ' + (e.publicText || '')).toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });

  listEl.innerHTML = '';
  if(emptyEl){
    emptyEl.hidden = filtered.length > 0;
    emptyEl.textContent = all.length ? t('lore.no_matches') : t('lore.empty');
  }
  filtered.forEach(entry => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lore-row' + (S.selectedLore === entry.id ? ' active' : '');
    const left = document.createElement('span');
    left.className = 'lore-row-main';
    const ttl = document.createElement('strong');
    ttl.textContent = entry.title || t('lore.untitled');
    const sub = document.createElement('span');
    sub.className = 'lore-row-sub';
    const tagsTxt = (entry.tags && entry.tags.length) ? (' · ' + entry.tags.slice(0, 2).join(', ')) : '';
    sub.textContent = loreCatLabel(entry.cat) + tagsTxt;
    left.appendChild(ttl);
    left.appendChild(sub);

    const badge = document.createElement('span');
    badge.className = 'lore-row-badge';
    badge.textContent = entry.secretText ? '🔒' : (isFinite(entry.x) ? '◎' : '');
    btn.appendChild(left);
    btn.appendChild(badge);
    btn.onclick = () => {
      S.selectedLore = entry.id;
      buildLorePanel();
      if(isFinite(entry.x) && isFinite(entry.y)) focusMapPoint(entry.x, entry.y);
    };
    listEl.appendChild(btn);
  });

  syncLoreEditor();
  buildLoreRoutesList();
}

function createLoreEntry(opts){
  const o = opts || {};
  const target = !o.skipSelection ? loreSelectedMapTarget() : null;
  const entry = {
    id: loreNewId(),
    title: o.title || (target ? target.title : t('lore.new_default_title')),
    cat: o.cat || (target && target.kind === 'text' ? 'realm' : 'location'),
    tags: Array.isArray(o.tags) ? o.tags.slice() : [],
    publicText: o.publicText || '',
    secretText: o.secretText || '',
    x: isFinite(o.x) ? o.x : (target ? target.x : null),
    y: isFinite(o.y) ? o.y : (target ? target.y : null),
    objId: o.objId != null ? o.objId : (target && target.objId != null ? target.objId : null)
  };
  S.lore = S.lore || [];
  S.lore.unshift(entry);
  S.selectedLore = entry.id;
  buildLorePanel();
  if(!o.silent){
    pushHistory();
    renderOverlay();
  }
  return entry;
}

function pinCurrentMeasureRoute(){
  const pts = (S.measurePts || []).slice();
  if(pts.length < 2){
    toast(t('toast.k.route_need_two_points'));
    return null;
  }
  const modeSel = document.getElementById('measureMode');
  const mode = (modeSel && ROUTE_MODES[modeSel.value]) ? modeSel.value : 'horse';
  const cfg = ROUTE_MODES[mode];
  const info = typeof measureDistanceInfo === 'function' ? measureDistanceInfo() : null;
  const span = Math.max(10, Number(S.scaleWidth) || 1000);
  const unitKey = S.scaleUnit || 'mi';
  const unitLbl = t('measure.unit.' + unitKey);
  let totalPx = 0;
  for(let i = 1; i < pts.length; i++) totalPx += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const dist = totalPx / W * span;
  const distMi = unitKey === 'km' ? dist * 0.621371 : (unitKey === 'leagues' ? dist * 3 : dist);
  const days = distMi / cfg.miPerDay;
  const fmt = d => d < 1
    ? t('measure.hours', { n: Math.max(1, Math.round(d * 24)) })
    : t('measure.days', { n: d >= 10 ? Math.round(d) : d.toFixed(1) });
  const distTxt = (dist >= 100 ? Math.round(dist) : dist.toFixed(1)) + ' ' + unitLbl;

  S.routes = S.routes || [];
  const rt = {
    id: routeNewId(),
    name: t('lore.route_default') + ' #' + (S.routes.length + 1),
    mode,
    color: cfg.color,
    dash: cfg.dash.slice(),
    points: pts.map(p => [Math.round(p.x), Math.round(p.y)]),
    distLabel: distTxt,
    daysLabel: fmt(days),
    visible: true,
    locked: false
  };
  S.routes.push(rt);
  S.measurePts = [];
  S.measureLocked = false;
  if(typeof updateMeasureHud === 'function') updateMeasureHud();
  render();
  if(typeof renderOverlay === 'function') renderOverlay();
  buildLoreRoutesList();
  pushHistory();
  toast(t('toast.k.route_pinned', { dist: distTxt, days: rt.daysLabel }));
  return rt;
}

function buildGazetteerMarkdown(includeSecrets){
  const mapName = (document.getElementById('mapName')?.value || t('editor.untilerealm')).trim();
  const unitLbl = t('measure.unit.' + (S.scaleUnit || 'mi'));
  const lines = [];
  lines.push(`# ${mapName} — Gazetteer`);
  lines.push('');
  lines.push(`- **Scale:** ${S.scaleWidth || 1000} ${unitLbl}`);
  lines.push(`- **Style:** ${S.style || 'fantasy'} · **Look:** ${S.renderMode || 'vivid'}`);
  lines.push(`- **Lore entries:** ${(S.lore || []).length} · **Routes:** ${(S.routes || []).length} · **Labels:** ${(S.texts || []).length}`);
  lines.push('');

  const byCat = {};
  (S.lore || []).forEach(e => {
    const c = e.cat || 'location';
    if(!byCat[c]) byCat[c] = [];
    byCat[c].push(e);
  });
  Object.keys(byCat).forEach(cat => {
    lines.push(`## ${loreCatLabel(cat)}`);
    lines.push('');
    byCat[cat].forEach(e => {
      lines.push(`### ${e.title || t('lore.untitled')}`);
      const meta = [];
      if(e.tags && e.tags.length) meta.push(`Tags: ${e.tags.join(', ')}`);
      if(isFinite(e.x) && isFinite(e.y)) meta.push(`Coords: (${Math.round(e.x)}, ${Math.round(e.y)})`);
      if(meta.length) lines.push(`*${meta.join(' · ')}*`);
      lines.push('');
      if(e.publicText) { lines.push(e.publicText.trim()); lines.push(''); }
      if(includeSecrets && e.secretText){
        lines.push(`> **${t('lore.secret_label')}:** ${e.secretText.trim()}`);
        lines.push('');
      }
    });
  });

  if((S.routes || []).length){
    lines.push(`## ${t('lore.routes_heading')}`);
    lines.push('');
    S.routes.forEach(rt => {
      lines.push(`- **${rt.name}** (${t('route.mode.' + (rt.mode || 'horse'))}) — ${rt.distLabel} · ${rt.daysLabel}`);
    });
    lines.push('');
  }

  if((S.texts || []).length){
    lines.push(`## ${t('lore.toponyms_heading')}`);
    lines.push('');
    S.texts.forEach(tx => {
      lines.push(`- ${tx.text} *(${Math.round(tx.x)}, ${Math.round(tx.y)})*`);
    });
    lines.push('');
  }
  return lines.join('\n');
}

function exportGazetteerMarkdown(){
  const incSec = !!document.getElementById('gazIncludeSecrets')?.checked;
  const md = buildGazetteerMarkdown(incSec);
  const slug = ((document.getElementById('mapName')?.value || 'realmforge').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'realmforge');
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}-gazetteer.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  toast(t('toast.k.gazetteer_exported'));
  return md;
}

function seedLoreFromLivingWorld(lw, gw, gh){
  if(!lw) return;
  S.lore = [];
  S.selectedLore = null;
  (lw.realms || []).forEach(rm => {
    const cul = lw.cultures && lw.cultures[rm.id];
    const cap = cul && cul.capital;
    const capName = cap ? cap.name : '';
    const trait = cul && cul.trait ? cul.trait : '';
    const towns = (lw.settlements || []).filter(s => s.realm === rm.id).length;
    const pub = capName
      ? t('lore.lw_realm_desc', { cap: capName, trait: trait || '—', count: towns })
      : '';
    S.lore.push({
      id: loreNewId(),
      title: rm.name,
      cat: 'realm',
      tags: trait ? [trait] : [],
      publicText: pub,
      secretText: '',
      x: cap ? Math.round(cap.x / gw * W) : null,
      y: cap ? Math.round(cap.y / gh * H) : null,
      objId: null
    });
  });
  (lw.settlements || []).filter(s => s.type === 'capital' || s.type === 'city').forEach(st => {
    const rm = (lw.realms || [])[st.realm];
    const pub = rm ? t('lore.lw_city_desc', { realm: '@' + rm.name, type: st.type }) : '';
    S.lore.push({
      id: loreNewId(),
      title: st.name,
      cat: 'city',
      tags: [st.type],
      publicText: pub,
      secretText: '',
      x: Math.round(st.x / gw * W),
      y: Math.round(st.y / gh * H),
      objId: null
    });
  });
  if(S.lore.length) S.selectedLore = S.lore[0].id;
  buildLorePanel();
}

// Wire Lore panel & renderMode UI controls once DOM is available
if(HAS_DOM){
  const commitLoreField = (fn) => {
    const entry = loreById(S.selectedLore);
    if(!entry) return;
    fn(entry);
    buildLorePanel();
    renderOverlay();
  };
  const loreAdd = document.getElementById('loreAddBtn');
  if(loreAdd) loreAdd.addEventListener('click', () => createLoreEntry());

  const loreSearch = document.getElementById('loreSearch');
  if(loreSearch) loreSearch.addEventListener('input', buildLorePanel);

  const loreCatFilter = document.getElementById('loreCatFilter');
  if(loreCatFilter) loreCatFilter.addEventListener('change', buildLorePanel);

  const loreTitle = document.getElementById('loreTitle');
  if(loreTitle){
    loreTitle.addEventListener('input', e => commitLoreField(en => { en.title = e.target.value; }));
    loreTitle.addEventListener('change', () => pushHistory());
    loreTitle.addEventListener('keydown', e => e.stopPropagation());
  }
  const loreCat = document.getElementById('loreCat');
  if(loreCat) loreCat.addEventListener('change', e => { commitLoreField(en => { en.cat = e.target.value; }); pushHistory(); });

  const loreTags = document.getElementById('loreTags');
  if(loreTags){
    loreTags.addEventListener('input', e => commitLoreField(en => {
      en.tags = e.target.value.split(',').map(x => x.trim()).filter(Boolean);
    }));
    loreTags.addEventListener('change', () => pushHistory());
    loreTags.addEventListener('keydown', e => e.stopPropagation());
  }
  const lorePublic = document.getElementById('lorePublic');
  if(lorePublic){
    lorePublic.addEventListener('input', e => commitLoreField(en => { en.publicText = e.target.value; }));
    lorePublic.addEventListener('change', () => pushHistory());
    lorePublic.addEventListener('keydown', e => e.stopPropagation());
  }
  const loreSecret = document.getElementById('loreSecret');
  if(loreSecret){
    loreSecret.addEventListener('input', e => commitLoreField(en => { en.secretText = e.target.value; }));
    loreSecret.addEventListener('change', () => pushHistory());
    loreSecret.addEventListener('keydown', e => e.stopPropagation());
  }
  const loreCenter = document.getElementById('loreCenterBtn');
  if(loreCenter) loreCenter.addEventListener('click', () => {
    const en = loreById(S.selectedLore);
    if(en && isFinite(en.x) && isFinite(en.y)) focusMapPoint(en.x, en.y);
  });
  const lorePinSel = document.getElementById('lorePinSelBtn');
  if(lorePinSel) lorePinSel.addEventListener('click', () => {
    const en = loreById(S.selectedLore);
    const target = loreSelectedMapTarget();
    if(!en) return;
    if(!target){ toast(t('toast.k.lore_select_element')); return; }
    en.x = target.x; en.y = target.y; en.objId = target.objId || null;
    buildLorePanel();
    renderOverlay();
    pushHistory();
    toast(t('toast.k.lore_linked'));
  });
  const loreDel = document.getElementById('loreDelBtn');
  if(loreDel) loreDel.addEventListener('click', () => {
    if(!S.selectedLore) return;
    S.lore = (S.lore || []).filter(e => e.id !== S.selectedLore);
    S.selectedLore = S.lore[0] ? S.lore[0].id : null;
    buildLorePanel();
    renderOverlay();
    pushHistory();
  });
  const gazBtn = document.getElementById('exportGazetteerBtn');
  if(gazBtn) gazBtn.addEventListener('click', exportGazetteerMarkdown);

  const pinBtn = document.getElementById('measurePinBtn');
  if(pinBtn) pinBtn.addEventListener('click', pinCurrentMeasureRoute);

  const rmSel = document.getElementById('renderModeSelect');
  if(rmSel) rmSel.addEventListener('change', e => {
    const m = RENDER_MODES[e.target.value] ? e.target.value : 'vivid';
    S.renderMode = m;
    render();
    pushHistory();
  });
}
