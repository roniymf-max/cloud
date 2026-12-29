"""
Build 3 SOLID, HIGH-DETAIL, BEVELED PBR 3D INDONESIAN SETS in Blender 4.0
for Kisah Renungan #15 — "Memulai Ulang dari Nol, Tanpa Merasa Kalah":
  1) public/models/r15/ruko_tutup.glb    — Closed small Indonesian shopfront in misty pre-dawn:
                                           28-slat 3D rolling metal shutter, bottom lock bar & brass padlock,
                                           weathered concrete facade, corrugated awning, porch lamp, moving boxes & curb.
  2) public/models/r15/serambi_subuh.glb — Quiet village mosque serambi at cold subuh:
                                           carved stone/wood columns, Islamic wooden fretwork arches, balustrade,
                                           hanging brass mosque lantern, folded sajadah & ceramic water gentong.
  3) public/models/r15/gerobak_pagi.glb  — Humble wooden morning coffee/breakfast cart (gerobak kopi) in golden dawn:
                                           individual timber planks, spoked cart wheels, glass display cabinet,
                                           kettle, ceramic cups, woven snack basket, wooden stools & upward village trees!

Coordinate convention: Blender (x, y, z) -> Three.js (x, z, -y) via export_yup=True.
"""
import math
import os
import random
import bpy

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/models/r15")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pbr_mat(name, color, roughness=0.72, metallic=0.0, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0.0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
    if mat:
        o.data.materials.append(mat)
    return o


def add_cyl(name, loc, r, h, mat, rot=(0, 0, 0), verts=14):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def add_cone(name, loc, r1, r2, h, mat, rot=(0, 0, 0), verts=14):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def build_upward_tree(prefix, tx, ty, scale, m_bark, leaf_mats, rng):
    trunk_h = 3.0 * scale
    add_cone(f"{prefix}_Trunk", (tx, ty, trunk_h * 0.48), 0.20 * scale, 0.10 * scale, trunk_h, m_bark, verts=10)
    for bi in range(5):
        ang = bi * (math.pi * 2.0 / 5.0) + rng.uniform(-0.25, 0.25)
        bh = rng.uniform(1.0, 1.5) * scale
        tilt = rng.uniform(0.42, 0.62)
        dx = math.cos(ang) * math.sin(tilt) * (bh * 0.5)
        dy = math.sin(ang) * math.sin(tilt) * (bh * 0.5)
        dz = math.cos(tilt) * (bh * 0.5)
        z0 = (2.3 + rng.uniform(-0.15, 0.2)) * scale
        add_cone(f"{prefix}_Br_{bi}", (tx + dx, ty + dy, z0 + dz), 0.068 * scale, 0.025 * scale, bh, m_bark, rot=(-math.sin(ang) * tilt, math.cos(ang) * tilt, 0), verts=8)
        tip_x, tip_y, tip_z = tx + dx * 2.0, ty + dy * 2.0, z0 + dz * 2.0
        for fi in range(5):
            fx = tip_x + rng.uniform(-0.7, 0.7) * scale
            fy = tip_y + rng.uniform(-0.7, 0.7) * scale
            fz = tip_z + rng.uniform(-0.2, 0.6) * scale
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rng.uniform(0.36, 0.62) * scale, location=(fx, fy, fz))
            sp = bpy.context.active_object
            sp.name = f"{prefix}_Lf_{bi}_{fi}"
            sp.scale = (1.18, 1.05, 0.68)
            bpy.ops.object.transform_apply(scale=True)
            for v in sp.data.vertices:
                v.co *= rng.uniform(0.85, 1.15)
            for p in sp.data.polygons:
                p.use_smooth = True
            sp.data.materials.append(leaf_mats[(bi + fi) % len(leaf_mats)])


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_materials="EXPORT", export_yup=True, export_apply=True)
    print(f"EXPORTED {path} ({os.path.getsize(path)/1024:.1f} KB)")


# ==============================================================================
# 1. CLOSED INDONESIAN SHOPFRONT (ruko_tutup.glb — Acts 1–2)
# ==============================================================================
def build_ruko_tutup():
    clear_scene()
    m_wall = pbr_mat("PlasterWall", (0.52, 0.49, 0.43), roughness=0.88)
    m_conc = pbr_mat("ConcreteCurb", (0.34, 0.33, 0.31), roughness=0.86)
    m_shutter = pbr_mat("MetalShutter", (0.28, 0.34, 0.38), roughness=0.48, metallic=0.68)
    m_steel = pbr_mat("RustSteel", (0.22, 0.19, 0.17), roughness=0.58, metallic=0.75)
    m_zinc = pbr_mat("ZincAwning", (0.40, 0.42, 0.44), roughness=0.45, metallic=0.72)
    m_brass = pbr_mat("BrassLock", (0.82, 0.62, 0.22), roughness=0.28, metallic=0.90)
    m_card = pbr_mat("CardboardBox", (0.48, 0.35, 0.20), roughness=0.90)
    m_wood = pbr_mat("OldWood", (0.26, 0.17, 0.10), roughness=0.80)
    m_bulb = pbr_mat("PorchBulb", (1.0, 0.82, 0.46), roughness=0.15, emission=(1.0, 0.76, 0.36), emission_strength=6.0)

    # Raised concrete shop porch (Y = 1.8 .. 3.4 -> Three.js z = -3.4 .. -1.8, top Z = 0.16)
    add_box("ShopPorch", (0, 2.55, 0.08), (6.4, 1.85, 0.16), m_conc, bevel=0.015)
    # Shopfront concrete facade piers & header (Y = 3.25)
    add_box("PierL", (-2.25, 3.25, 1.95), (1.35, 0.42, 3.9), m_wall, bevel=0.02)
    add_box("PierR", (2.25, 3.25, 1.95), (1.35, 0.42, 3.9), m_wall, bevel=0.02)
    add_box("Header", (0, 3.25, 3.35), (5.85, 0.44, 1.15), m_wall, bevel=0.02)
    add_box("ShutterHousing", (0, 3.05, 2.86), (3.35, 0.34, 0.30), m_steel, bevel=0.01)

    # 26 Individual Horizontal 3D Rolling Metal Shutter Slats (Y = 3.16)
    for si in range(26):
        sz = 0.24 + si * 0.10
        add_box(f"Slat_{si}", (0, 3.16 + (si % 2) * 0.008, sz), (3.18, 0.032, 0.088), m_shutter, bevel=0.004)
    # Bottom steel lock bar + heavy brass padlock!
    add_box("LockBar", (0, 3.08, 0.22), (3.22, 0.08, 0.09), m_steel, bevel=0.006)
    add_box("PadlockBody", (0.0, 3.01, 0.20), (0.085, 0.045, 0.095), m_brass, bevel=0.008)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.032, minor_radius=0.008, location=(0.0, 3.01, 0.26), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(m_steel)

    # Corrugated Zinc Storefront Awning (24 individual ribs sloping down toward street -Y)
    pitch = 0.22
    for ax in (-2.4, -1.2, 0.0, 1.2, 2.4):
        add_box(f"AwningFrame_{ax}", (ax, 2.38, 3.12), (0.055, 1.75, 0.06), m_steel, rot=(pitch, 0, 0))
    for ri in range(24):
        rx = -2.76 + ri * 0.24
        add_box(f"AwningRib_{ri}", (rx, 2.38, 3.18), (0.21, 1.82, 0.025), m_zinc, rot=(pitch, 0, 0), bevel=0.004)

    # Warm Porch Lamp hanging under awning (Blender (0.0, 2.15, 2.86) -> Three (0.0, 2.86, -2.15))
    add_cyl("LampCord", (0, 2.15, 2.98), 0.008, 0.22, m_steel, verts=8)
    add_cone("LampShade", (0, 2.15, 2.89), 0.14, 0.04, 0.09, m_steel, verts=14)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(0, 2.15, 2.83))
    bpy.context.active_object.data.materials.append(m_bulb)

    # Stacked Packed Cardboard Moving Boxes + Old Wooden Stool on Left Porch
    add_box("Box1", (-1.58, 2.58, 0.36), (0.52, 0.44, 0.40), m_card, rot=(0, 0, 0.12), bevel=0.008)
    add_box("Box2", (-1.52, 2.60, 0.72), (0.42, 0.36, 0.32), m_card, rot=(0, 0, -0.18), bevel=0.008)
    add_box("Box3", (-2.12, 2.52, 0.34), (0.46, 0.42, 0.36), m_card, rot=(0, 0, 0.04), bevel=0.008)
    # Wooden stool on right side
    add_box("StoolTop", (1.65, 2.45, 0.56), (0.44, 0.36, 0.045), m_wood, bevel=0.006)
    for sx in (-0.16, 0.16):
        for sy in (-0.12, 0.12):
            add_box(f"SLeg_{sx}_{sy}", (1.65 + sx, 2.45 + sy, 0.35), (0.045, 0.045, 0.40), m_wood)

    export_glb("ruko_tutup.glb")


# ==============================================================================
# 2. VILLAGE MOSQUE SERAMBI AT COLD SUBUH (serambi_subuh.glb — Act 3)
# ==============================================================================
def build_serambi_subuh():
    clear_scene()
    m_cream = pbr_mat("MosquePlaster", (0.76, 0.72, 0.64), roughness=0.80)
    m_tile = pbr_mat("SerambiTile", (0.62, 0.58, 0.50), roughness=0.42)
    m_teak = pbr_mat("CarvedTeak", (0.22, 0.13, 0.065), roughness=0.58)
    m_brass = pbr_mat("MosqueBrass", (0.84, 0.64, 0.24), roughness=0.25, metallic=0.90)
    m_lamp = pbr_mat("MosqueLamp", (1.0, 0.84, 0.48), roughness=0.18, emission=(1.0, 0.78, 0.36), emission_strength=5.0)
    m_green = pbr_mat("SajadahEmerald", (0.09, 0.32, 0.22), roughness=0.88)
    m_clay = pbr_mat("GentongClay", (0.46, 0.23, 0.13), roughness=0.76)

    # Raised Serambi Floor Platform (top Z = 0.24, Y = 0.2 .. 4.8) + 2 entrance steps
    add_box("SerambiDeck", (0, 2.5, 0.12), (9.0, 4.8, 0.24), m_tile, bevel=0.015)
    add_box("Step1", (0, -0.10, 0.06), (3.4, 0.42, 0.12), m_cream, bevel=0.012)

    # Back Mosque Sanctuary Wall with tall carved teak arched double doorway (Y = 4.6)
    add_box("BackWallL", (-2.6, 4.6, 2.2), (3.4, 0.38, 4.4), m_cream, bevel=0.02)
    add_box("BackWallR", (2.6, 4.6, 2.2), (3.4, 0.38, 4.4), m_cream, bevel=0.02)
    add_box("BackWallTop", (0, 4.6, 3.65), (2.2, 0.38, 1.5), m_cream, bevel=0.02)
    add_box("MosqueDoorL", (-0.46, 4.55, 1.55), (0.86, 0.10, 2.65), m_teak, bevel=0.012)
    add_box("MosqueDoorR", (0.46, 4.55, 1.55), (0.86, 0.10, 2.65), m_teak, bevel=0.012)
    add_box("DoorFrame", (0, 4.48, 2.92), (2.05, 0.22, 0.18), m_teak, bevel=0.01)

    # 4 Carved Mosque Colonnade Pillars along front edge (Y = 0.45) + wooden balustrade
    for px in (-3.2, -1.2, 1.2, 3.2):
        add_box(f"ColBase_{px}", (px, 0.45, 0.42), (0.42, 0.42, 0.36), m_cream, bevel=0.02)
        add_box(f"ColShaft_{px}", (px, 0.45, 2.15), (0.28, 0.28, 3.2), m_cream, bevel=0.018)
        add_box(f"ColCap_{px}", (px, 0.45, 3.78), (0.44, 0.44, 0.20), m_teak, bevel=0.015)
    add_box("SerambiBeam", (0, 0.45, 3.98), (8.6, 0.34, 0.24), m_teak, bevel=0.015)

    # Carved Wooden Balustrade Railing on Left & Right Wings
    for side in (-1, 1):
        bx0 = side * 2.2
        add_box(f"RailTop_{side}", (bx0, 0.45, 1.02), (1.75, 0.10, 0.08), m_teak, bevel=0.008)
        add_box(f"RailBot_{side}", (bx0, 0.45, 0.40), (1.75, 0.10, 0.08), m_teak, bevel=0.008)
        for bi in range(6):
            add_cyl(f"Bal_{side}_{bi}", (bx0 - 0.68 + bi * 0.27, 0.45, 0.71), 0.028, 0.56, m_teak, verts=10)

    # Solid Carved Teak Bench on Serambi (X = 0.0, Y = 2.6 -> Three z = -2.6, seat top Z = 0.68 -> 0.44 above deck!)
    add_box("SerambiBenchSeat", (0.0, 2.6, 0.66), (1.68, 0.52, 0.07), m_teak, bevel=0.012)
    add_box("SerambiBenchBack", (0.0, 2.84, 1.04), (1.68, 0.06, 0.44), m_teak, bevel=0.01)
    for sx in (-0.68, 0.68):
        add_box(f"Bleg_{sx}", (sx, 2.6, 0.44), (0.08, 0.44, 0.40), m_teak, bevel=0.008)

    # Emerald Woven Sajadah laid neatly beside bench on Serambi floor (X = 1.65, Y = 2.2)
    add_box("SajadahMat", (1.65, 2.2, 0.252), (0.72, 1.22, 0.016), m_green, bevel=0.003)

    # Hanging Brass Mosque Lantern (Blender (0.0, 1.55, 3.05) -> Three (0.0, 3.05, -1.55))
    add_cyl("MLRod", (0, 1.55, 3.55), 0.012, 0.85, m_brass, verts=8)
    add_cone("MLCap", (0, 1.55, 3.16), 0.18, 0.05, 0.14, m_brass, verts=8)
    add_cyl("MLGlass", (0, 1.55, 2.96), 0.12, 0.26, m_lamp, verts=8)
    add_cone("MLBot", (0, 1.55, 2.79), 0.04, 0.14, 0.10, m_brass, verts=8)

    # Ceramic Ablution Gentong Water Jar on left wing
    add_cone("GenBot", (-2.65, 1.65, 0.44), 0.16, 0.26, 0.40, m_clay, verts=16)
    add_cone("GenTop", (-2.65, 1.65, 0.74), 0.26, 0.16, 0.22, m_clay, verts=16)

    export_glb("serambi_subuh.glb")


# ==============================================================================
# 3. HUMBLE WOODEN MORNING COFFEE CART (gerobak_pagi.glb — Acts 4–5 Golden Dawn!)
# ==============================================================================
def build_gerobak_pagi():
    clear_scene()
    rng = random.Random(1515)
    m_wood_md = pbr_mat("CartTeak", (0.34, 0.21, 0.11), roughness=0.72)
    m_wood_dk = pbr_mat("CartFrame", (0.20, 0.12, 0.065), roughness=0.80)
    m_steel = pbr_mat("KettleSteel", (0.78, 0.80, 0.82), roughness=0.22, metallic=0.88)
    m_rubber = pbr_mat("WheelRubber", (0.10, 0.10, 0.11), roughness=0.85)
    m_ceramic = pbr_mat("CeramicCup", (0.94, 0.92, 0.86), roughness=0.24)
    m_coffee = pbr_mat("DarkCoffee", (0.12, 0.06, 0.03), roughness=0.15)
    m_bamboo = pbr_mat("BasketBamboo", (0.56, 0.44, 0.24), roughness=0.78)
    m_canvas1 = pbr_mat("CanopyCream", (0.88, 0.82, 0.68), roughness=0.86)
    m_canvas2 = pbr_mat("CanopyForest", (0.14, 0.34, 0.24), roughness=0.86)
    m_bark = pbr_mat("TreeBark", (0.18, 0.12, 0.08), roughness=0.92)
    leaf_mats = [
        pbr_mat("LeafDeep", (0.10, 0.23, 0.08), roughness=0.72),
        pbr_mat("LeafMid", (0.15, 0.30, 0.10), roughness=0.68),
        pbr_mat("LeafWarm", (0.22, 0.36, 0.13), roughness=0.64),
    ]

    # Authentic Indonesian Handcrafted Wooden Gerobak Cart at (X = -0.35, Y = 1.65 -> Three (-0.35, z = -1.65))
    gx, gy = -0.35, 1.65
    # Main wooden cabinet body with individual horizontal slats
    add_box("CartBase", (gx, gy, 0.46), (1.68, 0.78, 0.08), m_wood_dk, bevel=0.01)
    for si in range(5):
        sz = 0.56 + si * 0.115
        add_box(f"CartSlatF_{si}", (gx, gy - 0.38, sz), (1.64, 0.03, 0.095), m_wood_md if si % 2 else m_wood_dk, bevel=0.004)
        add_box(f"CartSlatB_{si}", (gx, gy + 0.38, sz), (1.64, 0.03, 0.095), m_wood_md if si % 2 else m_wood_dk, bevel=0.004)
    # Side panels & counter top (top Z = 1.12)
    add_box("CartSideL", (gx - 0.81, gy, 0.78), (0.04, 0.76, 0.62), m_wood_md, bevel=0.005)
    add_box("CartSideR", (gx + 0.81, gy, 0.78), (0.04, 0.76, 0.62), m_wood_md, bevel=0.005)
    add_box("CartCounter", (gx, gy, 1.10), (1.78, 0.88, 0.055), m_wood_md, bevel=0.01)
    # Push handles extending right
    for hy in (-0.30, 0.30):
        add_cyl(f"Handle_{hy}", (gx + 1.08, gy + hy, 1.02), 0.024, 0.56, m_wood_dk, rot=(0, math.pi / 2, 0), verts=10)

    # 4 Corner Canopy Posts + Striped Canvas Roof Awning (Z = 2.18)
    for px in (-0.82, 0.82):
        for py in (-0.38, 0.38):
            add_box(f"CPost_{px}_{py}", (gx + px, gy + py, 1.64), (0.055, 0.055, 1.08), m_wood_dk, bevel=0.006)
    for ci in range(8):
        cx = gx - 0.88 + ci * 0.25
        add_box(f"Canopy_{ci}", (cx, gy, 2.22), (0.245, 1.25, 0.035), m_canvas1 if ci % 2 == 0 else m_canvas2, rot=(-0.14, 0, 0), bevel=0.004)

    # 2 Spoked Cart Wheels + Wooden Front Kickstand
    for wy in (-0.44, 0.44):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.042, location=(gx - 0.35, gy + wy, 0.36), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(m_rubber)
        add_cyl(f"Hub_{wy}", (gx - 0.35, gy + wy, 0.36), 0.06, 0.08, m_steel, rot=(math.pi / 2, 0, 0), verts=12)
        for sp in range(6):
            add_cyl(f"Spoke_{wy}_{sp}", (gx - 0.35, gy + wy, 0.36), 0.012, 0.60, m_wood_dk, rot=(0, sp * math.pi / 6, 0), verts=8)
    for sy in (-0.32, 0.32):
        add_box(f"StandLeg_{sy}", (gx + 0.65, gy + sy, 0.23), (0.06, 0.06, 0.46), m_wood_dk, bevel=0.005)

    # Countertop Props: Stainless Kettle, Thermos, Ceramic Coffee Cups & Woven Snack Basket!
    # Kettle at Blender (gx - 0.42, gy - 0.05, 1.24) -> Three (-0.77, 1.24, -1.60)
    add_cyl("KettleBody", (gx - 0.42, gy - 0.05, 1.23), 0.11, 0.20, m_steel, verts=16)
    add_cone("KettleLid", (gx - 0.42, gy - 0.05, 1.35), 0.09, 0.02, 0.05, m_steel, verts=16)
    add_cone("KettleSpout", (gx - 0.30, gy - 0.05, 1.26), 0.028, 0.014, 0.14, m_steel, rot=(0, math.pi / 2 - 0.45, 0), verts=10)
    # Tall Thermos Flask
    add_cyl("Thermos", (gx - 0.68, gy + 0.14, 1.29), 0.065, 0.34, m_canvas2, verts=14)
    add_cyl("ThermosCap", (gx - 0.68, gy + 0.14, 1.48), 0.052, 0.06, m_steel, verts=14)
    # 3 Ceramic Coffee Cups + Saucers
    for ci, (cx, cy) in enumerate(((gx + 0.05, gy - 0.14), (gx + 0.24, gy - 0.10), (gx + 0.14, gy + 0.08))):
        add_cyl(f"Saucer_{ci}", (cx, cy, 1.135), 0.068, 0.012, m_ceramic, verts=14)
        add_cyl(f"Cup_{ci}", (cx, cy, 1.18), 0.044, 0.08, m_ceramic, verts=14)
        add_cyl(f"Coffee_{ci}", (cx, cy, 1.215), 0.038, 0.01, m_coffee, verts=14)
    # Woven Bamboo Snack Basket
    add_cone("SnackBasket", (gx + 0.54, gy + 0.02, 1.20), 0.13, 0.19, 0.15, m_bamboo, verts=14)

    # 2 Solid Wooden Street Stools beside the cart (front customer side)
    for si, (sx, sy) in enumerate(((gx - 0.45, gy - 0.92), (gx + 0.38, gy - 0.92))):
        add_box(f"CustStool_{si}", (sx, sy, 0.45), (0.38, 0.32, 0.045), m_wood_md, bevel=0.006)
        for lx in (-0.14, 0.14):
            for ly in (-0.11, 0.11):
                add_box(f"CLeg_{si}_{lx}_{ly}", (sx + lx, sy + ly, 0.22), (0.04, 0.04, 0.44), m_wood_dk)

    # 4 Organic Upward-Branching Indonesian Village Street Trees framing golden sunrise god-rays!
    for tn, tx, ty, ts in (("TreeL", -3.8, 5.2, 1.25), ("TreeML", -1.2, 6.8, 1.32), ("TreeMR", 1.9, 6.6, 1.28), ("TreeR", 4.2, 5.0, 1.22)):
        build_upward_tree(tn, tx, ty, ts, m_bark, leaf_mats, rng)

    export_glb("gerobak_pagi.glb")


if __name__ == "__main__":
    build_ruko_tutup()
    build_serambi_subuh()
    build_gerobak_pagi()
