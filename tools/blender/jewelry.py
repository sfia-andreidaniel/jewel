"""Jewelry pieces, modelled in millimetres. Each piece exposes a `mount` point (glTF coordinates,
Y up) where the base of a mounting head is seated, and a `displayRotation` used to present it."""
import math

import geometry as g
import scene

TYPES = ["ring", "earring"]


class Piece:
    def __init__(self, metal, extras, preview_target):
        self.metal = metal
        self.extras = extras
        self.preview_target = preview_target


def _ring():
    inner = 8.6  # ~17.2 mm inner diameter (US size 7)
    segments, around = 144, 18
    verts, faces = [], []
    for i in range(segments):
        phi = g.TAU * i / segments  # 0 = top of the finger, where the head sits
        lift = math.cos(phi / 2) ** 2
        thickness = 1.5 + 0.55 * lift
        width = 2.3 + 1.1 * lift
        rx, rz = math.sin(phi), math.cos(phi)
        for k in range(around):
            a = g.TAU * k / around
            c, s = math.cos(a), math.sin(a)
            radial = inner + thickness / 2 + (thickness / 2) * math.copysign(abs(c) ** 0.6, c)
            across = (width / 2) * math.copysign(abs(s) ** 0.6, s)
            verts.append((radial * rx, across, radial * rz))
    for i in range(segments):
        j = (i + 1) % segments
        for k in range(around):
            l = (k + 1) % around
            faces.append([i * around + k, j * around + k, j * around + l, i * around + l])
    top = inner + 1.5 + 0.55
    extras = {"kind": "jewelry", "type": "ring", "mount": [0, round(top - 0.35, 3), 0], "displayRotation": [0, 0, 0]}
    return Piece(scene.clean((verts, faces)), extras, (0, 0, 2))


def _earring():
    parts = []
    # post with a rounded tip
    parts.append(g.tube([(0, 0, 0.6), (0, 0, -5.0), (0, 0, -10.2)], 0.42, segments=12, samples=1))
    # pad the head sits on
    parts.append(g.lathe([(0, 0.25), (1.05, 0.25), (1.2, 0.0), (0.6, -0.45), (0, -0.45)], 32))
    # butterfly back: a plate with two scrolls that grip the post
    back = -5.6
    parts.append(g.lathe([(0, back), (2.5, back), (2.5, back - 0.32), (0, back - 0.32)], 32))
    for sign in (1, -1):
        scroll = [
            (2.3 * sign, 0, back - 0.2), (3.0 * sign, 0, back - 1.1), (2.6 * sign, 0, back - 2.2),
            (1.5 * sign, 0, back - 2.5), (0.75 * sign, 0, back - 1.9), (0.9 * sign, 0, back - 1.2),
        ]
        parts.append(g.tube(scroll, 0.36, segments=10))
    metal = g.merge([scene.clean(p) for p in parts])
    extras = {"kind": "jewelry", "type": "earring", "mount": [0, 0.15, 0], "displayRotation": [1.05, 0, 0]}
    return Piece(metal, extras, (0, 0, -4))


def build(jewelry_type):
    return {"ring": _ring, "earring": _earring}[jewelry_type]()
