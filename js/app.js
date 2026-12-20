// ===== App shell: navigation, modal, settings =====
const APP_VERSION = '59'; // debe coincidir con ?v= de index.html y sw.js
loadDB();

// ---- theme & accent ----
const ACCENTS = ['#5bc8c0', '#e08bb8', '#a99bc6', '#f28b82', '#8fd0a8', '#f5c85c'];
function applyTheme() {
  const theme = DB.settings.theme || 'light';
  document.documentElement.dataset.theme = theme;
  if (DB.settings.accent) document.documentElement.style.setProperty('--teal', DB.settings.accent);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#211d19' : '#faf6ef';
}
applyTheme();

const UI = {
  tab: 'today',
  week: weekStartISO(todayISO()),
  month: { y: new Date().getFullYear(), m: new Date().getMonth() },
  monthMode: 'month',
  trk: 'mood',
  trkYear: curYear(),
  anuYear: curYear(),
  habitMonth: { y: new Date().getFullYear(), m: new Date().getMonth() },
  goalYear: curYear(),
  goalCat: 'all',
  goalsDone: false,   // ver o no las metas ya cumplidas
  filterCats: []  // categorías visibles en Hoy/Semana/Mes (vacío = ver todo)
};

function render() {
  const view = document.getElementById('view');
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === UI.tab));
  document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
  let html = '', bind = null;
  switch (UI.tab) {
    case 'today': html = renderToday(); bind = bindToday; break;
    case 'week': html = renderWeek(); bind = bindWeek; break;
    case 'month': html = renderMonth(); bind = bindMonth; break;
    case 'goals': html = renderGoals(); bind = bindGoals; break;
    case 'trackers': html = renderTrackers(); bind = bindTrackers; break;
  }
  view.innerHTML = html;
  if (bind) bind(view);
}

document.querySelectorAll('.tab').forEach(btn => btn.onclick = () => { UI.tab = btn.dataset.tab; render(); });

// ---- modal ----
function openModal(html) {
  document.getElementById('modal-card').innerHTML = html;
  document.getElementById('modal-root').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modal-root').classList.add('hidden');
  document.getElementById('modal-card').innerHTML = '';
}
document.getElementById('modal-backdrop').onclick = () => { closeModal(); render(); };

// ---- toast ----
let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}

// ---- settings ----
document.getElementById('btn-settings').onclick = openSettings;

// ---- AI planner: "vuélcame el caos" ----
document.getElementById('btn-plan').onclick = openPlanner;

// ---- rutinas que se agendan solas ----
document.getElementById('btn-routines').onclick = openRoutines;

function openPlanner() {
  let html = '<div class="modal-title">✨ ' + t('plan.title') + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<div class="muted" style="font-size:13px">' + t('plan.hint') +
    (jornadaTexto() ? '<br><b>' + esc(jornadaTexto()) + '</b>' : '') + '</div>' +
    '<textarea id="plan-text" style="min-height:150px;margin-top:10px" placeholder="' + t('plan.ph') + '"></textarea>' +
    '<label class="fld">🗓️ ' + t('plan.horizon') + '</label>' +
    '<select id="plan-days">' +
    [[14, t('plan.h14')], [30, t('plan.h30')], [60, t('plan.h60')], [90, t('plan.h90')], [180, t('plan.h180')]]
      .map(([v, lbl]) => '<option value="' + v + '"' + (v === (UI.planDays || 30) ? ' selected' : '') + '>' + lbl + '</option>').join('') +
    '</select>' +
    '<div class="modal-actions"><button class="btn secondary" id="plan-mic" style="flex:0 0 62px">🎤</button>' +
    '<button class="btn" id="plan-go">🪄 ' + t('plan.go') + '</button></div>' +
    '<div id="mic-hint" class="mic-hint hidden"></div>' +
    '<div id="plan-result"></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = () => { stopMic(); closeModal(); };
  md.querySelector('#plan-go').onclick = () => { stopMic(); runPlanner(); };
  md.querySelector('#plan-mic').onclick = toggleMic;
}

// ---- dictado por voz (versión simple: la que transcribía bien) ----
let planRec = null;

function micUI(on) {
  const b = document.getElementById('plan-mic');
  if (b) { b.textContent = on ? '⏹️' : '🎤'; b.classList.toggle('mic-on', on); }
  const h = document.getElementById('mic-hint');
  if (h) { h.textContent = on ? t('plan.listening') : ''; h.classList.toggle('hidden', !on); }
  if (on) { const el = document.getElementById('toast'); if (el) el.classList.add('hidden'); }
}

function stopMic() {
  if (planRec) {
    planRec.onend = null;
    try { planRec.stop(); } catch (e) {}
    planRec = null;
  }
  micUI(false);
}

// Dictado simple: es el que transcribía bien. El navegador lo pausa solo
// tras un silencio; en vez de forzar reinicios (que duplicaban palabras),
// se avisa con un toast para que ella lo vuelva a tocar.
function toggleMic() {
  if (planRec) { stopMic(); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(t('plan.novoice')); return; }
  planRec = new SR();
  planRec.lang = DB.settings.voiceLang || 'es-CO'; // siempre español salvo que ella lo cambie
  planRec.continuous = true;
  planRec.interimResults = false;
  planRec.onresult = e => {
    const ta = document.getElementById('plan-text');
    if (!ta) return;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) ta.value = (ta.value ? ta.value.trim() + ' ' : '') + e.results[i][0].transcript.trim();
    }
    ta.scrollTop = ta.scrollHeight;
  };
  planRec.onend = () => { if (planRec) { stopMic(); toast(t('plan.micpaused')); } };
  planRec.onerror = ev => {
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast(t('plan.micdenied'));
    stopMic();
  };
  planRec.start();
  micUI(true);
}

async function runPlanner() {
  const md = document.getElementById('modal-card');
  const text = md.querySelector('#plan-text').value.trim();
  if (!text) return;
  const days = Number(md.querySelector('#plan-days').value) || 30;
  UI.planDays = days;
  const btn = md.querySelector('#plan-go');
  btn.disabled = true; btn.textContent = '🧠 ' + t('plan.thinking');
  let out = null;
  try {
    const res = await fetch(backendUrl(), {
      method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'plan', text, days, jornada: (DB.settings || {}).jornada })
    });
    out = await res.json();
  } catch (e) { out = null; }
  btn.disabled = false; btn.textContent = '🪄 ' + t('plan.go');
  const box = md.querySelector('#plan-result');
  if (!out || !out.ok || !out.plan || !out.plan.length) {
    box.innerHTML = '<div class="empty">' + t('plan.error') + (out && out.error ? ' (' + esc(out.error) + ')' : '') + '</div>';
    return;
  }
  const items = out.plan.slice().sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1);
  let html = out.nota ? '<div class="card" style="margin-top:14px">💬 ' + esc(out.nota) + '</div>' : '';
  let lastDate = '';
  html += '<div style="max-height:40vh;overflow-y:auto">';
  items.forEach((it, i) => {
    if (it.date !== lastDate) {
      lastDate = it.date;
      html += '<div class="fld" style="font-weight:700;margin-top:10px">📅 ' + nombrePlanDia(it.date) + '</div>';
    }
    const cat = catById(it.cat);
    html += '<label class="task" style="cursor:pointer"><input type="checkbox" checked data-plani="' + i + '" style="width:18px;height:18px">' +
      (it.time ? '<span class="tk-time">🕐 ' + esc(it.time) + '</span>' : '') +
      '<span class="tk-title">' + esc(it.title) +
      (cat ? ' <span class="tk-cat" style="background:' + cat.color + '33">' + esc(cat.name) + '</span>' : '') + '</span></label>';
  });
  html += '</div><div class="modal-actions"><button class="btn" id="plan-add">📥 ' + t('plan.add') + '</button></div>';
  box.innerHTML = html;
  box.querySelector('#plan-add').onclick = () => {
    let added = 0;
    box.querySelectorAll('[data-plani]').forEach(chk => {
      if (!chk.checked) return;
      const it = items[Number(chk.dataset.plani)];
      const tk = { id: uid(), title: it.title, done: false };
      if (it.time) tk.time = it.time;
      if (it.cat && catById(it.cat)) tk.cat = it.cat;
      (DB.tasks[it.date] || (DB.tasks[it.date] = [])).push(stamp(tk));
      added++;
    });
    saveDB(); closeModal(); render();
    toast('📥 ' + added + ' ✓');
  };
}

function nombrePlanDia(iso) {
  const d = fromISO(iso);
  return t('days.long')[d.getDay()] + ' ' + fmtDate(iso);
}

function openSettings() {
  let html = '<div class="modal-title">⚙️ ' + t('set.title') + '<button class="icon-btn" id="md-x">✕</button></div>';
  html += '<div class="set-row"><span>' + t('set.lang') + '</span><div class="seg">' +
    '<button id="lang-es" class="' + (DB.settings.lang === 'es' ? 'on' : '') + '">Español</button>' +
    '<button id="lang-en" class="' + (DB.settings.lang === 'en' ? 'on' : '') + '">English</button></div></div>';
  const vl = DB.settings.voiceLang || 'es-CO';
  html += '<div class="set-row"><span>🎤 ' + t('set.voicelang') + '</span><div class="seg">' +
    '<button id="vl-es" class="' + (vl === 'es-CO' ? 'on' : '') + '">Español</button>' +
    '<button id="vl-en" class="' + (vl === 'en-US' ? 'on' : '') + '">English</button></div></div>';
  const theme = DB.settings.theme || 'light';
  html += '<div class="set-row"><span>' + t('set.theme') + '</span><div class="seg">' +
    '<button id="th-light" class="' + (theme === 'light' ? 'on' : '') + '">☀️ ' + t('theme.light') + '</button>' +
    '<button id="th-dark" class="' + (theme === 'dark' ? 'on' : '') + '">🌙 ' + t('theme.dark') + '</button></div></div>';
  const accent = DB.settings.accent || ACCENTS[0];
  html += '<div class="set-row"><span>' + t('set.accent') + '</span><div style="display:flex;gap:7px">' +
    ACCENTS.map(c => '<button class="acc-swatch" data-accent="' + c + '" style="width:26px;height:26px;border-radius:50%;background:' + c +
      ';border:2px solid ' + (c === accent ? 'var(--ink)' : 'transparent') + ';cursor:pointer"></button>').join('') + '</div></div>';
  // Mi jornada: lo que el planificador de IA respeta. Editable aqui para que
  // cambiar de horario no implique tocar codigo.
  const j = DB.settings.jornada || (DB.settings.jornada = JSON.parse(JSON.stringify(DEFAULT_DB.settings.jornada)));
  const corto = t('days.short');
  html += '<label class="fld">🗓️ ' + t('set.schedule') + '</label>' +
    '<div class="muted" style="font-size:12px">' + t('set.schedulehint') + '</div>';
  html += '<div class="set-row"><span>' + t('set.wake') + '</span>' +
    '<input type="time" id="j-wake" value="' + (j.despierta || '') + '" style="width:130px"></div>';
  html += '<div class="set-row"><span>' + t('set.close') + '</span>' +
    '<input type="time" id="j-close" value="' + (j.cierre || '') + '" style="width:130px"></div>';
  html += '<div class="goal-cat-tabs">' + [1, 2, 3, 4, 5, 6, 0].map(d =>
    '<button class="chip' + ((j.dias || []).indexOf(d) >= 0 ? ' on' : '') + '" data-jday="' + d + '">' +
    corto[(d + 6) % 7] + '</button>').join('') + '</div>';
  (j.bloques || []).forEach((b, i) => {
    html += '<div class="set-row j-blk" style="gap:6px">' +
      '<input type="time" value="' + b.ini + '" data-jini="' + i + '" style="width:104px">' +
      '<input type="time" value="' + b.fin + '" data-jfin="' + i + '" style="width:104px">' +
      '<input type="text" value="' + esc(b.que || '') + '" data-jque="' + i + '" placeholder="' + t('set.blockwhat') + '" style="flex:1;min-width:0">' +
      '<button class="tk-del" data-jdel="' + i + '">✕</button></div>';
  });
  html += '<button class="btn secondary small" id="j-add" style="width:100%">+ ' + t('set.addblock') + '</button>';
  html += '<label class="gm-off" style="margin-top:12px"><input type="checkbox" id="set-fest"' +
    (DB.settings.festivos !== false ? ' checked' : '') + '> ' + t('set.festivos') + '</label>';
  html += '<button class="btn secondary" id="set-fechas" style="width:100%;margin-top:10px">📅 ' +
    t('fx.managetitle') + ' (' + (DB.anual || []).length + ')</button>';

  html += '<label class="fld">🎨 ' + t('set.cats') + '</label><div class="muted" style="font-size:12px">' + t('set.catshint') + '</div>';
  (DB.categories || []).forEach(c => {
    html += '<div class="set-row" style="gap:8px">' +
      '<input type="color" value="' + c.color + '" data-catcolor="' + c.id + '" style="width:38px;height:34px;min-width:38px;padding:2px;border-radius:8px;border:1px solid var(--line);background:none;cursor:pointer">' +
      '<input type="text" value="' + esc(c.name) + '" data-catname="' + c.id + '" style="flex:1">' +
      '<button class="tk-del" data-catdel="' + c.id + '">✕</button></div>';
  });
  html += '<div class="add-row"><input type="text" id="new-cat" placeholder="' + t('set.addcat') + '"><button class="btn" id="btn-add-cat">+</button></div>';
  html += '<label class="fld">' + t('set.habits') + '</label>';
  DB.habits.forEach(h => {
    html += '<div class="set-row"><span><span class="dot" style="display:inline-block;width:13px;height:13px;border-radius:4px;background:' + h.color + ';margin-right:8px"></span>' + esc(h.name) + '</span>' +
      '<button class="tk-del" data-habdel="' + h.id + '">✕</button></div>';
  });
  html += '<div class="add-row"><input type="text" id="new-habit" placeholder="' + t('set.addhabit') + '"><button class="btn" id="btn-add-habit">+</button></div>';
  html += '<label class="fld mt16">' + t('set.backup') + '</label>' +
    '<div style="display:flex;gap:8px"><button class="btn secondary" id="btn-export" style="flex:1">⬇️ ' + t('set.export') + '</button>' +
    '<button class="btn secondary" id="btn-import" style="flex:1">⬆️ ' + t('set.import') + '</button></div>' +
    '<input type="file" id="import-file" accept=".json" style="display:none">';
  html += '<label class="fld mt16">☁️ ' + t('set.sync') + '</label>' +
    '<div class="set-row"><span id="sync-state" class="muted">' + (typeof syncStateText === 'function' ? syncStateText() : '') + '</span>' +
    '<div style="display:flex;gap:8px">' +
    '<button class="btn small secondary" id="btn-sync-now">🔄 ' + t('sync.now') + '</button></div></div>' +
    '<div class="muted" style="font-size:12px;margin-top:6px">' + t('sync.fixhint') + '</div>' +
    '<div style="display:flex;gap:8px;margin-top:6px">' +
    '<button class="btn small secondary" id="btn-force" style="flex:1">⬆️ ' + t('sync.force') + '</button>' +
    '<button class="btn small secondary" id="btn-restore" style="flex:1">⬇️ ' + t('sync.restore') + '</button></div>';
  html += '<div class="muted mt8 center">Mi Agenda <b>v' + APP_VERSION + '</b> · ' + (DB.settings.name || '') + ' 💜</div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = closeModal;
  md.querySelector('#lang-es').onclick = () => { DB.settings.lang = 'es'; saveDB(); render(); openSettings(); };
  md.querySelector('#lang-en').onclick = () => { DB.settings.lang = 'en'; saveDB(); render(); openSettings(); };
  md.querySelector('#vl-es').onclick = () => { DB.settings.voiceLang = 'es-CO'; saveDB(); openSettings(); };
  md.querySelector('#vl-en').onclick = () => { DB.settings.voiceLang = 'en-US'; saveDB(); openSettings(); };
  md.querySelector('#th-light').onclick = () => { DB.settings.theme = 'light'; saveDB(); applyTheme(); openSettings(); };
  md.querySelector('#th-dark').onclick = () => { DB.settings.theme = 'dark'; saveDB(); applyTheme(); openSettings(); };
  md.querySelectorAll('.acc-swatch').forEach(b => b.onclick = () => {
    DB.settings.accent = b.dataset.accent; saveDB(); applyTheme(); render(); openSettings();
  });
  md.querySelectorAll('[data-habdel]').forEach(b => b.onclick = () => {
    const dh = DB.habits.find(h => h.id === b.dataset.habdel);
    if (dh) tomb('hab:' + dh.name.trim().toLowerCase());
    DB.habits = DB.habits.filter(h => h.id !== b.dataset.habdel);
    saveDB(); render(); openSettings();
  });
  const habitColors = ['#5bc8c0', '#e08bb8', '#8fd0a8', '#a99bc6', '#f5c85c', '#f4a98c', '#f28b82'];
  md.querySelector('#btn-add-habit').onclick = () => {
    const inp = md.querySelector('#new-habit');
    if (!inp.value.trim()) return;
    DB.habits.push(stamp({ id: uid(), name: inp.value.trim(), color: habitColors[DB.habits.length % habitColors.length] }));
    saveDB(); render(); openSettings();
  };
  md.querySelectorAll('[data-catcolor]').forEach(inp => inp.onchange = () => {
    const c = catById(inp.dataset.catcolor);
    if (c) { c.color = inp.value; stamp(c); saveDB(); render(); }
  });
  md.querySelectorAll('[data-catname]').forEach(inp => inp.onchange = () => {
    const c = catById(inp.dataset.catname);
    if (c && inp.value.trim()) { c.name = inp.value.trim(); stamp(c); saveDB(); render(); }
  });
  md.querySelectorAll('[data-catdel]').forEach(b => b.onclick = () => {
    const dc = catById(b.dataset.catdel);
    if (dc) tomb('cat:' + dc.name.trim().toLowerCase());
    DB.categories = DB.categories.filter(c => c.id !== b.dataset.catdel);
    saveDB(); render(); openSettings();
  });
  const catColors = ['#f5c85c', '#5bc8c0', '#8fd0a8', '#e08bb8', '#a99bc6', '#f4a98c', '#f28b82'];
  md.querySelector('#btn-add-cat').onclick = () => {
    const inp = md.querySelector('#new-cat');
    if (!inp.value.trim()) return;
    (DB.categories || (DB.categories = [])).push(stamp({ id: uid(), name: inp.value.trim(), color: catColors[DB.categories.length % catColors.length] }));
    saveDB(); render(); openSettings();
  };
  // jornada
  const jj = DB.settings.jornada;
  const guardarJornada = () => { stamp(DB.settings); saveDB(); openSettings(); };
  const jw = md.querySelector('#j-wake'), jc = md.querySelector('#j-close');
  if (jw) jw.onchange = () => { jj.despierta = jw.value; guardarJornada(); };
  if (jc) jc.onchange = () => { jj.cierre = jc.value; guardarJornada(); };
  md.querySelectorAll('[data-jday]').forEach(b => b.onclick = () => {
    const d = Number(b.dataset.jday);
    jj.dias = jj.dias || [];
    const i = jj.dias.indexOf(d);
    if (i >= 0) jj.dias.splice(i, 1); else jj.dias.push(d);
    guardarJornada();
  });
  md.querySelectorAll('[data-jini]').forEach(el => el.onchange = () => { jj.bloques[el.dataset.jini].ini = el.value; guardarJornada(); });
  md.querySelectorAll('[data-jfin]').forEach(el => el.onchange = () => { jj.bloques[el.dataset.jfin].fin = el.value; guardarJornada(); });
  md.querySelectorAll('[data-jque]').forEach(el => el.onchange = () => { jj.bloques[el.dataset.jque].que = el.value.trim(); guardarJornada(); });
  md.querySelectorAll('[data-jdel]').forEach(b => b.onclick = () => { jj.bloques.splice(Number(b.dataset.jdel), 1); guardarJornada(); });
  const bf = md.querySelector('#set-fechas');
  if (bf) bf.onclick = openFechas;
  const sf = md.querySelector('#set-fest');
  if (sf) sf.onchange = () => { DB.settings.festivos = sf.checked; stamp(DB.settings); saveDB(); };
  const jadd = md.querySelector('#j-add');
  if (jadd) jadd.onclick = () => {
    jj.bloques = jj.bloques || [];
    jj.bloques.push({ ini: '09:00', fin: '12:00', que: '' });
    guardarJornada();
  };

  const syncNow = md.querySelector('#btn-sync-now');
  if (syncNow) syncNow.onclick = async () => {
    syncNow.textContent = '⏳';
    const ok = await fullSync();
    render(); openSettings();
    toast(ok ? t('common.saved') : '❌');
  };
  const restore = md.querySelector('#btn-restore');
  if (restore) restore.onclick = restoreFromCloud;
  const force = md.querySelector('#btn-force');
  if (force) force.onclick = forcePush;
  md.querySelector('#btn-export').onclick = exportData;
  md.querySelector('#btn-import').onclick = () => md.querySelector('#import-file').click();
  md.querySelector('#import-file').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    if (!confirm(t('set.importconfirm'))) return;
    importData(f, ok => { applyTheme(); closeModal(); render(); toast(ok ? t('common.saved') : '❌'); });
  };
}

materializeRecurring();   // siembra las rutinas pendientes del próximo par de meses
render();

// tocar el punto fuerza una sincronización
const dot = document.getElementById('sync-dot');
if (dot) dot.onclick = async () => {
  lastFgSync = 0;
  const ok = await fullSync();
  materializeRecurring(); render();
  toast(ok ? '🔄 ' + t('sync.state.ok') : '⚠️ ' + t('sync.state.err'));
};
if (typeof pintarSync === 'function') pintarSync();

// full sync cycle shortly after opening: pull cloud → merge → push
setTimeout(async () => {
  if (typeof arranqueSeguro !== 'function') return;
  await arranqueSeguro();
  materializeRecurring();   // rutinas que llegaron del otro dispositivo
  render();                 // siempre repintar: la fusión pudo cambiar cosas
}, 2000);

// --- sincronización continua ---
// Antes solo corría al abrir y al volver al frente. En el PC una ventana
// abierta y visible NO dispara visibilitychange aunque pase el día detrás de
// otra cosa, así que la app nunca se enteraba de lo hecho en el celular.
// Ahora revisa sola cada minuto: pregunta una marca de tiempo diminuta y solo
// baja la base cuando de verdad cambió algo.
// Ojo: DB.mt solo guarda marcas de lo que NO tiene id (trackers, hábitos del
// día, notas). El tachado de una tarea vive en la tarea misma, así que mirar
// DB.mt para decidir si repintar dejaba la pantalla vieja aunque los datos ya
// hubieran llegado: eso era el "en el PC sigue tachado".
async function revisarYPintar() {
  if (typeof revisarNube !== 'function') return;
  if (await revisarNube()) { materializeRecurring(); render(); }
}

setInterval(() => {
  if (document.visibilityState !== 'visible') return;   // en segundo plano no gasta
  revisarYPintar();
}, 60000);

let lastFgSync = 0;
async function sincronizarAlVolver() {
  if (Date.now() - lastFgSync < 20000) return;
  lastFgSync = Date.now();
  materializeRecurring();
  const ok = await fullSync();
  if (ok) materializeRecurring();
  render();
}

// volver al frente: en Android la PWA se "resume" sin reiniciarse
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sincronizarAlVolver();
  // Al salir se sube, pero comprobando antes la nube: pushOnly subía a ciegas y
  // podía pisar lo que el otro dispositivo hubiera escrito mientras tanto.
  else if (typeof subirSeguro === 'function' && navigator.onLine) subirSeguro();
});
// y al recuperar el foco de la ventana: en escritorio esto sí distingue
// "estaba en otra app" de "la ventana sigue visible"
window.addEventListener('focus', sincronizarAlVolver);
window.addEventListener('online', () => { lastFgSync = 0; sincronizarAlVolver(); });

// refrescar el indicador cada medio minuto para que el "hace X min" no mienta
setInterval(() => { if (typeof pintarSync === 'function') pintarSync(); }, 30000);
