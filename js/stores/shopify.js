// The shop connection to Shopify: products from our own file (own names and photos), payment on Shopify's checkout.
// In use since 23 December 2026. While Shopify's Private mode (Online Store > Preferences) is on, customers land on its password page.
export {currency,products} from './preview.js?v=0a66a3ef';
const SHOP='https://perthroberkano.myshopify.com';
export async function checkout(lines){
  const items=lines.filter(l=>/^\d+$/.test(l.ref)&&l.qty>0).map(l=>`${l.ref}:${l.qty}`);
  if(!items.length||items.length!=lines.length)throw new Error('A garment in the cart has no Shopify id');
  return {status:'redirect',url:`${SHOP}/cart/${items.join(',')}`}; // Shopify's cart link: opens the checkout with exactly these garments
}
