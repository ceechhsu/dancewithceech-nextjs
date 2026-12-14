import type { Move } from './motion'
// The six studio dancers. Art is drawn directly in a 400-unit square,
// centered horizontally. Joint coordinates and depth use the same scale.
export const avatars = [
  { id:'sol', name:'Sol', era:'70s', presentation:'male', accent:'#ffbd42' },
  { id:'cleo', name:'Cleo', era:'70s', presentation:'female', accent:'#52eedc' },
  { id:'dex', name:'Dex', era:'80s', presentation:'male', accent:'#46ddff' },
  { id:'roxy', name:'Roxy', era:'80s', presentation:'female', accent:'#ff629a' },
  { id:'jett', name:'Jett', era:'90s', presentation:'male', accent:'#ff713a' },
  { id:'sky', name:'Sky', era:'90s', presentation:'female', accent:'#bb91ff' },
] as const

type Ctx = CanvasRenderingContext2D
export type AvatarPose = readonly (readonly number[])[]
type Point = { x:number, y:number, z:number }
const ink='#211932', white='#fff6df', gold='#ffca47', pink='#ff4384', mint='#4bf0dc'
const colors = {
  // skin, shade, hair, highlight, top, top shade, pants, pants shade, trim
  sol:  ['#a85535','#71343a','#2e1e37','#51304b','#ffb225','#ec6133','#464387','#282852','#ffda60'],
  cleo: ['#cc7048','#9b4140','#481f39','#85344a','#18ccb9','#14758b','#fff0bf','#dc966a','#ff6650'],
  dex:  ['#8e4738','#602935','#201a35','#43335b','#2ad6e5','#2865ba','#303668','#201d40',pink],
  roxy: ['#ffb57b','#e17760','#af2356','#fa4465','#ff4f99','#a72877','#503987','#2a235b',mint],
  jett: ['#dfa064','#b15b46','#322241','#674065','#fc632f','#b43238','#67779e','#38476c','#ffe480'],
  sky:  ['#ed9467','#bd5152','#271b3e','#503467','#bc82ff','#6538a7','#60c5eb','#3460a0','#ffed65'],
}
const neutral = [
  [197,62],[241,107],[161,110],[268,151],[126,155],[252,189],[146,191],
  [222,203],[177,203],[235,271],[162,277],[244,341],[143,342],
  [241,351],[146,352],[269,357],[118,358],
].map(([x,y])=>[x/400,y/400,0])

export function drawPortrait(c:Ctx,id:string,width:number,height:number) {
  c.save()
  c.beginPath()
  c.rect(0,0,width,height)
  c.clip()
  const size = Math.min(width,height)*3.03
  c.translate((width-size)/2, height/2-size*.173)
  drawAvatar(c,id,null,size,size)
  c.restore()
}

export function drawAvatar(c:Ctx, avatarId:string, pose:AvatarPose|null|undefined, width:number,height:number, move?:Move, beat?:number) {
  const locking=move==='twirl-and-lock'||move==='leo-walk'||move==='skeeter-to-scooby'
  const id = (avatars.find(a=>a.id===avatarId) ?? avatars[0]).id
  const [skin,shade,hair,shine,top,hem,pants,fold,trim] = colors[id]
  const sol=id==='sol', cleo=id==='cleo', dex=id==='dex', roxy=id==='roxy', jett=id==='jett', sky=id==='sky'
  const disco=sol||cleo, femme=cleo||roxy||sky
  const p = (pose?.length===17 ? pose : neutral).map(([x,y,z])=>({x:x*400,y:y*400,z:(z||0)*400}))
  const mid=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2})
  const clamp=(n:number,r:number)=>Math.max(-r,Math.min(r,n))
  const neck=mid(p[1],p[2]), hip=mid(p[7],p[8]), head=p[0]
  const lean=Math.atan2(neck.x-hip.x,hip.y-neck.y)
  const turn=clamp((head.x-neck.x-42*Math.sin(lean))/22,1)
  c.save()
  c.translate(width/2-height/2,0)
  c.scale(height/400,height/400)
  c.lineCap='round'
  c.lineJoin='round'
  function paint(fill:string,w=0,edge=ink) {
    if(w) {
      c.strokeStyle=edge
      c.lineWidth=w*2
      c.stroke()
    }
    if(fill) {
      c.fillStyle=fill
      c.fill()
    }
  }
  function path(d:string,fill:string,w=0,edge=ink) {
    const s=new Path2D(d)
    if(w) { c.strokeStyle=edge; c.lineWidth=w*2; c.stroke(s) }
    if(fill) { c.fillStyle=fill; c.fill(s) }
  }
  function oval(x:number,y:number,rx:number,ry:number,color:string,w=0,edge=ink) {
    c.beginPath()
    c.ellipse(x,y,rx,ry,0,0,2*Math.PI)
    paint(color,w,edge)
  }
  function star(x:number,y:number,s:number,color:string) {
    c.save()
    c.translate(x,y)
    c.scale(s,s)
    path('M0 -1 Q.12 -.13 .8 0 Q.12 .13 0 1 Q-.12 .13 -.8 0 Q-.12 -.13 0 -1',color)
    c.restore()
  }
  // Limb coordinates run down the positive y axis. Join the two pieces
  // before putting sleeve stripes, cuffs and shoes on top.
  function bone(a:Point,b:Point,draw:(length:number)=>void) {
    c.save()
    c.translate(a.x,a.y)
    c.rotate(Math.atan2(a.x-b.x,b.y-a.y))
    draw(Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)))
    c.restore()
  }
  function tube(r:number,t:number,h:number,color:string,outline=0) {
    c.beginPath()
    c.arc(0,0,r,Math.PI,Math.PI*2)
    c.arc(0,h,t,0,Math.PI)
    c.closePath()
    paint(color,outline)
  }
  function foot(i:number) {
    const a=p[i+11], heel=p[i+13], toe=p[i+15]
    // At the top of a kick the shoe comes toward the camera. Use the
    // measured depth and lift together so planted shoes stay grounded.
    const lift=Math.min(1,Math.max(0,(p[12-i].y-a.y-4)/24))
    const toward=locking ? Math.min(1,Math.max(0,(-a.z-50)/65))*lift : 0
    const side = Math.abs(toe.x-heel.x)>4 ? Math.sign(toe.x-heel.x) : i?-1:1
    c.save()
    // Most of the apparent toe drop on a planted foot comes from the
    // downward camera angle. Compensate before tilting the sneaker.
    const drop=toe.y-heel.y-Math.max(0,heel.z-toe.z)*.43
    const angle=clamp((drop-clamp(drop,4))/31,.85)
    const reach=Math.min(1,Math.abs(toe.x-heel.x)/24)
    c.translate(a.x,a.y+3)
    c.scale(side*(1+.23*toward),1+.13*toward)
    c.rotate(angle-.38*toward)
    c.translate(-9*(1-reach),0)
    c.scale(.83+.22*reach,1)
    path('M-13 -11 L10 -11 L17 1 Q21 4 30 5 Q39 6 38 18 Q23 23 -14 19 Q-17 8 -13 -11',disco?trim:white,2.8)
    path('M-14 11 Q10 15 38 12 L38 18 Q19 22 -14 19Z',disco?ink:hem,1.2)
    if (toward>.05) {
      c.save()
      c.globalAlpha=toward
      c.translate(0,17)
      c.scale(1,toward)
      path('M-13 0 Q8 4 37 -2 Q38 9 27 10 L-6 9 Q-13 8 -13 0Z',ink,1)
      path('M-5 4 L0 5 M6 5 L10 5 M16 5 L20 5 M26 4 L30 3','',1.2,trim)
      c.restore()
    }
    path('M-12 -8 L7 -8 L14 0 L3 12 L-13 10 Z',disco?white:top)
    path('M-6 2 L2 8 L12 -2 M12 4 L17 1 M17 7 L22 4','',1.5,disco?hem:ink)
    path('M24 7 Q34 7 34 10 L22 10Z',white)
    c.restore()
  }
  function leg(i:number) {
    const a=p[7+i], b=p[9+i], d=p[11+i], side=i?-1:1
    const r=roxy?17:disco?20:24, t=roxy?13:disco?16:21
    const flare=disco?30:roxy?16:dex?14:20
    if(disco) foot(i)
    for(const w of [2.7,0]) {
      bone(a,b,h=>tube(r,t,h,pants,w))
      bone(b,d,h=>{
        c.beginPath()
        c.arc(0,0,t,Math.PI,2*Math.PI)
        c.quadraticCurveTo(t-2,h*.46,flare,h+4)
        c.quadraticCurveTo(0,h+10,-flare,h+4)
        c.quadraticCurveTo(-t+2,h*.46,-t,0)
        c.closePath()
        paint(pants,w)
      })
    }
    bone(a,b,h=>{
      c.scale(side,h/80)
      path(`M${-r} 0 L${-t} 80 L-4 70 L-10 44 L3 28 L-8 33 L-4 0Z`,fold)
      if(jett||sky) {
        path('M1 29 L21 26 L21 52 L8 58 L1 55Z',fold,1.5)
        path('M1 29 L21 26 L21 35 L9 40 L1 37 Z',pants,1)
        oval(12,34,2,2,trim)
      }
      if(dex||sol) path('M13 5 L12 80','',3,trim)
      if(roxy) path('M-9 35 L14 23 L14 34 L-8 45Z',top)
    })
    bone(b,d,h=>{
      c.scale(side,h/80)
      path(`M${-t} 0 L7 -5 L-5 5 L0 9 L-6 18 L-3 80 L${-flare+1} 83 Q${-t+3} 36 ${-t} 0Z`,fold)
      if(disco) {
        path('M-27 75 Q0 81 27 75 L29 84 Q0 89 -29 84Z',trim)
        path('M-25 68 Q0 74 25 68','',1.7,sol?top:hem)
        star(10,54,9,sol?white:top)
      } else if(roxy) {
        path('M-17 24 Q0 28 17 24 L16 39 L19 44 L15 53 L18 61 L14 79 L-14 79 L-18 62 L-15 55 L-19 49 L-15 39Z',trim,2)
        path('M-15 39 L12 39 L-11 44 M-14 57 L10 55 L-11 62 M-13 69 L10 68 L-11 74',hem)
        path('M-16 30 L16 30','',2,white)
      } else {
        if(dex) path('M12 0 L10 47','',3,trim)
        path(`M-16 42 L${flare} 54 L${flare-1} 70 L-3 57 L8 57Z`,dex?top:fold)
        path('M-12 65 L7 73 L-6 75Z',fold)
      }
    })
    if(!disco) foot(i)
  }
  function upper(i:number) {
    const a=p[1+i], b=p[3+i], side=i?-1:1
    const r=dex?19:sol||roxy||sky?15:11,t=dex?15:sol?11:9
    bone(a,b,h=>{
      tube(r,t,h,cleo||jett?skin:top,2.7)
      c.scale(side,h/60)
      if(sky||roxy) {
        path('M-12 24 L12 24 L9 61 L-9 61Z',skin)
        path('M-13 24 L13 24','',2.3,hem)
      }
      path(`M${-r} 0 L${-t} 60 L-2 60 L-5 37 L1 34 L-6 34 L-3 4Z`,sol||dex?hem:shade)
      if(dex) path('M-15 18 L17 34 L16 45 L-14 30Z',trim)
      if(sky) path('M-14 9 L14 9 M-13 17 L13 17','',2,white)
      if(sol) path('M-11 45 L12 41','',2.5,white)
      if(jett) path('M-10 11 L10 9 L10 21 L-10 23Z',ink)
    })
  }
  // Relaxed palms follow the forearm as the opposite knee lifts.
  function leoHand(i:number) {
    c.save()
    const sweep = Math.min(1,Math.abs(p[5+i].x-p[3+i].x)/46)
    c.rotate(.12-.23*sweep)
    path('M-8 -6 L7 -6 Q8 0 11 2 Q16 5 15 11 Q14 13 10 10 L8 8 L7 17 Q5 22 0 22 Q-7 21 -9 14 Q-11 5 -8 -6Z',skin,2.1)
    path('M-9 6 Q-5 15 7 14 Q6 22 -1 21 Q-8 20 -9 6Z',shade)
    path('M-4 14 L-3 19 M1 15 L2 19','',1,shade)
    c.restore()
  }
  // Hands are drawn in forearm space. Each eight-count changes the lead
  // wrist. The forward point is foreshortened, the sideways pace a fist.
  function hand(i:number) {
    if (move==='leo-walk') return leoHand(i)
    const t=beat===undefined?0:beat%8
    const lead=beat!==undefined && (beat<8?0:1)===i
    const five=beat!==undefined && t>=2.56 && t<3.49
    const point=beat!==undefined && !lead && t>=.89 && t<1.48
    // Wrist roll accents follow the take, including the pickup into count 9.
    const offset=beat===undefined ? Infinity :
      t>5.42 && t<6.6 ? t-6 :
      !lead && t>=7.56 && beat<8 ? t-8 :
      lead ? (t<2 ? t : t-4) : t-2
    c.save()
    if (five) {
      // Open palms at the low five, with the trailing palm turned up.
      c.rotate(lead?-.2:.58)
      path('M-7 -5 L7 -5 Q11 1 12 6 L16 12 Q17 17 12 15 L9 12 L10 23 Q9 27 6 24 L4 16 L4 27 Q2 31 -1 27 L-2 17 L-5 26 Q-9 28 -9 23 L-8 15 L-12 21 Q-16 22 -15 17 L-10 5Z',skin,1.9)
      path('M-9 11 Q-2 16 6 10 Q-1 6 -9 8Z',shade)
    } else {
      if (point) {
        const reach=Math.min(1,(t-.89)*12,(1.48-t)*12)
        c.scale(1+.32*reach,1+.14*reach)
      } else if (Math.abs(offset)<.46) {
        const angle=(offset+.46)*Math.PI/.92
        c.rotate(.89*Math.sin(2*angle)*Math.sin(angle))
        c.scale(.99-.33*Math.sin(2*angle)**2,1+.12*Math.sin(angle))
      }
      path('M-8 -4 Q-14 3 -10 11 Q-10 17 -4 17 C0 21 10 19 11 11 L10 4 Q8 -4 6 -5Z',skin,2.3)
      path('M-10 9 Q-2 16 10 10 Q8 20 -4 17 Q-10 17 -10 9',shade)
      path('M-8 1 Q-14 8 -6 10 L0 6','',1.3,shade)
      if (point) {
        path('M-1 15 L-1 11 M4 15 L4 11','',1,shade)
        oval(-5,13,5.4,5.9,skin,1.8)
        path('M-7 13 Q-6 15 -3 14','',.85,shade)
      }
    }
    c.restore()
  }
  function lower(i:number) {
    const b=p[3+i],d=p[5+i],side=i?-1:1
    bone(b,d,h=>{
      const r=dex?15:sol?11:9
      tube(r,dex?12:8,h,dex||sol?top:skin,2.4)
      c.scale(side,1)
      path(`M${-r} 0 L-8 ${h} L-1 ${h} L-5 6 L2 -3Z`,dex||sol?hem:shade)
      c.translate(0,h)
      hand(i)
      path('M-10 -16 L10 -16 L10 -5 L-10 -5Z',sol?white:cleo?gold:dex?ink:trim,2)
      path('M-7 -13 L3 -13','',1.4,white)
    })
  }
  function body() {
    bone(neck,hip,h=>{
      const wide=Math.hypot(p[1].x-p[2].x,p[1].y-p[2].y)
      c.scale(Math.min(1.14,Math.max(.75,(wide+10)/90)),h/96)
      path('M-36 72 Q-45 87 -38 106 L-15 112 L0 108 L15 112 L38 106 Q45 87 36 72Z',pants)
      if(sky||roxy||cleo) {
        path('M-39 -2 L-27 78 Q0 87 27 78 L39 -2Z',skin,2)
        path('M-27 44 L30 45 L25 59 L-12 63 L-20 78 L-27 78Z',shade)
      }
      const shirt=cleo?'M-17 -10 L-35 13 Q-41 35 -27 52 Q0 63 27 52 Q41 35 35 13 L17 -10Z':
        roxy?'M-44 0 Q-15 12 41 -7 L47 17 L32 53 L-32 65 L-48 15Z':
        sky?'M-42 -2 L-17 -9 L17 -9 L42 -2 L31 62 L-33 62Z':
        jett?'M-37 -5 L-15 -10 L15 -10 L37 -5 Q29 27 44 32 L48 109 Q-2 118 -48 109 L-44 32 Q-29 27 -37 -5Z':
        'M-42 0 L-15 -11 L15 -11 L42 0 L42 29 L36 76 L39 91 Q0 98 -39 91 L-36 76 L-42 29Z'
      path(shirt,top,2.6)
      if(sol) {
        path('M-40 8 L-37 76 L-18 28 L-26 57 L-11 54 L-30 69 L-13 75 L-37 81 L-38 90 L0 90 L0 31 L-15 9Z',hem)
        path('M-15 -9 L0 35 L16 -9Z',skin,1.5)
        path('M-15 -11 L-36 -1 L-26 29 L-10 14 L0 35Z M16 -11 L36 -1 L26 29 L10 14 L0 35Z',white,2)
        path('M-39 76 L39 76 L39 91 L-39 91Z',ink)
        path('M-10 77 L10 77 L10 90 L-10 90Z',gold)
        star(0,83,6,ink)
        for(const y of [41,54,67]) oval(1,y,2.5,2.5,white)
      } else if(cleo) {
        path('M-16 -9 L0 20 L16 -9 M-34 28 Q-19 50 27 41 L26 51 Q0 62 -27 51Z',hem)
        path('M-30 70 Q0 75 30 70 L37 85 Q0 92 -37 85Z',white,2)
        oval(0,79,11,10,gold,2)
        star(0,79,9,top)
        star(0,32,17,white)
        star(15,22,7,gold)
      } else if(dex) {
        path('M-41 16 L0 36 L41 16 L40 33 L0 55 L-40 33Z',trim)
        path('M-39 35 L0 56 L39 35 L37 75 L-37 75Z',hem)
        path('M-38 51 L0 73 L38 51','',3,white)
        path('M-38 76 L38 76 L38 91 L-38 91Z',ink)
        path('M-24 -13 L0 -7 L24 -13 L21 4 L0 18 L-21 4Z',hem,2)
        path('M0 5 L0 79','',1.6,white)
      } else if(roxy) {
        path('M-44 0 Q-15 12 41 -7','',3,trim)
        path('M-44 20 L-13 44 L-22 47 L26 42 L-32 63Z',hem)
        path('M-2 13 L16 12 L3 27 L15 24 L-12 52 L-5 33 L-16 36Z',gold,1.7)
        path('M-33 76 L33 76 L36 86 L-36 86Z',trim,2)
      } else if(jett) {
        path('M-36 -4 Q-42 28 -31 35 L-34 99 M36 -4 Q42 28 31 35 L34 99 M-46 100 Q0 107 46 100','',3.5,ink)
        path('M-30 0 Q0 39 30 0 M-46 106 Q0 113 46 106','',2,trim)
        path('M-24 38 L-18 33 L-7 33 L-3 37 L-3 70 L-8 75 L-19 75 L-24 70Z M2 37 L7 33 L18 33 L24 38 L24 70 L19 75 L3 75 L3 67 L15 67 L15 59 L7 59 L2 54Z',white,2)
        path('M-15 42 H-12 V66 H-15Z M11 42 H15 V51 H11Z',ink)
        path('M-32 83 L28 84 L-28 93Z',hem)
      } else {
        path('M-29 -4 L-20 38 L21 38 L31 78 L39 92 L-39 92 L-34 71 L-29 37 L-42 1Z',pants,2)
        path('M-18 47 L17 47 L16 69 L0 76 L-17 69Z',fold,1.4)
        star(0,60,12,trim)
        oval(-24,38,4,4,gold,1.5)
        path('M26 55 L37 89 L47 72','',4,pants)
      }
    })
    bone(head,neck,h=>tube(10,10,h-4,shade,1.8))
  }
  function face() {
    c.save()
    c.translate(head.x,head.y+5)
    c.rotate(clamp(lean*.6+(p[1].y-p[2].y)*.003,.28))
    if(femme) c.scale(.98,.98)
    if(sol||cleo) {
      // Scalloped curls, with a second pass to fuse the outline.
      for(const w of [2.8,0]) {
        oval(0,-6,40,36,hair,w)
        for(let j=0;j<13;j++) {
          const a=(j-6)*.418, x=Math.sin(a)*34,y=-Math.cos(a)*29-7
          oval(x,y,12+j%3,12+j%4,hair,w)
          if(cleo && Math.abs(j-6)>3) oval(x*1.12,y+19,14,16,hair,w)
        }
      }
      path('M-39 -20 Q-42 -33 -29 -30 Q-28 -44 -17 -38 Q-12 -48 0 -43 Q10 -47 18 -37 Q-1 -39 -5 -33 Q-20 -35 -22 -27 Q-32 -30 -39 -20',shine)
    } else if(roxy) {
      path('M12 -27 C14 -63 65 -56 56 -20 Q52 -4 66 -1 Q52 14 36 4 Q43 14 54 13 Q25 24 26 -6Z',hair,3)
      path('M20 -33 Q52 -64 51 -21 Q49 -9 58 -2 Q42 -3 42 -21 Q40 -40 20 -33',shine)
      oval(23,-29,11,12,trim,2)
    } else if(sky) {
      for(const s of [-1,1]) {
        oval(s*29,-28,18,18,hair,2.8)
        oval(s*32,-34,10,8,shine)
        path(`M${s*15} -37 L${s*36} -15`,'',4,trim)
      }
    }
    if(!disco) oval(0,-6,32,33,hair,2.7)
    for(const s of [-1,1]) {
      oval(s*27,6,7,9,skin,2.3)
      oval(s*28,7,3,4,shade)
      if(cleo||sky) oval(s*30,16,5,8,'',2.2,gold)
      if(roxy) path(`M${s*30} 10 l6 7 -6 8 -6 -8Z`,gold,1.3)
      if(dex||jett) oval(s*29,12,2.5,2.5,white)
    }
    path('M-27 -12 Q-25 -25 0 -25 Q28 -24 27 -8 L25 10 Q23 22 8 28 Q0 31 -9 28 Q-25 21 -26 9Z',skin,2.3)
    path('M-27 -9 Q-24 -24 1 -25 L24 -18 L26 -7 Q7 -19 -16 -10 Q-22 8 -10 21 Q2 30 17 21 Q-1 38 -21 19 Q-27 12 -27 -9',shade)
    c.save()
    c.translate(turn*6,1)
    if(sol) {
      path('M-27 -5 Q-12 -9 0 -4 Q15 -9 27 -5 L24 4 Q21 13 9 10 Q4 9 2 0 H-2 Q-5 12 -14 11 Q-26 11 -27 -5Z',ink,2,gold)
      path('M-21 -4 L-14 -4 L-22 4Z M7 -3 L17 -5 L8 6Z',shine)
      star(17,-3,7,white)
    } else {
      for(const s of [-1,1]) {
        c.save()
        c.scale(s,1)
        path(roxy||jett?'M6 -10 Q16 -17 20 -9 Q15 -12 6 -7Z':femme?'M5 -7 Q11 -15 21 -10 Q16 -11 6 -5Z':'M4 -9 L16 -13 L21 -10 L6 -5Z',ink)
        if(dex&&s===1) path('M13 -12 L16 -8','',1,skin)
        path('M6 4 Q11 -6 20 0 Q21 9 9 7Z',white)
        oval(12,2,4.8,6.3,ink)
        oval(11,0,1.7,1.7,'white')
        path(femme?'M5 2 Q9 -5 17 -3 L23 -5 L19 1 Q12 -3 5 2':'M5 2 Q9 -5 19 -2 L21 1 Q13 -3 5 2',ink,1)
        if(femme) oval(18,10,4,2,shade)
        c.restore()
      }
    }
    path('M0 4 L-3 9 L2 9','',1.1,shade)
    path(sol||dex||roxy?'M-11 14 Q1 16 11 12 Q6 25 -5 20Z':'M-9 14 Q0 17 10 12 Q4 23 -6 18Z',ink,1.2)
    path('M-8 15 Q0 17 9 13 Q3 19 -6 17Z',white)
    if(sky||jett) {
      for(const x of [-20,-15,15,20]) oval(x,11,1,1,shade)
    }
    c.restore()
    if(sol) {
      path('M-30 -5 Q-35 -28 -15 -28 L20 -27 L30 -11 L25 -1 L20 -15 Q14 -13 9 -18 Q0 -13 -5 -18 Q-14 -12 -19 -16 L-25 -3Z',hair)
      path('M-10 26 Q0 32 10 26 L6 32 L-4 33Z',ink)
    } else if(cleo) {
      path('M-30 7 Q-38 -32 6 -31 L29 -21 L29 4 Q19 -4 14 -24 Q-2 -7 -19 -9 L-15 -15 Q-24 -11 -30 7',hair)
      path('M-24 -15 Q-9 -18 6 -30 Q-2 -18 -24 -15',shine)
      for(let k=0;k<6;k++) oval(27+8*Math.sin(k*1.047),-19+8*Math.cos(k*1.047),5,5,white)
      oval(27,-19,6,6,gold)
    } else if(dex) {
      path('M-31 -3 L-35 -36 Q-36 -46 -26 -46 L25 -46 Q35 -46 34 -36 L30 -3 L23 -6 L20 -21 L-21 -21 L-24 -6Z',hair,2.4)
      path('M-31 -28 L-32 -39 Q-32 -44 -25 -43 L24 -43 L-22 -37Z',shine)
      path('M24 -14 L31 -18 M24 -9 L30 -12','',1.3,skin)
    } else if(roxy) {
      path('M-30 -2 Q-42 -35 -10 -43 Q1 -46 9 -39 L17 -44 Q38 -36 31 0 L18 -17Z',hair,2.3)
      path('M-31 -22 Q-4 -29 31 -22 L31 -11 Q0 -19 -31 -11Z',trim,1.8)
      path('M14 -32 Q7 -6 -20 -8 L-8 -18 Q-23 -11 -35 -17 Q-10 -26 -9 -39Z',hair)
      path('M-23 -19 L-7 -36 L6 -35 Q-4 -24 -23 -19',shine)
    } else if(jett) {
      path('M-31 -13 L-51 -19 Q-58 -28 -27 -28Z',hem,2.8)
      path('M-33 -13 Q-32 -44 1 -45 Q33 -44 34 -11 L26 -9 Q0 -17 -33 -8Z',top,2.8)
      path('M-33 -20 Q-26 -42 2 -43 Q-12 -39 -14 -22Z',hem)
      path('M-32 -17 Q0 -24 32 -17','',1.6,ink)
      path('M-8 -15 Q-4 -33 12 -27 Q19 -23 19 -15Z',ink)
      path('M-8 -14 L18 -14','',2.6,trim)
      oval(2,-45,5,3,hem,1)
    } else {
      path('M-31 8 Q-42 -34 0 -38 Q35 -36 30 6 Q21 -9 4 -18 L14 -11 Q-4 -12 -8 -21 Q-13 -13 -25 -9Z',hair)
      path('M-23 -17 Q-20 -29 -5 -31 L-10 -25 L0 -29 Q-7 -20 -23 -17',shine)
      path('M17 -13 L23 -21 M22 -10 L28 -18','',1.8,trim)
      path('M-26 -9 Q-33 8 -22 23 Q-26 9 -19 -13',hair)
    }
    c.restore()
  }
  const front=p[9].z+p[11].z < p[10].z+p[12].z ? 0:1
  leg(1-front)
  leg(front)
  const far=p[3].z+p[5].z > p[4].z+p[6].z ? 0:1
  const arms=[far,1-far]
  for(const i of arms) {
    upper(i)
    if(p[i+5].z>neck.z+10) lower(i)
  }
  body()
  face()
  for(const i of arms) if(p[i+5].z<=neck.z+10) lower(i)
  c.restore()
}
