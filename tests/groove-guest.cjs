const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const setup=src.slice(src.indexOf('const guest='),src.indexOf('const $=id'))
const make=Function('location','status','sessionStorage','document','window','fetch','performance','navigator','crypto',
setup+'await nameReady;return {vault,state,revision,signInGuest,myName,clearGuest}};return start()')
const cloud={passes:[0,1],stars:[0],points:15,style:{hair:2}}
async function run(action,withGift=false){
 const store=new Map(),status={},location={pathname:'/groove/guest',assign(url){this.url=url}}
 const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
 const accept={},skip={},outfit={},calls=[]
 const modal={querySelector:s=>s==='input'?outfit:{},querySelectorAll:()=>[accept,skip],showModal(){setImmediate(()=>{if(action==='skip')return skip.onclick();outfit.checked=action==='outfit';accept.onclick()})},close(){},remove(){}}
 const browser=[location,status,storage,{querySelector:()=>withGift,body:{append(){}},createElement:()=>modal},{addEventListener(){}},async(url,opts)=>{
  calls.push(url)
  if(url.endsWith('/welcome')){
   assert.equal(JSON.parse(opts.body).action,'status')
   return Response.json({item:'neon',saved:false,wearing:true})
  }
  if(url==='/groove/career'){
   const body=JSON.parse(opts.body)
   assert.equal(body.action,'import')
   assert.equal(body.ownerKey,'user')
   assert.equal(body.visitor,store.get('groove.career.visitor.v1'))
   return Response.json({xp:20})
  }
  if(url==='/groove/device')return Response.json({active:true})
  if(url==='/groove/name')return Response.json({name:'Sam'})
  assert.equal(url,'/groove/save')
  if(opts.method==='POST'){
   const data=JSON.parse(opts.body)
   assert.equal(data.ownerKey,'user')
   assert.equal(data.revision,5)
   assert.equal(data.importWelcome,withGift)
   assert.equal(data.state.welcome,undefined)
   return Response.json({revision:6})
  }
  return Response.json({ownerKey:'user',state:cloud,revision:5})
 },{getEntriesByType:()=>[]},{},require('crypto')]
 const local=await make(...browser)
 assert.match(local.myName,/^Guest[0-9]{4}$/)
 local.vault.setItem('districtPasses1','[1,2]')
 local.vault.setItem('districtStars1','[2]')
 local.vault.setItem('districtBattle1',25)
 const visitor=store.get('groove.career.visitor.v1')
 assert.ok(visitor)
 if(action==='discard'){
  store.set('groove.transfer.v1','requested')
  local.clearGuest()
  for(const key of ['groove.guest.v1','groove.guest.name.v1','groove.career.visitor.v1','groove.transfer.v1'])assert.equal(store.has(key),false)
 }else if(action==='duplicate'){
  browser[7].locks={request:async(key,opts,cb)=>cb(key!=='groove:visitor:'+visitor)}
 }
 const refresh=await make(...browser)
 if(action==='discard'||action==='duplicate'){
  assert.ok(store.get('groove.career.visitor.v1'))
  assert.notEqual(store.get('groove.career.visitor.v1'),visitor)
  assert.deepEqual(refresh.state.stars,[])
  assert.deepEqual(refresh.state.passes,[])
  assert.equal(refresh.state.points,0)
  return
 }
 assert.equal(store.get('groove.career.visitor.v1'),visitor)
 assert.equal(refresh.myName,local.myName)
 assert.deepEqual(refresh.state.stars,[2])
 assert.deepEqual(calls,withGift?['/groove/guest/welcome','/groove/guest/welcome']:[])
 status.onclick()
 assert.equal(location.url,'/groove?switch=1')
 location.pathname='/groove'
 const result=await make(...browser)
 assert.equal(result.myName,'Sam')
 assert.equal(store.has('groove.guest.name.v1'),action==='skip')
 assert.equal(store.has('groove.guest.v1'),action==='skip')
 assert.equal(store.has('groove.career.visitor.v1'),action==='skip')
 assert.equal(calls.includes('/groove/career'),action!=='skip')
 assert.equal(store.has('groove.transfer.v1'),false)
 if(action==='skip'){assert.equal(store.get('groove.career.visitor.v1'),visitor);assert.deepEqual(result.state,cloud);assert.equal(result.revision,5);return}
 assert.deepEqual(result.state.passes,[0,1,2])
 assert.deepEqual(result.state.stars,[0,2])
 assert.equal(result.state.points,25)
 assert.equal(result.state.style.hair,action==='outfit'?0:2)
 assert.equal(result.revision,6)
}
for(const action of ['skip','outfit','keep'])test('guest refresh and sign-in / '+action,()=>run(action))

for(const action of ['skip','outfit','keep'])test('welcome gift with guest import / '+action,()=>run(action,true))

for(const action of ['discard','duplicate'])test('guest progress and mission identity are isolated after '+action,()=>run(action))
