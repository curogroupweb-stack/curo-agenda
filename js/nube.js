// ===== CURO Agenda en la nube (Supabase) =====
// Tareas, bandeja y archivos se guardan en Supabase; el navegador guarda solo una copia para abrir rápido.
(()=>{
const SB='https://llugctysxrkqpydyhnvw.supabase.co',SBK='sb_publishable_RPo3-Vb7rZ9A7R1dXsH11Q_h5iKXT64';
const K_CLAVE='curoAgendaClaveAvisos',K_CACHE='curoAgendaCacheV4',K_BANDEJA='curoAgendaBandejaCacheV4',K_MIGRADO='curoAgendaMigradoV4';
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
let listo=false,ocupado=false,otraVez=false,reintento=null,ultimo=new Map(),ultimaBandeja='[]';
const enlaces={};
// Texto fijo de una tarea (mismas claves en el mismo orden), para comparar lo de acá con lo de la nube
const ordenar=v=>Array.isArray(v)?v.map(ordenar):v&&typeof v==='object'?Object.keys(v).sort().reduce((o,k)=>(v[k]!==undefined&&(o[k]=ordenar(v[k])),o),{}):v,canon=v=>JSON.stringify(ordenar(v));
const clave=()=>ls.get(K_CLAVE);
function estado(t,err){const e=$('#nubeEstado');if(e){e.textContent=t;e.classList.toggle('error',!!err)}}
async function rpc(n,d){let r;try{r=await fetch(SB+'/rest/v1/rpc/'+n,{method:'POST',headers:{apikey:SBK,'Content-Type':'application/json'},body:JSON.stringify(d)})}catch(e){throw new Error('Sin conexión')}const t=await r.text();if(!r.ok){const er=new Error(/clave incorrecta/.test(t)?'Clave incorrecta':'No se pudo conectar ('+r.status+')');er.clave=/clave incorrecta/.test(t);throw er}return t?JSON.parse(t):null}
window.curoAgendaEnvios=[];
async function actualizarEstadoAutomatizaciones(){
 if(!clave())return;
 try{
  const items=await rpc('agenda_estado_automatizaciones',{p_clave:clave()});
  window.curoAgendaEnvios=Array.isArray(items)?items:[];
  render();
 }catch(e){console.warn('Estado de automatizaciones:',e)}
}
setInterval(()=>void actualizarEstadoAutomatizaciones(),30000);
setTimeout(()=>void actualizarEstadoAutomatizaciones(),2000);
async function archivos(accion,extra){const r=await fetch(SB+'/functions/v1/agenda-archivos',{method:'POST',headers:{apikey:SBK,'Content-Type':'application/json'},body:JSON.stringify({clave:clave(),accion,...extra})});const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.error||'Error con el archivo');return j}
async function subirUno(a){const blob=await (await fetch(a.data)).blob();const j=await archivos('subir',{nombre:a.name||'archivo'});const fd=new FormData();fd.append('cacheControl','3600');fd.append('',blob,a.name||'archivo');const r=await fetch(j.url,{method:'PUT',body:fd,headers:{apikey:SBK,'x-upsert':'false'}});if(!r.ok)throw new Error('No se pudo subir '+(a.name||'el archivo'));a.path=j.ruta;delete a.data}
function rutasDe(lista){const s=new Set();for(const t of lista)for(const a of (t.attachments||[]))if(a.path)s.add(a.path);return s}
function guardarCache(){ls.set(K_CACHE,JSON.stringify(tasks));ls.set(K_BANDEJA,JSON.stringify(inboxFiles))}
function programar(ms){clearTimeout(reintento);reintento=setTimeout(guardarNube,ms==null?400:ms)}
async function guardarNube(){
 if(!listo)return;if(ocupado){otraVez=true;return}
 ocupado=true;estado('☁️ Guardando…');
 try{
  for(const t of tasks)for(const a of (t.attachments||[]))if(a.data&&!a.path&&/^data:/.test(a.data))await subirUno(a);
  for(const f of inboxFiles)if(f.data&&!f.path&&/^data:/.test(f.data))await subirUno(f);
  const foto=new Map(tasks.map(t=>[String(t.id),canon(t)])),bandeja=canon(inboxFiles.map(({data,...f})=>f));
  const cambiadas=[...foto].filter(([id,j])=>ultimo.get(id)!==j).map(([,j])=>JSON.parse(j)),borradas=[...ultimo.keys()].filter(id=>!foto.has(id));
  for(let i=0;i<cambiadas.length;i+=200)await rpc('agenda_guardar_tareas',{p_clave:clave(),p_tareas:cambiadas.slice(i,i+200)});
  if(borradas.length)await rpc('agenda_borrar_tareas',{p_clave:clave(),p_ids:borradas.map(Number)});
  if(bandeja!==ultimaBandeja)await rpc('agenda_guardar_bandeja',{p_clave:clave(),p_items:JSON.parse(bandeja)});
  const antes=new Set([...rutasDe([...ultimo.values()].map(j=>JSON.parse(j))),...JSON.parse(ultimaBandeja).map(f=>f.path).filter(Boolean)]);
  const ahora=new Set([...rutasDe(tasks),...inboxFiles.map(f=>f.path).filter(Boolean)]);
  const sobran=[...antes].filter(r=>!ahora.has(r));
  ultimo=foto;ultimaBandeja=bandeja;guardarCache();
  if(sobran.length)archivos('borrar',{rutas:sobran}).catch(()=>{});
  estado('☁️ Guardado');
 }catch(e){console.warn('Nube:',e);if(e.clave){pedirClave('Tu clave cambió. Escribila de nuevo.');}else{estado('⚠️ Sin guardar: reintentando…',true);programar(20000)}}
 finally{ocupado=false;if(otraVez){otraVez=false;programar(50)}}
}
// Todo cambio (tareas o bandeja) se guarda en la nube
const persistLocal=persist;
persist=function(){if(!listo)return persistLocal.apply(this,arguments);guardarCache();renderEnlaces();programar()};
const persistInboxLocal=persistInbox;
persistInbox=function(){if(!listo)return persistInboxLocal();guardarCache();renderInbox();programar();return true};
// Abrir archivos guardados en la nube (enlace temporal y privado)
async function pedirEnlaces(rutas){rutas=rutas.filter(r=>r&&!enlaces[r]);if(!rutas.length)return;try{const j=await archivos('ver',{rutas});Object.assign(enlaces,j.urls||{})}catch(e){}}
function renderEnlaces(){const rutas=[...rutasDe(tasks),...inboxFiles.map(f=>f.path).filter(Boolean)];pedirEnlaces([...rutas])}
window.curoAbrirArchivo=async function(ruta){const v=window.open('','_blank');try{if(!enlaces[ruta])await pedirEnlaces([ruta]);if(!enlaces[ruta])throw 0;if(v)v.location=enlaces[ruta];else location.href=enlaces[ruta]}catch(e){if(v)v.close();toast('No se pudo abrir el archivo')}};
document.addEventListener('click',e=>{const a=e.target.closest('a[data-ruta]');if(!a)return;e.preventDefault();e.stopPropagation();curoAbrirArchivo(a.dataset.ruta)},true);
// Paso de las tareas guardadas solo en este navegador a la nube
const muestra={1:'Revisar portada de CURO Course Studio',2:'Continuar desarrollo de CUROstack',3:'Actualizar la página web de Curo'};
function locales(){let t=[],b=[];try{t=JSON.parse(localStorage.getItem('curoAgendaTasksV3')||'[]')||[]}catch(e){}try{b=JSON.parse(localStorage.getItem('curoAgendaInboxV1')||'[]')||[]}catch(e){}const esMuestra=t.length<=3&&t.every(x=>muestra[x.id]===x.title);return{tareas:esMuestra?[]:t,bandeja:b}}
async function arrancar(datos){
 const nube=(datos.tareas||[]),bandejaNube=(datos.bandeja||[]);
 ultimo=new Map(nube.map(t=>[String(t.id),canon(t)]));ultimaBandeja=canon(bandejaNube);
 let lista=nube.slice(),bandeja=bandejaNube.slice(),subir=false;
 if(!ls.get(K_MIGRADO)){
  const loc=locales(),ids=new Set(nube.map(t=>String(t.id))),nuevas=loc.tareas.filter(t=>!ids.has(String(t.id))),bandejaNueva=loc.bandeja.filter(f=>!bandejaNube.some(x=>x.id===f.id&&x.name===f.name));
  if(nuevas.length||bandejaNueva.length){
   const msg='Este navegador tiene '+nuevas.length+' tarea'+(nuevas.length===1?'':'s')+(bandejaNueva.length?' y '+bandejaNueva.length+' archivo'+(bandejaNueva.length===1?'':'s')+' en la bandeja':'')+' guardados solo acá. ¿Los subo a la nube para verlos desde todos tus dispositivos?';
   if(!nube.length&&!bandejaNube.length||confirm(msg)){lista=[...nuevas,...lista];bandeja=[...bandeja,...bandejaNueva];subir=true}
  }
 }
 tasks=lista;inboxFiles=bandeja;listo=true;
 normalizeTasks();window.alCargarNube&&alCargarNube();render(true);renderInbox();guardarCache();renderEnlaces();
 if(subir){toast('Subiendo tus tareas a la nube…');await guardarNube();if(ultimo.size>=lista.length&&!$('#nubeEstado').classList.contains('error')){ls.set(K_MIGRADO,'1');toast('¡Listo! Tus tareas ya están en la nube')}}
 else{ls.set(K_MIGRADO,'1');estado('☁️ Guardado')}
}
const firma=lista=>JSON.stringify((lista||[]).map(canon).sort());
function sinCambiosPendientes(){return ultimo.size===tasks.length&&tasks.every(t=>ultimo.get(String(t.id))===canon(t))&&ultimaBandeja===canon(inboxFiles.map(({data,...f})=>f))}
// Trae lo que cambiaste desde otro dispositivo (solo si acá no hay cambios sin guardar)
async function recargar(){
 if(!listo||ocupado||$('#back').classList.contains('show')||(window.curoEditando&&curoEditando())||!sinCambiosPendientes())return;
 try{const d=await rpc('agenda_cargar',{p_clave:clave()});
  if(ocupado||!sinCambiosPendientes()||$('#back').classList.contains('show')||(window.curoEditando&&curoEditando()))return;
  const nube=d.tareas||[],nb=d.bandeja||[];
  if(firma(nube)!==firma(tasks)||canon(nb)!==ultimaBandeja){
   ultimo=new Map(nube.map(t=>[String(t.id),canon(t)]));ultimaBandeja=canon(nb);
   tasks=nube;inboxFiles=nb;render();renderInbox();guardarCache();renderEnlaces()}
  estado('☁️ Guardado')}catch(e){if(e.clave)pedirClave('Tu clave cambió. Escribila de nuevo.')}
}
function pedirClave(msg){listo=false;$('#entrarError').textContent=msg||'';$('#entrarBack').classList.add('show');setTimeout(()=>$('#entrarClave').focus(),50)}
$('#entrarForm').onsubmit=async e=>{e.preventDefault();const c=$('#entrarClave').value.trim();if(!c)return;const b=$('#entrarBtn');b.disabled=true;b.textContent='Entrando…';$('#entrarError').textContent='';
 try{const d=await rpc('agenda_cargar',{p_clave:c});ls.set(K_CLAVE,c);$('#entrarBack').classList.remove('show');await arrancar(d)}catch(err){$('#entrarError').textContent=err.clave?'La clave no es correcta. Probá de nuevo.':'No me pude conectar. Revisá internet y probá de nuevo.'}finally{b.disabled=false;b.textContent='Entrar'}};
async function iniciar(){
 if(!clave()){pedirClave();return}
 estado('☁️ Cargando…');
 try{await arrancar(await rpc('agenda_cargar',{p_clave:clave()}))}catch(e){if(e.clave){pedirClave('Escribí tu clave para entrar.')}else{estado('⚠️ Sin conexión: mostrando la última copia',true);setTimeout(iniciar,15000)}}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recargar()});
window.addEventListener('focus',recargar);window.addEventListener('online',()=>{if(listo)programar(100);else iniciar()});
setInterval(()=>{if(document.visibilityState==='visible')recargar()},60000);
window.addEventListener('beforeunload',e=>{if(ocupado||$('#nubeEstado').textContent.includes('Sin guardar')){e.preventDefault();e.returnValue=''}});
iniciar();
})();
