const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const region=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
const decode=Function(region('function decodeAction(', 'let ensemble=null')+';return decodeWristClip')()
const bytes=fs.readFileSync('district/partymachine.bin')
const raw=Uint8Array.from(zlib.gunzipSync(bytes))
const clip=decode(new DataView(raw.buffer),.09)

test('Party Machine is a separate eight-bar study for Levels 33 through 36',async()=>{
 const js=fs.readFileSync('district/hands.js')
 const {isTutting,isTopRock,isPartyMachine,lessons}=await import('data:text/javascript;base64,'+js.toString('base64'))
 assert.deepEqual(lessons.map(l=>l.level).filter(isPartyMachine),[33,34,35,36])
 for(const {level} of lessons)assert.equal([isTutting,isTopRock,isPartyMachine].filter(fn=>fn(level)).length,1)
 assert.equal(clip.size,512)
 assert.equal(clip.beats,32)
 assert.equal(clip.wrists.length,512*8)
 assert.ok(bytes.length<64*1024)
})

test('Party Machine follows the lesson tempo from its short pickup through the last frame',()=>{
 let sample=null
 const practice=Function('playClip','playAction',region('function topRockBeat(', 'function renderStudio(')+';return practiceDance')(
  (_,motion,t,mix)=>{assert.equal(motion,clip);sample={t,mix}},()=>{})
 const actor={rig:{},limbs:[]}
 practice(actor,clip,-1)
 assert.equal(sample,null)
 practice(actor,clip,-.09)
 assert.deepEqual(sample,{t:0,mix:1})
 for(let i=0;i<=32*16;i++){
  practice(actor,clip,i/16)
  assert.deepEqual(sample,{t:Math.min(i/16+.09,511/16),mix:1})
 }
})

test('Four eight-count phrases retain heel tucks, sweeps, arm crosses and alternating punches',async()=>{
 const T=await import('../district/three.js')
 const play=Function('T','V',region('const clipRotation=','async function loadEnsemble')+';return playClip')(T,T.Vector3)
 const nodes=Array.from({length:15},()=>new T.Bone())
 const rest=nodes.map(()=>new T.Vector3())
 const sample=t=>play({nodes,rest},clip,t)
 const previous=nodes.map(n=>n.quaternion.clone())
 const ankle=side=>{
  const j=side===-1?5:10
  return new T.Vector3(0,-.55,0).applyQuaternion(nodes[j+1].quaternion)
   .add(new T.Vector3(0,-.55,0)).applyQuaternion(nodes[j].quaternion)
   .add(new T.Vector3(side*.135,0,0)).applyQuaternion(nodes[0].quaternion)
 }
 for(let frame=0;frame<512;frame++){
  sample(frame/16)
  nodes.forEach(({quaternion:q},j)=>{
   assert.ok(Math.abs(q.length()-1)<1e-5)
   if(frame)assert.ok(q.angleTo(previous[j])<1.02,'frame '+frame+', joint '+j)
   previous[j].copy(q)
  })
  assert.ok(ankle(-1).distanceTo(ankle(1))>.3)
 }
 const feet=[-1,-1,1,-1,1,1,-1,1]
 for(let i=0;i<32;i++){
  const side=feet[i%8]
  sample(i+.22)
  const kick=ankle(side)
  assert.ok(side*kick.x>.32,'kick direction '+i)
  if(i%4)assert.ok(kick.z>.22,'front kick '+i)
  else assert.ok(kick.z<.03,'side sweep '+i)
  sample(i+.75)
  const lifted=feet[(i+1)%8]
  assert.ok(ankle(lifted).y>ankle(-lifted).y+.20,'tuck '+i)
 }
 const wrist=side=>{
  const j=side===-1?3:8
  return new T.Vector3(0,-.345,0).applyQuaternion(nodes[j+1].quaternion)
   .add(new T.Vector3(0,-.387,0)).applyQuaternion(nodes[j].quaternion)
   .add(new T.Vector3(side*.278,0,0))
 }
 sample(.8)
 assert.ok(wrist(-1).x>0&&wrist(1).x<0)
 for(const [t,side] of [[22.15,-1],[23.15,1],[24.15,-1],[26.15,1]]){
  sample(t)
  assert.ok(side*wrist(side).x>.77&&Math.abs(wrist(-side).x)<.25)
 }
})
