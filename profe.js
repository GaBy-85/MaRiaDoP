'use strict';
/* MaRiaDoP · profesor IA. La pregunta va a tu Cloudflare con el resumen del tema y los artículos relacionados. */
(()=>{
const chats={};let pensando=null,borrador='',ultimo=null,pregunta='';
const birrete=s=>ic('profe',s,'#f1d9a0');
const llano=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const VACIAS=new Set('que como cual cuales cuando donde para pero porque sobre entre desde hasta este esta estos estas esos esas tiene tienen puede pueden hacer entiendo diferencia explica explicame ejemplo preguntas facil articulo articulos tema segun cada otro otra los las una unos unas del con por'.split(' '));
const raices=s=>[...new Set(llano(s).match(/[a-z]{4,}/g)||[])].filter(w=>!VACIAS.has(w)).map(w=>w.slice(0,6));

/* artículos del tema que más se parecen a la pregunta (o que se citan por su número) */
function articulos(n,texto){
  const tp=Z.topics[n]||{def:[],full:[]},leyes=[...new Set([...(tp.full||[]).map(x=>x[0]),...(tp.def||[])])].filter(k=>Z.laws[k]);
  const dentro={};for(const [k,l] of tp.full||[])(dentro[k]||(dentro[k]=new Set())),l.forEach(x=>dentro[k].add(x));
  const todos=[];for(const k of leyes){const l=Z.laws[k];for(const x of l.o)if(l.a[x])todos.push({k,x,tit:llano(l.a[x][0]+' '+l.a[x][2]),cuerpo:llano(l.a[x][1].join(' ')),propio:!dentro[k]||dentro[k].has(x)})}
  const r=raices(texto),peso=r.map(w=>Math.log(1+todos.length/(1+todos.filter(a=>a.cuerpo.includes(w)||a.tit.includes(w)).length)));
  const citados=new Set([...llano(texto).matchAll(/art(?:iculos?|s?\.?)\s*(\d+)/g)].map(m=>m[1]));
  for(const a of todos){
    a.nota=r.reduce((s,w,i)=>s+(a.tit.includes(w)?3*peso[i]:0)+(a.cuerpo.includes(w)?peso[i]*Math.min(3,a.cuerpo.split(w).length-1):0),0)/Math.sqrt(1+a.cuerpo.length/1500)*(a.propio?1.5:1);
    if(citados.has(a.x))a.nota+=1000;
  }
  let usado=0;const out=[];
  for(const a of todos.filter(a=>a.nota>0).sort((p,q)=>q.nota-p.nota)){
    const l=Z.laws[a.k],t=`Artículo ${a.x} ${l.s}${l.a[a.x][0]?' ('+l.a[a.x][0]+')':''}: ${l.a[a.x][1].join(' ').slice(0,2500)}`;
    if(usado+t.length>11000)continue;
    out.push(t);usado+=t.length;if(out.length>=8)break;
  }
  return out.join('\n\n');
}
function contexto(n,texto){
  const t=topic(n),resumen=t.th.map(x=>x.md).join('\n').slice(0,6000);
  return `TEMA ${t.n}: ${t.t}\n\nRESUMEN:\n${resumen}\n\nARTÍCULOS DE LA LEY:\n${articulos(t.n,texto)}`;
}

async function preguntar(n,texto){
  texto=texto.trim().slice(0,800);if(!texto||pensando)return;
  const c=chats[n]||(chats[n]=[]);c.push({rol:'yo',texto});borrador='';ultimo=n;pensando=n;pinta(n);
  try{
    /* para "más fácil" o "ejemplo" hace falta buscar también con lo anterior */
    const busca=c.filter(m=>m.rol==='yo').slice(-3).map(m=>m.texto).join(' ');
    const r=await Nube.pedir('/profesor','POST',{contexto:contexto(n,busca),mensajes:c.filter(m=>!m.error).slice(-6).map(({rol,texto})=>({rol,texto:texto.slice(0,3000)}))},90000);
    if(r.s===401)throw new Error('La sesión ha caducado. Cierra sesión en Ajustes y vuelve a entrar.');
    if(!r.d.texto)throw new Error(r.d.error||'El profesor no ha contestado. Prueba otra vez.');
    c.push({rol:'profe',texto:r.d.texto});
  }catch(e){c.push({rol:'profe',error:true,texto:e.name==='TypeError'||e.name==='TimeoutError'?'No hay conexión o ha tardado demasiado. El profesor necesita internet.':e.message})}
  pensando=null;pinta(n);
}
function pinta(n){
  if(location.hash!=='#profesor/'+n)return;
  render(true);setTimeout(()=>{const u=[...document.querySelectorAll('.chat>*')].pop();u?.scrollIntoView({block:u.classList.contains('yo')?'end':'start',behavior:'smooth'})},60);
}
/* abre Claude o ChatGPT con la pregunta ya escrita (y la deja copiada por si llega vacío) */
const GENERICAS=/^(explícamelo más fácil|ponme un ejemplo práctico|hazme 5 preguntas)/i;
const FUERA={claude:['Claude','https://claude.ai/new?q=','Cl'],chatgpt:['ChatGPT','https://chatgpt.com/?q=','Gp']};
function consulta(n){
  const t=topic(n),mias=(chats[n]||[]).filter(m=>m.rol==='yo').map(m=>m.texto);
  let q=borrador.trim();
  if(!q){ /* la última duda de verdad y, si pulsaste "ejemplo" o "más fácil", también eso */
    const duda=[...mias].reverse().find(x=>!GENERICAS.test(x)),ultima=mias[mias.length-1];
    q=[duda,ultima!==duda?ultima:null].filter(Boolean).join('. ');
  }
  return `Oposición de auxiliar administrativo de ayuntamiento (España). Tema: ${t.t}. Responde con normativa vigente citando el artículo: ${q||'¿qué es lo que más cae en el examen?'}`;
}
/* son enlaces de verdad para que el iPad pueda abrir la aplicación; si subes icons/claude.png o chatgpt.png, se ven */
const fuera=n=>`<div class="mut centro-ia">¿No te convence? Pregunta fuera</div><div class="grid">${Object.entries(FUERA).map(([k,[nombre,url,sigla]])=>`<a class="ia ${k}" data-ia="${k}" data-t="${n}" href="${url+encodeURIComponent(consulta(n))}" target="_blank" rel="noopener"><i>${sigla}<img src="icons/${k}.png" alt="" onerror="this.remove()"></i>${nombre} ↗</a>`).join('')}</div>`;
document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[data-ia]');if(!a)return;
  const p=consulta(+a.dataset.t);
  a.href=FUERA[a.dataset.ia][1]+encodeURIComponent(p);
  navigator.clipboard?.writeText(p).catch(()=>{});
});

V.profesor=n=>{
  const t=topic(n)||topic(ultimo)||topic(today().t),c=chats[t.n]||[];ultimo=t.n;
  if(!topic(n))history.replaceState(null,'','#profesor/'+t.n);
  setTimeout(()=>{document.querySelectorAll('.chat .profe .texto-ia').forEach(e=>{if(!e.querySelector('button.ref'))linkRefs(e,t.n)})});
  return `<div class="cab"><i class="sello">${birrete(24)}</i><div class="grow"><h1>Profe</h1><span>Preguntando sobre el tema ${t.n}</span></div><img class="avatar" src="icons/icono-192.png" alt=""></div>
  <select id="ptema" aria-label="Tema sobre el que preguntas">${(topics().some(x=>x.n===t.n)?topics():[t,...topics()]).map(x=>`<option value="${x.n}"${x.n===t.n?' selected':''}>Tema ${x.n} · ${esc(x.t)}</option>`).join('')}</select>
  <div class="chat">${c.length?'':'<div class="card mut">Pregunta lo que no entiendas de este tema. Te lo explico con el resumen y el texto de la ley.</div>'}
  ${c.map(m=>m.rol==='yo'?`<div class="yo">${esc(m.texto)}</div>`:`<div class="card profe" data-t="${t.n}"><div class="quien"><span>${birrete(18)}</span><b>Profesor</b></div><div class="texto-ia">${m.error?`<p>${esc(m.texto)}</p>`:md(m.texto.replace(/^#{1,2}\s/gm,'### ').replace(/^\s*-{3,}\s*$/gm,'').replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?![*\w])/g,'$1$2'))}</div></div>`).join('')}
  ${pensando===t.n?'<div class="card profe pensando"><i></i><i></i><i></i> <span class="mut">Pensando…</span></div>':''}</div>
  <div class="pistas">${[['Más fácil','Explícamelo más fácil'],['Ejemplo','Ponme un ejemplo práctico'],['5 preguntas','Hazme 5 preguntas tipo test sobre esto, con las soluciones al final']].map(([l,q])=>`<button data-act="pista" data-q="${q}" data-t="${t.n}" ${c.length?'':'hidden'}>${l}</button>`).join('')}</div>
  ${fuera(t.n)}
  <div class="mut centro">La IA puede equivocarse: comprueba el artículo.</div>
  <form id="duda" data-t="${t.n}"><input name="q" maxlength="800" placeholder="Escribe tu duda…" aria-label="Escribe tu duda" autocomplete="off" value="${esc(borrador)}" enterkeyhint="send"><button type="submit" aria-label="Enviar" ${pensando?'disabled':''}>→</button></form>`;
};
/* botón flotante en cada tema y ventana para escribir la duda */
const quita=id=>document.getElementById(id)?.remove();
function cierra(){quita('dudapop');document.body.classList.remove('preguntando')}
function flota(v,a){
  const t=v==='tema'?topic(a):null,p=document.getElementById('dudapop');
  if(p&&(!t||+p.dataset.t!==t.n))cierra();
  quita('pfab');
  if(!t)return;
  document.body.insertAdjacentHTML('beforeend',`<button id="pfab" data-act="duda" data-t="${t.n}"><i>${ic('profe',20,'#1a1405')}</i><b>Pregúntale al profe</b></button>`);
}
function abre(n){
  cierra();
  document.body.insertAdjacentHTML('beforeend',`<div id="dudapop" data-t="${n}" role="dialog" aria-modal="true" aria-label="Pregúntale al profe"><form id="dudaf" data-t="${n}">
    <div class="cab"><i class="sello">${birrete(22)}</i><div class="grow"><b>Pregúntale al profe</b><span>Tema ${n}</span></div><button type="button" class="icon" data-act="cierraduda" aria-label="Cerrar">✕</button></div>
    <textarea name="q" maxlength="800" rows="3" placeholder="¿Qué no entiendes?" aria-label="Escribe tu duda" enterkeyhint="send">${esc(pregunta)}</textarea>
    <button type="submit" class="btn gold">Preguntar →</button></form></div>`);
  document.body.classList.add('preguntando');
  document.querySelector('#dudaf textarea').focus();
}
function envia(f){
  const q=f.elements.q.value.trim(),n=+f.dataset.t;
  if(!q){f.elements.q.focus();return}
  if(pensando){toast('El profesor aún está contestando. Espera un momento.');return}
  pregunta='';cierra();location.hash='profesor/'+n;preguntar(n,q);
}
document.addEventListener('submit',e=>{if(e.target.id==='dudaf'){e.preventDefault();envia(e.target)}});
document.addEventListener('input',e=>{if(e.target.closest?.('#dudaf'))pregunta=e.target.value});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')cierra();
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.target.closest?.('#dudaf')){e.preventDefault();envia(e.target.form)}
});
document.addEventListener('click',e=>{if(e.target.id==='dudapop')cierra()});
document.addEventListener('change',e=>{if(e.target.id==='ptema')location.hash='profesor/'+e.target.value});
window.Profe={flota};
Object.assign(ACT,{duda:b=>abre(+b.dataset.t),cierraduda:cierra,pista:b=>preguntar(+b.dataset.t,b.dataset.q)});
document.addEventListener('submit',e=>{if(e.target.id!=='duda')return;const i=e.target.elements.q;i.blur();preguntar(+e.target.dataset.t,i.value)});
document.addEventListener('input',e=>{if(e.target.closest?.('#duda'))borrador=e.target.value});
})();
