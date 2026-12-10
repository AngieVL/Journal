// ===== Views: Today / Week / Month / Trackers =====

// ---------- TODAY ----------
function renderToday() {
  if (esDiaMalo()) return renderBadDay();   // dia gris: solo una cosa
  const iso = todayISO();
  const d = new Date();
  const days = t('days.long'), months = t('months');
  let html = '<h1 class="page-title">' + days[d.getDay()] + ' ' + d.getDate() + '</h1>' +
    '<div class="subtitle">' + months[d.getMonth()] + ' ' + d.getFullYear() + '</div>' +
    fechasLineaHTML(iso) +
    filterBarHTML();

  // tasks
  html += '<div class="card"><div class="section-title"><span class="st-left">✍️ ' + t('today.tasks') + '</span></div>';
  const items = dayItemsHTML(iso);
  html += items || '<div class="empty">' + (filtroActivo() ? t('filter.none') : t('today.notask')) + '</div>';
  html += hiddenNoteHTML(dayItemsHTML.hidden);
  html += '<div class="add-row"><input type="text" id="new-task" placeholder="' + t('today.addtask') + '">' +
          '<button class="btn" id="btn-add-task">+</button></div>' +
          '<div class="add-row">' + catSelectHTML('cat-sel', catPorDefecto()) +
          '<input type="time" id="new-task-time" class="time-inp"></div></div>';

  // puntos de la semana: cuánto le falta para su recompensa
  html += gameCardHTML();

  // tráfico de la semana: lo que definió que se trabaja, visible todos los días
  html += traficoCardHTML(weekStartISO(iso), { badge: true, link: true });

  // pendientes sin fecha
  html += inboxCardHTML();

  // habits
  html += '<div class="card"><div class="section-title"><span class="st-left">🔥 ' + t('today.habits') + '</span></div><div class="habit-row">';
  DB.habits.forEach(h => {
    const on = (DB.habitLog[iso] || []).includes(h.id);
    const st = habitStreak(h.id);
    html += '<button class="chip' + (on ? ' on' : '') + '" data-habit="' + h.id + '"' +
      (on ? ' style="background:' + h.color + '33;border:1.5px solid ' + h.color + '"' : '') + '>' +
      (on ? '✓ ' : '') + esc(h.name) + (st > 0 ? ' <span class="streak">🔥' + st + '</span>' : '') + '</button>';
  });
  html += '</div></div>';

  // tracker fill-in table (rows = trackers, columns = days, like her paper journal)
  html += '<div class="card wide"><div class="section-title"><span class="st-left">🎨 ' + t('today.quick') + '</span></div>' +
    todayTrackersTable();
  const pred = periodPrediction();
  if (pred) html += '<div class="muted mt8">🩸 ' + t('trk.predict') + ': <b>' + fmtDate(pred.next) + '</b> (' + t('trk.predictdays') + ' ' + pred.cycle + 'd)</div>';
  html += '</div>';
  // salida de emergencia para los dias que no dan
  html += '<button class="btn ghost small" id="bad-day-link" style="width:100%;margin-top:4px">🌧️ ' + t('bad.link') + '</button>';
  return html;
}

function todayTrackersTable() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const dim = daysInMonth(y, m);
  const today = todayISO();
  let html = '<div class="pixel-wrap" id="today-trk-wrap"><table class="pixel"><tr><th style="text-align:left">·</th>';
  for (let d = 1; d <= dim; d++) {
    const isToday = d === now.getDate();
    html += '<th style="' + (isToday ? 'color:var(--ink);font-size:11px;text-decoration:underline' : '') + '">' + d + '</th>';
  }
  html += '</tr>';
  OV_TRACKERS.forEach(k => {
    const def = TRACKER_DEFS[k];
    html += '<tr><td class="rowlbl" style="white-space:nowrap;font-size:11px">' + t('trk.' + k).replace(' tracker', '') + '</td>';
    for (let d = 1; d <= dim; d++) {
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const v = DB.trackers[k][iso];
      let style = '', inner = '';
      if (v) {
        if (def.multi) {
          inner = '<div class="multi-halves">' + v.map(x => '<span style="background:' + trkColor(k, x) + '"></span>').join('') + '</div>';
        } else {
          style = 'background:' + trkColor(k, v);
        }
      }
      html += '<td class="cell' + (iso === today ? ' today' : '') + '" data-ovtrk="' + k + '" data-date="' + iso + '" style="' + style + '">' + inner + '</td>';
    }
    html += '</tr>';
  });
  html += '</table></div><div class="muted center mt8">' + t('trk.pickday') + '</div>';
  return html;
}

// segunda línea con lugar y notas: solo aparece si los tiene
const MV_AVISO = 3;    // desde cuántos aplazamientos se muestra la marquita

function metaLineHTML(o) {
  const bits = [];
  if (o.place) bits.push('📍 ' + esc(o.place));
  if (o.notes) bits.push('📝 ' + esc(o.notes.length > 45 ? o.notes.slice(0, 45) + '…' : o.notes));
  // no es un regaño: es el dato de que algo lleva rodando y toca decidir qué hacer con ello
  if (!o.done && (o.mv || 0) >= MV_AVISO) {
    bits.push('<span class="tk-mv" title="' + esc(t('mv.title')) + '">↻' + o.mv + '</span>');
  }
  return bits.length ? '<span class="tk-meta">' + bits.join(' · ') + '</span>' : '';
}

function taskRowHTML(iso, tk) {
  const cat = catById(tk.cat);
  // la fuente de la tarea lleva el color de su categoría (más oscuro en tema claro para que se lea)
  const fontColor = cat && !tk.done
    ? ((DB.settings.theme === 'dark') ? cat.color : darker(cat.color))
    : null;
  return '<div class="task' + (tk.done ? ' done' : '') + '" data-task="' + tk.id + '" data-date="' + iso + '"' +
    (cat ? ' style="border-left:4px solid ' + cat.color + ';padding-left:8px;margin-left:-4px"' : '') + '>' +
    '<button class="tk-check">' + (tk.done ? '✓' : '') + '</button>' +
    (tk.time ? '<span class="tk-time">🕐 ' + tk.time + '</span>' : '') +
    '<span class="tk-main">' +
    '<span class="tk-title"' + (fontColor ? ' style="color:' + fontColor + ';font-weight:600"' : '') + '>' + esc(tk.title) + '</span>' +
    metaLineHTML(tk) + '</span>' +
    '<button class="tk-move" title="mover">📅</button>' +
    '<button class="tk-del">✕</button></div>';
}

function catSelectHTML(cls, selected) {
  return '<select class="' + cls + '"><option value="">◻ ' + t('cat.none') + '</option>' +
    (DB.categories || []).map(c =>
      '<option value="' + c.id + '"' + (selected === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
    '</select>';
}

function sortTasks(list) {
  return list.slice().sort((a, b) => (a.time || '99:99') < (b.time || '99:99') ? -1 : 1);
}

// ---------- FILTRO POR CATEGORÍA (Hoy / Semana / Mes) ----------
// Para enfocarse en un área a la vez sin que distraiga el resto del día.
function filtroActivo() { return (UI.filterCats || []).length > 0; }
// al agregar algo, preseleccionar la categoria solo si el filtro apunta a UNA
function catPorDefecto() {
  const f = UI.filterCats || [];
  return f.length === 1 ? f[0] : UI.lastCat;
}

function passesFilter(o) {
  const f = UI.filterCats || [];
  return !f.length || f.indexOf(o.cat) >= 0;
}

function filterBarHTML() {
  if (!(DB.categories || []).length) return '';
  let html = '<div class="goal-cat-tabs filter-bar">' +
    '<button class="chip' + (!(UI.filterCats || []).length ? ' on' : '') + '" data-fcat="">' + t('filter.all') + '</button>';
  DB.categories.forEach(c => {
    const on = (UI.filterCats || []).indexOf(c.id) >= 0;
    html += '<button class="chip' + (on ? ' on' : '') + '" data-fcat="' + c.id + '"' +
      (on ? ' style="background:' + c.color + '33;border-color:' + c.color + ';color:' + darker(c.color) + '"' : '') +
      '>' + esc(c.name) + '</button>';
  });
  return html + '</div>';
}

// aviso de lo que el filtro está escondiendo, para que nada desaparezca en silencio
function hiddenNoteHTML(n) {
  return n ? '<div class="muted center filter-hidden">' + t('filter.hidden').replace('{n}', n) + '</div>' : '';
}

function bindFilterBar(root) {
  root.querySelectorAll('[data-fcat]').forEach(b => b.onclick = () => {
    // varias a la vez: cada toque suma o quita; "todo" limpia
    const id = b.dataset.fcat;
    const f = UI.filterCats || (UI.filterCats = []);
    if (!id) UI.filterCats = [];
    else {
      const i = f.indexOf(id);
      if (i >= 0) f.splice(i, 1); else f.push(id);
    }
    render();
  });
}

// ---------- PENDIENTES SIN FECHA (bandeja de entrada) ----------
// Para anotar algo sin decidir todavía cuándo hacerlo; después se le
// asigna día con un toque y pasa a ser una tarea normal.
function inboxCardHTML() {
  const todos = DB.inbox || [];
  const items = todos.filter(passesFilter);          // el filtro también aplica aquí
  const ocultos = todos.length - items.length;
  let html = '<div class="card"><div class="section-title"><span class="st-left">📥 ' + t('inbox.title') +
    (items.length ? ' <span class="inbox-count">' + items.length + '</span>' : '') + '</span></div>';
  if (items.length) {
    html += '<div class="inbox-list">' + items.map(it => {
      const cat = catById(it.cat);
      const color = cat ? ((DB.settings.theme === 'dark') ? cat.color : darker(cat.color)) : null;
      return '<div class="task inbox-row" data-inbox="' + it.id + '"' +
        (cat ? ' style="border-left:4px solid ' + cat.color + ';padding-left:8px;margin-left:-4px"' : '') + '>' +
        '<span class="tk-main inbox-title"><span class="tk-title"' + (color ? ' style="color:' + color + ';font-weight:600"' : '') + '>' + esc(it.title) + '</span>' + metaLineHTML(it) + '</span>' +
        '<button class="btn small inbox-assign" title="' + t('inbox.assign') + '">📅</button>' +
        '<button class="tk-del inbox-del">✕</button></div>';
    }).join('') + '</div>';
  } else {
    html += '<div class="empty">' + (filtroActivo() && todos.length ? t('filter.none') : t('inbox.empty')) + '</div>';
  }
  html += hiddenNoteHTML(ocultos);
  html += '<div class="add-row"><input type="text" class="inbox-new" placeholder="' + t('inbox.ph') + '">' +
    '<button class="btn inbox-add">+</button></div>' +
    '<div class="add-row">' + catSelectHTML('inbox-cat', catPorDefecto()) + '</div></div>';
  return html;
}

function bindInbox(root) {
  const add = () => {
    const inp = root.querySelector('.inbox-new');
    if (!inp || !inp.value.trim()) return;
    const it = stamp({ id: uid(), title: inp.value.trim() });
    const cat = root.querySelector('.inbox-cat');
    if (cat && cat.value) { it.cat = cat.value; UI.lastCat = cat.value; }
    (DB.inbox || (DB.inbox = [])).push(it);
    saveDB(); render();
  };
  const btn = root.querySelector('.inbox-add');
  if (btn) btn.onclick = add;
  const inp = root.querySelector('.inbox-new');
  if (inp) inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  root.querySelectorAll('.inbox-row').forEach(row => {
    const id = row.dataset.inbox;
    row.querySelector('.inbox-assign').onclick = () => openAssignModal(id);
    row.querySelector('.inbox-title').onclick = () => openAssignModal(id);
    row.querySelector('.inbox-del').onclick = () => {
      tomb('inbox:' + id);
      DB.inbox = (DB.inbox || []).filter(x => x.id !== id);
      saveDB(); render();
    };
  });
}

// ---------- TRÁFICO DE LA SEMANA ----------
// Proyecto por proyecto, qué se trabaja esa semana. Es una lista que se tacha,
// ordenada por prioridad: el número 1 es lo más importante. Una sola lista por
// semana (clave 'N'+lunes), igual en Hoy y en Semana.
function traficoKey(ws) { return 'N' + ws; }

function traficoLista(ws) {
  const arr = (DB.trafico || {})[traficoKey(ws)] || [];
  // el orden vive en p (no en la posición del arreglo) para que sobreviva la sincronización
  return arr.slice().sort((a, b) => (a.p || 0) - (b.p || 0));
}

function traficoRowHTML(ws, it, num, primero, ultimo) {
  const cat = catById(it.cat);
  const color = cat ? ((DB.settings.theme === 'dark') ? cat.color : darker(cat.color)) : null;
  return '<div class="task tf-row' + (it.done ? ' done' : '') + '" data-tf-row="' + it.id + '" data-tf-ws="' + ws + '"' +
    (cat ? ' style="border-left:4px solid ' + cat.color + ';padding-left:8px;margin-left:-4px"' : '') + '>' +
    '<button class="tk-check tf-check">' + (it.done ? '✓' : '') + '</button>' +
    (num ? '<span class="tf-num' + (primero ? ' tf-top' : '') + '">' + num + '</span>'
         : '<span class="tf-num tf-num-done">✓</span>') +
    '<span class="tk-main tf-main"><span class="tk-title"' +
    (color && !it.done ? ' style="color:' + color + ';font-weight:600"' : '') + '>' + esc(it.title) + '</span></span>' +
    '<button class="gm-w" data-w="' + (it.w || 'n') + '" title="' + esc(t('peso.' + (it.w || 'n')) + ' · ' + (PUNTOS.trafico * pesoDe(it)) + ' pts') + '">' +
    PESO_ICONO[it.w || 'n'] + '</button>' +
    (it.done ? '' :
      '<button class="tf-mv tf-up' + (primero ? ' tf-off' : '') + '" title="' + esc(t('trafico.up')) + '">▲</button>' +
      '<button class="tf-mv tf-down' + (ultimo ? ' tf-off' : '') + '" title="' + esc(t('trafico.down')) + '">▼</button>') +
    '<button class="tk-del tf-del">✕</button></div>';
}

function traficoCardHTML(ws, opts) {
  opts = opts || {};
  const esEstaSemana = ws === weekStartISO(todayISO());
  const todos = traficoLista(ws);
  // el número es la prioridad real: no cambia aunque el filtro esconda cosas
  const pendTodas = todos.filter(x => !x.done).map((x, i) => ({ x: x, n: i + 1, fin: false }));
  const hechTodas = todos.filter(x => x.done).map(x => ({ x: x, n: 0, fin: true }));
  const pend = pendTodas.filter(o => passesFilter(o.x));
  const hechos = hechTodas.filter(o => passesFilter(o.x));
  const ocultos = (pendTodas.length - pend.length) + (hechTodas.length - hechos.length);

  let html = '<div class="card trafico-card"><div class="section-title">' +
    '<span class="st-left">🚦 ' + t('trafico.title') +
    (esEstaSemana && opts.badge ? ' <span class="tf-badge">' + t('trafico.thisweek') + '</span>' : '') +
    (todos.length ? ' <span class="tf-count">' + hechTodas.length + '/' + todos.length + '</span>' : '') +
    '</span>' +
    (opts.link ? '<button class="btn secondary small tf-go">' + t('trafico.open') + ' ›</button>' : '') +
    '</div>';

  if (pend.length || hechos.length) {
    html += '<div class="tf-list">' +
      pend.map(o => traficoRowHTML(ws, o.x, o.n, o.n === 1, o.n === pendTodas.length)).join('') +
      hechos.map(o => traficoRowHTML(ws, o.x, 0)).join('') + '</div>';
  } else {
    html += '<div class="empty">' + (filtroActivo() && todos.length ? t('filter.none') : t('trafico.empty')) + '</div>';
  }
  html += hiddenNoteHTML(ocultos);

  html += '<div class="add-row"><input type="text" class="tf-new" data-tf="' + ws + '" placeholder="' + esc(t('trafico.ph')) + '">' +
    '<button class="btn tf-add" data-tf="' + ws + '">+</button></div>' +
    '<div class="add-row">' + catSelectHTML('tf-cat', catPorDefecto()).replace('<select', '<select data-tf="' + ws + '"') + '</div></div>';
  return html;
}

function traficoMover(ws, id, dir) {
  const pend = traficoLista(ws).filter(x => !x.done);
  const i = pend.findIndex(x => x.id === id);
  const otro = pend[i + dir];
  if (i < 0 || !otro) return;                     // ya está en la punta
  const yo = pend[i], pYo = yo.p || 0, pOtro = otro.p || 0;
  yo.p = pOtro; otro.p = pYo;
  stamp(yo); stamp(otro);
  saveDB(); render();
}

function bindTrafico(root) {
  const agregar = (ws) => {
    const inp = root.querySelector('.tf-new[data-tf="' + ws + '"]');
    if (!inp || !inp.value.trim()) return;
    const k = traficoKey(ws);
    const arr = (DB.trafico || (DB.trafico = {}))[k] || (DB.trafico[k] = []);
    const maxP = arr.reduce((m, x) => Math.max(m, x.p || 0), 0);
    const it = stamp({ id: uid(), title: inp.value.trim(), done: false, p: maxP + 1 });
    const sel = root.querySelector('.tf-cat[data-tf="' + ws + '"]');
    if (sel && sel.value) { it.cat = sel.value; UI.lastCat = sel.value; }
    arr.push(it);
    stampKey('tf:' + k);
    saveDB(); render();
  };
  root.querySelectorAll('.tf-add').forEach(b => b.onclick = () => agregar(b.dataset.tf));
  root.querySelectorAll('.tf-new').forEach(inp => inp.onkeydown = e => {
    if (e.key === 'Enter') agregar(inp.dataset.tf);
  });

  root.querySelectorAll('.tf-row').forEach(row => {
    const ws = row.dataset.tfWs, id = row.dataset.tfRow;
    const it = (DB.trafico[traficoKey(ws)] || []).find(x => x.id === id);
    if (!it) return;
    row.querySelector('.tf-check').onclick = () => { it.done = !it.done; stamp(it); saveDB(); render(); };
    row.querySelector('.tf-del').onclick = () => {
      const k = traficoKey(ws);
      tomb('tf:' + k + ':' + id);
      DB.trafico[k] = (DB.trafico[k] || []).filter(x => x.id !== id);
      stampKey('tf:' + k);
      saveDB(); render();
    };
    const up = row.querySelector('.tf-up'), dn = row.querySelector('.tf-down');
    if (up) up.onclick = () => traficoMover(ws, id, -1);
    if (dn) dn.onclick = () => traficoMover(ws, id, 1);
    const w = row.querySelector('.gm-w');
    if (w) w.onclick = () => {
      it.w = pesoSiguiente(it.w);
      stamp(it); saveDB();
      toast(t('peso.' + it.w) + ' · ' + Math.round(PUNTOS.trafico * pesoDe(it)) + ' pts');
      render();
    };
  });

  const go = root.querySelector('.tf-go');
  if (go) go.onclick = () => {
    UI.week = weekStartISO(todayISO());
    UI.tab = 'week';
    render();
  };
}

// bloque plegable de lugar y notas: no estorba cuando no se usa
function detailsHTML(placeId, notesId, o) {
  const abierto = !!(o.place || o.notes);
  return '<details class="det"' + (abierto ? ' open' : '') + '><summary>➕ ' + t('task.details') + '</summary>' +
    '<label class="fld">📍 ' + t('task.place') + '</label>' +
    '<input type="text" id="' + placeId + '" placeholder="' + t('task.placeph') + '" value="' + esc(o.place || '') + '">' +
    '<label class="fld">📝 ' + t('task.notes') + '</label>' +
    '<textarea id="' + notesId + '" placeholder="' + t('task.notesph') + '" style="min-height:70px">' + esc(o.notes || '') + '</textarea>' +
    '</details>';
}

// editar un pendiente: se puede guardar SIN fecha, o agendarlo a un día
function openAssignModal(inboxId) {
  const it = (DB.inbox || []).find(x => x.id === inboxId);
  if (!it) return;
  let html = '<div class="modal-title">📥 ' + t('inbox.edit') + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<label class="fld">' + t('task.title') + '</label><input type="text" id="as-title" value="' + esc(it.title) + '">' +
    '<label class="fld">🎨 ' + t('cat.category') + '</label>' + catSelectHTML('as-cat', it.cat) +
    detailsHTML('as-place', 'as-notes', it) +
    '<button class="btn" id="as-keep" style="width:100%;margin-top:14px">💾 ' + t('inbox.keep') + '</button>' +
    '<div class="det-sep">' + t('inbox.orschedule') + '</div>' +
    // la fecha arranca VACÍA a propósito: así nunca se agenda sola para hoy
    '<input type="date" id="as-date" value="">' +
    '<div style="display:flex;gap:8px;margin-top:8px">' +
    '<button class="btn secondary small" data-quick="0" style="flex:1">' + t('inbox.today') + '</button>' +
    '<button class="btn secondary small" data-quick="1" style="flex:1">' + t('inbox.tomorrow') + '</button>' +
    '<button class="btn secondary small" data-quick="7" style="flex:1">' + t('inbox.nextweek') + '</button></div>' +
    '<label class="fld">🕐 ' + t('task.time') + '</label><input type="time" id="as-time">' +
    '<div class="modal-actions"><button class="btn secondary" id="md-cancel">' + t('common.cancel') + '</button>' +
    '<button class="btn" id="md-save" style="flex:2">📅 ' + t('inbox.schedule') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = md.querySelector('#md-cancel').onclick = closeModal;
  md.querySelectorAll('[data-quick]').forEach(b => b.onclick = () => {
    md.querySelector('#as-date').value = addDays(todayISO(), Number(b.dataset.quick));
  });

  const leer = () => ({
    title: md.querySelector('#as-title').value.trim(),
    cat: md.querySelector('.as-cat').value,
    place: md.querySelector('#as-place').value.trim(),
    notes: md.querySelector('#as-notes').value.trim()
  });

  // guardar los cambios dejándolo en pendientes
  md.querySelector('#as-keep').onclick = () => {
    const v = leer();
    if (!v.title) return;
    it.title = v.title;
    if (v.cat) it.cat = v.cat; else delete it.cat;
    if (v.place) it.place = v.place; else delete it.place;
    if (v.notes) it.notes = v.notes; else delete it.notes;
    stamp(it);
    saveDB(); closeModal(); render(); toast(t('common.saved'));
  };

  // pasarlo a un día concreto
  md.querySelector('#md-save').onclick = () => {
    const v = leer();
    const date = md.querySelector('#as-date').value;
    if (!v.title) return;
    if (!date) { toast(t('inbox.pickdate')); return; }
    const tk = stamp({ id: uid(), title: v.title, done: false });
    const time = md.querySelector('#as-time').value;
    if (time) tk.time = time;
    if (v.cat) tk.cat = v.cat;
    if (v.place) tk.place = v.place;
    if (v.notes) tk.notes = v.notes;
    (DB.tasks[date] || (DB.tasks[date] = [])).push(tk);
    tomb('inbox:' + it.id);
    DB.inbox = (DB.inbox || []).filter(x => x.id !== it.id);
    saveDB(); closeModal(); render();
    toast('📅 → ' + fmtDate(date));
  };
}

// filas de evento (Hoy/Semana/Mes): check para tacharlo, ✏️ o título para editarlo
function bindDayEvents(root) {
  root.querySelectorAll('.ev-row[data-evrow]').forEach(row => {
    const ev = DB.events.find(x => x.id === row.dataset.evrow);
    if (!ev) return;
    row.querySelector('.ev-check').onclick = () => { ev.done = !ev.done; stamp(ev); saveDB(); render(); };
    const open = () => openEventModal(ev.date, ev.id);
    row.querySelector('.ev-title').onclick = open;
    const edit = row.querySelector('.ev-edit');
    if (edit) edit.onclick = open;
  });
}

function bindToday(root) {
  if (esDiaMalo()) return bindBadDay(root);
  const iso = todayISO();
  bindTaskEvents(root);
  bindInbox(root);
  bindFilterBar(root);
  bindDayEvents(root);
  bindTrafico(root);
  bindGameCard(root);
  root.querySelectorAll('[data-habit]').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.habit;
    const log = DB.habitLog[iso] || (DB.habitLog[iso] = []);
    const i = log.indexOf(id);
    if (i >= 0) log.splice(i, 1); else { log.push(id); checkStreakCelebration(id); }
    stampKey('hab:' + iso);
    saveDB(); render();
  });
  root.querySelectorAll('td.cell[data-ovtrk]').forEach(td => td.onclick = () => openPixelPicker(td.dataset.ovtrk, td.dataset.date));
  const bd = root.querySelector('#bad-day-link');
  if (bd) bd.onclick = openBadDayModal;
  // auto-scroll the tracker table to today's column
  const wrap = root.querySelector('#today-trk-wrap');
  if (wrap) {
    const cell = wrap.querySelector('td.cell.today');
    if (cell) wrap.scrollLeft = Math.max(0, cell.offsetLeft - wrap.clientWidth / 2);
  }
  const inp = root.querySelector('#new-task');
  const add = () => {
    if (!inp.value.trim()) return;
    const tk = { id: uid(), title: inp.value.trim(), done: false };
    const tm = root.querySelector('#new-task-time').value;
    if (tm) tk.time = tm;
    const cat = root.querySelector('.cat-sel').value;
    if (cat) { tk.cat = cat; UI.lastCat = cat; }
    (DB.tasks[iso] || (DB.tasks[iso] = [])).push(stamp(tk));
    saveDB(); render();
  };
  root.querySelector('#btn-add-task').onclick = add;
  inp.onkeydown = e => { if (e.key === 'Enter') add(); };
}

function bindTaskEvents(root) {
  root.querySelectorAll('.task').forEach(row => {
    const iso = row.dataset.date, id = row.dataset.task;
    const list = DB.tasks[iso] || [];
    const tk = list.find(x => x.id === id);
    if (!tk) return;
    // no todas las filas traen todos los botones (la del modo día suave es mínima)
    const check = row.querySelector('.tk-check');
    if (check) check.onclick = () => { tk.done = !tk.done; stamp(tk); saveDB(); render(); };
    const del = row.querySelector('.tk-del');
    if (del) del.onclick = () => { tomb('task:' + iso + ':' + id); DB.tasks[iso] = list.filter(x => x.id !== id); saveDB(); render(); };
    // el bloque de texto completo (título + lugar/notas) abre el editor
    const texto = row.querySelector('.tk-main') || row.querySelector('.tk-title');
    if (texto) texto.onclick = () => openTaskModal(iso, id);
    const mover = row.querySelector('.tk-move');
    if (mover) mover.onclick = () => openTaskModal(iso, id);
  });
}

// edit task: title, time, move to another day
function openTaskModal(iso, id) {
  const list = DB.tasks[iso] || [];
  const tk = list.find(x => x.id === id);
  if (!tk) return;
  let html = '<div class="modal-title">✍️ ' + t('task.edit') + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<label class="fld">' + t('task.title') + '</label><input type="text" id="tk-title" value="' + esc(tk.title) + '">' +
    '<label class="fld">🎨 ' + t('cat.category') + '</label>' + catSelectHTML('cat-sel-edit', tk.cat) +
    '<label class="fld">⚖️ ' + t('peso.label') + '</label>' + pesoSelectHTML('tk-peso', tk.w, PUNTOS.tarea) +
    '<label class="fld">🕐 ' + t('task.time') + '</label><input type="time" id="tk-time" value="' + (tk.time || '') + '">' +
    '<label class="fld">📅 ' + t('task.date') + '</label><input type="date" id="tk-date" value="' + iso + '">' +
    detailsHTML('tk-place', 'tk-notes', tk) +
    ((tk.mv || 0) >= MV_AVISO && !tk.done
      ? '<div class="mv-note">↻ ' + t('mv.note').replace('{n}', tk.mv) + '</div>' : '') +
    '<button class="btn secondary" id="tk-toinbox" style="width:100%;margin-top:12px">📥 ' + t('task.toinbox') + '</button>' +
    '<div class="modal-actions"><button class="btn danger" id="tk-delete">🗑</button>' +
    '<button class="btn" id="md-save" style="flex:3">' + t('common.save') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = closeModal;
  // devolver la tarea a pendientes (sin fecha) hasta decidir cuándo
  md.querySelector('#tk-toinbox').onclick = () => {
    const it = stamp({ id: uid(), title: tk.title });
    if (tk.cat) it.cat = tk.cat;
    if (tk.place) it.place = tk.place;
    if (tk.notes) it.notes = tk.notes;
    if (tk.w) it.w = tk.w;
    if (tk.mv) it.mv = tk.mv;        // el historial de aplazamientos la acompaña
    (DB.inbox || (DB.inbox = [])).push(it);
    tomb('task:' + iso + ':' + id);
    DB.tasks[iso] = list.filter(x => x.id !== id);
    saveDB(); closeModal(); render();
    toast('📥 ' + t('inbox.title'));
  };
  md.querySelector('#tk-delete').onclick = () => {
    tomb('task:' + iso + ':' + id);
    DB.tasks[iso] = list.filter(x => x.id !== id);
    saveDB(); closeModal(); render();
  };
  md.querySelector('#md-save').onclick = () => {
    const title = md.querySelector('#tk-title').value.trim();
    if (!title) return;
    tk.title = title;
    const cat = md.querySelector('.cat-sel-edit').value;
    if (cat) tk.cat = cat; else delete tk.cat;
    const pw = md.querySelector('#tk-peso').value;
    if (pw && pw !== 'n') tk.w = pw; else delete tk.w;
    const tm = md.querySelector('#tk-time').value;
    if (tm) tk.time = tm; else delete tk.time;
    const pl = md.querySelector('#tk-place').value.trim();
    if (pl) tk.place = pl; else delete tk.place;
    const nt = md.querySelector('#tk-notes').value.trim();
    if (nt) tk.notes = nt; else delete tk.notes;
    const nd = md.querySelector('#tk-date').value;
    if (nd && nd !== iso) {
      // aplazar hacia adelante deja rastro; adelantar o reagendar hacia atrás no
      if (nd > iso && !tk.done) tk.mv = (tk.mv || 0) + 1;
      tomb('task:' + iso + ':' + id);
      DB.tasks[iso] = list.filter(x => x.id !== id);
      (DB.tasks[nd] || (DB.tasks[nd] = [])).push(tk);
      toast('📅 → ' + fmtDate(nd));
    }
    stamp(tk);
    saveDB(); closeModal(); render();
  };
}

// ---------- WEEK ----------
function renderWeek() {
  const ws = UI.week;
  const days = t('days.long');
  const today = todayISO();
  const wkEnd = addDays(ws, 6);
  let html = '<h1 class="page-title">' + t('week.title') + '</h1>' +
    '<div class="wk-nav"><button class="btn secondary small" id="wk-prev">‹</button>' +
    '<div><b>' + fmtDate(ws) + ' – ' + fmtDate(wkEnd, { year: true }) + '</b></div>' +
    '<button class="btn secondary small" id="wk-next">›</button></div>';
  html += filterBarHTML();
  // el tráfico va ARRIBA: primero se define la semana, después se mira día por día
  html += traficoCardHTML(ws, { badge: true });
  html += '<button class="btn secondary small" id="wk-collect" style="width:100%">📥 ' + t('week.moveundone') + '</button>';

  for (let i = 0; i < 7; i++) {
    const iso = addDays(ws, i);
    const d = fromISO(iso);
    html += '<div class="card wk-day' + (iso === today ? ' today-col' : '') + '">' +
      '<div class="wd-head"><span>' + days[d.getDay()] + ' ' + d.getDate() + (iso === today ? ' · ' + t('common.today') : '') + '</span></div>' +
      fechasLineaHTML(iso, { chica: true });
    html += dayItemsHTML(iso);
    html += hiddenNoteHTML(dayItemsHTML.hidden);
    html += '<div class="add-row"><input type="text" class="wk-new" data-date="' + iso + '" placeholder="' + t('week.addtask') + '">' +
      '<button class="btn small wk-add" data-date="' + iso + '">+</button></div>' +
      '<div class="add-row">' + catSelectHTML('wk-cat', catPorDefecto()).replace('<select', '<select data-date="' + iso + '"') +
      '<input type="time" class="time-inp wk-time" data-date="' + iso + '"></div></div>';
  }
  // pendientes sin fecha: aquí es donde tiene sentido repartirlos en la semana
  html += inboxCardHTML();
  return html;
}

function bindWeek(root) {
  root.querySelector('#wk-prev').onclick = () => { UI.week = addDays(UI.week, -7); render(); };
  root.querySelector('#wk-next').onclick = () => { UI.week = addDays(UI.week, 7); render(); };
  root.querySelector('#wk-collect').onclick = () => {
    const today = todayISO();
    let moved = 0;
    for (let i = 0; i < 7; i++) {
      const iso = addDays(UI.week, i);
      if (iso >= today) continue;
      const list = DB.tasks[iso] || [];
      const undone = list.filter(x => !x.done);
      if (!undone.length) continue;
      undone.forEach(x => { tomb('task:' + iso + ':' + x.id); x.mv = (x.mv || 0) + 1; stamp(x); });
      DB.tasks[iso] = list.filter(x => x.done);
      (DB.tasks[today] || (DB.tasks[today] = [])).push(...undone);
      moved += undone.length;
    }
    saveDB(); render(); toast('📥 ' + moved);
  };
  bindTaskEvents(root);
  bindDayEvents(root);
  bindInbox(root);
  bindFilterBar(root);
  root.querySelectorAll('.wk-add').forEach(btn => btn.onclick = () => {
    const iso = btn.dataset.date;
    const inp = root.querySelector('.wk-new[data-date="' + iso + '"]');
    if (!inp.value.trim()) return;
    const tk = { id: uid(), title: inp.value.trim(), done: false };
    const tm = root.querySelector('.wk-time[data-date="' + iso + '"]');
    if (tm && tm.value) tk.time = tm.value;
    const cat = root.querySelector('.wk-cat[data-date="' + iso + '"]');
    if (cat && cat.value) { tk.cat = cat.value; UI.lastCat = cat.value; }
    (DB.tasks[iso] || (DB.tasks[iso] = [])).push(stamp(tk));
    saveDB(); render();
  });
  root.querySelectorAll('.wk-new').forEach(inp => inp.onkeydown = e => {
    if (e.key === 'Enter') root.querySelector('.wk-add[data-date="' + inp.dataset.date + '"]').click();
  });
  bindTrafico(root);
}

// ---------- MONTH ----------
const EV_COLORS = { event: '#5bc8c0', holiday: '#f5c85c', highlight: '#e08bb8' };
const EV_ICONS = { event: '📌', holiday: '🎉', highlight: '🌟' };

// un evento se ve y se comporta como una tarea: hora, check y tachado
function eventRowHTML(e) {
  return '<div class="task ev-row' + (e.done ? ' done' : '') + '" data-evrow="' + e.id + '"' +
    ' style="border-left:4px solid ' + EV_COLORS[e.type] + ';padding-left:8px;margin-left:-4px">' +
    '<button class="tk-check ev-check">' + (e.done ? '✓' : '') + '</button>' +
    (e.time ? '<span class="tk-time">🕐 ' + e.time + '</span>' : '') +
    '<span class="tk-main ev-title">' +
    '<span class="tk-title">' + EV_ICONS[e.type] + ' ' + esc(e.title) + '</span>' +
    metaLineHTML(e) + '</span>' +
    '<button class="tk-move ev-edit" title="' + t('common.edit') + '">✏️</button></div>';
}

// fila de tarea para la lista del mes: igual que la del evento, con su fecha
function monthTaskRowHTML(iso, tk) {
  const cat = catById(tk.cat);
  const fontColor = cat && !tk.done
    ? ((DB.settings.theme === 'dark') ? cat.color : darker(cat.color))
    : null;
  return '<div class="task' + (tk.done ? ' done' : '') + '" data-task="' + tk.id + '" data-date="' + iso + '"' +
    (cat ? ' style="border-left:4px solid ' + cat.color + ';padding-left:8px;margin-left:-4px"' : '') + '>' +
    '<button class="tk-check">' + (tk.done ? '✓' : '') + '</button>' +
    '<span class="ev-date">' + fmtDate(iso) + (tk.time ? ' · ' + tk.time : '') + '</span>' +
    '<span class="tk-main">' +
    '<span class="tk-title"' + (fontColor ? ' style="color:' + fontColor + ';font-weight:600"' : '') + '>' + esc(tk.title) + '</span>' +
    metaLineHTML(tk) + '</span>' +
    '<button class="tk-move" title="' + t('common.edit') + '">✏️</button>' +
    '<button class="tk-del">✕</button></div>';
}

// lista unificada del día: eventos + tareas, ordenados por hora
// (guarda en dayItemsHTML.hidden cuántos escondió el filtro)
function dayItemsHTML(iso) {
  const evs = DB.events.filter(e => e.date === iso).map(e => ({ kind: 'ev', time: e.time || '', obj: e }));
  const tks = (DB.tasks[iso] || []).map(tk => ({ kind: 'tk', time: tk.time || '', obj: tk }));
  const all = evs.concat(tks).sort((a, b) => (a.time || '99:99') < (b.time || '99:99') ? -1 : 1);
  const vis = all.filter(it => passesFilter(it.obj));
  dayItemsHTML.hidden = all.length - vis.length;
  return vis.map(it => it.kind === 'ev' ? eventRowHTML(it.obj) : taskRowHTML(iso, it.obj)).join('');
}

function renderMonth() {
  const { y, m } = UI.month;
  const months = t('months');
  let html = '<h1 class="page-title">' + (UI.monthMode === 'year' ? y : months[m] + ' ' + y) + '</h1>';
  html += '<div class="wk-nav"><button class="btn secondary small" id="mo-prev">‹</button>' +
    '<div class="seg"><button id="seg-month" class="' + (UI.monthMode === 'month' ? 'on' : '') + '">' + t('month.month') + '</button>' +
    '<button id="seg-year" class="' + (UI.monthMode === 'year' ? 'on' : '') + '">' + t('month.year') + '</button></div>' +
    '<button class="btn secondary small" id="mo-next">›</button></div>';

  if (UI.monthMode === 'year') return html + renderYearOverview(y);
  html += filterBarHTML();

  // calendar grid (lunes primero)
  const dshort = t('days.short');
  const first = mondayCol(new Date(y, m, 1).getDay());
  const dim = daysInMonth(y, m);
  const today = todayISO();
  html += '<div class="card"><table class="cal"><tr>' + dshort.map(d => '<th>' + d + '</th>').join('') + '</tr>';
  let day = 1;
  for (let r = 0; r < 6 && day <= dim; r++) {
    html += '<tr>';
    for (let c = 0; c < 7; c++) {
      const cellIdx = r * 7 + c;
      if (cellIdx < first || day > dim) { html += '<td class="other"></td>'; continue; }
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const evs = DB.events.filter(e => e.date === iso);
      const fx = fechasDelDia(iso);
      const esFestivo = fx.some(x => x.tipo === 'festivo');
      html += '<td data-date="' + iso + '" class="' + (iso === today ? 'today' : '') + (esFestivo ? ' festivo' : '') + '"' +
        (fx.length ? ' title="' + esc(fx.map(x => x.titulo).join(' · ')) + '"' : '') + '>' +
        '<span class="dnum">' + day + '</span>' +
        '<div class="dots">' + evs.map(e => '<span class="ev-dot" style="background:' + EV_COLORS[e.type] + '"></span>').join('') +
        fx.map(x => fxMarca(x.tipo)).join('') + '</div></td>';
      day++;
    }
    html += '</tr>';
  }
  html += '</table><div class="legend mt8">' +
    '<div class="lg"><span class="dot" style="background:' + EV_COLORS.event + '"></span>' + t('ev.event') + '</div>' +
    '<div class="lg"><span class="dot" style="background:' + EV_COLORS.holiday + '"></span>' + t('ev.holiday') + '</div>' +
    (festivosActivos() ? '<div class="lg"><span class="fx-pt"></span> ' + t('fx.co') + '</div>' : '') +
    '</div></div>';

  // events of month
  const mk = y + '-' + String(m + 1).padStart(2, '0');
  const monthEvs = DB.events.filter(e => e.date.startsWith(mk)).sort((a, b) => a.date < b.date ? -1 : 1);
  html += '<div class="m-bar"><div class="section-title"><span class="st-left">📌 ' + t('month.items') + '</span>' +
    '<button class="btn small" id="ev-add">+</button></div></div>';
  // proyección completa del mes: eventos + tareas, en la misma lista
  const monthItems = monthEvs.map(e => ({ date: e.date, time: e.time || '', kind: 'ev', obj: e }));
  Object.keys(DB.tasks).forEach(d => {
    if (!d.startsWith(mk)) return;
    DB.tasks[d].forEach(tk => monthItems.push({ date: d, time: tk.time || '', kind: 'tk', obj: tk }));
  });
  monthItems.sort((a, b) => (a.date + (a.time || '99:99')) < (b.date + (b.time || '99:99')) ? -1 : 1);
  const mesTotal = monthItems.length;
  const monthVis = monthItems.filter(it => passesFilter(it.obj));
  const mesOcultos = mesTotal - monthVis.length;
  // La lista del mes era un chorizo de 100+ filas en orden de fecha. Agrupada
  // por categoria se puede leer: cada grupo con su nombre, su color y cuantas
  // van hechas. Dentro de cada grupo se mantiene el orden por fecha.
  const filaMes = it => it.kind === 'ev'
    ? '<div class="task ev-row' + (it.obj.done ? ' done' : '') + '" data-evrow="' + it.obj.id + '"' +
      ' style="border-left:4px solid ' + EV_COLORS[it.obj.type] + ';padding-left:8px;margin-left:-4px">' +
      '<button class="tk-check ev-check">' + (it.obj.done ? '✓' : '') + '</button>' +
      '<span class="ev-date">' + fmtDate(it.obj.date) + (it.obj.time ? ' · ' + it.obj.time : '') + '</span>' +
      '<span class="tk-main ev-title"><span class="tk-title">' + EV_ICONS[it.obj.type] + ' ' + esc(it.obj.title) + '</span>' + metaLineHTML(it.obj) + '</span>' +
      '<button class="tk-move ev-edit">✏️</button>' +
      '<button class="tk-del" data-ev="' + it.obj.id + '">✕</button></div>'
    : monthTaskRowHTML(it.date, it.obj);

  {
    const grupos = [];
    const porId = {};
    const meter = (id, nombre, color) => {
      if (!porId[id]) { porId[id] = { id: id, nombre: nombre, color: color, items: [] }; grupos.push(porId[id]); }
      return porId[id];
    };
    (DB.categories || []).forEach(c => { porId[c.id] = null; });   // conserva su orden
    monthVis.forEach(it => {
      if (it.kind === 'ev') { meter('_ev', t('month.events'), EV_COLORS.event).items.push(it); return; }
      const c = catById(it.obj.cat);
      if (c) meter(c.id, c.name, c.color).items.push(it);
      else meter('_sin', t('cat.none'), null).items.push(it);
    });
    // si filtra por una categoria que este mes no tiene nada, igual se muestra
    // su cuadrito: si no, no habria donde agregarle
    (UI.filterCats || []).forEach(id => {
      const c = catById(id);
      if (c && !porId[c.id]) meter(c.id, c.name, c.color);
    });
    // el orden de la app manda; los eventos y lo sin categoria, al final
    const peso = g => (g.id === '_ev' ? 2 : g.id === '_sin' ? 3 : 1);
    const idx = {};
    (DB.categories || []).forEach((c, i) => { idx[c.id] = i; });
    grupos.sort((a, b) => (peso(a) - peso(b)) || ((idx[a.id] === undefined ? 99 : idx[a.id]) - (idx[b.id] === undefined ? 99 : idx[b.id])));

    html += grupos.length ? '<div class="m-grid">' + grupos.map(g => {
      const hechas = g.items.filter(x => x.obj.done).length;
      return '<div class="card m-group"><div class="m-group-head">' +
        (g.color ? '<span class="an-dot" style="background:' + g.color + '"></span>' : '') +
        '<span class="m-group-name">' + esc(g.nombre) + '</span>' +
        '<span class="m-group-n">' + hechas + '/' + g.items.length + '</span></div>' +
        (g.items.length ? g.items.map(filaMes).join('') : '<div class="empty">' + t('month.noitems') + '</div>') +
        (g.id === '_ev' ? '' : mesAddHTML(g.id === '_sin' ? '' : g.id, y, m)) +
        '</div>';
    }).join('') + '</div>'
      : '<div class="empty">' + (filtroActivo() && mesTotal ? t('filter.none') : t('month.noitems')) + '</div>';
  }
  html += hiddenNoteHTML(mesOcultos);

  html += fechasCardHTML(y, m);

  // highlights
  const hls = DB.highlights[mk] || [];
  html += '<div class="card"><div class="section-title"><span class="st-left">🌟 ' + t('month.highlights') + '</span></div>';
  html += hls.length ? hls.map(h =>
    '<div class="hl-item"><span class="hl-mark">✦</span><span style="flex:1">' + esc(h.text) + '</span>' +
    '<button class="tk-del" data-hl="' + h.id + '">✕</button></div>').join('')
    : '<div class="empty">' + t('month.nohl') + '</div>';
  html += '<div class="add-row"><input type="text" id="new-hl" placeholder="' + t('month.addhl') + '">' +
    '<button class="btn" id="btn-add-hl">+</button></div></div>';
  return html;
}

function renderYearOverview(y) {
  const months = t('months'), dshort = t('days.short');
  const today = todayISO();
  const headColors = ['#bfe8e5', '#bfe8e5', '#bfe8e5', '#fcd9c4', '#fcd9c4', '#fcd9c4', '#ecc7de', '#ecc7de', '#ecc7de', '#f8dfa0', '#f8dfa0', '#f8dfa0'];
  let html = '<div class="card wide"><div class="mini-months">';
  for (let m = 0; m < 12; m++) {
    const first = mondayCol(new Date(y, m, 1).getDay()), dim = daysInMonth(y, m);
    html += '<div class="mini-m"><div class="mm-name" style="background:' + headColors[m] + '">' + months[m].slice(0, 3) + '</div><table><tr>' +
      dshort.map(d => '<td style="font-weight:700">' + d + '</td>').join('') + '</tr><tr>';
    for (let i = 0; i < first; i++) html += '<td></td>';
    for (let d = 1; d <= dim; d++) {
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const evs = DB.events.filter(e => e.date === iso);
      let cls = '';
      if (evs.some(e => e.type === 'highlight')) cls = 'hlt';
      else if (evs.some(e => e.type === 'holiday')) cls = 'hol';
      else if (evs.length) cls = 'evt';
      html += '<td class="' + cls + '"' + (iso === today ? ' style="text-decoration:underline;font-weight:700"' : '') + '>' + d + '</td>';
      if ((first + d) % 7 === 0 && d < dim) html += '</tr><tr>';
    }
    html += '</tr></table></div>';
  }
  html += '</div><div class="legend mt8">' +
    '<div class="lg"><span class="dot" style="background:#f5c85c;border-radius:50%"></span>' + t('ev.holiday') + '</div>' +
    '<div class="lg"><span class="dot" style="box-shadow:inset 0 0 0 1.5px var(--ink);background:none;border-radius:50%"></span>' + t('ev.event') + '</div>' +
    '<div class="lg"><span class="dot" style="background:#e08bb8;border-radius:50%"></span>' + t('ev.highlight') + '</div></div></div>';

  // year highlights list
  const yhl = DB.events.filter(e => e.type === 'highlight' && e.date.startsWith(String(y))).sort((a, b) => a.date < b.date ? -1 : 1);
  if (yhl.length) {
    html += '<div class="card"><div class="section-title"><span class="st-left">💖 ' + t('ev.highlight') + 's ' + y + '</span></div>';
    html += yhl.map(e => '<div class="ev-item"><span class="ev-date">' + fmtDate(e.date) + '</span><span>' + esc(e.title) + '</span></div>').join('');
    html += '</div>';
  }
  return html;
}

// Agregar directo a una categoria desde su cuadrito del mes. La categoria ya
// viene puesta (es la del cuadrito); lo unico que hace falta es el dia.
function mesAddHTML(catId, y, m) {
  const hoy = todayISO();
  const mk = y + '-' + String(m + 1).padStart(2, '0');
  const porDefecto = hoy.startsWith(mk) ? hoy : mk + '-01';
  return '<div class="add-row m-add"><input type="text" class="m-new" data-mcat="' + catId + '" placeholder="' + t('week.addtask') + '">' +
    '<button class="btn m-go" data-mcat="' + catId + '">+</button></div>' +
    '<div class="add-row"><input type="date" class="m-date" data-mcat="' + catId + '" value="' + porDefecto + '">' +
    '<input type="time" class="time-inp m-time" data-mcat="' + catId + '"></div>';
}

function bindMonth(root) {
  bindFilterBar(root);
  bindFechas(root);
  const agregarAlMes = (cat) => {
    const sel = '[data-mcat="' + cat + '"]';
    const inp = root.querySelector('input.m-new' + sel);
    const fecha = root.querySelector('input.m-date' + sel);
    if (!inp || !inp.value.trim() || !fecha || !fecha.value) return;
    const tk = stamp({ id: uid(), title: inp.value.trim(), done: false });
    const hr = root.querySelector('input.m-time' + sel);
    if (hr && hr.value) tk.time = hr.value;
    if (cat) { tk.cat = cat; UI.lastCat = cat; }
    (DB.tasks[fecha.value] || (DB.tasks[fecha.value] = [])).push(tk);
    saveDB(); render();
  };
  root.querySelectorAll('.m-go').forEach(b => b.onclick = () => agregarAlMes(b.dataset.mcat));
  root.querySelectorAll('input.m-new').forEach(i => i.onkeydown = e => {
    if (e.key === 'Enter') agregarAlMes(i.dataset.mcat);
  });
  root.querySelector('#mo-prev').onclick = () => {
    if (UI.monthMode === 'year') UI.month.y--;
    else { UI.month.m--; if (UI.month.m < 0) { UI.month.m = 11; UI.month.y--; } }
    render();
  };
  root.querySelector('#mo-next').onclick = () => {
    if (UI.monthMode === 'year') UI.month.y++;
    else { UI.month.m++; if (UI.month.m > 11) { UI.month.m = 0; UI.month.y++; } }
    render();
  };
  root.querySelector('#seg-month').onclick = () => { UI.monthMode = 'month'; render(); };
  root.querySelector('#seg-year').onclick = () => { UI.monthMode = 'year'; render(); };
  if (UI.monthMode === 'year') return;

  root.querySelectorAll('td[data-date]').forEach(td => td.onclick = () => openEventModal(td.dataset.date));
  const evAdd = root.querySelector('#ev-add');
  if (evAdd) evAdd.onclick = () => openEventModal(null);
  bindDayEvents(root);
  bindTaskEvents(root); // las tareas del mes: check, editar (✏️) y borrar
  root.querySelectorAll('[data-ev]').forEach(btn => btn.onclick = e => {
    e.stopPropagation();
    tomb('ev:' + btn.dataset.ev);
    DB.events = DB.events.filter(x => x.id !== btn.dataset.ev);
    saveDB(); render();
  });
  root.querySelectorAll('[data-hl]').forEach(btn => btn.onclick = () => {
    const mk = UI.month.y + '-' + String(UI.month.m + 1).padStart(2, '0');
    tomb('hl:' + mk + ':' + btn.dataset.hl);
    DB.highlights[mk] = (DB.highlights[mk] || []).filter(x => x.id !== btn.dataset.hl);
    saveDB(); render();
  });
  const hlInp = root.querySelector('#new-hl');
  const addHl = () => {
    if (!hlInp.value.trim()) return;
    const mk = UI.month.y + '-' + String(UI.month.m + 1).padStart(2, '0');
    (DB.highlights[mk] || (DB.highlights[mk] = [])).push(stamp({ id: uid(), text: hlInp.value.trim() }));
    saveDB(); render();
  };
  root.querySelector('#btn-add-hl').onclick = addHl;
  hlInp.onkeydown = e => { if (e.key === 'Enter') addHl(); };
}

function openEventModal(dateIso, evId) {
  const editing = evId ? DB.events.find(e => e.id === evId) : null;
  const def = (editing && editing.date) || dateIso || dateISO(new Date(UI.month.y, UI.month.m, 1));
  // al tocar un día del calendario: si ya tiene eventos, se listan para elegir cuál editar
  const dayEvs = (!editing && dateIso) ? DB.events.filter(e => e.date === dateIso) : [];
  let html = '<div class="modal-title">' + (editing ? '✏️ ' + t('ev.edit') : t('ev.newitem')) +
    (dateIso && !editing ? ' · ' + fmtDate(dateIso) : '') + '<button class="icon-btn" id="md-x">✕</button></div>';
  if (dayEvs.length) {
    html += dayEvs.map(e => '<div class="ev-item" data-mdopen="' + e.id + '" style="cursor:pointer">' +
      '<span class="ev-dot" style="background:' + EV_COLORS[e.type] + ';width:9px;height:9px;border-radius:50%"></span>' +
      '<span style="flex:1">' + (e.done ? '✓ ' : '') + esc(e.title) + (e.time ? ' · ' + e.time : '') + '</span>' +
      '<span class="muted">✏️</span></div>').join('');
  }
  // Todo lo que anotaba en Mes nacia como evento. El evento es para lo
  // especial (una salida, algo que programa con tiempo); lo del dia a dia es
  // una tarea normal. Al crear se elige, y por defecto es TAREA.
  if (!editing) {
    html += '<div class="kind-pick">' +
      '<button class="chip on" id="k-task">✍️ ' + t('ev.astask') + '</button>' +
      '<button class="chip" id="k-ev">📌 ' + t('ev.asevent') + '</button></div>';
  }
  html += '<label class="fld">' + t('ev.title') + '</label><input type="text" id="ev-title" value="' + (editing ? esc(editing.title) : '') + '">' +
    '<label class="fld">' + t('ev.date') + '</label><input type="date" id="ev-date" value="' + def + '">' +
    '<label class="fld">🕐 ' + t('task.time') + '</label><input type="time" id="ev-time" value="' + (editing && editing.time ? editing.time : '') + '">' +
    '<div id="k-task-blk"' + (editing ? ' hidden' : '') + '><label class="fld">🎨 ' + t('cat.category') + '</label>' +
    catSelectHTML('ev-cat', catPorDefecto()) + '</div>' +
    detailsHTML('ev-place', 'ev-notes', editing || {}) +
    '<div id="k-ev-blk"' + (editing ? '' : ' hidden') + '><label class="fld">' + t('ev.type') + '</label><select id="ev-type">' +
    ['event', 'holiday'].map(k =>
      '<option value="' + k + '"' + (editing && editing.type === k ? ' selected' : '') + '>' + t('ev.' + k) + '</option>').join('') +
    '</select></div>' +
    '<div class="modal-actions">' +
    (editing ? '<button class="btn danger" id="ev-delete">🗑</button>' : '') +
    '<button class="btn secondary" id="md-cancel">' + t('common.cancel') + '</button>' +
    '<button class="btn" id="md-save" style="flex:2">' + t('common.save') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = md.querySelector('#md-cancel').onclick = closeModal;
  md.querySelectorAll('[data-mdopen]').forEach(el => el.onclick = () => openEventModal(dateIso, el.dataset.mdopen));
  const bTask = md.querySelector('#k-task'), bEv = md.querySelector('#k-ev');
  const esEvento = () => !!(bEv && bEv.classList.contains('on'));
  if (bTask) {
    const pick = (ev) => {
      bEv.classList.toggle('on', ev); bTask.classList.toggle('on', !ev);
      md.querySelector('#k-ev-blk').hidden = !ev;
      md.querySelector('#k-task-blk').hidden = ev;
    };
    bTask.onclick = () => pick(false);
    bEv.onclick = () => pick(true);
  }
  if (editing) md.querySelector('#ev-delete').onclick = () => {
    tomb('ev:' + editing.id);
    DB.events = DB.events.filter(x => x.id !== editing.id);
    saveDB(); closeModal(); render();
  };
  md.querySelector('#md-save').onclick = () => {
    const title = md.querySelector('#ev-title').value.trim();
    if (!title) return;
    const time = md.querySelector('#ev-time').value;
    const fecha = md.querySelector('#ev-date').value;
    const lugar = md.querySelector('#ev-place').value.trim();
    const notas = md.querySelector('#ev-notes').value.trim();

    // tarea normal: va al dia, como cualquier otra
    if (!editing && !esEvento()) {
      const tk = stamp({ id: uid(), title: title, done: false });
      if (time) tk.time = time;
      const cat = md.querySelector('.ev-cat');
      if (cat && cat.value) { tk.cat = cat.value; UI.lastCat = cat.value; }
      if (lugar) tk.place = lugar;
      if (notas) tk.notes = notas;
      (DB.tasks[fecha] || (DB.tasks[fecha] = [])).push(tk);
      saveDB(); closeModal(); render(); toast(t('common.saved'));
      return;
    }

    const ev = editing || { id: uid(), done: false };
    ev.title = title;
    ev.date = fecha;
    ev.type = md.querySelector('#ev-type').value;
    if (time) ev.time = time; else delete ev.time;
    if (lugar) ev.place = lugar; else delete ev.place;
    if (notas) ev.notes = notas; else delete ev.notes;
    stamp(ev);
    if (!editing) DB.events.push(ev);
    saveDB(); closeModal(); render(); toast(t('common.saved'));
  };
}

// ---------- TRACKERS ----------
const TRACKER_LIST = ['anuario', 'resumen', 'insights', 'mood', 'productivity', 'sleep', 'health', 'period', 'gym', 'habits', 'body'];

// ---------- INSIGHTS: correlaciones con sus datos reales ----------
const INS_MP = { fantastic: 5, great: 4, okay: 3, down: 2, sad: 1 };
const INS_PP = { high: 3, mid: 2, low: 1 }; // rest no cuenta
const INS_SH = { s9: 9.5, s78: 7.5, s65: 5.5, s43: 3.5, s3: 2.5, s0: 0 };
const insAvg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length) : null;
// reemplaza TODAS las apariciones de un marcador (los textos repiten {top}/{worst})
const fill = (str, k, v) => str.split('{' + k + '}').join(v);

const INS_MIN_N = 5;      // mínimo de días en cada grupo para comparar
const INS_MIN_REL = 0.12; // diferencia mínima (12% del rango) para considerarla real

// compara dos grupos y decide si la diferencia dice algo o es ruido
function insCompare(A, B, scale) {
  if (A.length < INS_MIN_N || B.length < INS_MIN_N) return null; // sin datos suficientes
  const a = insAvg(A), b = insAvg(B);
  const rel = Math.abs(a - b) / (scale - 1);
  if (rel < INS_MIN_REL) return { sig: false, a, b, n: A.length + B.length };
  return {
    sig: true, a, b, up: a > b, n: A.length + B.length,
    pct: Math.round(Math.abs(a - b) / Math.min(a, b) * 100),
    strong: rel >= 0.3
  };
}

function renderInsights() {
  const mood = DB.trackers.mood, prod = DB.trackers.productivity;
  const sleep = DB.trackers.sleep, gym = DB.trackers.gym, period = DB.trackers.period;
  const cards = [], sinPatron = [];

  // parte los días en dos grupos según una condición, midiendo otra métrica
  function split(metrica, escalaMap, condicion) {
    const si = [], no = [];
    for (const d in metrica) {
      const v = escalaMap[metrica[d]];
      if (v === undefined) continue;
      (condicion(d) ? si : no).push(v);
    }
    return [si, no];
  }

  function addCmp(icon, key, A, B, scale) {
    const r = insCompare(A, B, scale);
    if (!r) return;
    if (!r.sig) { sinPatron.push(t('ins.' + key)); return; }
    const hi = Math.max(r.a, r.b).toFixed(1), lo = Math.min(r.a, r.b).toFixed(1);
    let txt = t('ins.' + key + (r.up ? '.up' : '.down'));
    txt = fill(txt, 'hi', '<b>' + hi + '/' + scale + '</b>');
    txt = fill(txt, 'lo', '<b>' + lo + '/' + scale + '</b>');
    txt = fill(txt, 'pct', r.pct);
    cards.push([icon + ' ' + t('ins.' + key), txt + ' <span class="muted">(' + r.n + ' ' + t('today.days') + ')</span>',
      r.strong]);
  }

  const durmioBien = d => INS_SH[sleep[d]] !== undefined && INS_SH[sleep[d]] >= 6.5;
  const conSueno = d => sleep[d] !== undefined;
  const entreno = d => gym[d] && gym[d] !== 'rest';
  const conHabitos = d => (DB.habitLog[d] || []).length >= 3;
  const enPeriodo = d => (period[d] || []).includes('flow');

  // sueño → productividad y ánimo (solo días con sueño registrado)
  const [sp1, sp2] = (() => {
    const si = [], no = [];
    for (const d in prod) {
      if (!conSueno(d) || INS_PP[prod[d]] === undefined) continue;
      (durmioBien(d) ? si : no).push(INS_PP[prod[d]]);
    }
    return [si, no];
  })();
  addCmp('😴', 'sleepprod', sp1, sp2, 3);
  const [sm1, sm2] = (() => {
    const si = [], no = [];
    for (const d in mood) {
      if (!conSueno(d) || !INS_MP[mood[d]]) continue;
      (durmioBien(d) ? si : no).push(INS_MP[mood[d]]);
    }
    return [si, no];
  })();
  addCmp('🌙', 'sleepmood', sm1, sm2, 5);

  // gym → ánimo y productividad
  const [gm1, gm2] = split(mood, INS_MP, entreno);
  addCmp('🏋️', 'gymmood', gm1, gm2, 5);
  const [gp1, gp2] = split(prod, INS_PP, entreno);
  addCmp('💪', 'gymprod', gp1, gp2, 3);

  // hábitos → productividad y ánimo
  const [hp1, hp2] = split(prod, INS_PP, conHabitos);
  addCmp('🔁', 'habitprod', hp1, hp2, 3);
  const [hm1, hm2] = split(mood, INS_MP, conHabitos);
  addCmp('✨', 'habitmood', hm1, hm2, 5);

  // periodo → ánimo
  const [rm1, rm2] = split(mood, INS_MP, enPeriodo);
  addCmp('🩸', 'periodmood', rm1, rm2, 5);

  // energía por día de semana
  const wd = [[], [], [], [], [], [], []];
  for (const d in prod) {
    const p = INS_PP[prod[d]];
    if (p !== undefined) wd[fromISO(d).getDay()].push(p);
  }
  const conDatos = wd.map((a, i) => a.length >= 3 ? { i, v: insAvg(a) } : null).filter(Boolean);
  if (conDatos.length >= 4) {
    const orden = conDatos.slice().sort((a, b) => b.v - a.v);
    const top = orden[0], low = orden[orden.length - 1];
    if ((top.v - low.v) / 2 >= INS_MIN_REL) {
      const dias = t('days.long');
      let et = t('ins.energy.t');
      et = fill(et, 'top', '<b>' + dias[top.i] + '</b>');
      et = fill(et, 'tv', top.v.toFixed(1));
      et = fill(et, 'low', '<b>' + dias[low.i] + '</b>');
      et = fill(et, 'lv', low.v.toFixed(1));
      cards.push(['🔋 ' + t('ins.energy'), et, true]);
    } else sinPatron.push(t('ins.energy'));
  }

  // cumplimiento de tareas por categoría
  const porCat = {};
  for (const d in DB.tasks) {
    DB.tasks[d].forEach(tk => {
      const c = catById(tk.cat);
      const name = c ? c.name : t('cat.none');
      porCat[name] = porCat[name] || { d: 0, t: 0 };
      porCat[name].t++;
      if (tk.done) porCat[name].d++;
    });
  }
  const cats = Object.keys(porCat).filter(c => porCat[c].t >= 4)
    .map(c => ({ c, pct: Math.round(porCat[c].d / porCat[c].t * 100), n: porCat[c].t }))
    .sort((a, b) => b.pct - a.pct);
  if (cats.length >= 2) {
    const best = cats[0], worst = cats[cats.length - 1];
    if (best.pct - worst.pct >= 20) {
      let ct = t('ins.cats.t');
      ct = fill(ct, 'best', '<b>' + esc(best.c) + '</b>');
      ct = fill(ct, 'bp', best.pct);
      ct = fill(ct, 'worst', '<b>' + esc(worst.c) + '</b>');
      ct = fill(ct, 'wp', worst.pct);
      cards.push(['🎨 ' + t('ins.cats'), ct, true]);
    } else sinPatron.push(t('ins.cats'));
  }

  // las más fuertes primero
  cards.sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0));

  let html = '';
  if (!cards.length && !sinPatron.length) return '<div class="card"><div class="empty">' + t('ins.empty') + '</div></div>';
  cards.forEach(([title, body, strong]) => {
    html += '<div class="card"' + (strong ? ' style="border-color:var(--teal)"' : '') + '>' +
      '<div class="section-title"><span class="st-left">' + title + (strong ? ' 🔥' : '') + '</span></div>' +
      '<div>' + body + '</div></div>';
  });
  if (!cards.length) html += '<div class="card"><div class="empty">' + t('ins.nostrong') + '</div></div>';
  if (sinPatron.length) {
    html += '<div class="card"><div class="muted">' + t('ins.nopattern').replace('{list}', sinPatron.join(', ')) + '</div></div>';
  }
  html += '<div class="muted center mt8">' + t('ins.more') + '</div>';
  return html;
}

function renderTrackers() {
  const trk = UI.trk;
  // sin barra deslizable: los botones se acomodan en varias filas y se ven todos
  let html = '<h1 class="page-title">trackers</h1><div class="goal-cat-tabs">';
  TRACKER_LIST.forEach(k => {
    html += '<button class="chip' + (k === trk ? ' on' : '') + '" data-seltrk="' + k + '"' +
      (k === trk ? ' style="background:var(--teal);color:#fff;border-color:var(--teal)"' : '') + '>' + t('trk.' + k).replace(' tracker', '') + '</button>';
  });
  html += '</div>';

  if (trk === 'anuario') return html + renderAnuario();
  if (trk === 'resumen') return html + renderOverview();
  if (trk === 'insights') return html + renderInsights();
  if (trk === 'habits') return html + renderHabitTracker();
  if (trk === 'body') return html + renderBodyTracker();

  html += '<div class="wk-nav"><button class="btn secondary small" id="ty-prev">‹</button><b>' + UI.trkYear + '</b>' +
    '<button class="btn secondary small" id="ty-next">›</button></div>';
  html += '<div class="card wide">' + renderLegend(trk) +
    '<div class="muted center">' + t('trk.pickday') + '</div>' +
    renderPixelGrid(trk, UI.trkYear) + '</div>';
  if (trk === 'period') {
    const pred = periodPrediction();
    html += '<div class="card center">' + (pred
      ? '🩸 ' + t('trk.predict') + ': <b>' + fmtDate(pred.next, { year: true }) + '</b><div class="muted">' + t('trk.predictdays') + ': ' + pred.cycle + ' ' + t('today.days') + '</div>'
      : '<span class="muted">' + t('trk.nopredict') + '</span>') + '</div>';
  }
  html += '<div class="card">' + renderStats(trk, UI.trkYear) + '</div>';
  return html;
}

// month overview: one table, one row per day, one column per tracker
const OV_TRACKERS = ['mood', 'productivity', 'sleep', 'gym', 'health', 'period'];

function renderOverview() {
  const { y, m } = UI.habitMonth;
  const months = t('months');
  const dim = daysInMonth(y, m);
  const today = todayISO();
  let html = '<div class="wk-nav"><button class="btn secondary small" id="hm-prev">‹</button><b>' + months[m] + ' ' + y + '</b>' +
    '<button class="btn secondary small" id="hm-next">›</button></div>';
  html += '<div class="card wide"><div class="pixel-wrap"><table class="pixel"><tr><th></th>';
  OV_TRACKERS.forEach(k => html += '<th style="font-size:9px">' + t('trk.' + k).replace(' tracker', '') + '</th>');
  html += '<th style="font-size:9px">' + t('today.habits') + '</th></tr>';
  for (let d = 1; d <= dim; d++) {
    const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    html += '<tr><td class="rowlbl">' + d + '</td>';
    OV_TRACKERS.forEach(k => {
      const def = TRACKER_DEFS[k];
      const v = DB.trackers[k][iso];
      let style = '', inner = '';
      if (v) {
        if (def.multi) {
          inner = '<div class="multi-halves">' + v.map(x => '<span style="background:' + trkColor(k, x) + '"></span>').join('') + '</div>';
        } else {
          style = 'background:' + trkColor(k, v);
        }
      }
      html += '<td class="cell' + (iso === today ? ' today' : '') + '" data-ovtrk="' + k + '" data-date="' + iso + '" style="' + style + '">' + inner + '</td>';
    });
    // habits column: fraction of habits done that day
    const done = (DB.habitLog[iso] || []).length, total = DB.habits.length;
    const pct = total ? done / total : 0;
    const habStyle = done ? 'background:rgba(91,200,192,' + (0.25 + pct * 0.75).toFixed(2) + ')' : '';
    html += '<td class="cell" style="' + habStyle + ';font-size:9px;text-align:center;color:var(--ink)">' + (done ? done + '/' + total : '') + '</td></tr>';
  }
  html += '</table></div><div class="muted center mt8">' + t('trk.pickday') + '</div></div>';
  return html;
}

function renderHabitTracker() {
  const { y, m } = UI.habitMonth;
  const months = t('months');
  const dim = daysInMonth(y, m);
  let html = '<div class="wk-nav"><button class="btn secondary small" id="hm-prev">‹</button><b>' + months[m] + ' ' + y + '</b>' +
    '<button class="btn secondary small" id="hm-next">›</button></div>';
  // Los días van HACIA ABAJO y los hábitos son las columnas: así los nombres
  // quedan siempre arriba a la vista y marcar el día 28 es bajar, no deslizar
  // treinta casillas a la derecha perdiendo de vista de qué hábito se trata.
  // el encabezado va en <thead> para que se pueda quedar pegado al desplazar
  html += '<div class="card wide"><table class="pixel hab-v"><thead><tr><th class="hab-corner"></th>';
  DB.habits.forEach(h => {
    html += '<th class="hab-col"><span style="border-bottom:3px solid ' + h.color + '">' + esc(h.name) + '</span></th>';
  });
  html += '</tr></thead><tbody>';
  for (let d = 1; d <= dim; d++) {
    const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const hoy = iso === todayISO();
    html += '<tr' + (hoy ? ' class="hab-today"' : '') + '><td class="rowlbl hab-day">' + d + '</td>';
    DB.habits.forEach(h => {
      const on = (DB.habitLog[iso] || []).includes(h.id);
      html += '<td class="cell' + (hoy ? ' today' : '') + '" data-hab="' + h.id + '" data-date="' + iso + '"' +
        (on ? ' style="background:' + h.color + '"' : '') + '></td>';
    });
    html += '</tr>';
  }
  html += '</tbody></table></div>';
  // streaks
  html += '<div class="card"><div class="section-title"><span class="st-left">🔥 ' + t('today.streak') + '</span></div><div class="stat-row">';
  DB.habits.forEach(h => {
    html += '<div class="stat"><div class="num">' + habitStreak(h.id) + '</div><div class="lbl">' + esc(h.name) + '</div></div>';
  });
  html += '</div></div>';
  return html;
}

const BODY_BUILTIN = ['weight', 'chest', 'armR', 'armL', 'waist', 'hips', 'thighR', 'thighL', 'calfR', 'calfL'];

// lista combinada de campos: los de fábrica + los personalizados de ella
function bodyFieldList() {
  const custom = (DB.bodyFields || []).map(f => ({ key: f.key, label: f.name }));
  return BODY_BUILTIN.map(k => ({ key: k, label: t('body.' + k) })).concat(custom);
}

function renderBodyTracker() {
  const rows = DB.body.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const fields = bodyFieldList();
  let html = '<div class="card wide"><div class="section-title"><span class="st-left">📏 ' + t('trk.body') + '</span>' +
    '<button class="btn small" id="body-add">+ ' + t('trk.addmeasure') + '</button></div>';
  if (rows.length) {
    html += '<div class="muted" style="font-size:12px;margin-bottom:6px">' + t('body.tapedit') + '</div>';
    html += '<div class="body-table-wrap"><table class="body-t"><tr><th></th>' +
      rows.map(r => '<th class="body-col" data-bodyedit="' + r.id + '">' + fmtDate(r.date) + ' ✏️</th>').join('') + '</tr>';
    fields.forEach(f => {
      html += '<tr><th>' + esc(f.label) + '</th>' + rows.map(r =>
        '<td class="body-cell" data-bodyedit="' + r.id + '">' + (r[f.key] || '–') + '</td>').join('') + '</tr>';
    });
    html += '</table></div>';
    // gráficas de evolución: peso, cintura y cualquier campo personalizado con 2+ datos
    ['weight', 'waist'].concat((DB.bodyFields || []).map(f => f.key)).forEach(k => {
      const fld = fields.find(f => f.key === k);
      const pts = rows.filter(r => r[k]).map(r => Number(r[k]));
      if (fld && pts.length >= 2) html += '<div class="muted mt8">' + esc(fld.label) + '</div>' + sparkline(pts);
    });
  } else {
    html += '<div class="empty">📏 ✍️</div>';
  }
  html += '</div>';
  return html;
}

function sparkline(pts) {
  const w = 300, h = 100, pad = 10;
  const mn = Math.min(...pts), mx = Math.max(...pts);
  const rng = (mx - mn) || 1;
  const step = (w - pad * 2) / (pts.length - 1);
  const xy = pts.map((p, i) => [pad + i * step, h - pad - ((p - mn) / rng) * (h - pad * 2)]);
  const path = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '"><path d="' + path + '" fill="none" stroke="var(--teal)" stroke-width="2.5"/>' +
    xy.map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="var(--teal)"/><text x="' + p[0] + '" y="' + (p[1] - 7) + '" font-size="9" text-anchor="middle" fill="var(--ink-soft)">' + pts[i] + '</text>').join('') + '</svg>';
}

function bindTrackers(root) {
  root.querySelectorAll('[data-seltrk]').forEach(btn => btn.onclick = () => { UI.trk = btn.dataset.seltrk; render(); });
  bindAnuario(root);
  const yp = root.querySelector('#ty-prev'), yn = root.querySelector('#ty-next');
  if (yp) yp.onclick = () => { UI.trkYear--; render(); };
  if (yn) yn.onclick = () => { UI.trkYear++; render(); };
  const hp = root.querySelector('#hm-prev'), hn = root.querySelector('#hm-next');
  if (hp) hp.onclick = () => { UI.habitMonth.m--; if (UI.habitMonth.m < 0) { UI.habitMonth.m = 11; UI.habitMonth.y--; } render(); };
  if (hn) hn.onclick = () => { UI.habitMonth.m++; if (UI.habitMonth.m > 11) { UI.habitMonth.m = 0; UI.habitMonth.y++; } render(); };

  if (UI.trk === 'resumen') {
    root.querySelectorAll('td.cell[data-ovtrk]').forEach(td => td.onclick = () => openPixelPicker(td.dataset.ovtrk, td.dataset.date));
    return;
  }
  if (UI.trk === 'insights') return;
  if (UI.trk === 'habits') {
    root.querySelectorAll('td.cell[data-hab]').forEach(td => td.onclick = () => {
      const iso = td.dataset.date, id = td.dataset.hab;
      const log = DB.habitLog[iso] || (DB.habitLog[iso] = []);
      const i = log.indexOf(id);
      if (i >= 0) log.splice(i, 1); else { log.push(id); checkStreakCelebration(id); }
      stampKey('hab:' + iso);
      saveDB(); render();
    });
    return;
  }
  if (UI.trk === 'body') {
    const add = root.querySelector('#body-add');
    if (add) add.onclick = () => openBodyModal(null);
    root.querySelectorAll('[data-bodyedit]').forEach(el => el.onclick = () => openBodyModal(el.dataset.bodyedit));
    return;
  }
  root.querySelectorAll('td.cell[data-date]').forEach(td => td.onclick = () => openPixelPicker(UI.trk, td.dataset.date));
}

function openPixelPicker(trk, iso) {
  const def = TRACKER_DEFS[trk];
  const v = DB.trackers[trk][iso];
  let html = '<div class="modal-title">' + t('trk.' + trk) + ' · ' + fmtDate(iso, { year: true }) + '<button class="icon-btn" id="md-x">✕</button></div><div class="qt-opts">';
  def.options.forEach(o => {
    const on = def.multi ? (v || []).includes(o.id) : v === o.id;
    html += '<button class="qt-opt' + (on ? ' on' : '') + '" data-pk="' + o.id + '" style="padding:12px 14px">' +
      '<span class="dot" style="background:' + o.color + '"></span>' + trkLabel(trk, o.id) + '</button>';
  });
  html += '</div><div class="modal-actions"><button class="btn secondary" id="md-clear">' + t('trk.clear') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = () => { closeModal(); render(); };
  md.querySelector('#md-clear').onclick = () => { clearTrackerDay(trk, iso); closeModal(); render(); };
  md.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => {
    setTrackerValue(trk, iso, b.dataset.pk);
    render(); // refrescar la tabla de fondo al instante
    if (def.multi) { openPixelPicker(trk, iso); } else { closeModal(); }
  });
}

function openBodyModal(rowId) {
  const editing = rowId ? DB.body.find(r => r.id === rowId) : null;
  const fields = bodyFieldList();
  let html = '<div class="modal-title">' + (editing ? '✏️ ' + t('body.editmeasure') : t('trk.addmeasure')) + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<label class="fld">' + t('ev.date') + '</label><input type="date" id="bd-date" value="' + (editing ? editing.date : todayISO()) + '">';
  fields.forEach(f => {
    const val = editing && editing[f.key] != null ? editing[f.key] : '';
    const isCustom = f.key.indexOf('custom_') === 0;
    html += '<label class="fld" style="display:flex;justify-content:space-between;align-items:center">' + esc(f.label) +
      (isCustom ? '<button class="tk-del" data-delfield="' + f.key + '" title="' + t('body.deltype') + '">✕</button>' : '') +
      '</label><input type="number" step="0.1" data-bd="' + f.key + '" inputmode="decimal" value="' + val + '">';
  });
  // agregar tipo de medida personalizado
  html += '<div class="add-row mt16"><input type="text" id="bd-newfield" placeholder="' + t('body.newtype') + '">' +
    '<button class="btn secondary" id="bd-addfield">+ ' + t('body.addtype') + '</button></div>';
  html += '<div class="modal-actions">' +
    (editing ? '<button class="btn danger" id="bd-delete">🗑</button>' : '') +
    '<button class="btn secondary" id="md-cancel">' + t('common.cancel') + '</button>' +
    '<button class="btn" id="md-save" style="flex:2">' + t('common.save') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = md.querySelector('#md-cancel').onclick = () => { closeModal(); render(); };

  // agregar un tipo nuevo: lo guarda y reabre el modal ya con ese campo (conservando lo escrito)
  md.querySelector('#bd-addfield').onclick = () => {
    const name = md.querySelector('#bd-newfield').value.trim();
    if (!name) return;
    const draft = editing || { id: '__draft__' };
    md.querySelectorAll('[data-bd]').forEach(inp => { if (inp.value) draft[inp.dataset.bd] = inp.value; });
    draft.date = md.querySelector('#bd-date').value;
    (DB.bodyFields || (DB.bodyFields = [])).push({ key: 'custom_' + uid(), name });
    saveDB();
    if (!editing) { window._bodyDraft = draft; }
    openBodyModal(editing ? editing.id : null);
    if (!editing && window._bodyDraft) { // repoblar el borrador tras reabrir
      const m2 = document.getElementById('modal-card');
      m2.querySelector('#bd-date').value = window._bodyDraft.date || todayISO();
      m2.querySelectorAll('[data-bd]').forEach(inp => { if (window._bodyDraft[inp.dataset.bd]) inp.value = window._bodyDraft[inp.dataset.bd]; });
      delete window._bodyDraft;
    }
  };

  // borrar un tipo de medida personalizado
  md.querySelectorAll('[data-delfield]').forEach(b => b.onclick = () => {
    if (!confirm(t('body.deltypeconfirm'))) return;
    const key = b.dataset.delfield;
    DB.bodyFields = (DB.bodyFields || []).filter(f => f.key !== key);
    DB.body.forEach(r => delete r[key]); // quitar ese dato de las mediciones
    saveDB();
    openBodyModal(editing ? editing.id : null);
  });

  if (editing) md.querySelector('#bd-delete').onclick = () => {
    tomb('body:' + editing.id);
    DB.body = DB.body.filter(x => x.id !== editing.id);
    saveDB(); closeModal(); render();
  };
  md.querySelector('#md-save').onclick = () => {
    const date = md.querySelector('#bd-date').value;
    if (!date) return;
    const row = editing || { id: uid() };
    row.date = date;
    md.querySelectorAll('[data-bd]').forEach(inp => {
      const k = inp.dataset.bd;
      if (inp.value) row[k] = inp.value; else delete row[k];
    });
    stamp(row);
    if (!editing) DB.body.push(row);
    saveDB(); closeModal(); render(); toast(t('common.saved'));
  };
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
