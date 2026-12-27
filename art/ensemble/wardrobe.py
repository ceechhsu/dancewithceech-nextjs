"""Groove District / Blender 4.5. Local Y is up and +Z faces the mirror."""
import bpy
from math import sin,cos,pi,tau
from pathlib import Path
import gzip, struct, sys
from mathutils import Vector

DIR=Path(__file__).resolve().parent
PROJECT=DIR/'Groove-Wardrobe.blend'
LIBRARY=DIR.parent.parent/'district/ensemble.bin'
PREFIX=0xD7C10000
# Slots: cloth, binding, piping, shadow, highlight, secondary, feather.
derbies=[
 ('Black','242329 121217 45424a 100f14 76727a 303037 fff5d8'),
 ('White','f8f4e9 cec8ba fffef9 928779 e6dfcf fffffb 342d2d'),
 ('Brown','80442a 42201b b67747 29150f e5ac68 68311d fff1cc'),
 ('Purple','7631b6 351455 bc85ea 230d3b e3baff 501881 fff2de')]
fig='7031c4 2d155c e4b6ff 140f23 f9f3ff b563f6 fcf36c'
sport='196adc 16284b f8ffff 121729 85f5e3 128eb2 ffffec'
gold='ed9826 492025 ffec88 23131a fff5d8 994521 ffffff'
V=[]; F=[]; D=[]
def grid(rows,dye,loop=True):
    start=len(V)
    w=len(rows[0])
    for row in rows:
        assert len(row)==w
        V.extend(row)
    for j in range(len(rows)-1):
        for k in range(w if loop else w-1):
            a=start+w*j+k; b=start+w*j+(k+1)%w
            F.append((a,b,b+w,a+w))
            D.append(dye)

def loft(profile,dye,n=16,warp=None):
    rings=[]
    for j,(y,x,z,*offset) in enumerate(profile):
        row=[]
        for i in range(n):
            t=i*tau/n
            pt=(x*sin(t),y,z*cos(t)+(offset[0] if offset else 0))
            row.append(warp(pt,t,j) if warp else pt)
        rings.append(row)
    grid(rings,dye)

def pipe(points,r,dye,n=4):
    points=list(map(Vector,points))
    rows=[]
    for j,p in enumerate(points):
        d=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
        u=d.cross(Vector((0,0,1) if abs(d.z)<.92 else (0,1,0))).normalized()
        v=d.cross(u)
        rows.append([tuple(p+r*(u*cos(i*tau/n)+v*sin(i*tau/n))) for i in range(n)])
    grid(rows,dye)

def materials(obj,title,colors):
    for i,h in enumerate(colors.split()):
        mat=bpy.data.materials.new(f'{title} • {i}')
        mat.diffuse_color=tuple((int(h[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,)
        mat.roughness=.86 if i==0 else .54
        obj.data.materials.append(mat)

def finish(key,title,x,z,palette):
    mesh=bpy.data.meshes.new(title)
    mesh.from_pydata(V,[],F)
    mesh.update()
    obj=bpy.data.objects.new(title,mesh)
    bpy.context.collection.objects.link(obj)
    obj.rotation_euler.x=pi/2
    obj.location=(x,0,z)
    obj['wardrobe']=key
    materials(obj,title,palette)
    for p,d in zip(mesh.polygons,D):
        p.material_index=d
        p.use_smooth=True
    V.clear();F.clear();D.clear()
    return obj

def derby():
    # Steam-blocked dome, rolled grosgrain brim, bow and spotted plume.
    loft([(.055,.161,.19),(.123,.16,.19),(.176,.158,.187),
          (.208,.15,.178),(.234,.131,.153),(.255,.102,.116),(.266,.064,.071),
          (.271,.033,.037),(.272,.001,.001)],0,20)
    def curl(p,t,j):
        return p[0],p[1]+sin(t)**2*[0,.018,.033,.04,.04,.034,.02,0][j],p[2]
    loft([(.068,.143,.172),(.055,.203,.226),(.054,.221,.244),(.056,.226,.249),
          (.064,.221,.245),(.065,.214,.24),(.064,.204,.227),(.075,.145,.172)],0,24,curl)
    loft([(.055,.227,.25),(.066,.229,.252),(.074,.226,.249),(.074,.219,.243),(.063,.216,.24)],2,24,
         lambda p,t,j:(p[0],p[1]+.04*sin(t)**2,p[2]))
    loft([(.069,.164,.194),(.073,.166,.196),(.116,.165,.195),(.12,.161,.191)],1,20)
    # Bow sits on the wearer's left.
    def side(y,z,x=0):
        return (.167+x-2.35*z*z,y,z)
    for s in [-1,1]:
        grid([[side(.094+u*(.014+.012*t),s*t*.076,.012+.007*sin(t*pi)+.004*u*u)
              for u in [-1,0,1]] for t in [0,.5,1]],5,False)
    grid([[side(y,z,.027) for z in [-.012,.012]] for y in [.074,.114]],1,False)
    for shift,height,width,dye in [(-.026,.108,.016,3),(.004,.086,.013,6),(.022,.066,.012,1)]:
        def plume(t,u):
            return (.169+.026*t+.004*(1-abs(u)),.113+t*height,-t*.05+t*shift+u*width*sin(pi*t)**.65)
        grid([[plume(t,u) for u in [-1,0,1]] for t in [0,.21,.5,.8,1]],dye,False)
        if dye==1:
            for t,u in [(.28,-.5),(.44,.48),(.56,-.52),(.71,.29)]:
                x,y,z=plume(t,u)
                grid([[(x+.003,y+j*.003,z+k*.002) for k in [-1,1]] for j in [-1,1]],6,False)
    obj=finish(1,'Derby • Black',-.9,1.6,derbies[0][1])
    for j,(name,palette) in enumerate(derbies[1:],1):
        alt=obj.copy();alt.data=obj.data.copy();alt.data.materials.clear()
        alt.name='Derby • '+name
        materials(alt,name,palette)
        for p,q in zip(alt.data.polygons,obj.data.polygons):p.material_index=q.material_index
        alt.location.x+=.6*j
        del alt['wardrobe']
        bpy.context.collection.objects.link(alt)

def top_hat():
    loft([(.065,.161,.185),(.148,.157,.184),(.246,.156,.182),
          (.34,.163,.19),(.345,.16,.186),(.346,.149,.17),(.346,.001,.001)],0,20)
    loft([(.067,.148,.17),(.061,.216,.245),(.066,.239,.268),(.075,.237,.265),(.075,.156,.186)],
         0,20,lambda p,t,j:(p[0],p[1]+sin(t)**2*[0,.038,.054,.054,0][j]-.019*cos(t)**2*(j in [1,2,3]),p[2]))
    loft([(.064,.24,.269),(.078,.24,.269),(.079,.234,.262)],5,24,
         lambda p,t,j:(p[0],p[1]+.054*sin(t)**2-.019*cos(t)**2,p[2]))
    loft([(.071,.165,.192),(.153,.161,.19)],1,24)
    for s in [-1,1]:
        grid([[(.173+.008*sin(t*pi)-.011*t*t,.135+u*(.014+.017*t),s*.077*t)
              for u in [-1,0,1]] for t in [0,.5,1]],5,False)
    grid([[(.185,y,z) for z in [-.017,.017]] for y in [.116,.151]],1,False)
    for dz,w,h,d in [(-.063,.016,.092,3),(-.023,.029,.083,6),(.007,.012,.058,3)]:
        grid([[(.167+.017*t+.004*(1-abs(u))+.06*dz,.145+t*h,dz*t+u*w*sin(pi*t)**.72)
              for u in [-1,0,1]] for t in [0,.28,.68,.92,1]],d,False)
    for j in range(4):
        for s in [-1,1]:
            grid([[(.182+i*.001,.153+j*.011+i*.002,s*.006+.002*k) for k in [-1,1]] for i in [-1,1]],4,False)
    colors=derbies+[('Blue','1645b8 121e59 6687ff 070b22 e7eeff 163482 ffffff')]
    def plume(c):return ' '.join(c.split()[:4]+['fff9ed',c.split()[5],'ec3225'])
    obj=finish(10,'Top hat • Black',-1.2,2.11,plume(colors[0][1]))
    for j,(name,palette) in enumerate(colors[1:],1):
        alt=obj.copy();alt.data=obj.data.copy();alt.data.materials.clear()
        alt.name='Top hat • '+name
        materials(alt,'Formal '+name,plume(palette))
        for p,q in zip(alt.data.polygons,obj.data.polygons):p.material_index=q.material_index
        alt.location.x+=.6*j
        del alt['wardrobe']
        bpy.context.collection.objects.link(alt)

def hats():
    crown=[(.05,.158,.19),(.143,.159,.19),(.181,.144,.174),(.211,.11,.13),(.228,.066,.081),(.234,.012,.014)]
    loft(crown,0,24)
    loft([(.05,.161,.193),(.063,.162,.194)],1,24)
    for i in range(6):
        t=(i+.5)*tau/6
        pipe([(x*sin(t),y,z*cos(t)) for y,x,z in crown],.0025,5,4)
    loft([(.228,.019,.019),(.239,.017,.017),(.243,.001,.001)],1,12)
    def bill(t,d,h):
        return .153*t,.085-t*t*.033-d*.017+h,.094+d*(.215-.158*t**4)
    for a,b,dye in [(0,.012,1),(.012,.016,2)]:
        grid([[bill(i/10,d,h) for i in range(-10,11)] for d,h in [(0,a),(1,a),(1,b),(0,b)]],dye,False)
    pipe([bill(i/10,.935,.016) for i in range(-10,11)],.002,5)
    finish(2,'Six-panel • curved visor',-.9,1,fig)
    loft([(.07,.169,.198),(.167,.155,.184),(.202,.146,.172),(.211,.135,.155),(.217,.001,.001)],0,20)
    loft([(.086,.171,.201),(.12,.165,.194)],1,24)
    loft([(.092,.166,.2),(.046,.207,.24),(.032,.221,.253)],0,20)
    loft([(.032,.222,.254),(.039,.22,.252)],2,24)
    for j in range(2):
        loft([(.042+j*.009+h,.212-j*.01-h*.6,.244-j*.01-h*.6) for h in [0,.003]],5,24)
    finish(3,'Bucket • quilted brim',-.3,1,sport)

def runners():
    # Wide toe box with a raised tip, dual-density midsole and rubber heel.
    def last(p,t,j):
        return p[0]*(1+.13*cos(t)),p[1]+.022*max(0,cos(t))**6,p[2]
    for a,b,d in [(-.132,-.114,3),(-.114,-.085,2),(-.085,-.073,5)]:
        loft([(a,.096,.196,.071),((a+b)/2,.102,.2,.071),(b,.1,.199,.071)],d,18,last)
    loft([(-.131,.001,.001,.071),(-.132,.096,.196,.071)],3,18,last)
    loft([(-.076,.1,.198,.071),(-.038,.097,.193,.073),(-.008,.094,.165,.051),
          (.031,.087,.131,.017),(.067,.082,.102,.001),(.07,.066,.08)],0,18,last)
    loft([(.038,.089,.108),(.065,.089,.106),(.079,.078,.09)],1)
    for s in [-1,1]:
        def wing(y,z):
            return (s*(.103-.98*(z-.083)**2-.077*(y+.045)),y,z)
        grid([[wing(y,z) for y,z in row] for row in [
            [(-.073,-.057),(-.045,-.056),(.018,-.038)],
            [(-.068,.041),(-.04,.028),(-.015,.045)],
            [(-.046,.135),(-.026,.134),(-.017,.132)]]],1,False)
        for j in range(2):
            pipe([wing(-.057,.012+j*.03),wing(-.019,.034+j*.03)],.007,4)
        pipe([(s*.047,.068,.099),(s*.056,.009,.185),(s*.071,-.018,.19)],.007,1)
    grid([[(x,y,z) for x in [-.047,.047]] for y,z in [(-.01,.195),(.055,.122),(.092,.089)]],5,False)
    for j in range(4):
        pipe([(-.052,.065-j*.017,.112+j*.023),(0,.067-j*.017,.126+j*.023),(.052,.056-j*.017,.12+j*.023)],.006,2)
    pipe([(0,.031,-.11),(0,.095,-.12),(0,.086,-.083)],.012,4)
    finish(4,'Runner • cross lace',.3,1,sport)
    loft([(.014,.089,.126,.022),(.117,.098,.108),(.147,.095,.103),(.15,.07,.076)],0)
    loft([(.096,.101,.114),(.123,.102,.114)],1)
    loft([(.133,.099,.11),(.145,.098,.107)],2)
    for j in range(2):pipe([(-.06,.084+j*.026,.102),(0,.084+j*.026,.123),(.06,.084+j*.026,.102)],.008,2)
    finish(5,'High-top • ankle guard',.9,1,gold)

def jackets():
    shell=[(-.056,.24,.165),(.012,.25,.168),(.057,.272,.179),(.11,.261,.167),
           (.24,.243,.156),(.412,.269,.182),(.517,.289,.18),(.594,.293,.147),
           (.643,.242,.12),(.703,.122,.108),(.71,.073,.08)]
    loft(shell,0,24)
    for y,h,x,z,d in [(-.057,.065,.252,.171,1),(-.041,.011,.254,.173,2),
                      (.643,.072,.157,.138,1),(.702,.014,.159,.14,2)]:
        loft([(y,x,z),(y+h,x,z)],d,18)
    def point(i,t,k=1.03):
        y,x,z=shell[i]
        return k*x*sin(t),y,z*k*cos(t)
    for s in (-1,1):
        grid([[point(i,s*t) for t in [.78,1.3,1.57,2,2.36]] for i in range(1,8)],5,False)
        for angle in [.78,2.36]:
            pipe([point(i,s*angle,1.05) for i in range(1,9)],.005,2)
        pipe([point(i,s*t,1.05) for i,t in [(2,.38),(3,.48),(4,.72)]],.012,1)
        # Chest chevrons follow both breast and shoulder.
        grid([[point(i,s*t,1.045) for t in [.05,.45,.81,1.17]] for i in [6,7]],1,False)
    pipe([(0,y,z+.006) for y,x,z in shell[:-1]],.011,1)
    pipe([(0,y,z+.014) for y,x,z in shell[:-1]],.004,2)
    finish(6,'Track • panelled shell',-.83,.04,sport)
    loft([(-.42,.084,.087),(-.34,.098,.102),(-.24,.105,.112),(-.135,.113,.125),
          (-.066,.118,.125),(.013,.105,.11),(.069,.069,.07),(.084,.001,.001)],0,16)
    for y,h,d in [(-.199,.067,1),(-.178,.013,2),(-.124,.011,2)]:
        loft([(y,.115,.128),(y+h,.117,.131)],d,16)
    finish(7,'Track • sleeve',.82,.49,sport)
    loft([(-.344,.067,.068),(-.276,.081,.083),(-.245,.077,.078),(-.197,.087,.088),
          (-.096,.1,.099),(-.026,.097,.098),(.04,.089,.09),(.068,.01,.01)],0,16)
    loft([(-.363,.069,.072),(-.293,.075,.079)],1,16)
    loft([(-.343,.071,.075),(-.332,.074,.077)],2,16)
    finish(8,'Track • cuff',.82,.04,sport)
    loft([(-.255,.298,.198),(-.012,.28,.193),(.086,.279,.189),(.236,.253,.166)],0,20)
    loft([(-.254,.301,.201),(-.241,.3,.2)],2,24)
    for s in (-1,1):
        grid([[(s*x,y,z),(s*u,y,v)] for y,x,z,u,v in [
            (.115,.01,.19,.03,.19),(.41,.074,.19,.157,.166),
            (.535,.094,.18,.218,.137),(.56,.099,.18,.159,.166),
            (.588,.103,.168,.212,.135),(.672,.102,.122,.153,.11)]],1,False)
        pipe([(s*.022,.12,.194),(s*.16,.53,.174),(s*.211,.539,.146)],.005,2)
        for j in range(3):
            x=.068*s;y=.024-j*.08
            pipe([(x,y,.183),(x,y,.202)],.014,2,8)
    finish(9,'Gala • double breasted',-.03,.04,gold)

def oxford():
    # Cross sections taken from heel to toe. The upper is cut with two curved
    # seams so the white vamp meets the black heel and pointed toe exactly.
    last=[(-.133,.006,-.007),(-.124,.058,.036),(-.095,.084,.053),
          (-.025,.089,.056),(.035,.083,.078),(.072,.083,.085),
          (.108,.088,.043),(.154,.096,.001),(.204,.093,-.023),
          (.247,.077,-.032),(.287,.048,-.046),(.304,.0001,-.058)]
    def shape(z):
        for (a,w,h),(b,W,H) in zip(last,last[1:]):
            if z<=b+.00001:
                t=(z-a)/(b-a)
                return w+t*(W-w),h+t*(H-h)
        raise ValueError(z)
    def floor(z):
        return -.081-.027*max(0,1-abs(z-.166)/.16)+.019*max(0,z-.21)/.094
    def surface(u,z,lift=0):
        w,h=shape(z)
        return ((w+lift)*sin(u),floor(z)+(h-floor(z)+lift)*max(0,cos(u))**.65,z)
    def saddle(u):return .136-.173*(abs(u)/(pi/2))**1.35
    def wing(u):return .171+.051*sin(abs(u)*2.65)-.039*(u/(pi/2))**2
    def fixed(z):return lambda u:z
    def strip(seq,dye):
        grid([[surface(i*pi/16,f(i*pi/16)) for i in range(-8,9)] for f in seq],dye,False)
    def between(a,b,t):return lambda u:a(u)*(1-t)+b(u)*t
    strip([fixed(-.133),fixed(-.124),fixed(-.095),fixed(-.04),
           between(fixed(-.04),saddle,.45),between(fixed(-.04),saddle,.72),saddle],0)
    strip([saddle,between(saddle,wing,.24),between(saddle,wing,.64),wing],2)
    strip([wing,between(wing,fixed(.247),.6),fixed(.247),fixed(.287),fixed(.304)],0)
    # Separate welt and heel block leave an open arch.
    for s in [-1,1]:
        grid([[(s*(w+.006),floor(z)+h,z) for z,w,_ in last] for h in [.001,-.016]],1,False)
    grid([[(s*(w+.006),floor(z)-.016,z) for z,w,_ in last] for s in [-1,1]],3,False)
    loft([(-.13,.081,.061,-.068),(-.128,.086,.064,-.068),(-.081,.086,.064,-.068)],3,14)
    loft([(-.13,.001,.001,-.068),(-.13,.081,.061,-.068)],3,14)
    # Eye stays, folded tongue and five black laces.
    grid([[(s*w,y,z) for s in [-1,1]] for z,w,y in [(.048,.037,.095),(.083,.039,.088),(.137,.04,.021)]],2,False)
    for s in [-1,1]:
        grid([[(s*x,y,z) for x,y in pair] for z,pair in [
            (.048,[(.017,.098),(.056,.064)]),(.083,[(.018,.092),(.062,.051)]),
            (.137,[(.022,.029),(.062,.004)])]],0,False)
    for j in range(5):
        z=.074+j*.014; y=.098-.015*j
        pipe([(-.044,y-.02,z),(0,y+.003,z+.004),(.044,y-.02,z)],.0044,3,5)
    for fn,offset in [(wing,.01),(saddle,-.012)]:
        for j in range(-8,9):
            u=j*.166
            z=fn(u)+offset
            grid([[surface(u+t*.026,z+d*.0026,.0035) for t in [-1,1]] for d in [-1,1]],4,False)
    finish(11,'Tinsley • spectator wingtip',.55,.56,'18171d 333037 fffaf3 0e0c12 b9a89b 777581 ffffff')

def loafer():
    # Patent leather quarters with a softer, honeycomb-quilted moccasin inset.
    profile=[(-.126,.014,.044),(-.108,.074,.051),(-.048,.086,.046),
             (.041,.084,.025),(.09,.088,.014),(.161,.098,-.019),
             (.218,.091,-.026),(.263,.066,-.029),(.289,.034,-.05),(.292,.0001,-.062)]
    def sole(z):return -.082-.029*max(0,1-abs(z-.16)/.14)+.022*max(0,z-.22)/.072
    def arch(x,z):return .085-.117*min(1,max(0,(z-.062)/.17))-.014*(x/.075)**2
    grid([[(w*sin(i*pi/12),sole(z)+(h-sole(z))*max(0,cos(i*pi/12))**.58,z)
           for i in range(-6,7)] for z,w,h in profile],0,False)
    for s in [-1,1]:
        grid([[(s*(w+.005),sole(z)+h,z) for z,w,_ in profile] for h in [.003,-.014]],3,False)
    grid([[(s*(w+.005),sole(z)-.014,z) for z,w,_ in profile] for s in [-1,1]],3,False)
    loft([(-.132,.002,.002,-.065),(-.131,.079,.063,-.065),(-.08,.081,.062,-.065)],3,12)
    rows=[(.047,.063),(.084,.065),(.139,.069),(.192,.072),(.23,.063),(.249,.046),(.264,.0001)]
    grid([[(w*t,arch(w*t,z),z) for t in [-1,-.5,0,.5,1]] for z,w in rows],1,False)
    for s in [-1,1]:
        grid([[(s*w,arch(w,z),z),(s*(w+.006),arch(w,z)-.066,z)] for z,w in rows],1,False)
        pipe([(s*w,arch(w,z),z) for z,w in rows],.004,5)
        # Polished keeper strap.
        grid([[(s*x,y,z) for x,y in [(.083,-.026),(.08,.012),(.057,.049)]] for z in [.075,.11]],0,False)
        pipe([(s*(.047+.016*cos(i*pi/4)),.042-.01*sin(i*pi/4),.135+.014*sin(i*pi/4)) for i in range(9)],.005,2,5)
    pipe([(-.041,.045,.135),(-.023,.052,.138),(0,.056,.134),(.023,.052,.131),(.041,.045,.135)],.0065,2,6)
    for j in range(6):
        for i in range(-1,2):
            cx=i*.038+(-1)**j*.009
            cz=.072+j*.032
            if j==5 and abs(cx)>.04:continue
            start=len(V)
            V.append((cx,arch(cx,cz)+.006,cz))
            for k in range(6):
                t=(k+.5)*pi/3
                x=cx+.0205*cos(t);z=cz+.0205*sin(t)
                V.append((x,arch(x,z)+.001,z))
                F.append((start,start+1+(k+1)%6,start+1+k))
                D.append(4)
    finish(12,'Sprague • quilted loafer',.13,.56,'592382 300835 ffe19a 15131a 491459 9151aa fffafa')

def basics():
    # A plain combed cotton crew neck. The shell and sleeves are in the
    # same rest pose as the jackets so the same Blender actions drive both.
    cotton='fffefb e2e0da f6f5f1 af6349'
    loft([(-.092,.263,.181),(-.079,.263,.181),(-.02,.264,.181),
          (.058,.269,.177),(.092,.262,.172),(.133,.267,.176),(.252,.244,.159),
          (.418,.259,.178),(.518,.278,.166),(.595,.28,.14),(.646,.24,.115),
          (.676,.175,.105),(.692,.125,.1)],0,20)
    loft([(-.093,.263,.181),(-.089,.265,.183),(-.074,.265,.183),(-.072,.263,.181)],2,20)
    loft([(.684,.15,.106),(.692,.145,.11),(.704,.118,.099),(.705,.092,.088)],2,20)
    finish(13,'Cotton • crew neck',-1.94,.04,cotton)
    loft([(-.435,.035,.039),(-.406,.073,.074),(-.342,.077,.077),
          (-.261,.085,.087),(-.16,.094,.094),(-.12,.092,.093)],3,12)
    loft([(-.236,.102,.106),(-.22,.103,.107),(-.17,.107,.111),(-.093,.11,.118),
          (.01,.105,.109),(.055,.079,.081),(.08,.02,.021)],0,12)
    # Close the crown so Face view cannot see through the short sleeve.
    F.append(tuple(range(len(V)-12,len(V))))
    D.append(0)
    loft([(-.224,.103,.109),(-.236,.105,.109),(-.237,.085,.084)],2,12)
    finish(14,'Cotton • short sleeve',-1.47,.49,cotton)
    loft([(-.375,.044,.044),(-.3,.051,.052),(-.2,.065,.066),(-.106,.082,.078),
          (-.03,.079,.077),(.008,.075,.072),(.04,.052,.049),(.057,.004,.004)],3,12)
    finish(15,'Cotton • forearm',-1.47,.12,cotton)
    # The sole follows the arch, with a split strap wrapping
    # over the instep and five toes tapering away from the big toe.
    # Mirror at bind time instead of downloading a second copy.
    def shoe(pt,t,j):
        x,y,z=pt
        # Extra width near both ends supports the heel and outside toes.
        x*=1+.39*cos(t)**2
        arch=max(0,1-abs(z-.045)/.104)
        return x+max(0,-x)*.16*arch,y+.006*max(0,cos(t))**6,z
    loft([(-.132,.001,.001,.074),(-.132,.085,.186,.074),(-.128,.092,.192,.074),
          (-.102,.093,.191,.074),(-.096,.09,.19,.074),(-.096,.001,.001,.074)],0,20,shoe)
    loft([(-.112,.093,.192,.074),(-.106,.094,.192,.074)],1,20,shoe)
    loft([(-.096,.062,.065,-.019),(-.079,.068,.071,-.019),(-.01,.057,.065),
          (.052,.054,.061),(.109,.053,.061),(.144,.056,.063)],3,12)
    # Ellipsoid sections along the foot, under the strap.
    sections=[(-.09,.017,-.062),(-.068,.051,-.022),(.008,.067,.03),
              (.066,.061,.016),(.111,.07,-.004),(.154,.078,-.028),
              (.175,.079,-.039),(.194,.064,-.046),(.197,.025,-.062)]
    grid([[(-w*sin(t*tau/12),-.096+(h+.096)*(.5+.5*cos(t*tau/12)),z)
           for t in range(12)] for z,w,h in sections],3)
    for x,r,z in [(-.055,.021,.231),(-.018,.016,.235),
                  (.012,.015,.225),(.04,.014,.216),(.064,.012,.207)]:
        grid([[(x-r*sin(t*tau/8)*m,-.073+r*cos(t*tau/8)*m,
                .165+(z-.165)*u) for t in range(8)]
              for u,m in [(0,.62),(.45,1),(.73,1),(.95,.61),(1,.07)]],3)
    pivot=-.034
    pipe([(pivot,-.096,.202),(pivot,-.032,.172)],.008,2,6)
    for s in (-1,1):
        # Flatten each tube into a low-profile thong. Its outer edges
        # meet the sole instead of terminating at the ankle.
        strip=[(pivot,-.028,.173),(s*.038+pivot*.56,-.009,.135),
               (s*.063+pivot*.12,-.008,.098),(s*.071,-.027,.078),
               (s*.076,-.064,.062),(s*.078,-.097,.055)]
        grid([[(x+dx,y+dy,z+dz) for dx,dy,dz in
              [(0,-.004,-.016),(s*.004,.005,-.015),(s*.004,.006,.014),(0,-.003,.015)]]
              for x,y,z in strip],2)
    finish(16,'Pool • flip-flop',-1.79,1.,'1d2738 646c78 26354b af6349')

def export():
    old=gzip.decompress(LIBRARY.read_bytes())
    magic,bones,count,clips=struct.unpack_from('<4sHHH',old)
    assert magic==b'GDR1' and bones==13
    at=10; parts={}
    for i in range(count):
        key,n,length,hip=struct.unpack_from('<IHIB',old,at)
        end=at+11+12*n+2*length
        if key>>16!=PREFIX>>16:parts[key]=old[at:end]
        at=end
    for obj in bpy.context.scene.objects:
        if 'wardrobe' not in obj:continue
        key=PREFIX+obj['wardrobe']
        mesh=obj.data
        mesh.calc_loop_triangles()
        vertices={};indices=[]
        for tri in mesh.loop_triangles:
            for i in tri.vertices:
                indices.append(vertices.setdefault((i,tri.material_index),len(vertices)))
        data=bytearray(struct.pack('<IHIB',key,len(vertices),len(indices),0))
        for i,dye in vertices:
            v=mesh.vertices[i]
            data.extend(struct.pack('<3h3bHB',*[round(f*1000)*21 for f in v.co],
                                    *[round(f*31)*4 for f in v.normal],dye,255))
        data.extend(struct.pack('<%dH'%len(indices),*indices))
        parts[key]=data
    assert all(PREFIX+i in parts for i in range(1,17))
    raw=struct.pack('<4sHHH',magic,bones,len(parts),clips)+b''.join(parts.values())+old[at:]
    # Retain the legacy meshes and full animations within the mobile cap.
    from zopfli.gzip import compress
    packed=compress(raw,numiterations=20)
    print('Ensemble bytes:',len(packed))
    assert len(packed)<550000
    LIBRARY.write_bytes(packed)

if __name__=='__main__':
    if '--export' in sys.argv:
        bpy.ops.wm.open_mainfile(filepath=str(PROJECT))
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        derby(); top_hat(); hats(); runners(); jackets(); oxford(); loafer(); basics()
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    view=area.spaces.active
                    view.shading.color_type='MATERIAL'
                    view.region_3d.view_distance=4.45
                    view.region_3d.view_location=(0,0,1.22)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT),compress=True)
    export()
