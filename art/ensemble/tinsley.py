"""Stacy Adams Tinsley spectator oxford, black and white. Blender 4.5.

Run with bpy to rebuild both detail levels. Pass --export to pack saved edits.
The last is in milligame units from the back of the shoe and the floor.
"""
from pathlib import Path
from math import sin, cos, pi, asin, sqrt
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from shoe_tools import build, mesh, grid, tube, ramp, eased, spline, stitches, outsole

palette = [
    ('Onyx buffalo leather', '141419', .24, .12), ('Ivory leather', 'f9f7ef', .39, .02),
    ('Waxed cotton', '26232a', .59, .02), ('Burnished welt', '151418', .34, .02),
    ('Cushioned lining', '222024', .72, 0), ('Brogue bevel', '57545c', .25, .12),
    ('White underlay', 'dfdcd8', .47, .02), ('Stacked heel', '19181a', .44, .06),
    ('Rubber', '272529', .8, 0), ('Seam', '070609', .61, 0),
    ('Facing', '111115', .23, .08), ('Top stitch', '89838a', .58, .02),
    ('Metal aglet', '444345', .29, .48), ('Medallion', '07070a', .57, .01)
]
w2 = spline([(z,w*w) for z,w in [(0,0),(19,44),(44,63),(83,70),(137,66),(183,64),
             (229,74),(274,80),(303,79),(353,68),(393,55),(430,35),(441,17),(443,0)]])
sole = spline([(0,34),(114,33),(163,26),(217,10),(268,0),(307,0),(366,5),(424,14),(443,22)])
height = spline([(0,138),(31,142),(87,139),(121,144),(157,161),(173,159),
                 (197,144),(230,114),(263,93),(312,77),(367,70),(408,64),(433,56),(443,37)])
cut = spline([(14,0),(30,.68),(75,.925),(112,.899),(141,.51),(162,0)])
# Front point and the long ogee running aft to the arch. The same seam samples
# delimit both adjacent materials, even in the street model.
wing = spline([(0,307),(.08,319),(.26,337),(.41,338),(.55,325),(.75,278),
               (.89,229),(1.04,190),(1.23,171),(1.5,166)])
quarter = spline([(0,249),(.37,246),(.55,235),(.74,205),(.91,166),(1.04,137),(1.24,107),(1.5,98)])


def width(z):
    return sqrt(max(.01,w2(z)))


def upper(u,z,s):
    a = asin(sqrt(max(0,cut(z))))
    theta = a+min(1,u)*(pi/2-a)
    t = max(0,2*(u-1))
    x = s*width(z)*sin(theta)*(1-.053*t*t)
    floor = sole(z)+12
    y = height(z)-(height(z)-floor)*(.355+.285*min(1,z/164))*(1-max(0,cos(theta))**.86)
    y += (floor-y)*t
    return Vector((x,y,z+(.0031*(y-78)**2-2)*max(0,1-z/52)**2))


def normal(u,z,s):
    a = upper(u+.002,z,s)-upper(u-.002,z,s)
    b = upper(u,z+.25,s)-upper(u,z-.25,s)
    return b.cross(a).normalized()*s


def at(u,z,s,d=0):
    return upper(u,z,s)+normal(u,z,s)*d


def on_vamp(x,z,d):
    u = asin(min(.999,abs(x)/width(z)))*2/pi
    return upper(u,z,-1 if x<0 else 1)+Vector((0,d,0))


def punched(name,marks,kind,segments):
    # Small recessed spots and a separate polished lip. One mesh per finish
    # keeps the editable scene light even with hundreds of perforations.
    for bevel in ([False] if segments<=4 else [True,False]):
        vs,fs=[],[]
        for p,n,r in marks:
            a=n.orthogonal().normalized()
            b=n.cross(a)
            base=len(vs)
            rings=[(1.22,.18),(.86,.74)] if bevel else [(.89,.72),(.015,.37)]
            for w,h in rings:
                for theta in ramp(segments,0,2*pi)[:-1]:
                    vs.append(p+n*h+(a*cos(theta)+b*sin(theta))*w*r)
            for j in range(segments):
                i=base+j
                k=base+(j+1)%segments
                fs.append((i,k,k+segments,i+segments))
        mesh(name+(' rims' if bevel else ' centres'),vs,fs,5 if bevel else kind)


def seamline(s,limit,direction,high):
    path=[at(u,limit(u),s,.3) for u in ramp(48 if high else 14,0,1.48)]
    tube('Piped panel edge',path,.96 if high else 1.25,9,5 if high else 3)
    if not high:
        return
    # Constant spacing along the seam, including the tightly curved wing.
    pts=[at(u,limit(u)+direction*8,s,.67) for u in ramp(150,0,1.45)]
    marks,small=[],[]
    distance=0
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        length=(b-a).length
        for offset,targets in [(0,marks),(4.7,small),(7.3,small)]:
            step=(offset-distance)%12
            if step>=length or (i==0 and s<0 and step==0):
                continue
            u=(i+step/length)*1.45/150
            z=limit(u)+direction*8
            targets.append((a.lerp(b,step/length),normal(u,z,s),2.26 if offset==0 else .82))
        distance+=length
    punched('Brogue',marks,6,7)
    punched('Twin punch',small,13,4)
    for offset in (2.6,14):
        stitches('Pearl seam',[at(u,limit(u)+offset*direction,s,.61) for u in ramp(48,0,1.45)],11,.51)


def upper_panels(high):
    us=ramp(18 if high else 9,0,1)+ramp(6 if high else 2,1,1.5)[1:]
    for s in (-1,1):
        def panel(name,lo,hi,count,mat):
            grid(name,[[upper(u,lo(u)*(1-v)+hi(u)*v,s) for u in us] for v in eased(count,0,1)],mat,reverse=s==1)
        panel('Heel and quarter',lambda u:0,quarter,34 if high else 11,0)
        panel('Ivory vamp',quarter,wing,14 if high else 4,1)
        panel('Wingtip',wing,lambda u:443,21 if high else 8,0)
        seamline(s,wing,1,high)
        seamline(s,quarter,-1,high)

    rim = [upper(0,z,s) for s in (1,-1) for z in eased(33 if high else 10,14 if s==1 else 162,162 if s==1 else 14)[:-1]]
    grid('Cushioned lining',[[(x*w,y*(1-v)+52*v,z) for x,y,z in rim]
                           for w,v in [(1,0),(.94,.08),(.81,1),(0,1)]],4,True,True)
    tube('Fine collar binding',rim+[rim[0]],2.25,9,7 if high else 4)
    # The punched topline follows the dipped opening.
    if high:
        for s in (-1,1):
            collar=[]
            for z in ramp(14,23,151):
                u=.22
                collar.append((at(u,z,s,1),normal(u,z,s),1.95))
            punched('Collar punch',collar,6,8)
            stitches('Collar welt',[at(.36,z,s,.8) for z in ramp(42,18,151)],11,.64)
        tube('Back seam',[Vector((0,h,.0031*(h-78)**2-2.25)) for h in ramp(20,47,138)],1.27,9)
        for s in (-1,1):
            stitches('Back seam thread',[Vector((s*2.7,h,.0031*(h-78)**2-2.46)) for h in ramp(22,47,138)],11,.54)
        # Toe medallion. Two mirrored rosettes and a central teardrop.
        marks=[]
        for s in (-1,1):
            for t in ramp(13,0,1):
                x=s*(5+25*sin(t*pi*.86))
                z=352+44*t+4*sin(2*pi*t)
                marks.append((on_vamp(x,z,1),normal(asin(abs(x)/width(z))*2/pi,z,s),1.94))
            for t in ramp(7,0,2*pi)[:-1]:
                x=s*(11+6*cos(t))
                z=368+8*sin(t)
                marks.append((on_vamp(x,z,1),normal(asin(abs(x)/width(z))*2/pi,z,s),1.65))
        for z in (343,350,381,388,395,402):
            marks.append((on_vamp(0,z,1),normal(0,z,1),1.88))
        punched('Toe medallion',marks,6,7)


def lace(high):
    # White tongue sits between two black facings on the closed lacing.
    def tongue(x,z,h):
        return on_vamp(x,z,h+3*(1-(z-162)/90))
    grid('Tongue',[[tongue(x,z,2.25) for x in ramp(8 if high else 4,-24,24)]
                   for z in ramp(14 if high else 5,162,247)],1,reverse=True)
    # The tongue rises past the last eyelets. The curved end folds into the lining.
    def cap(t,v):
        x=t*(24+7*v)
        z=162-(8+16*(1-t*t))*v
        y=tongue(t*24,162,2.25).y-10*v**2
        return Vector((x,y,z))
    grid('Padded tongue',[[cap(t,v) for t in ramp(16 if high else 6,-1,1)]
                       for v in ramp(6 if high else 2)],1)
    if high:
        tube('Rolled tongue edge',[cap(t,1) for t in ramp(22,-1,1)],1.16,1,5)
        stitches('Tongue seam',[cap(t,.76)+Vector((0,.5,0)) for t in ramp(32,-1,1)],11,.68)
    for s in (-1,1):
        def facing(u,v):
            return tongue(s*(8+u*34+8*v),165+v*83-3*u,4)
        grid('Eyestay',[[facing(u,v) for u in ramp(6 if high else 2)] for v in ramp(14 if high else 6)],10,reverse=s==1)
        path=[facing(.018,v) for v in ramp(14 if high else 5)]+[facing(u,1) for u in ramp(5,.18,1)]
        tube('Bound facing',path,1.45,9,5 if high else 3)
        if high:
            stitches('Eyestay stitches',[facing(.125,v)+Vector((0,.6,0)) for v in ramp(24)],11,.59)
        eyes=[]
        for j in range(5):
            v=.1+j*.196
            eye=facing(.474,v)
            z=eye.z
            n=normal(asin(abs(eye.x)/width(z))*2/pi,z,s)
            eyes.append((eye+n*.7,n,3.48))
        punched('Blind eyelets',eyes,9,10 if high else 5)
    for j in range(5):
        v=.1+j*.196
        z=165+83*v-1.4
        length=24+8*v
        path=[tongue(u*length,z+.8*(1-u*u),5.35+3.9*(1-u**6)) for u in ramp(14 if high else 6,-1,1)]
        tube('Waxed round lace',path,2.56,2,8 if high else 5)


def pattern(high):
    upper_panels(high)
    lace(high)
    outsole(high,width,sole)
    if high:
        for s in (-1,1):
            stitches('Welt thread',[(s*width(z)*1.017,sole(z)+14.65,z) for z in eased(90,1,442)],11,.82)


if __name__=='__main__':
    build('Tinsley',palette,pattern)
