const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const src=fs.readFileSync('district/city.js','utf8')
const factory=Function('sessionStorage','performance','navigator','window','crypto',src.slice(src.indexOf('async function gameTab'),src.indexOf('async function start'))+';return gameTab')
test('same-tab refresh, duplicate, different account and unavailable storage',async()=>{
 let saved,kind='navigate',busy=false
 const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v}}
 const game=factory(storage,{getEntriesByType:()=>[{type:kind}]},{locks:{request:async(k,o,cb)=>cb(!busy)}},{addEventListener(){}},crypto)
 const first=await game('one')
 kind='reload'
 assert.equal(await game('one'),first)
 const clone=saved
 busy=true
 assert.notEqual(await game('one'),first)
 busy=false;saved=clone
 assert.notEqual(await game('two'),first)
 saved=clone;kind='navigate'
 assert.notEqual(await game('one'),first)
 storage.getItem=()=>{throw Error()}
 assert.notEqual(await game('one'),first)
})
