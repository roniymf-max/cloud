"""
Build 3 high-detail 3D architectural hero GLB sets in Blender 4.0 for Muhasabah — 'Ashoituka Robbi:
  1) public/models/ashoituka/club_corner.glb         — 3D Karaoke / Night Club corner building with
                                                       recessed glass entrance, glowing bar depth, 3D extruded
                                                       KARAOKE & NIGHT CLUB neon signs, neon tubes, awning,
                                                       stanchions, and rooftop AC/pipes.
  2) public/models/ashoituka/mosque_sanctuary.glb    — 3D Grand Mosque sanctuary with true recessed pointed-arch
                                                       pishtaq, carved walnut double doors, 3D perforated
                                                       mashrabiya windows, ribbed central + flanking domes,
                                                       golden crescent finials, twin multi-balcony minarets,
                                                       and carved octagonal courtyard fountain.
  3) public/models/ashoituka/mosque_hall_hero.glb    — 3D Mosque interior sanctuary with true recessed carved
                                                       Mihrab niche, 3D perforated geometric mashrabiya windows,
                                                       fluted marble columns with capitals & arches, ornate
                                                       multi-tier brass chandelier, and carved wooden rehal.

Coordinate convention:
  glTF exporter automatically converts Blender (+X right, +Y back, +Z up) -> Three.js (+X right, +Y up, -Z back).
  So in Blender: +Z is height (Three.js +Y), +Y is forward into -Z in Three.js!
  Specifically: Blender (x, y, z) -> Three.js (x, z, -y).
"""
import math
import os
import bpy
from mathutils import Vector

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/models/ashoituka")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pbr_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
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


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if mat:
        o.data.materials.append(mat)
    return o


def add_3d_text(name, text, loc, rot, size, extrude, mat):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.body = text
    o.data.size = size
    o.data.extrude = extrude
    o.data.bevel_depth = extrude * 0.16
    o.data.bevel_resolution = 1
    o.data.align_x = "CENTER"
    o.data.align_y = "CENTER"
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.data.materials.append(mat)
    return o


def add_pointed_arch_frame(prefix, center_x, y, base_z, half_w, arch_h, depth, thickness, mat, segments=14):
    """Build a true 3D pointed Islamic arch rib from left & right curved segments."""
    objs = []
    for side in (-1, 1):
        pts = []
        for i in range(segments + 1):
            t = i / segments
            # Smooth pointed arch curve from (side*half_w, 0) up to (0, arch_h)
            x = side * half_w * math.cos(t * math.pi * 0.5) ** 1.15
            z = arch_h * math.sin(t * math.pi * 0.5) ** 0.85
            pts.append(Vector((center_x + x, y, base_z + z)))
        for i in range(segments):
            p0, p1 = pts[i], pts[i + 1]
            mid = (p0 + p1) * 0.5
            vec = p1 - p0
            length = vec.length + thickness * 0.35
            ang_y = math.atan2(vec.x, vec.z)
            o = add_box(
                f"{prefix}_{side}_{i}",
                (mid.x, mid.y, mid.z),
                (thickness, depth, length),
                mat,
                rot=(0, ang_y, 0),
                bevel=thickness * 0.12,
            )
            objs.append(o)
    return objs


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    sz = os.path.getsize(path) / 1024.0
    print(f"EXPORTED {path} ({sz:.1f} KB)")


# ==============================================================================
# 1. CLUB CORNER HERO GLB (Scene 1: Rainy Night Street Karaoke / Night Club)
# ==============================================================================
def build_club_corner():
    clear_scene()
    m_wall = pbr_mat("ClubWall", (0.055, 0.042, 0.075), roughness=0.52, metallic=0.18)
    m_panel = pbr_mat("ClubPanel", (0.085, 0.068, 0.115), roughness=0.40, metallic=0.35)
    m_metal = pbr_mat("DarkMetal", (0.045, 0.048, 0.065), roughness=0.28, metallic=0.85)
    m_gold = pbr_mat("GoldBrass", (0.86, 0.66, 0.24), roughness=0.22, metallic=0.92)
    m_velvet = pbr_mat("RedVelvet", (0.45, 0.03, 0.08), roughness=0.75)
    m_glass = pbr_mat("SmokedGlass", (0.08, 0.03, 0.12), roughness=0.06, metallic=0.1, alpha=0.58)
    m_interior = pbr_mat("ClubInterior", (0.28, 0.04, 0.24), roughness=0.4, emission=(0.75, 0.10, 0.55), emission_strength=2.2)
    m_pink = pbr_mat("NeonPink", (1.0, 0.22, 0.65), roughness=0.2, emission=(1.0, 0.14, 0.56), emission_strength=2.2)
    m_cyan = pbr_mat("NeonCyan", (0.20, 0.92, 1.0), roughness=0.2, emission=(0.08, 0.88, 1.0), emission_strength=2.1)
    m_purple = pbr_mat("NeonPurple", (0.65, 0.22, 1.0), roughness=0.2, emission=(0.58, 0.15, 1.0), emission_strength=1.9)
    m_win_glow = pbr_mat("UpperWinGlow", (0.35, 0.12, 0.45), roughness=0.3, emission=(0.45, 0.12, 0.55), emission_strength=1.4)

    # Local origin = front-right corner sidewalk base; placed in Three.js at (-4.3, 0, -4.6)
    # In Blender: +X faces street, -Y faces camera (+Z in Three.js)
    # Main 3-story architectural club massing
    add_box("MainBlock", (-1.8, 0.0, 4.6), (3.8, 7.4, 9.2), m_wall, bevel=0.03)
    # Decorative horizontal architectural cladding ribs
    for rz in (3.5, 5.8, 8.2, 9.15):
        add_box(f"Rib_{rz}", (-1.75, 0.0, rz), (3.96, 7.56, 0.18), m_panel, bevel=0.02)

    # Upper smoked-glass windows on street-facing (+X) & camera-facing (-Y) sides
    for wy in (-2.0, 0.2, 2.2):
        for wz in (4.7, 7.0):
            add_box(f"UpWinFrame_{wy}_{wz}", (0.12, wy, wz), (0.16, 1.32, 1.48), m_metal, bevel=0.015)
            add_box(f"UpWinGlass_{wy}_{wz}", (0.14, wy, wz), (0.06, 1.16, 1.32), m_win_glow if (wy + wz) > 6 else m_glass)

    # --- RECESSED 3D CORNER ENTRANCE (angled 28 deg toward street & camera) ---
    # Built inside a parent empty rotated in Blender Z
    # Simpler: build directly facing +X/-Y diagonal corner at (+0.15, -1.6)
    ex, ey = 0.15, -1.65
    # Deep recessed foyer walls + glowing lounge backdrop
    add_box("FoyerBack", (ex - 0.85, ey, 1.48), (0.18, 2.4, 2.85), m_interior)
    add_box("FoyerSideL", (ex - 0.40, ey - 1.22, 1.48), (1.05, 0.18, 2.85), m_panel, bevel=0.02)
    add_box("FoyerSideR", (ex - 0.40, ey + 1.22, 1.48), (1.05, 0.18, 2.85), m_panel, bevel=0.02)
    # Glowing interior lounge bar shelves visible behind the smoked glass doors
    add_box("BarShelf1", (ex - 0.68, ey, 1.92), (0.10, 1.9, 0.06), m_cyan)
    add_box("BarShelf2", (ex - 0.68, ey, 1.36), (0.10, 1.9, 0.06), m_pink)
    add_box("BarCounter", (ex - 0.58, ey, 0.52), (0.36, 1.85, 1.04), m_metal, bevel=0.02)

    # Real 3D Double Glass Doors + Metal Mullions + Brass Handles
    add_box("GlassDoorL", (ex - 0.08, ey - 0.52, 1.38), (0.04, 0.96, 2.65), m_glass)
    add_box("GlassDoorR", (ex - 0.08, ey + 0.52, 1.38), (0.04, 0.96, 2.65), m_glass)
    add_box("DoorCenterMullion", (ex - 0.05, ey, 1.38), (0.08, 0.07, 2.68), m_metal)
    add_cyl("DoorHandleL", (ex + 0.02, ey - 0.11, 1.15), 0.018, 0.58, m_gold)
    add_cyl("DoorHandleR", (ex + 0.02, ey + 0.11, 1.15), 0.018, 0.58, m_gold)

    # Vertical Neon Magenta Tubes framing entrance
    add_cyl("EntNeonL", (ex + 0.14, ey - 1.24, 1.48), 0.028, 2.85, m_pink)
    add_cyl("EntNeonR", (ex + 0.14, ey + 1.24, 1.48), 0.028, 2.85, m_pink)

    # Cantilevered 3D Entrance Awning + Cyan Neon Under-Tubes
    add_box("Awning", (ex + 0.68, ey, 2.95), (1.55, 2.95, 0.24), m_metal, bevel=0.025)
    add_cyl("AwningTubeSide", (ex + 1.45, ey, 2.83), 0.026, 2.92, m_cyan, rot=(math.pi / 2, 0, 0))
    add_cyl("AwningTubeFront", (ex + 0.68, ey - 1.47, 2.83), 0.026, 1.52, m_cyan, rot=(0, math.pi / 2, 0))

    # 3D Extruded "NIGHT CLUB" Marquee Box (visible from BOTH front -Y and street +X!)
    add_box("MarqueeBox", (ex + 0.65, ey, 3.52), (1.42, 2.85, 0.78), m_metal, bevel=0.025)
    add_3d_text("TxtNightClubSide", "NIGHT CLUB", (ex + 1.38, ey, 3.52), (math.pi / 2, 0, math.pi / 2), 0.36, 0.032, m_cyan)
    add_3d_text("TxtClubFront", "NIGHT CLUB", (ex + 0.65, ey - 1.45, 3.52), (math.pi / 2, 0, 0), 0.23, 0.028, m_cyan)

    # Tall Projecting Vertical 3D "KARAOKE" Neon Blade Sign (clearly visible from front camera!)
    bx, by = 1.05, 0.45
    # Heavy steel wall mounting brackets
    for bz in (2.35, 4.75):
        add_box(f"Bracket_{bz}", (0.48, by, bz), (1.1, 0.08, 0.08), m_metal)
    add_box("KaraokeBox", (bx, by, 3.65), (0.86, 0.22, 3.45), m_metal, bevel=0.025)
    # Glowing pink vertical neon border tubes on BOTH front (-Y) and back (+Y) faces
    for sy in (-0.12, 0.12):
        add_cyl(f"KTubeL_{sy}", (bx - 0.43, by + sy, 3.65), 0.024, 3.42, m_pink)
        add_cyl(f"KTubeR_{sy}", (bx + 0.43, by + sy, 3.65), 0.024, 3.42, m_pink)
    for idx, ch in enumerate("KARAOKE"):
        cz = 5.04 - idx * 0.46
        add_3d_text(f"KFront_{idx}", ch, (bx, by - 0.12, cz), (math.pi / 2, 0, 0), 0.36, 0.026, m_pink)
        add_3d_text(f"KBack_{idx}", ch, (bx, by + 0.12, cz), (math.pi / 2, 0, math.pi), 0.36, 0.026, m_pink)

    # Corner tall cyan architectural neon strip
    add_cyl("CornerCyanStrip", (0.14, 3.65, 4.6), 0.032, 8.6, m_cyan)
    add_cyl("CornerPurpleStrip", (0.14, -3.65, 6.2), 0.028, 5.4, m_purple)

    # Gold stanchion posts + velvet rope outside entrance
    for sy in (ey - 1.15, ey + 1.15):
        add_cyl(f"Stanchion_{sy}", (ex + 0.95, sy, 0.50), 0.026, 0.96, m_gold)
        add_cyl(f"StanchBase_{sy}", (ex + 0.95, sy, 0.04), 0.14, 0.06, m_gold)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.048, location=(ex + 0.95, sy, 1.0))
        bpy.context.active_object.data.materials.append(m_gold)
    # Velvet rope sagging between stanchions
    add_cyl("VelvetRope", (ex + 0.95, ey, 0.78), 0.024, 2.25, m_velvet, rot=(math.pi / 2, 0, 0))

    # Rooftop AC unit & exhaust pipe for urban silhouette detail
    add_box("ACUnit", (-1.1, -1.5, 9.65), (1.3, 1.8, 0.9), m_metal, bevel=0.03)
    add_cyl("ExhaustPipe", (0.05, 2.8, 4.8), 0.09, 9.2, m_metal)

    export_glb("club_corner.glb")


# ==============================================================================
# 2. MOSQUE SANCTUARY HERO GLB (Scene 2: Pre-Dawn Wet Marble Courtyard)
# ==============================================================================
def build_mosque_sanctuary():
    clear_scene()
    m_stone = pbr_mat("Sandstone", (0.56, 0.50, 0.43), roughness=0.74)
    m_stone_lt = pbr_mat("LimestoneLight", (0.72, 0.66, 0.57), roughness=0.62)
    m_marble = pbr_mat("MarbleCream", (0.80, 0.75, 0.67), roughness=0.32, metallic=0.05)
    m_wood = pbr_mat("CarvedWalnut", (0.18, 0.10, 0.055), roughness=0.52)
    m_dome = pbr_mat("DomeSlate", (0.24, 0.32, 0.42), roughness=0.34, metallic=0.38)
    m_dome_rib = pbr_mat("DomeRib", (0.34, 0.44, 0.55), roughness=0.30, metallic=0.45)
    m_gold = pbr_mat("GoldFinial", (0.90, 0.70, 0.28), roughness=0.20, metallic=0.92)
    m_glow_warm = pbr_mat("SanctuaryGlow", (1.0, 0.80, 0.42), roughness=0.3, emission=(1.0, 0.74, 0.32), emission_strength=3.6)
    m_glow_soft = pbr_mat("WindowGlow", (1.0, 0.76, 0.38), roughness=0.3, emission=(1.0, 0.70, 0.28), emission_strength=3.0)

    # Placed at Three.js (0, 0, -22); in Blender facing camera = -Y!
    # Stepped marble terrace in front of mosque
    add_box("Terrace1", (0, -2.0, 0.14), (11.6, 2.8, 0.28), m_stone_lt, bevel=0.02)
    add_box("Terrace2", (0, -1.4, 0.32), (9.2, 1.8, 0.28), m_marble, bevel=0.02)

    # Main sanctuary wall massing
    add_box("MainWall", (0, 0.2, 4.4), (17.8, 2.4, 8.8), m_stone, bevel=0.04)
    # Decorative cornice molding + parapet crenellations (merlons)
    add_box("Cornice", (0, -1.05, 8.68), (18.2, 0.42, 0.46), m_stone_lt, bevel=0.03)
    for i in range(17):
        mx = -8.0 + i * 1.0
        add_box(f"Merlon_{i}", (mx, -1.08, 9.20), (0.48, 0.28, 0.62), m_stone_lt, bevel=0.02)

    # Projecting Grand Central Pishtaq (Portal Frame)
    add_box("PishtaqL", (-2.25, -1.35, 4.9), (1.15, 0.95, 9.8), m_stone_lt, bevel=0.03)
    add_box("PishtaqR", (2.25, -1.35, 4.9), (1.15, 0.95, 9.8), m_stone_lt, bevel=0.03)
    add_box("PishtaqTop", (0, -1.35, 8.2), (5.65, 0.95, 3.2), m_stone_lt, bevel=0.03)
    # Gold geometric trim inlay on Pishtaq border
    add_box("PishtaqGoldTop", (0, -1.85, 9.48), (5.2, 0.06, 0.10), m_gold)
    add_box("PishtaqGoldL", (-2.62, -1.85, 4.9), (0.10, 0.06, 9.2), m_gold)
    add_box("PishtaqGoldR", (2.62, -1.85, 4.9), (0.10, 0.06, 9.2), m_gold)

    # True 3D Recessed Portal Sanctuary Glow + Carved Walnut Double Doors (slightly ajar!)
    add_box("PortalGlowBack", (0, -0.82, 3.2), (3.4, 0.12, 5.8), m_glow_warm)
    # Carved walnut double doors with raised 3D panels
    for side in (-1, 1):
        dx = side * 0.92
        add_box(f"DoorLeaf_{side}", (dx, -1.18, 1.95), (1.36, 0.14, 3.55), m_wood, bevel=0.015)
        add_box(f"DoorPanelTop_{side}", (dx, -1.26, 2.65), (0.94, 0.06, 1.15), m_stone_lt, bevel=0.01)
        add_box(f"DoorPanelBot_{side}", (dx, -1.26, 1.15), (0.94, 0.06, 1.35), m_stone_lt, bevel=0.01)
        # Marble portal columns flanking the doorway
        add_cyl(f"PortalCol_{side}", (side * 1.78, -1.75, 2.85), 0.18, 5.4, m_marble, verts=18)
        add_box(f"PortalCap_{side}", (side * 1.78, -1.75, 5.65), (0.52, 0.52, 0.30), m_gold, bevel=0.02)

    # True 3D Pointed Arch Rib over Portal + 3D Perforated Mashrabiya Transom Bars (fitted cleanly inside arch)
    add_pointed_arch_frame("PortalArch", 0.0, -1.55, 3.85, 1.75, 2.35, 0.45, 0.24, m_marble, segments=12)
    for i in range(-3, 4):
        bar_len = max(0.55, 1.35 - abs(i) * 0.22)
        add_box(f"TransomA_{i}", (i * 0.34, -1.12, 4.35), (0.05, 0.08, bar_len), m_wood, rot=(0, 0.65, 0))
        add_box(f"TransomB_{i}", (i * 0.34, -1.12, 4.35), (0.05, 0.08, bar_len), m_wood, rot=(0, -0.65, 0))

    # Flanking Recessed 3D Pointed-Arch Stained-Glass Windows
    for wx in (-5.5, 5.5):
        add_box(f"WinBack_{wx}", (wx, -0.95, 3.45), (1.95, 0.12, 3.4), m_glow_soft)
        add_pointed_arch_frame(f"WinArch_{wx}", wx, -1.12, 3.65, 1.02, 1.45, 0.32, 0.18, m_marble, segments=10)
        for side in (-1, 1):
            add_box(f"WinJamb_{wx}_{side}", (wx + side * 1.02, -1.12, 2.75), (0.20, 0.32, 2.0), m_marble, bevel=0.015)
        for i in range(-3, 4):
            add_box(f"WinLatA_{wx}_{i}", (wx, -1.04, 3.35 + i * 0.38), (1.95, 0.06, 0.045), m_wood, rot=(0, 0.65, 0))
            add_box(f"WinLatB_{wx}_{i}", (wx, -1.04, 3.35 + i * 0.38), (1.95, 0.06, 0.045), m_wood, rot=(0, -0.65, 0))

    # --- GRAND RIBBED CENTRAL 3D DOME + CLERESTORY DRUM + GOLDEN CRESCENT FINIAL ---
    add_cyl("DomeDrum", (0, 1.1, 9.6), 5.35, 2.2, m_stone_lt, verts=32)
    # Glowing arched clerestory windows around the drum
    for i in range(16):
        ang = (i / 16.0) * math.pi * 2
        cx = math.cos(ang) * 5.38
        cy = 1.1 + math.sin(ang) * 5.38
        add_box(f"DrumWin_{i}", (cx, cy, 9.65), (0.55, 0.14, 0.92), m_glow_soft, rot=(0, 0, ang + math.pi / 2))

    def clip_lower_half(obj, local_z_min=-0.02):
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        to_del = [v for v in bm.verts if v.co.z < local_z_min]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()

    # Main dome TRUE upper hemisphere resting cleanly on the clerestory drum
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=5.25, location=(0, 1.1, 10.65))
    dome = bpy.context.active_object
    dome.name = "MainDome"
    clip_lower_half(dome, -0.05)
    for p in dome.data.polygons:
        p.use_smooth = True
    dome.data.materials.append(m_dome)
    # 16 Raised 3D Architectural Dome Ribs (clipped cleanly to upper hemisphere!)
    for i in range(16):
        ang = (i / 16.0) * math.pi * 2
        bpy.ops.mesh.primitive_torus_add(
            major_radius=5.27, minor_radius=0.075, major_segments=28, minor_segments=6,
            location=(0, 1.1, 10.65), rotation=(math.pi / 2, 0, ang)
        )
        rib = bpy.context.active_object
        rib.name = f"DomeRib_{i}"
        bpy.ops.object.transform_apply(rotation=True)
        clip_lower_half(rib, 0.05)
        rib.data.materials.append(m_dome_rib)
    # Gold band + finial spire + crescent
    bpy.ops.mesh.primitive_torus_add(major_radius=5.32, minor_radius=0.10, location=(0, 1.1, 10.65))
    bpy.context.active_object.data.materials.append(m_gold)
    add_cyl("FinialSpire", (0, 1.1, 16.6), 0.06, 2.2, m_gold, verts=12)
    for fz, fr in ((16.2, 0.28), (16.8, 0.20), (17.3, 0.14)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=fr, location=(0, 1.1, fz))
        bpy.context.active_object.data.materials.append(m_gold)

    # Two Secondary Flanking Domes (true upper hemispheres)
    for dx in (-6.0, 6.0):
        add_cyl(f"SubDrum_{dx}", (dx, 0.8, 9.15), 2.18, 1.1, m_stone_lt, verts=24)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=2.14, location=(dx, 0.8, 9.65))
        sd = bpy.context.active_object
        clip_lower_half(sd, -0.05)
        for p in sd.data.polygons:
            p.use_smooth = True
        sd.data.materials.append(m_dome)
        add_cyl(f"SubFinial_{dx}", (dx, 0.8, 12.15), 0.04, 1.0, m_gold, verts=8)

    # Twin Tall Detailed Multi-Balcony Minarets
    for mx in (-9.4, 9.4):
        add_box(f"MinBase_{mx}", (mx, 0.5, 2.2), (2.4, 2.4, 4.4), m_stone, bevel=0.04)
        add_cyl(f"MinShaft_{mx}", (mx, 0.5, 11.4), 0.88, 14.5, m_stone_lt, verts=16)
        # Lower carved stone balcony (shurfa)
        add_cone(f"MinBal1_{mx}", (mx, 0.5, 12.2), 0.92, 1.28, 0.72, m_marble, verts=16)
        add_cyl(f"MinRail1_{mx}", (mx, 0.5, 12.8), 1.28, 0.48, m_stone_lt, verts=16)
        # Upper glowing lantern balcony
        add_cone(f"MinBal2_{mx}", (mx, 0.5, 16.0), 0.88, 1.22, 0.65, m_marble, verts=16)
        add_cyl(f"MinGlow_{mx}", (mx, 0.5, 16.65), 1.08, 0.75, m_glow_warm, verts=16)
        # Conical slate spire + gold finial
        add_cone(f"MinSpire_{mx}", (mx, 0.5, 20.6), 0.86, 0.06, 4.4, m_dome, verts=16)
        add_cyl(f"MinFin_{mx}", (mx, 0.5, 23.1), 0.04, 1.2, m_gold, verts=8)

    # --- CARVED OCTAGONAL COURTYARD ABLUTION FOUNTAIN (placed in front-left of sanctuary) ---
    # Local offset (-3.0, -11.5) -> Three.js (-3.0, 0, -10.5) when sanctuary is at (0, 0, -22)
    fx, fy = -3.0, -11.5
    add_cyl("FountBasinOuter", (fx, fy, 0.28), 1.75, 0.56, m_stone_lt, verts=8)
    add_cyl("FountRim", (fx, fy, 0.58), 1.82, 0.12, m_marble, verts=8)
    add_cyl("FountPedestal", (fx, fy, 0.92), 0.24, 1.25, m_marble, verts=12)
    add_cone("FountBowl1", (fx, fy, 1.48), 0.24, 0.68, 0.28, m_marble, verts=12)
    add_cyl("FountTop", (fx, fy, 1.85), 0.12, 0.55, m_gold, verts=10)

    export_glb("mosque_sanctuary.glb")


# ==============================================================================
# 3. MOSQUE HALL HERO GLB (Scene 3: Sunlit Dawn Mosque Interior)
# ==============================================================================
def build_mosque_hall_hero():
    clear_scene()
    m_stone = pbr_mat("HallStone", (0.44, 0.38, 0.32), roughness=0.76)
    m_marble = pbr_mat("HallMarble", (0.76, 0.70, 0.61), roughness=0.30, metallic=0.05)
    m_marble_dk = pbr_mat("HallMarbleDark", (0.24, 0.21, 0.24), roughness=0.45)
    m_wood = pbr_mat("HallWood", (0.16, 0.09, 0.048), roughness=0.50)
    m_gold = pbr_mat("HallBrassGold", (0.90, 0.69, 0.26), roughness=0.22, metallic=0.92)
    m_lamp = pbr_mat("ChandelierLamp", (1.0, 0.84, 0.48), roughness=0.2, emission=(1.0, 0.76, 0.34), emission_strength=4.5)
    m_mihrab_in = pbr_mat("MihrabRecess", (0.26, 0.20, 0.15), roughness=0.68)

    # Back Qibla Wall at Blender Y = 6.6 (Three.js z = -6.6) with REAL 3D WINDOW OPENINGS!
    add_box("QiblaDado", (0, 6.6, 0.62), (16.0, 0.58, 1.24), m_stone, bevel=0.02)
    add_box("QiblaHeader", (0, 6.6, 6.65), (16.0, 0.58, 2.1), m_stone, bevel=0.02)
    add_box("QiblaCenterBack", (0, 7.05, 3.4), (3.4, 0.42, 4.6), m_mihrab_in)
    add_box("QiblaPierL", (-5.5, 6.6, 3.4), (2.8, 0.58, 4.5), m_stone)
    add_box("QiblaPierR", (5.5, 6.6, 3.4), (2.8, 0.58, 4.5), m_stone)

    # --- TRUE 3D RECESSED CARVED MIHRAB NICHE (X = 0, Y = 6.45) ---
    add_box("MihrabPierL", (-1.42, 6.38, 2.55), (0.44, 0.65, 4.9), m_marble, bevel=0.03)
    add_box("MihrabPierR", (1.42, 6.38, 2.55), (0.44, 0.65, 4.9), m_marble, bevel=0.03)
    add_box("MihrabHeader", (0, 6.38, 5.15), (3.3, 0.68, 0.52), m_marble, bevel=0.03)
    # Nested 3D Pointed Arch inside the Mihrab with Gold Trim
    add_pointed_arch_frame("MihrabArchOuter", 0.0, 6.26, 3.1, 1.24, 1.72, 0.42, 0.20, m_marble, segments=12)
    add_pointed_arch_frame("MihrabArchGold", 0.0, 6.12, 3.1, 1.12, 1.56, 0.14, 0.08, m_gold, segments=12)
    # Flanking slender Mihrab colonnettes
    for side in (-1, 1):
        add_cyl(f"MihrabCol_{side}", (side * 1.14, 6.18, 1.65), 0.095, 3.0, m_marble, verts=14)
        add_box(f"MihrabColCap_{side}", (side * 1.14, 6.18, 3.2), (0.28, 0.28, 0.22), m_gold, bevel=0.015)
    # Outer golden rectangular frame around Mihrab
    add_box("MGoldTop", (0, 6.02, 4.96), (2.85, 0.06, 0.09), m_gold)
    add_box("MGoldL", (-1.42, 6.02, 2.55), (0.09, 0.06, 4.85), m_gold)
    add_box("MGoldR", (1.42, 6.02, 2.55), (0.09, 0.06, 4.85), m_gold)

    # --- REAL 3D PERFORATED GEOMETRIC MASHRABIYA WINDOWS (X = -2.9 and +2.9, Y = 6.55) ---
    for wx in (-2.9, 2.9):
        add_pointed_arch_frame(f"HallWinArch_{wx}", wx, 6.38, 3.85, 1.15, 1.55, 0.36, 0.20, m_marble, segments=10)
        # Diagonal 3D carved wooden lattice bars (real open gaps!)
        for i in range(-4, 5):
            add_box(f"HLatA_{wx}_{i}", (wx, 6.52, 3.3 + i * 0.44), (2.3, 0.08, 0.055), m_wood, rot=(0, 0.68, 0))
            add_box(f"HLatB_{wx}_{i}", (wx, 6.52, 3.3 + i * 0.44), (2.3, 0.08, 0.055), m_wood, rot=(0, -0.68, 0))
        add_box(f"HWinMul_{wx}", (wx, 6.46, 3.35), (0.09, 0.14, 4.3), m_wood)

    # --- RECEDING 3D FLUTED MARBLE COLONNADE & POINTED ARCHES ---
    for row_idx, py in enumerate((3.5, 0.8, -1.8)):
        col_mat = m_marble_dk if row_idx == 2 else m_marble
        for cx in (-2.9, 2.9):
            add_box(f"ColBase_{py}_{cx}", (cx, py, 0.24), (0.74, 0.74, 0.48), col_mat, bevel=0.03)
            add_cyl(f"ColShaft_{py}_{cx}", (cx, py, 3.3), 0.25, 5.8, col_mat, verts=20)
            add_box(f"ColCap_{py}_{cx}", (cx, py, 6.3), (0.80, 0.80, 0.36), col_mat, bevel=0.03)
            add_box(f"ColGoldRing_{py}_{cx}", (cx, py, 6.06), (0.62, 0.62, 0.09), m_gold)
        add_pointed_arch_frame(f"HallArch_{py}", 0.0, py, 4.5, 2.9, 2.1, 0.46, 0.26, col_mat, segments=12)

    # --- ORNATE 3D MULTI-TIER BRASS MOSQUE CHANDELIER (X = 0, Y = 3.2, Z = 4.25) ---
    add_cyl("ChanRod", (0, 3.2, 5.95), 0.025, 3.4, m_gold, verts=10)
    # Outer & inner concentric brass rings
    for r_idx, (rad, rz, count) in enumerate(((1.22, 4.22, 10), (0.62, 4.58, 6))):
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.042, major_segments=32, minor_segments=8, location=(0, 3.2, rz))
        bpy.context.active_object.data.materials.append(m_gold)
        for i in range(count):
            ang = (i / count) * math.pi * 2
            lx = math.cos(ang) * rad
            ly = 3.2 + math.sin(ang) * rad
            add_cyl(f"CLamp_{r_idx}_{i}", (lx, ly, rz - 0.14), 0.062, 0.24, m_lamp, verts=10)
            add_cone(f"CCap_{r_idx}_{i}", (lx, ly, rz + 0.02), 0.08, 0.02, 0.09, m_gold, verts=10)

    # Carved Wooden Qur'an Stand (Rehal) on prayer carpet to the right-front of the character
    rx, ry = 1.15, 2.1
    add_box("RehalA", (rx, ry, 0.22), (0.42, 0.035, 0.54), m_wood, rot=(0.48, 0, 0.25), bevel=0.006)
    add_box("RehalB", (rx, ry, 0.22), (0.42, 0.035, 0.54), m_wood, rot=(-0.48, 0, 0.25), bevel=0.006)

    export_glb("mosque_hall_hero.glb")


if __name__ == "__main__":
    build_club_corner()
    build_mosque_sanctuary()
    build_mosque_hall_hero()
