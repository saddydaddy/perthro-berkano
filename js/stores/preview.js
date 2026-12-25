// The shop connection used by the preview: products from a file, no real checkout.
// To plug in another shop (Shopify or any other), write a file with the same functions
// and change the one import in js/app.js. Nothing else on the site knows where products come from.
//
//   products() -> [{id,name,kind:'tee'|'hoodie',tone:'black'|'white',img,w,h,text:[..],
//                   variants:[{size,price,available,ref}]}]     ref = that shop's own id of the variant
//   checkout([{product,size,qty,price,ref}]) -> {status:'preview'} or {status:'redirect',url}
//   subscribe(email) -> true when the newsletter address was really saved, else false
export const currency='EUR';
export async function products(){
  const r=await fetch(new URL('../../data/products.json?v=eca2a2df',import.meta.url));
  if(!r.ok)throw new Error('Products did not load');
  return r.json();
}
export async function checkout(){return {status:'preview'}}
export async function subscribe(){return false}
export async function support(){return {status:'preview'}}
