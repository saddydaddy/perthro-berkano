// A full-screen sheet that follows the finger down and either springs back or closes.
import {lite} from './motion.js?v=c1229frg';
export function sheet(el,onClose){
  const scroll=el.querySelector('.scroll');let x0,y0,mode='',y=0,trail=[];
  const reset=()=>{el.style.transform='';el.classList.remove('drag');y=0};
  const start=(x,yy,t)=>{x0=x;y0=yy;mode='?';trail=[[yy,t]]};
  // returns true when the gesture is ours and the browser must not scroll
  const move=(x,yy,t)=>{
    const dx=x-x0,dy=yy-y0;
    if(mode=='?'){
      if(!dx&&!dy)return false;
      mode=scroll.scrollTop<=0&&dy>0&&dy>=Math.abs(dx)?'pull':'no';
    }
    if(mode!='pull')return false;
    y=Math.max(0,dy);trail.push([yy,t]);if(trail.length>6)trail.shift();
    if(y>5||el.classList.contains('drag')){
      el.classList.add('drag');
      el.style.transform=`translate3d(${dx*.45}px,${y*.8}px,0) scale(${1-.3*Math.min(1,y/(innerHeight*.75))})`;
    }
    return true;
  };
  const end=t=>{
    const was=mode;mode='';if(was!='pull'||!el.classList.contains('drag')){y=0;return false}
    const a=trail[0],b=trail.at(-1),v=t-b[1]>80?0:(b[0]-a[0])/Math.max(1,b[1]-a[1]);
    if(y>110&&v>-.2||y>28&&v>.5)onClose();
    else{
      const from=el.style.transform;reset();
      if(!lite()){el.classList.add('drag');el.animate([{transform:from},{transform:'none'}],{duration:340,easing:'cubic-bezier(.2,1.25,.35,1)'}).finished.catch(()=>{}).then(()=>{if(mode!='pull')el.classList.remove('drag')})}
    }
    return true;
  };
  el.addEventListener('touchstart',e=>{if(e.touches.length>1||e.target.closest('select')){if(mode=='pull')end(e.timeStamp);mode='no';return}start(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp)},{passive:true});
  el.addEventListener('touchmove',e=>{if(e.touches.length==1&&move(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp)&&e.cancelable)e.preventDefault()},{passive:false});
  el.addEventListener('touchend',e=>{if(end(e.timeStamp)&&e.cancelable)e.preventDefault()});
  el.addEventListener('touchcancel',()=>{if(mode=='pull'){trail=[[0,0]];y=0;end(1e9)}mode=''});
  // the same with a mouse, by the garment or the top edge
  let dragged=false;
  el.addEventListener('pointerdown',e=>{if(e.pointerType!='mouse'||e.button||!e.target.closest('.stage,.grab')||e.target.closest('.turn,.dots'))return;
    dragged=false;start(e.clientX,e.clientY,e.timeStamp);
    const mv=e=>{if(mode=='?'&&Math.hypot(e.clientX-x0,e.clientY-y0)<5)return;if(move(e.clientX,e.clientY,e.timeStamp)&&y>5)dragged=true},up=e=>{removeEventListener('pointermove',mv);end(e.timeStamp)};
    addEventListener('pointermove',mv);addEventListener('pointerup',up,{once:true})});
  el.querySelector('.back').addEventListener('click',()=>onClose());
  el.querySelector('.grab').addEventListener('click',()=>{if(dragged){dragged=false;return}onClose()});
  return {el,scroll,reset};
}
