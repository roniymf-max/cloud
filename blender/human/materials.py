import bpy


def hexcol(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb] + [1.0])


def mat(name, color, rough=0.7, metal=0.0, vcol=False, sheen=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if vcol:
        # base colour * vertex colour (exported as COLOR_0)
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[6].default_value = hexcol(color)
        nt.links.new(attr.outputs["Color"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    m.use_backface_culling = False
    return m


def palette(colors):
    return {
        "skin": mat("Skin", colors["skin"], 0.52, vcol=True),
        "sclera": mat("Sclera", "#ddd3c6", 0.2),
        "iris": mat("Iris", colors.get("iris", "#3b2214"), 0.15),
        "pupil": mat("Pupil", "#070505", 0.1),
        "glint": mat("EyeGlint", "#e9edf2", 0.1),
        "brow": mat("Brow", colors.get("hair", "#17110d"), 0.8),
        "mouth": mat("MouthIn", "#3a1412", 0.6),
        "teeth": mat("Teeth", "#ece6d8", 0.3),
    }
