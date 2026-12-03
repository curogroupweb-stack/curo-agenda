'use strict';
// ===== Vistas de la base de tareas (como las vistas de una base de datos de Notion) =====

const K_VISTA = 'curoAgendaVistaV5';
const VISTAS = [
  { id: 'tablero', nombre: 'Tablero', icono: '▦' },
  { id: 'tabla', nombre: 'Tabla', icono: '☷' },
  { id: 'calendario', nombre: 'Calendario', icono: '📅' },
  { id: 'cronograma', nombre: 'Cronograma', icono: '▬' },
  { id: 'galeria', nombre: 'Galería', icono: '▣' }
];
const FILTROS_RAPIDOS = [
  ['all', 'Todas'], ['today', 'Hoy y vencidas'], ['week', 'Próximos 7 días'], ['urgent', '⚡ Urgentes'],
  ['progress', 'En curso'], ['blocked', 'Por resolver'], ['done', 'Completadas']
];
const ORDENES = [['manual', 'Orden manual'], ['due', 'Fecha límite'], ['priority', 'Prioridad'], ['edited', 'Última edición'], ['created', 'Más nuevas'], ['name', 'Nombre (A-Z)']];
const AGRUPAR = [['stage', 'Etapa'], ['status', 'Estado'], ['priority', 'Prioridad'], ['project', 'Proyecto']];

let vista = { tipo: 'tablero', agrupar: 'stage', ordenar: 'manual', filtro: 'all', proyecto: 'all', etiqueta: 'all', ocultarHechas: false };
try { Object.assign(vista, JSON.parse(localStorage.getItem(K_VISTA) || '{}')); } catch (e) {}
function guardarVista() { try { localStorage.setItem(K_VISTA, JSON.stringify(vista)); } catch (e) {} }
let busqueda = '';
let calMes = today().slice(0, 8) + '01', calModo = 'mes', calDia = today();
let crInicio = sumarDias(lunesDe(today()), -7);

function valorCampo(t, campo) {
  if (campo === 'project') return t.project || 'General';
  if (campo === 'stage') return t.stage || 'plan';
  if (campo === 'priority') return t.priority || 'medium';
  if (campo === 'status') return t.status || 'pending';
  return t[campo];
}
function gruposDe(campo) {
  if (campo === 'status') return ESTADOS;
  if (campo === 'priority') return PRIORIDADES;
  if (campo === 'project') return proyectos().map(p => ({ id: p.name, name: p.name, color: p.color }));
  return stages;
}
function comparador(orden) {
  const porFecha = (a, b) => (a.due || '9999') .localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99');
  return {
    manual: (a, b) => ordenDe(a) - ordenDe(b),
    due: (a, b) => porFecha(a, b) || (RANGO_PRIORIDAD[a.priority] ?? 2) - (RANGO_PRIORIDAD[b.priority] ?? 2),
    priority: (a, b) => (RANGO_PRIORIDAD[a.priority] ?? 2) - (RANGO_PRIORIDAD[b.priority] ?? 2) || porFecha(a, b),
    edited: (a, b) => editado(b) - editado(a),
    created: (a, b) => creado(b) - creado(a),
    name: (a, b) => (a.title || '').localeCompare(b.title || '', 'es')
  }[orden] || ((a, b) => ordenDe(a) - ordenDe(b));
}
function tareasFiltradas(ideas) {
  const q = sinAcentos(busqueda.trim()), hoy = today(), semana = sumarDias(hoy, 7);
  return tareas().filter(t => {
    if (!!t.backlog !== !!ideas) return false;
    const hecha = t.status === 'done';
    switch (vista.filtro) {
      case 'today': if (!(t.due && t.due <= hoy && !hecha)) return false; break;
      case 'week': if (!(t.due && t.due >= hoy && t.due <= semana && !hecha)) return false; break;
      case 'urgent': if (t.priority !== 'urgent') return false; break;
      case 'progress': if (t.status !== 'progress') return false; break;
      case 'blocked': if (t.status !== 'blocked') return false; break;
      case 'done': if (!hecha) return false; break;
    }
    if (vista.ocultarHechas && hecha && vista.filtro !== 'done') return false;
    if (vista.proyecto !== 'all' && (t.project || 'General') !== vista.proyecto) return false;
    if (vista.etiqueta !== 'all' && !(t.tags || []).includes(vista.etiqueta)) return false;
    if (q && !textoBusqueda(t).includes(q)) return false;
    return true;
  }).sort(comparador(vista.ordenar));
}

// ---------- Piezas pequeñas ----------
function chip(texto, color, clase) { return '<span class="chip ' + (clase || '') + '"' + (color ? ' style="--c:' + color + '"' : '') + '>' + texto + '</span>'; }
function chipFecha(t) {
  if (!t.due) return '';
  const ds = dueState(t);
  return chip((ds === 'overdue' ? '⚠ ' : '📅 ') + esc(fechaCorta(t.due)) + (t.time ? ' · ' + esc(t.time) : ''), '', 'fecha ' + ds);
}
function chipPrioridad(t) { const p = PRIORIDADES.find(x => x.id === t.priority) || PRIORIDADES[2]; return t.priority === 'medium' || !t.priority ? '' : chip(esc(p.name), p.color, 'prio'); }
function chipsEtiquetas(t) { return (t.tags || []).map(x => chip('#' + esc(x), colorDe(x), 'tag')).join(''); }
function progreso(t) {
  const s = t.subtasks || [];
  if (!s.length) return '';
  const h = s.filter(x => x.done).length;
  return '<div class="progreso" title="' + h + ' de ' + s.length + ' hechas"><i style="--w:' + Math.round(h / s.length * 100) + '%"></i><span>' + h + '/' + s.length + '</span></div>';
}
function iconoDe(t) { return t.icon ? '<span class="ico">' + esc(t.icon) + '</span>' : ''; }
function opciones(lista, actual) { return lista.map(o => '<option value="' + esc(o.id ?? o[0]) + '"' + (String(o.id ?? o[0]) === String(actual ?? '') ? ' selected' : '') + '>' + esc(o.name ?? o[1]) + '</option>').join(''); }

function tarjeta(t, extra) {
  const ds = dueState(t);
  const desc = (t.desc || '').trim();
  return '<article class="card ' + ds + (t.status === 'done' ? ' hecha' : '') + '" draggable="true" data-card="' + t.id + '" data-abrir="' + t.id + '">' +
    '<div class="card-top"><input type="checkbox" class="check" data-check="' + t.id + '" aria-label="Completada"' + (t.status === 'done' ? ' checked' : '') + '>' +
    '<div class="card-title">' + iconoDe(t) + (esc(t.title) || '<i class="muted">Sin título</i>') + '</div></div>' +
    (desc ? '<div class="card-desc">' + esc(desc.slice(0, 160)) + '</div>' : '') +
    '<div class="chips">' + chipPrioridad(t) + chipFecha(t) + (t.repeat ? chip('↻', '', 'rep') : '') +
    (extra !== 'project' ? chip('<i class="punto" style="background:' + colorProyecto(t.project) + '"></i>' + esc(t.project || 'General'), '', 'proy') : '') +
    chipsEtiquetas(t) + ((t.attachments || []).length ? chip('📎 ' + t.attachments.length) : '') + '</div>' +
    progreso(t) + (window.estadoAutomatizacion ? estadoAutomatizacion(t) : '') + '</article>';
}

// ---------- Tablero ----------
function htmlTablero(lista) {
  const campo = vista.agrupar;
  return '<div class="board">' + gruposDe(campo).map(g => {
    const col = lista.filter(t => String(valorCampo(t, campo)) === String(g.id));
    return '<section class="kan-col" data-grupo="' + esc(g.id) + '" style="--stage-color:' + g.color + '">' +
      '<div class="kan-head"><span class="kan-nombre">' + esc(g.name) + '</span><span class="count">' + col.length + '</span><button type="button" class="icon-btn mini" data-nueva-grupo="' + esc(g.id) + '" title="Nueva tarea aquí">+</button></div>' +
      '<div class="kan-stack"' + (campo === 'stage' ? ' data-drop="' + esc(g.id) + '"' : '') + '>' + col.map(t => tarjeta(t, campo)).join('') +
      '<button type="button" class="kan-nueva" data-nueva-grupo="' + esc(g.id) + '">+ Nueva</button></div></section>';
  }).join('') + '</div>';
}

// ---------- Tabla ----------
function htmlTabla(lista) {
  const th = (txt, ord) => '<th' + (ord ? ' data-ordenar="' + ord + '" class="ordenable' + (vista.ordenar === ord ? ' activo' : '') + '"' : '') + '>' + txt + (vista.ordenar === ord ? ' ↓' : '') + '</th>';
  return '<div class="tabla-wrap"><table class="tabla"><thead><tr><th class="col-check"></th>' + th('Nombre', 'name') + th('Estado') + th('Etapa') + th('Prioridad', 'priority') + th('Proyecto') + th('Etiquetas') + th('Inicio') + th('Fecha límite', 'due') + th('Repetir') + '</tr></thead><tbody>' +
    lista.map(t => '<tr class="' + dueState(t) + (t.status === 'done' ? ' hecha' : '') + '">' +
      '<td class="col-check"><input type="checkbox" class="check" data-check="' + t.id + '"' + (t.status === 'done' ? ' checked' : '') + ' aria-label="Completada"></td>' +
      '<td class="col-nombre"><button type="button" class="link-tarea" data-abrir="' + t.id + '">' + iconoDe(t) + (esc(t.title) || '<i class="muted">Sin título</i>') + '</button>' + progreso(t) + '</td>' +
      '<td><select class="celda" data-id="' + t.id + '" data-campo="status">' + opciones(ESTADOS, t.status) + '</select></td>' +
      '<td><select class="celda" data-id="' + t.id + '" data-campo="stage">' + opciones(stages, t.stage) + '</select></td>' +
      '<td><select class="celda" data-id="' + t.id + '" data-campo="priority">' + opciones(PRIORIDADES, t.priority || 'medium') + '</select></td>' +
      '<td><select class="celda" data-id="' + t.id + '" data-campo="project">' + opciones(proyectos().map(p => ({ id: p.name, name: p.name })), t.project || 'General') + '</select></td>' +
      '<td class="col-tags">' + (chipsEtiquetas(t) || '<span class="muted">—</span>') + '</td>' +
      '<td><input type="date" class="celda" data-id="' + t.id + '" data-campo="start" value="' + esc(t.start || '') + '"></td>' +
      '<td><input type="date" class="celda" data-id="' + t.id + '" data-campo="due" value="' + esc(t.due || '') + '"></td>' +
      '<td><select class="celda" data-id="' + t.id + '" data-campo="repeat">' + opciones(REPETIR, t.repeat || '') + '</select></td></tr>').join('') +
    '<tr class="fila-nueva"><td></td><td colspan="9"><input id="filaNueva" placeholder="＋ Escribí una tarea nueva y tocá Enter" maxlength="140"></td></tr>' +
    '</tbody></table></div>' + (lista.length ? '' : '<div class="vacio">No hay tareas con estos filtros.</div>');
}

// ---------- Calendario ----------
function tareasDelDia(lista, iso) {
  return lista.filter(t => t.due === iso || (t.start && t.due && t.start <= iso && iso <= t.due && difDias(t.start, t.due) <= 62))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.time || '99').localeCompare(b.time || '99') || (RANGO_PRIORIDAD[a.priority] ?? 2) - (RANGO_PRIORIDAD[b.priority] ?? 2));
}
function chipCal(t, iso) {
  const ds = dueState(t);
  const tramo = t.start && t.due && t.start !== t.due ? (iso === t.start ? ' inicio' : iso === t.due ? ' fin' : ' medio') : '';
  return '<div class="cal-chip ' + ds + (t.status === 'done' ? ' hecha' : '') + tramo + '" draggable="true" data-card="' + t.id + '" data-abrir="' + t.id + '" style="--c:' + colorProyecto(t.project) + '" title="' + esc(t.title) + '">' +
    (t.time ? '<b>' + esc(t.time) + '</b> ' : '') + (t.status === 'done' ? '✓ ' : '') + esc(t.title || 'Sin título') + '</div>';
}
function htmlCalendario(lista) {
  const hoy = today();
  let inicio, dias;
  if (calModo === 'semana') { inicio = lunesDe(calDia); dias = 7; }
  else { inicio = lunesDe(calMes); dias = 42; }
  const mes = calMes.slice(0, 7);
  const etiqueta = calModo === 'semana'
    ? 'Semana del ' + new Date(inicio + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
    : mayus(new Date(calMes + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));
  let celdas = '';
  for (let k = 0; k < dias; k++) {
    const iso = sumarDias(inicio, k), dt = tareasDelDia(lista, iso), max = calModo === 'semana' ? 50 : 3;
    celdas += '<div class="cal-day' + (calModo === 'mes' && iso.slice(0, 7) !== mes ? ' outside' : '') + (iso === hoy ? ' today' : '') + (iso === calDia ? ' selected' : '') + '" data-dia="' + iso + '" data-drop-dia="' + iso + '">' +
      '<div class="cal-head"><span class="cal-num">' + Number(iso.slice(8)) + '</span>' + (dt.length ? '<span class="cal-puntos">' + dt.length + '</span>' : '') + '<button type="button" class="cal-add" data-nueva-dia="' + iso + '" title="Nueva tarea este día">+</button></div>' +
      dt.slice(0, max).map(t => chipCal(t, iso)).join('') + (dt.length > max ? '<div class="cal-more">+' + (dt.length - max) + ' más</div>' : '') + '</div>';
  }
  const delDia = tareasDelDia(lista, calDia);
  const sinFecha = lista.filter(t => !t.due && t.status !== 'done');
  return '<div class="calendar-view"><div class="calendar-toolbar"><button type="button" class="secondary" data-cal="prev" aria-label="Anterior">‹</button><button type="button" class="secondary" data-cal="hoy">Hoy</button><button type="button" class="secondary" data-cal="next" aria-label="Siguiente">›</button><h3>' + esc(etiqueta) + '</h3>' +
    '<div class="segmentado"><button type="button" data-cal-modo="mes" class="' + (calModo === 'mes' ? 'activo' : '') + '">Mes</button><button type="button" data-cal-modo="semana" class="' + (calModo === 'semana' ? 'activo' : '') + '">Semana</button></div></div>' +
    '<div class="calendar-layout"><div class="calendar-main"><div class="calendar-weekdays"><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span></div>' +
    '<div class="calendar-grid ' + calModo + '">' + celdas + '</div></div>' +
    '<aside class="day-agenda"><div class="day-agenda-head"><div><small>AGENDA DEL DÍA</small><h3>' + esc(dateLabel(calDia)) + '</h3></div><button type="button" class="primary mini" data-nueva-dia="' + calDia + '">＋ Tarea</button></div>' +
    (delDia.length ? delDia.map(t => '<div class="fila-tarea"><input type="checkbox" class="check" data-check="' + t.id + '"' + (t.status === 'done' ? ' checked' : '') + '><button type="button" class="link-tarea" data-abrir="' + t.id + '">' + (t.time ? '<b>' + esc(t.time) + '</b> ' : '') + esc(t.title || 'Sin título') + '</button>' + chipPrioridad(t) + '</div>').join('') : '<div class="vacio chico">Nada para este día.</div>') +
    '<div class="sin-fecha" data-drop-dia=""><div class="menu-titulo">Sin fecha · arrastralas al calendario</div>' + (sinFecha.length ? sinFecha.slice(0, 40).map(t => '<div class="cal-chip" draggable="true" data-card="' + t.id + '" data-abrir="' + t.id + '" style="--c:' + colorProyecto(t.project) + '">' + esc(t.title || 'Sin título') + '</div>').join('') : '<div class="muted chico">Todas tienen fecha 👌</div>') + '</div>' +
    '</aside></div></div>';
}

// ---------- Cronograma (línea de tiempo) ----------
const CR_DIAS = 42;
function anchoDia() { return innerWidth < 700 ? 30 : 38; }
function htmlCronograma(lista) {
  const W = anchoDia(), fin = sumarDias(crInicio, CR_DIAS - 1), hoy = today();
  const conFecha = lista.filter(t => t.due || t.start).map(t => {
    let s = t.start || t.due, e = t.due || t.start;
    if (e < s) [s, e] = [e, s];
    return { t, s, e };
  }).filter(x => x.e >= crInicio && x.s <= fin).sort((a, b) => a.s.localeCompare(b.s) || a.e.localeCompare(b.e));
  const sin = lista.filter(t => !t.due && !t.start).length;
  let meses = '', diasH = '';
  for (let k = 0; k < CR_DIAS; k++) {
    const iso = sumarDias(crInicio, k), d = new Date(iso + 'T12:00:00');
    if (k === 0 || iso.endsWith('-01')) {
      let largo = 0; while (k + largo < CR_DIAS && sumarDias(crInicio, k + largo).slice(0, 7) === iso.slice(0, 7)) largo++;
      meses += '<div class="cr-mes" style="left:' + k * W + 'px;width:' + largo * W + 'px">' + esc(mayus(d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }))) + '</div>';
    }
    diasH += '<div class="cr-dia' + (d.getDay() % 6 === 0 ? ' finde' : '') + (iso === hoy ? ' hoy' : '') + '" style="width:' + W + 'px">' + d.getDate() + '</div>';
  }
  const total = CR_DIAS * W, hoyX = difDias(crInicio, hoy);
  const filas = conFecha.map(({ t, s, e }) => {
    const a = Math.max(0, difDias(crInicio, s)), b = Math.min(CR_DIAS - 1, difDias(crInicio, e));
    return '<div class="cr-fila"><button type="button" class="cr-nombre link-tarea" data-abrir="' + t.id + '">' + (t.status === 'done' ? '✓ ' : '') + esc(t.title || 'Sin título') + '</button>' +
      '<div class="cr-pista" style="width:' + total + 'px"><div class="cr-barra ' + dueState(t) + (t.status === 'done' ? ' hecha' : '') + '" data-barra="' + t.id + '" style="left:' + a * W + 'px;width:' + Math.max(W, (b - a + 1) * W) + 'px;--c:' + colorProyecto(t.project) + '" title="' + esc(t.title) + ' · ' + esc(fechaCorta(s)) + ' → ' + esc(fechaCorta(e)) + '"><span>' + esc(t.title || 'Sin título') + '</span><i class="cr-borde" data-borde="' + t.id + '"></i></div></div></div>';
  }).join('');
  return '<div class="cronograma"><div class="calendar-toolbar"><button type="button" class="secondary" data-cr="prev">‹</button><button type="button" class="secondary" data-cr="hoy">Hoy</button><button type="button" class="secondary" data-cr="next">›</button>' +
    '<h3>Cronograma</h3><span class="muted chico">Arrastrá una barra para mover fechas · estirá su borde derecho para cambiar el final</span></div>' +
    '<div class="cr-scroll"><div class="cr-cabecera"><div class="cr-nombre cr-esquina">Tarea</div><div class="cr-escala" style="width:' + total + 'px"><div class="cr-meses">' + meses + '</div><div class="cr-dias">' + diasH + '</div></div></div>' +
    '<div class="cr-cuerpo" style="--hoy:' + (hoyX >= 0 && hoyX < CR_DIAS ? hoyX * W + W / 2 : -10) + 'px;--w:' + W + 'px">' + (filas || '<div class="vacio">No hay tareas con fecha en estas semanas.</div>') + '</div></div>' +
    (sin ? '<div class="muted chico" style="padding:10px 4px">' + sin + ' tarea' + (sin === 1 ? '' : 's') + ' sin fecha no aparece' + (sin === 1 ? '' : 'n') + ' aquí. Ponéles fecha de inicio y fecha límite para verlas como barras.</div>' : '') + '</div>';
}

// ---------- Galería ----------
function htmlGaleria(lista) {
  return '<div class="galeria">' + lista.map(t => '<article class="gal-card" data-abrir="' + t.id + '" style="--c:' + colorProyecto(t.project) + '"><div class="gal-cover">' + esc(t.icon || '📝') + '</div><div class="gal-body"><div class="card-title">' + (esc(t.title) || '<i class="muted">Sin título</i>') + '</div>' +
    '<div class="card-desc">' + esc((t.desc || '').slice(0, 220)) + '</div><div class="chips">' + chipPrioridad(t) + chipFecha(t) + chipsEtiquetas(t) + '</div>' + progreso(t) + '</div></article>').join('') +
    '<button type="button" class="gal-card gal-nueva" data-nueva-grupo="">＋ Nueva tarea</button></div>';
}

function htmlVista(lista) {
  if (vista.tipo === 'tabla') return htmlTabla(lista);
  if (vista.tipo === 'calendario') return htmlCalendario(lista);
  if (vista.tipo === 'cronograma') return htmlCronograma(lista);
  if (vista.tipo === 'galeria') return htmlGaleria(lista);
  return htmlTablero(lista);
}
