'use strict';
// ===== Conexión con CURO Social Manager y estado de automatizaciones =====
const socialAgendaUrl='https://curo-social-manager-git-main-curo-group.vercel.app/?view=publicaciones';
const socialAgendaKey='curoAgendaClaveAvisos';
const socialAgendaApi='https://llugctysxrkqpydyhnvw.supabase.co/rest/v1/rpc/';
const socialAgendaPublicKey='sb_publishable_RPo3-Vb7rZ9A7R1dXsH11Q_h5iKXT64';
let socialAgendaItems=[],socialAgendaState='',socialAgendaLoading=false;
async function socialAgendaRpc(action,data) {
  const response=await fetch(socialAgendaApi+action,{method:'POST',headers:{apikey:socialAgendaPublicKey,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('No se pudo consultar CURO Social Manager');
  return response.json();
}
function renderSocialAgendaCard() {
  const column=document.getElementById('socialHost')||document.querySelector('[data-drop="plan"]');
  if(!column)return;
  let card=document.getElementById('socialAgendaCard');
  // La tarjeta de redes existe solo mientras haya publicaciones pendientes.
  // Al quitar la última, eliminar también el contenedor completo.
  if(!socialAgendaItems.length){
    card?.remove();
    return;
  }
  if(!card){
    card=document.createElement('article');
    card.id='socialAgendaCard';
    card.className='kan-card';
    column.prepend(card);
  }
  const count=socialAgendaItems.length;
  card.innerHTML='<div class="kan-title">Redes sociales</div><p role="status"><strong>'+
    esc(socialAgendaState||(count===1?'1 publicación lista para revisar':count+' publicaciones listas para revisar'))+
    '</strong></p>'+(count?'<ul style="padding-left:18px">'+socialAgendaItems.map(item=>'<li style="margin:8px 0">'+esc(item.network)+' · '+esc(item.title)+' <span style="display:inline-flex;gap:5px;flex-wrap:wrap"><a class="secondary" style="font-size:11px;padding:5px 8px;text-decoration:none" href="'+socialAgendaUrl+'&post='+encodeURIComponent(item.id)+'&action=edit" target="_blank" rel="noopener">Editar</a><button type="button" class="del" style="font-size:11px;padding:5px 8px" data-social-dismiss="'+esc(item.id)+'">Eliminar planificación</button></span></li>').join('')+'</ul>':'')+
    '<p><a href="'+socialAgendaUrl+'" target="_blank" rel="noopener">Abrir CURO Social Manager</a></p>'+
    '<details><summary>Vincular Social Manager</summary><p>Generá un código y pegalo en Configuración de Social Manager. Un código nuevo sustituye al anterior.</p>'+
    '<button type="button" class="secondary" id="pairSocialAgenda">Generar código de vínculo</button><div id="socialAgendaCode" role="status"></div></details>';
  card.querySelectorAll('[data-social-dismiss]').forEach(button=>button.onclick=async()=>{
    if(!confirm('¿Eliminar toda la planificación de Redes sociales de CURO Agenda? Las publicaciones originales seguirán en Social Manager.'))return;
    const key=localStorage.getItem(socialAgendaKey);
    if(!key){alert('Ingresá primero a Agenda.');return;}
    card.querySelectorAll('[data-social-dismiss]').forEach(btn=>btn.disabled=true);
    try{
      const removed=await socialAgendaRpc('agenda_social_dismiss_all',{p_clave:key});
      if(removed!==true)throw Error('No se pudo quitar la planificación');
      socialAgendaItems=[];
      socialAgendaState='';
      renderSocialAgendaCard();
    }catch{
      card.querySelectorAll('[data-social-dismiss]').forEach(btn=>btn.disabled=false);
      alert('No se pudo eliminar la planificación. Intentá nuevamente.');
    }
  });
  document.getElementById('pairSocialAgenda').onclick=async event=>{
    const key=localStorage.getItem(socialAgendaKey);
    const result=document.getElementById('socialAgendaCode');
    if(!key){result.textContent='Ingresá primero a Agenda.';return}
    const button=event.currentTarget;
    button.disabled=true;
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    try {
      await socialAgendaRpc('agenda_social_pair',{p_clave:key,p_token:token});
      const code=document.createElement('input');
      code.type='text';
      code.readOnly=true;
      code.value=token;
      code.setAttribute('aria-label','Código de vínculo');
      result.replaceChildren(code);
      code.select();
      try{await navigator.clipboard.writeText(token);result.append(' Código copiado.')}catch{result.append(' Copiá el código seleccionado.')}
    } catch {
      result.textContent='No se pudo generar el código. Volvé a intentarlo.';
    } finally {
      button.disabled=false;
    }
  };
}
async function refreshSocialAgenda() {
  const key=localStorage.getItem(socialAgendaKey);
  if(!key||socialAgendaLoading)return;
  socialAgendaLoading=true;
  try {
    const items=await socialAgendaRpc('agenda_social_pending',{p_clave:key});
    if(localStorage.getItem(socialAgendaKey)!==key)return;
    const changed=socialAgendaState||JSON.stringify(items)!==JSON.stringify(socialAgendaItems);
    socialAgendaItems=items;
    socialAgendaState='';
    if(changed&&!document.getElementById('socialAgendaCode')?.querySelector('input'))renderSocialAgendaCard();
  }catch{
    socialAgendaItems=[];
    socialAgendaState='No se pudo actualizar el aviso de redes';
    renderSocialAgendaCard();
  }finally{
    socialAgendaLoading=false;
  }
}
window.addEventListener('focus',refreshSocialAgenda);
setTimeout(refreshSocialAgenda,1500);
setInterval(()=>{if(!document.hidden)refreshSocialAgenda()},30000);
function estadoAutomatizacion(t){
 if(!t.automationRunAt||!/automatizaci[oó]n\s*3/i.test(t.title||''))return '';
 const item=(window.curoAgendaEnvios||[]).find(x=>String(x.taskId)===String(t.id)&&x.scheduledLocal===t.automationRunAt);
 if(item&&item.received&&item.httpStatus===200)return '<div class="kan-tags"><span class="kan-tag green" style="background:#dcfce7;color:#166534;border:1px solid #86efac;font-weight:700">✓ Enviada a CURO Automation Manager</span></div>';
 if(item&&item.httpStatus&&item.httpStatus!==200)return '<div class="kan-tags"><span class="kan-tag red">⚠ Error de envío ('+item.httpStatus+')</span></div>';
 if(item)return '<div class="kan-tags"><span class="kan-tag">⏳ Enviando automatización…</span></div>';
 return '<div class="kan-tags"><span class="kan-tag">◷ Pendiente de la hora programada</span></div>';
}
