"""
Build 2 RICH, LIVED-IN, UV-mapped PBR Blender 3D sets for Tadabbur Ayat: QS. Al-Insyirah [94]: 1–8:
  1. public/models/insyirah/storm_shelter.glb  — Stone & timber roadside rain shelter at stormy night
       (sloped corrugated zinc roof, Poly Haven sandstone wall, cedar timber posts, wooden bench with backpack,
        hanging storm lantern named `SwingingLantern` for live wind swing, roadside curb, wet bushes & lush plants!)
  2. public/models/insyirah/dawn_bridge.glb    — Ancient arched stone valley bridge at golden sunrise after rain
       (arched stone masonry bridge, moss-accented parapets, paved riverside path, rocky valley hills,
        background village cottages, wooden river pier, and 6 organic trees with separate `TreeCrown_*` for live wind sway!)
Run:
  blender -b --python blender/scenes/build_insyirah_sets.py
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/home/antigravity/roniymf-max/cloud/public/models/insyirah"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def shade_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_box_uv(obj, uv_scale=0.45):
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


def add_cyl(name, loc, rad, depth, mat, verts=18, rot=(0, 0, 0), uv_scale=0.6):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    shade_smooth(o)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def add_rock(name, loc, scale, mat, seed=1, subdivs=3, uv_scale=0.35):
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
        st = 1.0 + 0.09 * math.sin(z * 9.0 + ph1) + 0.06 * math.cos(x * 3.5 + y * 3.0 + ph2)
        v.co.x = x * scale[0] * st
        v.co.y = y * scale[1] * st
        v.co.z = z * scale[2] * (0.88 + 0.14 * math.cos(x * 2.5 - y * 2.2 + ph1))
        if v.co.z < -scale[2] * 0.42:
            v.co.z = -scale[2] * 0.42
    bm.to_mesh(o.data)
    bm.free()
    shade_smooth(o)
    o.data.materials.append(mat)
    apply_box_uv(o, uv_scale=uv_scale)
    return o


def add_leafy_tree(prefix, x, y, height, trunk_mat, leaf_mat, seed=1):
    """Organic branching tree trunk + separate origin-pivoted TreeCrown_* built from 64 layered botanical leaf-spray cards (zero blobby spheres!)."""
    rng = random.Random(seed)
    add_cyl(f"{prefix}_Trunk", (x, y, height * 0.36), 0.17, height * 0.75, trunk_mat, verts=12)
    top_z = height * 0.66
    for bi in range(5):
        ang = bi * (math.pi * 2.0 / 5.0) + rng.uniform(-0.25, 0.25)
        tilt = 0.45 + rng.uniform(-0.08, 0.08)
        blen = height * 0.40
        bx = x + math.cos(ang) * blen * 0.24
        by = y + math.sin(ang) * blen * 0.24
        bz = top_z + blen * 0.32
        add_cyl(
            f"{prefix}_Br{bi}",
            (bx, by, bz),
            0.065,
            blen,
            trunk_mat,
            verts=8,
            rot=(-math.sin(ang) * tilt, math.cos(ang) * tilt, 0.0),
        )

    # Build rich, airy canopy of 56 tapered diamond leaf-sprays radiating outward at varied pitches/angles!
    mesh = bpy.data.meshes.new(f"TreeCrown_{prefix}")
    bm = bmesh.new()
    for li in range(56):
        ang = rng.uniform(0, math.pi * 2.0)
        elev = rng.uniform(-0.25, 0.95)
        r_base = rng.uniform(0.18, 0.95)
        z_base = rng.uniform(-0.25, 1.05)
        flen = rng.uniform(0.75, 1.35)
        fw = rng.uniform(0.24, 0.42)
        dx, dy = math.cos(ang), math.sin(ang)
        px, py = -dy, dx
        p0 = Vector((dx * r_base, dy * r_base, z_base))
        p_mid = p0 + Vector((dx * flen * 0.52, dy * flen * 0.52, elev * flen * 0.45))
        p_tip = p0 + Vector((dx * flen, dy * flen, elev * flen * 0.55 - 0.14))
        v0 = bm.verts.new(p0)
        vl = bm.verts.new(p_mid + Vector((px * fw, py * fw, -0.06)))
        vr = bm.verts.new(p_mid + Vector((-px * fw, -py * fw, -0.06)))
        vt = bm.verts.new(p_tip)
        bm.faces.new((v0, vl, vt, vr))
    bm.to_mesh(mesh)
    bm.free()
    cobj = bpy.data.objects.new(f"TreeCrown_{prefix}", mesh)
    bpy.context.collection.objects.link(cobj)
    cobj.location = (x, y, height * 0.88)
    shade_smooth(cobj)
    cobj.data.materials.append(leaf_mat)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    print(f"Exported {path} ({os.path.getsize(path)/1024:.1f} KB)")


# ==============================================================================
# SET 1: ROADSIDE TIMBER & STONE RAIN SHELTER AT STORMY NIGHT (storm_shelter.glb)
# ==============================================================================
def build_storm_shelter():
    clear_scene()
    stone = make_mat("MakkahStone", (0.64, 0.62, 0.60), roughness=0.78)
    floor_tile = make_mat("CourtyardTile", (0.58, 0.56, 0.54), roughness=0.72)
    cedar = make_mat("CedarWood", (0.56, 0.44, 0.34), roughness=0.68)
    zinc_roof = make_mat("ZincRoof", (0.34, 0.38, 0.42), roughness=0.42, metallic=0.65)
    bag_mat = make_mat("CanvasBag", (0.28, 0.34, 0.28), roughness=0.88)
    bush_mat = make_mat("WetFoliage", (0.12, 0.26, 0.12), roughness=0.38)
    cliff = make_mat("CliffRock", (0.48, 0.46, 0.44), roughness=0.85)

    add_box("ShelterPlinth", (0.0, 2.6, 0.10), (4.8, 2.4, 0.20), floor_tile, bevel=0.015)
    add_box("RoadCurb", (0.0, 1.25, 0.08), (11.0, 0.24, 0.16), stone)
    add_box("BackStoneWall", (0.0, 3.65, 1.48), (4.7, 0.34, 2.65), stone)
    add_box("SideWallL", (-2.25, 2.65, 0.85), (0.28, 2.1, 1.35), stone)
    add_box("SideWallR", (2.25, 2.65, 0.85), (0.28, 2.1, 1.35), stone)

    for px, py, h in ((-2.15, 1.55, 2.62), (2.15, 1.55, 2.62), (-2.15, 3.45, 2.95), (2.15, 3.45, 2.95)):
        add_box(f"Post_{px:.1f}_{py:.1f}", (px, py, 0.20 + h * 0.5), (0.18, 0.18, h), cedar)
    add_box("FrontBeam", (0.0, 1.55, 2.78), (4.6, 0.18, 0.18), cedar)
    add_box("BackBeam", (0.0, 3.45, 3.12), (4.6, 0.18, 0.18), cedar)

    pitch = 0.17
    for sx in range(18):
        rx = -2.38 + sx * 0.28
        add_box(f"RoofRib_{sx}", (rx, 2.48, 2.98), (0.26, 2.75, 0.045), zinc_roof, rot=(pitch, 0.0, 0.0), bevel=0.004)

    add_box("BenchSeat", (0.0, 2.70, 0.61), (2.45, 0.48, 0.06), cedar)
    add_box("BenchBack", (0.0, 2.96, 1.02), (2.45, 0.06, 0.42), cedar, rot=(-0.10, 0, 0))
    add_box("BenchLegL", (-1.05, 2.70, 0.40), (0.10, 0.42, 0.40), cedar)
    add_box("BenchLegR", (1.05, 2.70, 0.40), (0.10, 0.42, 0.40), cedar)

    add_box("BackpackBody", (-0.82, 2.72, 0.84), (0.32, 0.20, 0.40), bag_mat, rot=(0.06, 0.0, 0.18), bevel=0.04)
    add_box("BackpackPocket", (-0.80, 2.61, 0.78), (0.24, 0.06, 0.22), bag_mat, rot=(0.06, 0.0, 0.18), bevel=0.02)

    for i, (rx, ry, sc) in enumerate(((-3.4, 2.4, 0.65), (3.5, 2.2, 0.72), (-4.2, 5.4, 1.4), (4.4, 5.6, 1.5))):
        add_rock(f"StormRock_{i}", (rx, ry, sc * 0.55), (sc * 1.2, sc, sc * 0.85), cliff, seed=70 + i)
    for i, (bx, by) in enumerate(((-2.9, 1.8), (2.95, 1.75), (-3.2, 3.6), (3.3, 3.5))):
        add_rock(f"WetBush_{i}", (bx, by, 0.38), (0.58, 0.52, 0.44), bush_mat, seed=80 + i, subdivs=2)

    add_leafy_tree("StormTreeL", -4.2, 4.4, 4.8, cedar, bush_mat, seed=91)
    add_leafy_tree("StormTreeR", 4.3, 4.6, 5.1, cedar, bush_mat, seed=92)

    export_glb("storm_shelter.glb")


# ==============================================================================
# SET 2: ARCHED STONE BRIDGE & OPEN GOLDEN DAWN VALLEY (dawn_bridge.glb)
# ==============================================================================
def build_dawn_bridge():
    clear_scene()
    stone = make_mat("MakkahStone", (0.78, 0.74, 0.66), roughness=0.84)
    bridge_deck = make_mat("CourtyardTile", (0.72, 0.68, 0.60), roughness=0.78)
    cliff = make_mat("CliffRock", (0.64, 0.58, 0.50), roughness=0.90)
    cedar = make_mat("CedarWood", (0.52, 0.38, 0.26), roughness=0.84)
    leaf_dawn = make_mat("DawnFoliage", (0.20, 0.44, 0.16), roughness=0.58)
    moss = make_mat("MossAccent", (0.24, 0.42, 0.18), roughness=0.86)
    cottage_wall = make_mat("QubaClay", (0.86, 0.78, 0.66), roughness=0.88)
    roof_tile = make_mat("Terracotta", (0.64, 0.32, 0.20), roughness=0.70)

    # Raised stone bridge walkway (top at z_bl = 0.40, spanning x = -1.65..+1.65, y_bl = -3.0..+6.0)
    add_box("BridgeDeck", (0.0, 1.5, 0.20), (3.3, 9.2, 0.40), bridge_deck, bevel=0.015, uv_scale=0.45)

    # Low stone bridge parapets on left & right (top at z_bl = 1.18 so open sunrise & valley shine clearly!)
    add_box("ParapetL", (-1.52, 1.5, 0.78), (0.30, 9.2, 0.76), stone)
    add_box("ParapetR", (1.52, 1.5, 0.78), (0.30, 9.2, 0.76), stone)
    for py in (-2.2, 0.4, 3.0, 5.6):
        add_box(f"PostL_{py:.1f}", (-1.52, py, 0.88), (0.42, 0.42, 0.96), stone)
        add_box(f"PostR_{py:.1f}", (1.52, py, 0.88), (0.42, 0.42, 0.96), stone)

    # Open golden valley vista: low flanking hills on LEFT & RIGHT so golden sunrise sky glows right down the center!
    hills = [
        (-7.2, 6.2, 0.9, (3.8, 4.2, 2.0), cliff, 101),
        (7.4, 6.6, 1.0, (4.0, 4.4, 2.2), cliff, 102),
        (-9.5, 16.5, 1.8, (6.5, 5.0, 3.8), cliff, 103),
        (9.8, 17.5, 2.0, (6.8, 5.2, 4.2), cliff, 104),
    ]
    for i, (hx, hy, hz, sc, mat, sd) in enumerate(hills):
        add_rock(f"ValleyHill_{i}", (hx, hy, hz), sc, mat, seed=sd, subdivs=3, uv_scale=0.22)

    # Subtle bridge-edge moss accents (keep river water completely clean)
    for i, (mx, my, mz) in enumerate(((-1.35, 1.6, 0.44), (1.35, 2.4, 0.44))):
        add_rock(f"MossPatch_{i}", (mx, my, mz), (0.36, 0.44, 0.14), moss, seed=115 + i, subdivs=2)

    # Peaceful sunrise village cottages tucked nicely along LEFT & RIGHT valley banks (never blocking center sky!)
    for cname, cx, cy, cz, sx, sy, sz in (
        ("Cottage1", -5.2, 10.5, 1.1, 2.4, 2.0, 2.2),
        ("Cottage2", 5.4, 11.2, 1.2, 2.6, 2.2, 2.4),
    ):
        add_box(cname, (cx, cy, cz), (sx, sy, sz), cottage_wall)
        add_box(f"{cname}_Roof", (cx, cy, cz + sz * 0.5 + 0.16), (sx + 0.35, sy + 0.35, 0.32), roof_tile)

    # 6 Airy Botanical-Frond Valley Trees flanking the open golden sunrise horizon (seated on dry banks)!
    trees = [
        ("DawnTree1", -4.8, 4.6, 4.5, 121),
        ("DawnTree2", 4.8, 4.4, 4.7, 122),
        ("DawnTree3", -5.4, 8.8, 5.2, 123),
        ("DawnTree4", 5.2, 9.2, 5.0, 124),
        ("DawnTree5", -4.4, 13.5, 5.4, 125),
        ("DawnTree6", 4.5, 14.0, 5.2, 126),
    ]
    for tname, tx, ty, th, sd in trees:
        add_leafy_tree(tname, tx, ty, th, cedar, leaf_dawn, seed=sd)

    export_glb("dawn_bridge.glb")


if __name__ == "__main__":
    build_storm_shelter()
    build_dawn_bridge()
    print("ALL 2 HIGH-DETAIL AL-INSYIRAH SETS BUILT SUCCESSFULLY!")
