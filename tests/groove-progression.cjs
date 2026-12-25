const assert=require('node:assert/strict'),src=require('node:fs').readFileSync('district/city.js','utf8')
const catalog=JSON.parse(src.match(/const catalog=(\[\[.*?\]\])/)[1])
const cleared=new Set()
const check=Function('catalog','cleared',src.slice(src.indexOf('function canPlayLesson'),src.indexOf('function lessons()'))+';return canPlayLesson')(catalog,cleared)
const grade=Function('canPlayLesson','i','pts','pass','return '+src.match(/const won=(canPlayLesson\(i\).*?),first=/)[1])
assert.equal(catalog.length,24)
for(let i=0;i<24;i++){
 const pass=[70,75,80,80,85,85,90,90][i]??95
 assert.equal(catalog[i][4],pass)
 for(let j=0;j<24;j++)assert.equal(check(j),j<=i)
 assert.equal(grade(check,i,pass-1,pass),false)
 assert.equal(grade(check,i,pass,pass),true)
 if(i<23)assert.equal(grade(check,i+1,100,catalog[i+1][4]),false)
 cleared.add(i)
}
cleared.delete(1)
assert.equal(check(2),false)
assert.equal(check(1),true)
console.log('All 24 thresholds, locked levels, replays and legacy gaps passed')
