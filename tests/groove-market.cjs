const assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const blocks=[]
for(const [z0,z1] of [[15,21],[32,38]])for(const [x0,x1] of [[-29,-20],[-13,-4],[4,13],[17,24],[31,39]])blocks.push({x0:x0-.63,x1:x1+.63,z0:z0-.65,z1:z1+.65})
const {pathTo,insideBlock,crosses,stops}=Function('blocks','xs',src.slice(src.indexOf('function insideBlock'),src.indexOf('const names=[...moves'))+';return {pathTo,insideBlock,crosses,stops}')(blocks,[-5,-15,-25,15,25,35])
let count=0
for(let x=-28;x<=38;x+=3)for(let z=-4;z<=46;z+=3){
 if(insideBlock(x,z))continue
 for(const [u,v] of stops){
 let p={x,z}
 const path=pathTo(p,{x:u,z:v})
 assert.ok(path.length)
 for(const q of path){
 assert.ok(!blocks.some(b=>crosses(p,q,b)))
 p=q
 }
 count++
 }
}
const store=Function('guest',src.slice(src.indexOf('const goods='),src.indexOf('function signInGuest'))+';return {coinBalance,buyItem}')
const {coinBalance,buyItem}=store(false)
assert.equal(store(true).buyItem({passes:[],points:200},0),false)
const data={points:0,passes:[]}
assert.equal(buyItem(data,0),false)
data.passes.push(0)
assert.ok(buyItem(data,0))
assert.equal(coinBalance(data),0)
assert.equal(buyItem(data,0),false)
data.points=1000
assert.equal(buyItem(data,7),false)
assert.equal(buyItem(data,8),false)
console.log(count,'routes and earned-coin restrictions passed')
