"""Load MPFB2 (MakeHuman for Blender) as a Blender extension inside a bpy 4.5 module session."""
import importlib
import os
import shutil
import bpy
import addon_utils

MPFB_SRC = "/home/user/makehumancommunity/mpfb2/src/mpfb"
PKG = "bl_ext.user_default.mpfb"


def boot():
    ext_dir = bpy.utils.user_resource("EXTENSIONS", path="user_default", create=True)
    dst = os.path.join(ext_dir, "mpfb")
    if not os.path.isdir(dst):
        shutil.copytree(MPFB_SRC, dst)
    bpy.utils.refresh_script_paths()
    addon_utils.enable(PKG, default_set=True, persistent=True)

    def get(mod, key):
        return getattr(importlib.import_module(PKG + "." + mod), key)

    return (get("services.humanservice", "HumanService"), get("services.targetservice", "TargetService"),
            get("services.locationservice", "LocationService"), get("entities.objectproperties", "HumanObjectProperties"))
