const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const city=fs.readFileSync('district/city.js','utf8')
const section=(start,end)=>city.slice(city.indexOf(start),city.indexOf(end,city.indexOf(start)))
const presence=section("const live=document.createElement('span')","function newPeer(")+
 section("function updatePeers(","if(guest)window.addEventListener('pagehide'")

function client(guest){
 const live={style:{}},roster={},peers=new Map(),requests=[],timers=[],social=[]
 const context={
  guest,document:{hidden:false,createElement:()=>live},status:{contains:()=>true},
  box:{open:false},panel:'',theater:{active:false},tour:{active:false},room:false,club:false,paused:false,signingOut:false,
  state:{},initial:{ownerKey:guest?undefined:'test'},tabId:'test',gameHeaders:{},queue:null,
  time:10,pos:{x:0,z:0},you:{base:{rotation:{y:0}}},reserve:[],peers,roster,
  async fetch(url,options){
   requests.push([url,JSON.parse(options.body)])
   const body=context.result
   return {ok:true,status:200,json:async()=>body}
  },
  result:{peers:[],onlineCount:7},
  checkPeerRanks(){},syncList(){},socialUpdate(data){social.push(data)},
  AbortSignal,clearTimeout(){},setTimeout(fn,ms){timers.push(ms)}
 }
 vm.runInNewContext(presence,context)
 return {live,roster,peers,context,requests,timers,social}
}
for(const guest of [false,true]){
 test((guest?'Guest':'Member')+' keeps the district count across private rooms, lessons, battles and the club',async()=>{
  const {live,roster,peers,context,requests,timers,social}=client(guest)
  await context.pulse()
  assert.equal(requests[0][0],guest?'/groove/guest/meet':'/groove/meet')
  assert.equal(requests[0][1].area,'city')
  assert.equal(live.textContent,'Players online: 7')
  assert.equal(roster.hidden,true)
  assert.equal(social.length,1)
  // A dancer who left the plaza must disappear from the roster immediately.
  peers.set('other',{actor:{base:{}},tag:{remove(){}}})
  context.room=true
  context.queue={cmd:'wave',target:'other'}
  context.result={onlineCount:8,peers:[]}
  await context.pulse()
  assert.equal(requests.at(-1)[1].area,'private')
  assert.equal(requests.at(-1)[1].cmd,'poll')
  assert.equal(peers.size,0)
  assert.equal(live.textContent,'Players online: 8')
  assert.equal(social.length,1)
  assert.ok(timers.at(-1)<6000)
  context.queue=null
  context.club=true
  await context.pulse()
  assert.equal(requests.at(-1)[1].area,'club')
  assert.equal(social.length,2)
  context.club=context.room=false
  context.tour.active=true
  await context.pulse()
  assert.equal(requests.at(-1)[1].area,'private')
  assert.equal(social.length,2)
  context.tour.active=false
  context.theater.active=true
  await context.pulse()
  assert.equal(requests.at(-1)[1].area,'private')
  assert.equal(live.textContent,'Players online: 8')
  assert.equal(social.length,2)
  context.theater.active=false
  context.result={onlineCount:4,peers:[],duel:{phase:'play'}}
  await context.pulse()
  assert.equal(social.at(-1).duel.phase,'play')
  assert.equal(live.textContent,'Players online: 4')
  const n=timers.length
  context.document.hidden=true
  await context.pulse()
  assert.equal(requests.at(-1)[1].area,'leave')
  assert.equal(timers.length,n)
  context.document.hidden=false
  context.result={onlineCount:1,peers:[]}
  await context.pulse()
  assert.equal(live.textContent,'Players online: 1')
 })
}
