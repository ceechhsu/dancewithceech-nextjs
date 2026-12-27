"""Build editable Sprague loafers with Blender 4.5 and bake the two game meshes.

Run with Blender --background --python art/ensemble/sprague.py or python with bpy.
Dimensions below are thousandths of a game unit, measured from the back and floor.
The modelling coordinates are X across, Y up and Z toward the toe. The Blender
objects carry the axis conversion, so the baked positions stay in ankle space.
"""
from pathlib import Path
from math import cos, sin, pi, sqrt, asin, exp
import sys
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from shoe_tools import mesh, grid, tube, ramp, eased, spline, stitches, outsole, build

palette = [
    ('Aubergine patent', '58176a', .14, .24), ('Plum velvet', '712470', .72, 0),
    ('Champagne gold', 'ffbc54', .17, .93), ('Edge dye', '19141b', .41, .12),
    ('Insole', '241929', .68, 0), ('Rolled binding', '59135f', .32, .08),
    ('Burnished thread', 'd78f74', .47, .14), ('Heel stack', '241d24', .44, .1),
    ('Tread', '252127', .82, 0), ('Seam shadow', '1e0b25', .5, 0),
    ('Saddle', '52115c', .19, .15), ('Cord', '982986', .49, .1)
]

width2 = spline([(z,w*w) for z,w in [(0,0),(28,53),(61,68),(95,72),(154,68),
          (196,71),(254,82),(297,84),(345,73),(392,55),(425,41),(438,28),(443,0)]])
def width(z):
    return sqrt(max(.01,width2(z)))


sole = spline([(0,34),(105,33),(135,31),(186,19),(230,5),(271,0),
               (305,0),(350,5),(395,15),(443,36)])
crown = spline([(0,143),(37,149),(92,141),(126,138),(171,146),(190,142),
                (226,130),(264,106),(308,94),(355,90),(387,87),(418,80),(438,69),(443,51)])
opening = spline([(14,0),(31,.7),(74,.91),(115,.94),(149,.83),(174,.63),(189,0)])
def lip(z):
    return asin(max(0,min(.98,opening(z))**.5))


def cap(z,a,side):
    # Roll around the last, with a raised heel counter and a narrow, rounded toe.
    top = crown(z)
    floor = sole(z)+14
    roll = (1-max(0,cos(a))**.82)
    depth = (top-floor)*(.61-.33*exp(-((z-32)/97)**2))
    return (side*width(z)*sin(a), top-depth*roll, z)


def heel_curve(x,y,z):
    # The back of the last curves inwards both at the welt and at the ankle.
    return x,y,z+max(0,1-z/68)**2*(.0033*(y-78)**2-2)


def upper(z,u,side):
    a = lip(z)
    if u<=1:
        return heel_curve(*cap(z,a+(pi/2-a)*u,side))
    x,h,_ = cap(z,pi/2,side)
    r = u-1
    return heel_curve(x*(1-.056*r*r),h+(sole(z)+12-h)*r,z)


def on_top(x,z):
    return cap(z,asin(min(1,abs(x)/width(z))),1)[1]


def leather():
    cross = 12 if high else 5
    zs = (eased(7 if high else 3,0,14)[:-1] + eased(28 if high else 8,14,189)[:-1]
          + eased(46 if high else 15,189,443))
    for s in (-1,1):
        grid('Patent quarter and toe', [[upper(z,u,s) for u in ramp(cross)+[1.42,1.8,2]] for z in zs], 0, reverse=s==1)
    rim = [upper(z,0,s) for s in (1,-1) for z in (eased(33 if high else 10,14,189) if s==1 else eased(33 if high else 10,189,14))[:-1]]
    grid('Sock lining', [[(x*scale,h*(1-v)+54*v,z) for x,h,z in rim]
                         for scale,v in [(1,0),(.94,.09),(.82,1),(0,1)]], 4, True, True)
    tube('Collar roll', rim+[rim[0]],3.5,9,7 if high else 4)
    if not high:
        return
    for s in (-1,1):
        for f in (.15,.245):
            path = [upper(z,f,s) for z in ramp(39,21,178)]
            path = [(x+s*.68,y+.47,z) for x,y,z in path]
            stitches('Collar stitch',path,11,.52)
    # Twin sewn lines down the heel stay.
    for s in (-1,1):
        for dx in [9,13]:
            tube('Backstay edge',[heel_curve(s*(dx+9*(1-v)**3),49+92*v,-.15+.009*(dx+9*(1-v)**3)**2) for v in ramp(15)],.85,9)
    grid('Backstay', [[heel_curve(x,h,-.86+.008*x*x) for x in ramp(6,-w,w)] for h in ramp(18,48,142) for w in [13+9*((142-h)/94)**3]],10)
    for s in (-1,1):
        for y in range(52,141,5):
            tube('Heel stitch', [heel_curve(s*w,h,-1.44+.008*w*w) for h in [y,y+3.1] for w in [9.3+9*((142-h)/94)**3]], .59,11,4)


def panel(u,v):
    # u is across the vamp, v is along it. Curved apron corners on both ends.
    z = 173+v*226+u**4*(11*(1-v)**4-41*v**4)
    x = u*(55+11*sin(pi*v*.96)-12*v**3)
    return x,on_top(x,z)+4+9*(1-u*u)*(1-v)**3,z


def apron():
    n,m = (24,32) if high else (8,11)
    us,vs = ramp(n,-1,1),ramp(m)
    grid('Quilted velvet vamp',[[panel(u,v) for u in us] for v in vs],1,reverse=True)
    path = ([panel(u,0) for u in us[:-1]]+[panel(1,v) for v in vs[:-1]]
          + [panel(u,1) for u in us[::-1][:-1]]+[panel(-1,v) for v in vs[::-1]])
    grid('Moc toe wall', [path,[(x,y-10,z) for x,y,z in path]],5,True)
    tube('Hand rolled apron cord',path+[path[0]],3.35,5,8 if high else 4)
    if high:
        inner = [panel(u*.96,.015) for u in us[:-1]]+[panel(.96,v*.97+.015) for v in vs[:-1]]
        inner += [panel(u*.96,.985) for u in us[::-1][:-1]]+[panel(-.96,v*.97+.015) for v in vs[::-1]]
        tube('Inner braid',[(x,y+.8,z) for x,y,z in inner+[inner[0]]],1.18,11,5)


def trim():
    # Saddle curves down and back to the heel. A patent return covers each ring.
    for s in (-1,1):
        def strap(u,v):
            z = 268+u*(10+13*v)-22*v
            x = min(1,.70+.30*sin(1.57*min(1,v*1.85)))
            y = on_top(width(z)*x,z)
            if v>.54:
                y -= (v-.54)*22
            depth = max(0,1-v/.54)
            return s*(width(z)*x+3),y+3+14*depth**2,z
        ts = ramp(16 if high else 5)
        grid('Folded saddle',[[strap(u,v) for u in ramp(6 if high else 2,-1,1)] for v in ts],10)
        # Extend both edges back until they meet the collar and welt.
        def seam(v):
            z=85+138*v
            return s*(width(z)*(1-.032*(1-v)**3)+2),sole(z)+15+40*(1-(1-v)**3),z
        path = [seam(v) for v in ramp(22 if high else 5)]
        path += [strap(v,1) for v in ramp(9 if high else 3,-1,1)[1:]]
        path += [strap(1,v) for v in ts[::-1][1:]]
        tube('Quarter piping',path,1.5,9,6 if high else 3)
        tube('Tab edge',[strap(-1,v) for v in ts],1.1,9,5 if high else 3)
        if high:
            for inset in (2.1,4.1):
                path = [(x+.2*s,y+inset,z) for x,y,z in [seam(v) for v in ramp(34)]]
                path.extend((x+s*.62,y+inset,z) for x,y,z in [strap(u,1) for u in ramp(10,-1,.91)])
                path.extend((x+s*.63,y+.72,z-inset) for x,y,z in [strap(1,v) for v in ts[::-1]])
                stitches('Double saddle stitch',path,11,.64)
        def metal(x,dz,h):
            z = 266+dz
            return s*x,on_top(x,z)+h,z
        tube('Gold end ring',[metal(49+13.3*cos(a),14.5*sin(a),11.8) for a in ramp(36 if high else 12,0,2*pi)],3.2,2,10 if high else 5)
        # Wrap a wide tab back through the end ring.
        grid('Keeper return',[[metal(x,d,h) for d in ramp(6 if high else 2,-9,9)]
                             for x,h in [(69,7),(65,14),(62,17),(58,18),(56,16),(55,12),(57,7),(63,4)]],10,reverse=s==-1)
        # An interwoven pair of polished, gently tapering bars. Their eyes
        # encircle the inner chords of the two end rings.
        tube('Gold keeper eye',[metal(35+6.1*cos(a),1.8*sin(a),12+5.8*sin(a)) for a in ramp(26 if high else 8,0,2*pi)],2.8,2,8 if high else 4)
    for s in (-1,1):
        path=[]
        for t in ramp(26 if high else 8,-1,1):
            x = 38*t
            dz = s*4.7*(1-t*t)+3.6*t
            path.append((x,on_top(x,266+dz)+12.9+3.7*(1-t*t)+s*3*t,266+dz))
        tube('Twisted bit',path,2.97,2,10 if high else 5)


def couture():
    # Tailor's copy. For mobile the same honeycomb is evaluated per pixel,
    # reserving geometry for the silhouette, binding, saddle and bit.
    size = 30
    cells,polys,stitches,faces = [],[],[],[]
    def patch(x,z,h):
        return (x,on_top(x,z)+4.6+h+8.9*(1-(x/62)**2)*max(0,(399-z)/226)**3,z)
    for j in range(11):
        for i in range(-3,4):
            cx = size*(i+.5*(j%2))
            cz = 181+j*size*.8660254
            if abs(cx)+12>55+10*sin((cz-173)*pi/226)-10*((cz-173)/226)**3 or cz+17>398-25*(cx/53)**4 or cz-17<173:
                continue
            corners = [(cx+size*.57735*sin(pi*k/3),cz+size*.57735*cos(pi*k/3)) for k in range(7)]
            for k in range(6):
                x1,z1 = corners[k]
                x2,z2 = corners[k+1]
                offset = len(cells)
                for r,lift in [(1,0),(.87,1.25),(.56,2.03),(.02,2.4)]:
                    cells.extend([patch(cx+r*(x-cx),cz+r*(z-cz),lift) for x,z in [(x1,z1),(x2,z2)]])
                for a in range(offset,offset+6,2):
                    polys.append((a,a+1,a+3,a+2))
                if k<3:
                    for t in [.055,.39,.72]:
                        start = len(stitches)
                        for v in [t,t+.225]:
                            for a in ramp(4,0,2*pi)[:-1]:
                                x,z = x1+(x2-x1)*v,z1+(z2-z1)*v
                                stitches.append(patch(x+.41*cos(a)*(z1-z2)/15,z+.41*cos(a)*(x2-x1)/15,.72+.35*sin(a)))
                        for m in range(4):
                            a,b = start+m,start+(m+1)%4
                            faces.append((a,b,b+4,a+4))
    mesh('Padded velvet cells',cells,polys,1)["studio_only"] = True
    mesh('Hand quilting stitches',stitches,faces,6)['studio_only'] = True


def pattern(detail):
    global high
    high = detail
    leather()
    outsole(high,width,sole)
    apron()
    trim()


if __name__ == '__main__':
    build('Sprague', palette, pattern, couture)
