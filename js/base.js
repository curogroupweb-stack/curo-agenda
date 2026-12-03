'use strict';
// ===== CURO Agenda · base: datos, utilidades y cambios =====
// Todo lo que se guarda (tareas, páginas, plantillas y configuración) vive en la lista «tasks».
// Cada elemento lleva «kind»: 'task' (o nada), 'page', 'template' o 'config'.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sinAcentos = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const uid = () => Math.random().toString(36).slice(2, 10);
const clonar = o => JSON.parse(JSON.stringify(o));

// ---------- Fechas ----------
function isoDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const today = () => isoDate(new Date());
function sumarDias(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); }
function difDias(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
function lunesDe(iso) { const d = new Date(iso + 'T12:00:00'); return sumarDias(iso, -((d.getDay() + 6) % 7)); }
const mayus = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
function dateLabel(iso) { return mayus(new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })); }
function fechaCorta(iso) {
  if (!iso) return '';
  const d = difDias(today(), iso);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  const f = new Date(iso + 'T12:00:00');
  const o = { day: 'numeric', month: 'short' };
  if (f.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return f.toLocaleDateString('es-ES', o);
}
function haceCuanto(ms) {
  if (!ms) return '';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
  if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h';
  return new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

// ---------- Listas fijas ----------
const names = { pending: 'Pendiente', progress: 'En curso', blocked: 'Por resolver', done: 'Completada' };
const prNames = { urgent: 'Urgente', high: 'Alta', medium: 'Media', low: 'Baja' };
const ESTADOS = [
  { id: 'pending', name: 'Pendiente', color: '#8993a5' },
  { id: 'progress', name: 'En curso', color: '#356df3' },
  { id: 'blocked', name: 'Por resolver', color: '#e2a02b' },
  { id: 'done', name: 'Completada', color: '#198568' }
];
const stages = [
  { id: 'plan', name: 'Planificación', color: '#8993a5' },
  { id: 'production', name: 'Producción', color: '#356df3' },
  { id: 'review', name: 'Revisión', color: '#e2a02b' },
  { id: 'design', name: 'Maquetación', color: '#9670dc' },
  { id: 'launch', name: 'Lista para lanzar', color: '#198568' }
];
const PRIORIDADES = [
  { id: 'urgent', name: 'Urgente', color: '#c83f50' },
  { id: 'high', name: 'Alta', color: '#e07a2b' },
  { id: 'medium', name: 'Media', color: '#356df3' },
  { id: 'low', name: 'Baja', color: '#8993a5' }
];
const RANGO_PRIORIDAD = { urgent: 0, high: 1, medium: 2, low: 3 };
const REPETIR = [
  ['', 'No se repite'], ['daily', 'Cada día'], ['weekdays', 'Días laborables (lun a vie)'],
  ['weekly', 'Cada semana'], ['biweekly', 'Cada 2 semanas'], ['monthly', 'Cada mes'], ['yearly', 'Cada año']
];
const COLORES = ['#5cc9c4', '#9a87ef', '#f1b45e', '#ef8498', '#356df3', '#198568', '#e07a2b', '#c83f50', '#8993a5', '#2f9fd8'];
const PROYECTOS_BASE = [
  { name: 'Guías y ebooks', color: '#5cc9c4' },
  { name: 'Plantillas editables', color: '#9a87ef' },
  { name: 'Cursos y lecciones', color: '#f1b45e' },
  { name: 'Marketing y lanzamiento', color: '#ef8498' },
  { name: 'Desarrollo de aplicaciones CURO', color: '#356df3' },
  { name: 'General', color: '#8993a5' }
];
const CONFIG_ID = 100;
function colorDe(texto) { let h = 0; for (const c of String(texto)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORES[h % COLORES.length]; }

// ---------- Datos ----------
const sample = [
  { id: 1, title: 'Revisar portada de CURO Course Studio', desc: 'Comprobar la imagen de portada y la opción para subir archivos.', project: 'CURO Course Studio', status: 'progress', priority: 'urgent', due: today(), attachments: [] },
  { id: 2, title: 'Continuar desarrollo de CUROstack', desc: 'Definir próximos pasos de la plataforma de alojamiento.', project: 'CUROstack', status: 'pending', priority: 'medium', due: '', attachments: [] },
  { id: 3, title: 'Actualizar la página web de Curo', desc: 'Registrar cambios y elementos pendientes de la web.', project: 'Pagina Web Curo', status: 'pending', priority: 'high', due: '', attachments: [] }
];
let tasks = [];
try { tasks = JSON.parse(localStorage.getItem('curoAgendaCacheV4') || localStorage.getItem('curoAgendaTasksV3') || 'null') || sample; } catch (e) { tasks = sample; }
let inboxFiles = [];
try { inboxFiles = JSON.parse(localStorage.getItem('curoAgendaBandejaCacheV4') || localStorage.getItem('curoAgendaInboxV1') || '[]'); } catch (e) { inboxFiles = []; }

const tipo = t => t.kind || 'task';
const vivo = t => !t.deletedAt;
function porId(id) { return tasks.find(t => String(t.id) === String(id)); }
function tareas() { return tasks.filter(t => tipo(t) === 'task' && vivo(t)); }
function paginas() { return tasks.filter(t => tipo(t) === 'page' && vivo(t)); }
function plantillasUsuario() { return tasks.filter(t => tipo(t) === 'template' && vivo(t)); }
function enPapelera() { return tasks.filter(t => t.deletedAt && tipo(t) !== 'config'); }
function nuevoId() { let id = Date.now(); while (tasks.some(t => t.id === id)) id++; return id; }
function creado(t) { return t.createdAt || (t.id > 1e12 ? t.id : 0); }
function editado(t) { return t.updatedAt || creado(t); }
function tocar(t) { t.updatedAt = Date.now(); }
function ordenDe(t) { return typeof t.order === 'number' ? t.order : -t.id; }
function config() { return tasks.find(t => t.id === CONFIG_ID && t.kind === 'config'); }
function asegurarConfig() {
  let c = config();
  if (!c) { c = { id: CONFIG_ID, kind: 'config', title: 'Configuración de CURO Agenda', projects: clonar(PROYECTOS_BASE) }; tasks.push(c); }
  if (!Array.isArray(c.projects)) c.projects = clonar(PROYECTOS_BASE);
  return c;
}
function proyectos() {
  const base = (config() && config().projects) || PROYECTOS_BASE;
  const usados = [...new Set(tareas().map(t => t.project || 'General'))];
  return [...base, ...usados.filter(n => !base.some(p => p.name === n)).map(n => ({ name: n, color: '#8993a5' }))];
}
function colorProyecto(n) { const p = proyectos().find(p => p.name === (n || 'General')); return p ? p.color : '#8993a5'; }
function todasEtiquetas() { const s = new Set(); tasks.forEach(t => vivo(t) && (t.tags || []).forEach(x => s.add(x))); return [...s].sort((a, b) => a.localeCompare(b, 'es')); }

function dueState(t) {
  if (t.status === 'done' || !t.due) return '';
  const d = difDias(today(), t.due);
  return d < 0 ? 'overdue' : d <= 1 ? 'soon' : '';
}

// Compatibilidad con la versión anterior (la usa el guardado en la nube)
function normalizeTasks() {
  let changed = false;
  tasks.forEach(t => {
    if (tipo(t) !== 'task') return;
    if (!t.stage || !stages.some(s => s.id === t.stage)) {
      t.stage = t.status === 'progress' ? 'production' : t.status === 'blocked' ? 'review' : t.status === 'done' ? 'launch' : 'plan';
      changed = true;
    }
  });
  if (changed) persist();
}

// ---------- Texto con formato (negrita, cursiva, enlaces) ----------
const ETIQUETAS_OK = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', CODE: 'code', MARK: 'mark' };
function limpiarNodos(padre) {
  let s = '';
  padre.childNodes.forEach(n => {
    if (n.nodeType === 3) { s += esc(n.nodeValue.replace(/ /g, ' ')); return; }
    if (n.nodeType !== 1) return;
    const dentro = limpiarNodos(n);
    if (n.tagName === 'BR') s += '<br>';
    else if (n.tagName === 'DIV' || n.tagName === 'P') s += (s && !s.endsWith('<br>') ? '<br>' : '') + dentro;
    else if (n.tagName === 'A') {
      const h = n.getAttribute('href') || '';
      s += /^(https?:|mailto:)/i.test(h) ? '<a href="' + esc(h) + '" target="_blank" rel="noopener">' + dentro + '</a>' : dentro;
    } else if (ETIQUETAS_OK[n.tagName]) { const e = ETIQUETAS_OK[n.tagName]; s += dentro ? '<' + e + '>' + dentro + '</' + e + '>' : ''; }
    else if (n.tagName === 'SPAN' && /bold|[6-9]00/.test(n.style.fontWeight)) s += '<b>' + dentro + '</b>';
    else s += dentro;
  });
  return s;
}
function limpiarHTML(html) {
  const t = document.createElement('template');
  t.innerHTML = html || '';
  return limpiarNodos(t.content).replace(/(<br>)+$/, '');
}
function textoPlano(html) {
  const t = document.createElement('template');
  t.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n');
  return t.content.textContent || '';
}

// Bloques de contenido de una tarea o página (las tareas viejas se convierten al vuelo)
function bloquesDe(t) {
  if (Array.isArray(t.content)) return t.content;
  const b = [];
  String(t.desc || '').split('\n').forEach(l => { if (l.trim()) b.push({ id: uid(), type: 'p', text: esc(l) }); });
  (t.subtasks || []).forEach(s => b.push({ id: uid(), type: 'todo', text: esc(s.text), checked: !!s.done }));
  return b;
}
// Guarda los bloques y mantiene al día «desc» y «subtasks» (los usan el CSV, la búsqueda y las tarjetas)
function guardarBloques(t, bloques) {
  t.content = bloques;
  t.subtasks = bloques.filter(b => b.type === 'todo' && textoPlano(b.text).trim()).map(b => ({ text: textoPlano(b.text).trim(), done: !!b.checked }));
  t.desc = bloques.filter(b => !['todo', 'divider', 'page'].includes(b.type))
    .map(b => textoPlano(b.text) + (b.body ? '\n' + textoPlano(b.body) : '')).filter(x => x.trim()).join('\n').slice(0, 3000);
}
function textoBusqueda(t) {
  return sinAcentos([t.title, t.desc, t.project, names[t.status], prNames[t.priority], (stages.find(s => s.id === t.stage) || {}).name,
    ...(t.tags || []), ...(t.attachments || []).map(a => a.name), ...(t.subtasks || []).map(s => s.text)].join(' '));
}

// ---------- Guardado ----------
// (La nube reemplaza esta función al conectarse; acá queda la copia del navegador.)
function persist() { try { localStorage.setItem('curoAgendaTasksV3', JSON.stringify(tasks)); } catch (e) { toast('Almacenamiento lleno. Quita archivos adjuntos grandes e inténtalo de nuevo.'); } }
let _guardarTimer = null;
function guardarPronto() { clearTimeout(_guardarTimer); _guardarTimer = setTimeout(() => persist(), 450); }

// ---------- Avisos breves (con «Deshacer») ----------
let _toastTimer = null;
function toast(texto, accion) {
  const el = $('#toast');
  if (!el) return;
  el.innerHTML = '<span>' + esc(texto) + '</span>' + (accion ? '<button type="button">' + esc(accion.label) + '</button>' : '');
  if (accion) el.querySelector('button').onclick = () => { el.classList.remove('show'); accion.fn(); };
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), accion ? 6000 : 2800);
}

// ---------- Menús emergentes ----------
let _menuAbierto = null;
function cerrarMenu() { if (_menuAbierto) { _menuAbierto.remove(); _menuAbierto = null; } }
// items: {label, fn, peligro, activo} · {titulo} · {sep:true} · {html} (contenido libre)
function mostrarMenu(ancla, items, opciones = {}) {
  cerrarMenu();
  const m = document.createElement('div');
  m.className = 'menu' + (opciones.clase ? ' ' + opciones.clase : '');
  m.setAttribute('role', 'menu');
  items.forEach(it => {
    if (it.sep) { m.insertAdjacentHTML('beforeend', '<hr>'); return; }
    if (it.titulo) { m.insertAdjacentHTML('beforeend', '<div class="menu-titulo">' + esc(it.titulo) + '</div>'); return; }
    if (it.html) { const d = document.createElement('div'); d.innerHTML = it.html; m.appendChild(d); if (it.alMontar) it.alMontar(d); return; }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-item' + (it.peligro ? ' peligro' : '') + (it.activo ? ' activo' : '');
    b.innerHTML = (it.icono ? '<span class="menu-ico">' + esc(it.icono) + '</span>' : '') + '<span>' + esc(it.label) + '</span>' + (it.activo ? '<span class="menu-ok">✓</span>' : '');
    b.onclick = e => { e.stopPropagation(); cerrarMenu(); it.fn && it.fn(); };
    m.appendChild(b);
  });
  document.body.appendChild(m);
  const r = ancla.getBoundingClientRect ? ancla.getBoundingClientRect() : ancla;
  const w = m.offsetWidth, h = m.offsetHeight;
  let x = Math.min(r.left, innerWidth - w - 8), y = r.bottom + 4;
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 4);
  m.style.left = Math.max(8, x) + 'px';
  m.style.top = y + 'px';
  _menuAbierto = m;
  setTimeout(() => { const f = m.querySelector('input,.menu-item'); if (f && opciones.enfocar !== false) f.focus(); }, 0);
  return m;
}
document.addEventListener('mousedown', e => { if (_menuAbierto && !_menuAbierto.contains(e.target)) cerrarMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && _menuAbierto) { e.stopPropagation(); cerrarMenu(); } }, true);

// ---------- Cambios sobre tareas ----------
function siguienteFecha(iso, rep) {
  const d = new Date(iso + 'T12:00:00');
  if (rep === 'daily') d.setDate(d.getDate() + 1);
  else if (rep === 'weekdays') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
  else if (rep === 'weekly') d.setDate(d.getDate() + 7);
  else if (rep === 'biweekly') d.setDate(d.getDate() + 14);
  else if (rep === 'monthly') { const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  else if (rep === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return isoDate(d);
}
// Al completar una tarea que se repite, se crea sola la siguiente
function crearRepeticion(t) {
  if (!t.repeat || t.repeatSpawned) return null;
  const base = t.due || today();
  let proxima = siguienteFecha(base, t.repeat), vueltas = 0;
  while (proxima < today() && vueltas++ < 500) proxima = siguienteFecha(proxima, t.repeat);
  const n = clonar(t);
  n.id = nuevoId();
  n.status = 'pending';
  n.stage = 'plan';
  n.due = proxima;
  n.start = t.start && t.due ? sumarDias(proxima, -difDias(t.start, t.due)) : '';
  n.content = bloquesDe(t).map(b => ({ ...b, id: uid(), checked: b.type === 'todo' ? false : b.checked }));
  n.subtasks = (t.subtasks || []).map(s => ({ ...s, done: false }));
  n.attachments = [];
  delete n.automationRunAt; delete n.repeatSpawned; delete n.favorite;
  n.createdAt = n.updatedAt = Date.now();
  n.order = ordenDe(t) - 0.5;
  t.repeatSpawned = true;
  tasks.unshift(n);
  return n;
}
function cambiar(t, campo, valor) {
  if (!t) return;
  if (campo === 'status') {
    t.status = valor;
    if (valor === 'done') {
      t.stage = 'launch';
      const n = crearRepeticion(t);
      if (n) toast('Tarea que se repite: la próxima quedó para el ' + fechaCorta(n.due).toLowerCase());
    }
  } else if (campo === 'stage') {
    t.stage = valor;
    if (t.status === 'done' && valor !== 'launch') t.status = 'pending';
  } else if (campo === 'backlog') t.backlog = !!valor;
  else if (campo === 'project') t.project = valor || 'General';
  else t[campo] = valor;
  if (campo === 'start' && valor && t.due && t.due < valor) t.due = valor;
  if (campo === 'due' && valor && t.start && t.start > valor) t.start = valor;
  tocar(t);
  persist();
}
function completar(t, hecha) { cambiar(t, 'status', hecha ? 'done' : 'pending'); }

function descendientes(id) { const hijos = paginas().filter(p => String(p.parentId) === String(id)); return hijos.flatMap(h => [h, ...descendientes(h.id)]); }
function moverAPapelera(t) {
  if (!t) return;
  const marca = Date.now();
  const grupo = [t, ...(tipo(t) === 'page' ? descendientes(t.id) : [])];
  grupo.forEach(x => { x.deletedAt = marca; });
  persist();
  if (typeof render === 'function') render(true);
  toast((tipo(t) === 'page' ? 'Página' : tipo(t) === 'template' ? 'Plantilla' : 'Tarea') + ' enviada a la papelera', { label: 'Deshacer', fn: () => restaurar(t) });
}
function restaurar(t) {
  const marca = t.deletedAt;
  tasks.forEach(x => { if (x.deletedAt && x.deletedAt === marca) delete x.deletedAt; });
  if (t.parentId && !porId(t.parentId)) delete t.parentId;
  persist();
  if (typeof render === 'function') render(true);
  toast('Restaurado');
}
function eliminarDefinitivo(lista) { const ids = new Set(lista.map(t => String(t.id))); tasks = tasks.filter(t => !ids.has(String(t.id))); persist(); }
function purgarPapelera() {
  const limite = Date.now() - 30 * 864e5;
  const viejos = enPapelera().filter(t => t.deletedAt < limite);
  if (viejos.length) eliminarDefinitivo(viejos);
}
