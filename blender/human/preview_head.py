import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Vector
import importlib, head, materials
importlib.reload(head); importlib.reload(materials)

out = sys.argv[sys.argv.index("--") + 1]
kind = sys.argv[sys.argv.index("--") + 2] if len(sys.argv) > sys.argv.index("--") + 2 else "adult"
bpy.ops.wm.read_factory_settings(use_empty=True)
mats = materials.palette({"skin": "#b07a55"})
spec = {"adult": head.HeadSpec(1.0), "kid": head.HeadSpec(0.95, kid=1.0), "female": head.HeadSpec(0.97, female=1.0)}[kind]
res = head.build_head(spec, Vector((0, 0, 1.6)), mats)
for o in res["parts"]:
    o.select_set(False)
scn = bpy.context.scene
scn.render.engine = "BLENDER_EEVEE"
scn.render.resolution_x, scn.render.resolution_y = 600, 700
scn.eevee.taa_render_samples = 32
world = bpy.data.worlds.new("w"); scn.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.58, 0.62, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
def light(loc, energy, size=1.0):
    l = bpy.data.lights.new("l", "AREA"); l.energy = energy; l.size = size
    o = bpy.data.objects.new("l", l); scn.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.6)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light((0.6, -1.0, 2.0), 60, 1.0)
light((-0.8, -0.6, 1.7), 20, 1.5)
light((0.0, 0.8, 1.9), 25, 0.8)
cam_d = bpy.data.cameras.new("c"); cam_d.lens = 85
cam = bpy.data.objects.new("c", cam_d); scn.collection.objects.link(cam); scn.camera = cam
target = Vector((0, 0, 1.6))
paths = []
for name, ang in (("front", 0), ("q", 35), ("side", 88)):
    a = math.radians(ang)
    cam.location = target + Vector((math.sin(a) * 0.75, -math.cos(a) * 0.75, 0.02))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scn.render.filepath = f"{out}_{name}.png"
    bpy.ops.render.render(write_still=True)
