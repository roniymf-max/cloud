"""Cycles preview renders for make_mh.py (checks only)."""
import bpy
import math
from mathutils import Vector


def setup(world_col=(0.5, 0.53, 0.57)):
    scn = bpy.context.scene
    scn.render.engine = "CYCLES"
    scn.cycles.device = "CPU"
    scn.cycles.samples = 20
    try:
        scn.cycles.use_denoising = True
    except Exception:
        pass
    scn.view_settings.view_transform = "AgX" if "AgX" in [i.name for i in bpy.types.ColorManagedViewSettings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    w = bpy.data.worlds.new("w")
    scn.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = world_col + (1,)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    return scn


def light(loc, target, energy, size=1.0):
    l_ = bpy.data.lights.new("l", "AREA")
    l_.energy = energy
    l_.size = size
    ob = bpy.data.objects.new("l", l_)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def cam_shot(path, target, ang_deg, dist, res=(420, 760), lens=50, elev=0.05):
    scn = bpy.context.scene
    cam = scn.camera
    if cam is None:
        cd = bpy.data.cameras.new("c")
        cam = bpy.data.objects.new("c", cd)
        scn.collection.objects.link(cam)
        scn.camera = cam
    cam.data.lens = lens
    a = math.radians(ang_deg)
    t = Vector(target)
    cam.location = t + Vector((math.sin(a) * dist, -math.cos(a) * dist, elev * dist))
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
