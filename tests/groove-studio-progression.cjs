const {test}=require('node:test')
const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('district/city.js','utf8')
function section(a,b){
 const start=src.indexOf(a),end=src.indexOf(b,start)
 assert.ok(start>=0&&end>start)
 return src.slice(start,end)
}
const advance=Function(section('function advance(','function coaching(')+';return advance')()
const canDance=Function(section('function canDance(','function activeDance(')+';return canDance')()

test('the last old studio routes to Top Rock only when the additional studios are enabled',()=>{
 const passed=new Set(Array.from({length:24},(_,i)=>i))
 assert.equal(advance(23,true,true,passed).finished,true)
 assert.deepEqual(advance(23,true,true,passed,9),{label:'Take Me There',travelTo:6})
 assert.equal(advance(23,false,false,passed,9).target,23)
})

test('the three new studios grant distinct moves without changing March or rival rewards',()=>{
 const data={passes:Array.from({length:24},(_,i)=>i)}
 const cleared=new Set(data.passes)
 const canPlay=Function('cleared',section('function canPlayLesson(','function lessons()')+';return canPlayLesson')(cleared)
 for(let i=24;i<36;i++){
  const id=3+Math.floor(i/4)
  assert.equal(canDance(data,id),false)
  assert.equal(canPlay(i,36),true)
  assert.equal(canPlay(i+1,36),false)
  assert.equal(canPlay(i,24),false)
  data.passes.push(i);cleared.add(i)
  assert.equal(canDance(data,id),i%4===3)
 }
 assert.deepEqual([6,7,8,9,10,11,12].map(id=>canDance(data,id)),[true,false,false,true,true,true,false])
 assert.equal(advance(35,true,true,cleared,9).finished,true)
 cleared.delete(29)
 assert.equal(canPlay(35,36),false)
})
