"""
Build a HIGH-DETAIL, ANATOMICALLY SCULPTED 3D ANT + GROOVED WHEAT KERNEL
(public/models/kisai/ant_hero.glb) in Blender 4.0 for SejarahKisai Act 3 Macro Shot.

Anatomical parts:
  - Segmented Gaster (abdomen) with 5 overlapping chitin tergite rings & glossy mahogany sheen
  - Double-node Petiole waist (petiole + post-petiole)
  - Sculpted 3-lobe Thorax (pronotum, mesonotum, propodeum)
  - Triangular sculpted Head with compound eyes & serrated curved mandibles
  - Elbowed Antennae (scape + funiculus segments)
  - 6 Multi-Jointed Tapered Legs (coxa -> femur -> tibia -> tarsus claw gripping the stone!)
  - Sculpted Grooved Golden Wheat Kernel with husk crease held cleanly in the mandibles

Oriented climbing UP along +Z in Blender -> +Y in Three.js (export_yup=True),
with belly facing +Y in Blender -> -Z (toward the stone wall) in Three.js!
"""
import math
import os
import bpy

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_PATH = os.path.join(ROOT, "public/models/kisai/ant_hero.glb")
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pbr_mat(name, color, roughness=0.35, metallic=0.12, emission=None, emission_strength=0.0):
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


def smooth_obj(o):
    for p in o.data.polygons:
        p.use_smooth = True


def add_ellipsoid(name, loc, scale, mat, rot=(0, 0, 0), segs=18, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    smooth_obj(o)
    o.data.materials.append(mat)
    return o


def add_limb_seg(name, p0, p1, r0, r1, mat, verts=10):
    from mathutils import Vector
    v0, v1 = Vector(p0), Vector(p1)
    mid = (v0 + v1) * 0.5
    diff = v1 - v0
    length = diff.length
    if length < 1e-6:
        return None
    quat = diff.to_track_quat("Z", "Y")
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=length, location=mid)
    o = bpy.context.active_object
    o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = quat
    smooth_obj(o)
    o.data.materials.append(mat)
    return o


def build_ant():
    clear_scene()
    # Realistic glossy reddish-mahogany chitin palette (Formica / desert carpenter ant)
    m_chitin_dk = pbr_mat("ChitinDark", (0.09, 0.032, 0.015), roughness=0.26, metallic=0.14)
    m_chitin_md = pbr_mat("ChitinAmber", (0.19, 0.068, 0.025), roughness=0.30, metallic=0.10)
    m_chitin_lt = pbr_mat("ChitinJoint", (0.28, 0.11, 0.042), roughness=0.34, metallic=0.08)
    m_eye = pbr_mat("CompoundEye", (0.03, 0.02, 0.02), roughness=0.10, metallic=0.35)
    m_wheat = pbr_mat("WheatGrain", (0.86, 0.68, 0.34), roughness=0.62, metallic=0.0, emission=(0.35, 0.25, 0.08), emission_strength=0.18)
    m_wheat_crease = pbr_mat("WheatCrease", (0.56, 0.40, 0.16), roughness=0.78)

    # Coordinate setup (Blender): +Z = UP the wall, -Y = OUTWARD from wall (Three.js +Z), +Y = INTO wall
    # 1. SEGMENTED GASTER (ABDOMEN) with 5 overlapping tergite chitin plates!
    tergites = [
        (-0.072, -0.015, (0.014, 0.012, 0.014), m_chitin_dk),
        (-0.060, -0.018, (0.021, 0.018, 0.016), m_chitin_md),
        (-0.046, -0.020, (0.024, 0.020, 0.016), m_chitin_dk),
        (-0.033, -0.019, (0.021, 0.018, 0.014), m_chitin_md),
        (-0.022, -0.016, (0.014, 0.013, 0.011), m_chitin_dk),
    ]
    for i, (tz, ty, sc, mat) in enumerate(tergites):
        add_ellipsoid(f"GasterRing_{i}", (0.0, ty, tz), sc, mat, rot=(0.14, 0, 0))

    # 2. DOUBLE-NODE PETIOLE WAIST
    add_ellipsoid("Petiole1", (0.0, -0.013, -0.013), (0.0065, 0.0075, 0.007), m_chitin_lt)
    add_ellipsoid("Petiole2", (0.0, -0.013, -0.005), (0.0075, 0.0085, 0.007), m_chitin_md)

    # 3. SCULPTED 3-LOBE THORAX (Propodeum -> Mesonotum -> Pronotum)
    add_ellipsoid("ThoraxBack", (0.0, -0.015, 0.004), (0.011, 0.012, 0.013), m_chitin_md, rot=(-0.12, 0, 0))
    add_ellipsoid("ThoraxMid", (0.0, -0.017, 0.015), (0.013, 0.014, 0.014), m_chitin_dk)
    add_ellipsoid("ThoraxFront", (0.0, -0.016, 0.026), (0.012, 0.013, 0.012), m_chitin_md, rot=(0.15, 0, 0))

    # 4. TRIANGULAR SCULPTED ANT HEAD + COMPOUND EYES + CURVED MANDIBLES
    add_ellipsoid("HeadMain", (0.0, -0.017, 0.043), (0.0155, 0.0135, 0.0165), m_chitin_dk, rot=(-0.18, 0, 0))
    add_ellipsoid("HeadCheekL", (-0.007, -0.016, 0.048), (0.009, 0.008, 0.010), m_chitin_md)
    add_ellipsoid("HeadCheekR", (0.007, -0.016, 0.048), (0.009, 0.008, 0.010), m_chitin_md)
    # Glossy compound eyes on both sides of the head
    for side in (-1, 1):
        add_ellipsoid(f"Eye_{side}", (side * 0.0135, -0.021, 0.044), (0.0042, 0.0055, 0.0062), m_eye)
        # Curved serrated mandibles gripping the wheat grain
        m0 = (side * 0.007, -0.018, 0.055)
        m1 = (side * 0.011, -0.022, 0.064)
        m2 = (side * 0.004, -0.024, 0.071)
        add_limb_seg(f"MandBase_{side}", m0, m1, 0.0036, 0.0026, m_chitin_lt)
        add_limb_seg(f"MandTip_{side}", m1, m2, 0.0026, 0.0010, m_chitin_dk)
        # Elbowed Antennae (Scape + Funiculus)
        a0 = (side * 0.006, -0.021, 0.052)
        a1 = (side * 0.024, -0.032, 0.064)
        a2 = (side * 0.036, -0.026, 0.082)
        add_limb_seg(f"AntScape_{side}", a0, a1, 0.0016, 0.0014, m_chitin_lt)
        add_limb_seg(f"AntFun_{side}", a1, a2, 0.0014, 0.0009, m_chitin_md)

    # 5. 6 MULTI-JOINTED TAPERED LEGS (Coxa -> Femur arching UP -> Tibia -> Tarsus claw gripping stone!)
    leg_configs = [
        # (z_attach, dz_knee, dz_foot, spread_x)
        (0.024, 0.022, 0.040, 0.046),   # Front pair reaching UP to pull body
        (0.014, 0.002, -0.002, 0.052),  # Middle pair bracing laterally
        (0.004, -0.022, -0.044, 0.050), # Rear pair pushing UP from below
    ]
    for side in (-1, 1):
        for li, (za, dzk, dzf, sx) in enumerate(leg_configs):
            p_coxa = (side * 0.010, -0.012, za)
            p_knee = (side * (sx * 0.62), -0.028, za + dzk)
            p_ankle = (side * (sx * 0.94), -0.006, za + dzf * 0.82)
            p_claw = (side * (sx * 1.06), 0.002, za + dzf)  # touches stone wall face!
            add_limb_seg(f"Leg_{side}_{li}_Femur", p_coxa, p_knee, 0.0028, 0.0020, m_chitin_md)
            add_limb_seg(f"Leg_{side}_{li}_Tibia", p_knee, p_ankle, 0.0020, 0.0013, m_chitin_lt)
            add_limb_seg(f"Leg_{side}_{li}_Tarsus", p_ankle, p_claw, 0.0013, 0.0007, m_chitin_dk)

    # 6. SCULPTED GROOVED GOLDEN WHEAT KERNEL HELD IN THE MANDIBLES
    # Two subtly split plump lobes forming a real wheat-grain crease!
    wx, wy, wz = 0.003, -0.026, 0.084
    add_ellipsoid("WheatLobeL", (wx - 0.0045, wy, wz), (0.010, 0.011, 0.024), m_wheat, rot=(0.15, 0.22, 0.12))
    add_ellipsoid("WheatLobeR", (wx + 0.0045, wy, wz), (0.010, 0.011, 0.024), m_wheat, rot=(0.15, 0.22, -0.12))
    add_ellipsoid("WheatCrease", (wx, wy - 0.006, wz), (0.0025, 0.004, 0.020), m_wheat_crease, rot=(0.15, 0.22, 0.0))

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    print(f"EXPORTED {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)")


if __name__ == "__main__":
    build_ant()
