'use strict';
/* Avisos: lee avisos.json, que GitHub actualiza a diario con lo publicado en BOE, DOGV y BORM. */
(()=>{
  const URL_AVISOS='https://raw.githubusercontent.com/GaBy-85/MaRiaDoP/main/avisos.json';
  const BOP='https://sede.diputacionalicante.es/consultas-bop';
  const leer=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
  const guardar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  let datos=leer('avisosDatos',null),vistos=new Set(leer('avisosVistos',[])),nuevos=new Set(),prov='',pest='nov',tope=20,fallo=false,ultima=0,pidiendo=false;
  const lista=()=>datos?.avisos||[];
  const sinVer=()=>lista().some(a=>!vistos.has(a.id));

  async function pedir(){
    if(pidiendo||Date.now()-ultima<6e5)return;
    pidiendo=true;
    try{
      const r=await fetch(URL_AVISOS+'?d='+Math.floor(Date.now()/6e5),{cache:'no-store'});
      if(!r.ok)throw Error(r.status);
      const j=await r.json();
      const cambia=JSON.stringify(j)!==JSON.stringify(datos);
      datos=j;fallo=false;guardar('avisosDatos',j);
      if(cambia)repinta();
    }catch{fallo=true;if(location.hash.startsWith('#avisos'))repinta()}
    ultima=Date.now();pidiendo=false;
  }
  /* solo se repinta donde se ve, y nunca mientras se escribe */
  function repinta(){if(/^(#inicio|#avisos(\/.*)?)?$/.test(location.hash)&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))render(true)}

  const cuando=s=>{const d=new Date(s),h=d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});return(iso(d)===iso()?'hoy':'el '+fdate(iso(d)))+' a las '+h};
  function estado(){
    if(!datos)return fallo?'No se han podido cargar los avisos. Comprueba la conexión.':'Todavía no hay ninguna revisión.';
    const mal=Object.entries(datos.fuentes||{}).filter(([,ok])=>!ok).map(([k])=>k);
    const viejo=Date.now()-new Date(datos.comprobado)>36*36e5;
    return 'Comprobado '+cuando(datos.comprobado)+(mal.length?' · no se ha podido revisar: '+mal.join(', '):'')+(viejo?' · lleva más de un día sin actualizarse':'')+(fallo?' · sin conexión':'');
  }
  const url=u=>/^https:\/\//.test(u)?esc(u):'#';
  /* favoritos y municipios seguidos van en S, así se guardan con el usuario */
  const esFav=id=>!!S.fav?.[id];
  const favoritos=()=>Object.values(S.fav||{}).filter(Boolean).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const sigue=m=>S.sigue?.[m]===undefined?m==='Albatera'||m==='Orihuela':!!S.sigue[m];
  const estrella=(attr,on,nombre)=>`<button class="estrella${on?' on':''}" ${attr} aria-pressed="${on}" aria-label="${nombre}">${on?'★':'☆'}</button>`;
  const tarjeta=a=>{const ley=a.tipo==='ley';return `<div class="card col aviso${a.cerca?' cerca':''}"><div class="top"><span class="sec grow${ley?' ley':''}">${ley?'Cambio en una ley':'Convocatoria'+(a.prov?' · '+esc(a.prov):'')}</span>${nuevos.has(a.id)?'<span class="nuevo">Nuevo</span>':''}${estrella(`data-av="fav" data-k="${esc(a.id)}"`,esFav(a.id),'Favorito')}</div>
    <h3>${esc(ley?a.titulo:a.muni||a.quien||a.fuente)}</h3><p>${ley?esc(a.quien):esc(a.titulo)}</p><div class="top"><span class="bol">${esc(a.fuente)}</span><span class="mut grow">${fdate(a.fecha)}</span><a class="leer" href="${url(a.url)}" target="_blank" rel="noopener">Leer ↗</a></div></div>`};

  /* publicaciones agrupadas por municipio; incluye las guardadas aunque ya no estén en la lista */
  function municipios(){
    const todo=new Map([...lista(),...favoritos()].map(a=>[a.id,a]));
    const m=new Map([['Albatera',[]],['Orihuela',[]]]);
    for(const n of Object.keys(S.sigue||{}))if(S.sigue[n])m.set(n,m.get(n)||[]);
    for(const a of todo.values())if(a.muni){if(!m.has(a.muni))m.set(a.muni,[]);m.get(a.muni).push(a)}
    for(const l of m.values())l.sort((x,y)=>y.fecha.localeCompare(x.fecha));
    return m;
  }
  const sinTildes=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filaMuni([n,l]){
    const nn=l.filter(a=>nuevos.has(a.id)).length;
    return `<div class="card muni" data-n="${esc(sinTildes(n))}"><button class="abre" data-go="avisos/${encodeURIComponent(n)}"><span class="inicial">${esc(n.slice(0,2))}</span><span class="grow"><b>${esc(n)}</b><span class="mut">${l.length?l.length+(l.length>1?' publicaciones':' publicación')+' · última '+fdate(l[0].fecha):'Sin publicaciones todavía'}</span></span>${nn?`<span class="nuevo">${nn}</span>`:''}</button>${estrella(`data-av="sigue" data-k="${esc(n)}"`,sigue(n),'Seguir '+esc(n))}</div>`;
  }
  function historial(n){
    const l=municipios().get(n)||[];
    return head(esc(n),'avisos',estrella(`data-av="sigue" data-k="${esc(n)}"`,sigue(n),'Seguir '+esc(n)))+'<div class="mut">Auxiliar administrativo · lo último arriba</div>'+
      (l.length?'<div class="linea">'+l.map(a=>`<div class="card col hito${nuevos.has(a.id)?' u':''}"><div class="top"><span class="bol">${esc(a.fuente)}</span><span class="mut grow">${fdate(a.fecha)}</span>${nuevos.has(a.id)?'<span class="nuevo">Nuevo</span>':''}${estrella(`data-av="fav" data-k="${esc(a.id)}"`,esFav(a.id),'Favorito')}</div><p>${esc(a.titulo)}</p><a class="leer" href="${url(a.url)}" target="_blank" rel="noopener">Abrir ↗</a></div>`).join('')+'</div>'
       :'<div class="card mut">Todavía no ha salido nada de este municipio.</div>');
  }

  function novedades(){
    const zona=lista().filter(a=>a.cerca),leyes=lista().filter(a=>a.tipo==='ley');
    /* los que no indican provincia salen en las tres valencianas, para no perder ninguno */
    const resto=lista().filter(a=>!a.cerca&&a.tipo!=='ley'&&(!prov||a.prov===prov||(!a.prov&&prov!=='Murcia')));
    return (zona.length?'<div class="sec">Orihuela y Albatera</div>'+zona.slice(0,10).map(tarjeta).join(''):'<div class="card col"><span class="sec">Orihuela y Albatera</span><b>Sin novedades</b></div>')+
      leyes.slice(0,5).map(tarjeta).join('')+
      '<div class="sec">Comunidad Valenciana y Murcia</div>'+
      `<div class="seg tabs" role="group" aria-label="Provincia">${[['','Todas'],['Alicante','Alicante'],['Valencia','Valencia'],['Castellón','Castellón'],['Murcia','Murcia']].map(([k,l])=>`<button class="${prov===k?'on':''}" data-av="prov" data-k="${k}" aria-pressed="${prov===k}">${l}</button>`).join('')}</div>`+
      (resto.length?resto.slice(0,tope).map(tarjeta).join(''):'<div class="card mut">No hay convocatorias de auxiliar administrativo en este periodo.</div>')+
      (resto.length>tope?'<button class="btn line" data-av="mas">Ver más</button>':'')+
      `<div class="sec">Boletín de Alicante</div><a class="card row" href="${BOP}" target="_blank" rel="noopener"><span class="grow"><b>Abrir el BOP</b><span class="mut">Para buscar cualquier otra cosa en la web oficial</span></span><span aria-hidden="true">↗</span></a>`;
  }

  V.avisos=muni=>{
    lista().forEach(a=>{if(!vistos.has(a.id))nuevos.add(a.id)});
    lista().forEach(a=>vistos.add(a.id));guardar('avisosVistos',[...vistos].slice(-3000));
    pedir();
    if(muni){let n='';try{n=decodeURIComponent(muni)}catch{}return historial(n)}
    const tabs=`<div class="seg tabs pest" role="group" aria-label="Avisos">${[['nov','Novedades'],['fav','★ Favoritos'],['mun','Municipios']].map(([k,l])=>`<button class="${pest===k?'on':''}" data-av="pest" data-k="${k}" aria-pressed="${pest===k}">${l}</button>`).join('')}</div>`;
    let cuerpo;
    if(pest==='fav'){const f=favoritos();cuerpo=f.length?f.map(tarjeta).join(''):'<div class="card mut">Toca la ☆ de un aviso para guardarlo aquí.</div>'}
    else if(pest==='mun'){
      const m=[...municipios()].sort(([a,x],[b,y])=>(y[0]?.fecha||'').localeCompare(x[0]?.fecha||'')||a.localeCompare(b,'es'));
      const si=m.filter(([n])=>sigue(n)),no=m.filter(([n])=>!sigue(n));
      cuerpo='<input type="text" id="busca" placeholder="Buscar municipio…" aria-label="Buscar municipio" autocomplete="off">'+(si.length?'<div class="sec">Los que sigues</div>'+si.map(filaMuni).join(''):'')+(no.length?'<div class="sec">Con publicaciones</div>'+no.map(filaMuni).join(''):'');
    }else cuerpo=novedades();
    return head('Avisos','inicio')+`<div class="mut">${estado()}</div>`+tabs+cuerpo;
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-av]');if(!b)return;
    const {av,k}=b.dataset;
    if(av==='prov'){prov=k;tope=20}
    else if(av==='mas')tope+=20;
    else if(av==='pest')pest=k;
    else if(av==='sigue'){S.sigue[k]=sigue(k)?0:1;save()}
    else if(av==='fav'){
      const a=lista().find(x=>x.id===k)||S.fav[k];
      if(!esFav(k)&&favoritos().length>=100)return toast('Tienes 100 favoritos. Quita alguno');
      S.fav[k]=esFav(k)?0:{...a};save();
    }
    render(true);
  });
  document.addEventListener('input',e=>{
    if(e.target.id!=='busca')return;
    const q=sinTildes(e.target.value.trim());
    document.querySelectorAll('.muni').forEach(x=>x.hidden=!x.dataset.n.includes(q));
  });
  addEventListener('hashchange',()=>{if(!location.hash.startsWith('#avisos'))nuevos.clear()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pedir()});
  window.Avisos={boton:()=>{pedir();return `<button class="icon campana" data-go="avisos" aria-label="Avisos${sinVer()?', hay novedades':''}">${ic('bell',23)}${sinVer()?'<i></i>':''}</button>`}};
})();
