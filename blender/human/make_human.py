"""
Semi-realistic character generator (Blender is used ONLY for people; worlds are Three.js).

  blender -b --factory-startup -P blender/human/make_human.py -- <spec.json> <out.glb> [preview_prefix]

Pipeline
  1. anatomy landmarks for the hanging (rest) pose; the arm chain is rotated out into an A-pose
  2. body = skin-modifier graph (torso, limbs, hands with fingers, feet) + subdivision + anatomy brushes
  3. clothing boundaries are cut with planes (clean hems), garment shells are offset copies of the
     body faces, solidified; hidden body faces are removed
  4. weights from a soft nearest-bone rule (unambiguous in the A-pose), then every skinned mesh is
     posed down into the rest pose with the same linear-blend transform the armature will use
  5. drapes (skirt, khimar) are built in the rest pose by ray casting the dressed body
  6. sculpted head (head.py) with hair / peci / hijab shells grown from the head surface
  7. armature (same names and roll conventions as before) + clips (clips.py) -> GLB

Blender space: Z up, character faces -Y, feet on Z=0. Bone rolls: +X rotation = forward swing,
knee flexion -X, arm abduction +Z on the left / -Z on the right, twist = Y.
"""
import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_point_line

sys.path.insert(0, os.path.dirname(__file__))
import head as headmod      # noqa: E402
import materials            # noqa: E402
import clips                # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:]
SPEC = json.load(open(argv[0]))
headmod.BROW.clear()
headmod.BROW.update(SPEC.get("brow", {}))
OUT = argv[1]
PREVIEW = argv[2] if len(argv) > 2 else None

bpy.ops.wm.read_factory_settings(use_empty=True)

H = SPEC["height"]
W = SPEC.get("build", 1.0)
KID = SPEC.get("kid", 0.0)
FEM = SPEC.get("female", 0.0)
C = SPEC["colors"]
u = H / 1.68          # metres per "reference adult" unit for absolute sizes


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


MATS = materials.palette({"skin": C["skin"], "hair": C.get("hair", "#16110d"), "iris": C.get("iris", "#3b2214")})
mat = materials.mat

# ---------------------------------------------------------------------------
# 1. Head first (its size fixes the neck and the shoulders)
# ---------------------------------------------------------------------------
EYE_S = SPEC.get("eye_scale", 1.0)
hs = headmod.HeadSpec(SPEC.get("head_scale", 1.0), kid=KID, female=FEM,
                      nose=SPEC.get("nose", 1.0), jaw=SPEC.get("jaw", 1.0), lips=SPEC.get("lips", 1.0), eye=EYE_S)
HEAD = headmod.build_head(hs, Vector((0, 0, 0)), MATS)
S = hs.S
hv = HEAD["head"].data.vertices
crown = max(v.co.z for v in hv)
chin = min(v.co.z for v in hv if v.co.y < -0.05 * S)
HC = Vector((0, 0.004 * H, H - crown - SPEC.get("neck_shorten", 0.0) * H))           # head centre in world space
for o in HEAD["parts"]:
    o.location = o.location + HC
CHIN_Z = HC.z + chin

# ---------------------------------------------------------------------------
# 2. Landmarks, rest (hanging) pose
# ---------------------------------------------------------------------------
SHX = (0.097 - 0.006 * FEM - 0.004 * KID) * H * (0.5 + 0.5 * W)
P = {
    "pelvis": Vector((0, 0.002 * H, 0.532 * H)),
    "belly": Vector((0, -0.002 * H, 0.578 * H)),
    "waist": Vector((0, 0.002 * H, 0.622 * H)),
    "ribs": Vector((0, 0.000, 0.680 * H)),
    "chest": Vector((0, -0.002 * H, 0.732 * H)),
    "upchest": Vector((0, 0.006 * H, 0.790 * H)),
    "neckbase": Vector((0, 0.012 * H, 0.832 * H)),
    "neck": Vector((0, HC.y + 0.020 * S + SPEC.get("neck_back", 0.0) * H, CHIN_Z - 0.004 * H)),
    "headbase": HC + Vector((0, 0.014 * S, -0.050 * S)),
}
SHZ = 0.812 * H
for s, sx in (("L", 1), ("R", -1)):
    P[f"clav_{s}"] = Vector((sx * 0.050 * H, 0.010 * H, 0.818 * H))
    SHOUT = SPEC.get("shoulder_out", 0.0) * H   # push the arm chain outward: a shallower armpit (0 = unchanged)
    P[f"shoulder_{s}"] = Vector((sx * (SHX + SHOUT), 0.008 * H, SHZ))
    P[f"arm_{s}"] = Vector((sx * (SHX + SHOUT + 0.008 * H), 0.010 * H, 0.722 * H))
    P[f"elbow_{s}"] = Vector((sx * (SHX + SHOUT + 0.014 * H), 0.014 * H, 0.630 * H))
    P[f"fore_{s}"] = Vector((sx * (SHX + SHOUT + 0.018 * H), 0.008 * H, 0.585 * H))
    P[f"wrist_{s}"] = Vector((sx * (SHX + SHOUT + 0.022 * H), -0.002 * H, 0.487 * H))
    P[f"hip_{s}"] = Vector((sx * 0.052 * H * W, 0.004 * H, 0.505 * H))
    P[f"thigh_{s}"] = Vector((sx * 0.052 * H * W, 0.000, 0.400 * H))
    P[f"knee_{s}"] = Vector((sx * 0.050 * H * W, -0.004 * H, 0.285 * H))
    P[f"calf_{s}"] = Vector((sx * 0.050 * H * W, 0.006 * H, 0.215 * H))
    P[f"ankle_{s}"] = Vector((sx * 0.050 * H * W, 0.010 * H, 0.046 * H))
    P[f"heel_{s}"] = Vector((sx * 0.050 * H * W, 0.030 * H, 0.020 * H))
    P[f"ball_{s}"] = Vector((sx * 0.054 * H * W, -0.058 * H, 0.014 * H))
    P[f"toe_{s}"] = Vector((sx * 0.056 * H * W, -0.086 * H, 0.012 * H))
    # hand: palm faces the thigh (-x for the left hand), fingers down, relaxed curl
    w = P[f"wrist_{s}"]
    P[f"palm_{s}"] = w + Vector((-sx * 0.002 * H, -0.002 * H, -0.030 * H))
    fingers = {  # y offset, knuckle drop, segment lengths
        "i": (-0.0175, 0.057, (0.024, 0.014, 0.011)),
        "m": (-0.0055, 0.059, (0.026, 0.016, 0.012)),
        "r": (0.0060, 0.057, (0.024, 0.015, 0.011)),
        "p": (0.0165, 0.052, (0.019, 0.011, 0.010)),
    }
    curl = (0.22, 0.42, 0.30)
    for fn, (fy, drop, segs) in fingers.items():
        k = w + Vector((-sx * 0.003 * H, fy * H, -drop * H))
        P[f"{fn}0_{s}"] = k
        ang, cur = 0.0, k
        spread = fy * 2.2
        for j, L_ in enumerate(segs):
            ang += curl[j]
            d = Vector((-sx * math.sin(ang), spread * 0.5, -math.cos(ang))).normalized()
            cur = cur + d * L_ * H
            P[f"{fn}{j + 1}_{s}"] = cur
    t0 = w + Vector((-sx * 0.006 * H, -0.014 * H, -0.014 * H))
    P[f"t0_{s}"] = t0
    td = Vector((-sx * 0.35, -0.55, -0.76)).normalized()
    cur = t0
    for j, L_ in enumerate((0.020, 0.016, 0.013)):
        td = (td + Vector((-sx * 0.12, 0.05, 0.0))).normalized()
        cur = cur + td * L_ * H
        P[f"t{j + 1}_{s}"] = cur
    # slimmer anime hands: shrink the whole hand about the wrist
    HSC = SPEC.get("hand_scale", 0.86)
    for _k in ["palm"] + [f"{a}{b}" for a in "imrpt" for b in range(4)]:
        P[f"{_k}_{s}"] = w + (P[f"{_k}_{s}"] - w) * HSC

# anime proportions (leg_len > 1): longer legs and a shorter torso; the neck and head stay where they are
LEG = SPEC.get("leg_len", 1.0)
if abs(LEG - 1.0) > 1e-6:
    HIP0, NECK0 = 0.505 * H, 0.832 * H
    HIP1 = HIP0 * LEG
    TS = (NECK0 - HIP1) / (NECK0 - HIP0)
    LEG_KEYS = ("hip", "thigh", "knee", "calf", "ankle", "heel", "ball", "toe")
    for _k, _v in list(P.items()):
        if _v.z >= NECK0:
            continue
        if _k.split("_")[0] in LEG_KEYS:
            P[_k] = Vector((_v.x, _v.y, _v.z * LEG))
        else:
            P[_k] = Vector((_v.x, _v.y, HIP1 + (_v.z - HIP0) * TS))
    SHZ = HIP1 + (SHZ - HIP0) * TS

# A-pose: the arm chain rotated out about the shoulder so it is clear of the torso
APOSE = math.radians(24)
ARM_KEYS = ("shoulder", "arm", "elbow", "fore", "wrist", "palm") + tuple(f"{a}{b}" for a in "imrpt" for b in range(4))


def rot_about(center, angle):
    return Matrix.Translation(center) @ Matrix.Rotation(angle, 4, "Y") @ Matrix.Translation(-center)


TO_A = {"L": rot_about(P["shoulder_L"], -APOSE), "R": rot_about(P["shoulder_R"], APOSE)}
PA = dict(P)
for s in "LR":
    for k in ARM_KEYS:
        if k == "shoulder":
            continue
        PA[f"{k}_{s}"] = TO_A[s] @ P[f"{k}_{s}"]

# ---------------------------------------------------------------------------
# 3. Body mesh (skin modifier graph in the A-pose)
# ---------------------------------------------------------------------------
fb = 1 + 0.05 * W - 0.05     # fullness
Rr = {   # radii as fractions of H: (x, y)
    "pelvis": (0.097 * W + 0.008 * FEM, 0.066 * W), "belly": (0.088 * W + 0.002 * FEM, 0.064 * W + 0.004 * (W - 1) * 10 * (1 - FEM)),
    "waist": (0.084 * W - 0.008 * FEM, 0.060 * W), "ribs": (0.090 * W - 0.004 * FEM, 0.062 * W),
    "chest": (0.090 * W - 0.004 * FEM - 0.006 * KID, 0.064 * W + 0.004 * FEM), "upchest": (0.086 * W - 0.006 * FEM - 0.006 * KID, 0.058 * W),
    "neckbase": (0.044 - 0.004 * FEM, 0.040), "neck": (0.038 - 0.007 * FEM - 0.004 * KID, 0.035 - 0.004 * FEM - 0.003 * KID), "headbase": (0.026, 0.026),
}
NT = SPEC.get("neck_thick", 1.0)
for _k in ("neckbase", "neck", "headbase"):
    Rr[_k] = (Rr[_k][0] * NT, Rr[_k][1] * NT)
limb = 1 - 0.10 * FEM - 0.08 * KID
for s in "LR":
    Rr.update({
        f"clav_{s}": (0.034, 0.030), f"shoulder_{s}": (0.031 * limb * W * SPEC.get("shoulder_rad", 1.0), 0.032 * limb * W * SPEC.get("shoulder_rad", 1.0)),
        f"arm_{s}": (0.025 * limb * W, 0.026 * limb * W), f"elbow_{s}": (0.020 * limb, 0.021 * limb),
        f"fore_{s}": (0.023 * limb, 0.021 * limb), f"wrist_{s}": (0.018 * limb, 0.014 * limb),
        f"palm_{s}": (0.0125 * limb, 0.0105 * limb),
        f"hip_{s}": (0.062 * W * limb + 0.004 * FEM, 0.060 * W), f"thigh_{s}": (0.050 * W * limb + 0.003 * FEM, 0.050 * W * limb),
        f"knee_{s}": (0.033 * limb, 0.034 * limb), f"calf_{s}": (0.036 * limb * W, 0.038 * limb * W),
        f"ankle_{s}": (0.021 * limb, 0.022 * limb), f"heel_{s}": (0.019 * limb, 0.019 * limb),
        f"ball_{s}": (0.026 * limb, 0.012 * limb), f"toe_{s}": (0.019 * limb, 0.010 * limb),
    })
    AT = SPEC.get("arm_thick", 1.0)
    for _k in (f"shoulder_{s}", f"arm_{s}", f"elbow_{s}", f"fore_{s}"):
        Rr[_k] = (Rr[_k][0] * AT, Rr[_k][1] * AT)
    for fn, r0 in (("i", 0.0056), ("m", 0.0058), ("r", 0.0054), ("p", 0.0047), ("t", 0.0068)):
        for j in range(4):
            r = r0 * (1 - 0.09 * j) * (1 - 0.08 * FEM - 0.05 * KID) * SPEC.get("finger_thin", 0.84)
            Rr[f"{fn}{j}_{s}"] = (r, r * 0.92)

edges = [("pelvis", "belly"), ("belly", "waist"), ("waist", "ribs"), ("ribs", "chest"), ("chest", "upchest"),
         ("upchest", "neckbase"), ("neckbase", "neck"), ("neck", "headbase")]
for s in "LR":
    edges += [("upchest", f"clav_{s}"), (f"clav_{s}", f"shoulder_{s}"), (f"shoulder_{s}", f"arm_{s}"), (f"arm_{s}", f"elbow_{s}"),
              (f"elbow_{s}", f"fore_{s}"), (f"fore_{s}", f"wrist_{s}"), (f"wrist_{s}", f"palm_{s}"),
              ("pelvis", f"hip_{s}"), (f"hip_{s}", f"thigh_{s}"), (f"thigh_{s}", f"knee_{s}"), (f"knee_{s}", f"calf_{s}"),
              (f"calf_{s}", f"ankle_{s}"), (f"ankle_{s}", f"heel_{s}"), (f"ankle_{s}", f"ball_{s}"), (f"ball_{s}", f"toe_{s}")]
    for fn in "imrp":
        edges += [(f"palm_{s}", f"{fn}0_{s}")] + [(f"{fn}{j}_{s}", f"{fn}{j + 1}_{s}") for j in range(3)]
    edges += [(f"wrist_{s}", f"t0_{s}")] + [(f"t{j}_{s}", f"t{j + 1}_{s}") for j in range(3)]

names = sorted({n for e in edges for n in e})
idx = {n: i for i, n in enumerate(names)}
me = bpy.data.meshes.new("BodySkel")
me.from_pydata([PA[n] for n in names], [(idx[a], idx[b]) for a, b in edges], [])
body = bpy.data.objects.new("Body", me)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
sk = body.modifiers.new("Skin", "SKIN")
sk.branch_smoothing = 0.75
sv = me.skin_vertices[0].data
for n, i in idx.items():
    sv[i].radius = (Rr[n][0] * H, Rr[n][1] * H)
sv[idx["pelvis"]].use_root = True
sub = body.modifiers.new("Sub", "SUBSURF")
sub.levels = 2
bpy.ops.object.modifier_apply(modifier="Skin")
bpy.ops.object.modifier_apply(modifier="Sub")
bpy.ops.object.shade_smooth()

# anatomy brushes (A-pose space; only torso and legs, arms are shaped by radii)
BR = []


def brush(c, sig, amp, mirror=True):
    cs = [c, (-c[0], c[1], c[2])] if mirror and c[0] != 0 else [c]
    for cc in cs:
        BR.append((Vector(cc) * H, Vector(sig) * H, amp * H))


brush((0.045, -0.060, 0.745), (0.035, 0.03, 0.028), 0.006 * (1 - FEM) * (1 - KID))         # pectorals
if FEM:
    brush((0.040, -0.066, 0.718), (0.026, 0.03, 0.024), 0.016 * FEM)                         # bust
brush((0.040, 0.062, 0.500), (0.040, 0.03, 0.040), 0.010 + 0.006 * FEM)                      # buttocks
brush((0.0, 0.060, 0.700), (0.070, 0.03, 0.06), -0.006)                                       # flatter back
brush((0.040, 0.050, 0.760), (0.030, 0.02, 0.040), 0.004)                                     # shoulder blades
brush((0.0, -0.064, 0.570), (0.050, 0.03, 0.035), 0.010 * max(0.0, W - 1.0) * 10 * (1 - FEM))  # belly
brush((0.050, 0.040, 0.230), (0.020, 0.02, 0.040), 0.006)                                     # calves
brush((0.050, -0.034, 0.290), (0.016, 0.02, 0.014), 0.004)                                    # knee caps
brush((0.030, -0.040, 0.812), (0.030, 0.02, 0.010), -0.004)                                   # collar hollow
brush((0.060, 0.010, 0.830), (0.030, 0.03, 0.014), 0.004)                                     # trapezius slope
BN = [v.normal.copy() for v in body.data.vertices]
for v in body.data.vertices:
    p = v.co.copy()
    if abs(p.x) > SHX * 1.05 and p.z > 0.45 * H:
        continue
    d = Vector((0, 0, 0))
    for c, sg, a in BR:
        q = Vector(((p.x - c.x) / sg.x, (p.y - c.y) / sg.y, (p.z - c.z) / sg.z))
        d += BN[v.index] * (a * math.exp(-q.length_squared))
    v.co = p + d

# ---------------------------------------------------------------------------
# 4. Bones (A-pose) and the soft nearest-bone weight rule
# ---------------------------------------------------------------------------
HEAD_TOP = HC + Vector((0, 0, crown))
BONES = {   # name: (head key/point, tail key/point, parent)
    "Hips": ("pelvis", "waist", None), "Spine": ("waist", "chest", "Hips"), "Chest": ("chest", "neckbase", "Spine"),
    "Neck": ("neckbase", "headbase", "Chest"), "Head": ("headbase", HEAD_TOP, "Neck"),
}
for s in "LR":
    BONES.update({
        f"UpperArm_{s}": (f"shoulder_{s}", f"elbow_{s}", "Chest"), f"LowerArm_{s}": (f"elbow_{s}", f"wrist_{s}", f"UpperArm_{s}"),
        f"Hand_{s}": (f"wrist_{s}", f"m0_{s}", f"LowerArm_{s}"),
        f"UpperLeg_{s}": (f"hip_{s}", f"knee_{s}", "Hips"), f"LowerLeg_{s}": (f"knee_{s}", f"ankle_{s}", f"UpperLeg_{s}"),
        f"Foot_{s}": (f"ankle_{s}", f"toe_{s}", f"LowerLeg_{s}"),
    })
    if SPEC.get("finger_bones", True):
        for fn in "imrpt":
            par = f"Hand_{s}"
            for j in range(3):
                bn = f"Hand{fn.upper()}{j + 1}_{s}"
                BONES[bn] = (f"{fn}{j}_{s}", f"{fn}{j + 1}_{s}", par)
                par = bn


def bpt(key, pose):
    if isinstance(key, Vector):
        return key
    return (PA if pose == "A" else P)[key]


if os.environ.get("POSE_TEST"):
    _ad = bpy.data.armatures.new("T")
    _rig = bpy.data.objects.new("T", _ad)
    bpy.context.collection.objects.link(_rig)
    bpy.context.view_layer.objects.active = _rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (h, t, parent) in BONES.items():
        b = _ad.edit_bones.new(name)
        b.head = bpt(h, "R")
        b.tail = bpt(t, "R")
        b.align_roll(Vector((0, 0, 1)) if name.startswith("Foot") else Vector((0, -1, 0)))
    for name, (h, t, parent) in BONES.items():
        if parent:
            _ad.edit_bones[name].parent = _ad.edit_bones[parent]
    bpy.ops.object.mode_set(mode="POSE")
    for pb in _rig.pose.bones:
        pb.rotation_mode = "XYZ"
    for line in open(os.environ["POSE_TEST"]):
        line = line.strip()
        if not line:
            continue
        rots = eval(line)
        for pb in _rig.pose.bones:
            pb.rotation_euler = rots.get(pb.name, (0, 0, 0))
        bpy.context.view_layer.update()
        out = []
        for bn in ("Hand_L", "Hand_R", "LowerArm_L", "LowerArm_R", "HandI1_L", "HandP1_L", "HandT1_L", "HandM1_L", "Chest", "Neck"):
            pb = _rig.pose.bones[bn]
            hd = _rig.matrix_world @ pb.head
            tl = _rig.matrix_world @ pb.tail
            out.append(f"{bn}: head({hd.x:+.3f},{hd.y:+.3f},{hd.z:+.3f}) tail({tl.x:+.3f},{tl.y:+.3f},{tl.z:+.3f})")
        print("POSE", line[:90])
        print("   " + "\n   ".join(out))
    sys.exit(0)


SEG_A = {b: (bpt(h, "A"), bpt(t, "A")) for b, (h, t, _) in BONES.items()}
# torso bones get a wider "reach" so belly/back skin is not grabbed by the legs or arms
REACH = {"Hips": 1.0, "Spine": 1.0, "Chest": 1.0, "Neck": 1.0, "Head": 1.0}
KW = 0.011 * u


def bone_dist(p, b):
    a, c = SEG_A[b]
    q, t = intersect_point_line(p, a, c)
    t = max(0.0, min(1.0, t))
    q = a + (c - a) * t
    return (p - q).length, t


def weights_at(p, exclude_head=True):
    ds = []
    for b in SEG_A:
        if exclude_head and b == "Head":
            continue
        d, t = bone_dist(p, b)
        if b in ("Hips", "Spine", "Chest"):
            d -= 0.035 * H * W        # torso axis sits deep inside a wide body
        ds.append((d, b))
    ds.sort()
    b0 = ds[0][1]
    if b0.startswith("Hand") and b0 != "Hand_L" and b0 != "Hand_R":
        fing = b0[4]
        ds = [(d, b) for d, b in ds if not (b.startswith("Hand") and b[4] != "_" and b[4] != fing)]
    d0 = ds[0][0]
    w = [(math.exp(-(d - d0) / KW), b) for d, b in ds[:4]]
    tot = sum(x for x, _ in w)
    return {b: x / tot for x, b in w if x / tot > 0.01}


# arm/hand bones move with the pose-down rotation
def pose_matrix(b):
    for s in "LR":
        if b.endswith("_" + s) and (b.split("_")[0] in ("UpperArm", "LowerArm") or b.startswith("Hand")):
            return TO_A[s].inverted()
    return Matrix.Identity(4)


PM = {b: pose_matrix(b) for b in BONES}


def pose_down(obj, wts):
    for v, w in zip(obj.data.vertices, wts):
        p = Vector((0, 0, 0))
        for b, x in w.items():
            p += (PM[b] @ v.co) * x
        v.co = p


# ---------------------------------------------------------------------------
# 5. Clothing cuts (planes) and regions
# ---------------------------------------------------------------------------
G = SPEC.get("garments", {})
top = G.get("top", "kaos")             # kaos | kemeja | gamis
sleeve = G.get("sleeve", "short")      # short | long
legs = G.get("legs", "long")           # long | knee | none (dress)
INNER = bool(G.get("inner", False))    # dress only: trousers underneath
hem_z = G.get("top_hem", 0.515) * H
waist_z = G.get("pants_top", 0.585) * H
neck_drop = G.get("neck_drop", 0.020) * H


def arm_point(s, frac_from_shoulder_to_wrist):
    a, b, c = PA[f"shoulder_{s}"], PA[f"elbow_{s}"], PA[f"wrist_{s}"]
    L1, L2 = (b - a).length, (c - b).length
    d = frac_from_shoulder_to_wrist * (L1 + L2)
    if d <= L1:
        return a + (b - a) * (d / L1), (b - a).normalized()
    return b + (c - b) * ((d - L1) / L2), (c - b).normalized()


sleeve_frac = 0.40 if sleeve == "short" else 0.965
CUTS = []   # (point, normal, which: 'arm_L' | 'arm_R' | 'leg_L' | 'leg_R' | 'torso' | 'neck')
for s in "LR":
    pt, nn = arm_point(s, sleeve_frac)
    CUTS.append((pt, nn, "arm_" + s))
if legs != "none":
    for s in "LR":
        z = (P[f"knee_{s}"].z - 0.025 * H) if legs == "knee" else (P[f"ankle_{s}"].z + 0.028 * H)
        CUTS.append((Vector((0, 0, z)), Vector((0, 0, 1)), "leg_" + s))
    CUTS.append((Vector((0, 0, waist_z)), Vector((0, 0, 1)), "torso"))
CUTS.append((Vector((0, 0, hem_z)), Vector((0, 0, 1)), "torso"))
nb = P["neckbase"]
neck_n = Vector((0, -0.45, 1)).normalized()
NECK_PT = Vector((0, 0.0, 0.838 * H - neck_drop * 0.3))
NECK_R = G.get("neck_r", 0.070) * H


def neck_metric(p):
    """(dz, dr): both > 0 means bare neck skin."""
    zpl = NECK_PT.z + 0.45 * (p.y - NECK_PT.y)
    return p.z - zpl, NECK_R - math.hypot(p.x, (p.y - nb.y) / 0.9)



def part_of(p, w):
    """coarse body part of a vertex from its weights."""
    b = max(w, key=w.get)
    if b.startswith(("UpperArm", "LowerArm", "Hand")):
        return "arm_" + b[-1]
    if b.startswith(("UpperLeg", "LowerLeg", "Foot")):
        return "leg_" + b[-1]
    if b in ("Neck", "Head"):
        return "neck"
    return "torso"


bm = bmesh.new()
bm.from_mesh(body.data)
for pt, nn, which in CUTS:
    geom_f = []
    for f in bm.faces:
        c = f.calc_center_median()
        pw = part_of(c, weights_at(c))
        ok = (pw == which) or (which == "torso" and pw in ("torso", "leg_L", "leg_R")) or \
             (which == "neck" and pw in ("neck", "torso")) or (which.startswith("leg") and pw == which)
        if which == "torso" and pw.startswith("leg") and abs(c.z - pt.z) > 0.06 * H:
            ok = False
        if which == "neck":
            ok = math.hypot(c.x, (c.y - nb.y) / 0.9) < NECK_R + 0.012 * H and c.z > 0.78 * H
        if ok:
            geom_f.append(f)
    if not geom_f:
        continue
    vs = {v for f in geom_f for v in f.verts}
    es = {e for f in geom_f for e in f.edges}
    bmesh.ops.bisect_plane(bm, geom=list(vs) + list(es) + geom_f, plane_co=pt, plane_no=nn)
bm.to_mesh(body.data)
bm.free()


def above(p, pt, nn):
    return (p - pt).dot(nn) > 0


def region(p, w):
    """'skin' | 'top' | 'pants' for a point in A-pose space."""
    pw = part_of(p, w)
    if pw.startswith("arm"):
        s = pw[-1]
        pt, nn = arm_point(s, sleeve_frac)
        # inside the sleeve when the point lies before the cut plane along the arm
        return "top" if (p - pt).dot(nn) < 0 else "skin"
    dz_, dr_ = neck_metric(p)
    if dz_ > 0 and dr_ > 0:
        return "skin"
    if pw.startswith("leg"):
        if legs == "none":
            if INNER:   # long under-trousers beneath the dress (kneeling never shows bare thighs)
                return "skin" if p.z < P["ankle_L"].z + 0.028 * H else ("top" if p.z > hem_z else "pants")
            return "skin" if p.z < 0.50 * H else "top"
        z = (P["knee_L"].z - 0.025 * H) if legs == "knee" else (P["ankle_L"].z + 0.028 * H)
        if p.z < z:
            return "skin"
        return "top" if p.z > hem_z else "pants"
    # torso
    if p.z > hem_z:
        return "top"
    return "pants" if (legs != "none" or INNER) else "skin"



# ---------------------------------------------------------------------------
# 6. Garment shells
# ---------------------------------------------------------------------------
G_OFF = {"top": G.get("top_off", 0.0060), "pants": G.get("pants_off", 0.0045)}
LOOSE = {"top": G.get("top_loose", 0.010), "pants": G.get("pants_loose", 0.010)}
GARMENT_MATS = {
    "top": mat("Top", C["top"], 0.85),
    "pants": mat("Pants", C.get("pants", C["top"]), 0.85),
}


FREG = {}


def face_region(f):
    if f.index not in FREG:
        c = f.center
        FREG[f.index] = region(c, weights_at(c))
    return FREG[f.index]


def offset_amount(kind, p, w):
    o = G_OFF[kind] * u
    pw = part_of(p, w)
    if kind == "top":
        if pw.startswith("arm"):
            s = pw[-1]
            pt, nn = arm_point(s, sleeve_frac)
            t = 1 - min(1.0, max(0.0, -(p - pt).dot(nn)) / (0.12 * H))
            o += LOOSE["top"] * 0.3 * t
        else:
            o += LOOSE["top"] * smoothstep(0.62 * H, hem_z, p.z)
            o += 0.004 * max(0.0, -p.y / (0.07 * H)) * smoothstep(0.76 * H, 0.70 * H, p.z) * (1 - FEM)
    else:
        if pw.startswith("leg"):
            o += LOOSE["pants"] * smoothstep(0.45 * H, 0.10 * H, p.z)
    return o


NECK_LOOP = []


def make_shell(kind):
    sel = {pl.index for pl in body.data.polygons if face_region(pl) == kind}
    if not sel:
        return None
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if f.index not in sel]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    m = bpy.data.meshes.new(kind)
    bm.to_mesh(m)
    bm.free()
    o = bpy.data.objects.new(kind.capitalize(), m)
    bpy.context.collection.objects.link(o)
    nrm = [v.normal.copy() for v in m.vertices]
    for v in m.vertices:
        w = weights_at(v.co)
        v.co = v.co + nrm[v.index] * offset_amount(kind, v.co, w)
    # smooth every opening along its own loop: no stair steps at hems and the neckline
    bm = bmesh.new()
    bm.from_mesh(m)
    bv = [v for v in bm.verts if v.is_boundary]
    for _ in range(8):
        new = {}
        for v in bv:
            nb_ = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb_) == 2:
                new[v] = v.co * 0.5 + (nb_[0].co + nb_[1].co) * 0.25
        for v, c in new.items():
            v.co = c
    if kind == "top":
        # snap the neckline onto the exact neck boundary, then smooth it again
        nv = [v for v in bv if v.co.z > 0.74 * H and abs(v.co.x) < 0.12 * H]
        for v in nv:
            dz_, dr_ = neck_metric(v.co)
            if abs(dz_) >= abs(dr_):
                r = math.hypot(v.co.x, (v.co.y - nb.y) / 0.9)
                k_ = NECK_R / max(r, 1e-6)
                v.co.x *= k_
                v.co.y = nb.y + (v.co.y - nb.y) * k_
        for _ in range(10):
            new = {}
            for v in nv:
                nb_ = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
                if len(nb_) == 2:
                    new[v] = v.co * 0.5 + (nb_[0].co + nb_[1].co) * 0.25
            for v, c in new.items():
                v.co = c
        NECK_LOOP[:] = [v.co.copy() for v in bv if v.co.z > 0.76 * H and abs(v.co.x) < 0.10 * H]
    # stray poles (e.g. the crotch fan centre) can be thrown far off by the offset: pull any
    # vertex that sits far from its ring of neighbours back onto it, so no spikes in motion
    for _ in range(3):
        for v in bm.verts:
            nb_ = [e.other_vert(v).co for e in v.link_edges]
            if len(nb_) < 2:
                continue
            avg = sum(nb_, Vector((0, 0, 0))) / len(nb_)
            if (v.co - avg).length > 0.035 * H:
                v.co = avg
    bm.to_mesh(m)
    bm.free()
    for pl in m.polygons:
        pl.use_smooth = True
    sol = o.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = 0.0028
    sol.offset = 1.0
    sol.use_even_offset = True
    sol.use_rim = True
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Sol")
    # even-offset solidify can throw a pole vertex far away: snap such spikes back
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for _ in range(3):
        for v in bm.verts:
            nb_ = [e.other_vert(v).co for e in v.link_edges]
            if len(nb_) >= 2:
                avg = sum(nb_, Vector((0, 0, 0))) / len(nb_)
                if (v.co - avg).length > 0.035 * H:
                    v.co = avg
    bm.to_mesh(o.data)
    bm.free()
    o.data.materials.append(GARMENT_MATS[kind])
    col = o.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for i in range(len(o.data.vertices)):
        col.data[i].color = (1, 1, 1, 1)
    return o


shells = [x for x in (make_shell("top"), make_shell("pants") if (legs != "none" or INNER) else None) if x]

# remove body faces far inside garments (keep a band near every opening)
bm = bmesh.new()
bm.from_mesh(body.data)
bm.faces.ensure_lookup_table()
covered = [face_region(pl) != "skin" for pl in body.data.polygons]
dist = [0 if not c else 10 ** 6 for c in covered]
frontier = [f.index for f in bm.faces if not covered[f.index]]
for ring in range(6):
    nxt = []
    for fi in frontier:
        for e in bm.faces[fi].edges:
            for g in e.link_faces:
                if dist[g.index] > ring + 1:
                    dist[g.index] = ring + 1
                    nxt.append(g.index)
    frontier = nxt
kill = [f for f in bm.faces if dist[f.index] > 6]
bmesh.ops.delete(bm, geom=kill, context="FACES")
bm.to_mesh(body.data)
bm.free()
body.data.materials.append(MATS["skin"])
bcol = body.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
for i, v in enumerate(body.data.vertices):
    # warmer palms/soles, slightly darker elbows and knees
    bcol.data[i].color = (1, 1, 1, 1)

# ---------------------------------------------------------------------------
# 7. Weights + pose down into the rest pose
# ---------------------------------------------------------------------------
SKINNED = [body] + shells
SK_W = {}
for o in SKINNED:
    wts = [weights_at(v.co, exclude_head=False) for v in o.data.vertices]
    SK_W[o.name] = wts
    pose_down(o, wts)

# ---------------------------------------------------------------------------
# 8. Collars, buttons, neck ribs, sandals
# ---------------------------------------------------------------------------
EXTRA_CHEST, EXTRA_FOOT = [], {"L": [], "R": []}


def boundary_loop(obj, pred):
    """ordered vertex coordinates of the open boundary whose vertices satisfy pred(co)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bedges = [e for e in bm.edges if e.is_boundary and all(pred(v.co) for v in e.verts)]
    if not bedges:
        bm.free()
        return []
    adj = {}
    for e in bedges:
        a, b = e.verts
        adj.setdefault(a.index, []).append(b.index)
        adj.setdefault(b.index, []).append(a.index)
    start = min(adj, key=lambda i: bm.verts[i].co.y if False else -bm.verts[i].co.y)
    loop, prev, cur = [start], None, start
    for _ in range(len(adj) + 2):
        nx = [n for n in adj[cur] if n != prev]
        if not nx or nx[0] == start:
            break
        prev, cur = cur, nx[0]
        loop.append(cur)
    pts = [bm.verts[i].co.copy() for i in loop]
    bm.free()
    return pts


top_obj = next((o for o in shells if o.name == "Top"), None)
if top_obj is not None:
    # the shell has two boundaries at the neckline (outer and inner wall); take the outer one
    neck_pts = list(NECK_LOOP)
    if neck_pts:
        cx = sum((p.x for p in neck_pts), 0.0) / len(neck_pts)
        cy = sum((p.y for p in neck_pts), 0.0) / len(neck_pts)
        pol = [(math.atan2(p.y - cy, p.x - cx), math.hypot(p.x - cx, p.y - cy), p.z) for p in neck_pts]
        n = 96
        ring, angs = [], []
        for j in range(n):
            a = -math.pi + 2 * math.pi * j / n
            sw = sr = sz = 0.0
            for (pa, pr, pz) in pol:
                da = (pa - a + math.pi) % (2 * math.pi) - math.pi
                w_ = math.exp(-(da / 0.07) ** 2)
                sw += w_
                sr += w_ * pr
                sz += w_ * pz
            ring.append(Vector((cx + math.cos(a) * sr / sw, cy + math.sin(a) * sr / sw, sz / sw)))
            angs.append(a)
        if top == "kaos":
            # clean crew-neck band: an ellipse on the cut radius, snapped onto the skin
            bbvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
            ring, angs = [], []
            for j in range(n):
                a = -math.pi + 2 * math.pi * j / n
                x_ = math.cos(a) * NECK_R * 0.97
                y_ = nb.y + math.sin(a) * NECK_R * 0.9 * 0.97
                z_ = nb.z
                for shrink in (1.0, 0.92, 0.84, 0.76, 0.68):
                    # a ray that slips past a narrow (child) chest must not snap the band to the feet
                    hit = bbvh.ray_cast(Vector((x_ * shrink, nb.y + (y_ - nb.y) * shrink, nb.z + 0.25 * H)), Vector((0, 0, -1)))
                    if hit[0] is not None and hit[0].z > nb.z - 0.06 * H:
                        z_ = hit[0].z
                        break
                ring.append(Vector((x_, y_, z_ + 0.002 * u)))
                angs.append(a)
            cx, cy = 0.0, nb.y
        verts, faces = [], []
        if top == "kemeja":
            profile = [(0.0, 0.0), (-0.001, 0.020), (0.004, 0.027), (0.016, 0.017), (0.028, 0.004), (0.036, -0.006)]
        elif SPEC.get("jubah"):
            # flat robe neckline: a thin turned edge, no knit roll
            profile = [(0.0030, -0.0060), (0.0042, 0.0010), (0.0024, 0.0052), (-0.0012, 0.0040), (-0.0026, -0.0030), (-0.0024, -0.0120)]
        else:
            profile = [(0.0065, -0.0075), (0.0074, 0.0025), (0.0052, 0.0125), (0.0005, 0.0165), (-0.0038, 0.0110), (-0.0042, -0.0010), (-0.0030, -0.0140)]
        for j, p in enumerate(ring):
            outw = Vector((p.x - cx, p.y - cy, 0)).normalized()
            front = max(0.0, -outw.y)
            for (o_, z_) in profile:
                zz = z_ * u
                oo = o_ * u
                if top == "kemeja":
                    zz *= 1 - 0.25 * front
                    if o_ >= 0.016:
                        zz -= 0.030 * u * front ** 6 * (o_ / 0.036)
                        oo += 0.006 * u * front ** 6
                verts.append(p + outw * oo + Vector((0, 0, zz)))
        m_ = len(profile)
        for j in range(n):
            amid = angs[j] + math.pi / n
            if top == "kemeja" and abs(((amid + math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi) < 0.17:
                continue      # open front of the collar
            for k in range(m_ - 1):
                a0, a1 = j * m_ + k, ((j + 1) % n) * m_ + k
                faces.append((a0, a1, a1 + 1, a0 + 1))
        cm = bpy.data.meshes.new("Collar")
        cm.from_pydata(verts, [], faces)
        co = bpy.data.objects.new("Collar", cm)
        bpy.context.collection.objects.link(co)
        for pl in cm.polygons:
            pl.use_smooth = True
        sol = co.modifiers.new("Sol", "SOLIDIFY")
        sol.thickness = 0.0022
        sol.offset = 0.0
        bpy.context.view_layer.objects.active = co
        bpy.ops.object.select_all(action="DESELECT")
        co.select_set(True)
        bpy.ops.object.modifier_apply(modifier="Sol")
        co.data.materials.append(GARMENT_MATS["top"] if top != "kaos" else mat("Rib", C.get("rib", C["top"]), 0.9))
        EXTRA_CHEST.append(co)
    if top == "kemeja":
        # buttons down the front placket
        bvh = BVHTree.FromObject(top_obj, bpy.context.evaluated_depsgraph_get())
        bmat = mat("Button", C.get("button", "#e8e2d4"), 0.35)
        zz = P["neckbase"].z - 0.045 * H
        while zz > hem_z + 0.03 * H:
            hit = bvh.ray_cast(Vector((0.0, -0.5, zz)), Vector((0, 1, 0)))
            if hit[0] is not None:
                bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.0055, depth=0.0018, location=hit[0] - hit[1] * -0.0006)
                bt = bpy.context.active_object
                bt.rotation_euler = hit[1].to_track_quat("Z", "Y").to_euler()
                bt.data.materials.append(bmat)
                EXTRA_CHEST.append(bt)
            zz -= 0.055 * H
        # breast pocket
        hit = bvh.ray_cast(Vector((0.045 * H, -0.5, 0.735 * H)), Vector((0, 1, 0)))
        if hit[0] is not None:
            bpy.ops.mesh.primitive_plane_add(size=1, location=hit[0] - hit[1] * 0.0012)
            pk = bpy.context.active_object
            pk.scale = (0.10 * u, 0.11 * u, 1)
            pk.rotation_euler = hit[1].to_track_quat("Z", "Y").to_euler()
            bpy.ops.object.transform_apply(scale=True, rotation=True, location=False)
            sol = pk.modifiers.new("Sol", "SOLIDIFY")
            sol.thickness = 0.0015
            bpy.context.view_layer.objects.active = pk
            bpy.ops.object.modifier_apply(modifier="Sol")
            pk.data.materials.append(GARMENT_MATS["top"])
            EXTRA_CHEST.append(pk)

# sandals: a sole under each foot plus a V strap
sole_m = mat("Sole", C.get("shoes", "#2a211b"), 0.8)
SHOE = SPEC.get("shoes_type", "sandal")
for s, sx in ((("L", 1), ("R", -1)) if SHOE == "sandal" else ()):
    hx = P[f"heel_{s}"]
    tx = P[f"toe_{s}"]
    ln = (tx.y - 0.012 * H) - (hx.y + 0.020 * H)
    outline = []
    for j in range(40):
        a = 2 * math.pi * j / 40
        y = math.cos(a)
        wdt = (0.024 + 0.010 * (1 - y) / 2) * H * limb
        outline.append(Vector((P[f"ball_{s}"].x - sx * 0.002 * H + math.sin(a) * wdt, (hx.y + 0.022 * H + tx.y - 0.010 * H) / 2 + y * abs(ln) / 2 * 1.04, 0)))
    sm = bpy.data.meshes.new("Sole")
    vv = [p + Vector((0, 0, 0.0)) for p in outline] + [p + Vector((0, 0, 0.012 * u)) for p in outline]
    ff = [tuple(range(40))[::-1], tuple(range(40, 80))] + [(j, (j + 1) % 40, 40 + (j + 1) % 40, 40 + j) for j in range(40)]
    sm.from_pydata(vv, [], ff)
    so = bpy.data.objects.new("Sole", sm)
    bpy.context.collection.objects.link(so)
    bv = so.modifiers.new("b", "BEVEL")
    bv.width = 0.003
    bv.segments = 2
    bpy.context.view_layer.objects.active = so
    bpy.ops.object.select_all(action="DESELECT")
    so.select_set(True)
    bpy.ops.object.modifier_apply(modifier="b")
    so.data.materials.append(sole_m)
    EXTRA_FOOT[s].append(so)
    # strap: a tube from the toe gap over the instep to both sides
    pts = [Vector((P[f"ball_{s}"].x - sx * 0.020 * H, P[f"ball_{s}"].y + 0.022 * H, 0.012 * u)),
           Vector((P[f"ball_{s}"].x - sx * 0.010 * H, P[f"ball_{s}"].y + 0.004 * H, 0.030 * H)),
           Vector((P[f"ball_{s}"].x + sx * 0.002 * H, P[f"ball_{s}"].y - 0.016 * H, 0.026 * H)),
           Vector((P[f"ball_{s}"].x + sx * 0.012 * H, P[f"ball_{s}"].y + 0.004 * H, 0.030 * H)),
           Vector((P[f"ball_{s}"].x + sx * 0.024 * H, P[f"ball_{s}"].y + 0.022 * H, 0.012 * u))]
    cu = bpy.data.curves.new("strap", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0035
    cu.bevel_resolution = 2
    spl = cu.splines.new("NURBS")
    spl.points.add(len(pts) - 1)
    for k, p in enumerate(pts):
        spl.points[k].co = (p.x, p.y, p.z, 1)
    spl.use_endpoint_u = True
    spl.order_u = 3
    cob = bpy.data.objects.new("Strap", cu)
    bpy.context.collection.objects.link(cob)
    bpy.context.view_layer.objects.active = cob
    bpy.ops.object.select_all(action="DESELECT")
    cob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    st = bpy.context.active_object
    st.data.materials.clear()
    st.data.materials.append(mat("Strap", C.get("strap", "#3d5d8a"), 0.6))
    EXTRA_FOOT[s].append(st)

# canvas sneakers (low-top): lofted upper, white rubber sole, white laces
EXTRA_SHIN = {"L": [], "R": []}
EXTRA_FORE = {"L": [], "R": []}


def loft(name, secs, material, ring=28):
    """secs: list of (center Vector, half width, half height, exponent); closed with end fans."""
    vs, fs = [], []
    for (c, w, h, e) in secs:
        for k in range(ring):
            a = 2 * math.pi * k / ring
            ca, sa = math.cos(a), math.sin(a)
            x = math.copysign(abs(ca) ** (2 / e), ca) * w
            z = math.copysign(abs(sa) ** (2 / e), sa) * h
            vs.append(c + Vector((x, 0, z)))
    n = len(secs)
    for i in range(n - 1):
        for k in range(ring):
            a0, a1 = i * ring + k, i * ring + (k + 1) % ring
            fs.append((a0, a1, a1 + ring, a0 + ring))
    c0 = len(vs)
    vs.append(secs[0][0])
    vs.append(secs[-1][0])
    for k in range(ring):
        fs.append((c0, (k + 1) % ring, k))
        fs.append((c0 + 1, (n - 1) * ring + k, (n - 1) * ring + (k + 1) % ring))
    me_ = bpy.data.meshes.new(name)
    me_.from_pydata(vs, [], fs)
    bm_ = bmesh.new()
    bm_.from_mesh(me_)
    bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
    bm_.to_mesh(me_)
    bm_.free()
    ob = bpy.data.objects.new(name, me_)
    bpy.context.collection.objects.link(ob)
    for pl in me_.polygons:
        pl.use_smooth = True
    me_.materials.append(material)
    return ob


if SHOE == "sneaker":
    up_m = mat("Shoe", C.get("shoes", "#3b3f46"), 0.85)
    rub_m = mat("SoleWhite", C.get("sole", "#ebe7de"), 0.6)
    lace_m = mat("Lace", "#f1eee8", 0.7)
    for s, sx in (("L", 1), ("R", -1)):
        hx, bl, tx = P[f"heel_{s}"], P[f"ball_{s}"], P[f"toe_{s}"]
        y0, y1 = hx.y + 0.030 * H, tx.y - 0.020 * H
        up, so_ = [], []
        N = 26
        for i in range(N):
            t = i / (N - 1)
            y = y0 + (y1 - y0) * t
            x = hx.x + (bl.x - hx.x) * min(1.0, t / 0.7) - sx * 0.002 * H * t
            end = math.sqrt(max(0.0, 1 - (2 * t - 1) ** 10))
            w = (0.0225 + 0.0085 * math.sin(math.pi * min(1.0, t * 1.15))) * H * limb * max(0.25, end)
            top = (0.064 - 0.010 * smoothstep(0.15, 0.35, t) - 0.020 * smoothstep(0.45, 0.85, t) - 0.012 * smoothstep(0.85, 1.0, t)) * H
            top = 0.016 * H + (top - 0.016 * H) * max(0.2, end)
            hh = top / 2
            up.append((Vector((x, y, 0.010 * H + hh * 0.98)), w, hh, 2.6))
            so_.append((Vector((x, y + (0.002 * H if t < 0.5 else -0.002 * H), 0.010 * H)), w + 0.0016 * H * end, 0.0105 * H * max(0.4, end), 7.0))
        EXTRA_FOOT[s].append(loft("ShoeUpper", up, up_m))
        EXTRA_FOOT[s].append(loft("SoleWhite", so_, rub_m))
        # laces: short bars across the instep
        for k in range(5):
            t = 0.42 + 0.075 * k
            c, w, hh, _ = up[int(t * (N - 1))]
            lz = c.z + hh * 0.93
            bmx = bpy.data.meshes.new("Lace")
            bo = bpy.data.objects.new("Lace", bmx)
            bpy.context.collection.objects.link(bo)
            bmb = bmesh.new()
            bmesh.ops.create_cube(bmb, size=1.0)
            bmb.to_mesh(bmx)
            bmb.free()
            bo.scale = (w * 1.0, 0.0035 * H, 0.0022 * H)
            bo.location = Vector((c.x, c.y, lz))
            bpy.context.view_layer.objects.active = bo
            bpy.ops.object.select_all(action="DESELECT")
            bo.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            bmx.materials.append(lace_m)
            EXTRA_FOOT[s].append(bo)

# rolled jean cuffs at the trouser hem
pants_obj = next((o for o in shells if o.name == "Pants"), None)
if SPEC.get("garments", {}).get("cuffs") and pants_obj is not None:
    cuff_m = mat("Cuff", C.get("cuff", "#56627c"), 0.9)
    pb = BVHTree.FromObject(pants_obj, bpy.context.evaluated_depsgraph_get())
    hem = P["ankle_L"].z + 0.028 * H
    for s in "LR":
        cx_, cy_ = P[f"ankle_{s}"].x, P[f"ankle_{s}"].y
        seg = 40
        prof = [(-0.003, 0.0016), (0.004, 0.0042), (0.013, 0.0048), (0.022, 0.0036), (0.0235, 0.0), (0.020, -0.002)]
        vs, fs = [], []
        for (dz, dr) in prof:
            z = hem + dz * H
            for j in range(seg):
                a = 2 * math.pi * j / seg
                d = Vector((math.cos(a), math.sin(a), 0))
                o_ = Vector((cx_, cy_, z + 0.008 * H))
                hit = pb.ray_cast(o_ + d * 0.3, -d)
                r = ((hit[0] - o_).to_2d().length if hit[0] is not None else 0.026 * H)
                vs.append(Vector((cx_, cy_, z)) + d * (r + dr * H))
        for i in range(len(prof) - 1):
            for j in range(seg):
                a0, a1 = i * seg + j, i * seg + (j + 1) % seg
                fs.append((a0, a1, a1 + seg, a0 + seg))
        cm = bpy.data.meshes.new("Cuff")
        cm.from_pydata(vs, [], fs)
        co_ = bpy.data.objects.new("Cuff", cm)
        bpy.context.collection.objects.link(co_)
        for pl in cm.polygons:
            pl.use_smooth = True
        cm.materials.append(cuff_m)
        EXTRA_SHIN[s].append(co_)

# braided leather bracelet on the left wrist
if SPEC.get("bracelet"):
    br_m = mat("Bracelet", C.get("bracelet", "#5b3a26"), 0.7)
    s = "L"
    wr, fo = P[f"wrist_{s}"], P[f"fore_{s}"]
    nrm_ = (fo - wr).normalized()
    ax = (Vector((1, 0, 0)) - nrm_ * nrm_.x).normalized()
    ay = nrm_.cross(ax).normalized()
    for k, off in enumerate((0.002, 0.0075)):
        c = wr + nrm_ * off * H
        rx_, ry_ = (0.0180 * limb + 0.0018) * H, (0.0140 * limb + 0.0018) * H
        cu = bpy.data.curves.new("Bracelet", "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = 0.0019 * H
        cu.bevel_resolution = 2
        spl = cu.splines.new("POLY")
        n_ = 72
        spl.points.add(n_ - 1)
        for j in range(n_):
            a = 2 * math.pi * j / n_
            tw = 0.0009 * H * math.sin(a * 14 + k)
            p_ = c + ax * (math.cos(a) * (rx_ + tw)) + ay * (math.sin(a) * (ry_ + tw)) + nrm_ * (0.0007 * H * math.cos(a * 14 + k))
            spl.points[j].co = (p_.x, p_.y, p_.z, 1)
        spl.use_cyclic_u = True
        ob = bpy.data.objects.new("Bracelet", cu)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.ops.object.convert(target="MESH")
        ob = bpy.context.active_object
        ob.data.materials.clear()
        ob.data.materials.append(br_m)
        EXTRA_FORE[s].append(ob)

# ---------------------------------------------------------------------------
# 9. Drapes in the rest pose: skirt (gamis) and khimar
# ---------------------------------------------------------------------------
DRAPES = []   # (obj, weight_fn)


def is_arm_w(w):
    b = max(w, key=w.get)
    return b.startswith(("UpperArm", "LowerArm", "Hand"))


def dressed_bvh(no_arms=False):
    objs = [body] + shells + ([] if no_arms else EXTRA_CHEST)
    vs, fs = [], []
    for o in objs:
        m = o.data
        base = len(vs)
        vs += [o.matrix_world @ v.co for v in m.vertices]
        ww = SK_W.get(o.name)
        for pl in m.polygons:
            if no_arms and ww is not None and is_arm_w(ww[pl.vertices[0]]):
                continue
            fs.append([base + i for i in pl.vertices])
    return BVHTree.FromPolygons(vs, fs)


def radial_extent(bvh, z, a, cy):
    """distance from the vertical axis (0, cy) to the outermost dressed surface at height z, angle a."""
    d = Vector((math.cos(a), math.sin(a), 0))
    far = Vector((0, cy, z)) + d * 0.6
    hit = bvh.ray_cast(far, -d)
    if hit[0] is None:
        return 0.0
    return (Vector((hit[0].x, hit[0].y - cy, 0))).length


def torso_extent(bvh, z, a, cy, H):
    """like radial_extent but skips the arms: walk every surface along the ray inward and take the
    first one after an air gap (the arm/sleeve hangs outside the torso), clamped to a waist ellipse."""
    d = Vector((math.cos(a), math.sin(a), 0))
    o = Vector((0, cy, z))
    start = o + d * 0.6
    rs = []
    for _ in range(12):
        hit = bvh.ray_cast(start, -d)
        if hit[0] is None:
            break
        r = (Vector((hit[0].x, hit[0].y - cy, 0))).length
        if rs and r >= rs[-1]:
            break
        rs.append(r)
        start = hit[0] - d * 0.0005
        if r < 0.04 * H:
            break
    if not rs:
        return 0.0
    lim = 1.0 / math.sqrt((math.cos(a) / (0.105 * H)) ** 2 + (math.sin(a) / (0.085 * H)) ** 2)
    pick = rs[0]
    for i in range(len(rs) - 1 if rs[0] > lim else 0):
        if rs[i] - rs[i + 1] > 0.005 * H and rs[i + 1] < lim:
            pick = rs[i + 1]
            break
    return min(pick, lim)


def lathe(name, zs, seg, radius_fn, material, close_bottom_hem=True):
    verts, faces = [], []
    rings = []
    for z in zs:
        rings.append([radius_fn(z, 2 * math.pi * j / seg) for j in range(seg)])
    for ring in rings:
        verts.extend(ring)
    for i in range(len(rings) - 1):
        for j in range(seg):
            a0, a1 = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a0, a1, a1 + seg, a0 + seg))
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    for pl in m.polygons:
        pl.use_smooth = True
    sol = o.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = 0.003
    sol.offset = -1.0
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Sol")
    o.data.materials.append(material)
    return o


if legs == "none":
    bvh = dressed_bvh(no_arms=True)
    cy = 0.004 * H
    seg = 120
    top_z, bot_z = 0.640 * H, 0.030 * H
    n_r = 46
    zs = [top_z + (bot_z - top_z) * (k / (n_r - 1)) for k in range(n_r)]
    # drape radius per angle: hangs from the hips, never tighter than the body
    R_ = {}
    for j in range(seg):
        a = 2 * math.pi * j / seg
        prev = 0.0
        for k, z in enumerate(zs):
            r = radial_extent(bvh, z, a, cy) + 0.006 * u
            flare = 0.0 if k == 0 else (zs[k - 1] - z) * (0.10 + 0.06 * abs(math.sin(a)))
            r = max(r, prev + flare if k else r)
            R_[(k, j)] = r
            prev = r
    # smooth around the ring
    for k in range(n_r):
        row = [R_[(k, j)] for j in range(seg)]
        for _ in range(4):
            row = [(row[j - 1] + 2 * row[j] + row[(j + 1) % seg]) / 4 for j in range(seg)]
        for j in range(seg):
            R_[(k, j)] = row[j]

    def skirt_r(z, a):
        k = min(range(n_r), key=lambda i: abs(zs[i] - z))
        j = int(round(a / (2 * math.pi) * seg)) % seg
        depth = smoothstep(0.50 * H, 0.10 * H, z)
        fold = 1 + 0.045 * depth * math.sin(9 * a + 0.6 * math.sin(3 * a)) + 0.02 * depth * math.sin(17 * a + 1.3)
        r = R_[(k, j)] * fold
        return Vector((math.cos(a) * r, cy + math.sin(a) * r, z))

    skirt = lathe("Skirt", zs, seg, skirt_r, GARMENT_MATS["top"])

    def skirt_w(co):
        t = smoothstep(0.55 * H, 0.15 * H, co.z)
        side = max(0.0, min(1.0, 0.5 + co.x / (0.12 * H)))
        wl = 0.42 * t * side
        wr = 0.42 * t * (1 - side)
        return {"Hips": 1 - wl - wr, "UpperLeg_L": wl, "UpperLeg_R": wr}

    DRAPES.append((skirt, skirt_w))

    if SPEC.get("jubah"):
        # robe details: a cloth sash at the waist and a front opening edge (trim) from the neck to the hem
        bvh_j = BVHTree.FromObjects([body] + shells + EXTRA_CHEST + [skirt], bpy.context.evaluated_depsgraph_get()) if hasattr(BVHTree, "FromObjects") else None
        if bvh_j is None:
            vs_, fs_ = [], []
            for o_ in [body] + shells + EXTRA_CHEST + [skirt]:
                b0 = len(vs_)
                vs_ += [o_.matrix_world @ v.co for v in o_.data.vertices]
                fs_ += [[b0 + i for i in pl.vertices] for pl in o_.data.polygons]
            bvh_j = BVHTree.FromPolygons(vs_, fs_)
        sash_m = mat("Sash", C.get("sash", "#c9a35a"), 0.85)
        sz0, sz1 = 0.600 * H, 0.640 * H
        seg_s = 96
        verts_s, faces_s = [], []
        for zi, z in enumerate((sz0, (sz0 + sz1) / 2, sz1)):
            for j in range(seg_s):
                a = 2 * math.pi * j / seg_s
                r = torso_extent(bvh_j, z, a, 0.004 * H, H) + 0.0030 * H * (1.0 if zi == 1 else 0.7)
                verts_s.append(Vector((math.cos(a) * r, 0.004 * H + math.sin(a) * r, z)))
        for zi in range(2):
            for j in range(seg_s):
                a0, a1 = zi * seg_s + j, zi * seg_s + (j + 1) % seg_s
                faces_s.append((a0, a1, a1 + seg_s, a0 + seg_s))
        smesh = bpy.data.meshes.new("Sash")
        smesh.from_pydata(verts_s, [], faces_s)
        sash = bpy.data.objects.new("Sash", smesh)
        bpy.context.collection.objects.link(sash)
        for pl in smesh.polygons:
            pl.use_smooth = True
        sol = sash.modifiers.new("Sol", "SOLIDIFY")
        sol.thickness = 0.003
        bpy.context.view_layer.objects.active = sash
        bpy.ops.object.select_all(action="DESELECT")
        sash.select_set(True)
        bpy.ops.object.modifier_apply(modifier="Sol")
        sash.data.materials.append(sash_m)
        DRAPES.append((sash, lambda co: {"Hips": 0.6, "Spine": 0.4}))
        # front edge: a narrow strip, offset to the wearer's right of centre, ray-cast onto the robe
        trim_m = mat("Trim", C.get("trim", "#2a2018"), 0.8)
        verts_t, faces_t = [], []
        zt0, zt1 = 0.03 * H, P["neckbase"].z - 0.02 * H
        nT = 60
        for i in range(nT + 1):
            z = zt1 + (zt0 - zt1) * i / nT
            xc = -0.012 * H - 0.010 * H * smoothstep(zt1, zt1 - 0.12 * H, z)
            for dx in (-0.0035 * H, 0.0035 * H):
                h_ = bvh_j.ray_cast(Vector((xc + dx, -0.6, z)), Vector((0, 1, 0)))
                p_ = h_[0] + Vector((0, -0.0022 * H, 0)) if h_[0] is not None else Vector((xc + dx, -0.1 * H, z))
                verts_t.append(p_)
        for i in range(nT):
            faces_t.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        tmesh = bpy.data.meshes.new("Trim")
        tmesh.from_pydata(verts_t, [], faces_t)
        trim = bpy.data.objects.new("Trim", tmesh)
        bpy.context.collection.objects.link(trim)
        sol = trim.modifiers.new("Sol", "SOLIDIFY")
        sol.thickness = 0.002
        bpy.context.view_layer.objects.active = trim
        bpy.ops.object.select_all(action="DESELECT")
        trim.select_set(True)
        bpy.ops.object.modifier_apply(modifier="Sol")
        trim.data.materials.append(trim_m)

        def trim_w(co):
            if co.z > 0.75 * H:
                return {"Chest": 1.0}
            if co.z > 0.64 * H:
                k = (co.z - 0.64 * H) / (0.11 * H)
                return {"Chest": k, "Spine": 1 - k}
            return skirt_w(co)
        DRAPES.append((trim, trim_w))

if SPEC.get("hijab"):
    bvh = dressed_bvh()
    hij_m = mat("Hijab", C["hijab"], 0.92)
    cy = 0.010 * H
    seg = 128
    top_z = CHIN_Z + 0.004 * H
    if KID > 0.5:
        # a child's chin sits below the tops of the shoulders: start the cape above them
        top_z = max(top_z, SHZ + 0.045 * H)
    n_r = 40
    bot_front, bot_back = G.get("khimar_front", 0.635) * H, G.get("khimar_back", 0.600) * H
    zs = [top_z + (0.585 * H - top_z) * (k / (n_r - 1)) for k in range(n_r)]
    RK = {}
    for j in range(seg):
        a = 2 * math.pi * j / seg
        pts = []
        for k, z in enumerate(zs):
            r = radial_extent(bvh, z, a, cy) + 0.010 * u
            if k == 0:
                r = max(r, 0.044 * H)
            pts.append((top_z - z, r))
        # cloth stretched from the neck over the shoulders: concave hull of the support points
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
                for (d1, r1), (d2, r2) in zip(hull, hull[1:]):
                    if d1 <= d <= d2:
                        rh = r1 + (r2 - r1) * (d - d1) / max(d2 - d1, 1e-9)
                        break
                else:
                    rh = r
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
        # rounded hem: longer at the back, curving up over the arms
        f = -math.sin(a)                     # +1 front (-y), -1 back
        sidew = math.cos(a) ** 2
        return (bot_front * (1 + f) / 2 + bot_back * (1 - f) / 2) + 0.030 * H * sidew

    def khimar_r(z, a):
        k = min(range(n_r), key=lambda i: abs(zs[i] - z))
        j = int(round(a / (2 * math.pi) * seg)) % seg
        r = RK[(k, j)]
        hz = khimar_hem(a)
        zz = max(z, hz) if z < hz else z
        depth = smoothstep(0.80 * H, 0.66 * H, zz)
        r *= 1 + 0.025 * depth * math.sin(11 * a + 0.4)
        return Vector((math.cos(a) * r, cy + math.sin(a) * r, zz))

    cape = lathe("Khimar", zs, seg, khimar_r, hij_m)

    def cape_w(co):
        ax = abs(co.x) / H
        w = smoothstep(0.070, 0.140, ax) * 0.85
        w *= smoothstep(0.83 * H, 0.75 * H, co.z) * 0.5 + 0.5
        return {"Chest": 1 - w, ("UpperArm_L" if co.x > 0 else "UpperArm_R"): w}

    DRAPES.append((cape, cape_w))

# ---------------------------------------------------------------------------
# 10. Hair, peci, hijab hood (shells grown from the head surface)
# ---------------------------------------------------------------------------
HEAD_EXTRAS = []
hmesh = HEAD["head"]
L = HEAD["landmarks"]


def head_shell(name, thick, mask_fn, material, tuck=0.0006, keep=0.06):
    """copy of the head surface offset by thick * mask (0..1); faces with mask < keep are dropped."""
    m = hmesh.data.copy()
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    o.location = hmesh.location
    o.shape_key_clear()
    masks = []
    nrm = [v.normal.copy() for v in m.vertices]
    for v in m.vertices:
        k = mask_fn(v.co)
        masks.append(k)
        v.co = v.co + nrm[v.index] * (thick * k - tuck * (1 - k))
    bm = bmesh.new()
    bm.from_mesh(m)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if max(masks[v.index] for v in f.verts) < keep]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    # relax the cut edge along itself: a clean hairline instead of a zigzag of face corners
    bv = [v for v in bm.verts if v.is_boundary]
    for _ in range(12):
        new = {}
        for v in bv:
            nb_ = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb_) == 2:
                new[v] = v.co * 0.4 + (nb_[0].co + nb_[1].co) * 0.3
        for v, c in new.items():
            v.co = c
    bm.to_mesh(m)
    bm.free()
    m.materials.clear()
    m.materials.append(material)
    if "Col" in m.color_attributes:
        m.color_attributes.remove(m.color_attributes["Col"])
    col = m.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for i in range(len(m.vertices)):
        col.data[i].color = (1, 1, 1, 1)
    for pl in m.polygons:
        pl.use_smooth = True
    return o


ez = L["eye_z"]
if SPEC.get("hair", True) and not SPEC.get("hijab"):
    hair_m = mat("Hair", C.get("hair", "#16110d"), 0.62, vcol=True)
    # the cap's front edge sits under the bangs when locks are on
    hline = SPEC.get("hairline", 0.050) + (0.020 if SPEC.get("hair_locks", True) else 0.0)

    def hair_mask(co):
        RX, RY, RZ = HEAD["R"]
        fy = max(0.0, -co.y / RY)                 # 0 back .. 1 front
        side = min(1.0, abs(co.x) / RX)
        # hairline height: high on the forehead, dropping at the temples, sideburns at the ears, nape at the back
        line = ez + hline * S - 0.016 * S * side ** 2
        line = line * smoothstep(0.15, 0.55, fy) + (ez - 0.045 * S + 0.02 * S * (1 - side)) * (1 - smoothstep(0.15, 0.55, fy))
        if fy < 0.2:
            line = min(line, -0.050 * S + 0.012 * S * (1 - side))   # nape
        # around the ear the hair stops just above it (sideburn in front, full hair behind)
        ez_ = smoothstep(-0.016 * S, -0.004 * S, co.y) * smoothstep(0.040 * S, 0.026 * S, co.y) * smoothstep(0.55, 0.80, side)
        line = line * (1 - ez_) + (ez + 0.022 * S) * ez_
        if SPEC.get("hair_locks", True):
            # standard cut: short sideburn ending mid-ear, nothing hanging in front of the ear
            sb = smoothstep(-0.045 * S, -0.030 * S, co.y) * smoothstep(0.030 * S, 0.010 * S, co.y) * smoothstep(0.50, 0.75, side)
            line = max(line, line * (1 - sb) + (ez - 0.006 * S) * sb)
        if SPEC.get("hair_style", {}).get("type") == "twoblock":
            # two-block: the side shell stops high above the ear, the top stays full
            tb = smoothstep(0.40, 0.70, side) * smoothstep(0.20, 0.50, fy)
            line = line * (1 - tb) + (ez + 0.046 * S) * tb
        lo, hi = (-0.002, 0.009) if SPEC.get("hair_locks", True) else (-0.006, 0.026)
        m_ = smoothstep(line + lo * S, line + hi * S, co.z) ** 0.8 * (1 + 0.45 * smoothstep(ez + 0.05 * S, ez + 0.10 * S, co.z))
        # keep ears clear
        ear = math.exp(-(((abs(co.x) - RX) / (0.03 * S)) ** 2 + ((co.y - 0.008 * S) / (0.024 * S)) ** 2 + ((co.z - (ez - 0.014 * S)) / (0.030 * S)) ** 2))
        return m_ * (1 - smoothstep(0.25, 0.6, ear))

    hthick = SPEC.get("hair_thick", 0.0065) * S
    hair = head_shell("Hair", hthick, hair_mask, hair_m, tuck=0.0003)
    # combed strands: fine ridges running front-to-back, and a darker root line at the edges
    bmh = bmesh.new()
    bmh.from_mesh(hair.data)
    bmh.normal_update()
    hcol = bmh.verts.layers.color.get("Col") if hasattr(bmh.verts.layers, "color") else None
    for v in bmh.verts:
        a = math.atan2(v.co.x, max(0.02 * S, v.co.z - ez + 0.02 * S))
        k = smoothstep(ez + 0.01 * S, ez + 0.05 * S, v.co.z)
        v.co += v.normal * (0.0006 * S * math.sin(a * 46) * k)
    bmh.to_mesh(hair.data)
    bmh.free()
    # strands: gentle directional ridges so it reads as hair, not a cap
    if SPEC.get("hair_locks", True) and "Col" in hair.data.color_attributes:
        hc_ = hair.data.color_attributes["Col"]
        for i in range(len(hc_.data)):
            hc_.data[i].color = (0.55, 0.55, 0.55, 1)   # the cap sits in shadow under the locks
    HEAD_EXTRAS.append(hair)
    if SPEC.get("hair_locks", True):
        import hairlocks
        import zlib
        HEAD_EXTRAS.append(hairlocks.build_locks(hmesh, S, ez, SPEC.get("hair_style", {}), hair_m,
                                                 seed=zlib.crc32(SPEC.get("name", "x").encode())))

if SPEC.get("peci"):
    RX, RY, RZ = HEAD["R"]
    pz0 = ez + 0.048 * S
    prof = [(0.0, 1.00), (0.02, 0.995), (0.042, 0.975), (0.052, 0.94), (0.0555, 0.80), (0.0565, 0.0)]
    seg = 64
    verts, faces = [], []
    bvh_h = BVHTree.FromObject(hmesh, bpy.context.evaluated_depsgraph_get())
    base_r = []
    for j in range(seg):
        a = 2 * math.pi * j / seg
        d = Vector((math.cos(a), math.sin(a), 0))
        o_ = Vector((0, 0.008 * S, pz0))
        hit = bvh_h.ray_cast(o_ + d * 0.4, -d)
        r = (hit[0] - o_).length if hit[0] is not None else 0.08 * S
        base_r.append(r + 0.004 * S)
    for (dz, rf) in prof:
        for j in range(seg):
            a = 2 * math.pi * j / seg
            tilt = -0.010 * S * math.sin(a)          # higher at the back
            r = base_r[j] * rf
            verts.append(HC + Vector((math.cos(a) * r, 0.008 * S + math.sin(a) * r, pz0 + dz * S + tilt)))
    for i in range(len(prof) - 1):
        for j in range(seg):
            a0, a1 = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a0, a1, a1 + seg, a0 + seg))
    pm = bpy.data.meshes.new("Peci")
    pm.from_pydata([v - HC for v in verts], [], faces)
    po = bpy.data.objects.new("Peci", pm)
    po.location = HC
    bpy.context.collection.objects.link(po)
    for pl in pm.polygons:
        pl.use_smooth = True
    sol = po.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = 0.002
    bpy.context.view_layer.objects.active = po
    bpy.ops.object.select_all(action="DESELECT")
    po.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Sol")
    po.data.materials.append(mat("Peci", C.get("peci", "#111111"), 0.95))
    HEAD_EXTRAS.append(po)

if SPEC.get("mustache"):
    mz = L["mouth_z"]
    bvh_h = BVHTree.FromObject(hmesh, bpy.context.evaluated_depsgraph_get())
    verts, faces = [], []
    n = 16
    for i in range(n + 1):
        t = -1 + 2 * i / n
        x = t * 0.024 * S
        z = mz + (0.0105 - 0.004 * t * t) * S
        z = mz + (0.0112 - 0.0055 * t * t) * S
        wdt = (0.0088 - 0.0035 * t * t) * S
        for dz, lift in ((wdt / 2, 0.0008), (-wdt / 2, 0.0008), (-wdt / 2, 0.0038), (wdt / 2, 0.0040)):
            h = bvh_h.ray_cast(Vector((x, -0.3, z + dz)), Vector((0, 1, 0)))
            p = (h[0] + h[1] * lift * S) if h[0] is not None else Vector((x, -0.1 * S, z + dz))
            verts.append(p)
    for i in range(n):
        a, b = 4 * i, 4 * (i + 1)
        for q in range(4):
            q2 = (q + 1) % 4
            faces.append((a + q, a + q2, b + q2, b + q))
    faces += [(0, 1, 2, 3), (4 * n + 3, 4 * n + 2, 4 * n + 1, 4 * n)]
    mm = bpy.data.meshes.new("Mustache")
    mm.from_pydata(verts, [], faces)
    mo = bpy.data.objects.new("Mustache", mm)
    mo.location = HC
    bpy.context.collection.objects.link(mo)
    sub_ = mo.modifiers.new("s", "SUBSURF")
    sub_.levels = 1
    bpy.context.view_layer.objects.active = mo
    bpy.ops.object.select_all(action="DESELECT")
    mo.select_set(True)
    bpy.ops.object.modifier_apply(modifier="s")
    for pl in mm.polygons:
        pl.use_smooth = True
    mo.data.materials.append(MATS["brow"])
    HEAD_EXTRAS.append(mo)

if SPEC.get("beard"):
    # full beard: a shell over the jaw, cheeks and chin, joined to the sideburns, open around the lips;
    # longer at the chin (the offset runs along the normals, so under the chin it hangs down)
    BD_ = SPEC["beard"] if isinstance(SPEC["beard"], dict) else {}
    blen, bfull = BD_.get("len", 1.0), BD_.get("full", 1.0)
    RX, RY, RZ = HEAD["R"]
    mz = L["mouth_z"]
    cz = L["chin_z"]
    beard_m = mat("HairBeard", C.get("beard", C.get("hair", "#16110d")), 0.7, vcol=True)

    def beard_mask(co):
        fy = -co.y / RY
        side = min(1.0, abs(co.x) / RX)
        top = (mz + (0.012 + 0.010 * bfull) * S) * (1 - smoothstep(0.50, 0.90, side)) + (ez - 0.012 * S) * smoothstep(0.50, 0.90, side)
        top -= 0.010 * S * math.exp(-((side - 0.45) / 0.15) ** 2)          # the cheek line dips between chin and sideburn
        m_ = smoothstep(top + 0.004 * S, top - 0.006 * S, co.z)
        m_ *= smoothstep(0.045 * S, 0.020 * S, co.y)                  # stop behind the jaw angle
        m_ *= smoothstep(cz - 0.050 * S, cz - 0.030 * S, co.z)       # down to the throat
        lip = ((co.x / (0.0215 * S)) ** 2 + ((co.z - mz) / (0.0105 * S)) ** 2)
        m_ *= 1 - (1 - smoothstep(0.75, 1.15, lip)) * smoothstep(0.35, 0.6, fy)
        # chin: longer
        chin = smoothstep(mz - 0.006 * S, cz - 0.010 * S, co.z) * math.exp(-(co.x / (0.030 * S)) ** 2) * smoothstep(0.1, 0.5, fy)
        return m_ * (1 + 2.6 * blen * chin)

    beard = head_shell("Beard", 0.0046 * S, beard_mask, beard_m, tuck=0.0003, keep=0.05)
    bc_ = beard.data.color_attributes["Col"]
    for i, v in enumerate(beard.data.vertices):
        # fine strands and darker roots at the edge
        k = beard_mask(v.co - v.normal * 0.0)
        g = 0.82 + 0.10 * math.sin(v.co.x * 900 / S + v.co.z * 140 / S) + 0.12 * min(1.0, k)
        bc_.data[i].color = (g, g, g, 1)
    HEAD_EXTRAS.append(beard)

if SPEC.get("imamah"):
    # wrapped turban: a shell ray-cast from inside the head, a dome on top and a thick band of wraps
    # that sits on the forehead, above the ears and low at the back
    IM = SPEC["imamah"] if isinstance(SPEC["imamah"], dict) else {}
    bulk = IM.get("bulk", 1.0)
    bvh_h = BVHTree.FromObject(hmesh, bpy.context.evaluated_depsgraph_get())
    c0 = Vector((0, 0.006 * S, ez + 0.010 * S))

    def head_hit(th, ph):
        d = Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
        h = bvh_h.ray_cast(c0 + d * 0.5, -d)
        return (h[0] if h[0] is not None else c0 + d * 0.09 * S), d

    def z_bottom(ph):
        fr = -math.sin(ph)                   # +1 front, -1 back
        sd = math.cos(ph) ** 2
        return ez + (0.034 * (1 + fr) / 2 + (-0.004) * (1 - fr) / 2) * S * (1 - sd) + (ez + 0.022 * S - ez) * sd

    nphi, nt = 72, 34
    rows = []
    cols = []
    for j in range(nphi):
        ph = 2 * math.pi * j / nphi
        zb = z_bottom(ph)
        lo, hi = 0.05, 2.4
        for _ in range(30):
            mid = (lo + hi) / 2
            if head_hit(mid, ph)[0].z > zb:
                lo = mid
            else:
                hi = mid
        thmax = lo
        col_ = []
        for k in range(nt):
            t = (k + 1) / nt
            th = thmax * t ** 0.85
            p, d = head_hit(th, ph)
            band = smoothstep(0.42, 0.70, t)
            off = (0.014 + 0.026 * bulk * band) * S + 0.010 * bulk * S * math.exp(-((t - 0.62) / 0.14) ** 2)
            off *= 1 - 0.45 * smoothstep(0.93, 1.0, t)               # rolled lower edge tucks in
            # wraps crossing diagonally over the band and the dome
            w = math.sin(2 * math.pi * (3.2 * t) + 2.0 * ph + 0.5 * math.sin(2 * ph))
            rid = (abs(w) ** 0.6) * (0.0075 * S) * smoothstep(0.36, 0.60, t)
            off += rid
            col_.append(0.62 + 0.38 * abs(w) ** 0.6 if t > 0.36 else 0.95)
            # outward along the ray, but lift the dome a touch so it is not skin-tight
            q = p + d * off + Vector((0, 0, 0.010 * S * (1 - band)))
            rows.append(q)
        cols.append(col_)
    verts = [Vector((0, 0.006 * S, max(v.z for v in rows) + 0.002 * S))] + rows
    faces = []
    for j in range(nphi):
        j2 = (j + 1) % nphi
        faces.append((0, 1 + j * nt, 1 + j2 * nt))
        for k in range(nt - 1):
            a0, a1 = 1 + j * nt + k, 1 + j2 * nt + k
            faces.append((a0, a0 + 1, a1 + 1, a1))
    im_m = mat("HairWrap", C.get("imamah", "#efe9dc"), 0.95, vcol=True)
    imm = bpy.data.meshes.new("Imamah")
    imm.from_pydata(verts, [], faces)
    imm.validate()
    imo = bpy.data.objects.new("Imamah", imm)
    imo.location = HC
    bpy.context.collection.objects.link(imo)
    for pl in imm.polygons:
        pl.use_smooth = True
    # make faces point outward
    bm_ = bmesh.new()
    bm_.from_mesh(imm)
    bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
    bm_.to_mesh(imm)
    bm_.free()
    ca = imm.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    ca.data[0].color = (0.95, 0.95, 0.95, 1)
    for j in range(nphi):
        for k in range(nt):
            g = cols[j][k]
            ca.data[1 + j * nt + k].color = (g, g, g, 1)
    sol = imo.modifiers.new("Sol", "SOLIDIFY")
    sol.thickness = 0.003 * S
    sol.offset = -1.0
    bpy.context.view_layer.objects.active = imo
    bpy.ops.object.select_all(action="DESELECT")
    imo.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Sol")
    imo.data.materials.append(im_m)
    HEAD_EXTRAS.append(imo)

if SPEC.get("hijab"):
    hij_m = mat("Hijab", C["hijab"], 0.92)
    RX, RY, RZ = HEAD["R"]

    def hood_mask(co):
        # face opening: an oval from mid-forehead to under the chin, cheek to cheek
        fy = max(0.0, -co.y / RY)
        ox = co.x / (0.061 * S)
        oz = (co.z - (ez - 0.030 * S)) / (0.079 * S)
        e = ox * ox + oz * oz
        inside = smoothstep(0.30, 0.65, fy) * (1 - smoothstep(0.80, 1.05, e))
        return 1 - inside

    hood = head_shell("Hood", 0.010 * S, hood_mask, hij_m, keep=0.08)
    # puff the hood a little at the crown and the back of the head (fabric over a bun)
    for v in hood.data.vertices:
        if v.co.y > 0:
            v.co += Vector((0, 0.005 * S, 0.002 * S)) * smoothstep(-0.02 * S, 0.06 * S, v.co.z) * min(1.0, v.co.y / (0.06 * S))
    HEAD_EXTRAS.append(hood)

# ---------------------------------------------------------------------------
# 11. Armature (rest = hanging pose)
# ---------------------------------------------------------------------------
arm_data = bpy.data.armatures.new("Rig")
rig = bpy.data.objects.new("Rig", arm_data)
bpy.context.collection.objects.link(rig)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones
FWD = Vector((0, -1, 0))
for name, (h, t, parent) in BONES.items():
    b = eb.new(name)
    b.head = bpt(h, "R")
    b.tail = bpt(t, "R")
    b.align_roll(Vector((0, 0, 1)) if name.startswith("Foot") else FWD)
for name, (h, t, parent) in BONES.items():
    if parent:
        eb[name].parent = eb[parent]
bpy.ops.object.mode_set(mode="OBJECT")


def bind(obj, wts):
    for b in BONES:
        if b not in obj.vertex_groups:
            obj.vertex_groups.new(name=b)
    for i, w in enumerate(wts):
        for b, x in w.items():
            obj.vertex_groups[b].add([i], x, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    obj.parent = rig


for o in SKINNED:
    bind(o, SK_W[o.name])
for o, fn in DRAPES:
    bind(o, [fn(v.co) for v in o.data.vertices])
# collars/buttons/pocket follow the shirt: weights from the nearest shirt vertex
if top_obj is not None and EXTRA_CHEST:
    from mathutils.kdtree import KDTree
    tw = SK_W["Top"]
    # only torso-weighted shirt vertices: on a narrow (child) body the neckline sits close to the
    # sleeves, and a collar vertex must never follow an arm
    _torso = [i for i in range(len(top_obj.data.vertices))
              if not any(b.startswith(("UpperArm", "LowerArm", "Hand")) and x_ > 0.3 for b, x_ in tw[i].items())]
    kd = KDTree(len(_torso))
    for i in _torso:
        kd.insert(top_obj.data.vertices[i].co, i)
    kd.balance()
    for o in EXTRA_CHEST:
        wl = []
        for v in o.data.vertices:
            _, i, _ = kd.find(o.matrix_world @ v.co)
            wl.append(tw[i])
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bind(o, wl)


def parent_to_bone(objs, bone_name):
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        rig.select_set(True)
        bpy.context.view_layer.objects.active = rig
        rig.data.bones.active = rig.data.bones[bone_name]
        bpy.ops.object.parent_set(type="BONE", keep_transform=True)


# join rigid head parts that carry no shape keys into one mesh
lashes = [o for o in HEAD["parts"] if o.name.startswith("Lash")]
brows = [o for o in HEAD["parts"] if o.name.startswith("Brow")]
gaze = [o for o in HEAD["parts"] if o.name.startswith(("Iris", "Pupil"))]
plain = [o for o in HEAD["parts"] if o.data.shape_keys is None and not o.name.startswith(("Lash", "Iris", "Pupil"))] + HEAD_EXTRAS
bpy.ops.object.select_all(action="DESELECT")
for o in plain:
    o.select_set(True)
bpy.context.view_layer.objects.active = plain[0]
bpy.ops.object.join()
head_plain = bpy.context.active_object
head_plain.name = "HeadParts"
if "Col" in head_plain.data.color_attributes:
    ca_ = head_plain.data.color_attributes
    ca_.active_color = ca_["Col"]
    ca_.render_color_index = ca_.find("Col")


# lashes: one mesh with a blink key that follows the closing lid
E = HEAD["eyes"]
eye_r = 0.0122 * S * (1 + 0.05 * KID) * EYE_S
for lo in lashes:
    lo.shape_key_add(name="Basis")
    k = lo.shape_key_add(name="blink", from_mix=False)
    for i, v in enumerate(lo.data.vertices):
        c = E[1 if v.co.x > 0 else -1]
        dx = v.co.x - c.x
        z = c.z - 0.0042 * S + (v.co.z - c.z - 0.006 * S) * 0.15
        rr = (eye_r + 0.0016 * S) ** 2 - dx * dx - (z - c.z) ** 2
        y = c.y - math.sqrt(max(rr, 0.0)) - 0.0008 * S - (v.co.y - (c.y - eye_r)) * 0.3
        k.data[i].co = Vector((v.co.x, y, z))
    k2 = lo.shape_key_add(name="down", from_mix=False)
    for i, v in enumerate(lo.data.vertices):
        k2.data[i].co = v.co + (k.data[i].co - v.co) * 0.30
# gaze: iris and pupil turn down about the eye centre (driven at runtime from the head/neck pitch)
GAZE_DOWN = math.radians(11)
for go in gaze:
    # each cap was made at its eye centre, so its mesh coordinates are already about that centre
    go.shape_key_add(name="Basis")
    k = go.shape_key_add(name="down", from_mix=False)
    cs, sn = math.cos(GAZE_DOWN), math.sin(GAZE_DOWN)
    for i, v in enumerate(go.data.vertices):
        w_ = v.co
        k.data[i].co = Vector((w_.x, w_.y * cs - w_.z * sn, w_.y * sn + w_.z * cs))
for group, nm in ((lashes, "Lashes"), (brows, "Brows"), (gaze, "Gaze")):
    bpy.ops.object.select_all(action="DESELECT")
    for o in group:
        o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = nm
lash_o = bpy.data.objects["Lashes"]
brow_o = bpy.data.objects["Brows"]

parent_to_bone([HEAD["head"], head_plain, lash_o, brow_o, bpy.data.objects["Gaze"]], "Head")
for s in "LR":
    parent_to_bone(EXTRA_FOOT[s], f"Foot_{s}")
    parent_to_bone(EXTRA_SHIN[s], f"LowerLeg_{s}")
    parent_to_bone(EXTRA_FORE[s], f"LowerArm_{s}")

# ---------------------------------------------------------------------------
# 12. Clips
# ---------------------------------------------------------------------------
clips.build_clips(rig, H, P["pelvis"].z, P["knee_L"].z)
for pb in rig.pose.bones:
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)

if PREVIEW:
    scn = bpy.context.scene
    scn.render.engine = "BLENDER_EEVEE"
    scn.render.resolution_x, scn.render.resolution_y = 520, 940
    scn.eevee.taa_render_samples = 24
    world = bpy.data.worlds.new("w")
    scn.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.58, 0.62, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    tgt = Vector((0, 0, H * 0.52))

    def light(loc, energy, size=1.0):
        l_ = bpy.data.lights.new("l", "AREA")
        l_.energy = energy
        l_.size = size
        ob = bpy.data.objects.new("l", l_)
        scn.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = (tgt - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    light((1.5, -2.5, 2.6), 400, 2.0)
    light((-2.0, -1.5, 1.8), 150, 2.5)
    light((0.0, 2.5, 2.2), 200, 2.0)
    cam_d = bpy.data.cameras.new("c")
    cam_d.lens = 50
    cam = bpy.data.objects.new("c", cam_d)
    scn.collection.objects.link(cam)
    scn.camera = cam
    shots = [("front", 0, tgt, 3.6), ("q", 35, tgt, 3.6), ("side", 90, tgt, 3.6),
             ("face", 25, HC + Vector((0, 0, -0.01)), 0.75), ("torso", 30, Vector((0, 0, 0.72 * H)), 1.6)]
    if os.environ.get("QUICK"):
        shots = [s_ for s_ in shots if s_[0] == "face"]
    for nm, ang, tg, dist_ in shots:
        a = math.radians(ang)
        cam.location = tg + Vector((math.sin(a) * dist_, -math.cos(a) * dist_, 0.05 * dist_))
        cam.rotation_euler = (tg - cam.location).to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = f"{PREVIEW}_{nm}.png"
        bpy.ops.render.render(write_still=True)
    # a posed check: 'give' pose mid-clip
    act = bpy.data.actions.get(SPEC.get("preview_clip", "give"))
    if act:
        rig.animation_data.action = act
        scn.frame_set(int(act.frame_range[1]))
        a = math.radians(35)
        cam.location = tgt + Vector((math.sin(a) * 3.6, -math.cos(a) * 3.6, 0.18))
        cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = f"{PREVIEW}_pose.png"
        bpy.ops.render.render(write_still=True)
        rig.animation_data.action = None
        for pb in rig.pose.bones:
            pb.rotation_euler = (0, 0, 0)
            pb.location = (0, 0, 0)
    # close-up checks of posed clips: the hands (front, a little above) and the neck (side)
    for cname in SPEC.get("preview_checks", []):
        act = bpy.data.actions.get(cname)
        if not act:
            continue
        rig.animation_data.action = act
        scn.frame_set(int((act.frame_range[0] + act.frame_range[1]) / 2))
        bpy.context.view_layer.update()
        hm = (rig.matrix_world @ rig.pose.bones["Hand_L"].head + rig.matrix_world @ rig.pose.bones["Hand_R"].head) / 2
        hd = rig.matrix_world @ rig.pose.bones["Head"].head
        for nm, ang, tg, dist_, up_ in (("hands", 15, hm, 0.55, 0.35), ("neck", 80, hd + Vector((0, -0.02, -0.02)), 0.8, 0.05), ("face", 20, hd + Vector((0, -0.03, 0.06)), 0.55, -0.1), ("body", 40, (rig.matrix_world @ rig.pose.bones["Hips"].head) + Vector((0, 0, 0.15 * H)), 3.0, 0.15)):
            a = math.radians(ang)
            cam.location = tg + Vector((math.sin(a) * dist_, -math.cos(a) * dist_, up_ * dist_))
            cam.rotation_euler = (tg - cam.location).to_track_quat("-Z", "Y").to_euler()
            scn.render.filepath = f"{PREVIEW}_{cname}_{nm}.png"
            bpy.ops.render.render(write_still=True)
        rig.animation_data.action = None
        for pb in rig.pose.bones:
            pb.rotation_euler = (0, 0, 0)
            pb.location = (0, 0, 0)

bpy.ops.object.select_all(action="SELECT")
for o in bpy.context.scene.objects:
    if o.type in ("LIGHT", "CAMERA"):
        o.select_set(False)
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=True, export_animations=True,
    export_animation_mode="ACTIONS", export_skins=True, export_morph=True, export_yup=True,
    export_colors=True, export_attributes=False,
)
print("EXPORTED", OUT)
