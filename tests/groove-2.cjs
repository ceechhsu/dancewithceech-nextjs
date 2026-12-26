const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const source=fs.readFileSync('district/city.js','utf8')
const slice=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)))
test('Dead Fool uses the packed Blender clip and lands after both jumps',async()=>{
 const T=await import('../district/three.js')
 const decode=Function('T','V','pi',slice('function decodeDealRig','async function loadDealRig')+';return decodeDealRig')(T,T.Vector3,Math.PI)
 const bytes=fs.readFileSync('district/deal.bin')
 assert.ok(bytes.length<250000)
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
 for(const start of [0,4]){
  assert.ok(Math.abs(floor(start))<.05)
  assert.ok(floor(start+2.4375)>.32)
  assert.ok(Math.abs(floor(start+3))<.05)
 }
 assert.equal(floor(-.25),floor(7.75))
 assert.equal(floor(0),floor(8))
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
