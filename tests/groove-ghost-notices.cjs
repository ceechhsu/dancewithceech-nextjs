const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=fs.readFileSync('district/city.js','utf8')
const methods=source.slice(source.indexOf('const missionsButton='),source.indexOf('function refreshCareer('))
const alert={id:'first',nickname:'Rival',target:88,score:94,ghostId:'take'}
const data=(alerts=[],own=true)=>({missions:[],ghosts:[{own}],ghostAlerts:alerts})

function client(){
 const badge={dataset:{},classList:{toggle(){}},setAttribute(_,text){this.label=text}}
 const calls=[],toasts=[],draws=[]
 const panel={open:false,updateGhostInbox:next=>draws.push(next)}
 const ctx={
  careerData:data(),careerVersion:0,careerLoad:null,paused:false,guest:false,signingOut:false,inDuel:false,
  match:null,tour:null,waveNotice:{hidden:true},flash:{hidden:true},box:{open:false},rivalTracks:[],
  document:{hidden:false,querySelector:()=>null},recordLibrary:()=>[],toast:text=>toasts.push(text),
  $:id=>({careerBtn:badge,careerCount:{},careerPanel:panel.open?panel:null})[id],
  careerAPI:async op=>{calls.push(op);return op==='ghostCheck'?{latest:alert.id}:data([alert])},
 }
 vm.runInNewContext(methods,ctx)
 return {ctx,calls,toasts,draws,panel,badge}
}

test('a new result updates the Missions badge once, and stays after the toast until dismissal',async()=>{
 const {ctx,calls,toasts,badge}=client()
 await ctx.checkGhostAlerts()
 assert.deepEqual(calls,['ghostCheck','read'])
 assert.equal(badge.dataset.ghostCount,'1')
 assert.match(badge.label,/1 ghost notification/)
 assert.match(toasts[0],/Rival beat your ghost/)
 await ctx.checkGhostAlerts()
 assert.deepEqual(calls,['ghostCheck','read','ghostCheck'])
 assert.equal(toasts.length,1)
 ctx.applyCareer(data())
 assert.ok(!('ghostCount' in badge.dataset))
})

test('an open dashboard receives the inbox without interrupting gameplay or toasting',async()=>{
 const {ctx,panel,toasts,draws}=client()
 panel.open=true
 ctx.document.querySelector=q=>q.includes(':not(#careerPanel)')?null:panel
 await ctx.checkGhostAlerts()
 assert.equal(toasts.length,0)
 assert.equal(draws[0].ghostAlerts[0].id,alert.id)
})

test('no guest, hidden tab, active battle or closed session polls for notifications',async()=>{
 const {ctx,calls}=client()
 for(const flag of ['guest','paused','signingOut','inDuel','match']){
  ctx[flag]=true
  await ctx.checkGhostAlerts()
  ctx[flag]=false
 }
 ctx.document.hidden=true
 await ctx.checkGhostAlerts()
 ctx.document.hidden=false
 ctx.document.querySelector=()=>({open:true})
 await ctx.checkGhostAlerts()
 ctx.document.querySelector=()=>null
 ctx.careerData=data([],false)
 await ctx.checkGhostAlerts()
 assert.deepEqual(calls,[])
})

test('a poll arriving after a newer dashboard action cannot restore a dismissed alert',async()=>{
 const {ctx,toasts,badge}=client()
 let reply
 ctx.careerAPI=()=>new Promise(resolve=>{reply=resolve})
 const pending=ctx.checkGhostAlerts()
 ctx.applyCareer(data())
 reply({latest:alert.id})
 await pending
 assert.ok(!('ghostCount' in badge.dataset))
 assert.equal(toasts.length,0)
})
