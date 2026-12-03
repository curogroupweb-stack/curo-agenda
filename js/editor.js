'use strict';
// ===== Editor de bloques al estilo Notion =====
// Cada párrafo, título, casilla o lista es un «bloque». Escribí «/» para elegir el tipo.

const TIPOS_BLOQUE = [
  { type: 'p', nombre: 'Texto', icono: 'Aa', desc: 'Texto normal', claves: 'texto parrafo normal' },
  { type: 'h1', nombre: 'Título 1', icono: 'H1', desc: 'Título grande de sección', claves: 'titulo encabezado h1 grande' },
  { type: 'h2', nombre: 'Título 2', icono: 'H2', desc: 'Título mediano', claves: 'titulo encabezado h2 mediano' },
  { type: 'h3', nombre: 'Título 3', icono: 'H3', desc: 'Título pequeño', claves: 'titulo encabezado h3 pequeno' },
  { type: 'todo', nombre: 'Lista de tareas', icono: '☑', desc: 'Casillas para marcar lo hecho', claves: 'tarea tareas checklist casilla todo subtarea pendiente' },
  { type: 'ul', nombre: 'Lista con viñetas', icono: '•', desc: 'Una lista simple', claves: 'lista vinetas puntos bullet' },
  { type: 'ol', nombre: 'Lista numerada', icono: '1.', desc: 'Una lista con números', claves: 'lista numerada numeros pasos' },
  { type: 'toggle', nombre: 'Desplegable', icono: '▸', desc: 'Guardá detalles que se abren al tocar', claves: 'desplegable toggle ocultar plegable' },
  { type: 'quote', nombre: 'Cita', icono: '❝', desc: 'Para resaltar una frase', claves: 'cita frase quote' },
  { type: 'callout', nombre: 'Destacado', icono: '💡', desc: 'Un recuadro para que no se te pase', claves: 'destacado aviso callout nota importante' },
  { type: 'divider', nombre: 'Separador', icono: '—', desc: 'Una línea para separar partes', claves: 'separador linea divisor' },
  { type: 'code', nombre: 'Código', icono: '</>', desc: 'Texto con letra de computadora', claves: 'codigo code programa' },
  { type: 'page', nombre: 'Subpágina', icono: '📄', desc: 'Una página nueva dentro de esta', claves: 'pagina subpagina documento nota', soloPaginas: true },
  { type: 'fecha', nombre: 'Fecha de hoy', icono: '📅', desc: 'Escribe la fecha de hoy', claves: 'fecha hoy dia', accion: true }
];
const PLACEHOLDER = { p: 'Escribí algo, o «/» para ver opciones…', h1: 'Título 1', h2: 'Título 2', h3: 'Título 3', todo: 'Tarea', ul: 'Lista', ol: 'Lista', toggle: 'Desplegable', quote: 'Cita', callout: 'Escribí algo importante…', code: 'Código (Enter = nueva línea · Esc = salir)' };
const ATAJOS_MD = [['### ', 'h3'], ['## ', 'h2'], ['# ', 'h1'], ['- ', 'ul'], ['* ', 'ul'], ['• ', 'ul'], ['1. ', 'ol'], ['[] ', 'todo'], ['[ ] ', 'todo'], ['[x] ', 'todo', true], ['> ', 'toggle'], ['" ', 'quote'], ['``` ', 'code']];
const EMOJIS_DESTACADO = ['💡', '⚠️', '✅', '📌', '🔥', '❗', '📣', '🎯'];
const CON_TEXTO = b => !['divider', 'page'].includes(b.type);

function crearEditor(cont, bloquesIniciales, opts = {}) {
  let bloques = (bloquesIniciales || []).map(b => ({ ...b, id: b.id || uid(), text: b.text ? limpiarHTML(b.text) : '', body: b.body ? limpiarHTML(b.body) : b.body }));
  if (!bloques.length) bloques.push({ id: uid(), type: 'p', text: '' });
  let slash = null, arrastrando = null;
  const menuSlash = document.createElement('div');
  menuSlash.className = 'menu slash-menu';
  menuSlash.hidden = true;
  document.body.appendChild(menuSlash);

  const idx = id => bloques.findIndex(b => b.id === id);
  const bloqueDe = el => { const d = el && el.closest('.blk'); return d ? bloques[idx(d.dataset.id)] : null; };
  const elTexto = id => cont.querySelector('.blk[data-id="' + id + '"] .blk-text');
  function avisar() { opts.onChange && opts.onChange(bloques.map(b => ({ ...b }))); }

  // ---------- Dibujar ----------
  function numero(i) { let n = 1, j = i - 1; while (j >= 0 && bloques[j].type === 'ol' && (bloques[j].indent || 0) === (bloques[i].indent || 0)) { n++; j--; } return n; }
  function htmlBloque(b, i) {
    const ind = b.indent ? ' style="--ind:' + b.indent + '"' : '';
    const gutter = '<div class="blk-gutter" contenteditable="false"><button type="button" class="blk-add" data-add tabindex="-1" title="Añadir un bloque debajo">+</button><button type="button" class="blk-handle" draggable="true" data-handle tabindex="-1" title="Arrastrá para mover · Tocá para más opciones">⋮⋮</button></div>';
    if (b.type === 'divider') return '<div class="blk blk-divider" data-id="' + b.id + '">' + gutter + '<hr></div>';
    if (b.type === 'page') {
      const p = opts.tituloPagina ? opts.tituloPagina(b.pageId) : null;
      return '<div class="blk blk-page" data-id="' + b.id + '">' + gutter + '<a class="blk-pagelink" data-pagina="' + esc(b.pageId) + '" href="#/pagina/' + esc(b.pageId) + '">' +
        (p ? '<span>' + esc(p.icon || '📄') + '</span> <u>' + esc(p.title || 'Sin título') + '</u>' : '<span>🗑</span> <i>Página eliminada</i>') + '</a></div>';
    }
    let pre = '';
    if (b.type === 'ul') pre = '<span class="blk-pre">•</span>';
    else if (b.type === 'ol') pre = '<span class="blk-pre">' + numero(i) + '.</span>';
    else if (b.type === 'todo') pre = '<span class="blk-pre"><input type="checkbox" class="blk-check" data-checkbox aria-label="Marcar como hecha"' + (b.checked ? ' checked' : '') + '></span>';
    else if (b.type === 'toggle') pre = '<button type="button" class="blk-pre blk-tog" data-tog aria-label="Abrir o cerrar">' + (b.open ? '▾' : '▸') + '</button>';
    else if (b.type === 'callout') pre = '<button type="button" class="blk-pre blk-emoji" data-emoji title="Cambiar el ícono">' + esc(b.emoji || '💡') + '</button>';
    let h = '<div class="blk blk-' + b.type + (b.checked ? ' hecho' : '') + '" data-id="' + b.id + '"' + ind + '>' + gutter + pre +
      '<div class="blk-main"><div class="blk-text" contenteditable="true" spellcheck="true" data-ph="' + esc(PLACEHOLDER[b.type] || '') + '">' + (b.text || '') + '</div>';
    if (b.type === 'toggle' && b.open) h += '<div class="blk-body" contenteditable="true" data-ph="Escribí lo que va adentro…">' + (b.body || '') + '</div>';
    return h + '</div></div>';
  }
  function pintar(enfocarId, pos) {
    cont.innerHTML = bloques.map(htmlBloque).join('') + '<div class="ed-fondo" data-fondo title="Tocá para seguir escribiendo"></div>';
    if (enfocarId) enfocar(enfocarId, pos);
  }

  // ---------- Cursor ----------
  function nodoEnPosicion(el, n) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let nodo, resto = n;
    while ((nodo = w.nextNode())) { if (resto <= nodo.length) return [nodo, resto]; resto -= nodo.length; }
    return null;
  }
  function enfocar(id, pos) {
    const el = elTexto(id);
    if (!el) { const d = cont.querySelector('.blk[data-id="' + id + '"]'); if (d) d.scrollIntoView({ block: 'nearest' }); return; }
    el.focus();
    const s = getSelection(), r = document.createRange();
    if (typeof pos === 'number') {
      const np = nodoEnPosicion(el, pos);
      if (np) r.setStart(np[0], np[1]); else { r.selectNodeContents(el); r.collapse(false); }
      r.collapse(true);
    } else { r.selectNodeContents(el); r.collapse(pos === 'inicio'); }
    s.removeAllRanges();
    s.addRange(r);
  }
  function rangoHastaCursor(el) {
    const s = getSelection();
    if (!s.rangeCount) return null;
    const r = s.getRangeAt(0), pre = document.createRange();
    pre.selectNodeContents(el);
    try { pre.setEnd(r.startContainer, r.startOffset); } catch (e) { return null; }
    return pre;
  }
  function alInicio(el) { const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return false; const p = rangoHastaCursor(el); return !!p && p.toString().length === 0 && !p.cloneContents().querySelector('br'); }
  function alFinal(el) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed) return false;
    const r = s.getRangeAt(0), post = document.createRange();
    post.selectNodeContents(el);
    try { post.setStart(r.endContainer, r.endOffset); } catch (e) { return false; }
    return post.toString().length === 0;
  }
  function lineaDelCursor(el, arriba) {
    const s = getSelection();
    if (!s.rangeCount) return true;
    const r = s.getRangeAt(0).cloneRange();
    r.collapse(arriba);
    const rect = r.getClientRects()[0];
    if (!rect) return true;
    const er = el.getBoundingClientRect(), lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
    return arriba ? rect.top - er.top < lh * 0.8 : er.bottom - rect.bottom < lh * 0.8;
  }

  // ---------- Operaciones ----------
  function insertarDespues(i, b) { bloques.splice(i + 1, 0, b); return b; }
  function convertir(b, nuevoTipo, extra) {
    b.type = nuevoTipo;
    if (nuevoTipo !== 'todo') delete b.checked;
    if (!['ul', 'ol', 'todo', 'p'].includes(nuevoTipo)) delete b.indent;
    Object.assign(b, extra || {});
    if (nuevoTipo === 'toggle') b.open = true;
  }
  function textoAnterior(i) { for (let j = i - 1; j >= 0; j--) if (CON_TEXTO(bloques[j])) return j; return -1; }
  function textoSiguiente(i) { for (let j = i + 1; j < bloques.length; j++) if (CON_TEXTO(bloques[j])) return j; return -1; }

  function aplicarTipo(b, el, tipoNuevo) {
    const i = idx(b.id);
    if (tipoNuevo === 'fecha') {
      el.focus();
      document.execCommand('insertText', false, new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
      b.text = limpiarHTML(el.innerHTML);
      avisar();
      return;
    }
    const vacio = !textoPlano(b.text).trim();
    if (tipoNuevo === 'divider' || tipoNuevo === 'page') {
      let nuevo;
      if (tipoNuevo === 'page') {
        const p = opts.crearSubpagina && opts.crearSubpagina();
        if (!p) return;
        nuevo = { id: uid(), type: 'page', pageId: p.id };
      } else nuevo = { id: uid(), type: 'divider' };
      if (vacio) { bloques.splice(i, 1, nuevo); } else insertarDespues(i, nuevo);
      const j = idx(nuevo.id);
      const sig = bloques[j + 1] && bloques[j + 1].type === 'p' && !textoPlano(bloques[j + 1].text).trim() ? bloques[j + 1] : insertarDespues(j, { id: uid(), type: 'p', text: '' });
      pintar(sig.id, 'inicio');
      avisar();
      if (tipoNuevo === 'page' && opts.abrirPagina) setTimeout(() => opts.abrirPagina(nuevo.pageId), 50);
      return;
    }
    if (vacio) { convertir(b, tipoNuevo); pintar(b.id, 'inicio'); }
    else { const n = insertarDespues(i, { id: uid(), type: tipoNuevo, text: '' }); convertir(n, tipoNuevo); pintar(n.id, 'inicio'); }
    avisar();
  }

  // ---------- Menú «/» ----------
  function opcionesSlash(q) {
    const f = sinAcentos(q);
    return TIPOS_BLOQUE.filter(t => (!t.soloPaginas || opts.crearSubpagina) && (!f || sinAcentos(t.nombre + ' ' + t.claves).includes(f)));
  }
  function pintarSlash() {
    const lista = opcionesSlash(slash.q);
    if (!lista.length) { cerrarSlash(); return; }
    slash.sel = Math.min(slash.sel, lista.length - 1);
    menuSlash.innerHTML = '<div class="menu-titulo">Bloques básicos</div>' + lista.map((t, k) =>
      '<button type="button" class="menu-item slash-item' + (k === slash.sel ? ' activo' : '') + '" data-tipo="' + t.type + '"><span class="slash-ico">' + esc(t.icono) + '</span><span><b>' + esc(t.nombre) + '</b><small>' + esc(t.desc) + '</small></span></button>').join('');
    menuSlash.hidden = false;
    const r = getSelection().rangeCount ? getSelection().getRangeAt(0).getBoundingClientRect() : null;
    const ref = r && (r.top || r.left) ? r : elTexto(slash.id).getBoundingClientRect();
    const h = menuSlash.offsetHeight;
    menuSlash.style.left = Math.max(8, Math.min(ref.left, innerWidth - menuSlash.offsetWidth - 8)) + 'px';
    menuSlash.style.top = (ref.bottom + h + 8 > innerHeight ? Math.max(8, ref.top - h - 6) : ref.bottom + 6) + 'px';
    const act = menuSlash.querySelector('.activo');
    if (act) act.scrollIntoView({ block: 'nearest' });
  }
  function cerrarSlash() { slash = null; menuSlash.hidden = true; }
  function elegirSlash(tipoElegido) {
    const s = slash; cerrarSlash();
    const b = bloques[idx(s.id)], el = elTexto(s.id);
    if (!b || !el) return;
    const sel = getSelection(), np = nodoEnPosicion(el, s.desde);
    if (np && sel.rangeCount) {
      const r = sel.getRangeAt(0).cloneRange();
      r.setStart(np[0], np[1]);
      r.deleteContents();
    }
    b.text = limpiarHTML(el.innerHTML);
    aplicarTipo(b, el, tipoElegido);
  }
  menuSlash.addEventListener('mousedown', e => {
    const it = e.target.closest('[data-tipo]');
    if (!it) return;
    e.preventDefault();
    elegirSlash(it.dataset.tipo);
  });

  // ---------- Escribir ----------
  cont.addEventListener('input', e => {
    const el = e.target;
    const b = bloqueDe(el);
    if (!b) return;
    if (el.classList.contains('blk-body')) { b.body = limpiarHTML(el.innerHTML); avisar(); return; }
    if (!el.classList.contains('blk-text')) return;
    if (el.innerHTML === '<br>') el.innerHTML = '';
    b.text = limpiarHTML(el.innerHTML);
    const plano = (el.textContent || '').replace(/ /g, ' ');
    // Atajos tipo Notion: «# », «- », «[] », «---»…
    if (b.type === 'p') {
      if (plano === '---') { b.text = ''; aplicarTipo(b, el, 'divider'); return; }
      for (const [pref, t, marcado] of ATAJOS_MD) {
        if (plano.startsWith(pref)) {
          const np = nodoEnPosicion(el, pref.length);
          if (np) { const r = document.createRange(); r.selectNodeContents(el); r.setEnd(np[0], np[1]); r.deleteContents(); }
          b.text = limpiarHTML(el.innerHTML);
          convertir(b, t, marcado ? { checked: true } : null);
          pintar(b.id, 'inicio');
          avisar();
          return;
        }
      }
    }
    // Menú «/»
    const pre = rangoHastaCursor(el);
    const antes = pre ? pre.toString().replace(/ /g, ' ') : '';
    const m = antes.match(/(^|\s)\/([^\s/]{0,24})$/);
    if (m && b.type !== 'code') {
      slash = { id: b.id, q: m[2], desde: antes.length - m[2].length - 1, sel: slash && slash.id === b.id ? slash.sel : 0 };
      if (slash.q !== m[2]) slash.sel = 0;
      pintarSlash();
    } else if (slash) cerrarSlash();
    avisar();
  });

  cont.addEventListener('keydown', e => {
    const el = e.target;
    if (!el.classList || !(el.classList.contains('blk-text') || el.classList.contains('blk-body'))) return;
    const b = bloqueDe(el);
    if (!b) return;
    const i = idx(b.id);
    // Menú «/» abierto
    if (slash) {
      const n = opcionesSlash(slash.q).length;
      if (e.key === 'ArrowDown') { e.preventDefault(); slash.sel = (slash.sel + 1) % n; pintarSlash(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); slash.sel = (slash.sel - 1 + n) % n; pintarSlash(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); const t = opcionesSlash(slash.q)[slash.sel]; if (t) elegirSlash(t.type); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarSlash(); return; }
    }
    if (el.classList.contains('blk-body')) return;
    // Enlace: Ctrl/Cmd + K con texto seleccionado
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !getSelection().isCollapsed) {
      e.preventDefault(); e.stopPropagation();
      const url = prompt('Pegá la dirección del enlace (https://…)');
      if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) { document.execCommand('createLink', false, url.trim()); b.text = limpiarHTML(el.innerHTML); avisar(); }
      return;
    }
    if (b.type === 'code') {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); e.stopPropagation(); const n = insertarDespues(i, { id: uid(), type: 'p', text: '' }); pintar(n.id, 'inicio'); avisar(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      b.text = limpiarHTML(el.innerHTML);
      const vacio = !textoPlano(b.text).trim();
      const esLista = ['ul', 'ol', 'todo', 'quote', 'callout', 'toggle'].includes(b.type);
      if (vacio && esLista) { if (b.indent) b.indent--; else convertir(b, 'p'); pintar(b.id, 'inicio'); avisar(); return; }
      const sigTipo = ['ul', 'ol', 'todo'].includes(b.type) ? b.type : 'p';
      if (!vacio && alInicio(el)) {
        const n = { id: uid(), type: sigTipo, text: '' };
        if (b.indent) n.indent = b.indent;
        bloques.splice(i, 0, n);
        pintar(b.id, 'inicio'); avisar(); return;
      }
      const s = getSelection(), r = s.getRangeAt(0);
      r.deleteContents();
      const cola = document.createRange();
      cola.selectNodeContents(el);
      cola.setStart(r.startContainer, r.startOffset);
      const caja = document.createElement('div');
      caja.appendChild(cola.extractContents());
      b.text = limpiarHTML(el.innerHTML);
      const n = { id: uid(), type: sigTipo, text: limpiarHTML(caja.innerHTML) };
      if (b.indent && sigTipo !== 'p') n.indent = b.indent;
      if (b.type === 'toggle' && !b.open) { /* sigue igual */ }
      insertarDespues(i, n);
      pintar(n.id, 'inicio'); avisar(); return;
    }
    if (e.key === 'Backspace' && alInicio(el)) {
      if (b.type !== 'p') { e.preventDefault(); b.text = limpiarHTML(el.innerHTML); convertir(b, 'p', { indent: b.indent }); pintar(b.id, 'inicio'); avisar(); return; }
      if (b.indent) { e.preventDefault(); b.indent--; pintar(b.id, 'inicio'); avisar(); return; }
      const j = i - 1;
      if (j < 0) return;
      e.preventDefault();
      const prev = bloques[j];
      if (!CON_TEXTO(prev)) { bloques.splice(j, 1); pintar(b.id, 'inicio'); avisar(); return; }
      const largo = textoPlano(prev.text).length - (prev.text.match(/<br>/g) || []).length;
      prev.text = limpiarHTML((prev.text || '') + limpiarHTML(el.innerHTML));
      bloques.splice(i, 1);
      pintar(prev.id, largo); avisar(); return;
    }
    if (e.key === 'Delete' && alFinal(el)) {
      const j = i + 1;
      if (j >= bloques.length) return;
      e.preventDefault();
      const sig = bloques[j];
      const largo = (el.textContent || '').length;
      if (CON_TEXTO(sig)) b.text = limpiarHTML(limpiarHTML(el.innerHTML) + (sig.text || ''));
      bloques.splice(j, 1);
      pintar(b.id, largo); avisar(); return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (!['ul', 'ol', 'todo', 'p'].includes(b.type)) return;
      b.text = limpiarHTML(el.innerHTML);
      b.indent = Math.max(0, Math.min(4, (b.indent || 0) + (e.shiftKey ? -1 : 1)));
      if (!b.indent) delete b.indent;
      pintar(b.id, 'fin'); avisar(); return;
    }
    if (e.key === 'ArrowUp' && !e.shiftKey && lineaDelCursor(el, true)) { const j = textoAnterior(i); if (j >= 0) { e.preventDefault(); enfocar(bloques[j].id, 'fin'); } return; }
    if (e.key === 'ArrowDown' && !e.shiftKey && lineaDelCursor(el, false)) { const j = textoSiguiente(i); if (j >= 0) { e.preventDefault(); enfocar(bloques[j].id, 'inicio'); } return; }
  });

  // Pegar: solo texto (sin formatos raros); varias líneas = varios bloques
  cont.addEventListener('paste', e => {
    const el = e.target.closest && e.target.closest('.blk-text,.blk-body');
    if (!el) return;
    e.preventDefault();
    const texto = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    const lineas = texto.replace(/\r/g, '').split('\n');
    const b = bloqueDe(el);
    if (lineas.length === 1 || el.classList.contains('blk-body') || b.type === 'code') {
      if (lineas.length === 1) document.execCommand('insertText', false, texto);
      else lineas.forEach((l, k) => { if (k) document.execCommand('insertLineBreak'); if (l) document.execCommand('insertText', false, l); });
      return;
    }
    document.execCommand('insertText', false, lineas[0]);
    b.text = limpiarHTML(el.innerHTML);
    let i = idx(b.id), ultimo = b;
    lineas.slice(1).forEach(l => {
      let t = 'p', txt = l, marcado = false;
      for (const [pref, tt, m] of ATAJOS_MD) if (l.startsWith(pref)) { t = tt; txt = l.slice(pref.length); marcado = !!m; break; }
      if (/^\d+[.)] /.test(l)) { t = 'ol'; txt = l.replace(/^\d+[.)] /, ''); }
      if (!txt.trim() && t === 'p' && !l.trim()) return;
      ultimo = insertarDespues(i++, { id: uid(), type: t, text: esc(txt), ...(t === 'todo' ? { checked: marcado } : {}) });
    });
    pintar(ultimo.id, 'fin');
    avisar();
  });

  // ---------- Clics ----------
  cont.addEventListener('click', e => {
    const t = e.target;
    const a = t.closest('.blk-text a[href]');
    if (a && (e.ctrlKey || e.metaKey)) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); return; }
    const b = bloqueDe(t);
    if (t.closest('[data-checkbox]')) { b.checked = t.checked; t.closest('.blk').classList.toggle('hecho', b.checked); avisar(); return; }
    if (t.closest('[data-tog]')) { b.open = !b.open; pintar(); avisar(); return; }
    if (t.closest('[data-emoji]')) { const k = EMOJIS_DESTACADO.indexOf(b.emoji || '💡'); b.emoji = EMOJIS_DESTACADO[(k + 1) % EMOJIS_DESTACADO.length]; t.closest('[data-emoji]').textContent = b.emoji; avisar(); return; }
    if (t.closest('[data-add]')) { const n = insertarDespues(idx(b.id), { id: uid(), type: 'p', text: '' }); pintar(n.id, 'inicio'); avisar(); return; }
    if (t.closest('[data-pagina]')) { e.preventDefault(); opts.abrirPagina && opts.abrirPagina(t.closest('[data-pagina]').dataset.pagina); return; }
    if (t.closest('[data-handle]')) { menuBloque(t.closest('[data-handle]'), b); return; }
    if (t.closest('[data-fondo]') || t === cont) {
      const ult = bloques[bloques.length - 1];
      if (ult && ult.type === 'p' && !textoPlano(ult.text).trim()) enfocar(ult.id, 'fin');
      else { const n = insertarDespues(bloques.length - 1, { id: uid(), type: 'p', text: '' }); pintar(n.id, 'inicio'); avisar(); }
    }
  });
  function menuBloque(ancla, b) {
    const i = idx(b.id);
    const items = [
      { icono: '🗑', label: 'Eliminar', peligro: true, fn: () => { bloques.splice(i, 1); if (!bloques.length) bloques.push({ id: uid(), type: 'p', text: '' }); pintar(); avisar(); } },
      { icono: '⧉', label: 'Duplicar', fn: () => { const n = insertarDespues(i, { ...clonar(b), id: uid() }); pintar(n.id, 'fin'); avisar(); } },
      { icono: '↑', label: 'Subir', fn: () => { if (i > 0) { bloques.splice(i - 1, 0, bloques.splice(i, 1)[0]); pintar(b.id, 'fin'); avisar(); } } },
      { icono: '↓', label: 'Bajar', fn: () => { if (i < bloques.length - 1) { bloques.splice(i + 1, 0, bloques.splice(i, 1)[0]); pintar(b.id, 'fin'); avisar(); } } }
    ];
    if (CON_TEXTO(b)) {
      items.push({ titulo: 'Convertir en' });
      TIPOS_BLOQUE.filter(t => !t.accion && !['divider', 'page'].includes(t.type)).forEach(t => items.push({
        icono: t.icono, label: t.nombre, activo: b.type === t.type,
        fn: () => { convertir(b, t.type); pintar(b.id, 'fin'); avisar(); }
      }));
    }
    mostrarMenu(ancla, items);
  }

  // ---------- Arrastrar bloques para reordenar ----------
  cont.addEventListener('dragstart', e => {
    const h = e.target.closest && e.target.closest('[data-handle]');
    if (!h) return;
    e.stopPropagation();
    arrastrando = h.closest('.blk').dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'bloque');
    h.closest('.blk').classList.add('arrastrando');
  });
  function limpiarMarcas() { $$('.drop-antes,.drop-despues', cont).forEach(x => x.classList.remove('drop-antes', 'drop-despues')); }
  cont.addEventListener('dragover', e => {
    if (!arrastrando) return;
    e.preventDefault(); e.stopPropagation();
    const d = e.target.closest('.blk');
    limpiarMarcas();
    if (!d) return;
    const r = d.getBoundingClientRect();
    d.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-antes' : 'drop-despues');
  });
  cont.addEventListener('drop', e => {
    if (!arrastrando) return;
    e.preventDefault(); e.stopPropagation();
    const d = e.target.closest('.blk');
    if (d && d.dataset.id !== arrastrando) {
      const antes = d.classList.contains('drop-antes');
      const mov = bloques.splice(idx(arrastrando), 1)[0];
      let j = idx(d.dataset.id);
      bloques.splice(antes ? j : j + 1, 0, mov);
      avisar();
    }
    arrastrando = null;
    pintar();
  });
  cont.addEventListener('dragend', () => { arrastrando = null; limpiarMarcas(); $$('.arrastrando', cont).forEach(x => x.classList.remove('arrastrando')); });
  cont.addEventListener('focusout', () => setTimeout(() => { if (slash && !cont.contains(document.activeElement)) cerrarSlash(); }, 150));

  cont.classList.add('editor');
  pintar();
  return {
    enfocarPrimero() { const b = bloques.find(CON_TEXTO); if (b) enfocar(b.id, 'fin'); },
    refrescar() { pintar(); },
    destruir() { menuSlash.remove(); cont.innerHTML = ''; }
  };
}
