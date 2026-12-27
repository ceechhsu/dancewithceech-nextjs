const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')

for(const item of ['derby','tophat','tinsley']){
 test(item+' fitting and street models share the same fit and stay within the mobile budget',()=>{
  const packed=readFileSync('district/'+item+'.bin')
  assert.ok(packed.length<310000,'compressed asset exceeds 310 KB')
  const bytes=gunzipSync(packed)
  assert.equal(bytes.toString('ascii',0,4),'SPR1')
  let offset=4
  function mesh(){
   const vertices=bytes.readUInt32LE(offset),indices=bytes.readUInt32LE(offset+4)
   offset+=8
   assert.ok(vertices>0&&vertices<=65536&&indices>0&&indices%3===0)
   assert.ok(offset+10*vertices+2*indices<=bytes.length)
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
   const finishes=new Set()
   for(let i=0;i<vertices;i++,offset+=10){
    for(let axis=0;axis<3;axis++){
     const value=bytes.readInt16LE(offset+axis*2)/50000
     min[axis]=Math.min(min[axis],value)
     max[axis]=Math.max(max[axis],value)
    }
    const finish=bytes[offset+9]
    assert.ok(finish<=15)
    finishes.add(finish)
   }
   assert.ok(finishes.size>=3)
   for(let i=0;i<indices;i++,offset+=2)assert.ok(bytes.readUInt16LE(offset)<vertices)
   const [width,height,length]=max.map((x,i)=>x-min[i])
   if(item==='tinsley'){
    assert.ok(width>.14&&width<.26&&height>.10&&height<.26&&length>.34&&length<.51)
    assert.ok(Math.abs(min[1]+.132)<.015&&min[2]<-.08&&max[2]>.23)
   }else{
    assert.ok(width>=.36&&width<=.57,'brim width')
    assert.ok(max[1]>=.23&&max[1]<=.42,'crown height')
    assert.ok(min[1]>=-.03&&min[1]<=.09,'brim height')
   }
   return {indices,bounds:[...min,...max]}
  }
  const fitting=mesh(),street=mesh()
  assert.equal(offset,bytes.length)
  assert.ok(street.indices<fitting.indices,'street mesh should be lighter')
  fitting.bounds.forEach((value,i)=>assert.ok(Math.abs(value-street.bounds[i])<.025,'fit differs between detail levels'))
 })
}

test('late deliveries respect the latest hat, shoe and swatch, including welcome gifts and retries',async()=>{
 const T=await import('../district/three.js')
 const source=readFileSync('district/city.js','utf8')
 const implementation=source.slice(source.indexOf('const wearables=new Map()'),source.indexOf('function wardrobeFor('))
 const actor=()=>({rig:{},tailoring:{o:{shoes:6,hat:7}},head:new T.Group(),limbs:[{foot:new T.Group()},{foot:new T.Group()}]})
 const model=actor(),dancer=actor()
 const requests=[],pending={}
 const fetch=url=>new Promise(resolve=>{
  requests.push(url)
  pending[url]=resolve
 })
 const deliver=async(name,ok=true)=>{
  const path='/groove/'+name+'.bin'
  const asset=wearables.get(name)
  pending[path]({ok,arrayBuffer:async()=>Uint8Array.from(readFileSync('district/'+name+'.bin')).buffer})
  await asset.ready
 }
 const {fitWearables,wearables}=Function('T','model','fetch','guest','console',
  source.match(/^const dyesFor=.*$/m)[0]+'\n'+implementation+
  ';function bindEnsemble(a){fitWearables(a)};return {fitWearables,wearables}')(T,model,fetch,false,{warn(){}})
 fitWearables(model)
 fitWearables(dancer)
 Object.assign(model.tailoring.o,{hat:11,shoes:4})
 fitWearables(model)
 model.tailoring.o.hat=15
 fitWearables(model)
 await deliver('tophat')
 await deliver('derby')
 await deliver('tinsley')
 assert.equal(model.head.children.length,1)
 assert.equal(model.headwear.shade,4)
 assert.equal(model.head.children[0].geometry,wearables.get('tophat').meshes.fitting)
 assert.equal(model.footwear,null)
 assert.equal(dancer.head.children[0].geometry,wearables.get('derby').meshes.street)
 assert.equal(dancer.footwear.pieces.length,2)
 for(let hat=7;hat<=15;hat++){
  model.tailoring.o.hat=hat
  fitWearables(model)
  assert.equal(model.head.children.length,1)
  assert.equal(model.headwear.shade,hat-(hat<=10?7:11))
 }
 assert.equal(requests.length,3)
 dancer.welcome='cap'
 fitWearables(dancer)
 assert.equal(dancer.head.children.length,0)
 dancer.welcome='neon'
 fitWearables(dancer)
 assert.ok(dancer.limbs.every(l=>!l.foot.children.length))
 assert.equal(dancer.head.children.length,1)
 model.tailoring.o.shoes=7
 fitWearables(model)
 await deliver('sprague',false)
 assert.equal(model.footwear,null)
 assert.equal(wearables.has('sprague'),false)
 fitWearables(model)
 await deliver('sprague')
 assert.equal(model.footwear.pieces.length,2)
 assert.equal(model.head.children.length,1)
})
