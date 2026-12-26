const test=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('fs')
const code=ts.transpileModule(fs.readFileSync('src/lib/groove-store.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
test('checkout requires the right account, item, amount and completed sandbox payment',async()=>{
 const out={},db=[],player='a'.repeat(64)
 const session={id:'cs_test_mock',url:'https://checkout.stripe.com/test',livemode:false,mode:'payment',status:'open',payment_status:'unpaid',currency:'usd',amount_total:100,metadata:{groove_sku:'zoot'},client_reference_id:player}
 const stripe={default:class {checkout={sessions:{create:async p=>{assert.equal(p.client_reference_id,player);assert.equal(p.line_items[0].price_data.unit_amount,100);return session},retrieve:async()=>session}}}}
 const mock={studioClient:()=>({from:()=>({select:()=>({eq:async()=>({data:db.map(v=>({...v}))})}),insert:v=>{db.push(v);return {}},update:v=>({eq:()=>({eq:()=>Object.assign(db[0],v)})})})})}
 const env={VERCEL_ENV:'preview',GROOVE_STRIPE_TEST_KEY:'sk_test_mock'}
 Function('exports','require','process',code)(out,k=>k==='stripe'?stripe:k==='./stripe'?{}:mock,{env})
 assert.equal(await out.openCheckout(player,'bogus'),null)
 assert.equal(await out.openCheckout(player,'zoot'),session.url)
 assert.equal(await out.openCheckout(player,'zoot'),session.url)
 assert.equal(db.length,1)
 assert.deepEqual((await out.storeStatus(player)).rare,[])
 session.status='complete';session.payment_status='paid'
 for(const invalid of [{livemode:true},{amount_total:0},{currency:'eur'},{metadata:{}},{client_reference_id:'b'}])assert.equal(out.paidFor({...session,...invalid},player,'zoot'),false)
 assert.deepEqual((await out.storeStatus(player)).rare,['zoot'])
 assert.equal(await out.openCheckout(player,'zoot'),null)
 env.GROOVE_STRIPE_TEST_KEY='sk_live_invalid'
 assert.equal(await out.openCheckout(player,'rope'),null)
})
