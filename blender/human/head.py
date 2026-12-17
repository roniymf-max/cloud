"""
Semi-realistic head built by procedural sculpting: an ellipsoid shaped by anatomical
Gaussian "brushes", with real eyeballs set into carved lids, brows, lashes, ears and a
mouth interior. All lengths are for a reference adult head (crown to chin 0.23 m) and are
scaled by S.

Returns objects and the data needed for shape keys (smile, sad, blink, open).
"""
import bpy
import bmesh
import math
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class HeadSpec:
    def __init__(self, scale=1.0, kid=0.0, female=0.0, nose=1.0, jaw=1.0, lips=1.0, eye=1.0):
        self.S = scale        # overall head size factor
        self.eye = eye        # eyeball size factor (1.0 = unchanged; anime-style eyes use more)
        self.kid = kid        # 0..1 rounder, bigger eyes, smaller nose/jaw
        self.female = female  # 0..1 softer brow/jaw, fuller lips
        self.nose = nose
        self.jaw = jaw
        self.lips = lips


BROW = {}


def build_head(spec: HeadSpec, center: Vector, mats: dict):
    S = spec.S
    kid, fem = spec.kid, spec.female
    RX, RY, RZ = 0.077 * S * (1 + 0.04 * kid), 0.097 * S, 0.115 * S

    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=128, radius=1.0, location=(0, 0, 0))
    head = bpy.context.active_object
    head.name = "Head"
    me = head.data

    # landmark positions (head-local, meters at S=1; scaled below)
    eye_z = 0.010 - 0.006 * kid
    eye_x = 0.0325 * (1 + 0.02 * kid)
    mouth_z = -0.058 + 0.004 * kid
    L = {
        "eye_z": eye_z * S, "eye_x": eye_x * S, "mouth_z": mouth_z * S,
        "nose_tip_z": (-0.030 + 0.004 * kid) * S, "chin_z": (-0.090 + 0.006 * kid) * S,
    }

    def brush(p, n, c, sig, amp):
        d = Vector(((p.x - c[0]) / sig[0], (p.y - c[1]) / sig[1], (p.z - c[2]) / sig[2]))
        return n * (amp * math.exp(-d.length_squared))

    sym = lambda c: [c, (-c[0], c[1], c[2])]

    # brushes: (center, sigma, amplitude), all * S
    B = []
    def add(c, sig, amp, mirror=True):
        cs = sym(c) if mirror and c[0] != 0 else [c]
        for cc in cs:
            B.append(([v * S for v in cc], [v * S for v in sig], amp * S))

    ex, ez = eye_x, eye_z
    # forehead & brow
    add((0.0, -0.095, 0.060), (0.050, 0.03, 0.035), 0.003, False)
    add((ex, -0.093, ez + 0.022), (0.022, 0.012, 0.007), 0.0045 * (1 - 0.6 * fem - 0.5 * kid))
    add((0.0, -0.096, ez + 0.020), (0.010, 0.012, 0.010), 0.002 * (1 - 0.5 * kid), False)
    # eye sockets
    add((ex, -0.092, ez), (0.020, 0.018, 0.013), -0.0105)
    add((ex + 0.010, -0.088, ez - 0.012), (0.015, 0.016, 0.008), -0.0025)
    # temples
    add((0.068, -0.040, 0.040), (0.016, 0.03, 0.025), -0.004)
    # nose: bridge, tip, wings, columella, under-nose
    ns = spec.nose * (1 - 0.25 * kid)
    add((0.0, -0.093, ez - 0.002), (0.0055, 0.02, 0.020), 0.0030 * ns, False)
    add((0.0, -0.094, L["nose_tip_z"] / S + 0.010), (0.0070, 0.02, 0.014), 0.0068 * ns, False)
    add((0.0, -0.096, L["nose_tip_z"] / S), (0.0080, 0.02, 0.0075), 0.0105 * ns, False)
    add((0.0115, -0.091, L["nose_tip_z"] / S - 0.004), (0.0062, 0.016, 0.0062), 0.0050 * ns)
    add((0.0, -0.093, L["nose_tip_z"] / S - 0.010), (0.004, 0.016, 0.004), -0.0015, False)
    # cheekbones and cheeks
    add((0.047, -0.073, ez - 0.012), (0.020, 0.020, 0.014), 0.0055 + 0.002 * kid)
    add((0.040, -0.078, mouth_z + 0.018), (0.020, 0.020, 0.020), 0.0035 + 0.004 * kid)
    add((0.050, -0.060, mouth_z - 0.005), (0.016, 0.020, 0.016), -0.0025 * (1 - kid))
    # mouth: muzzle, lips, line, corners
    lp = spec.lips * (1 + 0.25 * fem)
    add((0.0, -0.092, mouth_z), (0.026, 0.02, 0.022), 0.0060, False)
    add((0.0, -0.095, mouth_z + 0.0055), (0.017, 0.012, 0.0045), 0.0050 * lp, False)
    add((0.0, -0.094, mouth_z - 0.0068), (0.015, 0.012, 0.0058), 0.0060 * lp, False)
    add((0.0, -0.095, mouth_z + 0.0118), (0.0035, 0.012, 0.004), -0.0012, False)   # philtrum
    add((0.0, -0.095, mouth_z), (0.019, 0.02, 0.0011), -0.0032, False)              # lip line
    add((0.020, -0.088, mouth_z), (0.004, 0.02, 0.004), -0.0022)                    # corners
    add((0.0, -0.090, mouth_z - 0.016), (0.012, 0.02, 0.005), -0.0022, False)       # mentolabial fold
    # chin and jaw
    jw = spec.jaw * (1 - 0.35 * fem - 0.45 * kid)
    add((0.0, -0.088, L["chin_z"] / S + 0.009), (0.014, 0.02, 0.012), 0.0070 * (1 - 0.3 * kid), False)
    add((0.058, -0.030, -0.062), (0.018, 0.03, 0.018), 0.0035 * jw)
    add((0.040, -0.070, -0.080), (0.016, 0.02, 0.012), 0.0030 * jw)

    for v in me.vertices:
        u = v.co.copy()
        p = Vector((u.x * RX, u.y * RY, u.z * RZ))
        zn = u.z
        # rounder, wider cranium (no egg point), slightly lower crown
        if zn > 0.0:
            p.x *= 1 + (0.07 + 0.04 * kid) * smoothstep(0.0, 0.75, zn)
            p.y *= 1 + 0.03 * smoothstep(0.2, 0.9, zn)
            p.z = RZ * (zn - 0.10 * smoothstep(0.35, 1.0, zn) * zn)
        # lower-face taper toward the chin, back of skull curving into the neck
        if zn < 0.15:
            k = (0.15 - zn) / 1.15
            p.x *= 1 - (0.25 - 0.05 * kid) * k ** 1.1
        if u.y > 0 and zn < 0.0:
            p.y *= 1 - 0.55 * min(1.0, -zn / 0.85) ** 1.15
        if u.y < 0 and zn < -0.55:
            p.y *= 1 - 0.30 * (-zn - 0.55)
        # anime jaw line: the underside rises from the chin back to below the ear, so the
        # lower face reads as a clean V with the neck tucked behind instead of a heavy jowl
        t = max(0.0, min(1.0, -u.y / 0.85))
        zj = -0.56 - 0.52 * t
        if zn < zj:
            p.z = RZ * (zj + (zn - zj) * 0.35)
        # flatter face front
        if u.y < 0:
            flat = smoothstep(0.0, 0.9, -u.y)
            p.y = p.y * (1 - 0.06 * flat) - 0.006 * S * flat * (1 - abs(u.x))
        n = Vector((p.x / RX ** 2, p.y / RY ** 2, p.z / RZ ** 2)).normalized()
        d = Vector((0, 0, 0))
        for c, sig, amp in B:
            d += brush(p, n, c, sig, amp)
        v.co = p + d

    # ---- eyeballs and lid openings ----
    eye_r = 0.0122 * 1.17 * S * (1 + 0.05 * kid) * spec.eye
    eyes = []
    open_data = []  # per vertex: (index, sx, tucked y, closed y)
    E = {}
    for sx in (1, -1):
        Ex = sx * L["eye_x"]
        Ez = L["eye_z"]
        # find surface depth at the eye centre to seat the eyeball
        Ey = min(v.co.y for v in me.vertices if abs(v.co.x - Ex) < 0.003 * S and abs(v.co.z - Ez) < 0.003 * S) + eye_r - 0.0020 * S
        E[sx] = Vector((Ex, Ey, Ez))
    hw = 0.0135 * 1.16 * S * (1 + 0.06 * kid)
    ht_up = 0.0052 * 1.38 * S * (1 + 0.15 * kid)
    ht_dn = 0.0038 * 1.22 * S * (1 + 0.10 * kid)
    tilt = 0.0010 * S

    def lid_metric(x, z, sx):
        c = E[sx]
        u = (x - c.x) * sx / hw           # -1 medial .. +1 lateral
        dz = z - c.z
        if abs(u) >= 1.25:
            return -1.0, u, dz
        w = max(0.0, 1 - u * u)
        top = ht_up * w ** 0.75 + tilt * u
        bot = -ht_dn * w ** 0.9 + tilt * u
        d = min(top - dz, dz - bot, (1 - abs(u)) * hw * 0.6)
        return d, u, dz

    for v in me.vertices:
        if v.co.y > -0.05 * S:
            continue
        sx = 1 if v.co.x > 0 else -1
        d, u, dz = lid_metric(v.co.x, v.co.z, sx)
        if d < -0.0016 * S:
            continue
        c = E[sx]
        rr = eye_r ** 2 - (v.co.x - c.x) ** 2 - (v.co.z - c.z) ** 2
        y_eye = c.y - math.sqrt(max(rr, 0.0))
        t = smoothstep(-0.0016 * S, 0.0014 * S, d)
        closed = min(v.co.y, y_eye - 0.0012 * S)
        tucked = v.co.y + (y_eye + 0.0035 * S - v.co.y) * t
        open_data.append((v.index, sx, tucked, closed, t))
    for idx, sx, tucked, closed, t in open_data:
        me.vertices[idx].co.y = tucked

    def cap(name, center, r, max_angle, material, fwd=Vector((0, -1, 0))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=r, location=center)
        o = bpy.context.active_object
        o.name = name
        # put the sphere's pole on the gaze axis so the cut follows a ring: round iris/pupil edges
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
        if max_angle < math.pi:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            kill = [vv for vv in bm.verts if vv.co.normalized().dot(fwd) < math.cos(max_angle)]
            bmesh.ops.delete(bm, geom=kill, context="VERTS")
            bm.to_mesh(o.data)
            bm.free()
        o.data.materials.append(material)
        bpy.ops.object.shade_smooth()
        return o

    for sx in (1, -1):
        c = E[sx]
        eyes.append(cap(f"Sclera{sx}", c, eye_r, math.pi, mats["sclera"]))
        eyes.append(cap(f"Iris{sx}", c, eye_r * 1.012, math.radians(41 + 3 * kid), mats["iris"]))
        eyes.append(cap(f"Pupil{sx}", c, eye_r * 1.020, math.radians(16), mats["pupil"]))
        # anime catchlights: a big one up-lateral, a small one low-medial
        for k, (gx, gz, gr) in enumerate(((0.36, 0.40, 0.0021), (-0.22, -0.30, 0.0010))):
            gd = Vector((sx * gx, -1.0, gz)).normalized()
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=gr * S, location=c + gd * eye_r * 1.022)
            g = bpy.context.active_object
            g.name = f"EyeGlint{sx}{k}"
            g.scale = (1.0, 0.35, 1.0)
            g.data.materials.append(mats["glint"])
            eyes.append(g)

    # ---- ears ----
    ears = []
    for sx in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1.0)
        ear = bpy.context.active_object
        ear.name = "Ear"
        for v in ear.data.vertices:
            x, y, z = v.co
            # C-shaped outline: wider top, narrow lobe
            wy = 0.0170 * S * (1.0 if z > -0.2 else 0.72 + 0.28 * (z + 1) / 0.8)
            px, py, pz = x * 0.0068 * S, y * wy, z * (0.026 if z > 0 else 0.030) * S
            if x > 0:
                rim = math.sqrt(y * y + (z * 0.9) ** 2)
                bowl = smoothstep(0.85, 0.35, rim)              # concha depth inside the helix rim
                px -= 0.0042 * S * bowl * x
                px += 0.0020 * S * smoothstep(0.75, 0.95, rim) * x  # rolled helix rim
            v.co = (px, py + 0.002 * S * z, pz)
        ear.rotation_euler = (math.radians(-10), 0, math.radians(sx * 18))
        ear.location = (sx * (RX * 0.95), 0.010 * S, L["eye_z"] - 0.010 * S)
        if sx < 0:
            ear.scale = (-1, 1, 1)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if sx < 0:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.mesh.normals_make_consistent(inside=False)
            bpy.ops.object.mode_set(mode="OBJECT")
        bpy.ops.object.shade_smooth()
        ear.data.materials.append(mats["skin"])
        ec = ear.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        for i in range(len(ear.data.vertices)):
            ec.data[i].color = (0.93, 0.86, 0.84, 1.0)
        ears.append(ear)

    # ---- mouth interior and teeth ----
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1.0, location=(0, -0.066 * S, L["mouth_z"] - 0.004 * S))
    mouth = bpy.context.active_object
    mouth.name = "MouthBag"
    mouth.scale = (0.018 * S, 0.010 * S, 0.011 * S)
    bpy.ops.object.transform_apply(scale=True)
    mouth.data.materials.append(mats["mouth"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.0805 * S, L["mouth_z"] + 0.0008 * S))
    teeth = bpy.context.active_object
    teeth.name = "Teeth"
    teeth.scale = (0.024 * S, 0.004 * S, 0.0040 * S)
    bpy.ops.object.transform_apply(scale=True)
    bevel = teeth.modifiers.new("b", "BEVEL")
    bevel.width = 0.0015 * S
    bevel.segments = 3
    bpy.ops.object.modifier_apply(modifier="b")
    teeth.data.materials.append(mats["teeth"])

    # skin material + vertex colour shading (lips, cheeks, sockets)
    head.data.materials.append(mats["skin"])
    col = head.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    mz = L["mouth_z"]
    for v in me.vertices:
        p = v.co
        r, g, b = 1.0, 1.0, 1.0
        # lips
        lip = math.exp(-((p.x / (0.0160 * S)) ** 6 + ((p.z - mz + 0.0012 * S) / (0.0052 * S)) ** 6)) * (1.0 if p.y < -0.07 * S else 0.0)
        r, g, b = r - 0.06 * lip, g - 0.22 * lip, b - 0.18 * lip
        # anime mouth line: a thin dark stroke along the lip seam, fading at the corners
        ml = math.exp(-((p.x / (0.0150 * S)) ** 6 + ((p.z - mz) / (0.0013 * S)) ** 2)) * (1.0 if p.y < -0.07 * S else 0.0)
        r, g, b = r - 0.55 * ml, g - 0.62 * ml, b - 0.60 * ml
        # cheeks
        for sx in (1, -1):
            ch = math.exp(-(((p.x - sx * 0.040 * S) / (0.016 * S)) ** 2 + ((p.z - (mz + 0.026 * S)) / (0.014 * S)) ** 2)) * (1.0 if p.y < -0.05 * S else 0.0)
            g -= 0.07 * ch
            b -= 0.07 * ch
            # sockets slightly darker
            so = math.exp(-(((p.x - sx * L["eye_x"]) / (0.017 * S)) ** 2 + ((p.z - L["eye_z"]) / (0.012 * S)) ** 2)) * (1.0 if p.y < -0.05 * S else 0.0)
            r, g, b = r - 0.10 * so, g - 0.12 * so, b - 0.10 * so
        # nostrils
        for sx in (1, -1):
            no = math.exp(-(((p.x - sx * 0.0068 * S) / (0.0028 * S)) ** 2 + ((p.z - (L["nose_tip_z"] - 0.0078 * S)) / (0.0018 * S)) ** 2)) * (1.0 if p.y < -0.08 * S else 0.0)
            r, g, b = r - 0.6 * no, g - 0.62 * no, b - 0.6 * no
        col.data[v.index].color = (max(r, 0.0), max(g, 0.0), max(b, 0.0), 1.0)

    bpy.ops.object.select_all(action="DESELECT")
    head.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.shade_smooth()

    # ---- brows and lashes as strips laid onto the surface ----
    bvh = BVHTree.FromObject(head, bpy.context.evaluated_depsgraph_get())

    def on_surface(x, z, lift):
        hit = bvh.ray_cast(Vector((x, -0.3 * S, z)), Vector((0, 1, 0)))
        if hit[0] is None:
            return Vector((x, -0.09 * S, z))
        return hit[0] + hit[1] * lift

    def strip(name, pts_w, lift, material, depth=0.0006):
        verts, faces = [], []
        for i, (x, z, w) in enumerate(pts_w):
            top = on_surface(x, z + w / 2, lift)
            bot = on_surface(x, z - w / 2, lift)
            verts += [top, bot, top + Vector((0, -depth * S, 0)), bot + Vector((0, -depth * S, 0))]
        n = len(pts_w)
        for i in range(n - 1):
            a, b = 4 * i, 4 * (i + 1)
            faces += [(a + 2, a + 3, b + 3, b + 2), (a, a + 2, b + 2, b), (a + 1, b + 1, b + 3, a + 3)]
        m = bpy.data.meshes.new(name)
        m.from_pydata(verts, [], faces)
        o = bpy.data.objects.new(name, m)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(material)
        for pl in m.polygons:
            pl.use_smooth = True
        return o

    brow_parts, lash_parts = [], []
    brow_th = 0.0045 * S * (1 - 0.25 * fem) * BROW.get("thick", 1.0)
    arch = BROW.get("arch", 1.0)
    for sx in (1, -1):
        c = E[sx]
        pts = []
        for i in range(13):
            u = -1.0 + 2.2 * i / 12                       # medial -> lateral
            x = c.x + sx * u * 0.0165 * S
            z = c.z + (0.0165 + 0.0045 * arch * (1 - (u - 0.25) ** 2) + 0.0010 * (1 - arch)) * S - 0.002 * S * max(0, u - 0.6)
            w = brow_th * (1.0 - 0.55 * max(0.0, (u + 1) / 2.2) ** 1.5)
            pts.append((x, z, w))
        brow_parts.append(strip(f"Brow{sx}", pts, 0.0009 * S, mats["brow"]))
        pts = []
        for i in range(13):
            u = -1.0 + 2.0 * i / 12
            w_ = max(0.0, 1 - u * u)
            x = c.x + sx * u * hw
            z = c.z + ht_up * w_ ** 0.75 + tilt * u + 0.0004 * S
            pts.append((x, z, 0.0019 * S * (0.45 + 0.55 * w_) + 0.0008 * S * max(0.0, u) ** 2))
        lash_parts.append(strip(f"Lash{sx}", pts, 0.0006 * S, mats["brow"], depth=0.0016))

    # ---- shape keys on the head (lids, mouth, cheeks) ----
    head.shape_key_add(name="Basis")
    base = [v.co.copy() for v in me.vertices]
    open_map = {i: (tu, cl, t) for i, sx, tu, cl, t in open_data}

    def key(name, fn):
        k = head.shape_key_add(name=name, from_mix=False)
        for i, p in enumerate(base):
            k.data[i].co = fn(i, p.copy())

    def k_blink(i, p):
        if i in open_map:
            tu, cl, t = open_map[i]
            p.y = tu + (cl - tu) * min(1.0, t * 1.4)
        return p

    def falloff(p, c, sx_, sz_):
        return math.exp(-(((p.x - c[0]) / sx_) ** 2 + ((p.z - c[1]) / sz_) ** 2))

    def k_smile(i, p):
        if p.y > -0.04 * S:
            return p
        for sx in (1, -1):
            w = falloff(p, (sx * 0.021 * S, mz), 0.012 * S, 0.010 * S)
            p += Vector((sx * 0.0030 * S, 0.0022 * S, 0.0042 * S)) * w
            wc = falloff(p, (sx * 0.038 * S, mz + 0.024 * S), 0.018 * S, 0.014 * S)
            p += Vector((0, -0.0012 * S, 0.0022 * S)) * wc
            if i in open_map:   # lower lid rises a little
                tu, cl, t = open_map[i]
                if p.z < E[sx].z:
                    p.y = p.y + (cl - p.y) * 0.25 * t
        return p

    def k_sad(i, p):
        if p.y > -0.04 * S:
            return p
        for sx in (1, -1):
            w = falloff(p, (sx * 0.021 * S, mz), 0.011 * S, 0.009 * S)
            p += Vector((0, 0.0005 * S, -0.0030 * S)) * w
            wb = falloff(p, (sx * 0.012 * S, E[sx].z + 0.020 * S), 0.011 * S, 0.010 * S)
            p += Vector((0, -0.0004 * S, 0.0030 * S)) * wb
        return p

    def k_open(i, p):
        if p.y > -0.02 * S or p.z > mz + 0.0008 * S:
            return p
        w = math.exp(-((p.x / (0.035 * S)) ** 2)) * smoothstep(mz + 0.0008 * S, mz - 0.010 * S, p.z)
        w *= smoothstep(-0.02 * S, -0.07 * S, p.y)
        p.z -= 0.0095 * S * w
        p.y += 0.0015 * S * w
        return p

    def k_down(i, p):
        # looking down: the upper lid follows the eye about 40% of the way to closed (lower lid stays)
        if i in open_map:
            tu, cl, t = open_map[i]
            sx_ = 1 if p.x > 0 else -1
            if p.z >= E[sx_].z - 0.001 * S:
                p.y = p.y + ((tu + (cl - tu) * min(1.0, t * 1.4)) - p.y) * 0.30
        return p

    key("smile", k_smile)
    key("sad", k_sad)
    key("blink", k_blink)
    key("open", k_open)
    key("down", k_down)

    # brows follow "sad" (inner ends up) via their own shape keys
    for bo in brow_parts:
        bo.shape_key_add(name="Basis")
        k = bo.shape_key_add(name="sad", from_mix=False)
        for i, v in enumerate(bo.data.vertices):
            sx = 1 if v.co.x > 0 else -1
            inner = smoothstep(0.024 * S, 0.010 * S, abs(v.co.x))
            k.data[i].co = v.co + Vector((0, 0, 0.0035 * S * inner))
        k2 = bo.shape_key_add(name="smile", from_mix=False)
        for i, v in enumerate(bo.data.vertices):
            k2.data[i].co = v.co + Vector((0, 0, 0.0008 * S))

    # move everything to the head centre
    parts = [head, mouth, teeth] + eyes + ears + brow_parts + lash_parts
    for o in parts:
        o.location = o.location + center
    return {"head": head, "parts": parts, "eyes": E, "landmarks": L, "R": (RX, RY, RZ)}
