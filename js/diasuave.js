// ===== Modo día suave =====
// Reduce el día a una sola cosa, en vez de dar todo por perdido.
//
// El "muro de logros" que vivía aquí se quitó: era una lista aparte que había
// que alimentar a mano y terminaba repitiendo lo que la pestaña de Metas ya
// muestra. La evidencia para los días grises ahora sale de ahí directamente.

// Una cosa que YA cumplió, sacada de sus metas e hitos. Sin nada que llenar.
function logroAlAzar() {
  const logros = [];
  (DB.goals || []).forEach(g => {
    if (g.done) logros.push({ texto: g.title, fecha: g.doneAt || null });
    (g.milestones || []).forEach(m => {
      if (m.done) logros.push({ texto: m.title.replace(/^[A-Za-z-]+:\s*/, ''), fecha: m.doneAt || null, meta: g.title });
    });
  });
  if (!logros.length) return null;
  return logros[Math.floor(Math.random() * logros.length)];
}

// ---------------- modo día suave ----------------
function esDiaMalo() {
  return !!(DB.badDay && DB.badDay.date === todayISO());
}

function activarDiaMalo(taskId) {
  DB.badDay = { date: todayISO(), taskId: taskId || null };
  stampKey('badday:' + todayISO());
  saveDB(); closeModal(); render();
}

function salirDiaMalo() {
  DB.badDay = null;
  stampKey('badday:' + todayISO());
  saveDB(); render();
}

// propone activarlo con las tareas de hoy, o descansar del todo
function openBadDayModal() {
  const iso = todayISO();
  const pend = (DB.tasks[iso] || []).filter(t => !t.done);
  let html = '<div class="modal-title">🌧️ ' + t('bad.title') + '<button class="icon-btn" id="md-x">✕</button></div>' +
    '<div class="muted" style="font-size:13.5px;line-height:1.5">' + t('bad.intro') + '</div>';
  if (pend.length) {
    html += '<label class="fld">' + t('bad.pick') + '</label>';
    html += pend.slice(0, 8).map(tk =>
      '<button class="btn secondary bad-pick" data-pick="' + tk.id + '" style="width:100%;margin-bottom:6px;text-align:left">' +
      (tk.time ? '🕐 ' + tk.time + ' · ' : '') + esc(tk.title) + '</button>').join('');
  }
  html += '<button class="btn secondary bad-pick" data-pick="" style="width:100%;margin-top:6px">🛌 ' + t('bad.nothing') + '</button>' +
    '<div class="modal-actions"><button class="btn secondary" id="md-cancel">' + t('common.cancel') + '</button></div>';
  openModal(html);
  const md = document.getElementById('modal-card');
  md.querySelector('#md-x').onclick = md.querySelector('#md-cancel').onclick = closeModal;
  md.querySelectorAll('.bad-pick').forEach(b => b.onclick = () => activarDiaMalo(b.dataset.pick || null));
}

// la vista de Hoy cuando el modo está activo: casi vacía, a propósito
function renderBadDay() {
  const iso = todayISO();
  const d = new Date();
  const days = t('days.long'), months = t('months');
  const tk = DB.badDay.taskId ? (DB.tasks[iso] || []).find(x => x.id === DB.badDay.taskId) : null;

  let html = '<h1 class="page-title">' + days[d.getDay()] + ' ' + d.getDate() + '</h1>' +
    '<div class="subtitle">' + months[d.getMonth()] + ' ' + d.getFullYear() + ' · 🌧️ ' + t('bad.mode') + '</div>' +
    // un cumpleaños importa aunque el día esté gris: olvidarlo pesaría más
    fechasLineaHTML(iso);

  html += '<div class="card bad-card">';
  if (tk) {
    html += '<div class="muted" style="font-size:13px">' + t('bad.only') + '</div>' +
      '<div class="task bad-task' + (tk.done ? ' done' : '') + '" data-task="' + tk.id + '" data-date="' + iso + '">' +
      '<button class="tk-check">' + (tk.done ? '✓' : '') + '</button>' +
      '<span class="tk-main"><span class="tk-title">' + esc(tk.title) + '</span>' + metaLineHTML(tk) + '</span></div>' +
      (tk.done ? '<div class="bad-done">' + t('bad.didit') + '</div>' : '');
  } else {
    html += '<div class="bad-rest">🛌<br>' + t('bad.resting') + '</div>';
  }
  html += '</div>';

  // algo que ya cumplió: evidencia de que otros días sí pudo
  const logro = logroAlAzar();
  if (logro) {
    html += '<div class="card"><div class="section-title"><span class="st-left">🏆 ' + t('bad.remember') + '</span></div>' +
      '<div class="win-text" style="font-size:15px">' + esc(logro.texto) + '</div>' +
      (logro.meta || logro.fecha
        ? '<div class="muted" style="font-size:12px;margin-top:4px">' +
          [logro.meta ? esc(logro.meta) : '', logro.fecha ? fmtDate(logro.fecha, { year: true }) : '']
            .filter(Boolean).join(' · ') + '</div>'
        : '') + '</div>';
  }

  // los hábitos siguen, son victorias baratas
  if ((DB.habits || []).length) {
    html += '<div class="card"><div class="section-title"><span class="st-left">🔥 ' + t('today.habits') + '</span></div><div class="habit-row">';
    DB.habits.forEach(h => {
      const on = (DB.habitLog[iso] || []).includes(h.id);
      html += '<button class="chip' + (on ? ' on' : '') + '" data-habit="' + h.id + '"' +
        (on ? ' style="background:' + h.color + '33;border:1.5px solid ' + h.color + '"' : '') + '>' +
        (on ? '✓ ' : '') + esc(h.name) + '</button>';
    });
    html += '</div></div>';
  }

  html += '<button class="btn secondary" id="bad-exit" style="width:100%">' + t('bad.exit') + '</button>';
  return html;
}

function bindBadDay(root) {
  const iso = todayISO();
  bindTaskEvents(root);
  root.querySelectorAll('[data-habit]').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.habit;
    const log = DB.habitLog[iso] || (DB.habitLog[iso] = []);
    const i = log.indexOf(id);
    if (i >= 0) log.splice(i, 1); else { log.push(id); checkStreakCelebration(id); }
    stampKey('hab:' + iso);
    saveDB(); render();
  });
  const ex = root.querySelector('#bad-exit');
  if (ex) ex.onclick = salirDiaMalo;
}
