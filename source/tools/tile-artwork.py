#!/usr/bin/env python3
"""Pull the characters for the tiles out of FluffyStuff's riichi-mahjong-tiles.

The set is public domain (CC0): https://github.com/FluffyStuff/riichi-mahjong-tiles
This flattens its transforms, scales the characters to one shared box 100 wide,
and prints each as the list of SVG paths that look.js and index.html carry.
Only the characters are taken: the tile itself and its colours are ours.

    git clone https://github.com/FluffyStuff/riichi-mahjong-tiles
    pip install fonttools
    python3 source/tools/tile-artwork.py riichi-mahjong-tiles
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

from fontTools.misc.transform import Identity, Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

FILES = {'E': 'Ton', 'S': 'Nan', 'W': 'Shaa', 'N': 'Pei', 'C': 'Chun'}
SVG = '{http://www.w3.org/2000/svg}'


def transform(text):
    if not text:
        return Identity
    name, args = re.match(r'(\w+)\(([^)]*)\)', text).groups()
    v = [float(x) for x in re.split(r'[ ,]+', args.strip())]
    return Transform(*v) if name == 'matrix' else Transform(1, 0, 0, 1, *v)


def paths(element, t=Identity):
    for child in element:
        if child.tag in (SVG + 'g', SVG + 'path'):
            u = t.transform(transform(child.get('transform')))
            if child.tag == SVG + 'path':
                pen = RecordingPen()
                parse_path(child.get('d'), TransformPen(pen, u))
                yield pen
            yield from paths(child, u)


def main(folder):
    found = {k: list(paths(ET.parse(os.path.join(folder, 'Regular', f + '.svg')).getroot()))
             for k, f in FILES.items()}
    boxes = []
    for pens in found.values():
        b = BoundsPen(None)
        for p in pens:
            p.replay(b)
        boxes.append(b.bounds)
    # One box for all, so the characters keep their sizes beside each other.
    left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
    right, bottom = max(b[2] for b in boxes), max(b[3] for b in boxes)
    k = 100 / (right - left)
    print(f'// viewBox 0 0 100 {(bottom - top) * k:.0f}')
    for key, pens in found.items():
        out = []
        for p in pens:
            pen = SVGPathPen(None, ntos=lambda v: f'{v:.1f}'.removesuffix('.0'))
            p.replay(TransformPen(pen, (k, 0, 0, k, -left * k, -top * k)))
            out.append(pen.getCommands())
        print(key, json.dumps(out))


if __name__ == '__main__':
    main(sys.argv[1])
