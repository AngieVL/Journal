// ===== Anuario: tu año en una pantalla =====
// Cómo se eligió cada forma (y por qué NO son circulitos en todas partes):
//  · Números sueltos  -> fichas de dato, no gráficos de una sola barra.
//  · Varias razones con su propio límite (metas por área) -> lista de medidores
//    con las barras ALINEADAS: así se pueden comparar entre sí. Cinco anillos
//    uno al lado del otro se ven lindos pero no se comparan.
//  · Una sola razón contra un límite (el total del año) -> ahí SÍ un anillo.
//  · Un valor por mes -> columnas; el mejor y el peor mes resaltados en vez de
//    poner un número encima de cada una.
//
// Color: la paleta de categorías de la app NO sirve para gráficos (validada con
// el script del skill: Freelance y Familia quedan a ΔE 9.0 en visión normal,
// por debajo del piso de 15 — nadie las distingue). Así que aquí los colores de
// categoría se usan solo como punto de identidad AL LADO del nombre, y las
// barras usan una rampa de un solo tono, validada en claro y en oscuro.

const ANU_RAMPA_CLARA = ['#6cc6be', '#45a9a1', '#2b857e', '#14605b'];
const ANU_RAMPA_OSCURA = ['#2d6560', '#389d94', '#56bdb4', '#86dad3'];
const ANU_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function anuOscuro() { return (DB.settings || {}).theme === 'dark'; }
function anuRampa() { return anuOscuro() ? ANU_RAMPA_OSCURA : ANU_RAMPA_CLARA; }
// paso de la rampa según la intensidad (0..1)
function anuPaso(v) {
  const r = anuRampa();
  if (v <= 0) return null;
  return r[Math.min(r.length - 1, Math.floor(v * r.length - 1e-9))];
}
function anuAcento() { return anuOscuro() ? '#86dad3' : '#14605b'; }

// ---------- escalas de los trackers ----------
const ANU_ESC = {
  mood: { map: { fantastic: 5, great: 4, okay: 3, down: 2, sad: 1 }, max: 5, uni: '/5' },
  productivity: { map: { high: 3, mid: 2, low: 1 }, max: 3, uni: '/3' },
  sleep: { map: { s9: 9.5, s78: 7.5, s65: 5.5, s43: 3.5, s3: 2.5, s0: 0 }, max: 10, uni: 'h' }
};

// promedio por mes de un tracker en un año: [{m, avg, n}]
function anuPorMes(clave, anio) {
  const e = ANU_ESC[clave], src = (DB.trackers || {})[clave] || {};
  const acc = Array.from({ length: 12 }, () => []);
  for (const d in src) {
    if (!d.startsWith(anio)) continue;
    const v = e.map[src[d]];
    if (v === undefined) continue;
    acc[Number(d.slice(5, 7)) - 1].push(v);
  }
  return acc.map((xs, m) => ({ m, n: xs.length, avg: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null }));
}

// conteo por mes de días que cumplen una condición
function anuConteoMes(src, anio, ok) {
  const out = new Array(12).fill(0);
  for (const d in src) {
    if (d.startsWith(anio) && ok(src[d])) out[Number(d.slice(5, 7)) - 1]++;
  }
  return out;
}

// ---------- piezas ----------
function anuFicha(valor, etiqueta, pie) {
  return '<div class="an-tile"><div class="an-num">' + valor + '</div>' +
    '<div class="an-lbl">' + etiqueta + '</div>' +
    (pie ? '<div class="an-foot">' + pie + '</div>' : '') + '</div>';
}

// Anillo: SOLO para una razón contra su límite (el titular del año)
function anuAnillo(hecho, total, titulo) {
  const pct = total ? Math.round(hecho * 100 / total) : 0;
  const r = 52, c = 2 * Math.PI * r;
  return '<div class="an-ring"><svg viewBox="0 0 120 120" role="img" aria-label="' +
    esc(titulo + ': ' + hecho + ' de ' + total) + '">' +
    '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="12"/>' +
    '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + anuAcento() + '" stroke-width="12"' +
    ' stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '"' +
    ' stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '"' +
    ' transform="rotate(-90 60 60)"/>' +
    '<text x="60" y="58" class="an-ring-n">' + pct + '%</text>' +
    '<text x="60" y="76" class="an-ring-s">' + hecho + '/' + total + '</text></svg>' +
    '<div class="an-lbl">' + titulo + '</div></div>';
}

// Lista de medidores: un nombre, una barra alineada y su cifra por fila.
// Es lo que deja comparar áreas entre sí; el punto de color solo da identidad.
function anuMedidores(filas, opts) {
  opts = opts || {};
  const maxTot = Math.max.apply(null, filas.map(f => f.total || 0).concat([1]));
  return '<div class="an-meters">' + filas.map(f => {
    const pct = f.total ? Math.round(f.hecho * 100 / f.total) : 0;
    const ancho = (f.total / maxTot * 100);          // el riel refleja el tamaño real
    return '<div class="an-meter" title="' + esc(f.nombre + ': ' + f.hecho + ' de ' + f.total) + '">' +
      '<div class="an-meter-top">' +
      (f.color ? '<span class="an-dot" style="background:' + f.color + '"></span>' : '') +
      '<span class="an-meter-name">' + esc(f.nombre) + '</span>' +
      '<span class="an-meter-val">' + f.hecho + '<span class="an-of"> / ' + f.total + '</span></span></div>' +
      '<div class="an-track" style="width:' + ancho.toFixed(1) + '%">' +
      '<div class="an-fill" style="width:' + pct + '%;background:' + anuAcento() + '"></div></div>' +
      '</div>';
  }).join('') + '</div>' +
    (opts.nota ? '<div class="an-note">' + opts.nota + '</div>' : '');
}

// Columnas por mes. Resalta el mejor y el peor en vez de numerar todas.
function anuColumnas(valores, opts) {
  opts = opts || {};
  const vals = valores.map(v => (v === null || v === undefined ? null : v));
  const hay = vals.filter(v => v !== null && v > 0);
  if (!hay.length) return '<div class="empty">' + t('anu.nodata') + '</div>';
  const max = opts.max || Math.max.apply(null, hay);
  const min = Math.min.apply(null, hay);
  const iMax = vals.findIndex(v => v !== null && v === Math.max.apply(null, hay));
  const iMin = hay.length > 1 ? vals.findIndex(v => v !== null && v === min) : -1;
  const fmt = opts.fmt || (v => Math.round(v * 10) / 10);
  return '<div class="an-cols">' + vals.map((v, m) => {
    const h = v === null || !max ? 0 : Math.max(3, Math.round(v / max * 100));
    const esMax = m === iMax, esMin = m === iMin;
    const col = v === null ? 'transparent'
      : esMax ? anuAcento()
      : anuPaso(v / max) || 'var(--line)';
    return '<div class="an-col' + (esMax ? ' is-max' : '') + (esMin ? ' is-min' : '') + '"' +
      ' title="' + esc(ANU_MESES[m] + ': ' + (v === null ? t('anu.nodata') : fmt(v) + (opts.uni || ''))) + '">' +
      '<div class="an-colval">' + (esMax || esMin ? fmt(v) + (opts.uni || '') : '') + '</div>' +
      '<div class="an-colbar" style="height:' + h + '%;background:' + col + '"></div>' +
      '<div class="an-colm">' + ANU_MESES[m] + '</div></div>';
  }).join('') + '</div>';
}


// Linea para promedios: una barra obliga a empezar en cero y eso aplana la
// senal (el salto de sueno de nov-dic quedaba invisible). Una linea codifica
// POSICION, asi que puede acercar el rango sin enganar. Se marcan solo el
// mejor y el peor punto, nunca los doce.
function anuLinea(serie, opts) {
  opts = opts || {};
  const pts = serie.map((v, m) => ({ m: m, v: v })).filter(p => p.v !== null && p.v !== undefined);
  if (pts.length < 2) return anuColumnas(serie, opts);
  const vs = pts.map(p => p.v);
  const lo0 = Math.min.apply(null, vs), hi0 = Math.max.apply(null, vs);
  const pad = Math.max((hi0 - lo0) * 0.35, (opts.max || 5) * 0.04);
  const lo = Math.max(0, lo0 - pad), hi = Math.min(opts.max || hi0 + pad, hi0 + pad);
  const W = 320, H = 96, L = 6, R = 6, T = 10, B = 8;
  const px = m => L + (W - L - R) * (m / 11);
  const py = v => T + (H - T - B) * (1 - (v - lo) / ((hi - lo) || 1));
  const fmt = opts.fmt || (v => (Math.round(v * 10) / 10));
  const ac = anuAcento();
  const d = pts.map((p, i) => (i ? 'L' : 'M') + px(p.m).toFixed(1) + ' ' + py(p.v).toFixed(1)).join(' ');
  const area = d + ' L' + px(pts[pts.length - 1].m).toFixed(1) + ' ' + (H - B) + ' L' + px(pts[0].m).toFixed(1) + ' ' + (H - B) + ' Z';
  const iMax = pts.reduce((a, b) => (b.v > a.v ? b : a), pts[0]);
  const iMin = pts.reduce((a, b) => (b.v < a.v ? b : a), pts[0]);

  let svg = '<svg class="an-line" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' +
    esc(opts.aria || '') + '">' +
    '<path d="' + area + '" fill="' + ac + '" opacity=".10"/>' +
    '<path d="' + d + '" fill="none" stroke="' + ac + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
  pts.forEach(p => {
    const esExtremo = (p === iMax || p === iMin);
    svg += '<circle cx="' + px(p.m).toFixed(1) + '" cy="' + py(p.v).toFixed(1) + '" r="' + (esExtremo ? 4.5 : 3) + '"' +
      ' fill="' + ac + '" stroke="var(--paper-2)" stroke-width="2" vector-effect="non-scaling-stroke">' +
      '<title>' + esc(ANU_MESES[p.m] + ': ' + fmt(p.v) + (opts.uni || '')) + '</title></circle>';
  });
  svg += '</svg>';

  // etiquetas de los meses y los dos valores que si se nombran, en HTML para
  // que el texto lleve tokens de texto y no se deforme con el viewBox
  let ejes = '<div class="an-xaxis">' + ANU_MESES.map((mn, m) => {
    const p = pts.filter(x => x.m === m)[0];
    const esExtremo = p && (p === iMax || p === iMin);
    return '<span class="' + (esExtremo ? 'is-key' : '') + '">' + mn + '</span>';
  }).join('') + '</div>';
  let vals = '<div class="an-xaxis an-xvals">' + ANU_MESES.map((mn, m) => {
    const p = pts.filter(x => x.m === m)[0];
    const esExtremo = p && (p === iMax || p === iMin);
    return '<span>' + (esExtremo ? fmt(p.v) + (opts.uni || '') : '') + '</span>';
  }).join('') + '</div>';
  return '<div class="an-linewrap">' + vals + svg + ejes + '</div>';
}

// ---------- la pantalla ----------
function renderAnuario() {
  const anio = String(UI.anuYear || new Date().getFullYear());
  const metas = (DB.goals || []).filter(g => String(g.year) === anio);
  const hechas = metas.filter(g => g.done);

  let tareas = 0;
  const porCat = {};
  for (const d in (DB.tasks || {})) {
    if (!d.startsWith(anio)) continue;
    (DB.tasks[d] || []).forEach(tk => {
      if (!tk.done) return;
      tareas++;
      const c = tk.cat || '_';
      porCat[c] = (porCat[c] || 0) + 1;
    });
  }
  const entrenos = anuConteoMes(DB.trackers.gym || {}, anio, v => v && v !== 'rest').reduce((a, b) => a + b, 0);
  const diasReg = Object.keys(DB.trackers.mood || {}).filter(d => d.startsWith(anio)).length;

  let html = '<h1 class="page-title">' + t('anu.title') + '</h1>' +
    '<div class="wk-nav"><button class="btn secondary small" id="an-prev">‹</button><b>' + anio + '</b>' +
    '<button class="btn secondary small" id="an-next">›</button></div>';

  // fichas de dato
  html += '<div class="card"><div class="an-tiles">' +
    anuFicha(tareas, t('anu.tasks')) +
    anuFicha(hechas.length + '<span class="an-of">/' + metas.length + '</span>', t('anu.goals')) +
    anuFicha(entrenos, t('anu.workouts')) +
    anuFicha(diasReg, t('anu.logged')) +
    '</div></div>';

  // metas: el anillo del total + los medidores por área
  if (metas.length) {
    const areas = {};
    metas.forEach(g => {
      const k = g.category || 'personal';
      areas[k] = areas[k] || { nombre: t('goals.' + k), total: 0, hecho: 0, color: (typeof CAT_COLORS !== 'undefined' ? CAT_COLORS[k] : null) };
      areas[k].total++;
      if (g.done) areas[k].hecho++;
    });
    const filas = Object.keys(areas).map(k => areas[k]).sort((a, b) => b.total - a.total);
    html += '<div class="card"><div class="section-title"><span class="st-left">🎯 ' + t('anu.byarea') + '</span></div>' +
      '<div class="an-split">' + anuAnillo(hechas.length, metas.length, t('anu.goals')) +
      '<div class="an-split-r">' + anuMedidores(filas) + '</div></div></div>';
  }

  // curvas del año
  ['sleep', 'mood', 'productivity'].forEach(k => {
    const serie = anuPorMes(k, anio);
    if (!serie.some(x => x.n)) return;
    const e = ANU_ESC[k];
    const conDatos = serie.filter(x => x.avg !== null);
    const mejor = conDatos.reduce((a, b) => (b.avg > a.avg ? b : a), conDatos[0]);
    const peor = conDatos.reduce((a, b) => (b.avg < a.avg ? b : a), conDatos[0]);
    html += '<div class="card wide"><div class="section-title"><span class="st-left">' +
      t('anu.ic.' + k) + ' ' + t('trk.' + k).replace(' tracker', '') + '</span>' +
      '<span class="an-sub">' + conDatos.reduce((a, b) => a + b.n, 0) + ' ' + t('today.days') + '</span></div>' +
      anuLinea(serie.map(x => x.avg), { uni: e.uni === 'h' ? 'h' : '', max: e.max,
        aria: t('trk.' + k).replace(' tracker', '') + ' ' + anio }) +
      '<div class="an-note">' + fill(fill(t('anu.bestworst'), 'b', '<b>' + ANU_MESES[mejor.m] + '</b>'), 'w', '<b>' + ANU_MESES[peor.m] + '</b>') + '</div>' +
      '</div>';
  });

  // gym por mes
  const gymMes = anuConteoMes(DB.trackers.gym || {}, anio, v => v && v !== 'rest');
  if (entrenos) {
    html += '<div class="card wide"><div class="section-title"><span class="st-left">🏋️ ' + t('anu.gym') + '</span>' +
      '<span class="an-sub">' + entrenos + '</span></div>' +
      anuColumnas(gymMes.map(v => v || null), { fmt: v => v }) + '</div>';
  }

  // tareas por área: barras ordenadas, de mayor a menor
  const cats = (DB.categories || []).map(c => ({ nombre: c.name, color: c.color, hecho: porCat[c.id] || 0 }))
    .filter(x => x.hecho).sort((a, b) => b.hecho - a.hecho);
  if (cats.length) {
    const tot = cats.reduce((a, b) => a + b.hecho, 0);
    html += '<div class="card"><div class="section-title"><span class="st-left">✍️ ' + t('anu.taskarea') + '</span>' +
      '<span class="an-sub">' + tot + '</span></div>' +
      anuMedidores(cats.map(c => ({ nombre: c.nombre, color: c.color, hecho: c.hecho, total: tot }))) +
      '</div>';
  }

  // hábitos por mes: un mini gráfico por hábito
  const habs = (DB.habits || []).map(h => {
    const v = new Array(12).fill(0);
    for (const d in (DB.habitLog || {})) {
      if (d.startsWith(anio) && (DB.habitLog[d] || []).includes(h.id)) v[Number(d.slice(5, 7)) - 1]++;
    }
    return { h: h, v: v, tot: v.reduce((a, b) => a + b, 0) };
  }).filter(x => x.tot).sort((a, b) => b.tot - a.tot);
  if (habs.length) {
    html += '<div class="card wide"><div class="section-title"><span class="st-left">🔥 ' + t('anu.habits') + '</span></div>';
    habs.forEach(x => {
      const mejor = x.v.indexOf(Math.max.apply(null, x.v));
      html += '<div class="an-hab"><div class="an-meter-top">' +
        '<span class="an-dot" style="background:' + x.h.color + '"></span>' +
        '<span class="an-meter-name">' + esc(x.h.name) + '</span>' +
        '<span class="an-meter-val">' + x.tot + '<span class="an-of"> ' + t('today.days') + '</span></span></div>' +
        anuColumnas(x.v.map(v => v || null), { fmt: v => v }) +
        '<div class="an-note">' + fill(t('anu.best'), 'b', '<b>' + ANU_MESES[mejor] + '</b>') + '</div></div>';
    });
    html += '</div>';
  }

  return html;
}

function bindAnuario(root) {
  const p = root.querySelector('#an-prev'), n = root.querySelector('#an-next');
  if (p) p.onclick = () => { UI.anuYear = (UI.anuYear || new Date().getFullYear()) - 1; render(); };
  if (n) n.onclick = () => { UI.anuYear = (UI.anuYear || new Date().getFullYear()) + 1; render(); };
}
