"""Mounting heads ("slots"): the metal that holds a diamond and connects it to a jewelry piece.

Every head is modelled around one specific diamond (unit girdle width, girdle plane at z = 0), so
bezels, halos and prongs follow that stone's outline exactly. `Head.base_z` is the height at which
the head meets the jewelry piece; the runtime scales the head with the stone and seats it there.
"""
import math

import geometry as g
import scene

ALL_SLOTS = [
    "4-prong", "6-prong", "bar", "bezel", "channel", "flush", "half-bezel", "halo",
    "invisible", "pave", "tension", "v-prong-tips",
]

# Which slots can hold which diamond shape. Mirrored by src/compatibilities/DiamondCompatibility.ts
# (tests/assets.test.ts fails if the two drift apart).
_ROUND = ["4-prong", "6-prong", "bar", "bezel", "channel", "flush", "half-bezel", "halo", "pave", "tension"]
SHAPE_SLOTS = {
    "round-brilliant": _ROUND,
    "round": _ROUND,
    "old-european": ["4-prong", "6-prong", "bezel", "flush", "half-bezel", "halo"],
    "old-mine": ["4-prong", "bezel", "half-bezel", "halo"],
    "cushion": ["4-prong", "bezel", "half-bezel", "halo", "pave"],
    "oval": ["4-prong", "6-prong", "bar", "bezel", "half-bezel", "halo", "pave"],
    "princess": ["4-prong", "bar", "bezel", "channel", "halo", "invisible", "pave", "tension", "v-prong-tips"],
    "emerald": ["4-prong", "bar", "bezel", "channel", "half-bezel", "halo", "invisible", "tension"],
    "asscher": ["4-prong", "bar", "bezel", "channel", "halo", "invisible"],
    "radiant": ["4-prong", "bar", "bezel", "channel", "halo", "invisible", "pave"],
    "marquise": ["6-prong", "bezel", "halo", "v-prong-tips"],
    "pear": ["6-prong", "bezel", "halo", "v-prong-tips"],
    "heart": ["bezel", "halo", "v-prong-tips"],
    "trillion": ["bezel", "halo", "v-prong-tips"],
    "rose": ["6-prong", "bezel", "flush", "halo"],
}

# Which slots each jewelry type offers. Mirrored by src/compatibilities/SlotCompatibility.ts.
JEWELRY_SLOTS = {
    "ring": ALL_SLOTS,
    "earring": ["4-prong", "6-prong", "bezel", "flush", "half-bezel", "halo", "v-prong-tips"],
}

# Extra round prongs that keep a stone with pointed corners in place next to its V-tips (degrees).
_V_EXTRA_PRONGS = {
    "marquise": [28, 152, 208, 332],
    "pear": [8, 172, 228, 312],
    "heart": [15, 165, 62, 118],
}


class Head:
    def __init__(self, metal, accents, base_z):
        self.metal = metal
        self.accents = accents
        self.base_z = base_z


class Builder:
    def __init__(self, stone, jewelry_type, shape):
        self.stone = stone
        self.shape = shape
        self.outline = stone.outline
        self.top = stone.girdle_top
        self.bottom = stone.girdle_bottom
        clearance = 0.12 if jewelry_type == "ring" else 0.08
        self.zb = -(max(stone.depth, 0.2) + clearance)
        self.lip = stone.crown_z(0.03) + 0.014  # height of metal folded over the girdle
        self.under = min(stone.pavilion_z(0.05), self.bottom) - 0.03  # safely below the pavilion, 0.05 in
        self.metal = []
        self.accents = []

    # -- shared pieces ---------------------------------------------------- #
    def add(self, part):
        self.metal.append(scene.clean(part))

    def stub(self):
        """Solid foot that sinks into the band / sits on the earring post."""
        zb = self.zb
        ring = self.outline.ring(48)
        self.add(g.sweep(ring, [(0, 0, zb + 0.05), (0.3, 0, zb + 0.05), (0.24, 0, zb - 0.07), (0, 0, zb - 0.07)]))

    def _pavilion_at(self, fraction):
        return self.bottom - (1 - fraction) * (self.stone.depth + self.bottom)

    def _knee(self, theta):
        px, py = self.outline.point(theta)
        return (px * 0.7, py * 0.7, self._pavilion_at(0.7) - 0.13)

    def prong(self, theta, radius=0.04, claw=True):
        px, py = self.outline.point(theta)
        nx, ny = self.outline.normal(theta)
        out = radius * 0.75
        path = [
            (px * 0.26, py * 0.26, self.zb + 0.03),
            self._knee(theta),
            (px + nx * out, py + ny * out, self.bottom - 0.05),
        ]
        if claw:
            path.append((px + nx * out, py + ny * out, self.top + 0.03))
            path.append((px - nx * 0.05, py - ny * 0.05, self.stone.crown_z(0.05) + radius * 0.55))
            self.add(g.tube(path, lambda t: radius * (1.0 - 0.25 * t), segments=10))
        else:
            self.add(g.tube(path, radius, segments=10, tip=False))

    def rail(self, radius=0.024):
        """Gallery wire that ties the prongs together under the stone."""
        z = self._pavilion_at(0.7) - 0.13
        profile = [(0.7, radius * math.cos(a), z + radius * math.sin(a)) for a in g._lin(0, g.TAU, 9)[:-1]]
        self.add(g.sweep(self.outline.ring(72), profile))

    def cup_profile(self, rim, seat=True, flare=0.05):
        """Closed cross-section: `rim` (inside to outside), then a wall tapering down to the foot and back up."""
        zb = self.zb
        profile = list(rim) + [
            (0.5, flare, zb + 0.14),
            (0.3, 0.02, zb + 0.02),
            (0.3, -0.03, zb + 0.02),
            (0.5, -0.01, zb + 0.17),
            (1, -0.05, self.under),
        ]
        if seat:
            profile.append((1, 0.004, self.bottom - 0.004))
        return profile

    def bezel_rim(self, outer=0.075):
        return [
            (1, 0.004, self.top + 0.004),
            (1, -0.03, self.lip),
            (1, 0.03, self.lip + 0.018),
            (1, outer, self.lip - 0.004),
            (1, outer, self.bottom - 0.14),
        ]

    def prong_basket(self, degrees, radius=0.04):
        self.stub()
        self.rail()
        for a in degrees:
            self.prong(math.radians(a), radius)

    def corner_angle(self):
        c = self.outline.prong4 or math.atan2(self.outline.length, 1.0)
        return math.degrees(c)

    def accent(self, center, up, diameter):
        self.accents.append(scene.clean(g.stone(center, up, diameter)))

    def result(self):
        return Head(g.merge(self.metal), g.merge(self.accents) if self.accents else None, self.zb)

    # -- the twelve slots ------------------------------------------------- #
    def four_prong(self):
        c = self.corner_angle()
        self.prong_basket([c, 180 - c, 180 + c, 360 - c])

    def six_prong(self):
        self.prong_basket([90, 270, 30, 150, 210, 330], radius=0.036)

    def bezel(self):
        self.stub()
        self.add(g.sweep(self.outline.ring(120), self.cup_profile(self.bezel_rim())))

    def half_bezel(self):
        self.stub()
        profile = self.cup_profile(self.bezel_rim())
        span = math.radians(50)
        for centre in (0.0, math.pi):
            ring = self.outline.ring(33, centre - span, centre + span)
            self.add(g.sweep(ring, profile, closed=False))

    def flush(self):
        self.stub()
        rim = [
            (1, 0.004, self.top + 0.004),
            (1, -0.028, self.lip),
            (1, 0.03, self.lip + 0.012),
            (1, 0.3, self.lip - 0.03),
            (1, 0.34, self.lip - 0.1),
            (1, 0.32, self.bottom - 0.2),
        ]
        self.add(g.sweep(self.outline.ring(120), self.cup_profile(rim, flare=0.2)))

    def invisible(self):
        self.stub()
        rim = [(1, -0.004, self.bottom - 0.002), (1, 0.0, self.bottom - 0.07)]
        self.add(g.sweep(self.outline.ring(120), self.cup_profile(rim, seat=False)))

    def halo(self):
        c = self.corner_angle()
        self.prong_basket([c, 180 - c, 180 + c, 360 - c], radius=0.032)
        plate = self.top - 0.006
        rim = [(1, 0.012, plate), (1, 0.2, plate - 0.012), (1, 0.215, plate - 0.07)]
        profile = self.cup_profile(rim, seat=False) + [(1, 0.012, self.bottom - 0.004)]
        self.add(g.sweep(self.outline.ring(120), profile))
        for station in self.outline.along(0.108, 0.098):
            x, y = station["p"]
            self.accent((x, y, plate - 0.002), (0, 0, 1), 0.088)

    def pave(self):
        c = self.corner_angle()
        self.prong_basket([c, 180 - c, 180 + c, 360 - c], radius=0.034)
        top = (1, 0.035, self.bottom - 0.03)
        foot = (0.5, 0.05, self.zb + 0.14)
        rim = [(1, 0.0, self.bottom - 0.012), top]
        self.add(g.sweep(self.outline.ring(120), self.cup_profile(rim, seat=False)))
        # two rows of melee diamonds on the slanted collar under the girdle
        for t, diameter in ((0.2, 0.085), (0.5, 0.07)):
            f = top[0] + (foot[0] - top[0]) * t
            u = top[1] + (foot[1] - top[1]) * t
            z = top[2] + (foot[2] - top[2]) * t
            slope = math.atan2((1 - foot[0]) * 0.5, top[2] - foot[2])  # lean of the collar wall
            for station in self.outline.along(0.0, diameter * 1.12 / f):
                (x, y), (nx, ny) = station["p"], station["n"]
                up = (nx * math.cos(slope), ny * math.cos(slope), -math.sin(slope))
                self.accent((x * f + nx * (u + 0.004), y * f + ny * (u + 0.004), z), up, diameter)

    def channel(self):
        self.stub()
        o, zb = self.outline, self.zb
        lo, hi = o.min_y, o.max_y
        wall = 0.11
        profile = [
            (lo - wall, zb), (hi + wall, zb),
            (hi + wall, self.lip + 0.016), (hi - 0.035, self.lip + 0.004),
            (hi + 0.004, self.top + 0.004), (hi + 0.004, self.bottom - 0.004),
            (hi - 0.05, self.under), (hi - 0.05, zb + 0.1),
            (lo + 0.05, zb + 0.1), (lo + 0.05, self.under),
            (lo - 0.004, self.bottom - 0.004), (lo - 0.004, self.top + 0.004),
            (lo + 0.035, self.lip + 0.004), (lo - wall, self.lip + 0.016),
        ]
        self.add(g.extrude(profile, "x", o.min_x - 0.14, o.max_x + 0.14))

    def _jaw(self, profile, half_depth):
        for sign in (1, -1):
            self.add(g.extrude([(x * sign, z) for x, z in profile], "y", -half_depth, half_depth))

    def bar(self):
        self.stub()
        w = self.outline.max_x
        profile = [
            (w + 0.004, self.bottom - 0.004), (w + 0.004, self.top + 0.004),
            (w - 0.032, self.lip + 0.004), (w + 0.1, self.lip + 0.016),
            (w + 0.1, self.bottom - 0.2), (0.22, self.zb), (0.1, self.zb),
            (w - 0.05, self.bottom - 0.24), (w - 0.05, self.under),
        ]
        self._jaw(profile, self.outline.length * 0.3)

    def tension(self):
        self.stub()
        w = self.outline.max_x
        profile = [
            (w + 0.004, self.bottom - 0.004), (w + 0.004, self.top + 0.004),
            (w - 0.026, self.top + 0.05), (w + 0.2, self.top + 0.09),
            (w + 0.3, self.bottom - 0.14), (0.3, self.zb), (0.12, self.zb),
            (w + 0.08, self.bottom - 0.2), (w - 0.026, self.bottom - 0.075),
        ]
        self._jaw(profile, 0.17)

    def v_prong_tips(self):
        self.stub()
        self.rail()
        wall = [
            (1, 0.004, self.bottom - 0.03), (1, 0.004, self.top + 0.004),
            (1, -0.03, self.lip), (1, 0.03, self.lip + 0.016),
            (1, 0.062, self.lip - 0.01), (1, 0.062, self.bottom - 0.07),
        ]
        for theta in self.outline.sharp:
            self.add(g.sweep(self.outline.arc_around(theta, 0.15), wall, closed=False))
            self.prong(theta, radius=0.042, claw=False)
        for a in _V_EXTRA_PRONGS.get(self.shape, []):
            self.prong(math.radians(a), radius=0.036)


_BUILDERS = {
    "4-prong": Builder.four_prong,
    "6-prong": Builder.six_prong,
    "bar": Builder.bar,
    "bezel": Builder.bezel,
    "channel": Builder.channel,
    "flush": Builder.flush,
    "half-bezel": Builder.half_bezel,
    "halo": Builder.halo,
    "invisible": Builder.invisible,
    "pave": Builder.pave,
    "tension": Builder.tension,
    "v-prong-tips": Builder.v_prong_tips,
}


def build(slot, stone, jewelry_type, shape):
    builder = Builder(stone, jewelry_type, shape)
    _BUILDERS[slot](builder)
    return builder.result()
