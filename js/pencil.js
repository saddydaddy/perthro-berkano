// The two sides beside the strip are sketchbook pages: the mouse shades them with one quick back-and-forth
// movement ACROSS its direction, graphite on the white page, white pencil on the black one.
// Slow: short strokes, close and dark. Fast: longer and wider apart, and the turns open into a spring.
// After a moment the drawing undoes itself the way it was made: the tail of the line follows the hand. Nothing runs at rest.
import {lite} from './motion.js?v=b7180747';
const MOST=26,LIFE=640;                 // strokes at a time; ms until the tail reaches a stroke
const LEAN=20*Math.PI/180;              // the constant slant of the strokes
const REACH=100,SLACK=5;                // px of path the direction is averaged over; shaking smaller than this is ignored
const TILE=192,INK=[.2,.36,.54,.74,.9]; // the grain: size of the tile and how much of the paper each tone covers

// Charcoal grain: specks a little clumped, one seamless tile per tone. Made once.
function grain(rgb,k){
  const n=Math.round(TILE*k),r=new Float32Array(n*n).map(Math.random),a=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=(x+1)%n,Y=(y+1)%n;a[y*n+x]=(r[y*n+x]*1.5+r[y*n+X]+r[Y*n+x]+r[Y*n+X]*.5)/4}
  const s=Float32Array.from(a).sort();
  return INK.map(part=>{
    const cut=s[Math.floor(part*(n*n-1))],c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);
    for(let i=0;i<n*n;i++){d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=rgb;d.data[i*4+3]=Math.max(0,Math.min(1,(cut-a[i])*14+.5))*235}
    g.putImageData(d,0,0);return g.createPattern(c,'repeat');
  });
}
const mix=(a,b,t)=>a+(b-a)*t,any=(a,b)=>mix(a,b,Math.random());

export function pencil(shop,backdrop){
  if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
  const k=Math.min(1.5,devicePixelRatio||1),pages=[22,240].map(rgb=>{const cv=document.createElement('canvas');return{cv,c:cv.getContext('2d'),rgb,x:0,w:0,marks:[]}});
  let made=false,H=0,timer=0,raf=0,then=0,page=null,group=0,trail,spare=[],bx=0,by=0,pt=0,speed=0,go=0,last=null,count=0,tone=3;
  function measure(){
    const r=shop.getBoundingClientRect(),W=document.documentElement.clientWidth;H=innerHeight;
    pages[0].x=0;pages[0].w=r.left;pages[1].x=r.right;pages[1].w=W-r.right;
    for(const p of pages){p.marks=[];p.cv.style.cssText=`left:${p.x}px;width:${p.w}px`;p.cv.width=p.w*k;p.cv.height=H*k}
    page=null;
  }
  // each stroke is drawn once on a small sheet of its own (a loose grainy edge, then its body) and only copied after that
  function draw(p,m,pts){
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const[x,y]of pts){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
    const e=m.wide,w=Math.ceil((x1-x0+2*e)*k),h=Math.ceil((y1-y0+2*e)*k);m.X=Math.round((x0-e)*k);m.Y=Math.round((y0-e)*k);m.w=w;m.h=h;
    m.pts=pts;m.cv=spare.pop()||document.createElement('canvas');const c=m.cv.getContext('2d');c.globalCompositeOperation='source-over';
    if(m.cv.width<w||m.cv.height<h){m.cv.width=Math.max(w,m.cv.width);m.cv.height=Math.max(h,m.cv.height)}else{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,m.cv.width,m.cv.height)}
    const ox=-Math.random()*TILE*k|0,oy=-Math.random()*TILE*k|0,path=new Path2D;pts.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x*k-m.X-ox,y*k-m.Y-oy));
    c.setTransform(1,0,0,1,ox,oy);c.lineCap=c.lineJoin='round';
    c.strokeStyle=p.ink[Math.max(0,m.tone-2)];c.lineWidth=(m.wide+1.4)*k;c.stroke(path);
    c.strokeStyle=p.ink[m.tone];c.lineWidth=(m.wide-.4)*k;c.stroke(path);
  }
  const one=(p,m)=>p.c.drawImage(m.cv,0,0,m.w,m.h,m.X,m.Y,m.w,m.h);
  function paint(p){p.c.clearRect(0,0,p.cv.width,p.cv.height);for(const m of p.marks)one(p,m)}
  // rubs the stroke out from where it began up to `q` (0..1); the front of the rubbing is ragged grain
  function rub(p,m,q){
    const c=m.cv.getContext('2d'),n=m.pts.length-1,at=i=>{const j=Math.min(n-1,Math.max(0,Math.floor(i))),t=i-j,a=m.pts[j],b=m.pts[j+1];return[mix(a[0],b[0],t)*k-m.X,mix(a[1],b[1],t)*k-m.Y]};
    const line=(from,to,style)=>{from=Math.max(0,from);to=Math.min(n,to);if(to<=from)return;c.beginPath();c.moveTo(...at(from));for(let i=Math.floor(from)+1;i<to;i++)c.lineTo(...at(i));c.lineTo(...at(to));c.strokeStyle=style;c.stroke()};
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-out';c.lineCap='butt';c.lineJoin='round';c.lineWidth=(m.wide+5)*k;
    const i=q*(n+2.4),was=m.q*(n+2.4);
    line(was-1.2,i,p.ink[1]);line(was-1.8,i-.7,p.ink[2]);line(was-3,i-1.5,'#000');
    if(i>1.5){c.beginPath();c.arc(...at(0),(m.wide/2+2)*k,0,7);c.fillStyle='#000';c.fill()} // the round beginning
    m.q=q;
  }
  function frame(now){
    raf=0;const real=performance.now(),dt=Math.min(40,then?now-then:16);then=now;let wait=1e9;
    for(const p of pages){
      let left=dt,moved=false;
      while(p.marks.length){
        const m=p.marks[0],n=p.marks.length;
        if(n<=MOST&&m.from>real){wait=Math.min(wait,m.from-real);break}
        wait=0;if(left<=0)break;
        const all=m.time*Math.min(1,(MOST/n)**4),need=(1-m.q)*all;moved=true; // a long line is caught up with sooner
        if(need<=left){left-=need;spare.push(m.cv);p.marks.shift()}else{rub(p,m,m.q+left/all);left=0}
      }
      if(moved)paint(p);
    }
    if(!wait)raf=requestAnimationFrame(frame);else{then=0;if(wait<1e9)timer=setTimeout(wake,wait)}
  }
  function wake(){clearTimeout(timer);timer=0;raf||=requestAnimationFrame(frame)}
  const begin=(x,y,wait)=>{group++;trail=[[x,y]];bx=x;by=y;go=wait;last=null;count=0};
  // direction over the last `far` px of the path
  function heading(far){
    let i=trail.length-1,d=0;for(;i>0&&d<far;i--)d+=Math.hypot(trail[i][0]-trail[i-1][0],trail[i][1]-trail[i-1][1]);
    const x=bx-trail[i][0],y=by-trail[i][1],l=Math.hypot(x,y)||1;return[x/l,y/l,d];
  }
  // one turning point of the hand; the stroke runs from the turning point before to this one
  function turn(p,f,u,bend){
    const co=Math.sin(LEAN),si=-Math.cos(LEAN),strong=count>2&&Math.random()<.11;
    tone+=(any(1.2,5)-f*1.1-tone)*.7;
    const now={x:bx,y:by,ux:u[0],uy:u[1],sx:u[0]*co-u[1]*si,sy:u[0]*si+u[1]*co,at:performance.now(),
      half:(19+36*Math.sqrt(f))*any(.72,1.14)*(1-.45*bend)*Math.min(1,.6+count*.14)*(strong?1.4:1),side:count%2?-1:1};
    const a=last;last=now;count++;if(!a)return;
    const mx=(a.x+now.x)/2,my=(a.y+now.y)/2,near=now.half*.75;
    if(p.marks.some(m=>m.group!=group&&Math.hypot(m.x-mx,m.y-my)<near))return; // never pile up on an older group
    const pts=[],open=(2+13*f*f)*a.side;
    for(let i=0;i<=12;i++){
      const t=i/12,w=Math.cos(t*Math.PI)*a.side*mix(a.half,now.half,t),o=Math.sin(t*Math.PI)*open;
      pts.push([mix(a.x,now.x,t)+mix(a.sx,now.sx,t)*w+mix(a.ux,now.ux,t)*o-p.x,mix(a.y,now.y,t)+mix(a.sy,now.sy,t)*w+mix(a.uy,now.uy,t)*o]);
    }
    const time=Math.max(10,Math.min(110,now.at-a.at)); // rubbed out as fast as it was drawn
    const m={x:mx,y:my,group,wide:(4.5-f)*any(.82,1.14)*(strong?1.12:1),tone:strong?4:Math.max(0,Math.min(4,Math.round(tone))),q:0,time,from:now.at-time+LIFE};
    draw(p,m,pts);p.marks.push(m);one(p,m);
  }
  addEventListener('pointermove',e=>{
    if(e.pointerType!='mouse'||lite())return;
    const x=e.clientX,y=e.clientY,p=pages.find(p=>p.w>120&&x>=p.x-(p==pages[1]?-50:0)&&x<=p.x+p.w-(p==pages[0]?50:0)); // past the shadow of the strip
    if(!p){page=null;return}
    if(!made){made=true;for(const q of pages)q.ink=grain(q.rgb,k)}
    if(page!=p){page=p;begin(x,y,10);pt=e.timeStamp;speed=0;return} // a new page, a new group
    const gone=e.timeStamp-pt;if(gone>250){begin(x,y,10);speed=0;pt=e.timeStamp;return} // the hand was lifted
    const far=Math.hypot(x-bx,y-by),d=far-SLACK;if(d<=0)return;
    speed+=(d/Math.max(4,gone)-speed)*.3;pt=e.timeStamp;
    const vx=(x-bx)/far,vy=(y-by)/far,f=Math.max(0,Math.min(1,(speed-.25)/2.2)),gap=5.8+16*f*f;
    for(let done=0;done<d;){
      const s=Math.min(4,d-done);done+=s;bx+=vx*s;by+=vy*s;trail.push([bx,by]);if(trail.length>90)trail.shift();
      if((go-=s)>0)continue;
      const u=heading(REACH),v=heading(26),same=u[0]*v[0]+u[1]*v[1];
      if(same<-.1){ // a sharp turn or a way back: the old group goes sooner, a new one starts further on
        const soon=performance.now()+120;for(const m of p.marks){m.from=Math.min(m.from,soon);m.time=Math.min(m.time,22)}clearTimeout(timer);timer=0;
        begin(bx,by,16+gap*.6);continue;
      }
      turn(p,f,u,Math.min(1,Math.acos(Math.min(1,Math.max(0,same)))));go=gap*any(.82,1.18);
    }
    if(p.marks.length>MOST||p.marks.length&&!timer)wake();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{page=null});
  for(const p of pages)backdrop.append(p.cv);
  measure();let wait=0;const again=()=>{clearTimeout(wait);wait=setTimeout(measure,150)};
  addEventListener('resize',again);new ResizeObserver(again).observe(shop);
}
