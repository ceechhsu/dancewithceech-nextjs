const {test}=require('node:test')
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib')
const source=fs.readFileSync('district/city.js','utf8')
const parse=Function(source.slice(source.indexOf('function decodeTown('),source.indexOf('async function loadTown('))+';return decodeTown')()
const packed=fs.readFileSync('district/town.bin')
const raw=Uint8Array.from(zlib.gunzipSync(packed))
const parts=parse(raw.buffer)
test('district geometry fits the mobile budget and rejects invalid batches',()=>{
 assert.ok(packed.length<800000)
 assert.equal(parts.length,28)
 assert.ok(parts.reduce((n,g)=>n+g.indices.length/3,0)<80000)
 for(const name of ['streets','facades']){
  const file=fs.readFileSync('district/'+name+'.webp')
  assert.equal(file.toString('ascii',8,12),'WEBP')
  assert.ok(file.length<900000)
 }
 assert.throws(()=>parse(raw.slice(0,-1).buffer))
 const malformed=raw.slice()
 malformed[6]=9
 assert.throws(()=>parse(malformed.buffer))
})
test('building slots align with navigation and the three interiors can be culled independently',()=>{
 const {rows,lots}=Function(source.match(/const rows=\[\[15,21\].*/)[0]+';return {rows,lots}')()
 const xs=JSON.parse(source.match(/^const xs=(\[.*\])/m)[1])
 const inside=parts.filter(g=>g.zone===7)
 assert.deepEqual(inside.map(g=>g.slot).sort(),[0,1,2])
 function spans(g,x,z){
  for(const [axis,middle] of [[0,x],[2,z]]){
   const coords=g.position.filter((_,i)=>i%3===axis)
   assert.ok(Math.min(...coords)<middle-2&&Math.max(...coords)>middle+2)
  }
 }
 for(const g of parts){
  if(g.zone===1)spans(g,xs[g.slot]??5,-8)
  if(g.zone===2){
   const [l,r]=lots[g.slot%5],row=rows[Math.floor(g.slot/5)]
   spans(g,(l+r)/2,row[0]+3)
  }
  if(g.zone===7)spans(g,[90,-40,-80][g.slot],0)
 }
})
