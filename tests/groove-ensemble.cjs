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
