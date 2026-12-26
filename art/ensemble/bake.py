"""Build the editable ensemble and pack a shared, indexed mobile skin/clip library.
Run in Blender 4.5 Python next to source.json. +Y model coordinates, Z-up scene.
"""
import bpy as b, bmesh, json, struct, gzip, math, os
from mathutils import Matrix, Vector, Quaternion, Euler
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
source=json.load(gzip.open('source.json.gz','rt'))
scene=b.context.scene
scene.render.fps=32
names=['Root','Spine','Head']+[n+'.'+s for s in ['R','L'] for n in ['UpperArm','Forearm','Thigh','Shin','Foot']]
parents=[-1,0,1,1,3,0,5,6,1,8,0,10,11]
def matrix(m):return Matrix([m[i:i+4] for i in range(0,16,4)]).transposed()
pack=bytearray()
def write(fmt,*args):pack.extend(struct.pack('<'+fmt,*args))
write('4sHHH',b'GDR1',len(names),len(source['library']),len(source['animations']))
pieces={}
for key,d in source['library'].items():
 p=d['p'];tri=d['index']
 mesh=b.data.meshes.new(key)
 mesh.from_pydata([p[i:i+3] for i in range(0,len(p),3)],[],[tri[i:i+3] for i in range(0,len(tri),3)])
 mesh.validate();mesh.update()
 # Preserve lookup into original dye, hair highlight and fabric mask arrays after reduction.
 layer=mesh.attributes.new('dye','INT','POINT')
 layer.data.foreach_set('value',list(range(len(mesh.vertices))))
 smooth=d['shape']!='BoxGeometry'
 if smooth:
  bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00001)
  bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]) if d['shape']=='SphereGeometry' else None
  bm.to_mesh(mesh);bm.free()
 obj=b.data.objects.new(key,mesh);scene.collection.objects.link(obj)
 count=len(mesh.polygons)
 if count>80 and not d['hip']:
  ratio=.13 if count>3000 else .24 if d['shape']=='SphereGeometry' else .50 if d['shape']=='BufferGeometry' else .44
  dec=obj.modifiers.new('Phone silhouette','DECIMATE');dec.ratio=ratio
  dec.use_collapse_triangulate=True
 ev=obj.evaluated_get(b.context.evaluated_depsgraph_get())
 g=ev.to_mesh();g.calc_loop_triangles()
 layer=g.attributes['dye']
 indices=[i for t in g.loop_triangles for i in t.vertices]
 verts=[]
 side=0
 if d['hip']:side=5 if sum(p[::3])<0 else 10
 for v in g.vertices:
  j=layer.data[v.index].value
  # Hip rim follows the torso, knee follows the femur, soft weights over the seat.
  t=min(1,(j//32)/10)
  weight=t*t*(3-2*t) if side else 1
  verts.append((v.co.copy(),v.normal.copy(),j,weight))
 pieces[key]=(verts,indices,side)
 write('IHIB',int(key),len(verts),len(indices),side)
 for co,n,j,w in verts:
  write('3h3bHB',*[round(c*21000) for c in co],*[round(c*127) for c in n],j,round(255*w))
 write(str(len(indices))+'H',*indices)
 ev.to_mesh_clear();b.data.objects.remove(obj,do_unlink=True);b.data.meshes.remove(mesh)
print('Geometry',len(pack),flush=True)
def armature(label,actor):
 rig=b.data.objects.new(label,b.data.armatures.new(label+' • Motion'))
 scene.collection.objects.link(rig);b.context.view_layer.objects.active=rig
 b.ops.object.mode_set(mode='EDIT')
 for i,name in enumerate(names):
  bone=rig.data.edit_bones.new(name)
  bone.head=matrix(actor['bones'][i]).translation
  bone.tail=bone.head+Vector((0,.12 if i!=1 else .59,0))
  if i:bone.parent=rig.data.edit_bones[names[parents[i]]]
 b.ops.object.mode_set(mode='OBJECT')
 rig.animation_data_create()
 return rig
def make_skin(rig,actor):
 points=[];faces=[];colors=[];weights=[]
 for piece in actor['parts']:
  k=str(piece['id']);d=source['library'][k];verts,idx,side=pieces[k]
  offset=len(points);M=matrix(piece['mat'])
  for co,n,j,w in verts:
   points.append(M@co)
   rgb=piece['color']
   if d['vc']:rgb=[x*y for x,y in zip(rgb,d['vc'][3*j:3*j+3])]
   if side and d['uv'] and rgb==[1,1,1]:rgb=[.9,.03,.21] if d['uv'][2*j]>.5 else [.174,.051,.30]
   colors.extend([*rgb,1.])
   weights.append((side or piece['joint'],w))
  faces.extend([tuple(offset+j for j in idx[t:t+3]) for t in range(0,len(idx),3)])
 g=b.data.meshes.new(rig.name+' • Skin')
 g.from_pydata(points,[],faces);g.update()
 g.polygons.foreach_set('use_smooth',[True]*len(faces))
 paint=g.color_attributes.new(name='Palette',type='FLOAT_COLOR',domain='POINT')
 paint.data.foreach_set('color',colors)
 obj=b.data.objects.new(rig.name+' • Wardrobe',g);scene.collection.objects.link(obj)
 obj.parent=rig;obj.data.materials.append(material)
 groups=[obj.vertex_groups.new(name=n) for n in names]
 for j,(bone,w) in enumerate(weights):
  if w:groups[bone].add([j],w,'REPLACE')
  if w<1:groups[1].add([j],1-w,'REPLACE')
 obj.modifiers.new('Dance rig','ARMATURE').object=rig
 print(rig.name,len(points),len(faces),flush=True)
material=b.data.materials.new('Groove • fabric');material.use_nodes=True
tree=material.node_tree
attr=tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Palette'
tree.links.new(attr.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
actions=[]
def make_actions(rig):
 for index,(title,a) in enumerate(source['animations'].items()):
  action=b.data.actions.new(title);action.use_fake_user=True;action['beats']=a['beats']
  frames=a['frames'];size=len(frames)
  curves=[[] for n in names]
  prev=[None]*len(names)
  for frame,raw in enumerate(frames):
   pose=[]
   for j,vals in enumerate(raw):
    loc=Vector(vals[:3]);q=Quaternion([vals[6],*vals[3:6]]).normalized()
    if 1<=index<=5:
     # Mild counter-rotation keeps the gaze ahead on the recorded studio steps.
     if j==2:
      spin=pose[1][1].to_euler('YXZ')
      q=Euler((-.22*spin.x,-.27*math.sin(spin.y),-.46*spin.z),'YXZ').to_quaternion()
     # Ease the end of non-cyclic source performances back into the downbeat.
     if frame>=size-5:
      f=(frame-size+6)/6;f=f*f*(3-2*f)
      target=curves[j][0]
      loc=loc.lerp(Vector(target[:3]),f)
      q=q.slerp(Quaternion(target[3:]),f)
    if prev[j] and q.dot(prev[j])<0:q.negate()
    prev[j]=q
    pose.append((loc,q))
   if 1<=index<=5:
    # Ground the lower foot, retaining the recorded separation and weight transfer.
    def ankle(j):
     loc,q=pose[j]
     return 1.23+loc.y+(q@Vector((0,-.55,0))).y+((q@pose[j+1][1])@Vector((0,-.55,0))).y
    dy=.13-min(ankle(5),ankle(10))
    for j in [1,5,10]:pose[j][0].y+=dy
   for j,(loc,q) in enumerate(pose):curves[j].append((*loc,*q))
  for bone,rows in zip(names,curves):
   for k,values in enumerate(zip(*rows)):
    key='location' if k<3 else 'rotation_quaternion'
    f=action.fcurves.new(f'pose.bones["{bone}"].{key}',index=k if k<3 else k-3,action_group=bone)
    f.keyframe_points.add(size)
    f.keyframe_points.foreach_set('co',[z for i,v in enumerate(values) for z in (i+1,v)])
    for point in f.keyframe_points:point.interpolation='LINEAR'
    f.update()
  rig.animation_data.action=action
  rig.animation_data.action_slot=action.slots[0]
  actions.append(action)
  # Export evaluated pose channels, including the Blender floor and loop corrections.
  write('HH',size,a['beats'])
  for frame in range(size):
   scene.frame_set(frame+1)
   for j,name in enumerate(names):
    p,q,_=rig.pose.bones[name].matrix_basis.decompose()
    if (p-Vector(curves[j][frame][:3])).length>.0001:raise ValueError((title,name,frame,p))
    write('7h',*[round(x*18000) for x in p],*[round(x*32767) for x in (q.x,q.y,q.z,q.w)])
  print(title,size,flush=True)
for i,(name,a) in enumerate(source['actors'].items()):
 rig=armature(name,a)
 if not i:make_actions(rig)
 make_skin(rig,a)
 rig.animation_data.action=actions[i%6 if name!='Roamer' else 6]
 rig.animation_data.action_slot=rig.animation_data.action.slots[0]
 rig.rotation_euler.x=math.pi/2
 rig.location=((i%4-1.5)*2.6,(i//4)*3.6,0)
 rig.scale=a['scale']
scene.frame_start=1;scene.frame_end=256;scene.frame_set(1)
for screen in b.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':area.spaces.active.shading.color_type='VERTEX'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Groove-Ensemble.blend'),compress=True)
data=gzip.compress(pack,compresslevel=9,mtime=0)
Path('ensemble.bin').write_bytes(data)
print('Library',len(pack),len(data))
