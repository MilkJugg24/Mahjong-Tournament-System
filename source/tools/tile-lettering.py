#!/usr/bin/env python3
"""Draw the characters on the tiles, and print them as SVG paths for look.js.

Original lettering in the manner of the tiles most riichi players know: a bold,
relaxed brush, strokes climbing to the right with heavy ends, characters tall
enough to fill the face. Nothing is traced from a real set and no font is used.

Each stroke is a list of (x, y, half-width) points down the middle of the
brush, in a box 100 wide and 130 tall; a repeated point makes a corner rather
than a curve. The brush is a circle swept along them.

    pip install shapely
    python3 source/tools/tile-lettering.py
"""
from shapely.geometry import Point
from shapely.ops import unary_union

GLYPHS = {
    'E': [  # 東
        [(22, 29, 3), (48, 25, 3.6), (76, 17, 5.2)],
        [(26, 44, 4.4), (31, 60, 4), (35, 77, 4)],
        [(26, 45, 4), (48, 40, 3.8), (72, 33, 6), (72, 33, 6), (69, 52, 5.4), (64, 71, 4.6)],
        [(31, 59, 2.8), (66, 52, 3.4)],
        [(35, 74, 2.8), (64, 68, 3.4)],
        [(45, 3, 2.4), (51, 9, 6.2), (50, 40, 5.4), (50, 92, 5.8), (47, 126, 3)],
        [(47, 78, 4.4), (33, 94, 4.4), (5, 108, 2.4)],
        [(53, 76, 3), (69, 90, 5.4), (84, 97, 7), (97, 101, 2.6)],
    ],
    'S': [  # 南
        [(50, 3, 2.4), (56, 10, 6.6), (54, 24, 4.6), (52, 42, 4)],
        [(35, 28, 3), (54, 24, 3.8), (72, 18, 4.8)],
        [(25, 55, 4), (22, 72, 4.4), (28, 98, 4.6), (34, 113, 3)],
        [(6, 65, 2.6), (30, 52, 4), (62, 39, 5.4), (62, 39, 5.4), (80, 52, 6.2), (92, 66, 7),
         (92, 66, 7), (84, 94, 7), (66, 118, 5.4), (57, 119, 2.8)],
        [(42, 60, 3), (45, 69, 3.8)],
        [(66, 55, 4), (60, 66, 2.8)],
        [(38, 78, 2.8), (71, 70, 3.6)],
        [(38, 93, 2.8), (71, 85, 3.6)],
        [(55, 72, 3.4), (54, 110, 3.8)],
    ],
    'W': [  # 西
        [(5, 25, 2.6), (44, 18, 3.6), (76, 9, 5.4), (92, 13, 6.4), (97, 17, 2.6)],
        [(13, 46, 4.2), (20, 74, 4.4), (29, 106, 4)],
        [(13, 48, 3.8), (50, 42, 4), (92, 35, 6.2), (92, 35, 6.2), (86, 70, 6.6), (73, 104, 5)],
        [(29, 104, 3.4), (73, 99, 4.4)],
        [(43, 22, 3.6), (43, 60, 3.2), (41, 99, 2.8)],
        [(61, 18, 3.6), (59, 60, 3.2), (57, 98, 2.8)],
    ],
    'N': [  # 北
        [(37, 26, 2.6), (41, 32, 4.8), (41, 70, 4.8), (39, 108, 2.8)],
        [(12, 56, 3), (25, 53, 4.4), (41, 48, 3)],
        [(2, 104, 2.8), (10, 98, 5), (40, 78, 2.8)],
        [(57, 5, 2.4), (63, 12, 6.6), (62, 60, 5.4), (62, 92, 5.6), (62, 92, 5.6), (68, 105, 6),
         (90, 104, 6.6), (97, 96, 2.6)],
        [(64, 66, 3), (78, 54, 4.8), (88, 45, 5), (91, 41, 2.6)],
    ],
    'C': [  # 中
        [(48, 3, 2.6), (54, 11, 7), (53, 60, 5.8), (51, 127, 3)],
        [(12, 43, 4.6), (18, 60, 4.4), (24, 80, 4)],
        [(12, 45, 4), (52, 37, 4.2), (89, 28, 7), (89, 28, 7), (84, 50, 6), (76, 71, 4.6)],
        [(24, 75, 3.2), (76, 66, 4.2)],
    ],
}


def spine(points, steps=10):
    """Catmull-Rom through the points, broken wherever one is repeated."""
    runs, run = [], [points[0]]
    for p in points[1:]:
        if p == run[-1]:
            runs.append(run)
            run = [p]
        else:
            run.append(p)
    runs.append(run)
    for r in runs:
        q = [r[0], *r, r[-1]]
        for i in range(1, len(q) - 2):
            for s in range(steps + 1):
                t = s / steps
                yield tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                                   + (3 * b - a - 3 * c + d) * t ** 3)
                            for a, b, c, d in zip(q[i - 1], q[i], q[i + 1], q[i + 2]))


def brush(points):
    dabs = [Point(x, y).buffer(w, 6) for x, y, w in spine(points)]
    return unary_union([a.union(b).convex_hull for a, b in zip(dabs, dabs[1:])])


def path(strokes):
    shape = unary_union([brush(s) for s in strokes]).simplify(0.3)
    parts = shape.geoms if hasattr(shape, 'geoms') else [shape]
    out = ''
    for part in parts:
        for ring in [part.exterior, *part.interiors]:
            pts = [f'{x:.1f} {y:.1f}'.replace('.0', '') for x, y in ring.coords[:-1]]
            out += 'M' + 'L'.join(pts) + 'Z'
    return out


if __name__ == '__main__':
    for key, strokes in GLYPHS.items():
        print(key, path(strokes))
