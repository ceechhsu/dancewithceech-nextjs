"""Blender study of Party Machine, New School Dictionary (landscape).
Use the lead dancer from 00:20.00 to 00:37.55, eight bars. The two camera
punch-ins hide the feet. Follow the same eight-count step from adjacent takes
through those shots, keeping the visible shoulder hits and arm variations.
The private preview receives only the baked movement.
"""
import math
import numpy as np
from dance_study import (FPS, N, ZERO, ankle, arm_pose, bake_study,
                         leg_rotations, rotate, track)
from mathutils import Euler, Vector

# Lead dancer's right is screen left. The first accent on each side is
# a sweep out and back. Tuck the same heel up again before kicking forward.
R, L = -1, 1
KICKS = [R, R, L, R, L, L, R, L]
# Time of full extension (beats after 00:20), center travel, outward reach,
# shoe clearance, supporting foot spread (cm), and counter-lean in degrees.
# The first full-body image is a frame beyond the entry cut.
ACCENTS = [
    (.26, -4, 48,  9, 12,  4), (1.24,  4, 47,  5, 31,  5),
    (2.24,-11, 68,  9, 24,  8), (3.24, -3, 48,  4, 32,  5),
    (4.34,-14, 62, 23,  6, 10), (5.26,-11, 64, 12, 20, 11),
    (6.25, 10, 49,  5, 33,  6), (7.26, -7, 55,  7, 29,  7),
    (8.26, 15, 50, 16, 11,  7), (9.25, 23, 60,  6, 39, 10),
    (10.25, 0, 72, 11, 41, 10), (11.22,21, 61,  6, 41,  9),
    (12.28, 1, 68, 24,  9,  9), (13.22,-4, 68, 11, 30, 11),
    (14.20,15, 58,  6, 36,  8), (15.19,-9, 62,  8, 35,  9),
    (16.19, 5, 52, 13, 10,  6), (17.20,10, 54,  6, 35,  9),
    (18.18,-9, 73, 13, 38, 11), (19.19, 3, 64,  5, 39, 11),
    (20.19,-19,74, 21, 11, 12), (21.17,-16,71,12, 36, 11),
    (22.18,14, 55,  6, 42,  9), (23.17,-10,70,14, 34, 10),
    (24.15,-2, 64, 16,  9, 10), (25.14, 0, 56,  4, 36,  9),
    (26.14,-23,65,  9, 26, 12), (27.13,-20,60,  6, 36,  9),
    (28.14,-21,70, 21, 10, 11), (29.13,-13,68,11, 35, 11),
    (30.13, 9, 52,  4, 32,  5), (31.13,-8, 60,  8, 27,  7),
]


def steps():
    feet = {R: [], L: []}
    hips = []
    # Author the two partial transitions at the cut, too. They are sampled
    # only inside the selected 32 beats, never wrapped to the other end.
    keys = [(-.77,3,54,8,31,6), *ACCENTS, (32.13,7,54,14,9,6)]
    for count, (a, x, reach, lift, spread, lean) in enumerate(keys[:-1], -1):
        side = KICKS[count % 8]
        other = -side
        sweep = count % 4 == 0
        b, next_x = keys[count+2][:2]
        dt = b-a
        kick, base = feet[side], feet[other]
        # Ball of the supporting foot turns out as the free heel extends.
        origin = x - side*spread
        heading = -side*(9 if sweep else 18)
        depth = -3 if sweep else -7
        roll = 6 if sweep else 2
        base.extend([
            (a-.105, origin, 0, depth, heading, 11),
            (a+.065, origin, 0, depth, heading, roll),
            (a+.16, origin, 0, depth, heading, 9),
        ])
        dest = x + side*reach
        if sweep:
            backward = count % 8 == 4
            distance = -28 if backward else -5
            angle = side*(37 if backward else 31)
            pitch = 33 if backward else 12
        else:
            distance = 65 if side == R else 55
            angle = side*(19 if side == R else 21)
            pitch = -25 if side == R else -22
        kick.extend([
            (a-.11, x+side*reach*.76, lift+12, distance*.67, angle*.72, pitch*.51),
            (a, dest, lift, distance, angle, pitch),
            (a+.065, dest, lift-.5, distance, angle, pitch),
        ])
        # The next tuck passes close to the standing leg. Drive it behind
        # the standing ankle before snapping through, without crossing feet.
        turn = .58*x + .42*next_x
        if sweep:
            plant = origin
            base.extend([
                (a+.31*dt, origin, 0, depth, heading, 9),
                (a+.61*dt, origin, 0, depth, heading, 4),
            ])
            flying = side
            kick.append((a+.23*dt,x+side*38,24,-26,side*17,34))
        else:
            plant = turn+side*7
            kick.extend([
                (a+.215*dt, x+side*reach*.64, lift+3, distance*.67, side*12, -8),
                (a+.365*dt, plant, 0, 5, side*6, 12),
                (a+.61*dt, plant, 0, 5, side*6, 4),
            ])
            base.append((a+.31*dt,turn+other*25,12,-16,other*8,26))
            flying = other
        # Lift, a short suspended catch, then a second light push-off.
        free = feet[flying]
        tucked = 34 if flying==R else 31
        if count % 8 in (0,3,7): tucked += 5
        free.extend([
            (a+.49*dt, turn+flying*19, tucked-4, -39, flying*6, 49),
            (a+.615*dt, turn+flying*17, tucked, -42, flying*4, 51),
            (a+.706*dt, next_x+flying*26, 31, -6 if (count+1)%4 else -36, flying*10, 27),
        ])
        support = feet[-flying]
        new_origin = next_x-flying*keys[count+2][4]
        if (count+1)%4 or abs(plant-new_origin)>12:
            support.append((a+.78*dt,.53*plant+.47*new_origin,5,-3,-flying*12,14))
        else:
            support.append((a+.78*dt,plant,0,2,-flying*7,6))

        dip = 112 if not sweep else 115
        sway = side*lean
        twist = side*(12 if sweep else 6)
        # Store root positions and body/gaze accents in the same beat space.
        hips.extend([
            (a-.09, x, dip+4, twist*.8, sway*.79, 4, twist*.45),
            (a+.05, x, dip-1, twist, sway, 7, twist*.55),
            (a+.225*dt,.84*x+.16*next_x,116,twist*.58,sway*.87,4,twist*.29),
            (a+.40*dt,turn,122,-flying*4,sway*.41,-2,0),
            (a+.56*dt,turn,118,-flying*7,-flying*2,-1,-flying*2),
            (a+.735*dt,.23*x+.77*next_x,125,flying*3,flying*3,-3,flying),
        ])
    feet[R].append((32.13,-47,14,-13,-39,18))
    feet[L].append((32.13,16,0,-3,9,6))
    hips.append((32.13,7,114,-12,-6,7,-6))
    return [track(feet[i]) for i in (R,L)],track(hips)


FEET, BODY = steps()

# Angles: elevation/sweep of the upper arm, forearm direction/depth, palm
# bend/depth and roll. The two crossed poses have different depth planes.
SHAPES = {
    'over':  (-20,103,164, 17, -2, 10, 23),
    'under': (-44,113,174,  9,  3,  8,-10),
    'scoop': (-51, 86,213, 24, -6, 26, 21),
    'push':  (-42, 48,-58, 45, -6, 37,  3),
    'high':  (-23, 19, 53, 30,-16, 20, 49),
    'open':  (-13,  8, 15, 18, 13,  2, 52),
    'wide':  (-14,  9, -8,  8, -6,  4, 24),
    'wing':  (-24,  6,-38, 12,-17, 18, 38),
    'hang':  (-54,  5,-75,  9, -9, 16,  9),
    'back':  (-57,-26,-86, 24, -6, 23,-18),
    'fist':  (-46, 27, 82, 63,  0, 48, 12),
    'cock':  (-39, 27, 77, 23,  2, 21, 37),
    'pull':  (-19,  3,-77, 55, -9, 40, 18),
    'point': (  0, 24,  2,  6,-16,  9, -1),
    'fly':   ( -1, 10, 21,  7,  1, 22, 24),
    'break': (  3, 10,-12, 12,-46, 10, 17),
    'toss':  (-15, 10, 42, 12, 28, 12, 43),
    'hit':   (-15, 32,  3, 30,  2, 22, 15),
    'catch': (-34, 18,-18, 69, -7, 51, 28),
    'roll':  (-42, 59,155, 51, 12, 34, 31),
    'draw':  (-37, 71,178, 36,  2, 26, 21),
    'load':  (-35, 56,106, 80,  9, 67, 10),
    'wrap':  (-40, 86,160, 28,  3, 12, 27),
    'punch': (-14, 27,-15, 12,  5,  7,-12),
    'reach': (-32, 11,-14, 13, -4,  6,  4),
    'down':  (-55, 45,-96, 18, -2, 15, 13),
    'tuck':  (-68, 51,173, 41,  5, 33,-12),
}

# Source-relative accents. Crosses and open arms in the first phrase,
# bent-elbow pumps, then single reaches and counter-punches in the second.
# Time, right arm, left arm, gaze offset, shoulder turn.
GESTURES = [
    (0,'wrap','scoop',0,3),(.28,'push','down',2,5),
    (.51,'roll','wrap',1,0),(.72,'over','under',0,-4),
    (.96,'over','under',0,-4),(1.24,'push','down',0,3),
    (1.51,'catch','open',-2,4),(1.76,'high','high',1,2),
    (2.05,'wide','open',3,1),(2.25,'wing','wide',3,3),
    (2.48,'scoop','roll',1,2),(2.69,'under','over',0,6),
    (2.95,'under','over',0,6),(3.22,'reach','hang',-3,5),
    (3.54,'open','wide',-1,3),(3.77,'high','high',2,1),
    (4.03,'catch','open',5,0),(4.32,'wing','wide',8,0),
    (4.53,'open','wide',5,1),(4.8,'high','open',1,5),
    (5.1,'open','wide',2,7),(5.31,'wing','reach',3,2),
    (5.52,'scoop','tuck',-3,-2),(5.8,'over','under',-1,-6),
    (6.03,'over','under',0,-6),(6.26,'reach','hang',0,-1),
    (6.54,'open','open',1,0),(6.8,'high','high',3,0),
    (7.01,'open','open',3,0),(7.25,'wing','reach',2,0),
    (7.56,'roll','scoop',-1,-4),(7.83,'over','under',0,-7),
    (8.02,'over','under',0,-5),(8.26,'push','down',1,5),
    (8.5,'roll','wrap',0,0),(8.76,'over','under',-2,-6),
    (8.97,'over','under',-1,-5),(9.22,'down','scoop',0,1),
    (9.53,'hang','wide',6,5),(9.82,'back','cock',8,4),
    (10.02,'hang','high',6,6),(10.23,'hang','wing',4,3),
    (10.56,'pull','pull',-2,-3),(10.81,'fist','back',-6,-5),
    (11.02,'hit','hang',-2,-5),(11.28,'reach','down',2,-3),
    (11.58,'back','catch',3,3),(11.86,'back','cock',6,5),
    (12.2,'hang','open',5,3),(12.51,'back','fly',8,4),
    (12.79,'hang','point',9,6),(13.07,'reach','wide',7,6),
    (13.26,'hang','wing',1,4),(13.5,'wrap','tuck',0,-1),
    (13.74,'over','under',-3,-6),(13.94,'over','under',-3,-5),
    (14.24,'reach','down',1,-4),(14.52,'open','open',4,3),
    (14.75,'high','open',4,4),(15.04,'wide','wide',5,5),
    (15.22,'hang','wing',3,4),(15.48,'scoop','roll',2,4),
    (15.73,'under','over',0,5),(16.04,'under','over',0,6),
    (16.22,'down','scoop',-1,3),(16.47,'scoop','wrap',0,3),
    (16.7,'under','over',0,6),(16.9,'under','over',-1,5),
    (17.18,'reach','hang',-4,2),(17.48,'back','pull',2,2),
    (17.74,'back','break',13,12),(17.97,'back','point',16,9),
    (18.23,'back','toss',8,6),(18.45,'wing','hang',2,0),
    (18.68,'break','back',-9,-9),(18.94,'point','back',-14,-10),
    (19.17,'fly','back',-11,-7),(19.44,'wing','pull',0,0),
    (19.7,'hang','break',10,9),(19.96,'back','point',14,12),
    (20.2,'back','fly',11,8),(20.47,'hang','break',6,7),
    (20.74,'back','break',10,10),(20.97,'back','point',12,11),
    (21.22,'hang','toss',8,9),(21.44,'wrap','tuck',0,3),
    (21.66,'load','wrap',-6,-6),(21.98,'punch','wrap',-10,-9),
    (22.19,'point','wrap',-10,-8),(22.43,'load','draw',-5,0),
    (22.68,'draw','load',4,5),(22.94,'wrap','punch',7,8),
    (23.17,'wrap','hit',9,6),(23.41,'draw','load',4,4),
    (23.65,'load','draw',-5,-5),(23.96,'hit','wrap',-9,-8),
    (24.14,'punch','wrap',-10,-7),(24.4,'load','draw',-4,-6),
    (24.68,'load','wrap',-1,-1),(24.88,'load','wrap',-4,-4),
    (25.15,'punch','wrap',-8,-9),(25.37,'hit','wrap',-5,-4),
    (25.6,'draw','load',3,6),(25.95,'wrap','punch',7,8),
    (26.17,'wrap','hit',7,6),(26.46,'draw','load',3,2),
    (26.7,'load','draw',-4,-4),(27.01,'hit','wrap',-9,-6),
    (27.16,'punch','wrap',-10,-8),(27.4,'hit','wrap',-4,-4),
    (27.7,'draw','load',3,6),(28.09,'wrap','punch',7,8),
    (28.4,'draw','load',4,4),(28.71,'wrap','pull',4,6),
    (29.05,'wrap','punch',8,7),(29.25,'scoop','wide',6,5),
    (29.51,'down','scoop',1,2),(29.82,'over','under',0,-5),
    (30.06,'over','under',1,-5),(30.25,'down','hang',0,0),
    (30.51,'open','wide',2,1),(30.83,'high','high',1,1),
    (31.07,'open','open',2,0),(31.25,'wing','reach',1,0),
    (31.49,'scoop','wrap',-1,2),(31.76,'under','over',-3,6),
    (32,'under','over',-2,4),
]


def arm_track(column):
    keys = []
    for row in GESTURES:
        u, sweep, f, depth, bend, tip, roll = SHAPES[row[column]]
        if keys:
            f = keys[-1][3] + (f - keys[-1][3] + 180) % 360 - 180
        keys.append((row[0], u, sweep, f, depth, bend, tip, roll))
    angles = np.radians(track(keys))
    padded = np.pad(angles, ((2,2),(0,0)), mode="edge")
    for col in range(7):
        angles[:,col] = np.convolve(padded[:,col], [1,2,4,2,1], mode="valid")/10
    return angles


ARMS = [arm_track(1), arm_track(2)]
GESTURE = np.radians(track([(r[0],r[3],r[4]) for r in GESTURES]))


def pose(frame):
    x, height, pelvis, sway, pitch, twist = BODY[frame]
    gaze_yaw, shoulder_turn = GESTURE[frame]
    pelvis = math.radians(pelvis)
    facing = rotate(pelvis)
    spine = Euler((math.radians(pitch),math.radians(twist)+shoulder_turn,math.radians(sway)),'YXZ').to_quaternion()
    gaze = Euler((math.radians(.5*pitch),gaze_yaw+.3*shoulder_turn,math.radians(sway*.63)),'YXZ').to_quaternion()
    root = Vector((x/100, height/100-1.23, 0))
    joints = [(root,facing),(ZERO,facing.inverted() @ spine),(ZERO,spine.inverted() @ gaze)]
    wrists = []
    for side, arms, feet in zip((-1,1), ARMS, FEET):
        upper, lower, wrist = arm_pose(arms[frame], side)
        hip = root + facing @ Vector((side*.135,1.23,0))
        legs = leg_rotations(hip,ankle(feet[frame]),side,pelvis)
        joints.extend((ZERO,q) for q in (upper,lower,*legs))
        wrists.append((ZERO,wrist))
    return joints + wrists


if __name__ == '__main__':
    bake_study(pose,'Party Machine','partymachine.bin',20.0,.5484,2.09)
