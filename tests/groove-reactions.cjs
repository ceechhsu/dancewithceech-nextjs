const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const fragment=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)))
const draw=Function('sessionStorage','guest','initial',fragment('const rivalVoices=','let playback=')+';return nextRivalLine')
const rivals={1:'nova',2:'rio',4:'backpack-kid',5:'dead-fool'}
test('wins and losses shuffle independently for each opponent without immediate repeats across reloads',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}
 for(const guest of [false,true])for(const [id,n] of Object.entries(rivals)){
  const seen={win:new Set(),loss:new Set()},last={}
  for(let i=1;i<=96;i++){
   for(const result of ['loss','win']){
    const count=result==='loss'?4:2
    const line=draw(storage,guest,{ownerKey:'A'})(+id,result==='win'?97:50,90)
    const prefix='rival-'+n+'-'+result+'-'
    assert(line.key.startsWith(prefix))
    assert(fs.statSync('district/music/result-'+line.key+'.mp3').size>12000)
    assert.notEqual(line.key,last[result])
    seen[result].add(line.key)
    if(i%count===0){
     assert.deepEqual([...seen[result]].sort(),Array.from({length:count},(_,j)=>prefix+(j+1)))
     seen[result].clear()
    }
    line.started()
    last[result]=line.key
   }
  }
 }
 assert.equal(map.size,16)
})
test('the first four draws after upgrading include the new loss and respect the last played line',()=>{
 const pick=draw({getItem:()=>JSON.stringify({last:'1',remaining:['2']})},true,{})
 const keys=new Set()
 for(let i=0;i<4;i++){
  const line=pick(1,0,88)
  if(i===0)assert.notEqual(line.key,'rival-nova-loss-1')
  keys.add(line.key)
  line.started()
 }
 assert.equal(keys.size,4)
 assert(keys.has('rival-nova-loss-4'))
})
test('no quips on ties or human matches, and unavailable storage falls back to memory',()=>{
 const pick=draw({},true,{})
 for(const id of [null,undefined,0,3,6,'Nova'])assert.equal(pick(id,40,70),null)
 assert.equal(pick(1,80,80),null)
 assert.equal(pick(2,95,undefined),null)
 let last
 for(let i=0;i<36;i++){
  const line=pick(1,40,60)
  assert.notEqual(last,line.key);line.started();last=line.key
 }
})
test('automatic playback uses a single approved line, replays it and leaves the coach score and timing cue intact',async()=>{
 const review=fragment(' let busy=false,reaction=null',' if(sample){')
 const run=Function('nextRivalLine','clip','ac','sound','opts',`
 const pts=opts.pts,cpu=80,won=pts>cpu,sample=false,lines=won?['battle',pts]:['loss',pts,'late'],feedback={}
 let playback=0,playing=[];function burst(){}
 function quiet(){playback++;for(const src of playing)src.stop();playing.length=0}
 ${review}
 return {feedback,get playing(){return playing},quiet}
 `)
 for(const won of [true,false])for(const mode of ['normal','muted','missing','human','close','interrupt']){
  let drawn=0,played=0
  const ctx={currentTime:1,resume:async()=>{},createBufferSource:()=>({connect(){},start(at){this.at=at},stop(){}})}
  const clip=async(_,key)=>{if(mode==='missing'&&key==='quip')throw Error();return {key,duration:2}}
  const pick=id=>{if(!id)return null;drawn++;return {key:'quip',started(){played++}}}
  const instance=run(pick,clip,ctx,mode!=='muted',{rivalId:mode==='human'?null:1,pts:won?98:35})
  const {feedback,quiet}=instance
  if(mode==='close')quiet()
  await new Promise(resolve=>setImmediate(resolve))
  if(['muted','close'].includes(mode)){assert.equal(instance.playing.length,0);assert.equal(played,0);continue}
  const use=mode==='normal'||mode==='interrupt'
  const expected=won?[use?'quip':'battle',98]:[use?'quip':'loss',35,'late']
  assert.deepEqual(instance.playing.map(s=>s.buffer.key),won?['applause',...expected]:expected)
  if(won&&use){
   const [applause,quip]=instance.playing
   assert(quip.at>=applause.at+applause.buffer.duration)
   assert.equal(played,0)
   if(mode==='interrupt'){
    quiet()
    applause.onended()
    assert.equal(played,0)
    continue
   }
   applause.onended()
  }
  assert.equal(played,use?1:0)
  instance.playing.at(-1).onended()
  await feedback.onclick()
  assert.equal(drawn,mode==='human'?0:1)
  assert.deepEqual(instance.playing.map(s=>s.buffer.key),expected)
  quiet()
  assert.equal(instance.playing.length,0)
 }
})
