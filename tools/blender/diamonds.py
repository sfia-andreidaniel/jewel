"""Diamond shapes, cut the way a lapidary does it: start from a tall prism of the
girdle outline and slice one plane per facet (bmesh bisect)."""
import math

import bmesh
from mathutils import Vector

import geometry as g

CARAT_MM3 = 200.0 / 3.51  # 1 ct = 0.2 g, diamond density 3.51 g/cm3


class Stone:
    """A cut diamond: mesh data plus the measurements the settings need."""

    def __init__(self, outline, verts, faces, volume, girdle, table_z, table, depth):
        self.outline = outline
        self.verts = verts
        self.faces = faces
        self.girdle = girdle  # half girdle thickness
        self.girdle_top = girdle
        self.girdle_bottom = -girdle
        self.table_z = table_z
        self.table = table  # table width as a fraction of the girdle width
        self.depth = depth  # culet depth below the girdle plane (positive)
        self.width_mm = (CARAT_MM3 / volume) ** (1.0 / 3.0)  # girdle width of a 1 ct stone

    def crown_z(self, inset):
        """Approximate crown height at a distance `inset` inwards from the girdle edge."""
        run = max(1e-6, 0.5 * (1.0 - self.table))
        return self.girdle + min(1.0, inset / run) * (self.table_z - self.girdle)

    def pavilion_z(self, inset):
        """Approximate pavilion height at a distance `inset` inwards from the girdle edge."""
        return -self.girdle - min(1.0, inset / 0.5) * (self.depth - self.girdle)


# --------------------------------------------------------------------------- #
# plane cutting
# --------------------------------------------------------------------------- #
def _prism(poly, z0=-2.0, z1=2.0):
    bm = bmesh.new()
    bottom = [bm.verts.new((x, y, z0)) for x, y in poly]
    top = [bm.verts.new((x, y, z1)) for x, y in poly]
    count = len(poly)
    bm.faces.new(top)
    bm.faces.new(list(reversed(bottom)))
    for i in range(count):
        j = (i + 1) % count
        bm.faces.new([bottom[i], bottom[j], top[j], top[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


class Cutter:
    def __init__(self, poly, inside=(0.0, 0.0, 0.0)):
        self.bm = _prism(poly)
        self.inside = Vector(inside)

    def plane(self, a, b, c):
        """Plane through three points as (point, outward normal)."""
        a, b, c = Vector(a), Vector(b), Vector(c)
        normal = (b - a).cross(c - a).normalized()
        if normal.dot(self.inside - a) > 0:
            normal = -normal
        return a, normal

    def cut(self, plane):
        co, no = plane
        bm = self.bm
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-7, plane_co=co, plane_no=no, clear_outer=True, clear_inner=False)
        boundary = [e for e in bm.edges if len(e.link_faces) == 1]
        if boundary:
            bmesh.ops.holes_fill(bm, edges=boundary, sides=0)

    def cut3(self, a, b, c):
        plane = self.plane(a, b, c)
        self.cut(plane)
        return plane

    def cut_z(self, z, up):
        self.cut((Vector((0, 0, z)), Vector((0, 0, 1 if up else -1))))


def _height(plane, x, y):
    co, no = plane
    return co.z - (no.x * (x - co.x) + no.y * (y - co.y)) / no.z


def _finish(bm, mirror=False):
    if mirror:
        on_axis = [f for f in bm.faces if all(abs(v.co.x) < 1e-4 for v in f.verts)]
        bmesh.ops.delete(bm, geom=on_axis, context="FACES")
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.mirror(bm, geom=geom, axis="X", merge_dist=1e-5)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.3), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    open_edges = [e for e in bm.edges if len(e.link_faces) != 2]
    if open_edges:
        detail = "; ".join(f"{tuple(round(c, 4) for c in e.verts[0].co)}-{tuple(round(c, 4) for c in e.verts[1].co)}x{len(e.link_faces)}" for e in open_edges[:8])
        raise RuntimeError(f"diamond mesh is not watertight ({len(open_edges)} open edges): {detail}")
    volume = bm.calc_volume()
    bm.verts.index_update()
    verts = [tuple(v.co) for v in bm.verts]
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return verts, faces, volume


def _lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


# --------------------------------------------------------------------------- #
# cutting styles
# --------------------------------------------------------------------------- #
def brilliant(outline, angles=None, mains=8, phase=0.0, table=0.53, crown=0.162, girdle=0.03, pavilion=0.431,
              star=0.5, lower=0.77, culet=0.0, halves=True, half=False, table_scale=None, apex_scale=None):
    """Brilliant-style faceting: table, mains (bezels), stars, girdle halves, pavilion mains."""
    if angles is None:
        angles = [phase + g.TAU * i / mains for i in range(mains)]
    zg = girdle / 2
    zt = zg + crown
    zc = -zg - pavilion
    apex = (0.0, 0.0, zc)
    if half:
        cutter = Cutter(outline.half, inside=(0.15, 0.0, 0.0))
    else:
        cutter = Cutter([s["p"] for s in outline.ring(144)])

    count = len(angles)
    girdle_pts = [outline.point(a) for a in angles]
    table_scale = table_scale or [1.0] * count
    apex_scale = apex_scale or [1.0] * count
    table_pts = [(p[0] * table * k, p[1] * table * k) for p, k in zip(girdle_pts, table_scale)]
    crown_planes, pav_planes = [], []
    for i, a in enumerate(angles):
        if half and i == count - 1:  # the cleft of a heart has no main facet
            crown_planes.append(None)
            pav_planes.append(None)
            continue
        gp, tp = girdle_pts[i], table_pts[i]
        tx, ty = outline.tangent(a)
        crown_planes.append(cutter.cut3((*tp, zt), (*gp, zg), (gp[0] + tx, gp[1] + ty, zg)))
        deep = (0.0, 0.0, -zg - pavilion * apex_scale[i])
        pav_planes.append(cutter.cut3(deep, (*gp, -zg), (gp[0] + tx, gp[1] + ty, -zg)))

    if halves:
        for i in range(count if not half else count - 1):
            j = (i + 1) % count
            a0 = angles[i]
            a1 = angles[j] if j > i else angles[j] + g.TAU
            mid = outline.point((a0 + a1) / 2)
            g0, g1, t0, t1 = girdle_pts[i], girdle_pts[j], table_pts[i], table_pts[j]

            sx, sy = _lerp(_lerp(t0, t1, 0.5), mid, star)
            sz = min(_height(p, sx, sy) for p in (crown_planes[i], crown_planes[j]) if p)
            # keep star facets shallow: a steep star plane would slice into far-away parts of the crown
            ex, ey = t1[0] - t0[0], t1[1] - t0[1]
            reach = abs((sx - t0[0]) * ey - (sy - t0[1]) * ex) / math.hypot(ex, ey)
            floor = max(zg + 0.3 * crown, zt - reach * math.tan(math.radians(27)))
            tip = (sx, sy, max(floor, min(sz, zt - 1e-4)))
            cutter.cut3((*t0, zt), (*t1, zt), tip)
            cutter.cut3(tip, (*g0, zg), (*mid, zg))
            cutter.cut3(tip, (*mid, zg), (*g1, zg))

            lx, ly = _lerp(mid, (0.0, 0.0), lower)
            lz = max(_height(p, lx, ly) for p in (pav_planes[i], pav_planes[j]) if p)
            low = (lx, ly, max(zc, min(lz, -zg - 0.3 * pavilion)))
            cutter.cut3(low, (*g0, -zg), (*mid, -zg))
            cutter.cut3(low, (*mid, -zg), (*g1, -zg))

    cutter.cut_z(zt, True)
    depth = pavilion + zg
    if culet > 0:
        depth = zg + pavilion * (1 - culet)
        cutter.cut_z(-depth, False)
    verts, faces, volume = _finish(cutter.bm, mirror=half)
    return Stone(outline, verts, faces, volume, zg, zt, table, depth)


def step_cut(outline, corners, crown_steps, pavilion_steps, girdle=0.03):
    """Step faceting (emerald / asscher): concentric tiers parallel to every girdle side."""
    zg = girdle / 2
    cutter = Cutter([s["p"] for s in outline.ring(144)])
    for i in range(len(corners)):
        a, b = corners[i], corners[(i + 1) % len(corners)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, ty)
        tx, ty = tx / ln, ty / ln
        nx, ny = ty, -tx
        for sign, steps in ((1, crown_steps), (-1, pavilion_steps)):
            prev = (0.0, zg)
            for inset, z in steps:
                p0 = (a[0] - nx * prev[0], a[1] - ny * prev[0], sign * prev[1])
                p1 = (a[0] - nx * inset, a[1] - ny * inset, sign * z)
                cutter.cut3(p0, p1, (p0[0] + tx, p0[1] + ty, p0[2]))
                prev = (inset, z)
    table_inset, zt = crown_steps[-1]
    cutter.cut_z(zt, True)
    depth = pavilion_steps[-1][1]
    verts, faces, volume = _finish(cutter.bm)
    return Stone(outline, verts, faces, volume, zg, zt, 1.0 - 2 * table_inset, depth)


def rose_cut(outline, height=0.27, girdle=0.03):
    """Rose cut: flat base, dome of triangular facets rising to a point (no table)."""
    cutter = Cutter([s["p"] for s in outline.ring(144)], inside=(0.0, 0.0, 0.05))
    deg = math.radians
    apex = (0.0, 0.0, height)
    mid_r, mid_z = 0.29, height * 0.58
    ring = [(mid_r * math.cos(deg(60 * i)), mid_r * math.sin(deg(60 * i)), mid_z) for i in range(6)]
    edge = lambda a: (*outline.point(deg(a)), girdle)
    for i in range(6):
        a = 60 * i
        r0, r1 = ring[i], ring[(i + 1) % 6]
        cutter.cut3(apex, r0, r1)
        cutter.cut3(r0, r1, edge(a + 30))
        cutter.cut3(r0, edge(a - 15), edge(a + 15))
        cutter.cut3(r0, edge(a + 15), edge(a + 30))
        cutter.cut3(r0, edge(a - 30), edge(a - 15))
    cutter.cut_z(0.0, False)
    verts, faces, volume = _finish(cutter.bm)
    stone = Stone(outline, verts, faces, volume, girdle, height, 0.0, 0.0)
    stone.girdle_bottom = 0.0
    stone.crown_z = lambda inset: girdle + min(1.0, inset / 0.5) * (height - girdle)
    stone.pavilion_z = lambda inset: 0.0
    return stone


def _rect_corners(outline, ratio, cut):
    h = ratio / 2
    return [
        (0.5, -h + cut), (0.5, h - cut), (0.5 - cut, h), (-0.5 + cut, h),
        (-0.5, h - cut), (-0.5, -h + cut), (-0.5 + cut, -h), (0.5 - cut, -h),
    ]


def _corner_angles(outline):
    c = outline.prong4
    return [0.0, c, math.pi / 2, math.pi - c, math.pi, math.pi + c, 1.5 * math.pi, g.TAU - c]


# --------------------------------------------------------------------------- #
# catalogue: one builder per DiamondShapes enum value
# --------------------------------------------------------------------------- #
def build(shape, cut):
    """Build the stone for `shape`. `cut` holds the proportions from assets/objects/diamond/cut/<cut>.json."""
    p = cut["proportions"]
    ideal = dict(table=p["table"], crown=p["crownHeight"], girdle=p["girdle"], pavilion=p["pavilionDepth"],
                 star=p["starLength"], lower=p["lowerHalfLength"])
    deg = math.radians

    if shape == "round-brilliant":
        return brilliant(g.circle_outline(), **ideal)
    if shape == "round":  # single cut: table + 8 bezels + 8 pavilion mains
        return brilliant(g.circle_outline(), **{**ideal, "table": 0.56, "crown": 0.15}, halves=False)
    if shape == "old-european":
        return brilliant(g.circle_outline(), table=0.42, crown=0.2, girdle=0.035, pavilion=0.46, star=0.4, lower=0.6, culet=0.07)
    if shape == "old-mine":
        return brilliant(g.superellipse_outline(1.08, 2.7), table=0.45, crown=0.2, girdle=0.035, pavilion=0.47, star=0.4, lower=0.55, culet=0.09)
    if shape == "oval":
        return brilliant(g.ellipse_outline(1.35), **{**ideal, "table": 0.56, "crown": 0.15, "pavilion": 0.44})
    if shape == "cushion":
        return brilliant(g.superellipse_outline(1.05, 3.4), **{**ideal, "table": 0.58, "crown": 0.15, "pavilion": 0.46})
    if shape == "princess":
        # corner bezels sit lower than the side bezels and only the corner mains reach the culet,
        # which gives the princess its cross-shaped pavilion
        return brilliant(g.square_outline(), table_scale=[1.0, 0.8] * 4, apex_scale=[1.35, 1.0] * 4,
                         **{**ideal, "table": 0.68, "crown": 0.12, "pavilion": 0.5, "star": 0.55, "lower": 0.6})
    if shape == "radiant":
        outline = g.cut_corner_outline(1.2, 0.13)
        return brilliant(outline, angles=_corner_angles(outline), table_scale=[1.0, 0.9] * 4, apex_scale=[1.25, 1.0] * 4,
                         **{**ideal, "table": 0.62, "crown": 0.13, "pavilion": 0.48, "lower": 0.65})
    if shape == "marquise":
        return brilliant(g.marquise_outline(2.0), **{**ideal, "table": 0.56, "crown": 0.14, "pavilion": 0.44})
    if shape == "pear":
        return brilliant(g.pear_outline(1.5), **{**ideal, "table": 0.56, "crown": 0.14, "pavilion": 0.44})
    if shape == "heart":
        angles = [deg(a) for a in (-90, -62, -36, -12, 10, 32, 58, 90)]
        return brilliant(g.heart_outline(), angles=angles, half=True, **{**ideal, "table": 0.56, "crown": 0.14, "pavilion": 0.44, "lower": 0.7})
    if shape == "trillion":
        return brilliant(g.trillion_outline(), mains=12, **{**ideal, "table": 0.56, "crown": 0.13, "pavilion": 0.4, "lower": 0.7})
    if shape == "emerald":
        ratio, cut_size = 1.4, 0.1
        outline = g.cut_corner_outline(ratio, cut_size)
        return step_cut(outline, _rect_corners(outline, ratio, cut_size),
                        [(0.045, 0.07), (0.1, 0.115), (0.17, 0.15)], [(0.1, 0.185), (0.25, 0.345), (0.5, 0.485)])
    if shape == "asscher":
        outline = g.cut_corner_outline(1.0, 0.2)
        return step_cut(outline, _rect_corners(outline, 1.0, 0.2),
                        [(0.05, 0.08), (0.115, 0.135), (0.195, 0.175)], [(0.1, 0.19), (0.25, 0.36), (0.5, 0.51)])
    if shape == "rose":
        return rose_cut(g.circle_outline())
    raise ValueError(f"unknown diamond shape: {shape}")


SHAPES = [
    "asscher", "cushion", "emerald", "heart", "marquise", "old-european", "old-mine", "oval",
    "pear", "princess", "radiant", "rose", "round", "round-brilliant", "trillion",
]
