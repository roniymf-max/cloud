"""Anime hair locks: tapered, flattened clumps laid over the scalp (bangs, side locks, crown).

Every lock is built in head-local space from a root and a tip found by ray casts on the head
mesh; the path follows the skull (slerp of directions from a centre) at a lift that grows toward
the tip, so the clumps overlap like layered anime hair instead of a painted cap.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def _smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def build_locks(hmesh, S, ez, style, material, seed=1):
    """style: dict with bangs (count), bang_len (0..1), spiky (0..1), side (bool), crown (count)."""
    rnd = random.Random(seed)
    bvh = BVHTree.FromObject(hmesh, bpy.context.evaluated_depsgraph_get())
    C = Vector((0.0, 0.006 * S, ez - 0.012 * S))

    def surf(d):
        hit = bvh.ray_cast(C + d * 0.5, -d)
        return (hit[0] - C).length if hit[0] is not None else 0.09 * S

    def hit_from(origin, direction):
        h = bvh.ray_cast(origin, direction)
        return h[0] if h[0] is not None else None

    verts, faces, cols = [], [], []

    def lock(root, tip, w0, lift0, lift1, curl=0.0, n=16, ring=8, flat=0.42, outward=0.0, blunt=0.0):
        d0 = (root - C).normalized()
        d1 = (tip - C).normalized()
        ang = d0.angle(d1)
        pts = []
        for i in range(n + 1):
            t = i / n
            if ang < 1e-4:
                d = d0
            else:
                d = (d0 * math.sin((1 - t) * ang) + d1 * math.sin(t * ang)) / math.sin(ang)
            r = surf(d) + lift0 + (lift1 - lift0) * t ** 1.4 + outward * t ** 3
            p = C + d * r
            p.z -= curl * S * math.sin(math.pi * t) * 0.0
            pts.append(p)
        base = len(verts)
        for i, p in enumerate(pts):
            t = i / n
            fwd = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized()
            nrm = (p - C).normalized()
            side = fwd.cross(nrm).normalized()
            up = side.cross(fwd).normalized()
            w = w0 * ((1 - t) ** 0.75 * (1 - blunt) + blunt * math.sqrt(max(0.0, 1 - t ** 4))) * (0.75 + 0.25 * math.sin(math.pi * min(1.0, t * 1.6)))
            # anime hair shading baked per vertex: dark roots and lock edges, a soft sheen band
            hl = 0.22 * math.exp(-((t - 0.40) / 0.10) ** 2)
            if i == n:
                verts.append(p)
                cols.append(0.80)
                continue
            for k in range(ring):
                a = 2 * math.pi * k / ring
                # lens-shaped section: wide across the scalp, thin and bulging outward
                verts.append(p + side * (math.cos(a) * w) + up * (math.sin(a) * w * flat))
                edge = abs(math.cos(a)) ** 3
                under = max(0.0, -math.sin(a))
                c_ = (0.90 - 0.26 * edge - 0.22 * under) * (0.80 + 0.20 * min(1.0, t / 0.25)) + hl * max(0.0, math.sin(a)) * (1 - edge)
                cols.append(max(0.35, min(1.0, c_)))
        for i in range(n - 1):
            for k in range(ring):
                a0 = base + i * ring + k
                a1 = base + i * ring + (k + 1) % ring
                faces.append((a0, a1, a1 + ring, a0 + ring))
        tipi = base + n * ring
        for k in range(ring):
            a0 = base + (n - 1) * ring + k
            a1 = base + (n - 1) * ring + (k + 1) % ring
            faces.append((a0, a1, tipi))
        faces.append(tuple(base + k for k in reversed(range(ring))))

    def top_point(x, y):
        return hit_from(Vector((x, y, 0.5)), Vector((0, 0, -1)))

    def front_point(x, z):
        return hit_from(Vector((x, -0.5, z)), Vector((0, 1, 0)))

    def ring_point(a, z):
        o = Vector((math.cos(a) * 0.5, C.y + math.sin(a) * 0.5, z))
        return hit_from(o, Vector((-math.cos(a), -math.sin(a), 0)))

    # standard short men's cut: volume on top swept up and slightly to one side, a few loose
    # strands on the forehead, short tidy sides (ears clear) and a tapered nape
    vol = style.get("volume", 1.0)
    part = style.get("part", 0.010) * S
    nfr = style.get("strands", 2)
    whorl = top_point(0.004 * S, 0.030 * S) or C + Vector((0, 0, 0.1 * S))
    HL = ez + style.get("hairline", 0.052) * S          # front hairline height
    centre = style.get("type") == "centre"
    if centre:
        # centre-parted tousled fringe: locks start at the part line and sweep out to both
        # temples in an M-shaped frame; forehead stays visible in the middle
        for sx in (1, -1):
            for j in range(6):
                u = (j + 0.5) / 6                       # 0 near the part .. 1 at the temple
                root = top_point(sx * (0.004 + 0.010 * u) * S, (-0.010 + 0.030 * u + rnd.uniform(-0.004, 0.004)) * S)
                x = sx * (0.010 + 0.052 * u) * S
                zt = HL + (0.014 - 0.030 * u + 0.006 * u * u + rnd.uniform(-0.003, 0.003)) * S
                tip = front_point(x, zt) if u < 0.8 else hit_from(Vector((sx * 0.5, -0.040 * S, zt - 0.006 * S)), Vector((-sx, 0, 0)))
                if root and tip:
                    lock(root, tip, (0.030 + 0.006 * (1 - u)) * S, (0.012 + 0.006 * vol) * S,
                         (0.010 + 0.007 * vol * (1 - 0.5 * u) + rnd.uniform(0, 0.003)) * S,
                         outward=(0.003 + 0.003 * u) * vol * S, blunt=0.0)
        # crown layer for volume: shorter locks fanning from the part, lifted (tousled)
        for sx in (1, -1):
            for j in range(4):
                u = (j + 0.5) / 4
                root = top_point(sx * 0.004 * S, (0.000 + 0.040 * u) * S)
                a = math.radians(rnd.uniform(-8, 8))
                tip = ring_point((0.0 if sx > 0 else math.pi) - sx * 1.0 * (1 - u) + a, ez + (0.058 - 0.008 * j) * S)
                if root and tip:
                    lock(root, tip, 0.028 * S, (0.016 + 0.008 * vol) * S, (0.016 + 0.006 * vol) * S, blunt=0.45)
    neat = style.get("type") == "neat"
    nt = 0 if centre else (13 if neat else 9)
    for j in range(nt):
        u = -1 + 2 * j / (nt - 1)
        x = u * 0.050 * S
        if neat:
            # tidy side-swept fringe: wide overlapping locks with rounded ends on one smooth curve,
            # combed from a side part toward the far temple, sitting above the brows
            sweep = -0.016 * S * (1 - 0.5 * abs(u))
            tip = front_point(x * 1.02 + sweep, HL + (0.012 - 0.012 * u * u - 0.004 * u) * S)
            root = top_point(part + x * 0.35, -0.010 * S) or whorl
            if tip:
                lock(root, tip, (0.032 + 0.004 * (1 - abs(u))) * S, 0.008 * S, (0.007 + 0.004 * vol * (1 - abs(u) * 0.5)) * S,
                     outward=0.002 * vol * S, blunt=0.85)
            continue
        tip = front_point(x * 1.05 + part * 0.5, HL + (0.004 - 0.010 * u * u) * S + rnd.uniform(-0.003, 0.003) * S)
        root = whorl + Vector((x * 0.25, rnd.uniform(-0.004, 0.004) * S, 0))
        if tip:
            lock(root, tip, (0.026 + 0.004 * (1 - abs(u))) * S, 0.009 * S, (0.012 + 0.006 * vol * (1 - abs(u) * 0.6)) * S,
                 outward=0.004 * vol * S, blunt=0.35)
    if neat:
        # crown: smooth locks from the part combed back over the top
        for j in range(7):
            u = -1 + 2 * j / 6
            root = top_point(part + u * 0.012 * S, -0.020 * S)
            tip = ring_point(math.pi / 2 + u * 0.9, ez + 0.030 * S)
            if root and tip:
                lock(root, tip, 0.034 * S, 0.009 * S, 0.008 * S, blunt=0.8)
    # loose strands falling onto the forehead
    for k in range(nfr):
        x = ((0.018 - 0.030 * k) * S + part) if not centre else (0.006 * (1 if k % 2 == 0 else -1) + 0.004 * k) * S
        root = top_point(x * 0.5, -0.040 * S) if not centre else top_point(-x * 0.6, -0.020 * S)
        tip = front_point(x * 1.2, HL - (0.020 + 0.008 * k) * S)
        if root and tip:
            lock(root, tip, 0.012 * S, 0.012 * S, 0.0045 * S)
    # sides: short, combed back and down, ending above the ear
    # two-block cut: the sides are clipped short and high above the ear; the top keeps its volume
    twoblock = style.get("type") == "twoblock"
    for sx in (1, -1):
        for k, yy in enumerate((-0.030, -0.010, 0.012, 0.032)):
            root = top_point(sx * 0.035 * S, (yy - 0.010) * S)
            zz = ez + ((0.044 - 0.006 * k) if twoblock else (0.016 - 0.004 * k)) * S
            tip = hit_from(Vector((sx * 0.5, C.y + yy * S, zz)), Vector((-sx, 0, 0)))
            if root and tip:
                lock(root, tip, 0.026 * S, 0.010 * S, 0.0045 * S, blunt=0.7)
    # back: from the whorl down to a tapered nape
    nb = 9
    for j in range(nb):
        a = math.radians(20 + 140 * j / (nb - 1)) + rnd.uniform(-0.05, 0.05)
        zt = ez - (0.020 + 0.030 * math.sin(a)) * S
        tip = ring_point(a, zt)
        root = whorl + Vector((math.cos(a) * 0.010 * S, math.sin(a) * 0.010 * S, 0))
        if tip:
            lock(root, tip, 0.032 * S, (0.010 + 0.004 * vol) * S, 0.0045 * S, outward=0.002 * S, blunt=0.6)

    me = bpy.data.meshes.new("HairLocks")
    me.from_pydata(verts, [], faces)
    me.validate()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("HairLocks", me)
    bpy.context.collection.objects.link(o)
    o.location = hmesh.location
    for pl in me.polygons:
        pl.use_smooth = True
    me.materials.append(material)
    col = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for i in range(len(me.vertices)):
        c_ = cols[i] if i < len(cols) else 1.0
        col.data[i].color = (c_, c_, c_, 1)
    return o
