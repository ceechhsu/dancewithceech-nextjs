/* Sunset Stage · the scene consumes the same server clock and roster as the
   MC panel. The ambient plaza and its camera stay in city.js. */
;(()=>{
'use strict'
const pi=Math.PI,tau=2*pi
const metals=['#ffcf55','#c5e7ff','#ff975e']
const clamp=x=>Math.max(0,Math.min(1,x))

// Assemble the small metallic pieces into a single shared draw per attachment.
// Mark them as accessories so a later wardrobe rebind leaves them on the bone.
const parts=new Map()
function ornament(T,parent,key,build){
 if(!parts.has(key)){
  const xyz=[],rgb=[],normals=[]
  const color=new T.Color(),p=new T.Vector3(),n=new T.Vector3(),rot=new T.Euler()
  function add(geo,hue,x,y,z,rz=0,rx=0,ry=0){
   const a=geo.attributes
   color.set(hue);rot.set(rx,ry,rz)
   const indices=geo.index
   for(let i=0;i<(indices?indices.count:a.position.count);i++){
    const j=indices?indices.getX(i):i
    p.fromBufferAttribute(a.position,j).applyEuler(rot)
    n.fromBufferAttribute(a.normal,j).applyEuler(rot)
    xyz.push(p.x+x,p.y+y,p.z+z);normals.push(n.x,n.y,n.z)
    rgb.push(color.r,color.g,color.b)
   }
   geo.dispose()
  }
  const star=(hue,x,y,z,r)=>{
   const profile=new T.Shape()
   for(let i=0;i<10;i++){
    const angle=i*pi/5,rad=i%2?r*.49:r
    profile[i?'lineTo':'moveTo'](rad*Math.sin(angle),rad*Math.cos(angle))
   }
   profile.closePath()
   add(new T.ShapeGeometry(profile),hue,x,y,z)
  }
  build(add,star)
  const g=new T.BufferGeometry()
  for(const [k,data] of [['position',xyz],['normal',normals],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(data,3))
  parts.set(key,[g,new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.37,side:T.DoubleSide})])
 }
 const mesh=new T.Mesh(...parts.get(key))
 mesh.userData.accessory=true
 parent.add(mesh)
 return mesh
}

// Always derive a show look from the real outfit. No writes to shop ownership,
// equipped cosmetics or saved styles. All accessories can be taken off.
window.stageHonorStyle=(style,shows)=>shows>=50
 ?{...style,outfit:shows>=100?12:11,kitTone:shows>=100?5:1}
 :style

window.attachHonors=function(T,actor,shows){
 const tier=shows>=100?5:shows>=50?4:shows>=25?3:shows>=10?2:shows>=1?1:0
 const prev=actor.base.userData.stageHonors
 if(prev?.tier===tier&&prev.pin.parent===actor.body)return
 if(prev){prev.pin.removeFromParent();delete actor.base.userData.stageHonors}
 if(!tier)return
 const pin=ornament(T,actor.body,'honor'+tier,(add,star)=>{
  const ink='#171736',gold=metals[0],silver=metals[1],edge=tier===2?silver:gold
  const x=-.12,y=.485,z=.219
  add(new T.CylinderGeometry(.079,.075,.012,12),edge,x,y,z,0,pi/2)
  add(new T.CylinderGeometry(.068,.068,.013,12),ink,x,y,z+.004,0,pi/2)
  if(tier===1)star(edge,x,y,z+.013,.057)
  else{
   add(new T.CylinderGeometry(.011,.008,.067,9),edge,x-.009,y-.018,z+.017,-.47)
   add(new T.SphereGeometry(.026,10,6),edge,x+.013,y+.024,z+.017)
   add(new T.CylinderGeometry(.027,.027,.005,10),ink,x+.013,y+.024,z+.017,-.47)
   star('#fffbd7',x-.028,y+.035,z+.016,.014)
  }
  if(tier<4)return
  const accent=tier===5?'#43ffee':gold
  for(const i of [-1,1]){
   // Twin gold lapels, piped shoulder yokes and a row of inset stars.
   add(new T.BoxGeometry(.146,.044,.16),ink,.224*i,.66,.007,-.32*i)
   for(let j=0;j<3;j++)add(new T.BoxGeometry(.017,.046,.16),accent,(.189+j*.037)*i,.677-j*.012,.009,-.32*i)
   add(new T.BoxGeometry(.023,.231,.021),edge,.103*i,.58,.172,-.38*i)
   add(new T.BoxGeometry(.018,.28,.019),accent,.123*i,.297,.189,-.32*i)
   if(tier===5){
    for(let j=0;j<3;j++){
     add(new T.BoxGeometry(.076,.017,.018),j===1?edge:accent,.167*i,.28-.043*j,.189,.49*i)
     star(j===1?gold:accent,i*(.159+.042*j),.641-.017*j,.132,.027)
    }
   }
  }
  star(edge,.129,.47,.208,.071)
 })
 actor.base.userData.stageHonors={tier,pin}
}

window.createStageScene=function({T,world,dancer,customize,defaults,ensembleReady,bindEnsemble,performMove,loadStudy,studyRig,practiceDance,painted,reduceMotion,studioNames}){
 const V=T.Vector3,root=new T.Group(),stage=new T.Group()
 root.name='Sunset Stage Spotlight'
 root.visible=false;root.add(stage);world.add(root)
 const mc=new V(11.5,0,74.6)
 const marks=[new V(15.5,.065,74.05),new V(12.92,.065,72.85),new V(18.08,.065,72.85)]
 const cast=[]
 let hype,set,moveId=-1,motion
 let lastRoster,lastSize=-1,stagger=false,lastSign,lastApplause=-10,lastTime=0,showing=false
 const unit=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
 const aim=new V(),elbow=new V(),grip=new V(),dir=new V(),q=new T.Quaternion()
 const mcBounds=new T.Box3(new V(mc.x-.49,0,mc.z-.4),new V(mc.x+.49,2.55,mc.z+.4))
 ensembleReady.then(library=>{
  if(!library)return
  for(const a of [hype,...cast])if(a&&!a.actor.rig)bindEnsemble(a.actor)
 })
 function make(pos){
  const actor=dancer(pos.x,pos.z,'#ffcc38','#af6349','#2a1724',true)
  actor.base.position.copy(pos)
  root.add(actor.base)
  return {actor,fit:customize(actor),styleKey:''}
 }
 function host(){
  const h=make(mc)
  h.fit({...defaults,heightInches:76,weightLb:189,build:1,look:1,skin:1,hair:3,hairTone:1,face:2,outfit:12,kitTone:5,hat:2,shoes:0,chain:1})
  const mic=ornament(T,h.actor.body,'mic',add=>{
   add(new T.CylinderGeometry(.036,.027,.248,14),'#12142a',0,0,0)
   for(const y of [-.105,.085,.112])add(new T.CylinderGeometry(.036,.036,.012,14),'#ffce48',0,y,0)
   add(new T.SphereGeometry(.063,14,10),'#e2dcd4',0,.165,0)
   for(const y of [.142,.162,.182])add(new T.CylinderGeometry(.064,.064,.006,14),'#373947',0,y,0)
   add(new T.CylinderGeometry(.065,.065,.014,14),'#ffbf37',0,.166,0)
  })
  const right=h.actor.limbs.find(a=>a.i<0),left=h.actor.limbs.find(a=>a.i>0)
  const cuff=ornament(T,left.low,'hypeWatch',add=>{
   add(new T.CylinderGeometry(.077,.077,.058,12),'#ed9a2f',0,0,0)
   add(new T.CylinderGeometry(.081,.081,.028,12),'#ffdc80',0,0,0)
   add(new T.BoxGeometry(.076,.067,.039),'#141833',0,0,.072)
  })
  cuff.position.y=-.31
  return {...h,mic,right,left,lift:0}
 }
 function moveMC({active,speaking,beat,time,pos,phase}){
  const {actor,mic,right,left}=hype
  const t=active?beat*pi/2:time*2.3
  const energy=reduceMotion?0:active?1:.38
  const lift=+!!(speaking||active&&phase!=='dance')
  hype.lift+=(lift-hype.lift)*(1-Math.exp(-Math.max(0,time-lastTime)*11))
  const v=hype.lift
  const turn=active?.49:Math.atan2(pos.x-mc.x,pos.z-mc.z)
  const rot=actor.base.rotation
  rot.y+=Math.atan2(Math.sin(turn-rot.y),Math.cos(turn-rot.y))*Math.min(1,Math.abs(time-lastTime)*6.5)
  actor.animate(t,false,active&&!reduceMotion)
  actor.head.rotation.y=-actor.body.rotation.y*.65+.15*energy*Math.sin(t)
  actor.head.rotation.x=.057*Math.cos(2*t)*energy+.11*v
  left.arm.rotation.set(-.16-.53*energy,.08,.21+energy*(.56+.36*Math.sin(t)))
  left.low.rotation.x=-.39-energy*(.54+.42*Math.cos(2*t))
  // Two-link IK in the local torso frame. The mic follows the raised hand
  // rather than floating against the speaker's face through the idle bounce.
  const {arm,low}=right
  grip.set(-.34+.23*v,.17+.51*v,.331+.075*v)
  dir.copy(grip).sub(arm.position)
  const d=dir.length(),a=.387,b=.44
  dir.normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  elbow.set(-.54,-1,.08)
  elbow.addScaledVector(dir,-dir.dot(elbow)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(dir,along)
  arm.quaternion.setFromUnitVectors(down,aim.copy(elbow).normalize())
  aim.copy(grip).sub(arm.position).sub(elbow).applyQuaternion(q.copy(arm.quaternion).invert()).divide(arm.scale)
  low.quaternion.setFromUnitVectors(down,aim.normalize())
  mic.position.copy(grip)
  aim.set(.18+.24*v,1-.39*v,.08-.93*v)
  mic.quaternion.setFromUnitVectors(unit,aim.normalize())
 }
 // A single billboard texture replaces the regular backdrop only during a show.
 // The striped solar disc and skyline tie it to the idle Sunset Stage mural.
 function title(sheet,name,level){
  const c=sheet.image.getContext('2d'),w=1024,h=640
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#130a36');sky.addColorStop(.42,'#661653');sky.addColorStop(.74,'#fe596b');sky.addColorStop(1,'#f8ae38')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  c.fillStyle='#ffedb3'
  for(let k=0;k<73;k++)c.fillRect(k*157%w,k*131%364,k%3+1,k%3+1)
  const sun=c.createLinearGradient(0,218,0,569)
  sun.addColorStop(0,'#fff3a4');sun.addColorStop(.35,'#ffb041');sun.addColorStop(1,'#fc376c')
  c.save();c.beginPath();c.arc(512,434,215,0,tau);c.clip()
  c.fillStyle=sun;c.fillRect(0,205,w,154)
  for(let i=0;i<10;i++)c.fillRect(0,362+i*24,w,21-i*1.85)
  c.restore()
  for(let k=0;k<2;k++)for(let i=0;i<32;i++){
   const top=517+(k*65)-Math.cos(i*7.53+k)**2*131-Math.abs(i-16)*8
   c.fillStyle=k?'#100f33':'#451645'
   c.fillRect(i*32,top,32,h-top)
   c.fillStyle=k?'#37cddd':'#ff95a7'
   for(let j=0;j<16;j++)if((j+i)%4<2)c.fillRect(i*32+6,top+9+j*14,14,4)
  }
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 33px system-ui';c.fillStyle='#ffdf8c'
  c.fillText('S U N S E T    S T A G E     /     L E V E L   '+(level+1),512,42)
  c.font='italic 1000 89px system-ui';c.fillStyle='#fff6ef'
  c.shadowColor='#fe359b';c.shadowBlur=19
  c.fillText(name.toUpperCase(),512,111,956)
  c.shadowBlur=0
  sheet.needsUpdate=true
 }
 function card(sheet,row,i,featured){
  const c=sheet.image.getContext('2d')
  c.clearRect(0,0,512,160)
  c.beginPath();c.roundRect(7,6,498,146,34)
  c.fillStyle=featured?metals[i]:'#130e2e';c.fill()
  c.lineWidth=7;c.strokeStyle=featured?'#fff9dc':metals[i];c.stroke()
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=featured?'#362144':metals[i];c.font='1000 50px system-ui'
  c.fillText(['1ST','2ND','3RD'][i]+'   ·   '+row.score,256,47,452)
  c.font='900 65px system-ui';c.fillStyle=featured?'#130e2e':'white'
  c.fillText(row.name,256,107,459)
  sheet.needsUpdate=true
 }
 function build(){
  function mesh(shape,material,x,y,z){
   const item=new T.Mesh(shape,material)
   item.position.set(x,y,z);stage.add(item)
   return item
  }
  const blank=()=>{}
  const banner=painted(1024,640,blank)
  const screen=mesh(new T.PlaneGeometry(7.6,4.64),new T.MeshBasicMaterial({map:banner}),15.5,2.32,70.016)
  const floor=painted(256,256,c=>{
   const g=c.createRadialGradient(128,128,0,128,128,127)
   g.addColorStop(0,'#ffffff8c');g.addColorStop(.67,'#ffffff31');g.addColorStop(.79,'#ffffff60');g.addColorStop(1,'#fff0')
   c.fillStyle=g;c.fillRect(0,0,256,256)
   c.strokeStyle='#fff'
   for(const [r,n] of [[108,4],[97,1.5],[115,2]]){
    c.beginPath();c.lineWidth=n;c.arc(128,128,r,0,tau);c.stroke()
   }
   for(let i=0;i<48;i++){
    const t=tau*i/48
    c.beginPath();c.arc(128+101*Math.cos(t),128+101*Math.sin(t),i%6?1:3,0,tau);c.fillStyle='#fff';c.fill()
   }
  })
  const taper=painted(4,64,c=>{
   const g=c.createLinearGradient(0,0,0,64)
   g.addColorStop(0,'#ffff');g.addColorStop(.09,'#ffffff80');g.addColorStop(.53,'#ffffff33');g.addColorStop(1,'#ffffff08')
   c.fillStyle=g;c.fillRect(0,0,4,64)
  })
  const plane=new T.PlaneGeometry(1,1)
  const cone=new T.CylinderGeometry(.075,1,1,16,1,true)
  const light=(map,color,opacity)=>new T.MeshBasicMaterial({map,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity})
  const marks3D=marks.map(({x,y,z},i)=>{
   const sign=painted(512,160,blank)
   const label=new T.Sprite(new T.SpriteMaterial({map:sign,depthWrite:false}))
   label.position.set(x,2.92,z)
   label.scale.set(2.32,.71,1)
   stage.add(label)
   const spot=mesh(plane,light(floor,metals[i],.98),x,y,z)
   spot.rotation.x=-pi/2
   const beam=mesh(cone,light(taper,metals[i],.62),x,2.3,z)
   const top=new V(15.5+(i===0?0:i===1?-3.3:3.3),4.51,70.3)
   const target=new V(x,y,z)
   beam.position.lerpVectors(top,target,.5)
   beam.scale.y=top.distanceTo(target)
   beam.quaternion.setFromUnitVectors(unit,top.sub(target).normalize())
   return {sign,label,spot,beam}
  })
  const shafts=[]
  const beacon=painted(12,96,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,0,h)
   g.addColorStop(0,'#fff0');g.addColorStop(.75,'#ffffff77');g.addColorStop(1,'#ffff')
   c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  // Narrow, emissive fan beams read from the approach street, at a much
  // lower mobile GPU cost than dynamic lights or shadow maps.
  const rays=new T.CylinderGeometry(.62,.03,1,8,1,true)
  rays.translate(0,.5,0)
  for(const side of [-1,1])for(let i=0;i<2;i++){
   const m=mesh(rays,light(beacon,i?'#ffa34e':'#68fcf8',.5),15.5+side*4.45,5.11,70.25)
   m.scale.y=7+i*4
   shafts.push({m,i,side})
  }
  const confetti=new T.InstancedMesh(plane,new T.MeshBasicMaterial({side:T.DoubleSide}),92)
  const tints=['#fff2b8','#f37dcc','#4bffdb','#ffbe3a','#9284ff']
  confetti.frustumCulled=false;confetti.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<confetti.count;i++)confetti.setColorAt(i,new T.Color(tints[i%5]))
  stage.add(confetti)
  const cheers=[]
  for(let i=0;i<4;i++){
   const sign=painted(96,96,blank)
   const icon=new T.Sprite(new T.SpriteMaterial({map:sign,depthWrite:false}))
   icon.visible=false;root.add(icon)
   cheers.push({icon,sign,index:i})
  }
  return {screen,marks3D,banner,shafts,confetti,cheers}
 }
 const transform=new T.Object3D()
 function fanfare(age){
  const papers=set.confetti
  papers.visible=!reduceMotion&&age>=0&&age<3.1
  if(!papers.visible)return
  for(let i=0;i<papers.count;i++){
   const t=age*(.91+.19*Math.sin(i*7)),side=i%2?1:-1
   const h=1.3+Math.cos(i*9)*.53+t*(6.3+1.51*Math.sin(i*3.9))-3.65*t*t
   const x=15.5+side*(4.6-t*(.78+2.1*Math.cos(i*1.3)**2))+.16*Math.sin(i+t*7)
   transform.position.set(x,h,72.1+1.84*Math.cos(i*3.52)+t*.56)
   transform.rotation.set(t*3+i,t*5,t*4.4+i)
   transform.scale.set(.051,.101,1)
   transform.updateMatrix()
   papers.setMatrixAt(i,transform.matrix)
  }
  papers.instanceMatrix.needsUpdate=true
 }
 function cheer(type){
  if(!set||!root.visible)return
  lastApplause=lastTime
  for(const {sign,icon,index} of set.cheers){
   const c=sign.image.getContext('2d')
   c.clearRect(0,0,96,96);c.font='65px system-ui';c.textAlign='center';c.textBaseline='middle'
   c.fillText(type==='fire'?'🔥':type==='clap'?'👏':'💜',48,51)
   sign.needsUpdate=true;icon.visible=true
   icon.position.set(15.5+(index%2?1:-1)*(3.42+Math.floor(index/2)*.71),1,75)
  }
 }
 function cheerFrame(time){
  for(const {icon,index} of set.cheers){
   if(!icon.visible)continue
   const t=(time-lastApplause-index*.13)/1.62
   icon.visible=t<1
   icon.material.opacity=Math.min(clamp(t*10),clamp((1-t)*3))
   icon.position.y=reduceMotion?2.1:1+t*2.6
   icon.scale.setScalar(reduceMotion?.68:.72+.17*Math.sin(t*9))
  }
 }
 function pulse(row,beat){
  if(!Array.isArray(row.taps)||!row.taps.length)return Math.max(0,1-(beat-Math.floor(beat))*3)
  // Use the entrant's exact accepted tap positions for each light, while
  // keeping the common choreography anchored to the downbeat.
  let age=1
  for(const tap of row.taps){
   if(tap>beat)break
   age=beat-tap
  }
  return Math.max(0,1-3.7*age)
 }
 function prepareMove(level){
  const studio=Math.floor(level/4),id=studio<6?studio:studio+3
  if(id===moveId)return
  moveId=id;motion=null
  if(id>=9)loadStudy(id).then(clip=>{if(moveId===id)motion=clip}).catch(()=>{})
 }
 function updateCast(roster,limit){
  if(lastRoster===roster&&lastSize===limit&&!stagger)return
  // A roster is immutable for the life of a snapshot. Do the heavier outfit
  // fitting for at most one dancer per frame while a new show comes into range.
  let fitted=false
  stagger=false
  for(let i=0;i<3;i++){
   const row=roster[i],live=i<limit&&row
   const plate=set.marks3D[i]
   plate.label.visible=plate.spot.visible=plate.beam.visible=!!live
   if(!live){
    if(cast[i])cast[i].actor.base.visible=false
    continue
   }
   if(!cast[i]){
    if(fitted){plate.label.visible=false;stagger=true;continue}
    cast[i]=make(marks[i])
   }
   const m=cast[i],o=row.style||{}
   const key=JSON.stringify([o,row.shows])
   if(m.styleKey!==key){
    if(fitted){
     m.actor.base.visible=plate.label.visible=false;stagger=true;continue
    }
    m.fit({...defaults,...o})
    window.attachHonors(T,m.actor,row.shows)
    m.styleKey=key;fitted=true
   }
   m.actor.base.visible=true
   plate.label.position.y=Math.max(2.8,2.4*m.actor.base.scale.y+.43)
  }
  lastRoster=roster;lastSize=limit
 }
 // The host's cue, including the elapsed time on late joins, controls the
 // gesture. Blend from the current idle pose and release it before the count-in.
 const greeting=new T.Euler()
 function acknowledge(actor,t){
  const envelope=clamp((t-.12)/.48)*clamp((2.83-t)/.57)
  if(!envelope)return
  const blend=envelope*envelope*(3-2*envelope)
  const {arm,low}=actor.limbs[1]
  const swing=Math.sin((t-.55)*tau*1.35)
  arm.quaternion.slerp(q.setFromEuler(greeting.set(-.23,0,1.91+.08*swing)),blend)
  low.quaternion.slerp(q.setFromEuler(greeting.set(-.25,0,.57+.32*swing)),blend)
  actor.head.rotation.x+=blend*(.09+.085*Math.sin(t*tau*1.25))
 }
 function frame(data){
  const {pos,cam,time,beat,level,roster=[],active,phase}=data
  const d=Math.hypot(pos.x-15.5,pos.z-73)
  root.visible=d<56
  showing=!!(root.visible&&active&&roster.length)
  if(!root.visible){lastTime=time;return}
  if(!hype&&d<26)hype=host()
  if(hype){
   hype.actor.base.visible=d<26
   if(hype.actor.base.visible)moveMC(data)
  }
  lastTime=time
  if(!set&&showing)set=build()
  if(!set)return
  cheerFrame(time)
  stage.visible=showing
  if(!showing){
   if(!lastRoster)return
   for(const a of cast)a.actor.base.visible=false
   lastRoster=null
   return
  }
  const studio=Math.floor(level/4)
  const visible=d<32?Math.min(3,roster.length):0
  set.screen.visible=cam.position.z>70.3&&pos.z>70
  if(lastSign!==level){
   title(set.banner,studioNames[studio]||'Spotlight',level)
   lastSign=level
  }
  updateCast(roster,visible)
  if(visible)prepareMove(level)
  for(const {m,side,i} of set.shafts){
   m.visible=set.screen.visible
   m.rotation.z=side*(.28+i*.24+(reduceMotion?0:.33*Math.sin(beat*.44+i*2)))
  }
  const beats=data.beats||(level<12?16:32)
  const announcing=phase==='intro'&&data.introducing>=0&&data.introducing<visible
  const angle=Math.abs(cam.position.x-15.5)/Math.max(1,cam.position.z-73)
  for(let i=0;i<visible;i++){
   if(!cast[i]?.actor.base.visible)continue
   const member=cast[i],{actor}=member,{spot,beam,label,sign}=set.marks3D[i]
   const featured=announcing&&data.introducing===i
   if(member.printed!==roster[i]||member.featured!==featured){
    card(sign,roster[i],i,featured)
    member.printed=roster[i];member.featured=featured
   }
   const waiting=announcing&&!featured
   label.material.opacity=waiting?.72:1
   // Keep the labels from stacking when walking past the stage side-on.
   label.visible=cam.position.z>74.5&&d<22&&angle<1.1
   if(label.visible){
    const width=(waiting&&!reduceMotion?2.14:2.32)*Math.max(.59,1-.55*angle)
    label.scale.set(width,.306*width,1)
   }
   const hit=reduceMotion?0:pulse(roster[i],beat)
   spot.scale.setScalar(announcing?(featured?2.68:2.05):2.31+.36*hit)
   spot.material.opacity=announcing?(featured?1.42:.28):.78+.21*hit
   beam.material.opacity=announcing?(featured?1.08:.13):.55+.37*hit
   if(phase==='dance'||(phase==='intro'&&beat> -2&&motion)){
    if(motion)practiceDance(actor,{...motion,rig:studyRig(actor)},beat)
    else performMove(actor,moveId,beat)
   }else{
    actor.animate(beat*pi/2,false,!reduceMotion)
    if(featured&&!reduceMotion)acknowledge(actor,data.introTime||0)
    if(!reduceMotion&&phase==='outro'){
     // A shared curtain-call bow.
     const bow=clamp((beat-beats)*.48)
     actor.body.rotation.x+=Math.sin(bow*pi)*.49
    }
   }
  }
  const sinceEnd=beat-beats
  const age=phase==='outro'?sinceEnd:beat
  fanfare(visible?age*60/data.bpm:-1)
 }
 function bodies(){
  if(!root.visible)return []
  const result=[mc]
  if(showing)for(let i=0;i<cast.length;i++)if(cast[i].actor.base.visible)result.push(marks[i])
  return result
 }
 function hitMC(ray){
  return !!(root.visible&&hype?.actor.base.visible&&ray.ray.intersectsBox(mcBounds))
 }
 return {frame,hitMC,bodies,mc,cheer}
}
})()
