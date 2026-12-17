#!/bin/bash
# Build every MakeHuman character GLB into public/models (bpy 4.5 venv with MPFB2).
cd "$(dirname "$0")/../.." || exit 1
PY=${BPY:-/home/user/bpy45/bin/python}
for c in dani bapak ibu pembeli; do
  "$PY" blender/mh/make_mh.py blender/characters/$c.json public/models/$c.glb > /tmp/mh_$c.log 2>&1 &
done
wait
grep -h "EXPORTED\|Error" /tmp/mh_*.log
