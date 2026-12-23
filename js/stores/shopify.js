// The shop connection to Shopify: products from our own file (own names and photos), payment on Shopify's checkout.
// In use since 23 December 2026. Shopify's Private mode (Online Store > Preferences) must stay off and its primary domain must stay SHOP.
export {currency,products} from './preview.js?v=46205d0e';
const SHOP='https://perthroberkano.myshopify.com';
export const account='https://account.berkano.store'; // customers' own orders at Shopify: return, cancel, withdraw
export async function checkout(lines){
  const items=lines.filter(l=>/^\d+$/.test(l.ref)&&l.qty>0).map(l=>`${l.ref}:${l.qty}`);
  if(!items.length||items.length!=lines.length)throw new Error('A garment in the cart has no Shopify id');
  return {status:'redirect',url:`${SHOP}/cart/${items.join(',')}`}; // Shopify's cart link: opens the checkout with exactly these garments
}
