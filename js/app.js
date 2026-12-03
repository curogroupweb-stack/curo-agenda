'use strict';
// ===== CURO Agenda · aplicación =====

// ---------- Plantillas incluidas ----------
const P = (type, text, extra) => ({ id: uid(), type, text: esc(text), ...(extra || {}) });
const PLANTILLAS_BASE = [
  { id: 'base-ebook', icon: '📘', title: 'Guía o ebook', templateFor: 'task', project: 'Guías y ebooks', priority: 'medium', tags: ['ebook'],
    content: () => [P('h2', 'Objetivo'), P('p', '¿Qué va a aprender la persona que lo lea?'), P('h2', 'Pasos'), P('todo', 'Definir el índice'), P('todo', 'Escribir el borrador'), P('todo', 'Revisar textos'), P('todo', 'Maquetar'), P('todo', 'Crear portada'), P('todo', 'Publicar y avisar'), P('h2', 'Notas')] },
  { id: 'base-curso', icon: '🎓', title: 'Curso o lección', templateFor: 'task', project: 'Cursos y lecciones', priority: 'medium', tags: ['curso'],
    content: () => [P('h2', 'Lección'), P('p', 'Tema y resultado esperado.'), P('h2', 'Producción'), P('todo', 'Guion'), P('todo', 'Grabar video'), P('todo', 'Editar'), P('todo', 'Material descargable'), P('todo', 'Subir a la plataforma'), P('toggle', 'Recursos y enlaces', { open: false, body: '' })] },
  { id: 'base-lanzamiento', icon: '🚀', title: 'Lanzamiento', templateFor: 'task', project: 'Marketing y lanzamiento', priority: 'high', tags: ['lanzamiento'],
    content: () => [P('callout', 'Fecha de lanzamiento y objetivo de ventas', { emoji: '🎯' }), P('h2', 'Antes'), P('todo', 'Página de venta lista'), P('todo', 'Correos programados'), P('todo', 'Publicaciones en redes'), P('h2', 'Día del lanzamiento'), P('todo', 'Publicar'), P('todo', 'Responder mensajes'), P('h2', 'Después'), P('todo', 'Revisar resultados')] },
  { id: 'base-app', icon: '💻', title: 'Mejora de aplicación', templateFor: 'task', project: 'Desarrollo de aplicaciones CURO', priority: 'medium', tags: ['app'],
    content: () => [P('h2', 'Qué hay que mejorar'), P('p', ''), P('h2', 'Cómo sabremos que está listo'), P('todo', 'Funciona en computadora'), P('todo', 'Funciona en celular'), P('todo', 'Publicado')] },
  { id: 'base-reunion', icon: '🗓', title: 'Notas de reunión', templateFor: 'page',
    content: () => [P('callout', 'Fecha: ' + dateLabel(today()), { emoji: '📅' }), P('h2', 'Participantes'), P('ul', ''), P('h2', 'Temas'), P('ul', ''), P('h2', 'Decisiones'), P('ul', ''), P('h2', 'Próximos pasos'), P('todo', '')] },
  { id: 'base-semana', icon: '📋', title: 'Plan semanal', templateFor: 'page',
    content: () => [P('h2', '🎯 Las 3 cosas más importantes'), P('todo', ''), P('todo', ''), P('todo', ''), P('h2', 'Lunes'), P('todo', ''), P('h2', 'Martes'), P('todo', ''), P('h2', 'Miércoles'), P('todo', ''), P('h2', 'Jueves'), P('todo', ''), P('h2', 'Viernes'), P('todo', ''), P('h2', '📝 Notas de la semana'), P('p', '')] }
];
const EMOJIS = ['📝', '📄', '📘', '🎓', '🚀', '💻', '📋', '🗓', '✅', '⭐', '💡', '🎯', '📌', '🔥', '📣', '🎨', '🎬', '📷', '🛒', '💰', '📈', '🧩', '🔧', '⚙️', '📦', '🌱', '❤️', '🤝', '📚', '✍️', '🧠', '⏰', '🏠', '✈️', '🎉', '🔒'];

// ---------- Estado de pantalla ----------
let ruta = { name: 'inicio' };
let montado = '', renderPendiente = false;
let panelId = null, panelNueva = false, panelEmpujado = false, panelAmplio = false;
let editorPanel = null, editorPagina = null;
let arrastreCard = null, crDrag = null;
const K_ARBOL = 'curoAgendaArbol', K_TEMA = 'curoAgendaTema';
let arbolAbierto = new Set();
try { arbolAbierto = new Set(JSON.parse(localStorage.getItem(K_ARBOL) || '[]')); } catch (e) {}
window.curoEditando = () => ruta.name === 'pagina' || !!panelId;

// ---------- Rutas (cada sección tiene su dirección, como en Notion) ----------
function leerRuta() {
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/');
  if (a === 'tarea' && b) { if (!montado) ruta = { name: 'tareas' }; return { tarea: b }; }
  if (a === 'calendario') { vista.tipo = 'calendario'; guardarVista(); history.replaceState(null, '', '#/tareas'); ruta = { name: 'tareas' }; return {}; }
  if (a === 'pagina' && b) { ruta = { name: 'pagina', id: b }; return {}; }
  ruta = { name: ['tareas', 'ideas', 'bandeja', 'plantillas', 'papelera', 'inicio'].includes(a) ? a : 'inicio' };
  return {};
}
function alCambiarRuta() {
  const r = leerRuta();
  if (r.tarea) { if (String(panelId) !== String(r.tarea)) abrirTarea(r.tarea, { sinHistorial: true }); }
  else if (panelId) cerrarPanel(true);
  render(true);
  $('#side').classList.remove('open');
  $('#sideVelo').classList.remove('show');
  if (ruta.name !== 'pagina') window.scrollTo(0, 0);
}
function ir(hash) { if (location.hash === hash) alCambiarRuta(); else location.hash = hash; }
window.addEventListener('hashchange', alCambiarRuta);

// ---------- Dibujar todo ----------
function render(forzar) {
  renderLateral();
  renderPrincipal(forzar);
  actualizarAlertas();
  if (window.renderSocialAgendaCard) renderSocialAgendaCard();
}
let _rp = null;
function renderPronto() { clearTimeout(_rp); _rp = setTimeout(() => render(), 300); }

function renderLateral() {
  const ts = tareas();
  const abiertas = ts.filter(t => !t.backlog && t.status !== 'done');
  $('#nTareas').textContent = abiertas.length || '';
  $('#nIdeas').textContent = ts.filter(t => t.backlog).length || '';
  $('#nPapelera').textContent = enPapelera().length || '';
  $('#nBandeja').textContent = inboxFiles.length || '';
  $$('.nav [data-ruta]').forEach(a => a.classList.toggle('active', a.dataset.ruta === ruta.name && !(ruta.name === 'tareas' && vista.proyecto !== 'all')));
  // Favoritos
  const favs = tasks.filter(t => t.favorite && vivo(t) && tipo(t) !== 'config');
  $('#secFavoritos').hidden = !favs.length;
  $('#listaFavoritos').innerHTML = favs.map(t => '<a class="side-item" href="' + (tipo(t) === 'page' ? '#/pagina/' + t.id : '#/tarea/' + t.id) + '"><span class="side-ico">' + esc(t.icon || (tipo(t) === 'page' ? '📄' : '☑')) + '</span><span class="side-txt">' + esc(t.title || 'Sin título') + '</span></a>').join('');
  // Páginas en árbol
  const arbol = (padre, nivel) => paginas().filter(p => String(p.parentId || '') === String(padre || ''))
    .sort((a, b) => ordenDe(a) - ordenDe(b)).map(p => {
      const hijos = paginas().some(h => String(h.parentId) === String(p.id)), abierto = arbolAbierto.has(String(p.id));
      return '<div class="side-item tree' + (ruta.name === 'pagina' && String(ruta.id) === String(p.id) ? ' active' : '') + '" style="--nivel:' + nivel + '">' +
        '<button type="button" class="tree-tog" data-tog-arbol="' + p.id + '" aria-label="Abrir o cerrar"' + (hijos ? '' : ' style="visibility:hidden"') + '>' + (abierto ? '▾' : '▸') + '</button>' +
        '<a href="#/pagina/' + p.id + '"><span class="side-ico">' + esc(p.icon || '📄') + '</span><span class="side-txt">' + esc(p.title || 'Sin título') + '</span></a>' +
        '<button type="button" class="tree-add" data-subpagina="' + p.id + '" title="Añadir una página adentro">+</button></div>' +
        (hijos && abierto ? arbol(p.id, nivel + 1) : '');
    }).join('');
  $('#arbolPaginas').innerHTML = arbol('', 0) || '<button type="button" class="side-vacio" data-nueva-pagina>＋ Creá tu primera página</button>';
  // Proyectos
  $('#listaProyectos').innerHTML = proyectos().map(p => {
    const n = abiertas.filter(t => (t.project || 'General') === p.name).length;
    return '<div class="side-item' + (ruta.name === 'tareas' && vista.proyecto === p.name ? ' active' : '') + '"><a href="#/tareas" data-proyecto="' + esc(p.name) + '"><i class="dot" style="background:' + p.color + '"></i><span class="side-txt">' + esc(p.name) + '</span><span class="n">' + (n || '') + '</span></a>' +
      '<button type="button" class="tree-add" data-proy-menu="' + esc(p.name) + '" title="Opciones del proyecto">⋯</button></div>';
  }).join('');
}

function migas(partes) { $('#crumb').innerHTML = partes.map((p, i) => i < partes.length - 1 && p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : '<span>' + esc(p[0]) + '</span>').join('<span class="sep">/</span>'); }

function renderPrincipal(forzar) {
  const cont = $('#principal');
  const clave = ruta.name + '/' + (ruta.id || '');
  const activo = document.activeElement;
  const editando = activo && cont.contains(activo) && activo.matches('input:not([type=checkbox]),textarea,select,[contenteditable="true"]');
  if (ruta.name === 'pagina' && montado === clave && forzar !== 'pagina') { metaPagina(); return; }
  if (!forzar && editando && montado === clave) { renderPendiente = true; return; }
  renderPendiente = false;
  if (ruta.name !== 'pagina' && editorPagina) { editorPagina.destruir(); editorPagina = null; }
  const cambio = montado !== clave;
  montado = clave;
  if (ruta.name === 'tareas' || ruta.name === 'ideas') return renderBase(cont, cambio || forzar === 'cabecera');
  if (ruta.name === 'pagina') return renderPagina(cont);
  if (ruta.name === 'bandeja') return renderBandeja(cont, cambio);
  if (ruta.name === 'plantillas') return renderPlantillas(cont);
  if (ruta.name === 'papelera') return renderPapelera(cont);
  return renderInicio(cont);
}
document.addEventListener('focusout', () => setTimeout(() => { if (renderPendiente && !$('#principal').contains(document.activeElement)) renderPrincipal(); }, 50));

// ---------- Inicio ----------
function filaTarea(t) {
  return '<div class="fila-tarea' + (t.status === 'done' ? ' hecha' : '') + '"><input type="checkbox" class="check" data-check="' + t.id + '"' + (t.status === 'done' ? ' checked' : '') + ' aria-label="Completada">' +
    '<button type="button" class="link-tarea" data-abrir="' + t.id + '">' + iconoDe(t) + esc(t.title || 'Sin título') + '</button><span class="chips">' + chipFecha(t) + chipPrioridad(t) + '<i class="punto" title="' + esc(t.project || 'General') + '" style="background:' + colorProyecto(t.project) + '"></i></span></div>';
}
function renderInicio(cont) {
  migas([['CURO Agenda', '#/inicio'], ['Inicio']]);
  const hoy = today(), h = new Date().getHours();
  const ts = tareas().filter(t => !t.backlog), abiertas = ts.filter(t => t.status !== 'done');
  const paraHoy = abiertas.filter(t => t.due && t.due <= hoy).sort(comparador('due'));
  const prox = abiertas.filter(t => t.due && t.due > hoy && t.due <= sumarDias(hoy, 7)).sort(comparador('due'));
  const urg = abiertas.filter(t => t.priority === 'urgent' && !(t.due && t.due <= hoy));
  const recientes = tasks.filter(t => vivo(t) && ['task', 'page'].includes(tipo(t))).sort((a, b) => editado(b) - editado(a)).slice(0, 8);
  const hechasSemana = ts.filter(t => t.status === 'done' && editado(t) >= new Date(lunesDe(hoy) + 'T00:00:00').getTime()).length;
  cont.innerHTML = '<section class="hero"><div><h1>' + (h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches') + ' 👋</h1><p class="muted">' + esc(dateLabel(hoy)) + ' · Todo lo que tenés entre manos, en un solo lugar.</p></div>' +
    '<div class="hero-acciones"><button type="button" class="secondary" data-nueva-pagina>📄 Nueva página</button><button type="button" class="primary" data-nueva-tarea>＋ Nueva tarea</button></div></section>' +
    '<section class="stats"><a class="stat" href="#/tareas" data-filtro-ir="all">Tareas abiertas<strong>' + abiertas.length + '</strong><small>Por terminar</small></a>' +
    '<a class="stat" href="#/tareas" data-filtro-ir="today">Hoy o vencidas<strong class="' + (paraHoy.length ? 'rojo' : '') + '">' + paraHoy.length + '</strong><small>Para resolver hoy</small></a>' +
    '<a class="stat" href="#/tareas" data-filtro-ir="urgent">Urgentes<strong class="rojo">' + abiertas.filter(t => t.priority === 'urgent').length + '</strong><small>Atención prioritaria</small></a>' +
    '<a class="stat" href="#/tareas" data-filtro-ir="done">Completadas esta semana<strong class="verde">' + hechasSemana + '</strong><small>¡Buen avance!</small></a></section>' +
    '<div class="inicio-grid"><section class="caja"><h2>📌 Para hoy</h2>' + (paraHoy.length ? paraHoy.map(filaTarea).join('') : '<div class="vacio chico">Nada vence hoy. ¡Bien! 🎉</div>') +
    (urg.length ? '<h3 class="sub">⚡ Urgentes sin fecha de hoy</h3>' + urg.slice(0, 6).map(filaTarea).join('') : '') + '</section>' +
    '<section class="caja"><h2>🗓 Próximos 7 días</h2>' + (prox.length ? prox.map(filaTarea).join('') : '<div class="vacio chico">No hay vencimientos esta semana.</div>') + '</section></div>' +
    '<div id="socialHost"></div>' +
    '<section class="caja"><h2>🕘 Editado recientemente</h2><div class="recientes">' + recientes.map(t => '<a class="reciente" href="' + (tipo(t) === 'page' ? '#/pagina/' + t.id : '#/tarea/' + t.id) + '"><span class="reciente-ico">' + esc(t.icon || (tipo(t) === 'page' ? '📄' : '☑')) + '</span><b>' + esc(t.title || 'Sin título') + '</b><small>' + esc(haceCuanto(editado(t))) + '</small></a>').join('') + '</div></section>';
}

// ---------- Base de tareas ----------
function renderBase(cont, cabecera) {
  const ideas = ruta.name === 'ideas';
  migas([['CURO Agenda', '#/inicio'], [ideas ? 'Ideas' : 'Tareas', ideas ? '#/ideas' : '#/tareas']].concat(vista.proyecto !== 'all' ? [[vista.proyecto]] : []));
  if (cabecera || !$('#vistaCuerpo')) {
    const proy = vista.proyecto !== 'all' ? proyectos().find(p => p.name === vista.proyecto) : null;
    cont.innerHTML = '<section class="db-head"><div class="db-titulo"><h1>' + (ideas ? '💡 Ideas' : proy ? '<i class="dot grande" style="background:' + proy.color + '"></i>' + esc(proy.name) : '✅ Tareas') + '</h1>' +
      '<p class="muted">' + (ideas ? 'Ideas y tareas para más adelante. No aparecen en el tablero ni generan avisos.' : 'Arrastrá tarjetas entre columnas o días. Todo se guarda solo en la nube.') + '</p></div>' +
      '<div class="db-tabs" role="tablist">' + VISTAS.map(v => '<button type="button" role="tab" class="db-tab' + (vista.tipo === v.id ? ' activo' : '') + '" data-tipo-vista="' + v.id + '">' + v.icono + ' ' + v.nombre + '</button>').join('') + '</div>' +
      '<div class="db-toolbar"><div class="filtros-rapidos">' + FILTROS_RAPIDOS.map(f => '<button type="button" class="filter' + (vista.filtro === f[0] ? ' active' : '') + '" data-filtro="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>' +
      '<div class="db-controles"><input type="search" id="buscarBase" placeholder="🔍 Buscar…" value="' + esc(busqueda) + '">' +
      '<select id="fProyecto" title="Proyecto"><option value="all">Todos los proyectos</option>' + proyectos().map(p => '<option' + (vista.proyecto === p.name ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select>' +
      '<select id="fEtiqueta" title="Etiqueta"><option value="all">Todas las etiquetas</option>' + todasEtiquetas().map(x => '<option value="' + esc(x) + '"' + (vista.etiqueta === x ? ' selected' : '') + '>#' + esc(x) + '</option>').join('') + '</select>' +
      (vista.tipo === 'tablero' ? '<label class="ctrl">Agrupar por <select id="fAgrupar">' + opciones(AGRUPAR, vista.agrupar) + '</select></label>' : '') +
      '<label class="ctrl">Ordenar <select id="fOrdenar">' + opciones(ORDENES, vista.ordenar) + '</select></label>' +
      '<label class="ctrl"><input type="checkbox" id="fOcultar"' + (vista.ocultarHechas ? ' checked' : '') + '> Ocultar completadas</label>' +
      ((vista.filtro !== 'all' || vista.proyecto !== 'all' || vista.etiqueta !== 'all' || busqueda) ? '<button type="button" class="secondary mini" id="limpiarFiltros">↺ Limpiar filtros</button>' : '') +
      '<span class="nueva-grupo"><button type="button" class="primary" data-nueva-tarea>＋ Nueva</button><button type="button" class="primary flecha" id="nuevaPlantilla" title="Crear desde una plantilla">▾</button></span></div></div></section>' +
      '<section class="db-cuerpo" id="vistaCuerpo"></section>';
  }
  const lista = tareasFiltradas(ideas);
  $('#vistaCuerpo').innerHTML = htmlVista(lista);
  $('#vistaCuerpo').dataset.tipo = vista.tipo;
}
function setVista(cambios, cabecera = true) { Object.assign(vista, cambios); guardarVista(); render(cabecera ? 'cabecera' : true); }

// ---------- Páginas ----------
function nuevaPagina(padre, plantilla) {
  const p = { id: nuevoId(), kind: 'page', title: '', icon: '', content: [], createdAt: Date.now(), updatedAt: Date.now() };
  if (padre) { p.parentId = Number(padre); arbolAbierto.add(String(padre)); localStorage.setItem(K_ARBOL, JSON.stringify([...arbolAbierto])); }
  if (plantilla) { p.title = plantilla.title; p.icon = plantilla.icon || ''; guardarBloques(p, contenidoPlantilla(plantilla)); }
  p.order = Math.min(0, ...paginas().map(ordenDe)) - 1;
  tasks.unshift(p);
  persist();
  return p;
}
function rutaDePagina(p) { const r = []; let x = p, n = 0; while (x && x.parentId && n++ < 20) { x = porId(x.parentId); if (x && vivo(x)) r.unshift(x); } return r; }
function renderPagina(cont) {
  const p = porId(ruta.id);
  if (!p || tipo(p) !== 'page') {
    migas([['CURO Agenda', '#/inicio'], ['Página']]);
    cont.innerHTML = '<div class="vacio grande">' + (p && p.deletedAt ? '🗑 Esta página está en la papelera. <button type="button" class="secondary" data-restaurar="' + p.id + '">Restaurar</button>' : 'No encontré esta página. Puede que todavía se esté cargando.') + '</div>';
    montado = '';
    return;
  }
  const padres = rutaDePagina(p);
  migas([['CURO Agenda', '#/inicio']].concat(padres.map(x => [x.title || 'Sin título', '#/pagina/' + x.id]), [[p.title || 'Sin título']]));
  cont.innerHTML = '<article class="pagina' + (p.fullWidth ? ' ancha' : '') + '"><div class="pg-icono-fila"><button type="button" class="pg-icono' + (p.icon ? '' : ' vacio-ico') + '" data-elegir-icono="' + p.id + '">' + (p.icon ? esc(p.icon) : '☺ Añadir icono') + '</button></div>' +
    '<textarea class="pg-titulo" id="pgTitulo" rows="1" placeholder="Sin título" maxlength="200">' + esc(p.title) + '</textarea>' +
    '<div class="pg-meta"><span id="pgEditado"></span><span class="pg-meta-acc"><button type="button" class="icon-btn" data-favorito="' + p.id + '" title="Favorito">' + (p.favorite ? '★' : '☆') + '</button><button type="button" class="icon-btn" data-menu-pagina="' + p.id + '" title="Más opciones">⋯</button></span></div>' +
    '<div id="pgEditor"></div><div class="pg-hijas" id="pgHijas"></div></article>';
  const ta = $('#pgTitulo');
  autoAltura(ta);
  ta.oninput = () => { const x = porId(p.id); if (!x) return; x.title = ta.value; tocar(x); autoAltura(ta); guardarPronto(); clearTimeout(ta._t); ta._t = setTimeout(() => { renderLateral(); migas([['CURO Agenda', '#/inicio']].concat(rutaDePagina(x).map(y => [y.title || 'Sin título', '#/pagina/' + y.id]), [[x.title || 'Sin título']])); }, 400); };
  ta.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); editorPagina && editorPagina.enfocarPrimero(); } };
  if (editorPagina) editorPagina.destruir();
  editorPagina = crearEditor($('#pgEditor'), bloquesDe(p), opcionesEditor(p.id));
  metaPagina();
  if (!p.title && !(p.content || []).length) setTimeout(() => ta.focus(), 30);
}
function metaPagina() {
  const p = porId(ruta.id);
  if (!p || !$('#pgEditado')) return;
  $('#pgEditado').textContent = 'Editado ' + haceCuanto(editado(p));
  const hijas = paginas().filter(h => String(h.parentId) === String(p.id));
  $('#pgHijas').innerHTML = (hijas.length ? '<div class="menu-titulo">Páginas adentro</div>' + hijas.map(h => '<a class="pg-hija" href="#/pagina/' + h.id + '">' + esc(h.icon || '📄') + ' ' + esc(h.title || 'Sin título') + '</a>').join('') : '') +
    '<button type="button" class="link-sutil" data-subpagina="' + p.id + '">＋ Añadir una página adentro</button>';
}
function opcionesEditor(id) {
  return {
    onChange: bloques => { const x = porId(id); if (!x) return; guardarBloques(x, bloques); tocar(x); guardarPronto(); renderPronto(); },
    tituloPagina: pid => { const x = porId(pid); return x && vivo(x) ? x : null; },
    crearSubpagina: () => { const x = porId(id); return nuevaPagina(tipo(x) === 'page' ? id : null); },
    abrirPagina: pid => { if (panelId) cerrarPanel(); ir('#/pagina/' + pid); }
  };
}
function autoAltura(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }

// ---------- Bandeja de archivos ----------
const ACEPTA = '.jpg,.jpeg,.png,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/jpeg,image/png,application/pdf';
const FORMATO_OK = /\.(jpe?g|png|pdf|docx?|pptx?|xlsx?|txt)$/i;
function renderBandeja(cont) {
  migas([['CURO Agenda', '#/inicio'], ['Bandeja de archivos']]);
  cont.innerHTML = '<section class="db-head"><h1>📥 Bandeja de archivos</h1><p class="muted">Soltá aquí documentos con cambios o mejoras, sin tener que crear primero una tarea. Después convertí cada uno en tarea.</p></section>' +
    '<section class="caja"><div class="dropzone" id="globalDrop" tabindex="0" role="button" aria-label="Zona para soltar archivos"><div style="font-size:26px">☁️</div><strong>Soltá tus archivos aquí</strong><p>o tocá para elegirlos · PDF, Word, PowerPoint, Excel, JPG y PNG · máximo 5 MB por archivo</p></div>' +
    '<div class="inboxlist" id="inboxList"></div><div class="hint">Los archivos se guardan en tu nube de CURO y los ves desde cualquier dispositivo.</div></section>';
  renderInbox();
}
function persistInbox() { try { localStorage.setItem('curoAgendaInboxV1', JSON.stringify(inboxFiles)); renderInbox(); return true; } catch (e) { toast('No hay espacio suficiente en el navegador. Probá con un archivo más pequeño.'); return false; } }
function renderInbox() {
  const n = $('#nBandeja');
  if (n) n.textContent = inboxFiles.length || '';
  const list = $('#inboxList');
  if (!list) return;
  list.innerHTML = inboxFiles.length ? inboxFiles.map((f, i) => '<div class="inboxitem"><span style="font-size:22px">📎</span><div class="inboxname">' + esc(f.name) + '<small>' + (f.size ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : 'Enlace o archivo') + '</small></div>' +
    '<button class="secondary mini" type="button" data-inbox-open="' + i + '">Abrir</button><button class="primary mini" type="button" data-inbox-task="' + i + '">Crear tarea</button><button class="del mini" type="button" data-inbox-remove="' + i + '">Quitar</button></div>').join('')
    : '<div class="vacio chico">Todavía no hay archivos.</div>';
}
function leerArchivo(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
async function receiveInboxFiles(fileList) {
  for (const f of [...fileList]) {
    if (!FORMATO_OK.test(f.name)) { toast('Formato no admitido: ' + f.name); continue; }
    if (f.size > 5 * 1024 * 1024) { toast(f.name + ' supera el límite de 5 MB'); continue; }
    try { inboxFiles.push({ name: f.name, data: await leerArchivo(f), size: f.size, type: f.type || 'application/octet-stream', id: Date.now() + Math.random() }); if (!persistInbox()) { inboxFiles.pop(); break; } }
    catch (err) { toast('No se pudo leer ' + f.name); }
  }
  renderLateral();
}
function abrirAdjunto(a) {
  if (a.url) { window.open(a.url, '_blank', 'noopener'); return; }
  if (a.path && !a.data) { window.curoAbrirArchivo && curoAbrirArchivo(a.path); return; }
  if (a.data) { const l = document.createElement('a'); l.href = a.data; l.download = a.name; l.click(); }
}

// ---------- Plantillas ----------
function contenidoPlantilla(p) { const c = typeof p.content === 'function' ? p.content() : bloquesDe(p); return c.map(b => ({ ...clonar(b), id: uid(), ...(b.type === 'todo' ? { checked: false } : {}) })); }
function todasPlantillas() { return [...PLANTILLAS_BASE, ...plantillasUsuario()]; }
function usarPlantilla(p) {
  if ((p.templateFor || 'task') === 'page') { const n = nuevaPagina(null, p); ir('#/pagina/' + n.id); return; }
  const t = nuevaTarea({ title: p.id && String(p.id).startsWith('base-') ? '' : (p.title || ''), icon: p.icon || '', project: p.project || 'General', priority: p.priority || 'medium', stage: p.stage || 'plan', tags: clonar(p.tags || []), repeat: p.repeat || '' }, true);
  guardarBloques(t, contenidoPlantilla(p));
  persist();
  abrirTarea(t.id, { nueva: true });
}
function menuPlantillas(ancla) {
  mostrarMenu(ancla, [{ titulo: 'Crear tarea desde plantilla' }, ...todasPlantillas().filter(p => (p.templateFor || 'task') === 'task').map(p => ({ icono: p.icon || '🧩', label: p.title || 'Sin título', fn: () => usarPlantilla(p) })),
    { titulo: 'Crear página desde plantilla' }, ...todasPlantillas().filter(p => p.templateFor === 'page').map(p => ({ icono: p.icon || '📄', label: p.title || 'Sin título', fn: () => usarPlantilla(p) })),
    { sep: true }, { icono: '⚙', label: 'Ver y editar plantillas', fn: () => ir('#/plantillas') }]);
}
function guardarComoPlantilla(t) {
  const n = { id: nuevoId(), kind: 'template', templateFor: tipo(t) === 'page' ? 'page' : 'task', title: t.title || 'Plantilla', icon: t.icon || '', project: t.project, priority: t.priority, stage: 'plan', tags: clonar(t.tags || []), repeat: t.repeat || '', createdAt: Date.now(), updatedAt: Date.now() };
  guardarBloques(n, contenidoPlantilla(t));
  tasks.push(n);
  persist();
  toast('Guardada como plantilla «' + n.title + '»', { label: 'Ver plantillas', fn: () => ir('#/plantillas') });
}
function renderPlantillas(cont) {
  migas([['CURO Agenda', '#/inicio'], ['Plantillas']]);
  const tarjetaP = (p, propia) => '<div class="pl-card"><div class="pl-ico">' + esc(p.icon || '🧩') + '</div><div class="pl-info"><b>' + esc(p.title || 'Sin título') + '</b><small>' + (p.templateFor === 'page' ? 'Página' : 'Tarea') + (p.project ? ' · ' + esc(p.project) : '') + (propia ? ' · creada por vos' : ' · incluida') + '</small></div>' +
    '<div class="pl-acc"><button type="button" class="primary mini" data-usar-plantilla="' + p.id + '">Usar</button>' + (propia ? '<button type="button" class="secondary mini" data-abrir="' + p.id + '">Editar</button><button type="button" class="del mini" data-papelera="' + p.id + '">Borrar</button>' : '') + '</div></div>';
  const propias = plantillasUsuario();
  cont.innerHTML = '<section class="db-head"><h1>🧩 Plantillas</h1><p class="muted">Tareas y páginas listas para reutilizar, con su lista de pasos. Para crear una propia: abrí cualquier tarea o página → menú ⋯ → «Guardar como plantilla».</p></section>' +
    '<section class="caja"><h2>Tus plantillas</h2>' + (propias.length ? propias.map(p => tarjetaP(p, true)).join('') : '<div class="vacio chico">Todavía no guardaste ninguna.</div>') + '</section>' +
    '<section class="caja"><h2>Incluidas</h2>' + PLANTILLAS_BASE.map(p => tarjetaP(p, false)).join('') + '</section>';
}

// ---------- Papelera ----------
function renderPapelera(cont) {
  migas([['CURO Agenda', '#/inicio'], ['Papelera']]);
  const lista = enPapelera().sort((a, b) => b.deletedAt - a.deletedAt);
  cont.innerHTML = '<section class="db-head"><h1>🗑 Papelera</h1><p class="muted">Lo que borrás queda aquí 30 días por si te arrepentís. Después se elimina solo.</p>' +
    (lista.length ? '<button type="button" class="del" id="vaciarPapelera">Vaciar papelera</button>' : '') + '</section><section class="caja">' +
    (lista.length ? lista.map(t => '<div class="fila-tarea"><span>' + esc(t.icon || (tipo(t) === 'page' ? '📄' : tipo(t) === 'template' ? '🧩' : '☑')) + '</span><span class="link-tarea">' + esc(t.title || 'Sin título') + ' <small class="muted">· ' + (tipo(t) === 'page' ? 'Página' : tipo(t) === 'template' ? 'Plantilla' : 'Tarea') + ' · borrada ' + esc(haceCuanto(t.deletedAt)) + '</small></span>' +
      '<button type="button" class="secondary mini" data-restaurar="' + t.id + '">↩ Restaurar</button><button type="button" class="del mini" data-borrar-ya="' + t.id + '">Eliminar para siempre</button></div>').join('') : '<div class="vacio">La papelera está vacía.</div>') + '</section>';
}

// ---------- Crear tareas ----------
function nuevaTarea(extra = {}, sinAbrir) {
  const t = {
    id: nuevoId(), title: '', desc: '', project: vista.proyecto !== 'all' ? vista.proyecto : 'General', status: 'pending', stage: 'plan', priority: 'medium',
    due: '', attachments: [], subtasks: [], tags: [], content: [], backlog: ruta.name === 'ideas', createdAt: Date.now(), updatedAt: Date.now(), ...extra
  };
  if (t.status === 'done') t.stage = 'launch';
  t.order = Math.min(0, ...tareas().map(ordenDe)) - 1;
  tasks.unshift(t);
  if (!sinAbrir) abrirTarea(t.id, { nueva: true });
  render(true);
  return t;
}
function nuevaEnGrupo(valor) {
  const extra = {};
  if (vista.tipo === 'tablero' && valor !== '' && valor != null) extra[vista.agrupar] = valor;
  if (extra.status === 'done') extra.stage = 'launch';
  nuevaTarea(extra);
}

// ---------- Panel de tarea (se abre al costado, como en Notion) ----------
function abrirTarea(id, o = {}) {
  const t = porId(id);
  if (!t) { if (o.sinHistorial) setTimeout(() => { if (porId(id)) abrirTarea(id, o); }, 1500); return; }
  if (panelId && String(panelId) !== String(id)) cerrarPanel(true);
  panelId = t.id;
  panelNueva = !!o.nueva;
  if (!o.sinHistorial && location.hash !== '#/tarea/' + t.id) { panelEmpujado = true; location.hash = '#/tarea/' + t.id; }
  pintarPanel();
  $('#back').classList.add('show');
  document.body.classList.add('panel-abierto');
  if ($('#panelTitulo')) autoAltura($('#panelTitulo'));
  setTimeout(() => { if (!t.title) $('#panelTitulo') && $('#panelTitulo').focus(); }, 60);
}
function pintarPanel() {
  const t = porId(panelId);
  if (!t) return;
  const pl = tipo(t) === 'template';
  const panel = $('#panel');
  panel.classList.toggle('amplio', panelAmplio);
  panel.innerHTML = '<div class="panel-top"><button type="button" class="icon-btn" id="panelCerrar" title="Cerrar (Esc)">✕</button><button type="button" class="icon-btn" id="panelAmpliar" title="' + (panelAmplio ? 'Achicar' : 'Pantalla completa') + '">' + (panelAmplio ? '⇥' : '⤢') + '</button>' +
    '<span class="panel-estado muted chico">' + (pl ? '🧩 Plantilla' : (t.backlog ? '💡 En Ideas' : '')) + '</span><span class="grow"></span>' +
    '<button type="button" class="icon-btn" data-favorito="' + t.id + '" title="Favorito">' + (t.favorite ? '★' : '☆') + '</button><button type="button" class="icon-btn" id="panelMenu" title="Más opciones">⋯</button></div>' +
    '<div class="panel-body"><button type="button" class="pg-icono' + (t.icon ? '' : ' vacio-ico') + '" data-elegir-icono="' + t.id + '">' + (t.icon ? esc(t.icon) : '☺ Añadir icono') + '</button>' +
    '<div class="panel-titulo-fila"><input type="checkbox" class="check grande" data-check="' + t.id + '"' + (t.status === 'done' ? ' checked' : '') + (pl ? ' hidden' : '') + ' aria-label="Completada"><textarea id="panelTitulo" class="pg-titulo" rows="1" maxlength="140" placeholder="' + (pl ? 'Nombre de la plantilla' : 'Nombre de la tarea') + '">' + esc(t.title) + '</textarea></div>' +
    '<div class="props" id="panelProps"></div>' +
    '<details class="adjuntos" id="panelAdjuntos"' + ((t.attachments || []).length ? ' open' : '') + '><summary>📎 Archivos adjuntos <span class="muted">(' + (t.attachments || []).length + ')</span></summary><div id="adjCuerpo"></div></details>' +
    '<div class="panel-sep"></div><div id="panelEditor"></div>' +
    '<div class="panel-pie muted chico">Creada ' + esc(haceCuanto(creado(t)) || '—') + ' · Editada <span id="panelEditada">' + esc(haceCuanto(editado(t))) + '</span> · Se guarda sola ☁️</div></div>';
  const ta = $('#panelTitulo');
  autoAltura(ta);
  ta.oninput = () => { const x = porId(panelId); if (!x) return; x.title = ta.value.replace(/\n/g, ' '); tocar(x); autoAltura(ta); guardarPronto(); renderPronto(); };
  ta.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); editorPanel && editorPanel.enfocarPrimero(); } };
  pintarPropiedades();
  pintarAdjuntos();
  if (editorPanel) editorPanel.destruir();
  editorPanel = crearEditor($('#panelEditor'), bloquesDe(t), {
    onChange: bloques => { const x = porId(panelId); if (!x) return; guardarBloques(x, bloques); tocar(x); guardarPronto(); renderPronto(); const ed = $('#panelEditada'); if (ed) ed.textContent = 'hace un momento'; },
    crearSubpagina: null
  });
}
function filaProp(icono, nombre, control) { return '<div class="prop"><div class="prop-nombre"><span>' + icono + '</span>' + nombre + '</div><div class="prop-valor">' + control + '</div></div>'; }
function pintarPropiedades() {
  const t = porId(panelId);
  if (!t || !$('#panelProps')) return;
  const pl = tipo(t) === 'template';
  const sel = (campo, lista, valor) => '<select data-prop="' + campo + '">' + opciones(lista, valor) + '</select>';
  let h = '';
  if (!pl) h += filaProp('◐', 'Estado', sel('status', ESTADOS, t.status || 'pending'));
  h += filaProp('▤', 'Etapa', sel('stage', stages, t.stage || 'plan'));
  h += filaProp('⚑', 'Prioridad', sel('priority', PRIORIDADES, t.priority || 'medium'));
  h += filaProp('▣', 'Proyecto', '<select data-prop="project">' + opciones(proyectos().map(p => ({ id: p.name, name: p.name })), t.project || 'General') + '<option value="__nuevo">＋ Nuevo proyecto…</option></select>');
  h += filaProp('#', 'Etiquetas', '<div class="tags-edit">' + (t.tags || []).map(x => '<span class="chip tag" style="--c:' + colorDe(x) + '">#' + esc(x) + '<button type="button" data-quitar-tag="' + esc(x) + '" aria-label="Quitar">×</button></span>').join('') +
    '<input data-nueva-tag list="listaEtiquetas" placeholder="Añadir…" maxlength="30"><datalist id="listaEtiquetas">' + todasEtiquetas().filter(x => !(t.tags || []).includes(x)).map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div>');
  if (!pl) {
    h += filaProp('▷', 'Inicio', '<input type="date" data-prop="start" value="' + esc(t.start || '') + '">');
    h += filaProp('📅', 'Fecha límite', '<input type="date" data-prop="due" value="' + esc(t.due || '') + '"><input type="time" data-prop="time" value="' + esc(t.time || '') + '" title="Hora (opcional)">' + (t.due ? '<span class="chip fecha ' + dueState(t) + '">' + esc(fechaCorta(t.due)) + '</span>' : ''));
  }
  h += filaProp('↻', 'Repetir', sel('repeat', REPETIR, t.repeat || '') + (t.repeat && !pl ? '<span class="muted chico">Al completarla se crea la siguiente</span>' : ''));
  if (!pl) {
    h += filaProp('💡', 'Ideas', '<label class="ctrl"><input type="checkbox" data-prop="backlog"' + (t.backlog ? ' checked' : '') + '> Guardar en Ideas (fuera del tablero y sin avisos)</label>');
    h += '<details class="mas-props"' + (t.automationRunAt ? ' open' : '') + '><summary>Más propiedades</summary>' + filaProp('⏰', 'Ejecutar automatización', '<input type="datetime-local" step="60" data-prop="automationRunAt" value="' + esc(t.automationRunAt || '') + '">') + '</details>';
  }
  $('#panelProps').innerHTML = h;
}
function pintarAdjuntos() {
  const t = porId(panelId);
  const c = $('#adjCuerpo');
  if (!t || !c) return;
  const lista = t.attachments || [];
  c.innerHTML = '<div class="attachlist">' + lista.map((f, i) => '<div class="attachrow"><span>📎 ' + esc(f.name) + '</span><button type="button" class="secondary mini" data-adj-abrir="' + i + '">Abrir</button><button type="button" class="del mini" data-adj-quitar="' + i + '">Quitar</button></div>').join('') + '</div>' +
    '<div class="attachbox" id="adjDrop"><div class="attachbuttons"><button class="secondary mini" type="button" data-adj-pc>↑ Desde mi computadora</button><button class="secondary mini" type="button" data-adj-drive>Google Drive ↗</button></div>' +
    '<div class="hint">También podés soltar archivos aquí. Máximo 5 MB cada uno. Para Drive: copiá el enlace para compartir y pegalo.</div>' +
    '<div id="driveEntry" hidden><input id="driveUrl" type="url" placeholder="Enlace compartido de Google Drive"><input id="driveName" placeholder="Nombre (opcional)"><button type="button" class="primary mini" data-adj-drive-ok>Añadir enlace</button></div></div>';
  const s = $('#panelAdjuntos summary .muted');
  if (s) s.textContent = '(' + lista.length + ')';
}
async function adjuntarArchivos(files) {
  const t = porId(panelId);
  if (!t) return;
  t.attachments = t.attachments || [];
  for (const f of [...files]) {
    if (!FORMATO_OK.test(f.name)) { toast('Formato no admitido: ' + f.name); continue; }
    if (f.size > 5 * 1024 * 1024) { toast(f.name + ' supera el límite de 5 MB'); continue; }
    try { t.attachments.push({ name: f.name, data: await leerArchivo(f), size: f.size }); } catch (e) { toast('No se pudo leer ' + f.name); }
  }
  tocar(t); persist(); pintarAdjuntos(); render();
}
function cerrarPanel(silencioso) {
  const t = porId(panelId);
  if (t && panelNueva && !t.title.trim() && !(t.desc || '').trim() && !(t.attachments || []).length && !(t.content || []).some(b => textoPlano(b.text).trim())) eliminarDefinitivo([t]);
  if (editorPanel) { editorPanel.destruir(); editorPanel = null; }
  panelId = null; panelNueva = false;
  $('#back').classList.remove('show');
  document.body.classList.remove('panel-abierto');
  persist();
  if (!silencioso && location.hash.startsWith('#/tarea/')) {
    if (panelEmpujado) { panelEmpujado = false; history.back(); return; }
    history.replaceState(null, '', '#/' + (ruta.name === 'pagina' ? 'pagina/' + ruta.id : ruta.name));
  }
  panelEmpujado = false;
  render(true);
}
function duplicar(t) {
  const n = clonar(t);
  n.id = nuevoId(); n.title = (t.title || 'Sin título') + ' (copia)'; n.createdAt = n.updatedAt = Date.now();
  n.content = bloquesDe(t).map(b => ({ ...b, id: uid() }));
  delete n.favorite; delete n.repeatSpawned;
  if (tipo(t) !== 'page') n.order = ordenDe(t) - 0.5;
  tasks.unshift(n);
  persist();
  return n;
}
function copiarEnlace(hash) {
  const url = location.origin + location.pathname + hash;
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Enlace copiado'), () => prompt('Copiá este enlace:', url));
}
function menuElemento(ancla, t) {
  const esPag = tipo(t) === 'page';
  const items = [
    { icono: '⧉', label: 'Duplicar', fn: () => { const n = duplicar(t); if (esPag) ir('#/pagina/' + n.id); else abrirTarea(n.id); render(true); } },
    { icono: '🔗', label: 'Copiar enlace', fn: () => copiarEnlace(esPag ? '#/pagina/' + t.id : '#/tarea/' + t.id) }
  ];
  if (tipo(t) !== 'template') items.push({ icono: '🧩', label: 'Guardar como plantilla', fn: () => guardarComoPlantilla(t) });
  if (esPag) items.push({ icono: '↔', label: t.fullWidth ? 'Ancho normal' : 'Ancho completo', fn: () => { t.fullWidth = !t.fullWidth; tocar(t); persist(); render('pagina'); } });
  if (tipo(t) === 'task') items.push({ icono: '📄', label: 'Convertir en página', fn: () => { if (!confirm('¿Convertir esta tarea en una página de notas? Deja de aparecer en el tablero y el calendario.')) return; t.kind = 'page'; t.content = bloquesDe(t); delete t.due; delete t.start; tocar(t); persist(); cerrarPanel(true); ir('#/pagina/' + t.id); } });
  items.push({ sep: true }, { icono: '🗑', label: 'Mover a la papelera', peligro: true, fn: () => { if (esPag) { moverAPapelera(t); ir('#/inicio'); } else { cerrarPanel(true); moverAPapelera(t); } } });
  mostrarMenu(ancla, items);
}
function elegirIcono(ancla, t) {
  mostrarMenu(ancla, [{ html: '<div class="emoji-grid">' + EMOJIS.map(e => '<button type="button" data-emoji-elegido="' + e + '">' + e + '</button>').join('') + '</div><button type="button" class="menu-item" data-emoji-elegido="">Quitar icono</button>',
    alMontar: d => d.onclick = e => { const b = e.target.closest('[data-emoji-elegido]'); if (!b) return; t.icon = b.dataset.emojiElegido; tocar(t); persist(); cerrarMenu(); if (String(panelId) === String(t.id)) { const x = $('#panel .pg-icono'); x.textContent = t.icon || '☺ Añadir icono'; x.classList.toggle('vacio-ico', !t.icon); } if (ruta.name === 'pagina') render('pagina'); else render(true); } }], { clase: 'menu-emoji' });
}

// ---------- Buscador rápido (Ctrl+K) ----------
let paletaSel = 0, paletaItems = [];
function abrirPaleta() { $('#paletaBack').classList.add('show'); const i = $('#paletaInput'); i.value = ''; paletaSel = 0; pintarPaleta(); i.focus(); }
function cerrarPaleta() { $('#paletaBack').classList.remove('show'); }
function pintarPaleta() {
  const q = sinAcentos($('#paletaInput').value.trim());
  const acciones = [
    { icono: '＋', label: 'Nueva tarea', fn: () => nuevaTarea() },
    { icono: '📄', label: 'Nueva página', fn: () => { const p = nuevaPagina(); ir('#/pagina/' + p.id); } },
    { icono: '🏠', label: 'Ir a Inicio', fn: () => ir('#/inicio') },
    { icono: '✅', label: 'Ir a Tareas', fn: () => ir('#/tareas') },
    { icono: '📅', label: 'Ir al Calendario', fn: () => { vista.tipo = 'calendario'; guardarVista(); ir('#/tareas'); render('cabecera'); } },
    { icono: '▬', label: 'Ir al Cronograma', fn: () => { vista.tipo = 'cronograma'; guardarVista(); ir('#/tareas'); render('cabecera'); } },
    { icono: '💡', label: 'Ir a Ideas', fn: () => ir('#/ideas') },
    { icono: '📥', label: 'Ir a la Bandeja de archivos', fn: () => ir('#/bandeja') },
    { icono: '🧩', label: 'Ir a Plantillas', fn: () => ir('#/plantillas') },
    { icono: '🗑', label: 'Ir a la Papelera', fn: () => ir('#/papelera') },
    { icono: '🌓', label: 'Cambiar modo claro / oscuro', fn: cambiarTema }
  ].filter(a => !q || sinAcentos(a.label).includes(q));
  const items = tasks.filter(t => vivo(t) && ['task', 'page'].includes(tipo(t)));
  let encontrados;
  if (!q) encontrados = items.sort((a, b) => editado(b) - editado(a)).slice(0, 7);
  else {
    const porTitulo = items.filter(t => sinAcentos(t.title).includes(q));
    const porTexto = items.filter(t => !porTitulo.includes(t) && textoBusqueda(t).includes(q));
    encontrados = [...porTitulo, ...porTexto].slice(0, 30);
  }
  paletaItems = [
    ...encontrados.map(t => ({ icono: t.icon || (tipo(t) === 'page' ? '📄' : t.status === 'done' ? '✓' : '☐'), label: t.title || 'Sin título', sub: tipo(t) === 'page' ? 'Página' : (t.project || 'General') + (t.due ? ' · ' + fechaCorta(t.due) : ''), fn: () => tipo(t) === 'page' ? ir('#/pagina/' + t.id) : abrirTarea(t.id) })),
    ...acciones.map(a => ({ ...a, sub: 'Acción' }))
  ];
  paletaSel = Math.min(paletaSel, Math.max(0, paletaItems.length - 1));
  $('#paletaLista').innerHTML = (q ? '' : '<div class="menu-titulo">Recientes</div>') + paletaItems.map((it, k) => (k === encontrados.length ? '<div class="menu-titulo">Acciones</div>' : '') +
    '<button type="button" class="paleta-item' + (k === paletaSel ? ' activo' : '') + '" data-k="' + k + '"><span class="menu-ico">' + esc(it.icono) + '</span><span class="grow">' + esc(it.label) + '</span><small class="muted">' + esc(it.sub) + '</small></button>').join('') +
    (q && !encontrados.length ? '<div class="vacio chico">No encontré nada con «' + esc($('#paletaInput').value) + '».</div>' : '');
  const a = $('#paletaLista .activo');
  if (a) a.scrollIntoView({ block: 'nearest' });
}
function elegirPaleta(k) { const it = paletaItems[k]; if (!it) return; cerrarPaleta(); it.fn(); }

// ---------- Tema claro / oscuro ----------
function cambiarTema() {
  const osc = document.documentElement.dataset.tema !== 'oscuro';
  if (osc) document.documentElement.dataset.tema = 'oscuro'; else delete document.documentElement.dataset.tema;
  try { localStorage.setItem(K_TEMA, osc ? 'oscuro' : 'claro'); } catch (e) {}
}

// ---------- Vencimientos (campana) ----------
function porVencerLista() { const m = sumarDias(today(), 1); return tareas().filter(t => !t.backlog && t.status !== 'done' && t.due && t.due <= m).sort((a, b) => a.due.localeCompare(b.due)); }
function actualizarAlertas() { const n = porVencerLista().length; $('#alertCount').textContent = n; $('#alertsBtn').classList.toggle('alerta', n > 0); }
function mostrarAlertas(ancla) {
  const lista = porVencerLista(), hoy = today();
  mostrarMenu(ancla, [{ titulo: 'Vencimientos' },
    ...(lista.length ? lista.map(t => ({ icono: t.due < hoy ? '🔴' : t.due === hoy ? '🟠' : '🟡', label: (t.due < hoy ? 'Vencida · ' : t.due === hoy ? 'Hoy · ' : 'Mañana · ') + (t.title || 'Sin título'), fn: () => abrirTarea(t.id) })) : [{ html: '<div class="vacio chico">Nada vence hoy ni mañana 🎉</div>' }]),
    { sep: true }, { icono: '📲', label: 'Recibir avisos en el celular y la computadora', fn: () => $('#avisosBtn') && $('#avisosBtn').click() }]);
}

// ---------- Ajustes y copias ----------
function exportarCSV() {
  const rows = [['Tarea', 'Descripción', 'Proyecto', 'Estado', 'Etapa', 'Prioridad', 'Inicio', 'Fecha límite', 'Hora', 'Repetir', 'Etiquetas', 'Checklist', 'Ideas', 'Adjuntos'],
    ...tareas().map(t => [t.title, t.desc, t.project, names[t.status], (stages.find(s => s.id === t.stage) || {}).name, prNames[t.priority], t.start, t.due, t.time, (REPETIR.find(r => r[0] === (t.repeat || '')) || [])[1], (t.tags || []).join(', '),
      (t.subtasks || []).map(s => (s.done ? '[x] ' : '[ ] ') + s.text).join(' | '), t.backlog ? 'Sí' : '', (t.attachments || []).map(a => a.url || a.name).join(', ')])];
  const csv = rows.map(r => r.map(x => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  descargar(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), 'curo-agenda.csv');
}
function descargar(blob, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function downloadJsonBackup() { descargar(new Blob([JSON.stringify({ format: 'curo-agenda-backup-v1', exportedAt: new Date().toISOString(), tasks, inboxFiles }, null, 2)], { type: 'application/json' }), 'curo-agenda-copia-' + today() + '.json'); toast('Copia de seguridad descargada'); }
async function restaurarCopia(f) {
  try {
    const data = JSON.parse(await f.text());
    if (!data || data.format !== 'curo-agenda-backup-v1' || !Array.isArray(data.tasks)) throw new Error('Formato no válido');
    if (!confirm('Restaurar esta copia sustituirá TODO lo actual (tareas, páginas y bandeja) en todos tus dispositivos. ¿Continuar?')) return;
    tasks = data.tasks.map(t => ({ ...t, attachments: Array.isArray(t.attachments) ? t.attachments : [], subtasks: Array.isArray(t.subtasks) ? t.subtasks : [], backlog: !!t.backlog }));
    inboxFiles = Array.isArray(data.inboxFiles) ? data.inboxFiles : [];
    persist(); persistInbox(); normalizeTasks(); render(true);
    toast('Copia restaurada correctamente');
  } catch (err) { toast('No se pudo restaurar: archivo inválido o dañado'); }
}
function mostrarAtajos() {
  alert('Atajos de teclado de CURO Agenda\n\n' +
    'Ctrl/Cmd + K → Buscar y saltar a cualquier cosa\nN → Nueva tarea\nEsc → Cerrar\n\nEscribiendo en una página o tarea:\n' +
    '/ → Menú de bloques (títulos, casillas, listas…)\n# + espacio → Título 1 (## Título 2, ### Título 3)\n- + espacio → Lista con viñetas\n1. + espacio → Lista numerada\n[] + espacio → Casilla de tarea\n> + espacio → Desplegable\n" + espacio → Cita\n--- → Separador\nTab / Mayús+Tab → Sangría\nCtrl/Cmd + B, I, U → Negrita, cursiva, subrayado\nCtrl/Cmd + K con texto elegido → Enlace');
}
function menuAjustes(ancla) {
  mostrarMenu(ancla, [
    { icono: '🌓', label: document.documentElement.dataset.tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro', fn: cambiarTema },
    { icono: '📲', label: 'Avisos al celular y la computadora', fn: () => $('#avisosBtn') && $('#avisosBtn').click() },
    { sep: true }, { titulo: 'Copias de seguridad' },
    { icono: '↓', label: 'Descargar copia completa (JSON)', fn: downloadJsonBackup },
    { icono: '↑', label: 'Restaurar una copia…', fn: () => $('#restoreFile').click() },
    { icono: '⇩', label: 'Exportar tareas a Excel (CSV)', fn: exportarCSV },
    { sep: true }, { icono: '⌨', label: 'Atajos de teclado', fn: mostrarAtajos }
  ]);
}
function menuProyecto(ancla, nombre) {
  const c = asegurarConfig();
  if (!c.projects.some(p => p.name === nombre)) c.projects.push({ name: nombre, color: colorProyecto(nombre) });
  const p = c.projects.find(x => x.name === nombre);
  mostrarMenu(ancla, [
    { icono: '✎', label: 'Renombrar', fn: () => {
      const n = (prompt('Nuevo nombre del proyecto:', nombre) || '').trim();
      if (!n || n === nombre) return;
      if (c.projects.some(x => x.name === n)) { toast('Ya existe un proyecto con ese nombre'); return; }
      p.name = n; tasks.forEach(t => { if ((t.project || 'General') === nombre && tipo(t) !== 'config') { t.project = n; tocar(t); } });
      if (vista.proyecto === nombre) vista.proyecto = n;
      tocar(c); persist(); render('cabecera');
    } },
    { html: '<div class="menu-titulo">Color</div><div class="colores">' + COLORES.map(col => '<button type="button" style="background:' + col + '" data-color="' + col + '"' + (col === p.color ? ' class="activo"' : '') + '></button>').join('') + '</div>',
      alMontar: d => d.onclick = e => { const b = e.target.closest('[data-color]'); if (!b) return; p.color = b.dataset.color; tocar(c); persist(); cerrarMenu(); render(true); } },
    { sep: true },
    { icono: '🗑', label: 'Eliminar proyecto', peligro: true, fn: () => {
      if (nombre === 'General') { toast('El proyecto General no se puede eliminar'); return; }
      if (!confirm('¿Eliminar el proyecto «' + nombre + '»? Sus tareas pasan a «General» (no se borran).')) return;
      c.projects = c.projects.filter(x => x.name !== nombre);
      tasks.forEach(t => { if (t.project === nombre && tipo(t) !== 'config') { t.project = 'General'; tocar(t); } });
      if (vista.proyecto === nombre) vista.proyecto = 'all';
      tocar(c); persist(); render('cabecera');
    } }
  ]);
}
function nuevoProyecto() {
  const n = (prompt('Nombre del proyecto nuevo:') || '').trim();
  if (!n) return null;
  const c = asegurarConfig();
  if (!proyectos().some(p => p.name === n)) c.projects.splice(Math.max(0, c.projects.length - 1), 0, { name: n, color: COLORES[c.projects.length % COLORES.length] });
  tocar(c); persist(); render('cabecera');
  return n;
}

// ---------- Eventos: menú lateral y barra superior ----------
$('#menu').onclick = () => { $('#side').classList.toggle('open'); $('#sideVelo').classList.toggle('show'); };
$('#sideVelo').onclick = () => { $('#side').classList.remove('open'); $('#sideVelo').classList.remove('show'); };
$('#abrirPaleta').onclick = $('#buscarTop').onclick = abrirPaleta;
$('#nuevaTop').onclick = () => nuevaTarea();
$('#alertsBtn').onclick = e => mostrarAlertas(e.currentTarget);
$('#ajustesBtn').onclick = e => menuAjustes(e.currentTarget);
$('#nuevoProyecto').onclick = nuevoProyecto;
$('#nuevaPaginaSide').onclick = () => { const p = nuevaPagina(); ir('#/pagina/' + p.id); };
$('#side').addEventListener('click', e => {
  const pr = e.target.closest('[data-proyecto]');
  if (pr) { e.preventDefault(); vista.proyecto = pr.dataset.proyecto; guardarVista(); if (ruta.name !== 'tareas') ir('#/tareas'); else render('cabecera'); $('#side').classList.remove('open'); $('#sideVelo').classList.remove('show'); return; }
  const nav = e.target.closest('[data-ruta="tareas"]');
  if (nav && vista.proyecto !== 'all') { vista.proyecto = 'all'; guardarVista(); if (ruta.name === 'tareas') { e.preventDefault(); render('cabecera'); } }
  const tg = e.target.closest('[data-tog-arbol]');
  if (tg) { const id = tg.dataset.togArbol; arbolAbierto.has(id) ? arbolAbierto.delete(id) : arbolAbierto.add(id); localStorage.setItem(K_ARBOL, JSON.stringify([...arbolAbierto])); renderLateral(); return; }
  const pm = e.target.closest('[data-proy-menu]');
  if (pm) { menuProyecto(pm, pm.dataset.proyMenu); return; }
});
$('#restoreFile').onchange = async e => { const f = e.target.files && e.target.files[0]; if (f) await restaurarCopia(f); e.target.value = ''; };
$('#fileInput').onchange = async e => { await adjuntarArchivos(e.target.files); e.target.value = ''; };
$('#inboxInput').onchange = async e => { await receiveInboxFiles(e.target.files); e.target.value = ''; };

// ---------- Eventos: clics en toda la página ----------
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('.menu') || t.closest('.editor .blk')) return;
  const c = t.closest('[data-check]');
  if (c) { e.stopPropagation(); const x = porId(c.dataset.check); if (x) { completar(x, c.checked); render(true); if (String(panelId) === String(x.id)) pintarPropiedades(); if (c.checked) toast('¡Tarea completada! ✓', { label: 'Deshacer', fn: () => { completar(x, false); render(true); } }); } return; }
  if (t.closest('[data-nueva-tarea]')) { nuevaTarea(); return; }
  if (t.closest('[data-nueva-pagina]')) { const p = nuevaPagina(); ir('#/pagina/' + p.id); return; }
  const sp = t.closest('[data-subpagina]');
  if (sp) { e.preventDefault(); const p = nuevaPagina(sp.dataset.subpagina); ir('#/pagina/' + p.id); return; }
  const ng = t.closest('[data-nueva-grupo]');
  if (ng) { nuevaEnGrupo(ng.dataset.nuevaGrupo); return; }
  const nd = t.closest('[data-nueva-dia]');
  if (nd) { e.stopPropagation(); calDia = nd.dataset.nuevaDia; nuevaTarea({ due: nd.dataset.nuevaDia }); return; }
  const fav = t.closest('[data-favorito]');
  if (fav) { const x = porId(fav.dataset.favorito); if (x) { x.favorite = !x.favorite; tocar(x); persist(); fav.textContent = x.favorite ? '★' : '☆'; toast(x.favorite ? 'Añadido a favoritos' : 'Quitado de favoritos'); renderLateral(); } return; }
  const ico = t.closest('[data-elegir-icono]');
  if (ico) { const x = porId(ico.dataset.elegirIcono); if (x) elegirIcono(ico, x); return; }
  const mp = t.closest('[data-menu-pagina]');
  if (mp) { const x = porId(mp.dataset.menuPagina); if (x) menuElemento(mp, x); return; }
  const fi = t.closest('[data-filtro-ir]');
  if (fi) { vista.filtro = fi.dataset.filtroIr; vista.proyecto = 'all'; guardarVista(); }
  const rs = t.closest('[data-restaurar]');
  if (rs) { const x = porId(rs.dataset.restaurar); if (x) restaurar(x); return; }
  const by = t.closest('[data-borrar-ya]');
  if (by) { const x = porId(by.dataset.borrarYa); if (x && confirm('¿Eliminar «' + (x.title || 'Sin título') + '» para siempre? No se puede deshacer.')) { eliminarDefinitivo([x]); render(true); } return; }
  if (t.closest('#vaciarPapelera')) { if (confirm('¿Vaciar la papelera? Todo lo que hay se elimina para siempre.')) { eliminarDefinitivo(enPapelera()); render(true); toast('Papelera vacía'); } return; }
  const up = t.closest('[data-usar-plantilla]');
  if (up) { const p = todasPlantillas().find(x => String(x.id) === up.dataset.usarPlantilla); if (p) usarPlantilla(p); return; }
  const pap = t.closest('[data-papelera]');
  if (pap) { const x = porId(pap.dataset.papelera); if (x) moverAPapelera(x); return; }
  const ab = t.closest('[data-abrir]');
  if (ab && !t.closest('a[href]')) { e.preventDefault(); const x = porId(ab.dataset.abrir); if (x) { if (tipo(x) === 'page') ir('#/pagina/' + x.id); else abrirTarea(x.id); } return; }
});

// Base de tareas: pestañas, filtros y controles
$('#principal').addEventListener('click', e => {
  const t = e.target;
  const tv = t.closest('[data-tipo-vista]');
  if (tv) { setVista({ tipo: tv.dataset.tipoVista }); return; }
  const f = t.closest('[data-filtro]');
  if (f) { setVista({ filtro: f.dataset.filtro }); return; }
  if (t.closest('#limpiarFiltros')) { busqueda = ''; setVista({ filtro: 'all', proyecto: 'all', etiqueta: 'all' }); return; }
  if (t.closest('#nuevaPlantilla')) { menuPlantillas(t.closest('#nuevaPlantilla')); return; }
  const ord = t.closest('[data-ordenar]');
  if (ord) { setVista({ ordenar: vista.ordenar === ord.dataset.ordenar ? 'manual' : ord.dataset.ordenar }); return; }
  const cal = t.closest('[data-cal]');
  if (cal) {
    const paso = calModo === 'semana' ? 7 : 0, d = cal.dataset.cal;
    if (d === 'hoy') { calDia = today(); calMes = today().slice(0, 8) + '01'; }
    else if (paso) { calDia = sumarDias(calDia, d === 'next' ? 7 : -7); calMes = calDia.slice(0, 8) + '01'; }
    else { const m = new Date(calMes + 'T12:00:00'); m.setMonth(m.getMonth() + (d === 'next' ? 1 : -1)); calMes = isoDate(m); }
    render(true); return;
  }
  const cm = t.closest('[data-cal-modo]');
  if (cm) { calModo = cm.dataset.calModo; if (calModo === 'mes') calMes = calDia.slice(0, 8) + '01'; render(true); return; }
  const cr = t.closest('[data-cr]');
  if (cr) { crInicio = cr.dataset.cr === 'hoy' ? sumarDias(lunesDe(today()), -7) : sumarDias(crInicio, cr.dataset.cr === 'next' ? 14 : -14); render(true); return; }
  const dia = t.closest('[data-dia]');
  if (dia && !t.closest('[data-abrir]') && !t.closest('[data-nueva-dia]')) { calDia = dia.dataset.dia; render(true); return; }
  const io = t.closest('[data-inbox-open]');
  if (io) { const fl = inboxFiles[+io.dataset.inboxOpen]; if (fl) abrirAdjunto(fl); return; }
  const it = t.closest('[data-inbox-task]');
  if (it) {
    const i = +it.dataset.inboxTask, fl = inboxFiles[i];
    if (!fl) return;
    const n = nuevaTarea({ title: 'Revisar: ' + fl.name, stage: 'review', priority: 'high', attachments: [{ name: fl.name, data: fl.data, size: fl.size, path: fl.path }] }, true);
    guardarBloques(n, [P('p', 'Revisar el documento adjunto y convertir sus mejoras en acciones concretas.'), P('todo', '')]);
    inboxFiles.splice(i, 1); persistInbox(); persist(); abrirTarea(n.id, { nueva: false }); toast('Tarea creada con el documento adjunto');
    return;
  }
  const ir_ = t.closest('[data-inbox-remove]');
  if (ir_) { if (confirm('¿Quitar este archivo de la bandeja?')) { inboxFiles.splice(+ir_.dataset.inboxRemove, 1); persistInbox(); renderLateral(); } return; }
  if (t.closest('#globalDrop')) { $('#inboxInput').click(); return; }
});
$('#principal').addEventListener('input', e => {
  if (e.target.id === 'buscarBase') { busqueda = e.target.value; const c = $('#vistaCuerpo'); if (c) c.innerHTML = htmlVista(tareasFiltradas(ruta.name === 'ideas')); }
});
$('#principal').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fProyecto') return setVista({ proyecto: t.value });
  if (t.id === 'fEtiqueta') return setVista({ etiqueta: t.value });
  if (t.id === 'fAgrupar') return setVista({ agrupar: t.value });
  if (t.id === 'fOrdenar') return setVista({ ordenar: t.value });
  if (t.id === 'fOcultar') return setVista({ ocultarHechas: t.checked });
  if (t.classList.contains('celda')) { const x = porId(t.dataset.id); if (x) { cambiar(x, t.dataset.campo, t.value); t.blur(); render(true); } }
});
$('#principal').addEventListener('keydown', e => {
  if (e.target.id === 'filaNueva' && e.key === 'Enter' && e.target.value.trim()) {
    const titulo = e.target.value.trim();
    const n = nuevaTarea({ title: titulo }, true);
    persist(); render(true);
    const inp = $('#filaNueva'); if (inp) inp.focus();
    toast('Tarea creada', { label: 'Abrir', fn: () => abrirTarea(n.id) });
  }
  if (e.target.id === 'globalDrop' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('#inboxInput').click(); }
});

// ---------- Arrastrar tarjetas (tablero y calendario) ----------
const P_ = $('#principal');
P_.addEventListener('dragstart', e => {
  const c = e.target.closest && e.target.closest('[data-card]');
  if (!c) return;
  arrastreCard = c.dataset.card;
  e.dataTransfer.setData('text/plain', arrastreCard);
  e.dataTransfer.effectAllowed = 'move';
  setTimeout(() => c.classList.add('dragging'), 0);
});
function limpiarArrastre() { $$('.over,.drop-antes', P_).forEach(x => x.classList.remove('over', 'drop-antes')); }
P_.addEventListener('dragover', e => {
  if (e.dataTransfer.types.includes('Files')) { const z = e.target.closest('#globalDrop'); if (z) { e.preventDefault(); z.classList.add('dragover'); } return; }
  if (!arrastreCard) return;
  const col = e.target.closest('.kan-col'), dia = e.target.closest('[data-drop-dia]');
  if (!col && !dia) return;
  e.preventDefault();
  limpiarArrastre();
  if (dia) { dia.classList.add('over'); return; }
  col.classList.add('over');
  const sig = [...col.querySelectorAll('.card:not(.dragging)')].find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  if (sig) sig.classList.add('drop-antes');
});
P_.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('#globalDrop'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('dragover'); });
P_.addEventListener('drop', async e => {
  if (e.dataTransfer.files && e.dataTransfer.files.length && e.target.closest('#globalDrop')) { e.preventDefault(); $('#globalDrop').classList.remove('dragover'); await receiveInboxFiles(e.dataTransfer.files); toast('Archivos añadidos a la bandeja'); return; }
  if (!arrastreCard) return;
  e.preventDefault();
  const t = porId(arrastreCard), col = e.target.closest('.kan-col'), dia = e.target.closest('[data-drop-dia]');
  const antes = $('.drop-antes', P_);
  arrastreCard = null; limpiarArrastre();
  if (!t) return;
  if (dia) {
    const nuevo = dia.dataset.dropDia;
    if (!nuevo) { t.due = ''; t.start = ''; }
    else { if (t.start && t.due) t.start = sumarDias(t.start, difDias(t.due, nuevo)); t.due = nuevo; if (t.start && t.start > t.due) t.start = ''; calDia = nuevo; }
    tocar(t); persist(); render(true);
    toast(nuevo ? 'Movida al ' + fechaCorta(nuevo).toLowerCase() : 'Fecha quitada');
    return;
  }
  if (col) {
    const campo = vista.agrupar, valor = col.dataset.grupo;
    if (String(valorCampo(t, campo)) !== String(valor)) cambiar(t, campo, valor);
    if (vista.ordenar === 'manual') {
      const lista = tareasFiltradas(ruta.name === 'ideas').filter(x => String(valorCampo(x, campo)) === String(valor) && x !== t);
      const k = antes ? lista.findIndex(x => String(x.id) === antes.dataset.card) : lista.length;
      const prev = lista[k - 1], next = lista[k];
      t.order = prev && next ? (ordenDe(prev) + ordenDe(next)) / 2 : prev ? ordenDe(prev) + 1 : next ? ordenDe(next) - 1 : ordenDe(t);
    }
    tocar(t); persist(); render(true);
  }
});
P_.addEventListener('dragend', () => { arrastreCard = null; limpiarArrastre(); $$('.dragging', P_).forEach(x => x.classList.remove('dragging')); });

// ---------- Cronograma: mover y estirar barras ----------
P_.addEventListener('pointerdown', e => {
  const barra = e.target.closest('[data-barra]');
  if (!barra || e.button > 0) return;
  crDrag = { id: barra.dataset.barra, modo: e.target.closest('[data-borde]') ? 'fin' : 'mover', x0: e.clientX, el: barra, left0: barra.offsetLeft, w0: barra.offsetWidth, movido: false };
  barra.setPointerCapture(e.pointerId);
  e.preventDefault();
});
P_.addEventListener('pointermove', e => {
  if (!crDrag) return;
  const dx = e.clientX - crDrag.x0, W = anchoDia(), d = Math.round(dx / W);
  if (Math.abs(dx) > 4) crDrag.movido = true;
  if (crDrag.modo === 'mover') crDrag.el.style.left = (crDrag.left0 + d * W) + 'px';
  else crDrag.el.style.width = Math.max(W, crDrag.w0 + d * W) + 'px';
});
P_.addEventListener('pointerup', e => {
  if (!crDrag) return;
  const c = crDrag; crDrag = null;
  const t = porId(c.id);
  if (!t) return;
  if (!c.movido) { abrirTarea(t.id); return; }
  const d = Math.round((e.clientX - c.x0) / anchoDia());
  if (d) {
    if (c.modo === 'mover') { if (t.start) t.start = sumarDias(t.start, d); if (t.due) t.due = sumarDias(t.due, d); }
    else { const base = t.due || t.start; let n = sumarDias(base, d); if (t.start && n < t.start) n = t.start; if (!t.start && t.due) t.start = t.due; t.due = n; }
    tocar(t); persist();
    toast('Fechas actualizadas: ' + (t.start ? fechaCorta(t.start) + ' → ' : '') + fechaCorta(t.due));
  }
  render(true);
});

// ---------- Panel: eventos ----------
$('#back').addEventListener('mousedown', e => { if (e.target === $('#back')) cerrarPanel(); });
$('#panel').addEventListener('click', e => {
  const t = e.target, x = porId(panelId);
  if (!x) return;
  if (t.closest('#panelCerrar')) { cerrarPanel(); return; }
  if (t.closest('#panelAmpliar')) { panelAmplio = !panelAmplio; $('#panel').classList.toggle('amplio', panelAmplio); t.closest('#panelAmpliar').textContent = panelAmplio ? '⇥' : '⤢'; return; }
  if (t.closest('#panelMenu')) { menuElemento(t.closest('#panelMenu'), x); return; }
  const qt = t.closest('[data-quitar-tag]');
  if (qt) { x.tags = (x.tags || []).filter(y => y !== qt.dataset.quitarTag); tocar(x); persist(); pintarPropiedades(); render(); return; }
  if (t.closest('[data-adj-pc]')) { $('#fileInput').click(); return; }
  if (t.closest('[data-adj-drive]')) { window.open('https://drive.google.com/drive/my-drive', '_blank', 'noopener'); $('#driveEntry').hidden = false; $('#driveUrl').focus(); return; }
  if (t.closest('[data-adj-drive-ok]')) {
    const url = $('#driveUrl').value.trim();
    try { const u = new URL(url); if (!u.hostname.endsWith('google.com')) throw 0; x.attachments = x.attachments || []; x.attachments.push({ name: $('#driveName').value.trim() || 'Archivo de Google Drive', url: u.href }); tocar(x); persist(); pintarAdjuntos(); toast('Enlace de Drive añadido'); }
    catch (err) { toast('Pegá un enlace válido de Google Drive'); }
    return;
  }
  const aa = t.closest('[data-adj-abrir]');
  if (aa) { const f = (x.attachments || [])[+aa.dataset.adjAbrir]; if (f) abrirAdjunto(f); return; }
  const aq = t.closest('[data-adj-quitar]');
  if (aq) { if (confirm('¿Quitar este archivo de la tarea?')) { x.attachments.splice(+aq.dataset.adjQuitar, 1); tocar(x); persist(); pintarAdjuntos(); render(); } return; }
});
$('#panel').addEventListener('change', e => {
  const t = e.target, x = porId(panelId);
  if (!x) return;
  if (t.dataset.prop) {
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.prop === 'project' && v === '__nuevo') { v = nuevoProyecto(); if (!v) { pintarPropiedades(); return; } }
    cambiar(x, t.dataset.prop, v);
    if (t.dataset.prop === 'status') { const c = $('#panel [data-check]'); if (c) c.checked = x.status === 'done'; }
    pintarPropiedades(); render(true);
    return;
  }
  if (t.matches('[data-nueva-tag]')) agregarEtiqueta(t);
});
$('#panel').addEventListener('keydown', e => {
  if (e.target.matches('[data-nueva-tag]') && (e.key === 'Enter' || e.key === ',')) { e.preventDefault(); agregarEtiqueta(e.target); }
});
function agregarEtiqueta(inp) {
  const x = porId(panelId), v = inp.value.trim().replace(/^#/, '').replace(/,/g, '');
  if (!x || !v) return;
  x.tags = x.tags || [];
  if (!x.tags.includes(v)) x.tags.push(v);
  tocar(x); persist(); pintarPropiedades(); render();
  const n = $('#panel [data-nueva-tag]'); if (n) n.focus();
}
$('#panel').addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); const z = $('#adjDrop'); if (z) z.classList.add('dragover'); $('#panelAdjuntos').open = true; } });
$('#panel').addEventListener('drop', e => { if (e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); adjuntarArchivos(e.dataTransfer.files); } });

// ---------- Buscador: eventos ----------
$('#paletaInput').addEventListener('input', () => { paletaSel = 0; pintarPaleta(); });
$('#paletaInput').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); paletaSel = Math.min(paletaItems.length - 1, paletaSel + 1); pintarPaleta(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); paletaSel = Math.max(0, paletaSel - 1); pintarPaleta(); }
  else if (e.key === 'Enter') { e.preventDefault(); elegirPaleta(paletaSel); }
});
$('#paletaLista').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) elegirPaleta(+b.dataset.k); });
$('#paletaBack').addEventListener('mousedown', e => { if (e.target === $('#paletaBack')) cerrarPaleta(); });

// ---------- Atajos de teclado ----------
document.addEventListener('keydown', e => {
  const escribiendo = e.target.matches && e.target.matches('input,textarea,select,[contenteditable="true"]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#paletaBack').classList.contains('show') ? cerrarPaleta() : abrirPaleta(); return; }
  if (e.key === 'Escape') {
    if ($('#paletaBack').classList.contains('show')) { cerrarPaleta(); return; }
    if ($('#avisosBack') && $('#avisosBack').classList.contains('show')) return;
    if (panelId) { cerrarPanel(); return; }
  }
  if (escribiendo || e.ctrlKey || e.metaKey || e.altKey) return;
  if ($('.modalback.show') || $('#entrarBack.show')) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); nuevaTarea(); }
  else if (e.key === '?') mostrarAtajos();
});

// ---------- Arranque ----------
window.alCargarNube = () => { purgarPapelera(); if (panelId) pintarPropiedades(); };
purgarPapelera();
normalizeTasks();
const _r = leerRuta();
render(true);
if (_r.tarea) abrirTarea(_r.tarea, { sinHistorial: true });
setInterval(() => { if (!panelId && ruta.name !== 'pagina') render(); }, 5 * 60 * 1000); // mantiene al día «hoy» y «vencida»
