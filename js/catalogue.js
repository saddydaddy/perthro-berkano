// The catalogue: a plain grid with filters, sorting and "Load more". Everything chosen stands in the address,
// so Back, a reload and a sent link show the same garments. js/app.js opens the garment, the cart and the favourites.
const $=s=>document.querySelector(s),SIZES=['S','M','L','XL','2XL','3XL','4XL','5XL'];
const VIEWS={all:['All',()=>true],new:['New',p=>p.new],tees:['Tees',p=>p.kind=='tee'],hoodies:['Hoodies',p=>p.kind=='hoodie'],patterns:['Patterns',p=>p.style=='pattern']};
const NAME={tee:'Tees',hoodie:'Hoodies',drawing:'Single drawing',pattern:'Pattern',black:'Black',white:'White'};
const GROUPS=[['product','Product',['tee','hoodie'],p=>p.kind],['style','Style',['drawing','pattern'],p=>p.style||'drawing'],['colour','Colour',['black','white'],p=>p.tone],['size','Size',SIZES]];
const SORTS={featured:null,newest:(a,b)=>!!b.new-!!a.new,'price-low':(a,b)=>a.from-b.from,'price-high':(a,b)=>b.from-a.from};
// 24 at once: full rows in 2, 3 and 4 columns, and inside the 15 to 30 that usability studies advise for a phone (Baymard)
const PER=[12,24,48],USUAL=24;

export function catalogue(all,{esc,money,like}){
  const phone=matchMedia('(max-width:860px)'),mouse=matchMedia('(hover:hover)').matches,shelf=$('.shelf'),form=$('#form');
  const list=all.map(p=>({...p,from:Math.min(...p.variants.map(v=>v.price))}));
  const on=Object.fromEntries(GROUPS.map(([g])=>[g,new Set]));
  let view='all',sort='featured',per=USUAL,shown=per,was=location.search;
  const has=(p,g,v)=>g=='size'?p.variants.some(x=>x.size==v&&x.available):GROUPS.find(x=>x[0]==g)[3](p)==v;
  const fits=(p,skip)=>VIEWS[view][1](p)&&GROUPS.every(([g])=>g==skip||!on[g].size||[...on[g]].some(v=>has(p,g,v)));

  form.innerHTML=GROUPS.map(([g,t,o])=>`<fieldset><legend>${t}</legend>${g=='size'?`<div class="fsize">${o.map(v=>`<label><input type="checkbox" name="size" value="${v}">${v}</label>`).join('')}</div>`:
    o.map(v=>`<label class="opt${g=='colour'?' dot '+v:''}"><input type="checkbox" name="${g}" value="${v}">${NAME[v]}<small></small></label>`).join('')}</fieldset>`).join('');
  for(const e of document.querySelectorAll('.per'))e.insertAdjacentHTML('beforeend',PER.map(n=>`<button type="button" data-per="${n}" aria-label="Show ${n} garments at once">${n}</button>`).join(''));

  const tiles=new Map(list.map(p=>[p.id,p]));
  function tile(p,i){
    const li=document.createElement('li');li.className='tile '+p.tone;li.dataset.tile=p.id;
    li.innerHTML=`${p.new?'<span class="tag">New</span>':''}<a href="#${p.id}" data-id="${p.id}"><span class="shot"><img class="flat" src="img/s/${p.img}.webp" srcset="img/s/${p.img}.webp 560w, img/${p.img}.webp ${p.w}w" sizes="(max-width:1150px) 42vw, 26vw" alt="" draggable="false"${i>5?' loading="lazy"':''}>${mouse?`<img class="on" src="img/p/${p.img}.webp" alt="" loading="lazy" draggable="false">`:''}</span><span class="txt"><b>${esc(p.name)}</b><i>${p.variants.some(v=>v.available)?money(p.from):'Sold out'}</i><span>${p.tone=='black'?'Black':'White'} unisex ${p.kind}</span></span></a>${like(p)}`;
    return li;
  }
  const made=new Map; // a tile is made once and then only moved, so its pictures do not load again
  const get=(p,i)=>{if(!made.has(p.id))made.set(p.id,tile(p,i));return made.get(p.id)};

  function draw(){
    const found=list.filter(p=>fits(p));if(SORTS[sort])found.sort(SORTS[sort]);
    const now=found.slice(0,shown);$('#tiles').replaceChildren(...now.map(get));
    const title=VIEWS[view][0];$('#title').innerHTML=`${title} <span>(${found.length})</span>`;document.title=`${view=='all'?'Catalogue':title} | Perthro Berkano Store`;
    $('.none').hidden=!!found.length;$('#apply').textContent=`Show ${found.length}`;$('#sort').value=sort;
    for(const a of document.querySelectorAll('.views a'))a.dataset.view==view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
    let n=0;$('#chips').innerHTML=GROUPS.flatMap(([g])=>[...on[g]].map(v=>{n++;return`<button type="button" data-g="${g}" data-v="${v}" aria-label="Remove filter ${NAME[v]||v}">${NAME[v]||v} &times;</button>`})).join('')+(n?'<button type="button" class="all">Clear all</button>':'');
    for(const i of form.elements)if(i.type=='checkbox'){i.checked=on[i.name].has(i.value);const c=i.parentNode.querySelector('small');if(c)c.textContent=list.filter(p=>fits(p,i.name)&&has(p,i.name,i.value)).length}
    $('#toggle').textContent=phone.matches?'Filter'+(n?` (${n})`:''):shelf.classList.contains('wide')?'Show filters':'Hide filters';
    // the row under the grid
    $('.more-row').hidden=!found.length;$('#seen').textContent=`${now.length} of ${found.length} garments`;$('#bar').max=found.length||1;$('#bar').value=now.length;
    const left=found.length-now.length;$('#next').hidden=!left;$('#bar').hidden=!left;$('#next').textContent=`Load ${Math.min(per,left)} more`;
    for(const b of document.querySelectorAll('[data-per]'))b.setAttribute('aria-pressed',+b.dataset.per==per);
    for(const e of document.querySelectorAll('.per'))e.hidden=found.length<=PER[0];
  }
  /* ---- the address ---- */
  function read(){
    const q=new URLSearchParams(location.search);
    view=Object.hasOwn(VIEWS,q.get('view'))?q.get('view'):'all';sort=Object.hasOwn(SORTS,q.get('sort'))?q.get('sort'):'featured';
    for(const [g,,o] of GROUPS)on[g]=new Set((q.get(g)||'').split(',').filter(v=>o.includes(v)));
    let kept=0;try{kept=+localStorage.getItem('pb-show')}catch{}
    per=[+q.get('show'),kept].find(n=>PER.includes(n))||USUAL;shown=Math.max(per,Math.min(list.length,+q.get('shown')||0));
  }
  function write(push){
    const q=new URLSearchParams(location.search),put=(k,v,usual)=>v&&v!=usual?q.set(k,v):q.delete(k);
    put('view',view,'all');put('sort',sort,'featured');for(const [g] of GROUPS)put(g,[...on[g]].join(','));put('show',per,USUAL);put('shown',shown,per);
    const s=q.toString().replaceAll('%2C',','),url=location.pathname+(s?'?'+s:'');
    if(push)history.replaceState({...history.state,y:scrollY},''); // Back returns to the same place
    push?history.pushState(null,'',url):history.replaceState(history.state,'',url+location.hash);was=location.search;
  }
  const change=()=>{shown=per;write();draw()};
  const top=()=>{if(scrollY>0)scrollTo({top:0,behavior:'instant'})};
  const clear=()=>{for(const g in on)on[g].clear();change()};

  form.addEventListener('change',e=>{const s=on[e.target.name];e.target.checked?s.add(e.target.value):s.delete(e.target.value);change();if(!phone.matches)top()});
  form.addEventListener('submit',e=>e.preventDefault());
  $('#sort').addEventListener('change',e=>{sort=e.target.value;change();top()});
  $('#clear').addEventListener('click',clear);
  $('#chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.className=='all')clear();else{on[b.dataset.g].delete(b.dataset.v);change()}});
  $('#next').addEventListener('click',()=>{const n=$('#tiles').children.length;shown=n+per;write();draw();$('#tiles').children[n]?.querySelector('a').focus({preventScroll:true})});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-per]'),a=e.target.closest('.views a');
    if(b){per=+b.dataset.per;try{localStorage.setItem('pb-show',per)}catch{}
      const below=!!b.closest('.more-row');change();if(below)$('#tiles').lastElementChild?.scrollIntoView({block:'end',behavior:'instant'})}
    if(a&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();const other=view!=a.dataset.view;view=a.dataset.view;for(const g in on)on[g].clear();shown=per;write(other);draw();top()}
  });
  // the filters: a column on a computer, a full page on a phone
  const shut=()=>{if(!shelf.classList.contains('open'))return;shelf.classList.remove('open');document.documentElement.classList.remove('lock');$('#toggle').focus({preventScroll:true})};
  $('#toggle').addEventListener('click',()=>{if(phone.matches){shelf.classList.add('open');document.documentElement.classList.add('lock');$('#close').focus()}else{shelf.classList.toggle('wide');draw()}});
  $('#close').addEventListener('click',shut);$('#apply').addEventListener('click',()=>{shut();top()});
  addEventListener('keydown',e=>{if(e.key=='Escape')shut()});
  phone.addEventListener('change',()=>{shut();draw()});
  // Back and forward between addresses of the catalogue; opening and closing a garment changes only the part after #
  addEventListener('popstate',e=>{if(location.search==was)return;was=location.search;read();draw();scrollTo({top:e.state?.y||0,behavior:'instant'})});
  read();draw();
}
