import * as T from './three.js'
const status=document.createElement('button')
status.id='districtStatus'
status.style.cssText='position:fixed;bottom:4px;left:50%;transform:translateX(-50%);z-index:10;padding:5px 10px;font-size:11px;background:#211937;color:#65ffde'
document.body.append(status)
const guest=location.pathname.startsWith('/groove/guest')
let activity,careerSaving
const guestKey='groove.guest.v1'
const guestNameKey='groove.guest.name.v1'
const reminderKey='groove.guest.reminder.v1'
const tourInviteKey='groove.guest.tourInvite.v1'
const visitorKey='groove.career.visitor.v1'
const intentKey='groove.transfer.v1'
function guestName(){
 const saved=sessionStorage.getItem(guestNameKey)
 if(/^Guest[0-9]{4}$/.test(saved))return saved
 const name='Guest'+String(Math.floor(Math.random()*10000)).padStart(4,'0')
 sessionStorage.setItem(guestNameKey,name)
 return name
}
function clearGuest(){
 sessionStorage.removeItem(guestKey)
 sessionStorage.removeItem(guestNameKey)
 sessionStorage.removeItem(reminderKey)
 sessionStorage.removeItem(tourInviteKey)
 sessionStorage.removeItem(visitorKey)
 sessionStorage.removeItem(intentKey)
}
// Item IDs are durable save keys. Keep the order in sync with the save validator and shop reports.
const goods=[
 ['Sunset tour jacket','outfit',17,25,'#ff643c'],
 ['Electric violet suit','outfit',18,55,'#ab77ff'],
 ['Lime varsity jacket','outfit',19,85,'#b3fe4c'],
 ['Cobalt runners','shoes',4,25,'#498bff'],
 ['Solar high-tops','shoes',5,60,'#f8b737'],
 ['Cherry snapback','hat',4,20,'#ff3563'],
 ['Lagoon bucket hat','hat',5,45,'#00eac3'],
 ['Felt derby','hat',7,1000,'#242329'],
 ['Classic top hat','hat',11,1500,'#242329'],
 ['Tinsley Wingtip Oxford','shoes',6,3900,'#efece7'],
 ['Purple Sprague loafers','shoes',7,5000,'#722591'],
 ['Harbor denim jeans','bottom',1,45,'#4277ac'],
 ['Varsity shorts','bottom',2,60,'#cf3548'],
 ['Olive cargo pants','bottom',3,120,'#728048'],
 ['Violet track pants','bottom',4,160,'#8051d3']
]
// Cards 7 and 8 remain the original all-color entitlements. Each new
// purchase uses the selected color's own inventory ID (15–18 or 19–23).
const hatColors=['Black','White','Brown','Purple','Blue']
const hatProduct=hat=>hat>=11?8:hat>=7?7:-1
const hatItems=new Map()
for(const [group,extras] of [[7,[1100,1200,1300]],[8,[1600,1700,2000,1900]]]){
 const [name,field,first,black]=goods[group]
 const items=[black,...extras].map((price,i)=>goods.push([name+' · '+hatColors[i],field,first+i,price])-1)
 hatItems.set(group,items)
}
// Checkout items use their own string keys and never enter the coin inventory.
goods.push(['Midnight Zoot Suit','outfit',10,0,'#a799ff','zoot'],['Diamond Rope Chain','chain',3,0,'#e5ffff','rope'])
const hatVariants=id=>hatColors.slice(0,hatItems.get(id)?.length??0)
const itemGroup=id=>goods[id]?.[1]==='hat'?hatProduct(goods[id][2]):-1
const ownsItem=(data,id)=>data.owned?.includes(id)||data.owned?.includes(itemGroup(id))
const purchaseCounter=id=>id===9?'buyV3_9':(id>=7?'buyV2_':'buy')+id
const coinText=n=>n.toLocaleString('en-US')
const shopTiers=[
 [10000,'Mythic','#ff808b'],[3000,'Legendary','#ffad52'],[1000,'Epic','#d2a0ff'],
 [500,'Rare','#78bcff'],[100,'Uncommon','#72e497'],[0,'Common','#dae0ee']
]
const shopTier=price=>shopTiers.find(([minimum])=>price>=minimum)
function spentCoins(data){
 // Saves from before the price change use the prices paid at that time.
 return data.shopSpent??(data.owned||[]).reduce((sum,i)=>sum+([60,75,75,75][i-7]??goods[i][3]),0)
}
function coinBalance(data){
 return data.passes.length*25+data.points+(data.tour===2?100:0)-spentCoins(data)
}
function buyItem(data,id,bonus=0,unlimitedCoins=false){
 if(guest)return false
 const item=goods[id]
 if(!item||item[5]||hatItems.has(id)||ownsItem(data,id)||(!unlimitedCoins&&coinBalance(data)+bonus<item[3]))return false
 data.shopSpent=spentCoins(data)+(unlimitedCoins?0:item[3])
 data.owned=[...(data.owned||[]),id]
 return true
}
function mergeGuest(account,local,outfit){
 const combine=k=>[...new Set([...account[k],...local[k]])]
 const merged={passes:combine('passes'),stars:combine('stars'),points:Math.max(account.points,local.points),style:outfit?{...local.style}:account.style}
 // Importing a new guest's basics must not take legacy clothes out of an existing closet.
 if(outfit&&!account.style.baseKit)delete merged.style.baseKit
 if(account.rivalWins||local.rivalWins)merged.rivalWins=[...new Set([...(account.rivalWins||[]),...(local.rivalWins||[])])]
 if(account.tour||local.tour)merged.tour=Math.max(account.tour||0,local.tour||0)
 if(account.energy||local.energy)merged.energy=account.energy||local.energy
 if(account.owned)merged.owned=[...account.owned]
 if(account.shopSpent!==undefined)merged.shopSpent=account.shopSpent
 return merged
}
// Keep the original move IDs in older saves. 6 is March, 7 and 8 are
// battle rewards, and the next studio moves begin at 9.
function canDance(data,id){
 if(id===6)return true
 if(id===7||id===8)return !!data.rivalWins?.includes(id-3)
 const studio=id>=9?id-3:id
 return Number.isInteger(id)&&id>=0&&id<=11&&[0,1,2,3].every(n=>data.passes.includes(4*studio+n))
}
function activeDance(data){
 return canDance(data,data.style.dance)?data.style.dance:6
}
function victoryMove(data,id,points,opponentPoints){
 if((id!==4&&id!==5)||!(points>opponentPoints)||canDance(data,id+3))return null
 return id+3
}
function shouldWelcome(data,revision){
 return !revision&&!data.tour&&!data.passes.length&&!data.points&&!data.owned?.length
}
function jazzyScore(){return 50+Math.floor(16*Math.random())}
function resultReminder(opts,now=Date.now()){
 if(!guest||!opts.won||opts.sample||opts.guided||opts.betweenRounds)return false
 const last=Number(sessionStorage.getItem(reminderKey))
 if(last>0&&now>=last&&now-last<15*60*1000)return false
 sessionStorage.setItem(reminderKey,String(now))
 return true
}
function signInGuest(destination){
 function proceed(){
  activity?.convert()
  sessionStorage.setItem(intentKey,['avatar','tour-avatar'].includes(destination)?destination:'requested')
  location.assign('/groove?switch=1')
 }
 if(careerSaving)return careerSaving.then(proceed)
 proceed()
}
status.textContent=guest?'Opening guest session…':'Opening cloud save…'
const endpoint='/groove/save'
async function readSave(){
 const res=await fetch(endpoint,{cache:'no-store'})
 if(!res.ok)throw Error('Game unavailable')
 return res.json()
}
// Reuse a tab only on refresh. A new window can inherit a copy of sessionStorage.
async function gameTab(owner){
 const key='groove.tab.v1'
 let id=crypto.randomUUID()
 try{
  const previous=JSON.parse(sessionStorage.getItem(key)||'null')
  if(performance.getEntriesByType('navigation')[0]?.type==='reload' &&
     previous?.owner===owner && /^[a-f0-9-]{36}$/.test(previous.id))id=previous.id
  if(navigator.locks){
   if(!await holdGameLock('groove:'+id)){
    id=crypto.randomUUID()
    await holdGameLock('groove:'+id)
   }
  }
  sessionStorage.setItem(key,JSON.stringify({owner,id}))
 }catch{ return crypto.randomUUID() }
 return id
}
function holdGameLock(key){
 return new Promise((resolve,reject)=>{
  navigator.locks.request(key,{ifAvailable:true},lock=>{
   resolve(!!lock)
   if(lock)return new Promise(done=>window.addEventListener('pagehide',()=>done(),{once:true}))
  }).catch(reject)
 })
}
async function openGuest(){
 // Duplicating a tab copies sessionStorage. A concurrent copy must not
 // share the original player's round ticket or be able to import their XP.
 let id=sessionStorage.getItem(visitorKey)||crypto.randomUUID()
 if(navigator.locks){
  try{
   if(!await holdGameLock('groove:visitor:'+id)){
    clearGuest()
    id=crypto.randomUUID()
    await holdGameLock('groove:visitor:'+id)
   }
  }catch{ /* Private browsing can disable locks. Retain tab-local storage. */ }
 }
 sessionStorage.setItem(visitorKey,id)
}
async function start(){
 if(guest)await openGuest()
 const tourEnabled=!!document.querySelector?.('meta[name="groove-tour"]')
 let tour=null,spotlight=null,theater=null,theaterFacade=null
 // Only new dancers start in the basics. Old saves and NPCs keep their original numeric clothing IDs.
 const basics={hat:1,outfit:22,bottom:5,shoes:8,chain:0,kitTone:0}
 const starterStyle={look:0,skin:2,height:1,build:1,heightInches:72,weightLb:165,hair:0,hairTone:0,face:0,baseKit:1,...basics}
 const fresh={passes:[],stars:[],points:0,style:starterStyle}
 let initial=guest?{revision:0,state:JSON.parse(sessionStorage.getItem(guestKey)||'null')||fresh}:await readSave()
 // Read this before guest startup or account import clears the one-time handoff.
 // Returning to Play as guest from Google also resumes at the editor.
 const resumeTour=!!(tourEnabled&&sessionStorage.getItem(intentKey)==='tour-avatar'&&sessionStorage.getItem(guestKey))
 if(guest){
  delete initial.state.owned
  sessionStorage.removeItem(intentKey)
  sessionStorage.setItem(guestKey,JSON.stringify(initial.state))
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 }
 const tabId=await gameTab(guest?'guest':initial.ownerKey)
 const gameHeaders={'Content-Type':'application/json','x-groove-tab':tabId,'x-groove-wardrobe':'2'}
 function guestProgress(){
  if(guest)return {passes:[...(initial.state.passes??[])],stars:[...(initial.state.stars??[])]}
 }
 async function careerAPI(action,fields={},snapshot){
  const visitor=guest||action==='import'?sessionStorage.getItem(visitorKey):undefined
  const progress=guest&&['read','begin','finish'].includes(action)?snapshot??guestProgress():undefined
  const res=await fetch(guest?'/groove/guest/career':'/groove/career',{
   method:'POST',headers:gameHeaders,keepalive:action==='finish',signal:AbortSignal.timeout(10000),
   body:JSON.stringify({...fields,action,ownerKey:initial.ownerKey,visitor,progress})
  })
  if(!res.ok)throw Error('Progress unavailable')
  return res.json()
 }
 let paused=false,signingOut=false,handSession=null
 function gate(title,detail,button){
  const modal=document.createElement('dialog')
  modal.innerHTML='<h2></h2><p></p><button></button><br><a href="/" style="color:#82ffe0">Return home</a>'
  modal.querySelector('h2').textContent=title
  modal.querySelector('p').textContent=detail
  modal.oncancel=e=>e.preventDefault()
  const btn=modal.querySelector('button')
  btn.textContent=button
  document.body.append(modal);modal.showModal()
  return new Promise(resolve=>{btn.onclick=()=>{modal.close();modal.remove();resolve()}})
 }
 async function claim(action){
  const res=await fetch('/groove/device',{signal:AbortSignal.timeout(action==='release'?4500:12000),method:'POST',headers:gameHeaders,body:JSON.stringify({action,ownerKey:initial.ownerKey})})
  if(action==='release'&&res.status===423)return {released:true}
  if(!res.ok)throw Error()
  return res.json()
 }
 const rewardNames={neon:'Neon Sneakers',cap:'Starlight Cap',fire:'Fire Trail',diamond:'Diamond Chain',gold:'Golden Outfit'}
 const welcomeEnabled=!!document.querySelector?.('meta[name="groove-welcome"]')
 async function giftAction(action){
  const res=await fetch(guest?'/groove/guest/welcome':'/groove/welcome',{method:'POST',headers:gameHeaders,body:JSON.stringify({action,ownerKey:initial.ownerKey}),signal:AbortSignal.timeout(action==="status"?10000:18000)})
  if(!res.ok)throw Error('Gift unavailable')
  return res.json()
 }
 const entry=guest?{active:true}:await claim('open')
 if(entry.conflict){
  await gate('Already playing elsewhere','Switch to this device? Your other game will pause. Only saved progress carries over.','Switch to this device')
  if(!(await claim('switch')).active)throw Error()
  initial=await readSave()
 }else if(!entry.active)throw Error()
 let welcomeGift=welcomeEnabled?await giftAction('status').catch(()=>({unavailable:true})):{}
 const wearingGift=()=>welcomeGift.wearing&&(guest||welcomeGift.saved)?welcomeGift.item:null
 const transfer=!guest&&sessionStorage.getItem(guestKey)&&sessionStorage.getItem(intentKey)
 const returnAvatar=transfer==='avatar'||transfer==='tour-avatar'
 if(transfer){
  const local=JSON.parse(sessionStorage.getItem(guestKey))
  const modal=document.createElement('dialog')
  modal.className='guestImport'
  const nameHint=returnAvatar?'You can edit your dancer name next.':'Your dancer name stays the same.'
  modal.innerHTML='<h2>Keep your guest progress?</h2><p style="overflow-wrap:anywhere"></p><p>Keep your XP, mission rewards, cleared lessons, stars and higher battle point total. '+nameHint+'</p><label><input type="checkbox"> Use my guest outfit and appearance</label><br><button class="gold">Save to account</button><button>Skip import</button><p role="status"></p>'
  modal.querySelector('p').textContent=local.passes.length+' lessons · '+local.stars.length+' perfect · '+local.points+' battle points → '+initial.email
  const importWelcome=!!welcomeGift.item&&!welcomeGift.saved
  if(local.tour===2&&initial.state.tour!==2)modal.querySelector('p').textContent+=' · Rookie badge and 100 Groove Coins'
  if(importWelcome)modal.querySelector('p').textContent+=' · Includes your '+rewardNames[welcomeGift.item]
  if(welcomeGift.saved)modal.querySelector('p').textContent+=' · Keeping your saved '+rewardNames[welcomeGift.item]
  const outfit=modal.querySelector('input')
  outfit.checked=!initial.revision
  const [accept,skip]=modal.querySelectorAll('button')
  document.body.append(modal)
  modal.showModal()
  await new Promise(resolve=>{
   modal.oncancel=e=>e.preventDefault()
   skip.onclick=()=>{sessionStorage.removeItem(intentKey);resolve()}
   accept.onclick=async()=>{
    accept.disabled=skip.disabled=true
    try{
     const state=mergeGuest(initial.state,local,outfit.checked)
     const res=await fetch(endpoint,{method:'POST',headers:gameHeaders,body:JSON.stringify({state,revision:initial.revision,ownerKey:initial.ownerKey,importWelcome}),signal:AbortSignal.timeout(12000)})
     if(!res.ok)throw Error()
     const result=await res.json()
     if(result.welcome)welcomeGift=result.welcome
     initial.revision=result.revision
     initial.state=state
     if(sessionStorage.getItem(visitorKey))await careerAPI('import')
     clearGuest()
     resolve()
    }catch{
     modal.querySelector('[role=status]').textContent='Couldn’t confirm the save. Refresh to retry. Your guest progress is still in this tab.'
     skip.disabled=false
    }
   }
  })
  modal.close();modal.remove()
 }
 function pauseGame(){
  if(paused)return
  activity?.stop()
  paused=true
  handSession?.dispose()
  tour?.silence()
  spotlight?.hush()
  theater?.close()
  clearTimeout(nextPoll)
  window.onkeydown=null
  tap=null
  run++
  ac?.close()
  quiet()
  document.querySelectorAll('audio,video').forEach(el=>el.pause())
  gate('Game paused','Your game is active on another device. Your website account is still signed in.','Check active device').then(()=>location.reload())
 }
async function dancerName(action,wanted=''){
 if(guest)return {name:guestName()}
 const res=await fetch('/groove/name',{method:'POST',headers:gameHeaders,body:JSON.stringify({action,wanted,ownerKey:initial.ownerKey})})
 if(!res.ok)throw Error()
 return res.json()
}
let myName=''
const nameReady=dancerName('init').then(data=>{
 myName=data.name
 if(data.fresh&&!returnAvatar){
 const welcome=document.createElement('aside')
 welcome.id='nameWelcome'
 welcome.innerHTML='<b></b><p>Other dancers see this name. Change it anytime in Account → Edit Avatar.</p><button>Got it</button>'
 welcome.querySelector('b').textContent='Welcome, '+myName+'!'
 welcome.querySelector('button').onclick=()=>welcome.remove()
 document.body.append(welcome)
 }
}).catch(()=>{})
function editName(panel,showAppearance,onSignIn){
 if(guest){
  const card=document.createElement('div')
  card.className='guestIdentity'
  const name=document.createElement('strong')
  name.id='guestDancerName'
  name.textContent=myName||guestName()
  const benefit=document.createElement('span')
  benefit.id='guestBenefit'
  benefit.textContent=onSignIn
   ?'Sign in with Google to change your dancer name and keep your progress.'
   :'Sign in after the tour, then go to Account → Edit Avatar to change your name.'
  card.append(name,benefit)
  if(onSignIn){
   const action=document.createElement('button')
   action.type='button'
   action.id='guestSignIn'
   action.textContent='Sign in to edit name'
   action.setAttribute('aria-describedby',benefit.id)
   action.onclick=onSignIn
   card.append(action)
  }
  panel.prepend(card)
  return
 }
 document.getElementById('nameWelcome')?.remove()
 const group=document.createElement('div')
 group.id='nameEdit'
 group.innerHTML='<label>Dancer name<input autocomplete="off" maxlength="20" placeholder="Your nickname" aria-describedby="nameHint"></label><div id="nameHint" role="status"></div><div></div>'
 panel.prepend(group)
 const field=group.querySelector('input'),note=group.children[1],choices=group.children[2]
 const hint='Type your new name, then tap Save look. Other dancers will see it.'
 note.textContent=hint
 const save=$('save'),apply=save.onclick
 field.value=myName
 nameReady.then(()=>{if(!field.value&&!changed)field.value=myName})
 let changed=false,seq=0,timer
 function render(r){
 choices.replaceChildren()
 if(r.taken){
 note.textContent='That name is taken. Try one of these or enter another.'
 for(const name of r.suggestions){
 const btn=document.createElement('button')
 btn.textContent=name
 btn.onclick=()=>{field.value=name;field.oninput()}
 choices.append(btn)
 }
 }else note.textContent=r.invalid?'Use 3–20 letters, numbers or spaces. Start with a letter.':r.name===myName?'This is your current name.':'Available! Tap Save look to use this name.'
 }
 field.oninput=()=>{
 changed=true
 const n=++seq
 clearTimeout(timer)
 choices.replaceChildren()
 note.textContent='Checking…'
 timer=setTimeout(async()=>{
 try{const r=await dancerName('check',field.value);if(n===seq)render(r)}
 catch{if(n===seq)note.textContent='Couldn’t check. Try saving again.'}
 },250)
 }
 save.onclick=async()=>{
 if(!changed||field.value===myName)return apply()
 clearTimeout(timer);seq++
 save.disabled=field.disabled=true
 try{
 const r=await dancerName('save',field.value)
 if(r.name){myName=r.name;changed=false;if(save.isConnected&&box.open)await apply();return}
 render(r)
 }catch{note.textContent='Couldn’t save the name. Try again.'}
 finally{field.disabled=false;save.disabled=!!restriction(draft)}
 if(!group.isConnected||!box.open)return
 showAppearance()
 group.scrollIntoView({block:'nearest'})
 requestAnimationFrame(()=>{if(group.isConnected&&box.open)field.focus()})
 }
 return ()=>{
  ++seq;clearTimeout(timer);changed=false;field.value=myName
  note.textContent=hint
  choices.replaceChildren()
 }
}

 let revision=initial.revision,pending=false,dirty=false,blocked=false
 const state=initial.state
 const unlimitedCoins=!guest&&initial.unlimitedCoins===true
 const saveKeys={districtTour:'tour',districtEnergy:'energy',districtStars1:'stars',districtPasses1:'passes',districtBattle1:'points',districtStyle1:'style'}
 status.textContent=guest?'Guest · Sign in to save':'Cloud save ready'
 function message(text){
 status.textContent=text
 if(typeof live!=='undefined'&&live.textContent)status.append(live)
 const line=document.getElementById('saveStatus')
 if(line)line.textContent=text
 }
 const confirmedGoods=new Set(state.owned||[])
 async function sync(){
 if(paused||blocked||pending||!dirty)return
 pending=true
 try{
 while(dirty){
 dirty=false
 const purchased=(state.owned||[]).filter(id=>!confirmedGoods.has(id))
 const res=await fetch(endpoint,{method:'POST',headers:gameHeaders,body:JSON.stringify({state,revision,ownerKey:initial.ownerKey}),keepalive:true})
 if(res.status===423){dirty=true;pauseGame();return}
 if(res.status===409){blocked=true;dirty=true;message('Newer save elsewhere · Tap to reload');return}
 if(!res.ok)throw Error()
 revision=(await res.json()).revision
 for(const id of purchased){confirmedGoods.add(id);if(!unlimitedCoins)activity?.count(purchaseCounter(id))}
 }
 message('Saved to cloud ✓')
 }catch{dirty=true;message('Unsaved · Tap to retry')}
 finally{pending=false}
 }
 status.onclick=guest?signInGuest:()=>{if(blocked){if(confirm('Load the newer cloud save? Unsaved changes on this device will be lost.'))location.reload()}else if(dirty)sync();else if(!pending)location.reload()}
 window.addEventListener('online',sync)
 window.addEventListener('beforeunload',e=>{if(pending||dirty){e.preventDefault();e.returnValue=true}})
 const vault={
 getItem(key){return JSON.stringify(state[saveKeys[key]])},
 setItem(key,value){state[saveKeys[key]]=JSON.parse(value);if(guest){sessionStorage.setItem(guestKey,JSON.stringify(state));return}dirty=true;if(!blocked)message('Saving…');queueMicrotask(sync)}
 }
const $=id=>document.getElementById(id),pi=Math.PI,V=T.Vector3
// Stamina accrues between rounds, including time away. Only actions write saves.
function energyNow(record,now){
 if(!record)return 100
 return Math.min(100,record.value+Math.floor(Math.max(0,now-record.at)/6000))
}
const meter=document.createElement('span')
meter.style.cssText='display:block;font-size:11px;white-space:nowrap'
function drawEnergy(){
 const n=energyNow(state.energy,Date.now()),label='⚡ Stamina '+n+'/100'
 if(!status.contains(meter))status.append(meter)
 if(meter.textContent!==label){
  meter.textContent=label
  meter.style.color=n<15?'#ffcb66':'#83fddb'
 }
}
function changeEnergy(delta,now=Date.now()){
 const value=Math.max(0,Math.min(100,energyNow(state.energy,now)+delta))
 vault.setItem('districtEnergy',JSON.stringify({value,at:now,meal:delta>0?now:state.energy?.meal||0}))
 drawEnergy()
}
function readyToDance(cost){
 if(energyNow(state.energy,Date.now())>=cost)return true
 popup('Stamina · '+cost+' needed','Time for a break','Rest to regain 1 stamina every 6 seconds, even away from the game. A free café snack restores 40.','Go to Groove Café',()=>{
  box.close();goalStudio=null
  if(room)change(false)
  const [x,z]=marketStops[0]
  navigate({x,z,arrive:cafe},true)
 })
 $('back').textContent='Rest here'
 const modal=box.querySelector('p'),base=modal.textContent
 const timer=setInterval(()=>{
  if(!box.open||!modal.isConnected)return clearInterval(timer)
  const n=energyNow(state.energy,Date.now())
  modal.textContent=base+' '+n+'/100 · '+(n>=cost?'Ready to play!':'Recovering…')
 },1000)
 return false
}
drawEnergy();setInterval(drawEnergy,1000)
const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(51,1,.1,130)
document.body.prepend(r.domElement)
r.setPixelRatio(1)
function resize(){r.setPixelRatio(Math.min(2.5,Math.max(1.25,devicePixelRatio),Math.max(1,Math.sqrt((matchMedia("(pointer:coarse)").matches?1650000:4400000)/(innerWidth*innerHeight)))));cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?64:51;cam.updateProjectionMatrix();r.setSize(innerWidth,innerHeight)}
resize();window.onresize=resize
s.fog=new T.FogExp2(0x76628d,.013)
s.add(new T.HemisphereLight(0xddeaff,0x9286c4,1.74))
const sun=new T.DirectionalLight(0xffdcaa,2.1);sun.position.set(-9,15,7);s.add(sun)

const world=new T.Group(),studioScene=new T.Group();s.add(world,studioScene)
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,18,12),tube=new T.CylinderGeometry(.5,.5,1,16),mat=new Map()
const mint='#46ffdf',gold='#ffcc38',navy='#211937',pink='#ff467d',cream='#fff1c0'
function shape(parent,geo,c,x,y,z,w,h,d,lit=false){
 const key=c+lit
 if(!mat.has(key))mat.set(key,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.8}))
 let m=new T.Mesh(geo,mat.get(key));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const B=(...a)=>shape(a[0],cube,...a.slice(1)),S=(...a)=>shape(a[0],ball,...a.slice(1)),C=(...a)=>shape(a[0],tube,...a.slice(1))
function sign(text,x,y,z,w,h,bg,fg,angle=0){
 let c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w)
 let a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,c.width,c.height);a.fillStyle=fg;a.textAlign='center';a.textBaseline='middle';a.font='italic 1000 '+Math.floor(c.height*.81)+'px Arial';a.fillText(text,512,c.height*.54,955)
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));m.position.set(x,y,z);m.rotation.y=angle;s.add(m);return m
}
let grad=document.createElement('canvas');grad.width=2;grad.height=512
let ctx=grad.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512)
g.addColorStop(0,'#222454');g.addColorStop(.12,'#744879');g.addColorStop(.235,'#fe9293');g.addColorStop(.34,'#ffb187');g.addColorStop(.48,'#815478');g.addColorStop(.69,'#2d2847');g.addColorStop(1,'#19172b');ctx.fillStyle=g;ctx.fillRect(0,0,2,512)
s.background=new T.CanvasTexture(grad);s.background.colorSpace=T.SRGBColorSpace
function painted(w,h,paint){
 const el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());return tex
}
function artPanel(tex,x,y,z,w,h,flat=false){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
 mesh.position.set(x,y,z);if(flat)mesh.rotation.x=-pi/2;world.add(mesh);return mesh
}
// South of the plaza, two rows of buildings frame three east-west routes.
const hallName='Dance Hall of Fame'
const testShop=!!document.querySelector('meta[name=groove-test-shop]')
const hallPhoto=file=>(guest?'/groove/guest/':'/groove/')+'hall-preview/'+file
const exhibits=[
 {name:'The Lockers',color:'#ffc350',photo:hallPhoto('lockers.webp'),credit:'<a target="_blank" rel="noopener noreferrer" href="https://www.thelockersdance.com/">Source · The Lockers ↗</a>'},
 {name:'Electric Boogaloos',color:'#6affdb',photo:hallPhoto('electric-boogaloos.jpg')},
 {name:'Rock Steady Crew',color:'#ff8865',photo:hallPhoto('rock-steady-crew.jpg'),credit:'<a target="_blank" rel="noopener noreferrer" href="https://www.bronxwalkoffame.com/inductees/rock-steady-crew">Source · Bronx Walk of Fame ↗</a>'},
 {name:'Elite Force Crew',color:'#c3a5ff',photo:hallPhoto('elite-force-crew.jpg'),url:'https://www.eliteforcecrew.com/bio/',linkLabel:'Elite Force Crew bio'},
 {name:'Mindtricks',color:'#fd90cb',photo:'/images/ceech/mindtricks-dance-group-photo.jpg'},
 {name:'Jabbawockeez',color:'#a5dfff',photo:'/images/ceech/jabbawockeez-mark-sebastian.jpg',url:'https://www.jbwkz.com/',linkLabel:'Jabbawockeez official site',credit:'Photo · <a target="_blank" rel="noopener noreferrer" href="https://commons.wikimedia.org/wiki/File:JabbaWockeeZ.jpg">Mark J Sebastian</a> · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>'}
]
const galleryMenu=document.createElement('button')
galleryMenu.id='galleryMenu'
galleryMenu.textContent='Galleries'
galleryMenu.hidden=true
$('help').before(galleryMenu)
galleryMenu.onclick=()=>{
 if(box.open)return
 dest=null;keys={};stick=[0,0]
 box.innerHTML='<small>DANCE HALL OF FAME</small><h2>Choose a gallery</h2>'
 exhibits.forEach(({name,color},i)=>{
  const b=document.createElement('button')
  b.textContent=name;b.className='crewChoice';b.style.borderLeft='4px solid '+color
  b.onclick=()=>visitGallery(i);box.append(b)
 })
 const close=document.createElement('button')
 close.textContent='Close';close.onclick=()=>box.close();box.append(close)
 box.showModal()
}
function visitGallery(i){
 box.close();yaw=0
 dest={x:wallX(i),z:.1,arrive:()=>readExhibit(i)}
}
let inHall=false
const exhibitPanels=[]
const wallX=i=>-80+(i-2.5)*4.6
// Share one image between the wall and the detail view. A retry updates both.
function loadPortrait(e){
 if(e.loading)return
 e.loading=true
 const image=new Image()
 image.alt=e.name+' group photograph'
 image.onload=()=>{
  e.loading=false;e.image=image
  const ctx=e.panelTexture.image.getContext('2d'),ratio=Math.min(526/image.naturalWidth,384/image.naturalHeight)
  const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio
  ctx.fillStyle='#100f1b';ctx.fillRect(37,99,526,384)
  ctx.drawImage(image,300-w/2,291-h/2,w,h);e.panelTexture.needsUpdate=true
  if(e.frame?.isConnected)e.frame.replaceChildren(image)
 }
 image.onerror=()=>{
  e.loading=false
  const ctx=e.panelTexture.image.getContext('2d')
  ctx.fillStyle='#100f1b';ctx.fillRect(37,99,526,384)
  ctx.fillStyle=e.color;ctx.textAlign='center';ctx.font='bold 22px Arial'
  ctx.fillText('Open gallery to retry',300,299);e.panelTexture.needsUpdate=true
  if(e.frame?.isConnected){
   const retry=document.createElement('button')
   retry.textContent='Retry photo'
   retry.onclick=()=>{e.frame.textContent='Loading photo…';loadPortrait(e)}
   e.frame.replaceChildren(retry)
  }
 }
 image.src=e.photo
}
function buildGallery(){
 if(exhibitPanels.length)return
 exhibits.forEach((e,i)=>{
  const x=wallX(i)
  B(s,e.color,x,2.84,-3.97,4.08,4.92,.09,true)
  const texture=painted(600,720,a=>{
   a.fillStyle='#19142a';a.fillRect(0,0,600,720)
   a.fillStyle=e.color;a.font='bold 24px Arial';a.fillText('G A L L E R Y    /    0'+(i+1),36,58)
   a.fillStyle='#100f1b';a.fillRect(34,96,532,390)
   a.strokeStyle=e.color;a.lineWidth=3
   for(const x of [34,566])for(const y of [96,486]){
    a.beginPath();a.moveTo(x+(x===34?35:-35),y);a.lineTo(x,y);a.lineTo(x,y+(y===96?35:-35));a.stroke()
   }
   a.fillStyle='#b7b2c6';a.font='bold 22px Arial';a.textAlign='center';a.fillText('Loading photo…',300,299)
   a.fillStyle=cream;a.font='900 55px Arial';a.fillText(e.name,300,581,530)
   a.font='bold 32px Arial';a.fillStyle=e.color;a.fillText('Under construction',300,647)
  })
  e.panelTexture=texture
  loadPortrait(e)
  const panel=new T.Mesh(new T.PlaneGeometry(4,4.8),new T.MeshBasicMaterial({map:texture}))
  panel.position.set(x,2.84,-3.89);s.add(panel);exhibitPanels.push(panel)
  B(s,e.color,x,.024,-1.15,3.65,.02,.08,true)
 })
}
function readExhibit(i){
 const e=exhibits[i]
 quiet();dest=null;stick=[0,0];keys={}
 box.classList.add('exhibition')
 box.style.setProperty('--ink',e.color)
 box.innerHTML='<div class="exTop"><small>HALL OF FAME　 /　0'+(i+1)+' OF 06</small><button id="leaveStory">Close</button></div><article><h2>'+e.name+'</h2><p>Under construction</p><div class="crewFrame">Loading photo…</div></article><div class="exNav"><button id="previousStory">← Previous</button><button class="gold" id="nextStory">'+(i===5?'Finish tour':'Next gallery →')+'</button></div>'
 if(e.url){
  const link=document.createElement('a')
  link.className='crewSite'
  link.href=e.url;link.textContent=e.linkLabel+' ↗'
  link.target='_blank';link.rel='noopener noreferrer'
  box.querySelector('article').append(link)
 }
 e.frame=box.querySelector('.crewFrame')
 if(e.image)e.frame.replaceChildren(e.image)
 else loadPortrait(e)
 if(e.credit)e.frame.parentElement.insertAdjacentHTML('beforeend','<div class="crewCredit">'+e.credit+'</div>')
 const close=()=>box.close()
 $('leaveStory').onclick=close
 $('previousStory').disabled=i===0
 const visit=visitGallery
 $('previousStory').onclick=()=>visit(i-1)
 $('nextStory').onclick=i===5?close:()=>visit(i+1)
 box.addEventListener('close',()=>box.classList.remove('exhibition'),{once:true})
 box.showModal();$('leaveStory').focus()
}

const rows=[[15,21],[32,38]], lots=[[-29,-20],[-13,-4],[4,13],[17,24],[31,39]]
const blocks=[], venues=['Groove Café','Above the Belt','Fancy Footwork','Off The Top','Below the Belt']
// Shop order matches saved activity counters and gift locations.
const shopFields=['outfit','shoes','hat','bottom']
const marketStops=[[-8.5,22.8],[8.5,22.8],[20.5,22.8],[35,22.8],[20.5,30.3]]
const marketColors=['#ffc074','#58ffe1','#ff86bf','#b99bff','#6fcaff']
for(const [z0,z1] of rows)for(const [x0,x1] of lots){
 blocks.push({x0:x0-.63,x1:x1+.63,z0:z0-.65,z1:z1+.65,meshes:[]})
}
for(const side of [-1,1]){
 const rim=new T.DirectionalLight(side===1?0xff76b7:0x54e9ff,1.65)
 rim.position.set(side*7,3,-6);s.add(rim)
}
// Bake the storefront spill into the floor once instead of adding screen-space effects.
const floorLight=painted(512,512,(a,w,h)=>{
 for(const [x,y,col] of [[54,98,'#12ffdc'],[451,94,'#ff32b5'],[250,486,'#7568ff']]){
  const pool=a.createRadialGradient(x,y,0,x,y,199)
  pool.addColorStop(0,col+'49');pool.addColorStop(1,col+'00')
  a.fillStyle=pool;a.fillRect(0,0,w,h)
 }
 a.globalCompositeOperation='destination-in'
 const edge=a.createRadialGradient(256,256,210,256,256,256)
 edge.addColorStop(0,'#fff');edge.addColorStop(1,'#fff0')
 a.fillStyle=edge;a.fillRect(0,0,w,h)
})
const spill=artPanel(floorLight,0,.021,2,9.4,9.4,true)
spill.material.transparent=true;spill.material.depthWrite=false
const plazaTexture=new T.TextureLoader().load('/logo-mark.png')
plazaTexture.colorSpace=T.SRGBColorSpace
plazaTexture.anisotropy=4
const plazaSize=9.4*2400/2278 // exclude the transparent margin around the printed circle
const plazaLogo=new T.Mesh(new T.PlaneGeometry(plazaSize,plazaSize),new T.MeshBasicMaterial({map:plazaTexture,transparent:true,depthWrite:false}))
plazaLogo.position.set(0,.028,2)
plazaLogo.rotation.x=-pi/2
world.add(plazaLogo)
const moves=['Two-Step','Roger Rabbit','Running Man','Twirl & Lock','Leo Walk','Skeeter Rabbit → Scooby Doo']
const extendedStudios=!!$('studioCuts')
const studioNames=extendedStudios?[...moves,'Top Rock','Tutting','Party Machine']:moves
const xs=[-5,-15,-25,15,25,35]
// Preview streets continue east and south. Slots follow the Blender export.
const cityBounds=extendedStudios?{x0:-28,x1:82,z0:-4,z1:86}:{x0:-28,x1:38,z0:-4,z1:46}
const outerLots=extendedStudios?[
 [48,58,15,21],[67,78,15,21],[67,78,32,38],
 [-26,-15,51,57],[29,39,51,57],[48,58,51,57],[67,78,51,57],
 [-26,-15,70,76],[-8,3,70,76],[29,39,70,76],[48,58,70,76],[67,78,70,76]
]:[]
for(const [x0,x1,z0,z1] of outerLots)blocks.push({x0:x0-.63,x1:x1+.63,z0:z0-.65,z1:z1+.65,meshes:[]})
const landmarks=extendedStudios?[
 {name:'Pulse Circle',x:53,z:40.5},
 {name:'Groove Park',x:6.5,z:54},
 {name:'Sunset Stage',x:15.5,z:73},
 {name:'Dance Theater',x:-8.5,z:30.3}
]:[]
const gardens=[]
const barriers=blocks.slice()
if(extendedStudios){
 // Low objects use the same navigation clearance as their visible footprints.
 // Stepped corners keep the edges of the fountain walkable.
 for(const [w,d] of [[3.08,1.5],[2.5,2.5],[1.5,3.08]])barriers.push({x0:53-w,x1:53+w,z0:35-d,z1:35+d})
 for(const x of [3.68,9.32])barriers.push({x0:x-.41,x1:x+.41,z0:50.64,z1:51.46})
 for(const x of [-5.5,1,12,18.5])for(const z of [50.95,57.65]){
  gardens.push({x,z})
  barriers.push({x0:x-1.65,x1:x+1.65,z0:z-1.19,z1:z+1.19})
 }
 barriers.push({x0:9.84,x1:21.16,z0:69.32,z1:70.99})
}
function onStage(p){
 return extendedStudios&&Math.abs(p.x-15.5)<5.1&&p.z>71&&p.z<76.2
}
// A single doorstep drives touch targets, travel and the map.
const westStudios=extendedStudios?[
 {slot:11,side:1,tint:'#74edff'},
 {slot:16,side:1,tint:'#ffb269'},
 {slot:17,side:-1,tint:'#ff82ce'}
].map(({slot,side,tint},i)=>{
 const {x0,x1,z0,z1}=blocks[slot]
 const wall=side>0?z1-.65:z0+.65
 return {slot,side,tint,index:i+xs.length,x:(x0+x1)/2,wall,z:wall+(side>0?1.8:-1.7)}
}):[]
// One textured batch per storefront, parented to its building for camera
// cutaways. Leave the base atlas and the rear street signs intact.
function dressStudio(parent,{x,wall,side,index,tint}){
 const name=studioNames[index].toUpperCase()
 const texture=painted(768,320,a=>{
  a.fillStyle='#100f21';a.fillRect(0,0,768,320)
  a.textAlign='center';a.textBaseline='middle'
  a.fillStyle=tint;a.shadowColor=tint;a.shadowBlur=11
  a.font='italic 900 62px Arial';a.fillText(name+' STUDIO',384,49,576)
  a.shadowBlur=0
  for(const x of [45,723]){
   a.save();a.translate(x,48);a.transform(1,0,-.24,1,0,0)
   for(let i=-1;i<=1;i++)a.fillRect(14*i-4,-18,8,36)
   a.restore()
  }
  // Window posters echo the steps, square arm frames and disco lights.
  for(let i=0;i<2;i++){
   a.save();a.translate(i*224+112,208)
   a.fillStyle='#1b1732';a.fillRect(-104,-104,208,208)
   a.strokeStyle=tint;a.lineWidth=3;a.strokeRect(-99,-99,198,198)
   a.fillStyle=tint
   a.save();a.translate(0,-22)
   for(let k=0;k<5;k++){
    a.globalAlpha=1-.16*k;a.lineWidth=6
    if(index===6){
     const dx=(k-2)*26
     a.beginPath();a.moveTo(dx-10,36);a.lineTo(dx+8,0);a.lineTo(dx-10,-36);a.stroke()
    }else if(index===7){
     const r=47-6*k
     a.rotate(i ? .32 : -.32);a.strokeRect(-r,-r,2*r,2*r)
    }else{
     for(let j=0;j<12;j++){
      a.rotate(pi/6);a.fillRect(-4,16+10*k,8,8)
     }
    }
   }
   a.restore()
   a.font='900 25px Arial';a.fillText(i?'LVL '+(index*4+1)+'–'+(index*4+4):'STUDIO 0'+(index+1),0,66)
   a.restore()
  }
 })
 const geometry=new T.BufferGeometry(),positions=[],uv=[],indices=[]
 function panel(dx,y,z,w,h,u,v,tw,th){
  const n=positions.length/3
  for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
   positions.push(x+side*(dx+(a-.5)*w),y+(b-.5)*h,wall+side*z)
   uv.push((u+a*tw)/768,1-(v+(1-b)*th)/320)
  }
  indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 panel(0,3.86,.68,8.6,1.06,2,2,764,92)
 for(let i=0;i<2;i++)panel(i?2.59:-2.59,1.72,.16,1.83,1.83,i*224+2,98,220,220)
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices)
 parent.add(new T.Mesh(geometry,new T.MeshBasicMaterial({map:texture})))
}
// The district is exported from art/town/Midnight-Market.blend. A batch is a
// visibility unit. Shops retain the same slot order as the navigation footprints.
function decodeTown(data,extraLots=0){
 const d=new DataView(data)
 let p=0
 const read=n=>{const offset=p;p+=n;return offset}
 const byte=()=>d.getUint8(read(1)),word=()=>d.getUint16(read(2),true),uint=()=>d.getUint32(read(4),true)
 const valid=ok=>{if(!ok)throw Error('Invalid district mesh')}
 // Baked tints are sRGB. Convert once so Three.js can multiply them in linear space.
 const linear=Uint8Array.from({length:256},(_,v)=>Math.round(255*(v<11?v/3294.6:((v/255+.055)/1.055)**2.4)))
 const limits=[0,7,10+extraLots,4,1,1,3,3],seen=new Set(),result=[]
 valid(uint()===0x32544447&&word()===28+extraLots)
 for(let b=0;b<28+extraLots;b++){
  const zone=byte(),slot=byte(),texture=byte(),count=word(),len=uint(),key=zone*256+slot
  valid(slot<limits[zone]&&(zone!==6||slot!==1)&&!seen.has(key)&&texture===Number(zone===4))
  seen.add(key)
  valid(count&&len&&len%3===0&&p+13*count+2*len<=data.byteLength)
  const position=new Float32Array(count*3),uv=new Uint16Array(count*2),color=new Uint8Array(count*3),indices=new Uint16Array(len)
  for(let j=0;j<count;j++){
   for(let k=0;k<3;k++)position[3*j+k]=d.getInt16(read(2),true)/320
   uv[2*j]=word();uv[2*j+1]=word()
   for(let k=0;k<3;k++)color[3*j+k]=linear[byte()]
  }
  for(let j=0;j<len;j++){indices[j]=word();valid(indices[j]<count)}
  result.push({zone,slot,texture,position,uv,color,indices})
 }
 valid(p===data.byteLength)
 return result
}
async function loadTown(){
 const folder=guest?'/groove/guest/':'/groove/'
 const loader=new T.TextureLoader()
 const models=async()=>{
  const response=await fetch(folder+(extendedStudios?'town-wide.bin':'town.bin'))
  if(!response.ok)throw Error('District mesh unavailable')
  const data=await response.arrayBuffer()
  const raw=new Uint8Array(data)[0]===31?await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():data
  return decodeTown(raw,outerLots.length)
 }
 const [parts,atlas,road]=await Promise.all([models(),loader.loadAsync(folder+'facades.webp'),loader.loadAsync(folder+(extendedStudios?'streets-wide.webp':'streets.webp'))])
 const materials=[atlas,road].map((map,i)=>{
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(i?4:2,r.capabilities.getMaxAnisotropy())
  return new T.MeshBasicMaterial({map,vertexColors:true,side:i?T.FrontSide:T.DoubleSide})
 })
 const rooms=[],fronts=[]
 const sky=s.background,ceiling=new T.Color('#121020')
 // Extend the floor through the indoor chase camera's near cut. All walls,
 // signs and furniture retain their normal depth and still cut away.
 const interior=materials[0].clone()
 interior.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   if(position.y<=.021 && gl_Position.w>0.)gl_Position.z=max(gl_Position.z,-.999*gl_Position.w);
  `)
 }
 for(const {zone,slot,texture,position,uv,color,indices} of parts){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2,true))
  geometry.setAttribute('color',new T.BufferAttribute(color,3,true))
  geometry.setIndex(new T.BufferAttribute(indices,1))
  geometry.computeBoundingSphere()
  const mesh=new T.Mesh(geometry,zone===7?interior:materials[texture])
  mesh.matrixAutoUpdate=false
  if(zone===7){rooms[slot]=mesh;s.add(mesh)}
  else world.add(mesh)
  if(zone===1){
   const x=slot===6?5:xs[slot]
   fronts.push({mesh,x0:x-6.03,x1:x+6.03,z0:-11,z1:-4.18})
  }
  if(zone===2){
   blocks[slot].meshes.push(mesh)
   const tenant=westStudios.find(b=>b.slot===slot)
   if(tenant)dressStudio(mesh,tenant)
   if(extendedStudios&&slot===6)theaterFacade=window.GrooveTheaterScene?.(T,mesh)
  }
 }
 return function showTown(practice=false){
  const street=!practice&&(!room||!!battle)
  world.visible=street
  s.background=street?sky:ceiling
  studioScene.visible=rooms[0].visible=practice||(!street&&!inHall&&!club)
  rooms[1].visible=!practice&&!street&&club
  rooms[2].visible=!practice&&!street&&inHall
  if(!street)return
  // Only draw detailed façades near the active street camera. A battle
  // uses a different camera, so ignore the walking frustum during battle.
  for(const f of fronts){
   f.mesh.visible=!!battle||(!extendedStudios||pos.z<63)&&(cam.position.z>f.z1||!crosses(pos,cam.position,f))
  }
  for(const b of blocks){
   const dx=(b.x0+b.x1)*.5-pos.x,dz=(b.z0+b.z1)*.5-pos.z
   b.meshes[0].visible=!!battle||(!extendedStudios||dx*dx+dz*dz<65*65)&&!crosses(pos,cam.position,b)
  }
 }
}

// Outdoor attractions share the street lighting and clock. Bake prop shading and
// batch by sightline so a phone can hide a tree without hiding the whole park.
function buildCommons(){
 const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const solids=new Map(),cutaways=[]
 let pts=[],inks=[],tris=[]
 function primitive(g,tone,x,y,z,w,h,d,axis,angle=0,light=false){
  const p=g.attributes.position,n=g.attributes.normal,offset=pts.length/3
  const color=new T.Color(tone),v=new V(),normal=new V()
  const axisVector=axis==='x'?new V(1,0,0):axis==='z'?new V(0,0,1):new V(0,1,0)
  const quat=new T.Quaternion().setFromAxisAngle(axisVector,angle)
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).set(v.x*w,v.y*h,v.z*d).applyQuaternion(quat)
   normal.fromBufferAttribute(n,i).applyQuaternion(quat)
   const shade=light?1:Math.max(.24,.62+.29*normal.y-.22*normal.x+.15*normal.z)
   pts.push(v.x+x,v.y+y,v.z+z)
   inks.push(color.r*shade,color.g*shade,color.b*shade)
   if(!g.index)tris.push(offset+i)
  }
  if(g.index)for(const j of g.index.array)tris.push(offset+j)
 }
 const cuboid=(...a)=>primitive(cube,...a)
 function cylinder(tone,x,y,z,r,h,lit=false,N=12){
  if(!solids.has(N))solids.set(N,new T.CylinderGeometry(1,1,1,N))
  primitive(solids.get(N),tone,x,y,z,r,h,r,null,0,lit)
 }
 const crown=new T.DodecahedronGeometry(1)
 const blob=(c,x,y,z,w,h,d,t=0,lit=false)=>primitive(crown,c,x,y,z,w,h,d,'y',t,lit)
 function finish(parent,cut){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(inks,3))
  geo.setIndex(tris);geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,paint);parent.add(mesh)
  if(cut)cutaways.push({mesh,cut})
  pts=[];inks=[];tris=[]
  return mesh
 }
 function billboard(parent,tex,x,y,z,w,h,flat=false){
  const mesh=artPanel(tex,x,y,z,w,h,flat)
  parent.add(mesh)
  return mesh
 }
 function placard(parent,name,w,x,y,z,c){
  const tex=painted(768,128,(a,W,H)=>{
   a.fillStyle='#10132d';a.fillRect(0,0,W,H)
   a.strokeStyle=c;a.lineWidth=5;a.strokeRect(8,8,W-16,H-16)
   a.font='italic 900 85px Arial';a.textAlign='center';a.fillStyle=c
   a.shadowColor=c;a.shadowBlur=10;a.fillText(name,W/2,H*.74,W-62)
  })
  return billboard(parent,tex,x,y,z,w,w/6)
 }
 // Pulse Circle, a lit record over a reflecting pool with sixteen jets.
 const fountain=group(world,53,0,35)
 const metal='#4b456d',ice='#9affff',pool='#1a89bb',hot='#ff699d'
 for(const [h,rad,c,lit] of [[.16,2.83,metal],[.3,2.78,ice,true],[.45,2.74,'#6b6691'],[.52,2.6,'#c3acf6'],[.53,2.42,pool,true]]){
  cylinder(c,0,h,0,rad,h===.3?.09:.16,lit,48)
 }
 for(let i=0;i<32;i++){
  const a=i*pi/16
  cuboid(i%2?hot:ice,Math.sin(a)*2.75,.41,Math.cos(a)*2.75,.14,.16,.1,'y',a,true)
 }
 cylinder('#30314d',0,1.16,0,.64,1.24,false,24)
 cylinder(ice,0,1.77,0,.68,.11,true,24)
 cylinder('#211939',0,1.92,0,.55,.28)
 const vinyl=painted(512,512,(a,w,h)=>{
  a.translate(w/2,h/2)
  for(const [rad,color] of [[246,ice],[237,'#13132d'],[105,hot],[92,'#ff996e'],[32,'#121326'],[15,cream]]){
   a.fillStyle=color;a.beginPath();a.arc(0,0,rad,0,2*pi);a.fill()
  }
  for(let i=112;i<=230;i+=6){
   a.strokeStyle=i%4?'#564675':'#353053';a.lineWidth=2
   a.beginPath();a.arc(0,0,i,0,2*pi);a.stroke()
  }
  for(let j=0;j<2;j++){
   a.rotate(pi)
   for(let i=0;i<15;i++){
    a.lineWidth=18;a.strokeStyle='rgba(166,252,255,'+(.06+.024*i)+')'
    a.beginPath();a.arc(0,0,169+i*1.1,.38+i*.019,.398+i*.019);a.stroke()
   }
  }
  a.fillStyle=navy;a.font='900 36px Arial';a.textAlign='center';a.fillText('PULSE',0,-37);a.fillText('CIRCLE',0,64)
 })
 const disc=billboard(fountain,vinyl,0,3.29,0,3.35,3.35)
 disc.material.alphaTest=.45;disc.material.side=T.DoubleSide
 const rim=new T.TorusGeometry(1.68,.044,5,52)
 primitive(rim,hot,0,3.29,0,1,1,1,'x',0,true)
 finish(fountain)
 const jets=group(fountain)
 // A ring of water ribbons, each with a continuous parabolic centreline.
 for(let i=0;i<16;i++){
  const a=i*pi/8,sn=Math.sin(a),cs=Math.cos(a)
  for(let j=0;j<=20;j++){
   const t=j/20,rad=2.18-t*1.19,h=.61+4*t*(1-t)*(i%2===0?1.29:.76)
   const n=pts.length/3
   for(let k=0;k<5;k++){
    const b=k*2*pi/5,w=.048+.018*t*t
    pts.push(sn*rad+w*Math.cos(b),h,cs*rad+w*Math.sin(b))
    inks.push(.19+.18*k,.63+.08*k,1)
    if(j>0){
     const u=n+k,v=n+(k+1)%5
     tris.push(u,v,u-5,v,v-5,u-5)
    }
   }
   if(j===20||j===0)blob('#c6fbff',sn*rad,.63,cs*rad,.21,.065,.16,a,true)
  }
 }
 finish(jets)
 // Flowering park with open paths and warm strings of lights.
 const park=group(world)
 for(const [k,{x,z}] of gardens.entries()){
  const side=z<54?1:-1
  const bark='#613f51',high=3.08+(k%3)*.4
  cuboid('#47455b',x,.157,z,2.7,.3,1.52)
  cuboid('#c8b5b0',x,.32,z,2.73,.09,1.56)
  cuboid('#375555',x,.375,z,2.53,.09,1.39)
  for(const j of [-1,1]){
   for(const h of [.6,.84,1.08])cuboid('#db9063',x,h,z+side*.25,2.24,.17,.08)
   cuboid('#383757',x+j*.9,.68,z+side*.2,.077,.9,.07)
   cuboid('#312e40',x+j*1.05,.53,z+side*.58,.066,.22,.51)
  }
  cuboid('#efb273',x,.51,z+side*.55,2.26,.1,.54)
  const tx=x+((k%3)-1)*.32,tz=z-.32*side
  cylinder(bark,tx,high*.5,tz,.14,high)
  for(const d of [-1,1])cuboid(bark,tx+d*.38,high-.4,tz,.125,1.54,.15,'z',d*-.61)
  const pinkTree=[0,3,4,7].includes(k),leaves=pinkTree?['#ad3a76','#e56293','#ff976f','#fc8ac1']:['#205c65','#258476','#56bc8e','#99da91']
  for(let j=0;j<10;j++){
   const a=j*2.4+k,r=j===9?0:1.1
   blob(leaves[j%4],tx+Math.cos(a)*r,high+(j===9?1.33:(j%3)*.45),tz+Math.sin(a)*r*.8,1.24,.88,1.02,a)
  }
  for(let j=0;j<13;j++){
   const u=(j/12-.5)*2.22
   blob(leaves[1],x+u,.5,z-side*.56,.23,.23,.22,j)
   blob(j%2?cream:hot,x+u,.72,z-side*.55,.085,.089,.073,j,true)
  }
  for(let j=0;j<5;j++)blob('#ffdfad',tx+1.31*Math.cos(1.36*j),high-.54+.28*Math.sin(3.1*j),tz+Math.sin(1.36*j),.08,.12,.08,0,true)
  finish(park,{x0:x-1.87,x1:x+1.87,z0:z-1.42,z1:z+1.42})
 }
 for(const x of [-5.5,1,12,18.5]){
  for(let i=0;i<20;i++){
   const t=i/20,v=t+.05,z=50.95+6.7*t
   const y=5.45-4.9*t*(1-t),next=5.45-4.9*v*(1-v)
   cuboid('#332845',x,(y+next)*.5,z+.1675,.034,.026,Math.hypot(.335,next-y)+.01,'x',Math.atan2(y-next,.335))
   if(i%2)blob(i%3?'#ffe49c':'#fba7cc',x,y-.12,z,.082,.126,.082,0,true)
  }
 }
 finish(park)
 const arch=placard(park,'GROOVE PARK',5.86,6.5,4.51,51.11,'#9ffed1')
 const back=arch.clone();back.rotation.y=pi;back.position.z-=.12;park.add(back)
 for(const x of [3.68,9.32]){
  cylinder('#305155',x,2.38,51.05,.098,4.75)
  cylinder('#c2ffc4',x,4.96,51.05,.16,.19,true)
 }
 finish(park)
 // Sunset Stage is flush to the sidewalk. The backline and the two speaker
 // stacks cut away as one piece when the camera follows a dancer from behind.
 const stage=group(world,15.5,0,73)
 const wall=group(stage,0,0,-3)
 for(const side of [-1,1]){
  const x=side*4.45
  cuboid('#16172d',x,1.46,0,1.48,2.9,.98)
  for(const y of [.74,2.13]){
   for(const [rad,tint,z] of [[.645,'#9c6078',.494],[.592,'#302845',.507],[.45,'#18192d',.52],[.215,hot,.534]]){
    primitive(solids.get(24),tint,x,y,z,rad,.023,rad,'x',pi/2,rad===.215)
   }
  }
  for(const x0 of [x-.62,x+.62])cuboid(cream,x0,3.91,0,.072,2.07,.08)
  for(let i=0;i<4;i++)cuboid(cream,x,3.12+i*.49,0,1.32,.06,.07,'z',i%2?.36:-.36)
 }
 cuboid('#281637',0,5,0,10.4,.26,.45)
 cuboid('#ffa068',0,4.96,.25,10.45,.06,.065,null,0,true)
 for(let i=-4;i<=4;i++){
  cylinder('#361435',i,4.7,.22,.176,.36)
  cylinder(i%2?hot:ice,i,4.51,.22,.151,.05,true)
 }
 finish(wall)
 const horizon=painted(1024,640,(a,W,H)=>{
  const sky=a.createLinearGradient(0,0,0,H)
  sky.addColorStop(0,'#211438');sky.addColorStop(.62,'#a32588');sky.addColorStop(1,'#ff844b')
  a.fillStyle=sky;a.fillRect(0,0,W,H)
  for(let i=0;i<100;i++){
   a.fillStyle=i%3?'#fa9cdf':'#7eeafe';a.fillRect((139*i)%W,(77*i)%431,3,3)
  }
  a.save()
  a.beginPath();a.arc(512,331,263,0,2*pi);a.clip()
  const sun=a.createLinearGradient(0,78,0,553)
  sun.addColorStop(0,'#fff9ab');sun.addColorStop(.5,'#ff925e');sun.addColorStop(1,'#ff46ad')
  a.fillStyle=sun;a.fillRect(0,0,W,300)
  for(let i=0;i<11;i++)a.fillRect(0,300+26*i,W,25-1.5*i)
  a.restore()
  for(let j=0;j<2;j++)for(let i=0;i<46;i++){
   const h=38+Math.abs(i-23)*7+80*Math.sin(i*7.15+j)**2-j*40
   a.fillStyle=j?'#201330':'#472156';a.fillRect(i*23-j*7,H-h,23,h)
   a.fillStyle=j?'#9959a1':'#ff98a9'
   for(let k=0;k<h/16;k++)if((i+k)%3===0)a.fillRect(i*23-j*7+5,H-h+8+k*16,11,3)
  }
  a.shadowBlur=16;a.shadowColor='#fc467d';a.lineJoin='round'
  a.textAlign='center';a.font='italic 1000 112px Arial'
  a.lineWidth=28;a.strokeStyle='#240c38';a.strokeText('SUNSET',512,149)
  a.fillStyle='#fffcdb';a.fillText('SUNSET',512,149)
  a.font='900 63px Arial';a.strokeText('S T A G E',512,220);a.fillStyle='#8dfaf9';a.fillText('S T A G E',512,220)
 })
 billboard(wall,horizon,0,2.32,0,7.62,4.65)
 const floor=painted(1024,512,(a,W,H)=>{
  a.fillStyle='#180f29';a.fillRect(0,0,W,H)
  for(let y=0;y<8;y++)for(let x=0;x<16;x++){
   const k=Math.sin(5*x+7*y)*.13
   a.fillStyle='hsl('+(260+95*x/16)+' 57% '+(28+60*k)+'%)';a.fillRect(x*64+2,y*64+2,60,60)
  }
  a.lineWidth=6;a.strokeStyle='#ffbe8c';a.strokeRect(4,4,W-8,H-8)
  for(const r of [116,132,195,201]){
   a.lineWidth=r===132?6:2;a.strokeStyle=r<132?'#ffd0a8':'#f4a5d5'
   a.beginPath();a.arc(512,256,r,0,pi*2);a.stroke()
  }
  a.textAlign='center';a.font='italic 900 44px Arial';a.fillStyle='#ffe7c4'
  a.fillText('DANCE',512,250);a.fillText('HERE',512,295)
 })
 billboard(stage,floor,0,.043,.48,10.35,5.4,true)
 for(let i=-10;i<=10;i++){
  for(const side of [-1,1])cuboid(i%3?ice:hot,.46*i,.075,side*2.56+.48,.32,.045,.064,null,0,true)
 }
 const leds=finish(stage)
 let inZone=''
 return (player,camera,t)=>{
  const distance=(x,z)=>Math.hypot(player.x-x,player.z-z)
  const f=distance(53,35),g=distance(6.5,54),d=distance(15.5,73)
  fountain.visible=f<53;park.visible=g<60;stage.visible=d<57
  if(park.visible)for(const {mesh,cut} of cutaways)mesh.visible=!crosses(player,camera,cut)
  if(stage.visible){
   wall.visible=!crosses(player,camera,{x0:9.85,x1:21.15,z0:69.3,z1:70.9})
   leds.position.y=.012*(1+Math.cos(t*2*pi))
  }
  if(fountain.visible){
   disc.rotation.z=.16*Math.sin(t*.61)
   jets.scale.y=1+.08*Math.cos(pi*t)
   jets.position.y=.61*(1-jets.scale.y)
  }
  const zone=f<8?'Pulse Circle':Math.abs(player.x-6.5)<14.5&&Math.abs(player.z-54.5)<5?'Groove Park':d<7?'Sunset Stage':''
  if(inZone!==zone||zone&&$('place').textContent!==zone){
   $('place').textContent=zone||'Groove District'
   inZone=zone
  }
 }
}
const drawCommons=extendedStudios?buildCommons():null

const loadingTown=document.createElement('div')
loadingTown.setAttribute('role','status')
loadingTown.textContent='Loading Groove District…'
loadingTown.style.cssText='position:fixed;inset:0;display:grid;place-items:center;background:#14152c;color:#8effe3;font-weight:700;z-index:9'
document.body.append(loadingTown)
const showTown=await loadTown().finally(()=>loadingTown.remove())
const boards=studioNames.map((m,j)=>sign(m.toUpperCase()+' STUDIO',90,4.96,-4.6,9,1.16,navy,westStudios[j-xs.length]?.tint??mint))
boards.forEach((board,i)=>board.visible=i===0)
function group(parent,x=0,y=0,z=0){let a=new T.Group();a.position.set(x,y,z);parent.add(a);return a}

const contactMap=painted(128,128,a=>{
 const shade=a.createRadialGradient(64,64,0,64,64,64)
 shade.addColorStop(0,'#080c20da');shade.addColorStop(1,'#080c2000');a.fillStyle=shade;a.fillRect(0,0,128,128)
})
// Cross-sections from bottom to top: elevation, half width, depth, forward offset.
const cutPalette=new Map()
const profiles=new Map()
const legCut=painted(256,2,(a,w,h)=>{
 a.fillStyle='#744095';a.fillRect(0,0,128,h)
 a.fillStyle='#c52162';a.fillRect(128,0,5,h)
 a.fillStyle='#f22b78';a.fillRect(133,0,123,h)
})
function tailor(parent,color,rows,fold=0){
 const key=JSON.stringify([rows,fold])
 if(!profiles.has(key)){
 const geo=new T.BufferGeometry(),xyz=[],indices=[],uv=[],N=32
 rows.forEach(([y,w,d,z=0],j)=>{
 for(let k=0;k<=N;k++){
 const angle=k*2*pi/N, wrinkle=1+fold*(Math.sin(9*angle+j*.48)+.55*Math.sin(15*angle-j))
 xyz.push(Math.sin(angle)*w*wrinkle,y,Math.cos(angle)*d*wrinkle+z)
 uv.push(k/N,j/(rows.length-1))
 const n=j*(N+1)+k
 if(j&&k<N)indices.push(n-N-1,n-N,n,n-N,n+1,n)
 }
 })
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();profiles.set(key,geo)
 }
 return shape(parent,profiles.get(key),color,0,0,0,1,1,1)
}
// Each garment is cut at the same landmarks, including pockets and stitching.
const cuts=[
 [[-.1,1],[.74,1]],
 [[-.1,1],[.12,.988],[.3,1.012],[.55,1.105],[.64,1.094],[.73,1.035]],
 [[-.1,1.13],[.02,1.09],[.13,.89],[.26,.781],[.44,.916],[.61,.884],[.73,.865]]
]
function cutAt(y,k){
 const curve=cuts[k]
 for(let j=1;j<curve.length;j++){
 const [y0,a]=curve[j-1],[y1,b]=curve[j]
 if(y<=y1)return a+(b-a)*Math.max(0,(y-y0)/(y1-y0))
 }
 return curve[curve.length-1][1]
}
const fittedGeometry=new WeakMap()
function refit(mesh,k,region){
 const src=mesh.userData.sourceGeo??=mesh.geometry
 if(!k){mesh.geometry=src;return}
 if(!fittedGeometry.has(src))fittedGeometry.set(src,new Map())
 const cache=fittedGeometry.get(src),id=region+k
 if(!cache.has(id)){
 const g=src.clone(),p=g.attributes.position
 for(let j=0;j<p.count;j++){
 const y=p.getY(j)
 let factor=cutAt(y,k)
 if(region==='face'){
 factor=jawWidth(y,k)
 }else if(region==='leg'){
 const thigh=T.MathUtils.smoothstep(y,-.47,-.08)
 factor=k===1?1.045: .81+.35*thigh
 }
 p.setX(j,p.getX(j)*factor)
 }
 g.computeVertexNormals();g.computeBoundingSphere();cache.set(id,g)
 }
 mesh.geometry=cache.get(id)
}
function jawWidth(y,k){
 const jaw=T.MathUtils.smoothstep(-y,.025,.161)
 return k===1?1.015+.28*jaw:k===2?1-.20*jaw:1
}
// Widths follow the face from the temple to the chin. Keep the crown
// unchanged so every hair style, cap and brim fits all six contours.
const faceProfiles=[
 {shape:[1,1,1,1,1],length:1,eye:[1,1,0],nose:[1,1],mouth:[1,1],iris:'#392335'}, // Classic
 {shape:[1,1.07,1.075,1.17,1.19],length:.909,eye:[1.045,1.11,-.065],nose:[1.07,.91],mouth:[1.10,1.12],iris:'#583527'}, // Round
 {shape:[1.025,1.015,1.135,1.36,1.76],length:1,eye:[1,.93,-.031],nose:[1.17,1.04],mouth:[1.13,.92],iris:'#314347'}, // Square
 {shape:[1.04,1.054,.98,.889,.771],length:.974,eye:[1.048,1.044,.01],nose:[.90,.93],mouth:[.95,1.15],iris:'#623e24'}, // Heart
 {shape:[.976,.967,.982,1.03,1.055],length:1.092,eye:[.97,1.02,-.067],nose:[.94,1.11],mouth:[.99,.98],iris:'#443022'}, // Oval
 {shape:[.961,1.097,1.01,.92,.813],length:1.045,eye:[1.02,.98,.042],nose:[1.04,.985],mouth:[1.08,1.12],iris:'#355044'} // Diamond
]
const faceCuts=new WeakMap()
function contourFace(src,id,look){
 if(!Number.isInteger(id)||!id||!faceProfiles[id])return src
 const profile=faceProfiles[id]
 // Each source already has its body-specific jaw fitted by setLook.
 if(!faceCuts.has(src))faceCuts.set(src,[])
 const cache=faceCuts.get(src)
 if(cache[id])return cache[id]
 // The rig uses the reduced Blender vertices. Fit the original mesh as
 // well for the unbatched fallback while the rig is loading.
 const g=src.isBufferGeometry?src.clone():new T.BufferGeometry()
 if(!src.isBufferGeometry){
  g.setAttribute('position',new T.BufferAttribute(src.p.slice(),3))
  g.setIndex(new T.BufferAttribute(src.idx,1))
 }
 const p=g.attributes.position,heights=[.088,.008,-.039,-.097,-.139,-.166]
 const widths=[1,...profile.shape]
 for(let j=0;j<p.count;j++){
  const y=p.getY(j),x=p.getX(j)
  if(y>=heights[0])continue
  let i=1
  while(i<heights.length-1&&y<heights[i])i++
  const t=T.MathUtils.smoothstep(y,heights[i],heights[i-1])
  // Retain part of the base jaw variation without multiplying two
  // strong jaw contours together on masculine and feminine builds.
  const base=jawWidth(y,look)
  p.setX(j,x*T.MathUtils.lerp(widths[i],widths[i-1],t)*T.MathUtils.lerp(1,1/base,.65))
  if(y<0)p.setY(j,y*profile.length)
 }
 g.computeVertexNormals()
 if(src.isBufferGeometry){
  g.computeBoundingSphere()
  // BufferGeometry.clone shares userData. Keep each jaw’s Blender key private.
  g.userData={faceKey:partKey(src)}
  return cache[id]=g
 }
 return cache[id]={...src,p:p.array,normal:g.attributes.normal.array}
}
function setLook(actor,k){
 const {head,jacketFit,limbs,neck,face,brows,lips}=actor
 const masc=k===1,fem=k===2
 actor.detail.visible=actor.waist.visible=fem
 for(const brow of brows)brow.visible=!fem
 for(const m of jacketFit.children){
 if(m.isMesh&&!m.position.x&&!m.position.y&&!m.position.z)refit(m,k,'coat')
 else if(m.position.x){
 const x=m.userData.restX??=m.position.x
 m.position.x=x*cutAt(m.position.y,k)
 }
 }
 refit(face,k,'face')
 head.scale.set(masc?.962:fem?.935:.946,masc?.987:fem?.973:.978,.966)
 neck.scale.x=masc?1.12:fem?.80:1
 lips.scale.set(masc?.93:fem?1.08:1,fem?1.03:1,1)
 lips.material.color.set(fem?'#9f4552':'#633535')
 for(const brow of brows){
 brow.scale.y=masc?.89:fem?1.25:1
 brow.position.y=masc?.004:fem?-.004:0
 }
 for(const {arm,leg,shin,i} of limbs){
 arm.position.x=i*[.27,.302,.241][k]
 arm.scale.set(masc?.91:fem?.737:1,1,masc?.93:fem?.88:1)
 leg.position.x=i*[.123,.125,.141][k]
 leg.userData.hip=leg.position.x
 leg.getObjectByName('trouser').position.y=fem?-.035:0
 for(const m of leg.children)if(m.geometry===cube)m.visible=!fem
 refit(leg.getObjectByName('trouser'),k,'leg')
 shin.scale.x=masc?1.04:fem?.81:1
 }
}

// Stable part IDs for the Blender source and the wardrobe's interchangeable pieces.
function partKey(g){
 const p=g.attributes.position.array
 let h=2166136261
 for(let i=0;i<p.length;i++)h=Math.imul(h^Math.round(p[i]*10000),16777619)
 return h>>>0
}
function jointsOf(a){
 return [a.body.parent,a.body,a.head,...a.limbs.flatMap(l=>[l.arm,l.low,l.leg,l.shin,l.foot])]
}
// GDR1 Blender library. All wearers share bind-space geometry and beat-indexed clips.
function decodeEnsemble(bytes){
 const d=new DataView(bytes)
 let at=0
 const take=n=>{const i=at;at+=n;return i}
 const u16=()=>d.getUint16(take(2),true),u32=()=>d.getUint32(take(4),true),i16=()=>d.getInt16(take(2),true)
 const requireFit=ok=>{if(!ok)throw Error('Incompatible ensemble data')}
 requireFit(u32()===0x31524447&&u16()===13)
 const count=u16(),clips=u16(),parts=new Map(),actions=[]
 requireFit(count>0&&count<=512&&clips===11)
 for(let i=0;i<count;i++){
  const key=u32(),n=u16(),length=u32(),hip=d.getUint8(take(1))
  requireFit(!parts.has(key)&&n&&length%3===0&&at+12*n+length*2<=bytes.byteLength&&[0,5,10].includes(hip))
  const p=new Float32Array(n*3),normal=new Float32Array(n*3),dye=new Uint16Array(n),w=new Uint8Array(n)
  for(let j=0;j<n;j++){
   for(let k=0;k<3;k++)p[j*3+k]=i16()/21000
   for(let k=0;k<3;k++)normal[j*3+k]=d.getInt8(take(1))/127
   dye[j]=u16();w[j]=d.getUint8(take(1))
  }
  const idx=new Uint16Array(length)
  for(let j=0;j<length;j++){idx[j]=u16();requireFit(idx[j]<n)}
  parts.set(key,{n,p,normal,dye,w,idx,hip})
 }
 for(let c=0;c<clips;c++){
  const action=decodeAction(d,at)
  at+=4+action.size*182
  actions.push(action)
 }
 requireFit(at===bytes.byteLength)
 return {parts,actions}
}
// One GDR1 action without the shared mesh table. Practice moves load separately.
function decodeAction(d,at=0){
 const size=d.getUint16(at,true),beats=d.getUint16(at+2,true)
 at+=4
 if(size<2||!beats||at+size*182>d.byteLength)throw Error('Invalid dance length')
 const frames=new Float32Array(size*13*7)
 for(let j=0;j<frames.length;j++,at+=2)frames[j]=d.getInt16(at,true)/(j%7<3?18000:32767)
 // Restore unit rotations after 16-bit packing, before interpolating across a loop.
 for(let i=3;i<frames.length;i+=7){
  const norm=Math.hypot(frames[i],frames[i+1],frames[i+2],frames[i+3])
  if(!norm)throw Error('Invalid dance rotation')
  for(let k=i;k<i+4;k++)frames[k]/=norm
 }
 return {size,beats,frames}
}
function decodeWristClip(view,pickup){
 const clip=decodeAction(view)
 const bodyEnd=4+clip.size*182
 if(clip.beats!==32||clip.size!==512||view.byteLength!==bodyEnd+clip.size*16)throw Error('Incompatible wrist clip')
 // The two wrist quaternions follow the standard body track in the same request.
 const wrists=new Float32Array(clip.size*8)
 for(let j=0;j<wrists.length;j+=4){
  for(let i=j;i<j+4;i++)wrists[i]=view.getInt16(bodyEnd+i*2,true)/32767
  const norm=Math.hypot(wrists[j],wrists[j+1],wrists[j+2],wrists[j+3])
  if(!norm)throw Error('Invalid wrist rotation')
  for(let i=j;i<j+4;i++)wrists[i]/=norm
 }
 return {...clip,wrists,pickup}
}
let ensemble=null
const wardrobeMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide})
const pipingMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
// The fit controls still own colour, visibility and attachments. Only the batched
// Blender skin is drawn. Rebind at a wardrobe change, never in the frame loop.
// Mesh IDs are shared with art/ensemble/wardrobe.py. Each garment uses the
// existing bone palette and draw groups. One mesh serves every fabric colour.
const clothID=0xd7c10000
const dyesFor=s=>s.split(' ').map(h=>new T.Color('#'+h))
const felt=[
 '242329 121217 45424a 100f14 76727a 303037 fff5d8',
 'f8f4e9 cec8ba fffef9 928779 e6dfcf fffffb 342d2d',
 '80442a 42201b b67747 29150f e5ac68 68311d fff1cc',
 '7631b6 351455 bc85ea 230d3b e3baff 501881 fff2de',
 '1645b8 121e59 6687ff 070b22 e7eeff 163482 ffffff'
].map(dyesFor)
const formal= felt.map(colors=>colors.map((c,i)=>i===6?new T.Color('#ec3225'):i===4?new T.Color('#fff9ed'):c))
const loaferLeather=dyesFor('592382 300835 ffe19a 15131a 491459 9151aa fffafa')
const oxfordLeather=dyesFor('18171d 333037 fffaf3 0e0c12 b9a89b 777581 ffffff')
const leatherMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,side:T.DoubleSide})
const fittedShell=new WeakMap()
function fittedPart(part,o){
 if(!fittedShell.has(part))fittedShell.set(part,new Map())
 const cache=fittedShell.get(part),key=(o.look||0)+(o.build===3?3:0)
 if(!cache.has(key)){
  const mesh={geometry:new T.BufferGeometry(),userData:{}}
  mesh.geometry.setAttribute('position',new T.BufferAttribute(part.p,3))
  mesh.geometry.setIndex(new T.BufferAttribute(part.idx,1))
  refit(mesh,o.look||0,'coat')
  if(o.build===3)mesh.geometry=curvedCut(mesh.geometry,false)
  const {position,normal}=mesh.geometry.attributes
  cache.set(key,{...part,p:position.array,normal:normal?.array||part.normal})
 }
 return cache.get(key)
}
// Each style has a single lazy request and shared geometry. The mirror uses
// the close-up mesh. Every other dancer wears the lighter street mesh.
const wearables=new Map()
function loadWearable(name){
 if(wearables.has(name))return wearables.get(name)
 const record={materials:new Map()}
 wearables.set(name,record)
 record.ready=(async()=>{
  const res=await fetch((guest?'/groove/guest/':'/groove/')+name+'.bin')
  if(!res.ok)throw Error('Missing accessory')
  let buffer=await res.arrayBuffer()
  if(new Uint8Array(buffer)[0]===31){
   buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
  record.meshes=decodeWearable(buffer)
  return record
 })().catch(error=>{
  wearables.delete(name)
  console.warn('Using standard wardrobe part for '+name,error)
  return null
 })
 return record
}
function clearWearable(a,slot){
 a[slot]?.pieces.forEach(m=>m.removeFromParent())
 a[slot]=null
}
function fitWearable(a,slot,name,shade=0){
 const old=a[slot]
 if(old&&old.name===name&&old.shade===shade)return
 clearWearable(a,slot)
 if(!name)return
 const asset=loadWearable(name)
 const fit=a[slot]={name,shade,pieces:[]}
 if(!asset.meshes){
  // The previous garment stays in the rig until the download succeeds.
  // A late response must never change a more recent selection.
  asset.ready.then(loaded=>{
   if(a[slot]!==fit)return
   a[slot]=null
   if(loaded&&a.rig)bindEnsemble(a)
  })
  return
 }
 if(!asset.materials.has(shade)){
  const mat=name==='sprague'?spragueFinish():name==='tinsley'?oxfordFinish():millineryFinish(shade)
  asset.materials.set(shade,mat)
 }
 const mount=node=>{
  const m=new T.Mesh(a===model?asset.meshes.fitting:asset.meshes.street,asset.materials.get(shade))
  if(slot==='headwear')m.position.y=.015
  m.userData.accessory=true
  node.add(m)
  fit.pieces.push(m)
 }
 if(slot==='headwear')mount(a.head)
 else for(const {foot} of a.limbs)mount(foot)
}
function fitWearables(a){
 const {shoes,hat}=a.tailoring?.o||{}
 const pair=a.welcome==='gold'||a.welcome==='neon'?null:shoes===7?'sprague':shoes===6?'tinsley':null
 const hatName=a.welcome==='cap'?null:hat>=11&&hat<=15?'tophat':hat>=7&&hat<=10?'derby':null
 fitWearable(a,'footwear',pair)
 fitWearable(a,'headwear',hatName,hatName?hat-(hatName==='derby'?7:11):0)
}
function decodeWearable(bytes){
 const data=new DataView(bytes)
 if(data.getUint32(0)!==0x53505231)throw Error('Unknown accessory mesh')
 let offset=4
 function geometry(){
  const n=data.getUint32(offset,true),length=data.getUint32(offset+4,true)
  offset+=8
  if(!n||n>65536||!length||length%3||offset+10*n+2*length>data.byteLength)throw Error('Invalid accessory mesh')
  const pos=new Float32Array(3*n),normal=new Int8Array(3*n),finish=new Uint8Array(n)
  for(let j=0;j<n;j++,offset+=10){
   for(let k=0;k<3;k++){
    pos[j*3+k]=data.getInt16(offset+k*2,true)/50000
    normal[j*3+k]=data.getInt8(offset+6+k)
   }
   finish[j]=data.getUint8(offset+9)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geo.setAttribute('finish',new T.BufferAttribute(finish,1))
  const index=new Uint16Array(bytes,offset,length)
  offset+=length*2
  geo.setIndex(new T.BufferAttribute(index,1))
  return geo
 }
 const fitting=geometry(),street=geometry()
 if(offset!==bytes.byteLength)throw Error('Unexpected accessory data')
 return {fitting,street}
}

// Finish IDs follow the Blender material slots. Material colours are in
// display space, as in the existing Sprague material. Local grain moves
// with the garment, while soft reflections respond to the fitting camera.
const tailoringVertex=`
 attribute float finish;
 varying float surface;
 varying vec3 localP,eye,norm;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  eye=-p.xyz;
  norm=normalMatrix*normal;
  localP=position*1000.;
  surface=finish;
  gl_Position=projectionMatrix*p;
 }`
const tailoringLight=`
 varying vec3 localP,eye,norm;
 varying float surface;
 float softbox(float a,float pos,float halfWidth,float penumbra){
  return 1.-smoothstep(halfWidth,halfWidth+penumbra,abs(a-pos));
 }
 float grain(vec3 p){
  p=fract(floor(p)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z)-.5;
 }`
function oxfordFinish(){
 return new T.ShaderMaterial({
  side:T.DoubleSide,vertexShader:tailoringVertex,
  fragmentShader:tailoringLight+`
  void main(){
   vec3 N=normalize(norm)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(eye),R=reflect(-V,N);
   vec3 p=localP+vec3(0.,132.,130.);
   float rim=1.-clamp(dot(N,V),0.,1.);
   float diffuse=clamp(.46+.37*N.y+.24*dot(N,vec3(-.61,.46,.59)),.08,1.);
   float graininess=grain(p*1.65);
   float strip=softbox(R.y+.22*R.x,.41,.065,.154);
   float key=softbox(R.x-.19*R.y,-.62,.135,.2)*smoothstep(-.4,.45,R.y);
   float fill=softbox(R.x+.17*R.y,.61,.05,.14)*smoothstep(-.53,.59,R.y);
   float glint=softbox(R.y,.77,.017,.06);
   float floorLight=softbox(R.y,-.43,.135,.22);
   float shine=(.36*strip+.46*key+.39*fill+.22*glint+.2*floorLight);
   vec3 c;
   if(surface<.5||abs(surface-10.)<.5){
    float polish=shine*(.42+.58*smoothstep(27.,79.,p.y))*(1.+graininess*.13);
    c=vec3(.018,.018,.025)+vec3(.083,.079,.087)*diffuse+vec3(.99,.98,1.)*polish;
    c+=.17*rim*rim+.018*graininess;
    c*=1.-.34*softbox(p.x,0.,33.,14.)*softbox(p.z,204.,39.,9.);
   }else if(surface<1.5){
    c=vec3(.974,.961,.932)*(.69+.31*diffuse)+.016*graininess+.09*shine;
    c*=1.-.24*softbox(p.x,0.,35.,11.)*softbox(p.z,205.,39.,12.);
   }else if(surface<2.5){
    float braid=.018*sin(3.5*p.x+p.z+1.38*p.y);
    c=vec3(.054,.051,.067)+.154*diffuse+.126*shine+braid;
   }else if(surface<3.5){
    c=vec3(.044,.043,.05)+.101*diffuse+.19*shine;
   }else if(surface<4.5){
    c=vec3(.056,.049,.054)+.064*diffuse+.025*graininess;
   }else if(surface<5.5){
    c=vec3(.074,.073,.086)+.28*diffuse+.43*shine;
   }else if(surface<6.5){
    c=vec3(.92,.91,.89)*(.83+.17*diffuse);
   }else if(surface<7.5){
    c=vec3(.066,.061,.067)+.087*diffuse+.11*shine+.018*sin(2.72*p.y);
   }else if(surface<8.5){
    float tread=sin((p.z+p.x)*1.56)*sin((p.z-p.x)*1.56);
    c=vec3(.117,.112,.119)+.028*tread+.017*graininess;
   }else if(abs(surface-11.)<.5){
    c=vec3(.34,.329,.321)+.21*diffuse;
   }else{
    c=vec3(.028,.025,.034)+.015*diffuse;
   }
   gl_FragColor=vec4(c,1.);
  }`
 })
}
function millineryFinish(shade){
 const cloth=[
  '242328 15161a 28282c 0e0c10 49484e 1a1a1d',
  'f8f4e9 ddd6c9 fffef9 8c8075 e7e4de ede6de',
  '80442a 4b241d 683422 2a150f a96b43 5a2e1d',
  '7631b6 421861 672898 230d3b 9657c6 572079',
  '1645b8 131e59 244495 090e27 4a72d3 192971'
 ]
 const dyes=dyesFor(cloth[shade]+' 141418 fff6e1 de301f b8612a 343439 92160e f9f5ef')
 return new T.ShaderMaterial({
  side:T.DoubleSide,vertexShader:tailoringVertex,
  uniforms:{dyes:{value:dyes.map(t=>t.convertLinearToSRGB())}},
  fragmentShader:tailoringLight+`
  uniform vec3 dyes[13];
  void main(){
   vec3 N=normalize(norm)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(eye),R=reflect(-V,N);
   float rim=1.-clamp(dot(N,V),0.,1.);
   float diff=.68+.2*N.y+.28*dot(N,vec3(-.58,.43,.69));
   float graininess=grain(localP*1.85);
   vec3 p=localP;
   vec3 tone=dyes[int(clamp(floor(surface+.5),0.,12.))];
   float satin=softbox(R.x-.26*R.y,-.54,.14,.45)+.61*softbox(R.x,.63,.067,.48);
   vec3 c=tone*diff;
   if(surface<.5){
    float side=smoothstep(163.,183.,length(p.xz*vec2(1.,.86)));
    float shadow=1.-.36*side*(1.-smoothstep(163.,205.,length(p.xz*vec2(1.,.86))));
    float nap=.034*graininess+.016*grain(p*.45);
    c+=.092*pow(rim,1.9)+nap+.022*max(0.,N.y);
    c*=shadow;
   }else if(surface<5.5){
    float weave=abs(surface-5.)<.5?p.y:atan(p.z,p.x)*165.;
    float ribs=sin(weave*3.75)*.018*(1.-smoothstep(.38,1.85,fwidth(weave)));
    c+=ribs+.018*graininess+.048*rim+.115*satin*(.92+.3*N.y);
    if(abs(surface-3.)<.5)c*=.54;
   }else if(surface>11.5){
    c+=.22*satin;
   }else{
    float barb=sin(.97*p.y-.67*abs(p.z+19.))*(1.-smoothstep(.5,2.1,fwidth(p.y)));
    c=tone*max(.78,diff)+.055*graininess+.082*rim+.03*barb;
   }
   gl_FragColor=vec4(c,1.);
  }`
 })
}
// Analytic studio reflections follow the view in both renderers. Pattern
// coordinates are anchored to the last so the stitching never slides in motion.
function spragueFinish(){
 return new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`
   attribute float finish;
   varying float surface;
   varying vec3 localP, eye, norm;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;
    norm=normalMatrix*normal;
    localP=position*1000.+vec3(0.,132.,130.);
    surface=finish;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying float surface;
   varying vec3 localP, eye, norm;
   float band(float v,float mid,float width,float feather){
    return 1.-smoothstep(width,width+feather,abs(v-mid));
   }
   float noiseAt(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   vec3 velvet(vec2 p,float light,float rim){
    // Point-up, offset hexagonal rows. Fade stitches below the pixel footprint.
    vec2 cell=vec2(1.,1.732051);
    vec2 a=mod(p+.5*cell,cell)-.5*cell,b=mod(p,cell)-.5*cell;
    vec2 v=dot(a,a)<dot(b,b)?a:b;
    vec2 d=abs(v);
    float side=dot(d,vec2(.5,.8660254));
    float edge=.5-max(d.x,side);
    float along=d.x>side?d.y:dot(d,vec2(.8660254,-.5));
    float aa=max(.004,.65*max(fwidth(p.x),fwidth(p.y)));
    float resolved=1.-smoothstep(.115,.30,aa);
    float seam=band(edge,0.,.012,aa+.021);
    float dash=band(fract(along*8.66025),.5,.255,.098);
    float fibre=noiseAt(floor(p*65.))-.5;
    float roll=smoothstep(.0,.17,edge);
    float nap=.5+.5*sin(3.9*p.y-1.8*p.x+fibre*.2);
    float lip=(1.-roll)*(.65+.43*nap-.48*v.x-.27*v.y);
    vec3 grape=vec3(.207,.039,.243)+vec3(.135,.021,.143)*light;
    vec3 col=grape*(.83+.22*nap-.35*v.y-.16*v.x)+.087*fibre;
    col+=vec3(.36,.139,.29)*lip+.035*nap;
    col+=vec3(.11,.031,.11)*pow(rim,1.4);
    col*=1.-.59*seam;
    col+=vec3(.84,.51,.39)*dash*band(edge,0.,.008,.007+aa*.45);
    return mix(grape*1.21,col,resolved);
   }
   void main(){
    vec3 N=normalize(norm)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(eye),R=reflect(-V,N);
    float fres=1.-clamp(dot(N,V),0.,1.);
    float key=clamp(dot(N,normalize(vec3(-.44,.77,.51))),0.,1.);
    float light=.27+.44*key+.29*max(N.y,0.);
    vec3 p=localP;
    float strip=band(R.y+.115*R.x,.365,.142,.119);
    float window=band(R.x-.14*R.y,-.63,.105,.135)*smoothstep(-.47,.19,R.y);
    float edge=band(R.x+.14*R.y,.68,.04,.095)*smoothstep(-.65,.4,R.y);
    float ground=band(R.y,-.28,.027,.065);
    vec3 c;
    if(surface<.5||abs(surface-10.)<.5){
     float socket=1.-.44*smoothstep(87.,135.,p.y)*(1.-smoothstep(155.,231.,p.z));
     float arc=.28+.65*smoothstep(34.,88.,p.y);
     float reflection=strip*(.45+.31*smoothstep(.22,.87,abs(R.x)))+.27*window+.25*edge+.11*ground;
     reflection+=.17*band(R.y,-.51,.18,.25)+.09*band(R.y,.54,.17,.16);
     c=vec3(.061,.026,.077)+vec3(.215,.059,.236)*light;
     c+=vec3(.07,.029,.082)*max(0.,R.y)+vec3(.13,.076,.151)*fres;
     c+=vec3(.68,.60,.74)*reflection*arc;
     float tongue=band(p.x,0.,49.,22.)*band(p.z,290.,91.,24.);
     c*=socket*(surface>9.5?.88:1.-.22*tongue);
    }else if(surface<1.5){
     c=velvet((p.xz-vec2(0.,181.))/30.,light,fres);
     c*=1.-.52*band(p.z,266.,3.,15.)*band(p.x,0.,60.,10.);
     c*=1.-.4*(1.-smoothstep(174.,226.,p.z));
    }else if(surface<2.5){
     float spec=clamp(.85*strip+window+edge+.58*ground,0.,1.);
     c=mix(vec3(.24,.11,.046),vec3(1.,.81,.46),smoothstep(-.32,.23,R.y));
     c+=vec3(.54,.45,.28)*band(R.y,-.62,.23,.15);
     c=mix(c,vec3(1.,.982,.82),max(spec,.84*smoothstep(.66,.94,R.y)));
     c*=1.-.48*band(R.y,-.115,.049,.092);
    }else if(surface<3.5){
     c=vec3(.031,.025,.039)+.099*light+.11*strip+.066*fres;
    }else if(surface<4.5){
     c=vec3(.061,.052,.065)+.087*light;
     float cushion=1.-smoothstep(42.,53.,abs(p.x));
     c+=cushion*(.05+.026*noiseAt(floor(p.xz*3.)));
     c-=.065*band(abs(p.x),43.,.63,1.1)*step(.34,fract(p.z*.2));
    }else if(surface<5.5){
     c=vec3(.19,.03,.22)+vec3(.24,.059,.21)*light+.16*strip;
    }else if(surface<6.5){
     c=vec3(.8,.47,.36)*light;
    }else if(surface<7.5){
     c=vec3(.09,.071,.091)*(.66+light)+.024*sin(p.y*3.)+.052*strip;
    }else if(surface<8.5){
     c=vec3(.088,.083,.095)+.009*noiseAt(floor(p.xz*2.));
     float tread=sin((p.x+p.z)*2.1)*sin((p.x-p.z)*2.1);
     c+=.034*tread*smoothstep(153.,202.,p.z)*(1.-smoothstep(359.,398.,p.z));
    }else if(surface<9.5){
     c=vec3(.086,.014,.094)+.042*light;
    }else{
     c=vec3(.29,.095,.26)*(.74+light)+.058*strip;
    }
    gl_FragColor=vec4(c,1.);
   }`
 })
}
function wardrobeFor(a,add){
 const skip=new Set(),fit=a.tailoring
 if(!fit||!ensemble.parts.has(clothID+12))return skip
 const {o,col,kit,brim,coat,stripe}=fit
 const {head,hats,limbs,jacketFit,body}=a
 const gala=o.outfit===21||o.outfit===10
 const goldLook=a.welcome==='gold'
 const ink=new T.Color('#161b2b'),ivory=new T.Color('#fff7e8')
 const tone=new T.Color(goldLook?'#ffb619':col)
 const fabric=[tone,ink,ivory,ink,ivory,tone.clone().multiplyScalar(.57)]
 if(gala){
  fabric[1]=new T.Color(goldLook?'#753612':'#15102f')
  fabric[2]=new T.Color('#ffdc80')
 }
 for(const h of hats)skip.add(h)
 skip.add(brim)
 const hat=o.hat
 if(hat>=11){if(!a.headwear?.pieces.length)add(10,head,head,formal[hat-11])}
 else if(hat>=7){if(!a.headwear?.pieces.length)add(1,head,head,felt[hat-7])}
 else if(hat!==1||gala){
  const bucket=hat===2||hat===5||(gala&&hat===1)
  const c=hats[0].material.color
  add(bucket?3:2,head,head,[c,ink,a.welcome==='cap'?new T.Color('#f4caff'):ivory,ink,ivory,c.clone().multiplyScalar(.57)])
 }
 // Older cached wardrobes use the existing neutral garment until refreshed.
 const basic=o.outfit===22
 const tee=basic&&[13,14,15].every(id=>ensemble.parts.has(clothID+id))
 const sandals=o.shoes===8&&!goldLook&&ensemble.parts.has(clothID+16)
 const cotton=basic?[tone,ivory,new T.Color('#f6f5f1'),a.face.material.color,ivory,tone]:fabric
 const shoe=new T.Color(goldLook?'#ffe87e':['#fff6ef','#242234','#ff437f','#39dfce',goods[3][4],goods[4][4],'#17171c','#592382','#262b37'][o.shoes])
 const kicks=[shoe,ink,ivory,ink,shoe.clone().lerp(ivory,.32),shoe.clone().multiplyScalar(.52)]
 if(a.welcome==='neon'){kicks[0]=ink;kicks[1]=shoe;kicks[4]=new T.Color('#33fff2')}
 const jacket=o.outfit!==14
 if(jacket){
  for(const m of jacketFit.children)if(m.isMesh&&!a.jewels.includes(m))skip.add(m)
  for(const parent of [coat,stripe])for(const m of parent.children)skip.add(m)
  add(tee?13:6,jacketFit,body,cotton)
  if(gala)add(9,jacketFit,body,fabric)
 }
 const sleeves=kit?[new T.Color(kit.sleeve),...fabric.slice(1)]:cotton
 const rubber=sandals?[...dyesFor('1d2738 646c78 26354b'),a.face.material.color]:null
 for(const {foot,arm,low,leg,shin,i} of limbs){
  if(o.bottom){
   // The tailored mesh includes the calf and any pockets.
   skip.add(shin.children[0])
   for(const m of leg.children)if(m.isMesh)skip.add(m)
  }
  for(const m of foot.children)if(m.isMesh)skip.add(m)
  if(sandals)add(16,foot,foot,rubber,i<0)
  else if(o.shoes===7&&!goldLook){if(!a.footwear?.pieces.length)add(12,foot,foot,loaferLeather)}
  else if(o.shoes===6&&!goldLook){if(!a.footwear?.pieces.length)add(11,foot,foot,oxfordLeather)}
  else add(4,foot,foot,kicks)
  if(o.shoes===5&&jacket)add(5,foot,foot,kicks)
  if(jacket){
   for(const m of arm.children)if(m.isMesh)skip.add(m)
   skip.add(low.children[0]);skip.add(low.children[1])
   add(tee?14:7,arm,arm,sleeves);add(tee?15:8,low,low,sleeves)
  }
 }
 return skip
}
// Keep the Blender waist and its spine weights. Extend each leg down to the
// shoe in the same skin so seams and trim bend with the knee in every clip.
const bottomCuts=new WeakMap()
const bottomColors=[null,
 dyesFor('4277ac 204568 669ac7 f7c175 e0af65'),  // washed denim and thread
 dyesFor('cf3548 781832 942142 fff8e5 ffc854'),  // varsity piping
 dyesFor('728048 41492c 97a661 202b21 e2ca86'),  // twill, flaps and snaps
 dyesFor('8051d3 362262 6333b3 f1ecff 9affec'),  // side stripes
 dyesFor('305685 29496d 345d8f 264776 2a4b78')   // starter denim
]
function tailoredLeg(raw,style){
 if(!bottomCuts.has(raw))bottomCuts.set(raw,[])
 const cache=bottomCuts.get(raw)
 if(cache[style])return cache[style]
 const side=raw.hip===5?-1:1,steps=32,join=10,top=steps*(join+1)
 const p=Array.from(raw.p.subarray(0,top*3)),idx=Array.from(raw.idx.subarray(0,join*steps*6))
 const dye=Array(top).fill(0),w=Array.from(raw.w.subarray(0,top)),second=Array(top).fill(1)
 const axis=side*p[3*join*steps],width=side*p[3*(join*steps+8)]-axis
 const fit=T.MathUtils.clamp(width/.132,.9,1.1)
 // Y, width and depth in thousandths of a world unit, palette index, forward offset.
 // Rings shared at the knee blend from thigh to shin over its full bend.
 const shorts=style===2,cargo=style===3,track=style===4,plain=style===5
 const shape=shorts?[
  [930,135,144],[866,137,142],[839,139,141],[837,139,141,3],[823,139,141,3],
  [821,139,141,1],[809,139,141,1],[806,138,140,3],[800,138,140,3],
  [799,100,102,1],[798,99,101,5],[748,91,96,5],[695,88,94,5,4],[651,85,88,5],
  [552,91,98,5,-12],[483,83,87,5,-10],[378,64,69,5,-4],
  [377,69,74,3,-4],[350,70,75,3,-4],[348,70,75,0,-4],[337,70,75,0,-4],
  [335,70,75,3,-4],[326,70,75,3,-4],[324,70,75,0,-4],[314,70,75,0,-4],
  [312,70,75,3,-4],[207,65,68,3],[140,64,68,3]
 ]:plain?[
  [926,127,136],[883,125,132],[817,119,125],[741,113,119,0,3],[699,111,117,0,7],
  [680,109,113,0,8],[656,112,114,0,3],[621,107,113,0,-3],[555,109,113,0,-10],
  [427,97,101,0,-7],[318,92,95,0,-3],[257,92,92],[228,94,93],[190,89,90],
  [169,89,88,1],[166,88,87,1],[166,57,60,1]
 ]:[
  [926,127,136],[883,125,132],[817,121,128],[769,118,124],[735,117,121,0,4],
  [699,113,118,0,7],[680,109,113,0,8],[655,116,117,0,3],[627,110,115,0,-3],
  [549,110,117,0,-10],[424,93,99,0,-7],[366,88,91],[331,93,96],[302,86,89],
  [274,95,98],[246,89,92],[231,94,95],[218,90,91,1],[214,89,90,2],
  [184,89,90,2],[181,81,82,1],[148,77,79,1]
 ]
 function quad(a,b,c,d){
  if(side===1)idx.push(a,c,b,b,c,d)
  else idx.push(a,b,c,b,d,c)
 }
 for(const [y,rx,rz,tint=0,z=0] of shape){
  const first=dye.length,bulk=shorts?1:cargo?1.096:track&&y>=246?1.036:1
  const knee=Math.round(255*T.MathUtils.smoothstep(y,583,777))
  for(let n=0;n<steps;n++){
   const a=n*Math.PI/16,s=Math.sin(a),c=Math.cos(a)
   const fold=shorts?1:1+.019*Math.cos(7*a+y*.04)+.011*Math.sin(13*a-y*.06)
   const x=s*rx*fit*bulk*fold/1000
   p.push(side*(axis+Math.max(.002-axis,x)),y/1000,(z+c*rz*bulk*fold)/1000)
   dye.push(tint);w.push(knee);second.push(raw.hip+1)
   const i=first+n,j=first+(n+1)%steps
   quad(i-steps,j-steps,i,j)
  }
 }
 // Anchor panels to the actual rings instead of floating rigid accessories.
 // Ribbons use the same skin influences as the cloth directly beneath them.
 function panel(rows,cols,offset,depth=0){
  for(let j=0;j<rows.length;j++){
   const [row,tint,height,shift=0]=rows[j],base=dye.length
   for(let k=0;k<cols.length;k++){
    const u=cols[k]+shift,v=row*steps+Math.floor(u),f=u%1
    const lift=(height+offset(k,j))/1000
    for(let d=0;d<3;d++){
     const a=v*3+d
     const normal=depth?(d===2?depth:0):(d===0?side:0)
     p.push(p[a]+(p[a+3]-p[a])*f+normal*lift)
    }
    dye.push(tint);w.push(w[v]);second.push(second[v])
    if(j&&k)quad(base+k-cols.length-1,base+k-cols.length,base+k-1,base+k)
   }
  }
 }
 function piping(lo,hi,tint,from,to,lift=2){
  const rows=[]
  for(let j=from;j<=to;j++)rows.push([j,tint,lift])
  panel(rows,[lo,hi],()=>0)
 }
 if(shorts||track){
  const end=shorts?13:27
  piping(6.3,7.25,3,0,end,3)
  piping(7.65,8.2,4,0,end,3)
 }else if(cargo){
  // Box pleat and padded flap. Two rivets hold the top fold.
  const cols=[4.6,4.9,5.9,7.5,8,8.5,10.1,11.1,11.4]
  panel([[10,1,-2],[11,2,17],[12,0,18],[13,0,19],[14,0,18],[15,1,-2]],cols,
   k=>k===0||k===8?-22:k===4?-9:0)
  panel([[9,1,-2],[10,2,20],[11,2,29],[12,2,30],[12,1,7]],cols,k=>k===0||k===8?-32:0)
  for(const col of [5.7,9.9])piping(col,col+.68,4,11,12,33)
 }else if(plain){
  piping(7.65,8,1,0,24)
 }else{
  piping(7.3,7.95,1,0,28)
  for(let j=4;j<27;j+=2)piping(7.47,7.72,3,j,j+1,3)
  // Slant pockets at the front and stitched patch pockets at the back.
  const opening=[[2,1,3,1.3],[3,1,3,2.4],[4,1,3,3.3],[5,1,3,4.1],[6,1,3,4.7],[7,1,3,5.1],[8,1,3,5.5]]
  panel(opening,[0,.38],()=>0,1)
  panel(opening.map(([r,,h,u])=>[r,4,h+1,u]),[0,.1],()=>0,1)
  const pocket=[[4,1,2],[5,2,6],[6,0,7],[7,0,7],[8,0,6],[9,0,5],[10,1,-1]]
  panel(pocket,[12.1,12.4,13,14,15,16,16.4,16.7],k=>k===0||k===7?-9:0,-1)
  for(const u of [12.55,16])panel(pocket.slice(1,6).map(([r,,h])=>[r,4,h+1]),[u,u+.1],()=>0,-1)
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(p,3))
 mesh.setIndex(idx)
 mesh.computeVertexNormals()
 // Retain the continuous normals at the shared pelvis seam.
 mesh.attributes.normal.array.set(raw.normal.subarray(0,join*steps*3))
 return cache[style]={hip:raw.hip,n:dye.length,p:mesh.attributes.position.array,
  normal:mesh.attributes.normal.array,idx:mesh.index.array,dye:Uint8Array.from(dye),
  w:Uint8Array.from(w),second:Uint8Array.from(second)}
}
function skinJoints(a){
 const nodes=jointsOf(a)
 for(const limb of a.limbs)if(limb.wrist)nodes.push(limb.wrist)
 return nodes
}
function bindEnsemble(a){
 const nodes=skinJoints(a),root=nodes[0],base=a.base,wasVisible=base.visible
 const old=a.rig,pose=nodes.map(n=>[n.position.clone(),n.quaternion.clone()])
 const parts=[],source=[],indices=[[],[],[],[]]
 let total=0,cloth=null
 try{
  base.visible=true;resetMove(a)
  a.fitting=true
  base.updateMatrixWorld(true)
  const inverse=new T.Matrix4().copy(base.matrixWorld).invert()
  const binds=nodes.map(n=>inverse.clone().multiply(n.matrixWorld).invert())
  const rest=nodes.map(n=>n.position.clone())
  fitWearables(a)
  const bottom=a.tailoring?.o.bottom
  const legDyes=bottom?[...bottomColors[bottom],a.face.material.color]:null
  const skip=wardrobeFor(a,(id,m,node,palette,mirror=false)=>{
   const raw=ensemble.parts.get(clothID+id)
   const part=(id===6||id===9||id===13)?fittedPart(raw,a.tailoring.o):raw
   const local=inverse.clone().multiply(m.matrixWorld)
   if(mirror){
    // One asymmetric flip-flop becomes a pair with the big toes inside.
    local.scale(new V(-1,1,1))
    for(let j=0;j<part.idx.length;j+=3)indices[0].push(total+part.idx[j],total+part.idx[j+2],total+part.idx[j+1])
   }else for(const k of part.idx){
    const leather=id===11||(id===12&&(part.dye[k]===0||part.dye[k]===2))
    indices[leather?3:0].push(total+k)
   }
   parts.push({m,part,joint:nodes.indexOf(node),local,palette})
   total+=part.n
  })
  root.traverse(m=>{
   if(!m.isMesh)return
   let p=m,visible=true
   while(p!==root){
    if(p===phones||p===cup||p.userData.accessory)return
    visible=visible&&p.visible;p=p.parent
   }
   source.push(m)
   if(!visible||skip.has(m))return
   p=m.parent
   while(!nodes.includes(p))p=p.parent
   const g=m.geometry,raw=g.userData.hairPart??ensemble.parts.get(g.userData.faceKey??partKey(g))
   if(!raw)throw Error('Unmapped clothing part '+partKey(g))
   const tailored=raw.hip&&bottom
   const portrait=m===a.face?a.tailoring?.o:null
   const part=tailored?tailoredLeg(raw,bottom):portrait?.face?contourFace(raw,portrait.face,portrait.look):raw
   const mat=m.material,slot=part.hip&&mat.map&&!tailored?2:mat.isMeshBasicMaterial?1:0
   if(slot===2)cloth=mat
   const list=indices[slot]
   for(const k of part.idx)list.push(total+k)
   parts.push({m,part,joint:nodes.indexOf(p),local:inverse.clone().multiply(m.matrixWorld),palette:tailored?legDyes:null})
   total+=part.n
  })
  const geo=new T.BufferGeometry()
  function attribute(key,ArrayType,k,normalized=false){
   const array=new ArrayType(total*k)
   geo.setAttribute(key,new T.BufferAttribute(array,k,normalized));return array
  }
  const xyz=attribute('position',Float32Array,3),normal=attribute('normal',Int8Array,3,true)
  const color=attribute('color',Float32Array,3),uv=cloth&&attribute('uv',Float32Array,2)
  const bone=attribute('skinIndex',Uint8Array,4),weights=attribute('skinWeight',Uint8Array,4,true)
  const vec=new V(),nm=new T.Matrix3()
  let v=0
  for(const {m,part,joint,local,palette} of parts){
   const attrs=m.geometry?.attributes,baseColor=m.material?.color
   nm.getNormalMatrix(local)
   for(let j=0;j<part.n;j++,v++){
    const k=part.dye[j]
    vec.fromArray(part.p,j*3).applyMatrix4(local).toArray(xyz,v*3)
    vec.fromArray(part.normal,j*3).applyNormalMatrix(nm).multiplyScalar(127).toArray(normal,v*3)
    ;(palette?palette[k]:baseColor).toArray(color,3*v)
    if(attrs?.color&&m.material.vertexColors)for(let n=0;n<3;n++)color[3*v+n]*=attrs.color.array[k*3+n]
    if(uv&&part.hip){uv[v*2]=attrs.uv.getX(k);uv[v*2+1]=.5}
    bone[v*4]=part.hip||joint;weights[v*4]=part.w[j]
    if(part.hip){bone[v*4+1]=part.second?.[j]??1;weights[v*4+1]=255-part.w[j]}
   }
  }
  geo.setIndex(indices.flat())
  let start=0
  indices.forEach((list,i)=>{if(list.length)geo.addGroup(start,list.length,i);start+=list.length})
  const mesh=new T.SkinnedMesh(geo,[wardrobeMaterial,pipingMaterial,cloth,leatherMaterial])
  mesh.boundingSphere=new T.Sphere(new V(0,1.23,0),2.25)
  mesh.bind(new T.Skeleton(nodes,binds),new T.Matrix4())
  base.add(mesh)
  for(const m of source)m.layers.disable(0)
  a.rig={nodes,mesh,rest}
 }catch(error){
  clearWearable(a,'headwear')
  clearWearable(a,'footwear')
  console.warn('Using fallback wardrobe',error)
  root.traverse(m=>{if(m.isMesh)m.layers.enable(0)})
  a.rig=null
 }finally{
  if(old){base.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.skeleton.dispose()}
  for(let i=0;i<nodes.length;i++){nodes[i].position.copy(pose[i][0]);nodes[i].quaternion.copy(pose[i][1])}
  base.visible=wasVisible;a.fitting=false
 }
}
const clipRotation=new T.Quaternion(),nextRotation=new T.Quaternion(),offset=new V()
function playAction(actor,id,t,mix=1){
 playClip(actor.rig,ensemble.actions[id],t,mix)
}
function playClip({nodes,rest},{frames,size,beats,wrists},t,mix=1){
 const at=((t%beats+beats)%beats)*size/beats,frame=Math.floor(at)%size,f=at-Math.floor(at)
 let j=frame*91,k=((frame+1)%size)*91
 for(let i=0;i<13;i++,j+=7,k+=7){
  const bone=nodes[i]
  offset.set(frames[j]+(frames[k]-frames[j])*f,frames[j+1]+(frames[k+1]-frames[j+1])*f,frames[j+2]+(frames[k+2]-frames[j+2])*f).add(rest[i])
  clipRotation.fromArray(frames,j+3).slerp(nextRotation.fromArray(frames,k+3),f).normalize()
  if(mix===1){bone.position.copy(offset);bone.quaternion.copy(clipRotation)}
  else{bone.position.lerp(offset,mix);bone.quaternion.slerp(clipRotation,mix)}
 }
 if(wrists&&nodes.length>=15){
  for(let hand=0;hand<2;hand++){
   const q=nodes[13+hand].quaternion
   clipRotation.fromArray(wrists,frame*8+hand*4)
    .slerp(nextRotation.fromArray(wrists,((frame+1)%size)*8+hand*4),f).normalize()
   if(mix===1)q.copy(clipRotation)
   else q.slerp(clipRotation,mix)
  }
 }
}
async function loadEnsemble(){
 return decodeEnsemble(await danceData('ensemble.bin'))
}
async function danceData(file){
 const response=await fetch((guest?'/groove/guest/':'/groove/')+file,{signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Could not load dance')
 const bytes=await response.arrayBuffer()
 // Also accept compressed bytes on simple static preview servers.
 const data=new Uint8Array(bytes)[0]===31?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes
 return data
}
const ensembleReady=loadEnsemble().catch(error=>{console.warn('Using fallback dancers',error);return null})

function dancer(x,z,c,skin,hair,articulated=false){
 const base=group(s,x,0,z),person=group(base),body=group(person,0,1.15),limbs=[]
 body.scale.y=.95
 const shade=new T.Mesh(new T.PlaneGeometry(1.65,1.08),new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false}))
 shade.rotation.x=-pi/2;shade.position.y=.037;base.add(shade)
 const ink='#171924',denim='#242939',rubber='#c2bec0',thread='#eee7dd'
 const jacketFit=group(body),head=group(body,0,.934,.05)
 const seam=(p,col,r,pts)=>shape(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new V(...v))),12,r,5,false),col,0,0,0,1,1,1)
 tailor(jacketFit,c,[[.001,.244,.165],[.015,.246,.165],[.045,.267,.176],[.084,.254,.159],[.115,.263,.169],[.26,.238,.149],[.425,.265,.176,.008],[.51,.285,.168,.006],[.591,.289,.138],[.642,.241,.114],[.703,.119,.106],[.712,0,0]],.013)
 const hemRing=tailor(jacketFit,ink,[[-.056,.239,.164],[.004,.249,.168]])
 tailor(jacketFit,thread,[[-.028,.246,.169],[-.02,.247,.169]])
 const neck=tailor(body,skin,[[.6,.101,.093],[.766,.078,.08],[.84,.082,.079,.031]])
 tailor(jacketFit,ink,[[.633,.155,.135],[.717,.127,.121],[.725,.09,.09]])
 seam(jacketFit,ink,.009,[[0,-.05,.165],[0,.053,.181],[0,.26,.166],[0,.446,.197],[0,.608,.154],[0,.713,.12]])
 B(jacketFit,rubber,0,.599,.165,.017,.061,.014)
 for(const i of [-1,1]){
 seam(jacketFit,thread,.003,[[i*.227,.631,.076],[i*.186,.541,.136],[i*.205,.421,.125]])
 seam(jacketFit,ink,.006,[[i*.113,.681,-.076],[i*.21,.594,-.111],[i*.227,.523,-.136]])
 }
 B(jacketFit,ink,-.13,.47,.171,.09,.035,.007).rotation.y=-.28
 B(jacketFit,thread,-.13,.47,.176,.061,.008,.008).rotation.y=-.28
 S(jacketFit,c,0,.548,-.141,.453,.236,.197)
 // Jaw, cheeks, temples, hairline
 const face=tailor(head,skin,[[-.174,0,0,.08],[-.166,.047,.054,.08],[-.139,.081,.102,.041],[-.097,.113,.137,.017],[-.039,.13,.154,.002],[.008,.128,.156],[.042,.13,.161],[.094,.125,.152],[.138,.104,.127],[.17,.063,.08],[.185,0,0]])
 const scalp=tailor(head,hair,[[.056,.131,.151,-.017],[.093,.138,.164,-.009],[.14,.12,.153,-.007],[.186,.078,.101],[.2,0,0]],.014)
 S(head,hair,0,.022,-.099,.239,.266,.152)
 const nose=tailor(head,skin,[[-.066,0,0,.151],[-.058,.026,.02,.157],[-.045,.022,.026,.161],[.022,.013,.012,.152],[.034,0,0,.148]])
 // Build cheek planes and shallow eye sockets into the head.
 face.geometry=face.geometry.clone()
 const vertices=face.geometry.attributes.position
 for(let n=0;n<vertices.count;n++){
 const x=Math.abs(vertices.getX(n)),y=vertices.getY(n),z=vertices.getZ(n)
 if(z<.04)continue
 const influence=(cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2+((y-cy)/wy)**2))
 vertices.setZ(n,z+.009*influence(.082,-.046,.046,.031)-.008*influence(.056,.004,.038,.026)+.008*influence(.061,.044,.055,.023))
 }
 face.geometry.computeVertexNormals()
 const detail=group(head),waist=group(jacketFit)
 detail.visible=waist.visible=false
 const eyes=[],earrings=[],mouth=group(head),lipTint=group(detail)
 S(lipTint,'#a14355',0,-.102,.153,.069,.015,.011)
 for(const i of [-1,1]){
 const liner=group(detail)
 eyes.push({i,liner,eye:group(head)})
 seam(liner,hair,.0065,[[i*.024,.027,.159],[i*.06,.039,.144],[i*.089,.027,.118]])
 seam(liner,ink,.004,[[i*.024,-.005,.155],[i*.052,.007,.151],[i*.079,.002,.131],[i*.092,.01,.118]])
 S(liner,thread,i*.049,-.002,.154,.006,.006,.005,true)
 earrings.push(shape(detail,new T.TorusGeometry(.039,.005,7,24),'#ffd57e',i*.15,-.099,.034,1,1.21,1,true),
 S(detail,'#ffdb85',i*.147,-.056,.032,.016,.017,.018,true))
 }
 tailor(waist,ink,[[.167,.216,.172],[.198,.205,.17],[.224,.198,.163]])
 tailor(waist,thread,[[.187,.213,.173],[.194,.21,.172]])
 const brows=[],lips=seam(mouth,'#633535',.005,[[-.045,-.092,.145],[0,-.098,.154],[.045,-.091,.145]])
 lips.material=lips.material.clone()
 S(mouth,'#8b5047',0,-.101,.153,.065,.01,.008)
 seam(mouth,'#562d32',.0025,[[-.041,-.093,.148],[0,-.096,.16],[.041,-.093,.148]])
 const hats=[C(head,c,0,.103,-.003,.31,.107,.371),S(head,c,0,.157,-.003,.309,.146,.37),S(head,c,0,.06,.186,.301,.024,.218)]
 hats[2].rotation.x=.1
 const jewels=[C(jacketFit,gold,0,.418,.2,.054,.013,.054,true)]
 jewels[0].rotation.x=pi/2
 for(const features of eyes){
 const {i,eye}=features
 S(head,skin,i*.128,-.028,-.005,.046,.093,.057)
 S(eye,thread,i*.053,-.006,.143,.061,.025,.014).rotation.y=i*.29
 features.iris=S(eye,'#392335',i*.052,-.006,.15,.023,.024,.011)
 S(eye,'#151323',i*.052,-.006,.155,.013,.016,.006)
 S(eye,'#fffbed',i*.052-.004,-.001,.16,.006,.006,.004,true)
 brows.push(seam(eye,hair,.009,[[i*.019,.024,.166],[i*.064,.04,.153],[i*.094,.026,.115]]))
 seam(eye,ink,.003,[[i*.028,-.004,.153],[i*.054,.004,.149],[i*.08,-.003,.125]])
 jewels.push(seam(jacketFit,gold,.005,[[i*.116,.705,.073],[i*.085,.565,.16],[0,.434,.201]]))
 seam(jacketFit,ink,.008,[[i*.12,.085,.161],[i*.166,.15,.135],[i*.201,.216,.104]])
 const arm=group(body,i*.278,.58),low=group(arm,0,-.387),leg=group(person,i*.123,1.15),shin=group(leg,0,-.55)
 tailor(arm,c,[[-.418,.08,.083],[-.364,.098,.099],[-.33,.089,.099],[-.255,.095,.107],[-.093,.111,.12],[.006,.106,.109],[.061,.074,.078],[.079,0,0]],.024)
 C(arm,ink,0,-.142,0,.217,.032,.238)
 C(arm,thread,0,-.168,0,.214,.012,.236)
 tailor(low,c,[[-.333,.064,.065],[-.278,.079,.083],[-.255,.074,.075],[-.214,.083,.086],[-.086,.096,.096],[-.036,.093,.094],[.018,.091,.092],[.064,0,0]],.021)
 C(low,ink,0,-.327,0,.134,.062,.135)
 const palm=tailor(low,skin,[[-.567,0,0,.003],[-.55,.028,.04],[-.493,.042,.067],[-.413,.047,.065],[-.366,.039,.046],[-.34,.046,.041]])
 const thumb=S(low,skin,-i*.027,-.435,.06,.046,.1,.052)
 thumb.rotation.x=-.45
 // Dancers who can equip a two-hand move need wrist joints. Keep the bind
 // positions and the original 13 joint indices used by other moves intact.
 let wrist=null
 if(articulated){
  wrist=group(low,0,-.345)
  for(const m of [palm,thumb]){wrist.add(m);m.position.y+=.345}
 }
 tailor(leg,denim,[[-.557,.097,.101],[-.508,.109,.108],[-.39,.115,.124],[-.235,.127,.143]],.009).name="trouser"
 B(leg,'#333a4a',i*.126,-.245,.004,.022,.169,.175)
 B(leg,ink,i*.138,-.183,.004,.019,.042,.184)
 tailor(shin,denim,[[-.49,.082,.088],[-.43,.085,.086],[-.403,.105,.099],[-.375,.088,.089],[-.337,.106,.102],[-.3,.094,.095],[-.134,.113,.116,-.012],[-.08,.111,.11],[-.03,.105,.113],[.014,.112,.116],[.073,0,0]],.031)
 shin.children[0].scale.y=1.07843
 const foot=group(shin,0,-.55)
 tailor(foot,'#fff6ef',[[-.095,.093,.186,.073],[-.069,.099,.193,.072],[-.026,.096,.18,.064],[.012,.085,.137,.028],[.045,.083,.109,.004],[.068,.078,.091],[.07,0,0]])
 tailor(foot,rubber,[[-.13,0,0],[-.126,.09,.181,.072],[-.104,.101,.198,.072],[-.076,.101,.196,.072]])
 S(foot,c,i*.088,-.043,.044,.022,.049,.193).rotation.x=.24
 for(let n=0;n<4;n++)B(foot,thread,0,.046-n*.016,.088+n*.024,.107,.009,.012)
 limbs.push({arm,leg,shin,low,i,foot,wrist})
 }
 // A separate rehearsal outfit fitted to the existing skeleton.
 const retro=group(jacketFit),coral='#f22b78',plum='#744095'
 const jersey=tailor(retro,coral,[[.15,.211,.146],[.247,.185,.139],[.326,.193,.145],[.45,.228,.174,.009],[.517,.239,.158],[.598,.232,.124],[.643,.187,.113],[.67,.118,.089],[.673,0,0]])
 // Scoop neckline, with narrow fabric straps over both shoulders.
 const torso=tailor(retro,skin,[[.445,.205,.146],[.518,.207,.141],[.575,.224,.135],[.633,.236,.116],[.678,.156,.097],[.7,.092,.085],[.703,0,0]])
 jersey.geometry=jersey.geometry.clone()
 const seamPos=jersey.geometry.attributes.position
 for(let k=0;k<=32;k++){
 const angle=k*pi/16,dx=Math.sin(angle),dz=Math.cos(angle)
 const rise=.074*dx*dx
 seamPos.setXYZ(4*33+k,dx*.222,.485+rise,dz*.169+.006)
 }
 jersey.geometry.setDrawRange(0,4*32*6)
 for(const side of [-1,1]){
 const strap=seam(retro,coral,.038,[[side*.145,.496,.134],[side*.159,.562,.114],[side*.167,.642,.087],[side*.166,.676,.003],[side*.162,.635,-.081],[side*.151,.55,-.118],[side*.134,.483,-.135]])
 }
  tailor(retro,'#fff6ee',[[.134,.223,.157],[.18,.215,.155],[.218,.202,.148]])
 B(retro,'#eee2d3',0,.174,.158,.094,.082,.017)
 B(retro,'#fffdf6',0,.174,.17,.069,.056,.009,true)
 const headband=group(head)
 C(headband,coral,0,.078,0,.354,.069,.402)
 const hoops=detail.children.filter(m=>m.geometry?.type==='TorusGeometry')
 hoops.forEach(m=>{m.material=m.material.clone()})
  const danceParts=[]
 for(const {arm,low,leg,shin,i} of limbs){
 const sleeve=group(arm),fore=group(low),calf=group(shin),thigh=group(leg)
 danceParts.push({arm,low,leg,shin,sleeve,fore,calf,thigh})
 tailor(sleeve,skin,[[-.411,.071,.066],[-.352,.078,.072],[-.218,.087,.092],[-.123,.103,.096],[0,.109,.11],[.06,.078,.074],[.078,0,0]])
 tailor(fore,skin,[[-.376,.045,.047],[-.241,.059,.058],[-.106,.08,.076],[-.03,.082,.079],[.017,.076,.068],[.048,0,0]])
 C(fore,coral,0,-.295,0,.143,.078,.146)

 tailor(thigh,plum,[[-.54,.079,.079],[-.48,.089,.09],[-.37,.104,.113],[-.19,.127,.139]]).name="danceTights"
 const satin=tailor(calf,plum,[[-.51,.055,.055],[-.32,.067,.072],[-.154,.096,.098,-.012],[-.067,.089,.093],[-.005,.088,.088],[.046,0,0]])
 const rows=[]
 for(let j=0;j<=22;j++){
 const radius=.112+.017*Math.sin(j*1.48)+.007*Math.cos(j*.7)
 rows.push([-.413+j*.012,radius,radius+.007,-.008])
 }
 tailor(calf,coral,rows,.021)
 C(calf,coral,0,-.15,-.009,.241,.063,.251)
 satin.material=satin.material.clone();satin.material.roughness=.5
 calf.scale.y=1.07843
 const boot=group(shin.children[1])
 danceParts[danceParts.length-1].boot=boot
 tailor(boot,'#fff6ef',[[.002,.091,.13,.025],[.091,.093,.097],[.134,.095,.099],[.147,.081,.088]])
 C(boot,'#fff6ef',0,.122,0,.204,.041,.219)
 for(let j=0;j<3;j++)B(boot,'#eee9dd',0,.055+j*.022,.126-j*.013,.119,.012,.018)
 }
 function retroFit(on,o){
 retro.visible=on
 for(const {boot} of danceParts)boot.visible=on&&o.shoes<6&&!o.bottom
 for(const h of hoops){h.material.color.set(on?coral:'#ffd57e');h.scale.set(on?1.15:1,on?1.38:1.21,1);h.position.z=on?.182:.034;h.position.x=Math.sign(h.position.x)*(on?.169:.15)}
 headband.visible=on&&o.hat===1
 for(const obj of jacketFit.children)if(obj.isMesh)obj.visible=!on
 waist.visible=!on&&o.look===2
 for(const {arm,low,leg,shin,sleeve,fore,calf,thigh} of danceParts){
 sleeve.visible=fore.visible=on
 calf.visible=thigh.visible=on&&!o.bottom
 arm.children.forEach(m=>{if(m.isMesh)m.visible=!on})
 low.children.forEach(m=>{if(m.isMesh&&m===low.children[0]||m.isMesh&&m.geometry===tube)m.visible=!on})
 leg.children.forEach(m=>{if(m.isMesh)m.visible=!on&&(m.geometry!==cube||o.look!==2)})
 shin.children[0].visible=!on
 }
 }

 // Stitch each half of the waist to its moving thigh in the pelvis coordinate frame.
 const fronts=[]
 const hipPanels=danceParts.map(({leg,thigh},index)=>{
 const side=limbs[index].i,tights=thigh.getObjectByName('danceTights')
 const surface=(color,rows)=>{
 const geo=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array((rows+1)*32*3),3)
 for(let j=0;j<rows;j++)for(let n=0;n<32;n++){
 const a=j*32+n,b=j*32+(n+1)%32
 if(side===1)indices.push(a,a+32,b,b,a+32,b+32)
 else indices.push(a,b,a+32,b,b+32,a+32)
 }
 geo.setAttribute('position',pos);geo.setIndex(indices)
 const mesh=shape(person,geo,color,0,0,0,1,1,1)
 mesh.frustumCulled=false
 return {mesh,pos,rows,geo}
 }
 const cloth=surface(plum,13);fronts.push(cloth)
 const trousers=leg.getObjectByName('trouser')
 const ordinary=trousers.material.clone()
 ordinary.side=T.DoubleSide
 trousers.visible=false
 cloth.mesh.material=cloth.mesh.material.clone()
 cloth.mesh.material.emissive.set(0x170d26)
 cloth.mesh.material.roughness=.5
 cloth.mesh.material.color.set(0xffffff)
 cloth.mesh.material.map=legCut
 const rehearsal=cloth.mesh.material;rehearsal.side=T.DoubleSide
 cloth.rehearsal=rehearsal
 const cutUV=[]
 // Keep the opening attached to the fabric as the hips turn.
 for(let row=0;row<14;row++)for(let n=0;n<32;n++){
 const t=n*pi/16
 const outside=Math.max(0,Math.sin(t))
 const front=Math.cos(t)>0
 const f=row/10,rad=5.15*f*(1-f)*(1-.64*f)
 const x0=.22*outside
 const lateral=x0*(1-f)+(.157+.142*Math.sin(t))*f+.051*outside*rad
 const y0=n<=16?.15:n>24?.15-.273*Math.sin((32-n)*pi/16):.15-.273*Math.pow(-Math.sin(t),.44)
 const elevation=y0*(1-f)-.19*f
 const hem=-.132+.244*T.MathUtils.smoothstep(Math.abs(lateral),front?.01:.035,front?.237:.277)
 cutUV.push(.5+(elevation-hem)*1.15,.5)
  }
 cloth.geo.setAttribute('uv',new T.Float32BufferAttribute(cutUV,2))
 tights.visible=false
 const coords=new V(),inverse=new T.Matrix4(),start=new V(),end=new V(),relative=new T.Matrix4(),waistFrame=new T.Matrix4()
 return ()=>{
 const dance=retro.visible
 trousers.visible=false
 cloth.mesh.material=dance?rehearsal:ordinary
 ordinary.color.copy(trousers.material.color)
 const rim=(dance?jersey:hemRing).geometry.attributes.position
 const source=(dance?tights:trousers).geometry.attributes.position
 const top=rim.getY(0),depth=rim.getZ(0)

 waistFrame.multiplyMatrices(body.matrix,jacketFit.matrix)
 inverse.copy(waistFrame).invert();relative.copy(leg.matrix)
 const raised=T.MathUtils.smoothstep(-leg.rotation.x,.75,1.42)
 for(let n=0;n<32;n++){
 const theta=n*pi/16,outer=n<=16
 if(outer)start.fromBufferAttribute(rim,(side*n+32)%32)
 else if(n>24){
 const f=(32-n)/8
 start.set(0,top-(top+.142)*Math.sin(f*pi/2),depth*Math.cos(f*pi/2))
 }else start.set(0,top-(top+.142)*Math.pow(-Math.sin(theta),.64),depth*Math.cos(theta))
 start.applyMatrix4(waistFrame)
 end.fromBufferAttribute(source,3*33+(side*n+32)%32);end.y*=1.07843;end.applyMatrix4(relative)

 {const part=cloth
 for(let j=0;j<=10;j++){
 const t=j/10
 const bulge=5.15*t*(1-t)*(1-.64*t)
 coords.set(start.x+(end.x-start.x)*t+side*(outer?(dance?.051:.017)*Math.sin(theta):0)*bulge,
 start.y+(end.y-start.y)*t,start.z+(end.z-start.z)*t+(dance?.037:.012)*Math.cos(theta)*bulge)
 // Shape the front as one fabric panel in waist space, independent of the stride.
 if(j>0&&j<10&&(n>=25||n<7)){
 coords.applyMatrix4(inverse)
 const x=Math.abs(coords.x),y=coords.y
 const blend=(1-T.MathUtils.smoothstep(x,.085,.232))*T.MathUtils.smoothstep(y,-.126,-.042)*(1-T.MathUtils.smoothstep(y,.092,.15))
 const faceDepth=dance?.171-.48*x*x-.77*(y-.026)**2:depth-.68*x*x-.40*(y-top)**2
 coords.z+=(faceDepth-coords.z)*blend*(1-raised)*Math.min(1,bulge*2)
 if(raised){
 const front=Math.max(0,Math.cos(theta))
 coords.y+=raised*bulge*front*.054
 coords.z+=raised*bulge*front*.023
 }
 coords.applyMatrix4(waistFrame)
 }
 part.pos.setXYZ(j*32+n,coords.x,coords.y,coords.z)
 }
 }
 }
 for(let j=0;j<3;j++)for(let n=0;n<32;n++){
 end.fromBufferAttribute(source,(2-j)*33+(side*n+32)%32);end.y*=1.07843;end.applyMatrix4(relative)
 cloth.pos.setXYZ((11+j)*32+n,end.x,end.y,end.z)
 }
 cloth.pos.needsUpdate=true;cloth.geo.computeVertexNormals()
 }
 })
 let actor
 const updatePose=person.updateMatrixWorld
 person.updateMatrixWorld=function(force){
 if(!base.visible)return
 if(actor?.rig&&!actor.fitting)return updatePose.call(this,force)
 {
 body.updateMatrix();jacketFit.updateMatrix()
 for(const {leg} of limbs)leg.updateMatrix()
 }
 for(const stitch of hipPanels)stitch()
 {
 const [l,r]=fronts.map(f=>f.geo.attributes.normal)
 for(let n=0;n<32;n++){
 if(n>0&&n<16)continue
 const x=l.getX(n)+r.getX(n),y=l.getY(n)+r.getY(n),z=l.getZ(n)+r.getZ(n)
 const len=Math.hypot(x,y,z)||1
 for(const normal of [l,r])normal.setXYZ(n,x/len,y/len,z/len)
 }
 l.needsUpdate=r.needsUpdate=true
 }
 updatePose.call(this,force)
 }

 retroFit(false,{look:0})
 function tintRetro(hue){
 jersey.material.color.set(hue)
 for(const m of retro.children)if(m.geometry.type==='TubeGeometry')m.material.color.set(hue)
 if(!cutPalette.has(hue)){
 cutPalette.set(hue,hue==='#f22b78'?legCut:painted(256,2,(a,w,h)=>{
 a.fillStyle='#744095';a.fillRect(0,0,w,h);a.fillStyle=hue;a.fillRect(128,0,128,h)
 }))
 }
 for(const cloth of fronts)cloth.rehearsal.map=cutPalette.get(hue)
 }
 function fitFace(o){
  const id=Number.isInteger(o.face)?o.face:0,profile=faceProfiles[id]||faceProfiles[0]
  const [sx,sy,tilt]=profile.eye,[width,fullness]=profile.mouth
  face.geometry=contourFace(face.geometry,id,o.look)
  nose.scale.set(...profile.nose,1)
  for(const {eye,liner,i,iris} of eyes){
   // The lid, pupil and catchlight share the same pivot.
   iris.material.color.set(profile.iris)
   for(const part of [eye,liner]){
    part.scale.set(sx,sy,1)
    part.rotation.z=i*tilt
    part.position.set(0,-.052*tilt,0)
   }
  }
  for(const part of [mouth,lipTint]){
   part.scale.set(width,fullness,1)
   part.position.y=.097*(fullness-profile.length)
  }
  for(const piece of earrings)piece.visible=o.outfit!==22
 }
 return actor={base,body,limbs,retroFit,tintRetro,fitFace,head,hats,jewels,scalp,jacketFit,face,neck,brows,lips,detail,waist,twoStep(u){
 if(actor.rig)return playAction(actor,0,u)
 const k=Math.floor(u),f=u-k,j=((k%4)+4)%4,w=f*f*(3-2*f)
 const path=[[-.16,-.38],[.38,-.38],[.38,.16],[.38,-.38]]
 const targets=path[j].map((p,n)=>p+(path[(j+1)%4][n]-p)*w)
 const hip=(targets[0]+targets[1])/2+.065*Math.sin(pi*u/2),bounce=.043*(1+Math.cos(2*pi*u))
 person.position.x=hip;body.position.x=0;body.position.y=1.18-bounce
 body.rotation.set(.085,.21*Math.sin(pi*u/2),-.082*Math.cos(pi*u/2))
 head.rotation.y=-body.rotation.y*.6
 for(const {arm,leg,low,shin,i,foot} of limbs){
 const n=i===1?0:1,dx=targets[n]-hip-leg.position.x
 const lift=path[j][n]===path[(j+1)%4][n]?0:.115*Math.sin(pi*f)
 const h=1.046-bounce-lift,bend=Math.acos(Math.min(1,Math.hypot(h,dx)/1.10))
 leg.position.y=body.position.y
 leg.rotation.set(-bend,0,Math.atan2(dx,h),'ZXY');shin.rotation.x=2*bend
 foot.quaternion.copy(shin.quaternion).invert().multiply(leg.quaternion.clone().invert())
 arm.rotation.set(.32*i*Math.sin(pi*u/2),0,i*(.28+.11*Math.sin(pi*u+i)))
 low.rotation.x=-1.13+.31*Math.cos(pi*u)
 }
 },animate(t,walk,groove,mix=walk?1:0){
 if(articulated)for(const limb of limbs)limb.wrist.quaternion.identity()
 if(actor.rig){
  if(!walk||mix<1)playAction(actor,groove?9:detail.visible?10:8,2*t/pi)
  if(walk)playAction(actor,7,t/pi,mix)
  return
 }
 const a=Math.sin(t),b=Math.cos(t)
 const height=.08+(walk?1.123+mix*(-.122+.094*Math.pow(Math.cos(t-.28),2)):groove?1.05+.048*Math.sin(2*t):1.123+.005*a)
 body.position.y=height
 if(detail.visible&&!walk&&!groove){
 body.position.x=.032;body.rotation.set(.025,-.116+.045*a,-.062+.019*b)
 }else{body.position.x=walk?-.027*b*mix:0;body.rotation.set(.043+.092*mix,a*(walk?-.17*mix:groove?.29:.037),b*(walk?.064*mix:groove?.124:.046))}
 head.rotation.set(-body.rotation.x*.65+.031*b,-body.rotation.y*.6,-body.rotation.z*.48)
 for(const {arm,leg,low,shin,i,foot} of limbs){
 const swing=i*a,phase=(((t/(2*pi))+(i>0?.75:.25))%1+1)%1
 const air=Math.min(1,phase/.59),lift=walk?Math.sin(pi*air)*mix:0
 const travel=phase<.59?-.484+.968*air*air*(3-2*air):.484-2.36*(phase-.59)
 const reach=walk?travel*mix:groove?.091*i*a:0
 const down=height-.13-.314*lift*lift
 const flex=Math.acos(Math.min(1,Math.hypot(reach,down)/1.10))
 leg.position.y=height
 leg.rotation.set(-Math.atan2(reach,down)-flex,0,i*(groove?.193:.054))
 shin.rotation.x=2*flex;foot.rotation.set(-leg.rotation.x-shin.rotation.x+.46*lift*(1-air)-.13*lift*air,.095*i,0)
 arm.rotation.set(walk?-.53*mix*Math.cos(2*pi*(phase-.052))-.063:groove?.34*swing:-.055,0,i*(groove?.59+.29*swing:.158+.026*b))
 low.rotation.x=walk?-.29+mix*(-.57-.24*Math.cos(2*pi*(phase-.09))):groove?-1.24+.49*b:-.29
 }
 }}
}
const you=dancer(0,6,gold,'#af6349','#2a1724',extendedStudios)
const npcs=[dancer(-3.5,1,mint,'#774035',navy),dancer(3.55,.6,pink,'#d68a5a','#492148'),dancer(90,-1,mint,'#945941',navy)]
studioScene.add(npcs[2].base,...boards)
npcs.push(dancer(-43.1,2,pink,'#834436',navy),dancer(-36.9,2,mint,'#cb8450',navy),dancer(-40,-3.9,gold,'#924729',navy))
;[2,1,0,1,2,0].forEach((k,i)=>setLook(npcs[i],k))
const phones=group(you.head,0,.05,0);phones.scale.setScalar(.37)
for(let k of [-1,1])S(phones,navy,k*.5,-.17,0,.33,.55,.52),S(phones,mint,k*.62,-.17,0,.16,.37,.34,true)
const band=new T.Mesh(new T.TorusGeometry(.55,.076,10,32,pi),new T.MeshStandardMaterial({color:navy}));phones.add(band);phones.visible=false
let club=false
const cup=group(you.limbs[1].low,.075,-.47,.02)
C(cup,cream,0,0,0,.17,.24,.17)
C(cup,'#a15837',0,0,0,.18,.095,.18)
C(cup,navy,0,.125,0,.19,.025,.19)
cup.visible=false
const points=[[-5,-3.45,'Enter studio'],[-3.5,1,'Nova · Battle'],[3.55,.6,'Rio · Battle'],[90,-1,'Studio lessons'],[5,-3.45,'Enter club'],[-40,-1.9,'Put on headphones']]
xs.slice(1).forEach(x=>points.push([x,-3.45,"Studio"]))
const avatarPoint=points.length,avatarLabel='Edit Avatar'
points.push([-8.5,13.5,avatarLabel],...marketStops.map(([x,z],i)=>[x,z,venues[i]]))
const spots=[[-11,6],[10,7],[15,18],[-16.5,28],[27.5,26],[0,35],[15,35],[7,41],[-10,29],[23,41]]
const hallEntry=points.length
points.push([8.5,30.3,hallName])
// Keep all long-lived venue interaction IDs stable, including shops and the hall.
const entries=[0,6,7,8,9,10]
for(const {x,z} of westStudios){
 entries.push(points.length)
 points.push([x,z,studioNames[entries.length-1]+' Studio'])
}
const firstPanel=points.length
exhibits.forEach((e,i)=>points.push([wallX(i),.1,'View · '+e.name]))
const giftIndex=points.length
const unavailable=i=>inHall?i<firstPanel||i>=giftIndex:club?i!==5:room?i!==3:i===3||i===5||i>=firstPanel&&i<giftIndex
const giftNames={cap:'Aurora cap',jacket:'Plasma jacket',suit:'Solar flare suit'}
const tiers={Common:'#f0ebff',Uncommon:'#76ffba',Rare:'#66caff',Epic:'#dca1ff',Legendary:'#ffcd58'}
let gifts=null,claiming=false
function makeParcel(){
 const group=new T.Group(),present=new T.Group()
 s.add(group);group.add(present);group.visible=false
 B(present,'#df336d',0,.39,0,.86,.78,.86)
 B(present,'#ff5486',0,.81,0,.96,.16,.96)
 for(const d of [-1,1]){
  B(present,gold,0,.46,0,d===1?.16:.98,.91,d===1?.98:.16,true)
  S(present,gold,d*.16,1,0,.41,.19,.2,true).rotation.z=d*.42
  B(group,cream,d*.58,1.21,0,.06,.23,.06,true)
  B(group,cream,d*.58,1.21,0,.22,.06,.06,true)
 }
 return group
}
const parcels3D=[0,1].map(()=>{
 points.push([0,0,'🎁 Open gift'])
 return makeParcel()
})
function updateBoxes(data){
 gifts=data
 parcels3D.forEach((g,i)=>{
  const {place,done}=data.boxes[i],[x,z]=spots[place]
  const point=points[giftIndex+i]
  point[0]=x;point[1]=z
  g.position.set(x,0,z);g.visible=!done
 })
}
async function giftRequest(slot=null){
 const response=await fetch(guest?'/groove/guest/gifts':'/groove/gifts',{method:'POST',headers:gameHeaders,body:JSON.stringify({ownerKey:initial.ownerKey,slot,day:gifts?.day,revision:guest?energyNow(state.energy,Date.now()):revision}),signal:AbortSignal.timeout(12000)})
 if(response.status===423)pauseGame()
 if(!response.ok)throw Error()
 const data=await response.json()
 if(data.boxes?.length!==3)throw Error()
 updateBoxes(data)
 // A returning shopper can reach the counter before the daily balance arrives.
 if(slot===null&&box.open)$('wallet')?.dispatchEvent(new Event('balancechange'))
 return data.reward
}
let loadingGifts=false
function refreshGifts(){
 if(!loadingGifts&&!claiming&&!paused&&!document.hidden&&gifts?.day!==new Date().toISOString().slice(0,10)){loadingGifts=true;giftRequest().catch(()=>{}).finally(()=>loadingGifts=false)}
}
refreshGifts()
setInterval(refreshGifts,60000)
document.addEventListener('visibilitychange',refreshGifts)
function giftLabel(item,qty){
 return giftNames[item]||(item==='coins'?'+'+qty+' Groove Coins':'+'+qty+' stamina')
}
function giftDialog(){
 const el=document.createElement('dialog')
 el.className='daily'
 el.addEventListener('close',()=>el.remove(),{once:true})
 document.body.append(el);el.showModal()
 return el
}
function giftHistory(){
 const el=giftDialog()
 el.innerHTML='<small>DAILY GIFTS</small><h2>Gift history</h2><p></p><section></section><button>Close</button>'
 el.querySelector('button').onclick=()=>el.close()
 const desc=el.querySelector('p')
 if(!gifts){desc.textContent='Gifts unavailable. Reopen to retry.';refreshGifts();return}
 desc.textContent=gifts.boxes.filter(b=>b.done).length+'/3 opened · Two on the streets, one in a shop. New gifts at 00:00 UTC.'+(guest?' Guest gifts last for this tab. Sign in for exclusive clothing.':'')
 const list=el.querySelector('section')
 list.textContent=gifts.history.length?'Latest gifts · UTC':'Find a ribboned box to get started.'
 for(const h of gifts.history){
  const row=document.createElement('div')
  row.style.color=tiers[h.rarity]
  row.textContent=h.opened.slice(0,10)+' · '+h.rarity+' · '+giftLabel(h.prize,h.amount)
  list.append(row)
 }
}
// Both street controls resolve the current daily position at the time of the tap.
function approachGift(slot){
 const parcel=parcels3D[slot]
 if(!parcel?.visible||!gifts||room||box.open||paused||claiming)return
 const {x,z}=parcel.position,day=gifts.day
 let settleUntil
 keys={};stick=[0,0];dest=null
 navigate({x,z,stopAt:1.1,
  ready(dt){
   // Face the box before displaying the reward, even when we started beside it.
   const dx=x-pos.x,dz=z-pos.z
   if(dx||dz){
    const turn=Math.atan2(dx,dz)-you.base.rotation.y
    you.base.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-24*dt))
   }
   settleUntil??=time+.24
   return time>=settleUntil
  },
  arrive(){
   if(room||gifts?.day!==day||!parcel.visible||parcel.position.x!==x||parcel.position.z!==z)return
   if(Math.hypot(pos.x-x,pos.z-z)<=1.23)openGift(slot)
  }
 })
}
async function openGift(slot,button){
 if(loadingGifts||claiming||!gifts||gifts.boxes[slot].done||paused)return
 if(pending||dirty||blocked){if(button)button.textContent='Wait for save · Retry';else toast('Wait for your save, then try again');return}
 claiming=true
 const el=giftDialog()
 el.innerHTML='<h2>Opening gift…</h2>'
 el.oncancel=e=>e.preventDefault()
 try{
  const rewardData=await giftRequest(slot)
  if(button&&gifts.boxes[slot].done)button.remove()
  if(!rewardData){el.innerHTML='<p>Already opened. Check Account → Gift history.</p>';return}
  const {item,qty,tier,energy,revision:newRev}=rewardData
  if(guest){
   if(item==='coins')reward(qty)
   else changeEnergy(qty)
  }else if(item==='snack'){
   state.energy=energy;revision=newRev;drawEnergy()
  }
  if($('wallet'))$('wallet').textContent='◉ '+walletLabel()+' Groove Coins'
  el.style.setProperty('--rarity',tiers[tier])
  el.innerHTML='<small></small><div class="unbox">✦ 🎁 ✦</div><h2></h2><p></p>'
  el.querySelector('small').textContent=tier.toUpperCase()+' · '+gifts.boxes.filter(b=>b.done).length+' / 3'
  el.querySelector('h2').textContent=giftLabel(item,qty)
  el.querySelector('p').textContent=giftNames[item]?'Gift exclusive · Wear it in Account → Edit Avatar':item==='coins'?walletLabel()+' Groove Coins available':'Stamina '+energyNow(state.energy,Date.now())+'/100'
  sparkle(el,12)
  if(sound&&stepContext?.state==='running'){
   const ctx=stepContext,o=ctx.createOscillator(),a=ctx.createGain(),t=ctx.currentTime
   o.frequency.setValueAtTime(520,t);o.frequency.exponentialRampToValueAtTime(1470,t+.15)
   a.gain.setValueAtTime(.055,t);a.gain.exponentialRampToValueAtTime(.0001,t+.32)
   o.connect(a).connect(ctx.destination);o.start();o.stop(t+.33)
  }
 }catch{el.innerHTML='<p>Couldn’t confirm this gift. Refresh to check your history and try again.</p>'}
 finally{
  claiming=false;el.oncancel=null
  const ok=document.createElement('button');ok.className='gold';ok.textContent='Close';ok.onclick=()=>el.close();el.append(ok)
 }
}
let yaw=0,gesture=null
let room=false,dest=null,near=null,stick=[0,0],keys={},walk=false,time=0
let pos=you.base.position,box=$('box'),act=$('act')
const tags=points.map((p,i)=>{
 const b=document.createElement('button')
 b.textContent=p[2]
 if(i===avatarPoint)b.classList.add('mirrorLabel')
 b.style.setProperty('--c',marketColors[i-12]||[mint,mint,pink,gold,pink,mint][i]||cream)
 b.onclick=()=>i>=giftIndex?approachGift(i-giftIndex):navigate({x:p[0],z:p[1]+(i>=11?0:i===0||i===4?.34:1.3),action:i},i>=11)
 $('labels').append(b)
 return b
})
// Keep the lesson control clear of the dancer and their name at every camera angle.
const studioButton=tags[3]
studioButton.id='studioLessons'
studioButton.className='gold'
studioButton.onclick=()=>{if(room&&!club&&!box.open)lessons()}
$('ui').append(studioButton)
const lessonAnchor=new V()
let lessonX=0,lessonY=0
// Each room reuses one wall texture. Capture at most one fresh portrait per frame.
const wallSheet=document.createElement('canvas')
wallSheet.width=768;wallSheet.height=1024
const ink=wallSheet.getContext('2d'),wallMap=new T.CanvasTexture(wallSheet)
wallMap.colorSpace=T.SRGBColorSpace;wallMap.anisotropy=4
const scoreboard=new T.Mesh(new T.PlaneGeometry(2.88,3.84),new T.MeshBasicMaterial({map:wallMap}))
scoreboard.position.set(93.03,2.17,-4.47);scoreboard.visible=false;s.add(scoreboard)
const topButton=document.createElement('button')
topButton.setAttribute('aria-label','Open studio Top 10');topButton.id='studioRank';topButton.hidden=true;topButton.textContent='Top 10 ↗'
$('ui').append(topButton)
const portraits=new Map(),portraitCam=new T.PerspectiveCamera(37,1,.05,12)
let boardRows=[],boardMsg='',boardSerial=0,nextRead=0
function headshot(style){
 const key=JSON.stringify(style)
 if(portraits.has(key))return portraits.get(key)
 const tile=document.createElement('canvas');tile.width=tile.height=100
 // Reuse the idle editor between rounds, never the active player or a live edit.
 welcomeFit(model,null);dress(Object.keys(style).length?{...defaults,...style}:starterStyle);resetMove(model)
 model.base.rotation.y=.13
 const center=model.head.getWorldPosition(new V()),scale=model.base.scale.y
 portraitCam.position.copy(center);portraitCam.position.z+=1.56*scale
 portraitCam.lookAt(center)
 view.setSize(Math.ceil(100/view.getPixelRatio()),Math.ceil(100/view.getPixelRatio()))
 view.render(mirror,portraitCam)
 tile.getContext('2d').drawImage(view.domElement,0,0,100,100)
 if(portraits.size>=60)portraits.delete(portraits.keys().next().value)
 portraits.set(key,tile)
 return tile
}
function paintBoard(){
 const a=ink
 a.fillStyle='#161428';a.fillRect(0,0,768,1024)
 a.strokeStyle='#76f6df';a.lineWidth=9;a.strokeRect(5,5,758,1014)
 const label=(str,x,y,size,color,align='left',width=690)=>{
  a.font='800 '+size+'px system-ui';a.textAlign=align;a.textBaseline='middle';a.fillStyle=color;a.fillText(str,x,y,width)
 }
 label('TOP 10',40,71,66,'#86ffdf')
 label(studioNames[studio].toUpperCase(),726,46,26,'#fff2dc','right',375)
 label('LEVEL '+(boardLevel+1),726,91,47,'#86ffdf','right',380)
 topButton.setAttribute('aria-label','Open Top 10 for Level '+(boardLevel+1))
 for(let k=0;k<10;k++){
  const y=169+k*83,row=boardRows[k],color=k===0?'#ffdb77':k===1?'#d7e6ff':k===2?'#ffae82':'#ccc3e3'
  a.fillStyle=k===0?'#493741':k%2?'#24203b':'#2d2744';a.fillRect(21,y-39,726,78)
  label(k+1,65,y,38,color,'center')
  if(!row){label(k===0&&boardMsg?boardMsg:'—',116,y,33,'#b5adc9');continue}
  const tile=portraits.get(JSON.stringify(row.style))
  a.save();a.beginPath();a.arc(145,y,34,0,2*pi);a.clip()
  if(tile)a.drawImage(tile,111,y-34,68,68)
  else label(row.name[0],145,y,32,color,'center')
  a.restore()
  label(row.name,200,y,37,'#fff','left',401)
  label(row.score,718,y,47,color,'right')
 }
 label('TIED SCORES   /   NEWEST FIRST',384,977,25,'#83fbe0','center')
 wallMap.needsUpdate=true
 updateRankPanel()
}
async function rankRequest(action,level,extra={}){
 try{
  const res=await fetch(guest?'/groove/guest/ranking':'/groove/ranking',{method:'POST',headers:gameHeaders,signal:AbortSignal.timeout(9000),body:JSON.stringify({ownerKey:initial.ownerKey,action,level,...extra})})
  return res.ok?await res.json():null
 }catch{return null}
}
let postingRank=null,boardLevel=0
function updateRankPanel(){
 const sheet=$('rankSheet')
 if(!box.open||!sheet)return
 const selected=boardLevel-studio*4
 sheet.setAttribute('aria-labelledby','rankTab'+selected)
 sheet.setAttribute('aria-busy',String(boardMsg==='Loading scores…'))
 for(let i=0;i<4;i++){
  const tab=$('rankTab'+i)
  tab.setAttribute('aria-selected',String(selected===i))
  tab.tabIndex=selected===i?0:-1
 }
 const summary=$('rankStatus')
 summary.textContent='Level '+(boardLevel+1)+' · '+(boardRows.length?boardRows.length+' of 10 spots filled':boardMsg)
 const list=$('rankRows')
 list.replaceChildren()
 for(let i=0;i<10;i++){
  const row=boardRows[i],li=document.createElement('li')
  const place=document.createElement('b'),name=document.createElement('span'),value=document.createElement('strong')
  place.textContent=i+1
  li.append(place)
  if(row){
   const tile=portraits.get(JSON.stringify(row.style))
   const portrait=document.createElement('canvas')
   portrait.width=portrait.height=100
   portrait.setAttribute('aria-hidden','true')
   if(tile)portrait.getContext('2d').drawImage(tile,0,0)
   li.append(portrait)
   name.textContent=row.name
   value.textContent=row.score
  }else{
   li.className='rankEmpty'
   name.textContent=i===0&&boardMsg?boardMsg:'—'
   li.setAttribute('aria-hidden','true')
  }
  li.append(name,value);list.append(li)
 }
}
function showRank(level){
 if(level<studio*4||level>=studio*4+4)return
 boardLevel=level
 boardRows=[];boardMsg='Loading scores…'
 if(box.open&&$('rankSheet'))$('rankSheet').scrollTop=0
 paintBoard()
 refreshRank()
}
async function refreshRank(){
 const seq=++boardSerial,level=boardLevel
 nextRead=time+30
 if(postingRank)await postingRank
 if(seq!==boardSerial||studioButton.hidden)return
 const rows=await rankRequest('read',level)
 if(seq!==boardSerial||studioButton.hidden||level!==boardLevel)return
 boardRows=Array.isArray(rows)?rows.filter(row=>row.level===level+1):[]
 boardMsg=Array.isArray(rows)?'Set the first score':'Scores unavailable'
 paintBoard()
}
function recordRank(level,attempt,taps){
 const idx=Math.floor(level/4)
 const job=attempt.then(token=>token&&rankRequest('finish',level,{attempt:token.attempt,taps}))
 postingRank=job
 if(idx===studio&&!studioButton.hidden){
  ++boardSerial
  boardLevel=level;boardRows=[];boardMsg='Posting score…';paintBoard()
 }
 job.then(rows=>{
  if(Array.isArray(rows))spotlight?.refresh()
  if(postingRank!==job)return
  postingRank=null
  if(idx!==studio||studioButton.hidden||boardLevel!==level)return
  if(Array.isArray(rows)){
   boardRows=rows.filter(row=>row.level===level+1);boardMsg='';paintBoard()
  }else{
   if(box.open&&box.classList.contains('results')){
    const notice=document.createElement('p')
    notice.textContent='Score couldn’t be posted to the Top 10.'
    box.querySelector('.resultLeft')?.append(notice)
   }
   refreshRank()
  }
 })
 return job
}
topButton.onclick=()=>{
 if(box.open)return
 dest=null;keys={};stick=[0,0]
 box.innerHTML='<section class="topSheet" aria-label="Lesson leaderboards"><div class="rankTitle"><div><small id="rankStudio"></small><h2>Top 10</h2></div><button id="rankClose" aria-label="Close leaderboard">✕</button></div><div id="rankTabs" role="tablist" aria-label="Lesson level"></div><div id="rankSheet" role="tabpanel" tabindex="0"><ol id="rankRows"></ol></div><span id="rankStatus" role="status"></span><div class="rankNote">Personal bests · Newest tied score ranks first</div></section>'
 $('rankStudio').textContent=studioNames[studio]+' Studio'
 $('rankClose').onclick=()=>box.close()
 const tabs=$('rankTabs')
 for(let i=0;i<4;i++){
  const level=studio*4+i,btn=document.createElement('button')
  btn.id='rankTab'+i;btn.textContent='Level '+(level+1)
  btn.setAttribute('role','tab');btn.setAttribute('aria-controls','rankSheet')
  btn.onclick=()=>{if(level!==boardLevel)showRank(level)}
  btn.onkeydown=e=>{
   if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
   e.preventDefault();e.stopPropagation()
   const next=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4
   const target=$('rankTab'+next)
   target.focus();target.click()
  }
  tabs.append(btn)
 }
 box.showModal()
 updateRankPanel()
 $('rankTab'+(boardLevel-studio*4)).focus()
 refreshRank()
}
const boardPoint=new V()
function rankFrame(){
 scoreboard.visible=!danceClock
 if(danceClock)return
 if(time>nextRead&&!document.hidden)refreshRank()
 if(!box.open||$('rankSheet')){
  const todo=boardRows.find(row=>!portraits.has(JSON.stringify(row.style)))
  if(todo){headshot(todo.style);paintBoard()}
 }
 boardPoint.copy(scoreboard.position).project(cam)
 const x=(boardPoint.x+1)*innerWidth/2,y=(1-boardPoint.y)*innerHeight/2
 const h=Math.abs(y-(1-boardPoint.copy(scoreboard.position).setY(.25).project(cam).y)*innerHeight/2)
 const projected=boardPoint.z>=-1&&boardPoint.z<=1&&x>=50&&x<=innerWidth-50&&y>100&&y<innerHeight-80
 const b=topButton.style
 b.left=(projected?x:innerWidth-58)+'px'
 b.top=clamp(projected?y+h+20:innerHeight*.42,Math.abs(x-lessonX)<144?lessonY+70:101,innerHeight-78)+'px'
 b.setProperty('--board-hit',projected&&Math.abs(x-lessonX)>138?Math.min(200,2*h)+'px':'0px')
}

function positionLessons(){
 if(studioButton.hidden||box.open)return
 const board=boards[studio]
 lessonAnchor.copy(board.position)
 lessonAnchor.y-=board.geometry.parameters.height/2
 lessonAnchor.project(cam)
 const visible=lessonAnchor.z>=-1&&lessonAnchor.z<=1&&Math.abs(lessonAnchor.x)<=1
 const x=innerWidth/2*(visible?1+lessonAnchor.x:1)
 const y=visible?(1-lessonAnchor.y)*innerHeight/2+10:0
 lessonX=clamp(x,88,innerWidth-88)
 const top=innerHeight*(innerHeight<=510 ? .02 : .04)+menuHeight+10
 lessonY=clamp(y,top,Math.max(top,innerHeight*.42-44))
 studioButton.style.left=lessonX+'px'
 studioButton.style.top=lessonY+'px'
}
function change(on){
 cup.visible=false
 queueMicrotask(pulse)
 yaw=0;gesture=null;if(club)stopMusic();const fromHall=inHall
 inHall=on===3
 galleryMenu.hidden=!inHall
 document.body.classList.toggle('touring',inHall)
 if(inHall){buildGallery();goalStudio=null}
 const prev=club,west=westStudios[studio-xs.length]
 club=on===2;room=!!on;dest=null
 if(room)pos.set(club?-40:90,0,4)
 else if(prev)pos.set(5,0,-2.6)
 else if(west){
  pos.set(west.x,0,west.z+.85*west.side)
  if(west.side<0)yaw=pi
 }else pos.set(xs[studio],0,-2.6)
 if(club&&!prev)discs=drawRecords(recordLibrary(),discs)
 if(inHall)pos.set(wallX(0),0,2.1)
 else if(fromHall&&!room){pos.set(8.5,0,30.3);yaw=pi}
 if(on===true)activity?.count('studio'+studio)
 if(time>1&&!reduceMotion&&!box.open&&!tour?.active){
  const doorGlow=document.createElement('div')
  doorGlow.className='doorGlow';document.body.append(doorGlow)
  doorGlow.animate([{opacity:0},{opacity:.65,offset:.14},{opacity:0}],{duration:620}).onfinish=()=>doorGlow.remove()
 }
 studioButton.hidden=!room||club||inHall
 topButton.hidden=studioButton.hidden;scoreboard.visible=!studioButton.hidden
 ++boardSerial
 if(scoreboard.visible)showRank(studio*4)
 $('place').textContent=inHall?hallName:club?'Vinyl Club':room?studioNames[studio]:'Groove District'
 $('help').setAttribute('aria-label',inHall?'Exit hall':club?'Exit club':room?'Exit studio':'Controls')
 $('help').textContent=inHall?'Exit hall':club?'Exit club':room?'Exit studio':'?'
 you.base.rotation.y=pi
}
function popup(mark,title,desc,label,fn){
 quiet();box.classList.remove('results')
 dest=null;keys={};stick=[0,0]
 box.innerHTML='<small>'+mark+'</small><h2>'+title+'</h2><p>'+desc+'</p><button class=gold id=go>'+label+'</button><button id=back>Close</button>'
 $('go').onclick=fn;$('back').onclick=()=>box.close()
 if(!box.open)box.showModal()
}
$('help').onclick=()=>room?change(false):popup('Private preview','Groove District','Walk with the arrow keys, WASD or the thumbstick. Swipe sideways to rotate. Tap Reset View after rotating. Choose Edit Avatar in Account or on the map. Sound settings are in Account. Tap a dancer, their name, or the Dancers list to wave or battle. Tap a destination label to walk there automatically. Enter the studio to practice or challenge Nova or Rio. Both are computer dancers.','Explore',()=>box.close())
function interact(i,teach=false,refreshed=false){
 if(i===hallEntry){change(3);return}
 if(i>=firstPanel&&i<giftIndex)return readExhibit(i-firstPanel)
 if(i>=giftIndex)return approachGift(i-giftIndex)
 if(entries.includes(i))return door(entries.indexOf(i),teach)
 if(i===avatarPoint)return wardrobe()
 if(i===12)return cafe()
 if(i>=13&&i<hallEntry)return shop(i-13)
 if(i===4)return change(2)
 if(i===5)return records()
 if(i===3)return lessons()
 if(i===0)return change(true)
 if(i==null)return
 const name=i===1?'Nova':'Rio'
 const song=rivalEdit(rivalTracks,i,careerData)
 if(instrumentals.length&&(!song||(!refreshed&&Date.now()>=Date.parse(careerData.resetAt)))){
  popup('Street battle','You vs. '+name,'Loading today’s song…','Loading…',()=>{})
  const button=$('go')
  button.disabled=true
  readCareer().catch(()=>null).then(data=>{
   if(!box.open||$('go')!==button)return
   if(rivalEdit(rivalTracks,i,data))return interact(i,false,true)
   popup('Street battle','Song unavailable','Check your connection and try again.','Retry',()=>interact(i))
  })
  return
 }
 const tempo=song?.bpm??nextTempo(i)
 popup('Street battle · 15 stamina · '+tempoLabel(tempo),'You vs. '+name,'Listen to the rhythm. After 5, 6, 7, 8, repeat the pattern for four bars.','Start battle',()=>lesson(0,i,tempo))
 if(song)box.querySelector('p').prepend(['♫ Today',song.title,song.artist].filter(Boolean).join(' · '),document.createElement('br'))
}
act.onclick=()=>near===-5?theater?.open():near===-4?spotlight?.open():near===-3?tour?.help():near===-2?challengeDeal():near===-1?challengeFlux():inHall&&near===null?readExhibit(0):interact(near)
const player=new Audio()
player.loop=true
const clubClassics=[
 {slug:'1970',title:'Velvet Strut',artist:'1970s · Disco funk',bpm:112},
 {slug:'1980',title:'Chrome Sunset',artist:'1980s · Synth funk',bpm:118},
 {slug:'1990',title:'Corner Cypher',artist:'1990s · Boom bap',bpm:92},
 {slug:'2000',title:'Afterglow',artist:'2000s · Club house',bpm:126}
]
function recordLibrary(){
 // Use the longest in-game take of each song. Only include packaged tracks.
 const songs=instrumentals.length
  ?[...instrumentals.map(t=>cutForBars(t,8)),{...backpackSong,artist:'Katy Perry · SNL'},{...deadFoolSong,artist:'*NSYNC'}]
  :catalog.map(([title,bpm,,,,slug],i)=>({title,bpm,slug,artist:moves[Math.floor(i/4)]}))
 return [
  ...songs,...clubClassics,
  {slug:'district',title:'Groove District',artist:'Plaza theme',bpm:96},
  ...studioLoops.map((name,i)=>({slug:'studio-'+name,title:moves[i],artist:'Studio theme'}))
 ]
}
function drawRecords(library,previous,random=Math.random){
 const titles=new Set(previous.map(t=>t.title))
 const pool=[...new Map(library.map(t=>[t.title,t])).values()]
 const fresh=pool.filter(t=>!titles.has(t.title))
 // Draw once at the door, so changing records never reshuffles the set.
 const choices=fresh.length>=5?fresh:pool
 const set=[]
 while(set.length<5&&choices.length){
  const index=Math.floor(random()*choices.length)
  set.push(choices.splice(index,1)[0])
 }
 return set
}
let discs=[],recordRequest=0
let track=-1
const tray=document.createElement('button')
tray.style.cssText='position:absolute;top:17%;left:50%;transform:translateX(-50%);white-space:nowrap;max-width:90vw;overflow:hidden;text-overflow:ellipsis;background:#251731;color:#64ffda'
$('ui').append(tray);tray.hidden=true;tray.onclick=records
function stopMusic(){
 recordRequest++
 player.pause();track=-1;phones.visible=false;tray.hidden=true;points[5][2]=tags[5].textContent='Put on headphones'
}
function selection(label,title,items,choose,extra=''){
 quiet();box.classList.remove('results')
 dest=null;keys={};stick=[0,0]
 box.innerHTML='<small>'+label+'</small><h2>'+title+'</h2>'+items.map(([name,detail],i)=>'<button class="pick"><b>'+name+'</b><span>'+detail+'</span></button>').join('')+extra+'<button id=back>Close</button>'
 box.querySelectorAll('.pick').forEach((b,i)=>b.onclick=()=>choose(i))
 $('back').onclick=()=>box.close()
 if(!box.open)box.showModal()
}
function records(){
 if(!club)return
 phones.visible=true;points[5][2]=tags[5].textContent='Change record'
 tray.hidden=false;tray.textContent=track<0?'♫ Pick a record':'♫ '+discs[track].title+' · Change'
 const items=discs.map(({title,artist,studio,bpm},i)=>[
  (track===i?'▶ ':'')+title,[artist||studio,bpm&&tempoLabel(bpm)].filter(Boolean).join(' · ')
 ])
 selection('Vinyl Club · New mix each visit','Pick a record',items,async i=>{
  const request=++recordRequest
  const pick=discs[i]
  if(track!==i||player.error)player.src='/groove/music/'+pick.slug+'.mp3'
  track=i;player.muted=!sound
  tray.textContent='♫ '+pick.title+' · Change'
  try{
   await player.play()
   if(request===recordRequest&&club&&$('off'))box.close()
  }catch{
   if(request!==recordRequest)return
   track=-1;tray.textContent='Playback unavailable · Retry'
   if($('off'))box.querySelector('small').textContent='Couldn’t play that record. Try again.'
  }
 },'<button id=off>Take off headphones</button>')
 box.querySelectorAll('.pick').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===track)))
 $('off').onclick=()=>{stopMusic();box.close()}
}
const catalog=[["Concrete Pocket",92,"10101010","Steady beat",70,"concrete-pocket"],["Sunset Bounce",100,"10101110","Extra after 3",75,"sunset-bounce"],["Mirrorball",108,"11101010","Extra after 1",80,"mirrorball"],["After Hours",116,"10111010","Extra after 2",80,"after-hours"],["Mango Steps",118,"10101011","16 beats",85,"mango-steps"],["Velvet Circuit",120,"11101110","16 beats",85,"velvet-circuit"],["Side Street",110,"11001100","16 beats",90,"side-street"],["Blue Current",110,"00110011","16 beats",90,"blue-current"],["Copper Rush",112,"10110110","16 beats",95,"copper-rush"],["Skyline Sprint",112,"11011010","16 beats",95,"skyline-sprint"],["Turbo Shuffle",114,"11001110","16 beats",95,"turbo-shuffle"],["Victory Lap",114,"11100110","16 beats",95,"victory-lap"],["Pocket Change",92,"10101010","32 beats",95,"13"],["Satin Express",116,"10101110","32 beats",95,"14"],["Back Alley Brass",110,"11101010","32 beats",95,"15"],["Last Train to Oakland",114,"10111010","32 beats",95,"16"],["Hot Foot",100,"10101011","32 beats",95,"17"],["Velvet Rope",112,"11101110","32 beats",95,"18"],["Snap Decision",108,"11001100","32 beats",95,"19"],["Rio After Dark",120,"00110011","32 beats",95,"20"],["Back Alley Brass",110,"10110110","32 beats",95,"21"],["Satin Express",118,"11011010","32 beats",95,"22"],["Velvet Rope",112,"11001110","32 beats",95,"23"],["Last Train to Oakland",114,"11100110","32 beats",95,"24"]]
// The lesson edits include their count-in. Other builds use the original loops.
const instrumentals=JSON.parse($('studioCuts')?.textContent||'[]')
for(const [i,track] of instrumentals.entries()){
 if(!catalog[i]||track.level!==i+1||!Number.isFinite(track.bpm)||track.bpm<=0||track.bars!==(i<12?4:8))throw Error('Studio audio does not match its chart')
 catalog[i][0]=track.title
 catalog[i][1]=track.bpm
 catalog[i][5]=track.slug
}
let studio=0
const perfectLessons=new Set(JSON.parse(vault.getItem('districtStars1')||'[]'))
function starsFor(j,lessons=perfectLessons){
 return [0,1,2,3].filter(n=>lessons.has(4*j+n)).length
}
function earnStar(i,score){
 if(score!==100||perfectLessons.has(i))return 0
 perfectLessons.add(i)
 try{vault.setItem('districtStars1',JSON.stringify([...perfectLessons]))}catch{}
 return starsFor(Math.floor(i/4))
}
function starSummary(j){
 const n=starsFor(j)
 return n===4?' · 🥇 Gold star':n?' · '+n+' silver ★':''
}
const cleared=new Set(JSON.parse(vault.getItem('districtPasses1')||'[]'))
const danceNames=[...moves,'March','Floss','Bye Bye Bye',...studioNames.slice(6)]
const danceOrder=[6,0,1,2,3,4,5,...studioNames.slice(6).map((_,i)=>9+i),7,8]
function moveName(id){
 return id==='floss'?'Floss':id==='byeByeBye'?'Bye Bye Bye':id==='lastWave'?'Last Wave':danceNames[id]
}
const count=j=>[0,1,2,3].filter(n=>cleared.has(j*4+n)).length
const unlocked=j=>j===0||count(j-1)===4
function refreshDoors(){
 entries.forEach((id,j)=>{
 const label=j<xs.length?'Studio '+(j+1):studioNames[j]
 const title=unlocked(j)?(count(j)===4?'✓ ':'')+(j<xs.length?'Enter studio '+(j+1):label):'🔒 '+label
 points[id][2]=tags[id].textContent=title
 tags[id].style.setProperty('--c',unlocked(j)?mint:gold)
 })
}
refreshDoors()
let goalStudio=null
const compass=document.createElement('div')
compass.id='studioDirections'
compass.hidden=true
const toolbar=$('siteHome').parentElement
toolbar.append(compass)
// Keep the studio action below the toolbar without measuring layout on every frame.
let menuHeight=0
const watchMenu=new ResizeObserver(()=>{
 menuHeight=toolbar.offsetHeight+(compass.hidden?0:8+compass.offsetHeight)
 document.body.style.setProperty('--ss-top',(toolbar.getBoundingClientRect().bottom+menuHeight-toolbar.offsetHeight+9)+'px')
})
watchMenu.observe(toolbar)
watchMenu.observe(compass)
// Market Street is behind two rows of solid lots. Point toward the next
// open corner during free exploration, refreshing only after a short walk.
let compassPath=null
function studioBearing(j){
 const [x,z]=stops[j]
 if(clearSegment(pos,{x,z}))return {x,z}
 if(!compassPath||compassPath.j!==j||Math.hypot(compassPath.x-pos.x,compassPath.z-pos.z)>.65){
  compassPath={j,x:pos.x,z:pos.z,route:pathTo(pos,{x,z})}
 }
 const route=compassPath.route
 while(route.length>1&&clearSegment(pos,route[1]))route.shift()
 return route[0]??{x,z}
}
function directions(sn,cs){
 compass.hidden=goalStudio==null||box.open||club
 if(compass.hidden)return
 const exit=room&&studio!==goalStudio,entry=room&&!exit
 const target=room?{x:90,z:exit?5:-1}:studioBearing(goalStudio)
 const dx=target.x-pos.x,dz=target.z-pos.z
 const angle=Math.atan2(cs*dx-sn*dz,-sn*dx-cs*dz)
 const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/pi)+8)%8]
 const label=(exit?'Exit for ':entry?'Entering ':'Go to ')+studioNames[goalStudio]+' Studio  '+arrow
 if(compass.textContent!==label)compass.textContent=label
}
function arriveAtLessons(teach){
 goalStudio=null
 if(typeof teach==='function')teach()
 else if(teach)lessons()
}
function travel(j,teach=false){
 if(box.open)box.close()
 if(j?.landmark){
  goalStudio=null
  if(room)change(false)
  navigate({x:j.x,z:j.z,arrive:()=>{
   yaw=j.name==='Groove Park'?pi/2:0
   you.base.rotation.y=yaw
   toast(onStage(pos)?'Sunset Stage · Stand still to dance':j.name)
  }},true)
  return
 }
 goalStudio=j;yaw=0
 if(room&&!club&&!inHall&&studio!==j){dest={x:90,z:5,arrive:()=>{change(false);street(j,teach)}};return}
 if(room&&!club&&!inHall&&studio===j){dest={x:90,z:-1,arrive:()=>arriveAtLessons(teach)};return}
 if(room)change(false)
 street(j,teach)
}
function street(j,teach){
 const [x,z]=stops[j]
 navigate({x,z,arrive:()=>door(j,teach)},true)
}
function door(j,teach){
 if(unlocked(j)){
 studio=j;change(true);boards.forEach((b,k)=>b.visible=k===j)
 if(teach)dest={x:90,z:-1,arrive:()=>arriveAtLessons(teach)}
 else if(goalStudio===j)goalStudio=null
 return}
 const goal=entries.findIndex((_,k)=>count(k)<4)
 const missing=[0,1,2,3].find(n=>!cleared.has(goal*4+n))
 popup('🔒 Studio '+(j+1),studioNames[j]+' Studio','Earn your '+studioNames[j-1]+' pass to enter. '+count(j-1)+' of 4 levels cleared.','Go to '+studioNames[goal]+' · Level '+(1+goal*4+missing),()=>travel(goal,true))
}
function insideBlock(x,z){
 return barriers.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)
}
function crosses(a,b,r){
 let lo=0,hi=1
 for(const axis of ['x','z']){
  const d=b[axis]-a[axis],low=r[axis+'0'],high=r[axis+'1']
  if(Math.abs(d)<1e-8){if(a[axis]<=low||a[axis]>=high)return false;continue}
  const u=(low-a[axis])/d,v=(high-a[axis])/d
  lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
 }
 return lo<hi
}
// Cache sightlines between static corners. Only the two endpoints change on
// each new trip, even when the compass recomputes a path during a long walk.
function inDistrict(x,z){
 return x>=cityBounds.x0&&x<=cityBounds.x1&&z>=cityBounds.z0&&z<=cityBounds.z1
}
function clearSegment(a,b){
 const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),z0=Math.min(a.z,b.z),z1=Math.max(a.z,b.z)
 for(const r of barriers){
  if(x0>=r.x1||x1<=r.x0||z0>=r.z1||z1<=r.z0)continue
  if(crosses(a,b,r))return false
 }
 return true
}
const corners=barriers.flatMap(b=>[b.x0-.22,b.x1+.22].flatMap(x=>[b.z0-.22,b.z1+.22].map(z=>({x,z})))).filter(p=>inDistrict(p.x,p.z)&&!insideBlock(p.x,p.z))
let sightlines
function buildSightlines(){
 const edges=corners.map(()=>[])
 for(let i=0;i<corners.length;i++)for(let j=0;j<i;j++){
  const a=corners[i],b=corners[j]
  if(!clearSegment(a,b))continue
  const d=Math.hypot(a.x-b.x,a.z-b.z)
  edges[i].push([j,d]);edges[j].push([i,d])
 }
 return edges
}
function pathTo(a,b){
 if(clearSegment(a,b))return [b]
 sightlines??=buildSightlines()
 const costs=[],left=[],prev=[],used=[]
 for(const c of corners){
  costs.push(clearSegment(a,c)?Math.hypot(c.x-a.x,c.z-a.z):Infinity)
  left.push(Math.hypot(c.x-b.x,c.z-b.z))
 }
 // A straight line to the target is an admissible lower bound.
 for(;;){
  let i=-1,best=Infinity
  for(let j=0;j<corners.length;j++){
   if(!used[j]&&costs[j]+left[j]<best){i=j;best=costs[j]+left[j]}
  }
  if(i<0)return []
  if(clearSegment(corners[i],b)){
   const route=[b]
   for(;i!==undefined;i=prev[i])route.unshift(corners[i])
   return route
  }
  used[i]=true
  for(const [j,d] of sightlines[i]){
   if(costs[i]+d>=costs[j])continue
   costs[j]=costs[i]+d;prev[j]=i
  }
 }
}
function navigate(target,guided=false){
 if(room){dest=target;return}
 if(!inDistrict(target.x,target.z)||insideBlock(target.x,target.z))return
 const path=pathTo(pos,target)
 function next(){
  const p=path.shift()
  if(!p)return
  dest=path.length?{...p,arrive:next}:target
  if(guided)yaw=Math.atan2(pos.x-p.x,pos.z-p.z)
 }
 next()
}
const stops=[...xs.map(x=>[x,-3.45]),...westStudios.map(({x,z})=>[x,z]),[5,-3.45],[-8.5,13.5],...marketStops,[8.5,30.3]]
const names=[...studioNames,'Vinyl Club',avatarLabel,...venues,hallName]
const clubStop=studioNames.length,editStop=clubStop+1,marketStart=editStop+1,hallStop=names.length-1
function guide(){
 dest=null;keys={};stick=[0,0]
 const [doorX,doorZ]=stops[inHall?hallStop:club?clubStop:studio]
 const origin=room?{x:doorX,z:doorZ}:pos
 if(extendedStudios)return districtMap(origin)
 const atlas=document.createElement('dialog')
 atlas.className='atlas'
 const X=x=>(x+30)*10,Z=z=>(z+6)*10
 const parcels=blocks.map(b=>'<rect x="'+X(b.x0)+'" y="'+Z(b.z0)+'" width="'+10*(b.x1-b.x0)+'" height="'+10*(b.z1-b.z0)+'" rx="7" fill="#503e66" stroke="#78608b" stroke-width="2"/>').join('')
 atlas.innerHTML=`<div class="atop"><strong>Groove District</strong><small>${walletLabel()} Groove Coins</small><button aria-label="Close map">×</button></div>
 <div class="blocks"></div>
 <div class="cityPlan"><svg viewBox="0 0 700 540" preserveAspectRatio="none">
 <path d="M0 170H700 M0 325H700 M0 490H700 M135 170V490 M300 170V490 M575 170V490" stroke="#464e6c" stroke-width="52" fill="none"/>
 <path d="M0 170H700 M0 325H700 M0 490H700 M135 170V490 M300 170V490 M575 170V490" stroke="#edc074" stroke-width="2" stroke-dasharray="10 10" fill="none"/>
 ${parcels}<circle cx="300" cy="80" r="40" fill="#30243e" stroke="#ffca66" stroke-width="3"/>
 <g fill="#efe6ff" font-size="19" font-family="system-ui" font-weight="700" text-anchor="middle"><text x="300" y="86">Plaza</text><text x="300" y="371">M A R K E T　 S T R E E T</text><text x="300" y="529">S O U T H　 A V E</text></g>
 <path id="routeLine" fill="none" stroke="#70ffde" stroke-width="6" stroke-linejoin="round" stroke-dasharray="10 5"/></svg>
 <span id="pin" style="left:${X(origin.x)/7}%;top:${Z(origin.z)/5.4}%">●</span></div>
 <div class="atop"><small>● You are here</small><button id="closetRoute" class="mirrorLabel"></button></div>
 <div id="summary"></div><button class="gold" id="travelTo">Take Me There</button>`
 document.body.append(atlas)
 atlas.onclose=()=>atlas.remove()
 if(!room||club){
  const btn=document.createElement('button')
  const pin=document.createElement('span')
  pin.textContent='B'
  pin.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-50%);background:#46ffdf;color:#211937;border-radius:50%;font:bold 12px/20px system-ui;width:20px;text-align:center;z-index:3'
  function locate(){
   const v=fluxVisit(Date.now())
   pin.style.left=X(v.inside?5:v.x)/7+'%'
   pin.style.top=Z(v.inside?-3.45:v.z)/5.4+'%'
   btn.textContent=v.inside?'Backpack · Vinyl Club':v.x===-8.5&&v.z===22.8?'Backpack · Café':'Talk to Backpack'
  }
  locate()
  const ticker=setInterval(locate,400)
  atlas.addEventListener('close',()=>clearInterval(ticker),{once:true})
  atlas.querySelector('.cityPlan').append(pin)
  btn.style.color=mint
  btn.onclick=()=>{atlas.close();challengeFlux()}
  atlas.querySelector('#closetRoute').previousElementSibling.replaceWith(btn)
 }
 if(!room||club){
  const marker=document.createElement('span'),button=document.createElement('button')
  marker.textContent='D'
  marker.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-50%);background:#ff808d;color:#211937;border-radius:50%;font:bold 12px/20px system-ui;width:20px;text-align:center;z-index:3'
  button.style.color='#ff949e'
  button.onclick=()=>{atlas.close();challengeDeal()}
  function locateDeal(){
   const v=dealVisit(Date.now())
   marker.style.left=X(v.inside?5:v.x)/7+'%'
   marker.style.top=Z(v.inside?-3.45:v.z)/5.4+'%'
   button.textContent=v.inside?'Dead Fool · Vinyl Club':'Dead Fool'
  }
  locateDeal()
  const ticker=setInterval(locateDeal,400)
  atlas.addEventListener('close',()=>clearInterval(ticker),{once:true})
  atlas.querySelector('.cityPlan').append(marker)
  atlas.querySelector('#closetRoute').before(button)
 }
 if(visits&&!room){
  for(const w of walkers){
   const marker=document.createElement('button'),k=w.crew,p=w.actor.base.position
   // Keep touch targets in the street rows, clear of the storefront buttons.
   const compact=innerHeight<600, row=compact?18:p.z>18?61:p.z>7?30:15
   marker.textContent='★ '+tributeNames[k]
   marker.style.cssText='position:absolute;width:auto;min-height:28px;padding:4px 7px;color:#ffce62;z-index:4;transform:translate(-50%,-50%);left:'+(compact?(w===walkers[0]?23:77):clamp(X(p.x)/7,15,85))+'%;top:'+row+'%'
   marker.onclick=()=>{atlas.close();visitBattle(k)}
   atlas.querySelector('.cityPlan').append(marker)
  }
 }
 atlas.querySelector('button').onclick=()=>atlas.close()
 const buttons=[]
 if(tour){
  const tips=document.createElement('button')
  tips.textContent='Ask Jazzy';tips.style.color='#ff90ca'
  tips.onclick=()=>{atlas.close();tour.help()}
  atlas.querySelector('#closetRoute').before(tips)
 }
 function pick(j){
  const locked=j<clubStop&&!unlocked(j)
  const k=locked?studioNames.findIndex((_,n)=>count(n)<4):j
  const [x,z]=stops[k]
  const levels='Levels '+(4*j+1)+'–'+(4*j+4)+' · '
  const details=j<clubStop?levels+(locked?'Earn the '+studioNames[j-1]+' pass to enter':count(j)+'/4 cleared'+starSummary(j)):['DJ listening station','Appearance, wardrobe and moves','Free fruit bowl · +40 stamina','Try on tops and jackets','Try on shoes','Try on hats','Try on pants and shorts','Six crew galleries · Under construction'][j-clubStop]
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===j)))
  atlas.querySelector('#routeLine').setAttribute('d',[origin,...pathTo(origin,{x,z})].map((p,i)=>(i?'L':'M')+X(p.x)+' '+Z(p.z)).join(' '))
  atlas.querySelector('#summary').classList.toggle('mirrorLabel',j===editStop)
  atlas.querySelector('#summary').textContent=names[j]+(j<clubStop?' Studio':'')+' · '+details
  const go=atlas.querySelector('#travelTo')
  go.textContent=locked?'Find next lesson':'Take Me There'
  go.onclick=()=>{
   atlas.close()
   walkToStop(k)
  }
 }
 const northern=[2,1,0,clubStop,3,4,5]
 const market=[...westStudios.map(w=>w.index),...venues.map((_,k)=>marketStart+k),hallStop]
 for(const j of [...northern,editStop,...market]){
  const b=j===editStop?atlas.querySelector('#closetRoute'):document.createElement('button')
  b.textContent=(j<clubStop?(unlocked(j)?count(j)===4?'✓ ':'':'🔒 '):'')+names[j]
  b.onclick=()=>pick(j);buttons[j]=b
  if(northern.includes(j))atlas.querySelector('.blocks').append(b)
  if(market.includes(j)){
   if(j===hallStop)b.style.cssText='left:43%;top:78%;width:32%;border-color:#ffcd62'
   else{
    b.style.left=[13,38,63,87,74][j-marketStart]+'%'
    b.style.borderColor=marketColors[j-marketStart]
    if(j===hallStop-1){b.style.top='78%';b.style.width='27%'}
   }
   atlas.querySelector('.cityPlan').append(b)
  }
 }
 pick(inHall?hallStop:room?club?clubStop:studio:goalStudio??marketStart)
 atlas.showModal()
}
// The expanded district uses one world transform for the street plan, moving
// dancers, route and buttons. The extra margin includes the northern marquees.
function districtMap(origin){
 const atlas=document.createElement('dialog')
 atlas.className='atlas districtAtlas'
 atlas.setAttribute('aria-label','Groove District map')
 const X=x=>(x+33)*10,Z=z=>(z+12)*10
 const place=(el,x,z)=>{
  el.style.left=X(x)/12+'%'
  el.style.top=Z(z)/10.4+'%'
 }
 const roads=[...[11,26.5,43,63.5,81].map(z=>'M45 '+Z(z)+'H1150'),
  ...[-16.5,0,27.5].map(x=>'M'+X(x)+' 230V550'),
  ...[43.5,62.5].map(x=>'M'+X(x)+' 100V930'),
  ...[-11.5,25].map(x=>'M'+X(x)+' 550V930'),'M395 755V930'].join(' ')
 const architecture=blocks.map(({x0,x1,z0,z1},i)=>{
  const x=X(x0)+5,y=Z(z0)+5,w=10*(x1-x0)-10,h=10*(z1-z0)-10
  const color=westStudios.find(w=>w.slot===i)?.tint??'#80709f'
  return '<g transform="translate('+x+' '+y+')"><rect y="9" width="'+w+'" height="'+h+'" fill="#110f21" rx="7"/><rect width="'+w+'" height="'+h+'" fill="#41395e" stroke="'+color+'" stroke-width="3" rx="7"/><path d="M8 12H'+(w-8)+'" stroke="'+color+'" stroke-width="5"/><rect x="12" y="23" width="20" height="16" rx="2" fill="#63557c"/></g>'
 }).join('')
 const spots=[...stops,...landmarks.map(({x,z})=>[x,z])]
 const types=['Studios','Shops','Explore']
 const colors=['#7cf2e3','#deb0ff','#ffcf72']
 const icons={
  record:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M8 12q0-3 3-4',
  mirror:'M17 9a5 6 0 1 1-10 0 5 6 0 1 1 10 0 M4 9a8 9 0 1 0 16 0 M12 18v3M8 21h8',
  cafe:'M4 6h13v7a6 5 0 0 1-6 5h-1a6 5 0 0 1-6-5z M17 7h2a3 3 0 0 1 0 6h-2 M4 21h14',
  top:'M8 4a4 4 0 0 0 8 0l6 4-3 4-2-1v9H7v-9l-2 1-3-4Z',
  shoe:'M4 6h3l3 3 3-1 3 4 5 1v5H3Z M3 15h18',
  hat:'M4 14v-2a7 7 0 1 1 14 0v2 M4 14h14l4 3H4Z M11 5q3 4 2 9',
  pants:'M6 4h12l2 16h-6l-2-9-2 9H4Z M6 8h12',
  hall:'M3 9l9-6 9 6H3 M6 12v6M12 12v6M18 12v6M3 21h18',
  fountain:'M12 16V5M12 11Q8 1 3 7M12 11q4-10 9-4M5 11q5-1 7 6M19 11q-5-1-7 6 M3 17h18l-4 4H7Z',
  tree:'M12 2 5 11h3l-5 6h18l-5-6h3ZM12 17v5',
  stage:'M2 12h4l3-8 5 16 3-8h5',
  theater:'M2 4h20v16H2Z M2 9h20 M2 15h20 M7 4v5 M12 4v5 M17 4v5 M7 15v5 M12 15v5 M17 15v5',
  lock:'M6 10h12v10H6Z M8 10V7a4 4 0 0 1 8 0v3',
  check:'M4 12l5 5L20 6'
 }
 const icon=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'
 const glyphs=['record','mirror','cafe','top','shoe','hat','pants','hall','fountain','tree','stage','theater']
 const labels=[...names,...landmarks.map(p=>p.name)]
 const other=['Vinyl listening station','Appearance and wardrobe','Free fruit bowl · +40 stamina','Tops and jackets','Shoes','Hats','Pants and shorts','Six crew galleries · Under construction','Roundabout fountain','Garden paths','MC Hype · Top 3 on the hour','Free screenings · Market Street']
 const category=j=>j<clubStop?0:j>=editStop&&j<hallStop?1:2
 const first=studioNames.findIndex((_,j)=>count(j)<4)
 const current=inHall?hallStop:room?club?clubStop:studio:goalStudio??(first===-1?xs.length:first)
 const plaza=xs.concat(5).map(x=>'<rect x="'+(X(x)-41)+'" y="32" rx="9" width="82" height="87" fill="#41365b" stroke="#716697" stroke-width="3"/>').join('')
 const trees=[[285,645],[320,674],[348,635],[441,685],[473,635],[516,660],[264,692],[499,693]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="14" fill="#318470" stroke="#62bfa0" stroke-width="4"/>').join('')
 atlas.innerHTML=`<div class="districtTitle"><h2>Groove District</h2><span>${walletLabel()} coins</span><button type="button" aria-label="Close map">×</button></div>
 <section class="mapBlock">
 <div class="cityPlan"><svg class="parcelMap" viewBox="0 0 1200 1040" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <pattern id="graphLines" width="29" height="29" patternUnits="userSpaceOnUse"><path d="M0 0H29V29" fill="none" stroke="#393257" stroke-width="2"/></pattern>
 <path id="districtStreets" d="${roads}" stroke-linecap="round"/>
 </defs>
 <rect width="1200" height="1040" fill="url(#graphLines)"/>
 <use href="#districtStreets" stroke="#524d70" stroke-width="58"/>
 <use href="#districtStreets" stroke="#29263f" stroke-width="48"/>
 <use href="#districtStreets" stroke="#aa8f62" stroke-width="3" stroke-dasharray="13 14"/>
 ${plaza}${architecture}
 <circle cx="330" cy="147" r="38" fill="#372843" stroke="#ffcf72" stroke-width="4"/>
 <circle cx="330" cy="147" r="23" fill="none" stroke="#ffcf72" stroke-width="3"/>
 <circle cx="860" cy="470" r="77" fill="#22283d" stroke="#836676" stroke-width="14"/>
 <circle cx="860" cy="470" r="58" fill="#216682" stroke="#69dffb" stroke-width="6"/>
 <circle cx="860" cy="470" r="34" fill="#213658" stroke="#46bde7" stroke-width="4"/>
 <rect x="250" y="618" width="290" height="89" rx="34" fill="#1c524c" stroke="#64c49c" stroke-width="3"/>
 <path d="M250 660H540M395 618V707" stroke="#7bc5a1" stroke-width="8"/>${trees}
 <rect x="426" y="811" width="119" height="78" rx="7" fill="#6c355e" stroke="#ee8bb5" stroke-width="5"/>
 <path d="M435 831H536M435 869H536M461 816V884M510 816V884" stroke="#b06194" stroke-width="4"/>
 <g fill="#d1cced" font-size="19" font-weight="800" letter-spacing="4" text-anchor="middle">
  <text x="308" y="391">MARKET STREET</text><text x="917" y="937">SOUTH AVE</text>
 </g>
 <path id="routeLine" fill="none" stroke="#7cf2e3" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 18"/>
 </svg><span id="pin" aria-label="Your location"></span></div>
 <div class="mapLegend"><span>You</span><span>Studios</span><span>Shops</span><span>Explore</span></div>
 </section>
 <section class="mapDirectory"><div class="mapTabs"></div><div class="mapOptions"></div></section>
 <div class="mapFooter"><div id="summary" aria-live="polite"><b></b><span></span></div><button class="gold" id="travelTo">Take Me There</button></div>`
 document.body.append(atlas)
 atlas.onclose=()=>atlas.remove()
 const find=q=>atlas.querySelector(q)
 const plan=find('.cityPlan'),list=find('.mapOptions'),go=find('#travelTo')
 place(find('#pin'),origin.x,origin.z)
 find('button').onclick=()=>atlas.close()
 const create=(parent,cls,html,click)=>{
  const b=document.createElement('button')
  b.className=cls;b.innerHTML=html;b.onclick=click;parent.append(b)
  return b
 }
 const tabs=types.map((name,kind)=>create(find('.mapTabs'),'mapTab',name,()=>{
  if(kind!==active)pick(kind===0?first<0?0:first:kind===1?marketStart:hallStop+1)
 }))
 let active=-1
 const options=[],pins=[]
 // Anchor the icon to the building or attraction. Route endpoints always
 // use the exact walkable entry, including the front of the fountain.
 spots.forEach(([x,z],j)=>{
  const isStudio=j<clubStop,kind=category(j)
  const locked=isStudio&&!unlocked(j),done=isStudio&&count(j)===4
  const glyph=isStudio?j+1:icon(glyphs[j-clubStop])
  const label=labels[j],title=label+(isStudio?' Studio':'')
  const name=j===5?'Skeeter + Scooby':label
  const pin=create(plan,'mapDot',glyph,()=>pick(j))
  if(x<-19)pin.classList.add('edgeDot')
  const option=create(list,'mapOption','<i>'+glyph+'</i><span>'+name+(isStudio?'<small>Levels '+(j*4+1)+'–'+(j*4+4)+'</small>':'')+'</span>'+(locked?icon('lock'):done?icon('check'):''),()=>pick(j))
  pins.push(pin);options.push(option)
  option.dataset.group=kind
  if(j===editStop)option.id='closetRoute'
  for(const control of [pin,option]){
   control.style.setProperty('--mark',colors[kind])
   control.classList.toggle('routeLocked',locked)
   control.setAttribute('aria-label',title+(locked?' locked':done?' cleared':''))
  }
  const slot=j>=xs.length&&isStudio?westStudios[j-xs.length].slot:j===hallStop+4?6:j===hallStop?7:j===hallStop-1?8:j>=marketStart&&j<hallStop?j-marketStart+1:null
  const building=slot==null?null:blocks[slot]
  // Offset the mirror label along Market Street to clear the café marker.
  // Navigation still uses the actual storefront coordinates.
  if(j===editStop)place(pin,x-5.5,9.5)
  else place(pin,x,building?(building.z0+building.z1)/2:j===hallStop+1?35:z)
  if(j>hallStop||isStudio&&j>=xs.length){
   const caption=document.createElement('span')
   caption.className='mapCaption'
   caption.textContent=label
   pin.append(caption)
  }
 })
 function extra(kind,mark,name,action){
  const btn=create(list,'mapOption','<i>'+mark+'</i><span>'+name+'</span>',()=>{atlas.close();action()})
  btn.dataset.group=kind;btn.style.setProperty('--mark',colors[kind])
  return btn
 }
 // The preview-only rehearsal shortcut skips locks and never saves scores.
 if(testShop){
  const practice=extra(0,'↻','Practice 25–36<small>No rewards</small>',()=>openHands())
  practice.id='handsMap'
 }
 if(!room||club){
  const moving=(letter,label,color,locate,visit)=>{
   const btn=extra(2,letter,label,visit)
   btn.style.setProperty('--mark',color)
   const marker=document.createElement('span')
   marker.className='walkerPin';marker.style.background=color;marker.textContent=letter
   plan.append(marker)
   function update(){
    const v=locate(Date.now())
    place(marker,v.inside?5:v.x,v.inside?-3.45:v.z)
   }
   update()
   const timer=setInterval(update,600)
   atlas.addEventListener('close',()=>clearInterval(timer),{once:true})
  }
  moving('B','Backpack Kid',mint,fluxVisit,challengeFlux)
  moving('D','Dead Fool','#ff949e',dealVisit,challengeDeal)
 }
 if(theater)extra(2,'▶','Showtimes<small>Dance Theater</small>',()=>theater.open(true))
 if(spotlight)extra(2,'♫','Ask MC Hype<small>Sunset Stage Spotlight</small>',()=>spotlight.open())
 if(tour)extra(2,'?','Ask Jazzy',()=>tour.help())
 if(visits&&!room)for(const {crew} of walkers)extra(2,'★',tributeNames[crew],()=>visitBattle(crew))
 function pick(j){
  const kind=category(j)
  if(active!==kind){
   active=kind
   tabs.forEach((tab,k)=>tab.setAttribute('aria-pressed',String(k===active)))
   for(const row of list.children)row.hidden=Number(row.dataset.group)!==kind
   list.scrollTop=0
  }
  const locked=kind===0&&!unlocked(j),k=locked?first:j
  const [x,z]=spots[k]
  options.forEach((btn,i)=>{
   btn.setAttribute('aria-pressed',String(i===j))
   pins[i].setAttribute('aria-pressed',String(i===j))
  })
  const points=[origin,...pathTo(origin,{x,z})]
  find('#routeLine').setAttribute('d',points.map((p,i)=>(i?'L':'M')+X(p.x)+' '+Z(p.z)).join(' '))
  find('#summary b').textContent=labels[j]+(kind===0?' Studio':'')
  find('#summary span').textContent=kind===0?
   locked?'Clear '+studioNames[j-1]+' first':'Levels '+(j*4+1)+'–'+(j*4+4)+' · '+count(j)+'/4 cleared'+starSummary(j):other[j-clubStop]
  go.textContent=locked?'Find next lesson':k===clubStop&&club?'Return to club':'Take Me There'
  go.onclick=()=>{
   atlas.close()
   if(theater&&k===hallStop+4)return reachTheater()
   if(spotlight&&k===hallStop+3)return reachSunset(false,()=>spotlight.open())
   if(k>hallStop)return travel({x,z,name:labels[k],landmark:true})
   walkToStop(k)
  }
 }
 pick(current)
 atlas.showModal()
}
function walkToStop(k){
 if(k<clubStop)return travel(k,true)
 goalStudio=null
 if(club&&k===clubStop)return
 if(room)change(false)
 const [x,z]=stops[k]
 navigate({x,z,arrive:()=>{yaw=k===editStop||k>=hallStop-1?pi:0;interact(k===clubStop?4:avatarPoint+k-editStop)}},true)
}
$('map').onclick=guide
// Load the same clips for lessons, earned moves, the fitting room and the club.
// Keep rig state on the dancer so players can share motion data without sharing bones.
const studyMoves=new Map()
function loadStudy(id){
 const current=studyMoves.get(id)
 if(current&&!current.retryAt)return current.ready
 const entry={}
 entry.ready=(async()=>{
  const file=['toprock.bin','tutting.bin','partymachine.bin'][id-9]
  const view=new DataView(await danceData(file))
  const clip=id===9?decodeAction(view):decodeWristClip(view,id===10?1.78:.09)
  if(clip.beats!==32||clip.size!==512||id===9&&4+clip.size*182!==view.byteLength)throw Error('Invalid studio move')
  entry.clip=clip
  return clip
 })().catch(error=>{
  entry.retryAt=Date.now()+8000
  throw error
 })
 studyMoves.set(id,entry)
 return entry.ready
}
function studyRig(actor){
 if(actor.rig)return actor.rig
 if(!actor.studyRig){
  resetMove(actor)
  const nodes=skinJoints(actor)
  actor.studyRig={nodes,rest:nodes.map(n=>n.position.clone())}
 }
 return actor.studyRig
}
function playStudy(actor,move,u){
 const entry=studyMoves.get(move)
 if(!entry?.clip){
  if(!entry||entry.retryAt<Date.now()){
   studyMoves.delete(move)
   loadStudy(move).catch(()=>{})
  }
  return marchMove(actor,u)
 }
 const clip=entry.clip,rig=studyRig(actor)
 if(!clip.wrists)for(const limb of actor.limbs)limb.wrist?.quaternion.identity()
 const pickup=clip.pickup??9/16
 const t=((u%clip.beats)+clip.beats)%clip.beats
 // In free play the source cuts need a short blend at the loop seam.
 const end=clip.beats-1/16
 const at=Math.min(end,t+pickup)
 playClip(rig,clip,at)
 if(t>clip.beats-.5){
  const x=(t-clip.beats+.5)*2
  playClip(rig,clip,Math.max(0,t+pickup-clip.beats),x*x*(3-2*x))
 }
}

// Practice deep links have their own personal bests and never submit scores.
const handBests=new Map()
// Both game modes commit through the same save path. The practice link
// never calls this function or starts a server attempt.
function commitLesson(i,won,score){
 activity?.count((won?'pass':'fail')+i)
 if(won&&!cleared.has(i)){
  cleared.add(i)
  vault.setItem('districtPasses1',JSON.stringify([...cleared]))
  refreshDoors()
 }
 const stars=earnStar(i,score)
 if(stars)refreshStars()
 return stars
}

async function studioReaction(ctx,review,won){
 const token=playback
 if(!sound||!ctx||ctx.state==='closed')return
 const lines=won?['applause',...review.lines]:review.lines
 try{
  const audio=await Promise.all(lines.map(line=>clip(ctx,line)))
  if(playback!==token||!box.open||!box.classList.contains('hs-review'))return
  let t=ctx.currentTime+.03
  audio.forEach((buffer,index)=>{
   const src=ctx.createBufferSource()
   src.buffer=buffer;src.connect(ctx.destination);src.start(t)
   playing.push(src)
   t+=lines[index]==='applause'?1.22:buffer.duration+.05
  })
 }catch{ /* The review remains usable if a voice clip is unavailable. */ }
}

const handCuts=new Map(JSON.parse($('handCuts')?.textContent||'[]').map(t=>[t.level,t]))
// Only daily rivals and their replays get the extra studio recordings.
// Leave the shared playlist intact for existing multiplayer seeds.
const rivalTracks=[...instrumentals,...handCuts.values()]
// Practice, scored play and the career request must use the same recording.
function handTrack(lesson){
 return handCuts.get(lesson.level)??cutForBars(instrumentals[lesson.track-1],8)
}

const studioBests=new Map()
function studioSession(group,charts){
 const canPlay=i=>Math.floor(i/4)===group&&canPlayLesson(i,studioNames.length*4)
 let attempt=null
 return {
  studio:group,bests:studioBests,canPlay,
  passed:i=>cleared.has(i),perfect:i=>perfectLessons.has(i),
  onMenu(){quiet();box.dataset.browsing='lessons'},
  onLoad(){
   quiet()
   delete box.dataset.browsing
   streetAudio.pause()
  },
  startLesson(i){
   if(paused||signingOut||blocked||!canPlay(i)||group!==studio||!room||club||inHall)return false
   if(energyNow(state.energy,Date.now())<10)return 'You need 10 stamina. Rest here or get a free snack at Groove Café.'
   const chart=charts.find(c=>c.level===i+1)
   const track=handTrack(chart)
   run++
   const career=beginCareer({kind:'lesson',opponent:0,level:i,mask:chart.counts,bars:8,bpm:track.bpm,slug:track.slug,seed:null,target:null})
   attempt={i,career,rank:rankRequest('start',i)}
   activity?.count('start'+i)
   return true
  },
  cancelLesson(){attempt=null},
  finishLesson(i,score,taps,reviewData,ctx){
   if(!attempt||attempt.i!==i||paused||signingOut||!canPlay(i))return
   const {career,rank}=attempt
   attempt=null
   const won=score>=95,first=won&&!cleared.has(i),earned=first&&count(group)===3
   changeEnergy(-10)
   const stars=commitLesson(i,won,score)
   const ranking=recordRank(i,rank,taps)
   finishCareer(career,taps)
   const review=lessonFeedback(reviewData.hits,{...reviewData,stars,unlock:earned})
   if(won&&window.GrooveVictory){
    welcomeFit(model,wearingGift());dress(saved)
    celebrateWin({...reviewData,stars,level:i,coins:first?25:0,ranking,
     nextLevel:reviewData.next?i+2:null,unlockDance:earned?group+3:null},ctx,()=>studioReaction(ctx,review,false))
   }else studioReaction(ctx,review,won)
   if(earned&&!window.GrooveVictory){
    welcomeFit(model,wearingGift());dress(saved);celebrationStart=time
    moveAward(group+3)
   }
   return review
  },
  leaveStudio(next,guided){
   if(guided&&next!=null&&unlocked(next))return travel(next,true)
   box.close();goalStudio=next;change(false)
  }
 }
}

async function openHands(level,group=null){
 if(!extendedStudios||!instrumentals.length||paused||signingOut||inDuel||match||tour?.active)return
 dest=null;keys={};stick=[0,0]
 if(club)stopMusic()
 delete box.dataset.browsing
 quiet();streetAudio.pause()
 if(!box.open)box.showModal()
 const version=++run
 box.innerHTML='<p>Opening two-hand studio…</p><button>Close</button>'
 box.querySelector('button').onclick=()=>box.close()
 try{
  const {openStudio,lessons:charts}=await import('/groove/guest/hands.js')
  if(!box.open||run!==version)return
  handSession=openStudio({
   box,level,trackFor:handTrack,sound,reduceMotion,ensembleReady,
   ...(group==null?{bests:handBests}:studioSession(group,charts)),
   judgeTap,timingCell,roundScore,lessonFeedback,readEdit,loadCount,musicalIntro,prepareLessonAudio,watchLessonClock,lessonDeadline,
   loadTutting:()=>loadStudy(10),
   loadPartyMachine:()=>loadStudy(11),
   loadTopRock:()=>loadStudy(9),
   startDancer:(clock,clip)=>{
    stagePlayer(true)
    if(clip){
     handClip={...clip,rig:studyRig(cast[0])}
    }
    boards[studio].visible=false
    you.base.visible=npcs[2].base.visible=false
    danceClock=clock
   },
   stopDancer:()=>{boards[studio].visible=true;endStage()}
  })
 }catch{
  if(box.open&&run===version)popup('Two-hand studio','Couldn’t open the studio','Check your connection and try again.','Retry',()=>openHands(level,group))
 }
}
function canPlayLesson(i,total=catalog.length){
 if(!Number.isInteger(i)||i<0||i>=total)return false
 for(let level=0;level<i;level++)if(!cleared.has(level))return false
 return true
}
function lessons(){
 // Menu buttons also pass a click event. Only missions request a specific level.
 openLessonMenu()
}
function openLessonMenu(level){
 // A fast reopen can beat the dialog's queued close event.
 if(!box.open&&(handSession||danceClock||ac))resetLessonDialog()
 const targeted=Math.floor(level/4)===studio&&canPlayLesson(level,studioNames.length*4)
 if(extendedStudios&&studio>=6)return openHands(targeted?level+1:undefined,studio)
 box.dataset.browsing='lessons'
 if(targeted)return lessonDetail(level)
 const start=studio*4
 const items=catalog.slice(start,start+4).map(([name,bpm,mask,hint,pass],n)=>{
  const i=start+n,locked=!canPlayLesson(i)
  const icon=locked?'🔒 ':perfectLessons.has(i)?'★ ':cleared.has(i)?'✓ ':''
  const detail=locked?'Score '+catalog[i-1][4]+' on Level '+i+' to unlock':hint+' · '+tempoLabel(bpm)+' · Pass at '+pass
  return [icon+(i+1)+' · '+name,[instrumentals[i]?.artist,detail].filter(Boolean).join(' · ')]
 })
 selection(moves[studio]+' Studio · '+count(studio)+'/4 · '+(count(studio)===4?'Move unlocked':'Pass all 4 to earn this move'),'Choose a level',items,n=>lessonDetail(start+n))
 box.querySelectorAll('.pick').forEach((button,n)=>{button.disabled=!canPlayLesson(start+n)})
}
function lessonDetail(i){
 if(!canPlayLesson(i))return
 const [name,bpm,mask,hint,pass]=catalog[i]
 const credit=instrumentals[i]?.artist
 popup('Level '+(i+1)+' · 10 stamina · '+tempoLabel(bpm),name,(credit?credit+'<br>':'')+'Listen to the pattern. After 5, 6, 7, 8, repeat it '+(i<12?'four':'eight')+' times. Score '+pass+' to pass.','Start lesson',()=>lesson(i))
 $('go').insertAdjacentHTML('beforebegin','<p style="color:#55ffda;font-size:19px">'+[...mask].map((n,j)=>n==='0'?'·':j%2?'&':j/2+1).join('　')+'</p>')
}

let battle=0,lastKey=-1
const cast=[dancer(-1.43,2,gold,'#af6349','#2a1724',true),dancer(1.43,2,mint,'#774035',navy),dancer(1.43,2,pink,'#d68a5a','#492148'),dancer(1.43,2,gold,'#af6349','#2a1724',extendedStudios)]
setLook(cast[1],2);setLook(cast[2],1)
cast.forEach((a,j)=>{a.base.visible=false;a.base.rotation.y=j?-.21:.21})
const starters=[
 ['Dante','Bassline',1,1,2,2,1,1,0,1,'#d32249','#ffcf76','#212532'],
 ['Kai','Velocity',1,3,1,0,1,1,3,0,'#3153e0','#12265b','#162237'],
 ['Miles','Crate digger',1,0,1,1,3,2,1,1,'#bad745','#293d41','#473e31'],
 ['Zara','80s Aerobics',2,5,2,3,7,1,0,0,'#ff347d','#21e4d6','#432272'],
 ['Imani','Sunburst',2,0,1,2,5,1,0,1,'#ff7840','#962655','#391d45'],
 ['Jade','Night run',2,4,0,0,6,1,2,0,'#34224d','#027e84','#171729']
].map(([name,kit,look,skin,height,build,hair,hat,shoes,chain,color,sleeve,pant],j)=>({name,kit,color,sleeve,pant,style:{hairTone:[1,4,2,0,2,6][j],kitTone:0,look,skin,height,build,hair,hat,shoes,chain,bottom:0,outfit:11+j}}))
const freeFits=['Street gold','70s funk','90s hip-hop','Modern mint']
const suits=[...freeFits,...moves.map(m=>m+' edition'),'Midnight zoot suit',...starters.map(p=>p.kit)]
const shades=[gold,'#f4562a','#5758bc',mint,'#ec487b','#33b4ff','#8cfb6e','#ff9855','#b687ff','#e8f7ff','#292350',...starters.map(p=>p.color)]
suits.push(...goods.slice(0,3).map(g=>g[0]))
shades.push(...goods.slice(0,3).map(g=>g[4]))
suits.push(giftNames.jacket,giftNames.suit,'White T-shirt')
shades.push('#ec47b3','#ffad26','#f9f9f8')
const fields={
 face:['Classic','Round','Square','Heart','Oval','Diamond'],
 look:['Neutral','Masculine','Feminine'],skin:['Cocoa','Umber','Caramel','Honey','Tan','Peach'],
 build:['Slim','Regular','Broad','Curvy'],
 hair:['Crop','Curls','Long','Buzz','Waves','High puff','Ponytail','Rocker','Mohawk','Mullet','Jerry Curl','Gumby'],
 hairTone:['Natural','Midnight','Chestnut','Honey','Silver','Cherry','Lagoon','Orchid','Rose'],
 hat:['Cap','No hat','Bucket','Star cap',goods[5][0],goods[6][0],giftNames.cap,...[7,8].flatMap(id=>hatVariants(id).map(name=>goods[id][0]+' · '+name))],
 outfit:suits,bottom:['Match outfit',...goods.filter(g=>g[1]==='bottom').map(g=>g[0]),'Blue jeans'],
 kitTone:['Original','Ink','Crimson','Gold','Mint','Violet','Hot pink','Cloud','Blue'],
 shoes:['Cream','Black','Pink','Aqua',goods[3][0],goods[4][0],goods[9][0],goods[10][0],'Flip-flops'],
 chain:['None','Gold chain','Star pendant','Diamond rope']
}
const skinPalette=['#52322a','#774035','#af6349','#d58b58','#e9ab77','#ffceae']
const hairPalette=[null,'#16121d','#77391f','#efb94e','#deddeb','#db304c','#35d1d6','#9562ee','#fd76b8']
const topPalette=[null,'#101628','#fa485d','#ffc34c','#22dfc7','#9249f3','#f63c95','#f2f6ff','#2278e9']
const appearanceKeys=['face','look','skin','build','hair','hairTone']
const measures={
 heightInches:{name:'Height',min:60,max:84,read:o=>o.heightInches??[64,72,78][o.height],
  format:n=>Math.floor(n/12)+'′ '+n%12+'″',spoken:n=>Math.floor(n/12)+' feet '+n%12+(n%12===1?' inch':' inches')},
 weightLb:{name:'Weight',min:90,max:300,read:o=>o.weightLb??165,format:n=>n+' lb',spoken:n=>n+' pounds'}
}
function setMeasure(o,key,value){
 const {min,max}=measures[key]
 o[key]=Math.max(min,Math.min(max,Math.round(value)))
 // Older clients still need the closest height preset.
 if(key==='heightInches')o.height=o[key]<68?0:o[key]>75?2:1
}
function applyMeasurements(actor,o){
 // Keep the original scales until a returning dancer changes height.
 const y=o.heightInches===undefined?[.89,1,1.085][o.height]:o.heightInches/72
 const mass=measures.weightLb.read(o)/165,width=mass**.4,depth=mass**.45
 actor.base.scale.set([.89,1,1.12,1.025][o.build]*width,y,depth)
 // Always start from the fitted face so dragging never compounds the scale.
 const shape=actor.headShape,stretch=o.heightInches===undefined?1:y
 // Let head size vary gently with height while preserving the face and hat proportions.
 const headSize=stretch**.35
 actor.head.scale.set(shape.x*headSize/width,shape.y*headSize/stretch,shape.z*headSize/depth)
 for(const {foot} of actor.limbs)foot.scale.set(width**-.7,1,depth**-.7)
}
function randomizeAppearance(style){
 for(const key of appearanceKeys)style[key]=Math.floor(Math.random()*fields[key].length)
 for(const [key,{min,max}] of Object.entries(measures))setMeasure(style,key,min+Math.floor(Math.random()*(max-min+1)))
}
// Free items formerly bundled with presets remain available to returning dancers.
function wardrobeChoices(style,key){
 return fields[key].flatMap((label,i)=>{
  if(style[key]!==i){
   if(key==='bottom'&&i===0&&style.outfit===basics.outfit)return []
   if(style.baseKit&&((key==='outfit'&&(i<4||i>=11&&i<=16))||
     (key==='hat'&&(i===0||i===2))||(key==='shoes'&&i<4)||(key==='chain'&&i===1)))return []
   if(restriction({...basics,[key]:i}))return []
  }
  return [[i,label]]
 })
}
let battlePoints=Number(vault.getItem('districtBattle1'))||0
const giftCoins=()=>(guest?0:gifts?.coins||0)+(careerData?.coins||0)
const coins=()=>coinBalance(state)+giftCoins()
const walletLabel=()=>unlimitedCoins?'Unlimited':coinText(coins())
const balance=()=>battlePoints+cleared.size*25
function reward(n){
 const before=balance();battlePoints+=n
 try{vault.setItem('districtBattle1',battlePoints)}catch{}
 return ' +'+n+' Groove Coins'+(before<50&&balance()>=50?' · Star cap unlocked!':before<100&&balance()>=100?' · Star pendant unlocked!':'')
}
const defaults={face:0,hairTone:0,kitTone:0,bottom:0,look:0,skin:2,height:1,build:1,hair:0,hat:0,outfit:0,shoes:0,chain:1}
let saved={...defaults,...JSON.parse(vault.getItem('districtStyle1')||'{}')},draft,pose=0,moveStart=0
const mirror=new T.Scene(),glass=new T.PerspectiveCamera(39,1,.1,25)
mirror.background=new T.Color('#30234b')
mirror.add(new T.HemisphereLight(0xfff7ff,0xffbcbd,2))
const keyLight=new T.DirectionalLight(0xffeccc,2.2);keyLight.position.set(3,5,4);mirror.add(keyLight)
const model=dancer(0,0,gold,'#af6349',navy,extendedStudios);mirror.add(model.base)
// The animation library plants soles at zero. Keep the entire sandal visible.
C(mirror,'#554274',0,-.072,0,6,.1,6)
C(mirror,'#2c1f42',0,-.02,0,2.75,.04,2.75)
const vanity=group(mirror)
for(let i of [-1,1])for(let j=0;j<8;j++)S(vanity,cream,1.36*i,.1+j*.41,-.5,.113,.113,.113,true)
const view=new T.WebGLRenderer({antialias:true});view.setPixelRatio(Math.min(2.5,Math.max(1.5,devicePixelRatio)))
// Bake the teased layers into one shared, vertex-coloured mesh.
let rockerGeo
function rockerHair(parent){
 if(!rockerGeo){
 const points=[],colors=[],tri=[]
 function curl(path,width,tint,flat=.64){
 const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p))),N=20,M=10
 const frames=curve.computeFrenetFrames(N,false),base=points.length/3
 const shade=new T.Color(tint)
 for(let j=0;j<=N;j++){
 const t=j/N,center=curve.getPointAt(t)
 const rad=width*(.62+.49*Math.sin(pi*t))*(1-.995*Math.pow(t,3))
 for(let k=0;k<M;k++){
 const u=k*2*pi/M
 const v=center.clone().addScaledVector(frames.normals[j],rad*Math.cos(u)).addScaledVector(frames.binormals[j],rad*flat*Math.sin(u))
 points.push(v.x,v.y,v.z)
 const l=(.62+.48*Math.sin(t*2.2))*(.93+.1*Math.cos(3*u))
 colors.push(shade.r*l,shade.g*l,shade.b*l)
 const a=base+j*M+k,b=base+j*M+(k+1)%M
 if(j<N)tri.push(a,b,a+M,b,b+M,a+M)
 }
 }
 }
 const tones=['#b17b43','#e3b77e','#ffdb99','#996337','#ffedbf']
 for(const sign of [-1,1]){
 for(let j=0;j<13;j++){
 const u=j/12,side=Math.cos((u-.42)*1.96),z=.15-.42*u
 const x=sign*(.23+.058*Math.cos(j*2.7))*side
 curl([[.03*sign,.147,-.018],[x*.67,.224+.05*Math.sin(j*1.7),z*.62],[x,.11,z],[x*1.08,.005,z-.019],[x*.95,-.121,z],[x*1.15,-.21-.078*Math.cos(j*1.83),z+.022],[x*1.31,-.29-.107*Math.cos(j*1.83),z+.056]],.069,tones[(j+1)%5],.8)
 }
 for(let j=0;j<10;j++){
 const x=sign*(.196+.017*j)
 curl([[.052*sign,.173,.065],[x*.9,.259-.014*j,.119],[x,.134,.156-j*.015],[x+.036*sign,.032,.144-j*.016],[x,-.09,.143-j*.015],[x+.047*sign,-.172,.15-j*.012],[x+.063*sign,-.268+.021*j,.174-j*.012]],.024,tones[j%5])
 }
 }
 for(let j=0;j<11;j++){
 const x=(j-5)*.042
 curl([[0,.14,-.07],[x*.65,.248,-.156],[x,.087,-.221],[x+.03,-.102,-.236],[x-.009,-.243,-.215],[x*1.36,-.397+.06*Math.sin(j*2),-.254]],.069,tones[j%5],.94)
 }
 for(let j=0;j<16;j++){
 const h=.30+.068*Math.sin(j*.49)
 curl([[.099,.088,.109],[.087,.215,.13-j*.014],[-.01,h,.107-j*.016],[-.144,h-.037,.097-j*.017],[-.233,h-.098,.105-j*.019],[-.305,.156+.012*j,.099-j*.02]],.034,tones[(j+2)%5])
 }
 for(let j=0;j<5;j++)curl([[.106,.133,.118],[.071,.194+j*.018,.18],[-.051,.181+j*.022,.181],[-.136,.124+.019*j,.152],[-.21,.084+.021*j,.162]],.029,tones[j])
 for(let j=0;j<21;j++){
 const i=j%2?1:-1,u=j/21
 curl([[i*.064,.156,.084],[i*.153,.22+.055*Math.sin(j),.056],[i*(.243+.041*Math.cos(j)),.142,.04-u*.15],[i*.312,.039,.022-u*.16],[i*.269,-.089,.025-u*.16],[i*.33,-.18+.084*Math.sin(j),.052-u*.14],[i*.27,-.32-.091*Math.sin(j),.095-u*.127]],.018,tones[j%5])
 }
 rockerGeo=new T.BufferGeometry()
 rockerGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));rockerGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));rockerGeo.setIndex(tri);rockerGeo.computeVertexNormals()
 }
 const hairMesh=new T.Mesh(rockerGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:.63,side:T.DoubleSide}))
 parent.add(hairMesh);return hairMesh
}

// These cuts are built once in head space, from millimetres. A single sculpt
// feeds both the fallback renderer and the head joint of the batched skin.
const hairCuts=new Map()
function hairGeometry(style,covered){
 const key=style*2+Number(covered)
 if(hairCuts.has(key))return hairCuts.get(key)
 const xyz=[],rgb=[],idx=[]
 function rings(rows,sides,point){
  for(let j=0;j<=rows;j++){
   const start=xyz.length/3
   for(let k=0;k<sides;k++){
    const [x,y,z,l]=point(j,2*pi*k/sides,j/rows)
    xyz.push(x/1000,y/1000,z/1000);rgb.push(l,l,l)
    const i=start+k,b=start+(k+1)%sides
    if(j<rows)idx.push(i,b,i+sides,b,b+sides,i+sides)
   }
  }
 }
 function lock(path,width,light=1,steps=6,sides=7){
  const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p)))
  const frames=curve.computeFrenetFrames(steps,false),centers=curve.getSpacedPoints(steps)
  rings(steps,sides,(j,u,t)=>{
   const radius=width*(.82+.24*Math.sin(pi*t))*(1-.985*t**3)
   const v=centers[j].clone().addScaledVector(frames.normals[j],radius*Math.cos(u)).addScaledVector(frames.binormals[j],radius*Math.sin(u))
   return [v.x,v.y,v.z,light*(.6+.55*Math.sin(t*2.4))*(.94+.1*Math.sin(u*3))]
  })
 }
 if(style===8){
  // Narrow, continuous ridge of swept tufts from the hairline to the nape.
  lock([[0,68,133],[0,105,152],[0,183,73],[0,187,-62],[0,71,-159],[0,-96,-140]],34,.76,18)
  for(let i=0;i<=14;i++){
   const a=.53+i*.212,y=166*Math.sin(a),z=149*Math.cos(a)
   const sweep=56+87*Math.sin(a*.97),dy=sweep*Math.sin(a),dz=.6*sweep*Math.cos(a)-50
   lock([[0,y,z],[0,y+dy*.5,z+dz*.28],[8*Math.sin(i*2),y+dy+13*Math.sin(i*2.6),z+dz]],42-12*i/14,1+.2*Math.cos(i))
   for(const d of [-1,1])lock([[d*22,y,z],[d*34,y+dy*.36,z+dz*.33],[d*24,y+dy*.78,z+dz]],16,.8+.27*Math.sin(i*3+d),4,5)
  }
 }else if(style===9){
  // Short brushed-back quiff and cropped temples above a long feathered tail.
  if(!covered){
   for(let i=-4;i<=4;i++){
    const u=i*.28
    lock([[i*17,177,-63],[128*Math.sin(u),123,-160*Math.cos(u)],[142*Math.sin(u),32,-196*Math.cos(u)],[142*Math.sin(u),-51,-188*Math.cos(u)]],30,.86+.17*Math.sin(i*2))
    const x=i*26,y=224-.004*x*x
    lock([[x*.86,104,108],[x,150-4*Math.abs(i),148-3*i*i],[x+8,y,96],[x-9,y+4,12],[x*.96,y-73,-133]],34,1+.16*Math.sin(i*2),9)
   }
   for(const d of [-1,1])for(let i=0;i<4;i++)
    lock([[d*94,90+i*14,71],[d*129,65+i*22,-26],[d*112,24+i*14,-140]],25,.9+i*.08)
  }
  for(let i=-7;i<=7;i++){
   const a=i*.204,x=Math.sin(a),z=Math.cos(a),tip=-214-112*z-21*Math.sin(i*2)
   lock([[105*x,covered?8:97,-122*z],[133*x,-43,-163*z],[110*x,-132,-157*z-18],[133*x,-178,-145*z-57],[173*x,tip,-115*z-120+18*Math.cos(i)]],34,.95+.18*Math.cos(i*2),8)
   lock([[115*x,covered?6:65,-131*z],[150*x,-68,-179*z-8],[143*x,-135,-142*z-57],[175*x,tip*.76,-122*z-93]],22,1+.2*Math.sin(i*3))
  }
 }else if(style===10){
  // Interlocking glossy ringlets. Keep the forehead clear and tuck the roots
  // below the brim when a hat is on.
  function curl(a,x,y,z,length,r,phase){
   const path=[[x*.76,y,z*.78]]
   for(let i=0;i<=9;i++){
    const u=i*1.03+phase,dx=r*.64*Math.sin(u),out=r*.61*Math.cos(u)
    path.push([x+dx*Math.cos(a)+out*Math.sin(a),y-i*length/9,z-dx*Math.sin(a)+out*Math.cos(a)])
   }
   lock(path,r,1.03+.23*Math.sin(phase*7),10,6)
  }
  if(!covered){
   for(let i=0;i<19;i++){
    const a=i*2*pi/19,c=Math.cos(a)
    curl(a,128*Math.sin(a),159+8*Math.cos(i*2),149*c,142-56*c,24,i)
   }
   for(let i=0;i<13;i++){
    const a=i*2*pi/13
    curl(a,81*Math.sin(a),201+14*Math.sin(i*2),94*Math.cos(a),82,28,i+.3)
   }
   for(let i=0;i<5;i++)curl(i,26*Math.sin(i*1.26),222,31*Math.cos(i*1.26),72,26,i)
  }
  for(let i=-7;i<=7;i++){
   const a=i*.252,c=Math.cos(a)
   curl(pi-a,131*Math.sin(a),covered?18:52,-155*c,(covered?128:108)+92*c+21*Math.sin(i*2),23,i)
  }
 }else if(style===11){
  // Gumby fade with squared corners and a slanted, bevelled crown.
  const levels=[[129,168,66,0,.27],[140,167,103,0,.72],[141,154,137,13,.9],[140,151,254,62,1],[135,145,267,63,1.1],[115,129,270,53,1],[66,78,270,29,1],[1,1,270,0,1]]
  const box=x=>Math.sign(x)*Math.abs(x)**.56
  rings(levels.length-1,48,(j,u)=>{
   const [w,d,h,rise,shade]=levels[j],x=box(Math.sin(u)),grain=Math.sin(21*u+j*1.75)
   return [x*(w+grain),h+rise*x+grain,(d+grain)*box(Math.cos(u))-9,shade*(1+.12*grain)]
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(idx);g.computeVertexNormals()
 const n=g.attributes.position.count
 g.userData.hairPart={n,p:g.attributes.position.array,normal:g.attributes.normal.array,idx:g.index.array,
  dye:Uint16Array.from({length:n},(_,i)=>i),w:new Uint8Array(n).fill(255),hip:0}
 hairCuts.set(key,g)
 return g
}

const curveCache=new WeakMap()
function curvedCut(geo,leg){
 if(curveCache.has(geo))return curveCache.get(geo)
 const changed=geo.clone(),p=changed.attributes.position
 for(let j=0;j<p.count;j++){
 const y=p.getY(j),z=p.getZ(j)
 const band=(center,width)=>Math.exp(-(((y-center)/width)**2))
 const hip=band(-.035,.13),waist=band(.212,.101),chest=band(.46,.105)
 const thigh=T.MathUtils.smoothstep(y,-.46,-.14)
 const xScale=leg?1+.115*thigh:1+.14*hip-.105*waist+.085*chest
 const zScale=leg?1+.135*thigh:1+.16*hip-.08*waist+(z>0?.22:.045)*chest
 p.setX(j,p.getX(j)*xScale);p.setZ(j,z*zScale)
 }
 changed.computeVertexNormals();changed.computeBoundingSphere()
 curveCache.set(geo,changed);return changed
}
function fitCurves(actor){
 const original=[]
 function fit(m,leg=false){
 original.push([m,m.geometry]);m.geometry=curvedCut(m.geometry,leg)
 }
 actor.jacketFit.traverse(m=>{
 if(m.isMesh&&m.position.lengthSq()===0&&m.geometry!==cube&&m.geometry!==ball&&m.geometry!==tube)fit(m)
 })
 for(const {leg,i,arm} of actor.limbs){
 leg.position.x=i*.157;leg.userData.hip=leg.position.x
 arm.position.x+=i*.022
 fit(leg.getObjectByName('trouser'),true)
 fit(leg.getObjectByName('danceTights'),true)
 }
 return ()=>{for(const [m,geo] of original)m.geometry=geo}
}

// Welcome pieces sit on the existing bones. The selected base outfit is never rewritten.
const welcomeEffects=new Map()
const welcomeGem=new T.OctahedronGeometry(1)
const welcomeStar=new T.Shape()
for(let k=0;k<10;k++){
 const angle=pi/2+k*pi/5,size=k%2?.46:1
 welcomeStar[k?'lineTo':'moveTo'](size*Math.cos(angle),size*Math.sin(angle))
}
welcomeStar.closePath()
const welcomeBadge=new T.ShapeGeometry(welcomeStar)
const glowCanvas=document.createElement('canvas')
glowCanvas.width=glowCanvas.height=64
const paintGlow=glowCanvas.getContext('2d')
const fade=paintGlow.createRadialGradient(32,32,0,32,32,32)
fade.addColorStop(0,'white');fade.addColorStop(.25,'rgba(255,255,255,.55)');fade.addColorStop(1,'rgba(255,255,255,0)')
paintGlow.fillStyle=fade;paintGlow.fillRect(0,0,64,64)
const glowMap=new T.CanvasTexture(glowCanvas)
const motionSafe=matchMedia('(prefers-reduced-motion: reduce)')
function welcomeFit(actor,item){
 if(actor.welcome===item)return
 welcomeEffects.get(actor)?.remove()
 welcomeEffects.delete(actor)
 actor.welcome=item
 if(!item)return
 const nodes=[],lights=[],tick=[]
 function attach(parent,x=0,y=0,z=0){
  const node=group(parent,x,y,z)
  node.userData.accessory=true
  nodes.push(node)
  return node
 }
 function glow(parent,color,size,x=0,y=0,z=0){
  const m=new T.SpriteMaterial({map:glowMap,color,blending:T.AdditiveBlending,depthWrite:false})
  const sprite=new T.Sprite(m)
  lights.push(m);sprite.scale.set(size,size,1);sprite.position.set(x,y,z);parent.add(sprite)
  return sprite
 }
 if(item==='neon'||item==='fire'){
  const fire=item==='fire',hue=fire?'#ff6431':'#32fff0'
  for(const {foot,i} of actor.limbs){
   const base=attach(foot,0,-.103,.07)
   S(base,hue,0,0,0,.221,.055,.417,true)
   B(base,hue,0,.044,-.179,.115,.067,.03,true)
   const light=glow(base,hue,.62,0,.02,-.04)
   tick.push(t=>{light.material.opacity=.62+.28*Math.cos(t*7+i*1.57)})
  }
  if(fire){
   // Pool the embers in a single points draw. Store old steps in scene coordinates.
   const cloud=attach(actor.base.parent),n=32,positions=new Float32Array(n*3)
   const geo=new T.BufferGeometry(),coords=new T.BufferAttribute(positions,3)
   geo.setAttribute('position',coords)
   const sparks=new T.Points(geo,new T.PointsMaterial({map:glowMap,color:'#ff6b15',size:.52,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
   sparks.frustumCulled=false;cloud.add(sparks)
   const ages=new Float32Array(n).fill(2),v=new V()
   let previous=0,cursor=0
   tick.push(t=>{
    cloud.visible=actor.base.visible
    if(!cloud.visible)return
    const delta=t-previous;previous=t
    for(let j=0;j<n;j++){
     const age=ages[j]+=delta
     if(age>.56)coords.setY(j,-100)
     else coords.setY(j,.07+age*(.27+.07*(j%7)))
    }
    for(const {foot} of actor.limbs){
     foot.getWorldPosition(v)
     const k=cursor++%n
     coords.setXYZ(k,v.x+.08*Math.sin(k),v.y,v.z+.08*Math.cos(k));ages[k]=0
    }
    coords.needsUpdate=true
   })
   lights.push(geo,sparks.material)
  }
 }else if(item==='cap'){
  const trim=attach(actor.head,0,.071,-.004)
  C(trim,'#f4caff',0,0,0,.33,.026,.395,true)
  for(const i of [1,-1]){
   const badge=shape(trim,welcomeBadge,'#fff9ac',0,.065,i*.196,.065,.065,.065,true)
   badge.rotation.y=i===1?0:pi
   glow(trim,'#d693ff',.29,0,.06,i*.20)
  }
 }else if(item==='diamond'){
  const setting=attach(actor.jacketFit,0,.4,.237)
  shape(setting,welcomeGem,'#8eeaff',0,0,0,.075,.095,.042,true)
  const shine=shape(setting,welcomeBadge,'#ffffff',.04,.05,.052,.043,.043,.043,true)
  glow(setting,'#8ddfff',.36,0,0,.05)
  tick.push(t=>{shine.rotation.z=t;shine.scale.setScalar(.023+.044*Math.pow(Math.cos(t*2),8))})
 }else if(item==='gold'){
  const halo=attach(actor.base)
  for(let j=0;j<6;j++){
   const gem=shape(halo,welcomeGem,'#ffde5d',0,0,0,.025,.05,.025,true)
   glow(gem,'#ffd835',6)
   tick.push(t=>{
    const a=t*1.8+j*2.4,h=(t*.52+j*.39)%2.4
    gem.position.set(.6*Math.cos(a),h,.44*Math.sin(a))
    gem.scale.set(.03,.056,.03).multiplyScalar(Math.sin(pi*h/2.4))
   })
  }
 }
 welcomeEffects.set(actor,{frame(t){for(const fn of tick)fn(t)},remove(){
  for(const node of nodes)node.removeFromParent()
  for(const resource of lights)resource.dispose()
 }})
}
function customize(a){
 let undoCut=null
 const mane=rockerHair(a.head)
 const {base,body,limbs}=a
 const {head,hats,jewels,scalp,jacketFit}=a
 const clothes=[],skin=[],shoes=[]
 base.traverse(m=>{if(!m.isMesh)return
 const hex=m.material.color.getHexString()
 if(hex===gold.slice(1))clothes.push(m)
 if(hex==='af6349')skin.push(m)
 if(hex==='fff6ef')shoes.push(m)
 m.material=m.material.clone()
 })
 const curls=group(head,0,.123,-.015);curls.scale.setScalar(.345)
 for(let i=0;i<10;i++)S(curls,'#271625',Math.cos(i*.628)*.345,.015,Math.sin(i*.628)*.32,.38,.38,.35)
 const long=S(head,'#25182a',0,-.067,-.119,.328,.479,.169)
 const waves=group(head),puff=group(head),pony=group(head)
 const lock=(parent,tint,r,points)=>shape(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),17,r,8,false),tint,0,0,0,1,1,1)
 const espresso='#261424',chestnut='#492137'
 S(waves,espresso,0,-.059,-.1,.371,.622,.238)
 for(const i of [-1,1]){
 S(waves,espresso,.069*i,.125,-.006,.211,.205,.337).rotation.z=-.38*i
 for(let j=0;j<4;j++){
 const z=.09-j*.064
 lock(waves,j===1?chestnut:espresso,.044,[[.025*i,.169,z],[.126*i,.113,z],[.156*i,-.004,z],[.181*i,-.131,z],[.153*i,-.241,z+.033],[.178*i,-.34,z+.065],[.164*i,-.414+j*.029,z+.08]])
 }
 lock(waves,'#633449',.009,[[.015*i,.177,.114],[.119*i,.122,.125],[.146*i,-.015,.128],[.171*i,-.141,.131],[.15*i,-.231,.163],[.171*i,-.32,.192]])
 }
 S(puff,'#201526',0,.179,-.062,.464,.344,.396)
 for(let j=0;j<20;j++){
 const theta=j*2.4,y=1-2*(j+.5)/20,rad=Math.sqrt(1-y*y)
 S(puff,j%3?'#261625':'#392039',.184*rad*Math.sin(theta),.18+.13*y,-.055+.149*rad*Math.cos(theta),.153,.158,.143)
 }
 for(const i of [-1,1]){
 lock(puff,espresso,.018,[[.123*i,.107,.071],[.144*i,.03,.08],[.124*i,-.024,.095],[.143*i,-.074,.076]])
 lock(pony,'#1b1826',.019,[[.119*i,.089,.081],[.124*i,.002,.094],[.151*i,-.091,.083],[.135*i,-.165,.097]])
 }
 S(pony,'#191621',0,.116,-.029,.308,.212,.339)
 const tie=group(pony)
 S(tie,'#06c9bb',0,.187,-.145,.132,.093,.131)
 lock(tie,'#191621',.075,[[0,.194,-.14],[0,.241,-.248],[.014,.177,-.324],[.07,.006,-.305],[.099,-.213,-.307],[.184,-.312,-.327]])
 lock(tie,'#3c2c45',.016,[[.05,.22,-.135],[.067,.254,-.23],[.09,.17,-.298],[.139,-.062,-.291],[.154,-.242,-.296]])
 const brim=C(head,navy,0,.056,0,.425,.033,.456)
 const mark=S(head,cream,0,.107,.183,.059,.059,.017,true)
 const jewel=S(jacketFit,mint,0,.418,.215,.066,.071,.019,true)
 const coat=group(jacketFit);coat.scale.set(.59,.94,.51);C(coat,'#25234a',0,.02,0,.98,.74,.75)
 coat.children[0].material=coat.children[0].material.clone()
 for(let i of [-1,1])B(coat,cream,.105*i,.55,.327,.067,.48,.04,true).rotation.z=-i*.41
 const stripe=group(jacketFit);stripe.scale.set(.68,1,.55)
 for(let i of [-1,1])B(stripe,cream,i*.233,.32,.266,.067,.44,.057,true)
 const dyes=topPalette
 const pigments=hairPalette
 const nape=head.children[2],fibers=[]
 for(const h of [scalp,nape,curls,long,waves,puff,pony]){
 h.traverse(m=>{
 if(!m.isMesh||m.material.color.getHexString()==='06c9bb')return
 m.material=m.material.clone();fibers.push([m,m.material.color.clone()])
 })
 }
 const kits=Array.from({length:6},()=>group(body)),[varsity,runner,utility,disco,solar,night]=kits
 const inkBlue='#11172d',ivory='#ffeac0',aqua='#64ffef',sunset='#ff9e37'
 const trims=(parent,hue,r,pts)=>lock(parent,hue,r,pts)
 // Varsity bomber, a pair of headphones and a double chevron crest
 const headset=group(head)
 shape(headset,new T.TorusGeometry(.168,.018,8,24,pi),inkBlue,0,.002,0,1,1.38,1)
 for(const d of [-1,1]){
 S(headset,inkBlue,d*.149,-.019,0,.097,.166,.151)
 S(headset,'#f4b636',d*.191,-.019,0,.026,.117,.107,true)
 S(headset,inkBlue,d*.203,-.019,0,.021,.066,.065)
 for(let j=0;j<2;j++)B(varsity,ivory,.145+d*.032,.478+j*.053,.18,.075,.024,.017,true).rotation.z=d*.59
 }
 // Track suit with a high collar, reflective piping and a cyan visor
 const glasses=group(head)
 for(const i of [-1,1]){
 S(glasses,inkBlue,i*.058,.001,.148,.146,.084,.044)
 S(glasses,'#22dff2',i*.058,.005,.165,.125,.058,.021,true)
 B(glasses,ivory,i*.073,.013,.178,.039,.008,.004,true).rotation.z=.35
 trims(runner,aqua,.012,[[i*.13,.67,.091],[i*.232,.557,.124],[i*.17,.37,.147],[i*.125,.108,.164]])
 }
 C(runner,inkBlue,0,.683,0,.315,.123,.286)
 C(runner,aqua,0,.736,0,.321,.012,.292,true)
 // Utility vest and a cross-body record pouch
 trims(utility,inkBlue,.047,[[-.231,.641,.084],[-.134,.51,.18],[.042,.34,.183],[.21,.153,.135]])
 B(utility,'#364248',.088,.269,.196,.309,.165,.112).rotation.z=-.22
 B(utility,sunset,.088,.295,.257,.282,.043,.017,true).rotation.z=-.22
 B(utility,inkBlue,.088,.28,.269,.045,.085,.019)
 for(let j=0;j<3;j++)B(utility,ivory,-.117-j*.025,.494+j*.026,.224,.063,.011,.012,true).rotation.z=-.7
 // Sunburst collar and two asymmetric jacket panels
 C(solar,'#702346',0,.672,0,.392,.151,.329)
 C(solar,'#ffbe40',0,.73,0,.407,.032,.343,true)
 for(let d of [-1,1])for(let n=0;n<3;n++){
 trims(solar,n===1?'#f03b5b':ivory,.017,[[0,.268+n*.059,.183],[d*.115,.351+n*.059,.171],[d*.213,.425+n*.059,.12]])
 }
 const bandana=group(head)
 C(bandana,'#ffac21',0,.066,0,.337,.065,.393)
 for(let i of [-1,1])S(bandana,'#ed3750',.164,.089+i*.039,-.017,.133,.063,.071).rotation.z=i*.52
 // Night runner hood, luminous edge and ear monitors
 S(night,inkBlue,0,.625,-.127,.573,.338,.302)
 const monitors=group(head)
 for(const d of [-1,1]){
 S(monitors,inkBlue,d*.158,-.025,0,.083,.145,.129)
 S(monitors,aqua,d*.197,-.025,0,.017,.082,.079,true)
 trims(night,aqua,.011,[[d*.218,.571,.088],[d*.106,.41,.184],[d*.18,.153,.127]])
 }
 const tintMaps=new Map()
 let haircut=null
 function fitHair(o,covered){
  const id=o.hair,tone=pigments[o.hairTone]||'#3c262c'
  scalp.visible=nape.visible=id!==8||covered
  if(id>=8){
   scalp.material.color.set(tone);nape.material.color.set(tone)
  }
  if(!(id>=8&&id<=11)||covered&&(id===8||id===11)){
   if(haircut)haircut.visible=false
   return
  }
  const geometry=hairGeometry(id,covered)
  if(!haircut){
   haircut=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.63,side:T.DoubleSide}))
   head.add(haircut)
  }
  haircut.geometry=geometry
  haircut.visible=true
  haircut.material.color.set(tone)
 }
 function styleDetails(o,hue){
 const id=({17:2,18:5,19:0,20:3,21:1})[o.outfit]??o.outfit-11
 kits.forEach((m,j)=>m.visible=j===id)
 headset.visible=id===0;glasses.visible=id===1;bandana.visible=id===4&&o.hat===1;monitors.visible=id===5
 const tone=pigments[o.hairTone]
 for(const [m,original] of fibers){
 m.material.color.copy(original)
 if(tone)m.material.color.set(tone).multiplyScalar(.76+Math.min(.45,original.r*2))
 }
 if(!tone&&mane.visible)scalp.material.color.set('#d09243')
 if(tone&&mane.visible){
 if(!tintMaps.has(tone)){
 const geo=rockerGeo.clone(),colors=geo.attributes.color,col=new T.Color(tone)
 for(let i=0;i<colors.count;i++){
 const light=.28+colors.getX(i)*1.06
 colors.setXYZ(i,col.r*light,col.g*light,col.b*light)
 }
 tintMaps.set(tone,geo)
 }
 mane.geometry=tintMaps.get(tone)
 }else mane.geometry=rockerGeo
 a.tintRetro(dyes[o.kitTone]||'#f22b78')
 }

 return o=>{
 const gift=a.welcome
 if(gift==='neon')o={...o,shoes:3}
 if(gift==='cap')o={...o,hat:0}
 if(gift==='diamond')o={...o,chain:2}
 if(gift==='gold')o={...o,outfit:21,kitTone:0,bottom:0}
 undoCut?.();undoCut=null
 const suit=o.outfit===10||o.outfit===21,col=o.outfit===22?'#fffefb':dyes[o.kitTone]||shades[o.outfit],kit=starters[o.outfit-11]
 setLook(a,o.look||0);a.fitFace(o);a.retroFit(o.outfit===14,o)
 if(o.build===3)undoCut=fitCurves(a)
 a.headShape=head.scale.clone()
 applyMeasurements(a,o)
 clothes.forEach(m=>m.material.color.set(col))
 for(const {arm,leg,shin} of limbs){
 arm.traverse(m=>{if(clothes.includes(m))m.material.color.set(kit?.sleeve||col)})
 shin.children[0].material.color.set(kit?.pant||'#242939')
 leg.getObjectByName('trouser').material.color.set(kit?.pant||(o.outfit===1?'#654034':navy))
 }
 skin.forEach(m=>m.material.color.set(skinPalette[o.skin]))
 shoes.forEach(m=>m.material.color.set(['#fff6ef','#242234',pink,mint,goods[3][4],goods[4][4],'#17171c','#592382','#262b37'][o.shoes]))
 hats.forEach((m,i)=>{m.visible=o.hat!==1&&(i!==2||o.hat<7&&o.hat!==2&&o.hat!==5&&!suit);m.material.color.set(o.hat>=7?felt[o.hat-goods[hatProduct(o.hat)][2]][0]:o.hat===6?'#4efcee':o.hat>=4?goods[o.hat+1][4]:o.hat===3?navy:col)})
 brim.visible=o.hat>=7||o.hat===2||o.hat===5||suit;mark.visible=o.hat===3
 waves.visible=o.hair===4;puff.visible=o.hair===5;pony.visible=o.hair===6
 const covered=o.hat!==1||suit
 mane.visible=o.hair===7
 mane.scale.set(covered?.85:1,covered?.55:1,covered?.76:1)
 mane.position.set(0,covered?-.066:0,covered?-.076:0)
 scalp.material.color.set(mane.visible?'#d09243':'#211937')
 waves.scale.set(covered?.92:o.outfit===14?1.17:1,covered?.94:o.outfit===14?1.12:1,1)
 waves.position.y=covered?-.03:0
 puff.scale.setScalar(covered?.8:1)
 puff.position.set(0,covered?-.162:0,covered?-.156:0)
 pony.position.y=covered?-.082:0
 pony.position.z=covered?-.038:0
 // Wear a low ponytail below the full brim, leaving the scalp and bangs in place.
 tie.position.y=o.hat>=7?-.155:0
 tie.scale.y=o.hat>=7?.78:1
 styleDetails(o,col)
 curls.visible=o.hair===1;long.visible=o.hair===2
 curls.position.y=covered?.003:.123
 curls.scale.setScalar(covered?.292:.345)
 if(o.hat>=7){
  headset.visible=false
  waves.scale.set(.84,.85,.96);waves.position.y=-.065
  if(o.hair===7){mane.scale.y=.43;mane.position.y=-.103}
 }
 scalp.scale.y=o.hair===3?.78:1
 fitHair(o,covered)
 jewels.forEach(m=>{m.visible=o.chain!==0;m.material.color.set(o.chain===3?cream:gold)})
 jewel.visible=o.chain>=2;jewel.material.color.set(o.chain===3?'#f7ffff':mint)
 if(o.outfit===22)a.waist.visible=false
 stripe.scale.x=[.68,.76,.58][o.look||0];coat.visible=suit;stripe.visible=kit?[12,16].includes(o.outfit):o.outfit>0&&o.outfit!==22&&!suit
 limbs.forEach(({leg,shin})=>{shin.children[0].scale.x=o.outfit===1?1.12:1})
 if(gift==='cap'){
  hats.forEach((piece,j)=>{piece.visible=true;piece.material.color.set(j===2?'#d796ff':'#7031c4')})
  brim.visible=false
 }
 if(gift==='diamond')jewels.forEach(piece=>piece.material.color.set('#c1efff'))
 coat.children[0].material.color.set(gift==='gold'?'#d08628':'#25234a')
 if(gift==='gold'){
  clothes.forEach(piece=>piece.material.color.set('#ffb619'))
  shoes.forEach(piece=>piece.material.color.set('#ffe87e'))
  for(const {leg,shin} of limbs){
   leg.getObjectByName('trouser').material.color.set('#ce7920')
   shin.children[0].material.color.set('#ce7920')
  }
 }
 a.tailoring={o,col,kit,brim,coat,stripe}
 if(ensemble)bindEnsemble(a)
 }}
const dress=customize(model),walkDress=customize(you),battleDress=customize(cast[0])
const starShape=new T.Shape()
for(let i=0;i<10;i++){
 const angle=pi/2+i*pi/5,radius=i%2?.47:1
 starShape[i?'lineTo':'moveTo'](Math.cos(angle)*radius,Math.sin(angle)*radius)
}
starShape.closePath()
const starGeo=new T.ShapeGeometry(starShape)
function jacket(actor){
 const patch=group(actor.jacketFit,0,.257,-.187);patch.scale.setScalar(.59)
 patch.userData.accessory=true
 patch.rotation.y=pi
 return patch
}
const jackets=[you,model,cast[0]].map(jacket)
function refreshStars(targets=jackets,lessons=perfectLessons){
 const earned=studioNames.map((_,j)=>starsFor(j,lessons)).filter(Boolean)
 for(const patch of targets){
 patch.clear()
 if(!earned.length)continue
 const cols=Math.min(3,earned.length),rows=Math.ceil(earned.length/3)
 const size=Math.min(.62/cols,.39/rows)
 B(patch,navy,0,0,0,cols*size+.04,rows*size+.04,.026,true)
 earned.forEach((n,k)=>{
 const x=(k%cols-(cols-1)/2)*size,y=((rows-1)/2-Math.floor(k/cols))*size
 const radius=size*(n===4?.47:n===1?.33:n===2?.233:.217)
 for(let i=0;i<(n===4?1:n);i++){
 const dx=n===2?(i-.5)*.49:n===3?[0,-.24,.24][i]:0
 const dy=n===3?[.22,-.19,-.19][i]:0
 shape(patch,starGeo,n===4?gold:'#dce9ff',x+dx*size,y+dy*size,.018,radius,radius,1,true)
 }
 })
 }
}
refreshStars()
function coversSlot(key,gift=wearingGift()){
 return gift==='cap'&&key==='hat'||gift==='neon'&&key==='shoes'||
  gift==='gold'&&(key==='outfit'||key==='bottom'||key==='shoes')||gift==='diamond'&&key==='chain'
}
async function putAwayGift(button){
 const info=$('info')
 button.disabled=true
 try{welcomeGift=await giftAction('hide')}
 catch{info.textContent='Could not remove the welcome item. Try again.';button.disabled=false;return false}
 applyStyle()
 return button.isConnected&&box.open&&!blocked
}
function applyStyle(){
 for(const actor of [you,cast[0]])welcomeFit(actor,wearingGift())
 const shows=spotlight?.honors||0
 const look=shows?window.stageHonorStyle(saved,shows):saved
 walkDress(look);battleDress(look)
 for(const actor of [you,cast[0]])window.attachHonors?.(T,actor,shows)
}
applyStyle()
function restriction(o){
 const exclusive=(o.hat===6&&!gifts?.wear.includes("cap"))||(o.outfit===20&&!gifts?.wear.includes("jacket"))||(o.outfit===21&&!gifts?.wear.includes("suit"))
 if(exclusive)return 'Gift exclusive · Find daily boxes to unlock'

 const need=goods.findIndex((g,i)=>!g[5]&&!hatItems.has(i)&&o[g[1]]===g[2]&&!ownsItem(state,i))
 if(need>=0)return 'Visit '+venues[1+shopFields.indexOf(goods[need][1])]+' · '+coinText(goods[need][3])+' coins'
 if(o.chain===3&&!initial.rare?.includes('rope')||o.outfit===10&&!initial.rare?.includes('zoot'))return 'Rare · Visit '+venues[1]
 if(o.hat===3&&balance()<50)return 'Star cap · Earn 50 points'
 if(o.chain===2&&balance()<100)return 'Star pendant · Earn 100 points'
 if(o.outfit>=4&&o.outfit<10&&count(o.outfit-4)<4)return 'Clear '+moves[o.outfit-4]+' Studio to earn this look.'
 return ''
}
// JAZZY_MODEL
// Jazzy's swept fringe, high ponytail, gold cuff and headset ride the same
// head bone, with one shared cut for the plaza and close-up actors.
function jazzyHair(){
 if(jazzyHair.geometry)return jazzyHair.geometry
 const xyz=[],rgb=[],idx=[]
 function sweep(color,r,points,taper=true,steps=12){
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  const frames=path.computeFrenetFrames(steps,false),tint=new T.Color(color)
  const start=xyz.length/3,sides=7
  for(let j=0;j<=steps;j++){
   const t=j/steps,center=path.getPointAt(t)
   const width=taper?r*(.77+.29*Math.sin(pi*t))*(1-.978*t**4):r
   const shade=taper?.73+.39*Math.sin(t*2.5):1
   for(let k=0;k<sides;k++){
    const a=start+j*sides+k,b=start+j*sides+(k+1)%sides,u=2*pi*k/sides
    center.clone().addScaledVector(frames.normals[j],width*Math.cos(u))
     .addScaledVector(frames.binormals[j],width*Math.sin(u)).toArray(xyz,xyz.length)
    rgb.push(tint.r*shade,tint.g*shade,tint.b*shade)
    if(j<steps)idx.push(a,b,a+sides,b,b+sides,a+sides)
   }
  }
 }
 const blonde=['#df9942','#ffdb84','#efb555','#fff0b9','#ffcb67']
 // Stagger the lengths so the ends curve together behind the shoulders.
 for(let j=0;j<10;j++){
  const angle=j*pi/5,x=Math.cos(angle),z=Math.sin(angle),tip=-.405+.067*Math.sin(4*j)
  sweep(blonde[j%5],.044,[[.028*x,.174,-.137+.023*z],[.047*x,.257,-.199+.04*z],
   [.065*x,.214,-.29+.049*z],[.05+.065*x,.045,-.34+.05*z],
   [-.023+.071*x,-.15,-.311+.048*z],[.036+.06*x,-.3,-.27+.052*z],
   [.1+.044*x,tip,-.34+.06*z]],true,18)
 }
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   const h=j*.024
   sweep(blonde[j],.029,[[side*(.134-h),.039+h,.04+h],[side*(.131-h),.076+h,-.055],
    [side*(.083-h*.7),.125+h,-.136],[.01*side,.192,-.154]])
  }
  sweep('#ffdb88',.016,[[side*.117,.101,.08],[side*.146,.039,.094],
   [side*.136,-.056,.098],[side*.15,-.117,.08],[side*.135,-.158,.073]])
 }
 for(let j=0;j<4;j++){
  const h=j*.022
  sweep(blonde[j+1],.029,[[-.07,.146+h*.4,.074-h],[.01,.12+h,.144-h*.8],
   [.09,.086+h,.123-h],[.132,.057+h,.048-h],[.105,.092+h,-.094]])
 }
 sweep('#ffda76',.057,[[0,.165,-.137],[0,.197,-.156]],false,2)
 sweep('#32253f',.005,[[-.141,-.028,.021],[-.149,-.081,.084],[-.106,-.096,.151],[-.06,-.091,.172]],false,9)
 sweep('#ffda76',.014,[[-.074,-.093,.169],[-.061,-.091,.172],[-.044,-.088,.174]],true,5)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(idx);g.computeVertexNormals()
 const n=g.attributes.position.count
 g.userData.hairPart={n,p:g.attributes.position.array,normal:g.attributes.normal.array,idx:g.index.array,
  dye:Uint16Array.from({length:n},(_,i)=>i),w:new Uint8Array(n).fill(255),hip:0}
 return jazzyHair.geometry=g
}
function styleJazzy(actor){
 if(actor.base.userData.jazzy)return
 customize(actor)({height:1,outfit:14,look:2,skin:5,face:3,build:3,heightInches:69,weightLb:154,
  hat:1,bottom:4,shoes:0,chain:0,hair:0,hairTone:3,kitTone:0})
 actor.base.userData.jazzy=true
 actor.scalp.material.color.set('#d79640')
 actor.head.children[2].material.color.set('#ac6225')
 actor.lips.material.color.set('#a6204f')
 for(const ring of actor.detail.children)if(ring.geometry?.type==='TorusGeometry'){
  ring.material.color.set('#ffda76')
  ring.position.set(Math.sign(ring.position.x)*.15,-.099,.034)
  ring.scale.set(1,1.21,1)
 }
 // Retire the rehearsal headband and give Jazzy matching gold wrist cuffs.
 actor.body.traverse(m=>{
  if(m.geometry===tube&&m.material.color.getHexString()==='f22b78'){
   if(m.parent.parent===actor.head)m.visible=false
   else m.material.color.set('#ffda76')
  }
 })
 const hair=new T.Mesh(jazzyHair(),new T.MeshStandardMaterial({vertexColors:true,roughness:.63,side:T.DoubleSide}))
 actor.head.add(hair)
 if(ensemble)bindEnsemble(actor)
}
function cafe(){
 popup('Market Street  /  Open daily','Groove Café','Free fruit bowl · +40 stamina once a minute. Drinks are on the house.','☕  Iced latte',()=>sip('Iced latte'))
 const tea=document.createElement('button')
 tea.textContent='🍵  Matcha';tea.onclick=()=>sip('Matcha')
 $('go').after(tea)
 const food=document.createElement('button')
 box.dataset.stageShop='cafe'
 $('go').before(food)
 function updateFood(){
  const now=Date.now(),n=energyNow(state.energy,now),wait=Math.ceil(((state.energy?.meal||0)+60000-now)/1000)
  food.disabled=n===100||wait>0
  food.textContent=n===100?'Full stamina · 100/100':wait>0?'Next bowl in '+wait+'s':'🍓 Fruit bowl · +'+Math.min(40,100-n)+' stamina'
 }
 food.onclick=()=>{updateFood();if(food.disabled)return;changeEnergy(40);updateFood()}
 updateFood()
 const refresh=setInterval(()=>food.isConnected&&box.open?updateFood():clearInterval(refresh),1000)
 const meet=document.createElement('button')
 meet.textContent='Meet dancers · '+peers.size
 meet.onclick=()=>{box.close();roster.onclick()}
 $('back').before(meet)
 const contact=document.createElement('button')
 contact.id='fluxCafe';contact.textContent='Talk to Backpack'
 contact.onclick=challengeFlux
 $('back').before(contact)
 function atCafe(){
  const v=fluxVisit(Date.now())
  contact.hidden=v.inside||Math.hypot(v.x+8.5,v.z-22.8)>2
 }
 atCafe()
 const cafeTick=setInterval(()=>contact.isConnected&&box.open?atCafe():clearInterval(cafeTick),500)
 $('back').textContent='Back to the patio'
 function sip(drink){
  box.close()
  cup.visible=true
  toast(drink+' · Enjoy! Move to put your drink down.')
 }
}
// Canvas ownership follows the open dialog. Attach input to a fresh stage each time.
function mountMirror(controls,rack,product){
 box.className='closet'
 box.innerHTML=`<section id=glass class=avatarMirror><div id=orbitStage tabindex=0 role=group aria-label="Avatar view. Use left and right arrows to rotate, plus and minus to zoom, and up and down to pan." aria-describedby=orbitHint></div>
 <div id=orbitTools><div id=orbitHint><span class=touchGuide>Drag to turn · Pinch to zoom</span><span class=mouseGuide>Drag to turn · Scroll to zoom</span></div>
  ${controls}
  <button type=button id=orbitReset aria-label="Reset view" title="Reset view">↺</button></div></section>`+rack
 const stage=$('orbitStage')
 stage.append(view.domElement)
 stage.orbit=avatarOrbit(stage,product)
 return stage.orbit
}
function shop(which){
 activity?.count('shop'+which)
 dest=null;keys={};stick=[0,0];pose=-1;resetMove(model)
 const category=shopFields[which]
 const orbit=mountMirror(
  '<button type=button id=itemView></button><button type=button id=spinFit>Turn around</button>',
  '<section id="rack"><div class="top"><small></small><button id="cancel" aria-label="Leave shop">×</button></div><div class="shopTools"><strong id="wallet"></strong></div><div id="garments"></div><div id="info" role="status"></div><button id="save" class="gold"></button></section>',category)
 box.querySelector('small').textContent=venues[1+which]
 $('spinFit').onclick=orbit.turn
 $('itemView').onclick=orbit.toggleDetail
 $('orbitReset').onclick=()=>orbit.reset()
 $('cancel').onclick=()=>box.close()
 const cards=new Map()
 const owns=id=>goods[id][5]?initial.rare?.includes(goods[id][5]):ownsItem(state,id)
 const swatches=document.createElement('div')
 swatches.className='hatSwatches'
 swatches.hidden=true
 $('garments').before(swatches)
 const chosenShades=new Map()
 let selected,itemId,checking=false
 // The two clothing shops face Market Street. Follow the normal walking
 // route between them without committing an unpurchased try-on.
 if(!tour?.active&&(category==='outfit'||category==='bottom')){
  const next=category==='outfit'?'bottom':'outfit'
  const whichNext=shopFields.indexOf(next)
  const link=document.createElement('button')
  link.type='button'
  link.id='pairedShop'
  link.textContent=(next==='bottom'?'Shop bottoms':'Shop tops')+' →'
  link.title='Walk to '+venues[whichNext+1]
  link.onclick=()=>{
   if(checking)return
   box.close()
   goalStudio=null
   if(room)change(false)
   const [x,z]=marketStops[whichNext+1]
   navigate({x,z,arrive:()=>{yaw=next==='bottom'?pi:0;shop(whichNext)}},true)
  }
  $('wallet').after(link)
 }
 function select(id,variant){
  if(checking)return
  if(selected!==id){
   if(which===1)orbit.formalPair(id===9||id===10)
   if(which===2)orbit.formalHat(id===7||id===8)
   if(id>=7&&id<=10)orbit.inspect(id>=9?-.81:.81)
   if(which===3&&selected===undefined)orbit.inspect(-.36)
  }
  selected=id
  const variants=hatVariants(id)
  const shade=variant??chosenShades.get(id)??(hatProduct(saved.hat)===id?saved.hat-goods[id][2]:0)
  itemId=hatItems.get(id)?.[shade]??id
  const [,field,value,cost,,rare]=goods[itemId]
  swatches.hidden=!variants.length
  if(variants.length){
   chosenShades.set(id,shade)
   if(swatches.dataset.product!==String(id)){
    swatches.dataset.product=id
    swatches.replaceChildren(document.createElement('strong'))
    variants.forEach((name,j)=>{
     const b=document.createElement('button')
     b.type='button';b.title=name
     b.setAttribute('aria-label',goods[id][0]+' in '+name)
     b.style.setProperty('--shade','#'+felt[j][0].getHexString())
     b.onclick=()=>select(id,j)
     swatches.append(b)
    })
   }
   swatches.firstChild.textContent=variants[shade]
   swatches.querySelectorAll('button').forEach((b,i)=>{
    const colorId=hatItems.get(id)[i],owned=owns(colorId),price=coinText(goods[colorId][3])
    b.setAttribute('aria-pressed',String(i===shade))
    b.textContent=owned?'✓':price
    b.setAttribute('aria-description',owned?'Owned':price+' Groove Coins')
   })
  }
  draft={...saved,[field]:value}
  if(field==='outfit')draft.kitTone=0
  welcomeFit(model,coversSlot(field)?null:wearingGift());dress(draft)
  $('wallet').textContent='◉ '+walletLabel()+' Groove Coins'
  for(const [i,b] of cards){
   b.setAttribute('aria-pressed',String(id===i))
   const price=b.querySelector('span'),colors=hatItems.get(i)
   if(colors&&i!==id){
    const n=colors.filter(owns).length
    price.textContent=n===colors.length?'Owned':n?n+'/'+colors.length+' owned':'From '+coinText(goods[i][3])
   }else{
    const item=i===id?itemId:i
    price.textContent=owns(item)?'Owned':goods[item][5]?'Rare · $1':'◉ '+coinText(goods[item][3])
   }
   if(colors)b.style.setProperty('--tint','#'+felt[i===id?shade:0][0].getHexString())
  }
  if(variants.length&&box.open)cards.get(id).scrollIntoView({block:'nearest'})
  const owned=owns(itemId)
  if(guest){
   $('info').textContent='Try on any item. Sign in to buy and keep it.'
   $('save').textContent='Sign in to shop'
   $('save').disabled=false
   return
  }
  if(rare&&!owned){
   $('info').textContent=initial.checkoutReady?'Stripe test mode · No real charge.':'Preview only · Stripe test checkout is not connected.'
   $('save').textContent=initial.checkoutReady?'Test checkout · $1':'Checkout unavailable'
   $('save').disabled=!initial.checkoutReady||pending||dirty||blocked
   return
  }
  const short=unlimitedCoins?0:cost-coins()
  $('info').textContent=owned?'Yours to wear anytime.':short>0?'Earn '+coinText(short)+' more coins. New lesson +25 · Street battle +10 · Win +15 extra.':'Try it on for free. Buy once and keep it in Edit Avatar.'
  if(variants.length)$('info').textContent=owned?variants[shade]+' is yours to wear.':
   short>0?'Earn '+coinText(short)+' more coins for '+variants[shade]+'.':'Each color is sold separately.'
  if(unlimitedCoins&&!owned)$('info').textContent='Keep this item without spending your earned coins.'
  $('save').textContent=owned?'Wear it':unlimitedCoins?'Claim & wear':short>0?'Need '+coinText(short)+' more':'Buy & wear · '+coinText(cost)+' coins'
  $('save').disabled=blocked||(!owned&&short>0)
 }
 goods.forEach(([name,field,,price,tint],id)=>{
  if(itemGroup(id)>=0&&!hatItems.has(id))return
  if(goods[id][5]&&!testShop)return
  if((field==='chain'?'outfit':field)!==category)return
  const b=document.createElement('button')
  b.className='product';b.style.setProperty('--tint',tint)
  if(field==='hat'||field==='shoes'||field==='bottom'){
   const [,tier,color]=shopTier(price)
   b.style.setProperty('--tier',color)
   b.classList.add('tiered')
   b.innerHTML='<b>'+name+'<em>'+tier+'</em></b><span></span>'
  }else b.innerHTML='<b>'+name+'</b><span></span>'
  b.onclick=()=>select(id)
  cards.set(id,b);$('garments').append(b)
 })
 $('save').onclick=async()=>{
  if(guest){sessionStorage.setItem('groove.returnShop',String(which));return signInGuest()}
  const sku=goods[itemId][5]
  if(sku&&!owns(itemId)){
   if(checking||pending||dirty||blocked||!initial.checkoutReady)return
   checking=true
   const button=$('save')
   button.disabled=true
   try{
    const response=await fetch('/groove/checkout',{method:'POST',headers:gameHeaders,body:JSON.stringify({ownerKey:initial.ownerKey,sku})})
    if(!response.ok)throw Error()
    const url=new URL((await response.json()).url)
    if(url.origin!=='https://checkout.stripe.com')throw Error()
    if(!button.isConnected)return
    await claim('release')
    location.assign(url.href)
   }catch{
    checking=false
    if(button.isConnected){button.disabled=false;$('info').textContent='Checkout unavailable. Refresh to check purchases.'}
   }
   return
  }
  if(blocked||checking)return
  if(coversSlot(goods[itemId][1])){
   checking=true
   const ready=await putAwayGift($('save'))
   checking=false
   if(!ready)return
  }
  if(!owns(itemId)&&!buyItem(state,itemId,giftCoins(),unlimitedCoins))return
  saved={...draft}
  vault.setItem('districtStyle1',JSON.stringify(saved))
  applyStyle()
  select(selected)
  $('info').textContent=goods[itemId][0]+' equipped.'
  $('save').disabled=true
  $('save').textContent='Wearing ✓'
 }
 if(which===gifts?.boxes[2].place&&!gifts.boxes[2].done){
  const gift=document.createElement('button')
  gift.textContent='🎁 Open free gift'
  gift.onclick=async()=>{await openGift(2,gift);if(box.open&&$('wallet'))select(selected)}
  $('garments').prepend(gift)
 }
 const equipped=which===2?hatProduct(saved.hat):which===3?goods.findIndex(g=>g[1]==='bottom'&&g[2]===saved.bottom):-1
 $('wallet').addEventListener('balancechange',()=>select(selected))
 select(cards.has(equipped)?equipped:cards.keys().next().value)
 box.showModal()
 if(hatItems.has(selected))cards.get(selected).scrollIntoView({block:'nearest'})
}
function avatarOrbit(stage,product){
 const fingers=new Map()
 const home=1.27
 let yaw=0,zoom=1,focus=home,formalPair=false,formalHat=false,autoFit=false
 const distance=()=>Math.max(4.24,2.68*stage.clientHeight/stage.clientWidth)
 const span=()=>2*distance()*Math.tan(glass.fov*pi/360)/zoom
 const detail=product==='hat'?{zoom:2.65,y:2.17,tilt:.18}:
              product==='shoes'?{zoom:2.69,y:.21,tilt:.29}:
              product==='bottom'?{zoom:1.83,y:.70,tilt:.105}:
              {zoom:1.75,y:1.5,tilt:0}
 const itemButton=product&&$('itemView')
 function label(){
  const text=zoom>1?'Full look':'Close-up'
  if(itemButton&&itemButton.textContent!==text)itemButton.textContent=text
 }
 function setDetail(close){
  fingers.clear()
  autoFit=close&&(formalPair||formalHat)
  zoom=close?detail.zoom:1
  focus=close?(formalPair?.134:formalHat?2.22:detail.y):home
  label()
 }
 function reset(back=false){
  yaw=back?pi:0
  setDetail(product==='hat'||product==='shoes'||product==='bottom')
  if(back){zoom=1.85;focus=1.56}
 }
 reset()
 function shift(next){
  const limit=(zoom-1)*span()/2
  // Include floor space below the soles even as the user starts dragging.
  const floor=product==='shoes'?.32*Math.min(1,zoom-1):0
  const crown=product==='hat'?.19*Math.min(1,zoom-1):0
  focus=clamp(next,home-limit-floor,home+limit+crown)
 }
 // Keep the point between the fingers at the same height as the pinch changes.
 function magnify(factor,from,to=from){
  const rect=stage.getBoundingClientRect()
  const y=clientY=>.5-(clientY-rect.top)/rect.height
  const anchor=focus+y(from)*span()
  autoFit=false
  zoom=clamp(zoom*factor,1,formalPair||formalHat?6:3.5)
  shift(anchor-y(to)*span())
  label()
 }
 function pair(){
  const [a,b]=fingers.values()
  return {gap:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),y:(a.y+b.y)/2}
 }
 stage.onpointerdown=e=>{
  if(e.button!==0||fingers.size>=2)return
  stage.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 stage.onpointermove=e=>{
  const p=fingers.get(e.pointerId)
  if(!p)return
  if(fingers.size===1){
   yaw-=(e.clientX-p.x)*pi/stage.clientWidth
   shift(focus+(e.clientY-p.y)*span()/stage.clientHeight)
   p.x=e.clientX;p.y=e.clientY
  }else{
   const prev=pair()
   p.x=e.clientX;p.y=e.clientY
   const next=pair()
   magnify(next.gap/prev.gap,prev.y,next.y)
  }
 }
 stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>fingers.delete(e.pointerId)
 stage.addEventListener('wheel',e=>{
  e.preventDefault()
  magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-160,160)*.0025),e.clientY)
 },{passive:false})
 stage.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?pi/8:-pi/8
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')shift(focus+(e.key==='ArrowUp'?.1:-.1)*span())
  else if(['+','=','-'].includes(e.key)){
   const rect=stage.getBoundingClientRect()
   magnify(e.key==='-'?.8:1.25,rect.top+rect.height/2)
  }else return
  e.preventDefault()
 }
 return {reset,inspect(angle){yaw=angle},turn(){yaw+=pi},toggleDetail(){setDetail(zoom===1)},
  portrait(){yaw=0;zoom=3.4;focus=2.11},
  formalPair(active){
   if(formalPair===active)return
   formalPair=active
   if(active||zoom>1)setDetail(true)
  },
  formalHat(active){
   if(formalHat===active)return
   formalHat=active
   if(active||zoom>1)setDetail(true)
  },
  frame(scale,editing=false){
  // Use one camera height for the full-length editor so the height slider
  // actually moves the dancer's head. Close-ups still track the selected height.
  if(editing)scale=T.MathUtils.lerp(1.13,scale,clamp((zoom-1)*2,0,1))
  // Keep the selected accessory in frame if the device rotates while
  // the dialog is open. A pinch takes control back from automatic framing.
  if(autoFit){
   const aspect=stage.clientWidth/stage.clientHeight
   const viewWidth=2*Math.tan(glass.fov*pi/360)*aspect
   zoom=clamp(distance()*scale/Math.max(formalHat?1.05:.82,(formalHat?.85:.84)/viewWidth),1,6)
  }
  const d=distance()*scale/zoom,y=focus*scale
  // A small downward angle reveals the crown of a hat and the tops of shoes.
  const tilt=(formalPair?.44:detail.tilt)*Math.min(1,zoom-1)
  const center=formalPair?.087*Math.min(1,zoom-1):0
  glass.position.set(Math.sin(yaw)*d,y+tilt*d,Math.cos(yaw)*d+center)
  glass.lookAt(0,y,center)
  vanity.rotation.y=yaw
 }}
}
// Small outlined faces keep the choices legible at phone size. The mirror
// shows the actual model and its selected skin, features and hairstyle.
const faceIcons=[
 'M4 10 Q4 2 12 2 T20 10 L19 17 Q12 27 5 17Z',
 'M2.5 12a9.5 10 0 1 0 19 0a9.5 10 0 1 0-19 0',
 'M3 7Q3 3 7 3H17Q21 3 21 7V17Q21 21 17 21H7Q3 21 3 17Z',
 'M12 22Q2 15 2 8Q2 0 12 4Q22 0 22 8Q22 15 12 22Z',
 'M4.5 12a7.5 10.7 0 1 0 15 0a7.5 10.7 0 1 0-15 0',
 'M7 3H17L22 11L15 21H9L2 11Z'
]
function wardrobe({onSaved}={}){
 dest=null;keys={};stick=[0,0];draft={...saved};pose=-1;moveStart=time;resetMove(model)
 const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'
 const orbit=mountMirror(
  '<select id=pose aria-label="Preview dance"></select><button type=button id=faceView>Face view</button><button type=button id=viewStars>View stars</button>',
  `<section id="rack" class="editor">
    <div class="top">
     <h2 class="mirrorLabel">${avatarLabel}</h2>
     <button id="randomLook">${icon('M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3')}Randomize</button>
     <button id="basicLook" hidden>Starter outfit</button>
     <button id="cancel" aria-label="Close Edit Avatar">×</button>
    </div>
    <div class="editTabs" role="tablist" aria-label="Edit Avatar">
     <button role="tab" id="bodyTab" aria-controls="appearance">${icon('M7 8a5 5 0 1 0 10 0a5 5 0 1 0-10 0M3 21c0-9 18-9 18 0')}Appearance</button>
     <button role="tab" id="clothesTab" aria-controls="wardrobe">${icon('M8 3a4 4 0 0 0 8 0l6 3-2 5-3-1v11H7V10l-3 1-2-5Z')}Wardrobe</button>
     <button role="tab" id="movesTab" aria-controls="movesPanel">Moves</button>
    </div>
    <div id="garments">
     <div role="tabpanel" id="appearance" aria-labelledby="bodyTab"></div>
     <div role="tabpanel" id="wardrobe" aria-labelledby="clothesTab" hidden></div>
     <div role="tabpanel" id="movesPanel" aria-labelledby="movesTab" hidden></div>
    </div>
    <div id="info" role="status"></div>
    <div class="editActions"><button id="undoLook">Reset edits</button><button id="save" class="gold">Save look</button></div>
   </section>`)
 const turn=$('viewStars'),faceView=$('faceView'),picker=$('pose')
 picker.add(new Option('Stand still',-1))
 for(const id of danceOrder)if(canDance(state,id))picker.add(new Option(danceNames[id],id))
 // The quick picker is a preview. Only the Moves tab changes the equipped move.
 function selectDance(id){
  if(!canDance(state,id))return
  draft.dance=id
  picker.value=String(id);front();update()
 }
 function front(){
  orbit.reset()
  resetMove(model)
  pose=Number(picker.value)
  moveStart=time
  turn.textContent='View stars'
  faceView.textContent='Face view'
 }
 picker.onchange=()=>{if(!library.hidden&&Number(picker.value)>=0)selectDance(Number(picker.value));else front()}
 turn.onclick=()=>{
  if(pose===-2)return front()
  front();pose=-2;orbit.reset(true);turn.textContent='Front view'
 }
 faceView.onclick=()=>{
  if(pose===-3)return front()
  front();pose=-3;orbit.portrait();faceView.textContent='Full look'
 }
 $('orbitReset').onclick=front
 const body=$('appearance'),clothes=$('wardrobe'),tabs=[$('bodyTab'),$('clothesTab'),$('movesTab')]
 const save=$('save'),rack=$('rack'),info=$('info')
 const wardrobeIcons={
  outfit:'M8 3a4 4 0 0 0 8 0l6 3-2 5-3-1v11H7V10l-3 1-2-5Z',
  bottom:'M5 3h14l1 18h-6l-2-12-2 12H4L5 3Zm0 3h14',
  shoes:'M2 6h5c1 4 5 2 6 1l3 5q1 1 4 1t2 5H2Zm0 9h19m-8-5-2 1m4 1-2 1',
  hat:'M3 15v-2a9 9 0 0 1 18 0v2L12 13ZM12 13l10 4-6 2-13-4m9-11q-4 3-3 9',
  chain:'M3 4q1 10 7 12m11-12q-1 10-7 12m-2-2 3 3-3 4-3-4z'
 }
 const syncFields=[]
 let wear=!!wearingGift()
 const displayedGift=()=>wear?welcomeGift.item:null
 function choose(k,i){
  draft[k]=i
  if(k==='outfit'){
   draft.kitTone=0
   if(i===basics.outfit&&!draft.bottom)draft.bottom=basics.bottom
  }
  if(coversSlot(k,displayedGift()))wear=false
  update()
 }
 function choices(key,title,kind,palette){
  const row=document.createElement('div')
  row.className='editChoices '+kind
  row.setAttribute('role','group');row.setAttribute('aria-label',title)
  row.innerHTML='<div class="editLabel">'+title+'<span></span></div><div class="pickRow"></div>'
  const bar=row.lastChild
  const readout=row.querySelector('span')
  const controls=fields[key].map((name,i)=>{
   const button=document.createElement('button')
   button.setAttribute('aria-label',name)
   button.title=name
   if(palette){
    button.style.setProperty('--pigment',palette[i]||'linear-gradient(135deg,#563c36 50%,#dfab6b 50%)')
    button.innerHTML='<i></i>'
   }else if(key==='face'){
    button.innerHTML=icon(faceIcons[i]+' M9 11v1m6-1v1m-5 4q2 1 4 0')+'<span>'+name+'</span>'
   }else button.textContent=name
   button.onclick=()=>choose(key,i)
   bar.append(button)
   return button
  })
  syncFields.push(()=>{
   if(palette)readout.textContent=fields[key][draft[key]]
   controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===draft[key])))
  })
  const target=key==='kitTone'?clothes:body
  target.append(row)
  return row
 }
 function selectField(key,title,inCloset=false){
  const row=document.createElement('label')
  row.innerHTML='<span>'+(inCloset?icon(wardrobeIcons[key]):'')+title+'</span>'
  const field=document.createElement('select')
  field.dataset.field=key;field.setAttribute('aria-label',title)
  field.onchange=()=>choose(key,+field.value)
  row.append(field)
  let last=''
  syncFields.push(()=>{
   const items=inCloset?wardrobeChoices(draft,key):[...fields[key].entries()]
   // Show a worn welcome item instead of the clothing underneath. The
   // temporary choice is never copied into the numeric save fields.
   const gift=displayedGift()
   const covered=coversSlot(key,gift)
   if(covered)items.unshift([-1,rewardNames[gift]])
   const ids=items.map(([i])=>i).join(',')
   if(ids!==last){
    last=ids;field.replaceChildren()
    for(const [i,label] of items){
     const opt=new Option(label,i)
     opt.disabled=i===-1
     field.add(opt)
    }
    field.disabled=items.length<2
   }
   field.value=covered?-1:draft[key]
  })
  const target=inCloset?clothes:body
  target.append(row)
 }
 choices('look','Body type','bodyTypes')
 choices('face','Face','faceChoices')
 choices('skin','Skin tone','pigments',skinPalette)
 for(const [key,{name,min,max,read,format,spoken}] of Object.entries(measures)){
  const row=document.createElement('div')
  row.className='editMeasure'
  row.innerHTML='<span>'+name+'</span><button type="button" aria-label="Decrease '+name.toLowerCase()+'">−</button>'+
   '<input type="range" step="1" min="'+min+'" max="'+max+'" aria-label="'+name+'">'+
   '<button type="button" aria-label="Increase '+name.toLowerCase()+'">+</button><output></output>'
  const [,minus,slider,plus,value]=row.children
  function sync(){
   const n=read(draft)
   slider.value=n
   slider.setAttribute('aria-valuetext',spoken(n))
   value.value=format(n)
   minus.disabled=n===min
   plus.disabled=n===max
  }
  function adjust(n){
   if(pose===-3)front()
   setMeasure(draft,key,n)
   sync()
   // Only transforms change here. Keep the existing rig while dragging.
   applyMeasurements(model,draft)
  }
  slider.oninput=()=>adjust(slider.valueAsNumber)
  minus.onclick=()=>adjust(read(draft)-1)
  plus.onclick=()=>adjust(read(draft)+1)
  syncFields.push(sync)
  body.append(row)
 }
 selectField('build','Build')
 selectField('hair','Hairstyle')
 choices('hairTone','Hair color','pigments',hairPalette)
 const giftAvailable=welcomeGift.item&&(guest||welcomeGift.saved)
 // The tour uses the regular editor and its save checks. Only the hints differ.
 const guide=onSaved?document.createElement('div'):null
 if(guide){
  guide.className='editGuide'
  guide.setAttribute('role','status')
  $('garments').before(guide)
 }
 const giftToggle=document.createElement('button')
 if(giftAvailable){
  giftToggle.className='editGift'
  giftToggle.onclick=()=>{wear=!wear;update()}
  clothes.append(giftToggle)
 }
 selectField('outfit','Top / set',true)
 const shirtDye=choices('kitTone','Top color','pigments',topPalette)
 selectField('bottom','Bottoms',true)
 selectField('shoes','Shoes',true)
 selectField('hat','Hat',true)
 selectField('chain','Necklace',true)
 const hint=document.createElement('div')
 hint.className='closetHint'
 hint.textContent='Earn clothes in studios and battles, or visit the shops on Market Street.'
 const stars=document.createElement('div')
 stars.className='closetStars'
 stars.textContent=studioNames.map((m,j)=>starsFor(j)?m+starSummary(j):'').filter(Boolean).join('  /  ')||'Score 100 in a lesson to earn your first silver star.'
 clothes.append(hint,stars)
 const library=$('movesPanel'),rows=[]
 const available=danceOrder.filter(id=>canDance(state,id)).length
 library.innerHTML='<div class="danceSummary"><strong>Battle move</strong><span>'+available+' / '+danceOrder.length+' unlocked</span></div><p>Choose a move for battles and the Vinyl Club, then save.</p>'
 const glyphs=[
  'M4 7h16l-4-4m4 14H4l4 4','M5 19l6-14 2 14 6-14','M3 19l6-7-5-2 8-6m1 16 7-7-5-2 4-5',
  'M19 9a7 7 0 1 0-1 8m-3-8h5V4','M3 16l5-8 7 8 6-8','M4 17V7l8 10V7l8 10V7',
  'M7 14V4m10 16V10M5 6l2-2 2 2m6 6 2-2 2 2',
  'M2 7c8 0 12 10 20 10M2 17C10 17 14 7 22 7','M3 12l5-8 4 16 4-16 5 8',
  'M4 6l16 13h-5M20 6L4 19h5','M4 15V5h10v10h6V9M10 11v8h6','M3 8l5 5 4-9 5 15 4-6'
 ]
 for(const id of danceOrder){
  const open=canDance(state,id)
  const row=document.createElement('button')
  row.type='button';row.disabled=!open;row.dataset.dance=id
  const group=id>=9?id-3:id
  const detail=id===6?'Starter move':id===7||id===8?(open?'Defeated ':'Beat ')+(id===7?'Backpack Kid':'Dead Fool'):open?'Studio cleared':count(group)+' / 4 levels passed'
  row.innerHTML='<span class="moveIcon">'+icon(glyphs[id])+'</span><span><b>'+danceNames[id]+'</b><span>'+detail+'</span></span><em></em>'
  row.onclick=()=>selectDance(id)
  rows.push(row);library.append(row)
 }
 function syncDance(){
  for(const row of rows){
   const selected=+row.dataset.dance===(draft.dance??6)
   row.setAttribute('aria-pressed',String(selected))
   row.lastElementChild.innerHTML=row.disabled?icon('M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3'):selected?'✓':''
  }
  save.textContent=library.hidden?'Save look':'Save move'
  if(guide){
   const hint=!body.hidden?resumeTour&&!guest?'Choose your dancer name and look below.':'Find Hairstyle below, then tap Wardrobe.':
    !clothes.hidden?giftAvailable?(wear?'You’re wearing your '+rewardNames[welcomeGift.item]+'. Tap Save look.':'Try your '+rewardNames[welcomeGift.item]+', then tap Save look.'):
     'Check your outfit, then tap Save look.':
    'Pick a battle move, then tap Save move.'
   guide.textContent='Jazzy · '+hint
  }
 }

 function tab(index){
  body.hidden=index!==0;clothes.hidden=index!==1;library.hidden=index!==2
  if(index===2){picker.value=String(draft.dance??6);front()}
  syncDance()
  $('randomLook').hidden=!!index;$('basicLook').hidden=index!==1
  tabs.forEach((btn,i)=>{
   btn.setAttribute('aria-selected',String(i===index));btn.tabIndex=i===index?0:-1
  })
  $('garments').scrollTop=0
  if((index&&pose===-3)||(!index&&pose===-2))front()
 }
 tabs.forEach((btn,i)=>{
  btn.onclick=()=>tab(i)
  btn.onkeydown=e=>{
   if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
   e.preventDefault()
   const next=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3
   tab(next);tabs[next].focus()
  }
 })
 function update(){
  for(const sync of syncFields)sync()
  syncDance()
  shirtDye.hidden=draft.outfit===basics.outfit||displayedGift()==='gold'
  if(giftAvailable){
   giftToggle.textContent=rewardNames[welcomeGift.item]+' · '+(wear?'Take off':'Wear')
   giftToggle.setAttribute('aria-pressed',String(wear))
  }
  welcomeFit(model,displayedGift());dress(draft)
  const msg=restriction(draft)
  info.textContent=msg
  save.disabled=!!msg||blocked
  if(guestAction)guestAction.disabled=save.disabled
 }
 $('randomLook').onclick=()=>{randomizeAppearance(draft);update()}
 $('basicLook').onclick=()=>{Object.assign(draft,basics);wear=false;front();update()}
 $('cancel').onclick=()=>box.close()
 save.onclick=async()=>{
  if(restriction(draft)||blocked)return
  if(wear!==!!wearingGift()){
   save.disabled=true
   try{
    const result=await giftAction(wear?'wear':'hide')
    if(!result.item||!!result.wearing!==wear)throw Error()
    welcomeGift=result
    if(!save.isConnected||!box.open){applyStyle();return}
   }catch{info.textContent='Could not update your welcome gift. Try again.';return}
  }
  try{vault.setItem('districtStyle1',JSON.stringify(draft))}catch{info.textContent='Could not save on this device. Try again.';return}
  saved={...draft};applyStyle()
  onSaved?.()
  box.close()
  return true
 }
 const resetName=editName(body,()=>tab(0),guide?null:()=>saveEdits(true))
 const guestAction=body.querySelector('#guestSignIn')
 $('undoLook').onclick=()=>{
  draft={...saved};wear=!!wearingGift()
  picker.value=library.hidden?'-1':String(saved.dance??6)
  resetName?.();front();update()
 }
 // Name validation and gift persistence must finish before another edit or save.
 const submit=save.onclick
 async function saveEdits(signIn){
  if(save.disabled||rack.inert)return
  rack.inert=true
  try{
   const savedLook=await submit()
   if(savedLook&&signIn)await signInGuest('avatar')
  }finally{
   rack.inert=false
   save.disabled=!!restriction(draft)||blocked
   if(guestAction)guestAction.disabled=save.disabled
  }
 }
 save.onclick=()=>saveEdits(false)
 tab(0);update();box.showModal()
}
function previewTempo(id){return id===8?86.28/60:id===7?2:id===10?1/.57:id===11?1/.5484:1.65}
function showMirror(){
 const stage=$('orbitStage'),w=stage.clientWidth,h=stage.clientHeight
 if(!w||!h)return
 if(view.domElement.style.width!==w+'px'||view.domElement.style.height!==h+'px')view.setSize(w,h)
 glass.aspect=w/h;glass.updateProjectionMatrix()
 if(pose>=0)performMove(model,pose,(time-moveStart)*previewTempo(pose));else{resetMove(model);model.animate(time*1.7,false,false)}
 model.base.rotation.y=0
 stage.orbit.frame(model.base.scale.y,!!$('faceView'))
 view.render(mirror,glass)
 vanity.rotation.y=0
}


let battleMoves=[]
function chooseMoves(previous,total){
 const choices=[]
 for(let i=0;i<total;i++)for(let j=0;j<total;j++){
 if(i!==j&&i!==previous[0]&&j!==previous[1])choices.push([i,j])
 }
 return choices[Math.floor(Math.random()*choices.length)]
}
function resetMove(actor){
 for(const limb of actor.limbs)limb.wrist?.quaternion.identity()
 actor.body.parent.position.set(0,0,0);actor.body.parent.quaternion.identity()
 actor.body.position.set(0,1.23,0);actor.head.rotation.set(0,0,0)
 actor.body.quaternion.identity()
 for(const {arm,leg,shin,low,i} of actor.limbs){
 leg.position.set(leg.userData.hip??.123*i,1.23,0)
 for(const part of [arm,low,leg,shin,...shin.children.slice(1)])part.quaternion.identity()
 }
}
// Contralateral hip shift, alternating rear arm passes and planted feet.
function flossMove(actor,u){
 if(actor.rig)return playAction(actor,6,u)
 const phase=pi*u,swing=Math.sin(phase),hip=-.145*swing
 const h=1.015+.035*swing*swing,body=actor.body
 body.parent.position.x=hip
 body.position.set(0,h+.13,0)
 body.rotation.set(.035,.12*Math.cos(phase),-.14*swing)
 actor.head.rotation.set(.045*Math.cos(phase*2),-body.rotation.y,-body.rotation.z*.65)
 for(const {arm,low,leg,shin,foot,i} of actor.limbs){
  const dx=.34*i-hip-leg.position.x
  const bend=Math.acos(Math.min(1,Math.hypot(dx,h)/1.10))
  leg.position.y=body.position.y
  leg.rotation.set(-bend,0,Math.atan2(dx,h),'ZXY')
  shin.rotation.x=2*bend
  foot.quaternion.copy(shin.quaternion).invert().multiply(leg.quaternion.clone().invert())
  // Change depth only when the arm has swung clear of its hip.
  const rear=Math.max(0,Math.cos(phase/2+i*pi/4))
  arm.rotation.set(-.56+1.3*rear,0,.99*swing+.13*i,'ZXY')
  low.rotation.x=-.14
 }
}
// The Blender rig uses half-beats for its internal clock.
function lastWaveMove(actor,u){
 if(actor.blender)return actor.blender(u)
 if(typeof playerWave==='function'&&playerWave)return playerWave(actor,u)
 // Lightweight fallback while the rig loads or the network is unavailable.
 const t=u%64,phase=t*pi,shift=Math.sin(phase*.5)
 const air=Math.max(0,1-((t-34)/.53)**2)*.31
 const turn=t>=32&&t<44?Math.min(1,(t-32)/2,(44-t)/2):0
 const {body,head}=actor
 const h=1.01-.05*Math.cos(phase*2)
 body.parent.position.set(.1*shift,air,0)
 body.position.set(0,h+.13,0)
 body.rotation.set(.06,1.2*turn+.14*shift,-.12*shift)
 head.rotation.set(.045*Math.sin(phase),-.54*body.rotation.y,0)
 for(const {i,leg,shin,foot,arm,low} of actor.limbs){
  const dx=.32*i-leg.position.x-.1*shift
  const bend=Math.acos(clamp(Math.hypot(dx,h)/1.10,0,1))
  leg.position.y=body.position.y
  leg.rotation.set(-bend,0,Math.atan2(dx,h),'ZXY')
  shin.rotation.x=2*bend
  foot.quaternion.copy(shin.quaternion).invert().multiply(leg.quaternion.clone().invert())
  const wave=i<0&&((t>=15&&t<24)||(t>=32&&t<40)||(t>=56&&t<63))
  arm.rotation.set(wave?-.52:.42,0,i*(wave?1.58+.45*Math.cos(phase):.28+.18*shift),'ZXY')
  low.rotation.x=wave?-1.75:-.49
 }
}
// The 32 music beats cover all 64 half-beats in the original Blender take.
// Ease from the longer pattern demo into the recorded pace by count five.
function goodbyePose(u){
 const demo=Math.max(0,-4-u)
 const pose=2*u+(demo<1?demo*demo/2:demo-.5)
 return Math.max(-13,Math.min(64-1/8,pose))
}
function marchMove(actor,u){
 // A grounded half-cycle per foot. The support leg bends to absorb the step.
 const a=Math.PI*u,swing=Math.sin(a),bounce=Math.sin(a*2)
 const h=1.055-.033*Math.cos(a*2)-.012*bounce
 const {body,head}=actor,root=body.parent
 root.position.set(.044*swing,0,0);root.quaternion.identity()
 body.position.set(0,h+.13,0)
 body.rotation.set(.055+.019*bounce,.145*swing,-.035*swing)
 head.rotation.set(-.034-.027*bounce,-.115*swing,.025*swing)
 for(const {leg,shin,foot,arm,low,i} of actor.limbs){
  const lift=Math.max(0,-i*swing)**2
  const y=h-.245*lift,z=lift*(.139+.046*Math.cos(a)),x=-.044*swing
  const bend=Math.acos(Math.min(1,Math.hypot(x,y,z)/1.10))
  leg.position.y=body.position.y
  leg.rotation.set(-bend-Math.atan2(z,y),0,Math.atan2(x,y),'ZXY')
  shin.rotation.set(2*bend,0,0)
  foot.quaternion.copy(shin.quaternion).invert().multiply(leg.quaternion.clone().invert())
  foot.rotateX(.22*lift)
  arm.rotation.set(.17-.53*i*swing,0,.14*i)
  low.rotation.set(-.92-.28*i*swing,0,0)
 }
}
function performMove(actor,move,u){
 if(move>=9&&move<=11)return playStudy(actor,move,u)
 if(move===6)return marchMove(actor,u)
 if(move===7)return flossMove(actor,u)
 if(move===8)return lastWaveMove(actor,u<0?goodbyePose(u):u*2%64)
 if(move==='byeByeBye'||move==='lastWave')return lastWaveMove(actor,goodbyePose(u))
 if(move==='floss')return flossMove(actor,u)
 if(move===0)actor.twoStep(u+.85)
 else demonstrate(u+8,actor,move)
}
// Nova and Rio rehearse the studio dances in four-bar phrases. Rio changes
// one bar earlier so they never pause or switch steps in unison.
let plazaBeat=0
function rehearse(actor,index,beat){
 const clock=beat+index*4,phrase=Math.floor(clock/16),local=clock%16
 const move=(phrase+index*2)%moves.length
 if(!actor.rig){
  resetMove(actor)
  performMove(actor,move,local)
  return
 }
 const t=local+(move===0?.85:0)
 if(phrase>0&&local<.5){
  const previous=(move+moves.length-1)%moves.length
  const f=local*2
  playAction(actor,previous,local+(previous===0?.85:0))
  playAction(actor,move,t,f*f*(3-2*f))
 }else playAction(actor,move,t)
}
function plazaDancers(dt){
 if(room||battle)return
 // Continue when muted. Ease toward the district track's pulse as audio starts or loops.
 plazaBeat+=dt*96/60
 if(playingArea==='district'&&!streetAudio.paused){
  const offset=streetAudio.currentTime*96/60-plazaBeat
  plazaBeat+=(offset-Math.round(offset))*Math.min(dt*3,1)
 }
 for(let i=0;i<2;i++){
  const actor=npcs[i]
  if(reduceMotion)actor.animate(time*1.7+i,false,false)
  else rehearse(actor,i,plazaBeat)
 }
}
// Use the ensemble's existing warm-up clips during the pattern and count-in.
// Keep the final transition on the same audio clock as the first scored step.
function rivalMove(actor,opponent,move,u){
 if(u>=0||!(opponent===1||opponent===2||opponent===4))return performMove(actor,move,u)
 const phase=opponent===1?0:opponent===2?2:1
 const ease=x=>x*x*(3-2*x)
 const mix=ease(Math.max(0,1+u/.75))
 if(!actor.rig){
  // A slow connection may leave the procedural dancer on screen for the intro.
  resetMove(actor)
  actor.animate((u+phase)*pi/2,false,true)
  if(mix>0){
   const pose=actor.introPose??=jointsOf(actor).map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}))
   for(const {b,p,q} of pose){p.copy(b.position);q.copy(b.quaternion)}
   resetMove(actor)
   performMove(actor,move,u*mix)
   for(const {b,p,q} of pose){b.position.lerp(p,1-mix);b.quaternion.slerp(q,1-mix)}
  }
  return
 }
 if(mix>0){
  // Sample the actual opening step, including each routine's start offset.
  performMove(actor,move,u*mix)
  playAction(actor,9,u+phase-.5,1-mix)
  return
 }
 // Start with loose side steps, then settle into the groove as the music comes up.
 const count=ease(Math.min(1,Math.max(0,(u+5)/2)))
 playAction(actor,0,u+phase+.85)
 playAction(actor,9,u+phase-.5,.36+.64*count)
}
function streetView(w,h,u){
 const tall=w<h,d=tall?Math.max(9,6.55*h/w):Math.max(5.85,10.6*h/w)
 // Ease into the matchup during the demo. Lock the camera for the spoken count and scoring.
 const intro=reduceMotion?0:clamp((-u-4)/4,0,1),arc=intro*intro*(3-2*intro)
 lens.position.set(-d*.22*arc,2.1-.76*arc,2+d*(1+.07*arc));lens.lookAt(0,1.26,2)
 lens.near=clamp(d-9,.15,2.9);lens.setViewOffset(w,h,tall?0:.196*w,tall?.204*h:0,w,h)
 performMove(cast[0],battleMoves[0],u)
 rivalMove(cast[battle],battle,battleMoves[1],u)
 r.render(s,lens)
}
// Keep full precision on the audio clock. Only the visible label is rounded.
function tempoLabel(bpm){return Number(bpm.toFixed(2))+' BPM'}
// Solo themes stay out of studio lessons and seeded multiplayer rounds.
const backpackSong={title:'Swish Swish',slug:'instrumental-swish-swish-snl',bpm:120,bars:4,rate:1}
// One four-beat count-in plus eight scored bars at the recording's pulse.
const deadFoolSong={title:'Bye Bye Bye',slug:'instrumental-bye-bye-bye',bpm:86.28,bars:8,rate:1}
function signatureBattle(tracks,opponent,duel){
 if(!tracks.length||duel)return null
 return opponent===4?backpackSong:opponent===5?deadFoolSong:null
}
function rivalEdit(tracks,opponent,roster){
 if(!tracks.length||(opponent!==1&&opponent!==2))return null
 const id=opponent===1?'practice-nova':'practice-rio'
 const rival=roster?.ghosts.find(g=>g.house&&g.id===id)
 const song=rival&&tracks.find(t=>t.slug===rival.slug&&t.bpm===rival.bpm)
 return song?{...song,dailyMask:rival.mask}:null
}
const recentBattleSongs=[]
function battleSong(tracks,bars,seed){
 if(!tracks.length)return null
 let song
 if(seed!=null){
  // Match the server. The lower digits still pick the tap pattern.
  song=tracks[Math.floor(seed/(23*2*8))%tracks.length]
 }else{
  const pool=tracks.filter(t=>!recentBattleSongs.includes(t.level))
  const choices=pool.length?pool:tracks
  song=choices[Math.floor(Math.random()*choices.length)]
  recentBattleSongs.push(song.level)
  if(recentBattleSongs.length>2)recentBattleSongs.shift()
 }
 return cutForBars(song,bars)
}
function cutForBars(song,bars){
 // The longer cut continues the same take without changing playback speed.
 return bars>song.bars?{...song,slug:song.slug+'-8',bars:8}:song
}
async function readEdit(audio,track){
 const response=await fetch('/groove/music/'+track.slug+'.mp3',{signal:AbortSignal.timeout?.(12000)})
 if(!response.ok)throw Error('Music unavailable')
 const buffer=await audio.decodeAudioData(await response.arrayBuffer())
 if(Math.abs(buffer.duration-(track.bars+(track.countStride??1))*240/track.bpm)>.075)throw Error('Incomplete edit')
 return buffer
}
function lessonDeadline(work,ms){
 let timer
 const timeout=new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('Lesson timed out')),ms)
 })
 return Promise.race([work,timeout]).finally(()=>clearTimeout(timer))
}

// A mobile browser can resolve resume() while its audio clock is still frozen.
// Start on the tap, then verify actual playback time before opening an attempt.
async function prepareLessonAudio(ctx,assets){
 ctx.resume().catch(()=>{})
 const loaded=await lessonDeadline(assets,15000)
 for(let attempt=0;attempt<2;attempt++){
  if(ctx.state==='closed')break
  if(attempt){
   if(ctx.state==='running')await lessonDeadline(ctx.suspend(),600)
   ctx.resume().catch(()=>{})
  }
  const start=ctx.currentTime,until=performance.now()+(attempt?1400:600)
  do{
   await new Promise(resolve=>setTimeout(resolve,40))
   if(ctx.state==='closed')throw Error('Lesson closed')
   if(ctx.state==='running'&&ctx.currentTime>start)return loaded
  }while(performance.now()<until)
 }
 throw Error('Lesson clock stopped')
}

// Compare clocks only when frames arrive. Slow rendering by itself is fine.
function watchLessonClock(ctx){
 let last=ctx.currentTime,advanced=performance.now()
 return ()=>{
  const now=performance.now()
  if(ctx.currentTime!==last){last=ctx.currentTime;advanced=now}
  return now-advanced>1800
 }
}
// One bar of eighth-note slots. Keep beat one clear after the count-in.
const battleRanges=[{minBpm:84,maxBpm:100,minScore:70,maxScore:85},{minBpm:104,maxBpm:120,minScore:80,maxScore:95}]
const previousTempo=[]
function nextTempo(opponent){
 const {minBpm,maxBpm}=battleRanges[opponent-1]
 const previous=previousTempo[opponent]
 const draw=minBpm+Math.floor(Math.random()*(maxBpm-minBpm+(previous==null?1:0)))
 return previousTempo[opponent]=draw>=previous?draw+1:draw
}
function opponentScore(opponent){
 const {minScore,maxScore}=battleRanges[opponent-1]
 return minScore+Math.floor(Math.random()*(maxScore-minScore+1))
}
const battlePatterns=[
 ['11001010','10110010','10101100','10101001','10011010','10100110','11001001','10011001'],
 ['11011010','10110110','11010101','10101101','10011011','11001101','10110101','11010011']
]
const bags=[[],[]],lastPatterns=['','']
function battlePattern(opponent){
 const i=opponent-1,bag=bags[i]
 if(!bag.length)bag.push(...battlePatterns[i])
 const options=bag.filter(pattern=>pattern!==lastPatterns[i])
 const choice=options[Math.floor(Math.random()*options.length)]
 bag.splice(bag.indexOf(choice),1)
 lastPatterns[i]=choice
 return choice
}
function compose(audio,beat,bars,seed){
 const random=seed==null?Math.random:()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 if(seed!=null)lastKey=-1
 const pick=a=>a[Math.floor(random()*a.length)]
 lastKey=lastKey<0?pick([31,33,36,38,40]):31+(lastKey-31+pick([2,3,5,7]))%10
 const rate=24000,buffer=audio.createBuffer(2,Math.round(rate*4*bars*beat),rate),out=buffer.getChannelData(0)
 const root=lastKey,move=pick([5,-2,3,7]),color=pick([.32,.85,1.45]),swing=pick([0,.034,.055])
 const kick=pick([[0,3,6,8,11],[0,4,8,12],[0,2,7,10,14],[0,5,8,10]])
 const bass=pick([[0,3,6,8,11,14],[0,2,5,7,10,12,15],[0,4,6,9,11,14]])
 const hook=Array.from({length:5},()=>pick([0,3,5,7,10,12]))
 function voice(t,d,v,fn){
 const first=Math.round(t*beat*rate)
 for(let j=0;j<d*rate&&first+j<out.length;j++){
 const x=j/rate;out[first+j]+=v*Math.min(1,x*420,(d-x)*120)*fn(x)
 }}
 function tone(t,n,len,v,c){
 const f=2*pi*440*2**((n-69)/12)
 voice(t,len,v,x=>Math.exp(-2.1*x/len)*(Math.sin(f*x+c*Math.sin(2*f*x)*Math.exp(-9*x))+.19*Math.sin(f*x*2.007)))
 }
 for(let bar=0;bar<bars;bar++){
 const start=bar*4,key=root+(bar%2)*move
 for(let j=0;j<16;j++){
 const t=start+j/4+(j%2?swing:0)
 if(kick.includes(j)){
  voice(t,.38,.81,x=>Math.sin(2*pi*(49*x+1.85*(1-Math.exp(-52*x))))*Math.exp(-11*x))
  voice(t,.095,.21,x=>Math.sin(2*pi*144*x)*Math.exp(-45*x))
 }
 if(j===4||j===12){
 voice(t,.19,.34,x=>Math.sin(2*pi*180*x)*Math.exp(-24*x))
 for(let k=0;k<3;k++)voice(t+k*.017,.15,.19,x=>(random()*2-1)*Math.exp(-26*x))
 }
 if(j%2===0||random()<.27){let prev=0;voice(t,.1,j%4===2?.105:.055,x=>{let v=random()-.5,d=v-prev;prev=v;return d*Math.exp(-38*x)})}
 if(bass.includes(j))tone(t,key+(j?pick([0,0,7,10,12]):0),beat*.55,kick.includes(j)?.34:.49,.55)
 }
 for(const n of [12,15,19,22])for(const t of [0,1.5,2.75])tone(start+t,key+n,beat*.72,.094,color)
 const rhythm=bar%2?[0,.75,1.5,2.25,3]:[0,.75,1.5,2.5,3.25]
 rhythm.forEach((t,j)=>{let n=key+24+(bar%2&&j===4?0:hook[j]);tone(start+t,n,.32,.16,color);tone(start+t+.375,n,.25,.042,color)})
 }
 // A dry center for phone speakers. Only the guitar chops and room tails go wide.
 const right=buffer.getChannelData(1),guitar=new Float32Array(out.length)
 const leftLag=Math.round(.013*rate),rightLag=Math.round(.023*rate)
 const upstrokes=pick([[2,7,10,14],[3,6,11,14],[2,6,9,15]])
 for(let bar=0;bar<bars;bar++){
  const chord=root+move*(bar%2)
  for(const slot of upstrokes){
   const first=Math.round((4*bar+slot/4+(slot%2?swing:0))*beat*rate)
   for(const [string,interval] of [22,27,31,38].entries()){
    const pitch=2*pi*440*2**((chord+interval-69)/12)
    const offset=first+string*49
    for(let n=0;n<rate*.16&&offset+n<out.length;n++){
     const x=n/rate,w=pitch*x
     guitar[n+offset]+=.052*Math.min(1,x*1600)*Math.exp(-29*x)*(Math.sin(w)+.45*Math.sin(w*2.002)+.19*Math.sin(w*3))
    }
   }
  }
 }
 // Parallel saturation, short slap and a centered bass line. Keep the beat grid sample exact.
 for(let j=0;j<out.length;j++){
  const mono=out[j],dry=mono+.11*Math.tanh(2.3*mono),pluck=guitar[j]
  const l=j>=leftLag?guitar[j-leftLag]:0,r=j>=rightLag?guitar[j-rightLag]:0
  const gain=.76*Math.min(1,(out.length-j)/400)
  out[j]=gain*Math.tanh(dry+pluck+.19*r)
  right[j]=gain*Math.tanh(dry+.55*pluck+.67*l)
 }
 return buffer
}

const films=[[[[540,143,-63],[600,269,87],[439,256,22],[618,389,59],[401,378,-65],[637,481,-114],[478,450,-218],[572,513,26],[485,518,-26],[599,689,-37],[437,701,-97],[601,850,39],[399,849,-18],[591,866,39],[403,865,-17],[639,913,-90],[377,919,-159]],[[526,144,-59],[578,270,88],[418,255,23],[591,391,69],[378,376,-65],[614,484,-91],[459,440,-208],[550,513,24],[464,517,-24],[587,688,-55],[428,705,-101],[602,849,21],[403,850,-17],[592,866,20],[406,867,-16],[638,914,-112],[375,920,-159]],[[504,145,-63],[558,269,80],[395,255,23],[568,389,67],[351,376,-76],[589,485,-84],[438,430,-227],[530,514,20],[444,518,-20],[578,688,-55],[415,704,-83],[601,847,26],[403,849,13],[592,865,26],[407,865,15],[636,911,-107],[373,918,-125]],[[483,147,-82],[542,271,61],[372,258,12],[550,391,48],[329,381,-98],[568,485,-97],[413,430,-260],[510,524,17],[420,528,-17],[567,694,-40],[401,707,-50],[594,846,35],[402,851,59],[584,864,34],[409,865,64],[637,908,-96],[376,919,-73]],[[463,148,-89],[528,273,52],[354,261,5],[538,392,42],[313,384,-98],[553,487,-95],[390,440,-258],[495,522,16],[403,528,-16],[548,692,-28],[391,704,-39],[576,844,39],[403,849,70],[564,862,38],[414,862,75],[628,901,-90],[378,919,-58]],[[447,148,-75],[515,268,56],[339,263,14],[531,387,46],[306,382,-78],[544,486,-85],[367,460,-239],[486,520,15],[394,528,-15],[528,685,-26],[380,697,-43],[538,839,47],[402,848,63],[523,857,47],[416,863,66],[594,898,-74],[377,917,-59]],[[435,145,-61],[506,264,57],[328,260,26],[527,385,38],[303,387,-53],[536,488,-101],[344,484,-215],[479,520,12],[384,527,-12],[506,679,-31],[379,701,-47],[492,834,65],[401,844,62],[474,852,68],[415,862,66],[546,894,-45],[379,915,-58]],[[423,142,-53],[504,263,57],[322,261,38],[524,386,24],[300,391,-31],[530,487,-129],[322,499,-192],[473,518,10],[379,524,-10],[490,689,-43],[375,704,-56],[458,836,76],[399,844,57],[446,851,82],[408,860,62],[503,900,-29],[378,917,-64]],[[417,144,-40],[500,263,62],[319,266,53],[523,386,23],[299,394,-13],[527,492,-134],[306,501,-176],[466,525,8],[375,531,-8],[475,695,-52],[373,703,-57],[445,844,64],[400,844,53],[438,859,70],[407,860,58],[493,905,-40],[377,919,-64]],[[410,144,-35],[499,262,61],[318,265,60],[522,385,21],[296,393,-4],[524,495,-134],[303,500,-171],[462,526,5],[372,531,-5],[468,698,-60],[371,704,-57],[443,847,50],[400,844,54],[436,861,56],[406,860,59],[491,907,-49],[378,917,-62]],[[406,141,-35],[498,259,59],[316,263,63],[521,386,17],[298,389,-2],[523,493,-137],[303,498,-174],[460,522,3],[368,527,-3],[465,699,-68],[368,704,-59],[442,847,47],[400,846,52],[438,861,52],[408,861,56],[490,907,-57],[377,918,-65]],[[403,143,-33],[497,261,58],[316,265,65],[520,387,10],[296,391,-10],[516,496,-142],[301,501,-192],[460,526,2],[366,530,-2],[469,700,-69],[367,707,-52],[444,841,67],[400,844,75],[438,854,75],[407,859,82],[489,906,-39],[376,917,-39]],[[400,146,-37],[500,262,55],[319,268,63],[518,386,-4],[299,394,-13],[498,493,-164],[305,505,-198],[460,529,1],[364,532,-1],[491,697,-81],[368,705,-56],[464,833,78],[398,844,89],[450,847,88],[408,860,98],[499,901,-31],[374,918,-24]],[[400,143,-35],[504,260,52],[325,267,74],[521,388,-17],[307,393,6],[475,481,-176],[310,502,-183],[465,523,-1],[370,527,1],[511,687,-94],[371,702,-71],[500,821,49],[400,843,61],[486,837,57],[413,858,69],[535,891,-67],[376,918,-57]],[[405,142,-44],[510,256,41],[336,266,79],[526,390,-45],[319,391,19],[453,462,-199],[316,493,-176],[473,524,-3],[376,527,3],[528,687,-91],[378,703,-58],[542,827,22],[400,845,68],[532,842,26],[414,860,74],[586,890,-105],[377,915,-55]],[[414,142,-66],[518,252,27],[351,269,75],[537,389,-76],[333,391,39],[439,431,-234],[326,494,-136],[480,521,-8],[384,527,8],[541,691,-96],[378,699,-38],[583,837,0],[399,846,90],[576,854,2],[411,862,95],[621,899,-140],[370,916,-36]],[[425,144,-67],[530,248,29],[371,270,85],[549,387,-84],[357,397,78],[441,403,-245],[340,497,-76],[495,515,-13],[401,517,13],[547,692,-115],[387,701,-41],[600,840,-23],[402,848,75],[597,855,-22],[411,865,79],[624,910,-171],[370,916,-54]],[[441,145,-57],[548,246,38],[393,270,94],[570,381,-85],[382,396,92],[451,384,-240],[362,499,-59],[515,512,-15],[421,513,15],[557,692,-117],[395,698,-47],[599,844,-30],[403,847,55],[595,861,-29],[412,864,58],[624,911,-176],[369,917,-73]],[[460,143,-55],[570,244,39],[414,268,92],[600,377,-88],[402,392,88],[478,374,-241],[388,501,-57],[537,511,-15],[444,512,14],[566,694,-103],[404,697,-51],[598,845,-6],[403,848,49],[593,860,-3],[415,865,52],[624,913,-145],[369,917,-77]],[[479,144,-55],[593,242,36],[435,267,89],[632,374,-92],[424,391,82],[509,370,-246],[413,496,-68],[560,512,-15],[465,512,14],[578,697,-96],[417,697,-53],[602,845,19],[407,846,52],[596,860,24],[419,863,55],[623,910,-112],[372,916,-72]],[[497,144,-57],[612,243,36],[451,265,90],[660,374,-87],[443,388,77],[538,373,-241],[433,491,-85],[575,514,-17],[481,511,17],[589,698,-101],[434,693,-55],[603,844,21],[425,839,64],[597,860,27],[439,860,68],[623,908,-106],[381,908,-55]],[[511,140,-50],[627,244,40],[463,264,93],[681,370,-72],[454,389,64],[570,392,-228],[445,487,-108],[586,515,-20],[494,510,20],[605,693,-116],[452,686,-64],[602,844,2],[457,832,69],[595,857,8],[478,850,74],[620,910,-126],[418,899,-44]],[[524,139,-43],[640,245,36],[472,263,94],[684,372,-58],[465,389,53],[599,429,-208],[455,488,-129],[594,516,-21],[506,513,21],[615,691,-118],[476,686,-64],[603,843,5],[500,827,80],[594,855,13],[521,844,88],[622,911,-121],[465,897,-25]],[[532,138,-39],[651,249,31],[478,265,91],[684,381,-38],[470,392,43],[629,468,-175],[461,493,-137],[606,519,-18],[514,519,18],[619,696,-108],[502,692,-56],[600,847,24],[533,832,81],[594,860,32],[550,849,89],[624,913,-97],[500,902,-23]],[[542,138,-44],[655,253,30],[480,267,70],[677,387,-18],[470,395,21],[659,497,-153],[466,497,-148],[612,515,-11],[520,515,11],[620,693,-87],[523,693,-44],[600,848,32],[552,842,67],[598,862,38],[562,859,71],[627,911,-82],[515,908,-46]],[[548,141,-48],[657,253,31],[481,266,57],[680,385,-11],[466,391,4],[680,497,-153],[469,495,-165],[617,514,-8],[524,515,8],[619,691,-72],[531,693,-38],[599,845,36],[554,840,64],[598,859,41],[563,858,68],[626,909,-77],[515,908,-49]],[[551,137,-31],[662,250,43],[484,265,65],[687,376,-3],[469,392,0],[685,488,-148],[472,497,-180],[623,516,-6],[529,517,6],[623,692,-71],[526,691,-38],[600,844,46],[548,837,73],[596,858,53],[559,855,77],[626,910,-62],[513,907,-36]],[[557,137,-32],[666,253,46],[486,267,66],[690,378,-3],[471,394,-9],[690,489,-158],[476,496,-201],[628,519,-7],[533,521,7],[626,695,-84],[517,694,-46],[601,847,49],[542,831,95],[595,860,58],[556,848,102],[625,915,-61],[514,906,-12]],[[564,138,-34],[666,256,49],[486,266,61],[690,377,-3],[466,390,-18],[691,493,-165],[475,491,-207],[626,522,-8],[529,522,8],[633,696,-105],[492,693,-72],[603,845,36],[532,820,91],[593,856,46],[551,837,102],[627,916,-74],[504,897,-7]],[[566,137,-24],[661,256,55],[484,261,58],[685,377,15],[457,383,-19],[687,489,-130],[475,484,-190],[619,522,-6],[521,522,6],[632,693,-93],[471,680,-72],[605,842,31],[502,813,78],[595,856,39],[520,826,88],[627,914,-74],[469,885,-13]],[[567,135,-46],[650,256,54],[477,256,41],[674,376,28],[446,379,-44],[679,481,-113],[486,473,-217],[611,519,0],[517,520,0],[621,692,-58],[457,680,-51],[606,843,43],[462,819,74],[597,859,47],[479,837,80],[627,913,-70],[423,887,-30]],[[565,137,-77],[635,262,58],[468,254,15],[660,382,46],[431,379,-79],[667,482,-97],[508,455,-241],[601,516,14],[511,519,-14],[612,691,-25],[453,691,-62],[607,846,74],[423,835,38],[599,862,77],[432,855,40],[628,911,-46],[388,906,-90]],[[553,140,-82],[612,268,75],[454,253,8],[634,385,66],[415,377,-103],[648,486,-80],[512,415,-249],[582,513,25],[495,514,-25],[604,689,-29],[449,699,-92],[603,847,67],[408,849,1],[595,862,70],[412,866,3],[629,910,-60],[383,918,-141]],[[542,142,-64],[592,269,90],[438,251,18],[610,388,82],[394,374,-105],[628,491,-57],[503,389,-244],[565,511,27],[478,514,-27],[595,691,-46],[441,702,-103],[602,848,46],[410,851,-10],[594,863,49],[414,867,-7],[629,913,-84],[381,919,-153]],[[524,143,-62],[574,270,87],[418,251,21],[592,390,81],[371,373,-111],[608,493,-51],[484,377,-254],[547,513,23],[457,518,-23],[584,692,-54],[429,707,-91],[603,844,48],[413,851,15],[595,859,54],[417,866,20],[628,911,-83],[382,919,-124]],[[504,145,-75],[557,269,72],[396,253,14],[574,388,69],[346,374,-125],[590,492,-58],[459,373,-276],[528,522,18],[434,527,-18],[572,693,-42],[413,707,-60],[598,846,60],[410,851,60],[589,862,68],[418,866,66],[630,908,-69],[381,917,-73]],[[487,146,-88],[543,269,55],[375,254,6],[559,388,53],[323,376,-131],[575,494,-70],[431,377,-288],[511,522,15],[416,529,-15],[554,696,-26],[401,708,-39],[578,844,72],[409,852,81],[567,861,76],[420,866,88],[624,902,-51],[382,917,-46]],[[469,143,-93],[535,270,43],[360,255,5],[550,390,41],[308,374,-117],[564,496,-79],[406,396,-277],[499,518,13],[404,524,-13],[531,689,-22],[390,700,-34],[542,837,83],[412,847,83],[528,854,86],[425,861,89],[592,898,-35],[382,917,-41]],[[455,141,-80],[528,267,44],[349,255,18],[544,389,35],[303,372,-87],[554,496,-89],[379,429,-255],[488,519,10],[395,523,-10],[506,686,-23],[385,697,-34],[501,835,88],[409,843,83],[486,853,92],[421,860,89],[548,898,-25],[381,916,-38]],[[445,140,-57],[523,266,51],[342,255,39],[541,391,25],[308,375,-48],[546,497,-113],[347,473,-225],[479,524,7],[385,525,-7],[486,696,-40],[380,702,-45],[465,840,81],[408,844,74],[455,855,87],[417,860,79],[507,904,-27],[383,916,-44]],[[437,143,-45],[519,266,54],[339,260,52],[538,392,16],[312,388,-18],[539,501,-136],[321,497,-189],[474,527,4],[382,527,-4],[476,704,-58],[380,707,-57],[451,846,66],[408,847,59],[446,860,73],[414,862,64],[495,908,-40],[383,918,-58]],[[428,139,-41],[518,266,50],[337,263,59],[536,395,4],[308,391,-7],[537,506,-151],[308,500,-180],[471,528,1],[379,530,-1],[473,702,-60],[377,708,-53],[452,845,68],[407,847,65],[447,859,75],[414,864,70],[494,908,-40],[380,920,-52]],[[424,140,-42],[518,266,44],[335,262,60],[534,399,-1],[305,389,-7],[538,511,-152],[308,497,-190],[469,528,0],[375,529,0],[472,706,-63],[378,708,-52],[452,845,76],[408,847,73],[447,859,84],[416,864,79],[493,907,-34],[382,917,-44]],[[419,141,-36],[517,266,48],[336,265,68],[533,398,-1],[310,391,-8],[533,510,-150],[312,499,-199],[468,531,-1],[374,531,1],[479,707,-68],[377,709,-48],[458,842,82],[408,843,89],[452,854,91],[417,859,92],[493,907,-26],[382,916,-29]],[[418,142,-30],[519,264,48],[341,267,74],[535,394,-14],[319,394,-2],[518,503,-166],[317,504,-194],[470,534,-3],[375,535,3],[491,699,-62],[378,704,-37],[481,829,90],[408,842,103],[469,846,94],[420,859,105],[515,895,-18],[381,914,-13]],[[421,140,-42],[524,258,36],[350,267,74],[543,386,-38],[329,396,13],[500,482,-198],[326,506,-175],[477,527,-7],[381,530,7],[511,696,-76],[381,705,-38],[520,823,66],[409,845,102],[511,841,68],[423,860,109],[560,886,-52],[381,915,-13]],[[425,139,-57],[530,253,22],[363,265,78],[550,383,-61],[343,394,41],[477,463,-214],[337,501,-131],[486,517,-14],[395,518,14],[529,690,-97],[386,699,-39],[566,830,11],[406,848,86],[558,845,14],[420,863,92],[606,890,-123],[379,916,-36]],[[434,140,-60],[536,248,22],[378,268,85],[557,381,-73],[360,396,69],[459,433,-219],[351,498,-82],[495,517,-16],[406,520,16],[548,692,-111],[393,700,-33],[597,838,-20],[409,846,87],[592,852,-18],[420,862,92],[627,905,-165],[376,914,-37]],[[450,141,-56],[551,245,28],[397,274,87],[567,381,-77],[385,405,83],[454,405,-217],[371,504,-54],[518,512,-15],[427,515,15],[555,697,-119],[403,701,-44],[603,843,-33],[410,848,64],[600,857,-31],[422,865,68],[630,913,-178],[377,916,-57]],[[465,140,-52],[570,242,33],[418,271,89],[585,379,-82],[406,402,83],[469,388,-222],[395,511,-53],[540,508,-15],[448,511,15],[565,693,-111],[413,692,-48],[603,844,-29],[410,848,41],[599,859,-27],[421,865,42],[629,913,-169],[376,916,-78]],[[483,142,-53],[592,243,33],[439,268,92],[615,377,-91],[429,396,89],[492,375,-233],[417,506,-47],[561,511,-16],[467,512,16],[577,696,-95],[423,692,-43],[606,842,-1],[412,846,43],[601,857,2],[424,865,44],[628,911,-134],[376,915,-78]],[[500,143,-59],[614,242,31],[456,266,92],[650,378,-93],[450,395,94],[525,369,-232],[434,504,-44],[576,519,-17],[481,516,17],[588,700,-82],[434,694,-36],[607,846,29],[422,844,66],[602,861,34],[434,864,68],[628,909,-99],[381,911,-55]],[[515,142,-61],[630,244,33],[468,265,91],[679,377,-83],[462,392,88],[553,375,-219],[449,501,-60],[587,524,-20],[492,518,19],[600,699,-87],[448,692,-37],[608,844,35],[446,836,86],[602,859,41],[461,856,90],[625,912,-95],[403,902,-31]],[[528,138,-55],[643,247,34],[476,264,90],[694,376,-68],[469,392,73],[589,406,-211],[458,497,-89],[595,522,-21],[503,515,21],[615,697,-105],[468,687,-43],[609,843,19],[481,828,98],[600,855,26],[502,846,105],[627,910,-111],[445,896,-13]],[[538,137,-49],[654,248,28],[482,263,86],[696,379,-55],[474,392,54],[621,448,-200],[465,495,-117],[604,520,-19],[513,515,19],[623,694,-113],[491,686,-44],[609,845,11],[516,823,107],[600,856,18],[539,841,115],[629,914,-113],[487,895,2]],[[547,135,-43],[661,253,27],[486,263,76],[688,386,-36],[475,392,29],[655,487,-176],[467,496,-146],[612,518,-13],[519,517,13],[623,695,-97],[512,694,-40],[606,849,26],[548,832,99],[602,861,33],[562,848,106],[630,913,-91],[517,903,-6]],[[553,136,-48],[662,256,29],[486,264,59],[683,392,-17],[473,393,7],[682,505,-157],[469,497,-167],[619,515,-6],[524,514,6],[623,693,-76],[528,692,-40],[604,847,44],[557,838,80],[602,861,51],[566,855,85],[632,912,-70],[522,904,-30]],[[555,135,-43],[663,255,38],[486,264,60],[683,390,-4],[472,392,2],[683,501,-145],[472,496,-175],[622,513,-4],[527,512,4],[625,695,-79],[530,693,-50],[605,848,43],[554,838,65],[601,861,50],[563,854,71],[631,914,-71],[523,907,-48]],[[557,135,-32],[664,253,45],[486,264,67],[683,383,1],[471,392,0],[680,497,-143],[474,496,-185],[625,516,-5],[530,516,5],[624,697,-80],[528,694,-46],[605,848,47],[552,836,78],[601,860,55],[561,852,85],[629,914,-64],[523,907,-32]],[[559,137,-30],[665,255,44],[488,265,67],[685,384,-8],[469,388,-8],[680,498,-160],[476,490,-197],[626,521,-9],[531,521,9],[627,695,-86],[513,695,-47],[605,845,44],[550,831,100],[600,858,53],[562,846,108],[633,911,-64],[520,903,-1]],[[562,140,-36],[665,259,45],[487,265,62],[686,386,-12],[463,382,-20],[685,499,-175],[479,484,-212],[622,523,-10],[525,521,10],[633,697,-103],[487,690,-83],[609,845,42],[531,818,87],[599,855,49],[551,833,99],[632,913,-69],[508,897,-11]],[[564,140,-47],[659,260,50],[482,265,50],[684,381,7],[460,388,-38],[683,495,-147],[495,486,-220],[618,525,-5],[522,525,5],[632,696,-90],[470,683,-87],[611,844,51],[504,817,76],[598,857,55],[522,831,87],[635,914,-61],[475,892,-24]],[[561,138,-58],[648,257,51],[477,260,34],[674,380,25],[452,384,-62],[676,490,-108],[508,470,-231],[609,524,2],[516,525,-2],[623,694,-54],[461,684,-48],[611,844,54],[470,822,82],[597,860,58],[488,839,89],[633,914,-61],[434,892,-25]],[[557,138,-80],[636,261,47],[468,258,13],[660,386,28],[439,381,-88],[665,486,-103],[519,448,-244],[601,518,8],[511,519,-8],[616,687,-31],[457,684,-46],[611,844,57],[438,833,55],[603,860,59],[451,852,57],[633,910,-66],[400,901,-69]],[[549,142,-83],[617,267,62],[454,257,10],[638,385,50],[423,382,-100],[653,484,-86],[522,420,-244],[587,513,16],[499,514,-16],[609,687,-41],[453,697,-78],[609,847,49],[422,844,17],[601,861,51],[427,860,19],[636,912,-83],[389,913,-121]],[[536,142,-60],[592,269,87],[438,255,22],[612,387,77],[402,377,-103],[631,483,-58],[512,390,-239],[568,512,22],[481,515,-22],[596,690,-54],[449,701,-93],[607,847,34],[420,847,3],[599,861,36],[426,862,6],[635,913,-100],[392,914,-137]],[[518,144,-58],[571,269,86],[418,252,22],[590,386,81],[377,373,-114],[607,489,-48],[492,373,-252],[547,513,21],[459,518,-21],[585,689,-57],[434,700,-77],[607,843,27],[421,844,28],[599,858,28],[427,860,32],[634,909,-106],[390,911,-107]],[[499,145,-79],[556,271,64],[395,256,11],[570,390,58],[348,377,-134],[587,493,-64],[461,367,-286],[526,521,15],[433,527,-15],[573,697,-52],[418,708,-47],[604,845,40],[418,849,75],[595,861,41],[427,865,82],[635,906,-91],[390,914,-52]],[[478,148,-98],[545,273,41],[375,259,5],[561,394,31],[323,379,-136],[573,497,-90],[429,374,-301],[509,522,10],[413,528,-10],[557,696,-44],[404,707,-29],[589,840,59],[418,847,101],[578,856,61],[431,861,114],[627,900,-67],[391,912,-22]],[[461,146,-102],[535,271,32],[360,260,6],[552,395,21],[308,377,-119],[562,498,-100],[406,398,-288],[498,522,9],[403,528,-9],[533,690,-30],[396,701,-21],[549,831,83],[421,843,109],[538,848,86],[435,857,119],[596,893,-39],[390,912,-13]],[[447,145,-79],[528,266,37],[350,259,25],[547,392,18],[307,373,-77],[554,496,-107],[371,437,-257],[489,522,5],[397,525,-5],[506,686,-28],[393,698,-28],[504,831,94],[421,840,95],[488,849,98],[433,857,101],[542,894,-19],[391,911,-23]],[[435,142,-50],[523,268,45],[343,262,49],[544,394,7],[315,380,-33],[545,499,-136],[336,483,-222],[484,526,1],[389,529,-1],[485,692,-49],[388,699,-39],[465,837,76],[419,839,84],[460,852,82],[428,856,90],[499,902,-34],[391,911,-28]],[[424,143,-43],[521,267,44],[341,267,61],[540,395,-7],[317,391,-12],[539,504,-162],[318,495,-202],[477,530,-2],[386,532,1],[478,700,-64],[387,703,-42],[455,842,65],[417,840,87],[451,854,72],[425,857,93],[493,906,-47],[390,912,-27]],[[418,141,-35],[519,264,48],[340,267,70],[540,395,-4],[315,388,-5],[535,506,-154],[321,489,-201],[476,527,-3],[383,529,3],[477,705,-79],[388,707,-54],[455,845,56],[421,843,71],[452,857,64],[428,858,78],[492,907,-55],[393,913,-43]],[[415,140,-32],[517,263,51],[341,264,74],[539,396,3],[319,385,-3],[535,508,-141],[329,489,-200],[474,524,-4],[382,525,4],[480,702,-88],[388,703,-61],[458,845,51],[421,842,67],[455,858,60],[429,856,74],[491,908,-60],[394,912,-47]],[[414,143,-27],[517,265,51],[342,268,78],[536,395,-2],[326,390,-1],[531,510,-144],[334,495,-200],[472,532,-5],[380,533,5],[482,704,-82],[385,706,-47],[460,843,65],[420,840,91],[456,855,74],[429,856,98],[489,907,-44],[392,910,-19]],[[411,146,-21],[518,263,47],[346,271,86],[539,394,-16],[329,395,11],[515,501,-160],[331,502,-186],[478,536,-7],[383,539,7],[499,701,-77],[385,705,-38],[477,834,79],[419,838,106],[470,847,89],[432,852,114],[503,900,-26],[392,908,0]],[[411,146,-21],[519,259,44],[347,271,91],[542,386,-29],[331,395,27],[501,487,-177],[332,503,-165],[481,529,-9],[387,534,9],[511,691,-83],[387,704,-44],[501,825,63],[420,838,94],[488,841,72],[434,854,101],[531,890,-46],[392,907,-13]],[[415,141,-33],[524,254,39],[357,268,90],[544,384,-47],[341,393,39],[480,464,-202],[337,497,-148],[489,518,-11],[395,522,11],[532,686,-104],[394,704,-54],[543,822,21],[419,843,76],[534,839,31],[434,857,83],[581,887,-104],[391,910,-40]],[[422,139,-53],[529,250,30],[369,270,85],[548,383,-72],[355,396,51],[458,435,-231],[347,494,-121],[495,515,-12],[403,521,12],[551,686,-109],[401,699,-41],[584,828,-7],[419,844,85],[578,844,-3],[430,860,91],[622,892,-146],[388,911,-38]],[[434,145,-68],[540,247,23],[384,271,83],[559,383,-85],[372,400,73],[457,409,-242],[357,497,-77],[510,512,-14],[417,516,14],[563,689,-116],[407,697,-31],[609,839,-29],[421,845,91],[605,853,-27],[432,862,95],[637,905,-176],[386,910,-33]],[[450,146,-62],[558,246,29],[403,272,87],[577,381,-88],[392,399,84],[472,396,-246],[374,500,-60],[529,511,-15],[435,514,15],[566,693,-116],[415,696,-37],[611,845,-29],[423,844,73],[608,860,-27],[434,862,77],[639,912,-175],[386,910,-50]],[[471,145,-63],[580,247,29],[423,272,84],[603,381,-92],[413,399,81],[491,388,-251],[397,504,-61],[549,511,-15],[455,512,15],[576,694,-105],[424,691,-45],[610,844,-13],[423,843,54],[606,861,-11],[435,861,56],[640,910,-153],[385,911,-71]],[[494,145,-84],[605,249,19],[442,270,68],[637,382,-99],[432,396,67],[525,385,-260],[422,503,-76],[568,510,-14],[474,510,14],[586,694,-96],[434,692,-51],[610,843,14],[425,843,55],[605,858,19],[436,860,58],[639,908,-122],[386,910,-74]],[[514,144,-97],[627,251,15],[459,266,60],[672,381,-95],[453,394,61],[562,386,-257],[443,497,-82],[585,514,-14],[490,512,14],[593,698,-94],[447,695,-54],[613,843,38],[432,840,72],[608,859,44],[442,858,76],[638,906,-96],[391,907,-55]],[[530,139,-88],[640,250,21],[472,266,61],[692,379,-85],[463,395,45],[592,399,-253],[454,493,-111],[597,518,-15],[503,511,15],[609,698,-106],[459,691,-57],[612,845,31],[458,833,83],[604,859,38],[475,852,89],[636,908,-101],[419,899,-36]],[[540,139,-71],[653,251,24],[480,264,65],[699,376,-71],[472,393,28],[621,426,-238],[463,489,-147],[605,518,-15],[512,512,15],[626,694,-118],[483,685,-58],[613,842,13],[496,826,91],[603,854,20],[517,844,99],[638,911,-115],[463,895,-19]],[[549,138,-47],[661,253,29],[485,263,70],[694,381,-46],[474,393,22],[644,463,-202],[468,490,-158],[612,518,-13],[520,517,13],[633,693,-117],[506,687,-52],[613,845,10],[534,823,99],[605,857,18],[552,842,107],[640,913,-109],[505,895,-5]],[[554,139,-35],[663,256,37],[488,264,70],[683,386,-24],[475,392,12],[668,490,-175],[471,494,-169],[618,517,-8],[526,517,8],[630,690,-95],[526,693,-40],[610,844,26],[558,829,94],[605,857,34],[569,847,101],[641,911,-88],[528,901,-12]],[[553,141,-32],[660,255,44],[487,265,68],[683,382,-10],[474,393,3],[679,486,-163],[475,494,-176],[622,513,-4],[529,512,4],[631,690,-84],[535,691,-41],[611,847,25],[559,835,76],[607,860,31],[569,853,80],[639,912,-88],[528,905,-34]],[[555,142,-29],[661,253,48],[487,266,68],[682,377,-3],[473,393,4],[680,482,-155],[476,495,-173],[624,513,-4],[531,513,4],[630,690,-82],[536,689,-42],[612,846,26],[560,832,74],[606,858,32],[570,851,78],[641,911,-85],[529,904,-35]],[[556,143,-26],[663,255,48],[489,266,73],[683,379,-7],[472,390,8],[681,484,-161],[471,497,-172],[624,517,-7],[531,516,6],[632,694,-88],[525,692,-45],[613,846,30],[556,831,85],[606,857,37],[568,848,92],[641,911,-81],[525,904,-21]],[[560,145,-35],[665,259,45],[488,270,67],[684,380,-19],[470,394,-5],[682,488,-189],[469,496,-191],[626,522,-8],[533,523,8],[638,695,-104],[502,694,-69],[613,842,37],[546,824,95],[605,853,48],[562,839,106],[641,911,-76],[522,899,-8]],[[561,148,-46],[661,262,47],[485,270,54],[682,381,-9],[465,393,-22],[683,489,-179],[475,493,-202],[620,522,-5],[525,522,5],[640,693,-107],[477,688,-98],[615,841,43],[514,817,72],[602,852,53],[534,831,82],[643,910,-71],[491,894,-33]],[[561,143,-52],[653,256,54],[480,265,44],[676,375,17],[460,390,-41],[678,485,-137],[489,484,-219],[612,522,-1],[518,522,1],[629,692,-70],[461,679,-76],[616,840,54],[478,819,60],[604,855,61],[495,837,61],[642,910,-62],[444,890,-57]],[[555,142,-67],[640,259,58],[473,261,29],[665,378,33],[448,383,-68],[671,481,-112],[500,464,-243],[604,520,7],[513,519,-7],[617,690,-28],[455,683,-58],[615,844,72],[441,831,40],[607,859,76],[455,850,39],[642,909,-48],[406,900,-88]],[[549,144,-89],[625,265,55],[457,260,8],[649,385,37],[430,382,-99],[660,483,-108],[508,442,-261],[591,518,14],[503,519,-14],[609,689,-20],[450,693,-58],[613,846,73],[423,842,33],[606,863,75],[429,860,35],[644,909,-53],[393,911,-102]],[[534,147,-90],[605,269,56],[441,260,7],[628,389,44],[409,380,-104],[643,484,-93],[495,422,-261],[572,516,14],[485,516,-14],[601,689,-42],[445,695,-60],[615,847,46],[427,842,36],[606,862,48],[434,859,39],[645,910,-82],[393,911,-99]],[[517,147,-85],[584,271,58],[419,259,11],[605,393,50],[385,379,-106],[620,489,-76],[480,409,-263],[555,518,12],[465,520,-12],[588,694,-58],[435,701,-61],[614,846,32],[427,846,44],[606,860,34],[434,861,48],[641,909,-98],[394,912,-89]],[[499,149,-89],[567,272,50],[400,260,7],[583,397,41],[360,382,-119],[596,499,-79],[458,401,-277],[532,522,11],[439,524,-11],[577,694,-58],[423,703,-49],[612,844,35],[423,847,64],[605,861,36],[431,862,70],[641,908,-98],[394,912,-64]],[[481,151,-95],[553,275,42],[383,263,5],[566,397,35],[336,386,-125],[578,494,-77],[430,398,-289],[516,526,11],[421,530,-11],[569,699,-51],[410,709,-45],[603,842,47],[423,848,73],[593,859,49],[434,861,80],[641,901,-79],[396,913,-52]],[[468,152,-102],[541,273,41],[367,263,7],[555,393,37],[317,379,-110],[566,493,-76],[405,412,-279],[504,520,11],[408,526,-11],[549,693,-40],[401,703,-40],[573,833,64],[423,847,83],[559,849,67],[435,861,90],[620,891,-57],[393,914,-49]],[[455,150,-88],[532,270,43],[356,260,17],[548,393,38],[315,374,-81],[557,493,-81],[375,437,-254],[495,522,9],[401,526,-9],[521,686,-31],[392,695,-32],[523,829,80],[418,840,87],[507,845,83],[433,857,93],[573,888,-34],[392,912,-41]],[[446,148,-59],[527,270,51],[348,259,40],[543,395,36],[318,376,-38],[550,497,-100],[345,477,-212],[486,519,5],[394,522,-5],[497,687,-44],[391,695,-43],[482,832,74],[418,838,73],[471,848,79],[430,855,78],[519,891,-35],[394,911,-46]],[[437,149,-43],[524,270,56],[344,265,57],[540,393,24],[318,389,-7],[544,500,-126],[321,496,-174],[478,528,3],[387,530,-3],[482,697,-55],[388,699,-42],[462,840,76],[417,840,84],[455,852,83],[425,856,90],[496,902,-32],[392,912,-32]],[[432,147,-35],[520,268,56],[342,267,66],[539,393,13],[316,393,6],[542,501,-137],[314,498,-161],[474,530,0],[384,532,0],[476,702,-61],[386,704,-45],[457,842,68],[418,843,77],[453,855,76],[425,859,83],[496,905,-40],[393,915,-37]],[[427,144,-33],[519,266,53],[341,264,70],[540,394,8],[317,389,13],[541,502,-140],[316,495,-157],[474,526,0],[383,530,0],[477,701,-71],[388,705,-55],[456,843,54],[422,844,59],[454,856,60],[427,860,63],[494,904,-55],[398,914,-57]],[[425,147,-34],[518,266,51],[342,265,73],[540,395,6],[320,388,12],[539,505,-136],[319,497,-165],[476,529,-1],[383,531,1],[481,703,-71],[387,704,-49],[459,840,66],[420,843,74],[456,853,74],[427,859,79],[494,903,-41],[397,914,-40]],[[422,149,-31],[520,267,49],[345,269,76],[541,395,-2],[322,392,5],[531,507,-142],[323,500,-184],[477,534,-3],[383,536,3],[496,702,-67],[386,708,-42],[472,833,84],[419,841,94],[466,846,93],[429,857,101],[505,898,-20],[396,911,-16]],[[422,153,-33],[523,266,43],[351,272,78],[540,393,-23],[331,399,10],[509,500,-171],[328,506,-178],[482,530,-5],[388,534,5],[513,688,-72],[388,705,-45],[503,823,67],[421,841,90],[489,840,74],[434,857,97],[539,886,-43],[395,909,-21]],[[425,146,-42],[529,260,36],[359,269,77],[543,388,-43],[342,397,19],[488,482,-200],[337,502,-162],[488,520,-6],[394,524,6],[533,685,-95],[393,702,-56],[544,822,25],[421,842,71],[534,837,29],[435,856,77],[587,884,-99],[393,913,-47]],[[433,146,-60],[534,255,25],[370,269,73],[546,387,-63],[352,397,33],[467,459,-219],[344,496,-131],[495,515,-10],[404,520,10],[552,689,-108],[397,700,-47],[583,830,-4],[418,843,74],[575,846,-1],[433,857,80],[622,892,-140],[394,913,-50]],[[444,148,-69],[544,252,21],[384,274,73],[555,386,-74],[365,401,52],[453,428,-223],[356,495,-93],[506,515,-13],[414,521,13],[561,694,-117],[404,700,-37],[607,838,-26],[420,845,80],[603,853,-25],[432,861,85],[634,906,-173],[389,911,-44]],[[460,146,-66],[559,250,25],[402,276,78],[567,380,-74],[385,406,71],[458,405,-219],[370,502,-66],[526,509,-14],[432,513,14],[565,694,-123],[413,698,-49],[609,842,-41],[423,845,56],[605,859,-41],[434,861,60],[632,912,-189],[388,912,-69]],[[478,148,-61],[580,247,30],[424,273,84],[592,374,-79],[406,399,82],[475,383,-228],[392,503,-54],[550,507,-15],[454,509,15],[573,696,-116],[422,695,-57],[608,842,-31],[421,846,30],[604,859,-30],[433,863,31],[634,910,-173],[390,913,-98]],[[499,147,-71],[602,246,28],[444,269,77],[627,373,-88],[428,393,78],[506,373,-242],[417,500,-58],[571,508,-14],[476,510,14],[585,693,-101],[433,688,-55],[609,842,-3],[425,841,34],[604,856,0],[436,858,35],[634,908,-140],[390,912,-95]],[[516,145,-89],[623,248,20],[458,269,65],[661,377,-98],[446,396,63],[542,369,-260],[439,498,-77],[586,514,-15],[490,512,14],[596,695,-99],[444,691,-54],[611,843,18],[434,836,63],[605,859,24],[447,855,66],[632,908,-119],[396,906,-63]],[[533,144,-90],[636,249,21],[470,265,58],[686,376,-91],[459,393,42],[578,381,-260],[452,492,-112],[595,514,-15],[501,509,15],[611,693,-106],[461,686,-50],[611,843,22],[463,828,86],[603,855,29],[481,846,91],[633,906,-112],[427,896,-34]],[[545,141,-69],[648,251,29],[477,264,61],[696,374,-65],[466,392,22],[615,414,-230],[460,489,-148],[602,518,-11],[510,512,11],[626,689,-100],[485,682,-42],[612,841,20],[500,819,96],[599,852,28],[521,838,102],[636,908,-105],[471,888,-15]],[[553,140,-44],[656,253,39],[483,262,68],[689,377,-33],[466,390,12],[650,459,-193],[461,490,-162],[611,515,-7],[517,514,7],[629,688,-93],[509,684,-41],[611,843,27],[537,823,94],[601,854,35],[553,840,102],[637,910,-90],[516,894,-12]],[[558,141,-40],[658,257,45],[486,262,62],[681,380,-6],[467,388,5],[677,482,-164],[464,493,-161],[614,513,-3],[523,512,3],[627,691,-80],[528,690,-41],[607,843,43],[559,833,87],[603,854,52],[567,847,95],[636,909,-68],[533,903,-21]],[[564,138,-51],[657,256,44],[485,261,48],[679,384,11],[468,388,2],[689,488,-142],[468,494,-155],[621,507,1],[529,509,-1],[627,688,-72],[534,690,-53],[606,843,41],[561,837,58],[603,856,48],[568,852,63],[634,908,-71],[534,906,-57]],[[564,137,-48],[658,254,48],[485,262,48],[679,380,15],[467,388,0],[688,487,-139],[471,495,-157],[622,507,1],[530,509,-1],[627,689,-77],[536,690,-61],[607,844,35],[562,837,45],[603,857,41],[569,852,50],[636,910,-79],[534,905,-72]],[[563,137,-39],[658,255,52],[485,263,54],[680,377,13],[467,390,0],[685,486,-146],[472,496,-163],[621,508,1],[530,509,-1],[628,690,-83],[537,689,-60],[608,844,31],[563,836,50],[604,857,37],[570,851,56],[636,911,-83],[535,906,-65]],[[562,139,-35],[657,256,53],[486,263,58],[680,377,8],[468,390,-3],[685,485,-153],[472,496,-170],[622,510,0],[531,512,0],[628,690,-81],[538,690,-52],[608,845,30],[563,836,62],[605,857,37],[570,852,67],[636,910,-83],[535,907,-51]],[[563,138,-31],[657,255,53],[485,263,60],[679,375,6],[468,389,-3],[683,486,-158],[474,496,-173],[623,512,-1],[532,514,1],[626,688,-75],[538,690,-44],[607,842,37],[564,837,72],[605,855,43],[572,854,77],[638,908,-75],[536,905,-38]],[[562,138,-32],[657,255,53],[486,263,60],[680,376,5],[468,389,-2],[682,487,-158],[473,496,-170],[625,511,-2],[533,514,2],[626,688,-75],[539,691,-43],[607,841,42],[564,837,76],[605,854,49],[572,854,81],[638,907,-70],[536,905,-34]],[[562,138,-34],[657,255,53],[486,263,61],[681,375,8],[469,391,4],[684,485,-156],[473,498,-161],[625,510,-2],[533,514,2],[626,688,-79],[539,690,-49],[608,842,37],[564,837,67],[605,855,43],[571,854,72],[636,909,-77],[536,907,-46]]],[[[447,172,-24],[560,255,59],[395,264,138],[623,371,-58],[398,375,69],[614,376,-231],[320,358,-124],[534,525,-31],[436,525,31],[529,717,-134],[396,695,-106],[511,846,32],[435,844,29],[512,858,52],[454,857,39],[488,906,-51],[408,920,-64]],[[451,184,-30],[563,266,46],[403,273,154],[633,381,-83],[406,383,83],[591,390,-254],[333,356,-115],[535,533,-39],[441,531,39],[518,714,-135],[380,688,-130],[511,841,24],[432,821,19],[518,856,37],[457,833,31],[479,906,-66],[400,896,-65]],[[456,166,-32],[567,253,28],[409,259,159],[638,368,-69],[411,373,114],[573,413,-217],[339,363,-63],[538,528,-43],[450,528,43],[525,705,-136],[415,699,-63],[510,847,-25],[490,789,136],[518,867,-21],[514,799,152],[482,908,-129],[468,859,75]],[[463,156,-58],[571,251,2],[410,252,128],[641,360,-63],[413,367,101],[592,432,-202],[341,375,-77],[538,522,-40],[453,521,40],[533,693,-117],[443,689,3],[512,846,-23],[513,782,188],[517,866,-21],[530,796,201],[485,909,-135],[498,857,113]],[[471,152,-69],[572,257,-9],[413,255,100],[636,367,-53],[423,378,64],[632,464,-183],[361,413,-125],[538,522,-37],[457,520,37],[539,700,-97],[487,677,38],[520,843,-9],[526,791,186],[527,860,-8],[536,807,193],[488,905,-118],[499,857,103]],[[475,155,-68],[571,259,-5],[412,255,82],[625,379,-44],[425,377,32],[645,480,-175],[377,432,-166],[538,523,-35],[462,522,36],[542,706,-91],[504,679,54],[520,849,-31],[533,794,187],[527,868,-33],[542,812,191],[484,908,-140],[493,862,103]],[[468,151,-50],[565,256,5],[412,253,92],[617,380,-40],[429,366,46],[652,487,-172],[391,436,-154],[532,525,-37],[457,524,37],[535,708,-92],[497,685,62],[521,855,-41],[531,800,202],[531,875,-44],[540,820,208],[484,911,-156],[492,861,114]],[[458,162,-48],[559,248,-4],[415,254,126],[625,356,-35],[438,365,72],[627,465,-135],[393,415,-124],[539,521,-52],[463,520,52],[508,699,-111],[473,684,36],[513,849,-45],[504,833,127],[523,865,-51],[517,849,130],[470,911,-156],[445,892,45]],[[455,185,-63],[556,256,-12],[418,267,130],[630,360,-39],[443,387,63],[613,466,-129],[391,415,-146],[541,523,-60],[470,524,60],[491,704,-158],[466,697,14],[510,850,-86],[497,850,76],[525,861,-83],[511,870,75],[464,909,-169],[435,905,-8]],[[448,200,-71],[556,269,-12],[413,285,120],[637,368,-44],[438,403,41],[602,461,-137],[389,415,-175],[541,528,-62],[466,531,62],[463,705,-204],[461,704,5],[515,828,-101],[499,845,66],[535,834,-89],[514,862,65],[473,893,-156],[435,903,-13]],[[451,185,-57],[555,264,-14],[410,275,126],[631,365,-58],[433,387,70],[601,455,-157],[388,421,-131],[539,520,-59],[462,524,59],[483,693,-185],[466,693,7],[540,800,-53],[508,832,73],[561,803,-38],[525,851,72],[516,884,-108],[452,896,-3]],[[453,163,-40],[555,253,-3],[409,263,131],[621,355,-49],[429,370,110],[609,457,-155],[393,429,-56],[540,515,-50],[462,519,50],[519,691,-141],[471,691,2],[575,799,-9],[508,838,71],[591,800,4],[530,856,70],[560,865,-80],[453,895,-11]],[[460,148,-25],[558,254,22],[406,260,112],[611,370,-21],[423,368,90],[631,471,-132],[401,450,-56],[538,514,-33],[456,518,33],[567,673,-84],[484,683,-1],[612,787,27],[512,833,78],[622,796,34],[531,856,78],[614,861,-77],[458,888,-11]],[[463,158,-26],[562,256,26],[409,259,108],[610,377,-11],[425,372,86],[639,480,-123],[402,457,-56],[537,518,-30],[455,524,30],[583,676,-80],[485,682,18],[631,809,-1],[508,835,113],[639,823,-1],[525,853,116],[630,884,-123],[453,894,26]],[[467,146,-28],[567,249,24],[413,256,109],[615,369,-13],[428,370,98],[642,474,-123],[404,454,-34],[540,520,-29],[454,526,29],[592,679,-80],[477,681,24],[629,810,9],[504,832,135],[633,829,10],[526,851,140],[631,886,-113],[451,895,47]],[[472,141,-25],[579,243,21],[420,255,115],[630,353,2],[439,365,144],[640,452,-88],[403,443,55],[554,514,-29],[460,521,29],[586,682,-86],[456,687,-19],[599,802,65],[496,822,120],[601,813,76],[514,834,129],[586,876,-34],[456,893,35]],[[480,158,2],[589,259,45],[426,270,129],[652,356,39],[443,377,177],[637,447,-42],[410,432,125],[563,532,-29],[465,533,29],[570,708,-116],[426,698,-89],[575,820,74],[483,817,61],[577,828,91],[500,827,74],[560,884,0],[451,897,-13]],[[487,196,28],[596,286,74],[430,297,136],[675,378,49],[433,385,170],[641,451,-34],[425,425,124],[571,546,-27],[475,545,27],[565,727,-140],[396,692,-165],[572,820,44],[462,817,-54],[574,828,61],[487,825,-44],[565,883,-15],[425,898,-126]],[[489,189,7],[594,281,59],[426,291,118],[668,379,38],[436,388,139],[635,461,-49],[430,437,68],[570,544,-26],[475,544,25],[570,721,-119],[411,700,-125],[576,816,55],[463,821,-9],[578,826,69],[489,833,-1],[566,882,-17],[415,898,-87]],[[480,165,-15],[590,262,47],[420,270,101],[650,363,31],[431,377,91],[648,456,-61],[426,451,-32],[568,524,-22],[473,526,22],[570,698,-88],[441,691,-67],[577,819,55],[456,827,38],[579,831,67],[479,845,42],[565,884,-35],[406,894,-52]],[[469,156,-32],[577,256,49],[408,262,96],[629,367,30],[418,377,58],[656,468,-79],[416,473,-114],[560,517,-19],[464,521,19],[573,691,-72],[468,698,-51],[577,824,38],[456,855,11],[577,836,48],[471,874,10],[563,886,-66],[404,909,-96]],[[465,150,-34],[567,258,45],[400,264,87],[614,378,12],[409,387,36],[655,476,-118],[405,490,-147],[541,516,-21],[452,521,21],[561,688,-61],[465,698,-43],[570,821,47],[457,858,13],[574,831,51],[474,876,11],[557,884,-67],[403,914,-98]],[[465,149,-32],[567,256,44],[401,260,95],[610,379,7],[409,380,41],[649,479,-121],[397,480,-149],[538,514,-21],[447,519,21],[552,689,-66],[457,698,-43],[554,817,40],[461,855,15],[558,829,44],[478,872,14],[546,884,-76],[404,912,-97]],[[462,152,-34],[568,256,35],[403,256,105],[612,376,3],[411,370,62],[639,477,-114],[387,454,-124],[538,512,-24],[445,515,24],[543,691,-76],[448,697,-41],[531,827,28],[455,851,24],[533,842,30],[471,868,24],[515,888,-88],[406,912,-84]],[[466,168,-46],[573,269,13],[412,269,120],[627,385,-10],[422,392,95],[600,475,-107],[369,420,-78],[536,538,-35],[446,538,35],[525,710,-93],[402,688,-88],[509,845,47],[441,833,36],[515,863,53],[462,847,44],[479,903,-53],[404,906,-47]],[[470,178,-48],[577,280,11],[416,275,128],[640,402,-25],[428,395,126],[582,476,-123],[366,402,-26],[536,547,-38],[443,544,38],[517,722,-101],[372,685,-151],[509,844,74],[430,802,12],[519,860,84],[456,811,27],[476,908,-18],[401,880,-58]],[[474,150,-37],[581,263,5],[419,258,132],[638,385,-46],[426,376,146],[581,476,-157],[379,404,27],[536,535,-40],[447,527,40],[528,714,-111],[396,680,-105],[514,839,40],[471,766,104],[524,859,48],[492,772,123],[478,903,-56],[447,838,50]],[[479,136,-39],[582,256,-12],[421,247,121],[637,376,-58],[431,359,155],[599,480,-168],[390,416,52],[536,521,-41],[449,515,41],[532,701,-115],[429,685,-29],[514,843,-4],[497,773,178],[525,862,-1],[514,781,196],[480,904,-109],[478,846,120]],[[487,135,-43],[583,259,-26],[424,246,102],[633,380,-78],[422,355,119],[618,494,-199],[397,446,-10],[530,516,-43],[448,507,43],[529,689,-105],[456,674,33],[517,836,-30],[508,775,202],[528,856,-31],[523,785,216],[480,897,-144],[481,839,134]],[[490,139,-45],[582,265,-24],[424,250,83],[626,397,-83],[424,365,64],[636,515,-213],[401,463,-99],[530,521,-42],[453,509,43],[530,690,-93],[480,664,64],[519,840,-49],[511,785,201],[531,862,-54],[522,799,209],[479,898,-166],[468,840,124]],[[492,137,-40],[580,264,-15],[424,248,85],[619,399,-72],[424,358,61],[647,509,-201],[403,450,-101],[531,519,-42],[455,509,42],[530,691,-87],[496,671,59],[518,844,-47],[514,799,187],[531,865,-52],[523,818,189],[478,900,-161],[477,856,104]],[[482,137,-33],[579,253,-12],[424,244,108],[623,376,-59],[425,347,95],[640,490,-172],[398,418,-53],[537,514,-46],[458,508,46],[524,696,-96],[491,677,41],[519,841,-40],[521,798,151],[534,859,-40],[534,815,155],[473,904,-140],[472,857,72]],[[474,152,-47],[575,251,-9],[425,257,111],[633,357,-41],[435,365,53],[632,462,-130],[406,398,-134],[548,514,-52],[471,516,52],[491,687,-150],[472,684,1],[519,831,-73],[503,831,70],[535,837,-62],[518,850,71],[487,900,-146],[457,898,-9]],[[469,186,-79],[576,271,-14],[421,285,88],[640,368,-37],[421,395,-2],[634,457,-120],[407,417,-223],[548,522,-58],[475,525,58],[445,677,-198],[482,694,-9],[514,813,-118],[515,838,30],[534,817,-101],[533,858,26],[474,882,-168],[459,893,-49]],[[468,181,-76],[577,270,-19],[420,282,80],[632,368,-46],[424,388,-7],[631,454,-135],[404,433,-223],[549,518,-58],[475,519,58],[457,673,-184],[477,685,4],[524,798,-99],[516,827,51],[546,797,-86],[535,851,46],[486,870,-148],[454,890,-27]],[[470,163,-32],[578,258,3],[421,268,100],[627,364,-42],[429,378,51],[621,454,-154],[410,456,-133],[549,508,-46],[470,511,46],[509,680,-156],[480,683,-10],[554,807,-58],[520,828,50],[572,816,-48],[540,845,49],[524,882,-128],[462,885,-27]],[[474,156,-15],[576,255,19],[421,261,113],[623,368,-34],[421,378,83],[616,467,-159],[414,473,-78],[547,509,-35],[465,512,35],[563,683,-115],[489,682,-13],[594,808,-3],[520,827,69],[600,816,5],[541,845,71],[588,868,-97],[472,884,-15]],[[478,152,-18],[575,259,13],[422,269,107],[620,375,-42],[427,393,86],[616,483,-169],[417,489,-57],[545,516,-35],[466,521,35],[583,674,-88],[493,678,6],[616,801,15],[521,826,98],[626,809,23],[543,845,100],[617,870,-90],[467,884,14]],[[484,146,-31],[579,258,7],[423,267,109],[618,378,-38],[429,394,114],[614,487,-147],[426,497,1],[546,515,-33],[461,521,33],[588,670,-83],[485,680,7],[621,805,29],[515,831,113],[626,819,39],[535,850,117],[624,869,-81],[469,887,23]],[[484,143,-33],[580,255,6],[427,262,119],[623,377,-28],[439,391,134],[616,484,-121],[436,491,27],[550,513,-34],[464,519,34],[577,683,-107],[478,685,-13],[595,812,44],[514,831,113],[602,823,55],[535,847,120],[584,877,-62],[472,891,21]],[[485,165,-37],[589,263,8],[434,275,126],[645,379,-19],[446,398,163],[615,481,-105],[436,488,57],[565,527,-38],[471,527,38],[551,708,-135],[432,688,-71],[542,828,61],[490,810,110],[551,838,77],[510,818,126],[513,897,-34],[463,886,35]],[[487,187,-58],[591,276,-3],[441,285,112],[662,392,-30],[458,408,145],[617,496,-119],[453,502,42],[563,531,-38],[472,528,38],[542,706,-121],[415,676,-79],[541,821,67],[470,779,126],[548,834,81],[491,789,145],[516,892,-32],[441,851,60]],[[496,164,-63],[601,265,-15],[444,268,90],[641,392,-48],[455,395,103],[629,511,-142],[453,494,-2],[563,524,-34],[474,519,34],[551,699,-103],[430,680,-34],[547,820,57],[493,757,185],[558,836,66],[516,765,203],[515,891,-49],[466,825,122]],[[500,148,-60],[606,261,-20],[443,259,81],[640,391,-52],[452,387,87],[642,506,-147],[447,486,-25],[562,514,-33],[472,510,33],[555,683,-88],[449,677,6],[550,821,45],[505,763,203],[561,836,52],[527,773,218],[521,890,-68],[479,826,135]],[[516,142,-66],[612,266,-21],[449,259,63],[652,395,-52],[447,384,53],[665,515,-156],[434,484,-77],[557,508,-33],[474,503,33],[557,680,-75],[485,666,47],[555,823,30],[517,780,205],[563,839,33],[531,796,214],[520,888,-87],[481,823,132]],[[520,145,-57],[608,268,-10],[449,259,62],[648,393,-45],[444,379,43],[670,510,-162],[428,477,-97],[556,510,-33],[474,503,33],[556,679,-77],[499,663,48],[555,823,10],[526,779,193],[564,842,10],[539,796,200],[522,886,-108],[492,826,118]],[[518,140,-46],[607,262,3],[447,255,69],[643,388,-36],[440,374,48],[660,501,-165],[430,476,-98],[560,513,-32],[476,508,32],[558,680,-88],[507,665,42],[556,827,-13],[540,781,184],[567,847,-14],[554,799,190],[522,889,-134],[503,830,104]],[[507,153,-56],[609,259,4],[442,258,68],[640,385,-28],[443,376,61],[647,492,-157],[438,476,-78],[572,511,-31],[483,509,31],[555,685,-105],[503,676,20],[551,826,-4],[542,787,167],[560,839,0],[554,800,176],[523,892,-124],[516,851,80]],[[499,185,-73],[602,273,-13],[441,281,61],[645,390,-45],[446,398,62],[642,498,-175],[440,486,-75],[574,523,-34],[487,523,34],[536,694,-118],[499,684,16],[548,823,10],[539,789,171],[558,833,19],[551,802,181],[525,890,-100],[514,856,89]],[[496,202,-80],[598,289,-21],[441,298,60],[648,402,-57],[450,413,60],[636,505,-188],[444,498,-84],[570,536,-37],[488,535,37],[531,700,-121],[500,697,18],[550,807,21],[542,815,166],[563,810,34],[556,825,176],[535,883,-73],[516,874,86]],[[496,181,-57],[600,274,-11],[443,282,77],[641,394,-50],[453,400,79],[641,509,-174],[448,490,-54],[569,521,-37],[484,520,37],[544,688,-100],[500,688,29],[560,831,-12],[540,806,151],[572,847,-8],[555,818,158],[538,902,-124],[510,860,69]],[[499,148,-40],[604,258,-3],[446,261,88],[644,384,-45],[452,379,78],[650,499,-165],[442,470,-64],[565,511,-37],[482,510,37],[553,685,-103],[498,679,29],[558,839,-43],[542,800,150],[569,857,-45],[558,814,156],[532,906,-167],[505,853,68]],[[502,143,-44],[609,260,-9],[448,260,83],[654,384,-52],[452,378,68],[661,500,-173],[435,469,-80],[565,512,-36],[478,510,36],[563,686,-108],[495,675,39],[558,841,-48],[545,791,178],[567,860,-51],[561,805,185],[529,906,-176],[509,844,97]],[[505,144,-44],[609,267,-15],[451,270,83],[660,393,-62],[450,388,72],[669,513,-187],[433,480,-75],[569,520,-39],[482,518,39],[562,702,-111],[499,688,52],[567,843,-34],[545,785,213],[582,860,-33],[560,796,223],[531,911,-161],[516,839,136]],[[508,143,-36],[607,261,-3],[449,265,83],[657,387,-50],[448,385,62],[661,505,-180],[437,478,-89],[568,515,-39],[483,513,39],[566,698,-118],[500,683,41],[567,842,-38],[546,794,190],[580,859,-38],[561,807,199],[532,910,-163],[510,845,111]],[[503,135,-22],[608,250,22],[439,260,94],[652,367,-13],[434,381,72],[650,475,-132],[427,470,-74],[576,507,-32],[484,511,32],[566,689,-122],[494,686,-13],[561,842,-16],[533,813,110],[568,857,-11],[547,822,119],[531,907,-132],[504,872,23]],[[502,156,-41],[608,258,20],[436,272,88],[653,369,-11],[426,383,83],[645,476,-136],[418,469,-58],[576,510,-28],[483,516,28],[556,690,-115],[483,698,-38],[566,829,26],[517,829,85],[574,834,37],[530,839,94],[544,903,-87],[500,891,-10]],[[499,165,-41],[605,268,25],[434,281,85],[647,378,-7],[420,391,73],[644,485,-135],[416,482,-70],[573,518,-23],[482,525,23],[555,692,-96],[485,704,-37],[575,813,64],[518,834,87],[582,817,79],[533,845,96],[566,885,-42],[501,894,-10]],[[503,157,-26],[603,262,38],[434,272,84],[635,378,6],[417,386,59],[643,484,-117],[415,480,-80],[571,513,-14],[478,522,14],[564,685,-75],[490,700,-39],[583,788,100],[519,826,83],[587,792,116],[533,838,92],[582,860,4],[502,889,-15]],[[506,139,-19],[602,255,47],[432,261,73],[636,371,29],[421,373,64],[647,479,-76],[416,471,-49],[575,502,-3],[479,515,3],[591,670,-53],[501,688,-50],[606,761,118],[521,827,63],[603,770,132],[534,839,71],[619,837,26],[505,882,-34]],[[507,142,-27],[600,258,49],[433,264,67],[639,371,37],[423,378,59],[652,484,-66],[415,473,-50],[571,508,0],[473,520,0],[603,667,-47],[496,686,-46],[615,769,117],[521,824,70],[609,780,129],[535,837,78],[633,839,22],[500,882,-29]],[[510,139,-28],[603,257,55],[435,262,63],[637,376,44],[427,377,49],[652,488,-60],[416,472,-57],[571,508,4],[474,521,-4],[609,665,-42],[493,685,-51],[610,763,130],[520,824,69],[601,774,142],[532,837,78],[637,832,36],[501,881,-32]],[[520,136,-26],[608,253,60],[441,254,66],[641,372,49],[428,369,39],[656,480,-56],[423,466,-86],[579,502,2],[483,512,-2],[583,667,-56],[493,681,-63],[583,757,138],[516,822,53],[577,766,154],[525,833,62],[601,826,54],[506,883,-50]],[[528,141,-33],[617,255,59],[448,256,70],[646,374,48],[437,374,32],[656,480,-63],[430,464,-109],[581,509,-3],[487,513,3],[571,679,-79],[487,688,-63],[563,782,115],[511,827,53],[559,787,132],[520,837,63],[570,846,34],[502,887,-48]],[[535,166,-42],[624,270,51],[456,273,59],[654,380,45],[439,383,31],[659,482,-67],[433,468,-99],[579,519,-3],[488,516,3],[559,691,-64],[485,682,-51],[551,802,109],[501,819,71],[545,811,123],[507,831,81],[561,861,21],[499,884,-30]],[[547,179,-48],[632,286,41],[463,280,48],[662,393,38],[440,385,24],[663,494,-63],[435,471,-91],[582,523,-1],[491,517,1],[558,687,-48],[475,674,-43],[542,798,113],[490,795,93],[533,809,125],[496,804,104],[563,859,28],[476,862,-1]],[[565,160,-54],[636,278,36],[470,263,29],[655,390,33],[443,370,-10],[664,490,-65],[439,455,-149],[580,510,5],[491,505,-5],[565,670,-37],[469,663,-28],[540,789,109],[478,757,131],[527,801,120],[485,770,143],[561,853,24],[456,823,47]],[[570,151,-40],[642,274,36],[473,255,28],[653,386,30],[440,361,-25],[660,484,-68],[441,447,-170],[579,506,5],[490,500,-5],[564,661,-27],[464,651,-10],[543,790,103],[461,747,143],[529,802,112],[468,756,155],[558,850,18],[439,811,61]],[[575,161,-12],[641,282,45],[474,263,35],[645,397,26],[432,365,-31],[649,487,-72],[444,454,-156],[582,518,6],[491,513,-6],[568,665,-22],[459,651,-2],[549,798,82],[433,748,134],[536,812,88],[435,759,145],[563,856,2],[409,809,59]],[[579,164,-12],[634,282,54],[472,265,33],[638,398,47],[430,369,-9],[637,485,-38],[446,458,-99],[585,520,8],[494,515,-8],[565,666,-21],[462,653,-1],[548,802,72],[429,750,136],[535,818,77],[429,760,147],[562,856,-11],[411,808,59]],[[574,155,-35],[624,276,58],[466,258,28],[610,392,88],[420,365,39],[590,472,39],[450,462,9],[583,516,8],[493,510,-8],[571,667,-28],[471,658,-15],[550,803,85],[465,766,131],[537,817,92],[470,781,141],[564,864,-8],[455,828,42]],[[563,172,-56],[610,276,75],[457,266,15],[586,371,152],[410,367,58],[588,458,136],[442,456,78],[579,509,16],[495,511,-16],[586,665,-33],[491,671,-51],[561,795,130],[504,797,96],[548,805,144],[506,809,107],[567,857,41],[517,849,0]],[[556,192,-70],[600,287,86],[448,286,-10],[588,384,151],[401,386,6],[591,466,107],[438,469,-6],[574,515,31],[492,523,-31],[602,667,-18],[501,677,-61],[571,776,168],[516,802,86],[553,783,185],[512,815,97],[594,839,90],[551,858,-12]],[[552,200,-84],[596,288,84],[444,290,-20],[592,393,123],[401,396,-42],[598,482,33],[444,476,-112],[572,518,40],[489,534,-40],[610,663,-11],[504,685,-66],[575,746,197],[516,812,77],[555,754,216],[510,822,89],[602,814,129],[553,860,-20]],[[547,183,-77],[589,277,83],[441,279,-13],[584,383,105],[407,390,-57],[600,473,-6],[447,469,-161],[561,511,40],[487,525,-40],[598,658,-1],[498,676,-66],[555,728,209],[508,806,56],[534,734,228],[502,819,66],[584,793,150],[541,853,-38]],[[538,167,-57],[584,272,90],[436,272,1],[583,381,98],[403,385,-56],[603,467,-26],[447,463,-176],[555,510,41],[485,520,-41],[581,656,21],[492,670,-65],[539,727,215],[507,807,28],[521,737,231],[499,822,33],[572,788,161],[543,853,-69]],[[531,168,-45],[574,274,93],[436,275,-6],[578,381,91],[404,390,-70],[602,464,-34],[448,469,-182],[551,503,46],[487,513,-46],[555,640,69],[489,661,-52],[529,735,203],[502,800,14],[512,751,211],[492,816,16],[562,786,145],[542,855,-87]],[[532,168,-41],[573,272,96],[438,272,-8],[576,383,92],[403,391,-79],[603,466,-29],[450,469,-186],[548,504,47],[488,512,-47],[542,639,84],[487,658,-44],[515,744,175],[502,795,14],[498,761,179],[491,811,15],[551,792,112],[540,847,-85]],[[537,164,-36],[571,267,108],[445,263,-7],[569,381,103],[406,384,-89],[594,459,-11],[461,461,-197],[540,503,48],[485,502,-48],[516,649,73],[501,659,-56],[480,761,137],[507,804,-16],[460,774,140],[496,820,-16],[513,816,73],[544,858,-110]],[[543,175,-55],[568,272,103],[451,266,-28],[561,383,100],[403,385,-120],[589,456,-5],[463,455,-227],[530,495,52],[474,494,-52],[513,642,62],[517,655,-105],[459,757,122],[508,804,-78],[441,767,124],[496,819,-78],[498,815,64],[542,858,-170]],[[557,201,-74],[565,290,98],[456,287,-49],[556,393,99],[400,395,-147],[586,459,-2],[465,458,-257],[523,508,56],[465,506,-56],[523,654,56],[535,653,-159],[462,774,134],[496,788,-122],[447,792,136],[479,802,-120],[501,833,74],[532,856,-216]],[[565,210,-66],[558,294,111],[462,295,-48],[551,398,110],[398,401,-147],[577,464,12],[463,468,-252],[517,516,61],[466,514,-61],[512,660,60],[546,662,-172],[457,770,155],[510,798,-147],[437,786,159],[492,809,-145],[494,828,103],[550,868,-239]],[[570,201,-45],[559,291,128],[471,284,-33],[543,399,123],[406,394,-128],[568,470,29],[470,470,-225],[519,517,61],[470,514,-61],[511,661,71],[543,671,-161],[455,770,153],[527,804,-165],[430,783,157],[507,814,-167],[493,823,110],[554,873,-253]],[[582,194,-36],[559,283,143],[490,270,-33],[524,395,125],[420,384,-114],[536,476,30],[485,477,-174],[513,514,62],[477,512,-62],[484,656,99],[517,679,-117],[449,774,155],[533,844,-139],[430,788,157],[519,863,-146],[485,810,114],[587,890,-225]],[[588,194,-38],[554,279,149],[496,267,-39],[524,394,127],[425,383,-115],[530,474,32],[482,483,-162],[513,514,65],[478,513,-65],[487,656,95],[512,678,-94],[450,777,140],[525,841,-111],[433,791,140],[510,860,-117],[490,817,97],[584,891,-191]],[[589,195,-30],[549,278,154],[498,262,-33],[515,392,133],[426,377,-109],[527,474,39],[479,479,-156],[510,511,66],[480,511,-66],[486,654,90],[515,680,-96],[448,775,130],[526,844,-116],[429,793,129],[513,862,-122],[490,817,87],[589,891,-195]],[[587,197,-21],[550,281,158],[494,260,-17],[520,392,145],[416,368,-104],[548,469,54],[479,464,-178],[507,510,64],[476,505,-64],[503,660,67],[534,671,-120],[465,797,94],[531,842,-152],[445,820,89],[514,862,-158],[512,835,49],[594,896,-229]],[[586,213,-45],[540,298,147],[487,276,-33],[515,408,151],[405,381,-129],[565,467,58],[471,469,-225],[500,516,68],[466,512,-68],[540,662,24],[560,660,-134],[494,813,41],[494,805,-105],[464,824,39],[469,812,-102],[535,869,-14],[538,878,-167]],[[587,209,-38],[542,295,155],[488,272,-31],[517,403,162],[408,375,-135],[563,467,73],[469,465,-237],[499,515,68],[463,510,-68],[558,660,-10],[534,661,-143],[494,805,0],[474,800,-96],[465,821,-3],[448,813,-91],[543,859,-66],[520,863,-162]],[[587,198,-21],[543,282,164],[491,257,-24],[520,390,169],[414,358,-127],[556,460,83],[477,456,-224],[498,503,69],[459,499,-69],[544,656,-18],[508,663,-157],[484,799,-14],[442,782,-100],[464,821,-20],[414,787,-93],[545,846,-79],[487,858,-170]],[[590,190,1],[546,279,174],[492,248,-19],[510,390,174],[418,352,-109],[527,470,89],[482,450,-186],[503,506,70],[462,499,-70],[515,665,-6],[486,669,-159],[474,815,3],[389,786,-106],[454,838,-3],[361,786,-97],[546,850,-50],[410,861,-176]],[[591,193,19],[537,273,179],[494,249,-19],[502,386,176],[422,357,-99],[513,469,97],[482,458,-152],[503,512,67],[465,507,-68],[504,669,13],[460,674,-143],[472,813,23],[355,801,-122],[451,837,15],[326,804,-118],[547,848,-27],[388,878,-204]],[[593,196,35],[531,271,177],[495,251,-27],[502,383,170],[424,360,-102],[509,466,93],[482,461,-139],[503,511,65],[465,507,-65],[508,663,29],[442,667,-127],[475,805,38],[347,804,-123],[455,829,31],[320,811,-123],[546,845,-16],[385,878,-214]],[[597,195,60],[526,267,177],[492,251,-37],[503,379,165],[424,360,-109],[504,464,86],[479,464,-137],[507,510,65],[463,506,-65],[509,660,36],[436,655,-111],[476,806,52],[350,798,-101],[455,828,46],[329,810,-102],[543,845,-6],[393,870,-193]],[[596,191,64],[526,262,165],[485,242,-49],[498,375,154],[418,352,-123],[508,465,76],[473,455,-155],[504,501,62],[461,495,-62],[512,653,31],[439,645,-91],[481,802,54],[376,797,-67],[458,821,50],[356,812,-69],[542,843,-10],[415,859,-160]],[[593,193,52],[520,260,152],[479,239,-62],[493,374,146],[410,348,-138],[501,463,69],[465,451,-177],[495,492,60],[451,487,-60],[531,641,6],[445,640,-84],[482,788,23],[410,792,-58],[457,804,20],[390,817,-62],[533,840,-51],[455,851,-150]],[[591,206,40],[515,272,145],[473,253,-79],[487,381,140],[398,360,-156],[495,471,61],[456,459,-185],[481,496,65],[443,495,-65],[563,627,-6],[459,650,-90],[491,769,5],[444,808,-69],[461,785,1],[421,827,-73],[539,829,-68],[506,847,-152]],[[588,225,14],[503,284,125],[470,278,-104],[461,392,113],[385,383,-175],[471,468,29],[455,475,-189],[484,502,69],[441,505,-69],[565,620,46],[471,658,-74],[506,755,89],[449,805,-31],[482,771,88],[427,829,-32],[553,805,29],[504,852,-107]],[[585,222,1],[502,282,112],[467,274,-116],[464,389,98],[388,386,-188],[479,474,6],[453,478,-203],[478,499,70],[438,502,-70],[545,628,80],[473,658,-64],[499,752,142],[452,804,-7],[471,771,142],[430,825,-8],[550,794,89],[505,848,-84]],[[578,198,23],[503,264,130],[466,253,-99],[474,377,114],[400,369,-178],[486,486,14],[461,466,-209],[482,493,68],[438,492,-68],[523,646,62],[449,654,-74],[453,765,115],[440,804,-33],[429,781,114],[421,828,-37],[493,814,55],[498,852,-117]],[[570,190,26],[500,263,132],[466,254,-95],[475,381,113],[402,374,-175],[490,480,17],[466,471,-206],[484,499,68],[448,498,-68],[490,649,80],[450,660,-58],[434,777,138],[435,811,-13],[414,794,138],[416,835,-17],[488,829,79],[495,855,-93]],[[563,184,20],[502,263,127],[465,254,-99],[482,385,107],[404,381,-178],[494,481,15],[468,480,-201],[482,501,69],[453,501,-69],[459,645,103],[452,657,-45],[414,767,171],[433,810,6],[395,785,172],[413,837,3],[471,824,117],[496,854,-67]],[[567,177,27],[505,257,132],[464,249,-91],[489,379,114],[406,376,-174],[517,464,25],[475,467,-207],[488,494,66],[453,493,-66],[461,642,76],[464,652,-65],[411,766,124],[440,811,-33],[389,785,123],[420,832,-36],[458,813,70],[498,854,-107]],[[574,182,34],[508,258,137],[469,245,-82],[494,376,130],[406,368,-167],[536,454,45],[478,460,-211],[483,488,64],[443,484,-64],[485,643,48],[465,647,-80],[435,776,77],[436,804,-58],[415,796,74],[415,822,-60],[485,833,17],[491,852,-135]],[[583,202,47],[511,275,150],[478,254,-70],[498,380,154],[407,367,-155],[547,448,76],[479,455,-203],[470,498,67],[438,497,-66],[506,644,34],[477,648,-83],[453,782,41],[450,801,-55],[430,802,35],[426,819,-56],[506,830,-13],[505,845,-125]],[[592,216,45],[511,289,159],[481,274,-66],[498,387,168],[407,377,-149],[547,450,94],[469,464,-199],[470,507,70],[437,509,-70],[520,647,28],[497,654,-89],[460,783,28],[449,787,-33],[432,803,22],[424,803,-30],[510,830,-23],[503,836,-88]],[[588,209,21],[515,285,169],[482,265,-54],[492,389,174],[411,365,-139],[529,458,96],[475,458,-196],[473,505,73],[439,504,-73],[517,655,13],[500,666,-117],[461,791,32],[416,760,-25],[442,812,29],[385,764,-15],[521,832,-19],[458,830,-74]],[[582,193,-7],[525,277,171],[483,248,-32],[484,390,170],[414,349,-111],[498,472,83],[481,428,-160],[477,506,71],[439,500,-71],[491,662,15],[461,675,-126],[454,810,51],[374,781,-40],[434,831,48],[345,780,-28],[521,839,-6],[406,853,-111]],[[580,192,-9],[529,279,167],[481,251,-20],[496,388,166],[416,354,-96],[496,470,71],[483,401,-138],[480,510,67],[441,505,-67],[477,667,22],[430,677,-118],[448,807,64],[354,805,-59],[426,828,61],[324,810,-53],[516,840,-1],[391,878,-148]],[[578,196,-11],[528,279,168],[480,255,-15],[499,385,168],[425,357,-84],[495,466,69],[489,377,-111],[484,509,64],[449,505,-64],[469,664,23],[416,669,-111],[441,801,63],[356,820,-73],[419,821,59],[331,836,-72],[510,836,-2],[396,875,-167]],[[581,192,-25],[527,270,160],[480,249,-20],[492,373,164],[414,356,-101],[494,471,60],[497,362,-136],[482,502,63],[446,499,-63],[479,655,27],[416,657,-97],[452,795,69],[368,800,-51],[432,815,66],[343,819,-51],[518,832,1],[401,857,-144]],[[581,195,-28],[525,269,157],[477,245,-24],[485,368,167],[406,341,-124],[504,438,83],[503,357,-183],[480,497,63],[437,494,-63],[506,646,5],[432,650,-93],[463,782,41],[381,784,-36],[433,800,37],[354,802,-36],[519,832,-35],[417,845,-126]],[[577,218,-36],[519,287,155],[475,260,-36],[477,376,181],[389,324,-163],[532,417,143],[500,358,-259],[473,501,67],[433,501,-67],[540,635,-11],[440,655,-96],[487,769,22],[396,790,-44],[453,790,19],[371,810,-45],[534,827,-52],[440,842,-129]],[[575,221,-44],[518,292,154],[472,264,-45],[479,380,189],[389,327,-179],[535,412,168],[499,368,-285],[474,508,70],[430,507,-70],[554,647,-7],[437,666,-105],[501,770,38],[392,798,-59],[472,788,36],[368,817,-60],[556,821,-28],[437,846,-144]],[[577,210,-47],[517,281,143],[474,253,-42],[480,380,163],[396,342,-162],[538,413,111],[502,374,-251],[473,495,67],[432,495,-67],[530,645,14],[438,653,-99],[513,774,57],[392,795,-57],[491,798,53],[369,813,-58],[574,818,-11],[436,843,-147]],[[578,193,-47],[530,280,131],[472,249,-31],[500,390,129],[409,360,-135],[549,425,52],[502,375,-205],[488,496,62],[444,494,-62],[520,646,37],[444,652,-86],[519,779,75],[395,792,-42],[500,803,70],[373,810,-42],[579,820,6],[439,843,-134]],[[577,191,-50],[537,284,125],[472,255,-30],[515,389,128],[422,372,-127],[555,433,43],[490,374,-189],[498,502,60],[456,502,-60],[517,650,55],[455,662,-76],[512,779,100],[400,786,-15],[493,799,97],[376,799,-12],[576,819,34],[437,840,-102]],[[578,192,-54],[536,283,127],[473,260,-38],[525,386,134],[428,379,-142],[577,425,49],[506,377,-202],[513,505,62],[467,509,-62],[528,653,59],[477,665,-61],[511,777,119],[422,782,15],[495,795,118],[397,793,21],[577,820,52],[449,837,-71]],[[575,184,-49],[534,275,133],[472,254,-36],[530,379,133],[437,374,-145],[599,404,46],[528,360,-197],[518,499,60],[470,503,-60],[542,647,32],[486,659,-61],[517,774,95],[441,782,26],[494,791,95],[414,792,32],[575,822,21],[474,836,-60]],[[569,180,-36],[534,273,140],[470,250,-30],[534,373,125],[451,373,-132],[590,375,28],[551,345,-156],[519,492,57],[470,493,-57],[556,636,3],[490,652,-62],[524,773,53],[469,791,16],[500,791,52],[449,807,20],[577,822,-26],[509,841,-63]],[[563,189,-11],[525,270,155],[464,253,-26],[526,370,130],[464,379,-117],[579,351,36],[563,342,-107],[517,501,57],[467,504,-57],[584,624,-20],[494,652,-63],[542,764,12],[484,799,1],[518,785,9],[468,820,2],[588,819,-66],[531,844,-73]],[[556,197,-1],[517,268,166],[457,262,-30],[517,378,138],[470,392,-122],[579,348,51],[560,346,-89],[514,500,60],[469,504,-60],[610,601,-53],[495,649,-72],[553,745,-38],[484,793,-7],[528,760,-41],[464,815,-7],[605,797,-111],[534,840,-81]],[[541,191,-12],[503,264,167],[451,259,-42],[505,378,141],[468,389,-141],[571,348,58],[550,343,-99],[514,493,67],[472,503,-66],[634,580,-65],[504,640,-82],[591,731,-67],[483,784,-23],[559,757,-76],[463,811,-25],[649,782,-138],[536,835,-98]],[[533,177,-15],[501,262,168],[452,253,-45],[504,378,152],[478,385,-147],[568,360,86],[559,328,-116],[518,490,70],[476,501,-70],[637,577,-53],[504,642,-83],[607,730,-50],[483,788,-27],[580,772,-64],[463,814,-30],[671,780,-120],[541,840,-103]],[[526,169,-24],[493,256,161],[453,250,-51],[507,374,159],[489,378,-148],[568,370,101],[575,320,-129],[518,488,70],[479,496,-70],[636,578,-37],[503,634,-75],[611,732,-28],[482,789,-12],[586,773,-42],[464,813,-13],[680,778,-98],[538,839,-87]],[[525,170,-41],[501,257,145],[450,250,-62],[510,379,147],[491,377,-143],[567,402,77],[587,334,-131],[524,490,69],[480,498,-69],[634,588,-9],[501,636,-73],[608,740,14],[480,787,-2],[587,777,4],[461,809,-1],[682,780,-51],[532,836,-78]],[[526,171,-44],[505,259,136],[449,251,-66],[510,380,136],[486,376,-135],[566,441,52],[596,372,-132],[528,487,66],[480,495,-66],[620,603,17],[496,640,-78],[611,747,61],[480,792,-8],[594,777,53],[465,811,-7],[684,786,-1],[534,836,-87]],[[532,171,-27],[518,263,146],[448,257,-52],[515,377,141],[477,388,-111],[549,455,49],[569,461,-126],[537,497,62],[485,505,-62],[587,631,24],[492,652,-69],[591,775,56],[482,800,-1],[569,801,50],[468,817,1],[655,816,-11],[532,839,-77]]],[[[477,163,-49],[579,254,31],[408,255,77],[629,353,-54],[369,347,42],[580,386,-203],[385,395,-105],[537,489,-14],[447,494,14],[531,659,-97],[463,665,-34],[529,807,-33],[495,787,77],[529,821,-31],[504,800,85],[537,887,-139],[472,848,-3]],[[479,186,-6],[582,284,46],[414,285,102],[599,391,-30],[382,374,81],[570,442,-160],[392,441,-50],[537,517,-15],[448,519,15],[531,685,-102],[464,681,-14],[533,830,-41],[482,770,143],[533,844,-39],[494,779,157],[534,904,-146],[459,831,86]],[[481,185,4],[583,284,52],[416,286,105],[601,390,-22],[385,373,82],[562,445,-137],[398,440,-47],[538,515,-15],[450,516,15],[533,683,-112],[462,681,-21],[534,825,-36],[477,770,155],[532,838,-33],[488,781,171],[534,901,-139],[457,829,106]],[[479,158,-8],[582,258,54],[416,259,99],[607,370,-38],[378,356,43],[557,393,-159],[398,391,-108],[537,497,-15],[448,496,15],[536,673,-123],[448,660,-38],[535,815,-26],[467,738,160],[533,830,-22],[480,746,179],[528,894,-130],[449,812,112]],[[475,153,-23],[581,248,50],[415,248,92],[615,363,-75],[370,351,-7],[555,341,-207],[390,350,-181],[540,487,-17],[449,485,17],[538,667,-123],[431,640,-67],[537,799,-19],[463,709,150],[534,816,-15],[479,712,171],[524,870,-121],[445,784,104]],[[472,171,-30],[573,256,44],[419,260,88],[621,370,-105],[353,360,-33],[564,295,-233],[373,315,-207],[541,495,-18],[452,487,18],[535,668,-112],[422,617,-130],[533,800,-9],[454,693,71],[532,819,-7],[470,698,92],[526,862,-106],[437,769,20]],[[467,168,-38],[569,255,38],[416,263,88],[620,366,-111],[354,364,-33],[560,288,-247],[363,312,-210],[539,494,-17],[451,484,16],[535,671,-111],[423,607,-179],[528,804,7],[450,707,-8],[525,823,7],[467,715,8],[527,864,-89],[432,785,-82]],[[460,149,-47],[567,244,33],[409,253,85],[620,352,-88],[367,359,-16],[554,333,-232],[360,351,-198],[538,483,-12],[448,479,12],[530,654,-106],[429,630,-155],[518,790,30],[454,754,-20],[509,806,34],[469,766,-10],[530,856,-64],[433,833,-120]],[[450,149,-46],[563,248,29],[404,262,83],[615,348,-53],[387,370,11],[559,396,-196],[370,399,-168],[533,493,-7],[443,496,7],[526,655,-73],[438,674,-100],[510,774,80],[452,810,-5],[500,789,89],[466,821,1],[526,842,-11],[441,891,-119]],[[444,169,-40],[561,266,31],[398,286,86],[606,365,-40],[388,390,35],[562,423,-184],[375,420,-137],[527,512,-6],[440,516,6],[520,668,-44],[445,692,-79],[512,776,126],[456,833,-4],[505,787,138],[467,844,-1],[525,842,40],[449,904,-123]],[[439,169,-39],[555,267,35],[392,287,89],[596,363,-41],[384,391,45],[551,422,-192],[374,425,-124],[523,514,-6],[435,519,7],[515,672,-45],[444,690,-76],[508,772,145],[455,836,-7],[503,783,160],[467,847,-4],[524,839,65],[447,909,-128]],[[436,154,-47],[550,250,37],[389,266,83],[591,351,-56],[372,377,21],[533,386,-216],[370,400,-154],[524,497,-6],[434,501,6],[518,659,-61],[445,671,-83],[506,760,153],[453,823,-9],[499,767,172],[462,835,-6],[521,833,78],[451,895,-132]],[[435,158,-63],[546,249,28],[385,265,66],[590,361,-88],[345,372,-24],[525,341,-246],[355,368,-205],[523,489,-7],[434,495,7],[514,646,-74],[446,670,-90],[510,732,159],[456,815,-16],[506,734,182],[463,828,-13],[521,805,89],[456,881,-136]],[[433,172,-58],[540,259,27],[379,280,62],[590,376,-101],[320,377,-44],[528,312,-244],[338,346,-217],[522,491,-10],[432,501,10],[502,641,-86],[446,676,-91],[513,714,149],[458,814,-22],[511,710,174],[466,827,-18],[521,787,87],[453,875,-136]],[[430,173,-40],[533,257,33],[375,281,78],[589,366,-80],[321,380,-29],[521,324,-211],[331,348,-189],[521,490,-13],[432,500,13],[501,649,-98],[441,676,-83],[516,717,131],[458,808,-12],[515,712,156],[472,819,-8],[525,788,74],[451,875,-121]],[[424,165,-44],[533,254,25],[379,273,88],[589,355,-61],[343,380,-1],[518,376,-189],[339,377,-169],[518,494,-16],[430,501,16],[516,666,-110],[432,677,-79],[527,721,125],[458,806,4],[526,718,149],[473,817,8],[538,795,67],[448,882,-103]],[[419,170,-55],[534,261,10],[382,283,89],[585,361,-52],[364,391,37],[528,431,-172],[349,413,-134],[516,509,-19],[431,514,19],[524,685,-104],[425,688,-81],[540,740,131],[461,823,8],[541,740,153],[477,835,9],[555,813,71],[442,899,-102]],[[414,201,-61],[531,291,-10],[383,311,86],[594,395,-56],[390,411,72],[555,484,-155],[364,460,-85],[514,538,-21],[429,544,21],[536,688,-67],[424,707,-71],[552,763,149],[460,837,14],[549,773,167],[479,852,12],[566,822,88],[433,905,-96]],[[411,206,-69],[529,298,-20],[383,317,81],[603,396,-60],[399,418,80],[571,487,-156],[370,472,-71],[511,544,-22],[427,549,22],[534,685,-51],[425,717,-58],[555,763,160],[460,838,24],[554,770,177],[480,853,26],[566,821,95],[431,905,-82]],[[417,182,-74],[533,271,-8],[380,293,76],[615,354,-47],[379,396,59],[567,443,-159],[363,434,-93],[512,517,-20],[430,523,20],[523,674,-58],[434,698,-63],[547,747,160],[458,830,4],[549,749,179],[473,844,7],[559,810,95],[438,899,-104]],[[427,169,-89],[531,241,1],[381,262,53],[634,297,-49],[342,357,-4],[568,383,-184],[349,378,-160],[514,481,-13],[429,489,13],[511,649,-55],[443,667,-82],[533,710,170],[458,813,-35],[535,707,194],[468,824,-36],[543,779,108],[455,879,-151]],[[437,178,-117],[537,246,-14],[380,264,18],[646,274,-89],[316,345,-69],[576,349,-244],[337,357,-222],[515,479,-11],[427,489,11],[502,644,-63],[445,669,-100],[529,694,159],[464,812,-53],[534,687,183],[474,825,-54],[536,768,95],[454,876,-172]],[[450,174,-121],[547,247,-18],[383,258,15],[655,279,-98],[312,326,-48],[577,343,-258],[345,357,-166],[517,474,-13],[428,485,13],[492,629,-84],[444,661,-94],[521,702,104],[463,811,-48],[526,698,125],[475,825,-48],[523,784,32],[455,875,-164]],[[458,163,-112],[554,245,-9],[387,249,32],[646,312,-82],[327,328,2],[572,362,-237],[351,375,-102],[516,471,-14],[426,478,14],[496,638,-80],[439,651,-55],[512,747,64],[461,798,11],[513,752,77],[471,813,13],[520,824,-28],[444,859,-96]],[[465,171,-96],[560,262,2],[393,261,46],[609,365,-77],[348,352,13],[562,397,-235],[363,407,-129],[516,495,-13],[426,498,13],[510,659,-64],[440,654,-4],[507,797,49],[458,771,118],[503,811,56],[467,786,125],[514,877,-61],[430,830,28]],[[470,183,-68],[562,284,22],[397,280,64],[582,399,-72],[356,368,18],[552,414,-239],[370,425,-151],[513,515,-12],[426,514,12],[511,677,-70],[438,669,8],[510,815,35],[453,768,171],[505,828,41],[463,781,183],[511,890,-77],[429,825,93]],[[472,177,-41],[566,281,43],[400,275,83],[576,395,-62],[356,364,23],[545,410,-230],[373,419,-158],[515,515,-11],[428,512,11],[511,677,-85],[437,671,-5],[510,815,16],[449,762,167],[504,829,21],[459,772,181],[509,889,-93],[429,821,98]],[[471,153,-24],[569,257,53],[400,252,92],[587,369,-65],[352,348,8],[536,369,-215],[378,382,-172],[517,501,-12],[430,496,12],[514,666,-100],[428,653,-23],[509,806,-2],[442,735,158],[503,823,2],[452,742,177],[505,881,-107],[424,803,104]],[[464,157,-13],[563,245,57],[402,246,97],[606,352,-78],[344,341,-16],[537,314,-201],[370,331,-181],[521,493,-16],[432,488,16],[512,659,-110],[412,634,-43],[511,798,-20],[441,697,166],[510,816,-16],[456,699,189],[498,866,-117],[421,770,130]],[[458,169,-4],[556,252,60],[405,257,101],[628,335,-85],[334,337,-28],[536,272,-187],[355,297,-176],[523,499,-18],[435,492,18],[509,664,-115],[401,622,-66],[509,802,-37],[441,674,161],[509,818,-34],[458,672,185],[495,862,-127],[420,751,132]],[[453,164,-13],[557,250,53],[402,259,100],[627,328,-80],[333,344,-23],[526,275,-187],[351,302,-170],[526,496,-18],[437,489,18],[513,666,-115],[409,623,-85],[510,802,-33],[440,688,121],[510,818,-31],[456,691,143],[497,861,-125],[418,766,77]],[[446,148,-40],[554,236,34],[396,249,91],[618,330,-73],[358,352,-3],[529,335,-201],[357,348,-168],[526,480,-16],[438,478,16],[520,651,-98],[419,634,-92],[513,789,19],[445,743,71],[506,805,24],[462,755,84],[519,849,-78],[424,820,-8]],[[439,155,-68],[551,242,10],[395,257,80],[606,341,-69],[377,362,34],[538,392,-205],[362,394,-132],[525,488,-13],[435,491,13],[527,651,-58],[429,656,-82],[522,767,106],[446,792,39],[514,780,116],[461,805,45],[536,832,11],[432,872,-70]],[[434,182,-73],[550,272,-4],[393,286,82],[600,371,-60],[382,378,85],[550,445,-184],[374,439,-46],[517,514,-16],[431,518,16],[526,662,-28],[436,684,-60],[532,766,160],[450,824,27],[528,776,173],[465,837,31],[536,828,71],[437,893,-89]],[[431,178,-65],[547,272,0],[390,285,89],[599,367,-53],[382,373,104],[551,444,-174],[379,439,-15],[514,512,-19],[428,516,19],[519,668,-28],[438,684,-50],[534,768,159],[451,820,11],[533,777,174],[466,833,13],[534,829,74],[437,891,-106]],[[431,159,-60],[544,244,15],[386,260,90],[612,329,-57],[373,356,67],[550,394,-191],[367,396,-75],[515,490,-18],[428,496,18],[514,656,-50],[438,668,-60],[529,742,147],[449,812,-8],[530,749,166],[461,826,-7],[537,813,72],[443,882,-124]],[[434,156,-68],[540,229,22],[382,245,75],[635,282,-77],[338,340,-12],[555,331,-232],[337,337,-182],[513,475,-16],[425,480,16],[500,650,-73],[435,657,-68],[533,702,153],[454,796,-7],[539,696,178],[464,810,-6],[542,778,91],[452,863,-116]],[[437,174,-79],[538,238,13],[381,257,54],[645,256,-107],[311,332,-71],[562,294,-268],[319,299,-250],[509,483,-17],[424,491,17],[489,645,-84],[435,665,-66],[531,691,147],[460,803,11],[540,682,173],[472,817,15],[537,769,87],[451,863,-90]],[[441,170,-70],[540,241,21],[383,256,61],[646,270,-99],[316,334,-53],[555,298,-261],[323,301,-235],[512,482,-19],[428,491,19],[487,644,-101],[438,664,-57],[523,717,107],[460,798,37],[532,710,129],[476,808,44],[523,798,33],[453,862,-60]],[[443,157,-58],[543,237,32],[384,247,82],[627,305,-72],[338,344,3],[546,336,-239],[341,342,-181],[514,479,-18],[427,486,18],[493,654,-100],[443,664,-38],[502,759,66],[466,791,69],[504,766,81],[476,804,80],[511,834,-25],[459,857,-26]],[[448,160,-55],[550,255,27],[386,263,88],[592,358,-58],[363,363,47],[545,406,-221],[356,414,-128],[515,500,-15],[427,504,15],[505,668,-83],[454,673,-12],[482,813,22],[489,784,115],[484,828,29],[498,800,127],[490,884,-86],[463,850,23]],[[446,176,-42],[551,276,24],[388,283,93],[583,382,-40],[367,379,84],[543,439,-182],[362,445,-58],[514,519,-15],[426,519,15],[504,685,-84],[454,670,0],[486,836,-10],[484,773,154],[483,848,-6],[491,785,167],[490,901,-120],[457,835,74]],[[447,175,-24],[553,276,28],[391,279,103],[605,365,-9],[358,369,126],[554,434,-118],[361,443,31],[516,515,-17],[428,515,17],[504,687,-97],[447,667,-13],[488,830,-31],[475,768,160],[485,844,-28],[483,774,177],[490,898,-133],[453,831,99]],[[447,154,-17],[556,252,33],[391,255,109],[641,319,11],[342,334,145],[582,404,-82],[342,414,75],[517,500,-20],[428,501,20],[506,678,-107],[430,670,-33],[496,822,-44],[460,749,160],[498,835,-42],[470,753,179],[487,891,-140],[438,818,115]],[[445,153,-31],[558,245,35],[389,250,95],[656,291,-13],[328,315,88],[618,376,-141],[311,382,-21],[517,497,-22],[426,496,22],[505,675,-106],[414,651,-34],[508,818,-38],[454,722,190],[515,836,-36],[468,726,213],[484,884,-134],[438,796,154]],[[448,168,-42],[559,257,40],[392,263,77],[658,288,-60],[324,317,-5],[665,323,-229],[279,334,-177],[518,509,-22],[428,504,22],[504,677,-103],[400,634,-28],[515,816,-27],[446,695,220],[527,833,-25],[461,694,246],[486,884,-124],[432,772,191]],[[452,173,-39],[555,260,50],[394,265,75],[647,315,-85],[327,339,-49],[663,292,-259],[277,314,-241],[516,514,-20],[427,505,20],[506,687,-106],[393,631,-33],[512,819,-29],[442,691,214],[521,835,-26],[455,690,241],[488,886,-124],[430,767,187]],[[455,166,-36],[553,259,52],[394,258,79],[608,357,-86],[345,360,-47],[617,310,-251],[316,324,-232],[509,507,-17],[420,498,17],[501,690,-115],[389,637,-27],[495,826,-43],[428,703,211],[497,840,-41],[442,704,236],[485,895,-144],[412,784,176]],[[460,169,-40],[554,268,43],[394,264,72],[559,387,-82],[369,381,-42],[550,364,-244],[381,361,-217],[501,511,-17],[412,501,17],[491,697,-126],[390,649,13],[473,849,-73],[407,725,242],[470,866,-74],[419,729,265],[475,915,-186],[383,805,194]],[[465,192,-37],[555,294,30],[393,292,57],[553,409,-67],[369,406,-39],[513,420,-209],[429,412,-186],[497,528,-18],[409,516,18],[482,693,-134],[394,658,64],[471,857,-109],[395,740,267],[465,875,-113],[405,749,286],[472,920,-231],[373,813,210]],[[473,193,-17],[560,298,35],[397,292,61],[569,406,-37],[357,398,-21],[519,452,-152],[424,441,-144],[501,531,-18],[414,520,18],[484,687,-139],[393,665,54],[477,849,-121],[391,750,239],[470,866,-125],[399,758,256],[470,916,-241],[370,817,182]],[[477,170,-7],[567,270,49],[402,268,79],[577,373,-29],[351,366,-4],[525,427,-143],[408,417,-135],[508,509,-15],[421,501,15],[489,678,-136],[394,667,-1],[483,837,-93],[389,737,195],[479,853,-93],[396,740,214],[470,907,-203],[370,810,143]],[[477,165,-17],[574,257,50],[409,257,93],[593,372,-70],[348,346,-5],[531,354,-196],[388,357,-166],[515,499,-17],[427,490,17],[496,673,-125],[390,630,-46],[500,808,-33],[394,690,178],[503,821,-28],[405,691,202],[479,872,-133],[374,767,136]],[[476,174,-21],[571,263,47],[417,265,100],[607,370,-103],[342,350,-14],[549,288,-225],[362,319,-189],[520,508,-18],[433,495,18],[498,681,-116],[398,627,-72],[506,799,1],[399,675,163],[513,809,10],[406,675,187],[485,863,-90],[382,747,126]],[[471,170,-22],[567,253,45],[416,264,98],[617,346,-92],[340,350,-12],[539,275,-212],[350,317,-193],[534,497,-16],[446,486,16],[512,669,-118],[421,625,-93],[509,803,-4],[433,697,103],[510,817,4],[441,700,122],[499,862,-93],[417,770,54]],[[461,161,-33],[566,232,42],[413,258,96],[629,327,-63],[359,353,1],[537,321,-187],[355,347,-186],[550,478,-17],[462,475,17],[534,648,-121],[450,633,-108],[521,790,-8],[490,752,23],[518,806,-2],[505,766,31],[530,845,-96],[465,822,-55]],[[457,171,-45],[569,240,35],[414,271,97],[640,329,-30],[375,369,11],[567,386,-141],[367,373,-177],[559,488,-21],[472,495,21],[557,647,-102],[473,661,-107],[550,777,24],[537,808,-34],[551,790,32],[561,828,-38],[565,829,-57],[497,880,-138]],[[449,206,-51],[564,273,33],[415,312,94],[661,344,8],[392,429,7],[621,443,-81],[385,406,-173],[567,521,-24],[484,537,24],[580,678,-77],[504,715,-88],[593,780,65],[563,863,-53],[594,786,76],[589,884,-59],[588,840,-7],[512,914,-159]],[[444,210,-44],[555,272,51],[411,317,93],[661,332,50],[398,434,4],[649,438,-32],[388,418,-167],[569,520,-20],[487,537,20],[585,679,-76],[510,713,-79],[596,786,78],[561,860,-49],[597,795,91],[586,881,-52],[594,852,13],[516,914,-153]],[[442,177,-36],[552,237,66],[399,277,86],[655,290,76],[378,389,-11],[655,390,-16],[384,377,-179],[559,491,-11],[472,506,11],[577,665,-89],[502,685,-80],[596,749,94],[533,830,-35],[595,756,111],[549,844,-34],[614,821,34],[518,899,-139]],[[448,165,-55],[551,226,51],[395,257,61],[660,255,44],[352,360,-60],[670,344,-70],[371,331,-230],[544,475,-6],[458,487,6],[558,646,-103],[488,666,-76],[605,708,119],[502,803,1],[611,704,141],[512,814,6],[629,781,60],[500,875,-101]],[[458,174,-106],[553,236,11],[393,261,14],[665,226,-51],[309,320,-127],[679,277,-194],[364,279,-290],[530,479,-4],[443,495,4],[543,626,-100],[475,673,-56],[593,678,120],[492,801,61],[602,672,143],[499,811,70],[613,753,52],[496,868,-42]],[[468,168,-132],[553,238,-6],[391,248,-11],[667,219,-99],[296,301,-155],[674,254,-269],[370,273,-313],[512,476,1],[425,489,-1],[527,606,-94],[456,669,-47],[560,683,89],[485,807,84],[561,686,107],[491,818,94],[578,760,3],[493,869,-19]],[[472,158,-107],[554,239,25],[387,238,8],[660,269,-69],[310,314,-113],[651,296,-265],[367,326,-271],[495,477,7],[407,480,-7],[512,630,-109],[430,660,-57],[497,749,22],[447,794,88],[484,758,33],[448,808,99],[520,821,-75],[449,855,-4]],[[468,161,-53],[547,256,72],[379,249,45],[612,336,-25],[318,342,-43],[603,357,-232],[350,406,-196],[484,500,12],[395,493,-12],[484,675,-121],[392,669,-64],[435,817,-34],[383,769,108],[417,833,-31],[384,779,122],[461,891,-136],[360,830,33]],[[458,183,-30],[540,283,79],[376,278,57],[565,382,-10],[319,373,-17],[564,404,-203],[343,448,-168],[476,532,14],[387,518,-13],[462,702,-96],[360,676,-44],[418,837,-17],[342,769,120],[397,857,-16],[342,776,134],[455,902,-119],[339,832,44]],[[459,181,-32],[540,283,67],[377,281,61],[551,382,-10],[324,376,-7],[531,423,-183],[351,445,-159],[475,531,7],[386,519,-7],[453,691,-83],[346,672,-34],[422,830,4],[337,766,120],[405,848,7],[341,774,133],[448,897,-97],[332,830,41]],[[465,162,-32],[547,263,63],[382,256,69],[560,362,-24],[328,350,-1],[526,396,-184],[360,411,-154],[478,505,-1],[389,494,1],[450,669,-92],[349,655,-53],[435,811,1],[335,745,107],[423,826,5],[342,750,122],[436,880,-97],[321,814,38]],[[468,165,-31],[555,254,66],[393,247,73],[588,361,-59],[328,333,-17],[554,316,-207],[365,357,-170],[488,487,-3],[403,474,3],[460,648,-98],[372,628,-99],[448,780,1],[338,680,87],[439,794,7],[338,677,106],[447,844,-89],[315,752,32]],[[465,179,-34],[556,254,62],[404,256,73],[619,349,-86],[321,334,-37],[577,269,-211],[349,320,-192],[496,487,-4],[412,471,4],[467,651,-99],[392,612,-139],[451,779,11],[351,649,69],[444,791,20],[346,642,95],[445,842,-72],[324,725,25]],[[464,172,-33],[564,242,61],[408,255,81],[641,326,-81],[327,332,-31],[576,269,-203],[341,318,-194],[513,481,-7],[428,467,7],[483,648,-98],[414,616,-133],[456,776,25],[399,682,44],[449,788,34],[399,680,70],[449,838,-57],[382,756,-8]],[[462,160,-32],[576,226,62],[412,250,94],[653,308,-51],[358,336,3],[575,307,-187],[348,343,-169],[534,475,-12],[448,469,12],[499,639,-82],[436,623,-109],[461,758,53],[466,751,-11],[452,772,63],[474,760,1],[460,820,-24],[458,818,-93]],[[464,169,-36],[581,236,58],[422,264,106],[663,310,-15],[382,363,43],[590,363,-152],[367,369,-123],[548,491,-15],[464,492,15],[507,657,-60],[470,666,-91],[470,753,87],[519,815,-65],[456,762,98],[540,832,-68],[478,812,17],[498,884,-170]],[[465,198,-32],[587,263,56],[432,300,111],[673,334,3],[430,404,60],[608,404,-123],[398,413,-92],[560,519,-13],[477,519,13],[521,684,-56],[499,697,-87],[487,766,98],[542,844,-75],[470,774,111],[563,862,-81],[491,826,33],[520,910,-183]],[[471,199,-19],[594,265,62],[443,306,109],[675,343,2],[444,414,52],[610,404,-119],[413,428,-96],[572,521,-7],[489,522,7],[536,688,-58],[509,699,-91],[489,765,97],[541,843,-79],[467,770,111],[558,861,-84],[493,826,37],[535,905,-184]],[[483,184,2],[609,244,78],[457,286,104],[675,338,-3],[445,396,30],[595,351,-117],[437,400,-113],[591,507,3],[509,509,-3],[578,674,-66],[520,680,-97],[515,767,89],[525,832,-92],[493,782,101],[522,850,-97],[535,830,35],[553,894,-190]],[[502,178,28],[619,240,93],[467,277,102],[678,339,-4],[432,380,18],[600,303,-90],[439,377,-103],[606,497,8],[521,504,-9],[621,665,-82],[530,677,-102],[547,751,66],[522,828,-106],[527,754,80],[512,848,-111],[559,804,22],[563,887,-195]],[[519,184,50],[632,253,101],[478,282,103],[689,349,0],[416,374,17],[622,281,-60],[434,369,-75],[623,499,10],[535,512,-10],[666,643,-99],[539,685,-106],[602,699,40],[520,829,-112],[586,695,55],[511,848,-118],[607,770,2],[561,889,-196]],[[530,175,51],[644,244,99],[486,277,104],[715,339,7],[423,374,18],[642,297,-57],[442,375,-74],[651,491,7],[557,510,-7],[705,629,-112],[549,691,-110],[666,686,29],[537,828,-106],[652,686,44],[538,841,-109],[686,768,-15],[554,897,-193]],[[536,167,16],[655,235,79],[495,270,98],[725,336,5],[446,374,8],[654,341,-75],[461,380,-120],[669,486,1],[573,506,-1],[717,632,-105],[570,686,-108],[707,704,48],[588,822,-80],[697,707,59],[601,833,-80],[731,784,-15],[578,896,-178]],[[542,181,-34],[666,245,43],[511,284,87],[737,342,-5],[482,396,-1],[695,412,-93],[490,402,-169],[681,498,-7],[590,519,7],[723,652,-82],[612,692,-89],[740,745,74],[669,831,-35],[732,756,83],[688,843,-34],[770,821,-6],[650,904,-142]],[[547,210,-50],[672,271,22],[524,313,91],[752,362,-7],[503,423,18],[734,455,-96],[496,432,-154],[688,518,-16],[603,539,16],[726,674,-66],[634,704,-57],[754,775,76],[691,837,0],[749,790,86],[714,850,0],[779,838,-5],[658,901,-105]],[[553,203,-40],[675,263,37],[526,307,95],[771,336,25],[509,415,31],[762,437,-66],[498,433,-128],[693,517,-16],[605,534,16],[725,679,-63],[631,700,-52],[755,775,77],[676,834,-2],[753,789,87],[696,851,-3],[775,836,-1],[644,896,-106]],[[562,175,-45],[675,224,58],[525,270,80],[782,274,61],[501,377,4],[780,374,-34],[503,389,-156],[691,483,-9],[602,499,9],[716,655,-71],[631,673,-70],[745,747,79],[657,818,-18],[744,754,90],[670,834,-19],[766,818,2],[651,886,-125]],[[575,167,-68],[679,212,54],[524,250,55],[789,236,27],[473,351,-52],[791,314,-93],[491,338,-218],[681,458,-7],[594,474,7],[686,623,-87],[626,651,-80],[728,718,59],[655,798,-23],[731,722,72],[666,812,-21],[751,791,-11],[662,862,-128]],[[593,175,-78],[680,216,44],[527,244,40],[778,229,-49],[428,312,-94],[794,255,-213],[477,291,-262],[669,456,-9],[584,471,9],[645,601,-79],[613,637,-65],[686,699,37],[662,773,-1],[701,705,46],[675,789,1],[705,770,-36],[650,840,-99]],[[607,168,-54],[685,220,59],[529,234,48],[770,244,-55],[425,293,-76],[780,250,-232],[482,288,-229],[658,464,-4],[573,474,4],[633,616,-59],[601,631,-51],[646,733,6],[646,761,16],[654,744,9],[657,774,20],[653,799,-79],[635,825,-71]],[[618,149,-13],[693,227,85],[528,220,72],[774,289,-14],[435,287,-5],[767,287,-174],[484,329,-121],[642,474,4],[554,476,-4],[633,645,-67],[586,642,-56],[596,801,-49],[616,760,22],[575,820,-52],[625,767,30],[619,869,-139],[617,822,-46]],[[623,150,1],[702,248,90],[534,225,88],[755,351,-5],[449,299,54],[741,339,-155],[468,366,-52],[634,489,5],[542,481,-5],[617,665,-81],[560,653,-52],[584,813,-57],[579,747,69],[568,831,-59],[578,749,83],[605,885,-149],[563,811,17]],[[628,164,-1],[702,277,82],[537,245,94],[713,403,-17],[459,317,66],[708,388,-170],[465,392,-69],[629,509,0],[537,498,0],[611,682,-88],[533,672,-45],[590,817,-29],[552,749,125],[579,834,-27],[558,752,142],[598,886,-125],[541,813,74]],[[629,157,1],[702,275,77],[536,243,101],[694,404,-27],[463,319,57],[678,397,-181],[471,391,-98],[626,512,-6],[534,500,6],[608,679,-94],[520,672,-41],[592,818,-19],[543,742,156],[583,836,-16],[554,749,175],[593,887,-120],[532,809,104]],[[622,136,-3],[700,248,67],[535,222,105],[701,373,-55],[460,302,41],[667,360,-204],[479,356,-121],[627,492,-14],[538,479,14],[609,661,-101],[513,637,-48],[598,805,-17],[537,701,165],[595,821,-15],[554,707,185],[581,876,-124],[515,775,118]],[[605,135,-15],[697,232,55],[536,216,107],[727,354,-96],[444,284,24],[675,287,-230],[476,304,-145],[633,472,-22],[542,455,22],[613,647,-108],[497,599,-82],[608,782,-12],[529,658,139],[612,800,-9],[547,660,161],[577,853,-117],[504,734,97]],[[594,148,-19],[692,237,50],[531,227,110],[755,333,-112],[433,286,4],[683,245,-228],[462,281,-171],[635,481,-28],[546,461,28],[611,649,-113],[493,585,-112],[612,785,-9],[535,645,99],[623,804,-5],[554,649,119],[576,852,-108],[508,725,51]],[[576,149,-15],[685,222,52],[524,229,115],[767,292,-91],[432,296,-2],[673,243,-206],[450,280,-177],[644,478,-31],[556,464,30],[624,653,-119],[507,598,-106],[616,785,-7],[566,694,71],[628,806,-3],[585,703,86],[582,852,-103],[537,768,12]],[[561,144,-21],[676,209,48],[517,227,116],[775,267,-57],[445,312,13],[686,285,-176],[446,297,-157],[654,468,-29],[566,466,29],[649,647,-111],[532,631,-81],[639,772,13],[592,755,47],[645,789,19],[612,767,56],[624,842,-79],[559,826,-30]],[[552,154,-51],[669,216,21],[513,243,106],[775,269,-39],[464,344,28],[713,343,-151],[447,333,-142],[661,476,-28],[570,486,28],[676,655,-80],[562,670,-55],[684,767,55],[608,810,26],[683,779,62],[630,825,31],[694,836,-34],[567,878,-65]],[[540,190,-87],[666,252,-17],[511,287,93],[765,318,-54],[484,402,28],[737,417,-153],[460,389,-150],[663,507,-34],[574,523,34],[694,662,-47],[580,703,-37],[745,773,88],[622,845,25],[754,784,97],[648,868,25],[733,841,-4],[574,903,-75]],[[538,189,-85],[659,257,-11],[507,291,92],[755,328,-42],[493,408,37],[730,427,-138],[464,410,-137],[660,507,-31],[572,524,31],[692,659,-46],[579,699,-39],[749,772,76],[622,843,12],[759,784,84],[650,867,9],[737,840,-16],[576,904,-92]],[[541,158,-45],[652,221,37],[500,249,103],[752,279,7],[477,352,49],[712,374,-95],[465,370,-109],[648,473,-19],[558,488,19],[671,640,-76],[585,664,-62],[731,758,38],[612,820,-20],[735,769,42],[630,841,-23],[738,829,-47],[594,888,-119]],[[545,153,-21],[650,211,66],[493,233,95],[748,247,10],[436,320,9],[710,317,-113],[439,323,-145],[639,456,-10],[550,470,10],[653,639,-113],[580,647,-78],[709,728,28],[604,792,-27],[714,731,34],[614,806,-26],[731,800,-43],[595,859,-116]],[[550,167,-53],[641,220,44],[484,242,51],[730,217,-56],[387,301,-76],[710,260,-209],[420,288,-231],[629,462,-6],[541,478,6],[624,629,-103],[567,649,-71],[667,701,61],[598,785,4],[670,703,74],[609,799,7],[686,776,1],[592,847,-81]],[[555,163,-85],[637,221,23],[479,236,17],[733,223,-91],[373,290,-116],[714,253,-260],[425,283,-273],[614,460,-1],[528,474,1],[604,618,-66],[557,649,-55],[619,704,77],[594,779,33],[623,710,88],[602,795,38],[639,777,10],[594,840,-53]],[[553,152,-86],[639,222,30],[470,230,18],[732,268,-63],[386,307,-86],[710,304,-242],[439,323,-244],[601,460,3],[512,469,-3],[587,625,-64],[546,647,-45],[569,741,28],[576,756,64],[566,756,33],[583,762,73],[587,812,-57],[579,825,-21]],[[550,158,-59],[634,248,56],[461,244,44],[691,338,-18],[401,339,-30],[681,376,-197],[438,382,-185],[585,490,6],[496,486,-6],[567,671,-95],[534,655,-50],[524,819,-35],[560,749,99],[501,839,-35],[569,753,113],[549,887,-132],[561,819,20]],[[544,172,-35],[622,273,67],[459,264,68],[645,377,-3],[401,359,10],[642,412,-171],[433,407,-135],[574,510,5],[488,506,-5],[558,686,-101],[520,672,-58],[519,828,-29],[556,764,117],[497,848,-29],[568,769,136],[549,889,-126],[566,836,44]],[[543,164,-32],[614,275,62],[450,255,81],[621,382,-9],[400,348,34],[600,421,-174],[423,401,-107],[562,508,0],[471,504,1],[552,690,-97],[504,681,-60],[528,825,-11],[552,759,124],[509,845,-10],[565,762,148],[548,889,-108],[562,836,62]],[[537,148,-36],[606,261,55],[440,239,84],[630,367,-25],[384,333,27],[586,400,-191],[407,371,-126],[551,493,-9],[462,490,9],[542,670,-98],[482,664,-60],[536,813,-25],[538,735,135],[533,831,-24],[546,739,161],[527,881,-124],[537,806,88]],[[522,152,-21],[597,256,59],[435,235,90],[666,348,-40],[366,314,5],[594,360,-191],[385,326,-154],[538,493,-16],[452,489,16],[531,660,-103],[445,649,-59],[540,803,-59],[504,714,152],[549,824,-61],[518,716,179],[511,871,-155],[492,778,122]],[[508,161,2],[592,259,69],[429,241,100],[690,327,-47],[350,301,-7],[611,322,-176],[371,295,-156],[527,503,-17],[439,492,17],[525,669,-105],[406,629,-67],[551,802,-76],[459,674,157],[563,820,-79],[474,671,184],[518,869,-169],[449,753,136]],[[503,154,2],[586,255,73],[423,236,101],[674,329,-49],[340,308,-6],[609,319,-185],[370,304,-149],[517,501,-12],[425,487,11],[523,672,-103],[385,620,-81],[543,799,-58],[429,666,148],[547,814,-58],[442,662,174],[529,869,-152],[420,749,121]],[[502,145,-20],[577,249,65],[414,228,91],[613,351,-56],[344,311,7],[578,346,-226],[365,341,-143],[503,491,-8],[413,475,8],[506,666,-102],[374,619,-79],[496,798,-30],[400,682,149],[488,811,-28],[413,684,172],[496,870,-131],[383,760,110]],[[497,150,-35],[568,259,55],[405,234,83],[584,373,-54],[347,316,32],[561,379,-242],[357,381,-122],[496,497,-7],[406,481,7],[481,669,-102],[374,635,-64],[442,810,-11],[382,703,158],[433,823,-11],[392,706,180],[434,882,-115],[360,782,112]],[[486,180,-23],[555,293,52],[394,268,80],[556,401,-26],[336,358,48],[544,445,-191],[343,438,-94],[481,522,-5],[394,509,5],[454,681,-101],[375,657,-48],[424,816,-9],[376,730,158],[414,829,-10],[384,736,176],[430,885,-106],[357,795,108]],[[478,187,-14],[549,295,55],[392,273,86],[551,398,-7],[330,366,53],[527,458,-152],[345,447,-84],[477,523,-6],[390,511,6],[451,690,-106],[376,668,-46],[432,820,-20],[377,740,140],[422,831,-16],[384,752,155],[436,886,-112],[359,799,88]],[[470,162,-26],[546,264,53],[387,246,91],[560,367,-29],[324,336,39],[514,405,-180],[346,400,-113],[479,495,-11],[392,485,11],[460,667,-114],[375,644,-62],[444,801,-16],[379,723,127],[436,811,-9],[386,731,144],[437,872,-111],[364,790,71]],[[451,147,-44],[534,239,44],[375,228,89],[558,351,-82],[305,318,-3],[505,331,-244],[334,333,-176],[479,475,-17],[392,466,17],[465,646,-114],[356,609,-87],[452,772,6],[380,683,131],[450,783,14],[394,685,152],[430,839,-95],[361,761,70]],[[427,162,-52],[514,248,26],[366,240,90],[557,353,-132],[290,324,-33],[509,280,-276],[310,285,-216],[475,481,-24],[390,470,24],[458,649,-112],[345,596,-108],[451,775,16],[379,670,122],[456,791,23],[398,672,145],[430,831,-85],[360,746,61]],[[409,166,-61],[504,250,15],[357,248,92],[553,354,-145],[283,334,-33],[498,281,-281],[296,275,-220],[472,485,-27],[387,474,27],[457,652,-104],[346,596,-125],[452,774,38],[383,684,74],[457,788,47],[402,689,94],[434,829,-61],[362,760,2]],[[391,157,-67],[496,242,11],[345,249,90],[543,350,-119],[300,354,-9],[484,331,-261],[297,323,-202],[468,483,-22],[383,476,22],[458,648,-71],[355,613,-126],[451,757,100],[385,735,1],[448,768,112],[403,745,12],[456,819,6],[365,811,-100]],[[374,167,-62],[484,250,7],[339,270,90],[529,345,-85],[324,366,39],[479,399,-221],[304,394,-141],[461,493,-15],[378,494,15],[460,647,-26],[369,648,-107],[466,735,168],[381,795,-48],[462,745,182],[399,808,-46],[481,800,80],[366,872,-174]],[[366,187,-59],[482,273,6],[334,292,92],[528,366,-71],[332,381,84],[482,432,-197],[309,430,-56],[454,507,-16],[371,510,16],[460,650,-12],[372,668,-85],[476,737,184],[385,813,-51],[477,741,200],[401,830,-53],[481,798,104],[366,883,-179]],[[361,181,-59],[475,264,12],[326,285,93],[536,352,-62],[321,377,88],[476,420,-187],[305,426,-37],[449,503,-16],[367,507,16],[455,651,-27],[374,667,-80],[469,732,174],[387,810,-46],[470,732,191],[401,827,-49],[479,792,102],[371,883,-168]],[[364,164,-64],[470,240,23],[324,257,88],[544,322,-63],[299,352,40],[469,375,-200],[291,382,-113],[448,481,-12],[363,486,12],[451,639,-53],[376,657,-85],[462,707,169],[384,804,-43],[461,709,190],[394,820,-44],[473,773,105],[381,870,-161]],[[371,172,-75],[466,230,25],[324,243,71],[557,291,-94],[269,311,-34],[468,304,-226],[265,306,-212],[444,465,-10],[361,471,10],[439,620,-74],[373,638,-87],[454,668,168],[391,782,-34],[455,664,194],[401,798,-34],[461,738,115],[384,841,-144]],[[375,188,-92],[461,248,9],[322,255,52],[557,281,-131],[262,305,-76],[467,247,-248],[258,267,-247],[442,471,-12],[359,480,12],[423,619,-90],[368,640,-83],[449,659,152],[396,781,-21],[453,650,178],[408,797,-21],[451,729,104],[380,837,-127]],[[377,180,-99],[462,243,7],[322,246,57],[546,300,-134],[262,312,-53],[475,254,-269],[260,281,-228],[441,461,-14],[359,472,14],[417,611,-90],[368,636,-77],[438,672,122],[396,778,-6],[441,667,144],[407,793,-6],[442,746,60],[382,834,-116]],[[380,162,-86],[471,234,20],[323,233,77],[526,332,-105],[280,317,16],[479,317,-273],[268,333,-168],[442,454,-13],[357,463,13],[429,617,-76],[368,632,-65],[424,723,80],[392,767,18],[420,735,96],[400,785,21],[435,790,-6],[374,825,-91]]],[[[471,185,-62],[570,243,50],[405,274,68],[677,241,-46],[359,379,55],[595,158,-155],[382,482,-30],[523,515,-9],[439,514,8],[531,698,-74],[441,695,-38],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[472,190,-52],[571,250,60],[407,280,67],[682,247,-30],[356,384,45],[576,176,-125],[385,485,-37],[526,519,-3],[444,517,3],[532,700,-64],[445,704,-44],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[468,193,-45],[569,249,68],[406,278,76],[675,240,-19],[350,382,56],[597,154,-114],[378,484,-29],[528,520,-4],[445,518,4],[533,701,-71],[446,705,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[472,191,-47],[563,248,75],[402,277,73],[665,234,-5],[359,388,55],[621,132,-101],[379,500,-31],[531,517,-2],[447,516,2],[538,701,-72],[449,701,-49],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[477,187,-62],[564,260,78],[399,275,50],[664,288,6],[357,388,16],[604,186,-105],[411,480,-73],[530,518,9],[442,516,-10],[539,698,-51],[451,695,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[481,188,-63],[563,273,91],[401,268,42],[611,370,32],[340,372,-30],[608,294,-86],[437,404,-140],[531,519,20],[444,520,-20],[540,702,-30],[457,699,-63],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[492,185,-58],[559,278,98],[405,257,30],[565,395,76],[321,324,-82],[600,423,-22],[437,315,-205],[532,523,26],[446,525,-26],[544,708,-22],[464,700,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[503,200,-56],[564,302,89],[420,271,13],[561,418,85],[340,278,-118],[580,512,15],[419,248,-246],[531,532,29],[445,533,-29],[544,716,-25],[455,708,-67],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[515,226,-53],[570,322,82],[431,288,13],[560,438,73],[382,270,-118],[561,542,10],[406,238,-260],[523,538,28],[438,537,-28],[545,715,-39],[455,710,-71],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[522,244,-56],[576,333,76],[437,296,12],[565,444,65],[387,281,-118],[561,546,0],[414,247,-262],[522,544,26],[438,542,-26],[541,717,-50],[455,709,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[523,250,-63],[577,334,73],[439,296,12],[574,441,56],[388,288,-124],[561,544,-18],[409,259,-275],[522,545,24],[437,541,-24],[537,720,-52],[456,711,-54],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[519,242,-72],[575,333,66],[435,296,11],[576,440,50],[380,293,-123],[564,542,-25],[404,257,-266],[526,547,22],[439,545,-22],[538,723,-46],[456,714,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[509,223,-91],[578,315,49],[428,282,9],[580,430,51],[341,303,-106],[567,528,-10],[399,230,-220],[528,541,18],[441,542,-19],[540,722,-37],[456,713,-44],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[503,200,-115],[581,288,38],[419,263,-5],[583,404,56],[302,287,-105],[565,497,4],[386,206,-199],[528,527,18],[441,528,-18],[540,716,-33],[457,705,-50],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[500,189,-121],[575,273,39],[408,254,-15],[594,375,56],[280,247,-111],[569,472,0],[371,199,-203],[532,519,17],[445,519,-17],[539,709,-36],[454,702,-61],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[493,189,-112],[565,272,42],[401,254,-9],[606,370,44],[283,222,-106],[583,469,-26],[348,190,-204],[538,510,17],[451,510,-17],[541,700,-39],[460,693,-68],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[486,189,-107],[564,273,38],[397,260,1],[614,374,31],[282,234,-93],[586,476,-45],[342,178,-189],[538,518,15],[451,519,-15],[545,703,-34],[460,701,-63],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[485,185,-106],[565,267,36],[394,259,8],[619,374,28],[278,249,-88],[582,474,-42],[356,194,-185],[535,520,11],[447,521,-11],[545,705,-33],[456,703,-54],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[471,186,-92],[565,263,40],[394,257,24],[626,369,31],[278,273,-78],[583,475,-41],[338,233,-200],[535,519,8],[446,519,-8],[544,706,-37],[454,703,-50],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[458,196,-85],[562,264,38],[398,268,43],[621,368,20],[306,315,-57],[571,474,-66],[332,294,-215],[534,520,5],[446,520,-4],[541,705,-50],[455,702,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[449,207,-87],[555,262,27],[400,278,62],[606,374,-24],[342,383,-10],[515,422,-135],[354,373,-173],[531,518,-2],[448,518,2],[537,703,-66],[455,701,-56],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[424,217,-75],[539,268,11],[393,290,80],[577,393,-85],[392,407,62],[470,365,-207],[374,452,-64],[533,526,-12],[452,528,12],[539,702,-78],[455,698,-52],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[399,233,-77],[523,281,-20],[382,302,75],[544,417,-114],[398,417,72],[427,369,-203],[383,494,-41],[532,528,-20],[448,531,20],[540,704,-83],[454,702,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[380,257,-108],[505,306,-71],[379,317,49],[511,448,-129],[397,427,10],[398,489,-170],[374,463,-113],[537,538,-24],[456,541,24],[548,721,-87],[454,720,-41],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[367,284,-137],[486,333,-118],[383,335,27],[457,481,-162],[395,478,-20],[401,593,-184],[376,429,-127],[540,546,-29],[463,547,29],[556,732,-95],[457,735,-40],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[362,300,-160],[480,347,-144],[384,335,20],[460,493,-185],[396,457,30],[397,604,-208],[372,429,-30],[535,546,-33],[462,546,33],[550,725,-93],[456,732,-35],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[364,301,-180],[482,346,-158],[377,330,11],[464,490,-196],[390,439,49],[398,602,-218],[373,442,14],[531,543,-36],[459,544,36],[543,718,-88],[454,727,-31],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[370,290,-169],[486,338,-137],[376,331,14],[475,481,-171],[382,441,51],[407,594,-197],[372,486,-9],[531,548,-33],[457,547,33],[541,721,-85],[449,731,-32],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[380,271,-120],[499,315,-68],[374,322,43],[510,455,-124],[382,434,79],[437,502,-194],[366,530,-8],[527,540,-24],[447,541,24],[544,716,-89],[449,723,-42],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[385,249,-61],[505,287,3],[371,307,84],[559,413,-102],[382,424,107],[500,335,-209],[368,521,22],[525,539,-18],[439,542,18],[540,718,-88],[450,722,-42],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[384,225,-45],[507,271,29],[365,294,94],[613,317,-81],[375,401,115],[527,250,-191],[363,491,35],[520,522,-16],[435,530,16],[533,706,-80],[452,706,-40],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[390,215,-54],[517,250,33],[360,288,91],[640,247,-73],[356,386,126],[557,221,-197],[350,477,61],[522,518,-18],[435,524,18],[533,709,-75],[452,710,-38],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[401,211,-66],[520,252,33],[363,286,84],[633,271,-80],[354,382,137],[565,186,-209],[344,481,92],[526,520,-17],[438,524,17],[535,712,-78],[452,712,-37],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[412,205,-62],[522,259,37],[371,283,86],[615,335,-75],[356,381,128],[546,235,-198],[342,485,69],[528,516,-14],[442,524,14],[540,709,-74],[454,706,-39],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[432,205,-81],[538,269,27],[374,278,66],[579,390,-60],[346,379,92],[529,359,-195],[351,486,8],[524,517,-6],[435,523,6],[543,704,-63],[455,700,-40],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[470,209,-131],[544,276,0],[375,279,22],[549,400,-47],[344,386,35],[503,480,-190],[361,494,-67],[517,519,0],[430,522,0],[540,703,-52],[450,702,-41],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[505,207,-120],[549,274,15],[380,276,12],[572,405,-44],[358,389,18],[480,442,-193],[368,498,-77],[513,528,7],[423,528,-7],[534,715,-30],[444,713,-34],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[529,210,-69],[553,274,55],[384,274,19],[628,369,-19],[361,386,17],[554,349,-171],[372,491,-52],[508,537,11],[420,534,-11],[526,711,-20],[436,715,-25],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[547,210,-59],[567,274,56],[390,272,16],[662,309,0],[354,377,22],[671,299,-138],[364,486,-11],[508,538,8],[419,536,-8],[522,709,-22],[432,715,-18],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[548,212,-66],[577,279,41],[393,279,5],[686,277,29],[351,380,17],[796,272,-72],[359,490,0],[508,549,5],[420,547,-5],[522,723,-4],[429,719,-6],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[551,211,-60],[579,277,44],[395,282,8],[680,273,40],[345,374,18],[777,284,-70],[364,484,-1],[510,544,4],[422,542,-4],[523,713,-15],[428,707,-12],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[546,207,-75],[566,262,45],[390,276,1],[653,300,40],[335,367,12],[665,361,-84],[375,468,-29],[512,522,7],[422,522,-7],[525,695,-52],[432,696,-42],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[514,205,-130],[563,269,15],[383,275,-17],[616,364,6],[340,373,-25],[573,441,-124],[391,467,-120],[520,512,6],[429,514,-6],[526,690,-62],[436,689,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[484,209,-106],[558,284,36],[387,285,22],[580,394,-19],[350,383,-30],[545,466,-181],[384,459,-183],[522,518,6],[432,517,-6],[532,695,-59],[441,693,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[471,212,-54],[551,278,78],[394,284,63],[581,392,-9],[368,386,-12],[551,363,-154],[355,388,-164],[522,520,12],[435,522,-12],[536,698,-48],[447,702,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[466,195,-73],[549,260,56],[396,271,42],[623,333,-45],[339,368,-57],[582,228,-147],[326,265,-179],[517,520,12],[432,519,-12],[538,705,-38],[452,709,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[465,183,-124],[557,253,-3],[393,262,-7],[676,258,-122],[280,300,-132],[591,187,-214],[339,221,-246],[518,522,6],[430,523,-6],[535,707,-25],[450,712,-44],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[472,182,-122],[567,254,3],[394,260,2],[674,259,-113],[276,283,-96],[619,170,-216],[316,214,-194],[526,521,5],[441,521,-5],[535,704,-29],[452,712,-42],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[476,188,-91],[563,260,36],[401,268,41],[651,293,-58],[294,309,-14],[612,175,-153],[325,196,-71],[531,521,4],[446,521,-4],[534,705,-41],[455,709,-50],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[473,187,-94],[567,259,28],[398,264,30],[666,278,-71],[291,303,-50],[606,165,-163],[337,201,-124],[531,522,5],[444,523,-5],[535,709,-39],[455,710,-51],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[469,186,-91],[569,254,22],[398,258,28],[682,267,-88],[289,282,-69],[602,213,-208],[324,265,-193],[530,518,5],[443,518,-5],[538,703,-40],[451,700,-53],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[464,193,-80],[563,254,39],[393,263,52],[652,310,-21],[326,322,23],[596,358,-153],[332,386,-104],[534,512,4],[447,515,-4],[540,700,-54],[454,694,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[454,204,-95],[562,268,25],[394,282,42],[596,383,14],[377,390,49],[588,487,-99],[357,486,-63],[533,522,2],[442,523,-2],[542,704,-63],[455,693,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[448,215,-116],[553,277,5],[391,286,16],[573,412,1],[396,410,17],[577,527,-105],[374,522,-91],[529,521,1],[440,522,-1],[539,699,-65],[455,691,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[444,223,-130],[547,275,-2],[388,290,13],[595,399,-9],[387,408,9],[570,509,-116],[371,513,-107],[525,525,1],[435,525,-1],[539,705,-64],[458,701,-63],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[440,241,-136],[544,289,-14],[388,305,24],[639,371,-26],[370,404,36],[562,468,-132],[363,503,-81],[525,539,-3],[439,540,3],[538,716,-54],[456,710,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[436,257,-149],[536,304,-33],[382,324,17],[652,360,-51],[355,409,42],[566,463,-158],[356,505,-67],[525,552,-7],[440,555,7],[543,722,-42],[452,725,-48],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[433,255,-143],[534,307,-30],[380,322,22],[650,363,-43],[354,408,52],[570,463,-144],[357,497,-46],[526,550,-9],[440,552,9],[541,716,-46],[448,722,-54],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[432,254,-135],[535,306,-21],[378,322,27],[649,363,-20],[352,408,68],[572,460,-105],[358,496,-13],[526,549,-10],[440,553,10],[540,718,-49],[447,721,-52],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[432,250,-133],[543,310,-24],[383,327,27],[652,373,-27],[353,418,49],[582,474,-114],[350,505,-54],[524,554,-10],[437,556,10],[538,722,-53],[444,724,-53],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[436,236,-120],[547,304,-21],[391,319,34],[630,396,-41],[361,414,4],[584,507,-140],[319,475,-153],[523,552,-9],[435,548,9],[537,722,-58],[442,720,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[441,212,-95],[548,278,4],[391,291,49],[590,404,-16],[354,399,-23],[582,526,-111],[297,368,-191],[527,533,-4],[438,531,4],[539,716,-63],[443,713,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[441,195,-79],[549,260,36],[381,272,50],[571,386,25],[294,351,-49],[568,512,-58],[318,267,-187],[531,521,4],[443,523,-4],[540,706,-55],[448,708,-59],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[447,192,-72],[546,256,61],[374,265,38],[578,375,47],[266,279,-76],[572,494,-40],[312,222,-213],[536,511,12],[446,515,-12],[542,701,-47],[451,701,-69],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[452,193,-71],[550,258,68],[378,265,30],[588,369,46],[278,251,-85],[580,484,-47],[301,197,-220],[536,510,17],[449,514,-17],[544,700,-43],[457,698,-74],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[456,191,-79],[549,255,63],[376,268,27],[589,372,45],[269,268,-73],[580,482,-43],[323,190,-175],[537,512,18],[450,517,-18],[545,703,-39],[461,702,-75],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[459,190,-79],[548,257,60],[373,265,29],[586,374,44],[269,269,-67],[578,485,-44],[319,195,-167],[535,509,16],[448,514,-16],[543,702,-38],[460,697,-71],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[456,190,-77],[549,260,53],[375,264,39],[587,372,33],[271,266,-54],[565,476,-54],[304,173,-158],[533,512,10],[445,518,-10],[543,701,-45],[457,701,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[452,184,-82],[545,246,42],[376,262,45],[613,333,7],[273,287,-49],[543,404,-77],[319,184,-151],[528,509,7],[439,515,-7],[542,698,-56],[454,699,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[449,178,-91],[540,234,23],[382,262,39],[644,281,-68],[290,330,-81],[526,315,-177],[324,231,-206],[529,506,6],[439,513,-6],[542,698,-56],[453,696,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[448,177,-79],[537,243,19],[384,265,49],[637,235,-116],[333,362,-70],[509,266,-261],[322,328,-227],[528,513,2],[439,521,-2],[541,694,-55],[452,700,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[448,191,-46],[530,251,46],[385,277,79],[583,244,-94],[364,381,26],[522,241,-277],[348,460,-92],[526,519,-3],[435,525,3],[541,700,-67],[447,700,-53],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[442,211,-27],[525,271,67],[384,292,91],[545,297,-73],[377,412,62],[536,252,-264],[393,520,-23],[523,525,-6],[434,531,6],[540,710,-86],[438,708,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[439,226,-27],[528,271,73],[383,301,90],[539,292,-55],[380,420,58],[527,259,-235],[402,526,-30],[526,531,-7],[439,537,7],[540,717,-94],[438,717,-66],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[437,227,-24],[526,270,74],[381,299,90],[536,294,-53],[376,417,58],[528,269,-238],[398,525,-34],[529,530,-6],[440,537,6],[538,712,-86],[443,719,-59],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[437,227,-18],[523,272,74],[382,299,95],[535,283,-57],[378,415,64],[520,253,-230],[395,525,-27],[526,532,-6],[437,538,6],[536,714,-82],[442,716,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[435,218,-27],[525,266,66],[383,295,92],[568,298,-59],[379,414,80],[520,194,-193],[390,523,-2],[523,532,-6],[433,537,5],[537,716,-81],[441,717,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[432,193,-41],[532,248,67],[381,279,88],[601,301,-48],[379,402,93],[556,172,-165],[388,512,17],[525,516,-2],[434,521,2],[538,709,-79],[446,706,-63],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[431,178,-50],[534,230,71],[377,267,80],[646,266,-36],[377,389,83],[568,177,-164],[384,497,1],[526,506,2],[433,511,-2],[538,699,-74],[452,701,-69],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[430,177,-54],[539,226,75],[375,273,68],[656,233,-24],[375,390,54],[592,163,-156],[380,498,-42],[526,502,5],[434,508,-5],[539,696,-71],[452,704,-72],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[427,179,-46],[540,236,84],[378,283,66],[650,245,-7],[372,400,47],[583,141,-121],[383,502,-50],[532,507,6],[441,515,-6],[544,704,-73],[455,711,-75],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[426,173,-40],[536,238,89],[373,284,62],[647,258,1],[370,405,48],[565,165,-108],[391,502,-37],[534,506,10],[444,513,-10],[547,703,-67],[458,706,-75],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[438,168,-33],[536,236,94],[372,280,61],[640,285,2],[360,398,35],[587,212,-130],[384,494,-58],[536,509,12],[443,515,-12],[550,705,-58],[460,705,-68],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[450,166,-37],[544,242,90],[371,275,56],[622,306,3],[343,385,5],[620,303,-162],[386,469,-116],[537,515,13],[443,521,-13],[549,707,-50],[458,705,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[471,169,-77],[557,262,68],[377,269,18],[598,373,32],[329,381,-59],[630,413,-120],[413,407,-191],[535,520,20],[440,522,-20],[551,707,-34],[459,705,-51],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[496,172,-115],[561,270,43],[389,256,-26],[584,396,53],[344,374,-127],[626,493,-53],[462,355,-246],[531,512,23],[435,519,-23],[547,698,-32],[455,697,-46],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[520,180,-125],[572,277,41],[412,252,-44],[573,406,56],[383,373,-142],[610,500,-34],[507,357,-235],[531,512,26],[436,514,-26],[542,695,-34],[454,694,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[550,195,-122],[584,285,59],[442,255,-53],[566,405,48],[434,383,-122],[592,467,-67],[554,430,-186],[524,523,33],[434,519,-33],[535,703,-24],[452,704,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[570,223,-132],[579,297,53],[461,274,-70],[587,409,-19],[475,405,-124],[592,418,-185],[569,505,-182],[511,524,36],[426,522,-36],[528,698,-23],[448,706,-72],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[586,241,-150],[582,306,30],[470,283,-89],[588,424,-76],[486,419,-145],[600,415,-267],[573,519,-203],[502,522,34],[419,521,-34],[527,699,-32],[442,707,-81],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[589,243,-164],[590,310,13],[474,283,-98],[591,437,-94],[485,425,-152],[599,427,-283],[572,522,-210],[501,521,32],[417,517,-32],[521,696,-33],[439,703,-80],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[586,239,-166],[589,309,13],[470,282,-94],[584,441,-83],[473,426,-148],[599,434,-269],[557,525,-211],[501,523,32],[418,518,-32],[526,698,-31],[444,708,-72],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[571,221,-155],[590,301,27],[450,281,-75],[586,417,-6],[437,414,-140],[600,481,-152],[498,480,-227],[514,526,33],[428,526,-33],[533,705,-21],[451,707,-53],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[540,190,-129],[587,286,43],[427,269,-36],[589,409,60],[397,400,-133],[591,509,-34],[417,370,-255],[534,525,30],[442,526,-30],[539,711,-21],[454,701,-51],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[511,177,-100],[577,266,60],[413,247,0],[591,382,84],[319,341,-113],[583,487,11],[378,249,-229],[540,516,27],[450,516,-27],[546,707,-21],[458,696,-62],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[491,178,-84],[566,258,74],[394,251,10],[596,360,91],[270,269,-103],[587,469,18],[351,226,-217],[544,510,26],[454,513,-26],[550,705,-25],[464,695,-70],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[476,179,-80],[556,257,75],[384,255,19],[609,347,88],[270,261,-89],[593,451,13],[315,215,-210],[540,509,24],[451,515,-24],[553,700,-38],[466,695,-77],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[474,176,-96],[558,252,56],[384,259,22],[620,334,81],[268,285,-69],[584,420,23],[334,201,-177],[534,506,17],[444,514,-17],[554,694,-48],[461,692,-72],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[477,177,-113],[567,253,36],[394,256,25],[628,335,56],[299,331,-61],[576,407,-11],[326,246,-197],[528,507,11],[435,511,-11],[549,692,-54],[451,694,-66],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[456,186,-99],[577,263,14],[403,263,37],[615,369,11],[343,359,-34],[562,466,-73],[282,352,-194],[527,520,7],[435,517,-7],[539,701,-57],[446,702,-68],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[425,196,-59],[574,273,2],[402,273,51],[581,405,-15],[349,370,-12],[557,526,-92],[317,419,-163],[528,530,3],[440,524,-3],[538,708,-61],[442,707,-71],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[395,201,-36],[560,262,4],[390,277,57],[593,387,-16],[323,373,-27],[570,509,-76],[362,371,-174],[535,526,3],[447,526,-3],[544,708,-63],[447,709,-75],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[370,210,-29],[541,252,9],[372,287,62],[612,349,-5],[299,364,-26],[591,468,-49],[300,318,-162],[548,519,1],[455,527,-1],[553,704,-66],[459,706,-73],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[355,220,-35],[526,252,12],[360,293,54],[632,309,10],[268,331,-2],[615,438,-35],[174,297,-112],[557,513,2],[464,524,-2],[565,703,-64],[469,698,-60],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[350,223,-52],[518,256,3],[350,296,48],[645,283,9],[248,324,19],[632,418,-41],[137,301,-87],[557,522,-2],[464,534,2],[568,710,-62],[476,704,-54],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[355,219,-57],[519,252,2],[362,295,60],[637,263,12],[280,340,30],[628,384,-34],[244,332,-93],[547,515,-7],[463,525,7],[569,699,-68],[476,700,-57],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[381,208,-54],[534,252,14],[373,286,65],[639,295,25],[316,363,49],[606,414,-33],[357,397,-51],[540,513,-4],[457,519,4],[560,699,-73],[470,702,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[423,199,-66],[555,270,24],[389,297,53],[614,371,15],[361,401,15],[574,479,-72],[397,450,-114],[537,525,2],[452,526,-2],[552,711,-77],[463,710,-64],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[456,202,-64],[567,281,37],[402,292,70],[587,400,-19],[385,399,21],[540,464,-146],[346,431,-142],[534,530,1],[450,529,-1],[545,709,-75],[454,707,-63],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[471,201,-63],[564,274,47],[404,279,73],[596,388,-50],[367,389,27],[565,316,-185],[309,320,-83],[533,529,3],[448,528,-3],[544,712,-64],[452,710,-59],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[474,191,-86],[561,266,30],[399,272,40],[640,322,-85],[310,337,-42],[603,206,-199],[343,231,-125],[532,521,3],[443,523,-3],[544,702,-53],[451,704,-49],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[474,188,-109],[564,256,4],[400,264,6],[684,252,-126],[283,270,-108],[605,186,-237],[328,230,-221],[528,520,3],[443,522,-3],[540,698,-40],[452,699,-42],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[473,189,-87],[573,254,18],[401,265,43],[680,262,-87],[293,283,-15],[619,164,-179],[299,186,-94],[532,522,-5],[445,525,5],[540,698,-50],[451,701,-38],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[469,191,-75],[560,257,38],[399,270,65],[654,291,-55],[301,313,26],[598,176,-141],[334,203,-28],[534,520,-5],[448,524,5],[541,700,-59],[452,699,-43],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[461,196,-74],[553,254,47],[394,268,67],[654,311,-46],[321,324,13],[581,258,-170],[328,303,-81],[535,511,-1],[449,516,1],[544,692,-63],[453,693,-53],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[454,207,-96],[558,257,25],[394,279,51],[612,352,-9],[354,367,47],[590,429,-139],[325,442,-59],[535,511,-2],[448,516,2],[543,695,-73],[454,694,-58],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[450,212,-128],[552,273,-15],[397,286,18],[579,405,-17],[401,411,35],[583,523,-120],[364,509,-62],[532,517,-6],[446,519,6],[542,698,-81],[454,698,-55],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[442,221,-137],[551,280,-29],[392,288,10],[569,416,-34],[405,418,20],[568,539,-131],[389,530,-79],[529,523,-9],[446,522,9],[539,699,-81],[455,700,-50],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[433,229,-130],[546,283,-25],[389,292,20],[572,416,-33],[400,420,23],[567,539,-132],[388,525,-86],[526,528,-9],[442,526,9],[536,707,-76],[454,708,-47],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[425,239,-116],[538,289,-14],[388,303,36],[594,410,-30],[390,419,21],[560,523,-128],[370,509,-117],[526,541,-8],[439,539,8],[546,715,-74],[452,717,-56],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[414,257,-114],[526,306,-22],[382,322,46],[619,396,-49],[366,419,24],[549,493,-145],[357,489,-132],[522,553,-12],[437,555,12],[554,718,-72],[450,725,-45],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[404,269,-135],[521,314,-45],[374,329,38],[624,393,-78],[352,422,25],[543,485,-177],[351,483,-126],[522,558,-18],[436,562,18],[552,721,-71],[444,732,-27],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[400,272,-149],[519,314,-53],[367,329,28],[621,393,-89],[347,420,13],[545,484,-194],[350,481,-141],[526,558,-18],[437,563,18],[556,720,-79],[443,734,-43],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[396,272,-149],[515,311,-52],[362,326,30],[615,394,-88],[344,419,12],[540,486,-195],[346,479,-146],[526,555,-18],[436,561,18],[557,723,-82],[441,733,-46],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[395,271,-141],[510,309,-48],[362,322,42],[614,389,-81],[343,413,29],[540,481,-182],[339,473,-124],[522,560,-21],[436,566,21],[552,732,-74],[441,740,-29],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[392,270,-138],[508,307,-49],[362,320,49],[612,388,-79],[344,408,46],[538,481,-173],[335,470,-100],[520,557,-24],[435,561,24],[550,730,-76],[439,736,-23],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[390,267,-133],[505,305,-49],[362,318,55],[609,385,-74],[343,403,68],[537,476,-159],[332,468,-64],[518,554,-25],[434,557,25],[550,725,-77],[440,733,-21],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]],[[386,267,-126],[503,303,-51],[360,316,63],[606,383,-73],[342,401,91],[535,473,-150],[330,467,-18],[517,555,-27],[433,558,27],[548,726,-76],[439,735,-16],[534,866,28],[466,858,25],[526,881,31],[472,872,28],[546,922,-64],[458,922,-71]]],[[[423,172,-106],[493,268,21],[318,281,3],[523,402,115],[319,414,-84],[506,475,51],[348,433,-214],[498,504,7],[398,524,-7],[592,640,-166],[394,713,-101],[587,788,-61],[390,865,-13],[572,803,-53],[408,889,-14],[615,870,-177],[356,931,-131]],[[432,172,-97],[507,267,28],[330,283,2],[537,409,118],[334,418,-101],[520,490,50],[410,439,-231],[511,519,5],[409,536,-5],[580,690,-120],[402,717,-68],[595,843,-26],[390,865,29],[583,861,-24],[406,883,31],[621,918,-149],[357,929,-85]],[[448,174,-83],[530,269,40],[354,286,6],[552,417,124],[356,424,-105],[526,504,54],[463,445,-232],[518,534,5],[415,543,-5],[557,709,-77],[402,718,-46],[585,865,9],[390,865,51],[575,886,10],[402,882,55],[619,932,-111],[368,931,-62]],[[471,179,-69],[553,270,59],[380,290,16],[565,420,135],[381,428,-98],[531,510,64],[488,453,-221],[522,540,7],[423,543,-8],[550,717,-50],[389,714,-49],[585,865,42],[352,864,38],[572,885,43],[352,880,42],[622,930,-72],[334,934,-78]],[[498,188,-64],[575,277,74],[406,299,16],[581,427,145],[405,435,-92],[540,517,64],[506,463,-204],[531,547,12],[436,548,-12],[556,723,-29],[381,710,-65],[585,865,74],[311,862,6],[570,885,76],[296,881,8],[619,931,-34],[242,935,-115]],[[523,199,-69],[592,284,80],[427,307,6],[594,433,151],[425,442,-90],[550,520,54],[519,471,-188],[542,550,19],[451,550,-19],[567,728,-13],[391,711,-77],[585,865,96],[311,859,-18],[567,885,99],[292,876,-16],[620,931,-7],[232,936,-142]],[[540,197,-77],[607,284,77],[443,307,-3],[608,433,151],[436,440,-86],[564,521,45],[520,473,-175],[555,550,23],[466,550,-23],[577,731,-7],[410,718,-81],[585,865,100],[332,859,-22],[566,885,103],[316,873,-20],[625,930,-2],[269,936,-146]],[[548,187,-77],[619,278,69],[452,300,-1],[621,427,146],[440,432,-72],[575,515,47],[506,474,-160],[567,545,22],[478,543,-22],[581,726,-20],[444,713,-76],[585,865,81],[384,854,-10],[567,885,84],[376,867,-7],[627,933,-23],[353,930,-132]],[[550,180,-71],[629,276,58],[459,293,11],[632,423,138],[440,422,-48],[588,510,59],[477,487,-141],[579,540,16],[490,537,-16],[584,724,-42],[484,714,-71],[585,865,55],[466,856,7],[569,883,58],[467,870,11],[622,934,-53],[449,926,-111]],[[548,184,-72],[633,282,44],[462,293,18],[640,426,127],[435,416,-27],[601,510,66],[434,514,-131],[593,540,10],[503,543,-10],[592,727,-55],[521,724,-66],[585,865,41],[523,864,23],[570,880,45],[528,879,27],[615,932,-65],[508,931,-90]],[[548,187,-88],[636,286,22],[461,298,9],[650,422,90],[430,420,-24],[622,512,57],[408,539,-142],[602,543,8],[511,546,-8],[600,730,-58],[534,725,-69],[585,865,37],[528,858,30],[570,879,41],[530,870,36],[613,934,-68],[512,927,-78]],[[547,186,-105],[641,286,3],[461,300,1],[660,412,25],[431,423,-31],[633,509,-23],[411,546,-160],[603,539,5],[510,538,-5],[600,725,-71],[530,708,-112],[585,865,22],[526,816,1],[570,882,25],[526,824,10],[610,935,-85],[508,891,-104]],[[544,191,-107],[643,294,-5],[463,302,10],[664,416,-49],[440,421,-29],[607,494,-164],[431,526,-167],[597,528,0],[505,519,0],[596,714,-100],[522,632,-192],[585,865,-7],[523,746,-74],[572,887,-5],[526,752,-63],[610,933,-118],[508,829,-179]],[[543,198,-90],[642,302,3],[461,302,34],[656,433,-83],[452,417,22],[556,470,-206],[461,490,-72],[595,522,-8],[501,506,8],[596,708,-128],[488,534,-245],[585,865,-32],[508,687,-140],[571,890,-32],[520,701,-131],[611,934,-148],[500,773,-250]],[[543,198,-67],[642,297,15],[463,293,63],[643,439,-82],[456,412,98],[523,446,-181],[481,477,81],[594,528,-15],[499,504,15],[595,715,-142],[439,511,-248],[585,865,-43],[473,678,-157],[571,889,-42],[493,695,-150],[612,935,-161],[451,766,-272]],[[542,188,-53],[644,288,22],[472,280,85],[639,435,-79],[456,409,148],[514,427,-164],[485,477,187],[588,533,-19],[494,507,19],[589,718,-146],[398,567,-229],[585,865,-39],[432,727,-136],[573,886,-37],[455,741,-130],[612,931,-157],[398,814,-255]],[[542,184,-54],[646,286,22],[477,275,93],[639,435,-84],[451,413,156],[510,420,-169],[471,491,201],[576,541,-17],[479,520,17],[586,723,-134],[388,651,-191],[585,865,-18],[405,803,-94],[572,884,-15],[426,816,-88],[615,931,-135],[377,887,-215]],[[540,182,-63],[642,290,15],[470,274,83],[633,438,-95],[442,418,149],[503,422,-185],[461,500,196],[568,547,-12],[469,530,12],[583,720,-102],[410,701,-132],[585,865,15],[409,862,-39],[570,885,19],[425,877,-35],[618,932,-101],[387,937,-162]],[[532,181,-70],[627,290,8],[452,275,70],[620,439,-103],[432,420,141],[492,426,-196],[459,505,193],[567,548,-10],[467,535,10],[581,718,-75],[433,716,-83],[585,865,37],[410,865,5],[569,885,40],[424,882,8],[619,933,-79],[382,929,-114]],[[512,181,-68],[604,287,7],[430,277,68],[605,439,-105],[420,423,141],[479,430,-197],[457,509,194],[565,546,-11],[466,539,11],[586,720,-70],[441,714,-57],[597,863,39],[410,865,34],[585,882,42],[424,884,36],[621,932,-77],[375,930,-79]],[[488,187,-61],[581,291,8],[407,281,75],[589,441,-103],[407,430,146],[465,435,-193],[452,519,197],[559,550,-14],[461,549,14],[598,725,-74],[435,721,-45],[629,863,34],[410,865,55],[629,879,38],[424,886,57],[648,931,-83],[375,931,-53]],[[469,196,-58],[562,300,8],[390,286,82],[575,446,-99],[393,437,151],[452,443,-184],[444,527,200],[549,554,-17],[452,557,17],[604,725,-76],[426,732,-38],[658,862,29],[410,865,70],[671,879,32],[425,885,72],[720,928,-92],[375,931,-36]],[[453,199,-56],[545,306,6],[377,290,88],[565,449,-93],[381,441,155],[443,452,-171],[431,531,203],[535,557,-19],[439,561,19],[599,727,-77],[417,735,-34],[662,865,24],[410,865,77],[677,883,26],[426,883,79],[731,930,-100],[373,932,-28]],[[439,192,-53],[530,302,4],[366,284,95],[558,442,-84],[367,437,159],[441,457,-158],[414,529,205],[516,553,-21],[422,558,21],[582,725,-78],[405,732,-32],[646,858,23],[410,865,75],[660,876,25],[428,885,77],[701,926,-102],[373,932,-30]],[[432,179,-50],[521,289,8],[358,273,100],[558,427,-71],[355,427,162],[450,455,-149],[399,520,206],[501,546,-22],[408,550,22],[552,721,-81],[398,728,-37],[600,848,28],[410,865,64],[607,863,31],[429,885,66],[626,920,-95],[373,932,-44]],[[428,170,-50],[517,280,14],[352,270,99],[563,414,-54],[346,420,161],[468,458,-149],[387,508,202],[489,540,-22],[395,539,22],[506,721,-94],[393,721,-47],[520,851,25],[410,865,51],[519,867,30],[426,883,53],[537,919,-92],[375,934,-59]],[[424,171,-53],[518,281,17],[348,275,92],[569,403,-39],[340,413,142],[494,471,-155],[367,498,149],[475,537,-21],[384,533,21],[462,721,-109],[385,720,-59],[460,858,21],[410,865,41],[460,874,28],[423,881,44],[478,922,-88],[380,936,-69]],[[423,174,-63],[520,286,16],[346,280,75],[570,394,-28],[335,409,104],[523,484,-158],[340,501,54],[468,538,-18],[376,535,18],[445,722,-119],[377,723,-71],[455,851,21],[410,865,23],[456,862,31],[425,880,27],[474,915,-80],[386,935,-88]],[[426,177,-84],[520,285,11],[341,280,46],[564,386,-18],[328,400,44],[540,486,-152],[322,495,-60],[471,531,-11],[378,532,11],[450,702,-139],[379,720,-93],[456,814,1],[410,865,-15],[455,820,11],[423,882,-14],[473,881,-98],[389,933,-134]],[[431,183,-102],[522,284,10],[341,286,19],[548,389,15],[317,397,-17],[528,478,-71],[342,476,-143],[480,507,-3],[387,516,3],[464,630,-189],[388,704,-118],[464,748,-68],[410,865,-59],[458,754,-58],[424,885,-60],[476,823,-170],[387,933,-184]],[[436,190,-98],[523,285,22],[344,292,9],[537,398,68],[321,410,-58],[508,467,56],[390,461,-183],[486,495,3],[395,509,-3],[491,528,-235],[393,700,-129],[484,691,-140],[410,865,-75],[472,704,-133],[427,886,-78],[496,766,-249],[380,933,-203]],[[440,186,-81],[523,280,40],[345,290,10],[534,403,118],[334,422,-79],[500,467,58],[433,452,-197],[490,497,7],[401,517,-7],[537,505,-236],[399,711,-125],[515,680,-148],[410,865,-62],[497,697,-141],[429,886,-64],[540,759,-259],[377,932,-187]],[[445,178,-68],[519,275,55],[345,285,11],[539,406,135],[343,422,-88],[512,477,59],[452,445,-199],[504,507,12],[410,527,-12],[581,577,-193],[405,717,-112],[553,728,-87],[410,865,-32],[532,742,-80],[426,885,-31],[590,813,-199],[378,930,-151]],[[453,176,-70],[518,274,57],[349,284,5],[547,413,136],[349,421,-98],[529,492,53],[457,439,-205],[521,522,12],[423,538,-13],[597,668,-129],[411,720,-87],[588,802,-13],[410,865,9],[569,816,-7],[425,885,11],[625,883,-126],[378,929,-106]],[[464,175,-82],[531,274,50],[361,284,-3],[559,418,132],[359,423,-108],[540,502,45],[464,438,-217],[532,532,11],[433,543,-11],[583,711,-76],[419,724,-60],[601,853,29],[410,865,41],[588,871,32],[425,883,45],[640,924,-87],[379,928,-72]],[[480,172,-83],[551,272,51],[382,286,-2],[572,420,132],[376,425,-111],[546,506,45],[479,441,-219],[538,536,11],[440,543,-11],[570,713,-45],[418,717,-47],[597,865,48],[401,865,45],[583,886,49],[412,883,48],[638,930,-68],[378,929,-70]],[[505,178,-76],[574,275,65],[406,293,1],[586,423,141],[399,432,-107],[552,510,48],[503,449,-204],[544,540,15],[449,544,-15],[574,716,-24],[406,714,-56],[597,865,70],[362,863,22],[579,886,71],[359,880,25],[638,930,-39],[340,930,-94]],[[532,192,-74],[595,284,77],[432,309,-7],[602,432,151],[424,444,-102],[562,520,41],[527,459,-175],[554,550,22],[464,553,-22],[582,726,-6],[398,719,-71],[597,865,99],[324,865,-2],[577,886,101],[309,881,1],[637,928,-2],[254,937,-120]],[[551,196,-84],[611,287,76],[450,315,-23],[616,435,153],[441,450,-100],[574,522,25],[540,465,-150],[566,552,28],[478,555,-28],[588,729,6],[414,720,-79],[597,865,118],[327,864,-12],[577,887,121],[310,878,-9],[640,929,23],[255,938,-132]],[[562,189,-91],[624,280,68],[462,308,-29],[629,428,150],[449,445,-94],[588,516,19],[538,466,-142],[579,546,30],[492,548,-30],[594,727,3],[444,718,-80],[597,865,110],[363,856,-8],[577,886,112],[351,869,-4],[645,930,12],[319,931,-127]],[[566,180,-85],[636,275,61],[471,298,-18],[641,424,145],[451,435,-77],[600,511,30],[518,467,-144],[592,541,27],[504,541,-27],[599,725,-17],[480,718,-76],[597,865,78],[431,853,8],[579,884,80],[425,866,13],[646,933,-25],[407,925,-108]],[[568,178,-78],[646,281,52],[478,294,-4],[653,425,138],[450,423,-56],[614,508,43],[479,481,-144],[605,538,23],[518,540,-23],[605,720,-32],[525,720,-71],[597,865,54],[517,857,25],[583,883,55],[516,872,30],[640,933,-53],[498,920,-85]],[[570,185,-84],[650,290,38],[482,297,-5],[662,424,109],[446,415,-43],[634,510,43],[438,506,-144],[616,541,22],[529,546,-22],[615,718,-36],[562,722,-71],[597,865,44],[559,856,38],[584,882,46],[553,871,45],[633,933,-60],[535,916,-62]],[[571,191,-103],[655,295,16],[481,303,-13],[671,415,50],[442,417,-40],[653,509,10],[421,529,-147],[618,540,19],[531,543,-19],[621,712,-48],[571,708,-95],[597,865,27],[551,822,26],[581,882,29],[544,830,35],[629,935,-77],[526,889,-67]],[[568,197,-117],[660,297,-4],[482,305,-9],[676,412,-32],[446,422,-35],[638,498,-142],[430,537,-142],[612,532,10],[526,526,-10],[614,707,-77],[555,644,-157],[597,865,-4],[535,756,-38],[581,886,-4],[533,762,-28],[629,934,-113],[515,833,-134]],[[564,204,-114],[661,304,-11],[480,306,11],[673,428,-88],[459,425,10],[586,474,-216],[461,510,-52],[608,526,-1],[518,510,1],[609,705,-110],[523,541,-222],[597,865,-28],[520,695,-115],[580,891,-29],[525,707,-107],[632,938,-143],[507,778,-220]],[[560,207,-96],[660,305,-4],[478,301,41],[657,442,-101],[468,421,83],[539,445,-208],[488,484,88],[606,531,-11],[512,509,11],[607,715,-134],[476,513,-246],[597,865,-37],[492,678,-150],[580,891,-36],[509,693,-144],[634,939,-155],[473,765,-262]],[[557,199,-79],[658,299,4],[483,289,69],[641,443,-99],[469,414,140],[516,421,-186],[500,480,188],[604,535,-18],[509,510,18],[604,719,-147],[421,549,-242],[597,865,-37],[451,713,-143],[581,887,-35],[476,730,-138],[634,936,-156],[414,799,-261]],[[551,194,-68],[656,295,10],[488,279,89],[633,439,-94],[465,416,155],[507,409,-172],[488,492,202],[595,545,-18],[496,522,18],[603,725,-144],[395,631,-216],[597,865,-22],[414,785,-111],[582,885,-18],[438,801,-106],[635,934,-140],[376,870,-234]],[[545,192,-61],[649,295,15],[484,277,93],[624,439,-89],[456,422,155],[498,407,-162],[474,506,197],[584,553,-13],[482,536,14],[600,726,-116],[407,696,-157],[597,865,9],[401,843,-55],[581,884,14],[421,858,-51],[638,932,-105],[376,923,-178]],[[534,189,-60],[630,294,14],[466,280,82],[610,443,-86],[443,425,148],[482,410,-152],[467,510,194],[576,551,-10],[475,540,10],[596,725,-88],[432,722,-93],[597,865,32],[412,865,3],[581,884,36],[427,884,6],[637,932,-82],[385,933,-115]],[[512,191,-68],[604,295,7],[439,282,72],[592,448,-87],[427,427,144],[465,417,-145],[462,511,196],[570,548,-13],[471,541,13],[596,726,-84],[442,719,-59],[614,863,31],[412,865,39],[605,881,35],[427,887,40],[637,934,-86],[378,932,-72]],[[486,203,-74],[579,301,1],[415,280,77],[578,453,-86],[411,428,149],[449,428,-139],[454,516,202],[558,551,-18],[462,546,18],[602,725,-88],[433,719,-51],[652,861,21],[412,865,51],[660,877,25],[428,888,53],[679,932,-101],[376,932,-56]],[[466,217,-74],[555,311,-2],[396,280,91],[568,456,-82],[395,433,158],[438,441,-132],[440,524,206],[542,555,-22],[448,554,22],[602,721,-89],[420,729,-54],[678,857,14],[412,865,51],[696,874,17],[429,887,53],[742,928,-113],[376,930,-54]],[[450,219,-73],[535,313,-5],[381,278,101],[563,451,-79],[379,433,164],[436,453,-130],[423,526,208],[524,555,-25],[432,556,25],[587,719,-89],[409,731,-58],[668,851,12],[412,865,45],[686,868,15],[430,885,47],[726,925,-115],[376,931,-60]],[[437,209,-74],[521,299,-4],[368,268,103],[565,432,-68],[364,422,165],[452,458,-129],[406,516,209],[505,544,-25],[414,545,25],[559,713,-90],[401,723,-59],[629,843,15],[412,865,36],[640,858,18],[431,884,38],[660,917,-109],[377,931,-71]],[[430,197,-77],[518,281,5],[356,260,97],[571,409,-45],[351,411,161],[477,460,-120],[393,501,206],[491,530,-22],[401,531,22],[521,707,-96],[396,717,-61],[557,838,16],[412,865,28],[559,854,20],[431,882,31],[577,909,-101],[380,930,-79]],[[423,195,-82],[519,278,13],[348,264,84],[577,393,-22],[341,411,153],[509,468,-110],[380,497,200],[479,529,-19],[388,527,19],[480,717,-107],[389,717,-66],[481,851,14],[412,865,24],[480,868,20],[426,882,27],[498,915,-92],[383,931,-82]],[[420,202,-95],[519,282,12],[343,275,61],[577,382,-10],[331,411,125],[540,474,-110],[359,498,147],[471,535,-16],[378,532,16],[451,722,-112],[381,721,-73],[458,851,24],[412,865,13],[460,864,33],[426,881,17],[477,912,-70],[384,932,-93]],[[421,207,-121],[517,282,7],[338,281,27],[567,375,-11],[321,407,66],[550,472,-120],[337,502,32],[473,530,-9],[377,534,9],[457,704,-111],[378,722,-89],[467,816,34],[412,865,-16],[465,824,46],[429,880,-15],[483,883,-54],[387,932,-130]],[[429,216,-143],[516,281,4],[335,287,-6],[549,374,-14],[311,404,-16],[537,468,-129],[341,493,-115],[479,509,0],[386,521,0],[474,636,-136],[386,707,-111],[477,750,-9],[412,865,-59],[470,757,1],[428,884,-61],[490,826,-102],[389,931,-183]],[[437,225,-146],[517,283,10],[339,298,-17],[530,386,16],[315,418,-73],[510,462,-61],[382,480,-195],[481,491,6],[394,510,-6],[491,515,-190],[394,698,-124],[495,687,-101],[412,865,-87],[485,702,-96],[430,888,-92],[514,765,-205],[382,930,-216]],[[439,226,-131],[513,279,30],[341,303,-11],[523,393,75],[330,432,-91],[497,455,37],[427,467,-203],[482,489,11],[398,515,-11],[533,478,-219],[398,701,-124],[522,666,-153],[412,865,-87],[504,687,-151],[430,888,-91],[555,743,-265],[380,928,-214]],[[438,222,-114],[506,271,50],[337,298,-4],[526,399,127],[341,434,-95],[502,466,44],[452,453,-198],[493,498,14],[404,525,-14],[576,535,-204],[404,713,-116],[556,702,-133],[412,865,-61],[532,720,-130],[429,886,-64],[597,784,-247],[380,930,-184]],[[439,216,-106],[502,269,56],[335,294,-3],[534,407,136],[344,432,-100],[519,483,44],[460,445,-198],[510,513,13],[415,536,-13],[597,631,-158],[410,718,-96],[588,780,-76],[412,865,-22],[567,795,-73],[428,886,-22],[625,860,-191],[381,929,-139]],[[446,214,-111],[509,271,48],[342,295,-10],[544,417,130],[350,435,-105],[531,502,38],[465,447,-202],[523,531,9],[426,549,-9],[586,699,-104],[418,724,-66],[596,840,-25],[412,865,15],[584,859,-24],[429,884,15],[628,913,-140],[381,929,-96]],[[459,214,-123],[525,271,40],[359,299,-20],[553,419,126],[364,439,-110],[535,506,28],[477,454,-199],[526,536,8],[431,549,-8],[564,712,-62],[422,720,-46],[586,864,8],[412,865,32],[576,886,7],[429,884,28],[622,930,-105],[381,929,-77]],[[477,217,-135],[547,273,43],[382,302,-33],[566,422,130],[381,444,-115],[539,511,14],[493,462,-190],[530,541,14],[436,549,-14],[563,717,-34],[412,719,-45],[586,865,43],[391,865,27],[573,887,42],[399,882,21],[628,930,-67],[379,932,-84]],[[499,228,-144],[566,279,53],[405,316,-49],[579,430,139],[398,455,-123],[545,521,-2],[507,471,-179],[537,551,23],[446,556,-23],[570,727,-8],[397,721,-57],[586,865,84],[347,863,10],[570,886,84],[341,879,7],[628,929,-20],[307,934,-105]],[[519,237,-149],[581,285,60],[426,329,-62],[591,436,146],[415,465,-128],[555,527,-14],[518,477,-170],[547,556,30],[460,561,-30],[578,732,10],[398,720,-71],[586,865,110],[328,862,-7],[568,887,111],[314,878,-6],[628,927,13],[255,934,-125]],[[534,238,-148],[594,284,60],[440,330,-63],[604,434,148],[427,465,-124],[568,524,-15],[524,479,-166],[560,553,33],[475,559,-33],[586,733,8],[423,722,-83],[586,865,106],[341,861,-20],[567,887,107],[325,874,-17],[630,929,11],[272,934,-138]],[[540,227,-137],[606,277,58],[451,319,-49],[617,426,146],[435,456,-107],[582,515,-1],[517,475,-162],[573,544,31],[489,548,-31],[590,730,-17],[457,721,-93],[586,865,72],[376,856,-26],[568,886,73],[364,867,-22],[632,931,-26],[334,932,-142]],[[544,218,-129],[618,274,50],[457,310,-31],[629,420,139],[440,444,-86],[593,505,17],[495,476,-157],[585,535,25],[499,538,-25],[592,725,-48],[493,718,-98],[586,865,35],[443,846,-20],[569,885,36],[438,857,-15],[628,934,-69],[420,922,-134]],[[548,221,-133],[628,282,34],[463,306,-22],[640,424,127],[438,431,-69],[605,506,26],[457,495,-158],[596,536,20],[509,540,-20],[598,723,-61],[527,724,-101],[586,865,22],[518,854,-11],[571,882,24],[517,868,-7],[622,933,-85],[499,921,-125]],[[549,226,-146],[634,290,13],[467,308,-24],[650,423,93],[432,424,-55],[624,510,23],[420,521,-163],[605,542,18],[518,546,-18],[609,722,-58],[553,721,-116],[586,865,23],[548,853,-12],[572,880,25],[542,866,-10],[620,934,-83],[525,918,-130]],[[547,226,-156],[638,293,-8],[465,313,-26],[663,411,25],[429,427,-41],[638,502,-14],[411,539,-163],[609,537,15],[523,538,-15],[611,714,-66],[557,691,-154],[586,865,6],[537,803,-38],[571,884,7],[531,809,-38],[620,936,-98],[513,876,-157]],[[541,228,-149],[641,297,-18],[464,317,-11],[673,410,-54],[435,431,-22],[614,485,-166],[426,540,-152],[604,523,6],[518,516,-5],[604,704,-94],[533,601,-204],[586,865,-26],[517,731,-98],[573,889,-27],[519,738,-97],[620,934,-133],[501,810,-210]],[[537,228,-121],[642,305,-7],[462,315,19],[667,430,-89],[448,429,27],[565,464,-211],[458,507,-55],[598,523,-5],[508,507,5],[602,707,-122],[490,495,-230],[586,865,-47],[497,672,-151],[571,890,-48],[512,690,-149],[622,934,-158],[484,752,-260]],[[537,221,-85],[642,303,11],[463,306,52],[651,441,-84],[455,422,95],[529,444,-181],[479,483,90],[595,531,-14],[502,507,14],[598,719,-137],[435,479,-226],[586,865,-53],[466,663,-159],[569,889,-53],[491,685,-158],[623,934,-166],[437,748,-271]],[[537,207,-64],[643,295,20],[472,293,79],[643,440,-77],[458,416,145],[514,430,-157],[489,479,189],[591,534,-19],[499,509,19],[595,719,-144],[390,546,-214],[586,865,-52],[432,714,-138],[571,886,-52],[457,732,-136],[622,932,-166],[392,801,-252]],[[534,200,-58],[642,291,21],[478,283,92],[640,438,-77],[454,416,156],[509,425,-153],[476,489,202],[579,540,-18],[484,519,18],[590,720,-139],[380,636,-191],[586,865,-40],[408,791,-102],[573,885,-38],[431,805,-98],[622,929,-155],[374,874,-218]],[[527,197,-62],[634,293,16],[469,282,88],[632,439,-83],[443,422,152],[499,426,-159],[463,500,198],[569,546,-14],[472,530,14],[583,720,-114],[404,694,-139],[586,865,-12],[405,843,-47],[573,885,-9],[425,858,-44],[626,930,-126],[380,918,-164]],[[514,195,-65],[613,294,11],[446,286,78],[616,440,-87],[429,427,146],[484,431,-162],[459,508,195],[565,548,-11],[467,538,11],[582,721,-87],[430,715,-82],[586,865,10],[415,865,9],[572,883,12],[433,885,11],[623,932,-107],[386,931,-105]],[[493,195,-66],[587,293,6],[421,282,77],[594,440,-88],[415,427,146],[465,436,-158],[454,511,197],[560,545,-13],[463,541,13],[589,718,-81],[436,714,-48],[610,865,5],[415,865,47],[603,882,7],[433,887,48],[627,934,-117],[379,929,-61]],[[471,203,-68],[562,301,-2],[398,281,81],[575,446,-91],[397,431,151],[445,447,-157],[444,520,201],[548,548,-18],[452,549,17],[596,717,-87],[426,723,-35],[646,865,-8],[415,865,72],[652,882,-7],[432,885,74],[675,936,-136],[376,930,-32]],[[454,208,-72],[537,315,-15],[380,286,83],[562,455,-98],[381,439,154],[434,469,-165],[428,531,206],[529,558,-22],[437,561,22],[595,723,-90],[412,733,-31],[659,865,-13],[415,865,83],[673,884,-13],[433,885,86],[712,933,-144],[376,931,-18]],[[443,206,-75],[520,318,-26],[369,285,83],[554,455,-100],[367,438,155],[438,496,-174],[412,530,209],[509,557,-25],[421,560,25],[575,726,-90],[400,733,-33],[638,864,-10],[415,865,74],[651,882,-10],[435,886,76],[678,934,-140],[378,934,-29]],[[434,196,-76],[516,308,-26],[359,277,81],[553,442,-84],[355,426,154],[460,514,-170],[397,515,208],[492,543,-24],[405,545,24],[537,716,-92],[394,722,-44],[581,851,-3],[415,865,50],[585,867,-1],[435,884,51],[603,921,-126],[378,933,-56]],[[427,188,-73],[518,299,-12],[350,277,76],[560,424,-53],[342,422,150],[496,521,-151],[380,507,205],[479,539,-21],[389,537,21],[491,716,-101],[390,719,-56],[505,852,6],[415,865,32],[506,867,11],[431,882,34],[524,917,-105],[384,931,-74]],[[424,189,-80],[519,300,-4],[346,286,63],[567,411,-30],[335,427,141],[531,518,-138],[370,508,199],[470,543,-19],[379,538,19],[455,725,-116],[383,722,-67],[461,855,18],[415,865,28],[467,868,27],[427,881,31],[485,917,-80],[389,930,-77]],[[425,194,-102],[518,302,-8],[342,292,35],[566,404,-24],[330,424,106],[550,510,-142],[359,507,138],[469,540,-14],[377,539,14],[449,719,-131],[377,724,-83],[464,836,20],[415,865,12],[465,845,33],[430,880,15],[483,902,-71],[390,932,-97]],[[431,201,-125],[518,301,-10],[338,297,4],[555,401,-27],[322,417,33],[549,501,-156],[363,499,3],[477,527,-6],[385,533,6],[467,670,-154],[383,717,-102],[471,780,-17],[415,865,-23],[468,787,-4],[431,883,-23],[486,853,-110],[390,932,-142]],[[439,214,-131],[517,305,-1],[341,308,-14],[540,410,-31],[319,427,-56],[536,494,-171],[389,486,-153],[482,510,2],[393,525,-2],[484,569,-186],[393,707,-112],[484,711,-91],[415,865,-52],[476,722,-84],[431,886,-54],[497,785,-194],[383,930,-176]],[[442,220,-119],[516,306,14],[345,317,-16],[528,420,-2],[329,446,-104],[513,477,-98],[423,476,-223],[482,505,7],[397,527,-7],[514,486,-206],[397,708,-110],[509,664,-147],[415,865,-56],[492,688,-146],[432,887,-59],[532,734,-258],[379,925,-180]],[[443,213,-102],[514,298,30],[343,312,-10],[526,416,64],[340,447,-109],[503,470,37],[445,467,-222],[489,504,11],[405,530,-11],[552,495,-204],[404,715,-104],[538,675,-145],[415,865,-42],[516,699,-145],[433,885,-44],[574,749,-259],[379,924,-163]],[[446,202,-86],[510,290,43],[341,303,-3],[535,415,121],[346,439,-106],[515,479,44],[456,459,-213],[506,510,12],[416,535,-12],[589,575,-179],[410,720,-94],[573,732,-99],[415,865,-15],[550,750,-97],[432,885,-15],[611,813,-213],[381,927,-130]],[[448,196,-78],[508,285,48],[343,297,1],[543,421,130],[351,434,-104],[532,497,49],[465,452,-209],[524,527,10],[428,546,-10],[602,672,-133],[419,724,-69],[600,811,-44],[415,865,28],[582,827,-41],[431,885,29],[633,888,-160],[382,926,-82]],[[454,196,-82],[516,284,41],[354,296,0],[552,426,125],[361,435,-104],[542,508,48],[478,451,-212],[533,538,6],[439,554,-6],[586,713,-91],[427,726,-41],[598,862,-10],[415,865,61],[588,882,-10],[431,884,64],[626,933,-128],[378,928,-44]],[[466,193,-83],[537,282,38],[375,300,1],[566,426,123],[381,437,-106],[548,510,48],[495,455,-218],[539,539,4],[445,552,-4],[573,716,-72],[426,721,-33],[597,865,2],[415,865,63],[587,887,1],[431,884,67],[630,931,-115],[379,928,-43]],[[484,196,-84],[563,284,45],[401,307,-1],[581,429,127],[408,441,-112],[554,514,47],[513,462,-225],[545,543,7],[452,549,-7],[577,714,-71],[411,712,-49],[597,865,5],[391,862,36],[583,885,4],[400,878,39],[633,929,-109],[377,930,-75]],[[505,210,-95],[584,290,52],[429,320,-13],[593,435,134],[435,452,-121],[556,520,34],[528,470,-228],[547,549,13],[458,552,-13],[583,714,-75],[396,710,-75],[597,865,7],[354,857,-3],[580,885,7],[354,872,0],[635,930,-104],[336,929,-120]],[[525,223,-111],[604,299,51],[451,330,-27],[605,441,136],[449,461,-122],[560,522,21],[533,479,-223],[552,552,18],[464,551,-18],[589,710,-74],[398,716,-97],[597,865,12],[346,860,-34],[581,886,13],[340,876,-33],[633,931,-97],[309,929,-155]],[[539,222,-123],[621,300,38],[464,328,-33],[622,440,130],[454,458,-113],[577,518,15],[522,486,-216],[569,548,18],[480,545,-18],[600,711,-72],[428,711,-103],[597,865,11],[370,861,-44],[581,886,11],[365,878,-43],[633,931,-99],[345,928,-166]],[[547,211,-133],[634,294,13],[473,318,-35],[637,433,114],[457,448,-97],[594,511,13],[497,491,-205],[585,541,13],[498,536,-13],[604,711,-76],[469,705,-95],[597,865,0],[422,854,-33],[582,887,-1],[421,870,-31],[631,933,-112],[403,924,-150]],[[553,204,-146],[645,294,-14],[479,311,-37],[652,431,98],[459,440,-76],[611,507,11],[476,499,-180],[603,537,8],[516,534,-8],[609,706,-80],[515,706,-87],[597,865,-2],[504,851,-15],[582,886,-2],[507,869,-13],[630,936,-114],[489,919,-125]],[[558,209,-157],[651,302,-30],[481,314,-41],[659,438,88],[459,438,-59],[620,514,7],[467,514,-171],[612,544,7],[524,542,-7],[614,707,-77],[549,714,-85],[597,865,7],[560,861,6],[586,886,8],[558,881,8],[630,934,-102],[540,922,-99]],[[562,213,-161],[655,309,-37],[483,319,-47],[666,440,55],[459,441,-54],[630,520,1],[462,532,-147],[616,547,8],[529,544,-8],[620,707,-76],[562,716,-88],[597,865,6],[565,851,29],[586,884,7],[563,873,26],[628,935,-100],[545,915,-77]],[[563,212,-154],[660,312,-34],[485,319,-44],[673,439,1],[460,443,-56],[636,523,-23],[461,546,-156],[613,545,7],[527,540,-7],[619,703,-85],[557,703,-112],[597,865,-8],[550,810,24],[582,886,-8],[549,824,15],[627,937,-114],[531,875,-88]],[[564,212,-137],[662,313,-21],[484,317,-26],[676,440,-56],[466,447,-45],[634,515,-153],[468,536,-151],[605,543,3],[518,530,-2],[613,706,-98],[538,626,-167],[597,865,-19],[536,761,-41],[580,889,-19],[536,773,-51],[629,938,-127],[518,827,-155]],[[565,213,-120],[663,312,-11],[484,313,3],[670,443,-85],[469,443,9],[606,476,-200],[479,499,-56],[601,542,-5],[512,518,5],[610,712,-113],[494,514,-219],[597,865,-21],[505,696,-113],[580,888,-20],[513,720,-115],[631,937,-134],[495,768,-225]],[[565,209,-110],[659,308,-9],[482,304,28],[658,444,-92],[465,429,78],[563,435,-192],[482,483,82],[594,539,-11],[501,513,12],[604,712,-120],[451,521,-222],[597,865,-21],[469,683,-118],[581,887,-19],[484,703,-113],[630,935,-136],[449,752,-227]],[[562,202,-99],[654,303,-6],[483,294,45],[648,440,-88],[458,423,125],[531,419,-174],[477,490,182],[583,545,-13],[487,520,14],[601,709,-118],[422,613,-180],[597,865,-15],[436,739,-71],[581,886,-12],[452,754,-64],[631,938,-130],[399,806,-182]],[[556,197,-87],[648,302,4],[480,287,53],[639,433,-76],[451,425,133],[513,415,-155],[469,503,194],[575,552,-11],[477,533,11],[600,715,-111],[403,676,-132],[597,865,-2],[409,816,-29],[578,885,1],[423,827,-23],[631,938,-117],[374,894,-146]],[[545,191,-81],[631,298,11],[466,285,49],[623,422,-70],[441,426,129],[503,414,-151],[462,506,190],[570,549,-6],[470,536,6],[601,713,-98],[413,700,-96],[597,865,11],[410,862,-8],[578,886,14],[423,877,-4],[634,935,-104],[386,939,-128]],[[522,185,-92],[608,291,6],[441,282,35],[606,417,-81],[426,425,121],[495,421,-168],[458,507,188],[568,543,-4],[467,536,4],[601,707,-85],[439,708,-70],[597,865,19],[411,865,12],[582,885,22],[421,881,15],[630,934,-99],[384,932,-107]],[[494,183,-118],[583,287,-11],[411,280,21],[589,421,-103],[407,423,115],[486,433,-201],[451,505,191],[561,537,-7],[459,535,7],[603,705,-84],[442,712,-55],[627,857,18],[411,865,36],[622,873,22],[420,881,39],[641,923,-107],[383,931,-83]],[[468,192,-137],[557,295,-27],[386,283,17],[568,431,-121],[387,427,116],[475,446,-229],[434,510,196],[542,538,-13],[442,540,13],[606,700,-91],[427,713,-51],[660,856,9],[411,865,52],[669,872,13],[421,883,56],[696,923,-125],[383,932,-67]],[[448,203,-141],[535,308,-35],[366,290,23],[554,443,-121],[365,433,122],[471,467,-233],[411,515,201],[521,542,-18],[419,545,18],[597,702,-99],[408,715,-53],[668,855,-1],[411,865,58],[685,870,2],[425,884,62],[728,925,-140],[381,937,-59]],[[434,202,-133],[519,307,-31],[352,289,30],[549,438,-102],[350,431,125],[476,485,-213],[394,512,202],[501,540,-19],[402,542,19],[572,707,-102],[396,719,-60],[649,850,-5],[411,865,50],[663,865,-2],[428,882,54],[691,922,-142],[380,935,-65]],[[426,190,-129],[512,296,-27],[344,279,25],[549,422,-77],[338,418,122],[490,494,-184],[378,496,199],[484,528,-16],[386,526,16],[536,695,-97],[387,712,-71],[595,836,2],[411,865,31],[601,853,5],[426,883,35],[619,912,-129],[382,935,-86]],[[420,180,-133],[510,286,-28],[340,274,8],[551,409,-55],[331,411,111],[511,502,-155],[368,487,196],[475,523,-12],[377,517,12],[497,688,-90],[386,706,-78],[520,836,18],[411,865,20],[521,852,23],[424,884,22],[538,910,-104],[387,937,-101]],[[415,179,-140],[508,284,-31],[336,281,-10],[552,404,-43],[326,416,100],[527,512,-151],[362,491,189],[468,527,-10],[371,520,10],[465,696,-93],[380,706,-79],[463,850,29],[411,865,20],[462,865,36],[421,883,24],[481,915,-82],[389,939,-99]],[[413,181,-147],[507,284,-35],[334,288,-20],[550,400,-41],[321,421,66],[533,515,-130],[344,501,120],[465,531,-10],[369,525,10],[453,697,-119],[369,710,-85],[452,844,18],[411,865,17],[454,857,28],[423,881,22],[472,907,-85],[390,937,-98]],[[413,185,-154],[507,284,-35],[331,289,-24],[545,396,-43],[316,417,12],[531,503,-135],[326,498,0],[468,519,-10],[370,518,10],[455,674,-171],[368,708,-96],[461,804,-30],[411,865,-3],[459,811,-18],[425,881,0],[477,873,-129],[390,931,-119]],[[419,190,-144],[507,283,-22],[333,291,-16],[537,395,-41],[312,414,-41],[522,487,-138],[331,480,-118],[473,505,-8],[376,509,8],[454,638,-223],[384,701,-104],[464,756,-104],[411,865,-33],[461,762,-94],[426,885,-33],[478,823,-205],[387,927,-151]],[[422,199,-110],[504,285,8],[336,299,11],[524,404,-3],[316,419,-52],[497,475,-68],[354,467,-163],[480,505,-5],[383,515,5],[462,573,-245],[395,700,-103],[479,718,-163],[411,865,-49],[482,731,-160],[425,886,-51],[500,780,-271],[384,926,-168]],[[420,201,-75],[499,283,37],[337,303,40],[519,409,64],[322,421,-36],[492,468,57],[377,467,-164],[486,503,-3],[393,519,3],[480,544,-236],[396,697,-101],[509,693,-172],[411,865,-49],[503,698,-171],[426,884,-50],[523,754,-283],[384,924,-165]],[[415,198,-54],[491,280,58],[331,302,53],[518,408,122],[329,420,-32],[498,472,101],[395,463,-166],[490,504,0],[399,522,0],[529,587,-217],[398,698,-106],[538,706,-134],[411,865,-37],[534,713,-130],[427,882,-36],[568,774,-244],[382,926,-150]]],[[[527,191,-34],[645,253,60],[492,264,97],[732,272,22],[402,294,100],[712,193,12],[400,226,75],[596,506,-10],[509,507,10],[579,690,-74],[512,685,-50],[587,851,-31],[538,841,-5],[579,872,-34],[546,861,-7],[593,903,-128],[506,898,-98]],[[521,181,-20],[641,251,55],[489,265,109],[726,259,-26],[387,278,77],[685,153,-63],[403,169,37],[592,507,-13],[504,509,13],[577,691,-69],[507,690,-40],[581,846,-22],[535,839,4],[574,867,-23],[541,860,2],[588,898,-117],[501,895,-88]],[[517,177,-34],[633,245,48],[482,261,96],[713,267,-45],[376,285,46],[667,161,-103],[384,176,-23],[588,501,-12],[500,503,12],[573,683,-69],[501,684,-41],[574,843,-20],[530,836,4],[568,864,-22],[537,857,2],[582,896,-116],[493,893,-90]],[[506,185,-67],[622,249,40],[466,257,68],[686,321,-50],[379,327,10],[648,270,-156],[362,270,-122],[582,492,-8],[494,494,8],[567,670,-75],[493,679,-52],[565,833,-17],[523,835,-1],[560,860,-20],[532,859,-3],[574,887,-115],[486,888,-100]],[[491,188,-103],[612,268,11],[451,274,26],[643,369,-23],[416,367,9],[624,438,-139],[372,428,-122],[576,493,-2],[488,494,2],[563,665,-74],[489,674,-63],[559,825,-22],[512,832,-15],[552,850,-25],[523,854,-17],[566,882,-123],[474,884,-118]],[[478,193,-128],[601,276,-21],[443,278,-9],[622,385,-23],[428,386,-2],[607,482,-122],[394,483,-101],[567,492,0],[477,490,0],[556,663,-70],[484,659,-70],[549,829,-38],[498,828,-35],[539,851,-43],[507,847,-38],[553,881,-140],[468,881,-137]],[[471,199,-139],[594,279,-32],[431,283,-20],[613,390,-36],[417,389,-16],[600,487,-129],[392,487,-112],[565,494,0],[474,493,0],[553,660,-73],[473,658,-79],[544,828,-51],[489,827,-52],[536,853,-58],[498,847,-57],[550,877,-150],[455,881,-154]],[[462,211,-159],[586,283,-40],[425,287,-18],[616,385,-46],[402,383,-11],[606,478,-128],[372,477,-111],[562,497,-1],[469,498,1],[554,652,-115],[448,657,-118],[537,811,-81],[471,822,-87],[526,840,-88],[487,849,-94],[569,862,-179],[416,871,-191]],[[452,239,-173],[583,300,-33],[422,301,-10],[654,361,-6],[366,367,19],[622,439,-52],[360,444,-57],[563,515,-3],[465,519,3],[573,665,-172],[403,671,-162],[544,809,-98],[464,821,-102],[525,836,-100],[487,846,-106],[577,859,-190],[396,871,-198]],[[450,258,-195],[579,307,-44],[417,314,-27],[683,329,26],[329,348,34],[636,409,26],[356,426,5],[559,524,-5],[461,525,5],[578,670,-165],[393,680,-161],[552,811,-65],[460,824,-78],[528,836,-64],[485,845,-78],[572,860,-148],[393,874,-164]],[[453,239,-186],[577,293,-50],[413,299,-29],[671,339,9],[347,356,34],[624,421,-8],[364,437,3],[554,514,-6],[458,517,6],[566,671,-98],[406,675,-125],[552,809,-11],[458,819,-56],[534,835,-12],[481,840,-56],[580,858,-96],[393,870,-143]],[[449,211,-200],[580,284,-79],[411,286,-51],[620,383,-58],[388,379,-8],[599,483,-122],[368,473,-66],[553,498,-5],[461,496,5],[542,658,-72],[425,656,-92],[540,812,6],[453,811,-25],[526,835,4],[470,831,-26],[555,864,-88],[400,866,-115]],[[454,208,-206],[578,285,-82],[418,283,-58],[593,396,-103],[406,393,-39],[571,494,-211],[372,498,-122],[549,487,-3],[462,478,3],[529,654,-87],[422,639,-102],[530,803,-4],[452,761,13],[519,821,-3],[462,773,21],[534,862,-99],[415,820,-66]],[[462,205,-191],[583,280,-62],[424,279,-33],[592,392,-152],[405,384,-7],[543,399,-307],[380,475,-81],[545,483,-2],[458,467,2],[535,656,-90],[417,597,-179],[529,803,5],[462,660,19],[516,827,8],[473,660,32],[539,859,-85],[438,724,-45]],[[468,184,-138],[582,256,-18],[427,262,8],[588,375,-153],[400,363,31],[544,277,-305],[380,449,-32],[541,472,-1],[453,453,1],[531,650,-97],[411,537,-249],[526,811,-23],[460,632,-58],[512,833,-21],[469,633,-42],[538,861,-110],[454,701,-116]],[[483,173,-68],[585,244,39],[433,250,56],[593,350,-96],[402,347,67],[558,229,-218],[383,430,2],[537,467,0],[447,448,0],[519,642,-100],[407,519,-283],[510,812,-67],[437,689,-201],[492,834,-70],[447,699,-194],[525,857,-158],[432,751,-280]],[[491,180,-40],[588,251,66],[432,257,68],[589,348,-60],[400,360,75],[565,225,-168],[384,443,16],[536,470,8],[442,454,-8],[517,628,-86],[407,559,-289],[497,808,-82],[406,749,-295],[475,837,-89],[405,777,-308],[517,854,-177],[391,791,-409]],[[489,182,-52],[587,259,67],[431,262,53],[596,359,-54],[391,368,51],[569,235,-163],[374,461,-14],[535,479,16],[440,466,-16],[518,631,-68],[413,600,-237],[495,809,-63],[403,772,-245],[476,839,-70],[396,805,-261],[518,854,-158],[382,817,-364]],[[470,180,-112],[581,255,26],[419,257,19],[598,365,-79],[374,356,22],[561,253,-223],[364,451,-53],[534,477,13],[441,466,-13],[516,647,-55],[422,630,-147],[503,811,-20],[428,802,-122],[491,830,-23],[429,824,-127],[516,860,-117],[410,852,-229]],[[454,176,-157],[573,252,-15],[403,257,-13],[593,362,-80],[365,357,-3],[557,364,-248],[351,460,-94],[533,478,13],[437,472,-13],[515,652,-40],[429,644,-115],[504,812,15],[435,819,-88],[491,829,13],[436,841,-92],[522,860,-82],[418,877,-197]],[[447,187,-153],[569,269,-18],[396,270,-35],[580,388,-36],[365,382,-35],[568,489,-160],[343,499,-131],[532,494,21],[436,491,-21],[519,664,-31],[429,668,-116],[493,816,21],[430,831,-89],[476,839,18],[425,856,-95],[531,865,-66],[411,887,-197]],[[437,195,-153],[559,270,-16],[387,278,-47],[578,390,-13],[361,399,-57],[564,499,-112],[340,516,-150],[528,501,24],[432,498,-24],[519,670,-35],[427,673,-113],[496,816,19],[429,835,-79],[478,842,16],[426,860,-83],[535,867,-64],[412,886,-184]],[[418,200,-178],[552,259,-21],[374,284,-57],[578,365,-1],[347,400,-85],[560,462,-84],[326,491,-193],[525,493,19],[429,494,-19],[534,652,-55],[418,664,-125],[514,792,55],[423,828,-74],[496,810,60],[423,844,-74],[537,859,-25],[409,896,-184]],[[394,232,-240],[539,263,-43],[361,304,-98],[582,341,27],[314,420,-185],[572,426,4],[295,421,-302],[526,495,17],[423,502,-17],[578,653,-50],[396,673,-164],[558,737,167],[403,836,-104],[539,741,187],[409,850,-103],[573,810,109],[389,913,-219]],[[377,280,-295],[528,285,-71],[351,333,-142],[590,332,42],[295,467,-259],[587,420,79],[272,356,-351],[527,510,19],[422,519,-19],[604,670,-27],[390,682,-211],[570,656,258],[386,854,-179],[556,640,289],[385,866,-180],[577,715,229],[371,917,-297]],[[376,294,-305],[528,304,-72],[354,343,-145],[593,356,43],[300,477,-260],[598,433,79],[275,365,-364],[523,528,22],[419,536,-22],[603,679,-15],[407,691,-207],[560,648,281],[397,854,-178],[547,627,320],[392,872,-178],[561,699,264],[378,915,-296]],[[390,275,-300],[540,300,-70],[356,336,-135],[597,365,10],[302,461,-217],[589,445,-11],[293,434,-352],[528,525,19],[426,533,-19],[590,677,-18],[414,697,-164],[557,687,264],[412,855,-114],[543,679,298],[408,869,-113],[560,758,229],[394,920,-233]],[[409,251,-294],[548,292,-91],[362,322,-122],[587,377,-52],[333,426,-126],[568,467,-124],[327,514,-234],[532,514,11],[433,516,-11],[550,678,-51],[414,675,-177],[543,781,154],[407,852,-128],[526,787,171],[406,866,-128],[548,856,79],[392,922,-248]],[[426,240,-260],[556,306,-102],[383,319,-101],[577,410,-88],[358,423,-75],[558,507,-167],[346,532,-147],[535,507,5],[437,500,-5],[519,673,-92],[412,644,-195],[520,828,27],[407,800,-111],[508,845,33],[408,810,-106],[524,882,-68],[383,872,-220]],[[446,221,-194],[568,310,-70],[401,307,-60],[586,417,-69],[362,403,-36],[561,515,-153],[359,500,-105],[534,508,3],[439,496,-3],[520,670,-93],[413,619,-194],[520,820,4],[421,734,-61],[507,844,6],[428,738,-48],[524,876,-90],[394,807,-148]],[[459,194,-139],[581,276,-20],[410,275,-11],[635,358,4],[357,344,20],[599,446,-62],[354,439,-38],[540,491,1],[443,485,-1],[520,663,-87],[426,636,-122],[523,822,-11],[445,741,14],[512,849,-11],[454,746,27],[526,884,-107],[423,813,-64]],[[470,186,-99],[584,241,28],[422,242,41],[665,288,13],[338,287,22],[617,330,-38],[331,329,-64],[541,487,0],[448,485,0],[519,670,-83],[435,661,-67],[525,834,-12],[461,801,38],[517,854,-12],[472,813,45],[531,890,-111],[435,869,-47]],[[470,185,-72],[590,245,32],[430,249,66],[666,277,-60],[321,288,-16],[620,182,-112],[321,194,-125],[541,498,-4],[451,498,4],[523,679,-62],[444,678,-45],[531,833,7],[469,830,29],[524,854,9],[478,848,31],[538,890,-88],[440,888,-62]],[[470,189,-56],[592,254,29],[430,261,66],[669,284,-74],[319,292,-15],[621,170,-130],[334,181,-90],[541,506,-8],[452,506,8],[530,687,-47],[457,682,-35],[534,838,5],[473,834,17],[523,860,4],[479,855,17],[537,893,-87],[441,892,-74]],[[467,200,-73],[589,263,24],[429,265,56],[660,318,-77],[329,320,-23],[609,224,-170],[328,229,-125],[543,510,-6],[456,510,6],[529,693,-54],[457,685,-42],[537,842,5],[477,838,12],[527,863,3],[485,858,11],[541,897,-89],[442,895,-82]],[[466,210,-96],[587,277,15],[422,281,41],[632,363,-41],[367,362,-5],[593,394,-167],[335,393,-143],[546,511,-3],[457,512,3],[529,693,-64],[458,686,-58],[537,840,-4],[478,844,-6],[530,865,-6],[487,861,-7],[544,897,-104],[442,897,-107]],[[459,219,-115],[582,305,-14],[421,304,5],[596,416,-24],[396,410,1],[572,517,-127],[367,511,-111],[541,523,-1],[452,519,1],[530,696,-62],[458,684,-60],[536,843,-13],[477,844,-13],[528,863,-16],[485,859,-14],[542,899,-113],[444,898,-112]],[[460,229,-123],[579,315,-25],[417,313,-14],[590,429,-26],[398,424,-12],[571,532,-116],[378,530,-102],[541,532,0],[453,528,0],[531,701,-61],[455,687,-63],[534,848,-17],[473,844,-18],[524,866,-19],[481,859,-19],[538,902,-112],[444,898,-115]],[[455,236,-146],[571,321,-49],[407,322,-30],[592,429,-53],[386,424,-18],[575,528,-138],[362,523,-102],[543,529,-1],[455,528,1],[529,684,-74],[446,680,-89],[528,834,-36],[461,841,-54],[516,861,-41],[474,863,-57],[545,889,-132],[419,894,-155]],[[446,261,-158],[566,334,-48],[404,333,-23],[627,407,-36],[351,411,-5],[585,490,-99],[351,491,-79],[541,540,-3],[448,544,3],[545,689,-129],[407,693,-145],[527,826,-70],[445,840,-96],[512,858,-75],[466,865,-101],[564,877,-163],[379,892,-196]],[[437,295,-169],[562,346,-43],[403,351,-24],[665,376,11],[313,395,8],[609,459,-4],[345,467,-41],[540,554,-4],[445,557,4],[560,699,-166],[376,706,-169],[541,822,-65],[440,847,-92],[520,845,-64],[464,868,-96],[547,880,-149],[373,898,-183]],[[433,298,-176],[559,345,-57],[403,352,-33],[662,375,9],[312,399,17],[609,459,9],[348,473,-15],[532,552,-6],[441,551,6],[554,696,-122],[385,706,-136],[544,826,-30],[440,851,-66],[524,849,-28],[460,868,-71],[543,880,-110],[370,900,-154]],[[433,281,-175],[560,335,-71],[402,335,-34],[636,400,-27],[345,403,24],[587,486,-49],[355,488,-10],[531,542,-8],[442,539,8],[532,694,-72],[403,694,-101],[531,837,-19],[430,844,-55],[511,861,-21],[448,865,-64],[544,887,-104],[372,896,-140]],[[435,269,-188],[561,342,-88],[401,333,-50],[587,445,-77],[382,426,-9],[568,544,-138],[352,519,-67],[529,529,-6],[443,522,6],[513,689,-78],[413,680,-88],[516,839,-25],[431,812,-10],[503,862,-28],[442,826,-21],[523,890,-116],[389,870,-98]],[[451,280,-179],[565,354,-74],[414,334,-38],[563,462,-110],[391,432,-12],[533,537,-216],[356,532,-88],[526,536,-3],[443,522,3],[515,697,-79],[412,645,-132],[517,832,4],[439,719,15],[505,855,5],[446,725,18],[527,889,-82],[406,785,-65]],[[461,268,-184],[563,353,-66],[419,324,-21],[560,471,-164],[400,416,27],[503,443,-309],[380,505,-23],[531,529,-5],[451,513,5],[524,695,-87],[397,607,-195],[523,832,9],[450,665,-8],[509,848,12],[462,663,10],[523,887,-81],[427,733,-76]],[[465,256,-182],[557,336,-56],[414,309,-17],[555,462,-180],[410,404,40],[507,383,-329],[404,473,19],[532,508,-6],[450,494,6],[521,677,-115],[399,562,-243],[525,825,-36],[445,698,-104],[515,843,-34],[458,705,-91],[529,878,-139],[421,762,-190]],[[472,259,-135],[565,339,-18],[419,307,14],[550,463,-135],[414,406,44],[519,387,-271],[414,464,12],[534,503,-5],[451,493,6],[516,660,-116],[405,559,-277],[515,811,-71],[411,717,-241],[506,831,-74],[416,732,-243],[520,867,-177],[399,765,-347]],[[473,271,-119],[568,342,-5],[427,313,33],[555,459,-110],[414,403,61],[526,428,-242],[410,473,18],[534,511,-6],[449,500,6],[517,659,-99],[403,577,-282],[506,820,-88],[386,729,-317],[493,847,-96],[391,767,-330],[508,861,-191],[377,762,-432]],[[458,265,-155],[559,337,-29],[418,313,10],[562,456,-138],[406,405,61],[528,403,-287],[395,483,29],[531,511,-5],[448,502,6],[509,666,-101],[403,605,-221],[513,814,-61],[406,769,-201],[503,836,-65],[416,792,-207],[517,857,-166],[377,815,-316]],[[442,256,-209],[549,319,-62],[397,303,-32],[565,423,-141],[381,376,31],[513,410,-295],[384,458,9],[528,503,-2],[442,502,2],[518,656,-113],[412,646,-134],[522,784,-7],[433,797,-58],[514,795,0],[445,811,-54],[528,848,-107],[404,859,-168]],[[436,276,-273],[546,329,-108],[381,315,-96],[548,422,-121],[345,387,-34],[530,496,-238],[350,483,-56],[523,503,9],[431,509,-9],[530,616,-139],[424,675,-96],[521,704,16],[438,817,-7],[507,708,31],[441,828,-2],[521,777,-66],[425,880,-112]],[[438,320,-300],[535,354,-129],[372,350,-138],[543,449,-115],[335,438,-103],[541,540,-204],[321,537,-145],[519,510,18],[430,523,-18],[533,565,-142],[428,684,-89],[512,657,-4],[441,831,-14],[496,661,10],[441,849,-13],[513,726,-79],[427,878,-114]],[[432,352,-310],[531,364,-134],[368,367,-151],[545,451,-119],[327,456,-131],[532,539,-200],[318,555,-196],[517,519,18],[431,533,-18],[531,571,-131],[428,694,-92],[509,672,-6],[445,837,-25],[494,680,6],[447,852,-24],[515,739,-80],[428,875,-121]],[[427,338,-301],[537,356,-122],[368,359,-140],[550,440,-134],[329,453,-149],[514,519,-223],[331,528,-242],[519,528,13],[431,537,-13],[523,629,-127],[426,701,-111],[509,732,4],[449,839,-44],[497,742,14],[454,857,-43],[518,795,-75],[427,876,-144]],[[428,308,-235],[545,342,-75],[380,354,-94],[566,426,-98],[346,456,-153],[515,502,-198],[334,470,-273],[524,533,9],[430,536,-9],[522,675,-111],[425,689,-124],[517,801,-24],[448,836,-75],[504,818,-22],[454,857,-76],[523,863,-116],[425,885,-179]],[[432,284,-172],[556,342,-41],[395,352,-51],[583,427,-41],[384,461,-105],[532,510,-114],[377,477,-230],[526,543,5],[435,541,-5],[525,688,-87],[427,683,-100],[524,840,-36],[454,832,-58],[511,861,-39],[462,850,-60],[529,893,-133],[433,883,-158]],[[441,272,-145],[565,341,-27],[402,347,-33],[587,434,-27],[386,457,-97],[542,517,-96],[382,468,-227],[528,539,5],[437,537,-5],[529,694,-70],[436,682,-81],[533,838,-18],[463,831,-32],[523,859,-21],[472,849,-33],[538,895,-116],[445,883,-131]],[[449,266,-143],[567,336,-25],[406,338,-30],[587,431,-34],[378,452,-105],[542,514,-117],[370,438,-242],[531,535,5],[438,534,-5],[531,688,-91],[438,685,-87],[534,839,-36],[466,831,-39],[520,864,-39],[476,851,-40],[540,899,-137],[440,884,-140]],[[454,270,-161],[567,337,-35],[404,337,-36],[580,433,-52],[364,442,-87],[536,513,-163],[364,452,-212],[534,533,5],[441,534,-5],[526,675,-150],[434,682,-111],[528,828,-89],[464,829,-64],[514,849,-90],[472,847,-65],[530,889,-193],[435,880,-168]],[[458,267,-194],[568,339,-55],[404,337,-52],[572,433,-63],[368,430,-48],[524,513,-174],[360,518,-128],[535,529,5],[445,532,-5],[524,650,-179],[434,683,-116],[526,781,-80],[469,828,-44],[512,795,-74],[476,846,-43],[531,844,-177],[444,878,-147]],[[462,240,-193],[574,310,-46],[408,314,-47],[603,390,-12],[356,389,-7],[560,467,-70],[350,478,-48],[536,513,6],[444,518,-6],[538,647,-109],[442,680,-95],[538,743,34],[477,823,-6],[524,751,47],[484,840,-3],[545,814,-47],[458,876,-107]],[[467,217,-142],[583,270,7],[419,274,-4],[648,317,76],[345,312,51],[626,395,78],[346,398,32],[544,495,5],[455,503,-5],[538,653,-49],[448,672,-84],[546,772,76],[478,820,-18],[536,783,86],[484,836,-17],[554,837,0],[454,876,-118]],[[474,207,-95],[580,254,33],[428,258,34],[658,283,25],[345,287,34],[635,267,-7],[342,279,-15],[544,492,0],[459,496,0],[528,666,-52],[451,668,-68],[535,808,35],[481,819,-11],[527,825,39],[486,836,-11],[541,859,-49],[457,872,-109]],[[479,205,-63],[587,258,43],[437,269,64],[660,289,-40],[340,300,14],[622,185,-111],[351,196,-46],[544,499,-5],[462,501,5],[527,675,-59],[461,673,-48],[533,816,9],[488,816,10],[527,833,11],[493,834,10],[541,867,-80],[464,871,-83]],[[482,199,-57],[591,259,48],[440,268,69],[662,297,-49],[343,305,4],[618,191,-130],[355,196,-66],[550,500,-6],[467,502,6],[529,676,-58],[465,676,-43],[536,820,5],[491,817,14],[530,838,5],[497,835,14],[544,871,-84],[464,872,-77]],[[481,207,-77],[593,260,46],[439,266,55],[651,320,-44],[356,332,-21],[609,287,-165],[349,279,-138],[555,494,-1],[471,496,1],[533,665,-64],[468,666,-56],[537,817,-6],[491,814,-2],[531,836,-6],[498,832,-3],[545,868,-100],[466,868,-100]],[[479,213,-121],[596,281,6],[439,282,9],[618,374,-30],[390,364,-25],[596,451,-152],[364,431,-145],[559,492,4],[472,492,-4],[539,656,-64],[471,660,-68],[535,812,-18],[490,814,-22],[527,833,-20],[495,832,-23],[541,864,-117],[464,866,-125]],[[480,227,-154],[597,305,-37],[437,302,-38],[604,414,-37],[419,407,-41],[590,513,-128],[395,509,-130],[561,506,6],[475,503,-6],[544,661,-54],[475,662,-70],[536,816,-21],[488,814,-31],[527,833,-24],[492,829,-32],[541,865,-116],[467,864,-131]],[[485,233,-153],[599,307,-37],[435,306,-45],[605,417,-33],[423,414,-46],[594,516,-117],[404,511,-128],[563,507,9],[477,505,-9],[547,657,-51],[480,655,-79],[535,814,-25],[486,813,-47],[525,832,-29],[487,829,-49],[539,865,-116],[470,865,-146]],[[487,237,-165],[598,312,-46],[432,313,-46],[607,419,-45],[420,415,-44],[592,514,-131],[395,510,-125],[566,510,5],[478,509,-5],[547,657,-81],[469,655,-96],[533,808,-47],[480,811,-61],[523,830,-52],[486,830,-65],[551,855,-138],[444,863,-165]],[[485,258,-182],[593,321,-47],[433,327,-43],[644,395,-22],[390,402,-20],[612,480,-79],[390,481,-81],[567,518,0],[478,520,0],[568,662,-142],[423,663,-138],[535,797,-74],[466,808,-80],[519,826,-77],[483,833,-83],[576,841,-158],[398,856,-177]],[[479,290,-199],[585,339,-50],[432,346,-51],[687,363,18],[349,377,1],[644,446,10],[382,450,-21],[562,532,0],[473,534,0],[584,678,-163],[393,682,-157],[549,798,-54],[461,815,-69],[525,822,-51],[484,834,-66],[572,845,-126],[393,860,-148]],[[475,294,-214],[581,341,-62],[428,351,-62],[686,364,8],[343,382,-4],[641,448,3],[378,460,-20],[559,529,-1],[472,531,1],[577,673,-159],[393,677,-155],[552,792,-49],[453,815,-68],[526,820,-47],[476,834,-65],[573,844,-123],[388,860,-146]],[[474,273,-212],[587,334,-67],[427,339,-62],[654,397,-27],[370,401,-20],[616,482,-68],[380,484,-67],[558,526,-1],[468,525,1],[556,665,-150],[404,669,-150],[537,799,-70],[441,813,-83],[515,824,-71],[461,834,-83],[563,844,-153],[377,860,-172]],[[479,260,-192],[584,324,-56],[425,326,-60],[598,432,-54],[407,427,-48],[590,529,-142],[376,523,-128],[553,519,5],[465,511,-5],[539,669,-112],[423,656,-140],[525,802,-47],[432,789,-63],[508,824,-49],[440,803,-64],[553,846,-133],[397,844,-159]],[[478,246,-179],[581,316,-43],[424,314,-49],[579,425,-92],[407,415,-35],[549,480,-216],[376,512,-116],[544,504,9],[458,492,-9],[540,661,-87],[432,610,-185],[524,805,-12],[437,698,-58],[505,831,-13],[440,707,-54],[550,848,-92],[408,765,-136]],[[482,225,-160],[576,294,-22],[424,297,-21],[577,401,-129],[397,391,12],[545,346,-266],[379,477,-41],[537,488,10],[452,473,-10],[530,656,-82],[440,562,-235],[518,804,-13],[440,638,-92],[498,830,-13],[441,639,-78],[550,848,-91],[427,701,-145]],[[490,215,-115],[575,279,23],[428,283,16],[586,360,-100],[386,373,46],[558,257,-233],[381,462,25],[527,481,12],[445,465,-12],[517,650,-80],[445,505,-269],[503,801,-34],[438,653,-191],[485,824,-36],[434,660,-183],[530,844,-115],[420,716,-263]],[[490,215,-122],[573,281,28],[422,289,15],[582,346,-98],[376,378,31],[553,248,-237],[370,467,24],[520,480,13],[435,465,-13],[513,636,-85],[428,526,-308],[485,790,-36],[438,714,-310],[463,812,-38],[431,740,-316],[514,832,-125],[417,759,-414]],[[484,215,-137],[568,288,12],[420,293,-7],[580,364,-125],[367,389,-6],[550,261,-266],[353,483,-38],[516,488,14],[432,475,-14],[510,632,-72],[416,570,-312],[483,782,-32],[438,750,-350],[465,810,-35],[436,781,-361],[497,819,-125],[422,789,-466]],[[481,210,-145],[567,284,6],[414,283,-24],[583,380,-112],[360,380,-25],[554,289,-252],[348,478,-81],[514,487,20],[431,473,-20],[509,633,-49],[427,595,-259],[483,783,-17],[437,770,-284],[467,809,-17],[430,804,-291],[502,828,-108],[411,808,-397]],[[474,201,-189],[566,270,-20],[400,276,-63],[572,365,-70],[356,375,-54],[559,396,-200],[346,476,-113],[520,478,23],[435,468,-23],[511,635,-25],[438,621,-179],[480,783,28],[445,792,-169],[465,803,28],[438,817,-175],[507,830,-58],[420,837,-282]],[[468,203,-204],[562,275,-24],[393,283,-96],[571,393,-22],[359,396,-109],[562,488,-127],[339,506,-190],[525,491,29],[440,485,-29],[513,650,-3],[443,650,-128],[479,795,64],[453,807,-101],[464,810,66],[448,830,-106],[504,846,-14],[434,870,-213]],[[473,213,-183],[566,283,8],[402,297,-91],[573,397,25],[367,417,-118],[556,493,-74],[350,529,-203],[528,510,38],[444,509,-38],[519,665,20],[450,672,-101],[491,797,106],[456,816,-59],[476,813,110],[448,838,-62],[533,842,36],[434,877,-165]],[[472,216,-191],[567,269,19],[404,302,-88],[574,370,36],[373,421,-103],[550,466,-57],[381,522,-169],[532,505,39],[449,509,-39],[541,659,-3],[455,672,-108],[503,789,106],[459,828,-69],[487,803,112],[451,856,-74],[536,837,38],[437,888,-181]],[[468,222,-221],[562,266,1],[398,311,-102],[563,371,1],[373,421,-118],[553,462,-76],[392,483,-172],[533,495,33],[445,504,-33],[572,642,-63],[443,669,-134],[533,741,97],[451,825,-92],[512,752,110],[445,851,-94],[548,806,34],[431,894,-208]],[[459,250,-241],[560,277,-22],[398,330,-117],[559,376,-12],[374,454,-156],[557,459,-97],[390,463,-215],[544,501,30],[452,514,-30],[605,642,-57],[444,683,-152],[553,679,170],[446,848,-117],[526,675,185],[442,862,-117],[558,742,122],[428,912,-226]],[[453,282,-247],[560,306,-31],[397,348,-122],[572,386,13],[392,462,-157],[561,455,-114],[404,482,-223],[545,523,32],[452,534,-32],[630,659,-16],[455,693,-165],[564,655,254],[447,861,-152],[537,631,255],[440,882,-156],[551,697,208],[422,915,-257]],[[452,287,-242],[567,316,-18],[401,355,-109],[581,404,23],[382,474,-170],[567,452,-124],[388,468,-263],[547,531,35],[453,541,-35],[634,669,0],[462,693,-189],[575,670,277],[446,861,-186],[554,635,288],[433,879,-189],[568,723,235],[405,917,-289]],[[455,264,-252],[575,300,-26],[400,342,-113],[594,388,0],[361,465,-179],[576,454,-116],[376,473,-296],[556,520,36],[461,530,-36],[621,667,6],[456,689,-200],[574,690,274],[449,856,-185],[558,681,306],[438,876,-188],[572,757,228],[414,918,-300]],[[460,236,-265],[581,287,-59],[400,318,-123],[595,389,-43],[369,436,-140],[579,471,-140],[384,527,-236],[558,506,30],[465,512,-30],[588,663,-9],[451,668,-205],[570,753,199],[446,841,-179],[552,764,218],[440,862,-182],[579,820,133],[426,910,-305]],[[468,222,-245],[583,295,-74],[405,311,-109],[594,397,-61],[376,418,-100],[585,486,-148],[367,522,-167],[559,497,19],[467,495,-19],[553,653,-64],[451,631,-196],[546,794,54],[432,790,-142],[530,813,59],[429,801,-141],[560,843,-31],[412,861,-257]],[[476,210,-201],[584,293,-62],[416,293,-73],[601,398,-56],[368,392,-59],[588,491,-144],[355,487,-127],[552,494,11],[461,483,-11],[539,645,-80],[452,614,-156],[532,792,-2],[434,746,-65],[518,815,-3],[431,752,-59],[541,839,-96],[413,812,-166]],[[480,175,-134],[593,257,-15],[427,254,-18],[639,345,9],[356,323,6],[612,435,-58],[350,425,-59],[548,477,8],[453,469,-8],[532,641,-71],[446,628,-88],[529,790,-9],[454,742,22],[517,812,-10],[459,750,29],[534,841,-104],[436,809,-68]],[[484,152,-77],[594,223,34],[429,219,34],[673,271,63],[345,259,46],[632,334,37],[347,327,-14],[540,459,3],[449,457,-3],[522,629,-66],[442,629,-65],[526,790,-8],[460,772,18],[516,810,-8],[466,788,21],[530,839,-101],[438,835,-75]],[[487,148,-51],[590,220,59],[431,220,60],[673,250,28],[328,261,4],[649,174,-4],[333,184,-76],[533,467,0],[445,465,0],[517,641,-57],[439,640,-54],[521,795,9],[457,789,18],[514,814,10],[461,805,20],[528,845,-84],[438,843,-76]],[[483,151,-37],[588,227,69],[426,231,76],[675,247,5],[319,263,3],[645,139,-37],[333,146,-64],[532,474,-1],[441,471,1],[515,652,-56],[438,650,-52],[517,805,13],[459,800,18],[509,823,15],[462,819,20],[523,850,-78],[439,853,-75]],[[475,157,-56],[581,230,56],[422,230,65],[654,278,-33],[321,287,-15],[625,173,-115],[323,180,-105],[530,474,-1],[441,473,1],[513,651,-55],[441,651,-54],[520,801,21],[459,796,15],[513,819,24],[463,812,17],[527,850,-69],[438,854,-81]],[[464,171,-89],[575,238,36],[410,240,34],[620,322,-37],[340,329,-41],[588,309,-166],[319,313,-175],[529,472,2],[441,472,-2],[510,651,-57],[441,652,-60],[519,803,17],[459,804,7],[512,819,19],[464,817,8],[526,851,-80],[437,854,-95]],[[456,182,-134],[567,259,-2],[398,266,-14],[583,363,-19],[372,373,-41],[570,445,-140],[335,453,-160],[531,479,4],[441,482,-4],[510,653,-59],[441,657,-66],[516,803,1],[455,803,-6],[510,820,1],[459,820,-6],[524,853,-100],[433,857,-111]],[[455,190,-152],[558,267,-18],[393,273,-38],[572,380,-16],[380,385,-44],[562,474,-125],[357,486,-141],[526,484,7],[438,485,-7],[509,658,-56],[437,660,-70],[512,809,-9],[451,811,-20],[504,825,-10],[456,829,-22],[518,857,-108],[428,862,-125]],[[453,198,-167],[552,274,-28],[384,279,-50],[568,386,-27],[364,387,-56],[563,474,-136],[340,479,-147],[521,489,7],[433,490,-7],[506,651,-60],[430,655,-76],[505,804,-19],[443,809,-33],[494,823,-22],[448,827,-36],[508,854,-115],[417,862,-137]],[[446,224,-188],[545,289,-41],[377,296,-55],[586,374,-17],[340,385,-39],[574,458,-101],[326,469,-110],[517,498,4],[429,499,-4],[511,652,-90],[410,654,-104],[503,793,-40],[432,807,-61],[491,818,-44],[445,830,-64],[534,840,-126],[383,859,-162]],[[439,258,-183],[545,310,-30],[378,317,-43],[627,354,25],[298,376,-11],[594,439,-26],[316,458,-63],[513,521,4],[418,525,-4],[528,662,-147],[374,669,-153],[506,791,-61],[422,819,-89],[488,815,-61],[441,838,-89],[536,841,-141],[365,868,-183]],[[437,264,-185],[540,312,-33],[377,318,-45],[636,343,38],[292,370,0],[598,428,10],[320,449,-36],[504,521,3],[410,521,-3],[522,655,-141],[373,661,-147],[510,791,-61],[416,817,-88],[491,816,-62],[435,835,-88],[530,842,-145],[365,868,-179]],[[432,253,-183],[542,305,-49],[380,309,-43],[614,362,3],[323,378,3],[572,446,-23],[339,460,-43],[504,514,0],[415,513,0],[503,661,-81],[394,667,-98],[506,800,-33],[415,817,-64],[492,825,-37],[432,837,-67],[518,850,-118],[371,868,-159]],[[424,242,-176],[548,314,-70],[387,307,-46],[571,415,-69],[364,399,-30],[543,503,-130],[346,488,-104],[511,511,0],[424,504,0],[494,666,-70],[407,663,-76],[497,808,-20],[414,803,-26],[487,830,-23],[427,821,-26],[503,856,-105],[384,858,-120]],[[441,245,-148],[556,326,-50],[402,313,-28],[559,430,-89],[383,414,-23],[526,505,-194],[354,509,-106],[517,519,2],[434,506,-2],[510,674,-73],[409,639,-122],[503,805,-4],[418,740,-21],[489,825,-4],[425,751,-14],[521,858,-88],[386,802,-101]],[[462,249,-151],[566,327,-38],[416,312,-12],[566,441,-129],[395,407,12],[515,430,-281],[370,493,-59],[526,516,1],[444,502,-1],[524,683,-85],[407,593,-207],[516,815,-3],[434,670,-43],[502,836,-1],[443,673,-27],[533,861,-88],[411,737,-109]],[[473,234,-171],[567,318,-46],[421,300,-22],[573,428,-159],[409,389,21],[524,368,-324],[390,472,-24],[538,495,0],[456,482,0],[528,668,-100],[419,578,-231],[528,816,-31],[458,681,-70],[516,837,-31],[468,685,-55],[532,860,-125],[440,749,-143]],[[481,236,-174],[576,317,-45],[431,297,-22],[585,427,-146],[422,388,28],[545,383,-314],[408,472,-13],[547,489,-1],[466,476,1],[528,657,-102],[429,571,-258],[528,806,-45],[457,719,-173],[521,828,-48],[464,731,-169],[535,852,-148],[443,778,-274]],[[495,250,-152],[590,329,-30],[443,316,-10],[593,434,-117],[430,411,23],[570,423,-285],[414,503,-41],[560,505,1],[478,494,-1],[537,658,-89],[442,579,-266],[529,802,-39],[447,733,-229],[519,826,-43],[447,759,-232],[533,844,-135],[433,783,-347]],[[501,262,-151],[598,337,-30],[456,325,-9],[601,437,-122],[437,418,9],[576,423,-287],[410,515,-69],[572,513,1],[492,504,-1],[545,658,-91],[456,600,-215],[541,800,-31],[459,754,-165],[531,823,-34],[464,775,-167],[545,844,-127],[442,801,-280]],[[496,253,-190],[606,319,-51],[459,309,-24],[622,424,-131],[440,402,1],[582,433,-298],[416,484,-76],[582,505,-3],[501,499,3],[558,663,-95],[473,643,-119],[563,794,5],[489,793,-45],[556,809,1],[498,808,-48],[570,851,-104],[458,847,-154]],[[498,254,-224],[610,311,-72],[456,310,-54],[628,414,-105],[430,399,-27],[601,479,-242],[422,486,-105],[592,505,1],[504,506,-1],[577,651,-147],[488,672,-90],[577,749,24],[506,819,13],[567,751,27],[513,831,13],[581,817,-74],[486,876,-89]],[[502,274,-242],[610,336,-94],[453,331,-87],[629,443,-93],[426,429,-74],[628,538,-188],[409,524,-158],[593,512,6],[507,517,-6],[584,625,-187],[496,685,-87],[577,691,8],[520,833,11],[567,691,24],[527,846,16],[581,762,-64],[504,880,-84]],[[500,294,-258],[611,353,-113],[456,347,-105],[629,462,-110],[427,453,-101],[627,557,-200],[410,547,-183],[597,520,7],[512,529,-6],[573,616,-178],[505,693,-90],[580,686,3],[529,835,-8],[573,688,21],[535,853,-5],[587,755,-62],[503,885,-106]],[[497,299,-258],[614,352,-107],[454,354,-105],[634,452,-110],[423,456,-134],[618,540,-208],[410,527,-240],[601,522,7],[514,529,-7],[584,638,-165],[505,691,-115],[581,731,-8],[526,840,-44],[572,738,4],[532,858,-44],[586,799,-80],[499,886,-148]],[[493,307,-216],[620,348,-74],[459,361,-73],[644,438,-79],[426,459,-150],[612,520,-171],[403,475,-289],[599,538,2],[510,542,-2],[586,679,-123],[511,694,-109],[591,803,-25],[527,840,-55],[581,827,-22],[533,862,-57],[595,868,-116],[496,888,-159]],[[489,306,-175],[619,351,-51],[465,371,-42],[653,440,-55],[446,484,-131],[612,528,-120],[406,454,-271],[598,553,-5],[513,553,5],[593,703,-96],[510,699,-73],[598,861,-51],[529,839,-24],[587,879,-53],[538,859,-26],[601,912,-149],[498,892,-117]],[[486,302,-171],[611,349,-48],[461,369,-36],[652,440,-51],[436,478,-129],[619,532,-121],[403,448,-276],[591,551,-8],[509,552,8],[589,705,-101],[504,701,-56],[591,866,-70],[532,841,0],[579,884,-74],[545,864,-2],[593,915,-173],[496,892,-90]],[[486,296,-166],[607,343,-42],[452,359,-31],[637,440,-57],[423,470,-123],[605,531,-154],[394,449,-276],[584,546,-5],[500,548,5],[577,695,-121],[497,696,-69],[586,860,-98],[521,841,-23],[577,881,-103],[533,863,-26],[591,913,-208],[487,891,-119]],[[483,293,-166],[600,343,-48],[441,354,-36],[623,440,-78],[400,458,-120],[586,529,-200],[385,465,-275],[575,541,0],[487,545,0],[565,682,-153],[483,692,-104],[577,854,-126],[505,841,-74],[567,876,-131],[515,864,-78],[581,913,-241],[476,892,-180]],[[478,293,-183],[591,354,-61],[431,355,-52],[607,449,-90],[386,447,-97],[570,534,-216],[377,513,-226],[568,537,3],[479,543,-3],[559,664,-190],[472,693,-117],[566,815,-121],[502,843,-69],[554,833,-120],[512,863,-71],[568,876,-236],[470,891,-176]],[[474,278,-202],[586,339,-59],[423,342,-56],[612,425,-56],[380,429,-40],[578,507,-152],[368,517,-114],[561,529,4],[472,539,-4],[552,645,-164],[469,693,-108],[561,762,-44],[500,836,-38],[550,773,-36],[511,851,-37],[564,831,-141],[475,886,-141]],[[467,250,-192],[585,301,-30],[424,310,-34],[649,358,24],[363,361,26],[624,441,-9],[359,449,-5],[560,513,2],[473,522,-2],[554,655,-77],[466,683,-104],[562,766,53],[492,833,-48],[555,774,64],[502,851,-49],[569,834,-25],[467,888,-152]],[[471,234,-131],[584,276,20],[428,280,19],[662,305,32],[353,316,53],[637,344,0],[341,349,11],[553,509,1],[469,515,-1],[543,677,-58],[466,689,-84],[551,809,48],[493,837,-28],[544,822,55],[500,855,-28],[558,864,-32],[463,890,-129]]]]
function demonstrate(u,actor,move){
 if(actor.rig)return playAction(actor,move,Math.max(0,u))
 actor.head.rotation.set(0,0,0);const clip=films[move],at=Math.max(0,u)*8%128,index=Math.floor(at)
 const joints=clip[index].map((_,j)=>{
 const pt=k=>clip[(index+k+128)%128][j]
 const a=pt(-1),b=pt(0),c=pt(1),d=pt(2)
 const f=at-index,smooth=k=>b[k]+.5*f*(c[k]-a[k]+f*(2*a[k]-5*b[k]+4*c[k]-d[k]+f*(3*(b[k]-c[k])+d[k]-a[k])))
 return new V(smooth(0),-smooth(1),-smooth(2)).multiplyScalar(.003)
 })
 const mid=(a,b)=>joints[a].clone().lerp(joints[b],.5),hip=mid(7,8),chest=mid(1,2)
 const origin=new V(1.5,Math.min(joints[11].y,joints[12].y)-.15,hip.z)
 const body=actor.body
 body.position.copy(hip).sub(origin);body.position.y+=.08
 body.quaternion.setFromUnitVectors(new V(0,1,0),chest.clone().sub(hip).normalize())
 const right=joints[1].clone().sub(joints[2])
 body.rotateY(Math.atan2(-right.z,right.x))
 const down=new V(0,-1,0)
 for(const {arm,leg,shin,low,i} of actor.limbs){
 const side=i>0?0:1
 const unit=j=>joints[j+2].clone().sub(joints[j]).normalize()
 arm.quaternion.copy(body.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down,unit(1+side)))
 low.quaternion.copy(arm.quaternion).invert().multiply(body.quaternion.clone().invert()).multiply(new T.Quaternion().setFromUnitVectors(down,unit(3+side)))
 leg.position.copy(joints[7+side]).sub(origin);leg.position.y+=.08;leg.position.x=body.position.x+(leg.userData.hip??.123*i)*Math.cos(body.rotation.y)
 leg.quaternion.setFromUnitVectors(down,unit(7+side))
 shin.quaternion.copy(leg.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down,unit(9+side)))
 for(let piece of shin.children.slice(1))piece.quaternion.copy(shin.quaternion).invert().multiply(leg.quaternion.clone().invert())
 }
}
let danceClock=null,handClip=null
const lens=new T.PerspectiveCamera(42,1,.1,35)
// Reuse the dressed player, including gifts and stars, for every demonstration.
function stagePlayer(inStudio){
 const a=cast[0]
 resetMove(a)
 a.base.position.set(inStudio?90:-1.43,0,inStudio?-1:2)
 a.base.rotation.y=inStudio?0:.21
 a.base.visible=true
}
function endStage(){
 if(handClip?.wrists)for(const {wrist} of cast[0].limbs)wrist.quaternion.identity()
 if(battle){battle=0;cast.forEach(a=>a.base.visible=false);npcs[0].base.visible=npcs[1].base.visible=true;box.classList.remove('duel')}
 handClip=null
 danceClock=null;cast[0].base.visible=false;box.classList.remove('stage');you.base.visible=true;npcs[2].base.visible=true
}
function judgeTap(times,points,u){
 const index=times.reduce((best,t,j)=>Math.abs(t-u)<Math.abs(times[best]-u)?j:best,0)
 const delta=Math.round((u-times[index])*1e9)/1e9,err=Math.abs(delta)
 if(err>.4||points[index]!=null)return null
 if(err<.1)return {index,value:100,label:'Perfect!'}
 return {index,delta,value:Math.round(100-err*205),label:delta<0?'Early':'Late'}
}
function roundScore(points){
 const perfect=points.filter(v=>v===100).length,missed=points.filter(v=>v==null).length
 const score=Math.round(points.reduce((sum,v)=>sum+(v??0),0)/points.length)
 return {score,perfect,missed,detail:perfect+' perfect · '+(points.length-perfect-missed)+' early/late · '+missed+' missed'}
}
function reviewRows(times,hits,beat){
 return times.flatMap((t,j)=>{
 const hit=hits[j]
 if(hit?.value===100)return []
 const bar=Math.floor(t/4)+1,count=Math.floor(t%4)+1
 const position='Bar '+bar+' · '+(t%1?'“and” after '+count:'Beat '+count)
 const timing=hit?Math.round(Math.abs(hit.delta)*beat*1000)+' ms '+hit.label.toLowerCase():'Missed'
 return [{position,timing,status:hit?.label||'Missed'}]
 })
}
function timingCell(hit){
 if(!hit)return ['miss','×','Missed']
 if(hit.value===100)return ['perfect','✓','Perfect']
 const d=Math.abs(hit.delta),early=hit.delta<0
 return [d<.2?'slight':d<.3?'medium':'very',early?'←':'→',(d<.2?'Slightly ':d<.3?'':'Very ')+(early?'early':'late')]
}
function advance(i,won,newPass,passed,studioCount=6){
 if(!won)return {label:'Retry This Level',target:i}
 const first=i-i%4
 if(!newPass&&i<first+3)return {label:'Try Next Level',target:i+1}
 for(let j=first;j<first+4;j++)if(!passed.has(j))return {label:'Try Level '+(j+1),target:j}
 return first/4+1<studioCount?{label:'Take Me There',travelTo:first/4+1}:{label:'Explore the City',finished:true}
}
function coaching(hits){
 const early=hits.filter(h=>h?.delta<0).length,late=hits.filter(h=>h?.delta>0).length
 const missing=hits.filter(h=>!h).length
 if(!missing&&!early&&!late)return 'Every note was perfect! Keep that steady pulse.'
 if(missing&&missing>=Math.max(early,late))return 'Listen to the pattern first. Aim for one tap each time a note reaches the line.'
 if(early===late)return 'Try counting out loud with the music to keep your taps steady.'
 const close=Math.abs(early-late)<=1
 return early>late?(close?'You leaned a little early. Let the beat come to you.':'You’re getting ahead of the beat. Wait for the pulse before tapping.'):(close?'You leaned a little late. Aim to land each tap right with the beat.':'You’re waiting a little too long. Feel the pulse and tap a little sooner.')
}
// Each spoken line and its on-screen cue share one draw. Clip IDs are stable
// across releases so a changed script can't pick up a stale recording.
const lessonPhrases={
 pass:[
  ['win','Congratulations! You did it! You passed!'],
  ['pass2','That’s it! You passed!'],
  ['pass3','You got it! That level’s yours.'],
  ['pass4','Nice work! You made the cut.'],
  ['pass5','There you go! Level cleared!'],
  ['pass6','Yes! You’re through!']
 ],
 next:[
  ['next','Now let’s try the next level.'],
  ['next2','Ready for the next one?'],
  ['next3','Take that groove into the next level.'],
  ['next4','Let’s see what’s next!']
 ],
 clear:[
  ['clear1','Studio cleared! You passed all four levels.'],
  ['clear2','Four for four! You finished this studio.'],
  ['clear3','You did it! All four levels down.']
 ],
 starsilver:[
  ['starsilver','Wow! One hundred! Silver star on your back! Ace all four lessons here for gold!'],
  ['silver2','Perfect score! One hundred! You earned a silver star. Four here make gold.'],
  ['silver3','That’s a hundred! A silver star for your jacket. Get all four for gold!'],
  ['silver4','You hit a hundred! Silver star earned. Four in this studio earn you gold!']
 ],
 stargold:[
  ['stargold','Wow! One hundred! Four perfect lessons! You earned a gold star on your back!'],
  ['gold2','You got gold! One hundred on all four lessons!'],
  ['gold3','Four hundreds! Those silver stars just turned to gold!']
 ],
 starrepeat:[
  ['starrepeat','Wow! Another perfect hundred!'],
  ['repeat2','Perfect again! Another hundred!'],
  ['repeat3','Right on the money! One hundred!'],
  ['repeat4','Look at that! You hit a hundred again.']
 ],
 early:[
  ['early','You’re getting ahead of the beat. Wait for the pulse before tapping.'],
  ['early2','You’re a bit early. Let the note reach the line before you tap.'],
  ['early3','Hold back a little. Try to land right on the beat.'],
  ['early4','You’re rushing a bit. Count along and tap as you say the count.']
 ],
 late:[
  ['late','You’re waiting a little too long. Feel the pulse and tap a little sooner.'],
  ['late2','You’re coming in late. Keep your finger close to the screen.'],
  ['late3','Try tapping a little sooner. Catch the note as it hits the line.'],
  ['late4','You’re behind the beat. Count along so you hear the next tap coming.']
 ],
 even:[
  ['even','Try counting out loud with the music to keep your taps steady.'],
  ['even2','Some taps were early, some late. Nod to the beat as you play.'],
  ['even3','Keep counting through the rests. That’ll help even out your taps.']
 ],
 missing:[
  ['missing','Listen to the pattern first. Tap each time a note reaches the line.'],
  ['missing2','Watch the first bar. The same pattern comes back each time.'],
  ['missing3','Try saying the rhythm out loud before you tap it.'],
  ['missing4','If you miss a note, let it go. Pick up the next one.']
 ],
 extra:[
  ['extra1','Let each hand rest when its lane is empty.'],
  ['extra2','Save those two-hand taps for notes that line up.'],
  ['extra3','Keep counting through the empty spaces without tapping.']
 ]
}
const lessonDraws=new Map()
function lessonPick(group,choices){
 const key='groove.coach.v1.'+(guest?'guest':initial.ownerKey)+'.'+group
 let history=lessonDraws.get(key)
 if(!history)try{history=JSON.parse(sessionStorage.getItem(key))}catch{}
 const last=history?.last
 const remaining=Array.isArray(history?.left)?history.left:[]
 let bag=choices.filter(([id])=>remaining.includes(id)&&id!==last)
 if(!bag.length)bag=choices.slice()
 const available=bag.filter(([id])=>id!==last)
 const pick=available[Math.floor(Math.random()*available.length)]
 const next={last:pick[0],left:bag.map(([id])=>id).filter(id=>id!==pick[0])}
 lessonDraws.set(key,next)
 try{sessionStorage.setItem(key,JSON.stringify(next))}catch{}
 return pick
}

function lessonFeedback(hits,opts){
 const {pts,won,stars,pass,travelTo,finished,extra,hand,practice,guided}=opts
 const pick=group=>lessonPick(group,lessonPhrases[group])
 const early=hits.filter(h=>h?.delta<0).length,late=hits.filter(h=>h?.delta>0).length
 const missed=hits.filter(h=>!h).length
 const issue=extra?'extra':missed&&missed>=Math.max(early,late)?'missing':
  early>late?'early':late>early?'late':early?'even':null
 const count={missing:missed,early,late,extra}[issue]
 const detail=count?count+' '+(issue==='missing'?'missed':issue)+' tap'+(count===1?'':'s')+'. ':''
 const focus=(hand&&!extra?hand+' hand · ':'')+detail
 if(!won){
  const [cue,tip]=pick(issue||'even')
  const [take,headline]=lessonPick('retry',[
   ['need','Try again'],['target','One more time'],['goal','Keep going!']
  ])
  const lines=take==='need'?[pts,'need'+pass,cue]:take==='target'?[cue,pts,'target'+pass]:[pts,cue,'goal'+pass]
  return {headline,tip:focus+tip,lines}
 }
 // The score can round to 100. A star comes only from that lesson's award state.
 const star=pts===100&&!practice?(stars===4?'stargold':stars?'starsilver':'starrepeat'):null
 const [voice,text]=pick(star||(opts.unlock?'clear':'pass'))
 const lines=star?[voice]:[voice,pts]
 let tip=opts.prompt
 if(!guided){
  if(travelTo!=null)lines.push('guide'+travelTo)
  else if(finished)lines.push(opts.twoHands?'allnine':'all')
  else if(opts.next){
   const [key,invite]=pick('next')
   if(!star)lines.push(key)
   tip=invite
  }
 }
 if(issue&&!star&&!guided&&(opts.twoHands||(!opts.unlock&&travelTo==null&&!finished))){
  tip=focus+pick(issue)[1]
 }
 const headline=voice==='starsilver'?'Silver star!':voice==='stargold'?'Gold star!':
  voice==='starrepeat'?'Another 100!':text.split('!')[0]+'!'
 return {headline,tip:tip||text,lines}
}

// A temporary miss on a new clip should not silence the score or the rest of the review.
const lessonFallback=new Map()
for(const [group,lines] of Object.entries(lessonPhrases)){
 const fallback=group==='pass'||group==='clear'?'win':group==='extra'?'even':group
 for(const [key] of lines)if(key!==fallback)lessonFallback.set(key,fallback)
}
for(const goal of [70,75,80,85,90,95]){
 lessonFallback.set('goal'+goal,'need'+goal)
 lessonFallback.set('target'+goal,'need'+goal)
}
for(const index of [6,7,8])lessonFallback.set('guide'+index,'unlock')
lessonFallback.set('allnine','win')

// Only computer battles supply a numeric rival ID. Never infer one from a player's name.
const rivalVoices={1:'nova',2:'rio',4:'backpack-kid',5:'dead-fool'}
const rivalDraws=new Map()
function nextRivalLine(id,pts,cpu){
 const rival=rivalVoices[id]
 if(!rival||!Number.isFinite(pts)||!Number.isFinite(cpu)||pts===cpu)return null
 const result=pts>cpu?'win':'loss'
 const pool=result==='win'?['1','2']:['1','2','3','4']
 const key='groove.reactions.v1.'+(guest?'guest':initial.ownerKey)+'.'+rival+'.'+result
 let history=rivalDraws.get(key)
 if(!history){
  try{history=JSON.parse(sessionStorage.getItem(key))}catch{}
 }
 const last=history?.last
 // Preserve the previous line on an upgrade, but start a fresh shuffle with all available clips.
 let bag=history?.count===pool.length&&Array.isArray(history.remaining)
  ?pool.filter(i=>history.remaining.includes(i)&&i!==last):[]
 if(!bag.length)bag=pool.slice()
 const choices=bag.filter(i=>i!==last)
 const pick=choices[Math.floor(Math.random()*choices.length)]
 const next={last:pick,count:pool.length,remaining:bag.filter(i=>i!==pick)}
 return {key:'rival-'+rival+'-'+result+'-'+pick,started(){
  rivalDraws.set(key,next)
  try{sessionStorage.setItem(key,JSON.stringify(next))}catch{}
 }}
}
let playback=0,playing=[]
const clips=new Map()
function quiet(){
 playback++
 for(const source of playing) {source.onended=null;source.stop()}
 playing=[]
}
function clip(ctx,key){
 if(!clips.has(key)) clips.set(key,fetch('/groove/music/result-'+key+'.mp3')
 .then(r=>{if(!r.ok)throw Error(key);return r.arrayBuffer()})
 .then(data=>ctx.decodeAudioData(data)).catch(e=>{
  clips.delete(key)
  const fallback=lessonFallback.get(key)
  if(fallback)return clip(ctx,fallback)
  throw e
 }))
 return clips.get(key)
}
// Both scored studio formats and battles use the same presentation. The
// original buttons still own stamina, progression, tour and rematch behavior.
function celebrateWin(opts,ctx,voice){
 const id=run,hand=opts.twoHands
 const play=$(hand?'hsAgain':'go'),levels=$(hand?'hsLevels':'back')
 celebrationStart=time;celebrate=true
 const finish=action=>{
  if(run!==id||!box.open||!play?.isConnected)return
  if(opts.unlockDance!=null){moveAward(opts.unlockDance);return}
  if(action==='play')play.click()
  else if(action==='levels')levels?.click()
  else play.focus({preventScroll:true})
 }
 try{
  window.GrooveVictory.play({...opts,run:id,box,avatar:view.domElement,
   studioName:studioNames[studio],newMove:danceNames[opts.unlockDance],wallet:coins(),unlimited:unlimitedCoins,
   ctx:sound?ctx:null,receipt:careerFeedback,voice,finish})
 }catch{
  window.GrooveVictory.cancel()
  if(!hand)$('mini')?.append(view.domElement)
  voice();finish('review')
 }
}
let celebrationStart=0,celebrate=false
function moveAward(id){
 const panel=document.createElement('dialog')
 panel.id='moveAward'
 panel.setAttribute('aria-labelledby','moveTitle')
 panel.innerHTML='<div class="moveStage"><div class="moveRing"></div><div class="moveSpot"></div></div>'+
  '<div class="moveCopy"><div class="moveKicker">✦　New Move Unlocked　✦</div><h2 id="moveTitle"></h2><p></p>'+
  '<button id="equipDance" class="gold">Use in battles</button><button id="laterDance">View results</button></div>'
 panel.querySelector('h2').textContent=danceNames[id]
 panel.querySelector('p').textContent=(id<6||id>=9?'All four levels passed.':'You beat '+(id===7?'Backpack Kid':'Dead Fool')+'!')+' Find this move in Edit Avatar → Moves.'
 const spot=panel.querySelector('.moveSpot')
 spot.dataset.move=id;spot.append(view.domElement)
 panel.querySelector('#equipDance').onclick=()=>{
  if(!canDance(state,id)||blocked){panel.close();return}
  const style={...saved,dance:id}
  vault.setItem('districtStyle1',JSON.stringify(style));saved=style
  panel.close()
 }
 panel.querySelector('#laterDance').onclick=()=>panel.close()
 const clear=()=>{
  panel.remove()
  box.removeEventListener('close',stop)
  const mini=$('mini')
  if(mini&&box.open){mini.append(view.domElement);$('go')?.focus({preventScroll:true})}
 }
 const stop=()=>panel.close()
 box.addEventListener('close',stop,{once:true})
 panel.addEventListener('close',clear,{once:true})
 document.body.append(panel);panel.showModal()
 sparkle(panel.querySelector('.moveStage'),18)
}
function sparkle(el,n){
 if(reduceMotion)return
 for(let j=0;j<n;j++){
  const bit=document.createElement('span')
  bit.className='gdSpark';bit.textContent=j%2?'✦':'◆'
  bit.style.color=[mint,gold,pink,cream][j%4]
  el.append(bit)
  const a=2*pi*j/n,d=48+Math.random()*105
  bit.animate([{transform:'scale(.2)'},{opacity:1,offset:.22},{transform:'translate('+Math.cos(a)*d+'px,'+Math.sin(a)*d+'px) rotate(135deg)',opacity:0}],{duration:800+Math.random()*540,easing:'ease-out',delay:j*17,fill:'both'}).onfinish=()=>bit.remove()
 }
}
function danceResult(){
 const stage=document.querySelector('#gdVictory[open] .gvDancer')
 const node=stage||document.querySelector('#moveAward .moveSpot')||$('mini')
 if(!node)return
 const w=node.clientWidth,h=node.clientHeight
 if(!w||!h)return
 if(view.domElement.style.width!==w+'px'||view.domElement.style.height!==h+'px')view.setSize(w,h)
 const t=Math.min(2.3,Math.max(0,time-celebrationStart)),motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
 glass.aspect=w/h;glass.position.set(0,1.42,Math.max(5.35,4.6*h/w)*Math.max(1,model.base.scale.y));glass.lookAt(0,1.33,0);glass.updateProjectionMatrix()
 if(stage){
  glass.position.set(0,1.45,5.46*Math.max(1,model.base.scale.y))
  glass.lookAt(0,1.48,0);glass.updateProjectionMatrix()
 }
 model.base.rotation.y=0
 if(node.dataset.move!==undefined){
  const id=Number(node.dataset.move)
  const u=motion?(time-celebrationStart)*previewTempo(id):.5
  performMove(model,id,u)
  glass.position.set(0,1.45,Math.max(4.8,3.8*h/w)*Math.max(1,model.base.scale.y))
  glass.lookAt(0,1.39,0)
  view.render(mirror,glass)
  return
 }
 performMove(model,activeDance(state),motion?(time-celebrationStart)*1.65:.5)
 if(motion&&celebrate&&(!stage||t<1.35)){
 const hop=Math.abs(Math.sin(t*pi*2))*Math.max(0,1-t/2)
 model.base.position.y=hop*.29;model.body.rotation.z=.13*Math.sin(t*9)
 for(const {arm,i} of model.limbs)arm.rotation.z=i*(2.36+hop*.37)
 }else if(motion&&!celebrate)model.body.rotation.x=.22*Math.sin(Math.min(2,t)*pi*2)
 view.render(mirror,glass);model.base.position.y=0;model.body.rotation.x=0
}
function battleFeedback(hits,opts){
 const {pts,cpu,won}=opts
 const tied=pts===cpu
 const advice=coaching(hits)
 const cue=advice.startsWith('Every')?'perfect':advice.startsWith('Listen')?'missing':advice.startsWith('Try')?'even':advice.includes('little early')?'slEarly':advice.includes('little late')?'slLate':advice.includes('ahead')?'early':'late'
 return {
  headline:opts.seriesTitle??(tied?'Tie game':won?'You won!':'Keep going!'),
  tip:won?opts.prompt||'Nice battle!':advice,
  lines:[tied?'tie':won?'battle':'loss',pts,...(won?[]:[cue])]
 }
}
function showReview(times,hits,beat,opts){
 quiet()
 const {pts,pass,won,unlock,opponent,cpu,sample}=opts
 const {headline,tip:follow,lines}=opponent?battleFeedback(hits,opts):lessonFeedback(hits,opts)
 const info=box.querySelector('p'),mark=box.querySelector('small'),heading=box.querySelector('h2')
 const compact=info.innerHTML.split('<br>').pop()
 box.classList.add('results')
 const left=document.createElement('section');left.className='resultLeft'
 const right=document.createElement('section');right.className='resultRight'
 const actions=document.createElement('div');actions.className='actions'
 actions.append($('go'),$('back'))
 const top=document.createElement('div');top.className='summary'
 top.innerHTML='<div id=mini></div><div><b>'+headline+'</b><div class=score>'+pts+' <span>/ 100</span></div><span>'+(opponent?opponent+' · '+cpu:won?'Passed at '+pass:'Pass at '+pass)+'</span></div>'
 const tip=document.createElement('div');tip.className='coach';tip.textContent=follow
 const feedback=document.createElement('button');feedback.textContent='🔊 Hear feedback'
 heading.remove();info.textContent=compact;if(opts.record){info.style.whiteSpace="pre-line";info.textContent+="\n"+opts.record}
 left.append(mark,top,info,tip,feedback)
 const syncMessage=document.createElement('div');syncMessage.id='saveStatus';syncMessage.style.cssText='font-size:11px;color:#65ffde';syncMessage.textContent=opts.guided?'Practice with Jazzy · No win required':status.textContent;left.append(syncMessage)
 if(!opts.sample&&!opts.guided){
  const result=document.createElement('div')
  result.id='careerResult';result.hidden=true;result.setAttribute('role','status')
  if(careerFeedback?.roundId===run){result.textContent=careerFeedback.text;result.hidden=false}
  left.insertBefore(result,tip)
 }
 if(guest&&!opts.guided)syncMessage.textContent=''
 if(resultReminder(opts)){
  const save=document.createElement('button')
  save.textContent=opts.stars?'Sign in to keep your star':opts.unlockDance!=null?'Sign in to keep your move':'Sign in to save progress'
  save.onclick=signInGuest
  syncMessage.replaceChildren(save)
 }
 if(opts.stars){
 const mastered=opts.stars===4
 const badge=document.createElement('div')
 badge.className='starAward'+(mastered?' mastered':'')
 badge.textContent=mastered?'★ Gold star · '+moves[sample?2:studio]+' mastered!':'Silver star on your back! '+opts.stars+'/4 perfect for gold.'
 const row=document.createElement('div')
 for(let i=0;i<opts.stars;i++){
 const star=document.createElement('span');star.textContent='★'
 star.style.setProperty('--shift',(1.5-i)+'em')
 row.append(star)
 }
 if(mastered)row.insertAdjacentHTML('beforeend','<b>★</b>')
 badge.prepend(row);left.insertBefore(badge,tip)
 }
 right.innerHTML='<b>Your timing</b>'
 const bars=Math.ceil((times.at(-1)+.5)/4)
 const detail=document.createElement('div');detail.className='inspect';detail.textContent='Tap a note for its timing and points.'
 for(let begin=0;begin<bars;begin+=4){
 const grid=document.createElement('div');grid.className='beatGrid'
 const columns=times.filter(t=>t<4)
 grid.style.gridTemplateColumns='43px repeat('+columns.length+',1fr)'
 grid.append(document.createElement('span'))
 for(const t of columns){const el=document.createElement('span');el.textContent=Math.floor(t)+1+(t%1?' &':'');grid.append(el)}
 for(let bar=begin;bar<Math.min(begin+4,bars);bar++){
 const label=document.createElement('span');label.textContent='Bar '+(bar+1);grid.append(label)
 times.forEach((t,j)=>{
 if(Math.floor(t/4)!==bar)return
 const hit=hits[j],[cls,glyph,word]=timingCell(hit),cell=document.createElement('button')
 const line='Bar '+(bar+1)+' · '+(Math.floor(t%4)+1)+(t%1?' &':'')+' · '+word+(hit?.delta!=null?' '+Math.round(Math.abs(hit.delta)*beat*1000)+' ms':'')+' · '+(hit?.value||0)+' pts'
 cell.className=cls;cell.textContent=glyph;cell.setAttribute('aria-label',line)
 cell.onclick=()=>{right.querySelector('.chosen')?.classList.remove('chosen');cell.classList.add('chosen');detail.textContent=line}
 grid.append(cell)
 })
 }
 right.append(grid)
 }
 right.insertAdjacentHTML('beforeend','<div class="legend">← Early　 ✓ Perfect　 Late →<div><i class="slight">Slightly</i><i class="medium">Early / late</i><i class="very">Very</i><i class="miss">× Missed</i></div></div>')
 right.append(detail);box.replaceChildren(left,right,actions)
 $('mini').append(view.domElement);welcomeFit(model,wearingGift());dress(saved);celebrationStart=time;celebrate=won;danceResult()
 if(unlock){
 const door=document.createElement('span');door.className='unlock';door.textContent='🔓 '+unlock
 tip.replaceChildren(door)
 }
 function burst(){
 box.querySelector('.shower')?.remove()
 celebrationStart=time
 if(!won||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const layer=document.createElement('div');layer.className='shower';box.append(layer)
 const distance=layer.clientHeight+30
 for(let i=0;i<(unlock?65:32);i++){
 const bit=document.createElement('i');bit.className='confetti'
 bit.style.left=Math.random()*100+'%';bit.style.background=[mint,gold,pink,cream][i%4];layer.append(bit)
 bit.animate([{transform:'translateY(-20px)'},{transform:'translateY('+distance+'px) rotate(540deg)',opacity:0}],{duration:1200+Math.random()*850,delay:Math.random()*350,fill:'both'}).onfinish=()=>bit.remove()
 }}
 opts.victory=won&&!sample&&!!window.GrooveVictory
 if(!opts.victory)burst()
 let busy=false,reaction=null
 function stop(){quiet();busy=false;feedback.textContent='🔊 Replay feedback'}
 async function speak(full=false){
 quiet();const token=playback
 busy=true;feedback.textContent='■ Stop feedback'
 try{
 if(!ac||ac.state==='closed')ac=new AudioContext()
 const ctx=ac
 await ctx.resume()
 if(token!==playback)return
 // Draw once per audible result. Replaying feedback keeps the same line.
 if(!reaction&&sound&&!sample)reaction=nextRivalLine(opts.rivalId,pts,cpu)
 const keys=full&&won?['applause',...lines]:lines.slice()
 // Replace only the generic battle announcement. Keep applause, score and coaching.
 const announcement=full&&won?1:0
 const buffers=await Promise.all(keys.map(async(k,i)=>{
  if(i===announcement&&reaction&&sound){
   try{
    const buffer=await clip(ctx,reaction.key)
    keys[i]=reaction.key
    return buffer
   }catch{} // Use the original announcement if the character clip is unavailable.
  }
  return clip(ctx,k)
 }))
 if(token!==playback)return
 if(full&&opts.unlockDance==null)burst()
 let at=ctx.currentTime+.04
 buffers.forEach((buffer,i)=>{
 const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination)
 if(i===buffers.length-1)src.onended=()=>{if(token===playback){busy=false;playing=[];feedback.textContent='🔊 Replay feedback'}}
 playing.push(src);src.start(at)
 const quip=keys[i]===reaction?.key
 if(quip){
  // A quick rematch during the applause must not consume an unheard line.
  if(i===0)reaction.started()
  else playing[i-1].onended=()=>{if(token===playback)reaction.started()}
 }
 const overlap=keys[i]==='applause'&&keys[i+1]!==reaction?.key
 at+=overlap?1.22:buffer.duration+(quip?.23:.05)
 })
 }catch(e){if(token===playback){stop();feedback.textContent='🔊 Retry feedback'}}
 }
 feedback.onclick=()=>busy?stop():speak()
 if(sound&&!sample&&!opts.victory)speak(true)
 if(sample){
 const replay=document.createElement('button');replay.textContent='Play example'
 replay.onclick=()=>speak(true)
 actions.prepend(replay)
 }
 box.scrollTop=0
 if(opts.victory)celebrateWin(opts,ac,()=>{if(sound)speak()})
 else if(opts.unlockDance!=null)moveAward(opts.unlockDance)
}
function resultExample(which){
 if(box.open)return
 const times=[...'10110110'.repeat(4)].flatMap((v,i)=>v==='1'?[i/2]:[])
 const offsets=which===0?{1:-.12,2:-.15,4:.22,6:.23,7:.16,9:-.24,11:.31,13:-.33,16:null,17:.16}:which===1?{3:.15,8:-.14}:{}
 const hits=times.map((t,j)=>offsets[j]===null?null:judgeTap(times,[],t+(offsets[j]||0)))
 const pts=roundScore(hits.map(h=>h?.value??null)).score
 popup('Running Man · Sample','Sample','Practice preview · No points saved','Next example',()=>{quiet();box.classList.remove('results');box.close();box.addEventListener('close',()=>resultExample((which+1)%3),{once:true})})
 showReview(times,hits,60/112,{pts,pass:95,won:pts>=95,unlock:which===2?'Twirl & Lock Studio unlocked!':'',sample:true,stars:which===2?4:0,next:true,travelTo:which===2?3:null})
}
const countWords=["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"]
let countAudio
async function loadCount(ctx){
 // Cache decoded buffers only. An abandoned decode must never block a retry.
 return countAudio??=await Promise.all(countWords.map(data=>ctx.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)))
}
function musicalIntro(ctx,src,words,base,beat,bars,continuous=false,countStride=1){
 const countBeat=countStride*beat,start=base-4*countBeat
 const gain=ctx.createGain()
 gain.gain.setValueAtTime(.45,start)
 gain.gain.linearRampToValueAtTime(.45,base-.08)
 gain.gain.linearRampToValueAtTime(1,base)
 src.connect(gain).connect(ctx.destination)
 // Fade shorter rounds before cutting off the unused bars of a longer edit.
 const end=base+bars*4*beat
 if(continuous&&src.buffer.duration>(bars+countStride)*4*beat+.1){
  gain.gain.setValueAtTime(1,end-.08)
  gain.gain.linearRampToValueAtTime(0,end)
 }
 // The complete music edits include their musical lead-in. Never loop
 // the first half of a full-length theme or replay the spoken count.
 if(continuous)src.start(start)
 else{
  src.loop=true
  src.loopEnd=Math.min(src.buffer.duration,bars*4*beat)
  src.start(start,src.loopEnd-4*beat)
 }
 src.stop(base+bars*4*beat)
 words.forEach((buffer,index)=>{
 const word=ctx.createBufferSource()
 word.buffer=buffer
 // The trimmed clips include gapless playback metadata.
 word.playbackRate.value=Math.max(1,buffer.duration/(countBeat*.96))
 word.connect(ctx.destination)
 word.start(start+index*countBeat)
 word.stop(start+(index+1)*countBeat)
 })
}
async function lesson(i,opponent=0,tempo,duel=null,legend=null,guided=false){
 const ghost=!!duel?.ghost
 const replayTitle=ghost&&duel.house?'Daily ghost':'Ghost battle'
 if(ghost&&!readyToDance(15))return
 const rookie=guided&&opponent===6
 const special=opponent===4||opponent===5
 const signature=signatureBattle(instrumentals,opponent,duel)
 const rival=!duel&&!legend&&(opponent===1||opponent===2)&&instrumentals.length
 const daily=rival?rivalEdit(rivalTracks,opponent,careerData):null
 if(rival&&!daily)return interact(opponent)
 if(!guided){if(!duel&&!readyToDance(legend?30:opponent?15:10))return}
 if(!opponent&&!duel&&!canPlayLesson(i))return lessons()
 delete box.dataset.browsing
 streetAudio.pause()
 quiet();box.classList.remove('results')
 if(ac)ac.close()
 ac=null
 const id=++run,studioRound=!opponent&&!duel
 let audio
 const bars=duel?.bars??signature?.bars??(opponent===5?deadFoolSong.bars:opponent||i<12?4:8)
 // A replay keeps its exact recording, including a four-bar battle on a longer take.
 const track=ghost
  ?duel.slug&&[...rivalTracks,...instrumentals.map(t=>cutForBars(t,8)),backpackSong,deadFoolSong].find(t=>t.slug===duel.slug)
  :!opponent?instrumentals[i]:signature??daily??battleSong(instrumentals,bars,duel?.seed)
 const seed=duel?.seed??(!track&&opponent?Math.floor(Math.random()*2147483647):null)
 const [name,mask,hint,pass]=duel
  ?[duel.nickname||'Dancer',ghost?duel.mask:battlePatterns[Math.floor(duel.seed/23)%2][Math.floor(duel.seed/46)%8],'Match the pattern',0]
  :rookie?['Jazzy','10101010','Follow the beat',0]
  :opponent?[opponent===5?'Dead Fool':opponent===4?'Backpack':legend?.name??(opponent===1?'Nova':'Rio'),daily?.dailyMask??battlePattern(legend||special?2:opponent),'Listen to the pattern',0]
  :[catalog[i][0],...catalog[i].slice(2,5)]
 const bpm=ghost?duel.bpm:track?.bpm??tempo??(!opponent?catalog[i][1]:rookie?92:nextTempo(special?2:opponent))
 const beat=60/bpm
 const times=[...mask.repeat(bars)].flatMap((bit,j)=>bit==='1'?[j/2]:[]),points=times.map(()=>null),hits=times.map(()=>null)
 box.innerHTML='<small>'+(ghost?replayTitle:opponent?'Dance Battle':moves[studio]+' · Level '+(i+1))+'</small><h2 id=cue>Loading…</h2><div id=meter>'+'<i></i>'.repeat(times.length)+'</div><button class=gold id=tap>Tap · Space</button><p id=feedback>'+hint+'</p><button id=quit>'+(opponent?'Leave battle':'Leave lesson')+'</button>'
 $('quit').onclick=()=>box.close()
 function retryLesson(){
  if(!box.open||id!==run)return
  run++;tap=null;endStage()
  if(audio&&audio.state!=='closed')audio.close().catch(()=>{})
  ac=null
  popup('Level '+(i+1),'Let’s try that again','The lesson was interrupted. No stamina spent.','Retry Level '+(i+1),()=>lesson(i,0,undefined,null,null,guided))
  if(!guided){
   $('back').textContent='Levels'
   $('back').onclick=lessons
  }
 }
 let music,words
 try{
 audio=ac=new AudioContext()
 if(!studioRound)audio.resume()
 async function loadMusic(){
  if(ghost&&duel.slug&&(!track||track.bpm!==bpm||track.bars<bars))throw Error('Recording unavailable')
  if(track)return readEdit(audio,track)
  if(opponent)return compose(audio,beat,bars,seed)
  const response=await fetch('/groove/music/'+catalog[i][5]+'.mp3',{signal:AbortSignal.timeout(12000)})
  return audio.decodeAudioData(await response.arrayBuffer())
 }
 const assets=Promise.all([loadMusic(),sound?loadCount(audio):null])
 ;[music,words]=await (studioRound?prepareLessonAudio(audio,assets):assets)
 }catch{
 if(studioRound)return retryLesson()
 if(id===run){if(guided){box.close();toast('Couldn’t load the music. Tap to retry.')}else if(ghost){
  popup('Ghost battle','Music unavailable','Retry this recording or choose a different opponent.','Retry music',()=>startGhost(duel))
  $('back').textContent='Ghost battles'
  $('back').onclick=()=>{box.close();openCareer('ghosts')}
 }else if(duel){
  // Keep the same round and seed on a network retry. No taps were scored.
  duelPanel('inDuel','Music unavailable','Check your connection and retry this round.','Retry music',()=>lesson(i,opponent,tempo,duel))
 }else if(legend||special){box.close();toast("Audio unavailable")}else if(opponent)interact(opponent);else lessons()}
 return
 }
 if(id!==run||!box.open)return
 if(legend&&(!await startVisit(legend)||id!==run||!box.open))return
 const target=ghost?duel.score:opponent&&!duel&&!guided&&!legend?opponentScore(special?2:opponent):null
 const careerRound=(!guided&&!legend)?beginCareer({
  kind:ghost?'ghost':opponent?'battle':'lesson',opponent,level:opponent?0:i,mask,bars,slug:track?.slug??null,bpm,seed,target,
  ghostId:ghost?duel.id:undefined
 }):null
 // Midnight or a withdrawn recording can invalidate an open picker.
 if(ghost||daily){
  const confirmed=await careerRound.ticket
  if(id!==run||!box.open)return
  if(!confirmed?.ticket){
   if(daily||duel.house){
    popup('Daily battle','Refresh today’s battle','Check today’s song and try again. No stamina spent.','Refresh',()=>{
     if(ghost){box.close();openCareer('ghosts')}
     else {careerData=null;interact(opponent)}
    })
    return
   }
   popup('Ghost battle','Recording unavailable','Refresh the list to check for another performance. No stamina spent.','See Ghost Battles',()=>{box.close();openCareer('ghosts')})
   return
  }
 }
 if(sound)globalThis.GrooveVictory?.warm(audio)
 if(!legend&&!rookie&&!ghost)activity?.count(opponent?'battle'+opponent:'start'+i)
 box.classList.add('stage')
 box.innerHTML='<div class=readout><small>'+moves[studio]+' · Level '+(i+1)+'</small><h2 id=cue>Listen</h2><div id=meter>'+'<i></i>'.repeat(times.length)+'</div></div><button id=quit aria-label="Leave lesson">×</button><div id=lane><div id=line></div></div><div id=feet>Step right</div><p id=feedback>Tap when notes reach the line</p><button class=gold id=tap>Tap · Space</button>'
 $('quit').onclick=()=>box.close()
 const notes=times.map((t,i)=>{
 const b=document.createElement('div')
 b.className='beat'+(t%1?' extra':'')
 b.textContent=t%1?'&':1+t%4
 $('lane').append(b)
 return b
 })
 const replayPoints=ghost?times.map(()=>null):null
 let replayIndex=0
 const runners=[]
 function showTap(side,j,value){
  const {score,strip}=runners[side]
  const tone=value==null?pink:value===100?mint:gold
  strip.children[j].style.background=tone
  score.textContent=roundScore(side?replayPoints:points).score
  if(!reduceMotion)score.animate([{color:tone,transform:'scale(1.15)'},{color:'inherit',transform:'scale(1)'}],{duration:150})
 }
 if(opponent){
 battle=opponent;box.classList.add('duel')
 battleMoves=chooseMoves(battleMoves,moves.length)
 if(rookie){
  const base=cast[6].base
  base.position.set(1.43,0,2);base.rotation.y=-.21
  battleMoves=[0,0]
 }
 if(special){
  const base=cast[opponent].base
  base.position.set(opponent===5?1.08:1.43,0,2);base.rotation.y=-.21
  battleMoves[1]=opponent===4?'floss':signature?'byeByeBye':'lastWave'
 }
 battleMoves[0]=activeDance(state)
 if(duel)battleMoves[1]=danceOrder.includes(duel.outfit?.dance)?duel.outfit.dance:6
 stagePlayer(false);resetMove(cast[battle])
 $('quit').setAttribute('aria-label','Leave battle')
 box.querySelector('small').textContent=(ghost?replayTitle+' · '+bars+' bars':duel?formatName(duel.format)+' · '+bars+' bars · Round '+(duel.wins+duel.losses+1):rookie?'Battle Jazzy':opponent===5?'Dead Fool · '+bars+' bars':'Street battle')+' · '+tempoLabel(bpm)
 $('feet').replaceChildren(...battleMoves.map((move,n)=>{
 const tag=document.createElement('span'),label=document.createElement('small')
 tag.textContent=n?name:'You'
 label.textContent=moveName(move)
 if(ghost){
  const who=document.createElement('b'),score=document.createElement('b'),strip=document.createElement('div')
  who.textContent=tag.textContent;score.textContent='0'
  who.style.cssText='overflow:hidden;white-space:nowrap;text-overflow:ellipsis'
  score.style.cssText='font-variant-numeric:tabular-nums;min-width:3ch'
  strip.style.cssText='display:flex;gap:1px;height:3px;grid-column:1/-1;margin:3px 5px 0'
  strip.setAttribute('aria-hidden','true')
  for(const _ of times){
   const mark=document.createElement('i')
   mark.style.cssText='flex:1;background:#ffffff40;border-radius:2px'
   strip.append(mark)
  }
  tag.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;width:47%;font-size:13px;column-gap:4px'
  label.style.cssText='grid-column:1/-1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px'
  if(n)label.textContent=(duel.house?'Daily · ':'Replay · ')+label.textContent
  tag.replaceChildren(who,score,label,strip)
  runners.push({score,strip})
 }else tag.append(label)
 return tag
 }))
 cast[0].base.visible=cast[opponent].base.visible=true
 you.base.visible=npcs[0].base.visible=npcs[1].base.visible=false
 }else{stagePlayer(true);you.base.visible=npcs[2].base.visible=false}
 const rankingAttempt=opponent?null:rankRequest('start',i)
 const countStride=track?.countStride??1,countBeats=4*countStride
 const lead=4+countBeats,base=audio.currentTime+.25+lead*beat,src=audio.createBufferSource()
 danceClock=()=> (audio.currentTime-base)/beat
 src.buffer=music
 if(sound&&words)musicalIntro(audio,src,words,base,beat,bars,!!track,countStride)
 const countBadge=document.createElement('div')
 countBadge.id='countIn';countBadge.hidden=true
 box.append(countBadge)
 const guide=document.createElement('div')
 guide.className='timingGuide'
 guide.innerHTML='<strong>Aim for the green center</strong><span class="beat" aria-hidden="true"></span><b>Perfect</b><b>Slightly off</b><b>Early / late</b><b>Very early / late</b>'
 $('lane').append(guide)
 if(sound)for(let t of [...times.filter(t=>t<4).map(t=>t-lead),...times]){
 const o=audio.createOscillator(),g=audio.createGain(),when=base+t*beat
 o.frequency.value=t%1?1250:850;g.gain.setValueAtTime(t<0?.24:.13,when);g.gain.exponentialRampToValueAtTime(.001,when+.08)
 o.connect(g).connect(audio.destination);o.start(when);o.stop(when+.09)
 }
 let last=-100,expired=0
 // Keep the beat shown when input occurred, even if the event is delivered a frame later.
 const acceptedTaps=[]
 const shown=[]
 tap=event=>{
 const at=event?.timeStamp
 const frame=shown.findLast(f=>f.at<=at)??shown.at(-1)
 if(!frame)return
 const hit=judgeTap(times,points,frame.u)
 if(!hit)return
 acceptedTaps.push(frame.u)
 const j=hit.index
 if(!reduceMotion){
  const tone=hit.value===100?mint:Math.abs(hit.delta)<.2?gold:pink
  $('line').animate([{boxShadow:'0 0 19px 5px '+tone,background:tone},{boxShadow:'0 0 10px #54ffe2',background:'#fff'}],{duration:180})
  if(hit.value===100)$('tap').animate([{boxShadow:'0 0 0 0 #6fffdba8'},{boxShadow:'0 0 0 10px #6fffdb00'}],{duration:255})
 }
 points[j]=hit.value;hits[j]=hit
 if(ghost)showTap(0,j,hit.value)
 $('meter').children[j].style.background=hit.value===100?mint:gold
 $('feedback').textContent=hit.value===100?hit.label:timingCell(hit)[2]
 }
 $('tap').onpointerdown=e=>{e.preventDefault();tap(e)}
 const stalled=studioRound?watchLessonClock(audio):null
 function step(){
 if(run!==id||!box.open)return
 if(stalled?.())return retryLesson()
 let u=(audio.currentTime-base)/beat,k=Math.floor(u*2)
 if(u>=-countBeats&&guide.isConnected)guide.remove()
 if(opponent===5&&u>=0&&u<bars*4&&Math.floor(k/8)!==Math.floor(last/8)){
  box.querySelector('small').textContent='Dead Fool · Bar '+(1+Math.floor(u/4))+'/'+bars+' · '+tempoLabel(bpm)
 }
 shown.push({at:performance.now(),u})
 if(shown.length>32)shown.shift()
 // Replay accepted taps on the audio clock. A dropped frame can cross multiple taps.
 if(ghost)while(replayIndex<duel.taps.length&&duel.taps[replayIndex]<=u){
  const hit=judgeTap(times,replayPoints,duel.taps[replayIndex++])
  if(hit){replayPoints[hit.index]=hit.value;showTap(1,hit.index,hit.value)}
 }
 while(expired<times.length&&u-times[expired]>.4000000005){
 if(ghost&&replayPoints[expired]==null)showTap(1,expired,null)
 if(points[expired]==null){
 if(ghost)showTap(0,expired,null)
 $('meter').children[expired].style.background=pink
 $('feedback').textContent='Missed'
 }
 expired++
 }
 notes.forEach((note,index)=>{
 const delta=times[index]-u
 note.hidden=points[index]!=null||delta>3.7||delta<-.4000000005
 if(!note.hidden){
 note.style.top='calc(85% - var(--travel) * '+delta+')'
 }
 })
 if(u>=bars*4){
 endStage()
 if(!legend&&(!guided||state.tour!==2))changeEnergy(opponent?-15:-10)
 if(careerRound)finishCareer(careerRound,acceptedTaps)
 if(opponent&&!legend&&!rookie&&!ghost)activity?.count('round'+opponent)
 tap=null;const {score:pts,detail}=roundScore(points)
 if(opponent){
 if(ghost){
  const won=pts>target
  const bonus=reward(won?25:10)
  popup('Ghost battle','Replay complete',bonus,'Rematch · 15 stamina',()=>startGhost(duel))
  box.querySelector('small').textContent=replayTitle+' · '+name
  $('back').textContent='Ghost battles'
  $('back').onclick=()=>{box.close();openCareer('ghosts')}
  showReview(times,hits,beat,{pts,opponent:duel.house?'Daily score':'Recorded score',cpu:target,won,ghost:true,coins:won?25:0,seriesTitle:pts===target?'Tie game':won?'You beat the ghost!':'Keep going!'})
  return
 }
 if(duel){
 inDuel=false;roundData=[times,hits,beat]
 duelPanel('saving','Round complete','Saving your score…','',null)
 sendSocial('score',acceptedTaps)
 return
 }
 if(rookie){
  const cpu=jazzyScore()
  popup('Jazzy · Practice battle',pts>cpu?'You won!':'Keep dancing!',detail,'Visit Market Street',()=>{})
  showReview(times,hits,beat,{pts,opponent:'Jazzy',cpu,won:pts>cpu,guided:true,prompt:'Nice work! Let’s check out the shops.'})
  tour.review('market')
  return
 }
 const cpu=legend?.score??target
 const unlockDance=legend?null:victoryMove(state,opponent,pts,cpu)
 if(unlockDance!==null)state.rivalWins=[...(state.rivalWins||[]),opponent]
 // Reward serializes the new rival win and the round points together.
 const bonus=reward(pts>cpu?25:10)
 popup('Street battle · '+tempoLabel(bpm),pts===cpu?'Tie!':pts>cpu?'You won!':name+' wins','You '+pts+'　·　'+name+' '+cpu+'<br>'+detail+'<br>'+bonus,'Rematch · 15 stamina',()=>lesson(0,opponent))
 if(special||legend){
  $('go').textContent='Back to district'
  $('go').onclick=()=>box.close()
  $('back').hidden=true
  box.querySelector('small').textContent=special?name+' · Street battle':exhibits[legend.k].name+' · Daily battle'
 }
 showReview(times,hits,beat,{pts,opponent:name,cpu,won:pts>cpu,coins:pts>cpu?25:0,rivalId:legend?null:opponent,unlockDance})
 return}
 const ranking=recordRank(i,rankingAttempt,acceptedTaps)
 const won=canPlayLesson(i)&&pts>=pass,first=won&&!cleared.has(i),newPass=won&&!cleared.has(i)&&count(studio)===3
 const stars=commitLesson(i,won,pts)
 const route=advance(i,won,newPass,cleared,studioNames.length)
 const onward=route.travelTo!=null
 const explore=()=>{box.close();goalStudio=route.travelTo??null;change(false)}
 const proceed=()=>onward?travel(route.travelTo,true):route.finished?explore():lesson(route.target)
 const unlock=newPass?(onward?studioNames[route.travelTo]+' Studio unlocked! Let’s head over.':'All six studios complete!'):''
 const prompt=onward?'Let’s head over to '+studioNames[route.travelTo]+' Studio!':route.finished?'All six studios complete!':'Let’s try Level '+(route.target+1)+'!'
 popup(moves[studio]+' · '+name,won?'Passed!':'Try again',(first?'+25 Groove Coins · ':'')+(newPass?'Outfit earned · ':'')+count(studio)+'/4 cleared',route.label,proceed)
 showReview(times,hits,beat,{pts,pass,won,stars,guided,level:i,ranking,coins:first?25:0,nextLevel:!guided&&route.target!=null?route.target+1:null,unlockDance:newPass?studio:null,next:!guided&&route.target!=null,unlock,prompt:guided?'Next, pick your look for the practice battle.':prompt,travelTo:route.travelTo,finished:route.finished})
 if(guided){tour.review('avatar');return}
 $('back').textContent=onward?'Explore on My Own':'Levels'
 $('back').onclick=onward?explore:lessons;return}
 if(last!==k&&k>=-lead*2){last=k;let j=(k+lead*2)%8
 const counting=k>=-2*countBeats&&k<0
 countBadge.hidden=!counting
 if(counting){
 const n=9+Math.floor(k/(2*countStride))
 if(countBadge.textContent!==String(n)){
 countBadge.textContent=n
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)countBadge.animate([{transform:'scale(1.15)'},{transform:'scale(1)'}],{duration:170})
 }
 $('feedback').textContent='Get ready'
 }else if(k<0)$('feedback').textContent=opponent&&track?'♫ '+track.title:'Listen to the pattern'
 if(!opponent)$('feet').textContent=studio?moves[studio]:['Step right','Together','Step left','Together'][Math.floor((k+lead*2)/2)%4]
 if(k===0&&points[0]==null)$('feedback').textContent='Tap on the line'
 $('cue').textContent=counting?'Count in':(k<0?'Listen · ':'Bar '+(1+Math.floor(k/8))+' · ')+(j%2?'&':j/2+1)
 if(!counting&&mask[j]==='1')$('tap').animate([{background:mint,transform:'scale(.93)'},{background:gold,transform:'scale(1)'}],{duration:195})
 }
 requestAnimationFrame(step)
 }
 step()
}

let sound=true,ac,run=0,tap=null
const streetAudio=new Audio()
streetAudio.loop=true
streetAudio.volume=.15
let streetEnabled=sessionStorage.getItem('groove.music')!=='off',requested=false
// Keep the soundtrack order aligned with moves and the studio doors.
const studioLoops=['two-step','roger-rabbit','running-man','twirl-lock','leo-walk','skeeter-scooby']
let playingArea='',playAttempt=0
function streetMusic(event){
 const browsing=room&&box.dataset.browsing==='lessons'
 const active=streetEnabled&&sound&&!theater?.active&&!document.hidden&&!club&&(!box.open||browsing)&&!paused&&!signingOut&&!danceClock
 if(!active){if(!streetAudio.paused)streetAudio.pause();return}
 if(!event&&!requested)return
 // Give each new room a different instrumental from the existing game library.
 const area=room&&!inHall?(studioLoops[studio]?'studio-'+studioLoops[studio]:['copper-rush','blue-current','sunset-bounce'][studio-6]):'district'
 if(playingArea===area&&!streetAudio.paused)return
 if(playingArea!==area){
  playingArea=area
  streetAudio.src='/groove/music/'+area+'.mp3'
 }
 requested=true
 const attempt=++playAttempt
 streetAudio.play().catch(()=>{if(attempt===playAttempt&&streetAudio.paused)requested=false})
}
for(const kind of ['pointerup','keydown','click'])document.addEventListener(kind,streetMusic)
document.addEventListener('visibilitychange',streetMusic)
window.addEventListener('pagehide',()=>streetAudio.pause())

function resetLessonDialog(){
 globalThis.GrooveVictory?.cancel()
 handSession?.dispose();handSession=null
 delete box.dataset.browsing
 quiet();box.classList.remove('results','closet');endStage()
 run++;tap=null
 if(ac)ac.close()
 ac=null
}
box.onclose=()=>{
 if(box.open)return // The previous dialog closed after this one opened.
 delete box.dataset.stageShop
 resetLessonDialog()
 tour?.closed()
}
onkeydown=e=>{
 if(theater?.active||spotlight?.watching||document.querySelector('.ssDialog[open]'))return
 if(tour?.active&&!box.open){
  if(e.code==='Escape'){tour.skip();return}
  if(!tour.manual||!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return
 }
 if(document.querySelector('dialog.atlas[open],dialog.daily[open],#careerPanel[open]'))return;if(box.open){if(tap&&e.code==='Space'){e.preventDefault();if(!e.repeat)tap(e)}return}
 if(e.code==='KeyE'){if(!e.repeat)act.onclick();return}
 keys[e.code]=true;dest=null}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={};stick=[0,0]}
let pad=$('pad')
function drag(e){let a=pad.getBoundingClientRect(),x=e.clientX-a.left-a.width/2,y=e.clientY-a.top-a.height/2,n=Math.max(30,Math.hypot(x,y));stick=[x/n,y/n];pad.firstElementChild.style.transform='translate('+stick[0]*28+'px,'+stick[1]*28+'px)';dest=null}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drag(e)}
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drag(e)}
pad.onlostpointercapture=()=>{stick=[0,0];pad.firstElementChild.style.transform=''}
const ray=new T.Raycaster()
const surface=r.domElement
$('reset').onclick=()=>{yaw=0;gesture=null}
surface.onpointerdown=e=>{
 if(gesture||e.button!==0||tour?.active&&!tour.manual)return
 surface.setPointerCapture(e.pointerId)
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:yaw}
}
surface.onpointermove=e=>{
 if(gesture?.id!==e.pointerId)return
 const dx=e.clientX-gesture.x
 if(Math.hypot(dx,e.clientY-gesture.y)>7)gesture.moved=true
 if(gesture.moved)yaw=gesture.start-dx*3.8/Math.min(innerWidth,650)
}
surface.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)gesture=null}
surface.onpointerup=e=>{
 if(gesture?.id!==e.pointerId)return
 let moved=gesture.moved;gesture=null
 if(moved||box.open)return
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 if(inHall){
  const hit=ray.intersectObjects(exhibitPanels,false)[0]
  if(hit){const i=exhibitPanels.indexOf(hit.object);dest={x:wallX(i),z:.1,action:firstPanel+i};return}
 }
 if(!room&&!tour?.active&&spotlight?.hit(ray))return spotlight.open()
 if(!tour?.active&&(pickPeer()||pickLegend()||tour?.pick()))return
 if(!room&&!tour?.active){
  const slot=parcels3D.findIndex(p=>p.visible&&ray.intersectObject(p,true).length&&!blocks.some(b=>crosses(pos,p.position,b)))
  if(slot>=0)return approachGift(slot)
 }
 dest=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),new V())
 if(dest){dest.x=clamp(dest.x,inHall?-93:club?-44.5:room?84:cityBounds.x0,inHall?-67:club?-35.5:room?96:cityBounds.x1);dest.z=clamp(dest.z,inHall?-.8:club?-.85:room?-3.5:cityBounds.z0,room?5:cityBounds.z1)
 if(!room){const target=dest;dest=null;navigate(target)}}
}
const clock=new T.Clock(),clamp=T.MathUtils.clamp
// Each shoe plants at phase .59, with the two legs half a cycle apart.
const footPlant=t=>Math.floor(t/pi-2*(.59-.25))
let stepContext
const stepSounds=[]
function prepareSteps(){
 if(!sound||paused||signingOut||!window.AudioContext)return
 if(!stepContext){
  stepContext=new AudioContext()
  ;['pavement','wood'].forEach(async(surface,i)=>{
   try{
    const res=await fetch('/groove/music/step-'+surface+'.mp3')
    if(res.ok)stepSounds[i]=await stepContext.decodeAudioData(await res.arrayBuffer())
   }catch{ /* Walking stays available when audio is unavailable. */ }
  })
 }
 if(stepContext.state==='suspended')stepContext.resume().catch(()=>{})
}
for(const event of ['pointerdown','pointerup','keydown'])document.addEventListener(event,prepareSteps)
function playStep(plant){
 const buffer=stepSounds[room?1:0]
 if(!buffer||stepContext.state!=='running'||!sound||box.open||document.hidden||danceClock||signingOut||phones.visible)return
 const source=stepContext.createBufferSource(),gain=stepContext.createGain()
 source.buffer=buffer
 source.playbackRate.value=plant%2?.97:1.03
 gain.gain.value=.14
 source.connect(gain).connect(stepContext.destination)
 source.start()
}
let strideTime=0,walkMix=0
// Ground-plane body clearance. Follow the visible dancers, never the hidden battle doubles.
const clearance=1.04
function fixedDancers(){
 return inHall||club?[]:room?[npcs[2].base.position]:[npcs[0].base.position,npcs[1].base.position]
}
function streetBodies(){
 const bodies=fixedDancers()
 if(!room&&typeof spotlight!=='undefined'&&spotlight)bodies.push(...spotlight.bodies())
 if(tour?.solid)bodies.push(tour.actor.base.position)
 for(const dancer of [flux,deal,...walkers.map(w=>w.actor)])if(dancer.base.visible&&!danceClock)bodies.push(dancer.base.position)
 return bodies
}
function playerObstacles(){
 const bodies=streetBodies()
 for(const p of peers.values())if(p.actor.base.visible&&p.data.area===areaNow()&&time-lastSeen<6)bodies.push(p.actor.base.position)
 return bodies
}
function validGround(x,z){
 if(inHall)return x>=-93&&x<=-67&&z>=-.8&&z<=5
 if(club)return x>=-44.5&&x<=-35.5&&z>=-.85&&z<=5
 if(room)return x>=84&&x<=96&&z>=-3.5&&z<=5
 return inDistrict(x,z)&&!insideBlock(x,z)
}
function clearAt(x,z,bodies){
 return validGround(x,z)&&bodies.every(p=>(x-p.x)**2+(z-p.z)**2>=clearance**2)
}
// All movement steps are shorter than a body radius. Try the closest clear heading
// first, then slide along a shoulder. Guided paths may step sideways to go around.
function slideStep(p,dx,dz,bodies,guided){
 const length=Math.hypot(dx,dz)
 if(!length)return
 const x=p.x+dx,z=p.z+dz
 if(clearAt(x,z,bodies)){p.x=x;p.z=z;return}
 const hit=bodies.find(b=>(x-b.x)**2+(z-b.z)**2<clearance**2)
 if(!hit){
  if(clearAt(x,p.z,bodies))p.x=x
  else if(clearAt(p.x,z,bodies))p.z=z
  return
 }
 const side=dx*(hit.z-p.z)-dz*(hit.x-p.x)
 if(!guided&&Math.abs(side)<.04*length)return
 for(let i=1;i<=(guided?7:5);i++){
  const turn=i*Math.PI/12,c=Math.cos(turn),s=Math.sin(turn)
  for(const sign of (side>0?[-1,1]:[1,-1])){
   const scale=guided?1:c
   const tx=p.x+(dx*c-dz*s*sign)*scale,tz=p.z+(dz*c+dx*s*sign)*scale
   if(clearAt(tx,tz,bodies)){p.x=tx;p.z=tz;return}
  }
 }
}
// New arrivals can share a spawn point. Separate them once, then move continuously.
function placeDancer(base,x,z,bodies,limit){
 const p=base.position,d=Math.hypot(x-p.x,z-p.z)
 if(!base.visible||d>8||!clearAt(p.x,p.z,bodies)){
  if(clearAt(x,z,bodies)){p.set(x,0,z);return}
  for(let r=1.1;r<=5;r+=.55)for(let i=0;i<12;i++){
   const a=i*Math.PI/6,tx=x+r*Math.cos(a),tz=z+r*Math.sin(a)
   if(clearAt(tx,tz,bodies)){p.set(tx,0,tz);return}
  }
  return
 }
 // Hold a stable spot beside an occupied destination instead of circling it.
 if(d<.001||bodies.some(b=>Math.hypot(x-b.x,z-b.z)<clearance&&Math.hypot(p.x-b.x,p.z-b.z)<=clearance+.08))return
 const step=Math.min(.28,limit,d)/d
 slideStep(p,(x-p.x)*step,(z-p.z)*step,bodies,true)
}
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
let throttle=0,followX=0,followZ=0,lastPracticeFrame=-1,stagePull=0
// The reference starts at 20.00 s, nine motion frames before the first
// plant at 20.33 s. Lead into it from the count-in, then let the last step
// settle rather than wrapping the exit into the opening pose.
function topRockBeat(u){
 const pickup=9/16
 if(u<=31)return Math.max(0,u+pickup)
 const t=Math.min(1,u-31)
 return 31+pickup+(1-pickup)*t*(2-t)
}
function practiceDance(actor,clip,u){
 // Start each study's pickup during the count-in at the lesson tempo.
 const pickup=clip.pickup??9/16
 const intro=Math.max(0,Math.min(1,(u+pickup+.75)/.75))
 if(clip.wrists&&intro<1)for(const {wrist} of actor.limbs)wrist.quaternion.identity()
 if(intro<1){
  if(actor.rig)playAction(actor,9,u)
  else actor.animate(u*pi/2,false,true)
 }
 if(intro>0){
  const last=clip.beats*(clip.size-1)/clip.size
  playClip(clip.rig,clip,Math.min(last,clip.wrists?Math.max(0,u+pickup):topRockBeat(u)),intro*intro*(3-2*intro))
 }
}
function renderStudio(w,h,split){
 const practice=split&&handClip
 const framing=practice?.wrists?5.68:practice?5.27:3.98
 const d=Math.max(5.65,framing*h/w)*Math.max(1,cast[0].base.scale.y)
 lens.aspect=w/h;lens.position.set(90,1.65,-1+d);lens.lookAt(90,1.28,-1)
 lens.near=d-1.3;lens.setViewOffset(w,h,split?0:.205*w,-.005*h,w,h)
 if(practice)practiceDance(cast[0],handClip,danceClock())
 else performMove(cast[0],split?activeDance(state):studio,danceClock())
 r.render(s,lens)
}
function loop(){
 streetMusic()
 // Preserve heartbeats and the shared clock. Don't render an unseen city behind the screening.
 if(theater?.seated&&!paused){
  clock.getDelta()
  requestAnimationFrame(loop)
  return
 }
 if(spotlight&&(paused||signingOut||danceClock||document.hidden||box.open&&!$('itemView')&&!box.dataset.stageShop)){
  spotlight.hush()
  if(spotlight.watching)spotlight.stopWatch()
 }
 for(const g of parcels3D)if(g.visible){
  g.position.y=.21+.12*Math.sin(time*3)
  g.rotation.y=time*.85
 }
 if(paused)return
 let dt=Math.min(.05,clock.getDelta());time+=dt
 for(const effect of welcomeEffects.values())effect.frame(motionSafe.matches?0:time)
 if(box.open&&(box.classList.contains("results")||$('gdVictory')?.open||$('moveAward')?.open)){danceResult();requestAnimationFrame(loop);return}
 // While practicing, skip offscreen city movement, projections and NPC animations.
 if(danceClock&&box.classList.contains('handStage')){
  // Keep the lanes on every display frame. Limit the background avatar to
  // 30 fps while the music cues and count-in are playing on mobile.
  const now=performance.now()
  if(danceClock()>=0||now-lastPracticeFrame>=1000/30-1){
   lastPracticeFrame=now
   showTown(true)
   renderStudio(innerWidth,innerHeight,true)
  }
  requestAnimationFrame(loop)
  return
 }
 let x=stick[0]+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),z=stick[1]+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp))
 const sn=Math.sin(yaw),cs=Math.cos(yaw)
 ;[x,z]=[cs*x+sn*z,cs*z-sn*x]
 if(dest){x=dest.x-pos.x;z=dest.z-pos.z}
 const oldX=pos.x,oldZ=pos.z,dist=Math.hypot(x,z)
 const bodies=dist>.12?playerObstacles():[]
 // A destination occupied by another dancer is reached from the edge of their space.
 const occupiedTarget=dest&&dist<=1.24&&bodies.some(p=>Math.hypot(p.x-dest.x,p.z-dest.z)<clearance)
 const remaining=dist-(dest?.stopAt||(occupiedTarget?1.13:0))
 walk=!box.open&&remaining>.12
 // Keep guided paths at their authored speed. A light thumb press gives a walk.
 const targetSpeed=walk?(dest?1:clamp(.22+.78*dist,0,1)):0
 throttle=dest?targetSpeed:throttle+(targetSpeed-throttle)*(1-Math.exp(-dt*(walk?12:19)))
 if(walk){
 cup.visible=false
 const step=Math.min(remaining,dt*5.6*throttle)/dist
 slideStep(pos,x*step,z*step,bodies,!!dest)
 const dx=pos.x-oldX,dz=pos.z-oldZ
 const delta=(dx||dz?Math.atan2(dx,dz):Math.atan2(x,z))-you.base.rotation.y
 you.base.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-18*dt))
 }else if(dest&&!box.open&&(!dest.ready||dest.ready(dt))){let {action,teach,arrive}=dest;dest=null;if(arrive)arrive();else interact(action,teach)}
 $('reset').hidden=Math.abs(Math.sin(yaw/2))<.005
 directions(sn,cs)
 near=null
 let nearest=inHall?3.7:2.45
 points.forEach(([px,pz],i)=>{if(i>=giftIndex&&!parcels3D[i-giftIndex].visible)return;if(unavailable(i))return;let d=Math.hypot(pos.x-px,pos.z-pz);if(d<nearest){near=i;nearest=d}})
 act.hidden=!inHall&&(near===null||near===3);act.textContent=near===null?(inHall?'Start gallery tour →':''):(goalStudio!=null&&near===entries[goalStudio]?'Enter '+studioNames[goalStudio]+' Studio':points[near][2])+'  →'
 if(tour?.solid){
  const p=tour.actor.base.position,d=Math.hypot(pos.x-p.x,pos.z-p.z)
  if(d<Math.min(2.15,nearest)){nearest=d;near=-3;act.hidden=false;act.textContent='Ask Jazzy →'}
 }
 for(const [dancer,id,title] of [[flux,-1,'Talk to Backpack →'],[deal,-2,'Battle Dead Fool →']]){
  if(!dancer.base.visible||danceClock)continue
  const p=dancer.base.position,d=Math.hypot(pos.x-p.x,pos.z-p.z)
  if(d<Math.min(1.95,nearest)&&!blocks.some(b=>crosses(pos,p,b))){
   nearest=d;near=id;act.hidden=false;act.textContent=title
  }
 }
 if(theater&&!room&&!tour?.active&&Math.hypot(pos.x+8.5,pos.z-30.3)<Math.min(2.45,nearest)){
  near=-5;act.hidden=false;act.textContent='Showtimes →'
 }
 if(spotlight&&!room&&!tour?.active&&Math.hypot(pos.x-spotlight.mc.x,pos.z-spotlight.mc.z)<Math.min(2.45,nearest)){
  near=-4;act.hidden=false;act.textContent='Ask MC Hype →'
 }
 act.toggleAttribute('data-theater',near===-5)
 act.classList.toggle('mirrorLabel',near===avatarPoint)
 const traveled=walk?Math.hypot(pos.x-oldX,pos.z-oldZ):0
 const oldPlant=footPlant(strideTime)
 strideTime+=traveled*pi/1.18
 if(traveled>0&&traveled<.4&&footPlant(strideTime)!==oldPlant)playStep(footPlant(strideTime))
 walkMix+=((traveled>.0001?1:0)-walkMix)*(1-Math.exp(-dt*17))
 if((club||!room&&onStage(pos))&&!box.open&&walkMix<=.01)performMove(you,activeDance(state),club?time*1.75:plazaBeat)
 else you.animate(walkMix>.01?strideTime:time*(phones.visible?4:2),walkMix>.01,box.open||phones.visible,walkMix)
 if(cup.visible){
  const hand=you.limbs[1]
  hand.arm.rotation.set(-.16,0,.26)
  hand.low.rotation.x=-1.24
  cup.rotation.x=1.4
  cup.rotation.z=-.26
 }
 plazaDancers(dt)
 for(let i=2;i<npcs.length;i++)npcs[i].animate(time*4+i*2,false,true)
 const mobile=cam.aspect<1
 const wideShot=mobile&&!room&&onStage(pos)?2.65:0
 stagePull=reduceMotion||room?wideShot:stagePull+(wideShot-stagePull)*(1-Math.exp(-dt*4))
 const cinemaView=theater&&!room&&cs<-.84?clamp((5-Math.hypot(pos.x+8.5,pos.z-30.3))/2,0,1):0
 const d=(mobile?10.4:8.3)+stagePull+(mobile?cinemaView:0)
 // Damped chase camera, including a small look into the direction of travel.
 const moving=!reduceMotion&&!room&&traveled>0&&traveled<.4,blend=1-Math.exp(-dt*6.8)
 if(room||traveled>.4){followX=followZ=0}
 followX+=((moving?(pos.x-oldX)/Math.max(.001,dt):0)-followX)*blend
 followZ+=((moving?(pos.z-oldZ)/Math.max(.001,dt):0)-followZ)*blend
 const pull=.101*Math.hypot(followX,followZ)
 cam.position.set(pos.x+sn*(d+pull)-followX*.042,(mobile?6:5.05)+pull*.22,pos.z+cs*(d+pull)-followZ*.042)
 cam.lookAt(pos.x-sn*3.8+followX*.128,1.54+cinemaView*(mobile ? .3 : 1.25),pos.z-cs*3.8+followZ*.128)
 cam.near=room?d-1.05:Math.max(.4,d*.54);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 tour?.frame(dt)
 if(spotlight){
  if(spotlight.watching){
   const range=Math.max(9.5,4.93/(Math.tan(cam.fov*pi/360)*cam.aspect))
   cam.position.set(15.5,3.05,74.6+range)
   cam.lookAt(15.5,2.05,73.4)
   cam.near=range*.52;cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  const indoor=room||box.open&&!!($('itemView')||box.dataset.stageShop)
  const sleep=paused||signingOut||document.hidden
  const quiet=!!(sleep||theater?.active||tour?.active||battle||danceClock||room||box.open&&!indoor)
  spotlight.update({pos,cam,yaw,time,x:pos.x,z:pos.z,indoor,sleep,quiet,
   nearMC:near===-4,clear:!room&&!box.open&&!document.querySelector('dialog[open]'),
   sound,music:streetEnabled,distance:Math.hypot(pos.x-15.5,pos.z-73)})
 }
 showTown()
 if(!room&&!battle)drawCommons?.(spotlight?.viewpoint||pos,cam.position,reduceMotion?0:plazaBeat)
 positionLessons()
 if(!studioButton.hidden)rankFrame()
 tags.forEach((b,i)=>{
 if(b===studioButton)return
 if(inHall){b.hidden=true;return}
 if(i>=giftIndex&&!parcels3D[i-giftIndex].visible){b.hidden=true;return}
 const west=extendedStudios&&i>hallEntry&&i<firstPanel
 let [px,pz]=points[i],v=new V(px,west?5.15:i?2.68:2.35,pz).project(cam)
 // Nearby shops face one another. Do not float a tag over the avatar when
 // the building behind them has already faded out for the chase camera.
 if(extendedStudios&&i>=avatarPoint&&i<firstPanel&&sn*(px-pos.x)+cs*(pz-pos.z)>1.5){b.hidden=true;return}
 b.hidden=(!room&&(Math.hypot(pos.x-px,pos.z-pz)>19||blocks.some(b=>crosses(pos,{x:px,z:pz},b))))||unavailable(i)||v.z< -1||v.z>1||Math.abs(v.x)>1.18||Math.abs(v.y)>.86||near===i
 b.style.left=clamp((1+v.x)*innerWidth/2,70,innerWidth-70)+'px';b.style.top=clamp((1-v.y)*innerHeight/2,innerHeight<510?99:112,innerHeight-90)+'px'
 })
 if(theater){
  const distance=Math.hypot(pos.x+8.5,pos.z-30.3)
  if(time>=nextMarquee&&!room){theater.street();nextMarquee=time+.5}
  theaterTag.hidden=room||box.open||tour?.active||distance<5||distance>21||theater.active||spotlight?.watching
  if(!theaterTag.hidden){
   const v=theaterAnchor.set(-8.5,7.1,30.3).project(cam)
   theaterTag.hidden=v.z< -1||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>.89||blocks.some(b=>crosses(pos,landmarks[3],b))
   theaterTag.style.left=(1+v.x)*innerWidth/2+'px'
   theaterTag.style.top=(1-v.y)*innerHeight/2+'px'
  }
 }
 updateLegends(dt)
 renderPeer(dt)
 if(!room&&!box.open&&!danceClock&&!tour?.active){
  // Street labels share one layer with Jazzy and visiting dancers. Reserve
  // nameplates first, then fit the nearest labels beside their projected anchors.
  const occupied=[],ceiling=menuHeight+innerHeight*(innerHeight<=510 ? .02 : .04)+2
  const measure=el=>{
   // Read layout only on first appearance, resize or label changes.
   let size=el._tagSize
   if(!size||size.w!==innerWidth||size.h!==innerHeight||size.text!==el.textContent){
    const {width,height,left,bottom}=el.getBoundingClientRect()
    size=el._tagSize={w:innerWidth,h:innerHeight,text:el.textContent,r:width/2,height,x:left+width/2,y:bottom}
   }
   const x=el.style.left?parseFloat(el.style.left):size.x,y=el.style.top?parseFloat(el.style.top):size.y
   return {el,x,y,r:size.r,height:size.height}
  }
  const joystick=measure(pad)
  if(joystick.r)occupied.push(joystick)
  if(!act.hidden)occupied.push(measure(act))
  if(!selfTag.hidden)occupied.push(measure(selfTag))
  for(const {tag} of peers.values())if(!tag.hidden)occupied.push(measure(tag))
  const labels=[...$('labels').children].filter(el=>!el.hidden).map(measure)
  for(const label of labels.sort((a,b)=>b.y-a.y)){
   const {el,r,height}=label
   const x=label.x=clamp(label.x,r+4,innerWidth-r-4)
   const y=label.y=clamp(label.y,ceiling+height,innerHeight-82)
   const fits=(u,v)=>!occupied.some(p=>Math.abs(u-p.x)<r+p.r+5&&v>p.y-p.height-7&&v-height<p.y+7)
   if(!fits(x,y)){
    // Each free interval starts or ends at a neighboring label's edge.
    const xs=[x],ys=[y,ceiling+height]
    for(const p of occupied){
     xs.push(p.x-p.r-r-5,p.x+p.r+r+5)
     ys.push(p.y-p.height-7,p.y+height+7)
    }
    let best=Infinity
    for(const v of ys)for(const u of xs){
     if(u<r+4||u>innerWidth-r-4||v<ceiling+height||v>innerHeight-82)continue
     const cost=Math.abs(u-x)*1.25+Math.abs(v-y)*(v>y?1.5:1)
     if(cost<best&&fits(u,v)){best=cost;label.x=u;label.y=v}
    }
   }
   el.style.left=label.x+'px';el.style.top=label.y+'px'
   occupied.push(label)
  }
 }
 if(danceClock){
 const w=innerWidth,h=innerHeight
 if(battle)streetView(w,h,danceClock());else{
 renderStudio(w,h,false)}
 }else if(box.open&&box.classList.contains("closet"))showMirror()
 else if(spotlight?.watching){
  const obscuring=[you,flux,deal,...Array.from(peers.values(),p=>p.actor)].filter(a=>a.base.visible)
  for(const a of obscuring)a.base.visible=false
  r.render(s,cam)
  for(const a of obscuring)a.base.visible=true
 }else r.render(s,cam)
 requestAnimationFrame(loop)
}
$('account').onclick=()=>{
 if(box.open)return
 dest=null;keys={};stick=[0,0]
 box.innerHTML='<small>PRIVATE PREVIEW</small><h2>Account</h2><p id="who" style="overflow-wrap:anywhere"></p><p role="status" id="cloud" style="color:#72ffdf"></p><button id="editLook" class="mirrorLabel">'+avatarLabel+'</button><button id="audioToggle"></button><br><button id="swap" class="gold">Switch Account</button><button id="out">Sign Out</button><button id="dismiss">Back to city</button>'
 $('who').textContent=guest?myName+' · Guest player':(myName?myName+' · ':'')+initial.email
 const historyButton=document.createElement('button')
 historyButton.textContent='🎁 Gift history'
 historyButton.onclick=giftHistory
 $('editLook').after(historyButton)
 if(tour)tour.account(historyButton)
 if(welcomeGift.item||welcomeGift.unavailable){
  const toggle=document.createElement('button')
  historyButton.before(toggle)
  const label=()=>{
   toggle.textContent=welcomeGift.unavailable?'Reload welcome gift':(wearingGift()?'Take off ':guest||welcomeGift.saved?'Wear ':'Save ')+rewardNames[welcomeGift.item]
  }
  label()
  toggle.onclick=async()=>{
   toggle.disabled=true
   toggle.textContent='Updating gift…'
   const action=welcomeGift.unavailable?'status':wearingGift()?'hide':!guest&&!welcomeGift.saved?'claim':'wear'
   try{
    const result=await giftAction(action).catch(async err=>{
     const latest=await giftAction('status')
     if(!latest.item||action==='claim'&&!latest.saved||action==='wear'&&!latest.wearing||action==='hide'&&latest.wearing)throw err
     return latest
    })
    if(!result.item){toggle.hidden=true;toast('No welcome gift available.')}
    welcomeGift=result;applyStyle();label()
   }catch{toggle.textContent='Gift unavailable · Retry'}
   finally{toggle.disabled=false}
  }
 }
 const audioToggle=$('audioToggle')
 const musicToggle=document.createElement('button')
 audioToggle.after(musicToggle)
 function labelMusic(){
  musicToggle.textContent='Background music '+(streetEnabled?'on':'off')
  musicToggle.setAttribute('aria-pressed',String(streetEnabled))
 }
 labelMusic()
 musicToggle.onclick=()=>{
  streetEnabled=!streetEnabled
  sessionStorage.setItem('groove.music',streetEnabled?'on':'off')
  labelMusic()
 }
 function updateAudio(){audioToggle.textContent=sound?'♫ Sound on':'♫ Sound off';audioToggle.setAttribute('aria-pressed',String(sound))}
 updateAudio()
 audioToggle.onclick=()=>{sound=!sound;player.muted=!sound;updateAudio()}
 $('editLook').onclick=()=>{box.addEventListener('close',wardrobe,{once:true});box.close()}
 const cloud=$('cloud'),swap=$('swap'),out=$('out'),dismiss=$('dismiss')
 let leaving=false
 function reflect(){
 if(leaving||!box.open)return
 cloud.textContent=guest?'Guest progress lasts until you close this tab. Sign in to keep it and choose your dancer name. Guest battles are unranked.':blocked?'Newer cloud save available. Close and reload.':pending?'Saving…':dirty?'Unsaved changes. Close and tap the save indicator to retry.':'✓ Progress saved to cloud'
 swap.disabled=out.disabled=blocked||pending||dirty
 }
 box.showModal();reflect()
 const timer=setInterval(reflect,200)
 box.addEventListener('close',()=>clearInterval(timer),{once:true})
 dismiss.onclick=()=>box.close()
 async function leave(switching){
 if(leaving||blocked||pending||dirty)return
 leaving=true;await careerSaving;audioToggle.disabled=$('editLook').disabled=swap.disabled=out.disabled=dismiss.disabled=true
 cloud.textContent='Signing out…'
 try{
 const {csrfToken}=await (await fetch('/api/auth/csrf',{cache:'no-store'})).json()
 if(!csrfToken)throw Error()
 activity?.stop()
 signingOut=true
 clearTimeout(nextPoll)
 sequence++
 try{await claim('release')}catch{ /* Sign-out still takes priority if offline. */ }
 const r=await fetch('/api/auth/signout',{method:'POST',headers:{'X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken,callbackUrl:location.origin+'/groove'})})
 if(!r.ok||!(await r.json()).url)throw Error()
 location.replace(switching?'/groove?switch=1':'/groove')
 }catch{clearInterval(timer);cloud.textContent='Could not confirm sign-out. Reload to check.';dismiss.disabled=false;dismiss.textContent='Reload';dismiss.onclick=()=>location.reload()}
 }
 if(guest){
  swap.textContent='Sign in to save progress'
  swap.onclick=signInGuest
  out.textContent='End guest session'
  out.onclick=()=>{
   if(!confirm('Discard this tab’s guest progress?'))return
   clearGuest()
   location.replace('/groove')
  }
  return
 }
 swap.onclick=()=>leave(true);out.onclick=()=>leave(false)
}

const rivalFit=customize(cast[3]),rivalJacket=jacket(cast[3])
// Two fictional tribute dancers share the server's rotating crew schedule.
const tributeNames=['Skip','Pulse','Orbit','Tempo','Echo','Prism']
const crewVisitsEnabled=false
const walkers=!crewVisitsEnabled?[]:[
 [[-2,3],[0,3],[0,11],[-16.5,11],[-16.5,3]],
 [[8,26.5],[27.5,26.5],[27.5,11],[15,11],[15,26.5]]
].map(path=>{
 const actor=dancer(...path[0],gold,'#af6349',navy)
 actor.base.visible=false
 const tag=document.createElement('button')
 tag.hidden=true
 tag.style.setProperty('--c',gold)
 $('labels').append(tag)
 return {path,actor,tag,fit:customize(actor),step:1,stride:0}
})
let visits=null,rotateAt=0,loadingVisits=false,startingVisit=false
function guestVisitor(){
 if(!guest)return
 try{
  const id=localStorage.getItem('crewVisitor')||crypto.randomUUID()
  localStorage.setItem('crewVisitor',id)
  return id
 }catch{return tabId}
}
async function visitRequest(crew=null,day=null){
 const res=await fetch(guest?'/groove/guest/legends':'/groove/legends',{
  method:'POST',headers:gameHeaders,signal:AbortSignal.timeout(12000),
  body:JSON.stringify({visitor:guestVisitor(),ownerKey:initial.ownerKey,crew,day,revision:guest?energyNow(state.energy,Date.now()):revision})
 })
 if(res.status===423)pauseGame()
 if(!res.ok)throw Error()
 const info=await res.json()
 if(info.active?.length!==2||!info.used)throw Error()
 visits=info
 rotateAt=Date.now()+info.seconds*1000
 walkers.forEach((w,i)=>{
  const k=info.active[i]
  if(w.crew!==k){
   w.crew=k
   w.fit({...defaults,...starters[k].style})
  }
  w.tag.textContent=(info.used.includes(k)?'✓ ':'★ ')+tributeNames[k]
  w.tag.onclick=()=>visitBattle(k)
 })
 return info
}
async function refreshVisits(){
 if(!crewVisitsEnabled)return
 if(paused||document.hidden||loadingVisits||startingVisit||Date.now()<rotateAt)return
 loadingVisits=true
 try{await visitRequest()}catch{rotateAt=Date.now()+15000}
 finally{loadingVisits=false}
}
if(crewVisitsEnabled){
 refreshVisits()
 setInterval(refreshVisits,1000)
 document.addEventListener('visibilitychange',refreshVisits)
}
// Shared district clock. A change of room crosses the Vinyl Club doorway.
const fluxRoute=[
 [2,4,13],[5,-3.45,0],[-40,4,0,true],[-41.6,1,20,true],[-40,4,0,true],[5,-3.45,0],
 [8,9,8],[0,11,0],[0,25,0],[-8.5,25,0],[-8.5,22.8,23],[-8.5,26,0],
 [8,26,9],[15,26,0],[15,42,10],
 ...(extendedStudios?[[6.5,43,0],[6.5,54,8],[6.5,73.4,0],[12.4,73.4,15],[6.5,73.4,0],[6.5,43,0]]:[]),
 [0,42,0],[0,26,0],[-16.5,26,0],[-16.5,10,8],[-4,10,0]
]
// Plaza, café patio, Hall of Fame, south alley, shops, Vinyl Club and back.
const dealRoute=[
 [-2,4.5,13],[-7,10,0],[-16.5,11,0],[-16.5,24,0],[-7.1,23.8,12],
 [0,26,0],[8.5,29.3,11],[15,26,0],[15,41,0],[27.5,41,9],
 ...(extendedStudios?[[43.5,43,0],[56.5,40.5,10],[62.5,35,0],[62.5,26.5,0],[70.5,24,9],[62.5,26.5,0],[43.5,26.5,0]]:[]),
 [27.5,25,0],
 [20.5,24,10],[15,24,0],[15,11,0],[8,8,9],[5,-3.45,0],
 [-40,4,0,true],[-38,1.5,16,true],[-40,4,0,true],[5,-3.45,0],[2,-1.6,0]
]
function patrol(route,speed){
 let period=0,distance=0
 const legs=route.map(([x,z,wait,inside=false],j)=>{
  const [tx,tz,,next=false]=route[(j+1)%route.length]
  const length=inside===next?Math.hypot(tx-x,tz-z):0,duration=length/speed
  const leg={x,z,wait,inside,tx,tz,yaw:Math.atan2(tx-x,tz-z),duration,distance}
  period+=wait+duration
  distance+=length
  return leg
 })
 function visit(now){
  let t=now/1000%period
  for(const l of legs){
   const {x,z,inside,wait,yaw,duration,tx,tz}=l
   if(t<wait)return {x,z,inside,walking:false,elapsed:t,wait}
   t-=wait
   if(t<duration)return {x:x+(tx-x)*t/duration,z:z+(tz-z)*t/duration,inside,walking:true,yaw,stride:(l.distance+t*speed)*Math.PI/1.18}
   t-=duration
  }
  return {...legs[0],elapsed:0,walking:false}
 }
 return {period,visit}
}
const backpackPatrol=patrol(fluxRoute,1.85),fluxPeriod=backpackPatrol.period
const deadPatrol=patrol(dealRoute,1.9)
function fluxVisit(now){return backpackPatrol.visit(now)}
function dealVisit(now){return deadPatrol.visit(now)}
const flux=dancer(0,0,gold,'#af6349',navy),fluxTag=document.createElement('button')
function outfitFlux(actor){
 const {body,limbs,jacketFit}=actor
 customize(actor)({...defaults,look:1,build:0,height:0,skin:5,hair:3,hairTone:0,hat:1,outfit:0,kitTone:7,shoes:1,chain:0})
 // Keep the short crop local to Flux, including the taper behind his ears.
 actor.scalp.visible=false
 actor.head.children[2].visible=false
 const crop=tailor(actor.head,'#71543b',[
  [-.098,.068,.045,-.095],[-.065,.112,.077,-.088],[-.012,.132,.114,-.056],
  [.046,.138,.148,-.024],[.081,.136,.168,-.008],[.113,.125,.151,-.005],
  [.147,.105,.131,-.004],[.175,.073,.09,-.002],[.19,0,0]
 ],.004)
 const geo=crop.geometry=crop.geometry.clone(),v=geo.attributes.position
 const colors=[]
 for(let j=0;j<v.count;j++){
  const y=v.getY(j),fade=clamp((y+.055)/.17,0,1)
  const tint=1+.95*(1-fade)**2
  colors.push(tint,tint,tint)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 crop.material=crop.material.clone()
 crop.material.vertexColors=true
 const cotton='#c6c5cc',strap='#141523',accent='#48ffd7'
 jacketFit.visible=false
 tailor(body,cotton,[[-.104,.291,.197],[-.083,.298,.201],[.03,.293,.197],[.16,.269,.179],[.37,.28,.18],[.51,.288,.178],[.61,.289,.153],[.663,.243,.121],[.708,.116,.106]],.016)
 tailor(body,'#a3a1ab',[[.695,.133,.115],[.723,.114,.104]])
 const pack=group(body,0,0,-.264)
 tailor(pack,strap,[[.024,.17,.085],[.055,.238,.114],[.16,.259,.145],[.47,.244,.129],[.61,.217,.098],[.678,.134,.06],[.69,0,0]])
 B(pack,'#303043',0,.212,-.132,.405,.22,.072)
 B(pack,strap,0,.292,-.172,.416,.024,.012)
 B(pack,accent,.134,.255,-.187,.018,.065,.012)
 function cord(radius,points){
  const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  shape(body,new T.TubeGeometry(curve,22,radius,8,false),strap,0,0,0,1,1,1)
 }
 cord(.014,[[-.07,.64,-.28],[-.055,.73,-.27],[.055,.73,-.27],[.07,.64,-.28]])
 for(const {arm,low,i} of limbs){
  arm.children.filter(m=>m.isMesh).forEach(m=>m.visible=false)
  low.children[0].visible=false
  low.children.filter(m=>m.geometry===tube).forEach(m=>m.visible=false)
  tailor(arm,cotton,[[-.272,.122,.134],[-.254,.127,.136],[-.136,.115,.128],[.018,.122,.119],[.08,.078,.082],[.09,0,0]],.013)
  tailor(arm,actor.face.material.color,[[-.44,.053,.06],[-.38,.078,.081],[-.21,.088,.089]])
  tailor(low,actor.face.material.color,[[-.38,.048,.052],[-.3,.053,.061],[-.11,.078,.084],[.013,.078,.08],[.055,.054,.063]])
  cord(.032,[[i*.18,.56,-.26],[i*.18,.689,-.09],[i*.175,.69,.071],[i*.17,.537,.161],[i*.19,.368,.156],[i*.271,.194,.051],[i*.247,.128,-.16],[i*.2,.16,-.24]])
  B(body,accent,i*.18,.464,.19,.054,.021,.01)
 }
}
outfitFlux(flux)
cast.push(flux)
flux.base.visible=false
fluxTag.hidden=true
fluxTag.textContent='Backpack · Talk'
fluxTag.style.setProperty('--c',mint)
$('labels').append(fluxTag)
const fluxSources=[
 ['Inside Edition','https://www.insideedition.com/23495-meet-backpack-kid-the-teen-who-stole-the-show-during-katy-perrys-snl-performance'],
 ['Scholastic News','https://sn3.scholastic.com/pages/news/2018-19/a-look-back-at-2018.html?language=english']
]
const fluxQuestions=[
 ['How did you get the name Backpack Kid?', 'I wore a backpack when I danced on Saturday Night Live. After that, people online started calling me the Backpack Kid.',0],
 ['Where did you dance on TV?', 'I was 15 when I danced on Saturday Night Live in 2017. Katy Perry was performing “Swish Swish.”',0],
 ['What was in your backpack?', 'I packed a water bottle, a phone charger and a few fidget spinners. The extra weight kept my backpack from bouncing around.',0],
 ['How did Katy Perry find you?', 'Someone recommended my Instagram page to Katy. She reached out to me the week of the show.',0],
 ['What inspired your dance style?', 'I like mixing comedy and dance. I was just having fun trying out moves when I came up with my version of the Floss.',1],
 ['Why do you think the Floss caught on?', 'I think figuring it out is half the fun. Once you get the hang of it, you’ve got a move you can show your friends.',1]
]
let lastFluxPair=[]
function challengeFlux(){
 if(box.open&&!$('fluxCafe'))return
 // Draw once per chat, without replacement or repeats from the preceding chat.
 const pool=fluxQuestions.filter(q=>!lastFluxPair.includes(q))
 const pick=()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 lastFluxPair=[pick(),pick()]
 const remaining=new Set(lastFluxPair)
 function draw(answer){
  const left=remaining.size
  popup('Backpack · '+(left?left+' question'+(left===1?'':'s')+' left':'Chat complete'),'The Floss',answer?.[1]||'I’m Backpack! Ask me two questions or challenge me to four bars. I score 80–95.','Battle · 15 stamina',()=>{
   if(club){stopMusic();change(false)}
   lesson(0,4)
  })
  const list=document.createElement('div')
  list.className='fluxChat'
  const credit=document.createElement('small')
  const song=signatureBattle(instrumentals,4)
  credit.textContent=(song?'♫ '+song.title+' · Katy Perry (Live on SNL) · '+song.bpm+' BPM. ':'')+'Beat Backpack Kid to unlock Floss. A fictional retelling of the Backpack Kid’s story.'
  credit.style.cssText='font:12px/1.35 system-ui;letter-spacing:normal;text-transform:none;color:#cbc3dd'
  list.append(credit)
  if(answer){
   const [name,url]=fluxSources[answer[2]],source=document.createElement('a')
   source.href=url;source.textContent='Interview · '+name;source.target='_blank';source.rel='noopener noreferrer'
   list.append(source)
  }
  for(const q of remaining){
   const b=document.createElement('button')
   b.textContent=q[0]
   b.onclick=()=>{if(b.isConnected&&remaining.delete(q))draw(q)}
   list.append(b)
  }
  $('go').before(list)
  $('back').textContent='End chat'
  box.scrollTop=0
 }
 draw()
}
fluxTag.onclick=challengeFlux
function updateFlux(dt){
 const visit=fluxVisit(Date.now()),{inside,walking,yaw,stride}=visit,base=flux.base
 fluxTag.hidden=true
 if(battle===4)return
 if(!(inside?club:!room)||battle||danceClock){base.visible=false;return}
 placeDancer(base,visit.x,visit.z,[pos,...fixedDancers()],dt*2.6)
 base.visible=true
 const {x,z}=base.position
 base.rotation.y=walking?yaw:Math.atan2(pos.x-x,pos.z-z)
 if(walking){
  flux.body.parent.position.x=0
  flux.animate(stride,true,false,1)
 }else flossMove(flux,time*1.85)
 if(box.open||Math.hypot(pos.x-x,pos.z-z)>17||blocks.some(b=>crosses(pos,base.position,b)))return
 const v=new V(x,2.65,z).project(cam)
 if(Math.abs(v.x)>.93||Math.abs(v.y)>.8||Math.abs(v.z)>1)return
 fluxTag.style.left=clamp((1+v.x)*innerWidth/2,75,innerWidth-75)+'px'
 fluxTag.style.top=clamp((1-v.y)*innerHeight/2,112,innerHeight-80)+'px'
 fluxTag.hidden=false
}
const deal=dancer(0,0,gold,'#af6349',navy)
deal.base.visible=false
customize(deal)({...defaults,skin:0,look:1,hair:1,hairTone:1,hat:0,outfit:0,kitTone:2,shoes:1,chain:0})
const racingRed='#ce2234',carbon='#191b27',visorTrim='#76fbf1'
deal.jacketFit.children[0].material.color.set(racingRed)
// A single wraparound smoke visor, vented ear pieces and a contrasting crown stripe.
for(const child of [...deal.head.children])child.visible=false
tailor(deal.head,racingRed,[[-.18,.08,.1,.024],[-.13,.144,.171,.018],[.03,.166,.195],[.118,.155,.18],[.18,.111,.134],[.21,.056,.068],[.216,0,0]])
tailor(deal.head,carbon,[[-.071,.165,.191,.012],[-.048,.177,.212,.014],[.061,.178,.216,.01],[.093,.161,.203,.006]])
tailor(deal.head,visorTrim,[[.048,.18,.218,.01],[.058,.18,.218,.01]])
B(deal.head,carbon,0,-.119,.188,.141,.058,.02)
const crown=new T.CatmullRomCurve3([[0,.092,.202],[0,.18,.136],[0,.217,0],[0,.18,-.136],[0,.096,-.189]].map(p=>new V(...p)))
shape(deal.head,new T.TubeGeometry(crown,16,.014,8,false),carbon,0,0,0,1,1,1)
for(const {arm,low,leg,shin,foot,i} of deal.limbs){
 S(deal.head,carbon,i*.17,0,0,.052,.15,.137)
 S(deal.head,racingRed,i*.19,0,0,.032,.105,.102)
 arm.children.find(m=>m.isMesh).material.color.set(racingRed)
 C(arm,carbon,0,-.12,0,.227,.105,.249)
 low.children[0].material.color.set(carbon)
 low.children.filter(m=>m.isMesh&&m.position.y<-.36).forEach(m=>m.material.color.set(carbon))
 C(low,racingRed,0,-.208,0,.174,.093,.17)
 leg.getObjectByName('trouser').material.color.set(racingRed)
 shin.children[0].material.color.set(carbon)
 S(shin,carbon,0,-.032,.089,.215,.237,.112)
 C(shin,racingRed,0,-.32,0,.222,.18,.219)
 foot.children[0].material.color.set(carbon)
 const curve=new T.CatmullRomCurve3([[i*.22,.6,.103],[i*.172,.486,.148],[i*.012,.33,.174]].map(p=>new V(...p)))
 shape(deal.jacketFit,new T.TubeGeometry(curve,12,.039,8,false),carbon,0,0,0,1,1,1)
}
tailor(deal.jacketFit,carbon,[[.024,.272,.188],[.112,.27,.18]])
B(deal.jacketFit,visorTrim,0,.068,.19,.101,.041,.012,true)
cast.push(deal)
// Clip units are half-beats. Only the dance loops in town, excluding the intro.
// Vertices are bone-local. Each pose is absolute, so no rest transforms are needed.
function decodeDealRig(bytes){
 const samples=8,introFrames=13*samples,danceFrames=64*samples
 const v=new DataView(bytes),word=i=>v.getUint32(i,true)
 const count=word(4),joints=word(8),frames=word(12),groups=[word(16),word(20),word(24)]
 const total=groups.reduce((a,b)=>a+b,0)
 if(word(0)!==0x30324447||!count||count>65535||frames!==introFrames+danceFrames||joints!==15||28+13*count+2*total+14*joints*frames!==bytes.byteLength)throw Error('Invalid dancer asset')
 let cursor=28
 const short=()=>{cursor+=2;return v.getInt16(cursor-2,true)}
 const g=new T.BufferGeometry()
 const xyz=new Float32Array(count*3),norm=new Float32Array(count*3),rgb=new Float32Array(count*3)
 const joint=new Uint16Array(count*4),weights=new Float32Array(count*4)
 for(let i=0;i<count;i++){
  for(let j=0;j<3;j++)xyz[i*3+j]=short()/16000
  for(let j=0;j<3;j++)norm[i*3+j]=v.getInt8(cursor++)/127
  for(let j=0;j<3;j++)rgb[i*3+j]=(v.getUint8(cursor++)/255)**2.2
  joint[4*i]=v.getUint8(cursor++)
  weights[4*i]=1
 }
 for(const [name,data,size] of [['position',xyz,3],['normal',norm,3],['color',rgb,3],['skinIndex',joint,4],['skinWeight',weights,4]])g.setAttribute(name,new T.BufferAttribute(data,size))
 const indices=new Uint16Array(total)
 for(let i=0;i<total;i++){indices[i]=v.getUint16(cursor,true);cursor+=2}
 g.setIndex(new T.BufferAttribute(indices,1))
 let offset=0
 groups.forEach((size,i)=>{g.addGroup(offset,size,i);offset+=size})
 const poses=Array.from({length:frames},()=>Array.from({length:joints},()=>({
  p:new V(short()/8000,short()/8000,short()/8000),
  q:new T.Quaternion(short()/32767,short()/32767,short()/32767,short()/32767).normalize()
 })))
 const mesh=new T.SkinnedMesh(g,[
  new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.06}),
  new T.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.24}),
  new T.MeshBasicMaterial({vertexColors:true})
 ])
 const bones=Array.from({length:joints},()=>new T.Bone())
 mesh.bindMode=T.DetachedBindMode
 mesh.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4())
 mesh.rotation.x=-pi/2
 mesh.boundingSphere=new T.Sphere(new V(0,0,1.45),2)
 // GD20 bone order is pelvis, chest, helmet, then six joints per side.
 // Bake one walking cycle in the same armature coordinate system as the Blender clip.
 const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
 const strideLength=1.64
 const steps=Array.from({length:40},(_,frame)=>{
  const phase=frame/40,t=phase*2*pi
  const hip=new V(-.044*Math.sin(t),0,.986-.036*Math.cos(t*2))
  const trunk=rot(.065,.028*Math.sin(t),.12*Math.cos(t))
  const joints=[{p:hip,q:rot(0,.038*Math.sin(t),-.07*Math.cos(t))},{p:hip,q:trunk},
   {p:new V(0,0,.924).applyQuaternion(trunk).add(hip),q:rot(.015,.018*Math.sin(t),.035*Math.cos(t))}]
  for(const side of [-1,1]){
   const phaseSide=(phase+(side>0 ? .5 : 0))%1
   const swing=Math.max(0,phaseSide*2-1),lift=Math.sin(pi*swing)
   const forward=phaseSide<.5 ? .25-phaseSide : -.25+.5*swing*swing*(3-2*swing)
   const ankle=new V(.152*side,-strideLength*forward,.104+.173*lift*lift)
   const thigh=new V(.134*side,0,0).applyQuaternion(joints[0].q).add(hip)
   const axis=ankle.clone().sub(thigh),flex=Math.sqrt(Math.max(0,.25-axis.lengthSq()/4))
   axis.normalize()
   const pole=new V(.1*side,-1,0)
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   const knee=thigh.clone().lerp(ankle,.5).addScaledVector(pole,flex)
   const link=(p,end)=>({p,q:new T.Quaternion().setFromUnitVectors(new V(0,0,-1),end.clone().sub(p).normalize())})
   joints.push(link(thigh,knee),link(knee,ankle),{p:ankle,q:rot(.31*lift*lift*(1-1.5*swing),0,.055*side)})
   const shoulder=new V(.297*side,0,.585).applyQuaternion(trunk).add(hip)
   const upper=trunk.clone().multiply(rot(.44*Math.cos(phaseSide*2*pi)+.07,-side*.16,0))
   const elbow=new V(0,0,-.36).applyQuaternion(upper).add(shoulder)
   const lower=upper.clone().multiply(rot(-.5+.12*Math.cos(phaseSide*2*pi),0,0))
   const wrist=new V(0,0,-.31).applyQuaternion(lower).add(elbow)
   joints.push({p:shoulder,q:upper},{p:elbow,q:lower},{p:wrist,q:lower})
  }
  return joints
 })
 function pose(u,travel=0,mix=0){
  const frame=u<0?Math.max(0,introFrames+u*samples):introFrames+(u*samples)%danceFrames
  const i=Math.floor(frame),t=frame-i
  const a=poses[i],b=poses[i+1]??poses[introFrames]
  const f=travel/strideLength%1*steps.length,j=Math.floor(f)
  for(let k=0;k<joints;k++){
   const bone=bones[k]
   bone.position.lerpVectors(a[k].p,b[k].p,t)
   bone.quaternion.slerpQuaternions(a[k].q,b[k].q,t)
   if(mix>0){
    const from=steps[j][k],to=steps[(j+1)%steps.length][k]
    bone.position.lerp(walkP.lerpVectors(from.p,to.p,f-j),mix)
    bone.quaternion.slerp(walkQ.slerpQuaternions(from.q,to.q,f-j),mix)
   }
   bone.updateMatrixWorld(true)
  }
 }
 const walkP=new V(),walkQ=new T.Quaternion()
 pose(0)
 return {mesh,pose,poses}
}
// Convert GD20 absolute Blender rotations (Z up) to the avatar's Y-up
// parent space. Reuse the decoded frames, keeping the player's own rig.
let playerWave=null
function retargetWave(poses){
 const local=Array.from({length:15},()=>new T.Quaternion())
 const inverse=new T.Quaternion(),sample=new T.Quaternion()
 return (actor,u)=>{
  const at=Math.max(0,104+u*8),i=Math.floor(at)
  const a=poses[i],b=poses[i+1]||poses[104],t=at-i
  for(let j=0;j<15;j++){
   sample.slerpQuaternions(a[j].q,b[j].q,t)
   local[j].set(sample.x,sample.z,-sample.y,sample.w)
  }
  const orient=(part,parent,joint)=>{
   part.quaternion.multiplyQuaternions(inverse.copy(local[parent]).invert(),local[joint])
  }
  const {body,head}=actor,root=body.parent
  root.position.lerpVectors(a[0].p,b[0].p,t)
  const {x,y,z}=root.position
  root.position.set(x*1.1,0,-y*1.1)
  root.quaternion.copy(local[0])
  body.position.set(0,z*1.1+.016,0)
  orient(body,0,1);orient(head,1,2)
  for(const {arm,low,leg,shin,foot,i:side} of actor.limbs){
   const start=side===-1?3:9
   leg.position.set(leg.userData.hip??.123*side,body.position.y,0)
   orient(leg,0,start);orient(shin,start,start+1);orient(foot,start+1,start+2)
   orient(arm,1,start+3);orient(low,start+3,start+4)
  }
 }
}
async function loadDealRig(){
 const response=await fetch(guest?'/groove/guest/deal.bin':'/groove/deal.bin')
 if(!response.ok)throw Error('Dancer asset unavailable')
 const {mesh,pose,poses}=decodeDealRig(await response.arrayBuffer())
 playerWave=retargetWave(poses)
 deal.base.remove(deal.body.parent)
 deal.base.add(mesh)
 deal.blender=pose
}
loadDealRig().catch(()=>console.warn('Using procedural Dead Fool fallback'))

const dealTag=document.createElement('button')
dealTag.textContent='Dead Fool · Battle'
dealTag.style.setProperty('--c','#ff6b74')
dealTag.hidden=true
$('labels').append(dealTag)
function challengeDeal(){
 const song=signatureBattle(instrumentals,5)
 popup('Groove District 2.0 · '+deadFoolSong.bars+' bars','Dead Fool',song?'♫ '+song.title+' · *NSYNC<br>Win this eight-bar battle to unlock Bye Bye Bye. I score 80–95.':'Think you can keep up through the Last Wave? I score 80–95.','Battle · 15 stamina',()=>{
  if(club)change(false)
  lesson(0,5)
 })
}
dealTag.onclick=challengeDeal
function updateDeal(dt){
 dealTag.hidden=true
 if(battle===5)return
 const base=deal.base,v=dealVisit(Date.now())
 if(!(v.inside?club:!room)||battle||danceClock){base.visible=false;return}
 const bodies=[pos,...fixedDancers()]
 if(flux.base.visible)bodies.push(flux.base.position)
 const before=base.position,oldX=before.x,oldZ=before.z
 const snap=!base.visible||Math.hypot(v.x-oldX,v.z-oldZ)>8
 placeDancer(base,v.x,v.z,bodies,dt*2.65)
 base.visible=true
 const {x,z}=base.position,dx=x-oldX,dz=z-oldZ
 const distance=snap?0:Math.hypot(dx,dz)
 const moving=distance>.0001
 const heading=moving?Math.atan2(dx,dz):v.walking?v.yaw:Math.atan2(pos.x-x,pos.z-z)
 const turn=heading-base.rotation.y
 base.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(snap?1:1-Math.exp(-dt*14))
 deal.travel=(deal.travel||0)+distance
 const walking=moving||(snap&&v.walking)
 deal.walkMix=snap?+walking:(deal.walkMix||0)+(+walking-(deal.walkMix||0))*(1-Math.exp(-dt*19))
 // Feature different phrases at each stop without rushing the routine.
 const u=v.walking?0:[0,16,31,39][Math.round(v.wait)%4]+v.elapsed*1.9
 if(deal.blender)deal.blender(u,deal.travel,deal.walkMix)
 else if(walking){deal.body.parent.position.x=0;deal.animate(deal.travel*pi/1.18,true,false,1)}
 else lastWaveMove(deal,u)
 if(box.open||Math.hypot(pos.x-x,pos.z-z)>14||blocks.some(b=>crosses(pos,base.position,b)))return
 const screen=new V(x,3.12,z).project(cam)
 if(Math.abs(screen.x)>.94||Math.abs(screen.y)>.78||Math.abs(screen.z)>1)return
 dealTag.style.left=clamp((1+screen.x)*innerWidth/2,70,innerWidth-70)+'px'
 dealTag.style.top=clamp((1-screen.y)*innerHeight/2,112,innerHeight-80)+'px'
 dealTag.hidden=false
}
function updateLegends(dt){
 updateFlux(dt)
 updateDeal(dt)
 for(const w of walkers){
  const {actor,tag,path}=w,base=actor.base,p=base.position
  tag.hidden=true
  base.visible=!!visits&&!room&&!battle&&!danceClock
  if(!base.visible)continue
  const [x,z]=path[w.step],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
  if(d<.05){w.step=(w.step+1)%path.length;continue}
  if(!box.open){
   const step=Math.min(d,dt*1.6)
   p.x+=dx/d*step;p.z+=dz/d*step
   base.rotation.y=Math.atan2(dx,dz)
   w.stride+=step*pi/1.18
  }
  actor.animate(w.stride,true,false,1)
  if(box.open||Math.hypot(pos.x-p.x,pos.z-p.z)>17||blocks.some(b=>crosses(pos,p,b)))continue
  const v=new V(p.x,2.7,p.z).project(cam)
  if(Math.abs(v.x)>.87||Math.abs(v.y)>.78||Math.abs(v.z)>1)continue
  tag.style.left=(1+v.x)*innerWidth/2+'px'
  tag.style.top=clamp((1-v.y)*innerHeight/2,112,innerHeight-80)+'px'
  tag.hidden=false
 }
}
function pickLegend(){
 if(!dealTag.hidden&&ray.intersectObject(deal.base,true).length){challengeDeal();return true}
 if(!fluxTag.hidden&&ray.intersectObject(flux.base,true).length){fluxTag.click();return true}
 const w=walkers.find(w=>!w.tag.hidden&&ray.intersectObject(w.actor.base,true).length)
 if(w)visitBattle(w.crew)
 return !!w
}
function visitBattle(k){
 if(!visits?.active.includes(k))return toast('That dancer has left. Check the map.')
 const used=visits.used.includes(k),name=tributeNames[k]
 popup('Hall of Fame · '+exhibits[k].name,name,'Fictional tribute dancer · 4 bars · Scores 99–100<br><br>'+(used?'You battled this crew today. Try again after midnight UTC.':'One battle per crew each day. Starting uses your attempt, even on a tie or if you leave. Resets at midnight UTC.'),'Battle · 30 stamina',()=>{
  if(loadingVisits||startingVisit)return toast('Updating visitors…')
  lesson(0,3,nextTempo(2),null,{name,k,day:visits.day})
 })
 if(used)$('go').remove()
}
async function startVisit(legend){
 startingVisit=true
 $('quit').disabled=true
 const cancel=box.oncancel
 box.oncancel=e=>e.preventDefault()
 try{
  if(!guest&&!revision)dirty=true
  if(dirty)await sync()
  if(pending||dirty||blocked||paused)throw Error()
  const info=await visitRequest(legend.k,legend.day)
  if(![99,100].includes(info.score)){
   box.close()
   toast(({used:'Already battled today',left:'Rotation changed. Check the map.',rest:'Rest until you have 30 stamina.'})[info.reason]||'Refresh to load your latest save.')
   return false
  }
  if(guest)changeEnergy(-30)
  else{state.energy=info.energy;revision=info.revision;drawEnergy()}
  legend.score=info.score
  welcomeFit(cast[3],null);rivalFit({...defaults,...starters[legend.k].style})
  refreshStars([rivalJacket],new Set())
  return true
 }catch{
  rotateAt=0
  box.close();toast('Could not confirm battle. Refresh to check your save.')
  return false
 }finally{startingVisit=false;box.oncancel=cancel}
}

const flash=document.createElement('div')
flash.style.cssText='position:fixed;left:50%;top:16%;transform:translateX(-50%);background:#241934;color:#70ffde;padding:10px 16px;border-radius:22px;z-index:20;font-size:14px;pointer-events:none;text-align:center'
flash.hidden=true;flash.setAttribute('role','status');document.body.append(flash)
let timerFlash,ownWave=0,lastWave='',panel='',match=null,roundData=null,inDuel=false,queue=null,ignoreId=''
function toast(text){flash.textContent=text;flash.hidden=false;clearTimeout(timerFlash);timerFlash=setTimeout(()=>flash.hidden=true,3000)}
function waveHand(actor,until){
 if(time>=until)return
 const {arm,low}=actor.limbs[1]
 arm.rotation.z=2.49+.38*Math.sin((time-until)*15);arm.rotation.x=-.26;low.rotation.x=-.2
}
const formatName=n=>n===1?'Single battle':'Best of '+n
const formatRule=n=>n===1?'One win decides the battle':'First to '+Math.ceil(n/2)+' wins'
function sendSocial(cmd,taps,series=1,bars=4){
 queue={cmd,series,bars,attempt:match?.attempt||1,target:friend?.peer||'',match_id:match?.id||null,taps}
 pulse()
}
function socialMenu(){
 if(friend.same_account)return toast('Switch accounts to interact with another player.')
 if(match)return
 panel='menu'
 const selected=friend.peer
 popup('Player online',friend.nickname||'Meet a dancer','Wave hello or invite this player to a private dance battle.','👋 Wave',()=>{
 if(selected===friend?.peer)sendSocial('wave');else toast('Player left')
 panel='';box.close()
 })
 const challenge=document.createElement('button')
 challenge.id='challengePeer';challenge.disabled=!!friend.busy;challenge.textContent='Challenge to Battle'
 challenge.onclick=()=>{
 if(!readyToDance(15)){panel='';return}
 if(selected!==friend?.peer){panel='';box.close();toast('Player left');return}
 panel='formats'
 popup('Battle with '+friend.nickname,'Choose a format','15 stamina per round · Finish the whole series even if you run low.','Send challenge',()=>{
 if(selected!==friend?.peer){panel='';box.close();toast('Player left');return}
 panel='sending'
 box.querySelectorAll('button').forEach(b=>b.disabled=true)
 box.querySelector('p').textContent='Sending challenge…'
 sendSocial('invite',null,choice,lengthChoice)
 })
 let choice=1,lengthChoice=4
 const formats=document.createElement('div')
 formats.className='formats'
 for(const n of [1,3,5]){
 const b=document.createElement('button')
 b.innerHTML='<b>'+formatName(n)+'</b><span>'+formatRule(n)+'</span>'
 b.setAttribute('aria-pressed',String(n===choice))
 b.onclick=()=>{choice=n;for(const el of formats.children)el.setAttribute('aria-pressed',String(el===b))}
 formats.append(b)
 }
 const lengths=document.createElement('div')
 lengths.className='formats lengths'
 lengths.setAttribute('role','group')
 lengths.setAttribute('aria-label','Bars per round')
 for(const n of [4,8]){
 const b=document.createElement('button')
 b.innerHTML='<b>'+n+' bars</b><span>'+n*4+' beats</span>'
 b.setAttribute('aria-pressed',String(n===lengthChoice))
 b.onclick=()=>{lengthChoice=n;for(const el of lengths.children)el.setAttribute('aria-pressed',String(el===b))}
 lengths.append(b)
 }
 const title=document.createElement('b')
 title.textContent='Round length'
 $('go').before(formats,title,lengths)
 $('back').textContent='Back'
 $('back').onclick=()=>{if(friend?.peer===selected)socialMenu();else box.close()}
 }
 $('back').before(challenge)
}
function duelPanel(key,title,desc,label,act){
 panel=key
 popup(match?formatName(match.format)+' · Round '+(match.wins+match.losses+1)+' · '+match.bars+' bars':'Dance battle',title,desc,label,act)
 $('back').textContent=key==='incoming'?'Decline':'Cancel battle'
 $('back').onclick=()=>{sendSocial('cancel');panel='';box.close()}
 if(!act)$('go').hidden=true
}
const waveNotice=document.createElement('aside')
waveNotice.id='waveNotice'
waveNotice.hidden=true
waveNotice.setAttribute('aria-live','polite')
waveNotice.innerHTML='<strong>👋 A dancer waved at you!</strong><div><button>Wave Back</button><button>Dismiss</button></div>'
document.body.append(waveNotice)
const waveActions=waveNotice.querySelectorAll('button')
for(const [index,button] of waveActions.entries())button.onclick=()=>{
 if(queue||!lastWave||match||inDuel)return
 queue={cmd:index?'dismiss':'reply',match_id:lastWave}
 waveActions.forEach(b=>b.disabled=true)
 pulse()
}
const waveTitle=waveNotice.querySelector('strong')
function socialUpdate(data){
 const notice=data.waveBack||data.wave||''
 if(notice!==lastWave){
  lastWave=notice
  const waving=peers.get(data.greeting?.peer)
  if(notice&&waving){waving.until=time+2.3;sparkle(waving.tag,6)}
  const from=data.greeting?.name||'A dancer'
  waveTitle.textContent='👋 '+from+(data.waveBack?' waved back!':' waved at you!')
  waveActions[0].hidden=!!data.waveBack
  waveActions[1].textContent=data.waveBack?'Close':'Dismiss'
 }
 waveNotice.hidden=!lastWave||inDuel||!!data.duel&&['play','invite'].includes(data.duel.phase)
 waveActions.forEach(b=>b.disabled=!!queue)
 const d=data.duel
 if(inDuel){
 if(!data.duel||data.duel.phase==='closed'){
 inDuel=false;match=null;panel='';box.close();toast('Battle closed')
 }
 return
 }
 if(box.open&&!panel||openingCareer||document.querySelector('.atlas[open],#careerPanel[open]'))return
 if(!d||d.phase==='closed'||ignoreId===d.id){
 if(match||panel==='sending'){
 if(panel&&box.open)box.close()
 toast(!d?'Challenge expired':'Battle closed')
 panel='';match=null;roundData=null
 }
 return
 }
 const opponentName=d.nickname||'Dancer'
 const bpm=battleSong(instrumentals,d.bars,d.seed)?.bpm??(90+d.seed%23)
 const number=d.wins+d.losses+1
 const startRound=()=>{
 if(inDuel)return
 inDuel=true;panel='inDuel';player.pause()
 welcomeFit(cast[3],d.welcome);rivalFit({...defaults,...(d.outfit??starterStyle)});refreshStars([rivalJacket],new Set(d.medals||[]))
 lesson(0,3,bpm,d)
 }
 if(d.phase==='done'&&match?.id!==d.id)return
 match=d
 if(d.last!=null&&d.mine==null){
 const final=d.phase==='done',tie=d.last===d.otherLast,won=d.last>d.otherLast
 const key='review'+d.id+d.attempt
 if(panel===key&&box.open)return
 panel=final?'':key
 if(final){ignoreId=d.id;match=null}
 const standing='You '+d.wins+' – '+d.losses+' '+opponentName
 const record=guest||d.casual?'Guest battle · No lifetime record':'Lifetime vs. '+opponentName+' · '+d.lifetimeWins+' W – '+d.lifetimeLosses+' L'
 const headline=final?(won?'You won the battle!':opponentName+' wins!'):tie?'Round tied':won?'You won the round!':opponentName+' wins the round'
 const label=final?'Back to city':tie?'Replay Round '+number:'Play Round '+number
 popup(formatName(d.format)+' · '+d.bars+' bars · Round '+(tie?number:number-1),headline,standing,label,final?()=>box.close():startRound)
 if(!roundData)box.querySelector('p').append(document.createElement('br'),record)
 if(!final){$('back').textContent='End battle';$('back').onclick=()=>{sendSocial('cancel');panel='';box.close()}}
 if(roundData)showReview(...roundData,{pts:d.last,opponent:opponentName,record,cpu:d.otherLast,won,seriesTitle:headline,betweenRounds:!final})
 else if(won&&window.GrooveVictory){
  // A resumed match has a score but no local taps to review.
  welcomeFit(model,wearingGift());dress(saved)
  celebrateWin({pts:d.last,opponent:opponentName,cpu:d.otherLast,betweenRounds:!final},ac,()=>{})
 }
 roundData=null
 return
 }
 const key=d.phase==='invite'?(d.sender?'sent':'incoming'):d.mine!=null?'waiting':'ready'
 if(panel===key&&box.open)return
 if(key==='incoming')duelPanel(key,opponentName+' challenged you!',formatRule(d.format)+'. '+tempoLabel(bpm)+'. Scores stay hidden until both players finish.','Accept battle',()=>sendSocial('accept'))
 if(key==='incoming'&&energyNow(state.energy,Date.now())<15){
 const accept=$('go')
 accept.disabled=true
 const timer=setInterval(()=>{
  if(!accept.isConnected||!box.open)return clearInterval(timer)
  const n=energyNow(state.energy,Date.now())
  accept.disabled=n<15;accept.textContent=n<15?'Resting · '+n+'/15 stamina':'Accept battle'
  if(n>=15)clearInterval(timer)
 },500)
 }
 if(key==='sent')duelPanel(key,'Challenge sent','Waiting for '+opponentName+' to accept. The invitation lasts one minute.','',null)
 if(key==='waiting')duelPanel(key,'Round saved','Waiting for '+opponentName+' to finish. Both scores will appear here automatically.','',null)
 if(key==='ready')duelPanel(key,'Battle accepted!',tempoLabel(bpm)+' · Listen for the pattern, then tap after the count-in. You each have one attempt.','Start battle',startRound)
}
box.addEventListener('cancel',e=>{if(panel==='sending')e.preventDefault()})
box.addEventListener('close',()=>{
 if(inDuel||match&&panel){inDuel=false;sendSocial('cancel')}
 panel=''
})


const peers=new Map(),reserve=[]
const haloShape=new T.RingGeometry(.71,.77,48),haloPaint=new T.MeshBasicMaterial({color:mint,side:T.DoubleSide})
const live=document.createElement('span')
live.style.cssText='display:block;color:white;font-size:11px'
let friend=null,lastSeen=0,nextPoll,sequence=0
function online(text){
 if(!status.contains(live))status.append(live)
 if(live.textContent!==text)live.textContent=text
}
// Solo rooms keep a heartbeat without advertising an avatar or accepting challenges.
const areaNow=()=>document.hidden?'leave':theater?.active||tour?.active||room&&!club?'private':club?'club':'city'
function newPeer(){
 const actor=dancer(0,0,gold,'#af6349','#2a1724',extendedStudios),fit=customize(actor),badge=jacket(actor)
 const halo=new T.Mesh(haloShape,haloPaint)
 halo.rotation.x=-pi/2;halo.position.y=.065;actor.base.add(halo)
 const tag=document.createElement('button')
 tag.className='peerName';tag.hidden=true
 const item={actor,fit,badge,tag}
 tag.onclick=()=>selectDancer(item.data.peer)
 return item
}
function selectDancer(id){
 const p=peers.get(id)
 if(!p||p.data.area!==areaNow()||time-lastSeen>6)return toast('That dancer has left.')
 if(match||queue||inDuel)return
 friend=p.data
 socialMenu()
}
function pickPeer(){
 let closest=Infinity,id=null
 for(const [key,p] of peers){
 if(!p.actor.base.visible||!room&&blocks.some(b=>crosses(pos,p.actor.base.position,b)))continue
 const hit=ray.intersectObject(p.actor.base,true).find(h=>{for(let m=h.object;m;m=m.parent)if(!m.visible)return false;return true})
 if(hit&&hit.distance<closest){closest=hit.distance;id=key}
 }
 if(id)selectDancer(id)
 return !!id
}
const roster=document.createElement('button')
roster.id='roster';roster.hidden=true
toolbar.append(roster)
let rosterKey=''
roster.onclick=()=>{
 if(box.open||match||queue)return
 panel='roster';rosterKey=''
 popup(club?'Vinyl Club':'District plaza','Dancers here','Pick a dancer to wave or battle.','Close',()=>box.close())
 $('back').hidden=true
 const list=document.createElement('div');list.id='playerList';$('go').before(list)
 syncList()
}
function syncList(){
 const list=$('playerList')
 if(panel!=='roster'||!list)return
 const key=JSON.stringify([...peers.values()].map(({data:p})=>[p.peer,p.nickname,p.busy]))
 if(key===rosterKey)return
 rosterKey=key;list.replaceChildren()
 if(!peers.size)list.textContent='No other dancers here yet.'
 for(const {data:p} of peers.values()){
 const b=document.createElement('button')
 b.textContent=p.nickname+(p.busy?' · In battle':'')
 b.onclick=()=>selectDancer(p.peer);list.append(b)
 }
}
function updatePeers(rows,area){
 checkPeerRanks(rows)
 const active=new Set(rows.map(r=>r.peer))
 for(const [key,p] of peers)if(!active.has(key)){
 p.actor.base.visible=false;p.tag.remove();p.tag.hidden=true;p.until=0
 peers.delete(key);reserve.push(p)
 }
 for(const remote of rows){
 let p=peers.get(remote.peer)
 if(!p){
 p=reserve.pop()||newPeer();peers.set(remote.peer,p);document.body.append(p.tag)
 p.actor.base.visible=false;p.actor.base.position.set(remote.xpos,0,remote.zpos)
 }
 p.data={...remote,area}
 const look=JSON.stringify([remote.outfit,remote.medals,remote.welcome])
 if(look!==p.look){welcomeFit(p.actor,remote.welcome);p.fit({...defaults,...(remote.outfit??starterStyle)});refreshStars([p.badge],new Set(remote.medals||[]));p.look=look}
 if(p.tag.textContent!==remote.nickname)p.tag.textContent=remote.nickname
 tagRank(p.tag,peerRanks[remote.peer])
 }
 friend=peers.get(friend?.peer)?.data||null
 if(panel==='menu'&&$('challengePeer'))$('challengePeer').disabled=!friend||!!friend.busy
 const count=peers.size
 roster.hidden=!count
 const label='Dancers · '+(1+count)
 if(roster.textContent!==label)roster.textContent=label
 lastSeen=time;syncList()
}
async function pulse(){
 if(paused||signingOut)return
 clearTimeout(nextPoll)
 const seq=++sequence,area=areaNow()
 const social=area==='city'||area==='club'
 if(!social&&peers.size)updatePeers([],area)
 try{
 const action=social?queue:null
 const res=await fetch(guest?'/groove/guest/meet':'/groove/meet',{method:'POST',headers:gameHeaders,body:JSON.stringify({cmd:'poll',...action,appearance:guest?state:undefined,ownerKey:initial.ownerKey,area,tab:tabId,x:pos.x,z:pos.z,yaw:you.base.rotation.y}),keepalive:true,signal:AbortSignal.timeout(5000)})
 if(signingOut)return
 if(res.status===423)return pauseGame()
 if(seq!==sequence)return
 if(action?.cmd==='score'&&action===queue&&[400,409].includes(res.status)){
 queue=null;panel='';box.close();toast('Round changed or could not be verified. Check the battle.');return
 }
 if(res.status===409&&action&&action===queue){queue=null;panel='';box.close();toast('That dancer is busy or has left.');return}
 if(!res.ok)throw Error()
 const data=await res.json()
 if(seq!==sequence||areaNow()!==area||area==='leave')return
 if(action&&action===queue){queue=null;if(action.cmd==='wave'||action.cmd==='reply'){ownWave=time+2.3;toast('👋 Wave sent')}}
 if(guest&&data.guestName)activity?.named?.()
 if(guest&&data.guestName&&data.guestName!==myName){
  myName=data.guestName
  sessionStorage.setItem(guestNameKey,myName)
  const label=$('guestDancerName')
  if(label)label.textContent=myName
 }
 online(Number.isSafeInteger(data.onlineCount)&&data.onlineCount>0?'Players online: '+data.onlineCount:'Connected')
 if(social){
  updatePeers(data.peers,area)
  socialUpdate(data)
 }
 }catch{if(seq===sequence){if(time-lastSeen>6)updatePeers([],area);online('Reconnecting…')}}
 finally{if(seq===sequence&&!document.hidden)nextPoll=setTimeout(pulse,peers.size?320:1400)}
}
if(guest)window.addEventListener('pagehide',()=>{
 signingOut=true
 clearTimeout(nextPoll)
 fetch('/groove/guest/meet',{method:'POST',headers:gameHeaders,keepalive:true,body:JSON.stringify({
  cmd:'poll',area:'leave',tab:tabId,appearance:state,x:0,z:0,yaw:0
 })}).catch(()=>{})
})
document.addEventListener('visibilitychange',pulse)
window.addEventListener('pageshow',pulse)
// Daily progress is separate from the player save and can be retried on its own.
const ladder=[[1,'Rookie'],[6,'Street Dancer'],[11,'Rising Star'],[21,'Battle Specialist'],[36,'Dance Master'],[51,'Dance Icon'],[76,'Living Legend'],[100,'Hall of Famer']]
function rankFor(xp){
 const level=Math.min(100,1+Math.floor(xp/100)),title=ladder.findLast(([first])=>level>=first)[1]
 return {level,title,progress:level===100?100:xp%100,remaining:level===100?0:100-xp%100}
}
let careerData=null,careerLoad=null,careerVersion=0,peerUpdateAt=0,peerRanks={},careerFeedback=null
const shareKey='groove.shareGhost.'+initial.ownerKey
let shareGhost=!guest&&localStorage.getItem(shareKey)==='yes'
const missionsButton=$('careerBtn')
let checkingGhosts=false,announcedGhost=null
function announceGhost(){
 const notice=careerData?.ghostAlerts?.[0]
 if(guest||!notice||notice.id===announcedGhost||document.hidden||paused||signingOut||tour?.active||
    inDuel||match||!waveNotice.hidden||!flash.hidden||document.querySelector('dialog[open]'))return
 announcedGhost=notice.id
 toast(notice.nickname+' beat your ghost! Open Missions → Ghost Battles')
}
// Only players with a published ghost need periodic checks. Fetch the full
// dashboard on a change, never poll recordings during a lesson or battle.
async function checkGhostAlerts(){
 if(guest||paused||signingOut||document.hidden||checkingGhosts||careerLoad||inDuel||match||
    document.querySelector('dialog[open]:not(#careerPanel)'))return
 announceGhost()
 if(!careerData?.ghosts.some(g=>g.own))return
 const version=careerVersion
 checkingGhosts=true
 try{
  const {latest}=await careerAPI('ghostCheck')
  if(paused||signingOut||document.hidden||version!==careerVersion||latest===(careerData.ghostAlerts?.[0]?.id??null))return
  const data=await readCareer()
  if(data&&!paused&&!signingOut)$('careerPanel')?.updateGhostInbox?.(data)
 }catch{ /* The next active check or opening Missions reads the inbox again. */ }
 finally{checkingGhosts=false}
}
function applyCareer(data){
 if(!data||!Array.isArray(data.missions))throw Error('Invalid progress')
 const titles=new Map(recordLibrary().map(t=>[t.slug,t.title]))
 for(const t of rivalTracks)titles.set(t.slug,t.title)
 for(const g of data.ghosts)g.title=titles.get(g.slug)||'District mix'
 careerVersion++
 careerData=data
 const done=data.missions.filter(m=>m.done).length
 $('careerCount').textContent=done+'/3'
 missionsButton.classList.toggle('allDone',done===3)
 const alerts=guest?0:data.ghostAlerts?.length||0
 if(alerts)missionsButton.dataset.ghostCount=String(alerts)
 else delete missionsButton.dataset.ghostCount
 missionsButton.setAttribute('aria-label','Daily Missions, '+done+' of 3 complete. Reputation and Ghost Battles'+
  (alerts?'. '+alerts+' ghost notification'+(alerts===1?'':'s'):''))
 if($('careerPanel')?.open)announcedGhost=data.ghostAlerts?.[0]?.id??null
 else announceGhost()
 if(box.open)$('wallet')?.dispatchEvent(new Event('balancechange'))
 return data
}
async function readCareer(){
 if(careerLoad)return careerLoad
 const v=careerVersion
 careerLoad=careerAPI('read').then(data=>careerVersion===v?applyCareer(data):careerData)
 try{return await careerLoad}finally{careerLoad=null}
}
function refreshCareer(){
 if(!paused&&!signingOut&&!document.hidden&&(!careerData||Date.now()>=Date.parse(careerData.resetAt)))readCareer().catch(()=>{})
}
function beginCareer(chart){
 const allowShare=!guest&&shareGhost&&chart.kind!=='lesson'&&!careerData?.ghosts.some(g=>g.id===chart.ghostId&&g.own)
 // A previous round can still be syncing. Keep this attempt's starting progress.
 const progress=guestProgress()
 const ticket=Promise.resolve(careerSaving).then(()=>careerAPI('begin',chart,progress)).catch(()=>null)
 return {ticket,allowShare}
}
function finishCareer(round,taps){
 const roundId=run
 const note=(text,receipt={})=>{
  if(run!==roundId)return
  careerFeedback={roundId,text,...receipt}
  globalThis.GrooveVictory?.update(careerFeedback)
  const target=$('careerResult')
  if(target){target.textContent=text;target.hidden=false}
  else if(!box.open&&!danceClock)toast(text)
 }
 careerSaving=(async()=>{
  const data=await round.ticket
  if(!data?.ticket)throw Error()
  const before=careerData
  const after=applyCareer(await careerAPI('finish',{ticket:data.ticket,taps,share:round.allowShare}))
  if(!(Array.isArray(taps)?taps.length:taps.L.length+taps.R.length)){note('Land a tap to earn XP');return}
  const earned=before?after.xp-before.xp:0
  const added=before?after.coins-before.coins:0
  const rank=rankFor(after.xp)
  const lines=[]
  if(before&&rank.level>rankFor(before.xp).level)lines.push('Level up! '+rank.level+' · '+rank.title)
  if(earned>0)lines.push('+'+earned+' XP')
  if(added>0)lines.push((after.bonusEarned?'All missions clear! ':'Mission complete! ')+'+'+added+' coins')
  if(round.allowShare&&after.ghosts.some(g=>g.own))lines.push('Ghost shared')
  if(added>0)lines.push(walletLabel()+' available')
  if(!lines.length)lines.push('Level '+rank.level+' · '+after.xp+' XP')
  note(lines.join(' · '),{earned:Math.max(0,earned),added:Math.max(0,added),total:after.xp,
   level:rank.level,up:before&&rank.level>rankFor(before.xp).level})
 })().catch(()=>note('XP update unavailable · Check Missions'))
}
function tagRank(tag,xp){
 const rank=xp==null?null:rankFor(xp)
 const label=rank?'Lv. '+rank.level+' · '+rank.title:''
 if(label&&tag.dataset.rank!==label)tag.dataset.rank=label
 else if(!label&&tag.dataset.rank)delete tag.dataset.rank
}
function checkPeerRanks(rows){
 if(!rows.length){peerUpdateAt=0;peerRanks={};return}
 if(performance.now()<peerUpdateAt)return
 peerUpdateAt=performance.now()+15000
 careerAPI('peers',{peers:rows.slice(0,20).map(r=>r.peer)}).then(ranks=>{peerRanks=ranks}).catch(()=>{})
}
function goMission(m){
 if(m.done||paused||signingOut||inDuel||match||box.open)return
 if(m.kind==='lesson'){
  // Perfect scores count in any unlocked lesson. Offer the current studio's
  // choices, or start at Two-Step when the dancer is elsewhere.
  if(m.level==null)return travel(room&&!club&&!inHall?studio:0,true)
  if(!canPlayLesson(m.level,studioNames.length*4))return toast('Open Missions again to refresh your next lesson.')
  return travel(Math.floor(m.level/4),()=>openLessonMenu(m.level))
 }
 if(m.kind!=='battle')return
 const opponent=m.opponent
 goalStudio=null
 if(room)change(false)
 // The roaming dancers use the same challenge dialogs as their map pins.
 // Their battle IDs are unrelated to the Vinyl Club locations in points.
 if(opponent===4)return challengeFlux()
 if(opponent===5)return challengeDeal()
 if(opponent!==1&&opponent!==2)return toast('Open Missions again to refresh your opponent.')
 const [x,z]=points[opponent]
 navigate({x,z:z+1.6,arrive:()=>interact(opponent)},true)
}
function startGhost(g){
 if(paused||signingOut||match||inDuel)return
 if(room)change(false)
 if(!box.open)box.showModal()
 dest=null;keys={};stick=[0,0]
 welcomeFit(cast[3],null)
 rivalFit({...defaults,...g.outfit})
 refreshStars([rivalJacket],new Set(g.medals||[]))
 lesson(0,3,g.bpm,{...g,ghost:true})
}
let openingCareer=false
async function openCareer(tab='missions'){
 if(openingCareer||paused||signingOut||box.open||inDuel||match||tour?.active||document.querySelector('#careerPanel[open]'))return
 dest=null;keys={};stick=[0,0]
 openingCareer=true;missionsButton.disabled=true
 try{
  await careerSaving
  await readCareer().catch(()=>{})
  if(box.open||paused||signingOut)return
  announcedGhost=careerData?.ghostAlerts?.[0]?.id??null
  window.showCareer({
   data:careerData,tab,guest,name:myName,rank:rankFor,ladder,share:shareGhost,
   onMission:goMission,onPlay:startGhost,onRefresh:readCareer,onSignIn:signInGuest,
   onShare:value=>{shareGhost=value;localStorage.setItem(shareKey,value?'yes':'no')},
   onRemove:async()=>applyCareer(await careerAPI('remove')),
   onDismissAlert:async alertId=>applyCareer(await careerAPI('dismissAlert',{alertId})),
   onClose:()=>{keys={};stick=[0,0]}
  })
 }finally{missionsButton.disabled=false;openingCareer=false}
}
missionsButton.onclick=()=>openCareer()
const selfTag=document.createElement('span'),selfAnchor=new V()
selfTag.id='selfName';selfTag.className='peerName';selfTag.hidden=true
document.body.append(selfTag)
function renderPeer(dt){
 waveHand(you,ownWave)
 const occupied=[pos,...streetBodies()],placed=tags.filter(t=>t!==studioButton&&!t.hidden).map(t=>[parseFloat(t.style.left),parseFloat(t.style.top),128])
 selfTag.hidden=inHall||!myName||!you.base.visible||!!danceClock||box.open
 if(!selfTag.hidden){
  if(selfTag.textContent!==myName)selfTag.textContent=myName
  tagRank(selfTag,careerData?.xp)
  // Keep the overhead tag just above the dancer at both marquee entrances.
  const tagHeight=near===-5||(!room&&cam.aspect<1&&onStage(pos))?2.49:2.85
  selfAnchor.set(pos.x,pos.y+tagHeight*you.base.scale.y,pos.z).project(cam)
  const sx=(1+selfAnchor.x)*innerWidth/2,sy=(1-selfAnchor.y)*innerHeight/2
  const crowded=!studioButton.hidden&&Math.abs(sx-lessonX)<180&&sy>lessonY-4&&sy<lessonY+84
  const labelX=crowded&&innerWidth>=520?lessonX+(lessonX>innerWidth/2?-185:185):sx
  selfTag.style.left=labelX+'px';selfTag.style.top=(crowded&&innerWidth<520?lessonY+84:sy)+'px'
  placed.push([sx,sy,Math.max(138,98+myName.length*5)])
 }
 const k=1-Math.exp(-8*dt)
 for(const p of peers.values()){
 const {actor,tag,data:r}=p,base=actor.base
 const visible=time-lastSeen<6&&r.area===areaNow()&&!danceClock&&!box.open
 if(!visible){base.visible=false;tag.hidden=true;continue}
 const v=base.position,ox=v.x,oz=v.z
 const gap=Math.hypot(r.xpos-ox,r.zpos-oz)
 placeDancer(base,r.xpos,r.zpos,occupied,gap*k)
 base.visible=true
 occupied.push(v)
 base.rotation.y=r.facing
 const moving=Math.hypot(v.x-ox,v.z-oz)>dt*.62
 if((club||!room&&onStage(v))&&!moving)performMove(actor,danceOrder.includes(r.outfit?.dance)?r.outfit.dance:6,club?time*1.75:plazaBeat)
 else actor.animate(time*(moving?11:4),moving,false)
 waveHand(actor,p.until||0)
 if(!room&&(Math.hypot(pos.x-v.x,pos.z-v.z)>26||blocks.some(b=>crosses(pos,v,b)))){tag.hidden=true;continue}
 const screen=new V(v.x,2.85*base.scale.y,v.z).project(cam)
 const sx=(screen.x+1)*innerWidth/2,sy=(1-screen.y)*innerHeight/2
 const compact=innerHeight<=510,margin=compact?55:72
 let left=clamp(sx,margin,innerWidth-margin),top
 // Prefer a nearby free slot before moving vertically past another row of controls.
 search:for(const dy of [0,-38,38,-76,76,-114,114,-152]){
  const y=sy+dy
  if(y<(compact?78:92)||y>innerHeight-50)continue
  for(const dx of [0, sx<innerWidth/2?-54:54,sx<innerWidth/2?54:-54]){
   const x=clamp(sx+dx,margin,innerWidth-margin)
   if(x<175&&y<(compact?78:innerHeight*.04+120))continue
   if(placed.some(([a,b,gap=compact?112:142])=>Math.abs(a-x)<gap&&Math.abs(b-y)<(tag.dataset.rank?46:38)))continue
   left=x;top=y;break search
  }
 }
 tag.hidden=Math.abs(screen.z)>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1||top===undefined
 if(!tag.hidden){tag.style.left=left+'px';tag.style.top=top+'px';placed.push([left,top])}
 }
}
function createJazzy(){
 const actor=dancer(1.85,4,gold,'#af6349',navy),base=actor.base,parcel=makeParcel()
 styleJazzy(actor)
 cast.push(actor)
 const tag=document.createElement('button')
 tag.textContent='Jazzy · Guide'
 tag.style.setProperty('--c','#ffacd7')
 tag.hidden=true
 $('labels').append(tag)
 const host=document.createElement('aside')
 host.id='jazzyTour'
 host.setAttribute('aria-label','Welcome tour with Jazzy')
 host.hidden=true
 document.body.append(host)
 const lines={
  welcome:'Welcome to Groove District! I’m Jazzy. Let’s find your first gift, learn a move, and try a dance battle. Want me to show you around?',
  move:'Use the joystick or arrow keys to walk. Drag the view to look around.',
  gift:'See that gift box? Open it. This one’s on me!',
  studio:'Time for the Two-Step! Tap when the green center reaches the line.',
  'sign-in':'Nice work! Now let’s make this dancer yours! Sign in to choose your own dancer name, save your progress, and spend your Groove Coins on fresh outfits!',
  avatar:'Before we battle, let’s make this dancer yours! Pick a hairstyle in Appearance, check your outfit in Wardrobe, then tap Save look.',
  battle:'Ready to battle me? Stay on beat. You’ve got this!',
  market:'Welcome to Market Street. Spend your Groove Coins here on clothes, shoes, and hats.',
  'cafe-missions':'Low on stamina? Stop at Groove Café for a snack, or take a break. Tap Missions to earn Groove Coins every day. Finish all three for the bonus!',
  finish:'You did it! You earned a hundred Groove Coins and your Rookie badge. Now go make this district yours!'
 }
 const voice=new Audio()
 let phase='',started=0,afterClose=null,epoch=0,foot=0,gestureUntil=0,walkStart=null
 let retryAt=0,pathEnd=null
 const manual=()=>phase==='move'
 const solid=()=>!phase&&!room&&!danceClock&&!battle&&base.visible
 const unduck=()=>{streetAudio.volume=.15}
 voice.onended=voice.onerror=unduck
 function silence(){voice.pause();unduck()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
 window.addEventListener('pagehide',silence)
 function speak(key,button){
  if(!sound||!key||document.hidden)return
  silence()
  voice.src='/groove/music/jazzy-'+key+'.mp3'
  const token=epoch
  voice.play().then(()=>{
   if(epoch===token){streetAudio.volume=.035;button.textContent='↻ Replay'}
  }).catch(()=>{if(epoch===token){unduck();button.textContent='▶ Hear Jazzy'}})
 }
 function halt(){
  dest=null;keys={};stick=[0,0];gesture=null
  pad.firstElementChild.style.transform=''
 }
 function set(step){
  if(phase==='welcome'||phase==='finish'){
   cam.clearViewOffset();cam.fov=cam.aspect<1?64:51
   you.base.visible=true
  }
  silence();halt();epoch++
  phase=step;started=time;pathEnd=null
  parcel.visible=false;tag.hidden=true
  host.hidden=true;host.replaceChildren()
  if(step)document.body.dataset.jazzy=step
  else delete document.body.dataset.jazzy
 }
 function leave(){
  if(!phase)return
  if(!state.tour)vault.setItem('districtTour','1')
  afterClose=null;set('')
  base.visible=false
  queueMicrotask(pulse)
 }
 const stops=7
 function card(step,n,title,key,primary,onNext,options={}){
  set(step)
  const frame=document.createElement('section')
  frame.innerHTML='<div class="jMeta"><b>Jazzy</b><span></span></div><div class="jSteps" aria-hidden="true"></div><div aria-live="polite"><h2></h2><p></p></div><div class="jActions"></div>'
  frame.querySelector('.jMeta span').textContent=n?'Stop '+n+' of '+stops:step==='finish'?'Tour complete':'Your district guide'
  frame.querySelector('h2').textContent=title
  const copy=frame.querySelector('p')
  copy.textContent=options.text||lines[key]||''
  copy.hidden=!copy.textContent
  if(n)for(let i=1;i<=stops;i++){
   const mark=document.createElement('i');mark.className=i<=n?'lit':''
   frame.querySelector('.jSteps').append(mark)
  }
  if(options.note){
   const note=document.createElement('div')
   note.className=step==='market'?'jNote mirrorLabel':'jNote';note.textContent=options.note
   copy.after(note)
  }
  function button(label,action,parent,style){
   const b=document.createElement('button')
   b.className=style;b.textContent=label;b.onclick=action
   parent.append(b);return b
  }
  const actions=frame.lastElementChild
  if(primary)button(primary,onNext,actions,'jNext')
  if(step==='finish')button('View Missions',()=>{leave();openCareer()},actions,'jAlt')
  if(options.alt)button(options.alt,options.onAlt,actions,step==='finish'?'jSaveGuest':'jAlt')
  if(step==='welcome')button('Explore on My Own',leave,actions,'jAlt')
  else if(step!=='finish')button('Skip tour',leave,actions,'jSkip')
  host.replaceChildren(frame);host.hidden=false
  if(step==='finish'||step==='unpacked')sparkle(frame,10)
  if(sound&&key){
   const btn=button('▶ Hear Jazzy',()=>speak(key,btn),frame.firstElementChild,'jVoice')
   speak(key,btn)
  }
 }
 function travel(label,x,z,arrive){
  if(room)change(false)
  card('travel',0,label,null)
  const token=epoch
  walkStart={x:pos.x,z:pos.z};retryAt=time+2
  pathEnd={x,z,arrive:()=>{if(epoch===token){yaw=0;arrive()}}}
  navigate(pathEnd,true)
 }
 function welcome(){
  yaw=0
  card('welcome',0,'Meet Jazzy','welcome','Show Me Around',move)
  gestureUntil=time+3.1
  you.base.visible=false
  base.position.set(pos.x,0,pos.z-(reduceMotion?1.7:4.2))
  base.rotation.y=0
 }
 function begin(){
  if(phase||paused||signingOut)return
  goalStudio=null
  queueMicrotask(pulse)
  if(room||Math.hypot(pos.x,pos.z-6)>1.25)travel('Meet me in the plaza',0,6,welcome)
  else welcome()
 }
 function move(){
  card('move',1,'Try walking','move','Follow Jazzy',()=>travel('Your welcome gift',0,5.7,gift))
 }
 function gift(){
  if(welcomeGift.item||welcomeGift.used)return unpacked()
  card('gift',2,'A gift for you','gift','Open Gift',open)
  parcel.position.set(pos.x-.92,.15,pos.z-1.1);parcel.visible=true
 }
 async function open(e){
  const token=epoch,b=e.currentTarget
  b.disabled=true;b.textContent='Opening…'
  try{
   const receipt=await giftAction('open')
   if(!receipt.item&&!receipt.used)throw Error()
   welcomeGift=receipt;applyStyle()
   if(epoch===token)unpacked()
  }catch{
   if(epoch===token)card('gift',2,'Your gift is offline',null,'Try Again',open,{text:'Check your connection or come back to Jazzy later.',alt:'Continue to Two-Step',onAlt:toStudio})
  }
 }
 function unpacked(){
  const item=rewardNames[welcomeGift.item]
  const text=!item?'This welcome gift has already been claimed. Let’s head to the studio.':
   wearingGift()?guest?'You’re wearing it! Learn your first move in the Two-Step Studio.':'You’re wearing it! You can take it off in Account.':
   'Your gift is available in Account. I’ve kept your current look.'
  card('unpacked',2,item||'Welcome gift',null,'Visit Two-Step Studio',toStudio,{text})
 }
 function toStudio(){travel('Two-Step Studio',xs[0],-3.45,()=>{door(0,false);studioStop()})}
 function studioStop(){
  card('studio',3,'Learn the Two-Step','studio','Start Lesson',()=>round(false),{note:'Aim for 70 to unlock level 2. Any score continues the tour.'})
 }
 function toBattle(){travel('Battle in the plaza',0,5.7,battleStop)}
 function editAvatar(){
  set('editing')
  // Cancel returns to the ordinary customization step, never a second pitch.
  afterClose=avatarStop
  wardrobe({onSaved:()=>{afterClose=toBattle}})
 }
 function joinFromTour(){
  silence()
  host.querySelectorAll('button').forEach(button=>{button.disabled=true})
  return signInGuest('tour-avatar')
 }
 function avatarStop(){
  if(guest&&state.tour!==2&&!sessionStorage.getItem(tourInviteKey)){
   sessionStorage.setItem(tourInviteKey,'shown')
   card('join',4,'Make it yours','sign-in','Sign in with Google',joinFromTour,{
    alt:'Continue as guest',onAlt:editAvatar
   })
   return
  }
  card('avatar',4,'Make it yours','avatar','Edit Avatar',editAvatar,{
   note:'Edit anytime in Account → Edit Avatar.',
   alt:'Maybe Later',onAlt:toBattle
  })
 }
 function battleStop(){
  card('battle',5,'You vs. Jazzy','battle','Start Battle',()=>round(true),{note:'Four bars. You start with March. Clear all four studio lessons to earn Two-Step.'})
 }
 function round(vs){
  set('round')
  base.visible=false
  afterClose=vs?battleStop:studioStop
  box.showModal()
  lesson(0,vs?6:0,undefined,null,null,true)
 }
 function review(next){
  const go=$('go'),toStreet=next==='market'
  go.textContent=toStreet?'Visit Market Street':'Continue with Jazzy'
  go.onclick=()=>{
   afterClose=toStreet?()=>travel('Market Street',...marketStops[1],market):avatarStop
   box.close()
  }
  const back=$('back')
  back.textContent='Leave tour'
  back.onclick=()=>{afterClose=leave;box.close()}
 }
 function market(){
  card('market',6,'Find your look','market','Visit Groove Café',()=>travel('Groove Café',...marketStops[0],cafeStop),{
   note:'Find Edit Avatar in Account or on the map.'+(guest?' Try clothes for free. Sign in to buy.':''),
   alt:'Try on tops',onAlt:()=>{set('shop');afterClose=market;shop(0)}
  })
 }
 function cafeStop(){
  card('cafe',7,'Your Daily Missions','cafe-missions','Finish Tour',finish,{
   note:'Missions reset at midnight Pacific.'+(state.tour===2?'':' Finish the tour for 100 Groove Coins, full stamina and your Rookie badge.')
  })
 }
 function finish(){
  if(state.tour===2){
   card('finish',0,'Welcome back, Rookie!',null,'Explore the District',leave,{text:'You’ve already earned the tour reward. Visit me in the plaza anytime.'})
  }else{
   vault.setItem('districtTour','2')
   vault.setItem('districtEnergy',JSON.stringify({value:100,at:Date.now(),meal:state.energy?.meal||0}))
   drawEnergy()
   card('finish',0,'★ Rookie', 'finish','Explore the District',leave,{note:'+100 Groove Coins  ·  Stamina refilled',...(guest?{alt:'Sign in to save progress',onAlt:signInGuest}:{})})
  }
  gestureUntil=time+2.5
  you.base.visible=false
 }
 const questions=[
  ['Where are my Daily Missions?','Tap Missions at the top of the screen. Each mission earns Groove Coins. Complete all three for a bonus. They reset at midnight Pacific.'],
  ['How do I earn Groove Coins?','Earn up to 250 coins a day in Missions. Get 25 for each new lesson you pass, 10 for a street battle and 15 more for winning.'],
  ['How do I earn dance moves?','Pass all four levels in a studio or beat Backpack Kid or Dead Fool. Pick your move in Account → Edit Avatar → Moves.'],
  ['How do I unlock the next studio?','Start with Two-Step. Reach the passing score on all four lessons to earn a pass for the next studio.'],
  ['Where can I buy clothes?','On Market Street, visit Above the Belt for tops, Below the Belt for bottoms, Fancy Footwork for shoes, and Off The Top for hats. Sign in to buy.'],
  ['How do I challenge someone?','Tap another dancer in the district and choose Challenge to Battle. You can pick four or eight bars and a single battle or a series.'],
  ['How do I earn a gold star?','Score 100 in each of the four lessons in one studio. Your four silver stars become one gold star.']
 ]
 function replay(){afterClose=begin;box.close()}
 function help(){
  if(phase)return
  selection('Jazzy · District guide','Ask Jazzy',[[state.tour===2?'Replay welcome tour':'Show me around','Two-Step, Edit Avatar, practice battle and more'],...questions.map(([q])=>[q,''])],i=>{
   if(i===0)return replay()
   popup('Ask Jazzy',...questions[i-1],'Ask something else',help)
  })
 }
 tag.onclick=help
 function account(anchor){
  const btn=document.createElement('button')
  btn.textContent=state.tour===2?'Replay welcome tour with Jazzy':'Welcome tour with Jazzy'
  btn.onclick=replay;anchor.after(btn)
  if(state.tour===2){
   const badge=document.createElement('div');badge.className='jRookie';badge.textContent='★ Rookie · Welcome tour complete'
   btn.before(badge)
  }
 }
 const anchor=new V()
 function frame(dt){
  tag.hidden=true
  if(battle===6)return
  if(danceClock||battle||box.open||(!phase&&room)){base.visible=false;return}
  const p=base.position,oldX=p.x,oldZ=p.z
  const close=phase==='welcome'||phase==='finish'
  if(close){
   const wide=innerWidth>=760&&innerWidth>=innerHeight||innerHeight<510&&innerWidth>innerHeight
   const t=phase==='finish'||reduceMotion?1:clamp((time-started)/1.42,0,1)
   const z=phase==='finish'?pos.z+.1:pos.z-1.7
   p.set(pos.x,0,z-2.5*(1-t))
   const h=innerHeight,w=innerWidth
   cam.fov=43;cam.near=.12
   cam.position.set(pos.x,1.55,z+(wide?4.1:h<700?5.95:5.55))
   cam.lookAt(pos.x,1.29,z)
   cam.setViewOffset(w,h,wide?.23*w:0,wide?0:.195*h,w,h)
   cam.updateMatrixWorld()
  }else if(!phase){
   placeDancer(base,1.85,4,[pos,...fixedDancers()],dt*3.7)
  }else{
   const moving=phase==='travel'||manual()
   const angle=moving?yaw:0
   const dx=Math.cos(angle)*1.37-Math.sin(angle)*.6
   const dz=-Math.sin(angle)*1.37-Math.cos(angle)*.6
   placeDancer(base,pos.x+dx,pos.z+dz,[pos,...fixedDancers()],dt*6.35)
   if(!moving){
    const wide=innerWidth>=760&&innerWidth>=innerHeight||innerHeight<510&&innerWidth>innerHeight
    // Clip the studio's near wall and frame both dancers above the mobile controls.
    const range=wide?6.3:Math.max(5.7,3.42/cam.aspect)
    const offset=wide?range*cam.aspect*.21+.65:phase==='gift'?.1:.46
    cam.near=room?range-1.05:.15
    cam.position.set(pos.x+offset,2.55,pos.z+range)
    cam.lookAt(pos.x+offset,wide?1.65:innerHeight<690?-.47:.05,pos.z-.55)
    const turn=.25-you.base.rotation.y
    you.base.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*10))
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
   }
   if(parcel.visible){
    parcel.position.y=reduceMotion?.16:.2+Math.sin(time*3)*.07
    parcel.rotation.y=reduceMotion?.2:time*.7
   }
   if(phase==='travel'&&pathEnd&&time>=retryAt){
    // A roaming dancer can temporarily occupy a corner. Replan from here.
    if(!dest||Math.hypot(pos.x-walkStart.x,pos.z-walkStart.z)<.3){
     navigate(pathEnd,true)
     if(!$('jazzyContinue')){
      const forward=document.createElement('button')
      forward.id='jazzyContinue';forward.className='jNext';forward.textContent='Go now'
      forward.onclick=()=>{if(pathEnd){pos.set(pathEnd.x,0,pathEnd.z);pathEnd.arrive()}}
      host.querySelector('.jActions').prepend(forward)
     }
    }
    walkStart={x:pos.x,z:pos.z};retryAt=time+2
   }
  }
  const distance=Math.hypot(p.x-oldX,p.z-oldZ)
  const walking=base.visible&&distance>.001&&distance<.5
  base.visible=true
  if(walking)foot+=distance*pi/1.18
  const angle=walking?Math.atan2(p.x-oldX,p.z-oldZ):close?0:Math.atan2(pos.x-p.x,phase?4:pos.z-p.z)
  const diff=angle-base.rotation.y
  base.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*15))
  actor.animate(walking?foot:time*2,walking,false,walking?1:0)
  if(!walking&&!reduceMotion)waveHand(actor,gestureUntil)
  if(phase||near===-3||Math.hypot(p.x-pos.x,p.z-pos.z)>12||blocks.some(b=>crosses(pos,p,b)))return
  anchor.set(p.x,2.9,p.z).project(cam)
  if(Math.abs(anchor.x)>.86||Math.abs(anchor.y)>.83||Math.abs(anchor.z)>1)return
  tag.style.left=clamp((1+anchor.x)*innerWidth/2,66,innerWidth-66)+'px'
  tag.style.top=clamp((1-anchor.y)*innerHeight/2,110,innerHeight-94)+'px'
  tag.hidden=false
 }
 return {
  actor,begin,account,review,help,frame,silence,editAvatar,skip:leave,
  get active(){return !!phase},get manual(){return manual()},get solid(){return solid()},
  closed(){const fn=afterClose;afterClose=null;fn?.()},
  pick(){
   if(!solid()||Math.hypot(pos.x-base.position.x,pos.z-base.position.z)>12||!ray.intersectObject(base,true).length)return false
   help();return true
  }
 }
}
refreshCareer()
setInterval(refreshCareer,60000)
if(!guest){
 setInterval(checkGhostAlerts,20000)
 document.addEventListener('visibilitychange',checkGhostAlerts)
}
document.addEventListener('visibilitychange',refreshCareer)
if(tourEnabled)tour=createJazzy()
function reachSunset(immediate=false,arrive){
 goalStudio=null
 if(room)change(false)
 const point={x:17.1,z:77.8,arrive:()=>{
  yaw=0;you.base.rotation.y=pi
  if(arrive)arrive()
 }}
 if(immediate&&testShop){pos.set(point.x,0,point.z);point.arrive()}
 else navigate(point,true)
}
let nextMarquee=0,theaterTag
const theaterAnchor=new V()
function reachTheater(immediate=false){
 if(!theater||paused||signingOut||box.open||match||inDuel)return
 goalStudio=null
 if(room)change(false)
 const {x,z}=landmarks[3]
 const arrive=()=>{yaw=pi;you.base.rotation.y=0;if(!immediate)theater.open()}
 if(immediate&&testShop){pos.set(x,0,z);arrive()}
 else navigate({x,z,arrive},true)
}
if(extendedStudios&&rivalTracks.length===36&&window.SunsetStage&&window.createStageScene&&window.SunsetSound){
 const folder=guest?'/groove/guest/':'/groove/'
 const scene=window.createStageScene({T,world,dancer,customize,defaults,ensembleReady,bindEnsemble,performMove,loadStudy,studyRig,practiceDance,painted,reduceMotion,studioNames})
 const stageAudio=window.SunsetSound.mixStage({context:()=>stepContext,folder,street:streetAudio})
 spotlight=window.SunsetStage.create({
  scene,stageAudio,guest,identity:guest?tabId:initial.ownerKey,tracks:rivalTracks,studioNames,
  anchor:new V(),labels:$('labels'),preview:testShop,unlock:prepareSteps,hasAudio:()=>stepContext?.state==='running',
  rosterSamples:[3,0,4].map((k,i)=>({name:starters[k].name,style:starters[k].style,score:100-i})),
  stop:()=>{dest=null;keys={};stick=[0,0];gesture=null},
  navigate:reachSunset,wear:()=>applyStyle(),
  destination:key=>walkToStop(({hall:hallStop,tops:marketStart+1,bottoms:marketStart+4,shoes:marketStart+2,hats:marketStart+3})[key]),
  lesson:level=>travel(Math.floor(level/4),()=>openLessonMenu(level)),
  available:()=>!paused&&!signingOut,readBoard:()=>rankRequest('read',0),
  async request(){
   const response=await fetch(folder+'spotlight',{method:'POST',headers:gameHeaders,
    body:JSON.stringify({ownerKey:initial.ownerKey}),signal:AbortSignal.timeout(8500)})
   if(!response.ok)throw Error('Spotlight unavailable')
   return response.json()
  }
 })
}
if(theaterFacade&&window.DanceTheater){
 theaterTag=document.createElement('button')
 theaterTag.textContent='Dance Theater'
 theaterTag.style.setProperty('--c','#ffcf72')
 theaterTag.hidden=true
 theaterTag.onclick=()=>reachTheater()
 $('labels').append(theaterTag)
 theater=window.DanceTheater.create({
  now:()=>spotlight?.districtTime?.()??Date.now(),marquee:data=>theaterFacade.update(data),
  canOpen:()=>!paused&&!signingOut&&!box.open&&!match&&!inDuel&&!tour?.active&&!danceClock,
  mute:()=>!sound,visit:()=>reachTheater(),
  hush:()=>{
   dest=null;keys={};stick=[0,0];gesture=null;throttle=0
   spotlight?.hush();streetAudio.pause()
  },
  resume:()=>{if(!paused&&!signingOut)streetMusic(true)}
 })
 theater.street()
}
pulse()

ensembleReady.then(library=>{
 if(!library)return
 ensemble=library
 const active=[you,model,...npcs,...cast.slice(0,4),flux,...(tour?[tour.actor]:[]),...walkers.map(w=>w.actor),...[...peers.values(),...reserve].map(p=>p.actor)]
 for(const actor of active)bindEnsemble(actor)
})
change(false);pos.set(0,0,6);loop()
if(wearingGift())toast(rewardNames[welcomeGift.item]+(guest?' · Sign in to keep it':' · Equipped'))
else if(welcomeGift.item&&!welcomeGift.saved)toast('Save your '+rewardNames[welcomeGift.item]+' under Account')
else if(welcomeGift.unavailable)toast('Welcome gift offline · Retry under Account')
try{
 activity=window.startDistrictActivity?.({guest,ownerKey:initial.ownerKey,headers:gameHeaders,stopped:()=>paused||signingOut})
}catch{ /* The game remains usable when measurement is unavailable. */ }

if(resumeTour){
 sessionStorage.removeItem('groove.returnShop')
 tour.editAvatar()
}else if(returnAvatar){
 sessionStorage.removeItem('groove.returnShop')
 wardrobe()
}else if(!guest&&sessionStorage.getItem('groove.returnShop')!==null){
 const which=Number(sessionStorage.getItem('groove.returnShop'))
 sessionStorage.removeItem('groove.returnShop')
 shop(Number.isInteger(which)&&shopFields[which]?which:0)
}else if(!guest&&new URLSearchParams(location.search).has('shop')){
 const canceled=new URLSearchParams(location.search).get('shop')==='cancel'
 history.replaceState(null,'','/groove')
 shop(0)
 $('info').textContent=canceled?'Checkout canceled.':'Verified purchases show as Owned. Select one to wear it.'
}
const handLink=location.hash.match(/^#two-hands(?:-(2[5-9]|3[0-6]))?$/)
if(testShop&&theater&&location.hash==='#dance-theater'&&!box.open&&!resumeTour&&!returnAvatar){
 reachTheater(true)
}else if(testShop&&spotlight&&location.hash==='#sunset-stage'&&!box.open&&!resumeTour&&!returnAvatar){
 reachSunset(true,()=>spotlight.open())
}else if(testShop&&handLink&&!box.open&&instrumentals.length)openHands(Number(handLink[1])||25)
else if(location.hash==='#results')resultExample(0)
else if(tour&&!box.open&&shouldWelcome(state,initial.revision))tour.begin(true)

}
start().catch(()=>{status.textContent='Game unavailable · Tap to reload';status.onclick=()=>location.reload()})
