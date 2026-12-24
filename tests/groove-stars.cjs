const assert=require('node:assert/strict'),src=require('fs').readFileSync(__dirname+'/../district/city.js','utf8')
const store=new Map(),load=()=>Function('vault',src.slice(src.indexOf('const perfectLessons='),src.indexOf('const cleared='))+';return {starsFor,earnStar}')({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)})
let api=load()
for(let n=0;n<4;n++)for(let j=0;j<6;j++){
 const i=j*4+n
 assert.equal(api.earnStar(i,99),0)
 assert.equal(api.earnStar(i,100),n+1)
 assert.equal(api.earnStar(i,100),0)
 api=load()
 assert.equal(api.starsFor(j),n+1)
}
console.log('24 distinct awards, duplicate prevention, reloads and 6 gold stars passed')
