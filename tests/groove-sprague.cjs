const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')

test('Sprague fitting and street meshes fit the mobile budget and the same foot',()=>{
 const packed=readFileSync('district/sprague.bin')
 assert.ok(packed.length<300000)
 const data=gunzipSync(packed)
 assert.equal(data.toString('ascii',0,4),'SPR1')
 let offset=4
 function mesh(){
  const vertices=data.readUInt32LE(offset),indices=data.readUInt32LE(offset+4)
  offset+=8
  assert.ok(vertices>0&&vertices<=65536&&indices>0&&indices%3===0)
  assert.ok(offset+10*vertices+2*indices<=data.length)
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  const materials=new Set()
  for(let i=0;i<vertices;i++,offset+=10){
   for(let axis=0;axis<3;axis++){
    const value=data.readInt16LE(offset+2*axis)/50000
    min[axis]=Math.min(min[axis],value)
    max[axis]=Math.max(max[axis],value)
   }
   const material=data[offset+9]
   assert.ok(material<=15)
   materials.add(material)
  }
  assert.ok(materials.size>=3)
  for(let i=0;i<indices;i++,offset+=2)assert.ok(data.readUInt16LE(offset)<vertices)
  const [width,height,length]=max.map((x,i)=>x-min[i])
  assert.ok(width>.14&&width<.26&&height>.10&&height<.26&&length>.34&&length<.51)
  assert.ok(Math.abs(min[1]+.132)<.015&&min[2]<-.08&&max[2]>.23)
  return {indices,bounds:[...min,...max]}
 }
 const fitting=mesh(),street=mesh()
 assert.equal(offset,data.length)
 assert.ok(street.indices<fitting.indices)
 fitting.bounds.forEach((value,i)=>assert.ok(Math.abs(value-street.bounds[i])<.025))
})
const source=readFileSync('district/city.js','utf8')
const implementation=source.slice(source.indexOf('const wearables=new Map()'),source.indexOf('function wardrobeFor('))
test('latest footwear wins a slow download, and both feet reuse the right mesh',async()=>{
 const T=await import('../district/three.js')
 const bytes=Uint8Array.from(gunzipSync(readFileSync('district/sprague.bin'))).buffer
 const actor=()=>({tailoring:{o:{shoes:7}},rig:{},limbs:[{foot:new T.Group()},{foot:new T.Group()}]})
 const model=actor(),player=actor()
 let requests=0
 const fetch=async url=>{
  assert.equal(url,'/groove/guest/sprague.bin')
  requests++
  return {ok:true,arrayBuffer:async()=>bytes}
 }
 const {fitWearables,decodeWearable,ready}=Function('T','model','fetch','guest',implementation+
  ';function bindEnsemble(actor){fitWearables(actor)};return {fitWearables,decodeWearable,ready:()=>wearables.get("sprague").ready}')(T,model,fetch,true)
 assert.throws(()=>decodeWearable(bytes.slice(0,-2)))
 assert.throws(()=>decodeWearable(new ArrayBuffer(30)))
 fitWearables(model)
 fitWearables(player)
 model.tailoring.o.shoes=4
 fitWearables(model)
 await ready()
 assert.equal(requests,1)
 assert.equal(model.footwear,null)
 assert.equal(player.footwear.pieces.length,2)
 model.tailoring.o.shoes=7
 fitWearables(model)
 fitWearables(model)
 assert.equal(model.limbs[0].foot.children.length,1)
 assert.equal(model.footwear.pieces[0].geometry,model.footwear.pieces[1].geometry)
 assert.equal(player.footwear.pieces[1].material,model.footwear.pieces[0].material)
 assert.ok(model.footwear.pieces[0].geometry.index.count>player.footwear.pieces[0].geometry.index.count)
 player.welcome='gold'
 fitWearables(player)
 assert.ok(player.limbs.every(l=>!l.foot.children.length))
 assert.equal(model.footwear.pieces.length,2)
})
