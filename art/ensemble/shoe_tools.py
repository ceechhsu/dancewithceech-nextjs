"""Shared Blender workshop for Groove District formal shoes. Dimensions in milligame units."""
from pathlib import Path
from math import sin, cos, pi
import sys
import gzip
import struct
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent

def mesh(name, v, f, material):
    data = bpy.data.meshes.new(name)
    data.from_pydata([(x/1000, (y-132)/1000, (z-130)/1000) for x,y,z in v], [], f)
    data.materials.append(materials[material])
    data["finish"] = material
    data.polygons.foreach_set('use_smooth', [True]*len(f))
    data.update()
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.rotation_euler.x = pi/2
    obj.location.z = .132
    return obj


def grid(name, rows, material, wrap=False, reverse=False):
    width = len(rows[0])
    f = []
    for k in range(len(rows)-1):
        for i in range(width if wrap else width-1):
            a, b = k*width+i, k*width+(i+1)%width
            face = (a,b,b+width,a+width)
            f.append(face[::-1] if reverse else face)
    return mesh(name, [p for row in rows for p in row], f, material)


def tube(name, path, r, mat, n=6):
    points = [Vector(p) for p in path]
    v = Vector((0,1,0))
    rows = []
    for i,p in enumerate(points):
        d = (points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        if abs(v.dot(d)) > .996:
            v = d.orthogonal()
        v = (v-d*v.dot(d)).normalized()
        b = d.cross(v)
        rows.append([p + r*(v*cos(2*pi*j/n)+b*sin(2*pi*j/n)) for j in range(n)])
    grid(name, rows, mat, True)


def ramp(n, a=0, b=1):
    return [a+(b-a)*i/n for i in range(n+1)]


def eased(n, a, b):
    return [a+(b-a)*(.5-.5*cos(pi*t)) for t in ramp(n)]


def spline(table):
    # Slope-limited Hermite sections avoid overshooting the heel and toe.
    slope = [(b[1]-a[1])/(b[0]-a[0]) for a,b in zip(table,table[1:])]
    slopes = [slope[0]] + [2*u*v/(u+v) if u*v>0 else 0 for u,v in zip(slope,slope[1:])] + [slope[-1]]
    def at(x):
        if x<=table[0][0]:
            return table[0][1]
        for i, (x1,y1) in enumerate(table[1:]):
            if x<=x1:
                x0,y0 = table[i]
                t = (x-x0)/(x1-x0)
                return y0 + (y1-y0)*t*t*(3-2*t) + t*(1-t)*(x1-x0)*((1-t)*slopes[i]-t*slopes[i+1])
        return table[-1][1]
    return at


def stitches(label, path, mat, radius):
    vertices, faces = [], []
    for a,b in zip(path,path[1:]):
        a,b = Vector(a),Vector(b)
        d = (b-a).normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        start = len(vertices)
        for t in (.12,.77):
            c = a.lerp(b,t)
            vertices.extend(c+radius*w for w in (u,v,-u,-v))
        for i in range(4):
            j,k = start+i,start+(i+1)%4
            faces.append((j,k,k+4,j+4))
    mesh(label,vertices,faces,mat)


def bake(objects):
    verts = bytearray()
    indices = []
    for obj in objects:
        geom = obj.data
        geom.calc_loop_triangles()
        mat = geom["finish"]
        start = len(verts)//10
        for v in geom.vertices:
            verts.extend(struct.pack('<3h3bB',*[round(x*50000) for x in v.co],
                                     *[round(x*127) for x in v.normal],mat))
        for tri in geom.loop_triangles:
            if tri.area>1e-11:
                indices.extend(start+x for x in tri.vertices)
    count = len(verts)//10
    assert count<65536
    print(collection.name, count, 'vertices',len(indices)//3,'triangles')
    return struct.pack('<II',count,len(indices))+verts+struct.pack('<%dH'%len(indices),*indices)


def outsole(high, width, sole):
    n = 46 if high else 18
    contour = [(s*width(z),z) for s in (1,-1) for z in eased(n,0 if s==1 else 443,443 if s==1 else 0)[:-1]]
    profile = [(1,15),(1.035,13),(1.042,11),(1.025,9),(1.04,7),(1.035,3),(1,0)] if high else [(1,15),(1.04,10),(1.03,1)]
    grid('Bevelled welt', [[(x*w,sole(z)+y,221.5+(z-221.5)*w**.32) for x,z in contour] for w,y in profile],3,True)
    grid('Rubber outsole', [[(x*scale,sole(z),z) for x,z in contour] for scale in [1,0]],8,True)
    if high:
        tube('Edge bead',[(x*1.04,sole(z)+10,221.5+(z-221.5)*1.011) for x,z in contour+[contour[0]]],.94,7)
    end = eased(19 if high else 7,0,111)
    outline = [(width(z)*.982,z) for z in end] + [(66,115),(52,114),(0,108),(-52,114),(-66,115)] + [(-width(z)*.982,z) for z in end[::-1][:-1]]
    profile = [(.992,34),(1,31),(.97,9),(.985,8),(.977,3),(.94,0)] if high else [(1,34),(.94,0)]
    grid('Stacked heel', [[(x*w,y,60+(z-60)*w) for x,z in outline] for w,y in profile],7,True)
    if high:
        tube('Sole lockstitch channel',[(x*.915,sole(z)-.35,220+.966*(z-220)) for x,z in contour+[contour[0]]],.79,9,5)
    grid('Heel rubber' , [[(x*.94*k,0,60+(z-60)*.94) for x,z in outline] for k in [1,0]],8,True)


def build(name, palette, pattern, couture=None):
    global collection, materials
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    materials = []
    for title, color, rough, metal in palette:
        m = bpy.data.materials.new(title)
        m.use_nodes = True
        surface = m.node_tree.nodes['Principled BSDF']
        m.diffuse_color = tuple((c/255)**2.2 for c in bytes.fromhex(color)) + (1,)
        surface.inputs['Base Color'].default_value = m.diffuse_color
        surface.inputs['Roughness'].default_value = rough
        surface.inputs['Metallic'].default_value = metal
        if len(materials) in (0, 10):
            surface.inputs['Coat Weight'].default_value = .8
            surface.inputs['Coat Roughness'].default_value = .1
        if title == 'Plum velvet':
            surface.inputs['Sheen Weight'].default_value = .5
        materials.append(m)


    binary = ROOT.parents[1]/'district'/(name.lower()+'.bin')
    packed = bytearray(b'SPR1')
    if '--export' in sys.argv:
        bpy.ops.wm.open_mainfile(filepath=str(ROOT/(name+'.blend')))
        for label in ('Fitting room','Street'):
            collection = bpy.data.collections[label]
            packed += bake(obj for obj in collection.objects if obj.type=='MESH' and not obj.get('studio_only'))
        binary.write_bytes(gzip.compress(packed,compresslevel=9,mtime=0))
        print(binary.name,binary.stat().st_size)
        return

    for high in (True,False):
        collection = bpy.data.collections.new('Fitting room' if high else 'Street')
        scene.collection.children.link(collection)
        pattern(high)
        packed += bake(collection.objects)
        if high:
            if couture:
                couture()
            masters = collection
        else:
            collection.hide_viewport = collection.hide_render = True

    binary.write_bytes(gzip.compress(packed,compresslevel=9,mtime=0))
    print(binary.name,binary.stat().st_size)
    # Blender collection instance for the opposite foot, editable via the master.
    master = bpy.data.objects.new('Opposite foot',None)
    master.instance_type = 'COLLECTION'
    master.instance_collection = masters
    master.location = (.23,.045,0)
    master.rotation_euler.z = .11
    scene.collection.objects.link(master)
    scene.world = bpy.data.worlds.new('Gallery')
    scene.world.color = (.33,.33,.33)
    # A separate, render-ready light rig never ships to phones.
    studio = bpy.data.collections.new('Product lighting')
    scene.collection.children.link(studio)
    def place(data, pos):
        obj = bpy.data.objects.new(data.name,data)
        studio.objects.link(obj)
        obj.location = pos
        obj.rotation_euler = (Vector((.115,-.09,.08))-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        obj.hide_set(True)
        return obj

    cam = bpy.data.cameras.new('Three quarter')
    cam.type = 'ORTHO'
    cam.ortho_scale = .83
    scene.camera = place(cam,(.94,-1.25,.78))
    for i,(pos,power,w,h) in enumerate([
        ((-.43,-.68,.81),11,.52,1.2), ((.92,-.06,.52),8,.26,1.2),
        ((.29,.76,.57),10,.14,.72), ((.1,-.15,1.25),9,.88,.42)
    ]):
        lamp = bpy.data.lights.new('Softbox %d'%i,'AREA')
        lamp.energy = power
        lamp.shape = 'RECTANGLE'
        lamp.size, lamp.size_y = w,h
        place(lamp,pos)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1140
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    for area in (bpy.context.screen.areas if bpy.context.screen else []):
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.region_3d.view_distance = .78
            view.region_3d.view_location = (.115,-.09,.08)
            view.region_3d.view_rotation = Vector((.6,1,-.62)).to_track_quat('-Z','Y')
            view.shading.color_type='MATERIAL'
            view.shading.show_cavity=True
            view.overlay.show_overlays=False
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/(name+'.blend')),compress=True)
