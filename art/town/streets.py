from plan import *
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,random
from math import *
random.seed(89)
R=random.random
rng=np.random.default_rng(147)
# Coordinates -33..43 and -6..48. 36 texels/metre.
m=36;W,H=76*m,54*m
surface=Image.new('RGB',(W,H),'#464960')
d=ImageDraw.Draw(surface)
X=lambda x: round((x+33)*m)
Z=lambda z: round((z+6)*m)
def rect(x,z,w,h,c):
 d.rectangle((X(x),Z(z),X(x+w),Z(z+h)),fill=c)
def stripe(x,z,w,h,c):
 rect(x,z,w,h,c)
 for j in range(int(w*h*40)):
  rect(x+w*R(),z+h*R(),R()*.056,.018,'#5b606c')
for j in range(54):
 for i in range(76):
  x,z=i-33,-6+j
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
xs=[-16.5,0,27.5];zs=[11,26.5,43]
for z in zs:road(-33,z-2.5,76,5)
for x in xs:road(x-2.5,11,5,37)
for z in zs:
 for j in range(-33,43,2):
  if min(abs(x-j-.5) for x in xs)>4.5:stripe(j,z-.045,1,.09,'#deaf63')
 for x in xs:
  rect(x-2.5,z-2.5,5,5,'#212638')
  if z==11:rect(x-2.64,z-2.7,5.28,.4,'#212638')
  for side in [-1,1]:
   for n in range(-4,5):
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
for x in (-27.5,37.5):
 for z in (2,8,13,24,33,40,46):pool(x,z,3.5,2.2,'101426',-.5)
Image.fromarray(np.clip(a,1,255).astype('uint8')).save('streets.webp',quality=82,method=5)
