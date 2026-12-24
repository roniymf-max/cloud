"""
Build 3 SOLID, HIGH-DETAIL, BEVELED 3D architectural & prop GLB sets in Blender 4.0
for Sejarah Islam: Imam Al-Kisa'i ("Terlambat Menurut Manusia"):
  1) public/models/kisai/baghdad_study.glb   — Solid mudbrick/sandstone Kufah study room with deep recessed
                                               arched book-niches (taq) packed with scrolls & leather codices,
                                               solid carved cedarwood low desk, brass oil lamp (siraj), inkwell,
                                               qalam reed pen, plush floor cushions & bolster (masnad),
                                               and solid 3D perforated wooden mashrabiya archway window.
  2) public/models/kisai/ant_courtyard.glb   — TRUE 3D INDIVIDUAL WEATHERED SANDSTONE BLOCKS WALL (140+ varied
                                               beveled 3D stone blocks with mortar recesses!), carved stone
                                               courtyard bench, arched cloister columns, solid octagonal stone
                                               water basin, terracotta amphorae (kendi), and palm/olive trees.
  3) public/models/kisai/baghdad_madrasa.glb — Grand Abbasid vaulted learning hall: thick fluted stone columns
                                               with stepped muqarnas capitals, true 3D pointed arches, recessed
                                               carved scholar iwan & wooden lectern with open illuminated codices,
                                               2-tier solid brass chandelier, manuscript chests & arched windows.

Coordinate convention: Blender (x, y, z) -> Three.js (x, z, -y) via export_yup=True.
"""
import math
import os
import random
import bpy
from mathutils import Vector

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/models/kisai")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pbr_mat(name, color, roughness=0.65, metallic=0.0, emission=None, emission_strength=0.0):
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


def add_pointed_arch(prefix, cx, y, base_z, half_w, arch_h, depth, thick, mat, segs=12):
    for side in (-1, 1):
        pts = []
        for i in range(segs + 1):
            t = i / segs
            x = side * half_w * math.cos(t * math.pi * 0.5) ** 1.15
            z = arch_h * math.sin(t * math.pi * 0.5) ** 0.85
            pts.append(Vector((cx + x, y, base_z + z)))
        for i in range(segs):
            p0, p1 = pts[i], pts[i + 1]
            mid = (p0 + p1) * 0.5
            vec = p1 - p0
            add_box(
                f"{prefix}_{side}_{i}",
                (mid.x, mid.y, mid.z),
                (thick, depth, vec.length + thick * 0.35),
                mat,
                rot=(0, math.atan2(vec.x, vec.z), 0),
                bevel=thick * 0.12,
            )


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
# 1. SOLID KUFAH / BAGHDAD STUDY ROOM (baghdad_study.glb — Acts 1–2)
# ==============================================================================
def build_baghdad_study():
    clear_scene()
    m_stone = pbr_mat("SandstoneWall", (0.58, 0.48, 0.36), roughness=0.82)
    m_stone_dk = pbr_mat("SandstoneDark", (0.42, 0.34, 0.25), roughness=0.86)
    m_cedar = pbr_mat("CarvedCedar", (0.22, 0.12, 0.06), roughness=0.52)
    m_cedar_lt = pbr_mat("CedarLight", (0.34, 0.20, 0.10), roughness=0.56)
    m_brass = pbr_mat("AgedBrass", (0.86, 0.65, 0.24), roughness=0.24, metallic=0.90)
    m_parch = pbr_mat("Parchment", (0.91, 0.84, 0.68), roughness=0.82)
    m_cushion = pbr_mat("WovenMaroon", (0.44, 0.11, 0.14), roughness=0.88)
    m_cushion2 = pbr_mat("WovenTeal", (0.12, 0.30, 0.34), roughness=0.88)
    m_ink = pbr_mat("InkBlack", (0.04, 0.04, 0.05), roughness=0.15)
    m_redcord = pbr_mat("RedCord", (0.62, 0.10, 0.10), roughness=0.75)
    codex_mats = [
        pbr_mat("CodexBrown", (0.30, 0.15, 0.08), roughness=0.72),
        pbr_mat("CodexGreen", (0.12, 0.30, 0.18), roughness=0.72),
        pbr_mat("CodexBurgundy", (0.42, 0.10, 0.12), roughness=0.72),
        pbr_mat("CodexNavy", (0.12, 0.18, 0.34), roughness=0.72),
    ]

    # Solid Carved Cedarwood Low Scholar Desk (Y = 1.65 -> Three.js z = -1.65)
    dx, dy = 0.0, 1.65
    add_box("DeskTop", (dx, dy, 0.56), (1.38, 0.68, 0.055), m_cedar_lt, bevel=0.012)
    add_box("DeskTrim", (dx, dy, 0.51), (1.28, 0.58, 0.08), m_cedar, bevel=0.008)
    # Brass corner inlays on desk
    for sx in (-0.64, 0.64):
        for sy in (-0.30, 0.30):
            add_box(f"DeskLeg_{sx}_{sy}", (dx + sx * 0.92, dy + sy * 0.88, 0.27), (0.075, 0.075, 0.54), m_cedar, bevel=0.01)
            add_box(f"DeskBrass_{sx}_{sy}", (dx + sx, dy + sy, 0.565), (0.08, 0.08, 0.058), m_brass)
    # Solid lower wooden stretcher bar
    add_box("DeskStretcher", (dx, dy, 0.14), (1.18, 0.06, 0.05), m_cedar)

    # Open Illuminated Manuscript + Stone Inkwell (Dawat) + Reed Pen (Qalam) + Rolled Scrolls on Desk
    add_box("MsCoverL", (-0.13, dy - 0.04, 0.60), (0.24, 0.32, 0.016), codex_mats[0], rot=(0, 0.06, -0.05), bevel=0.003)
    add_box("MsCoverR", (0.11, dy - 0.04, 0.60), (0.24, 0.32, 0.016), codex_mats[0], rot=(0, -0.06, -0.05), bevel=0.003)
    add_box("MsPageL", (-0.12, dy - 0.04, 0.614), (0.21, 0.29, 0.016), m_parch, rot=(0, 0.06, -0.05), bevel=0.002)
    add_box("MsPageR", (0.10, dy - 0.04, 0.614), (0.21, 0.29, 0.016), m_parch, rot=(0, -0.06, -0.05), bevel=0.002)
    # Brass Inkwell + Reed Qalam
    add_cyl("Inkwell", (0.34, dy - 0.06, 0.625), 0.036, 0.075, m_brass, verts=12)
    add_cyl("InkPool", (0.34, dy - 0.06, 0.662), 0.022, 0.008, m_ink, verts=12)
    add_cyl("QalamPen", (0.28, dy - 0.14, 0.605), 0.007, 0.22, m_cedar_lt, rot=(math.pi / 2, 0, 0.55), verts=8)
    # Rolled Parchment Scrolls tied with red cord on right corner
    for si, (sx, sy, rotz) in enumerate(((0.50, dy + 0.08, 0.22), (0.54, dy + 0.14, -0.15))):
        add_cyl(f"DeskScroll_{si}", (sx, sy, 0.615 + si * 0.035), 0.026, 0.30, m_parch, rot=(math.pi / 2, 0, rotz), verts=14)
        add_cyl(f"DeskCord_{si}", (sx, sy, 0.615 + si * 0.035), 0.028, 0.016, m_redcord, rot=(math.pi / 2, 0, rotz), verts=14)

    # Solid Sculpted Brass Oil Lamp (Siraj) on left side of desk (-0.46, dy + 0.06)
    lx, ly = -0.46, dy + 0.06
    add_cyl("LampFoot", (lx, ly, 0.605), 0.075, 0.035, m_brass, verts=16)
    add_cyl("LampStem", (lx, ly, 0.67), 0.024, 0.11, m_brass, verts=14)
    add_cone("LampBody", (lx, ly, 0.74), 0.055, 0.095, 0.085, m_brass, verts=16)
    add_cone("LampSpout", (lx + 0.10, ly, 0.765), 0.032, 0.014, 0.13, m_brass, rot=(0, -math.pi / 2 + 0.18, 0), verts=12)
    # Curved handle
    bpy.ops.mesh.primitive_torus_add(major_radius=0.052, minor_radius=0.010, location=(lx - 0.085, ly, 0.76), rotation=(math.pi / 2, 0, 0))
    bpy.context.active_object.data.materials.append(m_brass)

    # Plush Floor Cushion + Bolstered Backrest (Masnad) where Al-Kisa'i sits
    add_box("FloorCushion", (0.0, 0.92, 0.09), (0.95, 0.85, 0.18), m_cushion, bevel=0.05)
    add_cyl("BolsterL", (-0.58, 0.92, 0.22), 0.13, 0.76, m_cushion2, rot=(math.pi / 2, 0, 0), verts=16)
    add_cyl("BolsterR", (0.58, 0.92, 0.22), 0.13, 0.76, m_cushion2, rot=(math.pi / 2, 0, 0), verts=16)

    # Recessed Arched Wall Book-Niches (Taq) on Left (-1.65) & Right (+1.65) of back wall (Y = 2.55)
    rng = random.Random(77)
    for nx in (-1.68, 1.68):
        add_box(f"NicheSideL_{nx}", (nx - 0.56, 2.48, 1.55), (0.18, 0.42, 2.2), m_stone, bevel=0.02)
        add_box(f"NicheSideR_{nx}", (nx + 0.56, 2.48, 1.55), (0.18, 0.42, 2.2), m_stone, bevel=0.02)
        add_pointed_arch(f"NicheArch_{nx}", nx, 2.46, 2.05, 0.56, 0.68, 0.42, 0.14, m_stone, segs=10)
        for row, sz in enumerate((0.68, 1.15, 1.62)):
            add_box(f"NicheShelf_{nx}_{row}", (nx, 2.52, sz), (1.02, 0.36, 0.045), m_cedar, bevel=0.006)
            # Stack solid leather codices & rolled scrolls inside each niche!
            cx_b = nx - 0.42
            for bi in range(7):
                if (row + bi) % 3 == 0:
                    add_cyl(f"NScroll_{nx}_{row}_{bi}", (cx_b + 0.05, 2.50, sz + 0.06), 0.032, 0.28, m_parch, rot=(math.pi / 2, 0, rng.uniform(-0.1, 0.1)), verts=12)
                    cx_b += 0.11
                else:
                    bw = rng.uniform(0.045, 0.075)
                    bh = rng.uniform(0.22, 0.32)
                    add_box(f"NCodex_{nx}_{row}_{bi}", (cx_b + bw / 2, 2.52, sz + 0.025 + bh / 2), (bw, 0.24, bh), codex_mats[(row + bi) % 4], rot=(0, rng.uniform(-0.07, 0.07), 0), bevel=0.004)
                    cx_b += bw + 0.015

    # Solid 3D Perforated Mashrabiya Arched Window in Center Back Wall (X = 0, Y = 2.55)
    add_box("WinSill", (0, 2.46, 0.96), (1.75, 0.34, 0.10), m_stone_dk, bevel=0.015)
    add_pointed_arch("StudyWinArch", 0.0, 2.52, 2.22, 0.84, 0.95, 0.32, 0.16, m_stone, segs=12)
    for i in range(-3, 4):
        add_box(f"SLatA_{i}", (0, 2.54, 1.72 + i * 0.28), (1.62, 0.06, 0.04), m_cedar, rot=(0, 0.65, 0))
        add_box(f"SLatB_{i}", (0, 2.54, 1.72 + i * 0.28), (1.62, 0.06, 0.04), m_cedar, rot=(0, -0.65, 0))

    export_glb("baghdad_study.glb")


# ==============================================================================
# 2. TRUE 3D STONE-BLOCK COURTYARD & ANT WALL (ant_courtyard.glb — Act 3!)
# ==============================================================================
def build_ant_courtyard():
    clear_scene()
    stone_palette = [
        pbr_mat("StoneA", (0.64, 0.54, 0.40), roughness=0.84),
        pbr_mat("StoneB", (0.56, 0.46, 0.34), roughness=0.86),
        pbr_mat("StoneC", (0.70, 0.60, 0.46), roughness=0.80),
        pbr_mat("StoneD", (0.48, 0.39, 0.29), roughness=0.88),
    ]
    m_mortar = pbr_mat("DarkMortar", (0.22, 0.18, 0.14), roughness=0.95)
    m_marble = pbr_mat("CarvedStone", (0.74, 0.67, 0.56), roughness=0.62)
    m_clay = pbr_mat("Terracotta", (0.56, 0.28, 0.16), roughness=0.78)
    m_wood = pbr_mat("PalmTrunk", (0.28, 0.19, 0.11), roughness=0.88)
    m_leaf = pbr_mat("OliveLeaf", (0.16, 0.28, 0.14), roughness=0.80)

    # --- HERO 3D INDIVIDUAL WEATHERED SANDSTONE BLOCK WALL (Y = 2.6 -> Three.js z = -2.6) ---
    # Solid mortar backing core + 130+ individual beveled, slightly displaced 3D stone blocks!
    add_box("MortarCore", (0, 2.75, 1.85), (10.5, 0.36, 3.7), m_mortar)
    rng = random.Random(404)
    rows = 11
    row_h = 0.31
    for r in range(rows):
        z = 0.17 + r * row_h
        x = -4.9 + (0.28 if r % 2 else 0.0)
        c = 0
        while x < 4.8:
            bw = rng.uniform(0.46, 0.74)
            bd = rng.uniform(0.32, 0.44)
            bh = row_h - rng.uniform(0.018, 0.032)
            # Slight organic stone weathering offsets & tilts
            dy = rng.uniform(-0.045, 0.045)
            rx = rng.uniform(-0.018, 0.018)
            rz = rng.uniform(-0.014, 0.014)
            mat = stone_palette[(r * 7 + c * 3 + rng.randint(0, 2)) % len(stone_palette)]
            add_box(f"Blk_{r}_{c}", (x + bw / 2, 2.62 + dy, z), (bw - 0.022, bd, bh), mat, rot=(rx, 0, rz), bevel=0.018)
            x += bw
            c += 1

    # Carved sandstone coping ledge crowning the top of the stone wall (Z = 3.65)
    add_box("WallCoping", (0, 2.62, 3.66), (10.6, 0.56, 0.18), m_marble, bevel=0.025)

    # Solid Carved Stone Courtyard Bench beside the wall (X = -1.65, Y = 1.65)
    add_box("BenchSeat", (-1.65, 1.65, 0.48), (1.65, 0.54, 0.12), m_marble, bevel=0.018)
    add_box("BenchLegL", (-2.28, 1.65, 0.22), (0.20, 0.48, 0.44), stone_palette[1], bevel=0.015)
    add_box("BenchLegR", (-1.02, 1.65, 0.22), (0.20, 0.48, 0.44), stone_palette[1], bevel=0.015)

    # Solid Carved Octagonal Courtyard Water Basin (Right-front: X = 2.0, Y = 0.2)
    add_cyl("BasinWall", (2.0, 0.2, 0.26), 1.25, 0.52, m_marble, verts=8)
    add_cyl("BasinRim", (2.0, 0.2, 0.54), 1.32, 0.10, stone_palette[2], verts=8)

    # Terracotta Water Amphorae (Kendi) resting against the weathered stone wall
    for idx, (ax, ay, sc) in enumerate(((1.65, 2.10, 1.0), (2.08, 2.02, 0.78), (-2.85, 2.05, 0.92))):
        add_cone(f"AmpBot_{idx}", (ax, ay, 0.20 * sc), 0.12 * sc, 0.22 * sc, 0.40 * sc, m_clay, verts=16)
        add_cone(f"AmpTop_{idx}", (ax, ay, 0.52 * sc), 0.22 * sc, 0.08 * sc, 0.26 * sc, m_clay, verts=16)
        add_cyl(f"AmpNeck_{idx}", (ax, ay, 0.70 * sc), 0.085 * sc, 0.16 * sc, m_clay, verts=16)

    # Courtyard Olive/Cypress Trees rising behind the stone wall for warm Mediterranean-Abbasid skyline
    for ti, (tx, ty, ts) in enumerate(((-3.6, 3.6, 1.15), (3.4, 3.5, 1.25))):
        add_cyl(f"TreeTrunk_{ti}", (tx, ty, 1.8 * ts), 0.18 * ts, 3.6 * ts, m_wood, rot=(0.06, -0.04, 0), verts=10)
        for ci, (ox, oy, oz, rad) in enumerate(((0, 0, 3.8, 1.15), (-0.7, 0.3, 3.4, 0.85), (0.75, -0.2, 3.5, 0.90), (0.1, 0.4, 4.4, 0.82))):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rad * ts, location=(tx + ox * ts, ty + oy * ts, oz * ts))
            sp = bpy.context.active_object
            for p in sp.data.polygons:
                p.use_smooth = True
            sp.data.materials.append(m_leaf)

    export_glb("ant_courtyard.glb")


# ==============================================================================
# 3. GRAND ABBASID MADRASA HALL (baghdad_madrasa.glb — Acts 4–5!)
# ==============================================================================
def build_baghdad_madrasa():
    clear_scene()
    m_stone = pbr_mat("MadrasaStone", (0.56, 0.49, 0.40), roughness=0.76)
    m_marble = pbr_mat("MadrasaMarble", (0.78, 0.72, 0.63), roughness=0.34)
    m_cedar = pbr_mat("MadrasaCedar", (0.20, 0.11, 0.055), roughness=0.48)
    m_gold = pbr_mat("MadrasaGold", (0.90, 0.69, 0.25), roughness=0.22, metallic=0.92)
    m_lamp = pbr_mat("MadrasaLamp", (1.0, 0.84, 0.46), roughness=0.2, emission=(1.0, 0.76, 0.34), emission_strength=3.8)
    m_parch = pbr_mat("MadrasaParch", (0.94, 0.89, 0.76), roughness=0.78)
    m_green = pbr_mat("CodexEmerald", (0.09, 0.30, 0.18), roughness=0.52)

    # Back Arched Sanctuary Wall at Y = 6.2 (Three.js z = -6.2) with 3 tall arched dawn openings!
    add_box("MadDado", (0, 6.2, 0.65), (15.5, 0.62, 1.3), m_stone, bevel=0.025)
    add_box("MadHeader", (0, 6.2, 6.55), (15.5, 0.62, 2.0), m_stone, bevel=0.025)
    add_box("MadCenter", (0, 6.55, 3.4), (3.4, 0.45, 4.5), m_stone)
    add_box("MadPierL", (-5.4, 6.2, 3.4), (2.6, 0.62, 4.5), m_stone)
    add_box("MadPierR", (5.4, 6.2, 3.4), (2.6, 0.62, 4.5), m_stone)

    # Deep Recessed Scholar Iwan Arch at center back (X = 0, Y = 6.1)
    add_box("IwanPierL", (-1.45, 6.0, 2.55), (0.46, 0.68, 4.9), m_marble, bevel=0.03)
    add_box("IwanPierR", (1.45, 6.0, 2.55), (0.46, 0.68, 4.9), m_marble, bevel=0.03)
    add_pointed_arch("IwanArch", 0.0, 5.95, 3.15, 1.25, 1.75, 0.48, 0.22, m_marble, segs=12)
    add_pointed_arch("IwanGold", 0.0, 5.78, 3.15, 1.14, 1.58, 0.14, 0.08, m_gold, segs=12)

    # 3D Perforated Mashrabiya Dawn Windows flanking the Iwan (X = -2.85, +2.85)
    for wx in (-2.85, 2.85):
        add_pointed_arch(f"MadWinArch_{wx}", wx, 6.05, 3.8, 1.15, 1.55, 0.36, 0.20, m_marble, segs=10)
        for i in range(-4, 5):
            add_box(f"MLatA_{wx}_{i}", (wx, 6.16, 3.25 + i * 0.44), (2.25, 0.08, 0.055), m_cedar, rot=(0, 0.66, 0))
            add_box(f"MLatB_{wx}_{i}", (wx, 6.16, 3.25 + i * 0.44), (2.25, 0.08, 0.055), m_cedar, rot=(0, -0.66, 0))

    # Thick Fluted Marble Columns with Stepped Muqarnas Capitals & Pointed Vault Arches
    for py in (3.4, 0.7):
        for cx in (-2.85, 2.85):
            add_box(f"MColBase_{py}_{cx}", (cx, py, 0.26), (0.78, 0.78, 0.52), m_marble, bevel=0.03)
            add_cyl(f"MColShaft_{py}_{cx}", (cx, py, 3.3), 0.27, 5.7, m_marble, verts=20)
            # 3-step muqarnas capital
            add_box(f"MCap1_{py}_{cx}", (cx, py, 5.95), (0.64, 0.64, 0.16), m_gold, bevel=0.02)
            add_box(f"MCap2_{py}_{cx}", (cx, py, 6.14), (0.76, 0.76, 0.18), m_marble, bevel=0.02)
            add_box(f"MCap3_{py}_{cx}", (cx, py, 6.34), (0.88, 0.88, 0.20), m_marble, bevel=0.025)
        add_pointed_arch(f"MVaultArch_{py}", 0.0, py, 4.5, 2.85, 2.05, 0.48, 0.28, m_marble, segs=12)

    # Solid Carved Wooden Scholar's Lectern (Kursi) with Open Illuminated Codex (X = 0.85, Y = 1.6)
    lx, ly = 0.88, 1.55
    add_box("LectBase", (lx, ly, 0.06), (0.64, 0.56, 0.12), m_cedar, bevel=0.015)
    add_box("LectPed", (lx, ly, 0.55), (0.28, 0.24, 0.90), m_cedar, bevel=0.015)
    add_box("LectTop", (lx, ly, 1.04), (0.68, 0.52, 0.06), m_cedar, rot=(0.24, 0, -0.22), bevel=0.01)
    add_box("LectBookL", (lx - 0.12, ly, 1.09), (0.24, 0.34, 0.024), m_green, rot=(0.24, 0.08, -0.22), bevel=0.004)
    add_box("LectBookR", (lx + 0.12, ly, 1.09), (0.24, 0.34, 0.024), m_green, rot=(0.24, -0.08, -0.22), bevel=0.004)
    add_box("LectPageL", (lx - 0.12, ly, 1.11), (0.21, 0.31, 0.018), m_parch, rot=(0.24, 0.08, -0.22))
    add_box("LectPageR", (lx + 0.12, ly, 1.11), (0.21, 0.31, 0.018), m_parch, rot=(0.24, -0.08, -0.22))

    # Solid Carved Manuscript Chests with Brass Straps flanking the back wall
    for cx in (-1.95, 1.95):
        add_box(f"Chest_{cx}", (cx, 4.4, 0.36), (1.05, 0.56, 0.72), m_cedar, bevel=0.02)
        for sx in (-0.34, 0.34):
            add_box(f"ChestStrap_{cx}_{sx}", (cx + sx, 4.4, 0.37), (0.06, 0.59, 0.74), m_gold)

    # Ornate 2-Tier Solid Brass Hanging Abbasid Chandelier (X = 0, Y = 2.8, Z = 4.2)
    add_cyl("MChanRod", (0, 2.8, 5.9), 0.028, 3.4, m_gold, verts=10)
    for r_idx, (rad, rz, cnt) in enumerate(((1.26, 4.22, 10), (0.66, 4.58, 6))):
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.046, major_segments=32, minor_segments=8, location=(0, 2.8, rz))
        bpy.context.active_object.data.materials.append(m_gold)
        for i in range(cnt):
            ang = (i / cnt) * math.pi * 2
            ax, ay = math.cos(ang) * rad, 2.8 + math.sin(ang) * rad
            add_cyl(f"MLamp_{r_idx}_{i}", (ax, ay, rz - 0.14), 0.065, 0.25, m_lamp, verts=10)
            add_cone(f"MCap_{r_idx}_{i}", (ax, ay, rz + 0.02), 0.085, 0.02, 0.09, m_gold, verts=10)

    export_glb("baghdad_madrasa.glb")


if __name__ == "__main__":
    build_baghdad_study()
    build_ant_courtyard()
    build_baghdad_madrasa()
