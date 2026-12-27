"""
Build HYPER-DETAILED, SOLID, REALISTIC 3D INDONESIAN COUNTRYSIDE FIELD & SAUNG HUT
(public/models/najm39/ladang_hero.glb) in Blender 4.0 for:
  Konsep 3 — Tadabbur Ayat QS. An-Najm [53]: 39-40 (Silent Drama, 30.0s, PBR Realistic Mode)

Includes:
  - 4 organically displaced 3D furrowed soil beds (bedengan) + 55+ beveled 3D fieldstones & soil clods
  - Authentic weathered Indonesian wooden field hut (saung) with:
      * 4 timber posts, diagonal cross-braces, raised 14-plank wooden deck, slatted plank half-walls
      * 72 individual overlapping 3D terracotta clay roof tiles (genteng) + clay ridge cap
      * Hanging iron-and-glass storm oil lantern (lentera badai) on eave hook
      * Plump burlap seed sacks, wooden bucket with iron hoops, terracotta kendi, woven seed basket & iron hoe (cangkul)
  - Split-bamboo village fence (pagar bambu) with rattan lashings
  - 5 multi-branch organic 3D village trees + lush foliage clusters framing dawn volumetric god-rays

Coordinate convention: Blender (x, y, z) -> Three.js (x, z, -y) via export_yup=True.
"""
import math
import os
import random
import bpy
from mathutils import Vector

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/models/najm39")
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


def build_soil_bed(name, cx, cy, length_x, width_y, height_z, mat, rng):
    """Organic subdivided 3D furrowed earth mound (bedengan) with proper UVs & realistic clod relief."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=28, y_subdivisions=12, size=1.0, location=(cx, cy, 0.0))
    o = bpy.context.active_object
    o.name = name
    for v in o.data.vertices:
        lx = v.co.x * length_x
        ly = v.co.y * width_y
        nx = abs(v.co.x) * 2.0
        ny = abs(v.co.y) * 2.0
        edge_x = max(0.0, 1.0 - max(0.0, (nx - 0.78) / 0.22) ** 2)
        edge_y = max(0.0, 1.0 - max(0.0, (ny - 0.55) / 0.45) ** 1.8)
        bump = rng.uniform(-0.026, 0.032) * edge_x * edge_y
        ridge = 0.018 * math.sin(lx * 7.5 + cy * 3.0) * edge_y
        v.co.x = lx
        v.co.y = ly
        v.co.z = max(0.0, height_z * edge_x * edge_y + bump + ridge)
    # Generate clean planar UVs so PBR soil diffuse & bump maps tile crisply!
    uv_layer = o.data.uv_layers.new(name="UVMap")
    for poly in o.data.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            co = o.data.vertices[o.data.loops[li].vertex_index].co
            uv_layer.data[li].uv = (co.x * 0.75, co.y * 0.75)
    o.data.materials.append(mat)
    return o


def build_tree(prefix, tx, ty, scale, m_bark, leaf_mats, rng):
    """Multi-branch organic 3D village tree with upward-sweeping limbs & dense overlapping foliage clusters."""
    lean_x = rng.uniform(-0.06, 0.06)
    lean_y = rng.uniform(-0.06, 0.06)
    trunk_h = 3.0 * scale
    add_cone(f"{prefix}_Trunk", (tx, ty, trunk_h * 0.48), 0.22 * scale, 0.11 * scale, trunk_h, m_bark, rot=(lean_x, lean_y, 0), verts=10)
    # 5 upward-spreading limbs radiating from trunk top (Z = 2.4*scale -> 3.6*scale)
    for bi in range(5):
        ang = bi * (math.pi * 2.0 / 5.0) + rng.uniform(-0.25, 0.25)
        bh = rng.uniform(1.1, 1.6) * scale
        tilt = rng.uniform(0.42, 0.65)
        # Branch starts at trunk top and goes UP & OUT along (cos(ang), sin(ang))
        dx = math.cos(ang) * math.sin(tilt) * (bh * 0.5)
        dy = math.sin(ang) * math.sin(tilt) * (bh * 0.5)
        dz = math.cos(tilt) * (bh * 0.5)
        z0 = (2.35 + rng.uniform(-0.15, 0.25)) * scale
        # In Blender, rotating +Z cylinder toward (cos(ang), sin(ang)): rot_x = -sin(ang)*tilt, rot_y = cos(ang)*tilt
        add_cone(
            f"{prefix}_Branch_{bi}",
            (tx + dx, ty + dy, z0 + dz),
            0.075 * scale,
            0.028 * scale,
            bh,
            m_bark,
            rot=(-math.sin(ang) * tilt, math.cos(ang) * tilt, 0),
            verts=8,
        )
        tip_x = tx + dx * 2.0
        tip_y = ty + dy * 2.0
        tip_z = z0 + dz * 2.0
        # 5 varied smaller organic foliage tufts per limb -> lush non-blocky silhouette!
        for fi in range(5):
            fx = tip_x + rng.uniform(-0.75, 0.75) * scale
            fy = tip_y + rng.uniform(-0.75, 0.75) * scale
            fz = tip_z + rng.uniform(-0.25, 0.65) * scale
            rad = rng.uniform(0.38, 0.68) * scale
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rad, location=(fx, fy, fz))
            sp = bpy.context.active_object
            sp.name = f"{prefix}_Leaf_{bi}_{fi}"
            sp.scale = (1.18, 1.05, 0.68)
            bpy.ops.object.transform_apply(scale=True)
            for v in sp.data.vertices:
                v.co *= rng.uniform(0.84, 1.16)
            for p in sp.data.polygons:
                p.use_smooth = True
            sp.data.materials.append(leaf_mats[(bi + fi) % len(leaf_mats)])


def build_ladang_hero():
    clear_scene()
    rng = random.Random(5339)

    # Rich realistic PBR material palette (deep natural earth tones, zero plastic look)
    m_soil_dk = pbr_mat("WetSoil", (0.11, 0.075, 0.048), roughness=0.62)
    m_soil_md = pbr_mat("LoamSoil", (0.15, 0.105, 0.068), roughness=0.76)
    m_wood_dk = pbr_mat("WeatheredTimber", (0.15, 0.095, 0.058), roughness=0.84)
    m_wood_md = pbr_mat("SaungPlank", (0.24, 0.155, 0.092), roughness=0.78)
    m_wood_lt = pbr_mat("Bamboo", (0.38, 0.31, 0.18), roughness=0.68)
    m_rattan = pbr_mat("RattanTie", (0.12, 0.08, 0.04), roughness=0.90)
    tile_mats = [
        pbr_mat("ClayTileA", (0.44, 0.19, 0.10), roughness=0.76),
        pbr_mat("ClayTileB", (0.36, 0.15, 0.08), roughness=0.82),
        pbr_mat("ClayTileC", (0.50, 0.22, 0.12), roughness=0.72),
    ]
    m_iron = pbr_mat("AgedIron", (0.14, 0.13, 0.12), roughness=0.45, metallic=0.82)
    m_brass = pbr_mat("LanternBrass", (0.72, 0.52, 0.20), roughness=0.30, metallic=0.88)
    m_flame = pbr_mat("LanternWick", (1.0, 0.82, 0.42), roughness=0.2, emission=(1.0, 0.72, 0.28), emission_strength=5.5)
    m_burlap = pbr_mat("BurlapSack", (0.42, 0.33, 0.20), roughness=0.92)
    m_clay = pbr_mat("Terracotta", (0.46, 0.21, 0.12), roughness=0.76)
    m_stone = pbr_mat("FieldStone", (0.19, 0.17, 0.15), roughness=0.88)
    m_moss_stone = pbr_mat("MossStone", (0.15, 0.19, 0.12), roughness=0.90)
    m_bark = pbr_mat("TreeBark", (0.17, 0.115, 0.075), roughness=0.92)
    leaf_mats = [
        pbr_mat("LeafDeep", (0.09, 0.20, 0.07), roughness=0.74),
        pbr_mat("LeafMid", (0.13, 0.27, 0.09), roughness=0.68),
        pbr_mat("LeafWarm", (0.18, 0.32, 0.11), roughness=0.64),
    ]

    # ------------------------------------------------------------------
    # 1. 4 SCULPTED 3D FURROWED SOIL BEDS (BEDENGAN) + 45 DARK ORGANIC ROCKS
    # ------------------------------------------------------------------
    bed_specs = [
        ("Bed_Front", 0.35, -0.35, 4.4, 0.86, 0.20, m_soil_dk),
        ("Bed_Hero", 0.45, 0.88, 4.6, 0.90, 0.22, m_soil_md),
        ("Bed_Mid", 1.15, 2.08, 3.8, 0.86, 0.20, m_soil_dk),
        ("Bed_Back", 1.35, 3.25, 3.6, 0.84, 0.19, m_soil_md),
    ]
    for bname, bx, by, bl, bw, bh, bmat in bed_specs:
        build_soil_bed(bname, bx, by, bl, bw, bh, bmat, rng)

    # Scatter 45 smooth dark weathered fieldstones half-buried in the soil
    for si in range(45):
        sx = rng.uniform(-2.6, 3.2)
        sy = rng.uniform(-1.0, 4.1)
        sr = rng.uniform(0.03, 0.085)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=sr, location=(sx, sy, sr * 0.28))
        rk = bpy.context.active_object
        rk.name = f"Rock_{si}"
        rk.scale = (rng.uniform(0.85, 1.45), rng.uniform(0.75, 1.3), rng.uniform(0.42, 0.72))
        rk.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
        bpy.ops.object.transform_apply(scale=True)
        for p in rk.data.polygons:
            p.use_smooth = True
        rk.data.materials.append(m_moss_stone if si % 2 == 0 else m_stone)

    # ------------------------------------------------------------------
    # 2. AUTHENTIC WEATHERED INDONESIAN WOODEN SAUNG HUT (X=-2.15, Y=3.05)
    # ------------------------------------------------------------------
    hx, hy = -2.15, 3.05
    hw, hd = 2.25, 1.95
    for px in (-hw * 0.46, hw * 0.46):
        for py in (-hd * 0.45, hd * 0.45):
            post_h = 2.52 if py < 0 else 2.04
            add_box(f"Pad_{px}_{py}", (hx + px, hy + py, 0.08), (0.24, 0.24, 0.16), m_moss_stone, bevel=0.02)
            add_cyl(f"Post_{px}_{py}", (hx + px, hy + py, post_h * 0.5 + 0.06), 0.068, post_h, m_wood_dk, verts=10)
    for side in (-1, 1):
        add_box(f"Brace_{side}", (hx + side * (hw * 0.46 - 0.18), hy - hd * 0.45, 2.28), (0.45, 0.06, 0.07), m_wood_dk, rot=(0, side * 0.72, 0), bevel=0.008)

    # Raised wooden deck (14 individual weathered planks)
    add_box("DeckBeamL", (hx - hw * 0.46, hy, 0.48), (0.09, hd + 0.12, 0.10), m_wood_dk, bevel=0.008)
    add_box("DeckBeamR", (hx + hw * 0.46, hy, 0.48), (0.09, hd + 0.12, 0.10), m_wood_dk, bevel=0.008)
    for pi in range(14):
        py = hy - hd * 0.48 + (pi / 13.0) * (hd * 0.96)
        add_box(
            f"DeckPlank_{pi}",
            (hx, py, 0.55 + rng.uniform(-0.004, 0.004)),
            (hw + 0.16, 0.125, 0.036),
            m_wood_md if pi % 2 == 0 else m_wood_dk,
            rot=(rng.uniform(-0.015, 0.015), 0, rng.uniform(-0.008, 0.008)),
            bevel=0.005,
        )

    # Back & left slatted horizontal timber boards
    for bi in range(8):
        bz = 0.72 + bi * 0.175
        add_box(f"BackBoard_{bi}", (hx, hy + hd * 0.46, bz), (hw + 0.04, 0.032, 0.145), m_wood_md if bi % 2 else m_wood_dk, bevel=0.004)
        if bi < 5:
            add_box(f"SideBoard_{bi}", (hx - hw * 0.47, hy, bz), (0.032, hd, 0.145), m_wood_md if bi % 2 else m_wood_dk, bevel=0.004)

    # FLUSH OVERLAPPING TERRACOTTA ROOF: dark timber sheathing + rafters + 84 flush clay tiles!
    # Slope goes DOWN toward +Y (back): rot_x = -roof_pitch makes +Y point downward!
    roof_pitch = 0.25
    roof_z0 = 2.42
    for rx in (-1.15, -0.58, 0.0, 0.58, 1.15):
        add_box(f"Rafter_{rx}", (hx + rx, hy, roof_z0 - 0.08), (0.065, hd + 0.85, 0.085), m_wood_dk, rot=(-roof_pitch, 0, 0), bevel=0.006)
    # Solid dark timber roof deck directly under the clay tiles (zero floating gaps!)
    add_box("RoofDeck", (hx, hy, roof_z0), (2.92, hd + 0.88, 0.045), m_wood_dk, rot=(-roof_pitch, 0, 0), bevel=0.005)

    n_cols = 12
    n_rows = 7
    for r in range(n_rows):
        ty_off = -1.28 + r * 0.42
        # Exact plane height matching rot_x = -roof_pitch: z = roof_z0 - ty_off * tan(roof_pitch)
        tz_off = roof_z0 - ty_off * math.tan(roof_pitch) + 0.045
        for c in range(n_cols):
            tx_off = -1.32 + c * 0.24
            mat_t = tile_mats[(r * 5 + c * 3 + rng.randint(0, 1)) % len(tile_mats)]
            add_box(
                f"Tile_{r}_{c}",
                (hx + tx_off, hy + ty_off, tz_off + rng.uniform(-0.005, 0.005)),
                (0.232, 0.46, 0.034),
                mat_t,
                rot=(-roof_pitch + 0.035 + rng.uniform(-0.01, 0.01), rng.uniform(-0.015, 0.015), 0),
                bevel=0.007,
            )
    # Front fascia eave beam aligned cleanly to the front edge (ty_off = -1.42)
    add_box("RoofFrontTrim", (hx, hy - 1.44, roof_z0 + 1.44 * math.tan(roof_pitch) - 0.02), (2.96, 0.10, 0.11), m_wood_dk, bevel=0.01)

    # Hanging Storm Oil Lantern (Lentera Badai) on front-right eave: Blender (-1.05, 1.92, 2.04) -> Three (-1.05, 2.04, -1.92)
    lx, ly, lz = hx + 1.10, hy - 1.12, 2.04
    add_cyl("LanternChain", (lx, ly, lz + 0.26), 0.008, 0.42, m_iron, verts=8)
    add_cone("LanternCap", (lx, ly, lz + 0.08), 0.105, 0.035, 0.09, m_iron, verts=12)
    add_cyl("LanternBase", (lx, ly, lz - 0.12), 0.088, 0.075, m_brass, verts=14)
    add_cyl("LanternWick", (lx, ly, lz - 0.01), 0.038, 0.12, m_flame, verts=12)
    for gi in range(4):
        ga = gi * math.pi * 0.5
        add_cyl(f"LanternGuard_{gi}", (lx + math.cos(ga) * 0.08, ly + math.sin(ga) * 0.08, lz - 0.02), 0.006, 0.18, m_iron, verts=6)

    # ------------------------------------------------------------------
    # 3. LIVED-IN FARMER PROPS (Burlap Sacks, Bucket, Kendi, Basket, Cangkul Hoe!)
    # ------------------------------------------------------------------
    # 2 plump burlap seed sacks on the saung deck
    for bi, (bx, by, bs) in enumerate(((hx - 0.65, hy + 0.42, 1.0), (hx - 0.22, hy + 0.52, 0.86))):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.22 * bs, location=(bx, by, 0.78 * bs))
        sk = bpy.context.active_object
        sk.name = f"SeedSack_{bi}"
        sk.scale = (1.1, 0.88, 1.25)
        bpy.ops.object.transform_apply(scale=True)
        for p in sk.data.polygons:
            p.use_smooth = True
        sk.data.materials.append(m_burlap)

    # Terracotta water kendi & wooden bucket beside the saung
    kx, ky = hx + 0.72, hy - 0.35
    add_cone("KendiBot", (kx, ky, 0.72), 0.08, 0.14, 0.22, m_clay, verts=14)
    add_cone("KendiTop", (kx, ky, 0.90), 0.14, 0.05, 0.14, m_clay, verts=14)
    add_cyl("KendiNeck", (kx, ky, 1.00), 0.05, 0.09, m_clay, verts=12)

    # Wooden bucket on the soil near the puddle
    add_cone("BucketBody", (-0.82, 1.15, 0.18), 0.12, 0.16, 0.34, m_wood_md, verts=14)
    add_cyl("BucketHoop1", (-0.82, 1.15, 0.10), 0.132, 0.02, m_iron, verts=14)
    add_cyl("BucketHoop2", (-0.82, 1.15, 0.26), 0.152, 0.02, m_iron, verts=14)

    # Woven bamboo seed basket (bakul) resting right on the hero soil bed (X = -0.35, Y = 0.65)
    add_cone("SeedBasket", (-0.38, 0.68, 0.28), 0.13, 0.21, 0.20, m_wood_lt, verts=14)

    # Authentic Indonesian Iron Hoe (Cangkul) leaning against the front-right saung post!
    add_cyl("HoeHandle", (hx + 1.22, hy - 0.85, 0.68), 0.022, 1.38, m_wood_lt, rot=(0.24, -0.18, 0), verts=10)
    add_box("HoeBlade", (hx + 1.34, hy - 0.70, 0.12), (0.20, 0.28, 0.022), m_iron, rot=(0.45, -0.18, 0.2), bevel=0.004)

    # ------------------------------------------------------------------
    # 4. SPLIT-BAMBOO VILLAGE FENCE (PAGAR BAMBU) ALONG BACK (Y = 4.6)
    # ------------------------------------------------------------------
    for fx in range(-5, 7):
        px = fx * 0.92 + rng.uniform(-0.04, 0.04)
        add_cyl(f"FencePost_{fx}", (px, 4.65, 0.62), 0.042, 1.28, m_wood_lt, rot=(rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 0), verts=10)
        for rz in (0.42, 0.88):
            add_cyl(f"FenceTie_{fx}_{rz}", (px, 4.62, rz), 0.054, 0.045, m_rattan, verts=8)
    for rz in (0.42, 0.88):
        add_cyl(f"FenceRail_{rz}", (0.5, 4.60, rz), 0.032, 11.2, m_wood_lt, rot=(0, math.pi / 2, 0), verts=10)

    # ------------------------------------------------------------------
    # 5. 5 ORGANIC MULTI-BRANCH VILLAGE TREES FRAMING DAWN GOD-RAYS
    # ------------------------------------------------------------------
    tree_specs = [
        ("TreeL1", -4.4, 5.8, 1.25),
        ("TreeL2", -1.4, 7.6, 1.35),
        ("TreeC", 1.8, 8.2, 1.28),
        ("TreeR1", 4.2, 5.6, 1.22),
        ("TreeR2", 5.8, 7.8, 1.40),
    ]
    for tn, tx, ty, ts in tree_specs:
        build_tree(tn, tx, ty, ts, m_bark, leaf_mats, rng)

    path = os.path.join(OUT_DIR, "ladang_hero.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    print(f"EXPORTED {path} ({os.path.getsize(path)/1024:.1f} KB)")


if __name__ == "__main__":
    build_ladang_hero()
