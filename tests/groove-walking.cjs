const test=require('node:test'),assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('district/city.js','utf8')
const slice=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)))
const blocks=[]
for(const [z0,z1] of [[15,21],[32,38]])for(const [x0,x1] of [[-29,-20],[-13,-4],[4,13],[17,24],[31,39]])blocks.push({x0:x0-.63,x1:x1+.63,z0:z0-.65,z1:z1+.65})
const {slideStep,clearance,placeDancer,insideBlock,deadPatrol,dealVisit,fluxPeriod,fluxVisit}=Function('blocks',[
 'let inHall=false,club=false,room=false,extendedStudios=true',
 slice('const cityBounds=','const westStudios='),
 slice('function insideBlock','const stops=[...xs'),
 slice('const clearance=','const reduceMotion='),
 slice('const fluxRoute=','const flux=dancer('),
 'return {slideStep,clearance,placeDancer,insideBlock,deadPatrol,dealVisit,fluxPeriod,fluxVisit}'
].join('\n'))(blocks)
test('Dead Fool walks a continuous loop, visits the café and club and stops to dance',()=>{
 const stops=new Set()
 let previous
 for(let t=0;t<deadPatrol.period*1000;t+=40){
  const p=dealVisit(t)
  if(previous&&previous.inside===p.inside)assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.08)
  if(!p.inside)assert.ok(!insideBlock(p.x,p.z))
  else assert.ok(p.x>=-44.5&&p.x<=-35.5&&p.z>=-.85&&p.z<=5)
  if(!p.walking)stops.add(p.x)
  previous=p
 }
 assert.ok(stops.size>=6&&stops.has(-7.1)&&stops.has(-38))
})
test('extended roaming paths reach the park, stage, circle and east street without crossing a solid prop',()=>{
 const stops=new Set()
 for(const [visit,period] of [[fluxVisit,fluxPeriod],[dealVisit,deadPatrol.period]]){
  for(let t=0;t<period*1000;t+=40){
   const p=visit(t)
   if(p.inside)continue
   assert.ok(!insideBlock(p.x,p.z))
   if(!p.walking)stops.add(p.x+','+p.z)
  }
 }
 for(const key of ['6.5,54','12.4,73.4','56.5,40.5','70.5,24'])assert.ok(stops.has(key),key)
})
test('head-on manual motion stops and guided motion slides past at 20, 30 and 60 FPS',()=>{
 const bodies=[{x:0,z:6}]
 for(const fps of [20,30,60])for(const guided of [false,true]){
  const p={x:-4,z:6},destination={x:4,z:6}
  for(let i=0;i<fps*3;i++){
   const dx=destination.x-p.x,dz=destination.z-p.z,d=Math.hypot(dx,dz)
   if(d<.12)break
   const k=Math.min(d,5.6/fps)/d
   slideStep(p,dx*k,dz*k,bodies,guided)
   assert.ok(Math.hypot(p.x,p.z-6)>=clearance)
  }
  assert.ok(guided?p.x>3.87:p.x<=-clearance)
 }
})
test('incoming peers separate at spawn and cannot pass through a stationary player',()=>{
 const position={x:0,z:6,set(x,_,z){this.x=x;this.z=z}},base={position,visible:false}
 const bodies=[{x:0,z:6}]
 for(let i=0;i<70;i++){
  const tx=i<15?0:-4
  placeDancer(base,tx,6,bodies,.18)
  assert.ok(Math.hypot(position.x,position.z-6)>=clearance)
  base.visible=true
 }
 assert.ok(position.x< -3.8)
})
test('both street slots use current daily coordinates and require arrival before claiming',()=>{
 const spots=JSON.parse(src.match(/const spots=(.*)/)[1])
 const fixture=Function('spots',`
 let keys={},stick=[],dest=null,room=false,box={},paused=false,claiming=false,gifts=null,time=0
 const points=[[],[]],giftIndex=0,pos={x:0,z:0},you={base:{rotation:{y:0}}}
 const parcels3D=points.map(()=>({position:{set(x,_,z){this.x=x;this.z=z}}}))
 const navigate=target=>dest=target
 const claims=[],openGift=slot=>claims.push(slot)
 ${slice('function updateBoxes','async function giftRequest')}
 ${slice('function approachGift','async function openGift')}
 return {pos,claims,updateBoxes,choose(slot){approachGift(slot);return dest},advance(){time+=.26}}
 `)(spots)
 const {pos,claims,choose,updateBoxes,advance}=fixture
 for(let place=0;place<spots.length;place++){
  const slot=place<5?0:1
  updateBoxes({day:'today',boxes:[{place:slot?0:place},{place:slot?place:5}]})
  const target=choose(slot)
  assert.deepEqual([target.x,target.z],spots[place])
  pos.x=target.x;pos.z=target.z+5
  target.arrive()
  assert.equal(claims.length,place)
  pos.z=target.z+target.stopAt
  assert.ok(!target.ready(.05))
  advance()
  assert.ok(target.ready(.05))
  target.arrive()
  assert.equal(claims.length,place+1)
  assert.equal(claims.at(-1),slot)
  updateBoxes({day:'tomorrow',boxes:[{place:0},{place:5}]})
  target.arrive()
  assert.equal(claims.length,place+1)
 }
})
