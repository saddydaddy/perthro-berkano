// The border between the halves behaves like a soft string: a pointer crossing it makes it ripple.
// A narrow strip lies over the page and inverts what is between the straight line and the moving one,
// so the ground, the logo, the letters and the captions change colour exactly along the curve.
// Garments stay in front of it. It is there only while the line moves; at rest nothing is left of it.
import {lite,janky,forced} from './motion.js?v=c1225flo';
const STEP=20;                          // px between points
const SPEED=170,PULL=7.5,DAMP=5,SOFT=4; // px/s along the line (slow: the ripple stays local), spring to the centre, decay, smoothing
const EASE=.07;                         // s over which a touch is handed to the line, so it never jerks
const MAXPART=.05,TOUCHMAX=.13;         // widest swing, part of the column; an ordinary crossing gives 3 to 4%. On a touch screen it is wider (at most 64 px)
const NEAR=60;                          // px beside the line where a click plucks it; a touch does it from anywhere
const GAP=110,PAUSE=110,LEAD=130,FADE=300; // while a touch scrolls: px and ms between two ripples, ms a ripple needs to swing out, ms in which they fade
const AGAIN=13,FLOW=8;                  // pluck of a touch while the page still runs, and of the running page itself; the first touch has 22
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};

export function wave(shop,early){             // early: the string of the loading screen in index.html, perhaps still moving
  const cv=document.createElement('canvas');cv.className='wave';cv.setAttribute('aria-hidden','true');
  const c=cv.getContext('2d');cv.hidden=true;
  let line=0,W=0,H=0,mid=0,max=0,left=0,wide=0,dpr=1,ends=0; // ends: rows in the whole page
  let toL=[],toR=[];                    // how far the line may swing left / right at each row of the page
  let old=null,since=0;                 // while new limits are eased in: the limits before and when it began
  let x0=0,u=new Float32Array(0),v=u,f=u,base=0,raf=0,last=0,rest=0,off=false,slow=0,times=[];

  /* ---- room for the line, read once per layout ---- */
  const shapes=new WeakMap,probe=Object.assign(document.createElement('canvas'),{width:48,height:48}).getContext('2d',{willReadFrequently:true});
  function shape(img){                   // free space beside the garment, row by row, as a part of its width
    if(shapes.has(img))return shapes.get(img);
    if(!img.complete||!img.naturalWidth)return null;
    let s=null;
    try{probe.clearRect(0,0,48,48);probe.drawImage(img,0,0,48,48);const d=probe.getImageData(0,0,48,48).data;
      s=[];for(let y=0;y<48;y++){let a=48,b=-1;for(let x=0;x<48;x++)if(d[(y*48+x)*4+3]>24){a=Math.min(a,x);b=x}s.push([a/48,1-(b+1)/48])}
    }catch{}
    shapes.set(img,s);return s;
  }
  function measure(){
    W=shop.clientWidth;H=innerHeight;mid=W/2;max=matchMedia('(pointer:coarse)').matches?Math.min(64,W*TOUCHMAX):W*MAXPART;x0=shop.getBoundingClientRect().left;dpr=Math.min(4,devicePixelRatio||1);
    const y0=scrollY,box=e=>{const r=e.getBoundingClientRect();return{l:r.left-x0,r:r.right-x0,t:r.top+y0,b:r.bottom+y0,w:r.width,h:r.height}};
    const q=s=>document.querySelector(s);
    ends=Math.ceil(shop.offsetHeight/STEP);
    toL=new Float32Array(ends+1);toR=new Float32Array(ends+1);
    const end=box(q('#hoodies')).b-30;       // the whole wall, from the top bar to the last hoodie
    for(let i=0;i*STEP<=end;i++)toL[i]=toR[i]=max*smooth((end-i*STEP)/70);
    const limit=(a,b,black,gap)=>{const t=black?toL:toR;for(let i=Math.max(0,Math.floor(a/STEP));i<=Math.min(ends,Math.ceil(b/STEP));i++)t[i]=Math.min(t[i],Math.max(3,gap))};
    for(const el of shop.querySelectorAll('.card')){
      const black=el.classList.contains('black'),img=el.querySelector('img'),p=box(el.querySelector('.pic'));
      const nw=+img.getAttribute('width'),nh=+img.getAttribute('height'),k=Math.min(p.w/nw,p.h/nh),iw=nw*k,ih=nh*k;
      const cx=(p.l+p.r)/2,near=black?mid-(cx+iw/2):cx-iw/2-mid,s=shape(img),t=p.b-ih;
      if(s)s.forEach((r,j)=>limit(t+ih*j/48,t+ih*(j+1)/48,black,near+iw*(black?r[1]:r[0])-2));
      else limit(t,p.b,black,near-2);
      if(getComputedStyle(el.querySelector('.loop')).display!='none'){ // a peg: the line is held at the crossing of the figure 8 and swings only between the diagonals
        const cap=box(el.querySelector('.cap')),m=(cap.t+cap.b)/2;
        for(let i=Math.max(0,Math.floor(cap.t/STEP));i<=Math.min(ends,Math.ceil(cap.b/STEP));i++){const d=Math.abs(i*STEP-m),g=d<=STEP?0:Math.max(0,d*.87-5);toL[i]=Math.min(toL[i],g);toR[i]=Math.min(toR[i],g)}
      }
    }
    for(const t of[toL,toR]){              // soften the steps, never above the limit
      const m=t.map((x,i)=>Math.min(x,t[i-1]??x,t[i+1]??x));
      for(let i=0;i<t.length;i++)t[i]=((m[i-1]??m[i])+2*m[i]+(m[i+1]??m[i]))/4;
    }
    // the strip sits on whole screen pixels, and `line` is the very pixel where the CSS changes colour
    const a=Math.round((x0+Math.floor(mid-max-3))*dpr),b=Math.round((x0+Math.ceil(mid+max+3))*dpr); // whole px from the column's edge: Safari shifts a canvas on half a px
    line=Math.ceil((Math.round(x0*dpr)+Math.round((x0+W)*dpr))/2-.5)-a;left=a/dpr-x0;wide=(b-a)/dpr;
    const n=Math.min(ends,Math.ceil(H*1.5/STEP));
    if(n+1!=u.length){u=new Float32Array(n+1);v=new Float32Array(n+1);f=new Float32Array(n+1)}else{u.fill(0);v.fill(0);f.fill(0)}
    cv.style.cssText=`left:${left}px;width:${wide}px;height:${n*STEP}px`;
    cv.width=b-a;cv.height=n*STEP*dpr;base=-1;place();
  }
  // keep the string around the screen; what already moves stays where it is on the page
  function place(){
    const n=u.length-1,want=Math.max(0,Math.min(ends-n,Math.round((scrollY+H/2)/STEP-n/2)));
    if(base>=0&&Math.abs(want-base)*STEP<H*.12&&want!=0&&want!=ends-n||want==base)return;
    const d=want-base;
    if(base>=0)for(const a of[u,v,f]){const o=a.slice();for(let i=0;i<=n;i++)a[i]=o[i+d]||0}
    base=want;cv.style.transform=`translate3d(0,${base*STEP}px,0)`;
  }

  /* ---- movement ---- */
  function step(dt){
    const n=u.length-1,k=(SPEED/STEP)**2;let pv=0;const give=1-Math.exp(-dt/EASE);
    for(let i=1;i<n;i++){
      const a=k*(u[i-1]-2*u[i]+u[i+1])-PULL*PULL*u[i]-2*DAMP*v[i]+SOFT*(pv-2*v[i]+v[i+1]);
      const push=f[i]*give;f[i]-=push;pv=v[i];v[i]+=a*dt+push;
    }
    for(let i=1;i<n;i++)u[i]+=v[i]*dt;
  }
  function frame(t){
    raf=0;const d=last?t-last:16.7;last=t;
    if(off||lite())return stop();
    if(d<250)times.push(d);
    if(times.length>=90){if(!forced&&janky(times)){off=++slow>2;return stop()}times=times.slice(-45)} // too much for this device: this wave ends, after the third time the line stays straight
    place();rest+=Math.min(d,50)/1000;
    for(;rest>=1/120;rest-=1/120)step(1/120);
    draw()?raf=requestAnimationFrame(frame):stop();
  }
  function stop(){
    raf=0;last=0;rest=0;times=[];u.fill(0);v.fill(0);f.fill(0);
    cv.hidden=true;
  }
  function draw(){
    const n=u.length-1,x=new Float32Array(n+1);let a=-1,b=0,live=false;
    let k=1;
    if(old){k=smooth((performance.now()-since)/300);if(k==1)old=null}
    const limit=(i,g)=>{const t=u[i]<0?0:1,to=(t?toR:toL)[g];return old?to+((old[t][g]??to)-to)*(1-k):to};
    for(let i=0;i<=n;i++){
      const room=limit(i,i+base);
      x[i]=Math.tanh(u[i])*room*smooth(i/4)*smooth((n-i)/4);
      if(Math.abs(u[i])*max>.12||Math.abs(v[i])*max>1||Math.abs(f[i])*max>1)live=true;
      if(Math.abs(x[i])>.03){if(a<0)a=i;b=i}
    }
    // a smooth curve through the points
    const at=y=>{const i=Math.round(y/STEP),d=y/STEP-i;return(x[i-1]||0)*(.5-d)**2/2+(x[i]||0)*(.75-d*d)+(x[i+1]||0)*(.5+d)**2/2};
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
    if(a>=0&&live){
      const y0=Math.max(0,(a-1.5)*STEP),y1=Math.min(n,b+1.5)*STEP;
      if(y1>y0){
        c.setTransform(dpr,0,0,dpr,line,0);c.fillStyle='#fff';c.beginPath();c.moveTo(0,y0);
        for(let y=y0;y<y1;y+=4)c.lineTo(at(y),y);
        c.lineTo(at(y1),y1);c.lineTo(0,y1);c.fill();
      }
    }
    cv.hidden=!live;
    return live;
  }
  function wake(){if(!raf){last=0;raf=requestAnimationFrame(frame)}}
  const idle=()=>off||lite()||document.documentElement.classList.contains('lock');
  function push(y,power,reach=44){          // y on the page
    place();const at=y/STEP-base,s=reach/STEP;
    for(let i=Math.max(1,Math.floor(at-3*s));i<=Math.min(u.length-2,at+3*s);i++)f[i]+=power*Math.exp(-(((i-at)/s)**2)/2);
    wake();
  }

  // The row nearest to a finger where the line can swing visibly: beside a sleeve or at the crossing of a figure 8 it hardly can,
  // and behind the triangle at the bottom nobody sees it.
  function roomy(y){
    const lo=Math.ceil((scrollY+30)/STEP),hi=Math.min(ends,Math.floor((scrollY+H-(scrollY>H*.9?70:30))/STEP)),at=(y+scrollY)/STEP;let best=-1,most=0;
    for(let i=lo;i<=hi;i++){const s=Math.min(max*.5,toL[i],toR[i])-Math.abs(i-at)*1.2;if(Math.min(toL[i],toR[i])>4&&(best<0||s>most)){best=i;most=s}}
    return best<0?null:best*STEP-scrollY;
  }

  // A touch anywhere or a click near the line: a short run of sine waves around the finger, which then spreads and dies out.
  // It only listens, so scrolling and taps go on as usual, also when the touch becomes a scroll.
  let turn=1,plucked=0;
  function pluck(cx,y,t,touch,power=22){
    if(idle()||!touch&&Math.abs(cx-x0-mid)>NEAR)return;
    if(touch&&(y=roomy(y))==null)return; // no line on the screen: About, footer
    place();plucked=t;turn=-turn;const at=(y+scrollY)/STEP-base;
    burst(at,power);
  }
  function burst(at,power){              // at: row of the string
    for(let i=Math.max(1,Math.floor(at-14));i<=Math.min(u.length-2,at+14);i++){const d=(i-at)*STEP;f[i]+=turn*power*Math.sin(d/27+.9)*Math.exp(-((d/95)**2)/2)}
    wake();
  }

  /* ---- a touch that scrolls: the page carries the first ripple away, so new ones follow at the finger's place on the screen ---- */
  let hand=null,sy=0,st=0,lastY=0,ripple=0,begun=0,force=22; // hand: where on the screen the finger is or left it; force: of the last push, which began then
  let quick=0,usual=0;                  // speed of the page, px/ms, smoothed a little and a lot
  const pushed=(t,power)=>{begun=t;force=power;usual=quick;turn=-turn};
  function scrolled(){
    const y=scrollY,t=performance.now(),dt=t-st,speed=dt>0&&dt<150?(y-sy)/dt:0;sy=y;st=t;
    if(!speed){quick=usual=0;return}
    quick+=(speed-quick)*.4;usual+=(speed-usual)*.08;
    if(hand==null||idle())return;
    // iOS may keep a touch on a running page to itself: a page that gets faster or turns round was pushed again
    if(t-begun>300&&Math.abs(quick)>.5&&(quick*usual<0||Math.abs(quick)>Math.abs(usual)*1.4+.3))pushed(t,AGAIN);
    if(Math.abs(y-lastY)<GAP||t-ripple<PAUSE)return;
    // one strong swing, then it dies down to a weak one that lasts as long as the page runs
    const power=Math.max(force*Math.exp(-(t-begun)/FADE),FLOW*Math.min(1,Math.abs(quick)));if(power<1.5)return;
    // the line needs a moment to swing out: it is plucked where the page will be under the finger by then
    const ahead=Math.max(-H*.2,Math.min(H*.2,speed*LEAD)),at=hand+y+ahead;
    if(at<0||at>(ends-1)*STEP)return;
    lastY=y;ripple=t;place();burst(at/STEP-base,power); // to the same side as the first: the other side would look like a bounce
  }
  addEventListener('scroll',scrolled,{passive:true});
  addEventListener('click',()=>hand=null,true); // a tap, not a scroll: the way back to the top makes no ripples

  /* ---- a pointer that crosses the line plucks it too ---- */
  let side=0,px=0,py=0,pt=0;             // which side of the line the pointer was on
  function move(cx,y,t){
    const x=cx-x0-mid,now=Math.abs(x)<2?0:Math.sign(x);
    if(!now)return;                      // on the line itself: wait until it is through
    if(side&&now!=side&&!idle()&&t-plucked>250){
      const k=x==px?1:Math.min(1,Math.max(0,-px/(x-px))),speed=Math.min(1,Math.abs(x-px)/Math.max(8,t-pt)/2);
      push(py+(y-py)*k+scrollY,now*(8+9*speed));
    }
    side=now;px=x;py=y;pt=t;
  }
  const first=e=>{side=0;lastY=scrollY;ripple=begun=performance.now();force=begun-st<150?AGAIN:22;const t=e.touches[0];hand=e.touches.length==1?t.clientY:null;if(hand!=null)pluck(t.clientX,t.clientY,e.timeStamp,true,force);move(t.clientX,t.clientY,e.timeStamp)};
  addEventListener('pointermove',e=>{if(e.pointerType!='touch')move(e.clientX,e.clientY,e.timeStamp)},{passive:true});
  addEventListener('pointerdown',e=>{if(e.pointerType!='touch'&&!e.button)pluck(e.clientX,e.clientY,e.timeStamp)},{passive:true});
  document.documentElement.addEventListener('pointerleave',e=>{if(e.pointerType!='touch')side=0});
  addEventListener('touchstart',first,{passive:true});
  addEventListener('touchmove',e=>{const t=e.touches[0];hand=e.touches.length==1?t.clientY:null;move(t.clientX,t.clientY,e.timeStamp)},{passive:true});

  // a quick flick: browsers may hold back its last moves until the finger lifts
  for(const n of['touchend','touchcancel'])addEventListener(n,e=>{const t=e.changedTouches[0];if(t)move(t.clientX,t.clientY,e.timeStamp);side=0},{passive:true});

  shop.prepend(cv);
  let wait=0;const again=()=>{clearTimeout(wait);wait=setTimeout(()=>{
    if(!raf||W!=shop.clientWidth){if(raf)cancelAnimationFrame(raf);stop();old=null;measure();return}
    const was=[u,v,f].map(a=>a.slice()),b=base,lim=[toL,toR];measure(); // new photos while the line moves: it goes on, the new limits come in softly
    [u,v,f].forEach((a,j)=>{for(let i=0;i<a.length;i++)a[i]=was[j][i+base-b]||0});
    if(!old){old=lim;since=performance.now()}},200)};
  measure();
  if(early&&!lite()){                    // the same line in the same frame, now in the page
    const e=early.take(),y=scrollY;
    [u,v,f].forEach((a,j)=>{const s=[e.u,e.v,e.f][j];for(let i=1;i<a.length-1;i++){const p=i+base-y/STEP,q=Math.floor(p);a[i]=(s[q]||0)*(1-p+q)+(s[q+1]||0)*(p-q)}});
    old=[new Float32Array(ends+1).fill(max),new Float32Array(ends+1).fill(max)];since=performance.now();
    if(draw())wake();
  }
  new ResizeObserver(again).observe(shop);addEventListener('resize',again);
  shop.addEventListener('load',e=>{if(e.target.closest?.('.pic'))again()},true);
}
