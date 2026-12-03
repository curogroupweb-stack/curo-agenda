// ===== Avisos de vencimiento (al celular y la computadora) =====
(()=>{
const SB='https://llugctysxrkqpydyhnvw.supabase.co',SBK='sb_publishable_RPo3-Vb7rZ9A7R1dXsH11Q_h5iKXT64';
const K_CLAVE='curoAgendaClaveAvisos',K_PRINC='curoAgendaPrincipal',K_ULT='curoAgendaUltimaSync';
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const esCelular=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const soporta='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
async function rpc(n,d){const r=await fetch(SB+'/rest/v1/rpc/'+n,{method:'POST',headers:{apikey:SBK,'Content-Type':'application/json'},body:JSON.stringify(d)});const t=await r.text();if(!r.ok){throw new Error(/clave incorrecta/.test(t)?'La clave no es correcta':'No se pudo conectar ('+r.status+')')}return t?JSON.parse(t):null}
function b64(s){const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...b].map(c=>c.charCodeAt(0)))}
function tareasParaAvisos(){return tareas().filter(t=>t.status!=='done'&&!t.backlog&&t.due).map(t=>({id:t.id,titulo:t.title,proyecto:t.project||'',vence:t.due}))}
let timer=null;
async function sincronizar(){const c=ls.get(K_CLAVE);if(!c||ls.get(K_PRINC)!=='1')return;try{await rpc('agenda_sincronizar',{p_clave:c,p_tareas:tareasParaAvisos()});ls.set(K_ULT,new Date().toISOString())}catch(e){console.warn('Avisos: no se pudo sincronizar',e.message)}}
function programar(){clearTimeout(timer);timer=setTimeout(sincronizar,1500)}
const persistOriginal=persist;persist=function(){persistOriginal.apply(this,arguments);programar()};
async function registro(){return navigator.serviceWorker.register('/sw.js')}
async function estado(){const box=$('#avisosEstado');const c=ls.get(K_CLAVE);let sub=null;if(soporta){try{const r=await navigator.serviceWorker.getRegistration('/');sub=r&&await r.pushManager.getSubscription()}catch(e){}}
$('#avisosClaveBox').style.display=c?'none':'';$('#avisosPrincipal').checked=ls.get(K_PRINC)==='1'||(!c&&!esCelular);
const ult=ls.get(K_ULT);
box.innerHTML=!soporta?'⚠️ Este navegador no puede recibir avisos.'+(esCelular?' En iPhone, agregá primero la agenda a la pantalla de inicio (ver abajo).':' Probá con Chrome.')
:Notification.permission==='denied'?'⛔ Los avisos están bloqueados en este navegador. Tocá el candado 🔒 junto a la dirección de la página → Notificaciones → Permitir, y volvé a intentarlo.'
:sub&&c?'✅ <b>Avisos activados en este dispositivo.</b>'+(ls.get(K_PRINC)==='1'?'<br>Tus tareas se actualizan solas'+(ult?' (última vez: '+new Date(ult).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})+')':'')+'.':'<br>Este dispositivo solo recibe los avisos.')
:'🔕 Todavía no activaste los avisos en este dispositivo.';
$('#avisosBtnTxt')&&($('#avisosBtnTxt').textContent=sub&&c?'Avisos ✓':'Avisos');return !!(sub&&c)}
async function activar(){const btn=$('#avisosActivar');try{if(!soporta)throw new Error(esCelular?'En iPhone, primero agregá la agenda a la pantalla de inicio y abrila desde ese ícono.':'Este navegador no admite avisos. Usá Chrome.');
const c=ls.get(K_CLAVE)||$('#avisosClave').value.trim();if(!c)throw new Error('Escribí la clave de avisos');btn.disabled=true;btn.textContent='Activando…';
const perm=await Notification.requestPermission();if(perm!=='granted')throw new Error('Necesito tu permiso para mostrar avisos. Cuando el navegador pregunte, elegí «Permitir».');
const r=await fetch('/api/clave-publica');const j=await r.json();if(!j.ok||!j.clave)throw new Error('El servidor de avisos todavía no está listo');
const reg=await registro();await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(j.clave)});
await rpc('agenda_suscribir',{p_clave:c,p_sub:sub.toJSON(),p_nombre:(esCelular?'Celular':'Computadora')+' · '+(navigator.userAgentData?.platform||navigator.platform||'')});
ls.set(K_CLAVE,c);if($('#avisosPrincipal').checked){ls.set(K_PRINC,'1');await sincronizar()}else ls.del(K_PRINC);
toast('¡Listo! Avisos activados en este dispositivo')}catch(e){toast(e.message||'No se pudieron activar los avisos')}finally{btn.disabled=false;btn.textContent='🔔 Activar avisos en este dispositivo';estado()}}
async function probar(){const c=ls.get(K_CLAVE);if(!c){toast('Primero activá los avisos');return}try{const r=await fetch('/api/probar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clave:c})});const j=await r.json();if(!j.ok)throw new Error(j.error);toast(j.enviados?'Aviso de prueba enviado a '+j.enviados+' dispositivo'+(j.enviados>1?'s':''):'No hay dispositivos con avisos activados')}catch(e){toast('No se pudo enviar la prueba: '+(e.message||''))}}
async function quitar(){try{const reg=await navigator.serviceWorker.getRegistration('/');const sub=reg&&await reg.pushManager.getSubscription();const c=ls.get(K_CLAVE);if(sub){if(c)await rpc('agenda_quitar_dispositivo',{p_clave:c,p_endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}ls.del(K_CLAVE);ls.del(K_PRINC);toast('Avisos desactivados en este dispositivo')}catch(e){toast('No se pudo desactivar')}estado()}
function abrir(){$('#avisosBack').classList.add('show');estado()}
const top=$('#alertsBtn');if(top){const b=document.createElement('button');b.className='secondary';b.id='avisosBtn';b.type='button';b.innerHTML='📲 <span id="avisosBtnTxt">Avisos</span>';top.after(document.createTextNode(' '),b);b.onclick=abrir}
$('#avisosClose').onclick=()=>$('#avisosBack').classList.remove('show');$('#avisosBack').onclick=e=>{if(e.target===$('#avisosBack'))$('#avisosBack').classList.remove('show')};
$('#avisosActivar').onclick=activar;$('#avisosProbar').onclick=probar;$('#avisosQuitar').onclick=quitar;
$('#avisosPrincipal').onchange=e=>{if(!ls.get(K_CLAVE))return;if(e.target.checked){ls.set(K_PRINC,'1');sincronizar().then(estado)}else{ls.del(K_PRINC);estado()}};

// ===== Llamado grande con sonido dentro de la agenda =====
function sonar(){try{const C=window.AudioContext||window.webkitAudioContext;const ctx=new C();[0,0.35,0.7].forEach((t,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=i===2?1046:880;g.gain.setValueAtTime(0.0001,ctx.currentTime+t);g.gain.exponentialRampToValueAtTime(0.35,ctx.currentTime+t+0.03);g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+t+0.3);o.connect(g).connect(ctx.destination);o.start(ctx.currentTime+t);o.stop(ctx.currentTime+t+0.32)})}catch(e){}}
function llamar(titulo,cuerpo,lista){$('#llamadoTitulo').textContent=titulo||'CURO Agenda';$('#llamadoCuerpo').textContent=cuerpo||'';$('#llamadoLista').innerHTML=lista||'';$('#llamadoBack').classList.add('show');sonar();try{document.title='🔔 '+(titulo||'Aviso')+' – CURO Agenda'}catch(e){}}
function cerrarLlamado(){$('#llamadoBack').classList.remove('show');document.title='CURO Agenda'}
const K_VISTO='curoAgendaLlamadoVisto',K_LUEGO='curoAgendaLlamadoLuego';
function porVencer(){const h=today(),m=isoDate(new Date(new Date().setDate(new Date().getDate()+1)));return tareas().filter(t=>t.status!=='done'&&!t.backlog&&t.due&&(t.due===h||t.due===m)).sort((a,b)=>a.due.localeCompare(b.due))}
function revisarVencimientos(){const lista=porVencer();if(!lista.length)return;const firma=today()+'|'+lista.map(t=>t.id).join(',');if(ls.get(K_VISTO)===firma)return;const luego=+ls.get(K_LUEGO)||0;if(Date.now()<luego)return;
llamar(lista.length===1?'Tenés 1 tarea por vencer':'Tenés '+lista.length+' tareas por vencer','',lista.map(t=>'<div class="alertitem"><b>'+(t.due===today()?'🟠 Vence HOY':'🟡 Vence mañana')+'</b> · '+esc(t.title)+' <span style="color:var(--muted)">('+esc(t.project||'General')+')</span></div>').join(''));$('#llamadoBack').dataset.firma=firma}
$('#llamadoOk').onclick=()=>{const f=$('#llamadoBack').dataset.firma;if(f)ls.set(K_VISTO,f);$('#llamadoBack').dataset.firma='';cerrarLlamado()};
$('#llamadoLuego').onclick=()=>{ls.set(K_LUEGO,String(Date.now()+3600000));$('#llamadoBack').dataset.firma='';cerrarLlamado();toast('Te lo recuerdo en 1 hora')};
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.tipo==='curo-aviso')llamar(e.data.titulo,e.data.cuerpo,'')});
setTimeout(revisarVencimientos,1200);setInterval(revisarVencimientos,30*60*1000);
if(soporta)registro().catch(()=>{});
sincronizar();estado();
})();
