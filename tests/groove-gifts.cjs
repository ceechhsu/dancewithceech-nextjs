const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const m={}
Function('exports',ts.transpileModule(fs.readFileSync('src/lib/district.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m)
test('plain starter clothing and each face work without points or purchases',()=>{
 const {style}=m.empty
 assert.deepEqual(style,{look:0,skin:2,height:1,build:1,hair:0,hat:1,outfit:22,bottom:5,shoes:8,chain:0,face:0,hairTone:0,kitTone:0,baseKit:1,heightInches:72,weightLb:165})
 for(let face=0;face<=5;face++)assert.ok(m.valid({...m.empty,style:{...style,face}}))
 for(const face of [null,'0',false,-1,1.5,6])assert.equal(m.valid({...m.empty,style:{...style,face}}),false)
 for(const baseKit of [null,'1',true,-1,0.5,2])assert.equal(m.valid({...m.empty,style:{...style,baseKit}}),false)
 assert.ok(m.valid({...m.empty,style:{...style,baseKit:0}}))
 for(const [key,id] of [['shoes',9],['outfit',23],['bottom',6],['shoes',4],['shoes',5],['outfit',17],['hat',4],['chain',2]]){
  for(const baseKit of [0,1])assert.equal(m.valid({...m.empty,style:{...style,baseKit,[key]:id}}),false)
 }
})

test('height, weight and hairstyles cover every slider setting and preserve older saves',()=>{
 const accepts=changes=>m.valid({...m.empty,style:{...m.empty.style,...changes}})
 for(const [key,low,high] of [['heightInches',60,84],['weightLb',90,300],['hair',0,11]]){
  for(let i=low;i<=high;i++)assert.ok(accepts({[key]:i}))
  for(const x of [low-1,high+1,low+.5,String(low),false,null,NaN,Infinity])assert.equal(accepts({[key]:x}),false)
 }
 const legacy={...m.empty.style}
 delete legacy.heightInches;delete legacy.weightLb
 for(let height=0;height<=2;height++)for(let build=0;build<=3;build++){
  const style={...legacy,height,build}
  assert.ok(m.valid({...m.empty,style}))
  assert.ok(m.valid({...m.empty,style:{...style,heightInches:64}}))
  assert.ok(m.valid({...m.empty,style:{...style,weightLb:144}}))
 }
 assert.equal(accepts({height:3}),false)
 assert.equal(accepts({build:4}),false)
})

test('editing a face or switching into starter clothes preserves historical gear, debits and progress',()=>{
 const legacy={passes:[0],stars:[0],points:105,owned:[0,10],style:{look:2,skin:3,height:2,build:1,hair:6,hat:3,outfit:17,shoes:7,chain:2}}
 const edit={...legacy,style:{...legacy.style,face:4}}
 assert.ok(m.valid(legacy,[],[],0,legacy))
 assert.ok(m.valid(edit,[],[],0,legacy))
 const plain={...edit,style:{...m.empty.style,face:4}}
 assert.ok(m.valid(plain,[],[],0,edit))
 assert.equal(m.purchaseTotal(plain.owned,edit),100)
 assert.ok(m.valid(edit,[],[],0,plain))
 assert.equal(m.valid({...plain,owned:[]},[],[],0,edit),false)
})

test('gift-only clothing and coins require server grants',()=>{
 for(const [field,n,grant] of [['hat',6,'cap'],['outfit',20,'jacket'],['outfit',21,'suit']]){
 const v={...m.empty,style:{...m.empty.style,[field]:n}}
 assert.equal(m.valid(v),false)
 assert.equal(m.valid(v,[],[grant]),true)
 }
 const v={...m.empty,owned:[0]}
 assert.equal(m.valid(v,[],[],24),false)
 assert.equal(m.valid(v,[],[],25),true)
 assert.equal(m.valid({...v,bonus:25}),false)
})

const hatPrices=[1000,1100,1200,1300,1500,1600,1700,2000,1900]
test('each hat color requires its exact debit and unlocks only that color',()=>{
 for(const [offset,points] of hatPrices.entries()){
  const id=15+offset,hat=7+offset
  const v={...m.empty,points,owned:[id],shopSpent:points,style:{...m.empty.style,hat}}
  assert.equal(m.purchaseTotal(v.owned),points)
  assert.ok(m.valid(v))
  assert.equal(m.valid({...v,owned:[],shopSpent:undefined}),false)
  assert.equal(m.valid({...v,shopSpent:points-5}),false)
  assert.equal(m.valid({...v,points:points-5}),false)
  assert.ok(m.valid({...v,points:points-5},[],[],5))
  assert.equal(m.valid({...v,points:points*2,owned:[id,id],shopSpent:points*2}),false)
  for(let n=7;n<=15;n++)assert.equal(m.valid({...v,style:{...v.style,hat:n}},[],[],0,v),n===hat)
 }
 assert.equal(m.valid({...m.empty,points:30000,owned:[24]}),false)
 assert.equal(m.valid({...m.empty,points:30000,owned:[23],style:{...m.empty.style,hat:16}}),false)
 const two={...m.empty,points:3300,shopSpent:3300,owned:[18,22],style:{...m.empty.style,hat:10}}
 assert.ok(m.valid(two))
 assert.ok(m.valid({...two,style:{...two.style,hat:14}},[],[],0,two))
 assert.equal(m.valid({...two,owned:[18],shopSpent:1300},[],[],0,two),false)
})

test('earlier hat bundles retain all colors and cannot be newly claimed or charged again',()=>{
 for(const [bundle,paid] of [[7,60],[8,75],[7,1000],[8,1500]]){
  const legacy={...m.empty,points:10000,owned:[bundle]}
  if(paid>=1000)legacy.shopSpent=paid
  assert.equal(m.valid(legacy),false)
  assert.equal(m.purchaseTotal(legacy.owned,legacy),paid)
  for(const [offset,price] of hatPrices.entries()){
   const style={...legacy.style,hat:offset+7}
   const included=bundle===(offset<4?7:8)
   assert.equal(m.valid({...legacy,style},[],[],0,legacy),included)
   const mixed={...legacy,style,shopSpent:paid+price,owned:[bundle,15+offset]}
   assert.equal(m.valid(mixed,[],[],0,legacy),!included)
  }
 }
})

test('new hat purchases retain both historical Tinsley debits',()=>{
 for(const paid of [75,2500,3900]){
  const old={...m.empty,owned:[9],points:paid,style:{...m.empty.style,shoes:6}}
  if(paid>75)old.shopSpent=paid
  assert.ok(m.valid(old,[],[],0,old))
  const updated={...old,points:paid+1900,owned:[9,23],shopSpent:paid+1900,style:{...old.style,hat:15}}
  assert.equal(m.purchaseTotal(updated.owned,old),paid+1900)
  assert.ok(m.valid(updated,[],[],0,old))
 }
})

for(const shoes of [6,7])test('dress shoe '+shoes+' requires ownership and full payment',()=>{
 const id=shoes+3
 const v={...m.empty,points:shoes===6?3900:5000,style:{...m.empty.style,shoes}}
 assert.equal(m.valid(v),false)
 assert.equal(m.valid({...v,points:5000,owned:[19-id]}),false)
 assert.equal(m.valid({...v,points:v.points-5,owned:[id]}),false)
 assert.equal(m.valid({...v,owned:[id]}),true)
})

test('matching bottoms keep existing outfits valid, and each new bottom requires its own purchase',()=>{
 assert.ok(m.valid(m.empty))
 const style={...m.empty.style,outfit:17,kitTone:8}
 const jacket={...m.empty,points:25,owned:[0],style}
 assert.ok(m.valid(jacket))
 assert.ok(m.valid({...jacket,style:{...style,bottom:0}}))
 for(const [i,cost] of [45,60,120,160].entries()){
  const id=11+i
  const v={...jacket,points:25+cost,style:{...style,bottom:i+1}}
  assert.equal(m.valid(v),false)
  assert.equal(m.valid({...v,points:500,owned:[0,11+(i+1)%4]}),false)
  const purchase={...v,owned:[0,id],shopSpent:v.points}
  assert.ok(m.valid(purchase,[],[],0,jacket))
  assert.equal(m.valid({...purchase,points:v.points-5},[],[],0,jacket),false)
  assert.ok(m.valid({...purchase,points:v.points-5},[],[],5,jacket))
  assert.equal(m.valid({...purchase,shopSpent:25},[],[],0,jacket),false)
  assert.ok(m.valid({...purchase,style:{...style,bottom:0}},[],[],0,purchase))
  assert.equal(m.valid(jacket,[],[],0,purchase),false)
 }
 for(const bottom of [null,'1',-1,1.25,6,false]){
  assert.equal(m.valid({...m.empty,points:500,owned:[11,12,13,14],style:{...m.empty.style,bottom}}),false)
 }
})

test('new bottoms keep the original debit for previously purchased hats and shoes',()=>{
 const legacy={...m.empty,points:135,owned:[7,10],style:{...m.empty.style,hat:8,shoes:7}}
 const owned=[...legacy.owned,11,12,13,14]
 const shopSpent=135+45+60+120+160
 const v={...legacy,points:shopSpent,owned,shopSpent,style:{...legacy.style,bottom:4}}
 assert.equal(m.purchaseTotal(owned,legacy),shopSpent)
 assert.ok(m.valid(v,[],[],0,legacy))
 assert.equal(m.purchaseTotal(owned,v),shopSpent)
 assert.ok(m.valid({...v,style:{...v.style,bottom:2}},[],[],0,v))
 assert.equal(m.valid({...v,owned:[...owned,24]},[],[],0,v),false)
})
