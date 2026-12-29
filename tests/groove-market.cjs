const assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const blocks=[]
for(const [z0,z1] of [[15,21],[32,38]])for(const [x0,x1] of [[-29,-20],[-13,-4],[4,13],[17,24],[31,39]])blocks.push({x0:x0-.63,x1:x1+.63,z0:z0-.65,z1:z1+.65})
const layout=Function('blocks','extendedStudios',[
 src.match(/^const marketStops=.*/m)[0],
 src.match(/^const xs=.*/m)[0],
 src.slice(src.indexOf('const cityBounds='),src.indexOf('function dressStudio(')),
 src.slice(src.indexOf('function insideBlock'),src.indexOf('const names=[...studioNames')),
 'return {pathTo,insideBlock,crosses,stops,westStudios,cityBounds,landmarks,barriers,onStage}'
].join('\n'))
const base=layout(blocks.slice(),false)
const original=base.stops
const {pathTo,insideBlock,crosses,stops,westStudios,cityBounds,landmarks,barriers,onStage}=layout(blocks,true)
const area=({x0,x1,z0,z1})=>(x1-x0)*(z1-z0)
assert.equal(area(cityBounds),3*area(base.cityBounds))
assert.equal(base.landmarks.length,0)
assert.equal(blocks.length,22)
assert.ok(insideBlock(53,35))
assert.ok(onStage(landmarks[2]))
assert.ok(!onStage(landmarks[1]))
assert.ok(!insideBlock(6.5,54))
const venues=Function(src.match(/^const blocks=\[\], venues=.*/m)[0]+';return venues')()
assert.deepEqual(venues,['Groove Café','Above the Belt','Fancy Footwork','Off The Top','Below the Belt'])
assert.equal(original.length,14)
assert.deepEqual(original[12],[20.5,30.3])
assert.deepEqual(original[13],[8.5,30.3])
assert.deepEqual(stops,[...original.slice(0,6),[72.5,22.8],[72.5,58.8],[-20.5,68.3],...original.slice(6)])
for(const {index,x,z,side} of westStudios){
 assert.deepEqual(stops[index],[x,z])
 assert.ok(insideBlock(x,z-2*side),'A real building sits behind each new door')
 assert.ok(!insideBlock(x,z+.85*side),'Each exit lands on open pavement')
}
let count=0
const allStops=stops.concat(landmarks.map(l=>[l.x,l.z]))
for(let x=-28;x<=82;x+=3)for(let z=-4;z<=86;z+=3){
 if(insideBlock(x,z))continue
 for(const [u,v] of allStops){
 let p={x,z}
 const path=pathTo(p,{x:u,z:v})
 assert.ok(path.length)
 for(const q of path){
 assert.ok(!barriers.some(b=>crosses(p,q,b)))
 p=q
 }
 count++
 }
}
const store=Function('guest',src.slice(src.indexOf('const goods='),src.indexOf('function signInGuest'))+';return {coinBalance,buyItem,shopTier,goods,mergeGuest,hatItems,ownsItem,purchaseCounter}')
const {coinBalance,buyItem,hatItems,ownsItem,purchaseCounter}=store(false)
assert.equal(store(true).buyItem({passes:[],points:200},0),false)
const data={points:0,passes:[]}
assert.equal(buyItem(data,0),false)
data.passes.push(0)
assert.ok(buyItem(data,0))
assert.equal(coinBalance(data),0)
assert.equal(buyItem(data,0),false)
const colors=[1000,1100,1200,1300,1500,1600,1700,2000,1900].map((cost,i)=>[15+i,cost])
assert.deepEqual(hatItems.get(7),[15,16,17,18])
assert.deepEqual(hatItems.get(8),[19,20,21,22,23])
const stock=[[9,3900],[10,5000],[11,45],[12,60],[13,120],[14,160],...colors]
data.points=stock.reduce((sum,[,cost])=>sum+cost,0)
for(const [id,cost] of stock){
 assert.equal(purchaseCounter(id),id===9?'buyV3_9':'buyV2_'+id)
 const before=coinBalance(data)
 const short={points:cost-5,passes:[]}
 assert.equal(buyItem(short,id),false)
 assert.equal(buyItem(short,id,5),true)
 assert.equal(coinBalance(short)+5,0)
 assert.equal(store(true).buyItem(data,id),false)
 assert.equal(buyItem(data,id),true)
 assert.equal(buyItem(data,id),false)
 assert.equal(coinBalance(data),before-cost)
}
assert.equal(coinBalance(data),0)
// With unlimited coins active, wardrobe claims leave the earned wallet intact.
const free={passes:[],points:0}
for(const id of [0,1,2,3,4,5,6,...stock.map(([id])=>id)]){
 assert.equal(buyItem(free,id,0,true),true)
 assert.equal(buyItem(free,id,0,true),false)
 assert.equal(free.shopSpent,0)
 assert.equal(coinBalance(free),0)
}
for(const id of [7,8,24,25])assert.equal(buyItem(free,id,0,true),false)
assert.equal(store(true).buyItem({passes:[],points:0},9,0,true),false)
const paid={owned:[9],points:4000,passes:[],shopSpent:3900}
assert.equal(buyItem(paid,10,0,true),true)
assert.equal(coinBalance(paid),100)
assert.equal(buyItem(paid,18),false)
assert.equal(buyItem(paid,1),true)
assert.equal(coinBalance(paid),45)
const rich={points:30000,passes:[]}
for(const retiredOrPremium of [7,8,24,25])assert.equal(buyItem(rich,retiredOrPremium),false)
for(const [bundle,items] of hatItems){
 const previous={points:30000,owned:[bundle],passes:[],shopSpent:bundle===7?1000:1500}
 for(const id of items){
  assert.ok(ownsItem(previous,id))
  assert.equal(buyItem(previous,id),false)
 }
}
console.log(count,'routes and earned-coin restrictions passed')

const {shopTier,goods,mergeGuest}=store(false)
assert.deepEqual(goods.slice(3,11).map(item=>shopTier(item[3])[1]),['Common','Common','Common','Common','Epic','Epic','Legendary','Legendary'])
for(const [price,level] of [[99,'Common'],[100,'Uncommon'],[500,'Rare'],[1000,'Epic'],[3000,'Legendary'],[10000,'Mythic']])assert.equal(shopTier(price)[1],level)
const vintage={points:1075,owned:[10],passes:[],stars:[],style:{}}
assert.equal(coinBalance(vintage),1000)
assert.ok(buyItem(vintage,15))
assert.equal(coinBalance(vintage),0)
assert.equal(coinBalance(mergeGuest(vintage,{...vintage,points:1100},false)),25)

const shopFields=Function(src.match(/^const shopFields=.*/m)[0]+';return shopFields')()
const restriction=Function('state','goods','venues','hatItems','ownsItem','shopFields','coinText',
 src.slice(src.indexOf('function restriction('),src.indexOf('function cafe('))+';return restriction')(
 rich,goods,venues,hatItems,ownsItem,shopFields,String)
for(const [i,price] of [45,60,120,160].entries()){
 const style={outfit:0,bottom:i+1,hat:0,shoes:0,chain:0}
 assert.equal(restriction(style),'Visit Below the Belt · '+price+' coins')
 assert.ok(buyItem(rich,11+i))
 assert.equal(restriction(style),'')
}

for(const [id,price] of colors){
 const style={outfit:0,bottom:0,hat:goods[id][2],shoes:0,chain:0}
 assert.equal(style.hat,id-8)
 assert.equal(restriction(style),'Visit Off The Top · '+price+' coins')
 assert.ok(buyItem(rich,id))
 assert.equal(restriction(style),'')
}
const previousOxford={points:6400,owned:[9],passes:[],shopSpent:2500}
assert.equal(coinBalance(previousOxford),3900)
assert.equal(buyItem(previousOxford,9),false)
assert.equal(buyItem(previousOxford,23),true)
assert.equal(coinBalance(previousOxford),2000)
