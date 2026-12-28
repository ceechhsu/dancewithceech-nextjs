const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const source=fs.readFileSync('district/city.js','utf8')
const slice=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)))
test('Dead Fool: full eight-bar Blender dance with planted feet, airborne turns and a held finish',async()=>{
 const T=await import('../district/three.js')
 const decode=Function('T','V','pi',slice('function decodeDealRig','async function loadDealRig')+';return decodeDealRig')(T,T.Vector3,Math.PI)
 const packed=fs.readFileSync('district/deal.bin')
 const bytes=require('node:zlib').gunzipSync(packed)
 assert.ok(packed.length<250000)
 assert.equal(bytes.readUInt32LE(12),(13+64)*8)
 const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)
 assert.throws(()=>decode(data.slice(0,-1)))
 const {mesh,pose}=decode(data)
 const g=mesh.geometry
 assert.equal(g.groups.length,3)
 assert.ok(g.index.count/3<16000)
 for(const index of g.index.array)assert.ok(index<g.attributes.position.count)
 for(const index of g.attributes.skinIndex.array)assert.ok(index<mesh.skeleton.bones.length)
 const coord=new T.Vector3()
 function floor(t){
  pose(t)
  let z=Infinity
  for(let i=0;i<g.attributes.position.count;i++){
   mesh.getVertexPosition(i,coord)
   z=Math.min(z,coord.z)
  }
  return z
 }
 for(const t of [0,8,16,23,31,35,36,39,43,44,47,51,52,55,63])assert.ok(Math.abs(floor(t))<.05,'ground '+t)
 for(const t of [32,34,40,41,42,48,49,50,56])assert.ok(floor(t)>.13,'jump '+t)
 // The battle path must animate from the demo through the first tap.
 const perform=Function(slice('function lastWaveMove(', 'function rehearse(')+';return performMove')()
 const actor={blender:pose}
 for(const move of ['byeByeBye','lastWave']){
  let prev
  for(let u=-8.5;u<=0;u+=.5){
   perform(actor,move,u)
   const p=mesh.skeleton.bones.map(b=>b.position.clone())
   if(prev)assert.ok(p.some((v,k)=>v.distanceTo(prev[k])>.025),'motion '+u)
   prev=p
  }
 }
 for(let i=-104;i<0;i++)assert.ok(Math.abs(floor(i/8))<.05,'foot contact '+i)
 pose(-.125)
 const planted=mesh.skeleton.bones[11].position.clone()
 const raised=mesh.skeleton.bones[5].position.clone()
 pose(0)
 assert.ok(planted.distanceTo(mesh.skeleton.bones[11].position)<.01)
 assert.ok(raised.z>mesh.skeleton.bones[5].position.z)

 assert.equal(floor(0),floor(64))
 const distinct=new Set()
 let previous
 for(let i=-13*16;i<=1024;i++){
  pose(Math.min(i/16,63.875))
  const p=mesh.skeleton.bones.map(b=>b.position.clone())
  if(previous)for(let k=0;k<p.length;k++)assert.ok(p[k].distanceTo(previous[k])<.32,'joint '+k+' frame '+i)
  if(i<1024&&i%256===0)distinct.add(JSON.stringify(p))
  previous=p
 }
 assert.equal(distinct.size,4)

})
test('battle sound is in stereo, bounded and identical on both devices',()=>{
 const compose=Function('pi','let lastKey=-1;'+slice('function compose(','const films=')+';return compose')(Math.PI)
 const ctx={createBuffer(ch,length,rate){const tracks=Array.from({length:ch},()=>new Float32Array(length));return {getChannelData:i=>tracks[i],tracks,length,rate}}}
 for(const bars of [4,8]){
  const beat=60/113
  const a=compose(ctx,beat,bars,387),b=compose(ctx,beat,bars,387)
  assert.equal(a.length,Math.round(bars*4*beat*a.rate))
  assert.equal(a.tracks.length,2)
  assert.notDeepEqual(a.tracks[0],a.tracks[1])
  assert.deepEqual(a.tracks,b.tracks)
  for(const track of a.tracks)assert.ok(track.every(v=>Math.abs(v)<.8))
 }
})
