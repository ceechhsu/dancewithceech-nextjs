const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const source=require('node:fs').readFileSync('district/victory.js','utf8')

// Drive the actual dialog clock without a player account, DOM library or audio device.
function scene(options={},reduced=false){
 const nodes=new Map(),events={},timers=new Map(),actions=[]
 let now=0,frame,voices=0
 const q=selector=>{
  if(!nodes.has(selector)){
   const classes=new Set()
   nodes.set(selector,{style:{},hidden:true,isConnected:true,textContent:'',
    classList:{add:c=>classes.add(c),contains:c=>classes.has(c)},
    append(){},setAttribute(){},focus(){},getContext:()=>null})
  }
  return nodes.get(selector)
 }
 const panel={...q('dialog'),dataset:{},querySelector:q,addEventListener:(key,fn)=>{events[key]=fn},
  showModal(){this.open=true},close(){this.open=false},remove(){}}
 const box={open:true,querySelector:q,addEventListener(){},removeEventListener(){}}
 const window={}
 vm.runInNewContext(source,{window,document:{createElement:()=>panel,body:{append(){}}},
  MutationObserver:class{observe(){} disconnect(){}},matchMedia:()=>({matches:reduced}),
  performance:{now:()=>now},requestAnimationFrame:cb=>{frame=cb;return 1},cancelAnimationFrame:()=>{frame=null},
  setTimeout:(fn,ms)=>timers.set(fn,now+ms)&&fn,clearTimeout:fn=>timers.delete(fn)})
 const victory=window.GrooveVictory
 victory.play({box,run:7,pts:95,wallet:125,coins:25,level:0,nextLevel:2,voice:()=>voices++,
  finish:action=>actions.push(action),...options})
 function advance(time){
  now=time
  frame?.(time)
  for(const [fn,due] of timers)if(due<=time&&timers.delete(fn))fn()
 }
 return {advance,q,events,victory,panel,actions,voices:()=>voices}
}

test('A win counts up and waits for the player before starting the next level',()=>{
 const {q,advance,victory,actions,voices}=scene()
 assert.equal(q('.gvScore').textContent,'0')
 advance(600)
 assert.ok(+q('.gvScore').textContent>0&&+q('.gvScore').textContent<95)
 victory.update({roundId:7,earned:20,total:115,level:2,up:true,added:10})
 advance(5000)
 assert.equal(q('.gvScore').textContent,'95')
 assert.equal(q('.gvMoney b').textContent,'+35')
 assert.equal(q('.gvBalance').textContent,'135 total')
 assert.equal(q('.gvXp b').textContent,'+20 XP')
 assert.equal(q('#victoryPlay').textContent.trim(),'Play Level 2  →')
 assert.equal(voices(),1)
 assert.deepEqual(actions,[])
 q('#victoryPlay').onclick()
 q('#victoryPlay').onclick()
 assert.deepEqual(actions,['play'])
})
test('Skipping a replay shows only confirmed rewards, including late XP for this run',()=>{
 const {q,advance,victory,actions,events,voices}=scene({coins:0,twoHands:true})
 events.click()
 assert.equal(q('.gvMoney').hidden,true)
 victory.update({roundId:6,earned:60,added:40})
 assert.equal(q('.gvTally').hidden,true)
 advance(5500)
 victory.update({roundId:7,earned:20,total:75,level:1,added:0})
 assert.equal(q('.gvMoney').hidden,true)
 assert.equal(q('.gvXp b').textContent,'+20 XP')
 assert.equal(voices(),1)
 q('#victoryReview').onclick()
 assert.deepEqual(actions,['review'])
})
test('Reduced motion, intermediate rounds and cancellation preserve results flow',()=>{
 const round=scene({opponent:'Rio',cpu:79,nextLevel:null,betweenRounds:true,coins:0},true)
 assert.equal(round.q('.gvScore').textContent,'95')
 round.advance(1800)
 assert.deepEqual(round.actions,['review'])
 const abandoned=scene()
 abandoned.victory.cancel()
 abandoned.advance(5000)
 assert.deepEqual(abandoned.actions,[])
 assert.equal(abandoned.voices(),0)
 assert.equal(abandoned.panel.open,false)
})
test('A crown requires confirmation for both the score and lesson',async()=>{
 for(const [level,score,firstPlace,expected] of [[1,95,true,true],[1,95,false,false],[2,95,true,false],[1,100,true,false]]){
  const win=scene({ranking:Promise.resolve([{level,score,firstPlace}])})
  await Promise.resolve()
  assert.equal(!win.q('.gvChampion').hidden,expected)
 }
})


test('A mission paid while waiting for a rival is counted once, just like a late payment',()=>{
 const receipt={roundId:7,earned:10,total:90,level:1,added:40}
 for(const settled of [true,false]){
  const win=scene({opponent:'Dancer',cpu:76,coins:0,wallet:settled?140:100,
   nextLevel:null,receipt:settled?receipt:null})
  if(!settled)win.victory.update(receipt)
  assert.equal(win.q('.gvBalance').textContent,'100 total')
  win.victory.update(receipt)
  win.advance(2900)
  assert.equal(win.q('.gvMoney b').textContent,'+40')
  assert.equal(win.q('.gvBalance').textContent,'140 total')
 }
})
