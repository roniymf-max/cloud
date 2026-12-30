"""
Build 3 high-detail, smooth-shaded PBR historical Blender 3D sets for Sejarah Islam: Shuhaib ar-Rumi r.a.
("Beruntunglah Perniagaan Abu Yahya!"):
  1. public/models/shuhaib/makkah_house.glb  — Makkah stone merchant courtyard at night (wealth & chest left behind)
  2. public/models/shuhaib/desert_pass.glb   — Stratified smooth-sculpted Hijaz sandstone mountain pass
  3. public/models/shuhaib/madinah_quba.glb  — Quba / Madinah archway, sculpted amphora jars & organic feathered date palms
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


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.016):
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
    return o


def add_cyl(name, loc, rad, depth, mat, verts=20, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    shade_smooth(o)
    o.data.materials.append(mat)
    return o


def add_lathe(name, loc, profile_rz, mat, segs=24):
    """Create a smooth revolved vessel (e.g. terracotta amphora jar) from (radius, z) profile points."""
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
    return o


def add_stratified_rock(name, loc, scale, mat, seed=1, subdivs=3):
    """Create realistic smooth-shaded Hijaz sandstone boulder/cliff with horizontal strata."""
    rng = random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivs, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    bm = bmesh.new()
    bm.from_mesh(o.data)
    ph1 = rng.uniform(0, 6.28)
    ph2 = rng.uniform(0, 6.28)
    for v in bm.verts:
        # Smooth organic low-frequency displacement + sandstone horizontal strata ledges
        x, y, z = v.co.x, v.co.y, v.co.z
        strata = 1.0 + 0.08 * math.sin(z * 9.0 + ph1) + 0.06 * math.cos(x * 3.5 + y * 3.0 + ph2)
        crag = 0.90 + 0.18 * math.sin(x * 4.2 + ph1) * math.cos(y * 3.8 + ph2)
        v.co.x = x * scale[0] * strata * crag
        v.co.y = y * scale[1] * strata * crag
        v.co.z = z * scale[2] * (0.88 + 0.14 * math.cos(x * 2.5 - y * 2.2 + ph1))
        if v.co.z < -scale[2] * 0.42:
            v.co.z = -scale[2] * 0.42
    bm.to_mesh(o.data)
    bm.free()
    shade_smooth(o)
    o.data.materials.append(mat)
    return o


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    print(f"Exported {path} ({os.path.getsize(path)/1024:.1f} KB)")


# ==============================================================================
# SET 1: MAKKAH MERCHANT COURTYARD AT NIGHT (makkah_house.glb)
# ==============================================================================
def build_makkah_house():
    clear_scene()
    stone_wall = make_mat("StoneWall", (0.46, 0.39, 0.31), roughness=0.88)
    stone_dark = make_mat("StoneDark", (0.31, 0.26, 0.21), roughness=0.90)
    sand_floor = make_mat("SandFloor", (0.38, 0.32, 0.25), roughness=0.85)
    cedar = make_mat("CedarWood", (0.28, 0.16, 0.09), roughness=0.68)
    brass = make_mat("Brass", (0.76, 0.56, 0.22), roughness=0.28, metallic=0.88)
    lamp_glow = make_mat("LampGlow", (1.0, 0.78, 0.38), roughness=0.2, emission=(1.0, 0.68, 0.24), emission_strength=4.8)
    sack_mat = make_mat("BurlapSack", (0.55, 0.44, 0.30), roughness=0.92)
    rug_mat = make_mat("WovenRug", (0.44, 0.16, 0.14), roughness=0.90)
    rug_gold = make_mat("RugGold", (0.70, 0.52, 0.24), roughness=0.85)

    add_box("CourtyardFloor", (0.0, 1.5, -0.08), (11.0, 9.0, 0.16), sand_floor, bevel=0.01)

    # Back Hijazi stone house wall (y_bl = 3.2 -> z_three = -3.2)
    add_box("BackWallLeft", (-2.65, 3.2, 1.9), (3.6, 0.42, 3.8), stone_wall)
    add_box("BackWallRight", (2.65, 3.2, 1.9), (3.6, 0.42, 3.8), stone_wall)
    add_box("ArchLintel", (0.0, 3.2, 3.15), (2.2, 0.46, 1.3), stone_wall)
    add_box("ArchPillarL", (-0.98, 2.96, 1.35), (0.28, 0.32, 2.70), stone_dark)
    add_box("ArchPillarR", (0.98, 2.96, 1.35), (0.28, 0.32, 2.70), stone_dark)
    add_box("ArchBeam", (0.0, 2.94, 2.66), (2.24, 0.34, 0.24), cedar)
    # Recessed wooden double doors with carved plank rails
    add_box("DoorLeft", (-0.44, 3.28, 1.28), (0.82, 0.08, 2.52), cedar)
    add_box("DoorRight", (0.44, 3.28, 1.28), (0.82, 0.08, 2.52), cedar)
    for z in (0.45, 1.25, 2.05):
        add_box(f"DoorRailL_{z:.1f}", (-0.44, 3.23, z), (0.76, 0.03, 0.09), stone_dark, bevel=0.004)
        add_box(f"DoorRailR_{z:.1f}", (0.44, 3.23, z), (0.76, 0.03, 0.09), stone_dark, bevel=0.004)
    add_cyl("DoorRingL", (-0.12, 3.21, 1.22), 0.055, 0.03, brass, rot=(math.pi / 2, 0, 0))
    add_cyl("DoorRingR", (0.12, 3.21, 1.22), 0.055, 0.03, brass, rot=(math.pi / 2, 0, 0))

    # Side courtyard walls & crenellated parapet
    add_box("SideWallL", (-4.3, 0.5, 1.45), (0.38, 5.8, 2.9), stone_wall)
    add_box("SideWallR", (4.3, 0.5, 1.45), (0.38, 5.8, 2.9), stone_wall)
    for x in (-3.6, -2.2, -0.8, 0.8, 2.2, 3.6):
        add_box(f"Crenel_{x:.1f}", (x, 3.2, 3.95), (0.55, 0.44, 0.34), stone_dark)

    # Heavy cedar merchant treasure/trade chest on left
    add_box("TradeChestBase", (-1.55, 2.35, 0.30), (0.96, 0.56, 0.56), cedar, rot=(0, 0, 0.16))
    add_box("TradeChestLid", (-1.55, 2.35, 0.62), (1.00, 0.60, 0.12), cedar, rot=(0, 0, 0.16))
    add_box("ChestBandL", (-1.85, 2.30, 0.34), (0.06, 0.60, 0.64), brass, rot=(0, 0, 0.16), bevel=0.004)
    add_box("ChestBandR", (-1.25, 2.40, 0.34), (0.06, 0.60, 0.64), brass, rot=(0, 0, 0.16), bevel=0.004)
    add_box("ChestClasp", (-1.55, 2.06, 0.54), (0.14, 0.04, 0.14), brass, rot=(0, 0, 0.16), bevel=0.004)

    # Stacked spice & grain merchant sacks on right (smooth-shaded)
    add_stratified_rock("Sack1", (1.65, 2.35, 0.28), (0.34, 0.28, 0.34), sack_mat, seed=11, subdivs=2)
    add_stratified_rock("Sack2", (2.15, 2.45, 0.26), (0.32, 0.28, 0.32), sack_mat, seed=12, subdivs=2)
    add_stratified_rock("Sack3", (1.88, 2.42, 0.62), (0.30, 0.26, 0.28), sack_mat, seed=13, subdivs=2)

    # Stone pedestal with glowing brass oil lamp
    add_box("LampPedestal", (1.18, 2.45, 0.48), (0.36, 0.36, 0.96), stone_dark)
    add_cyl("LampBase", (1.18, 2.45, 1.02), 0.11, 0.12, brass)
    add_cyl("LampFlame", (1.18, 2.45, 1.16), 0.075, 0.16, lamp_glow)
    add_cyl("LampCap", (1.18, 2.45, 1.28), 0.12, 0.06, brass)

    add_box("RugBase", (0.0, 1.55, 0.012), (2.2, 1.5, 0.02), rug_mat, bevel=0.004)
    add_box("RugBorder", (0.0, 1.55, 0.015), (1.85, 1.18, 0.016), rug_gold, bevel=0.003)

    export_glb("makkah_house.glb")


# ==============================================================================
# SET 2: ROCKY HIJAZ MOUNTAIN PASS AT NIGHT (desert_pass.glb)
# ==============================================================================
def build_desert_pass():
    clear_scene()
    rock_hi = make_mat("SandstoneHi", (0.44, 0.34, 0.25), roughness=0.92)
    rock_lo = make_mat("SandstoneLo", (0.30, 0.24, 0.19), roughness=0.94)
    rock_dark = make_mat("BasaltDark", (0.20, 0.18, 0.17), roughness=0.92)
    shrub_mat = make_mat("DesertShrub", (0.24, 0.28, 0.16), roughness=0.88)

    cliffs = [
        (-4.2, 2.2, 1.9, (2.2, 2.6, 3.2), rock_hi, 21),
        (-3.6, 5.2, 2.4, (2.5, 2.8, 4.0), rock_lo, 22),
        (-5.0, -1.2, 1.5, (2.2, 2.4, 2.6), rock_lo, 23),
        (4.1, 2.5, 2.0, (2.3, 2.6, 3.4), rock_hi, 24),
        (3.8, 5.6, 2.6, (2.6, 3.0, 4.2), rock_lo, 25),
        (4.9, -1.0, 1.4, (2.1, 2.3, 2.4), rock_dark, 26),
        (-2.8, 11.5, 3.2, (4.8, 3.2, 5.0), rock_dark, 27),
        (3.4, 12.2, 3.6, (5.2, 3.4, 5.4), rock_dark, 28),
        (0.2, 14.5, 2.6, (4.8, 2.8, 4.0), rock_lo, 29),
    ]
    for i, (x, y, z, sc, mat, sd) in enumerate(cliffs):
        add_stratified_rock(f"Cliff_{i}", (x, y, z), sc, mat, seed=sd, subdivs=3)

    boulders = [
        (-2.1, 1.2, 0.28, (0.65, 0.52, 0.42), rock_hi, 31),
        (-2.4, 3.4, 0.42, (0.85, 0.70, 0.62), rock_lo, 32),
        (2.0, 0.8, 0.24, (0.58, 0.48, 0.36), rock_lo, 33),
        (2.3, 3.2, 0.46, (0.90, 0.72, 0.64), rock_hi, 34),
        (-1.8, -1.6, 0.22, (0.50, 0.45, 0.34), rock_dark, 35),
        (1.9, -1.4, 0.20, (0.48, 0.42, 0.30), rock_dark, 36),
    ]
    for i, (x, y, z, sc, mat, sd) in enumerate(boulders):
        add_stratified_rock(f"Boulder_{i}", (x, y, z), sc, mat, seed=sd, subdivs=3)

    for i, (x, y) in enumerate(((-1.9, 1.8), (1.85, 2.4), (-2.1, 4.1))):
        add_stratified_rock(f"Shrub_{i}", (x, y, 0.22), (0.36, 0.34, 0.26), shrub_mat, seed=40 + i, subdivs=2)

    export_glb("desert_pass.glb")


# ==============================================================================
# SET 3: QUBA / OUTSKIRTS OF MADINAH AT GOLDEN DAWN (madinah_quba.glb)
# ==============================================================================
def add_organic_date_palm(prefix, x, y, height, trunk_mat, frond_mat, seed=1):
    """Build a realistic curved ringed date palm trunk with arching feathered frond blades."""
    rng = random.Random(seed)
    lean_x = rng.uniform(-0.35, 0.35)
    lean_y = rng.uniform(-0.25, 0.25)

    # 1. Smooth curved ringed trunk via bmesh tube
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
        # Subtle fibrous bark rings along trunk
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

    # 2. Organic arching feathered date palm fronds (curved 3D ribbon + tapered V-leaflets)
    fmesh = bpy.data.meshes.new(f"{prefix}_Fronds")
    fbm = bmesh.new()
    # Two tiers of fronds: 8 lower spreading + 6 upper ascending
    tiers = [(8, 2.05, 0.45, -0.55), (6, 1.55, 0.72, -0.25)]
    for count, flen, lift, droop in tiers:
        for fi in range(count):
            ang = (fi / count) * math.pi * 2.0 + rng.uniform(-0.16, 0.16)
            dx, dy = math.cos(ang), math.sin(ang)
            px, py = -dy, dx  # perpendicular horizontal vector
            # Build 7 curved ribs along the frond with tapered diamond leaf profile
            steps = 7
            prev_l = prev_c = prev_r = None
            for st in range(steps + 1):
                u = st / steps
                dist = u * flen
                z_off = lift * math.sin(u * math.pi * 0.78) + droop * (u ** 2.2)
                # Taper width: narrow at base, full in middle, pointed tip
                w = 0.34 * math.sin(u * math.pi) ** 0.75 * (1.0 - 0.18 * u)
                # V-fold droop on outer edges so frond looks organic, not a flat plank
                edge_drop = -0.10 * w
                base_pt = top_center + Vector((dx * dist, dy * dist, z_off))
                vc = fbm.verts.new(base_pt + Vector((0, 0, 0.03)))
                vl = fbm.verts.new(base_pt + Vector((px * w, py * w, edge_drop)))
                vr = fbm.verts.new(base_pt + Vector((-px * w, -py * w, edge_drop)))
                if prev_c is not None:
                    fbm.faces.new((prev_l, prev_c, vc, vl))
                    fbm.faces.new((prev_c, prev_r, vr, vc))
                prev_l, prev_c, prev_r = vl, vc, vr
    fbm.to_mesh(fmesh)
    fbm.free()
    fobj = bpy.data.objects.new(f"{prefix}_Fronds", fmesh)
    bpy.context.collection.objects.link(fobj)
    shade_smooth(fobj)
    fobj.data.materials.append(frond_mat)


def build_madinah_quba():
    clear_scene()
    mudbrick = make_mat("MudbrickWarm", (0.68, 0.54, 0.38), roughness=0.88)
    mud_dark = make_mat("MudbrickTrim", (0.52, 0.40, 0.28), roughness=0.90)
    palm_trunk = make_mat("PalmTrunk", (0.36, 0.25, 0.16), roughness=0.92)
    palm_frond = make_mat("PalmFrond", (0.18, 0.39, 0.14), roughness=0.62)
    terracotta = make_mat("Terracotta", (0.62, 0.31, 0.19), roughness=0.68)
    wood_beam = make_mat("PalmBeam", (0.30, 0.20, 0.12), roughness=0.82)

    # Welcoming Quba / Madinah mudbrick garden archway in background
    add_box("QubaWallL", (-3.1, 4.6, 1.35), (3.8, 0.45, 2.7), mudbrick)
    add_box("QubaWallR", (3.1, 4.6, 1.35), (3.8, 0.45, 2.7), mudbrick)
    add_box("QubaArchTop", (0.0, 4.6, 2.85), (2.8, 0.50, 0.95), mudbrick)
    add_box("QubaPillarL", (-1.15, 4.35, 1.25), (0.34, 0.34, 2.50), mud_dark)
    add_box("QubaPillarR", (1.15, 4.35, 1.25), (0.34, 0.34, 2.50), mud_dark)
    add_box("QubaLintelBeam", (0.0, 4.34, 2.42), (2.60, 0.30, 0.18), wood_beam)

    # Low stone oasis channel curb on left
    add_box("OasisCurbNear", (-0.62, 1.2, 0.10), (0.22, 6.2, 0.22), mud_dark)
    add_box("OasisCurbFar", (-2.45, 1.2, 0.10), (0.22, 6.2, 0.22), mud_dark)

    # Sculpted terracotta amphora water jars (revolved curved belly, narrow neck, flared rim!)
    amphora_lg = [(0.11, 0.0), (0.21, 0.16), (0.24, 0.34), (0.19, 0.50), (0.09, 0.60), (0.10, 0.70), (0.14, 0.74)]
    amphora_sm = [(0.09, 0.0), (0.16, 0.12), (0.19, 0.26), (0.14, 0.38), (0.075, 0.46), (0.085, 0.54), (0.115, 0.57)]
    add_lathe("Jar1", (1.55, 3.85, 0.0), amphora_lg, terracotta)
    add_lathe("Jar2", (2.02, 3.92, 0.0), amphora_sm, terracotta)

    # 5 organic curved date palms framing the golden Madinah sunrise
    palms = [
        ("Palm1", -2.95, 3.4, 4.6, 51),
        ("Palm2", 2.75, 3.2, 4.8, 52),
        ("Palm3", -1.95, 6.4, 5.4, 53),
        ("Palm4", 2.15, 6.8, 5.2, 54),
        ("Palm5", 4.15, 1.6, 4.4, 55),
    ]
    for pname, px, py, ph, sd in palms:
        add_organic_date_palm(pname, px, py, ph, palm_trunk, palm_frond, seed=sd)

    export_glb("madinah_quba.glb")


if __name__ == "__main__":
    build_makkah_house()
    build_desert_pass()
    build_madinah_quba()
    print("ALL 3 HIGH-DETAIL SHUHAIB HISTORICAL SETS BUILT SUCCESSFULLY!")
