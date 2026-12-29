"""Bake the eight-bar Top Rock performance for Levels 25–28 (Blender 4.5).

22 - Top Rock to Music, from 20.00 s at 102 BPM. The measured upper-body
directions and facing are in toprock-motion.npz. Timed shoe contacts are
authored separately because the legs cross each other in the source view.
Model space has +Y up, +Z facing the player.
"""
from pathlib import Path
import gzip
import math
import struct

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
FPS = 16  # samples per quarter note
BEATS = 32
N = FPS * BEATS
JOINTS = ['Root', 'Spine', 'Head'] + [
    f'{joint}.{side}' for side in ('R', 'L')
    for joint in ('UpperArm', 'Forearm', 'Thigh', 'Shin', 'Foot')
]
DOWN = Vector((0, -1, 0))
ZERO = Vector((0, 0, 0))
# Keep the captured travel, pelvis and upper-body samples fixed. Deriving the
# root again from the shoes would move every joint during a toe adjustment.
with np.load(HERE/'toprock-motion.npz') as motion:
    TORSO, GAZE, U_R, F_R, U_L, F_L = motion['tracks'].transpose(1,0,2)
    TRAVEL, HEIGHT, PELVIS = motion['root'].T


def track(keys):
    """Monotone cubic interpolation, constant between identical plant keys."""
    keys = np.asarray(keys, dtype=float)
    t, values = keys[:, 0], keys[:, 1:]
    assert t[0] == 0 and t[-1] == BEATS and np.all(np.diff(t) > 0)
    slope = np.diff(values, axis=0) / np.diff(t)[:, None]
    a, b = slope[:-1], slope[1:]
    tangent = np.zeros_like(values)
    np.divide(2*a*b, a+b, out=tangent[1:-1], where=a*b>0)
    at = np.arange(N)/FPS
    i = t.searchsorted(at, side='right') - 1
    dt = np.diff(t)[i, None]
    u = (at-t[i])[:, None] / dt
    return values[i]+dt*(slope[i]*u*u*(3-2*u)+u*(1-u)*((1-u)*tangent[i]-u*tangent[i+1]))


# Beat, ankle X, ground clearance, Z (cm), toe heading, heel roll (degrees).
# Right leg starts behind, crosses on the opening reach and plants for the fan kick.
RIGHT = track([
    # Bar 1
    ( 0.00, -17,   5, -17,  -5,  10),
    ( 0.34, -19,   7,  -1,  -7,   6),
    ( 0.53, -19,   0,   0,  -8,   0),
    ( 0.98, -19,   0,   0,  -8,   0),
    ( 1.22,  -6,  11,  28,   9,   5),
    ( 1.47,  34,   0,  38,  29, -14),
    ( 1.77,  34,   0,  38,  29, -14),
    ( 2.03,   9,   7,  24,  11,   9),
    ( 2.37,  -4,   0,  -3, -12,   0),
    ( 2.69,  -4,   0,  -3, -12,   0),
    ( 2.98,  -7,   0,  -7, -15,  11),
    ( 3.15, -10,   6,  -2, -22,  13),
    ( 3.36, -39,   3,  31, -30, -23),
    ( 3.43, -41,   0,  35, -32, -29),
    ( 3.58, -41,   0,  35, -32, -29),
    ( 3.72, -34,   1,  21, -24,  -4),
    ( 3.94, -13,   0,  -4, -11,   4),
    # Bar 2
    ( 4.10,   1,   0,  -8,  -4,   4),
    ( 4.25,   1,   0,  -8,  -5,  30),
    ( 4.34,   1,   0,  -8,  -5,  29),
    ( 4.46,   1,   0,  -8,  -6,   4),
    ( 4.59,   1,   0,  -8,  -9,  25),
    ( 4.74,   1,   0,  -8, -10,  33),
    ( 4.86,   1,   0,  -8, -11,  25),
    ( 4.96,   1,   0,  -8, -12,   0),
    ( 5.14,   1,   0,  -8, -12,   0),
    ( 5.34,   0,   8,  11, -32,   4),
    ( 5.50,   4,   0,  18, -31, -13),
    ( 5.73,   4,   0,  18, -31, -13),
    ( 5.84,  -3,   3,   9, -27,   5),
    ( 5.98,  -9,  16,   0,  -9,  20),
    ( 6.14, -11,  15, -17,  -8,  22),
    ( 6.49, -10,   0, -10,  -5,   1),
    ( 6.73, -10,   0, -10,  -5,   1),
    ( 7.06,  -9,   0,  -9,  -7,   6),
    ( 7.30,  -9,   4, -11,   1,  11),
    ( 7.45,  -1,   0, -16,   7,  16),
    ( 7.72,  -1,   0, -16,   7,  16),
    ( 7.91,  -5,   0, -11,   0,   4),
    # Bar 3
    ( 8.18,  -5,   0, -11,   0,   4),
    ( 8.34,  -9,   5, -16,  -5,  20),
    ( 8.50, -13,   0, -16,  -5,   9),
    ( 8.74, -13,   0, -16,  -5,   9),
    ( 9.04,  -9,   0, -11,   3,   6),
    ( 9.23,   2,  11,  13,  11,   7),
    ( 9.44,  39,   0,  34,  28, -15),
    ( 9.64,  39,   0,  34,  28, -15),
    ( 9.80,  22,   8,  16,  11,   5),
    ( 9.99,  -9,  26, -18,  -1,  45),
    (10.15, -15,  24, -22,   2,  46),
    (10.32, -18,  12,   4,  13,  12),
    (10.40, -16,   4,  14,  23,   5),
    (10.49,  -7,   0,  18,  34,   1),
    (10.78,  -7,   0,  18,  34,   1),
    (11.07,  14,   0,  14, 122,   4),
    (11.29,  20,   0,   5, 164,   6),
    (11.50,  23,   0,  -6, 199,   8),
    (11.69,  24,   9, -21, 222,  26),
    (11.91,  43,  18, -28, 245,  32),
    # Bar 4
    (12.08,  56,  23, -27, 259,  47),
    (12.20,  54,  19, -25, 265,  43),
    (12.36,  44,   5, -24, 277,  24),
    (12.50,  40,   0, -20, 282,   5),
    (12.77,  40,   0, -20, 282,   5),
    (13.00,  36,  10, -19, 299,  13),
    (13.28,   4,  10,  -2, 318,   5),
    (13.48, -18,   0,   9, 325,   1),
    (13.74, -18,   0,   9, 325,   1),
    (13.88, -17,  10, -12, 334,  29),
    (14.06, -15,  24, -34, 342,  46),
    (14.20, -13,  20, -20, 348,  39),
    (14.32, -17,  12,  16, 343,   1),
    (14.44, -27,   0,  39, 339, -29),
    (14.63, -27,   0,  39, 339, -29),
    (14.76, -24,   5,  17, 334,  -3),
    (14.95, -19,  19, -24, 327,  37),
    (15.09, -17,  22, -29, 326,  45),
    (15.21, -22,  14,  -9, 319,  26),
    (15.34, -39,   6,  27, 316, -16),
    (15.44, -46,   0,  34, 315, -32),
    (15.62, -46,   0,  34, 315, -32),
    (15.76, -39,   4,  20, 319,  -6),
    # Bar 5
    (16.00, -16,   0,   1, 340,   3),
    (16.21, -16,   0,   1, 340,   3),
    (16.44, -22,   9,  -9, 358,  14),
    (16.62, -18,   0,   4, 373,   3),
    (16.83, -18,   0,   4, 373,   3),
    (17.15, -13,   7,  19, 382,  11),
    (17.36, -30,   0,  27, 364,  26),
    (17.56, -30,   0,  27, 364,  34),
    (17.68, -30,   0,  27, 364,  28),
    (17.82, -14,   2,  11, 354,   8),
    (18.00, -12,   0,  10, 351,   5),
    (18.22, -14,   0,   7, 350,   8),
    (18.39,  -1,  15,  33, 347,  -4),
    (18.54,  18,   0,  36, 345, -30),
    (18.68,  18,   0,  36, 345, -30),
    (18.79,   8,   4,  32, 339,  -2),
    (18.92, -10,  18,  21, 317,  16),
    (18.97, -10,  14,  12, 307,  20),
    (19.14,  -2,  10,  -9, 288,  29),
    (19.28,  10,   7, -16, 278,  23),
    (19.38,  10,   5, -16, 278,  18),
    (19.48,  10,   0, -16, 278,   4),
    (19.62,  10,   0, -16, 278,  13),
    (19.78,  10,   0, -16, 278,  28),
    (19.89,   9,   5, -19, 302,  31),
    # Bar 6
    (20.05,   3,  13, -24, 320,  43),
    (20.18,  -2,  11, -14, 335,  27),
    (20.32,  -6,   6,  11, 343, -12),
    (20.41,  -5,   0,  24, 348, -31),
    (20.64,  -5,   0,  24, 348, -31),
    (20.77,  -3,   0,  21, 368,   0),
    (20.93,  -3,   0,  12, 404,  10),
    (21.20,  -5,   0,  17, 431,  17),
    (21.37,  -2,   0,  15, 440,   4),
    (21.55,  -1,   0,  14, 446,   8),
    (21.73,  -1,   0,  14, 446,  23),
    (21.87, -12,  12,   6, 419,  23),
    (21.94, -10,   9,  -1, 419,  23),
    (22.14, -12,   0,  -5, 378,   6),
    (22.65, -12,   0,  -5, 378,   6),
    (22.87,  -7,   0,   0, 356,   0),
    (23.08,  -7,   0,   0, 356,   0),
    (23.21, -32,  12,   3, 347,   1),
    (23.31, -56,   6,   8, 336, -12),
    (23.39, -59,   0,   8, 335, -16),
    (23.56, -59,   0,   8, 335, -16),
    (23.69, -37,  10,   4, 344,   4),
    (23.82, -14,   0,   0, 352,   0),
    # Bar 7
    (24.04, -14,   0,   0, 352,   0),
    (24.17, -10,  14,  23, 363,   3),
    (24.30,   6,   0,  32, 365, -20),
    (24.55,   6,   0,  32, 365, -20),
    (24.68, -10,  12,  23, 358,   5),
    (24.80, -20,   0,   0, 352,   0),
    (25.07, -20,   0,   0, 352,   0),
    (25.22, -48,  14,   8, 340,  -4),
    (25.39, -76,   9,  12, 325, -24),
    (25.56, -76,   0,  12, 325, -26),
    (25.75, -76,   0,  12, 325, -10),
    (25.90, -46,  10,   5, 340,   3),
    (26.06, -24,   0,   1, 349,   6),
    (26.17, -24,   0,   1, 349,   6),
    (26.34, -18,   8,  19, 357,  -6),
    (26.50, -16,   0,  30, 356, -31),
    (26.74, -16,   0,  30, 356, -31),
    (26.88, -20,   0,   5, 350,   5),
    (27.16, -20,   0,   5, 350,   5),
    (27.32, -34,  11,  21, 341,   1),
    (27.47, -49,   0,  32, 341, -26),
    (27.66, -49,   0,  32, 341, -26),
    (27.80, -36,   6,  18, 343,   0),
    # Bar 8
    (28.00, -24,   0,  -4, 348,   4),
    (28.19, -24,   0,  -4, 348,   4),
    (28.47, -18,   5, -16, 339,  16),
    (28.70, -15,   0, -14, 321,   5),
    (28.80, -15,   0, -14, 321,   5),
    (29.02,  -6,  21, -32, 308,  46),
    (29.17,  -4,  13, -26, 301,  31),
    (29.32,  -9,   0, -11, 301,   0),
    (29.83,  -9,   0, -11, 301,   0),
    (30.06, -12,   0, -10, 312,   9),
    (30.36, -24,   0,  -8, 323,   5),
    (30.70, -24,   0,  -8, 323,   5),
    (30.92, -38,  14, -24, 366,  32),
    (31.10, -46,  28, -28, 400,  52),
    (31.22, -40,  24, -23, 418,  44),
    (31.40,  -3,  15,  14, 432,  14),
    (31.57,  40,   4,  22, 445, -11),
    (31.66,  42,   0,  22, 448, -10),
    (31.89,  42,   0,  22, 448, -10),
    (32.00,  40,   0,  21, 456,   3),
])


LEFT = track([
    # Bar 1
    ( 0.00,  10,   0,  20,   7,  -2),
    ( 0.24,   7,   5,  13,   5,   6),
    ( 0.50,   4,   0,   0,   6,   0),
    ( 0.91,   4,   0,   0,   6,   0),
    ( 1.23,   7,   4, -11,   9,  14),
    ( 1.43,   9,   0, -15,  11,  14),
    ( 1.84,   9,   0, -15,  11,  14),
    ( 2.08,  20,  18, -20,  14,  19),
    ( 2.31,  20,  15,   4,   5,   2),
    ( 2.49,   8,   0,  32,  -4, -26),
    ( 2.68,   8,   0,  32,  -4, -26),
    ( 2.81,  10,   4,  22,  -5,  -1),
    ( 3.04,  17,  17, -14,  -4,  26),
    ( 3.29,  19,   4, -19,  -2,  15),
    ( 3.55,  17,   0, -21,  -5,   7),
    ( 3.68,  17,   0, -21,  -5,   7),
    ( 3.87,   0,  12,  31, -19,   0),
    # Bar 2
    ( 4.00, -44,   9,  52, -40, -14),
    ( 4.24, -56,  64,  67, -38, -24),
    ( 4.40, -39, 105,  81, -23, -25),
    ( 4.52,  -7, 108, 100,   8, -16),
    ( 4.74,  63,  80,  78,  43,   2),
    ( 4.90,  58,  33,  25,  50,  28),
    ( 5.04,  42,  15, -17,  11,  46),
    ( 5.19,  30,   0, -22, -17,  31),
    ( 5.29,  30,   0, -18, -23,  15),
    ( 5.68,  30,   0, -18, -23,  15),
    ( 5.84,  28,   0, -10, -18,  14),
    ( 6.22,  14,   0,   7, -12,   0),
    ( 6.32,  12,   3,  19, -10, -16),
    ( 6.40,  12,   0,  25, -10, -27),
    ( 6.61,  12,   0,  25, -10, -27),
    ( 6.76,  13,   3,  17,  -7,  -6),
    ( 7.00,  16,  15,  -4,  12,  24),
    ( 7.21,   6,  17,  25,   0,  10),
    ( 7.32, -16,  12,  36, -16,  -1),
    ( 7.44, -37,   0,  37, -32, -14),
    ( 7.60, -37,   0,  37, -32, -14),
    ( 7.75, -23,  10,  26, -22,  11),
    ( 7.91,  10,  27,   0,   2,  37),
    # Bar 3
    ( 8.06,  20,  33, -24,  11,  53),
    ( 8.20,  17,  24, -17,   6,  46),
    ( 8.36,   9,   8,  16,   4,  -3),
    ( 8.50,   6,   0,  31,   3, -29),
    ( 8.69,   6,   0,  31,   3, -29),
    ( 8.81,  10,   6,  16,   6,   4),
    ( 8.98,  20,  24, -21,  10,  44),
    ( 9.14,  21,  28, -30,  13,  47),
    ( 9.31,  15,  12, -24,  13,  34),
    ( 9.46,   7,   0, -14,  13,  13),
    ( 9.83,   7,   0, -14,  13,  13),
    (10.08,   6,   0,   4,   8,   5),
    (10.25,   8,   0,   2,   8,   5),
    (10.42,   5,   0,  -8,  29,  13),
    (10.48,   0,   3, -14,  37,  14),
    (10.80, -24,   6, -19,  74,  25),
    (11.00, -31,   5, -21, 110,  19),
    (11.35,  -7,   9,  -4, 180,  23),
    (11.65,   4,   0,  12, 237,   6),
    # Bar 4
    (12.08,   4,   0,  12, 257,   1),
    (12.31,  10,   5,  13, 283,   6),
    (12.56,  17,   0,  17, 298,   5),
    (12.77,  17,   0,  17, 298,   5),
    (13.02,  15,  12,  25, 290,  11),
    (13.21,  16,   5,  23, 316,  12),
    (13.45,  18,   0,   4, 339,   4),
    (13.72,  18,   0,   4, 339,   4),
    (14.00,   9,   0,   4, 351,   1),
    (14.31,   9,   0,   4, 351,   1),
    (14.64,   3,   0,  -6, 340,   5),
    (14.81,   3,   0,  -6, 340,   5),
    (15.13,   6,   0,  -4, 335,   6),
    (15.43,  30,   0, -19, 349,  13),
    (15.74,  30,   0, -19, 349,  13),
    (15.90,  22,  15, -24, 356,  34),
    # Bar 5
    (16.06,  12,  27, -32, 370,  49),
    (16.20,   9,  19, -16, 373,  35),
    (16.32,  10,   9,  14, 377,  -1),
    (16.44,  10,   0,  28, 380, -27),
    (16.68,  10,   0,  28, 380, -27),
    (16.80,  10,   3,  21, 384,   0),
    (17.00,   9,   0, -11, 394,   9),
    (17.38,   6,   0, -19, 400,  12),
    (17.65,   6,   0, -19, 400,  12),
    (18.00,  16,  10, -10, 377,  18),
    (18.25,  14,   0,  -6, 361,   6),
    (18.52,   2,   0, -14, 346,   8),
    (18.75,   2,   0, -14, 346,   8),
    (18.98,  24,   3,   1, 314,  19),
    (19.16,  18,  21,  14, 296,  32),
    (19.35,  23,  17,  21, 277,  37),
    (19.53,  28,   0,  17, 262,  16),
    (19.64,  28,   0,  17, 262,   4),
    (19.79,  40,  13,  12, 282,  33),
    (19.91,  44,   0,   8, 302,  26),
    # Bar 6
    (20.04,  44,   0,   8, 302,  17),
    (20.16,  44,   0,   8, 302,  24),
    (20.32,  23,   8, -14, 354,  27),
    (20.50,  14,  19, -22, 365,  31),
    (20.79, -15,   8, -22, 403,  25),
    (20.96, -26,   0, -17, 433,  24),
    (21.14, -26,   0, -17, 433,  24),
    (21.28, -32,  16, -21, 441,  44),
    (21.44, -39,  26, -22, 449,  53),
    (21.58, -36,  14, -21, 448,  41),
    (21.75, -24,   2, -18, 430,  23),
    (21.95,  12,   0, -20, 389,  16),
    (22.14,  12,   0, -20, 389,  16),
    (22.27,  17,   9,  11, 377,   3),
    (22.39,  21,   0,  31, 370, -28),
    (22.57,  21,   0,  31, 370, -28),
    (22.69,  19,   1,  22, 369,  -3),
    (22.83,  16,   0,   0, 367,   1),
    (22.98,  16,   0,   0, 367,   1),
    (23.08,  16,   0,   0, 367,   1),
    (23.21,  42,   9,   2, 375,   7),
    (23.32,  64,   5,  -4, 385,   6),
    (23.39,  66,   0,  -6, 390,   0),
    (23.56,  66,   0,  -6, 390,   0),
    (23.68,  42,  10,   0, 378,  12),
    (23.82,   9,   0,   2, 369,   1),
    # Bar 7
    (24.04,   9,   0,   2, 369,   1),
    (24.19,   5,   2, -16, 359,  13),
    (24.32, -13,   0, -19, 354,  15),
    (24.58, -13,   0, -19, 354,  15),
    (24.70,   4,   2, -17, 365,  13),
    (24.83,   7,   0,   1, 367,   0),
    (25.07,   7,   0,   1, 367,   0),
    (25.26,  57,  11,   0, 381,   8),
    (25.42,  82,  10,  -6, 393,   1),
    (25.58,  82,   0,  -6, 393,   0),
    (25.78,  82,   0,  -6, 393,   0),
    (25.92,  48,   8,   0, 380,   9),
    (26.07,   9,   0,   0, 369,   3),
    (26.22,   9,   0,   0, 369,   3),
    (26.40,   7,   5, -12, 367,  18),
    (26.55,   5,   0, -16, 364,  13),
    (26.76,   5,   0, -16, 364,  13),
    (26.99,   9,  19, -26, 368,  41),
    (27.15,   9,  19, -23, 369,  42),
    (27.36,   9,   0, -14, 371,  11),
    (27.65,   9,   0, -14, 371,  11),
    (27.93,   7,  21, -21, 368,  41),
    # Bar 8
    (28.12,   6,  27, -26, 368,  48),
    (28.27,   6,  13,   4, 362,  13),
    (28.46,   1,   0,  31, 351, -24),
    (28.71,   1,   0,  31, 351, -24),
    (28.88,   8,   0,  14, 320,   3),
    (29.08,   8,   0,  14, 320,   3),
    (29.32,   5,   0,  13, 302,   0),
    (29.80,   5,   0,  13, 302,   0),
    (29.98,  10,  15,  -9, 321,  33),
    (30.13,  13,  19, -13, 334,  41),
    (30.29,   7,   9,  18, 346,   2),
    (30.42,  -2,   0,  29, 354, -24),
    (30.67,  -2,   0,  29, 354, -24),
    (30.83,  -5,   0,  13, 377,   7),
    (31.00,  -8,   0,   1, 396,   6),
    (31.19,  -8,   0, -12, 429,  13),
    (31.44,  -8,   0, -12, 429,  13),
    (31.70, -20,   4, -21, 453,  23),
    (32.00,  10,  16, -18, 467,  30),
])


def pin_contact(keys, start, end, reference, sole_z=.246):
    """Keep a shoe's toe (or heel) fixed while the ankle rolls around it."""
    # Land and push off smoothly on either side of a planted interval.
    t = np.arange(N) / FPS
    w = np.clip(1 - np.maximum(start-t, t-end)*8, 0, 1)
    w = (w*w*(3-2*w))[:, None]
    yaw, pitch = np.radians(keys[:, 3:5]).T
    reach = 100*(sole_z*np.cos(pitch) - .13*np.sin(pitch))
    contact = keys[:, [0, 2]] + np.column_stack((np.sin(yaw), np.cos(yaw)))*reach[:, None]
    keys[:, [0, 2]] += w*(contact[round(reference*FPS)]-contact)


# Support under the fan kick, side touch, left turn, double tap and heel plant.
pin_contact(RIGHT, 4.125, 5.125, 4.4375)
pin_contact(RIGHT, 17.375, 17.6875, 17.375)
pin_contact(RIGHT, 19.5, 19.75, 19.5)
pin_contact(LEFT, 19.9375, 20.125, 20.0625)
pin_contact(RIGHT, 25.5625, 25.75, 25.5625, sole_z=-.111)


def rotate(yaw):
    return Quaternion((0,1,0), yaw)


def ankle(key):
    x, lift, z, angle, pitch = key
    pitch = math.radians(pitch)
    y = .13*math.cos(pitch) + max(.246*math.sin(pitch), -.111*math.sin(pitch))
    return Vector((x/100, y+lift/100, z/100)), math.radians(angle), pitch


# Widen knee clearance on crossovers and guide the knee up through the kick.
CROSS = track([(0,0),(3.59,0),(4.06,.30),(4.28,0),(6.94,0),(7.44,.51),
               (7.79,.41),(8.2,0),(9.15,0),(9.6,.25),(10,0),(18.18,0),
               (18.54,.53),(18.76,.46),(19.05,0),(24.1,0),(24.56,.19),(25,0),(32,0)])[:,0]
KICK = track([(0,0),(3.95,0),(4.38,1),(4.8,1),(5.14,0),(32,0)])[:,0]


def leg_rotations(hip, shoe, side, pelvis, frame):
    target, yaw, pitch = shoe
    delta = target - hip
    # A straight leg can reach only so far. Keep the sole on the floor and
    # retain a little knee flexion at the widest landing.
    reach = math.sqrt(max(0, 1.096**2 - delta.y**2))
    horizontal = math.hypot(delta.x, delta.z)
    if horizontal > reach:
        delta.x *= reach / horizontal
        delta.z *= reach / horizontal
    pole = rotate(.82*pelvis + .18*yaw) @ Vector((side*(.27+CROSS[frame]), KICK[frame] if side==1 else 0,1))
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


def pose(frame):
    yaw, pitch, roll = TORSO[frame]
    gaze, nod, tilt = GAZE[frame]
    pelvis = PELVIS[frame]
    facing = rotate(pelvis)
    root = Vector((TRAVEL[frame], HEIGHT[frame]-1.23,0))
    torso = Euler((pitch,yaw-pelvis,roll),'YXZ').to_quaternion()
    head = Euler((nod-.34*pitch,gaze,tilt),'YXZ').to_quaternion()
    joints = [(root,facing),(ZERO,torso),(ZERO,head)]
    for side, upper, fore, feet in ((-1,U_R,F_R,RIGHT),(1,U_L,F_L,LEFT)):
        arm = DOWN.rotation_difference(Vector(upper[frame]))
        wrist = Vector(fore[frame]).normalized()
        hand = DOWN.rotation_difference(wrist)
        # Use a forward intermediate axis as the hand rises to the brim.
        # Rotating directly from down to up would flip the wrist at the peak.
        if wrist.y > .3:
            axis = Vector((0,0,1))
            raised = axis.rotation_difference(wrist) @ DOWN.rotation_difference(axis)
            hand = hand.slerp(raised, min(1, (wrist.y-.3)/.5))
        hip = root + facing @ Vector((side*.135,1.23,0))
        legs = leg_rotations(hip,ankle(feet[frame]),side,pelvis,frame)
        joints.extend((ZERO,q) for q in (arm,arm.inverted() @ hand,*legs))
    return joints



def bake():
    bpy.ops.wm.open_mainfile(filepath=str(HERE/'Groove-Ensemble.blend'), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    rig = bpy.data.objects['Dante']
    for obj in list(scene.objects):
        if obj != rig and obj.parent != rig:
            bpy.data.objects.remove(obj, do_unlink=True)
    rig.location = ZERO
    rig.scale = (1, 1, 1)
    scene.frame_start, scene.frame_end = 1, N
    scene.render.fps, scene.render.fps_base = 27, 27 / (FPS * 102 / 60)
    action = bpy.data.actions.new('Top Rock')
    action['beats'] = BEATS
    action['source_in_seconds'] = 20.0
    action['first_beat_frame'] = 10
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
    raw = bytearray(struct.pack('<HH', N, BEATS))
    for frame in range(N):
        scene.frame_set(frame+1)
        for j, name in enumerate(JOINTS):
            loc, q, _ = rig.pose.bones[name].matrix_basis.decompose()
            row = curves[j][frame]
            assert (loc - Vector(row[:3])).length < 1e-4 and abs(q.dot(Quaternion(row[3:]))) > .99999, (frame, name, loc, q, row)
            raw.extend(struct.pack('<7h', *[round(x*18000) for x in loc],
                                   *[round(x*32767) for x in (q.x,q.y,q.z,q.w)]))
    scene.frame_set(1)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Top-Rock.blend'), compress=True)
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    (HERE.parents[1]/'district'/'toprock.bin').write_bytes(packed)
    print(f'Top Rock: {N} frames, {BEATS} beats, {len(packed)} bytes')


if __name__ == '__main__':
    bake()
