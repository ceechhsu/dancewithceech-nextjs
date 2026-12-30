const test=require('node:test')
const assert=require('node:assert/strict')
const city=require('node:fs').readFileSync('district/city.js','utf8')
const start=city.indexOf('function lessonDeadline(')
const code=city.slice(start,city.indexOf('const battleRanges=',start))

// Synthetic wall time is independent of the Web Audio clock under test.
function setup(mode){
 let now=0,next=0
 const tasks=new Map()
 const schedule=(fn,ms)=>{tasks.set(++next,{at:now+ms,fn});return next}
 const api=Function('performance','setTimeout','clearTimeout',code+
  ';return {prepareLessonAudio,watchLessonClock}')({now:()=>now},schedule,id=>tasks.delete(id))
 const ctx={
  state:'suspended',resumes:0,suspends:0,
  get currentTime(){return mode==='healthy'?now/1000:0},
  async resume(){
   this.resumes++
   if(mode==='blocked')return new Promise(()=>{})
   if(mode==='rejected')throw Error('Denied')
   this.state='running'
  },
  async suspend(){
   this.suspends++
   if(mode==='recover')mode='healthy'
   this.state='suspended'
  }
 }
 async function drive(ms){
  const until=now+ms
  while(true){
   await new Promise(done=>setImmediate(done))
   const [first]=[...tasks].sort((a,b)=>a[1].at-b[1].at)
   if(!first||first[1].at>until)break
   tasks.delete(first[0]);now=first[1].at;first[1].fn()
  }
  now=until
 }
 return {...api,ctx,drive,tasks,setMode:m=>{mode=m}}
}

test('a healthy clock resumes on the tap and returns assets without waiting on a slow timer',async()=>{
 const {ctx,drive,tasks,prepareLessonAudio}=setup('healthy')
 const ready=prepareLessonAudio(ctx,Promise.resolve('song'))
 assert.equal(ctx.resumes,1)
 await drive(200)
 assert.equal(await ready,'song')
 assert.equal(ctx.suspends,0)
 assert.equal(tasks.size,0)
})

test('a running but frozen output is restarted once before the lesson begins',async()=>{
 const {ctx,drive,tasks,prepareLessonAudio}=setup('recover')
 const ready=prepareLessonAudio(ctx,Promise.resolve('song'))
 await drive(3000)
 assert.equal(await ready,'song')
 assert.equal(ctx.suspends,1)
 assert.equal(ctx.resumes,2)
 assert.equal(tasks.size,0)
})

for(const mode of ['frozen','blocked','rejected','loading']){
 test('startup returns control on '+mode+' audio',async()=>{
  const {ctx,drive,tasks,prepareLessonAudio}=setup(mode)
  const assets=mode==='loading'?new Promise(()=>{}):Promise.resolve()
  const rejected=assert.rejects(prepareLessonAudio(ctx,assets))
  await drive(mode==='loading'?16000:3500)
  await rejected
  assert.equal(tasks.size,0)
 })
}

test('the watchdog tolerates slow frames but catches an interrupted count-in',async()=>{
 const {ctx,drive,watchLessonClock,setMode}=setup('healthy')
 const stalled=watchLessonClock(ctx)
 await drive(3100)
 assert.equal(stalled(),false)
 setMode('frozen')
 stalled()
 await drive(250)
 assert.equal(stalled(),false)
 await drive(2100)
 assert.equal(stalled(),true)
})

test('an old dialog close cannot stop a newly opened lesson',()=>{
 const start=city.indexOf("window.addEventListener('pagehide',()=>streetAudio.pause())")
 const body=city.slice(city.indexOf('\n',start),city.indexOf('onkeydown=e=>',start))
 const box={open:true,dataset:{browsing:'lessons'},classList:{remove(){}}}
 const calls=[]
 const version=Function('box','calls',`
  let run=7,tap=null,handSession={dispose(){calls.push('dispose')}},ac={close(){calls.push('close')}}
  const tour={closed(){calls.push('tour')}},quiet=()=>{},endStage=()=>{}
  ${body}
  return ()=>run
 `)(box,calls)
 box.onclose()
 assert.equal(version(),7)
 assert.deepEqual(calls,[])
 assert.equal(box.dataset.browsing,'lessons')
 box.open=false
 box.onclose()
 assert.equal(version(),8)
 assert.deepEqual(calls,['dispose','close','tour'])
})
