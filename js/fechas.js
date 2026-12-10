// ===== Fechas que se repiten todos los años =====
// Dos cosas distintas que comparten pantalla:
//  · Los festivos de Colombia, que se CALCULAN para cualquier año (no se
//    guardan: no hay nada que mantener ni que sincronizar).
//  · Sus fechas propias — cumpleaños, aniversarios — que sí se guardan, pero
//    como día y mes (DB.anual), así valen para todos los años.
// Ninguna de las dos es una tarea: no se tachan ni suman puntos. Son contexto.

// ---------- festivos de Colombia ----------
// Domingo de Pascua (algoritmo anónimo gregoriano).
function pascuaDe(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, mes - 1, dia));
}
const _isoUTC = d => d.toISOString().slice(0, 10);
const _masDias = (d, n) => new Date(d.getTime() + n * 86400000);
// Ley Emiliani: el festivo se traslada al LUNES siguiente (si ya cae lunes, se queda)
const _aLunes = d => { const w = d.getUTCDay(); return w === 1 ? d : _masDias(d, (8 - w) % 7); };

let _festCache = {};
function festivosCO(y) {
  if (_festCache[y]) return _festCache[y];
  const P = pascuaDe(y), out = [];
  const fijo = (m, d, n) => out.push({ date: _isoUTC(new Date(Date.UTC(y, m - 1, d))), titulo: n });
  const movido = (m, d, n) => out.push({ date: _isoUTC(_aLunes(new Date(Date.UTC(y, m - 1, d)))), titulo: n });
  const pas = (off, n, mover) => {
    let d = _masDias(P, off);
    if (mover) d = _aLunes(d);
    out.push({ date: _isoUTC(d), titulo: n });
  };
  fijo(1, 1, 'Año Nuevo');
  movido(1, 6, 'Reyes Magos');
  movido(3, 19, 'San José');
  pas(-3, 'Jueves Santo', false);
  pas(-2, 'Viernes Santo', false);
  fijo(5, 1, 'Día del Trabajo');
  pas(39, 'Ascensión', true);
  pas(60, 'Corpus Christi', true);
  pas(68, 'Sagrado Corazón', true);
  movido(6, 29, 'San Pedro y San Pablo');
  fijo(7, 20, 'Independencia');
  fijo(8, 7, 'Batalla de Boyacá');
  movido(8, 15, 'Asunción');
  movido(10, 12, 'Día de la Raza');
  movido(11, 1, 'Todos los Santos');
  movido(11, 11, 'Independencia de Cartagena');
  fijo(12, 8, 'Inmaculada Concepción');
  fijo(12, 25, 'Navidad');
  out.sort((a, b) => (a.date < b.date ? -1 : 1));
  out.forEach(x => { x.tipo = 'festivo'; });
  _festCache[y] = out;
  return out;
}

function festivosActivos() { return (DB.settings || {}).festivos !== false; }

// ---------- sus fechas propias ----------
// Se guardan como 'MM-DD' para que sirvan todos los años.
function anualesDelAnio(y) {
  return (DB.anual || []).map(a => ({
    id: a.id, date: y + '-' + a.md, titulo: a.title, tipo: a.tipo || 'otro', md: a.md
  })).filter(x => x.date.length === 10);
}

// Ojo: el emoji de bandera NO se dibuja en Chrome sobre Windows (muestra las
// letras "CO"), asi que el festivo lleva un punto de color por CSS y no emoji.
const FECHA_ICONO = { festivo: '', cumple: '🎂', aniversario: '💛', otro: '⭐' };
function fxMarca(tipo) {
  return tipo === 'festivo'
    ? '<span class="fx-pt"></span>'
    : '<span class="fx-ico">' + (FECHA_ICONO[tipo] || '⭐') + '</span>';
}

// todas las del mes, ordenadas
function fechasDelMes(y, m) {
  const mk = y + '-' + String(m + 1).padStart(2, '0');
  const out = anualesDelAnio(y).filter(x => x.date.startsWith(mk));
  if (festivosActivos()) festivosCO(y).forEach(x => { if (x.date.startsWith(mk)) out.push(x); });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// las de un día concreto (para los puntos del calendario)
function fechasDelDia(iso) {
  const y = Number(iso.slice(0, 4));
  return fechasDelMes(y, Number(iso.slice(5, 7)) - 1).filter(x => x.date === iso);
}

// ---------- tarjeta del mes ----------
function fechasCardHTML(y, m) {
  const lista = fechasDelMes(y, m);
  let html = '<div class="card"><div class="section-title"><span class="st-left">📅 ' + t('fx.title') + '</span>' +
    '<span class="an-sub">' + (festivosActivos() ? t('fx.withco') : '') + '</span></div>';
  if (lista.length) {
    html += '<div class="fx-list">' + lista.map(x =>
      '<div class="fx-row' + (x.tipo === 'festivo' ? ' is-fest' : '') + '">' +
      fxMarca(x.tipo) +
      '<span class="fx-day">' + Number(x.date.slice(8)) + '</span>' +
      '<span class="fx-name">' + esc(x.titulo) + '</span>' +
      (x.id ? '<button class="tk-del fx-del" data-fxdel="' + x.id + '">✕</button>' : '') +
      '</div>').join('') + '</div>';
  } else {
    html += '<div class="empty">' + t('fx.empty') + '</div>';
  }
  // agregar una propia: queda guardada para TODOS los años
  html += '<div class="add-row"><input type="text" id="fx-new" placeholder="' + t('fx.ph') + '">' +
    '<button class="btn" id="fx-add">+</button></div>' +
    '<div class="add-row"><input type="date" id="fx-date" value="' + y + '-' + String(m + 1).padStart(2, '0') + '-01">' +
    '<select id="fx-kind">' +
    ['cumple', 'aniversario', 'otro'].map(k =>
      '<option value="' + k + '">' + FECHA_ICONO[k] + ' ' + t('fx.' + k) + '</option>').join('') +
    '</select></div>' +
    '<div class="an-note">' + t('fx.hint') + '</div></div>';
  return html;
}

function bindFechas(root) {
  const add = () => {
    const inp = root.querySelector('#fx-new'), f = root.querySelector('#fx-date');
    if (!inp || !inp.value.trim() || !f || !f.value) return;
    const kind = root.querySelector('#fx-kind');
    (DB.anual || (DB.anual = [])).push(stamp({
      id: uid(), md: f.value.slice(5), title: inp.value.trim(), tipo: kind ? kind.value : 'otro'
    }));
    saveDB(); render();
  };
  const b = root.querySelector('#fx-add');
  if (b) b.onclick = add;
  const inp = root.querySelector('#fx-new');
  if (inp) inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  root.querySelectorAll('[data-fxdel]').forEach(el => el.onclick = () => {
    const id = el.dataset.fxdel;
    tomb('fx:' + id);
    DB.anual = (DB.anual || []).filter(x => x.id !== id);
    saveDB(); render();
  });
}
