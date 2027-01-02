'use strict';
/* ---------- almacenamiento ---------- */
let db;
const openDB=()=>new Promise((ok,ko)=>{const r=indexedDB.open('mariadop',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('pdf')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const tx=(store,mode,fn)=>new Promise((ok,ko)=>{const t=db.transaction(store,mode);const r=fn(t.objectStore(store));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>ko(t.error)});
const DEF={v:1,cfg:{nombre:'',conv:'orihuela',fecha:'',pen:3,min:60,rest:[0],letra:0,lectura:'a4'},studied:{},qs:{},log:{},tests:[],events:[],answers:{},fav:{},sigue:{},day:null,docs:[]};
let S=structuredClone(DEF),T=[],O={mun:[],q:[]};
const save=()=>tx('kv','readwrite',s=>s.put(S,'state')).then(()=>window.Nube?.tocar()).catch(()=>toast('No se ha podido guardar en el iPhone'));

/* ---------- utilidades ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fdate=s=>new Date(s+'T12:00').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const num=(n,d=1)=>n.toLocaleString('es-ES',{maximumFractionDigits:d});
function toast(m){const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=m;document.body.append(d);setTimeout(()=>d.remove(),3200)}
const ICON={bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',profe:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',home:'<path d="M3 11l9-8 9 8M5 10v11h5v-6h4v6h5V10"/>',book:'<path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zM12 6v14"/>',test:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12l3 3 5-6"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',chart:'<path d="M5 20v-6M10 20V8M15 20v-9M20 20V5M3 21h19"/>',gear:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',doc:'<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>',pen:'<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>',shuffle:'<path d="M3 7h3l10 10h5M3 17h3l3-3M13 10l3-3h5M18 4l3 3-3 3M18 14l3 3-3 3"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',redo:'<path d="M4 12a8 8 0 1 0 3-6M4 4v4h4"/>'};
const ic=(n,s=22,c='currentColor')=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${ICON[n]}</svg>`;
const mdi=s=>md(s).replace(/^<div class="text">|<\/div>$/g,'').replace(/<\/?p>/g,'');
function md(src){
  const inl=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g,'$1');
  let out='',list=null,table=[];
  const endL=()=>{if(list){out+=`</${list}>`;list=null}};
  const endT=()=>{if(!table.length)return;const rows=table.filter(r=>!/^\|[\s:|-]+\|$/.test(r)).map(r=>r.slice(1,-1).split('|'));out+='<div class="scroll"><table>'+rows.map((r,i)=>'<tr>'+r.map(c=>i?`<td>${inl(c.trim())}</td>`:`<th>${inl(c.trim())}</th>`).join('')+'</tr>').join('')+'</table></div>';table=[]};
  for(const l of (src||'').split('\n')){
    const t=l.trim();
    if(t.startsWith('|')){endL();table.push(t);continue}endT();
    let m;
    if(!t||t.startsWith('<?')){endL();continue}
    if(m=t.match(/^(#{3,4})\s+(.*)/)){endL();out+=`<h3>${inl(m[2])}</h3>`}
    else if(m=t.match(/^[-*]\s+(.*)/)){if(list!=='ul'){endL();out+='<ul>';list='ul'}out+=`<li>${inl(m[1])}</li>`}
    else if(m=t.match(/^(\d+)\.\s+(.*)/)){if(list!=='ol'){endL();out+=`<ol start="${m[1]}">`;list='ol'}out+=`<li>${inl(m[2])}</li>`}
    else{endL();out+=`<p>${inl(t)}</p>`}
  }
  endL();endT();return `<div class="text">${out}</div>`;
}

/* ---------- datos derivados ---------- */
const CONV={orihuela:{n:'Orihuela',skip:[14,18,19],sim:50,min:90,pts:0.6,max:30},albatera:{n:'Albatera',skip:[21,22],sim:75,min:85,pts:0.4,max:30}};
const conv=()=>CONV[S.cfg.conv];
const topics=()=>T.filter(t=>!conv().skip.includes(t.n));
const topic=n=>T.find(t=>t.n===+n);
const progress=()=>{const l=topics();return{done:l.filter(t=>S.studied[t.n]).length,total:l.length}};
const logDay=(d=iso())=>S.log[d]||(S.log[d]={sec:0,q:0,ok:0});
const topicAcc=n=>{let s=0,o=0;for(const k in S.qs)if(k.split(':')[0]==n){s+=S.qs[k].s;o+=S.qs[k].o}return s?{s,p:Math.round(o/s*100)}:null};
function streak(){let n=0,d=new Date();if(!active(iso(d)))d.setDate(d.getDate()-1);for(;;){const k=iso(d);if(active(k))n++;else if(!S.cfg.rest.includes(d.getDay()))break;d.setDate(d.getDate()-1);if(n>999||d<new Date(2026,0,1))break}return n}
const active=k=>S.log[k]&&(S.log[k].q>0||S.log[k].sec>60);
function today(){
  const k=iso();
  if(!S.day||S.day.d!==k||S.day.c!==S.cfg.conv){
    const l=topics();const next=l.find(t=>!S.studied[t.n])||l[new Date().getDate()%l.length];
    S.day={d:k,c:S.cfg.conv,t:next.n,study:false,test:false,sup:false};save();
  }
  return S.day;
}
const nQ=()=>S.cfg.min<=30?10:S.cfg.min>=90?30:20;
const upcoming=()=>{const k=iso(),ev=S.events.filter(e=>e.d>=k);if(S.cfg.fecha>=k&&S.cfg.fecha)ev.push({d:S.cfg.fecha,h:'',t:'Examen de '+conv().n});return ev.sort((a,b)=>(a.d+a.h).localeCompare(b.d+b.h))};

/* ---------- navegación ---------- */
const TABS=[['inicio','Inicio','home'],['temario','Temario','book'],['tests','Tests','test'],['profesor','Profe','profe'],['progreso','Progreso','chart']];
let temaTab='resumen',temaN=null,quiz=null,timer=null,calM=null,calSel=null,studyFrom=null;
const go=h=>{location.hash=h};
const head=(t,back,right='')=>`<div class="top">${back?`<button class="icon" data-go="${back}" aria-label="Volver">←</button>`:''}<h1>${t}</h1>${right}</div>`;
const row=(o)=>`<button class="card row" ${o.attr}>${o.left||''}<span class="grow"><b>${o.t}</b>${o.s?`<span class="mut">${o.s}</span>`:''}${o.extra||''}</span><span class="mut" aria-hidden="true">›</span></button>`;
function flushStudy(){if(studyFrom){const s=Math.min(3600,(Date.now()-studyFrom)/1000|0);studyFrom=null;if(s>5){logDay().sec+=s;save()}}}
function render(keep){
  let [v='inicio',a]=location.hash.slice(1).split('/');
  if(window.Nube&&!Nube.dentro()){v='acceso';a=undefined;if(location.hash!=='#acceso')history.replaceState(null,'','#acceso')}
  else if(v==='acceso'){v='inicio';history.replaceState(null,'','#inicio')}
  flushStudy();clearInterval(timer);
  const y=scrollY;
  const view=V[v]||V.inicio;
  closeArt();
  const open=keep?[...document.querySelectorAll('details.art')].map(d=>d.open):[];
  $('#app').dataset.v=V[v]?v:'inicio';
  $('#app').innerHTML=view(a);
  linkView(v,a);
  document.querySelectorAll('details.art').forEach((d,i)=>{if(open[i])d.open=true});
  const sec={tema:'temario',supuesto:'tests',muni:'tests',quiz:'tests',ajustes:'inicio',datos:'inicio',plan:'inicio',avisos:'inicio',leyes:'temario',otros:'temario'}[v]||v;
  $('#nav').innerHTML=TABS.map(([k,l,i])=>`<button data-go="${k}" class="${k===sec?'on':''}${k==='tests'?' fab':''}"${k===sec?' aria-current="page"':''}>${k==='tests'?`<i>${ic('test',30,'#1a1405')}</i>`:ic(i)}<span>${l}</span></button>`).join('');
  window.Profe?.flota(v,a);
  if(v==='tema')studyFrom=Date.now();
  if(v==='quiz')tick();
  scrollTo(0,keep?y:0);
}
const V={};
/* los artículos solo se enlazan en preguntas ya contestadas, para no dar la respuesta */
/* que el paréntesis o el punto no salten de línea sin su artículo */
function pegarSignos(root){
  root.querySelectorAll('.hoja button.ref').forEach(b=>{
    const p=b.previousSibling,n=b.nextSibling,ini=p?.nodeType===3?p.data.match(/\($/):null,fin=n?.nodeType===3?n.data.match(/^[).,;:]+/):null;
    if(!ini&&!fin)return;
    const s=document.createElement('span');s.style.whiteSpace='nowrap';b.replaceWith(s);
    if(ini){p.data=p.data.slice(0,-1);s.append('(')}
    s.append(b);
    if(fin){n.data=n.data.slice(fin[0].length);s.append(fin[0])}
  });
}
function linkView(v,a){
  const app=$('#app');
  if(v==='tema'||v==='supuesto'){linkRefs(app,+a);pegarSignos(app)}
  else if(v==='quiz'&&quiz){
    if(quiz.done)app.querySelectorAll('.card[data-t]').forEach(c=>linkRefs(c,+c.dataset.t));
    else{const x=quiz.list[quiz.i];if(!tipoSim(quiz)&&x.a!==null)app.querySelectorAll('.card:not(.opt)').forEach(c=>linkRefs(c,x.t))}
  }
}

/* ---------- inicio ---------- */
V.inicio=()=>{
  const p=progress(),pct=Math.round(p.done/p.total*100),d=today(),t=topic(d.t);
  let sec=0,q=0,ok=0;for(const k in S.log){sec+=S.log[k].sec;q+=S.log[k].q;ok+=S.log[k].ok}
  const sims=S.tests.filter(x=>x.tipo==='sim');
  const left=S.cfg.fecha?Math.round((new Date(S.cfg.fecha+'T12:00')-new Date(iso()+'T12:00'))/864e5):null;
  const ev=upcoming()[0],rest=S.cfg.rest.includes(new Date().getDay());
  const week=[...Array(7)].map((_,i)=>{const x=new Date();x.setDate(x.getDate()-((x.getDay()+6)%7)+i);const k=iso(x);return{l:'LMXJVSD'[i],on:active(k),hoy:k===iso(),rest:S.cfg.rest.includes(x.getDay())}});
  const done=[d.study,d.test,d.sup].filter(Boolean).length;
  const hora=new Date().getHours(),saludo=hora<6?'Buenas noches':hora<14?'Buenos días':hora<21?'Buenas tardes':'Buenas noches';
  const stat=(i,col,v,l)=>`<div class="card stat" style="--c:${col}"><span class="chip">${ic(i,20,col)}</span><b>${v}</b><span class="mut">${l}</span></div>`;
  const quick=(cls,i,t,s,attr)=>`<button class="quick ${cls}" ${attr}><i class="gem">${ic(i,26,'#fff')}</i><span class="qt"><b>${t}</b><span>${s}</span></span></button>`;
  return `<div class="hero"><div class="top"><div class="brand"><img src="icons/icono-512.png" alt=""><span>MaRiaD<em>oP</em></span></div>
    ${window.Avisos?.boton()||''}<button class="icon" data-go="plan" aria-label="Agenda">${ic('cal',23)}</button><button class="icon" data-go="ajustes" aria-label="Ajustes">${ic('gear',23)}</button></div>
    <div class="hello"><span>${saludo}</span><h1>${S.cfg.nombre?esc(S.cfg.nombre):'¡A por tu plaza!'}</h1></div></div>
  ${rest&&!done?'<div class="card rest">Hoy es tu día de descanso. Si te apetece, aquí abajo tienes el plan.</div>':''}
  <div class="card mission"><div class="top"><div class="grow"><span class="sec">Mi misión de hoy</span><b style="font-size:17px">Tema ${t.n} · ${esc(t.t)}</b></div><div class="mini" style="background:conic-gradient(var(--gold) ${done/3*100}%,#22345c 0)"><span>${done}/3</span></div></div>
    <div class="tasks">${[[d.study,'book','#4da3ff','Estudiar',`data-go="tema/${t.n}"`],[d.test,'test','#35d49a',`Test ${nQ()}`,`data-act="test" data-t="${t.n}" data-day="1"`],[d.sup,'pen','#b18cff','Supuesto',`data-go="supuesto/${t.n}"`]].map(([ok,i,col,l,attr])=>`<button class="task${ok?' done':''}" ${attr} aria-label="${l}, ${ok?'hecho':'pendiente'}"><span class="chip" style="--c:${col}">${ok?'✓':ic(i,20,col)}</span><span>${l}</span></button>`).join('')}</div></div>
  <button class="profe-card" data-go="profesor/${t.n}"><i>${ic('profe',24,'#e6c98d')}</i><span><b>Pregunta a tu profesor</b><span>Dudas sobre el tema de hoy</span></span></button>
  <div class="grid">${quick('q1','bolt','Test rápido','10 preguntas','data-act="quick"')}${quick('q2','clock','Simulacro',conv().sim+' preguntas','data-act="sim"')}${quick('q3','book','Temario',p.total+' temas','data-go="temario"')}${quick('q4','redo','Mis fallos',failed().length+' por repasar','data-act="fails"')}</div>
  <button class="count" data-go="ajustes">${left===null?`<span class="big">${ic('cal',34,'#1a1405')}</span><span class="grow"><b>Pon la fecha del examen</b><span>Para ver la cuenta atrás</span></span>`:left<0?`<span class="grow"><b>El examen ya pasó</b><span>Pon la siguiente fecha</span></span>`:`<span class="big">${left||'¡Hoy!'}</span><span class="grow"><b>${left===0?'Es el examen':left===1?'día para el examen':'días para el examen'}</b><span>${conv().n} · ${fdate(S.cfg.fecha)}</span></span>`}<span aria-hidden="true">›</span></button>
  <div class="card row"><div class="ring" style="background:conic-gradient(var(--gr) ${pct}%,#1d2c4f 0)"><span>${pct}%</span></div><div class="grow"><b>Temario completado</b><span class="mut">${p.done} de ${p.total} temas · ${conv().n}</span></div></div>
  <div class="card"><div class="top"><b class="grow">Mi semana</b><span style="color:var(--or);font-weight:800">${streak()} de racha</span></div><div class="week">${week.map(w=>`<span><i class="${w.on?'on':''}${w.hoy?' hoy':''}">${w.on?'✓':w.rest?'–':''}</i>${w.l}</span>`).join('')}</div></div>
  <div class="stats s3">${stat('clock','#ff9f43',sec<3600?Math.round(sec/60)+' min':num(sec/3600)+' h','estudio')}${stat('test','#35d49a',q?Math.round(ok/q*100)+'%':'–','aciertos')}${stat('chart','#4da3ff',sims.length?num(sims.at(-1).nota):'–','nota simulacro')}</div>
  ${row({attr:'data-go="plan"',left:ic('cal',28,'#4da3ff'),t:ev?'Siguiente: '+esc(ev.t):'No hay nada apuntado',s:ev?fdate(ev.d)+(ev.h?' · '+ev.h:''):'Toca para anotar en tu agenda'})}`;
};

/* ---------- temario ---------- */
V.temario=()=>{
  const p=progress();
  return head('Temario','',`<button class="icon" data-go="leyes" aria-label="Legislación">${ic('doc')}</button>`)+
  `<div class="card"><b>${p.done} de ${p.total} temas estudiados · ${conv().n}</b><div class="bar"><i style="width:${p.done/p.total*100}%;background:var(--gr)"></i></div></div>`+
  topics().map(t=>{const a=topicAcc(t.n),c=S.studied[t.n]?'var(--gr)':a?'var(--bl)':'var(--pu)';return row({attr:`data-go="tema/${t.n}"`,left:`<span class="dot" style="background:${c}">${t.n}</span>`,t:esc(t.t),s:(S.studied[t.n]?'Estudiado':'Pendiente')+(a?` · ${a.p}% aciertos`:'')})}).join('')+
  row({attr:'data-go="otros"',left:ic('doc',28,'#f3c566'),t:'Exámenes de otros años',s:S.docs.filter(d=>d.tema===23).length+' documentos'})+
  `<div class="mut">Los números son los del índice de estudio, no los de las bases.</div>`;
};
const docList=n=>{const l=S.docs.filter(d=>d.tema===n);if(!l.length)return `<div class="card mut">${S.docs.length?'No hay PDF de este tema.':'Todavía no has importado el paquete de PDF.'} ${S.docs.length?'':'<button class="btn line" data-go="datos" style="margin-top:8px">Importar paquete</button>'}</div>`;
  const order=['temario','esquema','test','supuesto','examen'];
  return l.slice().sort((a,b)=>order.indexOf(a.tipo)-order.indexOf(b.tipo)).map(d=>row({attr:`data-pdf="${esc(d.archivo)}"`,left:ic('doc',26,'#4da3ff'),t:esc(d.titulo),s:d.tipo})).join('')};
V.tema=n=>{
  const t=topic(n);if(!t)return V.temario();
  if(temaN!==t.n){temaN=t.n;temaTab='resumen'}
  const full=temaTab==='completo',tp=Z.topics[t.n]||{full:[]};
  const sum=t.th.map(x=>{const k=/^Ampliación.*Defensor/.test(x.t)?'dp':lawBefore(x.t);return `<div${k&&k!=='?'?` data-law="${k}"`:''}>`+(t.th.length>1?`<h2>${esc(x.t.replace(/^temario\.\s*/i,'').replace(/^\p{Ll}/u,c=>c.toUpperCase()))}</h2>`:'')+md(x.md)+'</div>'}).join('');
  return head('Tema '+t.n,'temario')+`<h2>${esc(t.t)}</h2>`+
  `<div class="grid"><button class="btn gold" data-act="test" data-t="${t.n}">Hacer test</button><button class="btn line" data-go="supuesto/${t.n}">Supuesto</button></div>`+
  `<div class="seg tabs" role="group" aria-label="Versión del tema">${[['resumen','Resumen'],['completo','Tema completo']].map(([k,l])=>`<button class="${temaTab===k?'on':''}" data-act="temaTab" data-k="${k}" aria-pressed="${temaTab===k}">${l}</button>`).join('')}</div>`+
  (full?`<div class="mut">${tp.full.length?'Texto literal de la ley. Toca un apartado para abrirlo y los números de artículo en azul para verlos al momento.':''}</div>`+
    ([14,18,21].includes(t.n)?`<div class="card hoja">${sum}</div>`:'')+(tp.extra?`<div class="card hoja">${md(tp.extra)}</div>`:'')+fullTopic(t.n)
   :`<div class="card hoja">${sum}</div>`)+
  `<button class="btn ${S.studied[t.n]?'line':'gold'}" data-act="studied" data-t="${t.n}" aria-pressed="${!!S.studied[t.n]}">${S.studied[t.n]?'✓ Estudiado (tocar para desmarcar)':'Marcar como estudiado'}</button>`+
  `<div class="sec">Tus PDF de este tema</div><div class="mut">Son apuntes de academia y pueden ser anteriores a los últimos cambios. Si no coinciden, manda el BOE.</div>`+docList(t.n);
};
V.otros=()=>head('Otros exámenes','temario')+docList(23);
const LAWS=[['Constitución Española','BOE-A-1978-31229'],['Ley 39/2015, Procedimiento Administrativo','BOE-A-2015-10565'],['Ley 40/2015, Régimen Jurídico','BOE-A-2015-10566'],['Ley 7/1985, Bases del Régimen Local','BOE-A-1985-5392'],['RDL 5/2015, Estatuto del Empleado Público','BOE-A-2015-11719'],['RDL 2/2004, Haciendas Locales','BOE-A-2004-4214'],['Ley 9/2017, Contratos del Sector Público','BOE-A-2017-12902'],['Ley 9/2003 CV, Igualdad','BOE-A-2003-9334'],['LO 3/2007, Igualdad efectiva','BOE-A-2007-6115'],['LO 3/1981, Defensor del Pueblo','BOE-A-1981-10325'],['Ley 31/1995, Prevención de Riesgos','BOE-A-1995-24292'],['RD 488/1997, Pantallas','BOE-A-1997-8671']];
V.leyes=()=>head('Legislación','temario')+'<div class="mut">Texto oficial en el BOE. Necesita conexión.</div>'+LAWS.map(([t,id])=>`<a class="card row" style="text-decoration:none;color:var(--ink)" target="_blank" rel="noopener" href="https://www.boe.es/buscar/act.php?id=${id}">${ic('book',26,'#4da3ff')}<span class="grow"><b>${t}</b></span>↗</a>`).join('');

/* ---------- tests ---------- */
let testTab='temas';
const tile=(i,col,t,s,attr)=>`<button class="card tile" ${attr}>${ic(i,30,col)}<b>${t}</b><span class="mut">${s}</span></button>`;
const byTopics=()=>`<div class="grid">${tile('shuffle','#b18cff','Aleatorio',nQ()+' de todo el temario','data-act="random"')}${tile('clock','#f3c566','Simulacro',conv().sim+' preguntas · '+conv().min+' min','data-act="sim"')}${tile('bolt','#ff9f43','Test rápido','10 preguntas','data-act="quick"')}${tile('redo','#ff6b6b','Mis fallos',failed().length+' por repasar','data-act="fails"')}</div>
  <div class="sec">Por tema</div>${topics().map(t=>{const a=topicAcc(t.n);return row({attr:`data-act="test" data-t="${t.n}"`,left:`<span class="dot" style="background:var(--bl)">${t.n}</span>`,t:esc(t.t),s:t.q.length+' preguntas'+(a?` · ${a.p}% aciertos`:'')})}).join('')}`;
const seen=l=>l.filter(x=>S.qs[x.id]).length;
const official=()=>{
  const c=conv(),all=ofPool(),mine=O.mun.indexOf(c.n);
  return `<div class="mut">Preguntas de exámenes reales de ${O.mun.length} convocatorias. Los tomos no traen plantilla: las respuestas las hemos resuelto nosotros.</div>
  <div class="grid">${tile('shuffle','#b18cff','Aleatorias',nQ()+' de todos los municipios','data-act="ofRandom"')}${tile('clock','#f3c566','Simulacro',c.sim+' preguntas · '+c.min+' min','data-act="ofSim"')}</div>
  <div class="sec">Mi examen · ${c.n}</div>`+
  (mine<0?`<div class="card mut">En los tomos no hay ningún examen de ${c.n}. Usa las aleatorias o el simulacro.</div>`:muniRow(mine))+
  `<div class="sec">Por municipio</div>`+O.mun.map((m,i)=>i===mine?'':muniRow(i)).join('');
};
const muniRow=i=>{const l=ofPool(i);return row({attr:`data-go="muni/${i}"`,left:ic('doc',26,'#f3c566'),t:esc(O.mun[i]),s:l.length+' preguntas · '+seen(l)+' vistas'})};
const cases=()=>`<div class="mut">Un caso por tema, con solución orientativa.</div>`+topics().map(t=>row({attr:`data-go="supuesto/${t.n}"`,left:ic('pen',24,'#35d49a'),t:'Tema '+t.n+': '+esc(t.t),s:S.answers[t.n]?'Con tu respuesta guardada':''})).join('');
V.tests=()=>head('Tests')+`<div class="seg tabs" role="group" aria-label="Tipo de test">${[['temas','Por temas'],['oficiales','Exámenes oficiales'],['supuestos','Supuestos prácticos']].map(([k,l])=>`<button data-act="tab" data-v="${k}" class="${testTab===k?'on':''}" aria-pressed="${testTab===k}">${l}</button>`).join('')}</div>`+
  ({temas:byTopics,oficiales:official,supuestos:cases}[testTab])();
V.muni=i=>{
  const name=O.mun[+i];if(!name)return V.tests();
  const l=ofPool(+i),n=Math.min(nQ(),l.length);
  return head(esc(name),'tests')+`<div class="card"><b>${l.length} preguntas de examen</b><div class="mut">${seen(l)} ya vistas</div></div>
  <button class="btn gold" data-act="muni" data-m="${+i}">Test de ${n} preguntas</button>
  <button class="btn line" data-act="muni" data-m="${+i}" data-all="1">Todas seguidas, en su orden (${l.length})</button>`;
};
const ofPool=m=>O.q.filter(q=>m===undefined||q[1]===m).map(q=>({id:'of:'+q[0],t:q[2],m:O.mun[q[1]],q:q[3],o:q[4],c:q[5],note:q[6]}));
const pool=ts=>ts.flatMap(t=>t.q.map(q=>({id:t.n+':'+q[0],t:t.n,q:q[1],o:q[2],c:q[3]})));
const failed=()=>pool(topics()).concat(ofPool()).filter(x=>S.qs[x.id]?.f>0);
/* las falladas salen más, las acertadas recientemente menos */
function pick(list,n){return list.map(x=>{const s=S.qs[x.id];const w=!s?2:s.f>0?4:1/(1+s.o*0.5);return[x,Math.pow(Math.random(),1/w)]}).sort((a,b)=>b[1]-a[1]).slice(0,n).map(a=>a[0])}
/* opciones como «a y c son correctas» no se pueden desordenar */
const fixed=o=>o.some(t=>/anterior|son correctas|todas|ningun[ao]|\b[a-d]\)? y [a-d]\b/i.test(t));
function start(list,tipo,title,extra={}){
  if(!list.length){toast('No tienes fallos pendientes');return}
  quiz={list:(extra.keep?list:shuffle(list)).map(x=>{const ord=fixed(x.o)?[0,1,2,3]:shuffle([0,1,2,3]);return{...x,o:ord.map(i=>x.o[i]),c:ord.indexOf(x.c),a:null}}),i:0,tipo,title,t0:Date.now(),done:false,...extra};
  if(location.hash==='#quiz')render();else go('quiz');
}
const sim=()=>tipoSim(quiz);
const tipoSim=q=>q&&q.tipo==='sim';
function score(q){const ok=q.list.filter(x=>x.a===x.c).length,ko=q.list.filter(x=>x.a!==null&&x.a!==x.c).length,net=Math.max(0,ok-(S.cfg.pen?ko/S.cfg.pen:0));return{ok,ko,blank:q.list.length-ok-ko,net,nota:net/q.list.length*10}}
function record(x){const s=S.qs[x.id]||(S.qs[x.id]={s:0,o:0,f:0});s.s++;const ok=x.a===x.c;if(ok){s.o++;if(s.f>0)s.f--}else s.f=2;const l=logDay();l.q++;if(ok)l.ok++}
function finish(){
  if(quiz.done)return;quiz.done=true;
  if(tipoSim(quiz))quiz.list.forEach(x=>{if(x.a!==null)record(x)});
  const r=score(quiz);logDay().sec+=Math.min((Date.now()-quiz.t0)/1000|0,(quiz.mins||60)*60);
  S.tests.push({d:iso(),tipo:quiz.tipo,n:quiz.list.length,ok:r.ok,nota:Math.round(r.nota*100)/100});if(S.tests.length>500)S.tests.shift();
  if(quiz.day&&S.day&&S.day.d===iso())S.day.test=true;
  save();render();
}
const clock=()=>{const s=Math.max(0,quiz.mins*60-((Date.now()-quiz.t0)/1000|0));return{s,txt:`${s/60|0}:${String(s%60).padStart(2,'0')}`}};
function tick(){if(quiz&&tipoSim(quiz)&&!quiz.done)timer=setInterval(()=>{const c=clock(),e=$('#clock');if(e)e.textContent=c.txt;if(!c.s){toast('Se acabó el tiempo');finish()}},500)}
V.quiz=()=>{
  if(!quiz)return V.tests();
  if(quiz.done){
    const r=score(quiz),c=conv(),s=tipoSim(quiz),pts=r.net/quiz.list.length*c.max;
    return head('Resultado','tests')+`<div class="card" style="text-align:center"><div style="font-size:44px;font-weight:800;color:var(--gold)">${num(r.nota,2)}</div><div>sobre 10</div>${s?`<div style="margin-top:8px"><b>${num(pts,2)} de ${c.max} puntos</b> · ${pts>=c.max/2?'<span style="color:var(--gr)">Aprobado</span>':'<span style="color:var(--rd)">No llega al mínimo de '+c.max/2+'</span>'}</div>`:''}<div class="mut" style="margin-top:8px">${r.ok} bien · ${r.ko} mal · ${r.blank} en blanco${S.cfg.pen?` · cada ${S.cfg.pen} mal restan 1`:' · sin penalización'}</div></div>
    <button class="btn gold" data-go="tests">Volver a tests</button><div class="sec">Repaso</div>`+
    quiz.list.map((x,i)=>`<div class="card" data-t="${x.t}"><b>${i+1}. ${mdi(x.q)}</b><div style="color:var(--gr)">✓ ${mdi(x.o[x.c])}</div>${x.a!==x.c?`<div style="color:var(--rd)">${x.a===null?'En blanco':'✗ Marcaste: '+mdi(x.o[x.a])}</div>`:''}</div>`).join('');
  }
  const x=quiz.list[quiz.i],s=tipoSim(quiz),show=!s&&x.a!==null,last=quiz.i===quiz.list.length-1;
  return head(`${quiz.i+1} de ${quiz.list.length}`,'tests',s?`<b id="clock" style="color:var(--gold)">${clock().txt}</b>`:'')+
  `<div class="bar"><i style="width:${(quiz.i+1)/quiz.list.length*100}%;background:var(--gold)"></i></div><div class="mut">${esc(quiz.title)}${x.m?' · '+esc(x.m):quiz.tipo==='tema'?'':' · tema '+x.t}</div>
  <div class="card" style="font-size:17px;font-weight:700">${mdi(x.q)}</div>`+
  x.o.map((o,i)=>`<button class="card opt ${show?(i===x.c?'ok':i===x.a?'ko':''):i===x.a?'sel':''}" data-act="ans" data-i="${i}" aria-pressed="${i===x.a}"><b>${'ABCD'[i]}</b><span>${mdi(o)}</span></button>`).join('')+
  (show?`<div class="card">${x.a===x.c?'<b style="color:var(--gr)">Correcta.</b>':`<b style="color:var(--rd)">No.</b> Era la ${'ABCD'[x.c]}.`}${x.note?`<div class="mut">${esc(x.note)}</div>`:''}</div>`:'')+
  (s?`<div class="grid"><button class="btn line" data-act="prev"${quiz.i?'':' disabled style="opacity:.4"'}>Anterior</button>${last?'<button class="btn gold" data-act="end">Entregar</button>':'<button class="btn gold" data-act="next">Siguiente</button>'}</div>${last?'':'<button class="btn line" data-act="end">Entregar ya</button>'}`
    :x.a!==null||!last?`<button class="btn gold" data-act="${last?'end':'next'}">${last?'Ver resultado':x.a===null?'Saltar':'Siguiente'}</button>`:'<button class="btn line" data-act="end">Terminar</button>');
};

/* ---------- supuestos ---------- */
V.supuesto=n=>{
  const t=topic(n);if(!t)return V.tests();
  const s=t.s[0];
  return head('Supuesto · tema '+t.n,'tests')+`<div class="card" style="border-color:var(--gold)"><div class="sec">El caso</div>${md(s.caso)}</div>
  <label>Tu respuesta<textarea id="resp" data-t="${t.n}" placeholder="Escribe aquí…">${esc(S.answers[t.n]||'')}</textarea></label>
  <button class="btn gold" data-act="sol" data-t="${t.n}">Ver solución orientativa</button><div id="sol" class="card" hidden>${md(s.solucion)}</div>`;
};

/* ---------- plan y agenda ---------- */
V.plan=()=>{
  const now=new Date();calM=calM||new Date(now.getFullYear(),now.getMonth(),1);calSel=calSel||iso();
  const y=calM.getFullYear(),m=calM.getMonth(),days=new Date(y,m+1,0).getDate(),off=(new Date(y,m,1).getDay()+6)%7,all=upcoming().concat(S.events.filter(e=>e.d<iso()));
  let cells=[...'LMXJVSD'].map(d=>`<span class="mut">${d}</span>`).join('')+'<span></span>'.repeat(off);
  for(let i=1;i<=days;i++){const k=iso(new Date(y,m,i)),has=all.some(e=>e.d===k);cells+=`<button data-act="day" data-d="${k}" class="${k===calSel?'on':k===iso()?'today':''}" aria-label="${fdate(k)}${has?', con anotaciones':''}">${i}<i style="background:${has?'var(--bl)':active(k)?'var(--gr)':'transparent'}"></i></button>`}
  const sel=all.filter(e=>e.d===calSel).sort((a,b)=>a.h.localeCompare(b.h));
  return head('Agenda','inicio')+`<div class="card"><div class="top"><button class="icon" data-act="month" data-d="-1" aria-label="Mes anterior">‹</button><b style="flex:1;text-align:center;text-transform:capitalize">${calM.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</b><button class="icon" data-act="month" data-d="1" aria-label="Mes siguiente">›</button></div><div class="cal">${cells}</div></div>
  <div class="sec">${fdate(calSel)}</div>`+
  (sel.map(e=>`<div class="card row"><span class="grow"><b>${esc(e.t)}</b><span class="mut">${e.h||'Sin hora'}</span></span>${e.id?`<button class="icon" data-act="delev" data-id="${e.id}" aria-label="Borrar ${esc(e.t)}">✕</button>`:''}</div>`).join('')||'<div class="mut">Nada apuntado.</div>')+
  `<form id="evf" class="card col"><label>Qué quieres anotar<input type="text" name="t" required maxlength="120" placeholder="Cita, examen, turno…"></label><div class="grid"><label>Día<input type="date" name="d" required value="${calSel}"></label><label>Hora (si tiene)<input type="time" name="h"></label></div><button class="btn gold">Anotar en mi agenda</button></form>`+
  `<div class="mut">Punto azul: anotación. Punto verde: día que has estudiado.</div>`;
};

/* ---------- progreso ---------- */
V.progreso=()=>{
  const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{k:iso(d),l:'DLMXJVS'[d.getDay()]}});
  const max=Math.max(10,...days.map(d=>S.log[d.k]?.q||0));
  const weak=topics().map(t=>({t,a:topicAcc(t.n)})).filter(x=>x.a&&x.a.s>=5&&x.a.p<75).sort((a,b)=>a.a.p-b.a.p).slice(0,5);
  let q=0,sec=0;days.forEach(d=>{q+=S.log[d.k]?.q||0;sec+=S.log[d.k]?.sec||0});
  return head('Mi progreso')+`<div class="card"><b>Preguntas esta semana: ${q}</b><div class="mut">${Math.round(sec/60)} min de estudio</div><div style="display:flex;align-items:flex-end;gap:8px;height:120px;margin-top:10px">${days.map(d=>{const l=S.log[d.k]||{q:0,ok:0};return`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;justify-content:flex-end;height:100%"><span class="mut">${l.q||''}</span><div style="width:100%;height:${l.q/max*80}px;background:linear-gradient(var(--bl),#1d3f70);border-radius:5px"></div><span class="mut">${d.l}</span></div>`}).join('')}</div></div>
  <div class="sec">Tus puntos débiles</div>${weak.map(x=>row({attr:`data-act="test" data-t="${x.t.n}"`,left:`<span class="dot" style="background:var(--or)">${x.t.n}</span>`,t:esc(x.t.t),s:x.a.p+'% de aciertos',extra:`<span class="bar"><i style="width:${x.a.p}%;background:var(--or)"></i></span>`})).join('')||'<div class="card mut">Cuando hagas algunos tests verás aquí los temas que más te cuestan.</div>'}
  <div class="sec">Últimos tests</div>${S.tests.slice(-5).reverse().map(x=>`<div class="card row"><span class="grow"><b>${{sim:'Simulacro',tema:'Por tema',aleatorio:'Aleatorio',rapido:'Rápido',fallos:'Fallos',oficial:'Exámenes oficiales'}[x.tipo]}</b><span class="mut">${fdate(x.d)} · ${x.ok} de ${x.n}</span></span><b>${num(x.nota)}</b></div>`).join('')||'<div class="mut">Todavía ninguno.</div>'}
  <button class="btn line" data-act="export">Guardar copia de mi progreso</button>`;
};

/* ---------- ajustes y datos ---------- */
const seg=(label,key,opts)=>`<div><div style="font-size:13px;font-weight:700;margin-bottom:6px">${label}</div><div class="seg" role="group" aria-label="${label}">${opts.map(([v,l])=>`<button data-act="set" data-k="${key}" data-v="${v}" class="${String(S.cfg[key])===String(v)?'on':''}" aria-pressed="${String(S.cfg[key])===String(v)}">${l}</button>`).join('')}</div></div>`;
const lectura=()=>`<div class="sec">Lectura del temario</div><div class="card lec" role="group" aria-label="Lectura del temario">${[['a4','Hoja A4','Blanco, letra oscura'],['app','Estilo app','Azul y oro']].map(([v,t,s])=>`<button data-act="set" data-k="lectura" data-v="${v}" class="${S.cfg.lectura===v?'on':''}" aria-pressed="${S.cfg.lectura===v}"><span class="folio ${v}" aria-hidden="true">${'<i></i>'.repeat(8)}</span><b>${t}</b><span class="mut">${s}</span></button>`).join('')}</div>`;
V.ajustes=()=>head('Ajustes','inicio')+(window.Nube?.tarjeta()||'')+lectura()+`<div class="sec">Mi oposición</div><div class="card col">
  <label>Tu nombre<input type="text" id="nombre" maxlength="40" value="${esc(S.cfg.nombre)}" autocomplete="given-name"></label>
  ${seg('Convocatoria','conv',[['orihuela','Orihuela'],['albatera','Albatera']])}
  <label>Fecha del examen<input type="date" id="fecha" value="${esc(S.cfg.fecha)}"></label>
  ${seg('Penalización en los tests','pen',[[0,'No resta'],[3,'3 mal = −1'],[4,'4 mal = −1']])}
  <span class="mut">En Albatera restan 1 cada 3 mal. En Orihuela lo decide el tribunal.</span></div>
  <div class="sec">Mi estudio</div><div class="card col">${seg('Tiempo al día','min',[[30,'30 min'],[60,'1 hora'],[90,'1 h 30']])}
  <div><div style="font-size:13px;font-weight:700;margin-bottom:6px">Días de descanso</div><div class="seg">${[1,2,3,4,5,6,0].map(d=>`<button data-act="rest" data-d="${d}" class="${S.cfg.rest.includes(d)?'on':''}" aria-pressed="${S.cfg.rest.includes(d)}" aria-label="${['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d]}">${'DLMXJVS'[d]}</button>`).join('')}</div></div>
  ${seg('Tamaño de letra','letra',[[0,'Normal'],[1,'Grande'],[2,'Muy grande']])}</div>`+
  row({attr:'data-go="datos"',left:ic('doc',26,'#35d49a'),t:'Datos y copias',s:'Importar material, guardar copia, instalar'});
V.datos=()=>head('Datos y copias','ajustes')+`<div class="sec">Material de estudio</div>`+
  row({attr:'data-act="pack"',left:ic('book',26,'#f3c566'),t:'Importar paquete de PDF',s:S.docs.length?S.docs.length+' documentos guardados':'MaRiaDoP-temario.zip, desde Archivos'})+
  (window.Nube?.temario()||'')+`<div id="imp" class="mut">Los PDF se guardan en este aparato para verlos sin internet.</div><div class="sec">Copia de seguridad</div>`+
  row({attr:'data-act="export"',left:ic('doc',26,'#35d49a'),t:'Guardar copia',s:'Agenda, progreso y respuestas (sin los PDF)'})+
  row({attr:'data-act="restore"',left:ic('redo',26,'#4da3ff'),t:'Recuperar copia',s:'Desde un archivo guardado'})+
  `<div class="sec">En el iPhone</div><div class="card text"><ol><li>Abre la app en Safari.</li><li>Pulsa Compartir.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Ábrela desde el icono e importa el paquete.</li></ol></div>
  <button class="btn red" data-act="wipe">Borrar mis datos…</button>`;

/* ---------- paquete zip y PDF ---------- */
async function readZip(file){
  const tail=new DataView(await file.slice(Math.max(0,file.size-65557)).arrayBuffer());
  let e=tail.byteLength-22;while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error('No es un zip');
  const count=tail.getUint16(e+10,true),size=tail.getUint32(e+12,true),off=tail.getUint32(e+16,true);
  const cd=new DataView(await file.slice(off,off+size).arrayBuffer()),dec=new TextDecoder(),out=new Map();
  for(let i=0,p=0;i<count;i++){
    const method=cd.getUint16(p+10,true),csize=cd.getUint32(p+20,true),n=cd.getUint16(p+28,true),x=cd.getUint16(p+30,true),c=cd.getUint16(p+32,true),lh=cd.getUint32(p+42,true);
    const name=dec.decode(new Uint8Array(cd.buffer,p+46,n)).normalize('NFC');
    out.set(name,async()=>{
      const h=new DataView(await file.slice(lh,lh+30).arrayBuffer()),start=lh+30+h.getUint16(26,true)+h.getUint16(28,true),data=file.slice(start,start+csize);
      if(method===0)return data;
      return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    });
    p+=46+n+x+c;
  }
  return out;
}
async function importPack(file){
  const msg=t=>{const e=$('#imp');if(e)e.textContent=t};
  try{
    msg('Abriendo el paquete…');
    const zip=await readZip(file),ix=zip.get('indice.json');
    if(!ix)throw new Error('Este zip no es el paquete de MaRiaDoP');
    const index=JSON.parse(await (await ix()).text()),docs=[];
    navigator.storage?.persist?.();
    for(const [i,d] of index.documentos.entries()){
      const get=zip.get(d.archivo.normalize('NFC'));if(!get)continue;
      const blob=await get();await tx('pdf','readwrite',s=>s.put(blob.slice(0,blob.size,'application/pdf'),d.archivo));
      docs.push(d);msg(`Guardando ${i+1} de ${index.documentos.length}…`);
    }
    S.docs=docs;await save();render();toast(docs.length+' PDF importados');
  }catch(err){msg('No se ha podido importar: '+(err.name==='QuotaExceededError'?'no hay espacio libre en el iPhone':err.message))}
}
let pdfDoc=null;
async function openPdf(name){
  const d=S.docs.find(x=>x.archivo===name),blob=await tx('pdf','readonly',s=>s.get(name));
  if(!blob){toast('Ese PDF no está. Vuelve a importar el paquete.');return}
  const box=document.createElement('div');box.id='pdf';box.setAttribute('role','dialog');box.setAttribute('aria-label',d.titulo);
  box.innerHTML=`<header><button class="icon" data-act="closepdf" aria-label="Cerrar">←</button><span>${esc(d.titulo)}</span><button class="icon" data-act="zoom" data-z="-1" aria-label="Alejar">−</button><button class="icon" data-act="zoom" data-z="1" aria-label="Acercar">+</button></header><div id="pages"><p style="text-align:center">Abriendo…</p></div>`;
  document.body.append(box);document.body.style.overflow='hidden';
  try{
    pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.js';
    pdfDoc=await pdfjsLib.getDocument({data:await blob.arrayBuffer(),standardFontDataUrl:'vendor/standard_fonts/'}).promise;
    drawPdf(1);
  }catch{const p=$('#pages');if(p)p.innerHTML='<p style="text-align:center">No se puede abrir este PDF.</p>'}
}
let zoom=1,obs=null;
async function drawPdf(z){
  zoom=z;const box=$('#pdf'),wrap=$('#pages');if(!box||!pdfDoc)return;
  obs?.disconnect();wrap.innerHTML='';
  const first=await pdfDoc.getPage(1),v0=first.getViewport({scale:1}),w=Math.min(box.clientWidth,800)*zoom;
  /* solo se dibujan las páginas cercanas: ahorra memoria en el iPhone */
  obs=new IntersectionObserver(es=>es.forEach(async e=>{
    const c=e.target;
    if(!e.isIntersecting){c.width=c.height=0;c.dataset.on='';return}
    if(c.dataset.on)return;c.dataset.on='1';
    const pg=await pdfDoc.getPage(+c.dataset.p),base=pg.getViewport({scale:1}),r=Math.min(devicePixelRatio||1,2),vp=pg.getViewport({scale:Math.min(w/base.width*r,2400/base.width)});
    c.width=vp.width;c.height=vp.height;c.style.height=w*base.height/base.width+'px';
    pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise.catch(()=>{});
  }),{root:box,rootMargin:'600px'});
  for(let i=1;i<=pdfDoc.numPages;i++){const c=document.createElement('canvas');c.dataset.p=i;c.width=c.height=0;c.style.width=w+'px';c.style.height=w*v0.height/v0.width+'px';wrap.append(c);obs.observe(c)}
}
function closePdf(){obs?.disconnect();pdfDoc?.destroy();pdfDoc=null;$('#pdf')?.remove();document.body.style.overflow=''}

/* ---------- copias ---------- */
async function exportData(){
  const file=new File([JSON.stringify({app:'MaRiaDoP',fecha:iso(),state:S})],`MaRiaDoP-copia-${iso()}.json`,{type:'application/json'});
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
async function restore(file){
  try{
    const j=JSON.parse(await file.text()),s=j.state;
    if(j.app!=='MaRiaDoP'||!s?.cfg||!Array.isArray(s.events))throw 0;
    if(!confirm('Se sustituirán la agenda y el progreso actuales por los de la copia del '+j.fecha+'. ¿Seguir?'))return;
    const docs=S.docs;S=clean(s);S.docs=docs;await save();apply();render();toast('Copia recuperada');
  }catch{toast('Ese archivo no es una copia válida')}
}
/* limpia una copia: solo valores del tipo esperado */
function clean(s){
  const c={...DEF.cfg,...s.cfg},out={...structuredClone(DEF),...s};
  out.cfg={nombre:String(c.nombre).slice(0,40),conv:CONV[c.conv]?c.conv:'orihuela',fecha:/^\d{4}-\d\d-\d\d$/.test(c.fecha)?c.fecha:'',pen:[0,3,4].includes(+c.pen)?+c.pen:3,min:[30,60,90].includes(+c.min)?+c.min:60,rest:(Array.isArray(c.rest)?c.rest:[]).map(Number).filter(d=>d>=0&&d<7),letra:[0,1,2].includes(+c.letra)?+c.letra:0,lectura:c.lectura==='app'?'app':'a4'};
  out.events=s.events.filter(e=>e&&/^\d{4}-\d\d-\d\d$/.test(e.d)).map(e=>({id:+e.id||Date.now(),d:e.d,h:/^\d\d:\d\d$/.test(e.h)?e.h:'',t:String(e.t).slice(0,120)}));
  out.tests=(Array.isArray(s.tests)?s.tests:[]).filter(t=>t&&/^\d{4}-\d\d-\d\d$/.test(t.d)).map(t=>({d:t.d,tipo:String(t.tipo),n:+t.n||0,ok:+t.ok||0,nota:+t.nota||0}));
  for(const k in out.log){const l=out.log[k]||{};out.log[k]={sec:+l.sec||0,q:+l.q||0,ok:+l.ok||0}}
  for(const k in out.qs){const q=out.qs[k]||{};out.qs[k]={s:+q.s||0,o:+q.o||0,f:+q.f||0}}
  out.fav={};for(const [k,a] of Object.entries(s.fav||{})){
    if(!a){out.fav[k]=0;continue}
    const t=x=>String(x??'').slice(0,400);
    out.fav[k]={id:t(a.id),tipo:a.tipo==='ley'?'ley':'conv',fuente:t(a.fuente),fecha:/^\d{4}-\d\d-\d\d$/.test(a.fecha)?a.fecha:'2000-01-01',titulo:t(a.titulo),quien:t(a.quien),prov:t(a.prov),muni:t(a.muni),cerca:!!a.cerca,url:/^https:\/\//.test(a.url)?String(a.url):''};
  }
  out.sigue={};for(const [k,v] of Object.entries(s.sigue||{}))out.sigue[k]=v?1:0;
  out.day=null;return out;
}
const apply=()=>{document.documentElement.style.setProperty('--z',[1,1.12,1.25][S.cfg.letra]);document.body.dataset.lec=S.cfg.lectura};
function pickFile(accept,fn){const f=$('#file');f.accept=accept;f.value='';f.onchange=()=>f.files[0]&&fn(f.files[0]);f.click()}

/* ---------- eventos ---------- */
const ACT={
  closeart:()=>closeArt(),
  temaTab:b=>{temaTab=b.dataset.k;render(true)},
  test:b=>{const t=topic(b.dataset.t);start(pick(pool([t]),nQ()),'tema','Tema '+t.n,{day:!!b.dataset.day||(S.day&&S.day.t===t.n)})},
  random:()=>start(pick(pool(topics()),nQ()),'aleatorio','Aleatorio'),
  quick:()=>start(pick(pool(topics()),10),'rapido','Test rápido'),
  fails:()=>start(shuffle(failed()).slice(0,nQ()),'fallos','Mis fallos'),
  sim:()=>{const c=conv();start(shuffle(pool(topics())).slice(0,c.sim),'sim','Simulacro '+c.n,{mins:c.min})},
  tab:b=>{testTab=b.dataset.v;render(true)},
  ofRandom:()=>start(pick(ofPool(),nQ()),'oficial','Exámenes oficiales'),
  ofSim:()=>{const c=conv();start(shuffle(ofPool().filter(x=>!c.skip.includes(x.t))).slice(0,c.sim),'sim','Simulacro oficial',{mins:c.min})},
  muni:b=>{const l=ofPool(+b.dataset.m),all=!!b.dataset.all;start(all?l:pick(l,nQ()),'oficial','Examen',{keep:all})},
  ans:b=>{const x=quiz.list[quiz.i],i=+b.dataset.i;if(tipoSim(quiz))x.a=x.a===i?null:i;else{if(x.a!==null)return;x.a=i;record(x);save()}render(true)},
  next:()=>{quiz.i++;render()},prev:()=>{quiz.i--;render()},
  end:()=>{if(tipoSim(quiz)){const b=quiz.list.filter(x=>x.a===null).length;if(clock().s&&!confirm(b?`Quedan ${b} sin contestar. ¿Entregar?`:'¿Entregar el simulacro?'))return}
    else if(!quiz.list.some(x=>x.a!==null)){quiz=null;go('tests');return}
    else quiz.list=quiz.list.slice(0,quiz.i+1);
    finish()},
  studied:b=>{const n=+b.dataset.t;if(S.studied[n])delete S.studied[n];else{S.studied[n]=iso();if(S.day&&S.day.t===n)S.day.study=true}save();render(true)},
  sol:b=>{$('#sol').hidden=false;if(S.day&&S.day.t===+b.dataset.t&&S.day.d===iso()){S.day.sup=true;save()}},
  set:b=>{const k=b.dataset.k;S.cfg[k]=k==='conv'||k==='lectura'?b.dataset.v:+b.dataset.v;save();apply();render(true)},
  rest:b=>{const d=+b.dataset.d,r=S.cfg.rest;S.cfg.rest=r.includes(d)?r.filter(x=>x!==d):[...r,d];save();render(true)},
  day:b=>{calSel=b.dataset.d;render(true)},
  month:b=>{calM=new Date(calM.getFullYear(),calM.getMonth()+ +b.dataset.d,1);render(true)},
  delev:b=>{if(!confirm('¿Borrar esta anotación?'))return;S.events=S.events.filter(e=>e.id!==+b.dataset.id);save();render(true)},
  pack:()=>pickFile('.zip,application/zip',importPack),
  restore:()=>pickFile('.json,application/json',restore),
  export:exportData,
  closepdf:closePdf,
  zoom:b=>drawPdf(Math.min(3,Math.max(1,zoom+0.5*b.dataset.z))),
  wipe:async()=>{if(!confirm('Se borrarán la agenda, el progreso, las respuestas y los PDF de este iPhone. No se puede deshacer. ¿Borrar?'))return;await tx('pdf','readwrite',s=>s.clear());S=structuredClone(DEF);window.Nube?.olvidar();await save();apply();go('inicio');toast('Datos borrados')}
};
document.addEventListener('click',e=>{
  if(e.target.id==='artpop')return closeArt();
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ref){e.preventDefault();return openArt(b.dataset.ref,b.dataset.to,+($('#artpop')?.dataset.n||b.closest('.card[data-t]')?.dataset.t||(location.hash.startsWith('#quiz')?quiz.list[quiz.i].t:location.hash.split('/')[1])))}
  if(b.dataset.go){const h='#'+b.dataset.go;if(location.hash===h)render();else go(b.dataset.go)}
  else if(b.dataset.pdf)openPdf(b.dataset.pdf);
  else if(ACT[b.dataset.act])ACT[b.dataset.act](b);
});
document.addEventListener('submit',e=>{
  e.preventDefault();if(e.target.id!=='evf')return;
  const f=new FormData(e.target),ev={id:Date.now(),d:f.get('d'),h:f.get('h')||'',t:f.get('t').trim()};
  if(!ev.t)return;S.events.push(ev);calSel=ev.d;calM=new Date(ev.d.slice(0,4),ev.d.slice(5,7)-1,1);save();render();toast('Anotado');
});
document.addEventListener('input',e=>{
  const x=e.target;
  if(x.id==='resp'){S.answers[x.dataset.t]=x.value;save()}
  if(x.id==='nombre'){S.cfg.nombre=x.value.trim();save()}
  if(x.id==='fecha'){S.cfg.fecha=x.value;save()}
});
document.addEventListener('visibilitychange',()=>{const inTema=location.hash.startsWith('#tema/');if(document.hidden)flushStudy();else if(inTema)studyFrom=Date.now()});
addEventListener('hashchange',()=>{closePdf();render()});

(async()=>{
  try{
    T=await (await fetch('data.json')).json();
    O=await (await fetch('oficiales.json')).json();
    Z=await (await fetch('leyes.json')).json();
    db=await openDB();
    const s=await tx('kv','readonly',s=>s.get('state'));
    if(s)S={...structuredClone(DEF),...s,cfg:{...DEF.cfg,...s.cfg}};
    if(document.readyState==='loading')await new Promise(r=>addEventListener('DOMContentLoaded',r,{once:true}));
    apply();render();window.Nube?.inicio();
  }catch(err){$('#app').innerHTML='<p>No se ha podido abrir la app. Comprueba la conexión y vuelve a intentarlo.</p>';console.error(err)}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
