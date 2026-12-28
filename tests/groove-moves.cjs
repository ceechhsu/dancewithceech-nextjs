const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
function load(name){
 const api={}
 const src=ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 new Function('exports',src)(api)
 return api
}
const {valid,empty}=load('district')
const {studioCharts,studioScore}=load('groove-score')
const city=fs.readFileSync('district/city.js','utf8')
const slice=(from,to)=>city.slice(city.indexOf(from),city.indexOf(to,city.indexOf(from)))
const {mergeGuest,canDance,activeDance,victoryMove}=Function(slice('function mergeGuest(','function shouldWelcome(')+';return {mergeGuest,canDance,activeDance,victoryMove}')()
const equip=(data,dance)=>({...data,style:{...data.style,dance}})
test('March is free and studio dances require all four distinct passes, including old clears',()=>{
 assert.equal(activeDance(empty),6)
 assert.ok(valid(equip(empty,6)))
 assert.ok(!canDance({...empty,passes:[0,0,2,3]},0))
 for(let count=0;count<=24;count++){
  const progress={...empty,passes:Array.from({length:count},(_,i)=>i)}
  for(let id=0;id<6;id++){
   const ok=count>=4*(id+1)
   assert.equal(canDance(progress,id),ok)
   assert.equal(valid(equip(progress,id)),ok)
   assert.equal(activeDance(equip(progress,id)),ok?id:6)
  }
 }
})
test('Only a first signature victory earns that rival move. Account import keeps both wins.',()=>{
 const wins=[]
 for(const id of [4,5]){
  for(const score of [70,81])assert.equal(victoryMove(empty,id,score,81),null)
  assert.equal(victoryMove(empty,id,82,81),id+3)
  assert.ok(!valid(equip(empty,id+3)))
  const earned=equip({...empty,points:25,rivalWins:[id]},id+3)
  assert.ok(valid(earned))
  assert.equal(victoryMove(earned,id,100,81),null)
  assert.ok(!valid(empty,[],[],0,earned))
  wins.push(earned)
 }
 for(const id of [1,2,3,6])assert.equal(victoryMove(empty,id,96,77),null)
 const merged=mergeGuest(...wins,true)
 assert.ok(valid(merged,[],[],0,wins[0]))
 assert.equal(activeDance(merged),8)
 assert.ok(canDance(merged,7))
 assert.ok(!valid({...merged,rivalWins:[5,5]}))
})
test('Every ranked chart matches the game and uses the displayed timing score',()=>{
 const catalog=JSON.parse(city.match(/^const catalog=(.*)$/m)[1])
 assert.deepEqual(studioCharts,catalog.map(c=>[c[1],c[2]]))
 const {judgeTap,roundScore}=Function(slice('function judgeTap(','function reviewRows(')+';return {judgeTap,roundScore}')()
 for(const [level,[,mask]] of studioCharts.entries()){
  const targets=[...mask.repeat(level<12?4:8)].flatMap((bit,i)=>bit==='1'?[i/2]:[])
  assert.equal(studioScore(level,targets),100)
  assert.equal(studioScore(level,[0,0]),null)
  assert.equal(studioScore(level,[-.41]),null)
  const pts=targets.map(()=>null)
  const taps=targets.slice(1).map((t,i)=>t+[.15,-.1,.21,.01][i%4])
  for(const t of taps){const h=judgeTap(targets,pts,t);pts[h.index]=h.value}
  assert.equal(studioScore(level,taps),roundScore(pts).score)
 }
})
test('The full Blender choreography retargets to the same dressed player skeleton',async()=>{
 const T=await import('../district/three.js')
 const {decodeDealRig,retargetWave}=Function('T','V','pi',slice('function decodeDealRig(','async function loadDealRig(')+';return {decodeDealRig,retargetWave}')(T,T.Vector3,Math.PI)
 const bin=require('node:zlib').gunzipSync(fs.readFileSync('district/deal.bin'))
 const {poses}=decodeDealRig(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength))
 const root=new T.Group(),body=new T.Group(),head=new T.Group()
 root.add(body);body.add(head)
 const limbs=[-1,1].map(i=>({i,leg:new T.Group(),shin:new T.Group(),arm:new T.Group(),foot:new T.Group(),low:new T.Group()}))
 const move=retargetWave(poses)
 for(let k=0;k<poses.length;k++){
  move({body,head,limbs},(k-104)/8)
  for(const node of [root,body,head,...limbs.flatMap(({i,...nodes})=>Object.values(nodes))]){
   assert.ok(Math.abs(node.quaternion.length()-1)<1e-5)
   assert.ok(Number.isFinite(node.position.length()))
  }
 }
})
