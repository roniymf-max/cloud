"""
Build 3 RICH, LIVED-IN, UV-mapped PBR historical Blender 3D sets for Sejarah Islam: Shuhaib ar-Rumi r.a. (v2):
  1. public/models/shuhaib/makkah_house.glb  — Rich Makkah merchant courtyard (open gold dinar chest, silk bolts, mashrabiya balcony, brass ewer, arches, lanterns)
  2. public/models/shuhaib/desert_pass.glb   — Dramatic Hijaz rocky mountain pass (layered cliffs, scattered gravel/boulders, hero rock with leather dinar pouch & bronze chest key, desert shrubs)
  3. public/models/shuhaib/madinah_quba.glb  — Alive Quba / Madinah oasis village (archway, background village houses, amphora jars, dates basket, oasis stream banks, 7 curved date palms with separate animated PalmCrown_* meshes!)
Every mesh gets clean triplanar world-space box UVs so Poly Haven 1K photographic PBR textures map crisply with zero stretching!
Run:
  blender -b --python blender/scenes/build_shuhaib_sets.py
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/home/antigravity/roniymf-max/cloud/public/models/shuhaib"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def shade_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_box_uv(obj, uv_scale=0.45):
    """Apply clean world-space triplanar box UV projection so photographic PBR textures never stretch."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    mat_w = obj.matrix_world
    for f in bm.faces:
        n = (mat_w.to_3x3() @ f.normal).normalized()
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = mat_w @ loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(me)
    bm.free()


def make_mat(name, color, roughness=0.75, metallic=0.0, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.015, uv_scale=0.45):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = min(bevel, min(size) * 0.22)
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def add_cyl(name, loc, rad, depth, mat, verts=20, rot=(0, 0, 0), uv_scale=0.6):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    shade_smooth(o)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def add_lathe(name, loc, profile_rz, mat, segs=24, uv_scale=0.8):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    bm.faces.new(rings[0][::-1])
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    shade_smooth(o)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def add_stratified_rock(name, loc, scale, mat, seed=1, subdivs=3, uv_scale=0.35):
    rng = random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivs, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    bm = bmesh.new()
    bm.from_mesh(o.data)
    ph1 = rng.uniform(0, 6.28)
    ph2 = rng.uniform(0, 6.28)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        strata = 1.0 + 0.09 * math.sin(z * 10.0 + ph1) + 0.07 * math.cos(x * 3.5 + y * 3.0 + ph2)
        crag = 0.88 + 0.20 * math.sin(x * 4.5 + ph1) * math.cos(y * 3.9 + ph2)
        v.co.x = x * scale[0] * strata * crag
        v.co.y = y * scale[1] * strata * crag
        v.co.z = z * scale[2] * (0.86 + 0.16 * math.cos(x * 2.5 - y * 2.2 + ph1))
        if v.co.z < -scale[2] * 0.42:
            v.co.z = -scale[2] * 0.42
    bm.to_mesh(o.data)
    bm.free()
    shade_smooth(o)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    print(f"Exported {path} ({os.path.getsize(path)/1024:.1f} KB)")


# ==============================================================================
# SET 1: RICH MAKKAH MERCHANT COURTYARD AT NIGHT (makkah_house.glb)
# ==============================================================================
def build_makkah_house():
    clear_scene()
    stone_wall = make_mat("MakkahStone", (0.78, 0.72, 0.64), roughness=0.88)
    stone_dark = make_mat("MakkahStoneTrim", (0.58, 0.52, 0.45), roughness=0.90)
    courtyard_floor = make_mat("CourtyardTile", (0.72, 0.65, 0.56), roughness=0.82)
    cedar = make_mat("CedarWood", (0.62, 0.48, 0.36), roughness=0.72)
    brass = make_mat("BrassMetal", (0.82, 0.62, 0.22), roughness=0.26, metallic=0.90)
    gold = make_mat("GoldDinar", (1.0, 0.80, 0.24), roughness=0.18, metallic=0.95)
    lamp_glow = make_mat("LampGlow", (1.0, 0.78, 0.38), roughness=0.2, emission=(1.0, 0.68, 0.24), emission_strength=5.2)
    sack_mat = make_mat("BurlapSack", (0.56, 0.45, 0.32), roughness=0.92)
    rug_red = make_mat("WovenRugRed", (0.46, 0.14, 0.12), roughness=0.90)
    rug_gold = make_mat("WovenRugGold", (0.74, 0.56, 0.26), roughness=0.85)
    silk_crimson = make_mat("SilkCrimson", (0.58, 0.11, 0.16), roughness=0.45)
    silk_emerald = make_mat("SilkEmerald", (0.11, 0.38, 0.28), roughness=0.45)
    silk_navy = make_mat("SilkNavy", (0.14, 0.24, 0.48), roughness=0.45)

    # Paved stone merchant courtyard
    add_box("CourtyardFloor", (0.0, 1.8, -0.08), (12.0, 10.0, 0.16), courtyard_floor, bevel=0.01, uv_scale=0.35)

    # Two-story Hijazi merchant mansion facade (y_bl = 3.2 -> z_three = -3.2)
    add_box("BackWallLeft", (-2.7, 3.2, 2.3), (3.6, 0.45, 4.6), stone_wall)
    add_box("BackWallRight", (2.7, 3.2, 2.3), (3.6, 0.45, 4.6), stone_wall)
    add_box("ArchLintel", (0.0, 3.2, 3.65), (2.4, 0.48, 1.9), stone_wall)
    # Stone pilasters, carved corbels & arched frame
    add_box("ArchPillarL", (-1.02, 2.94, 1.38), (0.32, 0.36, 2.76), stone_dark)
    add_box("ArchPillarR", (1.02, 2.94, 1.38), (0.32, 0.36, 2.76), stone_dark)
    add_box("ArchBeam", (0.0, 2.92, 2.72), (2.38, 0.38, 0.26), cedar)
    # Upper Hijazi mashrabiya wooden balcony window (authentic Makkah wealth!)
    add_box("MashrabiyaBase", (0.0, 2.76, 3.22), (1.75, 0.52, 0.16), cedar)
    add_box("MashrabiyaBody", (0.0, 2.78, 3.78), (1.62, 0.44, 0.96), cedar)
    add_box("MashrabiyaRoof", (0.0, 2.74, 4.30), (1.84, 0.56, 0.14), cedar)
    for gx in (-0.56, -0.28, 0.0, 0.28, 0.56):
        add_box(f"Lattice_{gx:.2f}", (gx, 2.55, 3.78), (0.05, 0.05, 0.88), stone_dark, bevel=0.004)
    # Recessed carved cedar double doors
    add_box("DoorLeft", (-0.45, 3.28, 1.30), (0.86, 0.08, 2.56), cedar)
    add_box("DoorRight", (0.45, 3.28, 1.30), (0.86, 0.08, 2.56), cedar)
    for z in (0.45, 1.28, 2.10):
        add_box(f"DoorRailL_{z:.1f}", (-0.45, 3.23, z), (0.78, 0.04, 0.10), stone_dark, bevel=0.004)
        add_box(f"DoorRailR_{z:.1f}", (0.45, 3.23, z), (0.78, 0.04, 0.10), stone_dark, bevel=0.004)
    add_cyl("DoorRingL", (-0.12, 3.20, 1.24), 0.06, 0.03, brass, rot=(math.pi / 2, 0, 0))
    add_cyl("DoorRingR", (0.12, 3.20, 1.24), 0.06, 0.03, brass, rot=(math.pi / 2, 0, 0))

    # Flanking colonnade courtyard walls & crenellated parapet
    add_box("SideWallL", (-4.4, 0.6, 1.75), (0.42, 6.2, 3.5), stone_wall)
    add_box("SideWallR", (4.4, 0.6, 1.75), (0.42, 6.2, 3.5), stone_wall)
    for y_p in (0.2, 1.8):
        add_box(f"ColL_{y_p}", (-3.7, y_p, 1.45), (0.36, 0.36, 2.9), stone_dark)
        add_box(f"ColR_{y_p}", (3.7, y_p, 1.45), (0.36, 0.36, 2.9), stone_dark)
    add_box("SideBeamL", (-3.7, 1.2, 2.95), (0.42, 4.2, 0.24), cedar)
    add_box("SideBeamR", (3.7, 1.2, 2.95), (0.42, 4.2, 0.24), cedar)
    for x in (-3.8, -2.5, -1.2, 1.2, 2.5, 3.8):
        add_box(f"Crenel_{x:.1f}", (x, 3.2, 4.76), (0.55, 0.46, 0.34), stone_dark)

    # HERO PROP: Open Merchant Treasure Chest on left (x=-1.18, y_bl=1.85 -> z_three=-1.85) brimming with GOLD DINARS!
    cx, cy = -1.18, 1.85
    add_box("TradeChestBase", (cx, cy, 0.28), (0.94, 0.56, 0.56), cedar, rot=(0, 0, 0.24))
    # Tilted open chest lid revealing the gold inside!
    add_box("TradeChestLidOpen", (cx - 0.08, cy + 0.30, 0.78), (0.96, 0.56, 0.10), cedar, rot=(-1.25, 0, 0.24))
    add_box("ChestBandL", (cx - 0.30, cy - 0.07, 0.30), (0.06, 0.59, 0.58), brass, rot=(0, 0, 0.24), bevel=0.004)
    add_box("ChestBandR", (cx + 0.30, cy + 0.07, 0.30), (0.06, 0.59, 0.58), brass, rot=(0, 0, 0.24), bevel=0.004)
    # Mound of gleaming gold dinar coins + stacked coin piles inside the open chest!
    add_stratified_rock("GoldMound", (cx, cy, 0.54), (0.40, 0.22, 0.12), gold, seed=7, subdivs=2)
    rng_g = random.Random(77)
    for gi in range(22):
        gx = cx + rng_g.uniform(-0.32, 0.32)
        gy = cy + rng_g.uniform(-0.16, 0.16)
        gz = 0.58 + rng_g.uniform(0.0, 0.07)
        add_cyl(f"Dinar_{gi}", (gx, gy, gz), 0.042, 0.016, gold, verts=12, rot=(rng_g.uniform(-0.25, 0.25), rng_g.uniform(-0.25, 0.25), 0))
    # Heavy bronze chest key resting on front edge of chest
    add_cyl("KeyHead", (cx + 0.28, cy - 0.22, 0.58), 0.032, 0.012, brass, verts=12)
    add_box("KeyShaft", (cx + 0.35, cy - 0.22, 0.58), (0.12, 0.014, 0.012), brass, bevel=0.002)

    # Stacked luxury silk bolts & second merchant crate on left-back
    add_box("SilkTable", (-2.45, 2.35, 0.26), (1.15, 0.65, 0.52), cedar, rot=(0, 0, 0.12))
    add_cyl("SilkRoll1", (-2.65, 2.32, 0.62), 0.11, 0.68, silk_crimson, rot=(math.pi / 2, 0.0, 0.18))
    add_cyl("SilkRoll2", (-2.38, 2.36, 0.62), 0.11, 0.68, silk_emerald, rot=(math.pi / 2, 0.0, 0.14))
    add_cyl("SilkRoll3", (-2.50, 2.34, 0.80), 0.10, 0.66, silk_navy, rot=(math.pi / 2, 0.0, 0.16))

    # Rich brass tray + sculpted brass ewer on low cedar table on right (x=1.42, y_bl=1.95)
    add_box("LowTableR", (1.42, 1.95, 0.22), (0.84, 0.64, 0.44), cedar, rot=(0, 0, -0.18))
    add_cyl("BrassTray", (1.42, 1.95, 0.46), 0.28, 0.025, brass, verts=24)
    ewer_prof = [(0.07, 0.0), (0.11, 0.10), (0.12, 0.18), (0.055, 0.28), (0.045, 0.36), (0.075, 0.41)]
    add_lathe("BrassEwer", (1.36, 1.95, 0.47), ewer_prof, brass)

    # Stacked spice & grain sacks on right-back
    add_stratified_rock("Sack1", (2.25, 2.45, 0.30), (0.36, 0.30, 0.36), sack_mat, seed=11, subdivs=2)
    add_stratified_rock("Sack2", (2.78, 2.52, 0.28), (0.34, 0.30, 0.34), sack_mat, seed=12, subdivs=2)
    add_stratified_rock("Sack3", (2.50, 2.48, 0.66), (0.32, 0.28, 0.30), sack_mat, seed=13, subdivs=2)

    # Stone pedestal with glowing brass oil lamp (x=1.18, y_bl=2.55 -> z_three=-2.55) + hanging doorway lantern!
    add_box("LampPedestal", (1.18, 2.55, 0.50), (0.38, 0.38, 1.00), stone_dark)
    add_cyl("LampBase", (1.18, 2.55, 1.06), 0.12, 0.12, brass)
    add_cyl("LampFlame", (1.18, 2.55, 1.20), 0.08, 0.16, lamp_glow)
    add_cyl("LampCap", (1.18, 2.55, 1.32), 0.13, 0.06, brass)
    # Hanging porch lantern under archway (0, 2.72, 2.38)
    add_cyl("HangChain", (0.0, 2.72, 2.56), 0.012, 0.32, brass, verts=8)
    add_cyl("HangLanternGlow", (0.0, 2.72, 2.34), 0.09, 0.18, lamp_glow, verts=12)
    add_cyl("HangLanternCap", (0.0, 2.72, 2.46), 0.13, 0.05, brass, verts=12)

    # Layered woven Persian/Hijazi courtyard carpet
    add_box("RugOuter", (0.0, 1.45, 0.010), (2.8, 2.1, 0.018), rug_red, bevel=0.004)
    add_box("RugBorder", (0.0, 1.45, 0.014), (2.35, 1.72, 0.016), rug_gold, bevel=0.003)
    add_box("RugInner", (0.0, 1.45, 0.018), (1.92, 1.34, 0.014), rug_red, bevel=0.003)

    export_glb("makkah_house.glb")


# ==============================================================================
# SET 2: DRAMATIC ROCKY HIJAZ MOUNTAIN PASS AMBUSH (desert_pass.glb)
# ==============================================================================
def build_desert_pass():
    clear_scene()
    rock_hi = make_mat("CliffRock", (0.76, 0.64, 0.54), roughness=0.92)
    rock_lo = make_mat("CliffRockDark", (0.52, 0.44, 0.38), roughness=0.94)
    shrub_mat = make_mat("DesertShrub", (0.28, 0.32, 0.18), roughness=0.88)
    leather = make_mat("LeatherPouch", (0.42, 0.24, 0.12), roughness=0.78)
    gold = make_mat("GoldDinar", (1.0, 0.80, 0.24), roughness=0.18, metallic=0.95)
    brass = make_mat("BrassMetal", (0.82, 0.62, 0.22), roughness=0.28, metallic=0.88)
    wood_shaft = make_mat("CedarWood", (0.45, 0.32, 0.20), roughness=0.75)
    iron = make_mat("IronBlade", (0.68, 0.70, 0.74), roughness=0.32, metallic=0.92)

    # Narrow dramatic canyon walls framing ALL sides (front, flanks & rear behind Quraisy so reverse shots have cliffs!)
    cliffs = [
        (-4.0, 2.0, 1.4, (2.4, 2.8, 3.8), rock_hi, 21),
        (-3.4, 5.2, 1.8, (2.8, 3.2, 4.8), rock_lo, 22),
        (-4.6, -1.5, 1.2, (2.4, 2.6, 3.2), rock_lo, 23),
        (4.0, 2.3, 1.4, (2.5, 2.9, 4.0), rock_hi, 24),
        (3.5, 5.5, 1.9, (2.9, 3.3, 5.0), rock_lo, 25),
        (4.6, -1.3, 1.2, (2.3, 2.5, 3.0), rock_lo, 26),
        (-2.8, 10.5, 2.2, (5.4, 3.6, 5.6), rock_lo, 27),
        (3.3, 11.2, 2.4, (5.6, 3.8, 6.0), rock_lo, 28),
        (0.2, 13.5, 1.8, (5.6, 3.2, 4.8), rock_hi, 29),
        # Rear Hijaz canyon cliffs behind Quraisy pursuers (y_bl = -6..-9 -> z_three = +6..+9) for reverse-angle shots!
        (-2.6, -7.2, 1.9, (4.4, 3.2, 4.8), rock_lo, 61),
        (2.8, -7.8, 2.1, (4.6, 3.4, 5.2), rock_hi, 62),
        (0.0, -9.2, 1.6, (4.8, 3.0, 4.2), rock_lo, 63),
    ]
    for i, (x, y, z, sc, mat, sd) in enumerate(cliffs):
        add_stratified_rock(f"Cliff_{i}", (x, y, z), sc, mat, seed=sd, subdivs=3, uv_scale=0.28)

    # Midground & foreground sandstone boulders + gravel stones along the trail
    boulders = [
        (-2.05, 1.1, 0.28, (0.68, 0.54, 0.44), rock_hi, 31),
        (-2.35, 3.4, 0.42, (0.90, 0.72, 0.64), rock_lo, 32),
        (2.05, 0.9, 0.26, (0.62, 0.50, 0.38), rock_lo, 33),
        (2.30, 3.3, 0.46, (0.92, 0.74, 0.66), rock_hi, 34),
        (-1.85, -1.8, 0.24, (0.54, 0.46, 0.36), rock_lo, 35),
        (1.90, -1.6, 0.22, (0.52, 0.44, 0.32), rock_lo, 36),
    ]
    for i, (x, y, z, sc, mat, sd) in enumerate(boulders):
        add_stratified_rock(f"Boulder_{i}", (x, y, z), sc, mat, seed=sd, subdivs=3, uv_scale=0.55)

    # Scattered desert stones & gravel along trail edges for rich ground detail
    rng_s = random.Random(303)
    for si in range(28):
        side = -1 if si % 2 == 0 else 1
        sx = side * rng_s.uniform(1.15, 2.65)
        sy = rng_s.uniform(-2.2, 5.2)
        sc = rng_s.uniform(0.08, 0.22)
        add_stratified_rock(f"Stone_{si}", (sx, sy, sc * 0.45), (sc * 1.2, sc, sc * 0.65), rock_hi if si % 3 else rock_lo, seed=310 + si, subdivs=1, uv_scale=1.2)

    # HERO STORYTELLING CUTAWAY PROP: Flat desert rock (x=0.82, y_bl=1.45 -> z_three=-1.45) holding Shuhaib's soft tied leather dinar pouch & bronze key!
    rx, ry = 0.82, 1.45
    add_stratified_rock("SacrificeRock", (rx, ry, 0.22), (0.42, 0.34, 0.28), rock_hi, seed=401, subdivs=3, uv_scale=0.85)
    # Soft slumped drawstring leather coin pouch (smooth 28-segment organic curve + tied cord collar)
    pouch_prof = [
        (0.085, 0.00), (0.118, 0.03), (0.125, 0.075), (0.112, 0.125),
        (0.082, 0.165), (0.044, 0.195), (0.048, 0.215), (0.070, 0.245), (0.056, 0.255)
    ]
    add_lathe("GoldPouch", (rx - 0.05, ry, 0.41), pouch_prof, leather, segs=28)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.047, minor_radius=0.009, location=(rx - 0.05, ry, 0.605))
    cord = bpy.context.active_object
    cord.name = "PouchCord"
    shade_smooth(cord)
    cord.data.materials.append(brass)
    # Gold dinar coins spilled beside the pouch + bronze key!
    for ci, (dx, dy) in enumerate(((0.11, -0.05), (0.16, 0.02), (0.08, 0.09), (0.14, 0.08), (0.05, -0.10))):
        add_cyl(f"RockDinar_{ci}", (rx + dx, ry + dy, 0.445), 0.028, 0.008, gold, verts=16)
    add_cyl("RockKeyRing", (rx + 0.12, ry - 0.10, 0.448), 0.026, 0.008, brass, verts=16)
    add_box("RockKeyShaft", (rx + 0.18, ry - 0.10, 0.448), (0.10, 0.012, 0.008), brass, bevel=0.002)

    # Quraisy iron-tipped desert spears planted at dramatic angles beside the pass
    for sp_name, loc, rot in (
        ("SpearL", (-1.45, 0.15, 1.15), (0.08, 0.14, 0.0)),
        ("SpearR", (1.42, 0.10, 1.15), (-0.06, -0.16, 0.0)),
    ):
        add_cyl(f"{sp_name}_Shaft", loc, 0.020, 2.35, wood_shaft, verts=10, rot=rot)
        add_cyl(f"{sp_name}_Tip", (loc[0] + rot[1] * 1.15, loc[1] - rot[0] * 1.15, 2.42), 0.036, 0.34, iron, verts=6, rot=rot)

    # Desert thorny shrubs tucked near boulders
    for i, (x, y) in enumerate(((-1.9, 1.8), (1.85, 2.4), (-2.1, 4.1), (2.2, -0.6))):
        add_stratified_rock(f"Shrub_{i}", (x, y, 0.22), (0.38, 0.34, 0.26), shrub_mat, seed=40 + i, subdivs=2)

    export_glb("desert_pass.glb")


# ==============================================================================
# SET 3: ALIVE QUBA / MADINAH OASIS VILLAGE AT GOLDEN DAWN (madinah_quba.glb)
# ==============================================================================
def add_organic_date_palm(prefix, x, y, height, trunk_mat, frond_mat, seed=1):
    """Build curved ringed date palm trunk + SEPARATE origin-pivoted PalmCrown_* mesh for live wind swaying in Three.js!"""
    rng = random.Random(seed)
    lean_x = rng.uniform(-0.35, 0.35)
    lean_y = rng.uniform(-0.25, 0.25)

    mesh = bpy.data.meshes.new(f"{prefix}_Trunk")
    bm = bmesh.new()
    rings = []
    segs_v = 16
    segs_r = 12
    top_center = Vector((x, y, height))
    for i in range(segs_v + 1):
        frac = i / segs_v
        cx = x + lean_x * (frac ** 1.5)
        cy = y + lean_y * (frac ** 1.5)
        cz = frac * height
        if i == segs_v:
            top_center = Vector((cx, cy, cz))
        ring_bump = 1.0 + 0.06 * math.sin(frac * math.pi * 24.0)
        rad = (0.21 * (1.0 - 0.40 * frac) + 0.05 * ((1.0 - frac) ** 4)) * ring_bump
        ring = []
        for s in range(segs_r):
            a = (s / segs_r) * math.pi * 2.0
            ring.append(bm.verts.new((cx + rad * math.cos(a), cy + rad * math.sin(a), cz)))
        rings.append(ring)
    for i in range(segs_v):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs_r):
            ns = (s + 1) % segs_r
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    bm.to_mesh(mesh)
    bm.free()
    tobj = bpy.data.objects.new(f"{prefix}_Trunk", mesh)
    bpy.context.collection.objects.link(tobj)
    shade_smooth(tobj)
    tobj.data.materials.append(trunk_mat)
    apply_box_uv(tobj, uv_scale=0.8)

    # Crown built around local origin (0,0,0) and placed at top_center so rotating PalmCrown_* sways naturally!
    fmesh = bpy.data.meshes.new(f"PalmCrown_{prefix}")
    fbm = bmesh.new()
    tiers = [(9, 2.25, 0.48, -0.62), (7, 1.65, 0.78, -0.26)]
    for count, flen, lift, droop in tiers:
        for fi in range(count):
            ang = (fi / count) * math.pi * 2.0 + rng.uniform(-0.15, 0.15)
            dx, dy = math.cos(ang), math.sin(ang)
            px, py = -dy, dx
            steps = 7
            prev_l = prev_c = prev_r = None
            for st in range(steps + 1):
                u = st / steps
                dist = u * flen
                z_off = lift * math.sin(u * math.pi * 0.78) + droop * (u ** 2.2)
                w = 0.36 * (math.sin(u * math.pi) ** 0.75) * (1.0 - 0.18 * u)
                edge_drop = -0.11 * w
                base_pt = Vector((dx * dist, dy * dist, z_off))
                vc = fbm.verts.new(base_pt + Vector((0, 0, 0.03)))
                vl = fbm.verts.new(base_pt + Vector((px * w, py * w, edge_drop)))
                vr = fbm.verts.new(base_pt + Vector((-px * w, -py * w, edge_drop)))
                if prev_c is not None:
                    fbm.faces.new((prev_l, prev_c, vc, vl))
                    fbm.faces.new((prev_c, prev_r, vr, vc))
                prev_l, prev_c, prev_r = vl, vc, vr
    fbm.to_mesh(fmesh)
    fbm.free()
    fobj = bpy.data.objects.new(f"PalmCrown_{prefix}", fmesh)
    bpy.context.collection.objects.link(fobj)
    fobj.location = top_center
    shade_smooth(fobj)
    fobj.data.materials.append(frond_mat)


def build_madinah_quba():
    clear_scene()
    mudbrick = make_mat("QubaClay", (0.86, 0.74, 0.58), roughness=0.88)
    mud_dark = make_mat("QubaClayTrim", (0.68, 0.56, 0.42), roughness=0.90)
    stone_bank = make_mat("MakkahStone", (0.68, 0.60, 0.50), roughness=0.88)
    palm_trunk = make_mat("CedarWood", (0.48, 0.36, 0.24), roughness=0.92)
    palm_frond = make_mat("PalmFrond", (0.20, 0.42, 0.15), roughness=0.60)
    terracotta = make_mat("Terracotta", (0.66, 0.34, 0.21), roughness=0.66)
    wood_beam = make_mat("CedarWoodBeam", (0.42, 0.30, 0.18), roughness=0.82)
    reed_mat = make_mat("OasisReed", (0.24, 0.46, 0.18), roughness=0.70)
    cloth_awning = make_mat("MarketAwning", (0.76, 0.66, 0.48), roughness=0.88)

    # Welcoming Quba / Madinah mudbrick garden archway (y_bl = 4.6 -> z_three = -4.6)
    add_box("QubaWallL", (-3.2, 4.6, 1.38), (3.8, 0.48, 2.76), mudbrick)
    add_box("QubaWallR", (3.2, 4.6, 1.38), (3.8, 0.48, 2.76), mudbrick)
    add_box("QubaArchTop", (0.0, 4.6, 2.90), (2.9, 0.52, 0.98), mudbrick)
    add_box("QubaPillarL", (-1.18, 4.34, 1.26), (0.36, 0.36, 2.52), mud_dark)
    add_box("QubaPillarR", (1.18, 4.34, 1.26), (0.36, 0.36, 2.52), mud_dark)
    add_box("QubaLintelBeam", (0.0, 4.32, 2.44), (2.68, 0.32, 0.20), wood_beam)
    # Decorative protruding roof beams cleanly embedded into Quba mudbrick wall
    for bx in (-4.4, -3.6, -2.8, -2.0, 2.0, 2.8, 3.6, 4.4):
        add_cyl(f"RoofLog_{bx:.1f}", (bx, 4.55, 2.52), 0.055, 0.62, wood_beam, verts=8, rot=(math.pi / 2, 0, 0))

    # ALIVE BACKGROUND MADINAH VILLAGE HOUSES visible through & beyond the archway!
    houses = [
        ("House1", (-1.6, 9.2, 1.65), (2.8, 2.4, 3.3), mudbrick),
        ("House2", (2.1, 10.4, 1.95), (3.2, 2.6, 3.9), mud_dark),
        ("House3", (0.1, 13.0, 2.20), (3.6, 2.8, 4.4), mudbrick),
        ("House4", (-4.8, 8.0, 1.80), (2.8, 2.4, 3.6), mud_dark),
        ("House5", (5.0, 8.4, 1.75), (2.8, 2.4, 3.5), mudbrick),
    ]
    for hname, hloc, hsz, hmat in houses:
        add_box(hname, hloc, hsz, hmat)
        # Small dark recessed window openings on village facade
        add_box(f"{hname}_Win", (hloc[0], hloc[1] - hsz[1] * 0.50, hloc[2] + 0.35), (0.42, 0.08, 0.58), wood_beam, bevel=0.004)

    # Shaded fabric pergola canopy on right of courtyard + wooden bench & woven dates basket
    add_box("PergolaPost1", (2.55, 3.65, 1.25), (0.14, 0.14, 2.50), wood_beam)
    add_box("PergolaPost2", (2.55, 2.05, 1.25), (0.14, 0.14, 2.50), wood_beam)
    add_box("PergolaRoof", (3.25, 2.85, 2.52), (1.75, 1.95, 0.06), cloth_awning, rot=(0.0, 0.08, 0.0))
    add_box("GardenBench", (2.05, 2.85, 0.24), (0.46, 1.25, 0.48), wood_beam)

    # Stone-lined oasis water channel curbs + natural river rocks along water bank
    add_box("OasisCurbNear", (-0.62, 1.4, 0.11), (0.24, 6.8, 0.24), stone_bank)
    add_box("OasisCurbFar", (-2.48, 1.4, 0.11), (0.24, 6.8, 0.24), stone_bank)
    rng_b = random.Random(505)
    for ri in range(16):
        rx = -0.45 if ri % 2 == 0 else -2.65
        ry = -1.6 + ri * 0.42 + rng_b.uniform(-0.1, 0.1)
        sc = rng_b.uniform(0.10, 0.22)
        add_stratified_rock(f"BankStone_{ri}", (rx, ry, sc * 0.45), (sc * 1.2, sc, sc * 0.7), stone_bank, seed=510 + ri, subdivs=2)
    # Lush green oasis reeds/grass tufts beside the water bank
    for ti in range(12):
        ty = -1.2 + ti * 0.52
        add_stratified_rock(f"OasisTuft_{ti}", (-2.72, ty, 0.24), (0.22, 0.22, 0.34), reed_mat, seed=540 + ti, subdivs=2)

    # Sculpted terracotta amphora jars beside the archway
    amphora_lg = [(0.11, 0.0), (0.21, 0.16), (0.24, 0.34), (0.19, 0.50), (0.09, 0.60), (0.10, 0.70), (0.14, 0.74)]
    amphora_sm = [(0.09, 0.0), (0.16, 0.12), (0.19, 0.26), (0.14, 0.38), (0.075, 0.46), (0.085, 0.54), (0.115, 0.57)]
    add_lathe("Jar1", (1.58, 3.88, 0.0), amphora_lg, terracotta)
    add_lathe("Jar2", (2.06, 3.94, 0.0), amphora_sm, terracotta)

    # 7 organic curved date palms (with animated PalmCrown_* meshes!) framing Quba & Madinah horizon
    palms = [
        ("Palm1", -2.95, 3.3, 4.7, 51),
        ("Palm2", 2.85, 3.2, 4.9, 52),
        ("Palm3", -1.95, 6.4, 5.5, 53),
        ("Palm4", 2.15, 6.8, 5.3, 54),
        ("Palm5", 4.15, 1.5, 4.5, 55),
        ("Palm6", -3.65, 6.8, 5.8, 56),
        ("Palm7", 0.65, 8.6, 5.6, 57),
    ]
    for pname, px, py, ph, sd in palms:
        add_organic_date_palm(pname, px, py, ph, palm_trunk, palm_frond, seed=sd)

    export_glb("madinah_quba.glb")


if __name__ == "__main__":
    build_makkah_house()
    build_desert_pass()
    build_madinah_quba()
    print("ALL 3 RICH UV-MAPPED SHUHAIB HISTORICAL SETS BUILT SUCCESSFULLY!")
