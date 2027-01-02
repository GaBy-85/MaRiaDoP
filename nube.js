'use strict';
/* MaRiaDoP · usuario y progreso guardado (Cloudflare). Los PDF nunca salen del aparato. */
(()=>{
const API='https://mariadop-api.ggomser.workers.dev';
const CLAVE='mariadop-nube';
const leer=()=>{try{return JSON.parse(localStorage.getItem(CLAVE))||{}}catch{return {}}};
let M=leer(),alta=false,reloj=null,cola=null,otra=false,estado='';
const anotar=()=>{try{localStorage.setItem(CLAVE,JSON.stringify(M))}catch{}};

async function pedir(ruta,metodo='GET',cuerpo){
  const h={};if(cuerpo)h['Content-Type']='application/json';if(M.token)h.Authorization='Bearer '+M.token;
  const r=await fetch(API+ruta,{method:metodo,headers:h,body:cuerpo&&JSON.stringify(cuerpo),signal:AbortSignal.timeout(15000)});
  return {s:r.status,d:await r.json().catch(()=>({}))};
}
/* la contraseña se transforma en el aparato y nunca se envía tal cual */
async function derivar(usuario,clave){
  const t=new TextEncoder(),k=await crypto.subtle.importKey('raw',t.encode(clave),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:t.encode('mariadop|'+usuario),iterations:200000},k,256);
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}

/* lo que se sincroniza: todo menos los PDF, el tamaño de letra y el fondo de lectura (propios de cada aparato) */
function paquete(){
  const {letra,lectura,...cfg}=S.cfg;
  return {v:1,cfg,studied:S.studied,qs:S.qs,log:S.log,tests:S.tests,events:S.events,answers:S.answers,day:S.day};
}
const J=x=>x===undefined?undefined:JSON.stringify(x);
/* unión a tres bandas: lo que no cambió respecto a la última sincronización cede ante lo que sí cambió */
function unir3(base={},a={},b={},choque=x=>x){
  const out={};
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    const v0=J(base[k]),va=J(a[k]),vb=J(b[k]);
    const v=va===v0?b[k]:vb===v0?a[k]:a[k]===undefined?b[k]:b[k]===undefined?a[k]:choque(a[k],b[k]);
    if(v!==undefined)out[k]=v;
  }
  return out;
}
const porClave=(l,f)=>Object.fromEntries((l||[]).map(x=>[f(x),x]));
const kTest=t=>[t.d,t.tipo,t.n,t.ok,t.nota].join('|'),kEv=e=>String(e.id);
function unir(base,a,b){
  const primera=!base;base=base||{};
  const day=!a.day?b.day:!b.day?a.day:a.day.d===b.day.d&&a.day.c===b.day.c?{...a.day,study:a.day.study||b.day.study,test:a.day.test||b.day.test,sup:a.day.sup||b.day.sup}:a.day.d>=b.day.d?a.day:b.day;
  return {v:1,
    cfg:unir3(base.cfg,a.cfg,b.cfg,(x,y)=>primera?y:x),
    studied:unir3(base.studied,a.studied,b.studied),
    qs:unir3(base.qs,a.qs,b.qs,(x,y)=>x.s>=y.s?x:y),
    log:unir3(base.log,a.log,b.log,(x,y)=>({sec:Math.max(x.sec,y.sec),q:Math.max(x.q,y.q),ok:Math.max(x.ok,y.ok)})),
    tests:Object.values(unir3(porClave(base.tests,kTest),porClave(a.tests,kTest),porClave(b.tests,kTest))).sort((x,y)=>x.d.localeCompare(y.d)).slice(-500),
    events:Object.values(unir3(porClave(base.events,kEv),porClave(a.events,kEv),porClave(b.events,kEv))),
    answers:unir3(base.answers,a.answers,b.answers),
    day};
}
const vacio=p=>![p.studied,p.qs,p.log,p.answers].some(o=>Object.keys(o||{}).length)&&!p.tests.length&&!p.events.length&&J(p.cfg)===J((({letra,lectura,...c})=>c)(DEF.cfg));

function adoptar(p){
  const antes=J(paquete()),{letra,lectura}=S.cfg,docs=S.docs;
  const d=p.day&&/^\d{4}-\d\d-\d\d$/.test(p.day.d)&&T.some(t=>t.n===p.day.t)?p.day:null;
  const limpio=clean({...structuredClone(DEF),...p,events:Array.isArray(p.events)?p.events:[],docs:[]});
  S={...limpio,docs,day:d,cfg:{...limpio.cfg,letra,lectura}};
  tx('kv','readwrite',s=>s.put(S,'state')).catch(()=>{});
  const escribiendo=/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  if(J(paquete())!==antes&&!escribiendo&&!$('#artpop')&&!location.hash.startsWith('#quiz'))render(true);
}

async function unaVez(){
  for(let i=0;i<3;i++){
    const r=await pedir('/progreso');
    if(r.s===401){delete M.token;anotar();toast('La sesión ha caducado. Vuelve a entrar en Ajustes');return}
    if(r.s!==200)throw new Error(r.d.error||r.s);
    const {datos,version}=r.d;
    let mio=paquete();const base=M.base?JSON.parse(M.base):null;
    const cambiado=J(mio)!==M.base,nuevo=version!==M.version;
    if(datos){
      if(nuevo){
        adoptar((base&&!cambiado)||(!base&&vacio(mio))?datos:unir(base,mio,datos));
        mio=paquete();
        if(J(mio)===J(datos)){M.version=version;M.base=J(mio);anotar();return}
      }else if(!cambiado)return;
    }
    const texto=J(mio),g=await pedir('/progreso','PUT',{version:datos?version:0,datos:JSON.parse(texto)});
    if(g.s===200){M.version=g.d.version;M.base=texto;anotar();return}
    if(g.s!==409)throw new Error(g.d.error||g.s);
  }
}
/* nunca dos sincronizaciones a la vez */
function sincronizar(){
  if(!M.token)return Promise.resolve();
  if(cola){otra=true;return cola}
  cola=(async()=>{
    try{do{otra=false;await unaVez()}while(otra&&M.token);M.hora=Date.now();estado='';anotar()}
    catch(e){estado='Sin conexión: se guardará al volver';console.warn(e)}
    finally{cola=null;if(location.hash==='#ajustes'&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))render(true)}
  })();
  return cola;
}

async function entrar(f){
  const usuario=String(f.get('usuario')).trim().toLowerCase(),clave=String(f.get('clave'));
  const aviso=t=>{const a=$('#aviso');if(a)a.textContent=t};
  if(!/^[a-z0-9._-]{3,30}$/.test(usuario))return aviso('Usuario: de 3 a 30 letras o números, sin espacios ni acentos.');
  if(clave.length<6)return aviso('La contraseña debe tener al menos 6 caracteres.');
  if(alta&&clave!==f.get('clave2'))return aviso('Las dos contraseñas no coinciden.');
  const otroDueno=M.dueno&&M.dueno!==usuario&&!vacio(paquete());
  if(otroDueno&&!confirm(`Este aparato tiene el progreso de «${M.dueno}». Se cambiará por el de «${usuario}». ¿Continuar?`))return;
  const b=$('#accf button[type=submit]');b.disabled=true;aviso('Conectando…');
  try{
    delete M.token;
    const r=await pedir(alta?'/alta':'/entrar','POST',{usuario,clave:await derivar(usuario,clave),...(alta?{codigo:String(f.get('codigo')).trim()}:{})});
    if(!r.d.token){aviso(r.d.error||'No se ha podido entrar');return}
    if(otroDueno){S={...structuredClone(DEF),docs:S.docs,cfg:{...DEF.cfg,letra:S.cfg.letra,lectura:S.cfg.lectura}};await tx('kv','readwrite',s=>s.put(S,'state'))}
    M={usuario,dueno:usuario,token:r.d.token,...(M.dueno===usuario?{version:M.version,base:M.base}:{})};anotar();
    await sincronizar();alta=false;go('inicio');toast('Hola, '+usuario);
  }catch{aviso('Sin conexión. Inténtalo de nuevo o sigue sin conexión.')}
  finally{b.disabled=false}
}
async function salir(){
  if(!confirm('El progreso se queda en este aparato. ¿Cerrar la sesión?'))return;
  await sincronizar();
  try{await pedir('/salir','POST',{})}catch{}
  M={dueno:M.dueno,version:M.version,base:M.base,omitir:true};anotar();render();
}

V.acceso=()=>`<form id="accf" class="acceso" novalidate>
  <img class="aro" src="icons/icono-512.png" alt="">
  <div class="brand"><span>MaRiaD<em>oP</em></span></div>
  <div class="lema">Tu plaza, paso a paso</div>
  <input name="usuario" type="text" placeholder="Usuario" aria-label="Usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" value="${esc(M.usuario||M.dueno||'')}">
  <input name="clave" type="password" placeholder="Contraseña" aria-label="Contraseña" autocomplete="${alta?'new-password':'current-password'}" maxlength="100">
  ${alta?`<input name="clave2" type="password" placeholder="Repite la contraseña" aria-label="Repite la contraseña" autocomplete="new-password" maxlength="100">
  <input name="codigo" type="text" placeholder="Código de invitación" aria-label="Código de invitación" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="80">
  <div class="mut">Apunta la contraseña: no hay correo para recuperarla.</div>`:''}
  <div id="aviso" role="alert"></div>
  <button class="btn gold" type="submit">${alta?'Crear usuario':'Entrar'}</button>
  <button class="btn line" type="button" data-act="sinred">Seguir sin conexión</button>
  <button class="enlace" type="button" data-act="modoalta">${alta?'Ya tengo usuario':'Tengo un código de invitación'}</button>
</form>`;

Object.assign(ACT,{
  sinred:()=>{M.omitir=true;anotar();go('inicio')},
  modoalta:()=>{alta=!alta;render()},
  sincro:async()=>{await sincronizar();toast(estado||'Progreso guardado')},
  salir
});
document.addEventListener('submit',e=>{if(e.target.id==='accf')entrar(new FormData(e.target))});
document.addEventListener('visibilitychange',()=>sincronizar());
addEventListener('online',()=>sincronizar());
setInterval(()=>{if(!document.hidden&&M.token&&J(paquete())!==M.base)sincronizar()},60000);

window.Nube={
  tocar(){if(!M.token)return;clearTimeout(reloj);reloj=setTimeout(sincronizar,4000)},
  inicio(){if(M.token)sincronizar();else if(!M.omitir&&['','#inicio'].includes(location.hash)){location.hash='acceso'}},
  olvidar(){if(M.token)pedir('/salir','POST',{}).catch(()=>{});M={omitir:true};anotar()},
  tarjeta(){return `<div class="sec">Mi cuenta</div><div class="card col">${M.token?`<b>${esc(M.usuario)}</b><span class="mut">${estado||(M.hora?'Guardado '+new Date(M.hora).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Guardando…')}</span><div class="grid"><button class="btn gold" data-act="sincro">Guardar ahora</button><button class="btn line" data-act="salir">Salir</button></div>`:`<span class="mut">Entra para tener tu progreso en todos tus aparatos.</span><button class="btn gold" data-go="acceso">Entrar o crear usuario</button>`}</div>`}
};
})();
