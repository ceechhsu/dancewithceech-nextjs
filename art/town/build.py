"""Groove District • Midnight Market. Use Blender 4.5 bpy for the mesh.

For the private preview, run streets.py --wide with Pillow and NumPy first,
then build.py --wide with bpy. Both write to district/ directly. The wide
export shares facades.webp and leaves the original Blender scene intact.
"""
import bpy, math, struct, os, gzip, random, sys
from pathlib import Path
from math import sin,cos,pi,sqrt
from plan import *
wide='--wide' in sys.argv
art=Path(__file__).resolve().parent
district=art.parents[1]/'district'
b=bpy
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
random.seed(412)
R=random.random
choice=random.choice
b.context.preferences.filepaths.save_version=0
def mat(name):
 m=b.data.materials.new(name);m.use_nodes=True
 tree=m.node_tree;nodes=tree.nodes;nodes.clear()
 location=(district/'streets-wide.webp') if wide and name=='streets' else art/(name+'.webp')
 tex=nodes.new('ShaderNodeTexImage');tex.image=b.data.images.load(str(location));tex.image.pack()
 dye=nodes.new('ShaderNodeVertexColor');dye.layer_name='Baked'
 mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
 out=nodes.new('ShaderNodeOutputMaterial')
 light=nodes.new('ShaderNodeEmission')
 for u,v in [(tex.outputs[0],mix.inputs[1]),(dye.outputs[0],mix.inputs[2]),(mix.outputs[0],light.inputs[0]),(light.outputs[0],out.inputs['Surface'])]:tree.links.new(u,v)
 return m
mats=[mat('facades'),mat('streets')]
def start(name,kind=0,num=0,material=0):
 global verts,polys,loop_uv,colors,meta
 verts=[];polys=[];loop_uv=[];colors=[];meta=(name,kind,num,material)
 origin(0,0)
def origin(x,z,a=0):
 global ox,oz,cs,sn
 ox,oz,cs,sn=x,z,cos(a),sin(a)
def loc(x,y,z):return (ox+x*cs+z*sn,-oz+x*sn-z*cs,y)
def color(c,f=1):
 if type(c)==str:c=tuple(bytes.fromhex(c))
 return tuple(max(0,min(255,round(v*f))) for v in c)
def tint(c,l,f):return tuple(round(x*(1-f)+y*f) for x,y in zip(color(c),color(l)))
white='ffffff';steel='1c2436';black='0f1420';brass='996341';gold='ffce85';blue='475575'
def face(coords,c,tex=60,uv=None,top=None):
 if not uv:
  if tex==60:uv=[(.942,.115)]*len(coords)
  else:
   x,y,w,h=area(tex)
   u,v=(x+4)/2048,1-(y+h-4)/2048;U,V=(x+w-4)/2048,1-(y+4)/2048
   uv=[(u,v),(U,v),(U,V),(u,V)]
 cols=[color(c)]*len(coords)
 if top:cols[2:]=[color(top)]*(len(coords)-2)
 i=len(verts)
 verts.extend(loc(*p) for p in coords);polys.append(tuple(range(i,i+len(coords))))
 loop_uv.extend(uv);colors.extend(cols)
def panel(x,y,z,w,h,t=60,c=white,top=None):
 l,r=x-w/2,x+w/2;d,u=y-h/2,y+h/2
 face([(l,d,z),(r,d,z),(r,u,z),(l,u,z)],c,t,top=top)
def box(x,y,z,w,h,d,c,lit=False,front=60):
 l,r=x-w/2,x+w/2;D,U=y-h/2,y+h/2;f,t=z+d/2,z-d/2
 def shade(k):return color(c,1 if lit else k)
 panel(x,y,f,w,h,front,shade(.86),shade(1.01))
 face([(r,D,t),(l,D,t),(l,U,t),(r,U,t)],shade(.7))
 face([(l,D,t),(l,D,f),(l,U,f),(l,U,t)],shade(.63))
 face([(r,D,f),(r,D,t),(r,U,t),(r,U,f)],shade(.79))
 face([(l,U,f),(r,U,f),(r,U,t),(l,U,t)],shade(1.27))
 if D>.03:face([(l,D,t),(r,D,t),(r,D,f),(l,D,f)],shade(.51))
def pole(x,y,z,r,h,c,n=8,r2=None):
 if r2==None:r2=r
 cap=[]
 for j in range(n):
  a,b=j*2*pi/n,(j+1)*2*pi/n
  p=lambda a,r,h:(x+r*sin(a),h,z+r*cos(a))
  q=[p(a,r,y),p(b,r,y),p(b,r2,y+h),p(a,r2,y+h)]
  if r2==0:q.pop()
  face(q,color(c,.73+.24*cos(a-.6)))
  cap.append(p(a,r2,y+h))
 if r2:face(cap,color(c,1.21))
def disc(x,y,z,r,c,n=16):
 face([(x+r*cos(j*2*pi/n),y+r*sin(j*2*pi/n),z) for j in range(n)],c)
def blade(x,y,hue,vinyl):
 # Projecting enamel border, record grooves, label, spindle.
 for height in [-.41,.41]:box(x,y+height,.64,.063,.069,1.27,black)
 disc(x,y,1.26,.626,black,28)
 disc(x,y,1.275,.593,hue,28)
 disc(x,y,1.286,.54,steel,28)
 if vinyl:
  for j,h in enumerate([.16,.24,.41,.31,.09]):
   box(x+(j-2)*.127,y,1.297,.076,h*2,.03,hue,True)
 else:
  for rad,c in [(.41,'615776'),(.392,black),(.329,'675771'),(.31,black),(.235,hue),(.056,black)]:disc(x,y,1.367-.1*rad,rad,c,24)
def lamp(x,z,c):
 pole(x,0,z,.112,.4,steel)
 pole(x,.36,z,.078,3.75,blue,7,.049)
 box(x,4.07,z+.28,.14,.11,.83,black)
 box(x,4,z+.49,.155,.05,.42,c,True)
 pole(x,3.3,z,.082,.14,brass)
def planter(x,z):
 box(x,.27,z,1.17,.54,.62,steel)
 box(x,.54,z,1.21,.08,.65,blue)
 for j in range(19):
  X=x+R()-.5;Z=z+R()*.4-.2
  head=(X+.48*(R()-.5),.64+R()*.48,Z+R()*.28-.14)
  face([(X-.08,.56,Z),(X+.09,.56,Z),head],choice(['185349','2b9576','0b4238']),top='8cbd66')
def finish():
 label,kind,num,material=meta
 g=b.data.meshes.new(label);g.from_pydata(verts,[],polys);g.update()
 assert len(g.loops)==len(loop_uv)
 g.uv_layers.new(name='District').data.foreach_set('uv',[f for a in loop_uv for f in a])
 attr=g.color_attributes.new(name='Baked',type='BYTE_COLOR',domain='CORNER')
 attr.data.foreach_set('color_srgb',[f/255 for a in colors for f in (*a,255)])
 o=b.data.objects.new(label,g);scene.collection.objects.link(o);g.materials.append(mats[material])
 o['zone']=kind;o['slot']=num;o['texture']=material
def window(x,y,w,h,style):
 box(x,y,.064,w+.18,h+.24,.17,black)
 panel(x,y,.155,w,h,style)
 box(x,y-h/2-.11,.17,w+.37,.12,.33,'716678')
 box(x,y+h/2+.12,.124,w+.33,.105,.2,'80646a')
def facade(width,height,style,hue,sign,display,shop=False):
 # Lamplit loft floors, framed transoms and alternating masonry.
 accent=color(hue)
 bays=3 if width>=8 else 2
 for i in range(bays):
  for j in range(2):
   h=height/2
   panel(width*((i+.5)/bays-.5),h*(j+.5),.008,width/bays+.004,h,21+style%4,'8d89aa' if j else '65546a','d3c1db' if j else '908194')
 for i in range(bays+1):
  x=width*(i/bays-.5)
  if 0<i<bays:box(x,(height+4.22)/2,.085,.165,height-4.22,.16,'594357')
 for floor in range(int((height-4.45)/2.32)):
  y=5.61+2.32*floor
  for i in range(bays):
   xx=width*((i+.5)/bays-.5)
   if style%2:
    window(xx,y,width/bays-.56,1.63,choice([25,26,28,27]))
    box(xx,y,.22,.068,1.66,.12,steel)
   else:
    for side in [-1,1]:window(xx+side*.595,y,.93,1.61,choice([25,25,26,28,28]))
  if style%3==0 or floor==1:
   box(0,y-.94,.38,width-.18,.105,.74,'37445a')
   box(0,y-.27,.7,width-.16,.05,.06,steel)
   for j in range(27):box(width*(j/28-.46),y-.61,.705,.028,.65,.028,black)
  elif style%3==1:
   # External iron escape, catwalk and diagonal stair stringers.
   for side in [-1,1]:
    box(side*1.39,y-.975,.39,2.76,.085,.73,steel)
    box(side*1.39,y-.285,.705,2.76,.054,.048,steel)
    for j in range(9):box(side*(.09+j*.322),y-.628,.707,.028,.7,.03,steel)
   if floor:
    for j in range(13):
     box(-1.45+.23*j,y-3.24+.18*j,.62,.25,.074,.51,'4b5265')
     box(-1.45+.23*j,y-2.94+.18*j,.85,.04,.78,.049,steel)
 for side in [-1,1]:
  edge=side*(width/2-.19)
  box(edge,height/2,.112,.31,height,.25,'4c4251')
  box(edge,1.63,.226,.35,3.25,.22,steel)
  box(edge,1.7,.343,.04,2.95,.035,color(hue,.8),True)
  box(edge,3.13,.33,.42,.18,.39,blue)
  box(edge,.21,.32,.41,.42,.38,black)
 # Recessed entry bay with brass handles, ceiling lights and tiled display plinths.
 box(0,1.63,.05,width-.57,3.25,.14,black)
 span=(width-2.12)/2-.38
 for side in [-1,1]:
  x=side*(1.06+span/2)
  glass=lower_windows[int(side>0)] if sign==lower_sign else display
  panel(x,1.72,.128,span-.08,2.67,glass,'e4ebff')
  box(x,.24,.226,span,.42,.34,steel)
  box(x,.424,.279,span,.049,.27,'79646a')
  box(x,.483,.25,span,.027,.032,hue,True)
  for i in [-1,1]:box(x+i*(span/2-.06),1.72,.207,.105,2.74,.18,'192331')
  box(x,2.995,.193,span,.08,.13,steel)
  box(side*1.01,1.55,.225,.11,3.11,.21,black)
  box(side*.966,1.55,.327,.038,2.91,.013,hue,True)
  box(side*.105,1.33,.266,.048,.68,.088,'fcd79e',True)
  for dy in [-.29,.29]:box(side*.105,1.33+dy,.21,.049,.034,.106,brass)
  for dx in [-.65,.65]:box(x+dx,3.128,.52,.448,.03,.15,'fff1c1',True)
 panel(0,1.59,.152,1.9,2.94,42)
 box(0,.216,.167,1.91,.24,.08,steel)
 box(0,.044,.33,2.14,.082,.65,'675d6a')
 # Finely ribbed soffits and a projecting layered cornice.
 box(0,3.242,.4,width-.04,.194,1.01,steel)
 box(0,3.151,.854,width-.12,.055,.08,brass)
 for ix in [-1,1]:
  box(ix*(width*.5-.34),1.57,.183,.076,3.04,.16,blue)
  for k in range(4):box(ix*(width*.5-.19),.76+.51*k,.36,.199,.042,.073,'796572')
 box(0,4.471,.335,width,.093,.84,steel)
 box(0,4.532,.328,width-.13,.041,.826,'ac8772')
 box(0,3.852,.301,width-.11,1.11,.69,black)
 if sign is not None:panel(0,3.86,.651,width-.43,1.05,sign)
 for y in [3.34,4.392]:box(0,y,.695,width-.18,.039,.069,color(hue,.88),True)
 for y in [4.518,height-.34,height]:box(0,y,.13,width+.055,.134,.47,'685665')
 box(0,height+.146,.01,width+.095,.16,.42,steel)
 for x in [-width*.39,width*.39]:box(x,3.02,.2,.094,.26,.43,black)
 if shop:
  awning=lower_awning if sign==lower_sign else 51 if sign==8 else 52
  for side in [-1,1]:
   x=side*(1.06+span/2)
   face([(x-span/2,2.7,.86),(x+span/2,2.7,.86),(x+span/2,3.16,.23),(x-span/2,3.16,.23)],white,awning)
   panel(x,2.626,.86,span,.16,awning,'af98ae')
def roof(x,z,w,h,tank):
 origin(x,z)
 box(0,h-.045,0,w+.18,.27,6.28,steel)
 for i in [-1,1]:
  box(i*(w/2-.1),h+.194,0,.195,.31,6.24,'6d5b61')
  box(i*1.83,h+.5,-1.7,2,.93,1.45,blue,front=46)
  for k in range(3):box(i*1.83+k*.47-.47,h+.99,-1.7,.16,.1,1.21,steel)
 if tank:
  for j in [-1,1]:
   for k in [-1,1]:box(j*.85,h+1,k*.84,.115,1.81,.115,steel)
  pole(0,h+1.59,0,1.34,2.42,'985448',16)
  for dy in [1.6,1.89,3.46,3.96]:pole(0,h+dy,0,1.36,.076,steel,16)
  pole(0,h+4.01,0,1.57,.82,'303b4f',16,0)
 else:
  pole(-1,h,.23,.052,2.28,steel)
  for y in [1.8,2.07]:box(-1,h+y,.23,1.18,.04,.06,steel)
  pole(-1,h+2.29,.23,.061,.107,'ff5858')
def endwall(h,i,posters=True):
 for j in [-1,1]:panel(j*1.5,h/2,.012,3.01,h,21+i%4,'866c8b','c3b8bd')
 for x in [-2.76,2.69]:pole(x,.01,.105,.075,h,steel,6)
 box(0,1.22,.088,2.21,2.44,.138,steel,front=46)
 panel(0,3,.18,3.37,.54,19)
 for j in [-1,1]:
  box(j*2,4.26,.204,.73,.58,.366,blue,front=46)
  for k in range(2):panel(j*(1.6+k*.54),1.61+k*.08,.029,.49,.8,53+(k+i)%5)
 panel(0,5.34,.025,2.88,2.89,47+i%2)
 box(0,3.51,.17,1.53,.12,.33,black)
 box(0,3.436,.29,1.28,.022,.17,'fff9c1',True)
for i,(x,title,hue) in enumerate(studios):
 start(title,1,i)
 width=9.28;h=[7.42,9.74,7.35,9.61,7.46,9.7,7.17][i]
 origin(x,-8);box(0,h/2,0,width,h,5.99,steel)
 origin(x,-5);facade(width,h,i,hue,i,29+i)
 for k in [-1,1]:
  origin(x+k*width/2,-8,k*pi/2)
  for j in [-1,1]:panel(j*1.5,h/2,.02,3.02,h,21+i%4,'635869')
 origin(x,-5)
 # Service door, drainpipe and an overhead fixture between neighbouring venues.
 if x!=35:
  box(5,1.97,-.86,.89,3.92,.26,'a69faa',front=46)
  pole(4.72,.005,-.55,.047,4.88,'786e70',6)
  box(5,3.95,-.62,.84,.14,.43,steel)
  box(5,3.865,-.52,.51,.047,.24,'ffd08a',True)
 if i==6:
  # Projecting marquee bulbs and central nightclub pylon.
  for k in range(-14,15):
   for y in [3.43,4.32]:panel(k*.302,y,.698,.053,.055,60,'ffcb81')
 if i in [0,6,3,2]:blade(3.87 if i==0 else -3.87,5.26,hue,i==0)
 for k in [-1,1]:
  planter(k*4.13,.44)
  for j in range(5):box(k*4.13,.075+j*.092,.76,1.13,.024,.042,'574551')
 if i==0 or i==3:
  # Narrow brushed steel cap with inset neon beading.
  for j in [-1,1]:
   box(j*4.396,5.916,.286,.135,2.74,.22,brass)
   box(j*4.396,5.916,.4,.021,2.7,.021,hue,True)
 if i==6:
  for j in [-1,1]:
   for k in range(4): box(j*4.002,6.99+k*.129,.39,1.15,.057,.09,hue,True)

 roof(x,-8,width,h,i in [2,6])
 finish()
for j,z in enumerate([15,32]):
 for k,(l,r) in enumerate(lots):
  i=j*5+k;w=r-l;x=(l+r)/2
  name,hue=signs[7+i]
  h=7.28+2.35*([1,0,1,0,1,0,1,1,0,0][i])
  start(name,2,i)
  origin(x,z+3);box(0,h/2,0,w-.01,h,5.99,steel)
  shop=1<=i<=4
  view=[41,36,37,38,39,41,41,40,41,41][i]
  origin(x,z+6);facade(w,h,i+1,hue,7+i,view,shop)
  if i in [1,4,6,7]:
   blade(-w/2+.59,5.28,hue,i==6)
  if i==7:
   # Deco fluted jambs on the gallery approach.
   for side in [-1,1]:
    for y in [3.12,3.21,4.56,4.65]:box(side*(w/2-.85),y,.725,1.76,.048,.086,gold,True)
    for k in range(4):box(side*(w/2-.075-.079*k),1.59,.382,.046,3.07,.088,'e8b17d')
  if i==1:
   for px in [-3.1,3.1]:
    pole(px,0,1.13,.081,.99,steel)
    pole(px,.98,1.13,.548,.092,'b47447',12)
    pole(px,1.071,1.13,.091,.206,'ebc493')
    for side in [-1,1]:
     pole(px+side*.78,.025,1.13,.09,.48,steel)
     pole(px+side*.78,.505,1.13,.236,.118,'aa6843')
  origin(x,z,pi);facade(w,h,i+3,'ffcb79' if i==1 else hue,17 if i==1 else 18 if j==0 else 7+i,41 if j==0 else view,shop=i==lower_shop)
  for side in [-1,1]:
   origin(x+side*w/2,z+3,side*pi/2);endwall(h,i)
  roof(x,z+3,w,h,i==9)
  finish()

# The wider streets use the original atlas, with custom masonry, glazing and
# roof silhouettes. Only the three playable fronts have an OPEN door. Their
# blank marquees take the live titles and posters from dressStudio().
def ribbon(x,y,z,r,w,start,end,c,n=14):
 def rim(t,r):return (x+r*cos(t),y+r*sin(t),z)
 for j in range(n):
  u=start+(end-start)*j/n;v=start+(end-start)*(j+1)/n
  face([rim(u,r),rim(v,r),rim(v,r-w),rim(u,r-w)],c)

def gallery(w,h,hue,kind,slot):
 # Ground floor art walls alternate with lit windows in the upper floors.
 bays=4 if kind in ('works','lofts','steps') else 3
 bay=w/bays
 brick={'works':21,'lofts':23,'arcade':24,'hangar':22}.get(kind,22)
 accent=tint(hue,'526782',.63)
 for j in range(bays):
  x=bay*(j+.5)-w/2
  for floor in range(2):
   panel(x,h*(.25+.5*floor),.008,bay,h/2,brick,'877586','d2bccd')
  box(x,1.73,.028,bay-.19,2.97,.13,black)
  # No door or shop signs on decorative buildings.
  if kind=='arcade':
   r=bay*.41
   disc(x,2.3,.102,r,black,18)
   ribbon(x,2.3,.119,r,.098,0,pi,hue)
   for k in range(1,6):
    t=k*pi/6
    face([(x-.033,2.3,.116),(x+.033,2.3,.116),(x+r*cos(t)+.042,2.3+r*sin(t),.116),(x+r*cos(t)-.042,2.3+r*sin(t),.116)],brass)
   panel(x,1.41,.119,bay-.58,1.78,25+(j+slot)%4)
   pole(x-bay/2+.13,.02,.28,.112,3.63,'846f7b',7)
   box(x,2.33,.24,bay-.12,.074,.4,brass)
  elif kind in ('lofts','frames'):
   panel(x,1.82,.111,bay-.47,2.42,25+(slot+j)%4)
   box(x,.51,.21,bay-.28,.16,.35,brass)
   box(x,2.48,.14,bay-.38,.04,.073,steel)
   face([(x-bay*.46,2.84,.53),(x+bay*.46,2.84,.53),(x+bay*.46,3.29,.05),(x-bay*.46,3.29,.05)],hue,51)
   panel(x,2.76,.53,bay*.92,.16,51,hue)
  else:
   # Staggered record sleeves over slatted wall panels.
   panel(x,1.78,.111,bay-.36,2.59,46,accent)
   panel(x,1.86,.125,bay-.77,1.86,53+(j+slot)%5)
   box(x,2.96,.25,bay-.66,.09,.35,steel)
   panel(x,2.915,.435,bay-.78,.037,60,'ffe8bc')
  for level in range(int((h-3.8)/2.34)):
   y=4.93+level*2.34
   if kind=='hangar':
    panel(x,y,.074,bay-.05,1.7,59,accent)
    for j2 in (-1,1):panel(x+j2*bay/5,y,.085,.072,1.7,60,steel)
   else:
    panel(x,y,.051,bay-.23,1.9,60,black)
    panel(x,y,.062,bay-.36,1.73,choice([25,26,26,27,28]))
   box(x,y-.95,.167,bay-.085,.124,.32,'796d78')
  box(x-bay/2+.08,h/2,.089,.177,h,.222,accent)
 for y in [.2,3.54,h-.23,h+.09]:
  box(0,y,.139,w+.052,.23,.372,steel)
  if y>1:panel(0,y,.341,w-.14,.048,60,hue)
 if kind=='lofts':
  # Cantilevered balcony and fine iron balusters.
  box(0,6.314,.334,w-.19,.17,.69,'4c5868')
  box(0,7.16,.652,w-.23,.054,.056,black)
  for j in range(26):panel((j/25-.5)*(w-.29),6.77,.66,.049,.84,60,black)
 elif kind=='works':
  for j in range(4):
   x=w*(j/4-.5)
   face([(x,h+.15,.024),(x+w/4,h+.15,.024),(x+w/4,h+1.51,.024)],accent,top='cdb0a0')
   face([(x,h+.15,.029),(x+w/4,h+1.51,.029),(x+w/4,h+1.39,.029),(x,h+.035,.029)],hue)
 elif kind=='hangar':
  # Horizontal fins and glazed vents with a rhythm of coloured slats.
  for k in range(4):
   box(0,3.61+.087*k,.24,w+.1,.052,.64,accent)
  for k in range(27):
   height=.3+.66*abs(cos(k*.44))
   panel((k-13)*.32,1.79,.154,.116,height,60,hue)

def studio_trim(w,h,hue,style):
 # Three different crowns visible when approaching along the avenues.
 for side in (-1,1):
  edge=side*(w/2-.52)
  if style=='steps':
   for j in range(4):
    x=edge-side*j*.31
    box(x,h+.37-.27*j,.16,.287,2.12,.48,'24384a')
    panel(x,h+.37-.27*j,.412,.12,1.99,60,hue)
   for j in range(3):box(side*(4.61+.11*j),3.85,.69,.086,.32+.22*j,.054,hue,True)
  if style=='frames':
   for k in range(4):
    size=1.58-.36*k
    for d in (-1,1):
     box(edge+d*size/2,h-.08,.54,.085,size+.08,.08,hue,True)
     box(edge,h-.08+d*size/2,.54,size,.08,.08,hue,True)
    box(edge,3.85,.682,.062,.85-.14*k,.035,hue,True)
    edge-=side*.12
  if style=='disco':
   for j in range(3):
    box(edge,6.03,.261,.31,4.02-j*.45,.49,'6d415f')
    panel(edge,6.03,.52,.104,3.94-j*.45,60,hue)
    edge-=side*.3
   for j in range(5):disc(side*4.85,3.5+.174*j,.69,.057,gold,8)
 if style=='disco':
  disc(0,h,.48,1.48,'211e39',28)
  for i in range(3):ribbon(0,h,.51,1.41-i*.25,.085,0,2*pi,hue if i!=1 else gold,28)
  for i in range(8):
   u=i*pi/4
   disc(.65*sin(u),h+.65*cos(u),.52,.12,hue if i%2 else gold,8)
  disc(0,h,.53,.34,'fff1e1')
 elif style=='steps':
  for j in range(3):
   for d in (-1,1):
    x=j*.54-.54
    face([(x-.16,h+.18,.56),(x+.16,h+.18,.56),(x+.16-.35,h+.18+.63*d,.56),(x-.16-.35,h+.18+.63*d,.56)],hue)

def annex_end(h,slot,hue):
 for side in (-1,1):
  panel(side*1.5,h/2,.012,3,h,21+slot%4,'8a7994','aba7b5')
  pole(2.76*side,.04,.112,.07,h,steel,6)
  panel(side*1.48,h-1.3,.043,2.16,.97,25+slot%4)
 # Different wall paintings face the alleys, with a single sconce above.
 box(0,2.54,.09,4.94,3.72,.16,black)
 if slot%3==0:
  panel(0,2.55,.189,4.72,3.47,47+(slot//3)%2)
 else:
  for k in range(3):
   x=-1.47+k*1.47;y=2.47+.46*cos(k*2+slot)
   disc(x,y,.192+.034*k,.896,hue if k!=1 else gold,20)
   disc(x,y,.196+.034*k,.787,steel,20)
   disc(x,y,.204+.034*k,.275,hue if k!=1 else gold,16)
   disc(x,y,.21+.034*k,.056,black,8)
  for k in range(23):
   height=.08+.35*abs(cos(slot+.54*k))
   panel((k-11)*.196,1.15,.272,.115,height,60,'ffcd83')
 box(0,4.49,.26,3.89,.102,.41,steel)
 box(0,4.41,.358,3.46,.056,.15,'ffe3b0',True)

if wide:
 saved=random.getstate()
 for i,(l,r,z0,z1,kind,hue) in enumerate(annex,10):
  x=(l+r)/2;z=(z0+z1)/2;w=r-l
  h=[6.37,9.72,8.68,11.04,6.38,8.76,9.72,7.44,8.81,11.06,8.72,6.42][i-10]
  start('Annex %02d %s'%(i,kind),2,i)
  origin(x,z);box(0,h/2,0,w-.01,h,5.99,steel)
  for side in (-1,1):
   origin(x,z+3*side,0 if side>0 else pi)
   if entrances.get(i)==side:
    facade(w,h,i,hue,None,41)
    studio_trim(w,h,hue,kind)
   else:gallery(w,h,hue,kind,i)
   origin(x+side*w/2,z,side*pi/2)
   annex_end(h,i+int(side==1),hue)
  roof(x,z,w,h,kind in ('lofts','hangar'))
  if kind=='works':
   for k in range(4):
    x1=w*(k/4-.5);x2=x1+w/4
    face([(x1,h+.15,3.02),(x2,h+1.51,3.02),(x2,h+1.51,0),(x1,h+.15,0)],blue)
    face([(x2,h+.15,3.02),(x2,h+1.51,3.02),(x2,h+1.51,0),(x2,h+.15,0)],'668fa3')
    face([(-x1,h+.15,-3.02),(-x2,h+1.51,-3.02),(-x2,h+1.51,0),(-x1,h+.15,0)],blue)
    face([(-x2,h+.15,-3.02),(-x2,h+1.51,-3.02),(-x2,h+1.51,0),(-x2,h+.15,0)],'668fa3')
  finish()
 random.setstate(saved)
def tower(x,z,a,w,h,i):
 origin(x,z,a)
 box(0,h/2,-2,w,h,4,steel)
 for side in [-1,1]:
  if side<0:
   panel(0,h/2,.026,w*.93,h*.97,43+i%3,color(white,.77),white)
   panel(0,h/2,.064,.067,h,60,'151e33')
  origin(x-2*sin(a)+side*w*.51*cos(a),z-2*cos(a)-side*w*.51*sin(a),a+side*pi/2)
  panel(0,h/2,.015,4,h*.99,44+i%2,'9286a6','b9b7c9')
  origin(x,z,a)
 box(0,h+.27,-1.87,w*.62,.7,2.84,steel)
 if i%3==1:
  pole(0,h,-1.96,.081,2.7,black,5)
  pole(0,h+2.72,-1.96,.105,.127,'ff4a56',5)
 if i%4==0:box(0,h-.08,.08,w,.08,.13,'ef8a76',True)
skyline=[(4,-18,0),(5,52,pi),(-34,19,pi/2),(44,20,-pi/2)]
if wide:skyline=[(4,-18,0),(27,92,pi),(-34,39,pi/2),(88,39,-pi/2)]
sky_random=random.Random(535)
for j,(x,z,a) in enumerate(skyline):
 start('Skyline '+str(j),3,j)
 # Keep the rear row within 102 metres to fit GDT2's packed positions.
 depth=6 if wide and j in (1,3) else 11
 edges=[(-7,15),(-10,11),(-9,10),(-9,10)]
 for i in range(*edges[j]) if wide else range(-7,8):
  noise=R if -7<=i<=7 else sky_random.random
  u=x+cos(a)*5.82*i;v=z-sin(a)*5.82*i
  tower(u,v,a,5.66,6.2+noise()*9,i)
  tower(u-depth*sin(a)+2,v-depth*cos(a)+(0 if wide else 1),a,6.1,14+12*noise(),i+1)
 finish()
start('Boulevard',4,0,1)
# UV mapped street tiles share a single nonrepeating lighting map.
left,right,top,bottom=wide_bounds if wide else (-33,43,-6,48)
for x in range(left,right,4):
 for z in range(top,bottom,6):
  q=[(x,-.009,z+6),(x+4,-.009,z+6),(x+4,-.009,z),(x,-.009,z)]
  face(q,white,uv=[((X-left)/(right-left),1-(Z-top)/(bottom-top)) for X,Y,Z in q])
finish()
start('Plaza & street lights',5)
pole(0,-.008,2,4.702,.024,'1c1d33',80)
# Pavement returns out to the horizon below the skyline.
if wide:box(27,-.16,36,134,.17,124,'292f40')
else:box(5,-.16,14,87,.17,81,'292f40')
for z in [11,26.5,43]:
 for x in [-16.5,0,27.5]:
  for i in [-1,1]:
   for j in [-1,1]:
    box(x+i*4.44,-.012,z+j*2.585,1.51,.058,.175,'838799')
    if z!=11 or j>0:box(x+i*2.585,-.012,z+j*4.42,.175,.058,1.53,'737585')
  for j in [-1,1]:
   box(x+j*1.52,-.012,z+.08,.076,.032,.33,'605d67')

for x in range(-30,41,10):
 if x:lamp(x,-4.51,'ffddac')
def cable(x,y,z,w,sag,count,angle):
 origin(x,z,angle)
 for i in range(count):
  a=(i/count-.5);u=a*w;v=y+4*a*a*sag
  r=u+w/count;t=y+4*(a+1/count)**2*sag
  face([(u,v,0),(r,t,0),(r,t+.032,0),(u,v+.032,0)],black)
  if i%2: pole(u,v-.158,0,.067,.147,choice(['ffd089','ff84a0','befaf8','ffe9bc']),6,.088)
for x in [-10,10]:
 pole(x,-.002,-4.39,.047,6.34,steel)
cable(0,5.59,-4.25,20,.67,40,0)
for z in [15,32]:
 for i in range(4):cable(15,3.87,z+.64+i*1.58,4,.36,10,0)
# Riveted signal fixtures and protected intersection lights behind the kerbs.
for z in [15,32]:
 for x in [-12.55,4.44,31.44]:
  origin(x,z,pi)
  box(0,3.85,.39,.133,1.68,.23,black)
  box(0,3.82,.488,.345,.893,.118,'dd9746')
  for j in [-1,0,1]:panel(0,3.82+j*.247,.556,.165,.153,60,'75ffbf' if j==-1 else '31243e')
if wide:
 saved=random.getstate()
 for i,(x,z) in enumerate(lanterns):
  origin(x,z,pi if not i%2 else 0)
  lamp(0,0,'ffdb94')
  # Backlit station pennant hangs above the pedestrian edge.
  box(0,3.35,.43,.058,.073,.86,steel)
  panel(0,2.87,.74,.39,.84,53+(i%5))
 # Suspended festival lights leave the promenade clear for walking.
 origin(0,0)
 for x in range(44,85,8):lamp(x,-4.51,'ffad6b' if x%16==12 else '91ccff')
 cable(64,3.45,-4.22,40,.64,72,0)
 for x,z in [(43.5,18),(62.5,54),(43.5,73),(62.5,73)]:
  for offset in (-1.8,1.8):cable(x,4.53,z+offset,9,.63,18,0)
 random.setstate(saved)
finish()
def palm(x,z,h,scale,small=False):
 origin(x,z)
 pole(0,0,0,.245,h,'72514c',7,.108)
 for j in range(12):pole(0,h*j/12,0,.257-.127*j/12,.052,'4f3939',7)
 for j in range(10 if small else 16):
  a=j*2.4
  length=scale*(1.4+R()*1)
  slope=R()*1.68-.95
  hue=choice(['158375','255753','1e6a64','3d9980'])
  def leaf(t,k):
   w=.23*k*sin(t*pi)**.62
   return (cos(a)*length*t-sin(a)*w,h+slope*t+.55*scale*sin(t*pi)-abs(w)*.7,sin(a)*length*t+cos(a)*w)
  segments=3 if small else 5
  for k in range(segments):
   t,u=k/segments,(k+1)/segments
   face([leaf(t,-1),leaf(t,1),leaf(u,1),leaf(u,-1)],color(hue,.6+.13*k))
for side in [-1,1]:
 start('Palm walk '+str(side),6,side+1)
 for z in [-1,6,12,19,26,34,41,47]:
  x=83.8 if wide and side>0 else 5+side*34.8
  palm(x,z,4.18+R()*2.85,1.26)
  origin(x,z);pole(0,0,0,.86,.47,'744442',10,.92)
  lamp(-side*.91,1.9,gold)
 if wide:
  saved=random.getstate()
  for z in [53,60,67,74,82]:palm(x,z,4.3+R()*1.7,1.12,True)
  for dx in range(4,55,9):palm(27+side*dx,87.7,4.1+R()*2.1,1.25,True)
  if side>0:
   for dx in range(48,85,8):
    palm(dx,-5.6,4.6+R()*2,1.14,True)
  random.setstate(saved)
 finish()
# Interior shells are separate from the town to cull them while outdoors.
start('Dance studio',7,0)
origin(90,0)
for i in range(-6,6):
 for j in [-2,-1,0,1,2]:face([(i*2,0,2.5+j*5),(i*2+2,0,2.5+j*5),(i*2+2,0,-2.5+j*5),(i*2,0,-2.5+j*5)],'d0a6a1',58)
box(0,3.54,-5,16,7.1,.4,'241d32')
box(0,6.08,.9,16,.14,12.1,black)
for z in [-3,-.5,2,4.5]:
 box(0,5.92,z,15.1,.144,.103,steel)
 for j in [-1,1]:box(j*3.7,5.82,z,4.2,.042,.11,'ffddab',True)
for x in [-7.14,7.14]:
 box(x,2.88,-4.54,.108,5.72,.18,'ff6898',True)
for y in [.175,.231,4.25,5.69]:
 box(0,y,-4.702,14.93,.04,.106,'c77541')
box(0,4.985,-4.705,10.5,1.317,.168,'171627')
for i in [-1,1]:
 for k in range(9):box(i*(6.64+.078*k),2.73,-4.702,.045,5.36,.061,'aa6240')
for i in range(-2,3):
 panel(i*2.58,2,-4.76,2.51,3.75,59,'746992','b896b3')
 box(i*2.58,3.96,-4.68,2.43,.047,.06,'67fff4',True)
for side in [-1,1]:
 origin(90,0)
 box(side*5,1.42,-3,1.26,2.84,1.35,black)
 for y in [.8,2]:
  for radius,c,offset in [(.48,'372942',0),(.411,'9273af',.02),(.35,'282138',.04),(.129,'e3af78',.06)]:
   face([(side*5+radius*cos(j*pi/9),y+radius*sin(j*pi/9),-2.29+offset) for j in range(18)],c)
 origin(90-side*7.46,0,side*pi/2)
 for i in [-1,0,1]:
  panel(i*5,3.18,0,5,6.36,22)
  for k in [-1,1]:box(i*5+k*1.25,3,.05,.061,5.35,.06,'ff6aa2',True)
origin(90,7.1,pi)
box(0,3,0,16,6.02,.4,black)
for i in range(-7,8):box(i,3,.24,.1,3+sin(i),.1,'ed749b' if i%2 else '6bfff2',True)
finish()
start('Vinyl Club',7,1)
box(0,6.24,1,15.5,.236,12.55,black)
for j in range(6):
 box(0,5.78,-4.5+j*2,15.2,.09,.21,steel)
 for side in [-1,1]:box(side*4.77,5.702,-4.5+j*2,4.127,.045,.19,'7049cc',True)
for j in range(-6,7):
 for k in range(7):
  h=.042+R()*.134
  box(j*1.009,2.652+.195*k,-4.94,.629,h,.05,choice(['29347a','642057','13355c']))
origin(-40,0)
box(0,-.11,1,24,.22,23,black)
for i in range(-11,12):
 for j in range(-10,12):
  h=color(['623459','704578','334373','2f3851'][(i+j)%4],.89+R()*.47)
  face([(i-.48,.01,j+.48),(i+.48,.01,j+.48),(i+.48,.01,j-.48),(i-.48,.01,j-.48)],h)
for side in [-1,1]:
 origin(-40,1+side*6.3,0 if side<0 else pi)
 box(0,3,-.21,16,6.4,.35,'1e1932')
 for i in range(-6,7):
  box(i,2,.08,.14,2.5+2*sin(i*4),.12,'dc4888' if i%2 else 'ffbc68',True)
 origin(-40-side*7.5,1,side*pi/2)
 for i in [-1,0,1]:panel(i*4.2,3.1,0,4.2,6.2,22,'ad669a')
 for j in range(-5,6):box(j,4,.18,.11,2+cos(j),.12,'6dd9ee' if j%2 else 'ff488d',True)
 origin(-40,0)
 box(5.8*side,.56,1,1.85,.94,5,'a21854')
 box(6.5*side,1,1,.46,1.53,5,'ed447f')
 for z in [-.18,2.18]:box(5.72*side,1.02,z,1.35,.21,2.28,'f36c87')
 pole(3.9*side,0,1,.12,1,steel)
 pole(3.9*side,.94,1,.7,.1,gold,12)
 box(5.8*side,1.61,-3.8,2,3.22,1.62,black)
 for y in [.9,2.36]:
  for rad,c in [(.648,'284056'),(.571,'fa6db9'),(.535,'12122e'),(.435,'44224a'),(.13,black)]:
   disc(5.8*side,y,-2.943-rad*.086,rad,c)
 for k in range(3):
  box(5.8*side,1.114,1-1.2+k*1.2,1.35,.017,.025,'c5426f')
 pole(1.5*side,1.59,-2.6,.76,.07,black,16)
 pole(1.5*side,1.671,-2.6,.28,.04,'ff5599',16)
box(0,.76,-2.6,6,1.5,1.7,'9384a4',front=49)
for j in (-1,1):
 for k in range(4):box(j*(2.34+k*.13),.78,-1.7,.047,.764+.41*sin(k),.066,'b0ffef',True)
box(0,1.53,-2.6,6.1,.109,1.8,'42e5d7',True)
panel(0,.82,-1.7,4,.55,20)
panel(0,4.71,-4.7,6.6,1.24,6)
finish()
start('Gallery shell',7,2)
origin(-80,0)
box(0,-.13,0,39,.26,25,'251d30')
box(0,3.8,-4.2,33,8,.32,black)
box(0,7.6,0,33,.24,19,'140e20')
for x in [-16,16]:box(x,3,0,.32,10,19,steel)
for i in range(-7,8):box(i*2,.006,0,.02,.01,18,'51405a')
for i in range(-2,5):box(0,.01,i*2,32,.008,.02,'51405a')
for y in [.22,5.55]:box(0,y,-3.97,32,.045,.04,gold,True)
panel(0,6.39,-3.956,10.1,1.04,14)
finish()
# Export evaluated Blender meshes, indexed per streaming unit. Short integer world space.
def export():
 data=bytearray(struct.pack('<4sH',b'GDT2',len(scene.objects)))
 graph=b.context.evaluated_depsgraph_get()
 total=0
 for obj in scene.objects:
  ev=obj.evaluated_get(graph);g=ev.to_mesh();g.calc_loop_triangles()
  vert={};idx=[]
  uv=g.uv_layers.active.data;col=g.color_attributes['Baked'].data
  for t in g.loop_triangles:
   for j in t.loops:
    pos=ev.matrix_world@g.vertices[g.loops[j].vertex_index].co
    entry=struct.pack('<hhhHHBBB',round(pos.x*320),round(pos.z*320),round(-pos.y*320),*[min(65535,max(0,round(a*65535))) for a in uv[j].uv],*[round(a*255) for a in col[j].color_srgb[:3]])
    idx.append(vert.setdefault(entry,len(vert)))
  assert len(vert)<65536
  data.extend(struct.pack('<BBBHI',obj['zone'],obj['slot'],obj['texture'],len(vert),len(idx)))
  data.extend(b''.join(vert));data.extend(struct.pack('<%dH'%len(idx),*idx))
  total+=len(idx)//3
  ev.to_mesh_clear()
 encoded=gzip.compress(data,compresslevel=8,mtime=0)
 output=district/'town-wide.bin' if wide else Path('town.bin')
 output.write_bytes(encoded)
 print(len(scene.objects),'objects',total,'triangles',len(data),'bytes',len(encoded),'gz')
export()
for screen in b.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active;space.shading.color_type='TEXTURE';space.region_3d.view_distance=66
if not wide:b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Midnight-Market.blend'),compress=True)
