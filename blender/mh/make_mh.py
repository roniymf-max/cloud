"""
MakeHuman (MPFB2) character generator. Blender is used ONLY for the people; worlds are Three.js.

  /home/user/bpy45/bin/python blender/mh/make_mh.py <spec.json> <out.glb> [preview_prefix]

Pipeline
  1. MPFB human from macros (gender/age/weight/ethnicity...), fitted game_engine rig with its weights
  2. facial expression deltas from MakeHuman's expression units (smile / sad / blink / open)
  3. macros baked, the arms posed down from the A-pose with the MPFB rig and applied (rest = hanging)
  4. scaled to the target height; own armature (same bone names and rolls as the earlier rigs,
     so the shared clips and the Three.js side keep working) with the MPFB weights merged into it
  5. skin / eye / hair textures baked procedurally on the MakeHuman UV layout (uvbake.py)
  6. clothes from the MakeHuman tights / skirt helpers, hijab and peci as shells and drapes
  7. clips (blender/human/clips.py) -> GLB

Space: Z up, character faces -Y, feet on Z=0.
"""
import bpy
import bmesh
import json
import math
import os
import sys
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "human"))
import mpfb_boot           # noqa: E402
import uvbake              # noqa: E402
import clips               # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SPEC = json.load(open(argv[0]))
OUT = argv[1]
PREVIEW = argv[2] if len(argv) > 2 else None
TEX_DIR = os.path.join(os.path.dirname(OUT) or ".", "..", "..", "blender", "mh", "_tex")

bpy.ops.wm.read_factory_settings(use_empty=True)
HS, TS, LS, HOP = mpfb_boot.boot()
DATA = os.path.dirname(LS.get_mpfb_data("targets"))

H = SPEC["height"]
C = SPEC["colors"]
G = SPEC.get("garments", {})
FEM = SPEC.get("female", 0.0)
KID = SPEC.get("kid", 0.0)
TOON = bool(SPEC.get("toon", os.environ.get("TOON", "0") == "1"))


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def hexlin(h):
    h = h.lstrip("#")
    s = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def hexsrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


import time
_T0 = time.time()


def T(label):
    print(f"TIME {time.time() - _T0:7.1f}s {label}", flush=True)


def select_only(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


# ---------------------------------------------------------------------------
# 1. MPFB human + rig
# ---------------------------------------------------------------------------
human = HS.create_human()
for k, v in SPEC["mh"].items():
    HOP.set_value(k, v, entity_reference=human)
TS.reapply_macro_details(human)
mpfb_rig = HS.add_builtin_rig(human, "game_engine")
me = human.data
NV = len(me.vertices)

# vertex-group membership (by original index)
GID = {g.index: g.name for g in human.vertex_groups}
MEMBER = {}
for v in me.vertices:
    for g in v.groups:
        if g.weight > 0.5:
            MEMBER.setdefault(GID[g.group], set()).add(v.index)


def basis_co():
    a = np.zeros(NV * 3)
    me.shape_keys.key_blocks[0].data.foreach_get("co", a)
    return a.reshape(-1, 3)


# ---------------------------------------------------------------------------
# 2. expression deltas (MakeHuman face units, Asian set)
# ---------------------------------------------------------------------------
UNITS = os.path.join(DATA, "targets", "expression", "units", "asian")
EXPR = {
    "smile": [("mouth-corner-puller", 0.85), ("mouth-elevation", 0.15), ("eye-left-slit", 0.25), ("eye-right-slit", 0.25),
              ("eyebrows-left-extern-up", 0.15), ("eyebrows-right-extern-up", 0.15)],
    "sad": [("mouth-depression", 0.55), ("eyebrows-left-inner-up", 0.85), ("eyebrows-right-inner-up", 0.85),
            ("mouth-compression", 0.15)],
    "blink": [("eye-left-closure", 1.0), ("eye-right-closure", 1.0)],
    "open": [("mouth-open", 0.42)],
}
B0 = basis_co()
UNIT_D = {}
for name, parts in EXPR.items():
    for u, _ in parts:
        if u in UNIT_D:
            continue
        sk = TS.load_target(human, os.path.join(UNITS, u + ".target.gz"), weight=0.0, name="x_" + u)
        a = np.zeros(NV * 3)
        sk.data.foreach_get("co", a)
        UNIT_D[u] = a.reshape(-1, 3) - B0
        human.shape_key_remove(sk)
DELTA = {name: sum(UNIT_D[u] * w for u, w in parts) for name, parts in EXPR.items()}

# anime proportions (toon mode): bigger eyes, smaller nose and mouth, rounder head
if TOON:
    TT = {
        "eyes/l-eye-scale-incr": 0.75, "eyes/r-eye-scale-incr": 0.75,
        "eyes/l-eye-height2-incr": 0.35, "eyes/r-eye-height2-incr": 0.35,
        "eyes/l-eye-trans-down": 0.15, "eyes/r-eye-trans-down": 0.15,
        "nose/nose-scale-horiz-decr": 0.55, "nose/nose-scale-depth-decr": 0.55,
        "nose/nose-scale-vert-decr": 0.35, "nose/nose-volume-decr": 0.5,
        "mouth/mouth-scale-horiz-decr": 0.35, "mouth/mouth-lowerlip-volume-decr": 0.5,
        "mouth/mouth-upperlip-volume-decr": 0.5,
        "head/head-round": 0.45,
        "cheek/l-cheek-bones-decr": 0.5, "cheek/r-cheek-bones-decr": 0.5,
        "chin/chin-height-decr": 0.25 + 0.25 * KID, "chin/chin-prognathism-decr": 0.3,
    }
    TT.update(SPEC.get("toon_targets", {}))
    for tname, w in TT.items():
        TS.load_target(human, os.path.join(DATA, "targets", tname + ".target.gz"), weight=w, name="t_" + tname.split("/")[-1])
    T("toon targets")

# bake the macro mix into the mesh
mix = human.shape_key_add(name="mix", from_mix=True)
a = np.zeros(NV * 3)
mix.data.foreach_get("co", a)
select_only(human)
bpy.ops.object.shape_key_remove(all=True)
me.vertices.foreach_set("co", a)
me.update()
for m in list(human.modifiers):
    if m.type == "MASK":
        human.modifiers.remove(m)

# ---------------------------------------------------------------------------
# 3. arms down (rest = hanging) with the MPFB rig, then applied
# ---------------------------------------------------------------------------
select_only(mpfb_rig)
bpy.ops.object.mode_set(mode="POSE")
AW = 0.13 + 0.02 * SPEC["mh"].get("weight", 0.5)     # outward lean of the upper arm


def aim(pbname, direction):
    pb = mpfb_rig.pose.bones[pbname]
    bpy.context.view_layer.update()
    m = pb.matrix.copy()
    cur = (pb.tail - pb.head).normalized()
    q = cur.rotation_difference(Vector(direction).normalized())
    hd = pb.head.copy()
    pb.matrix = Matrix.Translation(hd) @ q.to_matrix().to_4x4() @ Matrix.Translation(-hd) @ m
    bpy.context.view_layer.update()


for s, sx in (("l", 1), ("r", -1)):
    aim(f"upperarm_{s}", (sx * AW, 0.03, -1))
    aim(f"lowerarm_{s}", (sx * 0.07, -0.16, -1))
    aim(f"hand_{s}", (sx * 0.02, -0.12, -1))
bpy.context.view_layer.update()
POSED = {pb.name: (pb.head.copy(), pb.tail.copy()) for pb in mpfb_rig.pose.bones}
bpy.ops.object.mode_set(mode="OBJECT")
select_only(human)
for m in list(human.modifiers):
    if m.type == "ARMATURE":
        bpy.ops.object.modifier_apply(modifier=m.name)
human.parent = None
bpy.data.objects.remove(mpfb_rig, do_unlink=True)

# ---------------------------------------------------------------------------
# 4. scale to the target height, feet on the floor
# ---------------------------------------------------------------------------
co = np.zeros(NV * 3)
me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
bidx = np.array(sorted(MEMBER["body"]))
zmin, zmax = co[bidx, 2].min(), co[bidx, 2].max()
SOLE = 0.012 if SPEC.get("sandals", True) else 0.0
SC = (H - SOLE) / (zmax - zmin)
OFF = np.array([0, 0, SOLE - zmin * SC])
co = co * SC + OFF
me.vertices.foreach_set("co", co.ravel())
me.update()
for k in DELTA:
    DELTA[k] = DELTA[k] * SC
POSED = {k: (Vector(np.array(h) * SC + OFF), Vector(np.array(t) * SC + OFF)) for k, (h, t) in POSED.items()}
CO = co


def gcenter(name):
    return Vector(CO[sorted(MEMBER[name])].mean(0))


# landmarks
EYE = {s: gcenter(f"helper-{s}-eye") for s in "lr"}
EYE_Z = (EYE["l"].z + EYE["r"].z) / 2
EYE_DX = EYE["l"].x - EYE["r"].x
hd = CO[sorted(MEMBER["head"])]
HEAD_TOP = float(hd[:, 2].max())
LIPS = gcenter("lips")
HEAD_C = Vector((0.0, float(hd[hd[:, 2] > EYE_Z, 1].mean()), EYE_Z))
HRX = float(np.abs(hd[(hd[:, 2] > EYE_Z) & (hd[:, 2] < EYE_Z + 0.04), 0]).max())
S = EYE_DX / 0.062                      # head scale vs. an adult with 62 mm between the pupils
print("LANDMARKS eye_z", EYE_Z, "eye_dx", EYE_DX, "head_top", HEAD_TOP, "lips", LIPS, "S", S, "HRX", HRX)

# ---------------------------------------------------------------------------
# 5. own armature at the MPFB joints; MPFB weights merged into it
# ---------------------------------------------------------------------------
P = lambda n, end=0: POSED[n][end]  # noqa: E731
BONES = {
    "Hips": (P("pelvis"), P("spine_01"), None),
    "Spine": (P("spine_01"), P("spine_03"), "Hips"),
    "Chest": (P("spine_03"), P("neck_01"), "Spine"),
    "Neck": (P("neck_01"), P("head"), "Chest"),
    "Head": (P("head"), Vector((P("head").x, P("head").y, HEAD_TOP)), "Neck"),
}
for s, m in (("L", "l"), ("R", "r")):
    BONES.update({
        f"UpperArm_{s}": (P(f"upperarm_{m}"), P(f"lowerarm_{m}"), "Chest"),
        f"LowerArm_{s}": (P(f"lowerarm_{m}"), P(f"hand_{m}"), f"UpperArm_{s}"),
        f"Hand_{s}": (P(f"hand_{m}"), P(f"middle_01_{m}"), f"LowerArm_{s}"),
        f"UpperLeg_{s}": (P(f"thigh_{m}"), P(f"calf_{m}"), "Hips"),
        f"LowerLeg_{s}": (P(f"calf_{m}"), P(f"foot_{m}"), f"UpperLeg_{s}"),
        f"Foot_{s}": (P(f"foot_{m}"), P(f"ball_{m}", 1), f"LowerLeg_{s}"),
    })
MAP = {"pelvis": "Hips", "Root": "Hips", "spine_01": "Spine", "spine_02": "Spine", "spine_03": "Chest",
       "neck_01": "Neck", "head": "Head"}
for s, m in (("L", "l"), ("R", "r")):
    MAP.update({f"clavicle_{m}": "Chest", f"upperarm_{m}": f"UpperArm_{s}", f"lowerarm_{m}": f"LowerArm_{s}",
                f"hand_{m}": f"Hand_{s}", f"thigh_{m}": f"UpperLeg_{s}", f"calf_{m}": f"LowerLeg_{s}",
                f"foot_{m}": f"Foot_{s}", f"ball_{m}": f"Foot_{s}"})
    for f in ("thumb", "index", "middle", "ring", "pinky"):
        for j in (1, 2, 3):
            MAP[f"{f}_0{j}_{m}"] = f"Hand_{s}"

W = [dict() for _ in range(NV)]
for v in me.vertices:
    for g in v.groups:
        b = MAP.get(GID[g.group])
        if b and g.weight > 0:
            W[v.index][b] = W[v.index].get(b, 0.0) + g.weight
for i, w in enumerate(W):
    t = sum(w.values())
    if t <= 0:
        W[i] = {"Head": 1.0} if CO[i, 2] > EYE_Z - 0.2 * S else {"Hips": 1.0}
    else:
        W[i] = {b: x / t for b, x in w.items() if x / t > 0.005}
WT = np.array([[w.get(b, 0.0) for b in BONES] for w in W])     # (NV, nb)
BIDX = {b: i for i, b in enumerate(BONES)}


def dominant(i):
    return list(BONES)[int(WT[i].argmax())]


arm_data = bpy.data.armatures.new("Rig")
rig = bpy.data.objects.new("Rig", arm_data)
bpy.context.collection.objects.link(rig)
select_only(rig)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones
FWD = Vector((0, -1, 0))
for name, (h, t, parent) in BONES.items():
    b = eb.new(name)
    b.head, b.tail = h, t
    b.align_roll(Vector((0, 0, 1)) if name.startswith("Foot") else FWD)
for name, (h, t, parent) in BONES.items():
    if parent:
        eb[name].parent = eb[parent]
        eb[name].use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")


def bind(obj, wrows):
    """wrows: (n, nb) weight matrix for obj's vertices."""
    for g in list(obj.vertex_groups):
        obj.vertex_groups.remove(g)
    for b in BONES:
        obj.vertex_groups.new(name=b)
    for j, b in enumerate(BONES):
        vg = obj.vertex_groups[b]
        idx = np.nonzero(wrows[:, j] > 0.004)[0]
        for i in idx:
            vg.add([int(i)], float(wrows[i, j]), "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    obj.parent = rig


def parent_to_bone(o, bone_name):
    mw = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = bone_name
    bpy.context.view_layer.update()
    o.matrix_world = mw


# ---------------------------------------------------------------------------
# 6. split the MakeHuman mesh into parts
# ---------------------------------------------------------------------------
oid = me.attributes.new("oid", "INT", "POINT")
oid.data.foreach_set("value", np.arange(NV))


def extract(name, keep_vidx):
    """copy of the human mesh holding only faces whose vertices are all in keep_vidx."""
    m = me.copy()
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(m)
    kill = [f for f in bm.faces if not all(v.index in keep_vidx for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(m)
    bm.free()
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    return o


def oids(o):
    a = np.zeros(len(o.data.vertices), dtype=np.int64)
    o.data.attributes["oid"].data.foreach_get("value", a)
    return a


def vco(o):
    a = np.zeros(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def vnr(o):
    a = np.zeros(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("normal", a)
    return a.reshape(-1, 3)


grp = lambda *ns: set().union(*[MEMBER.get(n, set()) for n in ns])  # noqa: E731
LASH = grp("helper-l-eyelashes-1", "helper-l-eyelashes-2", "helper-r-eyelashes-1", "helper-r-eyelashes-2")
if TOON:   # anime eyes: keep only the upper lash line (the lower one reads as dark rings)
    _bc = basis_co() if me.shape_keys else np.array([v.co[:] for v in me.vertices])
    LASH = set()
    for sd in "lr":
        a_, b_ = grp(f"helper-{sd}-eyelashes-1"), grp(f"helper-{sd}-eyelashes-2")
        za, zb = _bc[list(a_), 2].mean(), _bc[list(b_), 2].mean()
        LASH |= a_ if za > zb else b_
        print("LASH", sd, "upper=", 1 if za > zb else 2)
TEETH = grp("helper-upper-teeth", "helper-lower-teeth")
TONGUE = grp("helper-tongue")
BODYSET = grp("body") | LASH | TEETH | TONGUE
tights = extract("TightsSrc", grp("helper-tights"))
skirt_src = extract("SkirtSrc", grp("helper-skirt"))
eyes = extract("Eyes", grp("helper-l-eye", "helper-r-eye"))
body = extract("Body", BODYSET)
bpy.data.objects.remove(human, do_unlink=True)


# ---------------------------------------------------------------------------
# materials
# ---------------------------------------------------------------------------
def mat(name, color, rough=0.7, image=None, sss=0.0, spec=0.5, alpha_image=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = tuple(hexlin(color)) + (1.0,)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular IOR Level"].default_value = spec
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_image:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
            m.blend_method = "HASHED" if hasattr(m, "blend_method") else None
    m.use_backface_culling = False
    return m


def np_image(name, arr):
    """arr: (h, w, 3|4) sRGB 0..1, row 0 = bottom (Blender convention)."""
    h, w = arr.shape[:2]
    rgb = np.clip(arr[..., :3], 0, 1)
    # byte image in sRGB: pixel values are stored as given (the exporter writes them unchanged)
    alpha = arr[..., 3:4] if arr.shape[2] == 4 else np.ones((h, w, 1))
    arr = np.concatenate([rgb, alpha], 2)
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(arr.astype(np.float32).ravel())
    img.file_format = "PNG"
    img.pack()
    return img


# ---------------------------------------------------------------------------
# 7. body: materials, expression keys, weights
# ---------------------------------------------------------------------------
B_OID = oids(body)
B_CO = vco(body)
M_SKIN = mat("Skin", C["skin"], 0.64, spec=0.28)
M_LASH = mat("Lashes", "#0d0a08", 0.8)
M_TEETH = mat("Teeth", "#e6ded0", 0.35)
M_TONGUE = mat("Tongue", "#8a3c3a", 0.5)
M_MOUTH = mat("MouthIn", "#4a1c1a", 0.7)
for mm in (M_SKIN, M_LASH, M_TEETH, M_TONGUE):
    body.data.materials.append(mm)
for pl in body.data.polygons:
    ids = {int(B_OID[i]) for i in pl.vertices}
    if ids <= LASH:
        pl.material_index = 1
    elif ids <= TEETH:
        pl.material_index = 2
    elif ids <= TONGUE:
        pl.material_index = 3
    pl.use_smooth = True

select_only(body)
body.shape_key_add(name="Basis")
for name in ("smile", "sad", "blink", "open"):
    k = body.shape_key_add(name=name, from_mix=False)
    k.data.foreach_set("co", (B_CO + DELTA[name][B_OID]).ravel())
bind(body, WT[B_OID])

# eyes: smooth spheres with their own UV (front projection) and a painted iris
select_only(eyes)
sub = eyes.modifiers.new("s", "SUBSURF")
sub.levels = 2
bpy.ops.object.modifier_apply(modifier="s")
E_CO = vco(eyes)
em = eyes.data
uvl = em.uv_layers.active or em.uv_layers.new(name="UVMap")
lu = np.zeros(len(em.loops) * 2)
lv = np.zeros(len(em.loops), dtype=np.int64)
em.loops.foreach_get("vertex_index", lv)
ER = {}
for s in "lr":
    sel = (E_CO[:, 0] > 0) if s == "l" else (E_CO[:, 0] < 0)
    c = E_CO[sel].mean(0)
    ER[s] = (c, np.linalg.norm(E_CO[sel] - c, axis=1).max())
uv = np.zeros((len(lv), 2))
for s in "lr":
    c, r = ER[s]
    sel = (E_CO[lv, 0] > 0) if s == "l" else (E_CO[lv, 0] < 0)
    d = E_CO[lv[sel]] - c
    uv[sel, 0] = 0.5 + d[:, 0] / (2.05 * r)
    uv[sel, 1] = 0.5 + d[:, 2] / (2.05 * r)
    back = d[:, 1] > 0
    uv[np.nonzero(sel)[0][back]] = (0.02, 0.02)
uvl.data.foreach_set("uv", uv.ravel())
EYE_R = float(np.mean([ER[s][1] for s in "lr"]))


def eye_texture(size=512):
    yy, xx = np.mgrid[0:size, 0:size]
    u = (xx + 0.5) / size - 0.5
    v = (yy + 0.5) / size - 0.5
    r = np.sqrt(u * u + v * v)
    ang = np.arctan2(v, u)
    sclera = hexsrgb("#e9e2d8")
    img = np.ones((size, size, 3)) * sclera
    edge = smoothstep(0.30, 0.50, r)[..., None]
    img = img * (1 - 0.18 * edge) + np.array([0.75, 0.45, 0.40]) * 0.06 * edge
    ri = 0.235                                  # iris radius in uv (eye radius = 0.49)
    irisc = hexsrgb(C.get("iris", "#3a2416"))
    fib = 0.85 + 0.15 * np.sin(ang * 60 + 3 * np.sin(ang * 7)) * np.sin(ang * 23 + 1.3)
    rad = r / ri
    iris = irisc * (0.55 + 0.55 * rad)[..., None] * fib[..., None]
    iris = iris * (1 - 0.55 * smoothstep(0.82, 1.0, rad))[..., None]       # limbal ring
    iris = iris + np.array([0.12, 0.07, 0.03]) * smoothstep(0.55, 0.35, np.abs(rad - 0.55))[..., None] * 0.6
    m_ir = smoothstep(ri + 0.006, ri - 0.006, r)[..., None]
    img = img * (1 - m_ir) + iris * m_ir
    m_p = smoothstep(0.095, 0.085, r)[..., None]
    img = img * (1 - m_p) + np.array([0.02, 0.015, 0.012]) * m_p
    return np.clip(img, 0, 1)


def eye_texture_toon(size=512):
    """anime eye: big flat iris (dark top, warm bottom), large pupil, two hard highlights."""
    yy, xx = np.mgrid[0:size, 0:size]
    u = (xx + 0.5) / size - 0.5
    v = (yy + 0.5) / size - 0.5                 # +v = up on the eye (uv v follows z)
    r = np.sqrt(u * u + v * v)
    img = np.ones((size, size, 3)) * hexsrgb("#f6f1ea")
    edge = smoothstep(0.32, 0.49, r)[..., None]
    img = img * (1 - 0.10 * edge) + hexsrgb("#d9cfd6") * 0.10 * edge
    ri = 0.30
    base = hexsrgb(C.get("iris", "#3a2416"))
    top = base * 0.35
    bot = np.clip(base * 1.9 + np.array([0.10, 0.05, 0.0]), 0, 1)
    tv = np.clip(0.5 - v / (2 * ri), 0, 1)[..., None]  # 0 top .. 1 bottom
    iris = top * (1 - tv) + bot * tv
    m_ir = smoothstep(ri + 0.004, ri - 0.004, r)[..., None]
    ring = smoothstep(ri - 0.030, ri - 0.004, r)[..., None] * m_ir
    img = img * (1 - m_ir) + iris * m_ir
    img = img * (1 - 0.85 * ring) + np.array([0.03, 0.02, 0.02]) * 0.85 * ring
    m_p = smoothstep(0.125, 0.115, r)[..., None]
    img = img * (1 - m_p) + np.array([0.02, 0.015, 0.015]) * m_p
    for (cx, cy, rr, a) in [(-0.085, 0.095, 0.062, 1.0), (0.095, -0.115, 0.030, 0.85)]:
        h = smoothstep(rr + 0.004, rr - 0.004, np.sqrt((u - cx) ** 2 + (v - cy) ** 2))[..., None] * a
        img = img * (1 - h) + np.ones(3) * h
    return np.clip(img, 0, 1)


eye_img = np_image("eye_tex", eye_texture_toon() if TOON else eye_texture())
M_EYE = mat("Eye", "#ffffff", 0.08, image=eye_img, spec=0.9)
em.materials.append(M_EYE)
for pl in em.polygons:
    pl.use_smooth = True
parent_to_bone(eyes, "Head")


def stage_preview(tag):
    if not PREVIEW:
        return
    import preview as pv
    pv.setup()
    tgt = (0, 0, H * 0.55)
    face = (0, HEAD_C.y - 0.02, EYE_Z - 0.025 * S)
    pv.light((1.6, -2.4, 2.4), tgt, 420, 2.0)
    pv.light((-2.0, -1.6, 1.6), tgt, 160, 2.5)
    pv.light((0.0, 2.6, 2.2), tgt, 220, 2.0)
    pv.cam_shot(f"{PREVIEW}_{tag}_front.png", tgt, 0, 3.4 * H / 1.6)
    pv.cam_shot(f"{PREVIEW}_{tag}_q.png", tgt, 40, 3.4 * H / 1.6)
    keys = body.data.shape_keys.key_blocks
    for kname in ("", "smile", "sad", "blink", "open"):
        for k in keys[1:]:
            k.value = 1.0 if k.name == kname else 0.0
        pv.cam_shot(f"{PREVIEW}_{tag}_face_{kname or 'neutral'}.png", face, 18, 0.62 * S, res=(360, 400))
    for k in keys[1:]:
        k.value = 0.0

T("body, eyes")

# ---------------------------------------------------------------------------
# 8. per-vertex fields on the body: hair coverage, ears
# ---------------------------------------------------------------------------
NB = len(body.data.vertices)
edges = np.zeros(len(body.data.edges) * 2, dtype=np.int64)
body.data.edges.foreach_get("vertices", edges)
edges = edges.reshape(-1, 2)


def vsmooth(a, it=3):
    a = a.astype(np.float64).copy()
    for _ in range(it):
        acc = np.zeros_like(a)
        cnt = np.zeros(NB)
        np.add.at(acc, edges[:, 0], a[edges[:, 1]])
        np.add.at(acc, edges[:, 1], a[edges[:, 0]])
        np.add.at(cnt, edges[:, 0], 1)
        np.add.at(cnt, edges[:, 1], 1)
        a = 0.5 * a + 0.5 * acc / np.maximum(cnt, 1)[:, None] if a.ndim == 2 else 0.5 * a + 0.5 * acc / np.maximum(cnt, 1)
    return a


in_grp = lambda name: np.isin(B_OID, np.array(sorted(MEMBER.get(name, set())), dtype=np.int64))  # noqa: E731
EAR = in_grp("ears").astype(np.float64)
HEADV = in_grp("head") | in_grp("neck_01")
hy = B_CO[HEADV & (B_CO[:, 2] > EYE_Z), 1]
RY = float(hy.max() - hy.min()) / 2
HCY = float(hy.max() + hy.min()) / 2
HAS_HAIR = SPEC.get("hair", True) and not SPEC.get("hijab")


def hair_mask_at(P):
    fy = -(P[:, 1] - HCY) / RY                    # +1 face side, -1 back of the head
    side = np.clip(np.abs(P[:, 0]) / HRX, 0, 1.2)
    hl = SPEC.get("hairline_mh", 0.052)
    LF = EYE_Z + hl * S - 0.014 * S * side ** 2
    LS = EYE_Z + 0.010 * S - 0.030 * S * smoothstep(0.05, 0.30, fy) * smoothstep(0.55, 0.25, fy)   # sideburns
    LB = LIPS.z + 0.004 * S
    wf = smoothstep(0.20, 0.55, fy)
    wb = smoothstep(-0.10, -0.55, fy)
    ws = np.clip(1 - wf - wb, 0, 1)
    line = wf * LF + ws * LS + wb * LB
    line += 0.0022 * S * np.sin(P[:, 0] / S * 160) * np.sin(P[:, 0] / S * 57 + 1.0) * wf
    m = smoothstep(line - 0.003 * S, line + 0.012 * S, P[:, 2])
    return m


if HAS_HAIR:
    HM = hair_mask_at(B_CO) * HEADV
    HM = vsmooth(HM, 2)
    earz = vsmooth(EAR, 4)
    HM = HM * (1 - smoothstep(0.05, 0.35, earz))
else:
    HM = np.zeros(NB)
VA = np.stack([HM, EAR], 1)
T("vertex fields")

# ---------------------------------------------------------------------------
# 9. skin texture
# ---------------------------------------------------------------------------
rng = np.random.default_rng(7)


def noise3(P, freqs, amps, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros(len(P))
    for f, a in zip(freqs, amps):
        for _ in range(3):
            d = r.normal(size=3)
            d /= np.linalg.norm(d)
            out += a * np.sin(P @ d * f + r.uniform(0, 6.3)) / 3
    return out


def gauss(P, c, sig):
    q = (P - np.asarray(c)) / np.asarray(sig)
    return np.exp(-(q * q).sum(1))


SKIN = hexsrgb(C["skin"])
HAIRC = hexsrgb(C.get("hair", "#16110e"))
NOSE_Z = EYE_Z - 0.040 * S
FRONT_Y = float(B_CO[HEADV, 1].min())


def brow_alpha(P, N):
    a = np.zeros(len(P))
    thin = 0.75 if FEM else (0.85 if KID else 1.0)
    for sx in (1, -1):
        e = EYE["l"] if sx > 0 else EYE["r"]
        dx = sx * P[:, 0] - abs(e.x)                        # + outward
        t = np.clip((dx + 0.018 * S) / (0.044 * S), 0, 1)   # 0 inner .. 1 tail
        zc = e.z + 0.0150 * S + 0.0050 * S * np.sin(np.pi * np.clip(t * 1.15, 0, 1)) - 0.0035 * S * t ** 3
        half = (0.0034 - 0.0019 * t) * S * thin
        dz = P[:, 2] - zc
        inside = smoothstep(half, half * 0.45, np.abs(dz))
        inside *= smoothstep(-0.020 * S, -0.016 * S, dx) * smoothstep(0.028 * S, 0.023 * S, dx)
        inside *= smoothstep(-0.2, -0.5, N[:, 1])
        strand = 0.65 + 0.35 * np.sin((dx * 0.55 + dz * 1.0) / S * 2400 + 4 * np.sin(dx / S * 300))
        a = np.maximum(a, inside * strand * (0.85 - 0.25 * t))
    return a


def skin_field_toon(P, N, A):
    col = np.repeat(SKIN[None, :], len(P), 0)
    # anime blush: soft cheek patches (stronger for women/kids)
    bl = gauss(P, (0.036 * S, FRONT_Y + 0.020 * S, EYE_Z - 0.030 * S), (0.014 * S, 0.02 * S, 0.010 * S)) \
        + gauss(P, (-0.036 * S, FRONT_Y + 0.020 * S, EYE_Z - 0.030 * S), (0.014 * S, 0.02 * S, 0.010 * S))
    bl *= 0.10 + 0.12 * FEM + 0.06 * KID
    col = col * (1 - bl[:, None]) + np.array([0.86, 0.42, 0.40]) * bl[:, None]
    if SPEC.get("mustache"):
        fr = smoothstep(-0.2, -0.6, N[:, 1])
        mz = P[:, 2] - (LIPS.z + 0.0135 * S - 0.006 * S * (P[:, 0] / (0.026 * S)) ** 2)
        must = fr * smoothstep(0.0048 * S, 0.0036 * S, np.abs(mz)) * smoothstep(0.026 * S, 0.023 * S, np.abs(P[:, 0]))
        col = col * (1 - must[:, None]) + HAIRC * must[:, None]
    b = np.clip(brow_alpha_toon(P, N), 0, 1)
    col = col * (1 - b[:, None]) + HAIRC * b[:, None]
    h = np.clip(A[:, 0], 0, 1)
    h = smoothstep(0.35, 0.55, h)                    # hard anime hairline
    col = col * (1 - h[:, None]) + HAIRC * h[:, None]
    return np.clip(col, 0, 1)


def brow_alpha_toon(P, N):
    a = np.zeros(len(P))
    thick = 0.8 if FEM else (0.95 if KID else 1.15)
    for sx in (1, -1):
        e = EYE["l"] if sx > 0 else EYE["r"]
        dx = sx * P[:, 0] - abs(e.x)
        t = np.clip((dx + 0.016 * S) / (0.040 * S), 0, 1)
        zc = e.z + 0.0185 * S + 0.0045 * S * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) - 0.004 * S * t ** 3
        half = (0.0030 - 0.0015 * t) * S * thick
        inside = smoothstep(half, half * 0.8, np.abs(P[:, 2] - zc))
        inside *= smoothstep(-0.018 * S, -0.015 * S, dx) * smoothstep(0.026 * S, 0.023 * S, dx)
        inside *= smoothstep(-0.2, -0.5, N[:, 1])
        a = np.maximum(a, inside)
    return a


def skin_field(P, N, A):
    if TOON:
        return skin_field_toon(P, N, A)
    n1 = noise3(P, [18, 41], [1.0, 0.6], 1)
    n2 = noise3(P, [260, 610], [0.6, 0.5], 2)
    col = SKIN[None, :] * (1 + 0.030 * n1 + 0.012 * n2)[:, None]
    # warm / red zones
    red = 0.55 * (gauss(P, (0.034 * S, FRONT_Y + 0.020 * S, EYE_Z - 0.028 * S), (0.018 * S, 0.02 * S, 0.016 * S))
                  + gauss(P, (-0.034 * S, FRONT_Y + 0.020 * S, EYE_Z - 0.028 * S), (0.018 * S, 0.02 * S, 0.016 * S)))
    red += 0.45 * gauss(P, (0, FRONT_Y, NOSE_Z + 0.004 * S), (0.010 * S, 0.012 * S, 0.010 * S))
    red += 0.35 * A[:, 1]
    red *= 0.8 + 0.6 * FEM
    col = col * (1 - 0.10 * red[:, None]) + col * np.array([1.06, 0.88, 0.86]) * 0.10 * red[:, None]
    # slightly darker around the eye sockets
    for e in EYE.values():
        col *= (1 - 0.07 * gauss(P, (e.x, e.y, e.z), (0.020 * S, 0.03 * S, 0.014 * S)))[:, None]
    if SPEC.get("mustache"):
        fr = smoothstep(-0.2, -0.6, N[:, 1])
        stub = fr * smoothstep(NOSE_Z - 0.004 * S, NOSE_Z - 0.010 * S, P[:, 2]) * smoothstep(0.050 * S, 0.040 * S, np.abs(P[:, 0]))
        stub *= smoothstep(LIPS.z - 0.075 * S, LIPS.z - 0.050 * S, P[:, 2])
        col = col * (1 - 0.10 * stub[:, None]) + np.array([0.30, 0.30, 0.34]) * 0.10 * stub[:, None]
        mz = P[:, 2] - (LIPS.z + 0.0135 * S - 0.006 * S * (P[:, 0] / (0.026 * S)) ** 2)
        must = fr * smoothstep(0.0050 * S, 0.0030 * S, np.abs(mz)) * smoothstep(0.027 * S, 0.022 * S, np.abs(P[:, 0]))
        must *= 0.9 + 0.1 * np.sin(P[:, 0] / S * 1900 + 3 * np.sin(P[:, 2] / S * 500))
        col = col * (1 - must[:, None]) + HAIRC * must[:, None]
    b = brow_alpha(P, N)
    col = col * (1 - b[:, None]) + HAIRC * 1.1 * b[:, None]
    h = np.clip(A[:, 0], 0, 1) ** 1.3 * 0.96
    col = col * (1 - h[:, None]) + HAIRC * 1.2 * h[:, None]
    return np.clip(col, 0, 1)


SKIN_RES = 2048
keep = np.array([body.data.polygons[t.polygon_index].material_index == 0 for t in body.data.loop_triangles]) \
    if body.data.loop_triangles else None
body.data.calc_loop_triangles()
keep = np.array([body.data.polygons[t.polygon_index].material_index == 0 for t in body.data.loop_triangles])
skin_img, skin_cov = uvbake.bake(body, SKIN_RES, skin_field, vattr=VA, keep_mask=keep, dil=10)
T("skin bake")


def mask_img(name):
    from PIL import Image
    im = Image.open(os.path.join(DATA, "textures", f"mpfb_{name}.jpg")).convert("L").resize((SKIN_RES, SKIN_RES))
    return (np.asarray(im, dtype=np.float64) / 255.0)[::-1]


lips = mask_img("lips")[..., None]
lipc = skin_img * (np.array([0.84, 0.58, 0.56]) if FEM else np.array([0.88, 0.70, 0.64]))
lips = lips * (0.25 if TOON else 0.85)
skin_img = skin_img * (1 - lips) + lipc * lips
nails = mask_img("fingernails")[..., None] + mask_img("toenails")[..., None]
nails = np.clip(nails, 0, 1)
skin_img = skin_img * (1 - 0.6 * nails) + np.clip(skin_img * np.array([1.18, 1.05, 1.0]) + 0.05, 0, 1) * 0.6 * nails
lids = mask_img("eyelids")[..., None]
if TOON:
    lids = lids * 0.0
skin_img = skin_img * (1 - 0.10 * lids) + skin_img * np.array([0.85, 0.72, 0.70]) * 0.10 * lids
skin_tex = np_image("skin_tex", skin_img)
nt = M_SKIN.node_tree
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = skin_tex
nt.links.new(tex.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
T("skin composite")

# ---------------------------------------------------------------------------
# 10. hair shell (copy of the scalp, offset along the normals, combed strand texture)
# ---------------------------------------------------------------------------
HEAD_EXTRAS = []
if HAS_HAIR:
    thick = SPEC.get("hair_thick_mh", 0.008) * S
    hair = body.copy()
    hair.data = body.data.copy()
    hair.name = hair.data.name = "Hair"
    bpy.context.collection.objects.link(hair)
    select_only(hair)
    bpy.ops.object.shape_key_remove(all=True)
    for m in list(hair.modifiers):
        hair.modifiers.remove(m)
    hair.parent = None
    BN = vnr(body)
    crown = HEAD_TOP - 0.03 * S
    vol = 1 + 0.5 * smoothstep(EYE_Z + 0.03 * S, crown, B_CO[:, 2])
    clump = 0.75 + 0.5 * (0.5 + 0.5 * np.sin(B_CO[:, 0] / S * 420 + 2 * np.sin(B_CO[:, 2] / S * 300)))
    k = np.clip(HM * np.where(HM < 0.6, clump, 1.0), 0, 1)
    off = BN * (thick * vol * smoothstep(0.0, 0.7, k) - 0.0012 * (1 - k))[:, None]
    CROWN0 = np.array([0.0, HCY + 0.25 * RY, HEAD_TOP])
    d0 = B_CO - CROWN0
    az0 = np.arctan2(d0[:, 0], -d0[:, 1])
    ridge = 0.0022 * S * np.sin(az0 * 38 + 3 * np.sin(az0 * 5)) * smoothstep(0.25, 0.8, k)
    off += BN * ridge[:, None]
    hair.data.vertices.foreach_set("co", (B_CO + off).ravel())
    bm = bmesh.new()
    bm.from_mesh(hair.data)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if f.material_index != 0 or max(k[v.index] for v in f.verts) < 0.12]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(hair.data)
    bm.free()
    hair.data.materials.clear()
    hco = vco(hair)
    ho = oids(hair)
    CROWN = np.array([0.0, HCY + 0.25 * RY, HEAD_TOP])

    def hair_field(P, N):
        d = P - CROWN
        az = np.arctan2(d[:, 0], -d[:, 1])               # around the crown
        el = np.linalg.norm(d[:, :2], axis=1)
        strand = np.sin(az * 140 + 6 * np.sin(el / S * 40) + 2 * np.sin(az * 13)) * 0.5 + 0.5
        fine = np.sin(az * 410 + 3 * np.sin(el / S * 90)) * 0.5 + 0.5
        lum = 0.50 + 0.30 * strand + 0.22 * fine
        if TOON:
            lum = 0.92 + 0.08 * (strand > 0.55)
        sheen = 0.03 * smoothstep(0.3, 0.9, -N[:, 1] * 0.3 + N[:, 2] * 0.8) * strand
        col = HAIRC[None, :] * lum[:, None] + sheen[:, None] * np.array([0.35, 0.30, 0.26])
        return np.clip(col, 0, 1)

    hair_img, _ = uvbake.bake(hair, 1024, hair_field, dil=8)
    M_HAIR = mat("Hair", C.get("hair", "#16110e"), 0.72, image=np_image("hair_tex", hair_img), spec=0.4)
    hair.data.materials.append(M_HAIR)
    for pl in hair.data.polygons:
        pl.use_smooth = True
    bind(hair, WT[ho])
    HEAD_EXTRAS.append(hair)

    # Layered 3D two-block hair locks (sleek, close-fitting swept top over tapered sides)
    if SPEC.get("hair_style", {}).get("type") == "twoblock":
        bm_tb = bmesh.new()
        hcx, hcy, hcz = 0.0, float(HCY + 0.004 * S), float(EYE_Z + 0.022 * S)
        hrx = float(HRX) * 1.01
        hry = float(RY) * 1.02
        hrz = float(HEAD_TOP - hcz) * 1.01

        def add_lock(pts, widths, thicks):
            rings = []
            n_p = len(pts)
            for idx_p in range(n_p):
                p = Vector(pts[idx_p])
                if idx_p == 0:
                    tang = (Vector(pts[1]) - p).normalized()
                elif idx_p == n_p - 1:
                    tang = (p - Vector(pts[idx_p - 1])).normalized()
                else:
                    tang = (Vector(pts[idx_p + 1]) - Vector(pts[idx_p - 1])).normalized()
                out_n = Vector((p.x - hcx, p.y - hcy, p.z - hcz)).normalized()
                side_v = tang.cross(out_n)
                if side_v.length < 1e-5:
                    side_v = Vector((1, 0, 0))
                else:
                    side_v.normalize()
                up_v = side_v.cross(tang).normalized()
                w_, t_ = widths[idx_p], thicks[idx_p]
                prof = [
                    p - side_v * w_,
                    p - side_v * (w_ * 0.55) + up_v * t_,
                    p + side_v * (w_ * 0.55) + up_v * t_,
                    p + side_v * w_,
                    p + side_v * (w_ * 0.55) - up_v * (t_ * 0.45),
                    p - side_v * (w_ * 0.55) - up_v * (t_ * 0.45),
                ]
                rings.append([bm_tb.verts.new(q) for q in prof])
            for r_i in range(n_p - 1):
                r0, r1 = rings[r_i], rings[r_i + 1]
                for j in range(6):
                    jn = (j + 1) % 6
                    try:
                        bm_tb.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                    except ValueError:
                        pass
            try:
                bm_tb.faces.new(rings[0][::-1])
                bm_tb.faces.new(rings[-1])
            except ValueError:
                pass

        def skull_pt(az, elev, lift=1.0):
            ce, se = math.cos(elev), math.sin(elev)
            return (
                hcx + math.sin(az) * ce * hrx * lift,
                hcy - math.cos(az) * ce * hry * lift,
                hcz + se * hrz * lift,
            )

        # 1. Sleek swept top canopy (close to skull, covering crown cleanly from side to side)
        for k_i in range(15):
            u_k = k_i / 14.0
            az0 = -1.15 + 2.30 * u_k
            elev0 = 1.12 - 0.15 * abs(u_k - 0.5)
            az_end = az0 + 0.18 * (0.5 - u_k)
            elev_end = 0.28 + 0.08 * math.sin(k_i * 1.9)
            pts = []
            for j_s in range(6):
                t_s = j_s / 5.0
                az = az0 + (az_end - az0) * t_s
                el = elev0 + (elev_end - elev0) * (t_s ** 1.05)
                lift = 1.02 + 0.032 * math.sin(t_s * math.pi)
                pts.append(skull_pt(az, el, lift))
            ws = [0.015 * S, 0.020 * S, 0.021 * S, 0.017 * S, 0.010 * S, 0.003 * S]
            ts = [0.005 * S, 0.008 * S, 0.008 * S, 0.007 * S, 0.004 * S, 0.0015 * S]
            add_lock(pts, ws, ts)

        # 2. Natural anime forehead bangs (softly parted, hugging brow curve)
        bang_specs = [
            (-0.62, -0.70, 0.16),
            (-0.42, -0.48, 0.18),
            (-0.22, -0.26, 0.22),
            (-0.04, 0.04, 0.25),
            (0.16, 0.24, 0.20),
            (0.36, 0.44, 0.17),
            (0.56, 0.66, 0.16),
        ]
        for az_s, az_e, el_e in bang_specs:
            pts = []
            for j_s in range(5):
                t_s = j_s / 4.0
                az = az_s + (az_e - az_s) * t_s
                el = 0.85 + (el_e - 0.85) * (t_s ** 1.08)
                lift = 1.025 + 0.028 * math.sin(t_s * math.pi)
                pts.append(skull_pt(az, el, lift))
            ws = [0.013 * S, 0.016 * S, 0.014 * S, 0.008 * S, 0.0025 * S]
            ts = [0.005 * S, 0.007 * S, 0.006 * S, 0.004 * S, 0.0015 * S]
            add_lock(pts, ws, ts)

        tb_mesh = bpy.data.meshes.new("HairTwoBlock")
        bm_tb.to_mesh(tb_mesh)
        bm_tb.free()
        for pl in tb_mesh.polygons:
            pl.use_smooth = True
        tb_obj = bpy.data.objects.new("HairTwoBlock", tb_mesh)
        bpy.context.collection.objects.link(tb_obj)
        tb_obj.data.materials.append(M_HAIR)
        hb_idx = BIDX["Head"]
        w_tb = np.zeros((len(tb_mesh.vertices), len(BONES)))
        w_tb[:, hb_idx] = 1.0
        bind(tb_obj, w_tb)
        HEAD_EXTRAS.append(tb_obj)

    # Swept side-parted wavy hair (parted left, voluminous wave swept across right forehead — distinct from twoblock!)
    if SPEC.get("hair_style", {}).get("type") == "sidepart":
        bm_sp = bmesh.new()
        hcx, hcy, hcz = 0.0, float(HCY + 0.004 * S), float(EYE_Z + 0.022 * S)
        hrx = float(HRX) * 1.02
        hry = float(RY) * 1.03
        hrz = float(HEAD_TOP - hcz) * 1.03

        def add_sp_lock(pts, widths, thicks):
            rings = []
            n_p = len(pts)
            for idx_p in range(n_p):
                p = Vector(pts[idx_p])
                tang = (Vector(pts[1]) - p).normalized() if idx_p == 0 else (
                    (p - Vector(pts[idx_p - 1])).normalized() if idx_p == n_p - 1 else (Vector(pts[idx_p + 1]) - Vector(pts[idx_p - 1])).normalized()
                )
                out_n = Vector((p.x - hcx, p.y - hcy, p.z - hcz)).normalized()
                side_v = tang.cross(out_n)
                side_v = Vector((1, 0, 0)) if side_v.length < 1e-5 else side_v.normalized()
                up_v = side_v.cross(tang).normalized()
                w_, t_ = widths[idx_p], thicks[idx_p]
                prof = [
                    p - side_v * w_,
                    p - side_v * (w_ * 0.55) + up_v * t_,
                    p + side_v * (w_ * 0.55) + up_v * t_,
                    p + side_v * w_,
                    p + side_v * (w_ * 0.55) - up_v * (t_ * 0.45),
                    p - side_v * (w_ * 0.55) - up_v * (t_ * 0.45),
                ]
                rings.append([bm_sp.verts.new(q) for q in prof])
            for r_i in range(n_p - 1):
                r0, r1 = rings[r_i], rings[r_i + 1]
                for j in range(6):
                    jn = (j + 1) % 6
                    try:
                        bm_sp.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                    except ValueError:
                        pass

        def sp_pt(az, elev, lift=1.0):
            ce, se = math.cos(elev), math.sin(elev)
            return (hcx + math.sin(az) * ce * hrx * lift, hcy - math.cos(az) * ce * hry * lift, hcz + se * hrz * lift)

        # Swept-right voluminous quiff / side-part wave starting from left part (az ~ -0.55) across to right temple
        for k_i in range(14):
            u = k_i / 13.0
            az0 = -0.58 + 0.35 * u
            az1 = 0.25 + 1.05 * u
            elev0 = 0.85 + 0.45 * math.sin(u * math.pi)
            elev1 = 0.42 + 0.32 * (1.0 - u)
            pts = []
            for s_i in range(7):
                t_s = s_i / 6.0
                az = az0 + (az1 - az0) * t_s
                el = elev0 + (elev1 - elev0) * t_s + 0.16 * math.sin(t_s * math.pi)
                lift = 1.04 + 0.16 * math.sin(t_s * math.pi) * (1.0 - 0.3 * u)
                pts.append(sp_pt(az, el, lift))
            widths = [0.022 * S * (0.65 + 0.55 * math.sin((j / 6.0) * math.pi)) for j in range(7)]
            thicks = [0.014 * S * (0.55 + 0.65 * math.sin((j / 6.0) * math.pi)) for j in range(7)]
            add_sp_lock(pts, widths, thicks)

        # Left side swept back neatly behind ear
        for k_i in range(6):
            u = k_i / 5.0
            az0 = -0.75 - 0.55 * u
            az1 = -1.45 - 0.50 * u
            pts = [sp_pt(az0 + (az1 - az0) * (j / 5.0), 0.72 - 0.48 * (j / 5.0), 1.03 + 0.04 * math.sin(j / 5.0 * math.pi)) for j in range(6)]
            add_sp_lock(pts, [0.018 * S] * 6, [0.010 * S] * 6)

        # Textured back crown volume
        for k_i in range(10):
            u = k_i / 9.0
            az = 2.15 + 1.98 * u
            pts = [sp_pt(az, 1.08 - 1.15 * (j / 5.0), 1.05 + 0.04 * math.sin(j / 5.0 * math.pi)) for j in range(6)]
            add_sp_lock(pts, [0.022 * S] * 6, [0.011 * S] * 6)

        bmesh.ops.recalc_face_normals(bm_sp, faces=bm_sp.faces)
        sp_mesh = bpy.data.meshes.new("HairSidePart")
        bm_sp.to_mesh(sp_mesh)
        bm_sp.free()
        for p in sp_mesh.polygons:
            p.use_smooth = True
        sp_obj = bpy.data.objects.new("HairSidePart", sp_mesh)
        bpy.context.collection.objects.link(sp_obj)
        sp_obj.data.materials.append(M_HAIR)
        hb_idx = BIDX["Head"]
        w_sp = np.zeros((len(sp_mesh.vertices), len(BONES)))
        w_sp[:, hb_idx] = 1.0
        bind(sp_obj, w_sp)
        HEAD_EXTRAS.append(sp_obj)

    # Optional thin-rimmed rectangular glasses bound to Head bone
    if SPEC.get("glasses"):
        bm_gl = bmesh.new()
        fy = float(HCY - RY * 1.06)
        fz = float(EYE_Z - 0.002 * S)
        ed = float(EYE_DX)
        rw, rh, th = 0.026 * S, 0.016 * S, 0.0032 * S

        def add_bar(a, b, r):
            v = Vector(b) - Vector(a)
            ln = v.length
            if ln < 1e-6:
                return
            mid = (Vector(a) + Vector(b)) * 0.5
            mat_r = v.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
            mat_r.translation = mid
            bmesh.ops.create_cube(bm_gl, size=1.0, matrix=mat_r @ Matrix.Diagonal((r * 2, r * 2, ln + r, 1.0)))

        for side in (-1, 1):
            cx = side * ed
            c0 = (cx - rw, fy, fz - rh)
            c1 = (cx + rw, fy, fz - rh)
            c2 = (cx + rw, fy, fz + rh)
            c3 = (cx - rw, fy, fz + rh)
            add_bar(c0, c1, th)
            add_bar(c1, c2, th)
            add_bar(c2, c3, th)
            add_bar(c3, c0, th)
            # Temple arm reaching back to ear
            outer_x = cx + side * rw
            add_bar((outer_x, fy, fz + rh * 0.35), (side * (HRX * 1.02), float(HCY + 0.01 * S), fz + rh * 0.25), th * 0.85)
        # Nose bridge
        add_bar((-ed + rw, fy, fz + rh * 0.2), (ed - rw, fy, fz + rh * 0.2), th * 0.9)

        gl_mesh = bpy.data.meshes.new("Glasses")
        bm_gl.to_mesh(gl_mesh)
        bm_gl.free()
        gl_obj = bpy.data.objects.new("Glasses", gl_mesh)
        bpy.context.collection.objects.link(gl_obj)
        gl_obj.data.materials.append(mat("GlassesFrame", C.get("glasses", "#242220"), 0.25, spec=0.85))
        hb_idx = BIDX["Head"]
        w_gl = np.zeros((len(gl_mesh.vertices), len(BONES)))
        w_gl[:, hb_idx] = 1.0
        bind(gl_obj, w_gl)
        HEAD_EXTRAS.append(gl_obj)

    T("hair")


# ---------------------------------------------------------------------------
# 11. clothes from the MakeHuman helpers
# ---------------------------------------------------------------------------
BONE_NAMES = list(BONES)
ARMB = {i for i, b in enumerate(BONE_NAMES) if b.startswith(("UpperArm", "LowerArm", "Hand"))}
LEGB = {i for i, b in enumerate(BONE_NAMES) if b.startswith(("UpperLeg", "LowerLeg", "Foot"))}
FOOTB = {i for i, b in enumerate(BONE_NAMES) if b.startswith("Foot")}
HANDB = {i for i, b in enumerate(BONE_NAMES) if b.startswith("Hand")}
DOM_ALL = WT.argmax(1)                                   # dominant bone per original vertex
BODY_KD = KDTree(NB)
for i, p_ in enumerate(B_CO):
    BODY_KD.insert(p_, i)
BODY_KD.balance()


def arm_point(side, frac):
    a, b_, c = BONES[f"UpperArm_{side}"][0], BONES[f"LowerArm_{side}"][0], BONES[f"Hand_{side}"][0]
    L1, L2 = (b_ - a).length, (c - b_).length
    d = frac * (L1 + L2)
    if d <= L1:
        return a + (b_ - a) * (d / L1), (b_ - a).normalized()
    return b_ + (c - b_) * ((d - L1) / L2), (c - b_).normalized()


def leg_point(side, frac):
    a, b_, c = BONES[f"UpperLeg_{side}"][0], BONES[f"LowerLeg_{side}"][0], BONES[f"Foot_{side}"][0]
    L1, L2 = (b_ - a).length, (c - b_).length
    d = frac * (L1 + L2)
    if d <= L1:
        return a + (b_ - a) * (d / L1), (b_ - a).normalized()
    return b_ + (c - b_) * ((d - L1) / L2), (c - b_).normalized()


def nearest_weights(P):
    """weights of the nearest body vertex that is not on a hand (hands hang next to the hips)."""
    w = np.zeros((len(P), len(BONE_NAMES)))
    for i, p_ in enumerate(P):
        for (_, j, _) in BODY_KD.find_n(Vector(p_), 8):
            if DOM_ALL[B_OID[j]] not in HANDB:
                break
        w[i] = WT[B_OID[j]]
    return w


def mesh_edges(o):
    e = np.zeros(len(o.data.edges) * 2, dtype=np.int64)
    o.data.edges.foreach_get("vertices", e)
    return e.reshape(-1, 2)


def boundary_distance(o):
    """approximate surface distance of every vertex to the nearest open boundary."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bnd = np.array([v.is_boundary for v in bm.verts])
    bm.free()
    co_ = vco(o)
    e = mesh_edges(o)
    ln = np.linalg.norm(co_[e[:, 0]] - co_[e[:, 1]], axis=1)
    d = np.where(bnd, 0.0, 1e9)
    for _ in range(400):
        d0 = d.copy()
        np.minimum.at(d, e[:, 0], d[e[:, 1]] + ln)
        np.minimum.at(d, e[:, 1], d[e[:, 0]] + ln)
        if np.allclose(d, d0):
            break
    return d


COVER = []      # (positions, distance to the garment's open edge) of every garment, before solidify


def garment(name, src, keep_vert, cuts, offset, color, rough=0.85, thick=0.0022, weight_fn=None, post=None):
    """src: helper object (with oid). keep_vert(P, dom) -> bool per vertex; cuts: [(point, normal, dom_set or None)],
    the positive side of each plane is removed (only among faces whose dominant bone is in dom_set)."""
    o = src.copy()
    o.data = src.data.copy()
    o.name = o.data.name = name
    bpy.context.collection.objects.link(o)
    co_ = vco(o)
    dom = DOM_ALL[oids(o)]
    kv = keep_vert(co_, dom)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(kv[v.index] for v in f.verts)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    lay = bm.verts.layers.int.get("oid")
    for pt, nn, dset in cuts:
        bm.faces.ensure_lookup_table()
        faces = [f for f in bm.faces if dset is None or DOM_ALL[f.verts[0][lay]] in dset]
        if not faces:
            continue
        geom = list({x for f in faces for x in list(f.verts) + list(f.edges)}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=pt, plane_no=nn, clear_outer=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    # drop tiny islands left by the cuts
    bm.faces.ensure_lookup_table()
    seen, islands = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, isl = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        islands.append(isl)
    big = max(len(i) for i in islands)
    small = [f for i in islands if len(i) < 0.05 * big for f in i]
    if small:
        bmesh.ops.delete(bm, geom=small, context="FACES")
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.normal_update()
    bm.to_mesh(o.data)
    bm.free()
    # vertices made by the cuts carry interpolated (meaningless) ids: take the id of a connected original vertex
    s_co, s_id = vco(src), oids(src)
    pos_of = {int(i): s_co[k] for k, i in enumerate(s_id)}
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    lay = bm.verts.layers.int.get("oid")
    new_id = np.array([v[lay] for v in bm.verts], dtype=np.int64)
    ok = np.array([int(v[lay]) in pos_of and (Vector(pos_of[int(v[lay])]) - v.co).length < 1e-5 for v in bm.verts])
    for _ in range(6):
        changed = False
        for v in bm.verts:
            if ok[v.index]:
                continue
            nb = [e.other_vert(v) for e in v.link_edges if ok[e.other_vert(v).index]]
            if nb:
                best = min(nb, key=lambda u: (u.co - v.co).length)
                new_id[v.index] = new_id[best.index]
                ok[v.index] = True
                changed = True
        if not changed:
            break
    bm.free()
    o.data.attributes["oid"].data.foreach_set("value", new_id)
    co_ = vco(o)
    nr_ = vnr(o)
    if post is not None:
        post(o, co_, nr_)
    wrows = WT[oids(o)]            # the helper's own MakeHuman weights
    dom_now = wrows.argmax(1)
    off = offset(co_, nr_, dom_now)
    o.data.vertices.foreach_set("co", (co_ + nr_ * off[:, None]).ravel())
    o.data.update()
    COVER.append((co_ + nr_ * off[:, None], boundary_distance(o), np.isin(dom_now, list(ARMB))))
    select_only(o)
    sol = o.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = thick
    sol.offset = -1.0
    sol.use_rim = True
    bpy.ops.object.modifier_apply(modifier="Sol")
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    o.data.materials.clear()
    o.data.materials.append(mat(name + "_m", color, rough, spec=0.25))
    for pl in o.data.polygons:
        pl.use_smooth = True
    co2 = vco(o)
    if weight_fn is not None:
        w2 = weight_fn(co2)
    else:
        pre = co_ + nr_ * off[:, None]
        kd_ = KDTree(len(pre))
        for i, p_ in enumerate(pre):
            kd_.insert(p_, i)
        kd_.balance()
        w2 = np.array([wrows[kd_.find(Vector(p_))[1]] for p_ in co2])
    GARMENTS.append((o, w2))
    return o


GARMENTS = []
top_kind = G.get("top", "kaos")
sleeve = G.get("sleeve", "short")
legs = G.get("legs", "long")
HEM = G.get("top_hem", 0.515) * H
WAIST = G.get("pants_top", 0.585) * H
NB_PT = BONES["Neck"][0]
not_arm = set(range(len(BONE_NAMES))) - ARMB
torso_dom = not_arm - LEGB
sleeve_frac = 0.42 if sleeve == "short" else 0.955
TOP_CUTS = []
for sd in "LR":
    pt, nn = arm_point(sd, sleeve_frac)
    TOP_CUTS.append((pt, nn, ARMB))
TOP_CUTS.append((Vector((0, 0, HEM)), Vector((0, 0, -1)), not_arm))
if top_kind == "kaos":
    TOP_CUTS.append((NB_PT + Vector((0, 0, 0.004 * S)), Vector((0, -0.85, 1)).normalized(), None))
elif top_kind == "kemeja":
    TOP_CUTS.append((NB_PT + Vector((0, 0, 0.000)), Vector((0, -0.75, 1)).normalized(), None))
else:   # gamis: higher, rounder neckline (under the khimar)
    TOP_CUTS.append((NB_PT + Vector((0, 0, 0.010 * S)), Vector((0, -0.35, 1)).normalized(), None))


def top_keep(P, dom):
    return ~np.isin(dom, list(HANDB | FOOTB)) & ((P[:, 2] > HEM - 0.04) | np.isin(dom, list(ARMB)))


def top_offset(P, N, dom):
    loose = {"kaos": 0.007, "kemeja": 0.0085, "gamis": 0.010}[top_kind]
    arm = np.isin(dom, list(ARMB))
    belly = smoothstep(0.75 * H, 0.55 * H, P[:, 2])
    off = loose + 0.004 * belly
    off = np.where(arm, loose * 0.9 + 0.006 * smoothstep(0.75 * H, 0.45 * H, P[:, 2]), off)
    return off


NECK_LOOP = []


def capture_neck(o, co_, nr_):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bv = [v for v in bm.verts if v.is_boundary and v.co.z > NB_PT.z - 0.12 * S and abs(v.co.x) < 0.12 * S]
    if not bv:
        bm.free()
        return
    # walk the loop
    start = min(bv, key=lambda v: (v.co.y, abs(v.co.x)) if False else v.co.y + 10 * abs(v.co.x))
    loop, prev, cur = [start], None, start
    while True:
        nxt = [e.other_vert(cur) for e in cur.link_edges if e.is_boundary and e.other_vert(cur) is not prev]
        if not nxt or nxt[0] is start or len(loop) > 2000:
            break
        prev, cur = cur, nxt[0]
        loop.append(cur)
    NECK_LOOP.extend([(v.co.copy(), Vector(nr_[v.index])) for v in loop])
    bm.free()


top_obj = garment("Top", tights, top_keep, TOP_CUTS, top_offset, C["top"], 0.88,
                  post=capture_neck if top_kind == "kemeja" else None)

if G.get("blazer", False):
    B_HEM = G.get("blazer_hem", 0.475) * H
    BLAZER_CUTS = []
    for sd in "LR":
        pt, nn = arm_point(sd, 0.955)
        BLAZER_CUTS.append((pt, nn, ARMB))
    BLAZER_CUTS.append((Vector((0, 0, B_HEM)), Vector((0, 0, -1)), not_arm))
    BLAZER_CUTS.append((NB_PT + Vector((0, 0, 0.008 * S)), Vector((0, -0.55, 1)).normalized(), None))

    def blazer_keep(P, dom):
        is_arm = np.isin(dom, list(ARMB))
        base_keep = ~np.isin(dom, list(HANDB | FOOTB)) & ((P[:, 2] > B_HEM - 0.04) | is_arm)
        # Open-front tailored V-cutout showing the grey crew-neck tee underneath
        t_up = smoothstep(0.60 * H, 0.82 * H, P[:, 2])
        t_lo = smoothstep(0.60 * H, B_HEM, P[:, 2])
        open_w = (0.030 + 0.026 * t_up + 0.012 * t_lo) * H
        in_opening = (~is_arm) & (P[:, 1] < -0.025 * S) & (np.abs(P[:, 0]) < open_w)
        return base_keep & (~in_opening)

    def blazer_offset(P, N, dom):
        arm = np.isin(dom, list(ARMB))
        belly = smoothstep(0.75 * H, B_HEM, P[:, 2])
        off = 0.0165 + 0.0075 * belly
        off = np.where(arm, 0.0155 + 0.006 * smoothstep(0.75 * H, 0.45 * H, P[:, 2]), off)
        return off

    def smooth_blazer_edge(o, co_, nr_):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bv = [v for v in bm.verts if v.is_boundary and v.co.y < -0.02 * S]
        for _ in range(14):
            upd = {}
            for v in bv:
                nb_ = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
                if len(nb_) == 2:
                    upd[v] = v.co * 0.4 + (nb_[0].co + nb_[1].co) * 0.3
            for v, p_ in upd.items():
                v.co = p_
        bm.to_mesh(o.data)
        bm.free()
        co_[:] = vco(o)
        nr_[:] = vnr(o)

    blazer_obj = garment("Blazer", tights, blazer_keep, BLAZER_CUTS, blazer_offset,
                         C.get("blazer", "#2b3550"), 0.80, thick=0.004, post=smooth_blazer_edge)

if legs != "none":
    knee_frac = 0.47 if legs == "knee" else 0.955
    LEG_CUTS = [(Vector((0, 0, WAIST)), Vector((0, 0, 1)), None)]
    for sd in "LR":
        pt, nn = leg_point(sd, knee_frac)
        LEG_CUTS.append((pt, -nn if nn.z > 0 else nn, LEGB))

    def pants_keep(P, dom):
        return ~np.isin(dom, list(ARMB | FOOTB)) & (P[:, 2] < WAIST + 0.04)

    def pants_offset(P, N, dom):
        lower = smoothstep(0.40 * H, 0.10 * H, P[:, 2])
        return 0.0045 + (0.010 if legs == "long" else 0.006) * lower + 0.004 * smoothstep(0.42 * H, 0.30 * H, P[:, 2])

    pants_obj = garment("Pants", tights, pants_keep, LEG_CUTS, pants_offset, C["pants"], 0.9)
T("garments")

# gamis: a lathe hanging from the hips, never tighter than the dressed body (arms excluded)
HIDE_LEGS = False


def dressed_bvh(objs_w, arm_z=None):
    vs, fs = [], []
    for o, dm in objs_w:
        base = len(vs)
        P_ = vco(o)
        vs += [Vector(p_) for p_ in P_]
        for pl in o.data.polygons:
            if dm is not None and dm[pl.vertices[0]] in ARMB and (arm_z is None or P_[pl.vertices[0], 2] < arm_z):
                continue
            fs.append([base + i for i in pl.vertices])
    return BVHTree.FromPolygons(vs, fs)


if legs == "none":
    HIDE_LEGS = True
    bvh = dressed_bvh([(body, DOM_ALL[B_OID])] + [(g, w.argmax(1)) for g, w in GARMENTS])
    cy = float(NB_PT.y) * 0.5
    seg, n_r = 120, 46
    top_z, bot_z = 0.615 * H, 0.022 * H
    zs = [top_z + (bot_z - top_z) * (k / (n_r - 1)) for k in range(n_r)]
    R_ = {}
    for j in range(seg):
        a = 2 * math.pi * j / seg
        d = Vector((math.cos(a), math.sin(a), 0))
        prev = 0.0
        for k, z in enumerate(zs):
            hit = bvh.ray_cast(Vector((0, cy, z)) + d * 0.7, -d)
            r = (Vector((hit[0].x, hit[0].y - cy, 0)).length if hit[0] is not None else 0.0) + 0.007
            flare = 0.0 if k == 0 else (zs[k - 1] - z) * (0.11 + 0.05 * abs(math.sin(a)))
            r = max(r, prev + flare) if k else r
            R_[(k, j)] = r
            prev = r
    for k in range(n_r):
        row = [R_[(k, j)] for j in range(seg)]
        for _ in range(5):
            row = [(row[j - 1] + 2 * row[j] + row[(j + 1) % seg]) / 4 for j in range(seg)]
        for j in range(seg):
            R_[(k, j)] = row[j]

    def skirt_r(z, a):
        k = min(range(n_r), key=lambda i: abs(zs[i] - z))
        j = int(round(a / (2 * math.pi) * seg)) % seg
        depth = sstep(0.50 * H, 0.08 * H, z)
        fold = 1 + 0.040 * depth * math.sin(9 * a + 0.6 * math.sin(3 * a)) + 0.018 * depth * math.sin(17 * a + 1.3)
        r = R_[(k, j)] * fold
        return Vector((math.cos(a) * r, cy + math.sin(a) * r, z))

    def skirt_weights(P):
        w = np.zeros((len(P), len(BONE_NAMES)))
        t = smoothstep(0.55 * H, 0.15 * H, P[:, 2])
        side = np.clip(0.5 + P[:, 0] / (0.12 * H), 0, 1)
        w[:, BIDX["UpperLeg_L"]] = 0.48 * t * side
        w[:, BIDX["UpperLeg_R"]] = 0.48 * t * (1 - side)
        w[:, BIDX["Hips"]] = 1 - w[:, BIDX["UpperLeg_L"]] - w[:, BIDX["UpperLeg_R"]]
        return w

    SKIRT_LATHE = (zs, seg, skirt_r, skirt_weights)

# kemeja: stand collar with a fold-over, buttons down the front
EXTRA = []        # (object, weight rows)


def strip_mesh(name, rows, material, closed=False, thick=0.0016):
    n = len(rows[0])
    verts = [p for r in rows for p in r]
    faces = []
    for i in range(len(rows) - 1):
        for j in range(n - (0 if closed else 1)):
            j2 = (j + 1) % n
            faces.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(v) for v in verts], [], faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    select_only(o)
    if thick:
        sol = o.modifiers.new("Sol", "SOLIDIFY")
        sol.thickness = thick
        sol.offset = 0.0
        bpy.ops.object.modifier_apply(modifier="Sol")
    for pl in m.polygons:
        pl.use_smooth = True
    m.materials.append(material)
    return o


if top_kind == "kemeja" and NECK_LOOP:
    loop = NECK_LOOP
    # open at the front: start / end where the loop is nearest the front centre
    k0 = min(range(len(loop)), key=lambda i: loop[i][0].y + 8 * abs(loop[i][0].x))
    loop = loop[k0:] + loop[:k0]
    pts = [p for p, _ in loop]
    keep_i = [i for i, p in enumerate(pts) if not (p.y < NB_PT.y - 0.02 and abs(p.x) < 0.011 * S)]
    pts = [pts[i] for i in keep_i]
    # order the open strip so it runs from one front edge round the back to the other
    gaps = [((pts[(i + 1) % len(pts)] - pts[i]).length, i) for i in range(len(pts))]
    gmax = max(gaps)[1]
    pts = pts[gmax + 1:] + pts[:gmax + 1]
    # smooth the ring
    for _ in range(4):
        pts = [pts[0]] + [(pts[i - 1] + 2 * pts[i] + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
    off_top = 0.0085
    rows = []
    for up, out in ((0.0, off_top - 0.002), (0.020, off_top - 0.001), (0.031, off_top + 0.002),
                    (0.030, off_top + 0.008), (0.012, off_top + 0.016), (-0.004, off_top + 0.024)):
        r = []
        for i, p in enumerate(pts):
            d = Vector((p.x, p.y - NB_PT.y, 0)).normalized()
            fr = max(0.0, -d.y)
            # the collar points come down at the front
            tip = (1 - min(i, len(pts) - 1 - i) / 4.0) if min(i, len(pts) - 1 - i) < 4 else 0.0
            r.append(p + Vector((0, 0, up * S * (1 - 0.35 * fr) - 0.012 * tip * (up < 0.01)))
                     + d * (out * S + 0.006 * tip))
        rows.append(r)
    col = strip_mesh("Collar", rows, top_obj.data.materials[0], thick=0.0015)
    EXTRA.append((col, nearest_weights(vco(col))))

    bvh_top = BVHTree.FromObject(top_obj, bpy.context.evaluated_depsgraph_get())
    btn_m = mat("Button", C.get("button", "#e9e4d8"), 0.35)
    bverts, bfaces = [], []
    z = NB_PT.z - 0.055 * S
    while z > HEM + 0.035:
        hit = bvh_top.ray_cast(Vector((0.0, -0.5, z)), Vector((0, 1, 0)))
        if hit[0] is not None:
            c, nrm = hit[0], hit[1]
            t1 = nrm.cross(Vector((0, 0, 1))).normalized()
            t2 = nrm.cross(t1).normalized()
            base = len(bverts)
            seg = 10
            for ring, (rr, hh) in enumerate(((0.0052, 0.0004), (0.0052, 0.0022), (0.0040, 0.0028))):
                for j in range(seg):
                    a = 2 * math.pi * j / seg
                    bverts.append(c + nrm * hh + (t1 * math.cos(a) + t2 * math.sin(a)) * rr)
            for ring in range(2):
                for j in range(seg):
                    j2 = (j + 1) % seg
                    bfaces.append((base + ring * seg + j, base + ring * seg + j2, base + (ring + 1) * seg + j2, base + (ring + 1) * seg + j))
            bfaces.append(tuple(base + 2 * seg + j for j in range(seg)))
        z -= 0.085 * H / 1.68
    bm_ = bpy.data.meshes.new("Buttons")
    bm_.from_pydata([tuple(v) for v in bverts], [], bfaces)
    bo = bpy.data.objects.new("Buttons", bm_)
    bpy.context.collection.objects.link(bo)
    bm_.materials.append(btn_m)
    EXTRA.append((bo, nearest_weights(vco(bo))))
T("skirt, collar")

# ---------------------------------------------------------------------------
# 12. hide the body under the clothes
# ---------------------------------------------------------------------------
if COVER:
    cp = np.concatenate([c for c, _, _ in COVER])
    cd = np.concatenate([d for _, d, _ in COVER])
    ca = np.concatenate([a for _, _, a in COVER])
    b_arm = np.isin(DOM_ALL[B_OID], list(ARMB))
    kd = KDTree(len(cp))
    for i, p_ in enumerate(cp):
        kd.insert(p_, i)
    kd.balance()
    hidden = np.zeros(NB, dtype=bool)
    for i, p_ in enumerate(B_CO):
        _, j, dist = kd.find(p_)
        hidden[i] = dist < 0.045 and cd[j] > 0.035 and ca[j] == b_arm[i]
    if HIDE_LEGS:
        dm = DOM_ALL[B_OID]
        hidden |= np.isin(dm, list(LEGB - FOOTB)) & (B_CO[:, 2] > 0.11 * H) & (B_CO[:, 2] < 0.50 * H)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if f.material_index == 0 and all(hidden[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    print("hidden body faces", len(kill), "shape keys", len(body.data.shape_keys.key_blocks))
T("hide body")

# ---------------------------------------------------------------------------
# 13. hijab: hood grown from the head, khimar draped over the shoulders
# ---------------------------------------------------------------------------
CHIN_Z = LIPS.z - 0.040 * S
FACE_OVAL_Z = EYE_Z - 0.030 * S


def head_shell(name, thick, maskv, material, keep=0.06, tuck=0.0006, sel=None):
    """copy of the body surface offset by thick * mask; faces with mask < keep everywhere are dropped."""
    m = body.data.copy()
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    o.shape_key_clear()
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    for md in list(o.modifiers):
        o.modifiers.remove(md)
    o.parent = None
    co_ = vco(o)
    nr_ = vnr(o)
    oo = oids(o)
    mk = maskv(co_, oo)
    o.data.vertices.foreach_set("co", (co_ + nr_ * (thick * mk - tuck * (1 - mk))[:, None]).ravel())
    bm = bmesh.new()
    bm.from_mesh(m)
    kill = [f for f in bm.faces if f.material_index != 0 or max(mk[v.index] for v in f.verts) < keep]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(m)
    bm.free()
    m.materials.clear()
    m.materials.append(material)
    for pl in m.polygons:
        pl.use_smooth = True
    return o


def smooth_boundary(o, it=12):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bv = [v for v in bm.verts if v.is_boundary]
    for _ in range(it):
        new = {}
        for v in bv:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2:
                new[v] = (v.co * 2 + nb[0].co + nb[1].co) / 4
        for v, c in new.items():
            v.co = c
    bm.to_mesh(o.data)
    bm.free()


def lathe(name, zs, seg, radius_fn, material, thick=0.003):
    verts, faces = [], []
    for z in zs:
        verts.extend(radius_fn(z, 2 * math.pi * j / seg) for j in range(seg))
    for i in range(len(zs) - 1):
        for j in range(seg):
            a0, a1 = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a0, a1, a1 + seg, a0 + seg))
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(v) for v in verts], [], faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    select_only(o)
    sol = o.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = thick
    sol.offset = -1.0
    bpy.ops.object.modifier_apply(modifier="Sol")
    for pl in m.polygons:
        pl.use_smooth = True
    m.materials.append(material)
    return o


if legs == "none":
    zs_, seg_, fn_, wf_ = SKIRT_LATHE
    skirt_obj = lathe("Skirt", zs_, seg_, fn_, top_obj.data.materials[0], thick=0.0025)
    GARMENTS.append((skirt_obj, wf_(vco(skirt_obj))))

if SPEC.get("hijab"):
    hij_m = mat("Hijab", C["hijab"], 0.92, spec=0.2)
    NECKV = in_grp("neck_01")

    def hood_mask(P, oo):
        fy = np.clip(-(P[:, 1] - HCY) / RY, 0, 1)
        ox = P[:, 0] / (0.061 * S)
        oz = (P[:, 2] - FACE_OVAL_Z) / (0.079 * S)
        e = ox * ox + oz * oz
        inside = smoothstep(0.25, 0.60, fy) * (1 - smoothstep(0.82, 1.02, e))
        hv = np.isin(oo, np.array(sorted(MEMBER["head"] | MEMBER.get("neck_01", set()) | MEMBER.get("ears", set()))))
        low = smoothstep(NB_PT.z - 0.02, NB_PT.z + 0.01, P[:, 2])
        return np.clip((1 - inside) * hv * low, 0, 1)

    hood = head_shell("Hood", 0.011 * S, hood_mask, hij_m, keep=0.30, tuck=0.002)
    smooth_boundary(hood, 16)
    hco = vco(hood)
    # fabric does not follow the ears: push out around them
    hoid = oids(hood)
    EARS_S = vsmooth(EAR, 6)
    ear_h = EARS_S[np.searchsorted(B_OID, hoid)] if np.all(np.diff(B_OID) > 0) else np.zeros(len(hoid))
    he = mesh_edges(hood)
    wgt = np.clip(ear_h * 4, 0, 1)
    for _ in range(40):
        acc = np.zeros_like(hco)
        cnt = np.zeros(len(hco))
        np.add.at(acc, he[:, 0], hco[he[:, 1]])
        np.add.at(acc, he[:, 1], hco[he[:, 0]])
        np.add.at(cnt, he[:, 0], 1)
        np.add.at(cnt, he[:, 1], 1)
        avg = acc / np.maximum(cnt, 1)[:, None]
        hco = hco + (avg - hco) * (0.6 * wgt)[:, None]
    side = np.sign(hco[:, 0])
    hco[:, 0] += side * 0.006 * S * wgt
    back = smoothstep(HCY, HCY + RY, hco[:, 1]) * smoothstep(EYE_Z - 0.06 * S, EYE_Z + 0.02 * S, hco[:, 2])
    hco[:, 1] += 0.010 * S * back
    hood.data.vertices.foreach_set("co", hco.ravel())
    hood.data.update()
    select_only(hood)
    sol = hood.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = 0.0025
    sol.offset = -1.0
    bpy.ops.object.modifier_apply(modifier="Sol")
    EXTRA.append((hood, np.tile(np.eye(len(BONE_NAMES))[BIDX["Head"]], (len(hood.data.vertices), 1))))

    # khimar: lathe around the vertical axis following the dressed silhouette (arms excluded)
    bvh = dressed_bvh([(body, DOM_ALL[oids(body)])] + [(g, w.argmax(1)) for g, w in GARMENTS] + [(hood, None)],
                      arm_z=NB_PT.z - 0.075 * S)
    cy = float(NB_PT.y)
    seg, n_r = 128, 40
    top_z = CHIN_Z + 0.006 * H
    bot_front, bot_back = G.get("khimar_front", 0.600) * H, G.get("khimar_back", 0.575) * H
    zs = [top_z + (0.545 * H - top_z) * (k / (n_r - 1)) for k in range(n_r)]

    def radial_extent(z, a):
        d = Vector((math.cos(a), math.sin(a), 0))
        far = Vector((0, cy, z)) + d * 0.7
        hit = bvh.ray_cast(far, -d)
        return 0.0 if hit[0] is None else Vector((hit[0].x, hit[0].y - cy, 0)).length

    RK = {}
    for j in range(seg):
        a = 2 * math.pi * j / seg
        pts = []
        for k, z in enumerate(zs):
            r = radial_extent(z, a) + 0.010 + 0.012 * math.cos(a) ** 2
            if k == 0:
                r = max(r, 0.040 * H)
            pts.append((top_z - z, r))
        hull = []
        for q in pts:
            while len(hull) >= 2:
                (d1, r1), (d2, r2) = hull[-2], hull[-1]
                if (d2 - d1) * (q[1] - r1) - (r2 - r1) * (q[0] - d1) >= 0:
                    hull.pop()
                else:
                    break
            hull.append(q)
        kmax = max(range(n_r), key=lambda i: pts[i][1])
        dmax, rmax = pts[kmax]
        for k, (d, r) in enumerate(pts):
            if k <= kmax:
                rh = r
                for (d1, r1), (d2, r2) in zip(hull, hull[1:]):
                    if d1 <= d <= d2:
                        rh = r1 + (r2 - r1) * (d - d1) / max(d2 - d1, 1e-9)
                        break
                RK[(k, j)] = max(rh, r)
            else:
                RK[(k, j)] = max(r, rmax + 0.07 * (d - dmax))
    for k in range(n_r):
        row = [RK[(k, j)] for j in range(seg)]
        for _ in range(6):
            row = [(row[j - 1] + 2 * row[j] + row[(j + 1) % seg]) / 4 for j in range(seg)]
        for j in range(seg):
            RK[(k, j)] = row[j]

    def khimar_hem(a):
        f = -math.sin(a)
        return (bot_front * (1 + f) / 2 + bot_back * (1 - f) / 2) + 0.030 * H * math.cos(a) ** 2

    def khimar_r(z, a):
        k = min(range(n_r), key=lambda i: abs(zs[i] - z))
        j = int(round(a / (2 * math.pi) * seg)) % seg
        r = RK[(k, j)]
        hz = khimar_hem(a)
        zz = max(z, hz)
        depth = sstep(0.80 * H, 0.66 * H, zz)
        r *= 1 + 0.022 * depth * math.sin(11 * a + 0.4)
        return Vector((math.cos(a) * r, cy + math.sin(a) * r, zz))

    cape = lathe("Khimar", zs, seg, khimar_r, hij_m)

    def cape_weights(P):
        w = np.zeros((len(P), len(BONE_NAMES)))
        ax = np.abs(P[:, 0]) / H
        sw = smoothstep(0.070, 0.140, ax) * 0.85 * (smoothstep(0.83 * H, 0.75 * H, P[:, 2]) * 0.5 + 0.5)
        neck = smoothstep(top_z - 0.03, top_z + 0.005, P[:, 2]) * 0.6
        w[:, BIDX["Neck"]] = neck * (1 - sw)
        w[:, BIDX["Chest"]] = (1 - sw) * (1 - neck)
        left = P[:, 0] > 0
        w[left, BIDX["UpperArm_L"]] = sw[left]
        w[~left, BIDX["UpperArm_R"]] = sw[~left]
        return w

    EXTRA.append((cape, cape_weights(vco(cape))))
    T("hijab")

# ---------------------------------------------------------------------------
# 14. peci
# ---------------------------------------------------------------------------
if SPEC.get("peci"):
    bvh_h = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    pz0 = EYE_Z + 0.046 * S
    ptop = HEAD_TOP + 0.010 * S
    seg = 72
    oc = Vector((0, HCY + 0.004, pz0))
    base_r = []
    for j in range(seg):
        a = 2 * math.pi * j / seg
        d = Vector((math.cos(a), math.sin(a), 0))
        rmax = 0.0
        for zz in np.linspace(pz0 - 0.004, ptop - 0.02, 8):
            o_ = Vector((0, HCY + 0.004, zz))
            hit = bvh_h.ray_cast(o_ + d * 0.4, -d)
            if hit[0] is not None:
                rmax = max(rmax, (Vector((hit[0].x, hit[0].y, 0)) - Vector((o_.x, o_.y, 0))).length)
        base_r.append(rmax + 0.004 * S)
    # smooth into an oval
    for _ in range(6):
        base_r = [(base_r[j - 1] + 2 * base_r[j] + base_r[(j + 1) % seg]) / 4 for j in range(seg)]
    h_ = ptop - pz0
    prof = [(0.0, 1.0), (0.5, 0.995), (0.88, 0.985), (0.97, 0.955), (1.0, 0.86), (1.004, 0.5), (1.006, 0.0)]
    rows = []
    for t, rf in prof:
        rows.append([Vector((math.cos(2 * math.pi * j / seg) * base_r[j] * rf,
                             HCY + 0.004 + math.sin(2 * math.pi * j / seg) * base_r[j] * rf,
                             pz0 + t * h_ - 0.012 * S * math.sin(2 * math.pi * j / seg) * (1 - 0.2 * t)))
                     for j in range(seg)])
    peci = strip_mesh("Peci", rows, mat("Peci", C.get("peci", "#121212"), 0.95, spec=0.15), closed=True, thick=0.002)
    EXTRA.append((peci, np.tile(np.eye(len(BONE_NAMES))[BIDX["Head"]], (len(peci.data.vertices), 1))))

# ---------------------------------------------------------------------------
# 14b. imamah (layered folded Abbasid cloth turban)
# ---------------------------------------------------------------------------
if SPEC.get("imamah"):
    im_cfg = SPEC["imamah"] if isinstance(SPEC["imamah"], dict) else {}
    bulk = float(im_cfg.get("bulk", 1.0))
    bvh_h = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    iz0 = EYE_Z + 0.032 * S
    itop = HEAD_TOP + 0.048 * S * bulk
    seg = 72
    base_r = []
    for j in range(seg):
        a = 2 * math.pi * j / seg
        d = Vector((math.cos(a), math.sin(a), 0))
        rmax = 0.0
        for zz in np.linspace(iz0 - 0.005, HEAD_TOP - 0.015, 8):
            o_ = Vector((0, HCY + 0.004, zz))
            hit = bvh_h.ray_cast(o_ + d * 0.4, -d)
            if hit[0] is not None:
                rmax = max(rmax, (Vector((hit[0].x, hit[0].y, 0)) - Vector((o_.x, o_.y, 0))).length)
        base_r.append(rmax + 0.010 * S)
    for _ in range(8):
        base_r = [(base_r[j - 1] + 2 * base_r[j] + base_r[(j + 1) % seg]) / 4 for j in range(seg)]
    h_ = itop - iz0
    # Rounded, multi-fold cloth wrap profile (bulges softly around the brow & crown like real wrapped linen)
    prof = [
        (0.00, 1.00), (0.14, 1.15 * bulk), (0.30, 1.24 * bulk), (0.48, 1.27 * bulk),
        (0.66, 1.22 * bulk), (0.82, 1.08 * bulk), (0.93, 0.82), (0.985, 0.45), (1.00, 0.0)
    ]
    rows = []
    for ti, (t, rf) in enumerate(prof):
        row = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            # Diagonal cloth wrap ridges around the turban bands
            fold = 1.0 + (0.032 * math.sin(a * 3.0 + t * 9.5) + 0.016 * math.cos(a * 5.0 - t * 6.0)) * (1.0 - abs(2 * t - 1))
            r_ = base_r[j] * rf * fold
            # Gentle classical tilt down toward the back of the head (+Y in Blender)
            z_ = iz0 + t * h_ - 0.022 * S * math.sin(a) * (1.0 - 0.55 * t)
            row.append(Vector((math.cos(a) * r_, HCY + 0.006 + math.sin(a) * r_, z_)))
        rows.append(row)
    im_mat = mat("Imamah", C.get("imamah", "#f1ead8"), 0.88, spec=0.12)
    imamah = strip_mesh("Imamah", rows, im_mat, closed=True, thick=0.002)
    EXTRA.append((imamah, np.tile(np.eye(len(BONE_NAMES))[BIDX["Head"]], (len(imamah.data.vertices), 1))))

# ---------------------------------------------------------------------------
# 14c. beard (sculpted full scholar jaw & chin beard conformed to lower face)
# ---------------------------------------------------------------------------
if SPEC.get("beard"):
    bd_cfg = SPEC["beard"] if isinstance(SPEC["beard"], dict) else {}
    bd_len = float(bd_cfg.get("len", 0.7))
    bd_full = float(bd_cfg.get("full", 0.85))
    bvh_h = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    # Sample front-hemisphere angles from right cheek (-0.95 rad) across chin (-pi/2) to left cheek (-pi + 0.95 rad)
    # In MakeHuman Blender space, face looks toward -Y (angle = -pi/2)
    n_ang = 32
    n_rows = 10
    z_top = EYE_Z - 0.038 * S   # cheek/sideburn top
    z_chin = EYE_Z - 0.118 * S  # bottom of anatomical chin
    z_bot = z_chin - (0.038 + 0.045 * bd_len) * S
    b_rows = []
    for ri in range(n_rows):
        tv = ri / (n_rows - 1)  # 0 at top of cheeks -> 1 at bottom tip of beard
        # Narrow angular span gently near bottom tip of beard
        half_span = (1.18 - 0.52 * (tv ** 1.4))
        row = []
        for ji in range(n_ang):
            u = ji / (n_ang - 1) * 2.0 - 1.0  # -1..1
            ang = -math.pi * 0.5 + u * half_span
            d = Vector((math.cos(ang), math.sin(ang), 0))
            # Cheek line curves lower in the center (under mouth/lip) and rises toward sideburns
            center_dip = (1.0 - u * u) * 0.030 * S * (1.0 - tv)
            zz = z_top * (1.0 - tv) + z_bot * tv - center_dip
            # Raycast against lower face/chin to hug jaw cleanly, then puff outward for beard volume
            ref_z = max(z_chin + 0.008 * S, min(z_top, zz))
            o_ = Vector((0, HCY + 0.008, ref_z))
            hit = bvh_h.ray_cast(o_ + d * 0.35, -d)
            r_surf = (Vector((hit[0].x, hit[0].y, 0)) - Vector((o_.x, o_.y, 0))).length if hit[0] is not None else 0.072 * S
            # Taper thickness at edges & bottom tip, fuller over chin
            taper_u = math.cos(u * math.pi * 0.48)
            puff = (0.005 + 0.016 * bd_full * math.sin(tv * math.pi * 0.82) * taper_u) * S
            # Pull bottom tip slightly inward under the chin
            inward = (tv ** 2.2) * 0.018 * S
            r_out = max(0.025 * S, r_surf + puff - inward)
            row.append(Vector((math.cos(ang) * r_out, HCY + 0.008 + math.sin(ang) * r_out, zz)))
        b_rows.append(row)
    bd_mat = mat("Beard", C.get("beard", C.get("hair", "#261c15")), 0.92, spec=0.10)
    beard_obj = strip_mesh("Beard", b_rows, bd_mat, closed=False, thick=0.008 * S)
    EXTRA.append((beard_obj, np.tile(np.eye(len(BONE_NAMES))[BIDX["Head"]], (len(beard_obj.data.vertices), 1))))

# ---------------------------------------------------------------------------
# 15. sandals: sole under each foot + a strap over the instep
# ---------------------------------------------------------------------------
if SPEC.get("sandals", True):
    sole_m = mat("Sole", C.get("shoes", "#2a2420"), 0.8)
    strap_m = mat("Strap", C.get("strap", "#2f5d8c"), 0.7)
    for sd, sx in (("L", 1), ("R", -1)):
        fb = BIDX[f"Foot_{sd}"]
        sel = (WT[B_OID].argmax(1) == fb) | ((WT[B_OID][:, fb] > 0.3) & (B_CO[:, 2] < 0.06))
        fp = B_CO[sel & (B_CO[:, 2] < SOLE + 0.03)]
        xy = fp[:, :2]
        # 2D convex hull (monotone chain)
        pts = sorted(set(map(tuple, np.round(xy, 4))))

        def cross(o_, a_, b_):
            return (a_[0] - o_[0]) * (b_[1] - o_[1]) - (a_[1] - o_[1]) * (b_[0] - o_[0])
        lo, up = [], []
        for p_ in pts:
            while len(lo) >= 2 and cross(lo[-2], lo[-1], p_) <= 0:
                lo.pop()
            lo.append(p_)
        for p_ in reversed(pts):
            while len(up) >= 2 and cross(up[-2], up[-1], p_) <= 0:
                up.pop()
            up.append(p_)
        hull = np.array(lo[:-1] + up[:-1])
        c2 = hull.mean(0)
        # resample the outline evenly and push it out a little
        ang = np.arctan2(hull[:, 1] - c2[1], hull[:, 0] - c2[0])
        order = np.argsort(ang)
        hull = hull[order]
        n_ = 48
        out = []
        for j in range(n_):
            a = -math.pi + 2 * math.pi * j / n_
            d = np.array([math.cos(a), math.sin(a)])
            proj = (hull - c2) @ d
            perp = np.abs((hull - c2) @ np.array([-d[1], d[0]]))
            cand = np.where(perp < 0.012, proj, -1)
            r = max(cand.max(), 0.02)
            out.append(c2 + d * (r + 0.006))
        rows = [[Vector((p_[0], p_[1], z)) for p_ in out] for z in (0.0, 0.002, SOLE - 0.002, SOLE)]
        rows[0] = [Vector((c2[0] + (p_[0] - c2[0]) * 0.97, c2[1] + (p_[1] - c2[1]) * 0.97, 0.0)) for p_ in out]
        sole = strip_mesh(f"Sole_{sd}", rows, sole_m, closed=True, thick=0)
        bm = bmesh.new()
        bm.from_mesh(sole.data)
        bm.edges.ensure_lookup_table()
        bnd = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=bnd, sides=0)
        bm.to_mesh(sole.data)
        bm.free()
        # strap: a band of the foot surface across the instep
        ymin, ymax = fp[:, 1].min(), fp[:, 1].max()
        yc = ymin + 0.30 * (ymax - ymin)

        def strap_mask(P, oo, fb=fb, yc=yc):
            w = WT[oo][:, fb] > 0.5
            if SPEC.get("closed_shoes"):   # office shoes: the whole foot up to the ankle
                return (w & (P[:, 2] < 0.078 * H / 1.7) & (P[:, 2] > SOLE - 0.004)).astype(np.float64)
            return (w & (np.abs(P[:, 1] - yc) < 0.016 * H / 1.6) & (P[:, 2] > SOLE + 0.003)).astype(np.float64)

        strap = head_shell(f"Strap_{sd}", 0.0045 if SPEC.get("closed_shoes") else 0.0035, strap_mask, strap_m, keep=0.99, tuck=0.0)
        select_only(strap)
        sol = strap.modifiers.new("Sol", "SOLIDIFY")
        sol.thickness = 0.002
        sol.offset = -1.0
        bpy.ops.object.modifier_apply(modifier="Sol")
        for o in (sole, strap):
            EXTRA.append((o, np.tile(np.eye(len(BONE_NAMES))[fb], (len(o.data.vertices), 1))))
    T("sandals")

# anime face shading: blend face normals towards an ellipsoid around the head (flat, clean cel shading)
if TOON:
    bo = bpy.data.objects["Body"]
    co_b = vco(bo)
    nr_b = vnr(bo)
    ctr = np.array([0.0, HEAD_C.y + 0.012 * S, EYE_Z - 0.012 * S])
    rad = np.array([1.0, 0.82, 1.18])
    d = (co_b - ctr) / rad
    sph = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    sph = sph / rad
    sph /= np.maximum(np.linalg.norm(sph, axis=1, keepdims=True), 1e-6)
    zup = smoothstep(LIPS.z - 0.075 * S, LIPS.z - 0.035 * S, co_b[:, 2])
    near = smoothstep(0.16 * S, 0.11 * S, np.linalg.norm(co_b - ctr, axis=1))
    w = (zup * near * 0.85)[:, None]
    nn = nr_b * (1 - w) + sph * w
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6)
    for pl in bo.data.polygons:
        pl.use_smooth = True
    bo.data.normals_split_custom_set_from_vertices([tuple(v) for v in nn])
    T("toon face normals")

# ---------------------------------------------------------------------------
# 16. bind everything, clips, export
# ---------------------------------------------------------------------------
for o, w in GARMENTS + EXTRA:
    bind(o, w)
for o in (tights, skirt_src):
    bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects:
    if o.type == "MESH" and "oid" in o.data.attributes:
        o.data.attributes.remove(o.data.attributes["oid"])
clips.build_clips(rig, H, BONES["Hips"][0].z, BONES["LowerLeg_L"][0].z, stride=0.62 if legs == "none" else 1.0)
for pb in rig.pose.bones:
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)
stage_preview("s4")
if PREVIEW:
    import preview as pv
    act = bpy.data.actions.get(SPEC.get("preview_clip", "give"))
    rig.animation_data.action = act
    bpy.context.scene.frame_set(int(act.frame_range[1]))
    pv.cam_shot(f"{PREVIEW}_s4_pose.png", (0, 0, H * 0.55), 35, 3.4 * H / 1.6)
    pv.cam_shot(f"{PREVIEW}_s4_posec.png", (0, 0, H * 0.74), 30, 1.5 * H / 1.6, res=(500, 500))
    walk = bpy.data.actions.get("walk")
    rig.animation_data.action = walk
    bpy.context.scene.frame_set(9)
    pv.cam_shot(f"{PREVIEW}_s4_walk.png", (0, 0, H * 0.55), 70, 3.4 * H / 1.6)
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    bpy.context.scene.frame_set(1)
for o in list(bpy.context.scene.objects):
    if o.type in ("LIGHT", "CAMERA") or (o.type == "MESH" and o.parent is None and o.name != "Rig"):
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=True, export_animations=True,
    export_animation_mode="ACTIONS", export_skins=True, export_morph=True, export_yup=True,
    export_image_format="JPEG", export_jpeg_quality=88, export_attributes=False, export_morph_normal=False,
)
T("EXPORTED " + OUT)
sys.stdout.flush()
os._exit(0)
