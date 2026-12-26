import Stripe from 'stripe'
import {studioClient} from './beatfirst-studio-store'
import {STRIPE_API_VERSION} from './stripe'

const products={zoot:'Midnight Zoot Suit',rope:'Diamond Rope Chain'}
type Product=keyof typeof products
type Order={sku:Product,checkout:string,purchased:boolean}
const amount=100
const origin='https://beatfirst-engagement-staging-ceech.vercel.app'
function processor(){
 const key=process.env.GROOVE_STRIPE_TEST_KEY
 return key&&/^(sk|rk)_test_/.test(key)&&process.env.VERCEL_ENV==='preview'
  ? new Stripe(key,{apiVersion:STRIPE_API_VERSION,maxNetworkRetries:1,timeout:5000}):null
}
export function paidFor(session:Stripe.Checkout.Session,player:string,sku:Product){
 return session.livemode===false&&session.mode==='payment'&&session.status==='complete'&&
  session.payment_status==='paid'&&session.amount_total===amount&&session.currency==='usd'&&
  session.client_reference_id===player&&session.metadata?.groove_sku===sku
}
const orders=()=>studioClient().from('groove_store_orders')
async function inventory(player:string){
 const {data,error}=await orders().select('sku,checkout,purchased').eq('player_id',player)
 if(error)throw error
 return data as Order[]
}
// Recheck unsettled orders on return and on later visits, even if a tab closed before redirect.
export async function storeStatus(player:string){
 const stripe=processor(),items=await inventory(player)
 await Promise.all(items.map(async item=>{
  if(item.purchased||!stripe)return
  try{
   const session=await stripe.checkout.sessions.retrieve(item.checkout)
   if(!paidFor(session,player,item.sku))return
   const {error}=await orders().update({purchased:true}).eq('player_id',player).eq('checkout',session.id)
   if(!error)item.purchased=true
  }catch{ /* A processor outage must not block the game. */ }
 }))
 return {rare:items.filter(i=>i.purchased).map(i=>i.sku),checkoutReady:!!stripe}
}
export async function openCheckout(player:string,sku:Product){
 if(!Object.hasOwn(products,sku))return null
 const stripe=processor()
 if(!stripe)return null
 const existing=(await inventory(player)).find(i=>i.sku===sku)
 if(existing?.purchased)return null
 if(existing){
  const session=await stripe.checkout.sessions.retrieve(existing.checkout)
  if(session.status==='open')return session.url
  if(session.status!=='expired')return null
 }
 const session=await stripe.checkout.sessions.create({
  mode:'payment',payment_method_types:['card'],client_reference_id:player,metadata:{groove_sku:sku},
  line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:amount,product_data:{name:products[sku]}}}],
  success_url:origin+'/groove?shop=return',cancel_url:origin+'/groove?shop=cancel'
 },{idempotencyKey:'groove-'+player+'-'+sku+'-'+(existing?.checkout||'first')})
 if(!session.url||session.livemode)return null
 const result=existing?await orders().update({checkout:session.id}).eq('player_id',player).eq('checkout',existing.checkout).eq('purchased',false)
  :await orders().insert({player_id:player,sku,checkout:session.id})
 if(result.error)throw result.error
 return session.url
}
