const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript')
const tracker=fs.readFileSync('district/activity.js','utf8')
function setup(){
 let now=0,tick
 const sent=[],listeners={},store=new Map()
 const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
 const addEventListener=(k,f)=>listeners[k]=f,document={hidden:false,addEventListener},window={addEventListener}
 vm.runInNewContext(tracker,{window,document,localStorage:storage,sessionStorage:storage,crypto:require('node:crypto'),
  Date:{now:()=>now},performance:{now:()=>now,getEntriesByType:()=>[]},
  setInterval:(f,t)=>{assert.equal(t,30000);tick=f},clearInterval(){},
  fetch:async(path,o)=>{sent.push({path,...JSON.parse(o.body)});return {ok:true}}})
 const start=guest=>window.startDistrictActivity({headers:{},stopped:()=>false,guest})
 return {sent,start,listeners,document,advance:n=>{now+=n;tick()}}
}
test('heartbeat pauses when idle, hidden or signed out and links only explicit same-tab sign-in',()=>{
 const {start,sent,advance,document,listeners}=setup()
 const guest=start(true)
 for(let i=0;i<6;i++)advance(30000)
 assert.equal(sent.at(-1).ms,120000)
 listeners.pointerdown();advance(4000)
 document.hidden=true;listeners.visibilitychange();advance(30000)
 assert.equal(sent.at(-1).ms,124000)
 document.hidden=false;listeners.visibilitychange();advance(1500)
 guest.count('studio0');guest.convert();guest.stop()
 const before=sent.at(-1)
 assert.equal(before.ms,125500)
 assert.equal(before.counters.studio0,1)
 const signed=start(false)
 assert.equal(sent.at(-1).previous,before.visit)
 assert.equal(sent.at(-1).visitor,null)
 signed.stop()
 start(false)
 assert.equal(sent.at(-1).previous,null)
})
const api={}
Function('exports',ts.transpileModule(fs.readFileSync('src/lib/owner-dashboard/groove.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(api)
test('Pacific days, repeat players, peak hours, conversion, retention, pass rates and confirmed coin spend',()=>{
 const row=(day,overrides={})=>({person:'account',visit:'one',guest:false,active_ms:30000,label:'Gold',started:day+'T08:05:00Z',updated:day+'T08:05:30Z',counters:{},...overrides})
 const rows=['2026-11-01','2026-11-02','2026-11-08','2026-12-01'].map(d=>row(d))
 rows.push(row('2026-12-01',{counters:{start0:3,pass0:1,fail0:1,buy3:1,battle5:1,studio2:2},visit:'two'}))
 rows.push(row('2026-12-02',{started:'2026-12-02T07:59:01Z',person:'guest-browser',guest:true,converted:true,visit:'three'}))
 const r=api.grooveReport(rows,'2026-12-03','2026-12-01',1)
 assert.deepEqual(r.totals,{guests:1,accounts:1,converted:1,sessions:3,ms:90000,avg:45000})
 assert.equal(r.hours[23],30000)
 assert.equal(r.people[0].ms,60000)
 assert.deepEqual(r.retention.map(v=>v.returned),[1,1,1])
 assert.equal(r.levels[0].finished,2)
 assert.equal(r.levels[0].passes,1)
 assert.equal(r.items[0].spent,25)
 const sales=api.grooveReport([row('2026-12-01',{counters:{shop0:2,shop1:3,buy10:1,buyV2_10:1,buy7:1,buyV2_7:1}})],'2026-12-03','2026-12-01',1)
 assert.deepEqual(sales.shops.find(s=>s.name==='Above the Belt'),{name:'Above the Belt',visits:2})
 assert.deepEqual(sales.shops.find(s=>s.name==='Fancy Footwork'),{name:'Fancy Footwork',visits:3})
 assert.equal(sales.items.find(i=>i.name==='Felt derby').spent,1060)
 assert.deepEqual(sales.items.find(i=>i.name==='Purple Sprague loafers'),{name:'Purple Sprague loafers',quantity:2,spent:5075})
 assert.equal(r.studios[0].name,'Running Man')
 assert.equal(r.opponents[0].name,'Dead Fool')
 assert(!JSON.stringify(r).includes('guest-browser'))
})

test('Below the Belt reports visits and coin sales separately from tops, shoes and hats',()=>{
 const row={person:'account',visit:'one',guest:false,active_ms:30000,label:'Gold',started:'2026-12-01T08:05:00Z',updated:'2026-12-01T08:05:30Z',
  counters:{shop0:1,shop1:2,shop2:3,shop3:4,buyV2_11:1,buyV2_12:1,buyV2_13:1,buyV2_14:1}}
 const report=api.grooveReport([row],'2026-12-03','2026-12-01',1)
 assert.deepEqual(report.shops.map(s=>[s.name,s.visits]),[['Above the Belt',1],['Fancy Footwork',2],['Off The Top',3],['Below the Belt',4]])
 assert.deepEqual(report.items.filter(i=>i.quantity).map(i=>[i.name,i.spent]),[
  ['Harbor denim jeans',45],['Varsity shorts',60],['Olive cargo pants',120],['Violet track pants',160]
 ])
})

test('Off The Top counts each color independently and preserves past bundles and all Tinsley prices',()=>{
 const row={person:'account',visit:'one',guest:false,active_ms:30000,label:'Gold',started:'2026-12-01T08:05:00Z',updated:'2026-12-01T08:05:30Z'}
 const counters={buy7:1,buy8:1,buy9:1,buyV2_7:1,buyV2_8:1,buyV2_9:1,buyV3_9:1}
 const variants=[
  ['Felt derby · Black',1000],['Felt derby · White',1100],['Felt derby · Brown',1200],['Felt derby · Purple',1300],
  ['Classic top hat · Black',1500],['Classic top hat · White',1600],['Classic top hat · Brown',1700],
  ['Classic top hat · Purple',2000],['Classic top hat · Blue',1900]
 ]
 for(let i=0;i<variants.length;i++)counters['buyV2_'+(15+i)]=1
 const report=api.grooveReport([{...row,counters},{...row,person:'second',visit:'two',counters:{buyV2_22:1,buyV3_9:1}}],'2026-12-03','2026-12-01',1)
 const sold=report.items.filter(i=>i.quantity)
 for(const [name,price] of variants){
  const quantity=name==='Classic top hat · Purple'?2:1
  assert.deepEqual(sold.find(i=>i.name===name),{name,quantity,spent:quantity*price})
 }
 assert.equal(sold.length,variants.length+3)
 assert.deepEqual(sold.find(i=>i.name==='Felt derby'),{name:'Felt derby',quantity:2,spent:1060})
 assert.deepEqual(sold.find(i=>i.name==='Classic top hat'),{name:'Classic top hat',quantity:2,spent:1575})
 assert.deepEqual(sold.find(i=>i.name==='Tinsley Wingtip Oxford'),{name:'Tinsley Wingtip Oxford',quantity:4,spent:10375})
})

test('the report authorizes before reading, isolates staging, paginates, and exposes no raw account IDs',async()=>{
 const server={}
 const code=ts.transpileModule(fs.readFileSync('src/lib/owner-dashboard/groove-server.ts','utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 let authorized=false,host='https://prod.example.com',reads=0
 const now=new Date().toISOString()
 const row={started:now,updated:now,person:'opaque-account-key',label:'TestPlayer',guest:false,converted:false,active_ms:1000,counters:{start0:1},visit:'visit'}
 const db={from(){return this},select(){return this},gte(){return this},lte(){return this},order(){return this},range(offset){
  reads++
  return {data:Array(offset?1:500).fill(row)}
 }}
 const mocks={'server-only':{},'./groove':api,'./server':{
  requireOwner:async()=>{if(!authorized)throw Error('blocked')},ownerDatabase:()=>db
 },'../beatfirst-engagement-config':{isBeatFirstStaging:()=>true,beatFirstStudioEnabled:()=>true,productionDatabaseHost:'prod.example.com'},
 '../beatfirst-studio-store':{resolveStudioDatabaseConfig:()=>({url:host})}}
 Function('require','exports',code)(key=>mocks[key],server)
 await assert.rejects(server.loadGrooveReport({}),/blocked/)
 authorized=true
 await assert.rejects(server.loadGrooveReport({}),/Incorrect game database/)
 assert.equal(reads,0)
 host='https://rpqzxwqylxoewhckcknp.supabase.co'
 const data=await server.loadGrooveReport({days:'7'})
 assert.equal(reads,2)
 assert.equal(data.report.people.length,1)
 assert.equal(data.report.people[0].ms,501000)
 assert.equal(data.report.people[0].label,'TestPlayer')
 assert(!JSON.stringify(data).includes(row.person))
})
