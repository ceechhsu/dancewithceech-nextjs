const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const code=fs.readFileSync('district/city.js','utf8')
const between=(a,b)=>code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)))
const create=Function('sessionStorage','guest','initial',
 between('function coaching(','// Only computer battles')+
 between('function battleFeedback(','function showReview(')+
 ';return {lessonFeedback,battleFeedback,lessonPhrases,lessonFallback}')
const memory=()=>{
 const data=new Map()
 return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
}
const perfect={value:100},early={value:73,delta:-.13},late={value:68,delta:.16}
const passed={won:true,next:true,pts:96,pass:95}
const failed={won:false,pts:62,pass:70}
const exists=key=>assert.ok(fs.statSync('district/music/result-'+key+'.mp3').size>1000,key)

test('one rotation per outcome, retained on refresh and when switching between lesson formats',()=>{
 for(const guest of [true,false])for(const blocked of [true,false]){
  const storage=blocked?null:memory()
  let api=create(storage,guest,{ownerKey:'player'})
  for(const [options,group] of [[passed,'pass'],[{...passed,unlock:true,next:false,travelTo:3},'clear'],
    ...[1,4,0].map(stars=>[{...passed,pts:100,stars},stars===1?'starsilver':stars?'stargold':'starrepeat'])]){
   const size=api.lessonPhrases[group].length
   const seen=new Set()
   let last,previous
   for(let i=0;i<5*size;i++){
    if(!blocked)api=create(storage,guest,{ownerKey:'player'})
    const review=api.lessonFeedback([perfect],{...options,twoHands:i%2===0})
    const key=review.lines[0]
    assert.ok(api.lessonPhrases[group].some(([id])=>id===key))
    assert.notEqual(key,last)
    assert.notEqual(review.headline,previous)
    last=key;previous=review.headline
    if(i%size===0)seen.clear()
    assert.ok(!seen.has(key));seen.add(key)
    review.lines.forEach(exists)
    if(options.pts!==100)assert.equal(review.lines[1],options.pts)
   }
  }
 }
})

test('a retry rotates actionable cues and preserves actual score, pass target and weaker hand',()=>{
 const {lessonFeedback,lessonPhrases}=create(memory(),true)
 for(const [issue,hits,extra] of [['early',[early,perfect]],['late',[late]],['missing',[null,perfect]],['even',[early,late]],['extra',[perfect],2]]){
  let last,previous
  for(const pass of [70,75,80,85,90,95,95,95,95]){
   const review=lessonFeedback(hits,{...failed,pass,extra,hand:'Left',twoHands:true})
   review.lines.forEach(exists)
   assert.ok(review.lines.includes(failed.pts))
   assert.ok(review.lines.some(k=>['need','goal','target'].includes(String(k).slice(0,-2))&&String(k).endsWith(pass)))
   const [cue,tip]=lessonPhrases[issue].find(([id])=>review.lines.includes(id))
   assert.notEqual(last,cue)
   assert.notEqual(previous,review.headline)
   assert.ok(review.tip.endsWith(tip))
   assert.ok(review.tip.startsWith(extra?'2 extra taps.':'Left hand · '))
   last=cue;previous=review.headline
  }
 }
})

test('directions and milestones remain accurate for the nine studios, tour, practice and rivals',()=>{
 const {lessonFeedback,battleFeedback,lessonPhrases,lessonFallback}=create(memory(),true)
 for(let n=1;n<9;n++){
  const review=lessonFeedback([perfect],{...passed,travelTo:n,unlock:true,pts:100,stars:4})
  assert.equal(review.lines.at(-1),'guide'+n)
  review.lines.forEach(exists)
 }
 assert.equal(lessonFeedback([perfect],{...passed,finished:true,twoHands:true}).lines.at(-1),'allnine')
 const tour=lessonFeedback([perfect],{...passed,guided:true,prompt:'Meet Jazzy'})
 assert.equal(tour.tip,'Meet Jazzy')
 assert.equal(tour.lines.length,2)
 const practice=lessonFeedback([perfect],{...passed,pts:100,practice:true})
 assert.ok(lessonPhrases.pass.some(([id])=>practice.lines.includes(id)))
 assert.deepEqual(battleFeedback([early,early],{pts:65,cpu:99,won:false}).lines,['loss',65,'early'])
 assert.deepEqual(battleFeedback([perfect],{pts:100,cpu:98,won:true}).lines,['battle',100])
 for(const pool of Object.values(lessonPhrases))for(const [key] of pool)exists(key)
 for(const [key,fallback] of lessonFallback){exists(key);exists(fallback);assert.ok(!lessonFallback.has(fallback))}
})

test('replay uses the same recorded lesson review and a missing new clip falls back to the original voice',async()=>{
 const {lessonFallback}=create(memory(),false,{ownerKey:'player'})
 const requests=[]
 const clip=Function('fetch','lessonFallback','const clips=new Map();'+between('function clip(ctx,key)','let celebrationStart=')+';return clip')(
  async url=>{requests.push(url);return {ok:url.endsWith('result-win.mp3'),arrayBuffer:async()=>url}},lessonFallback)
 const ctx={decodeAudioData:async x=>x}
 assert.equal(await clip(ctx,'pass2'),'/groove/music/result-win.mp3')
 assert.equal(requests.length,2)
 const play=between(' let busy=false,reaction=null',' if(sample){')
 assert.doesNotMatch(play,/lessonFeedback|lessonPick/)
 assert.match(play,/lines.slice\(\)/)
})
