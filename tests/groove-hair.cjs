const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))

// Run the game wardrobe and the actual packed skin headlessly, without WebGL.
async function editor(){
 const T=await import('../district/three.js')
 const bytes=Uint8Array.from(zlib.gunzipSync(fs.readFileSync('district/ensemble.bin'))).buffer
 return Function('T','bytes',[
  'const V=T.Vector3,pi=Math.PI,s=new T.Scene(),phones=null,cup=null,contactMap=null,legCut=new T.Texture(),profiles=new Map(),cutPalette=new Map()',
  slice('const goods=','const coinText='),slice('const moves=','\n'),slice('const giftNames=','\n'),
  slice('const cube=new T.BoxGeometry','function sign('),slice('function group(parent','const contactMap'),
  slice('function tailor(','const clipRotation='),slice('function dancer(','const you=dancer('),
  slice('const starters=[','function randomizeAppearance('),slice('let rockerGeo','const welcomeEffects='),
  slice('function customize(','const dress=customize('),slice('function resetMove(','// Contralateral'),
  'const actor=dancer(0,0,gold,"#af6349",navy),dress=customize(actor)',
  'return {actor,dress,hairGeometry,applyMeasurements,load(){ensemble=decodeEnsemble(bytes)}}'
 ].join('\n'))(T,bytes)
}
const style={outfit:22,look:0,skin:2,face:0,build:1,height:1,hat:1,bottom:5,shoes:8,chain:0,hairTone:2}
test('four cuts use bounded, reusable geometry and keep their dye and head weights',async()=>{
 const {hairGeometry}=await editor()
 const cuts=new Set()
 for(const id of [8,9,10,11]){
  for(const covered of id===9||id===10?[false,true]:[false]){
   const g=hairGeometry(id,covered),{n,p,normal,idx,dye,w}=g.userData.hairPart
   cuts.add(g)
   assert.equal(hairGeometry(id,covered),g)
   assert.ok(n>0&&n<3500)
   assert.ok([...p,...normal,...g.attributes.color.array].every(Number.isFinite))
   assert.ok(idx.length%3===0&&idx.every(i=>i<n))
   assert.ok(w.every(v=>v===255)&&dye.every((v,i)=>v===i))
   g.computeBoundingBox()
   if(covered)assert.ok(g.boundingBox.max.y<.05,'hat clears locks')
   else assert.ok(g.boundingBox.max.y>.2,'visible silhouette')
  }
 }
 assert.equal(cuts.size,6)
})
test('changing cut, dye or cap keeps the same batched skin path and restores legacy styles',async()=>{
 const {actor,dress,load}=await editor()
 const hair=()=>actor.head.children.find(m=>m.visible&&m.geometry?.userData.hairPart)
 dress({...style,hair:8})
 assert.ok(hair()?.layers.isEnabled(0),'direct renderer before skin loads')
 load()
 for(const id of [8,9,10,11]){
  dress({...style,hair:id})
  assert.ok(actor.rig)
  const g=hair().geometry
  assert.equal(hair().material.color.getHexString(),'77391f')
  assert.ok(!hair().layers.isEnabled(0),'drawn only by the skin')
  const mesh=actor.rig.mesh.geometry
  assert.ok(mesh.attributes.position.array.every(Number.isFinite))
  dress({...style,hair:id,hat:0})
  assert.ok(actor.rig)
  assert.equal(!!hair(),id===9||id===10)
  dress({...style,hair:id,hairTone:3})
  assert.equal(hair().geometry,g)
  assert.equal(hair().material.color.getHexString(),'efb94e')
  dress({...style,hair:0})
  assert.ok(actor.rig&&actor.scalp.visible&&actor.head.children[2].visible&&!hair())
 }
})

test('adjusting measurements in place matches reopening a newly fitted avatar',async()=>{
 const {actor,dress,applyMeasurements,load}=await editor()
 load()
 const points=()=>{
  actor.base.updateMatrixWorld(true)
  const mesh=actor.rig.mesh
  mesh.skeleton.update()
  const result=[]
  for(let i=0;i<mesh.geometry.attributes.position.count;i+=43){
   const v=mesh.getVertexPosition(i,actor.head.position.clone()).applyMatrix4(mesh.matrixWorld)
   result.push(...v.toArray())
  }
  return result
 }
 for(const [heightInches,weightLb,hair] of [[60,90,11],[60,300,10],[84,90,9],[84,300,8]]){
  dress({...style,hair})
  const o={...style,hair,heightInches,weightLb}
  applyMeasurements(actor,o)
  const adjusted=points()
  dress(o)
  const saved=points()
  assert.equal(adjusted.length,saved.length)
  assert.ok(adjusted.every((v,i)=>Math.abs(v-saved[i])<1e-5))
 }
})
