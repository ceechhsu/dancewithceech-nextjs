const fs=require('node:fs'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../district/city.js','utf8')
const catalog=JSON.parse(src.match(/^const catalog=(.*)$/m)[1])
const {judgeTap,roundScore}=Function(src.slice(src.indexOf('function judgeTap('),src.indexOf('async function lesson('))+';return {judgeTap,roundScore}')()
assert.equal(catalog.length,24)
for(const [i,row] of catalog.entries()){
 const times=[...row[2].repeat(i<12?4:8)].flatMap((n,k)=>n==='1'?[k/2]:[])
 for(const offset of [-.099,-.044,0,.044,.099]){
 const points=times.map(()=>null)
 for(const t of times){
 const hit=judgeTap(times,points,t+offset)
 assert.equal(hit.label,'Perfect!')
 points[hit.index]=hit.value
 }
 assert.equal(roundScore(points).score,100)
 assert.equal(roundScore(points).perfect,times.length)
 points[0]=null
 assert.equal(roundScore(points).missed,1)
 assert.equal(roundScore(points).score,Math.round(100*(times.length-1)/times.length))
 }
}
for(const delta of [-.4,-.11,-.1,.1,.11,.4]){
 const hit=judgeTap([0],[null],delta)
 assert.equal(hit.label,delta<0?'Early':'Late')
 assert.equal(hit.value,Math.round(100-Math.abs(delta)*205))
}
assert.equal(judgeTap([0],[100],.01),null)
assert.equal(judgeTap([0],[null],.41),null)
assert.equal(roundScore([null,null]).score,0)
console.log('Passed all 24 charts, including Running Man 9–12, perfect offsets, misses, early/late and duplicate taps')
const review=Function(src.slice(src.indexOf('function reviewRows'),src.indexOf('function showReview'))+';return reviewRows')()
for(const [i,row] of catalog.entries()){
 const times=[...row[2].repeat(i<12?4:8)].flatMap((n,k)=>n==='1'?[k/2]:[])
 const hits=times.map((t,j)=>judgeTap(times,[],t+[-.15,.15,0][j%3]))
 const rows=review(times,hits,60/row[1])
 assert.equal(rows[0].status,'Early');assert.equal(rows[1].status,'Late')
 assert.equal(rows.length,times.length-Math.floor(times.length/3))
 assert.equal(review(times,times.map(t=>judgeTap(times,[],t)),60/row[1]).length,0)
 assert.equal(review(times,[],60/row[1]).length,times.length)
}
const sample=[0,1.5,6,15.5]
console.log(review(sample,[judgeTap(sample,[],0),judgeTap(sample,[],1.35),judgeTap(sample,[],6.18),null],60/112))
