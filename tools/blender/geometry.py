"""Pure-python geometry helpers shared by the asset generators.

Conventions (Blender space, Z up):
  * every diamond is normalised so its girdle width (X extent) is 1.0
  * the girdle lies in the XY plane at z = 0, the table points to +Z
  * outlines are counter-clockwise polygons centred on their area centroid
"""
import math

TAU = math.pi * 2.0


# --------------------------------------------------------------------------- #
# 2D outlines
# --------------------------------------------------------------------------- #
class Outline:
    """Girdle outline of a diamond, star-shaped around the origin."""

    def __init__(self, pts, sharp=(), prong4=None):
        area = 0.0
        cx = cy = 0.0
        n = len(pts)
        for i in range(n):
            x0, y0 = pts[i]
            x1, y1 = pts[(i + 1) % n]
            cross = x0 * y1 - x1 * y0
            area += cross
            cx += (x0 + x1) * cross
            cy += (y0 + y1) * cross
        area *= 0.5
        cx /= 6.0 * area
        cy /= 6.0 * area
        sharp_pts = [pts[i] for i in sharp]
        if area < 0:
            pts = list(reversed(pts))
        xs = [p[0] for p in pts]
        scale = 1.0 / (max(xs) - min(xs))
        norm = lambda p: ((p[0] - cx) * scale, (p[1] - cy) * scale)
        self.pts = [norm(p) for p in pts]
        self.sharp = sorted(math.atan2(*reversed(norm(p))) % TAU for p in sharp_pts)
        ys = [p[1] for p in self.pts]
        xs = [p[0] for p in self.pts]
        self.min_x, self.max_x = min(xs), max(xs)
        self.min_y, self.max_y = min(ys), max(ys)
        self.length = self.max_y - self.min_y
        self.prong4 = prong4
        self._rings = {}

    # -- polar access ------------------------------------------------------ #
    def radius(self, theta):
        dx, dy = math.cos(theta), math.sin(theta)
        best = 0.0
        pts = self.pts
        n = len(pts)
        for i in range(n):
            ax, ay = pts[i]
            bx, by = pts[(i + 1) % n]
            ex, ey = bx - ax, by - ay
            den = dx * ey - dy * ex
            if abs(den) < 1e-14:
                continue
            t = (ax * ey - ay * ex) / den
            u = (ax * dy - ay * dx) / den
            if t > 0 and -1e-9 <= u <= 1 + 1e-9 and t > best:
                best = t
        return best

    def point(self, theta):
        r = self.radius(theta)
        return (r * math.cos(theta), r * math.sin(theta))

    def tangent(self, theta, eps=math.radians(1.5)):
        ax, ay = self.point(theta - eps)
        bx, by = self.point(theta + eps)
        d = math.hypot(bx - ax, by - ay)
        return ((bx - ax) / d, (by - ay) / d)

    def normal(self, theta):
        tx, ty = self.tangent(theta)
        return (ty, -tx)

    # -- sampled loops ----------------------------------------------------- #
    def ring(self, count=96, start=None, end=None):
        """Polar-sampled loop (or arc) of dicts {p, n, m}: point, unit normal, miter."""
        closed = start is None
        if closed and count in self._rings:
            return self._rings[count]
        if closed:
            thetas = [TAU * i / count for i in range(count)]
            for s in self.sharp:  # make sure sharp corners are sampled exactly
                k = min(range(count), key=lambda i: abs(_wrap(thetas[i] - s)))
                thetas[k] = s
            thetas.sort()
        else:
            thetas = [start + (end - start) * i / (count - 1) for i in range(count)]
        pts = [self.point(t) for t in thetas]
        result = _with_normals(pts, closed)
        if closed:
            self._rings[count] = result
        return result

    def arc_around(self, theta, half_length, count=13):
        """Arc of the outline centred on angle theta, measured by arc length."""
        dense = self.ring(720)
        k = min(range(720), key=lambda i: abs(_wrap(math.atan2(dense[i]["p"][1], dense[i]["p"][0]) - theta)))
        fwd = _walk(dense, k, +1, half_length)
        back = _walk(dense, k, -1, half_length)
        idx = list(reversed(back)) + [k] + fwd
        step = max(1, len(idx) // (count - 1))
        picked = idx[::step]
        if picked[-1] != idx[-1]:
            picked.append(idx[-1])
        mid = len(idx) // 2
        if idx[mid] not in picked:
            picked.append(idx[mid])
            picked.sort(key=idx.index)
        return _with_normals([dense[i]["p"] for i in picked], False)

    def along(self, offset, spacing):
        """Evenly spaced (by arc length) stations on the outline offset outwards."""
        dense = self.ring(720)
        pts = [(d["p"][0] + d["n"][0] * d["m"] * offset, d["p"][1] + d["n"][1] * d["m"] * offset) for d in dense]
        n = len(pts)
        seg = [math.dist(pts[i], pts[(i + 1) % n]) for i in range(n)]
        total = sum(seg)
        count = max(3, round(total / spacing))
        out = []
        i, acc = 0, 0.0
        for k in range(count):
            target = total * k / count
            while acc + seg[i] < target:
                acc += seg[i]
                i += 1
            f = (target - acc) / seg[i]
            a, b = pts[i], pts[(i + 1) % n]
            p = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
            out.append({"p": p, "n": dense[i]["n"]})
        return out


def _wrap(a):
    return (a + math.pi) % TAU - math.pi


def _walk(dense, k, direction, length):
    n = len(dense)
    out, acc, i = [], 0.0, k
    while acc < length:
        j = (i + direction) % n
        acc += math.dist(dense[i]["p"], dense[j]["p"])
        out.append(j)
        i = j
    return out


def _with_normals(pts, closed):
    n = len(pts)
    out = []
    for i in range(n):
        a = pts[i - 1] if (closed or i > 0) else pts[i]
        b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
        p = pts[i]
        e0 = _unit((p[0] - a[0], p[1] - a[1])) if a != p else None
        e1 = _unit((b[0] - p[0], b[1] - p[1])) if b != p else None
        e0 = e0 or e1
        e1 = e1 or e0
        n0 = (e0[1], -e0[0])
        n1 = (e1[1], -e1[0])
        nx, ny = n0[0] + n1[0], n0[1] + n1[1]
        ln = math.hypot(nx, ny)
        nx, ny = nx / ln, ny / ln
        cos_half = max(0.5, nx * n0[0] + ny * n0[1])
        out.append({"p": p, "n": (nx, ny), "m": 1.0 / cos_half})
    return out


def _unit(v):
    ln = math.hypot(v[0], v[1])
    return (v[0] / ln, v[1] / ln)


def _densify(vertices, step=0.004):
    pts, corner_idx = [], []
    n = len(vertices)
    for i in range(n):
        a, b = vertices[i], vertices[(i + 1) % n]
        corner_idx.append(len(pts))
        count = max(1, int(math.dist(a, b) / step))
        for k in range(count):
            f = k / count
            pts.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return pts, corner_idx


# -- outline factories ------------------------------------------------------ #
def circle_outline():
    return Outline([(0.5 * math.cos(TAU * i / 720), 0.5 * math.sin(TAU * i / 720)) for i in range(720)])


def ellipse_outline(ratio):
    return Outline([(0.5 * math.cos(TAU * i / 720), 0.5 * ratio * math.sin(TAU * i / 720)) for i in range(720)])


def superellipse_outline(ratio, power):
    pts = []
    for i in range(720):
        c, s = math.cos(TAU * i / 720), math.sin(TAU * i / 720)
        pts.append((0.5 * math.copysign(abs(c) ** (2 / power), c), 0.5 * ratio * math.copysign(abs(s) ** (2 / power), s)))
    return Outline(pts)


def square_outline():
    pts, corners = _densify([(0.5, -0.5), (0.5, 0.5), (-0.5, 0.5), (-0.5, -0.5)])
    return Outline(pts, sharp=corners)


def cut_corner_outline(ratio, cut):
    h = ratio / 2
    verts = [
        (0.5, -h + cut), (0.5, h - cut), (0.5 - cut, h), (-0.5 + cut, h),
        (-0.5, h - cut), (-0.5, -h + cut), (-0.5 + cut, -h), (0.5 - cut, -h),
    ]
    pts, _ = _densify(verts)
    return Outline(pts, prong4=math.atan2(h - cut / 2, 0.5 - cut / 2))


def marquise_outline(ratio):
    h = ratio / 2
    big = 0.25 + h * h
    phi = math.asin(h / big)
    right = [(0.5 - big + big * math.cos(a), big * math.sin(a)) for a in _lin(-phi, phi, 360)]
    left = [(-x, -y) for x, y in right]
    pts = right[:-1] + left[:-1]
    return Outline(pts, sharp=[0, len(right) - 1])


def pear_outline(ratio):
    tip = ratio - 0.5
    big = 0.25 + tip * tip
    phi = math.asin(tip / big)
    right = [(0.5 - big + big * math.cos(a), big * math.sin(a)) for a in _lin(0, phi, 240)]
    left = [(-x, y) for x, y in reversed(right)]
    bottom = [(0.5 * math.cos(a), 0.5 * math.sin(a)) for a in _lin(math.pi, TAU, 240)]
    pts = right[:-1] + left[:-1] + bottom[:-1]
    return Outline(pts, sharp=[len(right) - 1])


def heart_outline():
    def curve(t):
        return (16 * math.sin(t) ** 3, 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))

    # tip -> cleft, counter-clockwise. The classic curve ends in a cusp at the cleft, which would
    # leave paper-thin slivers of stone, so it is finished with a straight tangent into the axis.
    cut = 0.35
    right = [curve(t) for t in _lin(math.pi, cut, 360)]
    right[0] = (0.0, right[0][1])
    (ax, ay), (bx, by) = right[-2], right[-1]
    right.append((0.0, by - bx * (by - ay) / (bx - ax)))
    # The classic curve is slightly hollow between the lobe and the tip. Facets are flat cuts, so each
    # half must be convex: take its hull, which straightens that flank like on a real heart cut.
    tip, cleft = right[0], right[-1]
    hull = _convex_hull(right)
    start = hull.index(tip)
    hull = hull[start:] + hull[:start]
    hull = hull[: hull.index(cleft) + 1]
    right = []
    for a, b in zip(hull, hull[1:]):
        count = max(1, int(math.dist(a, b) / 0.1))
        right.extend((a[0] + (b[0] - a[0]) * k / count, a[1] + (b[1] - a[1]) * k / count) for k in range(count))
    right.append(cleft)
    left = [(-x, y) for x, y in reversed(right)]
    pts = right[:-1] + left[:-1]
    outline = Outline(pts, sharp=[0])
    outline.cleft = math.pi / 2
    outline.half = outline.pts[: len(right)]
    return outline


def trillion_outline(bulge=0.11):
    corners = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in (90, 210, 330)]
    pts, sharp = [], []
    for i in range(3):
        a, b = corners[i], corners[(i + 1) % 3]
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        ln = math.hypot(mx, my)
        ox, oy = mx / ln, my / ln
        side = math.dist(a, b)
        sharp.append(len(pts))
        for k in range(240):
            f = k / 240
            push = bulge * side * 4 * f * (1 - f)
            pts.append((a[0] + (b[0] - a[0]) * f + ox * push, a[1] + (b[1] - a[1]) * f + oy * push))
    return Outline(pts, sharp=sharp)


def _convex_hull(points):
    """Counter-clockwise convex hull (Andrew's monotone chain)."""
    pts = sorted(set(points))

    def half(seq):
        out = []
        for p in seq:
            while len(out) >= 2 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]

    return half(pts) + half(reversed(pts))


def _lin(a, b, count):
    return [a + (b - a) * i / (count - 1) for i in range(count)]


# --------------------------------------------------------------------------- #
# 3D mesh parts: every builder returns (verts, faces)
# --------------------------------------------------------------------------- #
def merge(parts):
    verts, faces = [], []
    for pv, pf in parts:
        base = len(verts)
        verts.extend(pv)
        faces.extend([[i + base for i in f] for f in pf])
    return verts, faces


def sweep(ring, profile, closed=True):
    """Sweep a closed profile of (scale, offset, z) stations along an outline ring.

    A station places a vertex at ring.p * scale + ring.n * miter * offset, z.
    Open rings (closed=False) are capped with the profile polygon.
    """
    verts, faces = [], []
    cols, rows = len(ring), len(profile)
    for st in ring:
        (px, py), (nx, ny), m = st["p"], st["n"], st["m"]
        for f, u, z in profile:
            verts.append((px * f + nx * m * u, py * f + ny * m * u, z))
    last = cols if closed else cols - 1
    for i in range(last):
        j = (i + 1) % cols
        for k in range(rows):
            l = (k + 1) % rows
            faces.append([i * rows + k, j * rows + k, j * rows + l, i * rows + l])
    if not closed:
        faces.append(list(range(rows - 1, -1, -1)))
        faces.append([(cols - 1) * rows + k for k in range(rows)])
    return verts, faces


def extrude(profile, axis, lo, hi):
    """Extrude a 2D profile of (a, z) points along X ('x': a is Y) or Y ('y': a is X)."""
    verts = []
    for t in (lo, hi):
        for a, z in profile:
            verts.append((t, a, z) if axis == "x" else (a, t, z))
    n = len(profile)
    faces = [list(range(n - 1, -1, -1)), [n + k for k in range(n)]]
    for k in range(n):
        l = (k + 1) % n
        faces.append([k, l, n + l, n + k])
    return verts, faces


def tube(path, radius, segments=10, tip=True, samples=5):
    """Round tube along a smoothed 3D path; radius is a number or f(t in 0..1)."""
    pts = _catmull_rom(path, samples)
    count = len(pts)
    rad = radius if callable(radius) else (lambda t: radius)
    frames = _frames(pts)
    verts, faces = [], []

    def add_ring(center, normal, binormal, r):
        base = len(verts)
        for s in range(segments):
            a = TAU * s / segments
            c, sn = math.cos(a) * r, math.sin(a) * r
            verts.append(tuple(center[i] + normal[i] * c + binormal[i] * sn for i in range(3)))
        return base

    rings = []
    for i, p in enumerate(pts):
        _, nrm, bin_ = frames[i]
        rings.append(add_ring(p, nrm, bin_, rad(i / (count - 1))))
    if tip:  # hemispherical end
        tan, nrm, bin_ = frames[-1]
        r = rad(1.0)
        for a in (30, 60):
            off, rr = r * math.sin(math.radians(a)), r * math.cos(math.radians(a))
            center = tuple(pts[-1][i] + tan[i] * off for i in range(3))
            rings.append(add_ring(center, nrm, bin_, rr))
        apex = len(verts)
        verts.append(tuple(pts[-1][i] + tan[i] * r for i in range(3)))
    for a, b in zip(rings, rings[1:]):
        for s in range(segments):
            t = (s + 1) % segments
            faces.append([a + s, a + t, b + t, b + s])
    faces.append([rings[0] + s for s in range(segments - 1, -1, -1)])
    if tip:
        for s in range(segments):
            faces.append([rings[-1] + s, rings[-1] + (s + 1) % segments, apex])
    else:
        faces.append([rings[-1] + s for s in range(segments)])
    return verts, faces


def lathe(profile, segments=32):
    """Solid of revolution around Z from (radius, z) stations (ends should sit on the axis)."""
    ring = [{"p": (math.cos(TAU * i / segments), math.sin(TAU * i / segments)), "n": (0, 0), "m": 0} for i in range(segments)]
    return sweep(ring, [(r, 0, z) for r, z in profile])


def sphere(center, radius, segments=8):
    prof = [(radius * math.sin(math.pi * k / 6), center[2] + radius * math.cos(math.pi * k / 6)) for k in range(6, -1, -1)]
    verts, faces = lathe(prof, segments)
    return [(x + center[0], y + center[1], z) for x, y, z in verts], faces


def stone(center, up, diameter, sides=8):
    """Tiny single-cut accent diamond with its girdle centre at `center`, table towards `up`."""
    up = _unit3(up)
    ref = (0, 0, 1) if abs(up[2]) < 0.9 else (1, 0, 0)
    ax = _unit3(_cross(ref, up))
    ay = _cross(up, ax)
    r = diameter / 2

    def place(radius, h, k):
        a = TAU * k / sides
        c, s = math.cos(a) * radius, math.sin(a) * radius
        return tuple(center[i] + ax[i] * c + ay[i] * s + up[i] * h for i in range(3))

    verts = [place(r * 0.56, diameter * 0.15, k) for k in range(sides)]
    verts += [place(r, 0.0, k + 0.5) for k in range(sides)]
    verts.append(tuple(center[i] - up[i] * diameter * 0.42 for i in range(3)))
    culet = sides * 2
    faces = [list(range(sides))]
    for k in range(sides):
        l = (k + 1) % sides
        faces.append([k, sides + k, l])
        faces.append([l, sides + k, sides + l])
        faces.append([sides + l, sides + k, culet])
    return verts, faces


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _unit3(v):
    ln = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
    return (v[0] / ln, v[1] / ln, v[2] / ln)


def _catmull_rom(path, samples):
    if len(path) < 3:
        return list(path)
    ext = [path[0]] + list(path) + [path[-1]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
                for k in range(3)))
    out.append(tuple(path[-1]))
    return out


def _frames(pts):
    count = len(pts)
    tangents = []
    for i in range(count):
        a, b = pts[max(0, i - 1)], pts[min(count - 1, i + 1)]
        tangents.append(_unit3(tuple(b[k] - a[k] for k in range(3))))
    t0 = tangents[0]
    ref = (1, 0, 0) if abs(t0[0]) < 0.9 else (0, 1, 0)
    normal = _unit3(_cross(t0, ref))
    frames = []
    for t in tangents:
        d = sum(normal[k] * t[k] for k in range(3))
        normal = _unit3(tuple(normal[k] - t[k] * d for k in range(3)))
        frames.append((t, normal, _cross(t, normal)))
    return frames
