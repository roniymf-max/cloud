"""Load MPFB2 (MakeHuman for Blender) as a Blender extension inside a bpy 4.5 module session."""
import importlib
import os
import shutil
import bpy
import addon_utils

MPFB_SRC = next(
    (p for p in ("/home/antigravity/makehumancommunity/mpfb2/src/mpfb", "/home/user/makehumancommunity/mpfb2/src/mpfb") if os.path.isdir(p)),
    "/home/antigravity/makehumancommunity/mpfb2/src/mpfb",
)
PKG = "bl_ext.user_default.mpfb" if bpy.app.version >= (4, 2, 0) else "mpfb"


def boot():
    if bpy.app.version >= (4, 2, 0):
        ext_dir = bpy.utils.user_resource("EXTENSIONS", path="user_default", create=True)
        dst = os.path.join(ext_dir, "mpfb")
        if not os.path.isdir(dst):
            shutil.copytree(MPFB_SRC, dst)
        bpy.utils.refresh_script_paths()
        addon_utils.enable(PKG, default_set=True, persistent=True)
    else:
        import sys
        if not hasattr(bpy.utils, "extension_path_user"):
            def _ext_path(pkg, path="", create=False):
                p = os.path.join(os.path.expanduser("~"), ".config", "blender", "4.0", "extensions_user", pkg, path)
                if create:
                    os.makedirs(p, exist_ok=True)
                return p
            bpy.utils.extension_path_user = _ext_path
        parent = os.path.dirname(MPFB_SRC)
        if parent not in sys.path:
            sys.path.insert(0, parent)
        mod = importlib.import_module("mpfb")
        mod.get_preference = lambda *a, **kw: None
        mod.MPFB_CONTEXTUAL_INFORMATION = {"__package__": "mpfb", "__package_short__": "mpfb", "__file__": mod.__file__}
        importlib.import_module("mpfb.services")

    def get(mod, key):
        return getattr(importlib.import_module(PKG + "." + mod), key)

    return (get("services.humanservice", "HumanService"), get("services.targetservice", "TargetService"),
            get("services.locationservice", "LocationService"), get("entities.objectproperties", "HumanObjectProperties"))
