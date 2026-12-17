"""
Generate a low-poly humanoid with a simple rig and baked clips, export as GLB.

Run headless:
  blender -b --factory-startup -P blender/make_humanoid.py -- out/humanoid.glb

Units: meters. Character height ~1.75 m. Y is forward, Z is up (Blender);
glTF export converts to Y-up automatically.
"""
import bpy
import math
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "humanoid.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- helpers ----------------------------------------------------------
def make_material(name, rgba):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = rgba
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
    return m


def prim_sphere(loc, scale):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=loc, segments=20, ring_count=10)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return o


def prim_box(loc, scale):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return o


def prim_limb(p1, p2, radius):
    """Cylinder from p1 to p2."""
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    length = d.length
    bpy.ops.mesh.primitive_cylinder_add(
        radius=radius, depth=length, vertices=12, location=(p1 + p2) / 2
    )
    o = bpy.context.active_object
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(rotation=True)
    return o


# ---------- body parts -------------------------------------------------------
skin = make_material("Skin", (0.78, 0.55, 0.40, 1))
cloth = make_material("Cloth", (0.92, 0.92, 0.88, 1))   # white koko
pants = make_material("Pants", (0.12, 0.14, 0.18, 1))

parts = []

# Torso & head
torso = prim_box((0, 0, 1.22), (0.34, 0.20, 0.46)); torso.data.materials.append(cloth); parts.append(torso)
head = prim_sphere((0, 0, 1.62), (0.11, 0.12, 0.13)); head.data.materials.append(skin); parts.append(head)
neck = prim_limb((0, 0, 1.44), (0, 0, 1.52), 0.045); neck.data.materials.append(skin); parts.append(neck)

# Arms (shoulder -> elbow -> wrist) mirrored
SHOULDER = 0.20
for side, sx in (("L", 1), ("R", -1)):
    sh = (sx * SHOULDER, 0, 1.42)
    el = (sx * 0.24, 0, 1.13)
    wr = (sx * 0.27, 0, 0.86)
    ua = prim_limb(sh, el, 0.05); ua.data.materials.append(cloth); parts.append(ua)
    la = prim_limb(el, wr, 0.043); la.data.materials.append(cloth); parts.append(la)
    hand = prim_sphere((wr[0], wr[1], wr[2] - 0.03), (0.045, 0.035, 0.065)); hand.data.materials.append(skin); parts.append(hand)

# Legs (hip -> knee -> ankle) mirrored
for side, sx in (("L", 1), ("R", -1)):
    hp = (sx * 0.10, 0, 0.95)
    kn = (sx * 0.10, 0, 0.50)
    an = (sx * 0.10, 0, 0.09)
    ul = prim_limb(hp, kn, 0.075); ul.data.materials.append(pants); parts.append(ul)
    ll = prim_limb(kn, an, 0.06); ll.data.materials.append(pants); parts.append(ll)
    foot = prim_box((sx * 0.10, -0.06, 0.05), (0.09, 0.22, 0.05)); foot.data.materials.append(pants); parts.append(foot)

# Join into one mesh
bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.active_object
body.name = "Body"

# ---------- armature ---------------------------------------------------------
arm_data = bpy.data.armatures.new("Rig")
rig = bpy.data.objects.new("Rig", arm_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None):
    b = eb.new(name)
    b.head = head
    b.tail = tail
    if parent:
        b.parent = eb[parent]
    b.use_connect = False
    return b


bone("Hips", (0, 0, 0.95), (0, 0, 1.08))
bone("Spine", (0, 0, 1.08), (0, 0, 1.42), "Hips")
bone("Head", (0, 0, 1.45), (0, 0, 1.75), "Spine")
for side, sx in (("L", 1), ("R", -1)):
    bone(f"UpperArm.{side}", (sx * 0.20, 0, 1.42), (sx * 0.24, 0, 1.13), "Spine")
    bone(f"LowerArm.{side}", (sx * 0.24, 0, 1.13), (sx * 0.27, 0, 0.86), f"UpperArm.{side}")
    bone(f"UpperLeg.{side}", (sx * 0.10, 0, 0.95), (sx * 0.10, 0, 0.50), "Hips")
    bone(f"LowerLeg.{side}", (sx * 0.10, 0, 0.50), (sx * 0.10, 0, 0.09), f"UpperLeg.{side}")

bpy.ops.object.mode_set(mode="OBJECT")

# Parent mesh to armature with automatic weights
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")

# ---------- animation clips --------------------------------------------------
FPS = 30
bpy.context.scene.render.fps = FPS


def key_pose(frame, pose):
    """pose: {bone_name: (rx, ry, rz)} in radians."""
    for bname, rot in pose.items():
        pb = rig.pose.bones[bname]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = rot
        pb.keyframe_insert("rotation_euler", frame=frame)


def new_clip(name):
    action = bpy.data.actions.new(name)
    if not rig.animation_data:
        rig.animation_data_create()
    rig.animation_data.action = action
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
    return action


def reset_pose():
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)


def finish_clip(frames):
    rig.animation_data.action.frame_range = (1, frames)
    rig.animation_data.action.use_fake_user = True
    rig.animation_data.action = None
    reset_pose()


# idle: breathing + slight arm sway, 4 s loop
idle_len = 4 * FPS
new_clip("idle")
for f in range(1, idle_len + 1, 15):
    t = (f - 1) / idle_len * 2 * math.pi
    key_pose(f, {
        "Spine": (0.02 * math.sin(t), 0, 0),
        "Head": (-0.02 * math.sin(t), 0, 0),
        "UpperArm.L": (0.06 * math.sin(t), 0, 0.08),
        "UpperArm.R": (0.06 * math.sin(t), 0, -0.08),
    })
# make it loop cleanly
key_pose(idle_len + 1, {"Spine": (0, 0, 0), "Head": (0, 0, 0), "UpperArm.L": (0, 0, 0.08), "UpperArm.R": (0, 0, -0.08)})
finish_clip(idle_len + 1)

# walk: 1 s cycle
walk_len = 1 * FPS
new_clip("walk")
for f in range(1, walk_len + 2, 4):
    t = (f - 1) / walk_len * 2 * math.pi
    key_pose(f, {
        "UpperLeg.L": (0.45 * math.sin(t), 0, 0),
        "UpperLeg.R": (-0.45 * math.sin(t), 0, 0),
        "LowerLeg.L": (max(0, -0.5 * math.sin(t)) * 1.0, 0, 0),
        "LowerLeg.R": (max(0, 0.5 * math.sin(t)) * 1.0, 0, 0),
        "UpperArm.L": (-0.35 * math.sin(t), 0, 0.08),
        "UpperArm.R": (0.35 * math.sin(t), 0, -0.08),
        "Spine": (0.03, 0, 0),
    })
finish_clip(walk_len + 1)

# pray (sitting-standing posture approximated: arms forward, head bowed), hold 3 s
pray_len = 3 * FPS
new_clip("pray")
key_pose(1, {"Spine": (0.25, 0, 0), "Head": (0.35, 0, 0),
             "UpperArm.L": (-0.9, 0, 0.35), "UpperArm.R": (-0.9, 0, -0.35),
             "LowerArm.L": (-1.4, 0, 0), "LowerArm.R": (-1.4, 0, 0)})
key_pose(pray_len, {"Spine": (0.25, 0, 0), "Head": (0.35, 0, 0),
                    "UpperArm.L": (-0.9, 0, 0.35), "UpperArm.R": (-0.9, 0, -0.35),
                    "LowerArm.L": (-1.4, 0, 0), "LowerArm.R": (-1.4, 0, 0)})
finish_clip(pray_len)

# ---------- export -----------------------------------------------------------
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_skins=True,
    export_yup=True,
)
print("EXPORTED", OUT)
