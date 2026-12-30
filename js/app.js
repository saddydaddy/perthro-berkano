import * as shop from './stores/shopify.js?v=63abc6cb';
import * as cart from './cart.js?v=63abc6cb';
import {lite,start as startMotion} from './motion.js?v=63abc6cb';
import {sheet} from './sheet.js?v=63abc6cb';
import {wave} from './wave.js?v=63abc6cb';
import {pencil} from './pencil.js?v=63abc6cb';
import {catalogue} from './catalogue.js?v=63abc6cb';

const pb=window.pb;pb.set('code'); // the loading screen in index.html
const $=s=>document.querySelector(s),root=document.documentElement;
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const money=n=>`${Number.isInteger(n)?n:n.toFixed(2)} €`;
const small=p=>`img/s/${p.img}.webp`,big=p=>`img/${p.img}.webp`;
const base=()=>location.pathname+location.search;
const CAT=!!$('#catalogue'); // catalogue.html: the same garment view, cart and favourites over a grid of its own (js/catalogue.js)
const HEART='<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.9a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z"/></svg>';
const like=p=>`<button class="like" type="button" data-like="${p.id}" aria-pressed="${!!cart.fav(p.id)}" aria-label="Favourite: ${esc(p.name)}">${HEART}</button>`;
const EASE='cubic-bezier(.22,1,.36,1)';
const FLY={duration:430,easing:'cubic-bezier(.3,.72,.14,1)'}; // the garment between the wall and the large view, both ways

let list=[];const byId=new Map();
const from=p=>Math.min(...p.variants.map(v=>v.price));
const gone=p=>!p.variants.some(v=>v.available); // sold out: stays on the wall, cannot be bought
const variant=(p,size)=>p.variants.find(v=>v.size==size);

/* ---------- the wall of garments ---------- */
// Half of the thin figure 8 around a pair of captions: outer curve, two straight lines, diagonals to the border (white is mirrored in the CSS)
const LOOP='<svg class="loop" aria-hidden="true"><path d="M41 .75A40.25 40.25 0 0 0 41 81.25"/><rect x="40.5" y="0"/><rect x="40.5" y="80.5"/><svg x="100%" overflow="visible"><path d="M-36 .75H-35L0 41L-35 81.25H-36"/></svg></svg>';
const card=(p,i,solo=false)=>`<li class="card ${p.tone}${solo?' solo':''}${gone(p)?' gone':''}"><div class="in"><a href="#${p.id}" data-id="${p.id}"><span class="pic"><img src="${small(p)}" srcset="${small(p)} 560w, ${big(p)} ${p.w}w" sizes="(pointer:coarse) 47vw, (max-height:500px) 47vw, min(47vw, max(164px, 80vh - 174px))" alt="" width="${p.w}" height="${p.h}" decoding="async" draggable="false"${i>3?' loading="lazy"':''}></span><span class="cap"><span>${esc(p.name)}</span><b>${gone(p)?'Sold out':money(from(p))}</b>${LOOP}</span></a>${like(p)}</div></li>`;
// always two in a row: black on the left, white on the right
function wall(el,items){
  const end=p=>p.last||gone(p);items=[...items.filter(p=>!end(p)),...items.filter(end)]; // what can be bought comes first
  const b=items.filter(p=>p.tone=='black'),w=items.filter(p=>p.tone=='white'),out=[];
  for(let i=0;i<Math.max(b.length,w.length);i++){
    if(b[i])out.push(card(b[i],i+4,!w[i]));
    if(w[i])out.push(card(w[i],i+4,!b[i]));
  }
  el.innerHTML=out.join('');
}

/* ---------- opened garment ---------- */
// Information sheets, one per address (#returns, #shipping ...). Texts: data/policies.json, seller: data/company.json
const INFO={returns:'Returns & refunds',shipping:'Shipping',terms:'Terms',privacy:'Privacy',contact:'Contact',legal:'Legal notice',withdraw:'Withdraw from a contract'};
for(const k in INFO){const n=$('#cart').cloneNode(true);n.id=k;n.classList.add('info-sheet');n.setAttribute('aria-labelledby',k+'-name');$('#favourites').after(n)}
$('#policies').innerHTML=Object.entries(INFO).map(([k,t])=>`${k=='legal'?'<i></i>':''}<a href="#${k}">${esc(t)}</a>`).join(''); // <i>: the second row begins here on a computer
const CALM='<p class="calm"><a href="#returns">14-day returns</a> in the EU. Made to order, usually <a href="#shipping">sent in 2–7 business days</a>. <a href="#shipping">Free shipping</a> in the EU.</p>';
const OFFER=''; // one line under the price, for example a code for a discount that really works in Shopify. Empty: no line
let policies={},firm=null;

const item=sheet($('#item'),()=>leave()),panes={cart:sheet($('#cart'),()=>leave()),favourites:sheet($('#favourites'),()=>leave())};
for(const k in INFO)panes[k]=sheet($('#'+k),()=>leave());
const stage=$('#item .stage'),strip=$('#item .strip'),dots=$('#item .dots');
const fly=$('#item .fly'),shade=$('#item .shade'),info=$('#item .info');
let open=null,size='',source=null,added=false,picked=false,panel='',focusBack=null;

// More photos beside the first one: on a man, on a woman, from the side with the logo on the sleeve, from behind (rear: "back" is the button), folded or on a hanger (tools/make-shots.py). They load once the garment has landed.
// "still": the first photo, nothing cut at the edges of the strip. Used while the garment flies.
const SHOTS={man:'worn by a man',woman:'worn by a woman',sleeve:'logo on the left sleeve',rear:'from behind',fold:'folded',hanger:'on a hanger'};
// The browser remembers how far the strip was scrolled when it stops being scrollable or visible, and brings that back later:
// so it goes to the first photo while it still scrolls, and once more when it scrolls again.
const first=()=>{aim=null;strip.scrollTo({left:0,behavior:'instant'})};
function still(on){if(on)first();strip.classList.toggle('still',on);if(!on)first();mark()}
function shots(p){
  still(true);for(const s of strip.querySelectorAll('.more'))s.remove();
  const all=p.shots||[];
  strip.insertAdjacentHTML('beforeend',all.map(k=>`<div class="slide more ${k}"><img alt="${esc(p.name)}, ${SHOTS[k]}" draggable="false" data-src="img/m/${p.img}-${k}.webp?p=1227b"></div>`).join(''));
  dots.innerHTML=all.length?[0,...all].map((k,i)=>`<button type="button" aria-label="Photo ${i+1}"></button>`).join(''):'';
  stage.classList.toggle('many',all.length>0);mark();
}
function landed(){
  still(false);
  for(const i of strip.querySelectorAll('[data-src]')){i.src=i.dataset.src;i.removeAttribute('data-src');i.decode().then(()=>i.classList.add('on')).catch(()=>{})}
}
let aim=null,aimed=0; // the photo an arrow is on its way to
const spot=()=>Math.round(strip.scrollLeft/(strip.clientWidth||1));
function mark(){const n=spot();[...dots.children].forEach((d,i)=>d.setAttribute('aria-current',i==n));stage.classList.toggle('first',n<1);stage.classList.toggle('last',n>=strip.children.length-1)}
function turn(n){aim=Math.max(0,Math.min(strip.children.length-1,n));strip.scrollTo({left:aim*strip.clientWidth,behavior:lite()?'instant':'smooth'});clearTimeout(aimed);aimed=setTimeout(()=>aim=null,500)}
const step=d=>turn((aim??spot())+d);
strip.addEventListener('scroll',mark,{passive:true});
// With a mouse: the row of photos follows the hand sideways, a short push is enough for the next photo. Down closes the garment (js/sheet.js).
let held=0;
strip.addEventListener('pointerdown',e=>{
  if(e.pointerType!='mouse'||e.button||strip.children.length<2||strip.classList.contains('still'))return;
  const x0=e.clientX,y0=e.clientY,from=strip.scrollLeft,was=spot();let mode='?',trail=[[x0,e.timeStamp]];
  const mv=e=>{
    const dx=e.clientX-x0,dy=e.clientY-y0;
    if(mode=='?'){if(Math.hypot(dx,dy)<5)return;mode=Math.abs(dx)>Math.abs(dy)?'swipe':'no';if(mode=='swipe'){clearTimeout(held);aim=null;strip.style.scrollSnapType='none';stage.classList.add('held')}}
    if(mode!='swipe')return;
    strip.scrollTo({left:from-dx,behavior:'instant'});trail.push([e.clientX,e.timeStamp]);if(trail.length>6)trail.shift();
  },up=e=>{
    removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    if(mode!='swipe')return;stage.classList.remove('held');
    const a=trail[0],b=trail.at(-1),v=e.timeStamp-b[1]>80?0:(b[0]-a[0])/Math.max(1,b[1]-a[1]),dx=b[0]-x0;
    turn(was+(Math.abs(dx)>strip.clientWidth*.2||Math.abs(v)>.3&&v*dx>0?-Math.sign(dx):0));
    held=setTimeout(()=>strip.style.scrollSnapType='',600);
  };
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
});
stage.addEventListener('click',e=>{const t=e.target.closest('.turn'),d=e.target.closest('.dots button');if(t)step(t.classList.contains('next')?1:-1);else if(d)turn([...dots.children].indexOf(d))});
addEventListener('keydown',e=>{if(open&&!panel&&!e.target.closest('input,select')&&(e.key=='ArrowRight'||e.key=='ArrowLeft'))step(e.key=='ArrowRight'?1:-1)});
// two fingers sideways on a trackpad: one photo for one move, however long it runs on by itself
let wheelAt=0,wheelStep=0,wheelWas=0;
stage.addEventListener('wheel',e=>{
  const x=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX,n=Math.abs(x),t=e.timeStamp;if(n<=(e.shiftKey?0:Math.abs(e.deltaY)))return;
  e.preventDefault();
  if(n>3&&(t-wheelAt>150||t-wheelStep>450&&n>wheelWas*1.6+6)){step(x>0?1:-1);wheelStep=t}
  wheelAt=t;wheelWas=n;
},{passive:false});

const chart=p=>`<table class="chart"><caption>Size chart, cm</caption><tr><th scope="col">Size</th><th scope="col">Length</th><th scope="col">Width</th></tr>${p.variants.map(v=>`<tr><th scope="row">${esc(v.size)}</th><td>${v.cm[0]}</td><td>${v.cm[1]}</td></tr>`).join('')}</table><p>Measured flat. Width is from armpit to armpit. Real garments may differ by up to 5 cm.</p>`;
function fill(p){
  open=p;added=false;picked=false;
  size=cart.fav(p.id)?.size||(p.variants.length==1?p.variants[0].size:'');
  item.el.classList.toggle('dark',p.tone=='white');item.el.classList.toggle('gone',gone(p));
  for(const i of[fly,shade]){i.width=p.w;i.height=p.h;i.src=source?.currentSrc||small(p)} // the picture already on the wall: nothing to load during the flight
  stage.style.setProperty('--k',p.w/p.h);shots(p);
  fly.alt=p.name;item.scroll.scrollTop=0;
  info.innerHTML=`<div class="deal"><h2 id="item-name">${esc(p.name)}</h2>${p.model?`<p class="model">${esc(p.model)}</p>`:''}<p class="price"></p>${OFFER&&!gone(p)?`<p class="offer">${esc(OFFER)}</p>`:''}<div class="pick"><b>Select size</b>${p.variants[0].cm?'<button type="button" id="guide">Size chart</button>':''}</div><div class="sizes" role="group" aria-label="Size">${p.variants.map(v=>`<button type="button" data-size="${esc(v.size)}"${v.available?'':' disabled'}>${esc(v.size)}</button>`).join('')}</div><div class="buy"><button class="main" type="button" id="add"></button>${like(p)}</div><p class="hint" role="status"></p></div>${gone(p)?'':CALM}<div class="text">${p.text.map(t=>`<p>${esc(t)}</p>`).join('')}${p.variants[0].cm?chart(p):''}</div>`;
  paint();
}
function paint(){
  // "was" in data/products.json: the price before a real discount (in the EU: the lowest of the last 30 days). Without it only the price stands here
  const now=variant(open,size)?.price??from(open),was=+open.was||0;
  info.querySelector('.price').innerHTML=esc(money(now))+(was>now?` <s><span class="sr">Before: </span>${esc(money(was))}</s> <em>${Math.round((1-now/was)*100)}% off</em>`:'');
  for(const b of info.querySelectorAll('[data-size]'))b.setAttribute('aria-pressed',b.dataset.size==size);
  $('#add').textContent=gone(open)?'Sold out':added?'View cart':'Add to cart';$('#add').disabled=gone(open);
}
info.addEventListener('click',e=>{
  const s=e.target.closest('[data-size]');
  if(s){size=s.dataset.size;added=false;picked=true;cart.pickSize(open.id,size);info.querySelector('.hint').textContent='';paint();return}
  if(e.target.id=='guide')return info.querySelector('.chart').scrollIntoView({block:'center',behavior:lite()?'auto':'smooth'});
  if(e.target.id!='add')return;
  if(added)return go('cart');
  if(!size){info.querySelector('.hint').textContent='Choose a size first.';return}
  cart.add(open.id,size);added=true;picked=false;paint();info.querySelector('.hint').textContent='Added to cart.';
});

// where the picture is really drawn inside its box (it stands on the bottom edge, in the catalogue in the middle)
function drawn(img,p){const r=img.getBoundingClientRect(),k=Math.min(r.width/p.w,r.height/p.h),w=p.w*k,h=p.h*k;return{x:r.left+(r.width-w)/2,y:r.bottom-h-(CAT?(r.height-h)/2:0),w,h}}
const cardOf=(id,seen)=>[...document.querySelectorAll(`.card a[data-id="${id}"] img,.tile a[data-id="${id}"] .flat`)].find(i=>{const r=i.getBoundingClientRect();return !seen||r.bottom>52&&r.top<innerHeight});

// the garment takes what the rows with name, sizes and Add leave free
const room=()=>{const d=info.firstElementChild;if(d&&open)item.el.style.setProperty('--deal',d.offsetHeight+'px')};
new ResizeObserver(room).observe(info);
function showItem(p){
  const already=!!open;if(!already)source=source&&source.closest('a').dataset.id==p.id?source:cardOf(p.id,true);fill(p);
  if(already){room();swapBig(p);landed();return}
  lock(true);item.reset();item.el.hidden=false;room();
  let done=Promise.resolve();
  if(!lite()){
    const all=[];
    if(source){
      const s=drawn(source,p),t=fly.getBoundingClientRect(),k=s.w/t.width;
      source.classList.add('away');
      all.push(fly.animate([{transform:`translate(${s.x+s.w/2-t.left-t.width/2}px,${s.y+s.h/2-t.top-t.height/2}px) scale(${k})`},{transform:'none'}],FLY));
    }else all.push(fly.animate([{transform:'translateY(16%) scale(.55)',opacity:0},{opacity:1,offset:.35},{transform:'none'}],FLY));
    shade.animate([{opacity:0},{opacity:0,offset:.6},{}],{duration:650});
    all.push(item.el.querySelector('.bg').animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'}));
    info.animate([{opacity:0,transform:'translateY(26px)'},{opacity:1,transform:'none'}],{duration:320,delay:250,easing:EASE,fill:'backwards'});
    done=Promise.allSettled(all.map(a=>a.finished));
  }
  done.then(()=>{if(open==p){swapBig(p);landed();if(!panel)item.scroll.focus({preventScroll:true})}});
}
function swapBig(p){const i=new Image;i.src=big(p);i.decode().then(()=>{if(open==p)fly.src=i.src}).catch(()=>{})}

function hideItem(){
  const p=open;if(!p)return;
  if(picked&&cart.fav(p.id))toast(`Saved to favourites: ${p.name}, ${size}`);
  open=null;still(true); // back to the first photo at once: that is the one that flies home
  const back=cardOf(p.id,true)&&(source?.isConnected&&inView(source)?source:cardOf(p.id,true)),old=source;source=null;
  const finish=()=>{old?.classList.remove('away');back?.classList.remove('away');if(!open){item.el.hidden=true;item.reset()}};
  lock(!!panel);
  if(lite())return finish();
  if(back){
    const f=fly.getBoundingClientRect(),t=drawn(back,p),c=fly.cloneNode();
    if(old&&old!=back)old.classList.remove('away');back.classList.add('away');
    c.className='clone';c.alt='';c.style.cssText=`width:${f.width}px;height:${f.height}px;opacity:${getComputedStyle(fly).opacity}`;document.body.append(c);fly.style.visibility='hidden';
    c.animate([{transform:`translate(${f.left}px,${f.top}px)`},{transform:`translate(${t.x}px,${t.y}px) scale(${t.w/f.width})`}],{...FLY,fill:'forwards'}).finished.catch(()=>{}).then(()=>{back.classList.remove('away');requestAnimationFrame(()=>c.remove())});
    item.el.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-out',fill:'forwards'}).finished.catch(()=>{}).then(a=>{fly.style.visibility='';if(!open){item.el.hidden=true;item.reset()}a?.cancel()});
  }else slideAway(item,()=>{finish()});
}
const inView=i=>{const r=i.getBoundingClientRect();return r.bottom>52&&r.top<innerHeight};
function slideAway(s,then){
  const at=s.el.style.transform||'none';
  s.el.animate([{transform:at,opacity:1},{transform:'translate3d(0,100vh,0) scale(.8)',opacity:1}],{duration:300,easing:'cubic-bezier(.4,0,.8,.6)',fill:'forwards'}).finished.catch(()=>{}).then(a=>{then();a?.cancel()});
}
function lock(on){root.classList.toggle('lock',on);$('#shop').inert=on;item.el.inert=!!panel;if(!on&&focusBack){focusBack.focus({preventScroll:true});focusBack=null}}

/* ---------- cart and favourites ---------- */
const body={cart:$('#cart .cartbody'),favourites:$('#favourites .cartbody')};for(const k in INFO)body[k]=$(`#${k} .cartbody`);let ready=false;
const sizes=(p,now)=>p.variants.filter(x=>x.available||x.size==now).map(x=>`<option${x.size==now?' selected':''}>${esc(x.size)}</option>`).join('');
const pic=p=>`<img src="${small(p)}" alt="" width="${p.w}" height="${p.h}">`;
const row=l=>{const p=byId.get(l.id),v=variant(p,l.size);
  return `<div class="line" data-id="${l.id}" data-size="${esc(l.size)}"><a class="th ${p.tone}" href="#${p.id}" aria-label="Open ${esc(p.name)}">${pic(p)}</a><div><div class="n"><a href="#${p.id}">${esc(p.name)}</a><b>${money(v.price*l.qty)}</b></div><div class="c"><select aria-label="Size of ${esc(p.name)}">${sizes(p,l.size)}</select><span class="q"><button type="button" data-do="less" aria-label="One less ${esc(p.name)}">−</button><output>${l.qty}</output><button type="button" data-do="more" aria-label="One more ${esc(p.name)}">+</button></span></div></div></div>`};
// every favourite has its own Add; nothing adds them all at once
const favCard=(f,i)=>{const p=byId.get(f.id),there=cart.inBag(f.id,f.size);
  return `<article class="fav${i?'':' top'}${gone(p)?' gone':''}" data-id="${p.id}"><a class="art ${p.tone}" href="#${p.id}" aria-label="Open ${esc(p.name)}">${pic(p)}</a><div class="n"><a href="#${p.id}">${esc(p.name)}<b>${gone(p)?'Sold out':money(variant(p,f.size)?.price??from(p))}</b></a>${like(p)}</div>${gone(p)?'':`<div class="c"><select aria-label="Size of ${esc(p.name)}">${f.size?'':'<option value="">Size</option>'}${sizes(p,f.size)}</select><button type="button" data-do="${there?'open':'add'}"${there?' class="done"':''} aria-label="${there?`View cart, ${esc(p.name)} is in it`:`Add to cart: ${esc(p.name)}`}">${there?'View cart':'Add to cart'}</button></div>`}</article>`};
function paintAll(){
  const n=cart.count(),fs=cart.favourites();
  $('#count').textContent=`(${n})`;$('#favs').textContent=fs.length;
  $('.favlink').classList.toggle('has',fs.length>0);$('.favlink').setAttribute('aria-label',`Favourites, ${fs.length}`);
  for(const b of document.querySelectorAll('[data-like]'))b.setAttribute('aria-pressed',!!cart.fav(b.dataset.like));
  if(panel&&!INFO[panel])paintPane(panel);
}
function paintPane(name){
  if(INFO[name])return paintInfo(name);
  if(name=='favourites'){
    const [top,...rest]=cart.favourites();
    body.favourites.innerHTML=`<h2 id="fav-name">Favourites</h2>${top?favCard(top,0)+(rest.length?`<div class="rest">${rest.map((f,i)=>favCard(f,i+1)).join('')}</div>`:''):'<p class="sub">Tap a heart on any garment and it stays here.</p>'}`;
    return;
  }
  const bag=cart.bag(),fs=cart.favourites().length,sum=bag.reduce((n,l)=>n+l.qty*variant(byId.get(l.id),l.size).price,0);
  if(!bag.length)ready=false;
  body.cart.innerHTML=`<h2 id="cart-name">Cart</h2>${bag.length?bag.map(row).join('')+`<p class="sum"><span>Total</span><span>${money(sum)}</span></p>`+(ready?`<div class="panel" role="status"><p><b>The shop opens soon.</b> Nothing was ordered or charged.</p><button class="main" type="button" data-do="back">Back to cart</button></div>`:`<button class="main" type="button" data-do="prepare">Checkout</button>`)+CALM:`<p class="sub">Nothing to buy yet.</p>`}${fs?`<button class="second" type="button" data-do="favs">Favourites (${fs})</button>`:''}`;
}
const mailTo=()=>firm?.email?`<a href="mailto:${esc(firm.email)}">${esc(firm.email)}</a>`:'<b>[email coming soon]</b>';
function paintInfo(k){
  const ps=a=>a.map(t=>`<p>${t}</p>`).join(''),who=(label,v)=>v?[`${label}: ${esc(v)}`]:[];let h=''; // a line without a value is left out
  if(policies[k])h=ps(policies[k].text.map(t=>esc(t).replaceAll('{email}',mailTo())));
  else if(k=='privacy')h=ps(['Your favourites and cart stay on this device.','If you subscribe to the newsletter, your email address is stored at Shopify and used only to send you our news. Every email has a link to unsubscribe.','You pay on Shopify’s checkout. What you enter there is handled as described in the <a href="https://perthroberkano.myshopify.com/policies/privacy-policy">privacy policy of the shop</a>.']);
  else if(k=='contact')h=ps([`Email: ${mailTo()}`,...who('Seller',firm?.name),...who('Address',firm?.address)]);
  else if(k=='legal')h=ps([`Shop: ${esc(firm?.shop||'Perthro Berkano Store')}`,...who('Seller',firm?.name),...who('Company code',firm?.code),...who('Address',firm?.address),`Email: ${mailTo()}`]);
  else if(k=='withdraw')h=ps(['In the EU you can withdraw within 14 days of receiving your order. See <a href="#returns">Returns &amp; refunds</a>.','Sign in with the email you ordered with; a code comes by email, no password. Open your order and choose Return, or Cancel if it has not been sent yet. You get a confirmation by email.','If you simply changed your mind, you pay for sending the garment back. If it is faulty, damaged or the wrong one, we pay.'])+`<a class="main" href="${shop.account}">Withdraw from contract here</a>`;
  else h=ps(['This text did not load. Please reload the page.']);
  body[k].innerHTML=`<h2 id="${k}-name">${esc(INFO[k])}</h2><div class="policy">${h}</div>`;
}
body.cart.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');if(!b)return;const d=b.dataset.do;
  if(d=='favs')return go('favourites');
  if(d=='prepare'){
    const r=await shop.checkout(cart.bag().map(l=>{const product=byId.get(l.id),v=variant(product,l.size);return{product,size:l.size,qty:l.qty,price:v.price,ref:v.ref}}));
    if(r.status=='redirect'){location.assign(r.url);return}
    ready=true;paintPane('cart');body.cart.querySelector('.panel')?.scrollIntoView({block:'nearest'});return}
  if(d=='back'){ready=false;paintPane('cart');return}
  const {id,size:s}=b.closest('.line').dataset,l=cart.bag().find(l=>l.id==id&&l.size==s);ready=false;
  if(d=='less'&&l.qty==1)toast('Moved to favourites');
  cart.setQty(id,s,l.qty+(d=='more'?1:-1));
  (body.cart.querySelector(`.line[data-id="${id}"][data-size="${CSS.escape(s)}"] [data-do="${d}"]`)||panes.cart.scroll).focus({preventScroll:true}); // the list was redrawn
});
body.cart.addEventListener('change',e=>{const l=e.target.closest('.line');if(l){ready=false;cart.setSize(l.dataset.id,l.dataset.size,e.target.value)}});
body.favourites.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  if(b.dataset.do=='open')return go('cart');
  const c=b.closest('.fav'),id=c.dataset.id,size=cart.fav(id).size;
  if(!size){const s=c.querySelector('select');s.classList.add('ask');s.focus();toast('Choose a size first');return}
  cart.add(id,size);toast(`Added to cart: ${byId.get(id).name}, ${size}`);
  body.favourites.querySelector(`.fav[data-id="${id}"] [data-do]`)?.focus({preventScroll:true});
});
// the list was redrawn: only the keyboard needs its place back; on a phone a focus would open the size menu a second time
body.favourites.addEventListener('change',e=>{const c=e.target.closest('.fav');if(c&&e.target.value){cart.pickSize(c.dataset.id,e.target.value);if(root.classList.contains('keys'))body.favourites.querySelector(`.fav[data-id="${c.dataset.id}"] select`)?.focus({preventScroll:true})}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-like]');if(!b)return;const id=b.dataset.like;if(open?.id==id)picked=false;cart.toggle(id,open?.id==id?size:'');if(panel)panes[panel].scroll.focus({preventScroll:true})});

// Panes slide over whatever is open. Going back uncovers the one below.
function openPane(name,back){
  if(panel==name)return;const was=panel;panel=name;ready=false;
  const p=panes[name];paintPane(name);p.reset();p.el.hidden=false;p.scroll.scrollTop=0;
  p.el.style.zIndex=back?30:31;if(was)panes[was].el.style.zIndex=back?31:30;
  const settle=()=>{if(was&&panel!=was){panes[was].el.hidden=true;panes[was].reset()}};
  if(back&&open){const o=item.el;o.style.zIndex=32;dropItem();lite()?endItem():slideAway(item,endItem)}
  lock(true);
  if(lite())settle();
  else if(back&&was)slideAway(panes[was],settle);
  else if(!back)p.el.animate([{transform:'translate3d(0,100%,0)'},{transform:'none'}],{duration:380,easing:EASE}).finished.catch(()=>{}).then(settle);
  p.scroll.focus({preventScroll:true});
}
function closePane(){
  if(!panel)return;const was=panel;panel='';lock(!!open);
  const done=()=>{if(panel!=was){panes[was].el.hidden=true;panes[was].reset()}};
  lite()?done():slideAway(panes[was],done);
}
function dropItem(){open=null;source?.classList.remove('away');source=null}
function endItem(){item.el.style.zIndex='';if(!open){item.el.hidden=true;item.reset()}}

/* ---------- addresses: #garment, #favourites, #cart ---------- */
const target=()=>{let h='';try{h=cart.current(decodeURIComponent(location.hash.slice(1)))}catch{}return panes[h]||byId.has(h)?h:''};
let leaving=0,depth=0;
function render(t=target(),back=false){
  if(panes[t])return openPane(t,back);
  if(t){if(open?.id!=t)showItem(byId.get(t));return closePane()}
  if(panel&&open){dropItem();endItem()}
  closePane();hideItem();
}
function go(id){if(leaving)return;const prev=target();history.pushState({inside:++depth,prev},'','#'+id);render(id)}
// Close the top sheet at once, then step the address back.
function leave(){
  if(leaving||!open&&!panel)return;
  const s=history.state;
  if(s?.inside){render(s.prev,true);leaving=setTimeout(()=>{leaving=0;render()},600);history.back()}
  else{history.replaceState(null,'',base());render('')}
}
addEventListener('popstate',()=>{clearTimeout(leaving);leaving=0;const d=history.state?.inside||0,back=d<depth;depth=d;render(target(),back)});
addEventListener('hashchange',()=>{if(!leaving)render()});
addEventListener('keydown',e=>{if(e.key=='Escape')leave()});
document.addEventListener('click',e=>{if((open||panel)&&(e.target==document.body||e.target==root))leave()}); // beside the column
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const id=a.getAttribute('href').slice(1);
  if(!panes[id]&&!byId.has(id))return;
  e.preventDefault();if(leaving)return;
  if(!open&&!panel)focusBack=a;
  source=a.querySelector('.pic img,.flat')||null;go(id);
});
let tt;function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2200)}

const ICONS={
 "Instagram": "M7 0h10a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7Zm0 2.2A4.8 4.8 0 0 0 2.2 7v10A4.8 4.8 0 0 0 7 21.8h10a4.8 4.8 0 0 0 4.8-4.8V7A4.8 4.8 0 0 0 17 2.2ZM12 5.8a6.2 6.2 0 1 1 0 12.4 6.2 6.2 0 0 1 0-12.4Zm0 2.2a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm6.4-3.9a1.45 1.45 0 1 1 0 2.9 1.45 1.45 0 0 1 0-2.9Z",
 "TikTok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
 "Threads": "M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"
};
// Name, address, profiles and newsletter live only in data/company.json. "show": false removes the company line.
function company(){
  try{
    const c=firm;if(!c)return;
    $('#company').textContent=c.show?[c.name,c.address].filter(Boolean).join(', '):'';
    // an icon becomes a link as soon as its address is filled in
    const icons=Object.entries(c.social).filter(([n])=>ICONS[n]).map(([n,u])=>{const svg=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[n]}"/></svg>`;return `<li>${/^https:/.test(u)?`<a href="${esc(u)}" aria-label="${n}">${svg}</a>`:`<span role="img" aria-label="${n}">${svg}</span>`}</li>`}).join('');
    for(const l of document.querySelectorAll('.social'))l.innerHTML=icons;
  }catch(e){console.error(e)}
}
// Support block: an amount and the shop's own checkout for it. Its products are in the shop file (support).
if($('#own')){const own=$('#own'),b=$('#give'),say=t=>$('#give-note').textContent=t,MAX=500;let sum=5;
  const show=()=>{for(const x of document.querySelectorAll('[data-sum]'))x.setAttribute('aria-pressed',+x.dataset.sum===sum&&!own.value);
    own.parentNode.classList.toggle('on',!!own.value||sum===0);own.style.width=own.value?own.value.length+.4+'ch':'';b.textContent=sum?`Support with ${sum} €`:'Support';say('')};
  $('.sums').addEventListener('click',e=>{const k=e.target.closest('[data-sum]');if(k){own.value='';sum=+k.dataset.sum;show()}});
  const typed=()=>{const t=own.value.trim();sum=/^\d+$/.test(t)?+t:0;show();if(t&&!sum)say('Whole euros only, please.')}; // 12.50 is not read as 1250
  own.addEventListener('focus',typed);own.addEventListener('input',typed);
  own.addEventListener('keydown',e=>{if(e.key=='Enter')b.click()});
  b.addEventListener('click',async()=>{
    if(b.disabled)return;
    if(!sum||sum>MAX){own.focus();say(sum?`The most is ${MAX} €.`:'Please enter an amount in whole euros.');return}
    b.disabled=true;say('');
    try{const r=await shop.support(sum);if(r.status=='redirect'){location.assign(r.url);setTimeout(()=>b.disabled=false,4000);return}say(r.status=='closed'?'The shop opens soon.':'Not connected yet.')}
    catch(e){console.error(e);say('That did not work. Please try again in a moment.')}
    b.disabled=false;
  });
}
$('#news')?.addEventListener('submit',async e=>{
  e.preventDefault();const f=$('#news'),i=$('#email'),b=f.querySelector('button'),say=t=>$('#news-note').textContent=t,mail=i.value.trim();
  if(b.disabled)return;
  if(!mail||!i.checkValidity()){say('Please enter a full email address.');i.focus();return}
  b.disabled=true;say('');b.textContent='Sending';
  let ok=false;try{ok=await shop.subscribe(mail)}catch(e){console.error(e)}
  if(!ok){b.disabled=false;b.textContent='Subscribe';say('That did not work. Please try again in a moment.');return}
  f.classList.add('done');b.textContent='Thank you';const t=document.createElement('b');t.setAttribute('role','status');t.textContent='You are on the list';f.querySelector('.field').append(t);
});

// the arrow back to the top shows after one screen
{const up=$('#up');let on=false;const see=()=>{const now=scrollY>innerHeight*.9;if(now!=on)up.classList.toggle('on',on=now)};
addEventListener('scroll',see,{passive:true});see();up.addEventListener('click',()=>scrollTo({top:0,behavior:lite()?'auto':'smooth'}))}

// while the footer is on the screen, the backdrop behind the column is black (css: .end)
new IntersectionObserver(([e])=>root.classList.toggle('end',e.isIntersecting)).observe($('footer'));

// Turning the phone changes the width of everything: stay at the garment that was in the middle, or at the opened one.
function keepPlace(){
  let w=innerWidth,spot=null,t=0;
  const note=()=>{if(innerWidth!=w)return;spot=null;const m=innerHeight/2;
    for(const e of document.querySelectorAll('main>*,footer,.card')){const r=e.getBoundingClientRect();if(r.top<=m&&r.bottom>m)spot={e,k:(m-r.top)/r.height}}}; // the last match is the card inside its list
  addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(note,150)},{passive:true});note();
  addEventListener('resize',()=>{if(innerWidth==w)return;w=innerWidth;clearTimeout(t);
    const own=source?.closest('.card'),s=open&&own?{e:own,k:.5}:spot;
    if(s&&(scrollY>8||open)){const r=s.e.getBoundingClientRect();scrollTo(0,scrollY+r.top+r.height*s.k-innerHeight/2)}
    t=setTimeout(note,300)});
}

/* ---------- start ---------- */
try{
  const json=f=>fetch(`data/${f}.json?v=63abc6cb`).then(r=>r.ok?r.json():null).catch(()=>null);
  [list,policies,firm]=await Promise.all([shop.products(),json('policies').then(p=>p||{}),json('company')]);for(const p of list)byId.set(p.id,p);
  // the start page keeps its own choice; garments marked "only":"catalogue" and everything else are in the catalogue
  if(CAT)catalogue(list.filter(p=>p.rank).sort((a,b)=>a.rank-b.rank),{esc,money,like});
  else{
  const wallList=list.filter(p=>p.only!='catalogue');
  const lead=['line-duck-tee','skeleton-duck-tee'].map(i=>byId.get(i)).filter(Boolean);
  $('#lead').innerHTML=lead.map((p,i)=>card(p,i)).join('');
  wall($('#tees'),wallList.filter(p=>p.kind=='tee'&&!lead.includes(p)));
  wall($('#hoodies'),wallList.filter(p=>p.kind=='hoodie'));
  }
  cart.onChange(paintAll);
  cart.init((id,size)=>byId.has(id)&&(!size||!!variant(byId.get(id),size)),(id,size)=>variant(byId.get(id),size).available);
  company();
  await pb.css; // from here on places on the page are measured
  startMotion([...document.querySelectorAll('.card')]);
  depth=history.state?.inside||0;
  if(target())render();
  const anchor=['#tees','#hoodies','#about'].includes(location.hash)&&$(location.hash);
  pb.before=()=>anchor&&anchor.scrollIntoView();
  pb.set('list');
  // the photos of the first screen, unpacked before anything shows; one that fails does not hold up the rest
  const from=anchor?anchor.offsetTop:pb.y,paper=Object.assign(new Image,{src:'img/paper.webp'});
  const first=[paper,...open?[fly]:[],...[...document.querySelectorAll('.card .pic img')].filter(i=>{const r=i.getBoundingClientRect(),t=r.top+scrollY;return t<from+innerHeight&&t+r.height>from})];let n=0;
  for(const i of first){i.loading='eager';i.style.opacity=0;i.decode().catch(()=>{}).then(()=>{i.style.opacity='';pb.set('photos',++n/first.length)})} // never half a photo
  if(CAT&&pb.y)scrollTo({top:pb.y,behavior:'instant'});
  await pb.shown;
  (panel?panes[panel]:open&&item)?.scroll?.focus({preventScroll:true});
  if(!CAT){
  keepPlace();
  // decoration only: the shop works without it
  try{pencil($('#shop'),$('.backdrop'))}catch(e){console.error(e)}
  try{wave($('#shop'),pb.string)}catch(e){console.error(e)}
  }
}catch(e){console.error(e);pb.fail()}
