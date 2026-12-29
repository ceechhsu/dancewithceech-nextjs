from plan import *
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,random
from pathlib import Path
import sys
from math import *
random.seed(89)
R=random.random
rng=np.random.default_rng(147)
# Limit the wider map to 3600 px across, including the skyline apron.
wide='--wide' in sys.argv
left,right,top,bottom=wide_bounds if wide else (-33,43,-6,48)
m=30 if wide else 36
W,H=(right-left)*m,(bottom-top)*m
surface=Image.new('RGB',(W,H),'#464960')
d=ImageDraw.Draw(surface)
X=lambda x: round((x-left)*m)
Z=lambda z: round((z-top)*m)
def rect(x,z,w,h,c):
 d.rectangle((X(x),Z(z),X(x+w),Z(z+h)),fill=c)
def stripe(x,z,w,h,c):
 rect(x,z,w,h,c)
 for j in range(int(w*h*40)):
  rect(x+w*R(),z+h*R(),R()*.056,.018,'#5b606c')
for j in range(bottom-top):
 for i in range(right-left):
  x,z=i+left,top+j
  if z<8:x-=.5*(j%2)
  l=random.randrange(-5,5)
  rect(x,z,.998,.998,(64+l,69+l,88+l))
  rect(x,z,.98,.98,(53+l,59+l,76+l))
  rect(x,z,.018,.98,'#252e40');rect(x,z,.98,.018,'#282d3d')
  if R()<.18:
   for r in [.08,.92]:rect(x+r,z+.09,.018,.018,'#1b2436')
  if R()<.042:
   v=x+R()
   for k in range(14):
    u=v+.21*(R()-.49);d.line((X(v),Z(z+k/14),X(u),Z(z+(k+1)/14)),fill='#25273e');v=u
def road(x,z,w,h):
 rect(x,z,w,h,'#202638')
 vertical=w<h
 for k in [-1,1]:
  for u,c,ww in [(2.41,'#111628',.12),(2.24,'#b9995f',.046),(2.13,'#a68448',.044),(.96,'#242b3e',.24),(1.67,'#262d40',.19)]:
   if vertical:rect(x+2.5+u*k-ww/2,z,ww,h,c)
   else:rect(x,z+2.5+u*k-ww/2,w,ww,c)
  for i in range(int(max(w,h))):
   if vertical:rect(x+2.5+k*2.6-.095,z+i,.19,.95,'#777988')
   else:rect(x+i,z+2.5+k*2.6-.095,.95,.19,'#777988')
xs=north_roads if wide else [-16.5,0,27.5]
zs=avenues if wide else [11,26.5,43]
for z in zs:road(left,z-2.5,right-left,5)
for x in xs:road(x-2.5,11,5,(43 if wide else bottom)-11)
if wide:
 # Ease the two older streets around the new blocks. Sample the same
 # centre curve for lane edges, inset curbs, drains and the dotted divider.
 def bend(x,end):
  def street(z):
   t=min(1,max(0,(z-45.5)/5))
   return X(x+(end-x)*t*t*(3-2*t))
  for offset,c,w in [(2.62,'#777988',.2),(0,'#202638',5),(2.42,'#111628',.12),(2.26,'#b9995f',.054),(2.13,'#a68448',.044),(1,'#242b3e',.21)]:
   for side in (-1,1) if offset else (1,):
    d.line([(street(43+i/24)+round(side*offset*m),Z(43+i/24)) for i in range(193)],fill=c,width=round(w*m))
  for j in (47,49):
   d.line([(street(j+i/24),Z(j+i/24)) for i in range(25)],fill='#edbd78',width=3)
 for x,dest in zip([-16.5,27.5,43.5,62.5],south_roads):
  if x!=dest:bend(x,dest)
  first=51 if x!=dest else 43
  road(dest-2.5,first,5,bottom-first)
 road(4,63.5,5,bottom-63.5)
for z in zs:
 junctions=xs if z<=43 else (*south_roads,6.5)
 for j in range(left,right,2):
  if min(abs(x-j-.5) for x in junctions)>4.5:stripe(j,z-.045,1,.09,'#deaf63')
 for x in junctions:
  rect(x-2.5,z-2.5,5,5,'#212638')
  if z==11:rect(x-2.64,z-2.7,5.28,.4,'#212638')
  if wide:
   # Open a gap in the existing east-west curb at each crossing.
   if z>11 and (x,z)!=(6.5,63.5):rect(x-2.5,z-2.75,5,.3,'#212638')
   if (x,z)!=(0,43):rect(x-2.5,z+2.45,5,.3,'#212638')
  for side in [-1,1]:
   for n in range(-4,5):
    if not wide or (x,z,side) not in [(0,43,1),(6.5,63.5,-1)] and (z!=11 or side==1):
     stripe(x+n*.45-.13,z+side*3.04-.49,.26,.98,'#bbc1bd')
    stripe(x+side*3.04-.49,z+n*.45-.13,.98,.26,'#bbc1bd')
   rect(x+3.85*side-.05,z-2.08,.1,4.16,'#888f98')
   for other in [-1,1]:
    a,b=x+side*3.06,z+other*2.99
    rect(a-.42,b-.3,.84,.6,'#d29b61')
    for u in range(7):
     for v in range(5):rect(a-.37+u*.12,b-.23+v*.115,.04,.04,'#966d42')
    a,b=x+side*5.8,z+other*2.25
    rect(a-.39,b-.19,.78,.38,'#6c7177')
    for l in range(8):rect(a-.34+l*.09,b-.16,.047,.32,'#0f1524')
  a,b=X(x+1.75),Z(z+.47)
  for r,col in [(13,'#12192b'),(11,'#515463'),(10,'#22273a'),(8,'#393e4d')]:
   d.ellipse((a-r,b-r,a+r,b+r),fill=col)
  for u in range(-4,5,2):d.line((a-5,b+u,a+5,b+u),fill='#1a2030')
for x in xs:
 for z in [15.6,32]:
  for i in range(4):stripe(x-.045,z+1.9*i,.09,.95,'#edbd78')
for z in [15,32]:
 for i in range(6):rect(14.75,z+i,.5,.06,'#ebc6a3')
if wide:
 for x in south_roads:
  for z in range(47 if x>40 else 51,59,2):stripe(x-.045,z,.09,1,'#edbd78')
 for x in (*south_roads,6.5):
  for z in range(68,90,2):
   if abs(z-81)>4:stripe(x-.045,z,.09,1,'#edbd78')

 def circle(x,z,r,c):
  d.ellipse((X(x-r),Z(z-r),X(x+r),Z(z+r)),fill=c)
 def arc(x,z,r,a,b,c,w):
  d.line([(X(x+r*cos(a+i*(b-a)/42)),Z(z+r*sin(a+i*(b-a)/42))) for i in range(43)],fill=c,width=round(w*m))
 # Four short, flared approaches to a circulating lane around the island.
 for k in range(4):
  a=k*pi/2
  def radial(u,v):
   return X(53+u*cos(a)-v*sin(a)),Z(35+u*sin(a)+v*cos(a))
  d.polygon([radial(4,-3.4),radial(7,-2.2),radial(9.5,-2.2),radial(9.5,2.2),radial(7,2.2),radial(4,3.4)],fill='#202638')
  for j in (-1,1):
   d.line([radial(6,j*3.56),radial(7,j*2.35)],width=5,fill='#84889c')
 circle(53,35,7,'#202638')
 for j in range(4):
  a=j*pi/2
  for r,c,w in [(7,'#84889c',.19),(6.73,'#c59769',.07),(6.57,'#c59769',.05)]:
   arc(53,35,r,a+.54,a+pi/2-.54,c,w)
 for j in range(24):
  a=j*pi/12
  arc(53,35,5.12,a,a+.145,'#ffde9b',.102)
 for r,c in [(3.28,'#ffc874'),(3.22,'#242e43'),(3.06,'#7b8094'),(2.92,'#224643')]:circle(53,35,r,c)
 for j in range(24):
  a=j*pi/12
  arc(53,35,2.83,a,a+.2,'#5de0e4',.096)

 # Lawn, inset border, mowing stripes, intersecting footpaths and a
 # circular paving pattern where the paths to the two crossings meet.
 # The crossing lines up with the arch between the park's planters.
 rect(4.34,40.5,4.32,5,'#202638')
 for j in range(-4,5):stripe(6.5+j*.46-.14,40.92,.28,4.16,'#bbc1bd')
 for z in (39.96,45.7):
  rect(5.35,z,2.3,.34,'#bc8d5c')
  for j in range(18):rect(5.41+j*.125,z+.08,.052,.2,'#775039')
 def lawn(inset,c):
  d.rounded_rectangle((X(-8+inset),Z(50+inset),X(21-inset),Z(59-inset)),radius=round(m*(.82-inset)),fill=c)
 lawn(0,'#152338')
 lawn(.08,'#b39d83')
 lawn(.2,'#274d40')
 for j in range(14):
  rect(-7.3+2*j,50.23,.995,8.51,'#295946')
 for j in range(5200):
  x,z=-7.5+28*R(),50.47+8.06*R()
  d.line((X(x),Z(z),X(x+.07),Z(z-.08)),fill=random.choice(['#132e34','#336342','#518262']))
 for border,c in [(1.27,'#1b2932'),(1.18,'#cfa36f'),(1.1,'#826753')]:
  rect(-8,54-border,29,border*2,c)
  rect(6.5-border,46,2*border,14.55,c)
  circle(6.5,54,border+1.03,c)
 for j in range(57):
  x=-7.75+.5*j
  if abs(x-6.5)>2.2:rect(x,52.9,.04,2.2,'#5f504b')
 for j in range(29):
  z=46.25+j*.5
  if abs(z-54)>2.2:rect(5.4,z,2.2,.045,'#5f504b')
 for r,c in [(1.8,'#564247'),(1.71,'#be9067'),(1.64,'#705554'),(1.04,'#553e45'),(.96,'#aa7353')]:
  circle(6.5,54,r,c)
 # Inlaid parquet with a fine border below the open-air dance pad.
 for margin,c in [(.19,'#202134'),(.11,'#d19e57'),(.03,'#312030')]:
  rect(10-margin,70-margin,11+margin*2,6+margin*2,c)
 for i in range(11):
  for j in range(6):
   for u in range(5):
    v=u*.2
    tone=random.choice(['#77494a','#916052','#714246','#965a4c'])
    if (i+j)%2:rect(i+10+v,j+70,.15,.95,tone)
    else:rect(i+10,j+70+v,.95,.15,tone)

 # An illuminated promenade runs east from the original line of studios.
 # Brass keys down the centre change colour at each lamp.
 for j in [-1,1]:
  for dz,c in [(2.02,'#926b56'),(2.17,'#212634')]:rect(42,2+j*dz,44,.07,c)
 for i in range(44):
  rect(42+i,2,.74,.21,'#d6a77e' if i%4==0 else '#7f6d79')
  if i%4==0:
   for j in [-1,1]:rect(42+i,2+j*.35,.74,.12,'#997f7b')
# inlaid dance floor
for rad,color in [(4.86,'#161c2c'),(4.81,'#9d785d'),(4.76,'#191c30'),(4.71,'#36324b'),(4.67,'#171729')]:
 d.ellipse((X(-rad),Z(2-rad),X(rad),Z(2+rad)),fill=color)
a=np.asarray(surface,dtype=np.float32)
def noise(w,h,s=1):
 return np.asarray(Image.fromarray(rng.normal(0,s,(h,w)).astype('float32')).resize((W,H),Image.Resampling.BILINEAR))
puddle=noise(99,64)*.46+noise(187,142)*.31+noise(127,390)*.22
a+=((noise(W,H)*3.9+noise(845,610)*2.6+noise(48,30)*3.7+noise(265,193)*2))[:,:,None]
a*=np.clip(1+puddle*.24,.63,1.26)[:,:,None]
light=noise(460,1540)*.24+noise(90,510)*.3+noise(W,H)*.16
def pool(x,z,rx,rz,c,power,reflect=False):
 x0,x1=max(0,X(x-rx*2.6)),min(W,X(x+rx*2.6));z0,z1=max(0,Z(z-rz*2.6)),min(H,Z(z+rz*2.6))
 u=(np.arange(x0,x1,dtype='float32')[None,:]-X(x))/(rx*m)
 v=(np.arange(z0,z1,dtype='float32')[:,None]-Z(z))/(rz*m)
 grain=light[z0:z1,x0:x1]
 field=np.exp(-((u+(.26*grain if reflect else 0))**2+v*v))
 if reflect:field*=np.clip(.37+grain+.29*puddle[z0:z1,x0:x1],0,1.45)**1.6
 a[z0:z1,x0:x1]+=np.array(tuple(bytes.fromhex(c)))*power*field[:,:,None]
def glow(x,z,c,side):
 pool(x,z,4.3,1.4,'ffffff',-.22)
 pool(x,z+side*.45,3.65,2.6,c,.24)
 for dx in [-3.7,-2.3,0,2.3,3.7]:
  pool(x+dx,z+side*.8,.74,2.7,c,.23)
  pool(x+dx,z+side*2,.31,4.1,c,.37,True)
  pool(x+dx,z+side*1.9,.069,2.6,'fffbe2',.34,True)
for x,n,c in studios:glow(x,-4.9,c,1)
for x in range(-30,41,10):pool(x,-3.3,1.3,.65,'ffffff',-.18);pool(x,-2,1.7,2.4,'ffac65',.23)
for j,z in enumerate([15,32]):
 for i,(l,r) in enumerate(lots):
  for side in [-1,1]:
   glow((l+r)/2,z+3+side*3,market[j*5+i][1],side)
   pool((l if side<0 else r),z+3,1.05,4.8,'ffffff',-.16)
   pool((l if side<0 else r)+side*.56,z+3,1.57,1,'db76ff',.13)
 for x in [-16.5,0,27.5]:
  pool(x+.6,z+4,1.38,4.7,'ffa95b',.21,True)
  pool(x-1.55,z+3,.92,6,'628aff',.28,True)
for x in [-11.6,-5.4]:pool(x,22.2,1.6,.58,'ffffff',-.17)
for x in (-27.5,81.5 if wide else 37.5):
 for z in (2,8,13,24,33,40,46):pool(x,z,3.5,2.2,'101426',-.5)
if wide:
 for l,r,z0,z1,style,hue in annex:
  for side in (-1,1):
   glow((l+r)/2,z1 if side>0 else z0,hue,side)
   pool(l if side<0 else r,z0+3,1.25,4.8,'ffffff',-.17)
 for x,z in lanterns:
  pool(x,z,2.15,2,'ffc07c',.26)
  pool(x,z,.27,.32,'ffffff',-.22)
 for j in range(8):
  t=j*pi/4
  pool(53+cos(t)*3,35+sin(t)*3,1.25,1.51,'54ebe2',.28)
 for x in [-5.5,1,12,18.5]:
  for z in [50.95,57.65]:pool(x,z,2.2,2,'b5ff99',.21)
 pool(6.5,51.05,2.55,1.48,'8edbc3',.21)
 for x in range(44,85,8):
  hue='ff9359' if x%16==12 else '6bb4ff'
  pool(x,-1,2.7,4.8,hue,.26)
  pool(x,1,.8,5.5,hue,.46,True)
 for x in (10,21):
  for z in (70,76):pool(x,z,3.2,2.65,'ff7188' if x==10 else '56e1ff',.32)
output=Path(__file__).resolve().parents[2]/'district/streets-wide.webp' if wide else 'streets.webp'
Image.fromarray(np.clip(a,1,255).astype('uint8')).save(output,quality=79 if wide else 82,method=5)
