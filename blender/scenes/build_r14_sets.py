"""
Build 3 high-detail, lived-in Indonesian 3D architectural & prop GLB sets in Blender 4.0
for Renungan #14 ("Akhir Tahun, Tapi Belum Jadi Apa-Apa"):
  1) public/models/r14/room_props.glb    — Indonesian desk, wooden chair, warm brass desk lamp,
                                           open resolution notebook & pen, tea mug, wooden bookshelf
                                           packed with varied books, wall clock (23:55), and wooden window frame.
  2) public/models/r14/veranda_hero.glb  — Corrugated metal roof + exposed wooden rafters (kaso),
                                           weathered wooden doorway frame + hanging warm pendant bulb,
                                           porch bench, sandals, potted plants, and slatted window.
  3) public/models/r14/prayer_hero.glb   — Carved wooden rehal + open green-and-gold Mushaf Al-Qur'an,
                                           hanging brass lantern, wooden window frame with curtains,
                                           and low wooden side table.

Coordinate convention: Blender (x, y, z) -> Three.js (x, z, -y) via export_yup=True.
"""
import math
import os
import random
import bpy

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/models/r14")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pbr_mat(name, color, roughness=0.6, metallic=0.0, emission=None, emission_strength=0.0):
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


def add_cyl(name, loc, r, h, mat, rot=(0, 0, 0), verts=18):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def add_cone(name, loc, r1, r2, h, mat, rot=(0, 0, 0), verts=18):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    print(f"EXPORTED {path} ({os.path.getsize(path)/1024:.1f} KB)")


# ==============================================================================
# 1. LIVED-IN INDONESIAN STUDY ROOM HERO PROPS (room_props.glb)
# ==============================================================================
def build_room_props():
    clear_scene()
    m_wood_dk = pbr_mat("TeakDark", (0.18, 0.10, 0.055), roughness=0.52)
    m_wood_md = pbr_mat("TeakMid", (0.30, 0.18, 0.095), roughness=0.56)
    m_brass = pbr_mat("Brass", (0.84, 0.64, 0.24), roughness=0.25, metallic=0.88)
    m_shade = pbr_mat("LampShade", (0.92, 0.78, 0.52), roughness=0.45, emission=(1.0, 0.76, 0.36), emission_strength=1.4)
    m_bulb = pbr_mat("WarmBulb", (1.0, 0.86, 0.55), roughness=0.2, emission=(1.0, 0.78, 0.36), emission_strength=4.5)
    m_paper = pbr_mat("Paper", (0.90, 0.86, 0.78), roughness=0.82)
    m_mug = pbr_mat("CeramicMug", (0.82, 0.76, 0.68), roughness=0.22)
    m_tea = pbr_mat("WarmTea", (0.28, 0.11, 0.04), roughness=0.08)
    m_curtain = pbr_mat("Curtain", (0.26, 0.30, 0.34), roughness=0.86)
    m_clock_face = pbr_mat("ClockFace", (0.92, 0.89, 0.82), roughness=0.5)
    m_black = pbr_mat("BlackMetal", (0.06, 0.06, 0.07), roughness=0.35, metallic=0.7)
    m_phone_scr = pbr_mat("PhoneGlow", (0.38, 0.56, 0.85), roughness=0.1, emission=(0.35, 0.55, 0.90), emission_strength=1.8)

    book_mats = [
        pbr_mat("BookRed", (0.52, 0.14, 0.12), roughness=0.75),
        pbr_mat("BookGreen", (0.14, 0.34, 0.20), roughness=0.75),
        pbr_mat("BookBlue", (0.14, 0.24, 0.42), roughness=0.75),
        pbr_mat("BookOchre", (0.64, 0.44, 0.14), roughness=0.75),
        pbr_mat("BookCream", (0.76, 0.70, 0.58), roughness=0.78),
        pbr_mat("BookTeal", (0.12, 0.36, 0.38), roughness=0.75),
    ]

    # Desk placed against back wall (Blender Y = 1.95 -> Three.js z = -1.95)
    dx, dy = 0.0, 1.95
    add_box("DeskTop", (dx, dy, 0.76), (1.65, 0.74, 0.055), m_wood_md, bevel=0.01)
    add_box("DeskApron", (dx, dy, 0.68), (1.52, 0.62, 0.12), m_wood_dk, bevel=0.006)
    # Drawer front + brass handle
    add_box("DeskDrawer", (dx + 0.42, dy - 0.32, 0.66), (0.58, 0.03, 0.11), m_wood_md, bevel=0.005)
    add_box("DrawerPull", (dx + 0.42, dy - 0.35, 0.66), (0.12, 0.03, 0.02), m_brass)
    for lx in (-0.74, 0.74):
        for ly in (-0.30, 0.30):
            add_box(f"DeskLeg_{lx}_{ly}", (dx + lx, dy + ly, 0.37), (0.065, 0.065, 0.74), m_wood_dk, bevel=0.006)

    # Wooden Chair tucked slightly angled in front of desk
    cx, cy = -0.05, 1.25
    add_box("ChairSeat", (cx, cy, 0.46), (0.46, 0.44, 0.045), m_wood_md, rot=(0, 0, 0.14), bevel=0.008)
    add_box("ChairBack", (cx - 0.03, cy - 0.20, 0.74), (0.44, 0.04, 0.48), m_wood_dk, rot=(0.06, 0, 0.14), bevel=0.008)
    for lx in (-0.19, 0.19):
        for ly in (-0.18, 0.18):
            add_box(f"CLeg_{lx}_{ly}", (cx + lx, cy + ly, 0.23), (0.04, 0.04, 0.46), m_wood_dk)

    # Warm Brass Desk Lamp on left side of desk
    lx, ly = -0.58, 2.08
    add_cyl("LampBase", (lx, ly, 0.80), 0.095, 0.025, m_brass)
    add_cyl("LampStem", (lx, ly, 0.98), 0.015, 0.36, m_brass)
    add_cone("LampShade", (lx + 0.04, ly - 0.03, 1.15), 0.14, 0.06, 0.17, m_shade, rot=(0.15, 0.22, 0))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.045, location=(lx + 0.04, ly - 0.03, 1.11))
    bpy.context.active_object.data.materials.append(m_bulb)

    # Open Resolution Notebook + Pen + Ceramic Tea Mug + Glowing Smartphone on Desk
    add_box("NotebookL", (-0.12, 1.88, 0.798), (0.20, 0.28, 0.016), m_paper, rot=(0, 0.05, -0.08), bevel=0.002)
    add_box("NotebookR", (0.08, 1.88, 0.798), (0.20, 0.28, 0.016), m_paper, rot=(0, -0.05, -0.08), bevel=0.002)
    add_cyl("Pen", (0.22, 1.84, 0.795), 0.007, 0.16, m_black, rot=(math.pi / 2, 0, 0.42), verts=8)
    add_cyl("MugBody", (0.48, 1.98, 0.84), 0.048, 0.105, m_mug)
    add_cyl("MugTea", (0.48, 1.98, 0.885), 0.042, 0.01, m_tea)
    add_box("PhoneBody", (0.34, 1.76, 0.795), (0.08, 0.155, 0.012), m_black, rot=(0, 0, -0.25), bevel=0.003)
    add_box("PhoneScreen", (0.34, 1.76, 0.802), (0.072, 0.142, 0.003), m_phone_scr, rot=(0, 0, -0.25))

    # Tall Wooden Bookshelf packed with varied books (Right side against back wall: X = 1.65, Y = 2.15)
    bx, by = 1.62, 2.15
    add_box("ShelfBack", (bx, by + 0.16, 1.15), (1.05, 0.03, 2.25), m_wood_dk)
    add_box("ShelfSideL", (bx - 0.51, by, 1.15), (0.04, 0.34, 2.25), m_wood_md, bevel=0.006)
    add_box("ShelfSideR", (bx + 0.51, by, 1.15), (0.04, 0.34, 2.25), m_wood_md, bevel=0.006)
    rng = random.Random(14)
    for row, sz in enumerate((0.18, 0.62, 1.06, 1.50, 1.94, 2.26)):
        add_box(f"ShelfBoard_{row}", (bx, by, sz), (1.04, 0.34, 0.035), m_wood_md, bevel=0.004)
        if row < 5:
            cur_x = bx - 0.45
            bi = 0
            while cur_x < bx + 0.40:
                bw = rng.uniform(0.032, 0.068)
                bh = rng.uniform(0.22, 0.34)
                bd = rng.uniform(0.18, 0.24)
                tilt = rng.uniform(-0.06, 0.06) if bi > 0 else 0.0
                bm = book_mats[(row * 5 + bi) % len(book_mats)]
                add_box(f"Book_{row}_{bi}", (cur_x + bw / 2, by + 0.02, sz + 0.02 + bh / 2), (bw, bd, bh), bm, rot=(0, tilt, 0), bevel=0.002)
                cur_x += bw + rng.uniform(0.004, 0.022)
                bi += 1

    # Round Wall Clock showing 23:55 (five minutes to midnight) at X = -1.25, Y = 2.38, Z = 2.35
    add_cyl("ClockRim", (-1.22, 2.36, 2.28), 0.20, 0.045, m_wood_dk, rot=(math.pi / 2, 0, 0), verts=24)
    add_cyl("ClockFace", (-1.22, 2.34, 2.28), 0.175, 0.02, m_clock_face, rot=(math.pi / 2, 0, 0), verts=24)
    add_box("ClockHr", (-1.22, 2.32, 2.33), (0.012, 0.01, 0.10), m_black, rot=(0, 0.08, 0))
    add_box("ClockMin", (-1.25, 2.32, 2.34), (0.009, 0.01, 0.13), m_black, rot=(0, 0.52, 0))

    # Wooden Window Frame & Curtains on Left-Back Wall (X = -0.1, Y = 2.40, Z = 1.95)
    wx, wy, wz = -0.05, 2.38, 1.92
    add_box("WinSill", (wx, wy - 0.04, wz - 0.72), (1.72, 0.22, 0.065), m_wood_md, bevel=0.008)
    add_box("WinTop", (wx, wy, wz + 0.72), (1.68, 0.14, 0.075), m_wood_dk, bevel=0.008)
    for sx in (-0.80, 0.0, 0.80):
        add_box(f"WinV_{sx}", (wx + sx, wy, wz), (0.075, 0.14, 1.44), m_wood_dk, bevel=0.006)
    add_box("WinH", (wx, wy, wz + 0.08), (1.60, 0.10, 0.055), m_wood_dk)
    # Soft hanging curtain panels flanking window
    for side in (-1, 1):
        add_box(f"Curtain_{side}", (wx + side * 0.96, wy - 0.10, wz - 0.12), (0.34, 0.09, 1.85), m_curtain, bevel=0.02)

    export_glb("room_props.glb")


# ==============================================================================
# 2. LIVED-IN INDONESIAN VERANDA HERO (veranda_hero.glb — Ayat 30 Detik vibe!)
# ==============================================================================
def build_veranda_hero():
    clear_scene()
    m_wood_dk = pbr_mat("WoodDark", (0.16, 0.095, 0.052), roughness=0.58)
    m_wood_md = pbr_mat("WoodWeathered", (0.28, 0.17, 0.095), roughness=0.64)
    m_zinc = pbr_mat("CorrugatedZinc", (0.32, 0.36, 0.41), roughness=0.38, metallic=0.72)
    m_bulb = pbr_mat("PendantBulb", (1.0, 0.84, 0.48), roughness=0.18, emission=(1.0, 0.74, 0.30), emission_strength=4.5)
    m_cord = pbr_mat("Cord", (0.05, 0.05, 0.06), roughness=0.6)
    m_pot = pbr_mat("Terracotta", (0.48, 0.22, 0.12), roughness=0.78)
    m_leaf = pbr_mat("PlantLeaf", (0.11, 0.26, 0.14), roughness=0.72)
    m_sandal = pbr_mat("Sandal", (0.14, 0.18, 0.26), roughness=0.75)

    # Corrugated metal veranda roof sloping forward toward camera (-Y) + exposed wooden rafters (kaso)!
    roof_y = 0.65
    roof_z = 3.05
    # 22 corrugated ridges along X = -3.8 .. +3.8
    for i in range(24):
        rx = -3.7 + i * 0.32
        add_cyl(f"ZincWave_{i}", (rx, roof_y, roof_z), 0.11, 3.6, m_zinc, rot=(math.pi / 2 - 0.18, 0, 0), verts=10)
    # Exposed dark wooden rafters (kaso kayu) clearly visible underneath the zinc roof!
    for rx in (-3.2, -1.9, -0.6, 0.7, 2.0, 3.2):
        add_box(f"Rafter_{rx}", (rx, roof_y, roof_z - 0.16), (0.09, 3.55, 0.14), m_wood_dk, rot=(-0.18, 0, 0), bevel=0.008)
    # Horizontal roof purlin beam + veranda support pillars
    add_box("FrontBeam", (0, -0.95, 2.68), (7.6, 0.14, 0.18), m_wood_dk, bevel=0.01)
    for px in (-2.9, 2.9):
        add_box(f"VerandaPost_{px}", (px, -0.95, 1.35), (0.16, 0.16, 2.7), m_wood_dk, bevel=0.012)

    # Weathered Wooden Doorway Frame on house front wall (Y = 2.15 -> Three.js z = -2.15)
    dx, dy = 0.2, 2.15
    add_box("DoorFrameL", (dx - 0.68, dy, 1.15), (0.14, 0.22, 2.32), m_wood_md, bevel=0.01)
    add_box("DoorFrameR", (dx + 0.68, dy, 1.15), (0.14, 0.22, 2.32), m_wood_md, bevel=0.01)
    add_box("DoorFrameTop", (dx, dy, 2.34), (1.50, 0.24, 0.16), m_wood_md, bevel=0.01)
    # Bare Hanging Warm Tungsten Pendant Bulb inside doorway (signature Ayat 30 Detik look!)
    add_cyl("BulbCord", (dx - 0.18, dy + 0.45, 2.25), 0.008, 0.75, m_cord, verts=6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.065, location=(dx - 0.18, dy + 0.45, 1.85))
    bpy.context.active_object.data.materials.append(m_bulb)

    # Wooden Veranda Bench (Left of doorway: X = -1.65, Y = 1.45)
    bx, by = -1.65, 1.45
    add_box("BenchTop", (bx, by, 0.46), (1.35, 0.42, 0.055), m_wood_md, bevel=0.008)
    for lx in (-0.54, 0.54):
        add_box(f"BenchLeg_{lx}", (bx + lx, by, 0.23), (0.07, 0.36, 0.44), m_wood_dk, bevel=0.006)

    # Pair of simple sandals on porch step near doorway
    add_box("SandalL", (0.78, 1.45, 0.025), (0.10, 0.25, 0.03), m_sandal, rot=(0, 0, 0.18), bevel=0.008)
    add_box("SandalR", (0.94, 1.40, 0.025), (0.10, 0.25, 0.03), m_sandal, rot=(0, 0, -0.06), bevel=0.008)

    # Terracotta Potted Plants flanking veranda posts
    for px, py in ((-2.45, -0.45), (2.35, 1.35)):
        add_cone(f"Pot_{px}", (px, py, 0.22), 0.15, 0.22, 0.44, m_pot, verts=14)
        for li in range(5):
            ang = li * (math.pi * 2 / 5)
            add_cone(f"Leaf_{px}_{li}", (px + math.cos(ang) * 0.12, py + math.sin(ang) * 0.12, 0.62), 0.16, 0.02, 0.48, m_leaf, rot=(0.35 * math.sin(ang), -0.35 * math.cos(ang), ang), verts=8)

    export_glb("veranda_hero.glb")


# ==============================================================================
# 3. PRAYER CORNER HERO PROPS (prayer_hero.glb — Rehal, Mushaf & Lantern)
# ==============================================================================
def build_prayer_hero():
    clear_scene()
    m_wood = pbr_mat("CarvedWood", (0.20, 0.11, 0.055), roughness=0.48)
    m_gold = pbr_mat("GoldEmbossed", (0.90, 0.70, 0.26), roughness=0.22, metallic=0.90)
    m_green = pbr_mat("MushafGreen", (0.08, 0.28, 0.16), roughness=0.52)
    m_page = pbr_mat("MushafPage", (0.95, 0.90, 0.78), roughness=0.78)
    m_lamp = pbr_mat("LanternGlow", (1.0, 0.82, 0.42), roughness=0.2, emission=(1.0, 0.74, 0.30), emission_strength=3.8)
    m_curtain = pbr_mat("DawnCurtain", (0.85, 0.80, 0.72), roughness=0.82)

    # Carved Wooden Rehal + Open Green-and-Gold Mushaf Al-Qur'an at (0.0, 1.35, 0)
    rx, ry = 0.0, 1.35
    add_box("RehalA", (rx, ry, 0.19), (0.44, 0.03, 0.48), m_wood, rot=(0.52, 0, 0), bevel=0.005)
    add_box("RehalB", (rx, ry, 0.19), (0.44, 0.03, 0.48), m_wood, rot=(-0.52, 0, 0), bevel=0.005)
    # Open Mushaf covers + ivory pages resting cleanly in the V-cradle
    add_box("MushafCoverL", (rx - 0.11, ry, 0.30), (0.22, 0.30, 0.014), m_green, rot=(0, 0.42, 0), bevel=0.003)
    add_box("MushafCoverR", (rx + 0.11, ry, 0.30), (0.22, 0.30, 0.014), m_green, rot=(0, -0.42, 0), bevel=0.003)
    add_box("MushafPageL", (rx - 0.10, ry, 0.318), (0.20, 0.27, 0.018), m_page, rot=(0, 0.42, 0), bevel=0.002)
    add_box("MushafPageR", (rx + 0.10, ry, 0.318), (0.20, 0.27, 0.018), m_page, rot=(0, -0.42, 0), bevel=0.002)
    add_box("MushafGoldTrim", (rx, ry, 0.265), (0.04, 0.30, 0.016), m_gold)

    # Ornate Hanging Brass Lantern (Right side of prayer corner: X = 0.95, Y = 1.65, Z = 2.25)
    lx, ly, lz = 0.95, 1.65, 2.25
    add_cyl("LanternChain", (lx, ly, lz + 0.72), 0.010, 1.25, m_gold, verts=8)
    add_cone("LanternTop", (lx, ly, lz + 0.22), 0.14, 0.03, 0.14, m_gold, verts=8)
    add_cyl("LanternGlass", (lx, ly, lz), 0.105, 0.30, m_lamp, verts=8)
    add_cone("LanternBot", (lx, ly, lz - 0.20), 0.09, 0.02, 0.10, m_gold, rot=(math.pi, 0, 0), verts=8)

    # Tall Wooden Arched Window Frame & Soft Sheer Dawn Curtains at Back Wall (Y = 2.45)
    wy = 2.45
    add_box("PWinSill", (0, wy - 0.04, 0.95), (2.15, 0.24, 0.08), m_wood, bevel=0.01)
    add_box("PWinTop", (0, wy, 3.25), (2.15, 0.18, 0.12), m_wood, bevel=0.01)
    for sx in (-1.02, 0.0, 1.02):
        add_box(f"PWinPost_{sx}", (sx, wy, 2.10), (0.10, 0.16, 2.30), m_wood, bevel=0.008)
    for side in (-1, 1):
        add_box(f"PCurtain_{side}", (side * 1.18, wy - 0.12, 2.05), (0.42, 0.10, 2.45), m_curtain, bevel=0.025)

    export_glb("prayer_hero.glb")


if __name__ == "__main__":
    build_room_props()
    build_veranda_hero()
    build_prayer_hero()
