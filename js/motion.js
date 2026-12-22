// Decides how much motion this device gets, and scales the garments where CSS cannot.
const root=document.documentElement,calm=matchMedia('(prefers-reduced-motion: reduce)');
export const forced=new URLSearchParams(location.search).get('lite'); // ?lite=1 simple site, ?lite=0 full site
const remembered=()=>{try{return sessionStorage.getItem('pb-lite')=='1'}catch{return false}};
const weak=()=>navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2||navigator.connection?.saveData===true;

export const lite=()=>root.classList.contains('lite');
function decide(){root.classList.toggle('lite',forced?forced=='1':calm.matches||weak()||remembered())}
decide();calm.addEventListener('change',()=>{decide();apply()});

let cards=[],vh=0,raf=0;
const native=CSS.supports('animation-timeline: view()');
const BAR=64; // same as scroll-padding-top in the CSS, which the browser's own timeline leaves out
const START=.66,END=.72;
const low=matchMedia('(max-height:500px) and (min-width:520px)'),LOW=.41; // a phone lying on its side: the same as in css/shop.css
export const curve=p=>p<=START?1:1-(1-END)*((p-START)/(1-START))**1.6;

// Positions are read once, not while scrolling.
function measure(){
  vh=innerHeight;
  for(const c of cards){const r=c.el.getBoundingClientRect();c.top=r.top+scrollY;c.h=r.height}
}
function frame(){
  raf=0;const y=scrollY;
  for(const c of cards){
    const p=(y+vh-c.top)/(vh-BAR+c.h);
    if(p<-.1||p>1.1)continue;
    const s=Math.round(curve(Math.min(1,Math.max(0,low.matches?(p-LOW)/(1-LOW):p)))*1000)/1000;
    if(s!==c.s){c.s=s;c.img.style.transform=`scale(${s})`}
  }
}
function apply(){
  if(native)return;
  if(lite()){for(const c of cards){c.s=0;c.img.style.transform=''}return}
  measure();frame();
}

// If frames really drop while scrolling, switch to the simple site for this visit.
let last=0,times=[],sampling=0,quiet=0;
function sample(t){
  if(last){const d=t-last;if(d<250)times.push(d)}
  last=t;
  if(sampling)requestAnimationFrame(sample);else last=0;
}
export function janky(list){
  if(list.length<45)return false;
  const s=[...list].sort((a,b)=>a-b),normal=s[Math.floor(s.length*.25)];
  return list.filter(d=>d>28&&d>normal*1.7).length/list.length>.2; // steady 30 fps (battery saver) is not a fault
}
function judge(){
  sampling=0;
  if(!janky(times)){times=times.slice(-120);return}
  times=[];root.classList.add('lite');
  try{sessionStorage.setItem('pb-lite','1')}catch{}
  apply();
}

export function start(els){
  cards=els.map(el=>({el,img:el.querySelector('img'),top:0,h:0,s:0}));
  apply();
  if(!native)new ResizeObserver(apply).observe(document.body),addEventListener('resize',apply);
  const ready=performance.now()+1500;
  addEventListener('scroll',()=>{
    if(!native&&!lite()&&!raf)raf=requestAnimationFrame(frame);
    if(forced||lite()||performance.now()<ready)return;
    if(!sampling){sampling=1;requestAnimationFrame(sample)}
    clearTimeout(quiet);quiet=setTimeout(judge,160);
  },{passive:true});
}
