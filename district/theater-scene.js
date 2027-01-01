// A two-draw retrofit for the vacant storefront across from Groove Café.
// Both signs are children of Blender lot 6 and inherit the block's camera cutaway.
;(()=>{
'use strict'
const amber='#ffb446',cream='#fff1ba',scarlet='#f54852',wine='#481228',brass='#c07238',black='#180f20'
function paint(T,w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=2
 return {pen:canvas.getContext('2d'),tex}
}
function band(a,x,y,w,h,...stops){
 const fill=a.createLinearGradient(0,y,0,y+h)
 stops.forEach((stop,i)=>fill.addColorStop(i/(stops.length-1),stop))
 a.fillStyle=fill;a.fillRect(x,y,w,h)
}
function line(a,hue,width,...pts){
 a.beginPath();a.moveTo(...pts[0])
 for(let i=1;i<pts.length;i++)a.lineTo(...pts[i])
 a.strokeStyle=hue;a.lineWidth=width;a.stroke()
}
function star(a,x,y,r,hue){
 a.save();a.translate(x,y);a.beginPath()
 for(let i=0;i<16;i++){
  const b=i*Math.PI/8,d=r*(i%2?.21:i%4?.57:1)
  a.lineTo(d*Math.cos(b),d*Math.sin(b))
 }
 a.closePath();a.fillStyle=hue;a.fill();a.restore()
}
function label(a,str,x,y,size,width,color){
 a.fillStyle=color;a.textBaseline='middle';a.textAlign='center'
 a.font='900 '+size+'px Arial, sans-serif'
 a.fillText(str,x,y,width)
}
function bulbs(a,x,y,n,dx,dy,r){
 a.save()
 for(let i=0;i<n;i++){
  const xx=x+dx*i,yy=y+dy*i
  a.fillStyle=i%3?'#fff5be':'#fff8ea'
  a.shadowColor='#ff8214';a.shadowBlur=r*2.9
  a.beginPath();a.arc(xx,yy,r,0,2*Math.PI);a.fill()
 }
 a.restore()
}
// Two original hand-drawn lobby cards. Keep them independent of the playlist.
function poster(a,x,cool){
 a.save();a.translate(x,490)
 const tint=cool?'#6afff2':'#ffd778'
 band(a,0,0,270,390,cool?'#19467d':'#951944',cool?'#42dfde':'#ff7859',cool?'#144f74':'#7b1649')
 a.save();a.translate(135,163)
 for(let i=0;i<20;i++){
  a.rotate(Math.PI/10);a.fillStyle='#fff3bf30'
  a.beginPath();a.moveTo(0,0);a.lineTo(-9,-149);a.lineTo(9,-149);a.fill()
 }
 a.restore();a.fillStyle=tint;a.beginPath();a.arc(135,161,88,0,Math.PI*2);a.fill()
 a.lineJoin='round';a.lineCap='round'
 const outline=cool?'#2d1b52':'#3c102c'
 // Torso, shoulders and a planted split stance.
 const limbs=cool?
  [[21,[124,197],[166,220],[210,262]],[21,[118,198],[83,236],[57,269]],
   [16,[156,136],[194,121],[225,127]],[16,[129,127],[97,90],[105,54]]]:
  [[23,[144,198],[105,211],[58,266]],[20,[157,200],[193,238],[201,275]],
   [16,[122,137],[70,122],[42,84]],[16,[142,131],[179,106],[213,65]]]
 for(const [w,...pts] of limbs)line(a,outline,w,...pts)
 a.fillStyle=outline
 a.beginPath();a.arc(cool?147:129,103,18,0,Math.PI*2);a.fill()
 line(a,outline,16,cool?[142,118]:[128,117],cool?[139,141]:[132,145])
 line(a,outline,43,cool?[145,142]:[130,148],cool?[120,188]:[153,193])
 for(const k of [0,1]){
  const [lx,ly]=limbs[k][3]
  line(a,outline,15,[lx,ly],[lx+(k===0?19:-16),ly+3])
 }
 a.strokeStyle=cream;a.lineWidth=4;a.strokeRect(8,8,254,374)
 band(a,10,297,250,83,black,'#260f2e')
 label(a,cool?'ON SCREEN':"CEECH’S PICKS",135,341,41,230,cream)
 for(const [u,v] of [[48,48],[231,39],[48,204],[218,178]])star(a,u,v,13,cream)
 a.restore()
}
function facadeAtlas(a){
 a.fillStyle='#fff';a.fillRect(0,0,1024,1024)
 // Theater title, echoed on the rear street.
 band(a,0,0,1024,194,'#200c24','#811637','#3f0f23','#1b0b17')
 for(const y of [6,187])line(a,amber,3,[0,y],[1024,y])
 a.save();a.shadowColor='#fb3b32';a.shadowBlur=17
 label(a,'DANCE THEATER',512,102,136,900,'#ff4a44')
 label(a,'DANCE THEATER',512,96,136,900,'#fff3c2')
 for(const x of [32,992])star(a,x,92,26,cream)
 a.restore()
 // Fluted fan above the neon lettering.
 a.save();a.translate(512,197)
 band(a,-512,0,1024,284,'#191224','#4a1432','#7a1b3e')
 for(let j=-14;j<=14;j++){
  const h=25+Math.abs(j)*13
  line(a,'#8e4127',9,[0,354],[j*37,h])
  line(a,amber,2,[0,354],[j*37,h])
 }
 for(let i=-4;i<=4;i++){
  const h=231-34*Math.abs(i)
  band(a,i*49-23,280-h,46,h,'#fca859','#8e3328','#d27434')
  band(a,i*49-19,285-h,38,h-5,'#321727','#79203a')
 }
 for(const x of [-322,322])star(a,x,189,24,cream)
 a.shadowBlur=16;a.shadowColor='#ff472c'
 star(a,0,164,108,'#ffac40');star(a,0,164,74,'#fffbd1')
 a.restore()
 poster(a,2,false);poster(a,276,true)
 // Glass entry with reflected lobby lights and a carpet receding to the screen.
 a.save();a.translate(553,490)
 band(a,0,0,255,390,'#140f24','#912c4d','#ffb248','#612334','#230e24')
 for(let j=0;j<6;j++){
  const dx=j*15,dy=j*17
  a.fillStyle=j%2?'#562238':'#300d11';a.fillRect(dx,dy,255-2*dx,390-dy*2.4)
  a.fillStyle='#ffe098';a.fillRect(dx,dy,255-2*dx,4)
 }
 line(a,'#a9123b',77,[127,305],[127,390])
 a.fillStyle='#fff3df0d';a.beginPath();a.moveTo(0,305);a.lineTo(255,24);a.lineTo(255,122);a.lineTo(0,390);a.fill()
 a.fillStyle='#180f20';a.fillRect(124,0,7,390)
 for(const x of [97,158])band(a,x,183,6,97,'#ef9742','#ffe08a','#b36223')
 a.restore()
 // Matching end accents and side trim. Reserve lower-right corner for flat colors.
 band(a,816,490,206,390,'#421131','#bf2843','#5e1334')
 for(let i=0;i<3;i++)for(const y of [541+i*24,825-i*24])
  line(a,amber,6,[833,y],[1004,y])
 star(a,919,684,76,amber);star(a,919,684,56,cream)
 band(a,0,888,962,116,'#94142f','#260f16','#ad1839')
 bulbs(a,19,946,29,24,0,10)
 band(a,708,888,254,128,wine,black)
 label(a,'ENTRANCE',835,927,47,235,cream)
 label(a,'MARKET ST',835,981,45,235,amber)
}
function marquee(a,{title,time,next,nextTime}){
 a.save();a.translate(28,0);a.scale(968/1024,1)
 band(a,-30,0,1084,232,'#dd8843','#fff1b8','#ffe097','#fff4bc','#df8637')
 line(a,'#995331',3,[12,116],[1012,116])
 for(let i=0;i<2;i++){
  const y=61+110*i
  a.fillStyle=i?'#2e1626':'#a91237';a.fillRect(12,y-38,151,76)
  label(a,i?'NEXT':'NOW',88,y+2,52,132,'#fff4cf')
  label(a,i?nextTime:time,301,y+2,59,247,'#652031')
  label(a,String(i?next:title).toUpperCase(),725,y+2,72,563,black)
 }
 a.restore()
}

window.GrooveTheaterScene=(T,parent)=>{
 const root=new T.Group()
 root.position.set(-8.5,0,32);root.rotation.y=Math.PI;parent.add(root)
 const atlas=paint(T,1024,1024),board=paint(T,1024,232)
 facadeAtlas(atlas.pen)
 const position=[],uv=[],color=[],index=[],tone=new T.Color()
 function face(vertices,hue,tex=[990,990,1,1]){
  const n=position.length/3,[x,y,w,h]=tex
  tone.set(hue)
  for(const [u,v] of [[0,1],[1,1],[1,0],[0,0]]){
   uv.push((x+u*w)/1024,1-(y+v*h)/1024)
   color.push(tone.r,tone.g,tone.b)
  }
  for(const p of vertices)position.push(...p)
  index.push(n,n+1,n+2,n,n+2,n+3)
 }
 function wall(x1,z1,x2,z2,y,h,hue,tex){
  face([[x1,y-h/2,z1],[x2,y-h/2,z2],[x2,y+h/2,z2],[x1,y+h/2,z1]],hue,tex)
 }
 function panel(x,y,z,w,h,hue,tex){wall(x-w/2,z,x+w/2,z,y,h,hue,tex)}
 function trim(x,y,z,w,h,d,hue){
  panel(x,y,z,w,h,hue)
  const l=x-w/2,r=x+w/2,top=y+h/2
  wall(l,z-d,l,z,y,h,wine)
  wall(r,z,r,z-d,y,h,wine)
  face([[l,top,z],[r,top,z],[r,top,z-d],[l,top,z-d]],brass)
 }
 const name=[2,1,1020,191],light=[4,897,702,101],fin=[818,493,202,384]
 // The second frontage faces South Avenue, so reverse its lettering
 // and direct dancers around the corner to the working entrance.
 panel(0,3.86,-6.765,-8.86,1.11,'#fff',name)
 panel(0,2.54,-6.364,-1.89,.91,'#fff',[710,890,250,122])
 for(const y of [3.28,4.45])panel(0,y,-6.77,8.86,.102,'#fff',light)
 // Full height, with the upper edge stepping up to a central illuminated crown.
 panel(0,6.6,.82,8.95,4.34,black)
 panel(0,7.39,.87,6.32,2.83,'#fff',[4,199,1016,278])
 for(const side of [-1,1]){
  for(let n=0;n<4;n++){
   const x=(4.26-.29*n)*side,h=7.31+.38*n
   trim(x,h*.5,.46+n*.025,.245,h,.36,n%2?wine:black)
   panel(x,h*.5,.48+n*.025,.044,h-.21,n%2?amber:scarlet)
   trim(x,(h+4.43)/2,.96+n*.017,.255,h-4.43,.38,black)
   panel(x,(h+4.43)/2,.97+n*.017,.045,h-4.52,n%2?amber:scarlet)
  }
  trim(side*2.41,1.73,.359,2.48,2.93,.26,black)
  const card=[side<0?4:278,492,266,386]
  panel(side*2.41,1.73,.385,2.04,2.87,'#fff',card)
  panel(side*2.58,1.73,-6.31,-1.85,2.62,'#fff',card)
  for(const dx of [-1.06,1.06])trim(side*2.41+dx,1.73,.408,.037,2.91,.09,amber)
  trim(side*1.044,1.58,.47,.184,3.15,.25,brass)
  panel(side*1.044,1.59,.48,.062,3.04,cream)
 }
 panel(0,1.58,.376,1.92,3,'#fff',[554,491,253,387])
 trim(0,5.79,1.15,6.54,1.47,.45,wine)
 panel(0,5.79,1.16,6.44,1.41,'#fff',name)
 function canopy(y,h,z,hue,front,edge){
  if(front!==false)panel(0,y,z,6.22,h,hue,front)
  for(const side of [-1,1]){
   wall(3.11*side,z,4.36*side,z-.47,y,h,hue,edge)
   wall(4.36*side,z-.47,4.36*side,.21,y,h,edge===fin?wine:hue)
  }
 }
 canopy(4.17,2.04,1.48,wine)
 for(const y of [3.329,3.402])canopy(y,.026,1.52,brass)
 for(const y of [3.24,5.12])canopy(y,.072,1.536,amber)
 for(const y of [3.58,4.97])canopy(y,.152,1.52,'#fff',light,light)
 canopy(4.275,1.23,1.50,'#fff',false,fin)
 // Canopy soffit, red runner and brass inlay, above the baked pavement.
 face([[-3.11,3.19,.2],[3.11,3.19,.2],[3.11,3.19,1.48],[-3.11,3.19,1.48]],black)
 for(const [w,y,hue] of [[1.21,.026,wine],[1.165,.028,amber],[1.129,.03,'#a42037']]){
  face([[-w,y,.49],[w,y,.49],[w,y,2.48],[-w,y,2.48]],hue)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(index)
 root.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas.tex,vertexColors:true,side:T.DoubleSide})))
 const program=new T.Mesh(new T.PlaneGeometry(6.22,1.23),new T.MeshBasicMaterial({map:board.tex}))
 program.position.set(0,4.275,1.515);root.add(program)
 let last
 function update({title,time,next,nextTime}){
  if(last&&last.title===title&&last.time===time&&last.next===next&&last.nextTime===nextTime)return
  last={title,time,next,nextTime}
  marquee(board.pen,last)
  board.tex.needsUpdate=true
 }
 update({title:'Dance Theater',time:'',next:'Showtimes',nextTime:''})
 return {update}
}
})()
