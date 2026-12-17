"""
Bake a procedural 3D field into a texture on a mesh's UV layout (pure numpy, no render engine).

  img = bake(obj, size, field)       field(P: (N,3) object-space points, N: (N,3) normals) -> (N,3|4) rgb[a] in 0..1

Every UV triangle is rasterised; each covered pixel gets the 3D point (and normal) interpolated
with barycentric weights, the field is evaluated for all pixels at once, and the islands are
dilated a few pixels so mip-mapping does not bleed the background in.
"""
import numpy as np


def mesh_arrays(obj, uv_name=None):
    me = obj.data
    me.calc_loop_triangles()
    uvl = me.uv_layers[uv_name] if uv_name else me.uv_layers.active
    tri = np.array([t.loops[:] for t in me.loop_triangles], dtype=np.int64)          # loop indices
    tv = np.array([t.vertices[:] for t in me.loop_triangles], dtype=np.int64)        # vertex indices
    uv = np.zeros(len(me.loops) * 2, dtype=np.float64)
    uvl.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    nr = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("normal", nr)
    nr = nr.reshape(-1, 3)
    return tri, tv, uv, co, nr


def rasterise(tri, tv, uv, co, nr, size, keep=None, va=None):
    """returns pixel indices (iy, ix), interpolated P, N (and vertex attributes) for every covered pixel."""
    ys, xs, Ps, Ns, As = [], [], [], [], []
    U = uv[tri] * size - 0.5           # (T,3,2) pixel space
    for k in range(len(tri)):
        if keep is not None and not keep[k]:
            continue
        a, b, c = U[k]
        x0 = int(max(0, np.floor(min(a[0], b[0], c[0]))))
        x1 = int(min(size - 1, np.ceil(max(a[0], b[0], c[0]))))
        y0 = int(max(0, np.floor(min(a[1], b[1], c[1]))))
        y1 = int(min(size - 1, np.ceil(max(a[1], b[1], c[1]))))
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        px = np.stack([gx.ravel(), gy.ravel()], 1).astype(np.float64)
        v0, v1 = b - a, c - a
        den = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(den) < 1e-12:
            continue
        d = px - a
        l1 = (d[:, 0] * v1[1] - v1[0] * d[:, 1]) / den
        l2 = (v0[0] * d[:, 1] - d[:, 0] * v0[1]) / den
        l0 = 1 - l1 - l2
        m = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if not m.any():
            continue
        L = np.stack([l0[m], l1[m], l2[m]], 1)
        vi = tv[k]
        Ps.append(L @ co[vi])
        Ns.append(L @ nr[vi])
        if va is not None:
            As.append(L @ va[vi])
        xs.append(px[m, 0].astype(np.int64))
        ys.append(px[m, 1].astype(np.int64))
    if not xs:
        return None
    A = np.concatenate(As) if va is not None else None
    return np.concatenate(ys), np.concatenate(xs), np.concatenate(Ps), np.concatenate(Ns), A


def dilate(img, mask, n=6):
    img = img.copy()
    mask = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img)
        cnt = np.zeros(mask.shape, dtype=np.float64)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sm = np.roll(np.roll(mask, dy, 0), dx, 1)
            si = np.roll(np.roll(img, dy, 0), dx, 1)
            acc += si * sm[..., None]
            cnt += sm
        grow = (~mask) & (cnt > 0)
        img[grow] = acc[grow] / cnt[grow][:, None]
        mask = mask | grow
    return img


def bake(obj, size, field, channels=3, background=None, keep_tri=None, uv_name=None, vattr=None, keep_mask=None, dil=6):
    """field(P, N) or, with vattr (n_verts, k), field(P, N, A)."""
    tri, tv, uv, co, nr = mesh_arrays(obj, uv_name)
    keep = keep_tri(co[tv].mean(1)) if keep_tri else keep_mask
    r = rasterise(tri, tv, uv, co, nr, size, keep, vattr)
    img = np.zeros((size, size, channels))
    if background is not None:
        img[:] = background
    mask = np.zeros((size, size), dtype=bool)
    if r is not None:
        ys, xs, P, N, A = r
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        img[ys, xs] = field(P, N, A) if vattr is not None else field(P, N)
        mask[ys, xs] = True
    img = dilate(img, mask, dil)
    return np.clip(img, 0, 1), mask


def save_png(img, path):
    """img rows are V from 0 (bottom) up; PNG rows go top-down."""
    from PIL import Image
    a = (np.clip(img[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a).save(path)
