const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
const decode=Function(slice('function decodeEnsemble','let ensemble=null')+';return decodeEnsemble')()
const ensemble=decode(Uint8Array.from(zlib.gunzipSync(fs.readFileSync('district/ensemble.bin'))).buffer)
const clothID=0xd7c10000

test('starter tee, sleeves and bare feet use the existing rig and correct skin slots',async()=>{
 const T=await import('../district/three.js')
 const dyesFor=s=>s.split(' ').map(h=>new T.Color('#'+h))
 const wardrobe=Function('T','ensemble','clothID','dyesFor','goods',slice('function wardrobeFor(','const bottomCuts=')+';return wardrobeFor')(T,ensemble,clothID,dyesFor,[...Array(5)].map(()=>[,,,, '#abcdef']))
 const o={outfit:22,bottom:5,shoes:8,hat:1,chain:0}
 const skin=new T.Color('#af6349')
 const group=()=>new T.Group()
 const a={
  tailoring:{o,col:'#fffefb',brim:group(),coat:group(),stripe:group()},hats:[],face:{material:{color:skin}},
  limbs:[-1,1].map(i=>({i,arm:group(),foot:group(),leg:group(),low:group(),shin:group()})),jacketFit:group(),body:group()
 }
 const worn=()=>{
  const list=[]
  wardrobe(a,(id,obj,bone,palette,mirror)=>{
   const part=ensemble.parts.get(clothID+id)
   assert.ok(part&&part.n>30&&part.hip===0)
   assert.ok(part.dye.every(k=>palette[k]?.isColor))
   if(id>=14){assert.ok(part.dye.includes(3));assert.equal(palette[3],skin)}
   if(id===16)assert.equal(mirror,bone===a.limbs[0].foot)
   list.push(id)
  })
  return list.sort((x,y)=>x-y)
 }
 assert.deepEqual(worn(),[13,14,14,15,15,16,16])
 o.shoes=0
 assert.deepEqual(worn(),[4,4,13,14,14,15,15])
 o.outfit=0
 assert.deepEqual(worn(),[4,4,6,7,7,8,8])
 // The new style still renders against a cached release from before this addition.
 const keep=ensemble.parts
 try{
  ensemble.parts=new Map([...keep].filter(([k])=>k<clothID+13))
  o.outfit=22;o.shoes=8
  assert.deepEqual(worn(),[4,4,6,7,7,8,8])
 }finally{ensemble.parts=keep}
})

test('starter jeans follow every existing waist and stay distinct from Harbor denim',async()=>{
 const T=await import('../district/three.js')
 const cut=Function('T','dyesFor',slice('const bottomCuts=','function bindEnsemble(')+';return tailoredLeg')(T,s=>s.split(' ').map(h=>new T.Color('#'+h)))
 for(const raw of ensemble.parts.values()){
  if(!raw.hip)continue
  const jeans=cut(raw,5)
  assert.notEqual(jeans.n,cut(raw,1).n)
  assert.ok(jeans.p.every(Number.isFinite)&&jeans.normal.every(Number.isFinite))
  assert.deepEqual(jeans.p.subarray(0,11*32*3),raw.p.subarray(0,11*32*3))
  assert.ok(jeans.idx.every(i=>i<jeans.n)&&jeans.dye.every(i=>i<5))
  assert.ok(jeans.w.some((w,j)=>jeans.second[j]===raw.hip+1&&w>0&&w<255))
 }
})
