"""Original procedural texture atlas and light bake. No runtime canvas generation."""
from plan import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from math import *
import numpy as np, random
rng=np.random.default_rng(426)
random.seed(426)
R=random.random
def rgb(hex):return tuple(bytes.fromhex(hex))
def ink(c,m=1):return tuple(min(255,int(i*m)) for i in rgb(c))
def font(n,f='DIN Condensed Bold'):return ImageFont.truetype('/System/Library/Fonts/Supplemental/'+f+('.ttc' if f=='Rockwell' else '.ttf'),n)
def title(draw,x,y,text,size,width,color,face='DIN Condensed Bold',stroke=0):
 f=font(size,face)
 if f.getlength(text)>width:f=font(int(size*width/f.getlength(text)),face)
 draw.text((x,y),text,font=f,fill=color,anchor='mm',stroke_width=stroke)
def gloss(img,amount=.6):
 a=np.float32(img)
 return Image.fromarray(np.uint8(np.clip(a+amount*np.float32(img.filter(ImageFilter.GaussianBlur(5)))+.24*np.float32(img.filter(ImageFilter.GaussianBlur(19))),0,255)))
atlas=Image.new('RGB',(2048,2048),(12,16,29))
def place(key,pic):
 x,y,w,h=area(key)
 assert x+w<=atlas.width and y+h<=atlas.height
 if pic.size!=(w,h):pic=pic.resize((w,h),Image.Resampling.LANCZOS)
 atlas.paste(pic,(x,y))
for i,(label,hue) in enumerate(signs):
 a=Image.new('RGB',(680,96),(9,10,17));d=ImageDraw.Draw(a)
 face=['Arial Black','DIN Condensed Bold','Arial Bold Italic','Rockwell','DIN Alternate Bold','Arial Narrow Bold'][i%6]
 if i in [6,8]:face='Brush Script'
 if i==14:face='Rockwell'
 if i==0:face='Arial Black'
 for x in range(12,676,9):d.line((x,3,x,94),fill='#101525')
 for k in [12,668]:
  for y in [17,79]:d.ellipse((k-2,y-2,k+2,y+2),fill='#47526c')
 if i in (6,8):
  for j in range(3):
   for x in [50,525]:d.rectangle((x,34+12*j,x+102,36+12*j),fill=ink(hue,.75))
 # Keep the lettering visible in portrait from each shop's entry point.
 sign_width={'ABOVE THE BELT':428,'FANCY FOOTWORK':460,'BELOW THE BELT':522}.get(label,355 if i in (6,8) else 596)
 if label=='EDIT AVATAR':
  # Same tabletop mirror as the Edit Avatar buttons, baked into the shop sign.
  color=ink(hue,.88)
  face='Arial Black'
  w=font(58,face).getlength(label)
  x=round(340-(w+76)/2+29)
  d.ellipse((x-18,13,x+18,57),outline=color,width=5)
  d.arc((x-27,10,x+27,67),0,180,fill=color,width=5)
  d.line((x,65,x,80),fill=color,width=6)
  d.line((x-15,81,x+15,81),fill=color,width=6)
  for dx in [-4,5]:d.line((x-4+dx,40,x+4+dx,30),fill=color,width=4)
  title(d,378,46,label,58,492,color,face)
 else:
  title(d,340,46 if face!='DIN Condensed Bold' else 53,label,76 if i in [6,8] else 62,sign_width,ink(hue,.88),face)
 place(i,gloss(a,.76))
for key in range(21,64):
 a=Image.new('RGB',(256,256),'#101429');d=ImageDraw.Draw(a)
 if key in (21,22,23,24):
  # Running bond with shaded mortar and individual fired clay tones
  for j in range(22):
   for i in range(9):
    x=i*36-j%2*18;y=12*j
    c=['994e46','4e506a','b47a54','776171'][key-21]
    k=.67+R()*.36
    d.rectangle((x,y,x+34,y+10),fill=ink(c,k))
    d.line((x,y,x+34,y),fill=ink(c,k*1.23))
    d.line((x,y+10,x+34,y+10),fill=ink(c,k*.66))
 elif key in range(25,29):
  # Recessed upper-story windows with transoms, curtains and roller blinds
  color=['ffb376','50709f','e88666','263657'][key-25]
  for j in range(256):d.line((0,j,255,j),fill=ink(color,.47+.5*(1-j/256)**2))
  for x in [0,118]:
   d.rectangle((x+7,8,x+112,36),fill=ink(color,1.5))
   for j in range(4,random.choice([74,120,154]),7):d.rectangle((x,j,x+124,j+3),fill=ink(color,.47))
   for k in range(3):
    xx=x+random.randrange(70)
    d.rectangle((xx,random.randrange(164,239),xx+random.randrange(16,48),255),fill=ink(color,.33))
  for x in (2,121,246):d.rectangle((x,0,x+7,256),fill='#13192a')
  for y in (2,70,221,249):d.rectangle((0,y,256,y+6),fill='#151925')
  d.polygon([(38,0),(76,0),(204,256),(166,256)],fill=ink(color,.56))
 elif key in range(29,42) or key in lower_windows:
  i=key-29
  if key in lower_windows:color=signs[lower_sign][1]
  else:color=studios[i][2] if i<7 else market[[1,2,3,4,7,0][i-7]][1]
  # Draw the back wall and receding beams behind the shop glazing.
  for y in range(256):
   c=ink(color,.17+.58*exp(-((y-102)/82)**2))
   d.line((0,y,255,y),fill=tuple(k+10 for k in c))
  for x in range(-1,6):
   d.line((x*55,0,90+x*18,64),fill='#15182c',width=7)
  for y in [16,38,55]:
   d.rectangle((0,y,255,y+6),fill='#171b29')
   d.rectangle((26,y+4,230,y+6),fill='#ffe6c6')
  for x in range(0,260,37):d.line((x,62,x,195),fill=ink(color,.42))
  d.rectangle((0,188,256,194),fill='#202237')
  d.rectangle((0,195,256,199),fill=ink(color,.98))
  for x in range(-4,9):d.line((128+x*21,200,128+x*60,256),fill=ink(color,.17),width=2)
  if i<6:
   for y in (130,134,169):d.line((0,y,256,y),fill='#202039',width=3)
   d.rounded_rectangle((57,72,199,187),radius=6,fill='#182433')
   title(d,128,128,'0'+str(i+1),88,120,rgb(color))
   title(d,128,167,'D A N C E   L A B',13,116,'#ffffff','Arial Bold')
  elif i==6:
   for x in [42,100,158,216]:
    for j,y in enumerate([98,156]):
     d.ellipse((x-27,y-27,x+27,y+27),fill='#171321',outline='#774b74',width=2)
     d.ellipse((x-9,y-9,x+9,y+9),fill=random.choice(['#f36687','#ffbe62','#7cffce']))
     d.arc((x-22,y-22,x+22,y+22),215,282,fill='#8a6c92',width=2)
     d.rectangle((0,y+26,255,y+29),fill='#30203c')
  elif i==7:
   d.rectangle((0,142,256,214),fill='#422320')
   for x in range(15,250,8):d.line((x,149,x,210),fill='#7e5033',width=4)
   for x in [46,121,196]:
    d.line((x,0,x,80),fill='#141325',width=3)
    d.pieslice((x-28,61,x+28,110),180,360,fill='#322431')
    d.ellipse((x-15,83,x+15,90),fill='#fff6ae')
    d.rounded_rectangle((x-13,122,x+13,142),radius=4,fill='#f2d7ba')
  elif i==8:
   d.rectangle((10,89,246,92),fill='#16162a')
   for x in range(28,245,40):
    c=random.choice(['#292b41','#fe9f66','#623045','#ece1c4'])
    d.line((x,90,x,109),fill='#10152a',width=2)
    d.polygon([(x-12,107),(x+12,107),(x+21,150),(x+13,154),(x+10,140),(x+10,170),(x-10,170),(x-10,140),(x-12,154),(x-21,150)],fill=c)
    d.line((x,108,x,170),fill='#17203a')
  elif i in [9,10]:
   for y in [102,151,199]:
    d.rectangle((0,y,256,y+6),fill='#131a2c')
    for x in [42,128,214]:
     c=random.choice(['#392543','#f8e5af','#57e4ea','#ff755b'])
     if i==10:
      d.pieslice((x-22,y-23,x+22,y+21),180,360,fill=c)
      d.rectangle((x-22,y-5,x+36,y),fill=c)
     else:
      d.polygon([(x-24,y-22),(x-6,y-22),(x+7,y-12),(x+28,y-8),(x+28,y),(x-24,y)],fill=c)
      d.rectangle((x-24,y-5,x+28,y-2),fill='#e5dcee')
  elif key in lower_windows:
   # Two distinct garment racks, staying legible through the window mullions.
   d.rectangle((19,79,237,83),fill='#18263e')
   d.rectangle((19,79,237,80),fill='#c7edff')
   styles=[('jeans','244c96','f8c784'),('shorts','e83a46','ffefdd'),
           ('cargo','67724a','c8d591'),('track','6734a8','f2d4fc')]
   for x,(style,cloth,stitch) in zip((75,181),styles[:2] if key==lower_windows[0] else styles[2:]):
    dark=ink(cloth,.57)
    # Suspended clips, raised waistband, contrast seams and folded hems.
    d.arc((x-6,75,x+6,87),180,450,fill='#1f1b36',width=3)
    d.line((x,85,x,91),fill='#1f1b36',width=3)
    d.line((x-26,91,x+26,91),fill='#e6bf8d',width=4)
    wide=style in ('shorts','cargo')
    h=154 if style=='shorts' else 185
    w=39 if wide else 31
    d.polygon([(x-30,98),(x+30,98),(x+w,128),(x+w,h),(x+6,h),(x,128),
               (x-6,h),(x-w,h),(x-w,128)],fill=dark)
    for s in [-1,1]:
     d.rectangle((x+s*23-2,89,x+s*23+2,102),fill='#151f30')
     d.polygon([(x,101),(x+s*29,101),(x+s*(w-2),126),(x+s*(w-2),h-3),
                (x+s*7,h-3),(x+s*3,127)],fill=rgb(cloth))
     d.line((x+s*7,h-6,x+s*(w-2),h-6),fill=rgb(stitch),width=2)
     if style in ('shorts','track'):
      d.line([(x+s*25,103),(x+s*(w-6),128),(x+s*(w-6),h-5)],fill=rgb(stitch),width=4)
     else:
      d.line([(x+s*14,105),(x+s*19,113),(x+s*30,116)],fill=rgb(stitch),width=2)
      if style=='cargo':
       a1=x+s*26
       d.rectangle((a1-11,129,a1+11,147),fill=dark)
       d.rectangle((a1-11,129,a1+11,134),fill=ink(cloth,1.34))
    d.line((x-29,104,x+29,104),fill=dark,width=2)
    d.ellipse((x-2,100,x+2,104),fill=rgb(stitch))
  elif i==11:
   d.polygon([(128+sin(j*pi/5)*(58 if j%2==0 else 27),131-cos(j*pi/5)*(58 if j%2==0 else 27)) for j in range(10)],fill='#ffdf94')
  else:
   for y in range(66,210,7):d.rectangle((0,y,256,y+3),fill='#1f3042')
  d=ImageDraw.Draw(a,'RGBA')
  for x,w in [(87,32),(129,7),(234,22)]:d.polygon([(x,0),(x+w,0),(x+w-109,256),(x-109,256)],fill=(222,229,255,28))
  for j in [21,229]:d.rectangle((j-2,0,j+2,256),fill=(8,11,24,200))
  a=gloss(a,.25)
 elif key==42:
  for y in range(256):d.line((0,y,256,y),fill=(28,38,51+int(46*exp(-((y-64)/85)**2))))
  for x in (8,147):d.rectangle((x,106,x+96,243),fill='#131824')
  title(d,128,66,'OPEN',42,150,'#fff4d9','Arial Black')
  title(d,128,97,'W A L K    I N',13,140,'#b8dcec','Arial Bold')
  a=gloss(a,.5)
 elif key in [43,44,45]:
  # Long distance emissive city windows
  c=['151e36','273049','201f39'][key-43]
  d.rectangle((0,0,256,256),fill=rgb(c))
  for y in range(6,251,16):
   for x in range(7,248,15):
    light=random.choice(['ffb579','ffe0ac','a4c9ff','f58960']) if R()<.28 else '475672'
    d.rectangle((x,y,x+9,y+8),fill=ink(light,.5+R()*.46))
    d.line((x+5,y,x+5,y+8),fill=rgb(c))
 elif key==46:
  for y in range(0,256,8):
   d.rectangle((0,y,256,y+5),fill='#3f4255')
   d.line((0,y,256,y),fill='#60657a')
 elif key in (47,48):
  for t in range(20):
   x,y=random.randrange(256),random.randrange(256)
   d.ellipse((x-46,y-55,x+46,y+55),fill=random.choice(['#243357','#df677f','#109897','#a43761','#f2a057']))
  title(d,128,132,['FUNK','MOVE'][key-47],119,237,'#ffe5ab','Impact')
 elif key in [49,50]:
  for x in range(0,256,12):
   c=ink('a66642' if key==49 else '535065',.6+.4*R())
   d.rectangle((x,0,x+10,256),fill=c)
 elif key in (51,52,lower_awning):
  stripe={51:'ffbf70',52:'e33e8a',lower_awning:signs[lower_sign][1]}[key]
  for x in range(256):
   d.line((x,0,x,256),fill=ink(stripe,.96 if (x//32)%2==0 else .32))
 elif key in range(53,58):
  c=['ff6378','6d54ff','27dbcb','eba633','cb72ff'][key-53]
  d.rectangle((0,0,255,255),fill=ink(c,.76))
  title(d,128,56,['JAM','OPEN','GET','LIVE','THE'][key-53],64,240,'#171833','Arial Black')
  title(d,128,126,['NIGHT','FLOOR','DOWN','SET','BEAT'][key-53],66,241,'#fef1c1','Impact')
  for x in range(12,245,7):d.line((x,180+R()*22,x,225-R()*15),fill='#202031',width=4)
 elif key==58:
  for x in range(0,256,36):
   d.rectangle((x,0,x+34,256),fill=ink('bc744b',.74+R()*.25))
   for y in range(0,256,110):d.line((x,y+x%47,x+34,y+x%47),fill='#5d3440')
 elif key==59:
  for x in range(256):d.line((x,0,x,255),fill=ink('7391b1',.52+.3*sin(x*.06)))
  d.polygon([(0,0),(48,0),(255,208),(255,255)],fill='#97a2b6')
 elif key==60:
  a=Image.new('RGB',(256,256),'white')
 if key!=60:
  a=Image.fromarray(np.uint8(np.clip(np.float32(a)+rng.normal(0,3.5,(256,256,1)),0,255)))
 place(key,a)
atlas.save('facades.webp',quality=89,method=5)
