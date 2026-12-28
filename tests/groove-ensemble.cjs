const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
const decode=Function(slice('function decodeEnsemble','let ensemble=null')+';return decodeEnsemble')()
const packed=fs.readFileSync('district/ensemble.bin')
const bytes=Uint8Array.from(zlib.gunzipSync(packed)).buffer
const library=decode(bytes)
test('mobile Blender library has bounded size, valid weights and topology',()=>{
 assert.ok(packed.length<550000)
 assert.ok(library.parts.size>=180)
 assert.throws(()=>decode(bytes.slice(0,-1)))
 assert.throws(()=>decode(new ArrayBuffer(30)))
 let hips=new Set()
 for(const part of library.parts.values()){
  assert.ok(part.n>0&&part.idx.length>0)
  if(part.hip){
   hips.add(part.hip)
   assert.ok(part.w.some(w=>w>0&&w<255))
  }else assert.ok(part.w.every(w=>w===255))
 }
 assert.deepEqual([...hips].sort((a,b)=>a-b),[5,10])
})
test('six studio dances, specialty, walk and idle actions loop at their original beat lengths',async()=>{
 const T=await import('../district/three.js')
 const sample=Function('ensemble','T','V',slice('const clipRotation=','async function loadEnsemble')+';return playAction')(library,T,T.Vector3)
 const nodes=Array.from({length:13},()=>new T.Bone())
 const actor={rig:{nodes,rest:nodes.map(n=>n.position.clone())}}
 function at(c,t){
  sample(actor,c,t)
  return nodes.flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray()])
 }
 assert.deepEqual(library.actions.map(a=>a.beats),[4,16,16,16,16,16,4,2,4,4,4])
 const signatures=new Set()
 library.actions.forEach(({size,beats},i)=>{
  assert.deepEqual(at(i,0),at(i,beats))
  assert.deepEqual(at(i,-.125),at(i,beats-.125))
  signatures.add(JSON.stringify(at(i,.75)))
  for(let j=0;j<size;j++){
   assert.ok(at(i,(j+.5)*beats/size).every(Number.isFinite))
   assert.ok(nodes.every(n=>Math.abs(n.quaternion.length()-1)<.00001))
  }
 })
 assert.equal(signatures.size,11)
})

test('Nova and Rio cycle all six studio dances without mirroring or jumping between poses',async()=>{
 const T=await import('../district/three.js')
 const play=Function('ensemble','T','V',slice('const clipRotation=','async function loadEnsemble')+';return playAction')(library,T,T.Vector3)
 const moves=Function(slice('const moves=','\n')+';return moves')()
 const ids=[]
 const rehearse=Function('moves','playAction',slice('function rehearse(','function plazaDancers(')+';return rehearse')(moves,(actor,id,time,mix)=>{
  ids[actor.index]=id
  play(actor,id,time,mix)
 })
 const actors=[0,1].map(index=>{
  const nodes=Array.from({length:13},()=>new T.Bone())
  return {index,rig:{nodes,rest:nodes.map(n=>n.position.clone())}}
 })
 const seen=[new Set(),new Set()]
 for(let beat=0;beat<=192;beat+=.25){
  actors.forEach((actor,i)=>{
   rehearse(actor,i,beat)
   seen[i].add(ids[i])
   for(const n of actor.rig.nodes)assert(Math.abs(n.quaternion.length()-1)<.00001)
  })
  assert.notEqual(ids[0],ids[1])
 }
 for(const set of seen)assert.deepEqual([...set].sort(),[0,1,2,3,4,5])
 for(const actor of actors){
  for(let phrase=1;phrase<=6;phrase++){
   const edge=phrase*16-actor.index*4
   rehearse(actor,actor.index,edge-.00001)
   const before=actor.rig.nodes.map(n=>n.clone())
   rehearse(actor,actor.index,edge)
   actor.rig.nodes.forEach((n,i)=>{
    assert(n.position.distanceTo(before[i].position)<.001)
    assert(n.quaternion.angleTo(before[i].quaternion)<.001)
   })
  }
 }
})

test('Blender garment meshes map to valid runtime fabric slots',()=>{
 for(let id=1;id<=12;id++){
  const mesh=library.parts.get(0xd7c10000+id)
  assert.ok(mesh&&mesh.n>50)
  assert.equal(mesh.hip,0)
  assert.ok(mesh.dye.every(k=>k<=(id===1||id===10?6:5)))
  assert.ok(mesh.idx.every(i=>i<mesh.n))
 }
})

test('all four bottoms preserve every Blender waist seam and bend into the matching shin',async()=>{
 const T=await import('../district/three.js')
 const cut=Function('T','dyesFor',slice('const bottomCuts=','function bindEnsemble(')+';return tailoredLeg')(T,s=>s.split(' ').map(h=>new T.Color('#'+h)))
 for(const raw of library.parts.values()){
  if(!raw.hip)continue
  // The exported hip uses 32 vertices per ring, ordered from the waist down.
  assert.ok(raw.dye.every((k,j)=>k===j))
  const seam=11*32
  for(let style=1;style<=4;style++){
   const part=cut(raw,style)
   assert.equal(cut(raw,style),part)
   assert.deepEqual(part.p.subarray(0,seam*3),raw.p.subarray(0,seam*3))
   assert.deepEqual(part.w.subarray(0,seam),raw.w.subarray(0,seam))
   assert.ok(part.p.every(Number.isFinite)&&part.normal.every(Number.isFinite))
   assert.ok(part.idx.length<2500*3&&part.idx.every(i=>i<part.n))
   assert.ok(part.second.every(j=>j===1||j===raw.hip+1))
   assert.ok(part.w.some((w,j)=>part.second[j]===raw.hip+1&&w>0&&w<255))
   assert.ok(part.dye.every(k=>k<=5))
   assert.equal(part.dye.includes(5),style===2,'only the shorts expose skin')
  }
 }
})

test('solo opponents warm up through the demonstration and land on the exact first dance pose',async()=>{
 const T=await import('../district/three.js')
 const play=Function('ensemble','T','V',slice('const clipRotation=','async function loadEnsemble')+';return playAction')(library,T,T.Vector3)
 const nodes=Array.from({length:13},()=>new T.Bone())
 const actor={rig:{nodes,rest:nodes.map(n=>n.position.clone())},twoStep:t=>play(actor,0,t)}
 const demonstrate=(u,a,id)=>play(a,id,Math.max(0,u))
 const {performMove,rivalMove}=Function('playAction','demonstrate',slice('function flossMove(','function streetView(')+';return {performMove,rivalMove}')(play,demonstrate)
 const snapshot=()=>nodes.flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray()])
 for(const id of [1,2,4])for(const move of id===4?['floss']:[0,1,2,3,4,5]){
  let prev
  for(let u=-8.5;u<0;u+=.25){
   rivalMove(actor,id,move,u)
   const current=snapshot()
   assert.ok(current.every(Number.isFinite))
   if(prev)assert.ok(current.some((x,j)=>Math.abs(x-prev[j])>.001),'frozen at '+u)
   prev=current
  }
  rivalMove(actor,id,move,-.00001)
  const before=nodes.map(b=>b.clone())
  rivalMove(actor,id,move,0)
  nodes.forEach((bone,i)=>{
   assert.ok(bone.position.distanceTo(before[i].position)<.001,[id,move,i,bone.position.distanceTo(before[i].position)].join(" "))
   assert.ok(bone.quaternion.angleTo(before[i].quaternion)<.001)
  })
  for(let i=0;i<128;i++){
   rivalMove(actor,id,move,i/8)
   const actual=snapshot()
   performMove(actor,move,i/8)
   assert.deepEqual(actual,snapshot())
  }
 }
 // The live player in a private challenge and the tutorial keep their original demos.
 for(const id of [3,6]){
  rivalMove(actor,id,0,-2)
  const actual=snapshot()
  performMove(actor,0,-2)
  assert.deepEqual(actual,snapshot())
 }
})
