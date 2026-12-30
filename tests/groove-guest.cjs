const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const setup=src.slice(src.indexOf('const guest='),src.indexOf('const $=id'))
const make=Function('location','status','sessionStorage','document','window','fetch','performance','navigator','crypto',
setup+'await nameReady;return {vault,state,revision,signInGuest,myName,clearGuest,returnAvatar,resumeTour,resultReminder}};return start()')
test('guest progress dialog accepts vertical swipes starting on its content',()=>{
 const page=fs.readFileSync('district/index.html','utf8')
 assert.match(page,/dialog\.guestImport,dialog\.guestImport \*\{touch-action:pan-y\}/)
})
const cloud={passes:[0,1],stars:[0],points:15,style:{hair:2}}
async function run(action,withGift=false,fromEditor=false,fromTour=false){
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
 if(fromTour)refresh.signInGuest('tour-avatar')
 else if(fromEditor)refresh.signInGuest('avatar')
 else status.onclick({type:'click'})
 assert.equal(store.get('groove.transfer.v1'),fromTour?'tour-avatar':fromEditor?'avatar':'requested')
 assert.equal(location.url,'/groove?switch=1')
 if(action==='cancel'){
  const guest=await make(...browser)
  assert.equal(guest.resumeTour,true)
  assert.equal(guest.myName,local.myName)
  assert.deepEqual(guest.state.stars,[2])
  assert.equal(store.has('groove.transfer.v1'),false)
  assert.equal((await make(...browser)).resumeTour,false)
  return
 }
 location.pathname='/groove'
 const result=await make(...browser)
 assert.equal(result.returnAvatar,fromEditor||fromTour)
 assert.equal(result.resumeTour,fromTour)
 assert.equal(result.resultReminder({won:true}),false)
 assert.equal(result.myName,'Sam')
 assert.equal(store.has('groove.guest.name.v1'),action==='skip')
 assert.equal(modal.className,'guestImport')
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

for(const action of ['skip','outfit','keep'])test('avatar sign-in returns to the name editor after '+action,()=>run(action,false,true))
for(const action of ['skip','outfit','keep','cancel'])test('Jazzy sign-in resumes the tour after '+action,()=>run(action,true,false,true))

test('guest names explain how to change them in the normal editor and on Jazzy’s tour',()=>{
 const document={createElement:tag=>({
  tag,children:[],append(...nodes){this.children.push(...nodes)},
  setAttribute(key,value){this[key]=value}
 })}
 const edit=Function('document','guest','myName',setup.slice(setup.indexOf('function editName('),setup.indexOf(' let revision=initial.revision'))+';return editName')(document,true,'Guest7132')
 let card
 const panel={prepend(node){card=node}}
 const signIn=()=>{}
 edit(panel,null,signIn)
 const [name,help,button]=card.children
 assert.equal(name.textContent,'Guest7132')
 assert.match(help.textContent,/Sign in with Google to change your dancer name/)
 assert.equal(button.textContent,'Sign in to edit name')
 assert.equal(button['aria-describedby'],help.id)
 assert.equal(button.onclick,signIn)
 edit(panel,null,null)
 assert.match(card.children[1].textContent,/Sign in after the tour.*Account → Edit Avatar.*change your name/)
 assert.ok(!card.children.some(node=>node.tag==='button'))
})

test('guest result reminders wait for a completed win and share one cooldown across reloads',async()=>{
 const store=new Map()
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
 const open=()=>make({pathname:'/groove/guest'},{},storage,{},{addEventListener(){}},null,{getEntriesByType:()=>[]},{},require('crypto'))
 const {resultReminder}=await open()
 const win={won:true},now=1_800_000
 for(const opt of [{won:false},{sample:true},{guided:true},{betweenRounds:true}]){
  assert.equal(resultReminder({...win,...opt},now),false)
 }
 assert.equal(resultReminder({...win,stars:1},now),true)
 const next=await open()
 assert.equal(next.resultReminder({...win,opponent:'Rio'},now+899999),false)
 assert.equal(next.resultReminder(win,now+900000),true)
 next.clearGuest()
 assert.equal((await open()).resultReminder(win,now+900001),true)
})
