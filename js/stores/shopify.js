// The shop connection to Shopify: products from our own file (own names and photos), payment on Shopify's checkout.
// In use since 23 December 2026. Shopify's Private mode (Online Store > Preferences) must stay off and its primary domain must stay SHOP.
import {products as all} from './preview.js?v=702efae9';
export {currency} from './preview.js?v=702efae9';
const SHOP='https://perthroberkano.myshopify.com';
export const account='https://account.berkano.store'; // customers' own orders at Shopify: return, cancel, withdraw
// Buying is switched off since 24 December 2026 at Peter's request. To open: true here, and Private mode off in Shopify (Online Store > Preferences).
const OPEN=false;
// While buying is off nothing is marked "Sold out" (Peter, 24 December 2026): every garment looks the same and Checkout answers for all.
// With OPEN=true the marks in data/products.json count again, so the garments that must not be sold cannot be bought.
export async function products(){
  const list=await all();
  return OPEN?list:list.map(p=>({...p,last:!p.variants.some(v=>v.available),variants:p.variants.map(v=>({...v,available:true}))}));
}
export async function checkout(lines){
  if(!OPEN)return {status:'closed'};
  const items=lines.filter(l=>/^\d+$/.test(l.ref)&&l.qty>0).map(l=>`${l.ref}:${l.qty}`);
  if(!items.length||items.length!=lines.length)throw new Error('A garment in the cart has no Shopify id');
  return {status:'redirect',url:`${SHOP}/cart/${items.join(',')}`}; // Shopify's cart link: opens the checkout with exactly these garments
}
// Support block: Shopify variant id of the 1 € product "Keep me drawing" (digital, three wallpapers); the amount is its quantity. Empty = not made yet.
const GIVE='';
export async function support(euros){
  if(!OPEN||!GIVE)return {status:'closed'};
  return {status:'redirect',url:`${SHOP}/cart/${GIVE}:${euros}`};
}
// Newsletter: the address becomes a subscribed customer in Shopify (admin > Customers). Resolves to true only when Shopify accepted it.
// KEY is the PUBLIC token of Shopify's Headless app, made to be seen in a browser. The private one never goes here.
// The call exists only in Shopify's "unstable" version (seen 23 December 2026, not in 2027-01): move it to a dated version once it is there.
const KEY='a422cda70e2d2a4d09586dcbdd6c0e30';
export async function subscribe(email){
  const r=await fetch(`${SHOP}/api/unstable/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Storefront-Access-Token':KEY},
    body:JSON.stringify({query:'mutation($email:String!){customerEmailMarketingSubscribe(email:$email){customerUserErrors{code message}}}',variables:{email}})});
  const a=await r.json(),errors=a.data?.customerEmailMarketingSubscribe?.customerUserErrors;
  if(errors?.length===0&&!a.errors)return true;
  console.error('Newsletter',r.status,a.errors||errors);return false;
}
