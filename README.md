# CURO Agenda

Agenda de tareas y producción de CURO Group: prioridades, calendario, tablero por etapas, bandeja de archivos y copias de seguridad (JSON y CSV). Los datos se guardan en Supabase («Curo group Plataforma») y se ven igual desde cualquier dispositivo.

Página estática publicada en Vercel. Funciona como Notion: páginas con bloques, base de tareas con varias vistas, plantillas, papelera y buscador rápido.

## Qué tiene (versión 1.0, diciembre 2026)

- **Inicio**: lo que vence hoy, los próximos 7 días, números del avance y lo editado recientemente.
- **Tareas** con 5 vistas: Tablero (agrupar por etapa, estado, prioridad o proyecto, y reordenar arrastrando), Tabla (editar sin abrir la tarea), Calendario (mes o semana, arrastrar tareas a otro día), Cronograma (barras de inicio a fin, se arrastran y estiran) y Galería.
- **Filtros** rápidos, por proyecto, por etiqueta, búsqueda y orden. Las preferencias se recuerdan en cada dispositivo.
- **Cada tarea se abre al costado** y se guarda sola: estado, etapa, prioridad, proyecto, etiquetas, fecha de inicio, fecha límite y hora, repetición, adjuntos y contenido libre.
- **Editor tipo Notion** en tareas y páginas: escribí «/» para títulos, casillas, listas, desplegables, citas, destacados, separadores, código y subpáginas. Atajos: `# `, `- `, `1. `, `[] `, `> `, `" `, `---`, Tab para sangría, arrastrar bloques con ⋮⋮.
- **Páginas de notas** con subpáginas (árbol en el menú), iconos y favoritos.
- **Tareas que se repiten** (cada día, días laborables, semana, 2 semanas, mes, año): al completarla se crea la siguiente.
- **Plantillas** incluidas (ebook, curso, lanzamiento, mejora de app, notas de reunión, plan semanal) y propias («⋯ → Guardar como plantilla»).
- **Papelera** con «Deshacer»; se vacía sola a los 30 días.
- **Buscador rápido** con Ctrl/Cmd + K, tecla N para nueva tarea, modo oscuro, proyectos editables (nombre y color).

## Archivos

- `index.html`: estructura de la página.
- `css/agenda.css`: diseño (claro, oscuro y celular).
- `js/base.js`: datos y cambios (repeticiones, papelera, proyectos).
- `js/editor.js`: editor de bloques.
- `js/vistas.js`: tablero, tabla, calendario, cronograma y galería.
- `js/app.js`: menú, inicio, páginas, panel de tarea, plantillas, buscador y atajos.
- `js/nube.js`, `js/avisos.js`, `js/social.js`: guardado en Supabase, avisos al celular y CURO Social Manager.

Todo (tareas, páginas, plantillas y la lista de proyectos) se guarda en la tabla `agenda_tareas`, una fila por elemento. Cada uno lleva `kind`: tarea (sin valor), `page`, `template` o `config` (la fila 100 guarda los proyectos). Lo borrado lleva `deletedAt`. Los avisos de la mañana solo cuentan tareas que no están en la papelera.

## Avisos de vencimiento (📲 Avisos)

Cada mañana (07:00 UTC, 8:00 h en Madrid en invierno) Vercel ejecuta `/api/avisar`, que manda un aviso a la computadora y al celular con las tareas que vencen hoy y mañana, aunque la agenda esté cerrada.

- Los avisos leen las tareas directamente de `agenda_tareas`.
- Tablas: `agenda_config`, `agenda_tareas_avisos`, `agenda_dispositivos` (sin acceso directo; solo por funciones que piden la clave).
- Variable de entorno necesaria en Vercel: `AGENDA_CLAVE` (la misma clave que se escribe al activar los avisos).
- Las claves de envío se crean solas la primera vez y se guardan en Supabase.

_Avisos activos desde la versión MVP 0.5 (noviembre 2026)._

## Datos en la nube (desde noviembre 2026)

- Al abrir la agenda se pide la clave (la misma de los avisos) una sola vez por dispositivo.
- Tablas: `agenda_tareas` (una fila por tarea) y `agenda_bandeja`. Sin acceso directo; solo por las funciones `agenda_cargar`, `agenda_guardar_tareas`, `agenda_borrar_tareas` y `agenda_guardar_bandeja`, que piden la clave.
- Archivos adjuntos: carpeta privada `agenda-archivos` del almacenamiento de Supabase (máx. 5 MB por archivo). La función `agenda-archivos` (Edge Function) da enlaces temporales para subir, abrir y borrar.
- El navegador guarda solo una copia para abrir rápido (`curoAgendaCacheV4`). La primera vez que se entra desde un navegador que tenía tareas guardadas solo ahí, se suben solas a la nube. La copia vieja (`curoAgendaTasksV3`) no se borra, por seguridad.
