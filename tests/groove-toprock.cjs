const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const zlib=require('node:zlib')
const city=fs.readFileSync('district/city.js','utf8')
const section=(start,end)=>city.slice(city.indexOf(start),city.indexOf(end,city.indexOf(start)))
const decode=Function(section('function decodeAction(', 'let ensemble=null')+';return decodeAction')()
const bytes=fs.readFileSync('district/toprock.bin')
const data=new DataView(Uint8Array.from(zlib.gunzipSync(bytes)).buffer)
const clip=decode(data)

test('Top Rock is the eight-bar move for just the first two-hand set',async()=>{
 const code=fs.readFileSync('district/hands.js')
 const {lessons,isTopRock}=await import('data:text/javascript;base64,'+code.toString('base64'))
 assert.deepEqual(lessons.map(l=>l.level).filter(isTopRock),[25,26,27,28])
 assert.equal(isTopRock(24),false)
 assert.equal(clip.beats,32)
 assert.equal(clip.size,512)
 assert.equal(data.byteLength,4+clip.size*182)
 assert.ok(bytes.length<64*1024)
 assert.throws(()=>decode(new DataView(data.buffer,0,data.byteLength-1)))
})

test('the 20 s pickup lands on 1, continues for eight bars and settles without wrapping',()=>{
 const samples=[]
 const {practiceDance,topRockBeat}=Function('playClip','playAction',section('function topRockBeat(', 'function renderStudio(')+';return {practiceDance,topRockBeat}')(
  (rig,action,t,mix)=>samples.push({t,mix}),()=>{})
 const actor={rig:{}}
 practiceDance(actor,clip,-8)
 assert.equal(samples.length,0)
 practiceDance(actor,clip,-9/16)
 assert.deepEqual(samples.pop(),{t:0,mix:1})
 for(let i=0;i<32;i++){
  practiceDance(actor,clip,i)
  assert.deepEqual(samples.pop(),{t:i+9/16,mix:1})
 }
 let last=0
 for(let i=-9;i<=32*16;i++){
  const t=topRockBeat(i/16)
  assert.ok(t>=last&&t<=32)
  last=t
 }
 practiceDance(actor,clip,32)
 assert.equal(samples.pop().t,511/16)
})

test('the footwork pass preserves every original root, spine, head and arm sample',()=>{
 // The eight-bar take has 13 joints, each with a 14-byte transform.
 const raw=Buffer.from(data.buffer)
 const hash=require('node:crypto').createHash('sha256')
 for(let i=0;i<clip.size;i++){
  const offset=4+i*182
  for(const joint of [0,1,2,3,4,8,9]){
   const from=offset+joint*14
   hash.update(raw.subarray(from,from+14))
  }
 }
 assert.equal(hash.digest('hex'),'f07a3f2e40dc814aa4f62a562bff76e3bd742ad388a55dadc09b509c42b726e7')
})

test('eight distinct Top Rock bars, kick, turn and split steps follow the dressed rig',async()=>{
 const T=await import('../district/three.js')
 const play=Function('T','V',section('const clipRotation=','async function loadEnsemble')+';return playClip')(T,T.Vector3)
 const nodes=Array.from({length:13},()=>new T.Bone())
 const rest=nodes.map(()=>new T.Vector3())
 const sample=t=>play({nodes,rest},clip,t)
 const ankle=j=>{
  const leg=nodes[j],shin=nodes[j+1],side=j===5?-1:1
  return new T.Vector3(0,-.55,0).applyQuaternion(shin.quaternion)
   .add(new T.Vector3(0,-.55,0)).applyQuaternion(leg.quaternion)
   .add(new T.Vector3(.135*side,1.23,0)).applyQuaternion(nodes[0].quaternion)
   .add(nodes[0].position)
 }
 // Sole positions in world space, with j indexing the thigh.
 const sole=(j,z)=>new T.Vector3(0,-.13,z)
  .applyQuaternion(nodes[j+2].quaternion).applyQuaternion(nodes[j+1].quaternion)
  .applyQuaternion(nodes[j].quaternion).applyQuaternion(nodes[0].quaternion)
  .add(ankle(j))
 const toe=j=>sole(j,.246)
 const heel=j=>sole(j,-.111)
 const signatures=new Set()
 const q=nodes.map(n=>n.quaternion.clone())
 for(let i=0;i<512;i++){
  sample(i/16)
  if(i%64===0)signatures.add(nodes.slice(1).map(n=>n.quaternion.x.toFixed(2)).join(','))
  nodes.forEach((n,j)=>{
   assert.ok(Math.abs(n.quaternion.length()-1)<1e-5)
   if(i)assert.ok(n.quaternion.angleTo(q[j])<.81,'frame '+i+' joint '+j)
   q[j].copy(n.quaternion)
  })
  assert.ok(ankle(5).distanceTo(ankle(10))>.20)
  for(const j of [5,10]){
   assert.ok(ankle(j).y>.128)
   assert.ok(Math.min(toe(j).y,heel(j).y)>-.001,'shoe below floor at '+i)
  }
 }
 assert.equal(signatures.size,8)
 sample(4.5)
 assert.ok(ankle(10).y>1.13)
 // Two heel pulses during the fan kick share one stationary toe.
 sample(4.125)
 const pivot=toe(5)
 for(const beat of [4.25,4.4375,4.75]){
  sample(beat)
  assert.ok(toe(5).distanceTo(pivot)<.001)
  assert.ok(beat===4.4375 ? heel(5).y<.05 : heel(5).y>.15)
 }
 for(const [beat,j] of [[14.5,5],[15.5,5],[16.5,10],[18.625,5],[20.5,5],[22.5,10],[26.5625,5]]){
  sample(beat)
  assert.ok(heel(j).y<.002 && toe(j).y>.14,'heel dig at '+beat)
 }
 // Both feet leave the floor, then the left foot hits twice and flicks up behind.
 sample(19.3125)
 assert.ok(Math.min(toe(5).y,toe(10).y)>.04)
 for(const beat of [19.5625,20]){
  sample(beat)
  assert.ok(toe(10).y<.001)
 }
 sample(19.8125)
 assert.ok(toe(10).y>.08)
 sample(21.375)
 assert.ok(heel(10).y>.45 && toe(5).y<.001)
 sample(23.875)
 assert.ok(ankle(10).distanceTo(ankle(5))<.26)
 sample(11.25)
 assert.ok(new T.Vector3(0,0,1).applyQuaternion(nodes[0].quaternion).z<-.92)
 for(const t of [23.5,25.5]){
  sample(t)
  assert.ok(ankle(10).x-ankle(5).x>1.2)
 }
 sample(1.5)
 const planted=[ankle(5),ankle(10)]
 sample(1.75)
 assert.ok(ankle(5).distanceTo(planted[0])<.001&&ankle(10).distanceTo(planted[1])<.001)
})
