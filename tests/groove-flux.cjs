const test=require('node:test'),assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('district/city.js','utf8')
const {visit,period}=Function('extendedStudios',src.slice(src.indexOf('const fluxRoute='),src.indexOf('const flux=dancer('))+';return {visit:fluxVisit,period:fluxPeriod}')(true)
test('Flux stays in the district, visits the patio and club, and walks clear of buildings',()=>{
 const stops=new Set()
 const {lots,rows}=Function(src.match(/const rows=\[\[15,21\].*/)[0]+';return {lots,rows}')()
 for(let t=0;t<period*1000;t+=50){
  const v=visit(t),next=visit(t+50)
  assert.ok(Number.isFinite(v.x+v.z))
  if(v.inside===next.inside)assert.ok(Math.hypot(next.x-v.x,next.z-v.z)<.094)
  if(v.inside){assert.ok(v.x>=-44.5&&v.x<=-35.5&&v.z>=-.85&&v.z<=5);stops.add('club')}
  else{
   for(const [x,X] of lots)for(const [z,Z] of rows)assert.ok(v.x<x-.63||v.x>X+.63||v.z<z-.65||v.z>Z+.65)
   if(v.x===-8.5&&v.z===22.8)stops.add('cafe')
  }
 }
 assert.equal(stops.size,2)
})
test('Backpack offers two fresh questions per chat, then one, then only battle or exit',()=>{
 const script=src.slice(src.indexOf('const backpackSong='),src.indexOf('const recentBattleSongs='))+src.slice(src.indexOf('const fluxSources='),src.indexOf('fluxTag.onclick=challengeFlux'))
 const box={open:false},go={before(el){list=el}},back={}
 const document={createElement:tag=>({tag,style:{},isConnected:true,children:[],append(child){this.children.push(child)}})}
 let list,mark,answer,battle,seed=7
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const popup=(label,title,desc,cta)=>{
  box.open=true
  for(const child of list?.children??[])child.isConnected=false
  mark=label;answer=desc;battle=cta
 }
 const tracks=[]
 const {open,questions,sources}=Function('document','$','box','popup','Math','instrumentals',script+';return {open:challengeFlux,questions:fluxQuestions,sources:fluxSources}')(
  document,id=>({go,back})[id],box,popup,{floor:Math.floor,random},tracks)
 const choices=()=>list.children.filter(el=>el.tag==='button')
 const seen=new Set()
 let prior=[]
 for(let i=0;i<40;i++){
  box.open=false
  if(i===20)tracks.push({})
  open()
  assert.equal(list.children[0].textContent.includes('Swish Swish'),i>=20)
  const pair=choices(),labels=pair.map(b=>b.textContent)
  assert.equal(pair.length,2)
  assert.equal(new Set(labels).size,2)
  assert.ok(labels.every(label=>!prior.includes(label)))
  prior=labels
  labels.forEach(label=>seen.add(label))
  assert.match(mark,/2 questions left/)
  const first=i%2
  pair[first].onclick()
  assert.match(mark,/1 question left/)
  assert.deepEqual(choices().map(b=>b.textContent),[labels[1-first]])
  const q=questions.find(q=>q[0]===labels[first])
  assert.equal(answer,q[1])
  assert.equal(list.children.find(el=>el.tag==='a').href,sources[q[2]][1])
  pair[1-first].onclick()
  assert.equal(choices().length,1)
  choices()[0].onclick()
  assert.equal(choices().length,0)
  assert.match(mark,/Chat complete/)
  assert.equal(answer,questions.find(q=>q[0]===labels[1-first])[1])
  assert.match(battle,/Battle/)
  assert.equal(back.textContent,'End chat')
 }
 assert.equal(seen.size,questions.length)
})
