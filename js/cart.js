// Two lists kept on this device: what is being bought, and favourites.
// Favourites never count towards the total. Each one remembers its size.
const CART='pb-cart-v1',FAVS='pb-favourites-v1';
// lists saved before the shop was renamed
try{for(const[o,n]of[['forgotten-cart-v1',CART],['forgotten-favourites-v1',FAVS]]){const v=localStorage.getItem(o);if(v!==null){if(localStorage.getItem(n)===null)localStorage.setItem(n,v);localStorage.removeItem(o)}}}catch{}
let lines=[],favs=[],valid=()=>true,onSale=()=>true;const subs=new Set();
// garments renamed since: old saved lists and old links still find them
const RENAMED={'forgotten-eye-tee':'eye-tee','forgotten-eye-hoodie':'eye-hoodie','t3r-p-tram-blueprint-tee':'tram-blueprint-tee','t3r-p-tram-blueprint-hoodie':'tram-blueprint-hoodie'};
export const current=id=>Object.hasOwn(RENAMED,id)?RENAMED[id]:id;
const load=k=>{try{const v=JSON.parse(localStorage.getItem(k));return Array.isArray(v)?v.map(l=>l&&typeof l.id=='string'?{...l,id:current(l.id)}:l):null}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const save=()=>{put(CART,lines);put(FAVS,favs);tell()};
const tell=()=>subs.forEach(f=>f());
const find=(id,size)=>lines.find(l=>l.id==id&&l.size==size);
function read(){
  const all=(load(CART)??[]).filter(l=>l&&typeof l.id=='string'&&l.size&&valid(l.id,l.size)&&Number.isInteger(l.qty)&&l.qty>=0&&l.qty<100);
  lines=all.filter(l=>l.qty>0&&onSale(l.id,l.size));
  // earlier versions kept "watched" things in the cart with quantity 0
  // and what has been sold out since goes to favourites
  const old=all.filter(l=>!lines.includes(l)).map(l=>({id:l.id,size:l.size}));
  const seen=new Set();
  favs=[...old,...(load(FAVS)??[])].filter(f=>f&&typeof f.id=='string'&&valid(f.id,f.size||'')&&!seen.has(f.id)&&seen.add(f.id)).map(f=>({id:f.id,size:f.size||'',...(f.auto?{auto:true}:{})}));
}
export function init(isValid,isOnSale){valid=isValid;onSale=isOnSale;read();addEventListener('storage',e=>{if(e.key==CART||e.key==FAVS){read();tell()}});tell()}
export const onChange=f=>subs.add(f);

export const bag=()=>lines;
export const count=()=>lines.reduce((n,l)=>n+l.qty,0);
export const inBag=(id,size)=>!!size&&!!find(id,size);
export function add(id,size){const l=find(id,size);if(l)l.qty=Math.min(99,l.qty+1);else lines.push({id,size,qty:1});favs=favs.filter(f=>f.id!=id||!f.auto);save()}
/** Down to 0 is not lost: it goes to favourites. */
export function setQty(id,size,qty){const l=find(id,size);if(!l)return;if(qty>0)l.qty=Math.min(99,qty);else{lines=lines.filter(x=>x!=l);if(!fav(id))favs.push({id,size})}save()}
export function setSize(id,from,to){const l=find(id,from),o=find(id,to);if(!l||from==to)return;if(o){o.qty=Math.min(99,o.qty+l.qty);lines=lines.filter(x=>x!=l)}else l.size=to;save()}

export const favourites=()=>[...favs].reverse(); // the last one liked comes first
export const fav=id=>favs.find(f=>f.id==id);
export function toggle(id,size=''){if(fav(id))favs=favs.filter(f=>f.id!=id);else favs.push({id,size});save()}
/** A size was chosen: keep it. Something not liked yet is kept too, until it is bought or unliked. */
export function pickSize(id,size){const f=fav(id);if(f)f.size=size;else if(!find(id,size))favs.push({id,size,auto:true});save()}
