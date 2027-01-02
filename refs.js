/* Artículos: enlaces en el texto y ventana emergente */
let Z={laws:{},topics:{}};
const NUMS={'39/2015':'lpac','40/2015':'lrjsp','7/1985':'lbrl','9/2017':'lcsp','4/2021':'lfpv','8/2010':'lrlcv','31/1995':'lprl','9/2003':'igcv','3/2007':'loi','3/1981':'dp','2/2004':'trlrhl','5/2015':'trebep','2568/1986':'rof','1372/1986':'rbel','488/1997':'pvd','5/1982':'eacv','1/2006':'eacv'};
const SIGLAS=[['CE','ce'],['LPACAP','lpac'],['LPAC','lpac'],['LRJSP','lrjsp'],['LBRL','lbrl'],['LRBRL','lbrl'],['LCSP','lcsp'],['TRLRHL','trlrhl'],['TRLHL','trlrhl'],['TREBEP','trebep'],['EBEP','trebep'],['LPRL','lprl'],['ROF','rof'],['RBEL','rbel'],['EACV','eacv'],['LOIEMH','loi'],['LODP','dp']];
const SIGRE=SIGLAS.map(x=>x[0]).join('|');
const NAMES=[[/^Constituci[oó]n/i,'ce'],[/^Estatuto de Autonom/i,'eacv'],[/^Estatuto B[aá]sico/i,'trebep'],[/^Estatuto\b(?! de los Trabajadores)/,'eacv'],[/^Reglamento de Organizaci/i,'rof'],[/^Reglamento de Bienes/i,'rbel']];
const LAWRE=new RegExp(`\\b(?:(${SIGRE})\\b|(?:Ley(?: Org[aá]nica)?|LO|Real Decreto(?: Legislativo)?|RDLeg|RDL|RD|Decreto(?: Legislativo)?)\\s+(\\d+/\\d{4})|(Constituci[oó]n|Estatuto de Autonom[ií]a|Estatuto B[aá]sico|Estatuto(?= de la Comuni)|Reglamento(?: de Servicios)?(?= de 1955)|C[oó]digo \\w+))`,'g');
const keyOf=m=>m[1]?SIGLAS.find(x=>x[0]===m[1])[1]:m[2]?NUMS[m[2]]||'?':(NAMES.find(x=>x[0].test(m[3]))||[0,'?'])[1];
/* ley citada justo detrás del número: "art. 5 de la Ley 39/2015", "art. 14 CE" */
function lawAfter(s,own){
  s=s.slice(0,90);
  let m=s.match(new RegExp(`^\\s*(${SIGRE})\\b`));if(m)return keyOf(m);
  m=s.match(/^\s*,?\s*(?:de la|del|de dicha|de esta|de este)\s+(.*)/);if(!m)return null;
  const r=m[1];
  if(/^(presente|citad|mism)/i.test(r)||/^de (la )?presente/i.test(r))return own||null;
  if(/^(de esta|de este)/.test(s.trim()))return own||null;
  LAWRE.lastIndex=0;const x=LAWRE.exec(r);
  if(x&&x.index<25)return keyOf(x);
  const n=NAMES.find(y=>y[0].test(r));if(n)return n[1];
  if(/^(texto refundido|Reglamento|Ley\b|C[oó]digo|Tratado|Real|Decreto|Estatuto|Directiva)/i.test(r))return own&&/^(Ley\b(?! \d)|texto refundido\b(?! de))/i.test(r)?own:'?';
  return null;
}
function lawBefore(s){let k=null,m;LAWRE.lastIndex=0;while(m=LAWRE.exec(s))k=keyOf(m);return k}
const REF=/(?<![\wáéíóúñ])([Aa]rt(?:s?\.|[ií]culos?))(\s*)(\d+(?:\.\d+)*(?:\s?(?:bis|ter|quater|quáter|quinquies|sexies|septies))?(?:\s?[a-z]\))?(?:\s*(?:,|y|e|a|al|-|–)\s*\d+(?:\.\d+)*(?:\s?(?:bis|ter|quater|quáter|quinquies|sexies|septies))?)*)/g;
const artKey=s=>{const m=s.match(/^(\d+)(?:\.\d+)*(?:\s?(bis|ter|quater|quáter|quinquies|sexies|septies))?/);return m?m[1]+(m[2]?' '+m[2]:''):null};
function linkRefs(root,n){
  const tp=Z.topics[n]||{def:[]};
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:t=>t.parentElement.closest('button,a,summary,textarea,h1,.noref')?2:/[Aa]rt(s?\.|[ií]culo)/.test(t.data)?1:3});
  const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);
  for(const t of nodes){
    const s=t.data,box=t.parentElement.closest('[data-law]'),own=box?box.dataset.law:null,inLaw=!!t.parentElement.closest('.ley');
    const block=t.parentElement.closest('p,li,td,h2,h3,.card,div');
    let prefix='';if(block){const r=document.createRange();r.setStart(block,0);r.setEnd(t,0);prefix=r.toString()}
    const frag=document.createDocumentFragment();let last=0,m,hit=false;REF.lastIndex=0;
    while(m=REF.exec(s)){
      let law=lawAfter(s.slice(m.index+m[0].length),own);
      if(!law){const near=(prefix+s.slice(0,m.index)).slice(inLaw?-25:-160);const b=lawBefore(near);law=b&&(!inLaw||/[\d)A-Z],?\s*$/.test(near))?b:own||tp.def[0];if(law==='?'&&own&&!inLaw)law=own}
      if(!law||law==='?'||!Z.laws[law])continue;
      if(+n===4&&m[3]==='5-13')law='lrjsp';
      if(+n===22&&m[3]==='3 y 4')law='pvd';
      const list=m[3],base=m.index+m[1].length+m[2].length;
      const parts=[...list.matchAll(/\d+(?:\.\d+)*(?:\s?(?:bis|ter|quater|quáter|quinquies|sexies|septies))?(?:\s?[a-z]\))?/g)];
      parts.forEach((p,i)=>{
        const key=artKey(p[0]);if(!Z.laws[law].a[key])return;
        let to='';const nx=parts[i+1];
        if(nx&&/^\s*(a|al|-|–)\s*$/.test(list.slice(p.index+p[0].length,nx.index)))to=artKey(nx[0]);
        const from=i===0?m.index:base+p.index,end=base+p.index+p[0].length;
        const b=document.createElement('button');b.type='button';b.className='ref';b.dataset.ref=law+':'+key;if(to)b.dataset.to=to;b.textContent=s.slice(from,end);
        frag.append(s.slice(last,from),b);last=end;hit=true;
      });
    }
    if(hit){frag.append(s.slice(last));t.replaceWith(frag)}
  }
}
const lawHead=l=>`${l.n}${l.f&&l.f!=='sin modificaciones'?' · texto del BOE actualizado a '+l.f:' · texto del BOE'}`;
const artBody=(k,x)=>{const [t,p]=Z.laws[k].a[x];return `<h3 class="noref arth"><span class="kick">Artículo </span><span class="num">${esc(x)}</span>${t?`<span class="tit">${esc(t)}</span>`:''}</h3>`+p.map(q=>{if(q[0]==='§')return `<p class="nota">${esc(q.slice(1))}</p>`;const m=q.match(/^(\d{1,2})\.\s+([\s\S]+)/);return m?`<p class="ap"><i>${m[1]}</i><span>${esc(m[2])}</span></p>`:`<p>${esc(q)}</p>`}).join('')};
let popOpener=null;
function closeArt(){const o=$('#artpop');if(!o)return;o.remove();document.body.classList.remove('lock');popOpener?.isConnected&&popOpener.focus({preventScroll:true})}
function openArt(ref,to,n){
  const [k,x]=ref.split(':'),l=Z.laws[k];if(!l)return;
  let list=[x];
  if(to&&l.a[to]){const i=l.o.indexOf(x),j=l.o.indexOf(to);if(j>i&&j-i<30)list=l.o.slice(i,j+1)}
  const i=l.o.indexOf(list[0]),prev=l.o[i-1],next=l.o[l.o.indexOf(list[list.length-1])+1];
  const others=(Z.topics[n]?.def||[]).filter(o=>o!==k&&Z.laws[o].a[x]);
  let o=$('#artpop');
  if(!o){popOpener=document.activeElement;o=document.createElement('div');o.id='artpop';o.dataset.n=n;document.body.append(o);document.body.classList.add('lock')}
  o.innerHTML=`<div class="sheet ley" role="dialog" aria-modal="true" aria-label="Artículo ${esc(x)}" data-law="${k}"><header><span class="grow"><b>${esc(l.s)}</b><span class="mut">${esc(lawHead(l))}</span></span><button class="icon" data-act="closeart" aria-label="Cerrar">✕</button></header>
  <div class="body text">${list.map(a=>artBody(k,a)).join('')}
  ${others.length?`<div class="mut">¿No es esta ley? Art. ${esc(x)} de:</div><div class="chips">${others.map(o=>`<button class="ref chip" data-ref="${o}:${esc(x)}">${esc(Z.laws[o].s)}</button>`).join('')}</div>`:''}</div>
  <footer><button class="btn line" ${prev?`data-ref="${k}:${esc(prev)}"`:'disabled'}>‹ Art. ${esc(prev||'')}</button><button class="btn line" ${next?`data-ref="${k}:${esc(next)}"`:'disabled'}>Art. ${esc(next||'')} ›</button></footer></div>`;
  linkRefs($('.body',o),n);
  $('[data-act=closeart]',o).focus({preventScroll:true});
}
/* Tema completo: apartados plegables; los artículos se pintan al abrir */
function fullTopic(n){
  const tp=Z.topics[n];
  return tp.full.map(([k,list],s)=>{
    const l=Z.laws[k],groups=[];
    list.forEach(x=>{const h=l.a[x][2];const g=groups[groups.length-1];if(g&&g.h===h)g.a.push(x);else groups.push({h,a:[x]})});
    return `<div class="sec">${esc(l.n)}</div><div class="mut">${l.f&&l.f!=='sin modificaciones'?'Texto del BOE actualizado a '+l.f:'Texto del BOE'}</div>`+
    groups.map(g=>`<details class="card art" data-k="${k}" data-a="${esc(g.a.join(','))}"><summary><span class="grow"><b>${esc(g.h||l.s)}</b><span class="mut">${g.a.length>1?'Arts. '+esc(g.a[0])+' a '+esc(g.a[g.a.length-1]):'Art. '+esc(g.a[0])}</span></span></summary></details>`).join('');
  }).join('');
}
function fillArt(d){
  if(d.dataset.done)return;d.dataset.done=1;
  const k=d.dataset.k,div=document.createElement('div');div.className='text ley';div.dataset.law=k;
  div.innerHTML=d.dataset.a.split(',').map(x=>artBody(k,x)).join('');d.append(div);
  linkRefs(div,+location.hash.split('/')[1]);
}
document.addEventListener('toggle',e=>{if(e.target.matches?.('details.art')&&e.target.open)fillArt(e.target)},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeArt()});
