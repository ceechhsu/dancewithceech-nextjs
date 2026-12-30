const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const api={}
const src=ts.transpileModule(fs.readFileSync('src/lib/district.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
new Function('exports',src)(api)
const {valid,empty}=api
const rookie={...empty,tour:2}
const outfit={owned:[1,5,0],shopSpent:100}

test('The Rookie bonus is spendable once, even after a replay or import',()=>{
 assert.ok(valid(empty))
 assert.ok(valid({...empty,tour:1}))
 assert.ok(!valid({...empty,tour:1,...outfit}))
 assert.ok(valid({...rookie,...outfit}))
 const spent={...rookie,...outfit}
 assert.ok(valid(spent,[],[],0,spent))
 const more={...spent,owned:[...spent.owned,3],shopSpent:125}
 assert.ok(!valid(more,[],[],0,spent))
 assert.ok(valid(more,[],[],25,spent))
 assert.ok(!valid({...spent,shopSpent:0},[],[],0,spent))
 assert.ok(!valid({...spent,tour:1,points:100},[],[],0,spent))
 assert.ok(!valid({...spent,tour:undefined,points:100},[],[],0,spent))
})
test('Rookie coins neither unlock milestones nor unlock premium or gift gear',()=>{
 for(const change of [{hat:3},{chain:2},{hat:6},{chain:3},{outfit:10},{outfit:4},{shoes:4}]){
  assert.ok(!valid({...rookie,style:{...rookie.style,...change}}))
 }
 assert.ok(valid({...rookie,points:50,style:{...rookie.style,hat:3}}))
 assert.ok(valid({...rookie,passes:[0,1,2,3],style:{...rookie.style,chain:2}}))
})

// Evaluate the game's actual onboarding and wallet helpers with no browser or cloud state.
const city=fs.readFileSync('district/city.js','utf8')
const helpers=Function('guest','Math',
 city.slice(city.indexOf('const goods='),city.indexOf('function signInGuest'))+
 ';return {shouldWelcome,jazzyScore,mergeGuest,coinBalance,buyItem}')
const {shouldWelcome,mergeGuest,coinBalance,buyItem}=helpers(false,Math)
const earnedPoints=Function('state','battlePoints','cleared',
 city.slice(city.indexOf('const balance='),city.indexOf('function reward(n)'))+';return balance()')

test('Only a new player gets Jazzy’s automatic introduction',()=>{
 assert.equal(shouldWelcome(empty,0),true)
 assert.equal(shouldWelcome({...empty,owned:[]},0),true)
 assert.equal(shouldWelcome(empty,1),false)
 for(const prior of [{points:10},{passes:[0]},{owned:[1]},{tour:1},{tour:2}]){
  assert.equal(shouldWelcome({...empty,...prior},0),false)
 }
})
test('Jazzy’s practice score covers 50 through 65 inclusive',()=>{
 let draw=0
 const {jazzyScore}=helpers(false,{floor:Math.floor,random:()=>draw})
 for(let i=0;i<16;i++){
  draw=i/16
  assert.equal(jazzyScore(),50+i)
  draw=(i+1)/16-Number.EPSILON
  assert.equal(jazzyScore(),50+i)
 }
})
test('Guest transfers preserve the highest tour status without doubling the bonus',()=>{
 for(const account of [empty,{...empty,tour:1},rookie]){
  for(const local of [empty,{...empty,tour:1},rookie]){
   const merged=mergeGuest(account,local,true)
   const expected=Math.max(account.tour||0,local.tour||0)
   assert.equal(merged.tour,expected||undefined)
   assert.equal(coinBalance(merged),expected===2?100:0)
   assert.equal(merged.points,0)
   assert.equal(earnedPoints(merged,merged.points,new Set(merged.passes)),0)
   assert.ok(valid(merged,[],[],0,account))
  }
 }
})
test('A returning Rookie keeps historical purchases and no extra Star credit',()=>{
 const account={...rookie,passes:[0],points:10,owned:[0],shopSpent:25}
 const local={...rookie,passes:[0],points:15}
 const merged=mergeGuest(account,local,false)
 assert.equal(coinBalance(merged),115)
 assert.equal(earnedPoints(merged,merged.points,new Set(merged.passes)),40)
 assert.ok(!valid({...merged,style:{...merged.style,hat:3}},[],[],0,account))
 assert.equal(buyItem(merged,2),true)
 assert.equal(coinBalance(merged),30)
 assert.ok(valid(merged,[],[],0,account))
 const repeated=mergeGuest(merged,local,false)
 assert.equal(coinBalance(repeated),30)
 assert.equal(buyItem(repeated,1),false)
 assert.deepEqual(repeated.owned,[0,2])
})

// Exercise the tour transitions without rendering the city or playing audio.
function guidedLesson(guest,{seen=false,completed=false}={}){
 const buttons={go:{},back:{}}
 let current,editor,phase,intent
 const card=(step,number,title,key,label,next,options)=>{current={step,number,key,label,next,options}}
 const travel=(_label,_x,_z,arrive)=>arrive()
 const storage={getItem:()=>seen?'shown':null,setItem(){seen=true}}
 const tour=city.slice(city.indexOf('function toBattle(){'),city.indexOf('function market(){',city.indexOf('function toBattle(){')))
 const review=Function('guest','$','card','set','wardrobe','travel','sessionStorage','state','signInGuest',`
  let afterClose
  const tourInviteKey='invite',silence=()=>{},host={querySelectorAll:()=>[]}
  const box={close(){const next=afterClose;afterClose=null;next?.()}}
  ${tour}
  return {review,editAvatar,close:()=>box.close()}
 `)(guest,id=>buttons[id],card,step=>{phase=step},options=>{editor=options},travel,storage,{tour:completed?2:0},value=>{intent=value})
 review.review('avatar')
 buttons.go.onclick()
 return {card:()=>current,intent:()=>intent,edit(resume=false){
  if(resume)review.editAvatar()
  else if(current.step==='join')current.options.onAlt()
  else current.next()
  assert.equal(phase,'editing')
  return {cancel:review.close,save(){editor.onSaved();review.close()}}
 }}
}

test('Jazzy offers sign-in once to guests and opens the editor without login on Continue as guest',()=>{
 const tour=guidedLesson(true)
 assert.equal(tour.card().step,'join')
 assert.equal(tour.card().number,4)
 assert.equal(tour.card().key,'sign-in')
 assert.equal(tour.card().label,'Sign in with Google')
 assert.equal(tour.card().options.alt,'Continue as guest')
 assert.ok(fs.statSync('district/music/jazzy-sign-in.mp3').size>1000)
 const first=tour.card()
 tour.edit().cancel()
 assert.equal(tour.intent(),undefined)
 assert.notEqual(tour.card(),first)
 assert.equal(tour.card().step,'avatar')
 assert.equal(guidedLesson(true,{seen:true}).card().key,'avatar')
 assert.equal(guidedLesson(true,{completed:true}).card().key,'avatar')
 tour.edit().save()
 assert.equal(tour.card().step,'battle')
 assert.equal(tour.card().number,5)
})

test('Signing in from stop four reopens the editor and leads straight to the practice battle',()=>{
 const guest=guidedLesson(true)
 guest.card().next()
 assert.equal(guest.intent(),'tour-avatar')
 const signed=guidedLesson(false)
 signed.edit(true).save()
 assert.equal(signed.card().step,'battle')
 assert.equal(signed.card().number,5)
})

test('Signed-in dancers can skip the editor and still battle Jazzy',()=>{
 const tour=guidedLesson(false)
 assert.doesNotMatch(tour.card().options.note,/Sign in/)
 assert.equal(tour.card().options.alt,'Maybe Later')
 tour.card().options.onAlt()
 assert.equal(tour.card().step,'battle')
})
