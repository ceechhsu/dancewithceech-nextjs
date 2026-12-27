"""Groove District millinery · Blender 4.5 / bpy.
Build with python millinery.py. The --export flag reads existing Blender files
without regenerating them. Edit the master collections in mesh Edit Mode.
The local origin is the dancer's head joint. Y points up and Z points forward.
Reference photos: Bailey 1922 Derby, Nordstrom 2522359, and Ferrecci black wool
top hat, variant 47251904037103. The shapes and materials are procedural.
"""
from pathlib import Path
from math import cos, sin, pi, tau, sqrt
import gzip
import struct
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PALETTES = {
    'Black': '242328 15161a 28282c 0e0c10 49484e 1a1a1d',
    'White': 'f8f4e9 ddd6c9 fffef9 8c8075 e7e4de ede6de',
    'Brown': '80442a 4b241d 683422 2a150f a96b43 5a2e1d',
    'Purple': '7631b6 421861 672898 230d3b 9657c6 572079',
    'Blue': '1645b8 131e59 244495 090e27 4a72d3 192971',
}
PLUMES = '141418 fff6e1 de301f b8612a 343439 92160e f9f5ef'
NAMES = ('Felt', 'Grosgrain', 'Bound edge', 'Sweatband', 'Thread', 'Silk knot',
         'Onyx', 'Ivory', 'Vermilion', 'Amber quill', 'Graphite', 'Garnet', 'Lining')


def material_set(name):
    result = []
    for i, h in enumerate((PALETTES[name]+' '+PLUMES).split()):
        mat = bpy.data.materials.new(name+' · '+NAMES[i])
        mat.diffuse_color = tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
        mat.use_nodes = True
        tree = mat.node_tree
        shader = tree.nodes['Principled BSDF']
        shader.inputs['Base Color'].default_value = mat.diffuse_color
        shader.inputs['Roughness'].default_value = .91 if i == 0 else .4 if i in (1,2,5,12) else .61
        shader.inputs['Sheen Weight'].default_value = .17 if i == 0 else .10
        if i in (0,1,2,5):
            # Use object space so millinery fibres keep their scale on the crown and bow.
            coords = tree.nodes.new('ShaderNodeTexCoord')
            coords.location = (-905,-45)
            if i == 0:
                texture = tree.nodes.new('ShaderNodeTexNoise')
                texture.inputs['Scale'].default_value = 1000
                texture.inputs['Detail'].default_value = 3
                tree.links.new(coords.outputs['Object'], texture.inputs['Vector'])
            else:
                texture = tree.nodes.new('ShaderNodeTexWave')
                texture.wave_type = 'BANDS'
                texture.bands_direction = 'Y' if i == 5 else 'Z'
                texture.inputs['Scale'].default_value = 356
                tree.links.new(coords.outputs['Object'],texture.inputs['Vector'])
            texture.location = (-665,0)
            bump = tree.nodes.new('ShaderNodeBump')
            bump.location = (-390,0)
            bump.inputs['Strength'].default_value = .29
            bump.inputs['Distance'].default_value = .00019
            tree.links.new(texture.outputs['Fac'],bump.inputs['Height'])
            tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
        result.append(mat)
    return result


class Pattern:
    def __init__(self, name, finish):
        self.name, self.finish = name, finish
        self.vertices, self.faces = [], []

    def grid(self, rows, close=False, flip=False):
        start, w = len(self.vertices), len(rows[0])
        for j, row in enumerate(rows):
            assert len(row) == w
            self.vertices.extend(row)
            if not j:
                continue
            row0 = start+(j-1)*w
            for k in range(w if close else w-1):
                a, b = row0+k, row0+(k+1)%w
                quad = a,b,b+w,a+w
                self.faces.append(quad[::-1] if flip else quad)
        return self

    def tube(self, path, r, segments=5):
        rows = []
        path = [Vector(p) for p in path]
        a = Vector((0,1,0))
        for i,p in enumerate(path):
            tangent = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            if abs(a.dot(tangent))>.98:
                a = tangent.orthogonal()
            a = (a-tangent*a.dot(tangent)).normalized()
            b = tangent.cross(a)
            rows.append([p+r*(a*cos(t)+b*sin(t)) for t in angles(segments)])
        return self.grid(rows,True)

    def sew(self, path, radius=.53):
        for start, end in zip(path,path[1:]):
            p, q = Vector(start), Vector(end)
            self.tube([p.lerp(q,.09),p.lerp(q,.75)], radius, 4)
        return self

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([tuple(c*.001 for c in p) for p in self.vertices],[],self.faces)
        mesh['finish'] = self.finish
        mesh.materials.append(colors[self.finish])
        mesh.polygons.foreach_set('use_smooth',[True]*len(self.faces))
        mesh.update()
        obj = bpy.data.objects.new(self.name,mesh)
        obj.rotation_euler.x = pi/2
        collection.objects.link(obj)


def steps(n,low=0,up=1):
    return [low+(up-low)*i/n for i in range(n+1)]


def angles(n):
    return [j*tau/n for j in range(n)]


def ring(h,x,z,t):
    return (x*sin(t),h,z*cos(t))


def surface(name,finish,profile):
    Pattern(name,finish).grid([[ring(h,x,z,t) for t in angles(N)] for h,x,z in profile],True).build()


def block():
    if tall:
        rows = [(59,162,189),(73,162,189),(127,159,186),(180,157,184),
                (232,156.5,183.5),(285,159,186),(327,162.5,189.5),
                (337,163.4,190.4),(342,162.5,189.5),(345,160,187),
                (346,156,183),(346,151,178),(345,120,143),(344,70,84),
                (343,25,29),(343,.03,.03)]
    else:
        rows = [(59,163,192),(75,162,191),(111,161,190),(149,160,189),
                (165,159.6,188.5)]
        # A blocked bowler has near vertical quarters flowing into an oval dome.
        for a in steps(18,.074,pi/2-.00025):
            r = cos(a)**.81
            rows.append((165+110*sin(a),159.6*r,188.5*r))
    if not high:
        rows = [rows[i] for i in ([0,2,4,6,8,10,-1] if tall else [0,3,5,8,11,14,17,20,22])]
    surface('Blocked crown',0,rows)
    surface('Supple leather inner band',3,[(149,142,169),(81,142,169),
            (68,143,170),(60,146,172),(60,157,185)])
    if tall:
        # An ivory satin insert curves up into the crown inside the sweatband.
        surface('Ivory satin lining',12,[(324,.02,.02),(324,107,130),
                (320,137,161),(303,147,172),(221,147,174),(145,143,170)] if high
                else [(320,.02,.02),(320,143,170),(145,143,170)])
    elif high:
        surface('Lining',3,[(148,.02,.02),(148,144,170)])
    if high:
        surface('Sweatband flange',5,[(68,143,170),(66,141,168),(63,141,168),(61,144,171)])


def brim():
    # Shape defined as radial section of brim, with controlled rise at the ears
    # and a downward sweep at front and back of the top hat.
    def edge(t,f,dy=0):
        if tall:
            rise = 52*sin(t)**2-29*cos(t)**2-6*cos(t)
            y = 68+rise*(f*f*(2.1-1.1*f))+dy
            return ring(y,153+88*f,179+91*f,t)
        y = 67-23*f+14*f*f+12*f**6+37*sin(t)**2*f*f+dy
        return ring(y,153+77*f,178+77*f,t)
    section = [(0,-5),(.2,-5),(.42,-5),(.68,-5),(.82,-5),(.93,-5),(.995,-4),
               (1,0),(.994,4),(.92,5),(.82,5),(.7,5),(.54,5),(.36,5),(.14,5),(0,5)]
    if not high:
        section = [section[j] for j in (0,3,5,7,9,12,15)]
    Pattern('Swept brim',0).grid([[edge(t,f,h) for t in angles(N)] for f,h in section],True).build()
    # Binding hugs the roll all the way round, including the underside.
    binding = [(.9,-5.1),(.896,-5.7),(.91,-6.35),(.974,-6.35),(1.006,-5),
               (1.015,-2),(1.015,2),(1.006,5),(.974,6.35),(.91,6.35),(.896,5.7),(.9,5.1)]
    if not high:
        binding = [binding[i] for i in (1,4,7,10)]
    Pattern('Folded bias binding',2).grid([[edge(t,f,h) for t in angles(N)] for f,h in binding],True).build()
    if high:
        Pattern('Brim lockstitch',4).sew([edge(t,.925,6.4) for t in steps(230,0,tau)],.48).build()


def ribbon():
    y0, y1 = 72, (161 if tall else 122)
    x0, x1 = (166,161) if tall else (166,164)
    radius = lambda v: x0+(x1-x0)*v
    def around(v,d):
        x = radius(v)+d
        return y0+(y1-y0)*v, x, x+28
    hems = [(0,-3),(0,.3),(.02,1),(.045,.2),(.18,0),(.56,.27),(.94,.3),
            (.98,1),(1,.3),(1,-4)]
    surface('Grosgrain band',1,[around(v,d) for v,d in (hems if high else [hems[j] for j in (0,1,8,9)])])
    if high:
        for v in (.035,.953):
            Pattern('Selvedge',2).tube([ring(*around(v,.87),t) for t in steps(N,0,tau)],.65).build()
    cy = 119 if tall else 97
    span = 88 if tall else 79
    def facing(z, y, d):
        x = radius((y-y0)/(y1-y0))
        return (x*sqrt(1-(z/(x+28))**2)+d,y,z)

    def fold(s,t,u,outer=True):
        z = s*(9+span*t) + s*2.3*u
        half = (20+18.5*t) if tall else (14+9*t)
        y = cy+u*half+2*t*s+1.75*sin(pi*t)
        # Rounded raised wings fold into a shallow central pinch.
        depth = 8+8*sin(t*pi)+3*cos(u*3.7+t*.87)*(.92-t)-3*cos(2*pi*u)*(1-t)
        if not outer:
            depth = 3.6+2*sin(pi*t)
        return facing(z,y,depth)
    wings = Pattern('Pinched ribbon wings',1)
    rim = Pattern('Turned edges',2)
    uvals = steps(10 if high else 4,-1,1)
    for s in (-1,1):
        section = [(t,True) for t in steps(10 if high else 4)]
        section.extend([(1,False),(0,False)])
        wings.grid([[fold(s,t,u,outer) for u in uvals] for t,outer in section],flip=s<0)
        if high:
            for u in (-1,1):
                rim.tube([fold(s,t,u) for t in steps(14)],.75)
            rim.tube([fold(s,1,u) for u in uvals],.88)
    wings.build()
    if high:
        rim.build()
    knot = [(z,h) for z,h in [(-16,6),(-16,17),(-14,21),(-9,22),(0,23),(10,22),(14,21),(16,17),(16,6)]]
    Pattern('Silk knot',5).grid([[facing(z*(1+.093*u*u),cy+u*(24 if tall else 17),
          d+2.1*(1-u*u)) for z,d in knot] for u in steps(8 if high else 2,-1,1)],flip=True).build()



def trim():
    # Each vane is cupped toward the viewer. Individual barbs split away at the edges.
    if tall:
        fan = [(6,10,129,-61,18,0),(9,11,136,20,5,2),(11,8,105,-45,25,4),
               (8,11,101,-21,28,8),(8,11,92,5,15,11),(6,10,73,-8,16,15)]
    else:
        fan = [(6,10,107,-64,12,0),(10,6,110,-33,11,2),(6,10,99,-6,9,4),
               (7,10,74,-32,8,7),(6,10,52,-5,11,10)]
    bars = {}
    cy = 138 if tall else 109
    for j,(dye,highlight,height,lean,width,stack) in enumerate(fan):
        def at(t,u,depth=0):
            spread = width*max(0,sin(pi*t**1.24))**(.55 if j!=len(fan)-1 else .72)
            z = t*lean+u*spread*(1 if tall else 1.18)
            y = cy+height*t - .34*lean*u*spread/height
            x = 166+stack+(19 if tall else 15)*t+2.7*sin(pi*t)+(1-u*u)*1.6
            return x+depth,y,z
        vs = steps(15 if high else 7,.001,.999)
        us = steps(4 if high else 2,-1,1)
        Pattern('Plume %02d'%j,dye).grid([[at(t,u) for u in us] for t in vs],flip=True).build()
        if high:
            Pattern('Rachis %02d'%j,highlight).tube([at(t,0,.39) for t in steps(12,.02,.96)],.48,4).build()
            for s in (-1,1):
                for i in range(19):
                    t = .085+i*.042
                    length = min(.985-t,(.146+.034*sin(i*3.72+j)))
                    tint = highlight if (i+2*j)%4==0 else dye
                    part = bars.setdefault(tint,Pattern('Barbs · '+NAMES[tint],tint))
                    part.grid([[at(t+length*k+.011*w*(1-.65*k),
                                        s*(k**.85)*(1.11+.11*sin(i*2.33)),.51)
                                for w in (-1,1)] for k in (0,.56,.93,1)])
        if j == len(fan)-1:
            spots = Pattern('Guinea feather spots',7)
            for i in range(4):
                for s in (-1,1):
                    t = .20+.169*i+.045*s
                    u = s*(.50-.03*i)
                    spots.grid([[at(t+f*.040*cos(a),u+f*.225*sin(a),.92)
                                 for a in angles(9 if high else 5)] for f in (.02,1)],True)
            spots.build()
    for stalk in bars.values():
        stalk.build()


def pack(collection):
    vertices = bytearray()
    indices = []
    for obj in collection.objects:
        if obj.type != 'MESH':
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        bias = len(vertices)//10
        for vert in mesh.vertices:
            vertices += struct.pack('<3h3bB',*[round(50000*x) for x in vert.co],
                                    *[round(127*x) for x in vert.normal],mesh['finish'])
        for tri in mesh.loop_triangles:
            if tri.area>1e-11:
                indices.extend(k+bias for k in tri.vertices)
    count = len(vertices)//10
    assert 0<count<65536
    print(collection.name, count, 'vertices,',len(indices)//3,'triangles')
    return struct.pack('<II',count,len(indices))+vertices+struct.pack('<%dH'%len(indices),*indices)


def studio(scene):
    # Render dressing is intentionally separate from both runtime collections.
    lights = bpy.data.collections.new('Product lighting')
    scene.collection.children.link(lights)
    target = Vector((0,0,.18 if tall else .158))

    def place(data, pos):
        item = bpy.data.objects.new(data.name,data)
        lights.objects.link(item)
        item.location = pos
        item.rotation_euler = (target-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        item.hide_set(True)
        return item

    camera = bpy.data.cameras.new('Feather side')
    camera.type = 'ORTHO'
    camera.ortho_scale = .68 if tall else .63
    scene.camera = place(camera,(.93,-.78,.29 if tall else .71))
    for n,(position,power,w,h) in enumerate([
        ((-.58,-.66,.72),13,.46,.82),((.88,-.65,.85),7,.31,.53),
        ((-.12,.71,.49),18,.61,.54),((.33,.19,1.4),7,1.12,.72)
    ]):
        lamp = bpy.data.lights.new('Softbox '+str(n),'AREA')
        lamp.energy, lamp.shape, lamp.size, lamp.size_y = power,'RECTANGLE',w,h
        place(lamp,position)
    scene.world = bpy.data.worlds.new('Gallery')
    scene.world.color = (.32,.32,.32)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 1400
    scene.render.resolution_percentage = 100
    for area in (bpy.context.screen.areas if bpy.context.screen else []):
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.region_3d.view_distance = .85
            view.region_3d.view_location = target
            view.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
            view.shading.color_type = 'MATERIAL'
            view.shading.show_cavity = True
            view.overlay.show_overlays = False


for tall in (False,True):
    name = 'TopHat' if tall else 'Derby'
    project = HERE/(name+'.blend')
    binary = HERE.parents[1]/'district'/(name.lower()+'.bin')
    if '--export' in sys.argv:
        bpy.ops.wm.open_mainfile(filepath=str(project))
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version = 0
        scene = bpy.context.scene
        colors = material_set('Black')
        for high in (True,False):
            N = 72 if high else 24
            collection = bpy.data.collections.new('Fitting room' if high else 'Street')
            scene.collection.children.link(collection)
            block()
            brim()
            ribbon()
            trim()
            if not high:
                collection.hide_render = collection.hide_viewport = True
        for index,shade in enumerate(list(PALETTES)[1:5 if tall else 4],1):
            alt = bpy.data.collections.new(shade)
            scene.collection.children.link(alt)
            dyed = material_set(shade)
            for master in bpy.data.collections['Fitting room'].objects:
                obj = master.copy()
                obj.name = shade+' · '+master.name
                alt.objects.link(obj)
                obj.location.x = .63*index
                obj.material_slots[0].link = 'OBJECT'
                obj.material_slots[0].material = dyed[obj.data['finish']]
            alt.hide_render = alt.hide_viewport = True
        studio(scene)
        bpy.ops.wm.save_as_mainfile(filepath=str(project),compress=True)

    blob = b'SPR1'+b''.join(pack(bpy.data.collections[label]) for label in ('Fitting room','Street'))
    data = gzip.compress(blob,compresslevel=9,mtime=0)
    assert len(data)<280000, len(data)
    binary.write_bytes(data)
    print(binary.name,len(data),'bytes')
