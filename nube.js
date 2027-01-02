'use strict';
/* MaRiaDoP · usuario, progreso guardado y temario privado (Cloudflare). Los PDF nunca van a GitHub. */
(()=>{
const API='https://mariadop-api.ggomser.workers.dev';
const CLAVE='mariadop-nube';
const leer=()=>{try{return JSON.parse(localStorage.getItem(CLAVE))||{}}catch{return {}}};
let M=leer(),alta=false,reloj=null,cola=null,otra=false,estado='';
const anotar=()=>{try{localStorage.setItem(CLAVE,JSON.stringify(M))}catch{}};

async function pedir(ruta,metodo='GET',cuerpo,espera=15000){
  const h={};if(cuerpo)h['Content-Type']='application/json';if(M.token)h.Authorization='Bearer '+M.token;
  const r=await fetch(API+ruta,{method:metodo,headers:h,body:cuerpo&&JSON.stringify(cuerpo),signal:AbortSignal.timeout(espera)});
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
  return {v:1,cfg,studied:S.studied,qs:S.qs,log:S.log,tests:S.tests,events:S.events,answers:S.answers,fav:S.fav,sigue:S.sigue,day:S.day};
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
    fav:unir3(base.fav,a.fav,b.fav),
    sigue:unir3(base.sigue,a.sigue,b.sigue),
    day};
}
const vacio=p=>![p.studied,p.qs,p.log,p.answers,p.fav,p.sigue].some(o=>Object.keys(o||{}).length)&&!p.tests.length&&!p.events.length&&J(p.cfg)===J((({letra,lectura,...c})=>c)(DEF.cfg));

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
    if(r.s===401){delete M.token;anotar();toast('La sesión ha caducado. Vuelve a entrar');go('acceso');return}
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
    await sincronizar();alta=false;go('inicio');toast('Hola, '+usuario);temarioAuto();
  }catch{aviso('Sin conexión. Para entrar por primera vez necesitas internet.')}
  finally{b.disabled=false}
}
async function salir(){
  if(!confirm('¿Cerrar la sesión? Para volver a entrar necesitarás conexión.'))return;
  await sincronizar();
  try{await pedir('/salir','POST',{})}catch{}
  M={dueno:M.dueno,version:M.version,base:M.base};anotar();go('acceso');
}

/* ---------- temario en PDF (almacén privado) ---------- */
const TROZO=20*1024*1024;
let nube=null,paso=null,trabajando=false; /* índice remoto (null: sin acceso o sin consultar) */
const leerPdf=a=>tx('pdf','readonly',s=>s.get(a));
const cabAuth=t=>({Authorization:'Bearer '+M.token,...(t?{'Content-Type':t}:{})});
async function trozo(url,opc={}){
  for(let i=0;;i++){
    try{const r=await fetch(API+url,{...opc,signal:AbortSignal.timeout(300000)});if(r.ok)return r;throw new Error((await r.json().catch(()=>({}))).error||'Error '+r.status)}
    catch(e){if(i>=2)throw e;await new Promise(f=>setTimeout(f,2000*(i+1)))}
  }
}
const pinta=()=>{const e=$('#nubepdf');if(e)e.innerHTML=cuerpoTemario()};
const avanza=(verbo,hecho,total)=>{paso={verbo,pct:total?Math.min(100,Math.round(hecho/total*100)):0};pinta()};
const misDocs=()=>S.docs.map(d=>d.archivo).sort().join('|');
const susDocs=()=>(nube?.docs||[]).map(d=>d.archivo).sort().join('|');
function cuerpoTemario(){
  if(paso)return `<b>☁️ ${paso.verbo} temario…</b><div class="barra"><i style="width:${paso.pct}%"></i></div><span class="mut">${paso.pct} % · no cierres la app</span>`;
  if(!nube)return '';
  const mb=Math.round((nube.docs||[]).reduce((a,d)=>a+d.bytes,0)/1048576);
  if(nube.docs&&!S.docs.length)return `<b>☁️ Temario en la nube</b><span class="mut">Todavía no está en este aparato.</span><button class="btn gold" data-act="bajar">Descargar (${mb} MB)</button>`;
  if(S.docs.length&&misDocs()!==susDocs())return `<b>📘 Temario en PDF</b><span class="mut">Está en este aparato. ${nube.docs?'El de la nube es distinto.':'Aún no está en la nube.'}</span><button class="btn gold" data-act="subir">Subir a la nube</button>${nube.docs?`<button class="btn line" data-act="bajar">Descargar el de la nube (${mb} MB)</button>`:''}`;
  if(S.docs.length)return `<b>✅ Temario guardado</b><span class="mut">En este aparato y en la nube. Funciona sin internet.</span><button class="btn line" data-act="bajar">Volver a descargar</button>`;
  return `<b>📘 Temario en PDF</b><span class="mut">Importa una vez el paquete y podrás subirlo a la nube.</span>`;
}
async function consultar(){
  nube=null;if(!M.token)return;
  try{const r=await pedir('/temario');if(r.s===200)nube=r.d}catch{}
  pinta();
}
async function subir(){
  if(trabajando||!S.docs.length)return;trabajando=true;
  try{
    const envio=String(Date.now()),docs=[],blobs=[];
    for(const d of S.docs){const b=await leerPdf(d.archivo);if(!b)throw new Error('Falta un PDF. Vuelve a importar el paquete');blobs.push(b)}
    const total=blobs.reduce((a,b)=>a+b.size,0);let hecho=0;avanza('Subiendo',0,total);
    for(const [i,d] of S.docs.entries()){
      const b=blobs[i],partes=Math.max(1,Math.ceil(b.size/TROZO));
      for(let p=0;p<partes;p++){
        const datos=await b.slice(p*TROZO,(p+1)*TROZO).arrayBuffer();
        await trozo(`/temario/pdf/${envio}/${i}/${p}`,{method:'PUT',headers:cabAuth('application/octet-stream'),body:datos});
        hecho+=datos.byteLength;avanza('Subiendo',hecho,total);
      }
      docs.push({...d,partes,bytes:b.size});
    }
    await trozo('/temario',{method:'PUT',headers:cabAuth('application/json'),body:JSON.stringify({envio,docs})});
    nube={envio,docs};M.temario=envio;anotar();toast('Temario subido a la nube');
  }catch(e){console.warn(e);toast('No se ha podido subir: '+e.message)}
  finally{trabajando=false;paso=null;pinta()}
}
/* si se corta, al repetir se saltan los PDF que ya llegaron de ese mismo envío */
async function bajar(todo){
  if(trabajando||!nube?.docs)return;trabajando=true;
  const {envio,docs}=nube;
  try{
    navigator.storage?.persist?.();
    if(todo||M.bajando!==envio){M.bajando=envio;M.listos=[];anotar()}
    const total=docs.reduce((a,d)=>a+d.bytes,0);let hecho=0;avanza('Descargando',0,total);
    for(const [i,d] of docs.entries()){
      const ya=M.listos.includes(i)&&await leerPdf(d.archivo);
      if(!ya){
        const partes=[];let n=0;
        for(let p=0;p<d.partes;p++){const b=await (await trozo(`/temario/pdf/${envio}/${i}/${p}`,{headers:cabAuth()})).arrayBuffer();partes.push(b);n+=b.byteLength;avanza('Descargando',hecho+n,total)}
        if(n!==d.bytes)throw new Error('Archivo incompleto');
        await tx('pdf','readwrite',s=>s.put(new Blob(partes,{type:'application/pdf'}),d.archivo));
        M.listos.push(i);anotar();
      }
      hecho+=d.bytes;avanza('Descargando',hecho,total);
    }
    S.docs=docs.map(({partes,bytes,...d})=>d);delete M.bajando;delete M.listos;M.temario=envio;anotar();
    await save();toast('Temario guardado en este aparato');
    if(!location.hash.startsWith('#quiz')&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))render(true);
  }catch(e){console.warn(e);toast('Descarga interrumpida. Se puede continuar en Ajustes → Datos y copias')}
  finally{trabajando=false;paso=null;pinta()}
}
/* al entrar: si este aparato no tiene el temario (o quedó a medias), se descarga solo */
async function temarioAuto(){
  await consultar();
  if(nube?.docs&&(!S.docs.length||M.bajando===nube.envio)){toast('Descargando el temario…');await bajar()}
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
  <button class="enlace" type="button" data-act="modoalta">${alta?'Ya tengo usuario':'Tengo un código de invitación'}</button>
</form>`;

Object.assign(ACT,{
  modoalta:()=>{alta=!alta;render()},
  sincro:async()=>{await sincronizar();toast(estado||'Progreso guardado')},
  salir,subir,
  bajar:()=>bajar(!M.bajando)
});
document.addEventListener('submit',e=>{if(e.target.id==='accf')entrar(new FormData(e.target))});
document.addEventListener('visibilitychange',()=>sincronizar());
addEventListener('online',()=>sincronizar());
setInterval(()=>{if(!document.hidden&&M.token&&J(paquete())!==M.base)sincronizar()},60000);

window.Nube={
  pedir,
  tocar(){if(!M.token)return;clearTimeout(reloj);reloj=setTimeout(sincronizar,4000)},
  dentro:()=>!!M.token,
  inicio(){if(M.token){sincronizar();temarioAuto()}},
  temario(){if(!trabajando)setTimeout(consultar);return `<div class="card col" id="nubepdf">${cuerpoTemario()}</div>`},
  olvidar(){if(M.token)pedir('/salir','POST',{}).catch(()=>{});M={};anotar()},
  tarjeta(){return `<div class="sec">Mi cuenta</div><div class="card col"><b>${esc(M.usuario)}</b><span class="mut">${estado||(M.hora?'Guardado '+new Date(M.hora).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Guardando…')}</span><div class="grid"><button class="btn gold" data-act="sincro">Guardar ahora</button><button class="btn line" data-act="salir">Salir</button></div></div>`}
};
})();
