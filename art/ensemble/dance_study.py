"""Shared Blender tools for 32-beat studies with articulated wrists."""
from pathlib import Path
import gzip
import math
import struct
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
BEATS = 32
FPS = 16  # samples per beat
N = BEATS*FPS
ZERO = Vector((0, 0, 0))
JOINTS = ['Root', 'Spine', 'Head'] + [
    f'{joint}.{side}' for side in ('R', 'L')
    for joint in ('UpperArm', 'Forearm', 'Thigh', 'Shin', 'Foot')
] + ['Wrist.R', 'Wrist.L']


def track(keys):
    """Monotone cubic interpolation, constant between identical plant keys."""
    keys = np.asarray(keys, dtype=float)
    t, values = keys[:, 0], keys[:, 1:]
    assert t[0] <= 0 and t[-1] >= BEATS and np.all(np.diff(t) > 0)
    slope = np.diff(values, axis=0) / np.diff(t)[:, None]
    a, b = slope[:-1], slope[1:]
    tangent = np.zeros_like(values)
    np.divide(2*a*b, a+b, out=tangent[1:-1], where=a*b>0)
    at = np.arange(N)/FPS
    i = t.searchsorted(at, side='right') - 1
    dt = np.diff(t)[i, None]
    u = (at-t[i])[:, None] / dt
    return values[i]+dt*(slope[i]*u*u*(3-2*u)+u*(1-u)*((1-u)*tangent[i]-u*tangent[i+1]))



def arm_pose(key, side):
    elevation, sweep, f, depth, bend, tip, roll = key
    half_pi = math.pi/2
    upper = rotate(-side*sweep) @ Quaternion((0,0,1), side*(elevation+half_pi))
    lower = Quaternion((0,0,1), side*(f+half_pi)) @ Quaternion((1,0,0), -depth)
    palm = (Quaternion((0,0,1), side*(f+bend+half_pi))
            @ Quaternion((1,0,0), -tip) @ rotate(side*roll))
    return upper, upper.inverted() @ lower, lower.inverted() @ palm

def rotate(yaw):
    return Quaternion((0,1,0), yaw)


def ankle(key):
    x, lift, z, angle, pitch = key
    pitch = math.radians(pitch)
    y = .13*math.cos(pitch) + max(.246*math.sin(pitch), -.111*math.sin(pitch))
    return Vector((x/100, y+lift/100, z/100)), math.radians(angle), pitch


def leg_rotations(hip, shoe, side, pelvis):
    target, yaw, pitch = shoe
    delta = target - hip
    # A straight leg can reach only so far. Keep the sole on the floor and
    # retain a little knee flexion at the widest landing.
    reach = math.sqrt(max(0, 1.096**2 - delta.y**2))
    horizontal = math.hypot(delta.x, delta.z)
    if horizontal > reach:
        delta.x *= reach / horizontal
        delta.z *= reach / horizontal
    pole = rotate(.82*pelvis + .18*yaw) @ Vector((side*.22,0,1))
    bend = (pole - pole.project(delta)).normalized()
    knee = .5*delta + math.sqrt(max(0,.55**2 - .25*delta.length_squared))*bend
    axis = bend.cross(delta).normalized()

    def orient(d):
        up = -d.normalized()
        return Matrix((axis, up, axis.cross(up))).transposed().to_quaternion()

    thigh = orient(knee)
    shin = orient(delta-knee)
    foot = rotate(yaw) @ Quaternion((1,0,0),pitch)
    return rotate(-pelvis) @ thigh, thigh.inverted() @ shin, shin.inverted() @ foot



def articulate(rig):
    # The existing bind bones point up. Keep that same basis for both
    # wrist channels to pass local rotations directly to the player.
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for side in ('R', 'L'):
        parent = rig.data.edit_bones['Forearm.'+side]
        wrist = rig.data.edit_bones.new('Wrist.'+side)
        wrist.parent = parent
        wrist.head = parent.head + Vector((0,-.345*.95,0))
        wrist.tail = wrist.head + Vector((0,.12,0))
    bpy.ops.object.mode_set(mode='OBJECT')
    for mesh in rig.children:
        if mesh.type != 'MESH':
            continue
        for side in ('R', 'L'):
            old = mesh.vertex_groups['Forearm.'+side]
            new = mesh.vertex_groups.new(name='Wrist.'+side)
            cut = rig.data.bones[new.name].head_local.y
            ids = [v.index for v in mesh.data.vertices if v.co.y <= cut+.006
                   and any(g.group == old.index for g in v.groups)]
            assert ids, 'No hand vertices found'
            old.remove(ids)
            new.add(ids,1.0,'REPLACE')


def bake_study(pose, title, filename, source_in, seconds_per_beat, downbeat):
    bpy.ops.wm.open_mainfile(filepath=str(HERE/'Groove-Ensemble.blend'), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    rig = bpy.data.objects['Dante']
    for obj in list(scene.objects):
        if obj != rig and obj.parent != rig:
            bpy.data.objects.remove(obj, do_unlink=True)
    articulate(rig)
    rig.location = ZERO
    rig.scale = (1, 1, 1)
    scene.frame_start, scene.frame_end = 1, N
    scene.render.fps, scene.render.fps_base = round(FPS/seconds_per_beat), round(FPS/seconds_per_beat) * seconds_per_beat / FPS
    action = bpy.data.actions.new(title)
    action['beats'] = BEATS
    action['source_in_seconds'] = source_in
    action['first_downbeat_frame'] = 1 + downbeat*FPS
    curves = [[] for name in JOINTS]
    for frame in range(N):
        for rows, (loc, q) in zip(curves, pose(frame)):
            q.normalize()
            if rows and Quaternion(rows[-1][3:]).dot(q) < 0:
                q.negate()
            rows.append((*loc, *q))
    for bone, rows in zip(JOINTS, curves):
        rig.pose.bones[bone].rotation_mode = 'QUATERNION'
        for channel, values in enumerate(zip(*rows)):
            prop = 'location' if channel < 3 else 'rotation_quaternion'
            curve = action.fcurves.new(f'pose.bones["{bone}"].{prop}',
                                      index=channel if channel < 3 else channel-3, action_group=bone)
            curve.keyframe_points.add(N)
            curve.keyframe_points.foreach_set('co', [z for i, v in enumerate(values) for z in (i+1, v)])
            for point in curve.keyframe_points:
                point.interpolation = 'LINEAR'
            curve.update()
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    for other in list(bpy.data.actions):
        if other != action:
            bpy.data.actions.remove(other)
    # This sequence plays once. Never interpolate the exit step back to the opening pose.
    wrists = bytearray()
    raw = bytearray(struct.pack('<HH', N, BEATS))
    for frame in range(N):
        scene.frame_set(frame+1)
        for j, name in enumerate(JOINTS):
            loc, q, _ = rig.pose.bones[name].matrix_basis.decompose()
            row = curves[j][frame]
            assert (loc - Vector(row[:3])).length < 1e-4 and abs(q.dot(Quaternion(row[3:]))) > .99999, (frame, name, loc, q, row)
            if j >= 13:
                wrists.extend(struct.pack('<4h', *[round(x*32767) for x in (q.x,q.y,q.z,q.w)]))
                continue
            raw.extend(struct.pack('<7h', *[round(x*18000) for x in loc],
                                   *[round(x*32767) for x in (q.x,q.y,q.z,q.w)]))
    scene.frame_set(1)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(title.replace(' ', '-')+'.blend')), compress=True)
    packed = gzip.compress(raw+wrists, compresslevel=9, mtime=0)
    (HERE.parents[1]/'district'/filename).write_bytes(packed)
    print(f'{title}: {N} frames, {BEATS} beats, {len(packed)} bytes')
