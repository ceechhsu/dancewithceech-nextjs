const test=require('node:test')
const assert=require('node:assert/strict')
const source=require('node:fs').readFileSync('district/city.js','utf8')
const controller=source.slice(source.indexOf('function avatarOrbit('),source.indexOf('function wardrobe('))
function setup(product){
 const button={}
 const stage={clientWidth:320,clientHeight:300,setPointerCapture(){},
  getBoundingClientRect:()=>({top:10,height:300}),addEventListener(name,fn){this[name]=fn}}
 const glass={fov:39,position:{set(x,y,z){Object.assign(this,{x,y,z})}},lookAt(){}}
 const orbit=Function('$','glass','pi','clamp','vanity',controller+';return avatarOrbit')(()=>button,glass,Math.PI,(v,a,b)=>Math.max(a,Math.min(v,b)),{rotation:{}})(stage,product)
 const point=(kind,id,x,y)=>stage['onpointer'+kind]({pointerId:id,clientX:x,clientY:y,button:0})
 const frame=(height=1)=>{
  orbit.frame(height)
  const {x,y,z}=glass.position
  return {x,y,z,r:Math.hypot(x,z)}
 }
 return {stage,point,frame,orbit,button}
}
test('avatar orbit turns to either side and back, resets and releases interrupted gestures',()=>{
 const {stage,point,frame,orbit}=setup()
 const start=frame()
 point('down',1,0,100)
 point('move',1,160,100)
 assert(Math.abs(frame().x+start.r)<1e-8)
 point('move',1,320,100)
 assert.equal(frame().z,-start.r)
 point('cancel',1)
 point('move',1,160,100)
 assert.equal(frame().z,-start.r)
 orbit.reset(true)
 assert(frame().z<0&&frame().r<start.r)
 orbit.reset()
 assert.deepEqual(frame(),start)
 stage.onkeydown({key:'ArrowRight',preventDefault(){}})
 assert(frame().x<0)
})
test('pinch keeps a hat in focus, limits zoom and returns to full body',()=>{
 const {stage,point,frame}=setup()
 const start=frame()
 point('down',1,135,55)
 point('down',2,185,55)
 point('move',2,285,55)
 assert(Math.abs(frame().r*3-start.r)<1e-8)
 const atHat=f=>f.y+.7*f.r*Math.tan(39*Math.PI/360)
 assert(Math.abs(atHat(frame())-atHat(start))<1e-8)
 point('move',2,315,55)
 assert(Math.abs(frame().r*3.5-start.r)<1e-8)
 point('up',2)
 const before=frame()
 point('move',1,135,30)
 assert(frame().y<before.y)
 stage.onlostpointercapture({pointerId:1})
 stage.wheel({deltaY:160,clientY:160,preventDefault(){}})
 assert(frame().r>before.r)
 for(let i=0;i<5;i++)stage.onkeydown({key:'-',preventDefault(){}})
 assert.deepEqual(frame(),start)
 assert.equal(frame(1.085).r,start.r*1.085)
})
for(const product of ['hat','shoes','outfit','bottom']){
 test(product+' mirror preserves item height on rotation, supports pinch and resets independently',()=>{
  const {button,point,orbit,frame}=setup(product)
  const start=frame()
  assert.equal(button.textContent,product==='outfit'?'Close-up':'Full look')
  if(product==='hat')assert(start.y>2)
  if(product==='shoes')assert(start.y<1)
  if(product==='bottom')assert(start.y>.65&&start.y<1.1)
  point('down',1,20,160)
  point('move',1,180,160)
  const side=frame()
  assert(Math.abs(side.y-start.y)<1e-8)
  assert(Math.abs(side.x+start.r)<1e-8)
  point('down',2,220,160)
  point('move',2,265,160)
  const close=frame()
  assert(close.r<start.r)
  orbit.turn()
  assert(Math.abs(frame().x+close.x)<1e-8)
  orbit.toggleDetail()
  assert.equal(button.textContent,'Close-up')
  assert(Math.abs(frame().r-setup().frame().r)<1e-8)
  orbit.toggleDetail()
  assert.equal(button.textContent,'Full look')
  orbit.reset()
  assert.deepEqual(frame(),start)
 })
}
test('formal shoe framing fits a rotating phone and releases the camera on item change',()=>{
 const {stage,frame,orbit,button}=setup('shoes')
 const start=frame()
 orbit.formalPair(true)
 stage.clientWidth=340
 stage.clientHeight=270
 const wide=frame()
 assert.ok(wide.r<start.r)
 stage.clientHeight=546
 assert.ok(frame().r>wide.r)
 orbit.toggleDetail()
 assert.equal(button.textContent,'Close-up')
 const full=setup()
 full.stage.clientWidth=stage.clientWidth
 full.stage.clientHeight=stage.clientHeight
 assert.deepEqual(frame(),full.frame())
 orbit.toggleDetail()
 stage.clientWidth=320
 stage.clientHeight=300
 orbit.formalPair(false)
 assert.deepEqual(frame(),start)
})

test('formal hat framing fits portrait and landscape, respects a pinch and restores the original view',()=>{
 const {stage,frame,orbit,point}=setup('hat')
 const start=frame()
 orbit.formalHat(true)
 const close=frame()
 assert.ok(close.r<start.r)
 stage.clientHeight=560
 assert.ok(frame().r>close.r)
 stage.clientHeight=300
 assert.deepEqual(frame(),close)
 point('down',1,100,130)
 point('down',2,200,130)
 point('move',2,226,130)
 assert.ok(frame().r<close.r)
 point('cancel',1)
 point('cancel',2)
 orbit.reset()
 assert.deepEqual(frame(),close)
 orbit.formalHat(false)
 assert.deepEqual(frame(),start)
})
