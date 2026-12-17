"""
Character generator: one humanoid per JSON spec, rigged, with face shape keys and story clips.
Blender is used ONLY for people. Worlds are built in Three.js inside Remotion.

  blender -b --factory-startup -P blender/make_character.py -- blender/characters/dani.json public/models/dani.glb

Conventions (Blender space): Z up, character faces -Y, feet on Z=0.
Bone rolls are set so that on every limb/spine bone:
  +X rotation = swing forward (spine bends forward, arm/leg swings forward, elbow flexes);
  knee flexion is -X; arm abduction is +Z on the left side and -Z on the right side;
  +Y rotation on Head/Neck/Chest turns toward the character's left.
Bone names use underscores because three.js strips dots from node names.
"""
import bpy
import bmesh
import json
import math
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SPEC = json.load(open(argv[0]))
OUT = argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)

H = SPEC["height"]
HS = SPEC.get("head_scale", 1.0)
W = SPEC.get("build", 1.0)
C = SPEC["colors"]
FPS = 30


def hexcol(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, 1.0)


MATS = {}


def mat(name, color, rough=0.75, sheen=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Roughness"].default_value = rough
    m.use_backface_culling = False
    MATS[name] = m
    return m


# ---------------------------------------------------------------------------
# Skeleton landmarks
# ---------------------------------------------------------------------------
hip_z = 0.52 * H
P = {
    "pelvis": Vector((0, 0, hip_z)),
    "waist": Vector((0, 0.005 * H, hip_z + 0.09 * H)),
    "chest": Vector((0, 0.0, 0.70 * H)),
    "neck": Vector((0, 0.005 * H, 0.815 * H)),
    "headbase": Vector((0, 0.004 * H, 0.845 * H)),
}
SHX = 0.112 * H * W
for s, sx in (("L", 1), ("R", -1)):
    P[f"shoulder_{s}"] = Vector((sx * SHX, 0.004 * H, 0.800 * H))
    P[f"elbow_{s}"] = Vector((sx * (SHX + 0.018 * H), 0.010 * H, 0.625 * H))
    P[f"wrist_{s}"] = Vector((sx * (SHX + 0.028 * H), 0.000, 0.468 * H))
    P[f"hand_{s}"] = Vector((sx * (SHX + 0.031 * H), -0.004 * H, 0.405 * H))
    P[f"hip_{s}"] = Vector((sx * 0.055 * H * W, 0, hip_z - 0.025 * H))
    P[f"knee_{s}"] = Vector((sx * 0.054 * H * W, -0.006 * H, 0.285 * H))
    P[f"ankle_{s}"] = Vector((sx * 0.054 * H * W, 0.010 * H, 0.045 * H))
    P[f"toe_{s}"] = Vector((sx * 0.058 * H * W, -0.075 * H, 0.016 * H))

RZ = 0.068 * H * HS          # head half-height
RX = 0.80 * RZ               # head half-width
RY = 0.90 * RZ               # head half-depth
HEAD_C = P["headbase"] + Vector((0, 0, 0.82 * RZ))

# ---------------------------------------------------------------------------
# Body: skin-modifier mesh along the skeleton, subdivided
# ---------------------------------------------------------------------------
names = list(P.keys())
idx = {n: i for i, n in enumerate(names)}
edges = [("pelvis", "waist"), ("waist", "chest"), ("chest", "neck"), ("neck", "headbase")]
for s in "LR":
    edges += [("chest", f"shoulder_{s}"), (f"shoulder_{s}", f"elbow_{s}"), (f"elbow_{s}", f"wrist_{s}"),
              (f"wrist_{s}", f"hand_{s}"), ("pelvis", f"hip_{s}"), (f"hip_{s}", f"knee_{s}"),
              (f"knee_{s}", f"ankle_{s}"), (f"ankle_{s}", f"toe_{s}")]

chest_w = SPEC.get("chest_w", 0.100)
R = {
    "pelvis": (0.098 * W, 0.072), "waist": (0.084 * W, 0.064), "chest": (chest_w * W, 0.068),
    "neck": (0.032, 0.032), "headbase": (0.028, 0.028),
}
for s in "LR":
    R[f"shoulder_{s}"] = (0.037, 0.037)
    R[f"elbow_{s}"] = (0.028, 0.028)
    R[f"wrist_{s}"] = (0.022, 0.020)
    R[f"hand_{s}"] = (0.026, 0.013)
    R[f"hip_{s}"] = (0.060 * W, 0.060)
    R[f"knee_{s}"] = (0.041, 0.041)
    R[f"ankle_{s}"] = (0.028, 0.028)
    R[f"toe_{s}"] = (0.030, 0.020)

me = bpy.data.meshes.new("BodySkel")
me.from_pydata([P[n] for n in names], [(idx[a], idx[b]) for a, b in edges], [])
body = bpy.data.objects.new("Body", me)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
skin = body.modifiers.new("Skin", "SKIN")
skin.branch_smoothing = 0.6
sv = me.skin_vertices[0].data
for n, i in idx.items():
    sv[i].radius = (R[n][0] * H, R[n][1] * H)
sv[idx["pelvis"]].use_root = True
sub = body.modifiers.new("Sub", "SUBSURF")
sub.levels = 2
bpy.ops.object.modifier_apply(modifier="Skin")
bpy.ops.object.modifier_apply(modifier="Sub")
bpy.ops.object.shade_smooth()

# Materials by region
skin_m = mat("Skin", C["skin"], 0.6)
shirt_m = mat("Shirt", C["shirt"], 0.8)
pants_m = mat("Pants", C["pants"], 0.85)
shoe_m = mat("Shoes", C.get("shoes", "#2b2622"), 0.7)
for m in (skin_m, shirt_m, pants_m, shoe_m):
    body.data.materials.append(m)
SKIN, SHIRT, PANTS, SHOES = 0, 1, 2, 3

sleeve = SPEC.get("sleeves", "long")      # long | short
legwear = SPEC.get("legs", "long")         # long | knee
shirt_bottom = hip_z - SPEC.get("shirt_drop", 0.03) * H
neck_top = P["neck"].z - 0.005 * H
wrist_cut = P["wrist_L"].z + 0.012 * H
sleeve_cut = (P["shoulder_L"].z + P["elbow_L"].z) / 2 + 0.02 * H
knee_cut = P["knee_L"].z - 0.01 * H
ankle_cut = P["ankle_L"].z + 0.02 * H

# Cut clean horizontal edge loops at every clothing boundary so hems are straight.
cuts = [neck_top, shirt_bottom, ankle_cut]
cuts.append(sleeve_cut if sleeve == "short" else wrist_cut)
if legwear == "knee":
    cuts.append(knee_cut)
bm = bmesh.new()
bm.from_mesh(body.data)
for zc in cuts:
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, zc), plane_no=(0, 0, 1))
bm.to_mesh(body.data)
bm.free()


# ---------------------------------------------------------------------------
# Head (rigid, parented to Head bone)
# ---------------------------------------------------------------------------
def uv_sphere(name, center, scale, segs=32, rings=16, material=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=segs, ring_count=rings, location=center)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    if material:
        o.data.materials.append(material)
    return o


head = uv_sphere("Head", HEAD_C, (RX, RY, RZ), material=skin_m)
# jaw/chin fullness: pull lower-front vertices slightly forward and narrower
for v in head.data.vertices:
    lz = (v.co.z - HEAD_C.z) / RZ
    if lz < -0.2:
        v.co.x *= 1 - 0.18 * (-lz - 0.2)
    if lz < 0.1 and v.co.y < HEAD_C.y:
        v.co.y -= 0.04 * RZ * (1 - abs(lz))
nose = uv_sphere("Nose", HEAD_C + Vector((0, -RY * 0.97, -0.12 * RZ)), (0.13 * RZ, 0.12 * RZ, 0.15 * RZ), 16, 8, skin_m)
ear_l = uv_sphere("EarL", HEAD_C + Vector((RX * 0.97, 0.05 * RZ, 0.0)), (0.08 * RZ, 0.13 * RZ, 0.22 * RZ), 16, 8, skin_m)
ear_r = uv_sphere("EarR", HEAD_C + Vector((-RX * 0.97, 0.05 * RZ, 0.0)), (0.08 * RZ, 0.13 * RZ, 0.22 * RZ), 16, 8, skin_m)
bpy.ops.object.select_all(action="DESELECT")
for o in (head, nose, ear_l, ear_r):
    o.select_set(True)
bpy.context.view_layer.objects.active = head
bpy.ops.object.join()
head = bpy.context.active_object


def front_y(x, z, inset=0.0):
    """Y of the head's front surface at (x, z); inset > 0 pushes outward."""
    v = 1 - (x / RX) ** 2 - ((z - HEAD_C.z) / RZ) ** 2
    return HEAD_C.y - RY * math.sqrt(max(v, 0.02)) - inset


# ---------------------------------------------------------------------------
# Face: one mesh with shape keys (smile, sad, blink, open)
# ---------------------------------------------------------------------------
FV, FF, FM, FPART = [], [], [], []


def g_sphere(center, scale, mi, part, nu=14, nv=8):
    base = len(FV)
    FV.append((center[0], center[1], center[2] + scale[2])); FPART.append(part)
    for i in range(1, nv):
        ph = math.pi * i / nv
        for j in range(nu):
            th = 2 * math.pi * j / nu
            FV.append((center[0] + scale[0] * math.sin(ph) * math.cos(th),
                       center[1] + scale[1] * math.sin(ph) * math.sin(th),
                       center[2] + scale[2] * math.cos(ph)))
            FPART.append(part)
    FV.append((center[0], center[1], center[2] - scale[2])); FPART.append(part)
    top, bot = base, len(FV) - 1
    ring = lambda i, j: base + 1 + (i - 1) * nu + (j % nu)
    for j in range(nu):
        FF.append((top, ring(1, j + 1), ring(1, j))); FM.append(mi)
    for i in range(1, nv - 1):
        for j in range(nu):
            FF.append((ring(i, j), ring(i, j + 1), ring(i + 1, j + 1), ring(i + 1, j))); FM.append(mi)
    for j in range(nu):
        FF.append((ring(nv - 1, j), ring(nv - 1, j + 1), bot)); FM.append(mi)


def g_strip(x0, x1, zc, thick, depth, mi, part, n=10, curve=0.0, inset=0.004):
    """A thin bar along X that hugs the head front. curve>0 bends ends up."""
    base = len(FV)
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2)
        z = zc + curve * u * u
        y = front_y(x, z, inset)
        for dy, dz in ((0, thick / 2), (0, -thick / 2), (depth, -thick / 2), (depth, thick / 2)):
            FV.append((x, y + dy, z + dz)); FPART.append(part)
    for k in range(n):
        a, b = base + 4 * k, base + 4 * (k + 1)
        for q in range(4):
            q2 = (q + 1) % 4
            FF.append((a + q, a + q2, b + q2, b + q)); FM.append(mi)
    FF.append((base, base + 1, base + 2, base + 3)); FM.append(mi)
    e = base + 4 * n
    FF.append((e + 3, e + 2, e + 1, e)); FM.append(mi)


eye_m = mat("Eye", "#1a120e", 0.25)
white_m = mat("EyeHi", "#ffffff", 0.2)
brow_m = mat("Brow", C.get("hair", "#1b1512"), 0.9)
mouth_m = mat("Mouth", C.get("mouth", "#7a3b32"), 0.6)
face_mats = [eye_m, white_m, brow_m, mouth_m]
EYE_X, EYE_Z = 0.36 * RX, HEAD_C.z + 0.10 * RZ
for sx in (1, -1):
    ex = sx * EYE_X
    ey = front_y(ex, EYE_Z, 0.004)
    g_sphere((ex, ey + 0.02 * RZ, EYE_Z), (0.12 * RZ, 0.07 * RZ, 0.15 * RZ), 0, "eye")
    g_sphere((ex + sx * 0.03 * RZ, ey - 0.035 * RZ, EYE_Z + 0.05 * RZ), (0.035 * RZ, 0.02 * RZ, 0.035 * RZ), 1, "eye")
    # brows: inner end at smaller |x|
    bx0, bx1 = sx * 0.16 * RX, sx * 0.58 * RX
    g_strip(min(bx0, bx1), max(bx0, bx1), HEAD_C.z + 0.33 * RZ, 0.05 * RZ, 0.03 * RZ, 2, "brow_L" if sx > 0 else "brow_R", n=4, inset=0.006)
MOUTH_Z = HEAD_C.z - 0.42 * RZ
MOUTH_W = 0.30 * RX
g_strip(-MOUTH_W, MOUTH_W, MOUTH_Z, 0.045 * RZ, 0.03 * RZ, 3, "mouth", n=12, curve=0.02 * RZ)
if SPEC.get("mustache"):
    g_strip(-0.30 * RX, 0.30 * RX, HEAD_C.z - 0.27 * RZ, 0.06 * RZ, 0.035 * RZ, 2, "mustache", n=8, curve=-0.02 * RZ, inset=0.008)

fme = bpy.data.meshes.new("Face")
fme.from_pydata(FV, [], FF)
for i, p in enumerate(fme.polygons):
    p.material_index = FM[i]
face = bpy.data.objects.new("Face", fme)
bpy.context.collection.objects.link(face)
for m in face_mats:
    face.data.materials.append(m)

basis = face.shape_key_add(name="Basis")
def add_key(name, fn):
    k = face.shape_key_add(name=name, from_mix=False)
    for i, (x, y, z) in enumerate(FV):
        nx, ny, nz = fn(i, x, y, z)
        k.data[i].co = (nx, ny, nz)

def k_smile(i, x, y, z):
    part = FPART[i]
    if part == "mouth":
        u = x / MOUTH_W
        nz = z + 0.10 * RZ * u * u - 0.015 * RZ
        nx = x * 1.12
        return nx, front_y(nx, nz, 0.004) + (y - front_y(x, z, 0.004)), nz
    if part == "eye":   # cheeks push lower lids up: squash eyes a bit
        return x, y, EYE_Z + (z - EYE_Z) * 0.8 + 0.01 * RZ
    return x, y, z

def k_sad(i, x, y, z):
    part = FPART[i]
    if part == "mouth":
        u = x / MOUTH_W
        nz = z - 0.08 * RZ * u * u + 0.02 * RZ
        return x * 0.92, y, nz
    if part.startswith("brow"):
        inner = 1 - (abs(x) - 0.16 * RX) / (0.42 * RX)
        return x, y, z + 0.09 * RZ * max(0, inner) - 0.01 * RZ
    return x, y, z

def k_blink(i, x, y, z):
    if FPART[i] == "eye":
        return x, y, EYE_Z + (z - EYE_Z) * 0.08 - 0.02 * RZ
    return x, y, z

def k_open(i, x, y, z):
    if FPART[i] == "mouth":
        if z < MOUTH_Z + 0.001:
            return x * 0.85, y, z - 0.09 * RZ * (1 - (x / MOUTH_W) ** 2 * 0.6)
        return x * 0.85, y, z + 0.01 * RZ
    return x, y, z

add_key("smile", k_smile)
add_key("sad", k_sad)
add_key("blink", k_blink)
add_key("open", k_open)

# ---------------------------------------------------------------------------
# Hair / peci / hijab / skirt
# ---------------------------------------------------------------------------
extras_head, extras_chest, extras_hips = [], [], []


def trim_sphere(obj, keep, tuck=0.80):
    """keep(co) returns a continuous score (>=1 fully out, <=0 fully tucked into the head).
    The shell meets the skin along a level set of that score: a smooth line, no stair steps."""
    for v in obj.data.vertices:
        m = max(0.0, min(1.0, keep(v.co)))
        m = m * m * (3 - 2 * m)
        v.co = HEAD_C + (v.co - HEAD_C) * (tuck + (1 - tuck) * m)


if SPEC.get("hair", True) and not SPEC.get("hijab"):
    hair = uv_sphere("Hair", HEAD_C + Vector((0, 0.02 * RZ, 0.04 * RZ)), (RX * 1.07, RY * 1.08, RZ * 1.06), 96, 48, mat("Hair", C.get("hair", "#1b1512"), 0.9))
    def keep_hair(co):
        lz = (co.z - HEAD_C.z) / RZ
        fy = max(0.0, -(co.y - HEAD_C.y) / RY)      # 0 back .. 1 front
        side = abs(co.x) / RX
        thresh = -0.45 + 0.85 * fy ** 1.3 - 0.05 * side
        return (lz - thresh) / 0.16 + 0.5
    trim_sphere(hair, keep_hair)
    extras_head.append(hair)

if SPEC.get("peci"):
    bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, vertices=40, location=HEAD_C + Vector((0, 0.03 * RZ, 0.80 * RZ)))
    peci = bpy.context.active_object
    peci.name = "Peci"
    peci.scale = (RX * 1.04, RY * 1.02, 0.36 * RZ)
    peci.rotation_euler = (math.radians(-6), 0, 0)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    bpy.ops.object.shade_smooth()
    peci.data.materials.append(mat("Peci", C.get("peci", "#141414"), 0.95))
    extras_head.append(peci)

if SPEC.get("hijab"):
    hij_m = mat("Hijab", C["hijab"], 0.9)
    hood = uv_sphere("Hood", HEAD_C + Vector((0, 0.03 * RZ, -0.05 * RZ)), (RX * 1.16, RY * 1.12, RZ * 1.24), 96, 48, hij_m)
    def keep_hood(co):
        lz = (co.z - HEAD_C.z) / RZ
        fy = (co.y - HEAD_C.y) / RY                     # -1 at the front
        frontw = max(0.0, min(1.0, (-fy - 0.05) / 0.30))
        ox = co.x / (0.66 * RX)
        oz = (lz + 0.06) / 0.60
        e = ox * ox + oz * oz + (1 - frontw) * 3.0
        return (e - 0.85) / 0.30
    trim_sphere(hood, keep_hood, tuck=0.74)
    extras_head.append(hood)
    # khimar draped over the shoulders: a lathe with a shoulder profile, rigid on Chest
    prof = [  # (z as fraction of H, radius as fraction of H): rounded shoulders, gentle A-line
        (0.838, 0.040), (0.829, 0.070), (0.818, 0.108), (0.804, 0.138), (0.788, 0.152),
        (0.755, 0.160), (0.705, 0.168), (0.655, 0.177), (0.612, 0.186), (0.590, 0.190),
    ]
    seg = 72
    verts, faces = [], []
    def ring(zf, rf, inset=0.0, lift=0.0):
        out = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            sidew = math.cos(a) ** 2                      # 1 at the sides, 0 front/back
            hem = (1.0 - (zf - 0.59) / 0.07) if zf < 0.66 else 0.0
            z = zf * H + 0.040 * H * sidew * max(0.0, hem) + lift
            r = rf * H - inset
            out.append((r * W * math.cos(a), 0.01 * H + r * 0.72 * math.sin(a), z))
        return out
    rings = [ring(zf, rf) for zf, rf in prof]
    # fabric thickness: the hem turns inward and up
    zf, rf = prof[-1]
    rings.append(ring(zf, rf, inset=0.006 * H, lift=0.002 * H))
    rings.append(ring(zf + 0.02, rf - 0.004, inset=0.008 * H))
    for r_ in rings:
        verts.extend(r_)
    for i in range(len(rings) - 1):
        for j in range(seg):
            a0, a1 = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a0, a1, a1 + seg, a0 + seg))
    cme = bpy.data.meshes.new("Cape")
    cme.from_pydata(verts, [], faces)
    cape = bpy.data.objects.new("Cape", cme)
    bpy.context.collection.objects.link(cape)
    for pl in cme.polygons:
        pl.use_smooth = True
    cape.data.materials.append(hij_m)
    extras_chest.append(cape)

if SPEC.get("dress"):
    top_z = 0.600 * H
    bot_z = 0.035 * H
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=0.150 * H * W, radius2=0.088 * H * W, depth=top_z - bot_z,
                                    location=(0, 0.004 * H, (top_z + bot_z) / 2), end_fill_type="NOTHING")
    skirt = bpy.context.active_object
    skirt.name = "Skirt"
    skirt.scale = (1.0, 0.80, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    skirt.data.materials.append(shirt_m)
    extras_hips.append(skirt)

# ---------------------------------------------------------------------------
# Armature
# ---------------------------------------------------------------------------
arm_data = bpy.data.armatures.new("Rig")
rig = bpy.data.objects.new("Rig", arm_data)
bpy.context.collection.objects.link(rig)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones
FWD = Vector((0, -1, 0))


def bone(name, head_p, tail_p, parent=None, roll_to=FWD):
    b = eb.new(name)
    b.head = head_p
    b.tail = tail_p
    b.align_roll(roll_to)
    if parent:
        b.parent = eb[parent]
    return b


head_top = HEAD_C + Vector((0, 0, RZ))
bone("Hips", P["pelvis"], P["waist"])
bone("Spine", P["waist"], P["chest"], "Hips")
bone("Chest", P["chest"], P["neck"], "Spine")
bone("Neck", P["neck"], P["headbase"], "Chest")
bone("Head", P["headbase"], head_top, "Neck")
for s in "LR":
    bone(f"UpperArm_{s}", P[f"shoulder_{s}"], P[f"elbow_{s}"], "Chest")
    bone(f"LowerArm_{s}", P[f"elbow_{s}"], P[f"wrist_{s}"], f"UpperArm_{s}")
    bone(f"Hand_{s}", P[f"wrist_{s}"], P[f"hand_{s}"], f"LowerArm_{s}")
    bone(f"UpperLeg_{s}", P[f"hip_{s}"], P[f"knee_{s}"], "Hips")
    bone(f"LowerLeg_{s}", P[f"knee_{s}"], P[f"ankle_{s}"], f"UpperLeg_{s}")
    bone(f"Foot_{s}", P[f"ankle_{s}"], P[f"toe_{s}"], f"LowerLeg_{s}", roll_to=Vector((0, 0, 1)))
bpy.ops.object.mode_set(mode="OBJECT")

# Skin the body
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")


def parent_to_bone(objs, bone_name):
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        rig.select_set(True)
        bpy.context.view_layer.objects.active = rig
        rig.data.bones.active = rig.data.bones[bone_name]
        bpy.ops.object.parent_set(type="BONE", keep_transform=True)


# Clothing regions from bone-heat weights: separates hanging arms from the torso cleanly.
groups = {g.index: g.name for g in body.vertex_groups}
def vcat(vi):
    s = {"torso": 0.0, "arm": 0.0, "leg": 0.0}
    for ge in body.data.vertices[vi].groups:
        n = groups[ge.group]
        k = "arm" if n.startswith(("UpperArm", "LowerArm", "Hand")) else "leg" if n.startswith(("UpperLeg", "LowerLeg", "Foot")) else "torso"
        s[k] += ge.weight
    return s
VC = [vcat(i) for i in range(len(body.data.vertices))]
for poly in body.data.polygons:
    c = poly.center
    s = {"torso": 0.0, "arm": 0.0, "leg": 0.0}
    for vi in poly.vertices:
        for k in s:
            s[k] += VC[vi][k]
    region = max(s, key=s.get)
    if region == "torso":
        mi = SKIN if c.z > neck_top else (SHIRT if c.z >= shirt_bottom else PANTS)
    elif region == "arm":
        if c.z < wrist_cut:
            mi = SKIN
        elif sleeve == "short" and c.z < sleeve_cut:
            mi = SKIN
        else:
            mi = SHIRT
    else:
        if c.z >= shirt_bottom:
            mi = SHIRT
        elif c.z < ankle_cut:
            mi = SHOES
        elif legwear == "knee" and c.z < knee_cut:
            mi = SKIN
        else:
            mi = PANTS
    poly.material_index = mi

parent_to_bone([head, face] + extras_head, "Head")
# The khimar follows the upper arms near the shoulders (manual weights), the rest stays on Chest,
# so a forward reach lifts the fabric instead of the arm poking through it.
for cape_obj in extras_chest:
    vg_c = cape_obj.vertex_groups.new(name="Chest")
    vg_l = cape_obj.vertex_groups.new(name="UpperArm_L")
    vg_r = cape_obj.vertex_groups.new(name="UpperArm_R")
    for v in cape_obj.data.vertices:
        ax = abs(v.co.x) / H
        w = max(0.0, min(1.0, (ax - 0.075) / 0.07))
        w = w * w * (3 - 2 * w) * 0.85
        vg_c.add([v.index], 1.0 - w, "REPLACE")
        (vg_l if v.co.x > 0 else vg_r).add([v.index], w, "REPLACE")
    mod = cape_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    cape_obj.parent = rig
parent_to_bone(extras_hips, "Hips")

# ---------------------------------------------------------------------------
# Animation clips
# ---------------------------------------------------------------------------
BONES = [b.name for b in rig.pose.bones]
for pb in rig.pose.bones:
    pb.rotation_mode = "XYZ"
rig.animation_data_create()
bpy.context.scene.render.fps = FPS


def arms(lf=0.0, la=0.0, le=0.0, rf=0.0, ra=0.0, re=0.0, lh=0.0, rh=0.0, lt=0.0, rt=0.0):
    """f=forward swing, a=abduction(out), e=elbow flex, h=wrist flex, t=upper-arm twist."""
    return {
        "UpperArm_L": (lf, lt, la), "UpperArm_R": (rf, -rt, -ra),
        "LowerArm_L": (le, 0, 0), "LowerArm_R": (re, 0, 0),
        "Hand_L": (lh, 0, 0), "Hand_R": (rh, 0, 0),
    }


REST_ARMS = arms(0.04, 0.06, 0.12, 0.04, 0.06, 0.12)


def pose(*parts, hips_drop=0.0, hips_fwd=0.0):
    d = {}
    for p in parts:
        d.update(p)
    return d, (0.0, -hips_drop, hips_fwd)


def make_clip(name, keys):
    """keys: list of (seconds, (rot_dict, hips_loc))."""
    act = bpy.data.actions.new(name)
    rig.animation_data.action = act
    for t, (rots, loc) in keys:
        f = 1 + round(t * FPS)
        for bn in BONES:
            pb = rig.pose.bones[bn]
            pb.rotation_euler = rots.get(bn, (0.0, 0.0, 0.0))
            pb.keyframe_insert("rotation_euler", frame=f)
        hips = rig.pose.bones["Hips"]
        hips.location = loc
        hips.keyframe_insert("location", frame=f)
    act.use_fake_user = True
    rig.animation_data.action = None


def sample(name, length, fn, n=None):
    n = n or max(4, int(length * 8))
    make_clip(name, [(length * k / n, fn(k / n)) for k in range(n + 1)])


TAU = 2 * math.pi

# idle: breathing, tiny weight shift (4 s loop)
sample("idle", 4.0, lambda p: pose(
    REST_ARMS | {"UpperArm_L": (0.04 + 0.02 * math.sin(TAU * p), 0, 0.06), "UpperArm_R": (0.04 + 0.02 * math.sin(TAU * p), 0, -0.06)},
    {"Spine": (0.015 * math.sin(TAU * p), 0, 0.01 * math.sin(TAU * p)), "Chest": (0.02 * math.sin(TAU * p), 0, 0),
     "Head": (-0.02 * math.sin(TAU * p), 0.03 * math.sin(TAU * p * 0.5 + 1), 0)}), 16)


def walk_fn(amp, arm_amp, lean, bob):
    def fn(p):
        s = math.sin(TAU * p)
        c = math.cos(TAU * p)
        kl = -0.08 - 0.75 * max(0.0, -math.sin(TAU * p + 0.6))
        kr = -0.08 - 0.75 * max(0.0, math.sin(TAU * p + 0.6))
        return pose(
            arms(-arm_amp * s, 0.06, 0.25 + 0.15 * max(0, -s), arm_amp * s, 0.06, 0.25 + 0.15 * max(0, s)),
            {"UpperLeg_L": (amp * s, 0, 0), "UpperLeg_R": (-amp * s, 0, 0),
             "LowerLeg_L": (kl, 0, 0), "LowerLeg_R": (kr, 0, 0),
             "Foot_L": (0.2 * max(0, -s), 0, 0), "Foot_R": (0.2 * max(0, s), 0, 0),
             "Spine": (lean, 0.04 * s, 0), "Chest": (0.02, -0.08 * s, 0), "Head": (-lean * 0.6, 0.04 * s, 0)},
            hips_drop=bob * H * abs(c),
        )
    return fn


sample("walk", 1.1, walk_fn(0.42, 0.32, 0.03, 0.012), 16)
sample("walk_fast", 0.72, walk_fn(0.55, 0.45, 0.12, 0.016), 16)

# talk: small nods and an open right-hand gesture (2.4 s loop)
sample("talk", 2.4, lambda p: pose(
    arms(0.05, 0.06, 0.15, 0.35 + 0.1 * math.sin(TAU * p), 0.10, 1.0 + 0.25 * math.sin(TAU * 2 * p), rh=-0.2),
    {"Head": (0.06 * math.sin(TAU * 2 * p), 0.06 * math.sin(TAU * p), 0), "Chest": (0.02, 0.03 * math.sin(TAU * p), 0)}), 16)

# nod (one-shot)
make_clip("nod", [
    (0.0, pose(REST_ARMS)),
    (0.3, pose(REST_ARMS, {"Neck": (0.12, 0, 0), "Head": (0.22, 0, 0)})),
    (0.6, pose(REST_ARMS, {"Neck": (0.02, 0, 0), "Head": (0.0, 0, 0)})),
    (0.9, pose(REST_ARMS, {"Neck": (0.10, 0, 0), "Head": (0.18, 0, 0)})),
    (1.3, pose(REST_ARMS)),
])

LOOK_DOWN = pose(arms(0.30, 0.04, 0.55, 0.30, 0.04, 0.55), {"Spine": (0.06, 0, 0), "Chest": (0.10, 0, 0), "Neck": (0.22, 0, 0), "Head": (0.32, 0, 0)})
make_clip("look_down", [(0.0, pose(REST_ARMS)), (0.6, LOOK_DOWN), (3.0, LOOK_DOWN)])

make_clip("look_around", [
    (0.0, LOOK_DOWN),
    (0.5, pose(REST_ARMS, {"Neck": (0.05, 0.35, 0), "Head": (0.05, 0.45, 0), "Chest": (0, 0.12, 0)})),
    (1.1, pose(REST_ARMS, {"Neck": (0.05, 0.35, 0), "Head": (0.05, 0.45, 0), "Chest": (0, 0.12, 0)})),
    (1.6, pose(REST_ARMS, {"Neck": (0.05, -0.35, 0), "Head": (0.05, -0.45, 0), "Chest": (0, -0.12, 0)})),
    (2.3, pose(REST_ARMS, {"Neck": (0.05, -0.35, 0), "Head": (0.05, -0.45, 0), "Chest": (0, -0.12, 0)})),
    (2.8, pose(REST_ARMS, {"Neck": (0.08, 0, 0), "Head": (0.12, 0, 0)})),
])

THINK = pose(arms(0.45, -0.15, 1.35, 0.75, -0.10, 2.35, lt=0.6, rt=0.75, rh=-0.25), {"Head": (-0.05, -0.1, 0.12), "Neck": (0.0, 0, 0.05), "Chest": (0.02, 0, 0)})
make_clip("think", [(0.0, pose(REST_ARMS)), (0.8, THINK), (2.0, pose(THINK[0] | {"Head": (-0.02, 0.05, 0.10)})), (4.0, THINK)])

# resolve: looks up, small determined nod
make_clip("resolve", [
    (0.0, THINK),
    (0.8, pose(REST_ARMS, {"Head": (-0.10, 0.25, 0), "Neck": (0, 0.15, 0)})),
    (2.4, pose(REST_ARMS, {"Head": (-0.08, 0.30, 0), "Neck": (0, 0.18, 0)})),
    (3.1, pose(REST_ARMS, {"Head": (0.05, 0.0, 0)})),
    (3.5, pose(REST_ARMS, {"Head": (0.25, 0.0, 0), "Neck": (0.08, 0, 0)})),
    (3.9, pose(REST_ARMS, {"Head": (0.0, 0.0, 0)})),
    (6.0, pose(REST_ARMS, {"Head": (0.02, 0.0, 0)})),
])

# arrange gorengan: both hands at the counter, alternating (2 s loop)
sample("arrange", 2.0, lambda p: pose(
    arms(0.62 + 0.12 * math.sin(TAU * p), -0.05, 0.75 + 0.15 * math.sin(TAU * p), 0.62 - 0.12 * math.sin(TAU * p), -0.05, 0.75 - 0.15 * math.sin(TAU * p), lh=0.3, rh=0.3),
    {"Spine": (0.06, 0, 0), "Chest": (0.10, 0.05 * math.sin(TAU * p), 0), "Neck": (0.15, 0, 0), "Head": (0.28, 0.08 * math.sin(TAU * p), 0)}), 16)

GIVE = pose(arms(0.20, 0.05, 0.40, 1.05, -0.12, 0.35, rh=-0.15), {"Chest": (0.10, 0, 0), "Spine": (0.04, 0, 0), "Head": (0.12, 0, 0)})
make_clip("give", [(0.0, pose(REST_ARMS)), (0.9, GIVE), (3.0, GIVE)])
GIVE2 = pose(arms(1.0, -0.12, 0.40, 1.0, -0.12, 0.40, lh=-0.15, rh=-0.15), {"Chest": (0.12, 0, 0), "Spine": (0.05, 0, 0), "Head": (0.10, 0, 0)})
make_clip("give_both", [(0.0, pose(REST_ARMS)), (1.0, GIVE2), (3.0, GIVE2)])

# drawer: reach down to the drawer, pull it, place something, push (2.6 s)
REACH = pose(arms(0.05, 0.06, 0.15, 0.55, -0.05, 0.55, rh=0.3), {"Spine": (0.10, 0, 0), "Chest": (0.18, 0, 0), "Neck": (0.15, 0, 0), "Head": (0.35, 0, 0)})
PULL = pose(arms(0.05, 0.06, 0.15, 0.20, -0.05, 1.20, rh=0.3), {"Spine": (0.08, 0, 0), "Chest": (0.14, 0, 0), "Neck": (0.15, 0, 0), "Head": (0.38, 0, 0)})
PLACE = pose(arms(0.45, -0.05, 0.75, 0.50, -0.05, 0.60, lh=0.3, rh=0.4), {"Spine": (0.10, 0, 0), "Chest": (0.20, 0, 0), "Neck": (0.18, 0, 0), "Head": (0.40, 0, 0)})
make_clip("drawer", [(0.0, pose(REST_ARMS)), (0.6, REACH), (1.1, PULL), (1.7, PLACE), (2.3, PLACE), (2.8, REACH), (3.3, pose(REST_ARMS))])
make_clip("drawer_take", [(0.0, pose(REST_ARMS)), (0.6, REACH), (1.1, PULL), (1.6, REACH), (2.1, pose(arms(0.05, 0.06, 0.15, 0.6, -0.08, 0.9), {"Head": (0.2, 0, 0)}))])

PAY = pose(arms(0.10, 0.05, 0.25, 0.95, -0.10, 0.45, rh=-0.1), {"Chest": (0.06, 0, 0), "Head": (0.10, 0, 0)})
make_clip("pay", [(0.0, pose(REST_ARMS)), (0.8, PAY), (3.0, PAY)])
RECEIVE = pose(arms(0.85, -0.10, 0.70, 0.85, -0.10, 0.70, lh=-0.1, rh=-0.1), {"Chest": (0.08, 0, 0), "Head": (0.15, 0, 0)})
make_clip("receive", [(0.0, pose(REST_ARMS)), (0.8, RECEIVE), (3.0, RECEIVE)])
# receive and look at the money in the hands: still, stunned
STUNNED = pose(arms(0.70, -0.12, 1.10, 0.70, -0.12, 1.10), {"Chest": (0.04, 0, 0), "Neck": (0.10, 0, 0), "Head": (0.25, 0, 0)})
make_clip("stunned", [(0.0, RECEIVE), (0.8, STUNNED), (2.5, STUNNED), (3.2, pose(STUNNED[0] | {"Head": (0.0, 0, 0), "Neck": (0.0, 0, 0)}))])
THANK = pose(arms(0.30, -0.05, 0.6, 0.38, -0.12, 1.95, rh=0.1, rt=1.15), {"Chest": (0.12, 0, 0), "Neck": (0.08, 0, 0), "Head": (0.20, 0, 0)})
make_clip("thank", [(0.0, STUNNED), (0.8, THANK), (3.0, pose(THANK[0] | {"Head": (0.12, 0, 0)}))])

# carry: left hand holding a bag, otherwise idle-ish; used while standing with groceries
CARRY = arms(0.04, 0.10, 0.10, 0.04, 0.06, 0.12)

# worried: hand on the back of the head, scanning (3 s loop)
sample("worried", 3.0, lambda p: pose(
    arms(0.10, 0.06, 0.20, 0.30, 1.05, 2.30, rh=0.2),
    {"Head": (0.05, 0.30 * math.sin(TAU * p), 0), "Neck": (0.0, 0.12 * math.sin(TAU * p), 0), "Chest": (0.04, 0.06 * math.sin(TAU * p), 0)}), 12)

# sit on a stool and wait (one-shot down, then loop pose)
DROP = hip_z - P["knee_L"].z
SIT = pose(arms(0.45, 0.02, 0.55, 0.45, 0.02, 0.55, lh=0.2, rh=0.2),
           {"UpperLeg_L": (1.45, 0, 0.05), "UpperLeg_R": (1.45, 0, -0.05), "LowerLeg_L": (-1.45, 0, 0), "LowerLeg_R": (-1.45, 0, 0),
            "Spine": (0.08, 0, 0), "Chest": (0.04, 0, 0), "Head": (-0.02, 0.35, 0)}, hips_drop=DROP * 0.98, hips_fwd=0.02 * H)
make_clip("sit", [(0.0, pose(REST_ARMS)), (1.0, SIT), (3.0, pose(SIT[0] | {"Head": (0.0, 0.40, 0)}, hips_drop=DROP * 0.98, hips_fwd=0.02 * H))])
make_clip("stand_up", [(0.0, SIT), (0.4, pose(SIT[0] | {"Spine": (0.35, 0, 0), "Head": (-0.1, 0.1, 0)}, hips_drop=DROP * 0.85, hips_fwd=0.03 * H)), (1.0, pose(REST_ARMS))])

# wave goodbye (2 s loop)
sample("wave", 1.2, lambda p: pose(
    arms(0.04, 0.06, 0.12, 0.15, 1.25, 1.45, rt=-1.35 + 0.25 * math.sin(TAU * p)),
    {"Head": (0.0, -0.1, 0.05)}), 8)

# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------
for pb in rig.pose.bones:
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_skins=True,
    export_morph=True,
    export_yup=True,
)
print("EXPORTED", OUT)
