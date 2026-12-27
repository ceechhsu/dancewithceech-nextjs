const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
const line=start=>src.split('\n').find(s=>s.startsWith(start))
function editor(state={},rewards={}){
 return Function('state','gifts','initial','balance','count',[
  section('const goods=','function signInGuest'),
  section(' const basics=',' let initial=guest'),
  line('const blocks=[], venues='),line('const shopFields='),line('const giftNames='),
  "const moves=['Two-Step','Roger Rabbit','Running Man','Twirl','Leo Walk','Skeeter'],gold='#fff',mint='#abc'",
  section('const starters=[','let battlePoints='),
  section('function restriction(','function cafe('),
  section('function coversSlot(','async function putAwayGift'),
  'return {fresh,wardrobeChoices,randomizeAppearance,fields,mergeGuest,coversSlot,basics,measures,setMeasure,applyMeasurements}'
 ].join('\n'))(state,{wear:rewards.wear||[]},{rare:rewards.rare||[]},()=>state.points||0,i=>i===0&&state.complete?4:0)
}
const ids=(e,key,style=e.fresh.style)=>e.wardrobeChoices(style,key).map(([id])=>id)
test('a new wardrobe offers just the five basics, with no preset bypass',()=>{
 const e=editor()
 for(const [key,id] of Object.entries({outfit:22,bottom:5,shoes:8,hat:1,chain:0})){
  assert.equal(e.fresh.style[key],id)
  assert.deepEqual(ids(e,key),[id])
 }
})
test('the wardrobe shows earned and purchased items and their colors',()=>{
 const e=editor({owned:[0,7,10,13],points:100,complete:true},{wear:['jacket'],rare:['rope']})
 assert.deepEqual(ids(e,'outfit'),[4,17,20,22])
 assert.deepEqual(ids(e,'bottom'),[3,5])
 assert.deepEqual(ids(e,'hat'),[1,3,7,8,9,10])
 assert.deepEqual(ids(e,'shoes'),[7,8])
 assert.deepEqual(ids(e,'chain'),[0,2,3])
 assert.deepEqual(ids(e,'bottom',{...e.fresh.style,outfit:17}),[0,3,5])
})
test('randomizing a dancer only changes physical features, and keeps every index valid',()=>{
 const e=editor(),style={...e.fresh.style,outfit:17,bottom:3,hat:9,shoes:6,chain:2,kitTone:4}
 const outfit={...style}
 for(let i=0;i<80;i++){
  e.randomizeAppearance(style)
  for(const k of Object.keys(e.basics))assert.equal(style[k],outfit[k])
  for(const [key,labels] of Object.entries(e.fields))assert.ok(labels[style[key]])
  for(const [key,{min,max}] of Object.entries(e.measures)){
   assert.ok(Number.isInteger(style[key])&&style[key]>=min&&style[key]<=max)
  }
  assert.equal(style.baseKit,1)
 }
})
test('opting into a guest look keeps old clothing choices, purchases and earned items',()=>{
 const old={style:{outfit:15,hat:1,chain:0,shoes:3},points:200,stars:[1],passes:[0,1],owned:[0],shopSpent:25}
 const e=editor(old)
 const merged=e.mergeGuest(old,e.fresh,true)
 assert.ok(!merged.style.baseKit)
 assert.equal(e.fresh.style.baseKit,1)
 assert.ok(ids(e,'outfit',merged.style).includes(15))
 assert.ok(ids(e,'outfit',merged.style).includes(17))
 assert.deepEqual(merged.owned,old.owned)
 assert.deepEqual(merged.stars,old.stars)
 assert.equal(merged.shopSpent,25)
 assert.deepEqual(e.mergeGuest(old,e.fresh,false).style,old.style)
})
test('welcome items cover only the wardrobe fields that they replace',()=>{
 const {coversSlot,basics,measures,setMeasure,applyMeasurements}=editor()
 for(const [gift,keys] of Object.entries({neon:['shoes'],cap:['hat'],gold:['outfit','bottom','shoes'],fire:[],diamond:['chain']})){
  for(const key of Object.keys(basics))assert.equal(coversSlot(key,gift),keys.includes(key))
 }
})

test('height and weight use whole inches and pounds, including each endpoint',()=>{
 const {fresh,fields,measures,setMeasure}=editor()
 const o={...fresh.style}
 assert.equal(o.heightInches,72)
 assert.equal(o.weightLb,165)
 assert.deepEqual(fields.hair.slice(8),['Mohawk','Mullet','Jerry Curl','Gumby'])
 for(const [key,start,end,first,last] of [['heightInches',60,84,'5′ 0″','7′ 0″'],['weightLb',90,300,'90 lb','300 lb']]){
  const m=measures[key]
  assert.equal(m.format(start),first)
  assert.equal(m.format(end),last)
  for(let i=start-1;i<=end+1;i++){
   setMeasure(o,key,i)
   assert.equal(m.read(o),Math.min(end,Math.max(start,i)))
   if(key==='heightInches')assert.equal(o.height,i<68?0:i>75?2:1)
  }
 }
})
test('scaling preserves legacy fits, adjusts the preview continuously and does not compound',()=>{
 const {measures,setMeasure,applyMeasurements}=editor()
 const node=()=>({scale:{set(x,y,z){Object.assign(this,{x,y,z})}}})
 const a={base:node(),head:node(),headShape:{x:.93,y:.97,z:.96},limbs:[{foot:node()}]}
 const {scale}=a.base
 for(const [height,y] of [.89,1,1.085].entries()){
  const old={build:2,height}
  applyMeasurements(a,old)
  assert.deepEqual([scale.x,scale.y,scale.z],[1.12,y,1])
  assert.equal(measures.heightInches.read(old),[64,72,78][height])
  assert.equal(measures.weightLb.read(old),165)
  assert.deepEqual(old,{build:2,height})
 }
 const o={build:1}
 for(let i=60;i<=84;i++){
  setMeasure(o,'heightInches',i)
  applyMeasurements(a,o)
  assert.equal(scale.y,i/72)
  const head=a.head.scale
  assert.ok(Math.abs(head.x*scale.x/a.headShape.x-head.y*scale.y/a.headShape.y)<1e-10)
  assert.ok(Math.abs(head.z*scale.z/a.headShape.z-head.y*scale.y/a.headShape.y)<1e-10)
 }
 setMeasure(o,'heightInches',72)
 let width=0,depth=0
 for(let i=90;i<=300;i++){
  setMeasure(o,'weightLb',i)
  applyMeasurements(a,o)
  assert.ok(scale.x>width&&scale.z>depth)
  assert.ok(Math.abs(a.head.scale.x*scale.x-a.headShape.x)<1e-10)
  assert.ok(Math.abs(a.head.scale.z*scale.z-a.headShape.z)<1e-10)
  width=scale.x
  depth=scale.z
 }
 setMeasure(o,'weightLb',165)
 applyMeasurements(a,o)
 assert.equal(a.limbs[0].foot.scale.x,1)
 assert.equal(a.limbs[0].foot.scale.z,1)
})

test('wardrobe lists only purchased hat colors unless the dancer owns an original bundle',()=>{
 const one=editor({owned:[16,22]})
 assert.deepEqual(ids(one,'hat'),[1,8,14])
 assert.equal(one.fields.hat[8],'Felt derby · White')
 assert.equal(one.fields.hat[14],'Classic top hat · Purple')
 const mixed=editor({owned:[8,17]})
 assert.deepEqual(ids(mixed,'hat'),[1,9,11,12,13,14,15])
})
