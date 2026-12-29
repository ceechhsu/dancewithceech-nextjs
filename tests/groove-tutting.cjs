const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const region=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
const decode=Function(region('function decodeAction(', 'let ensemble=null')+';return view=>decodeWristClip(view,1.78)')()
const bytes=fs.readFileSync('district/tutting.bin')
const raw=Uint8Array.from(zlib.gunzipSync(bytes))
const clip=decode(new DataView(raw.buffer))

test('Tutting is confined to the four offbeat lessons, with independent wrist rotations',async()=>{
 const js=fs.readFileSync('district/hands.js')
 const {isTutting,isTopRock,lessons}=await import('data:text/javascript;base64,'+js.toString('base64'))
 assert.deepEqual(lessons.map(l=>l.level).filter(isTutting),[29,30,31,32])
 assert.ok(lessons.every(l=>!isTutting(l.level)||!isTopRock(l.level)))
 assert.equal(clip.size,512)
 assert.equal(clip.beats,32)
 assert.equal(clip.wrists.length,512*8)
 assert.ok(bytes.length<64*1024)
 assert.throws(()=>decode(new DataView(raw.buffer,0,raw.length-1)))
 const corrupt=raw.slice()
 corrupt.fill(0,4+512*182,4+512*182+8)
 assert.throws(()=>decode(new DataView(corrupt.buffer)),/wrist/)
})

test('Tutting plays the pickup, locks to the lesson clock, then holds the exit without looping',()=>{
 const {practiceDance}=Function('playClip','playAction',region('function topRockBeat(', 'function renderStudio(')+';return {practiceDance}')(
  (_,motion,t,mix)=>{assert.equal(motion,clip);sample={t,mix}},()=>{})
 let sample=null
 const actor={rig:{},limbs:[]}
 practiceDance(actor,clip,-5)
 assert.equal(sample,null)
 practiceDance(actor,clip,-1.78)
 assert.deepEqual(sample,{t:0,mix:1})
 for(let i=0;i<=32*16;i++){
  practiceDance(actor,clip,i/16)
  assert.equal(sample.mix,1)
  assert.equal(sample.t,Math.min(i/16+1.78,511/16))
 }
})

test('Tutting wrist bends, crossed arms, joined palms and final knee lift survive playback',async()=>{
 const T=await import('../district/three.js')
 const play=Function('T','V',region('const clipRotation=','async function loadEnsemble')+';return playClip')(T,T.Vector3)
 const nodes=Array.from({length:15},()=>new T.Bone())
 const rest=nodes.map(()=>new T.Vector3())
 const sample=t=>play({nodes,rest},clip,t)
 const previous=nodes.map(n=>n.quaternion.clone())
 const bends=[0,0]
 for(let frame=0;frame<512;frame++){
  sample(frame/16)
  nodes.forEach(({quaternion:q},j)=>{
   assert.ok(Math.abs(q.length()-1)<1e-5)
   if(frame)assert.ok(q.angleTo(previous[j])<1.02,'frame '+frame+', joint '+j)
   previous[j].copy(q)
   if(j>12){
    const down=new T.Vector3(0,-1,0)
    const angle=down.angleTo(down.clone().applyQuaternion(q))
    assert.ok(angle<1.6)
    if(angle>1.22)bends[j-13]++
   }
  })
 }
 assert.ok(bends.every(n=>n>100))
 const wrist=side=>{
  const j=side===-1?3:8
  return new T.Vector3(0,-.345,0).applyQuaternion(nodes[j+1].quaternion)
   .add(new T.Vector3(0,-.387,0)).applyQuaternion(nodes[j].quaternion)
   .add(new T.Vector3(side*.278,0,0))
 }
 sample(10.25)
 assert.ok(wrist(-1).x>0&&wrist(1).x<0)
 sample(11.125)
 assert.ok(wrist(-1).y>.35 && wrist(-1).distanceTo(wrist(1))<.10)
 sample(31.25)
 const foot=new T.Vector3(0,-.55,0).applyQuaternion(nodes[6].quaternion)
  .add(new T.Vector3(0,-.55,0)).applyQuaternion(nodes[5].quaternion)
  .add(new T.Vector3(-.135,1.23,0)).applyQuaternion(nodes[0].quaternion)
  .add(nodes[0].position)
 assert.ok(foot.y>.50)
})
