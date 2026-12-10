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

// Tira compacta con lo especial de un dia. Se usa en Hoy y en Semana para no
// tener que entrar al mes: si un dia no tiene nada, no ocupa espacio.
function fechasLineaHTML(iso, opts) {
  const lista = fechasDelDia(iso);
  if (!lista.length) return '';
  opts = opts || {};
  return '<div class="fx-strip' + (opts.chica ? ' chica' : '') + '">' +
    lista.map(x => '<span class="fx-chip' + (x.tipo === 'festivo' ? ' is-fest' : '') + '">' +
      fxMarca(x.tipo) + esc(x.titulo) + '</span>').join('') + '</div>';
}

// ---------- tarjeta del mes ----------
// La tarjeta del mes solo MUESTRA lo que cae ese mes. Para anotar no hay que
// ir mes por mes: el lapiz abre el gestor con todas juntas.
function fechasCardHTML(y, m) {
  const lista = fechasDelMes(y, m);
  let html = '<div class="card"><div class="section-title"><span class="st-left">📅 ' + t('fx.title') + '</span>' +
    '<button class="btn secondary small" id="fx-manage">' + t('fx.manage') + ' ›</button></div>';
  if (lista.length) {
    html += '<div class="fx-list">' + lista.map(x =>
      '<div class="fx-row' + (x.tipo === 'festivo' ? ' is-fest' : '') + '">' +
      fxMarca(x.tipo) +
      '<span class="fx-day">' + Number(x.date.slice(8)) + '</span>' +
      '<span class="fx-name">' + esc(x.titulo) + '</span></div>').join('') + '</div>';
  } else {
    html += '<div class="empty">' + t('fx.empty') + '</div>';
  }
  html += '</div>';
  return html;
}

// ---------- el gestor: TODAS las fechas en una sola pantalla ----------
const FX_MESES_N = 12;
function fechasModalHTML() {
  const propias = (DB.anual || []).slice().sort((a, b) => (a.md < b.md ? -1 : 1));
  const meses = t('months');
  let html = '<div class="modal-title">📅 ' + t('fx.managetitle') + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<div class="muted" style="font-size:12.5px">' + t('fx.hint') + '</div>';

  // agregar arriba: lo primero que se ve es como anotar una nueva
  html += '<div class="add-row" style="margin-top:12px"><input type="text" id="fx-new" placeholder="' + t('fx.ph') + '">' +
    '<button class="btn" id="fx-add">+</button></div>' +
    '<div class="add-row"><select id="fx-mes">' +
    meses.map((n, i) => '<option value="' + (i + 1) + '">' + n + '</option>').join('') +
    '</select><select id="fx-dia">' +
    Array.from({ length: 31 }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + '</option>').join('') +
    '</select><select id="fx-kind">' +
    ['cumple', 'aniversario', 'otro'].map(k =>
      '<option value="' + k + '">' + FECHA_ICONO[k] + ' ' + t('fx.' + k) + '</option>').join('') +
    '</select></div>';

  if (!propias.length) {
    html += '<div class="empty">' + t('fx.none') + '</div>';
  } else {
    let mesActual = '';
    html += '<div class="fx-manage">';
    propias.forEach(a => {
      const mm = a.md.slice(0, 2);
      if (mm !== mesActual) {
        mesActual = mm;
        html += '<div class="fx-mes">' + meses[Number(mm) - 1] + '</div>';
      }
      html += '<div class="fx-row"><span class="fx-ico">' + (FECHA_ICONO[a.tipo] || '⭐') + '</span>' +
        '<span class="fx-day">' + Number(a.md.slice(3)) + '</span>' +
        '<input type="text" class="fx-edit" data-fxid="' + a.id + '" value="' + esc(a.title) + '">' +
        '<button class="tk-del" data-fxdel="' + a.id + '">✕</button></div>';
    });
    html += '</div>';
  }
  return html;
}

function openFechas() {
  openModal(fechasModalHTML());
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = () => { closeModal(); render(); };
  const add = () => {
    const inp = md.querySelector('#fx-new');
    if (!inp || !inp.value.trim()) return;
    const mes = Number(md.querySelector('#fx-mes').value);
    const dia = Number(md.querySelector('#fx-dia').value);
    // 31 de febrero y companeros: se recorta al ultimo dia real del mes
    const tope = new Date(2024, mes, 0).getDate();   // 2024 es bisiesto: febrero da 29
    const d = Math.min(dia, tope);
    (DB.anual || (DB.anual = [])).push(stamp({
      id: uid(),
      md: String(mes).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
      title: inp.value.trim(),
      tipo: md.querySelector('#fx-kind').value
    }));
    saveDB(); openFechas();
  };
  md.querySelector('#fx-add').onclick = add;
  md.querySelector('#fx-new').onkeydown = e => { if (e.key === 'Enter') add(); };
  md.querySelectorAll('.fx-edit').forEach(el => el.onchange = () => {
    const a = (DB.anual || []).find(x => x.id === el.dataset.fxid);
    if (!a) return;
    const v = el.value.trim();
    if (!v) return;
    a.title = v; stamp(a); saveDB();
  });
  md.querySelectorAll('[data-fxdel]').forEach(el => el.onclick = () => {
    const id = el.dataset.fxdel;
    tomb('fx:' + id);
    DB.anual = (DB.anual || []).filter(x => x.id !== id);
    saveDB(); openFechas();
  });
}

function bindFechas(root) {
  const b = root.querySelector('#fx-manage');
  if (b) b.onclick = openFechas;
}
