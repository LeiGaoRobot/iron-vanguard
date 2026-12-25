"""Three classic-silhouette part sets (own designs, no franchise names or markings):
  valor   white hero mech: swept twin crest, two eyes, layered white / navy armour, twin saber hilts on the pack
  trooper mono-eye line mech: round brimmed helm, eye on a rail, face hoses, one spiked shoulder + one slab shield
  iron    super-robot giant: barrel body, red furnace louvres on the chest, drum forearms with big fists

Run (preview only, nothing under site/ is touched):
  blender -b -P build_parts_classic.py -- --pv <dir>
Same PT_ / PV_ / PH_ contract as build_parts.py, whose helpers are exec'd below.
"""
import os, sys
_H = os.path.dirname(os.path.abspath(__file__))
_p = open(os.path.join(_H, "build_parts.py"), encoding="utf-8").read().split("\n")
_cut = next(i for i, l in enumerate(_p) if l.startswith("# =====") and "HEADS" in l)
__file__ = os.path.join(_H, "build_parts.py")
exec(compile("\n".join(_p[:_cut]), "build_parts_head", "exec"))

# >>> BUILDERS (build_parts.py execs everything between these markers)
from mathutils import Vector

# ---------------------------------------------------------------- shape helpers
_ball, _cyl, _torus = ball, cyl, torus
def lo_ball(loc, r, material, parent, scale=(1, 1, 1), sub=2):
    """Low-poly sphere for the game: 14 x 8 (big) or 10 x 6 (small) instead of an ico sphere."""
    big = r > 0.3
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16 if big else 10, ring_count=9 if big else 6, radius=r, location=loc)
    o = bpy.context.object; o.scale = scale
    return _finish(o, nm("Ball"), material, 0, parent, True)
def lo_cyl(loc, r, h, material, parent, rot=(0, 0, 0), verts=12, r2=None, smooth=True):
    big = max(r, r2 or 0)
    v = verts if verts <= 8 else 20 if big > 0.5 else 16 if big > 0.3 else 12 if big > 0.12 else 8
    return _cyl(loc, r, h, material, parent, rot, v, r2, smooth)
def lo_torus(loc, r, t, material, parent, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, major_segments=20 if r > 0.4 else 14, minor_segments=5 if t > 0.045 else 4, location=loc, rotation=rot)
    return _finish(bpy.context.object, nm("Torus"), material, 0, parent, True)
M["Furnace"] = mat("Furnace", "#ffc890", 0.3, emit="#ff8a30", strength=1.6)

def merge_groups(K):
    """Join every PT_ group into one mesh per material (bevels applied): 40 draw calls a mech instead of 300."""
    import bmesh
    from mathutils import Matrix
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for g in [c for c in K.children if c.name.startswith("PT_")]:
        by = {}
        for o in [c for c in g.children if c.type == "MESH"]: by.setdefault(o.data.materials[0].name, []).append(o)
        for name, objs in by.items():
            bm = bmesh.new()
            for o in objs:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_basis)
                if o.matrix_basis.determinant() < 0: me.flip_normals()
                bm.from_mesh(me); bpy.data.meshes.remove(me)
            me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
            me.materials.clear(); me.materials.append(objs[0].data.materials[0])
            for p in me.polygons: p.material_index = 0
            m = bpy.data.objects.new(nm("Mg" + name), me); link(m); m.parent = g
            for o in objs: bpy.data.objects.remove(o)
def mesh(verts, faces, material, parent, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, name="Shape"):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    import bmesh
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    o = bpy.data.objects.new(name, me); link(o); o.location = loc; o.rotation_euler = rot
    return _finish(o, nm(name), material, bevel, parent)

def frus(loc, bot, top, h, material, parent, rot=(0, 0, 0), off=(0, 0), bevel=0.0):
    """Block with separate bottom / top (width, depth) and a top offset."""
    v = []
    for (w, d), z, (ox, oy) in ((bot, -h / 2, (0, 0)), (top, h / 2, off)):
        v += [(ox - w / 2, oy - d / 2, z), (ox + w / 2, oy - d / 2, z), (ox + w / 2, oy + d / 2, z), (ox - w / 2, oy + d / 2, z)]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh(v, f, material, parent, loc, rot, bevel, "Frus")

def plate(pts, t, material, parent, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, plane="xz"):
    """Convex polygon in XZ (or YZ) extruded by t along the third axis."""
    n = len(pts)
    P = (lambda a, b, c: (a, c, b)) if plane == "xz" else (lambda a, b, c: (c, a, b))
    v = [P(a, b, -t / 2) for a, b in pts] + [P(a, b, t / 2) for a, b in pts]
    f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh(v, f, material, parent, loc, rot, bevel, "Plate")

def mir(pts, s): return [(a * s, b) for a, b in pts]
ACROSS = (0, math.pi / 2, 0)

def hand(fo, s, y=1.0, k=1.0, m="Frame"):
    """Closed fist on the end of the forearm: palm, four knuckles, thumb."""
    cyl((0, y - 0.16 * k, -0.06), 0.13 * k, 0.2 * k, M["Joint"], fo, rot=ALONG_Y)
    box((0, y + 0.06 * k, -0.06), (0.32 * k, 0.28 * k, 0.36 * k), M[m], fo, bevel=0.03 * k)
    for i in range(4):
        box((-s * 0.02, y + 0.23 * k, 0.075 * k - i * 0.09 * k - 0.06), (0.32 * k, 0.12 * k, 0.078 * k), M[m], fo, bevel=0.015 * k)
    box((-s * 0.18 * k, y + 0.12 * k, 0.06 * k - 0.06), (0.09 * k, 0.24 * k, 0.1 * k), M[m], fo, bevel=0.015 * k)

# ================================================================= VALOR (white hero)
def valor():
    # ---- head: slim helm, two eyes under a brow, a split crest that leaves the temples and sweeps back
    K = kit("P_head_valor"); g = pt(K, "headvalor", "M_Head")
    cyl((0, 0, 0.06), 0.17, 0.17, M["Joint"], g)
    frus((0, -0.03, 0.34), (0.56, 0.66), (0.4, 0.46), 0.4, M["Armor"], g, off=(0, -0.03), bevel=0.05)
    frus((0, 0.3, 0.14), (0.24, 0.16), (0.36, 0.24), 0.2, M["Armor"], g, bevel=0.025)       # jaw
    for k in (-1, 0, 1): box((k * 0.075, 0.425, 0.13), (0.03, 0.02, 0.1), M["Frame"], g)        # mouth slots
    box((0, 0.3, 0.3), (0.45, 0.14, 0.11), M["Black"], g)
    for s in (-1, 1):
        plate(mir([(0.035, -0.03), (0.17, -0.015), (0.2, 0.04), (0.05, 0.005)], s), 0.03, M["Visor"], g, (0, 0.38, 0.3))
        box((s * 0.1, 0.4, 0.21), (0.1, 0.02, 0.018), M["Frame"], g, rot=(0, s * R(18), 0))
        frus((s * 0.27, 0.1, 0.2), (0.08, 0.32), (0.11, 0.46), 0.32, M["Armor"], g, bevel=0.02)  # cheek
        cyl((s * 0.31, -0.06, 0.34), 0.1, 0.08, M["Armor2"], g, rot=ACROSS, verts=14)
        # crest: a broad blade rooted at each temple, swept up and back like a wing, with a navy inner step
        plate([(0.16, -0.06), (0.2, 0.1), (-0.42, 0.62), (-0.34, 0.34), (-0.14, -0.06)], 0.05, M["Armor"], g, (s * 0.35, 0.02, 0.42), (0, s * R(24), 0), plane="yz", bevel=0.012)
        plate([(0.22, 0.02), (0.23, 0.12), (-0.42, 0.68), (-0.4, 0.58)], 0.07, M["Hazard"], g, (s * 0.35, 0.02, 0.42), (0, s * R(24), 0), plane="yz")
        plate(mir([(0.02, 0.0), (0.22, 0.05), (0.25, 0.14), (0.02, 0.07)], s), 0.09, M["Armor2"], g, (0, 0.31, 0.37))       # brow
    plate([(-0.34, 0.0), (0.3, -0.06), (0.24, 0.06), (-0.36, 0.26)], 0.1, M["Armor2"], g, (0, 0.0, 0.52), plane="yz", bevel=0.015)
    # ---- core: white V chest over a navy waist, a teal core lens, side intakes
    K = kit("P_core_valor"); g = pt(K, "corevalor", "M_Torso")
    for side, s in SIDES: pv(K, "corevalor", f"W_Back{side}", (s * 0.86, -0.62, 1.6))      # shoulder weapons clear of the head
    cyl((0, 0, 0.0), 0.32, 0.2, M["Joint"], g, verts=16)
    frus((0, 0, 0.26), (0.8, 0.62), (0.96, 0.72), 0.5, M["Frame"], g, bevel=0.04)
    for i in range(3):
        frus((0, 0.33 + i * 0.03, 0.1 + i * 0.16), (0.44 + i * 0.1, 0.12), (0.54 + i * 0.1, 0.14), 0.14, M["Armor" if i == 1 else "Armor2"], g, bevel=0.02)
    frus((0, -0.03, 0.98), (1.24, 0.84), (1.74, 1.0), 0.86, M["Armor2"], g, bevel=0.07)
    for s in (-1, 1):
        plate(mir([(0.13, -0.38), (0.3, -0.3), (0.84, 0.1), (0.84, 0.4), (0.13, 0.4)], s), 0.26, M["Armor"], g, (0, 0.54, 1.03), (R(-5), 0, s * R(-9)), bevel=0.04)
        plate(mir([(0.16, -0.46), (0.3, -0.4), (0.84, 0.0), (0.84, 0.07), (0.3, -0.31), (0.16, -0.38)][:4], s), 0.2, M["Accent"], g, (0, 0.53, 1.02), (R(-5), 0, s * R(-9)))
        grille((s * 0.56, 0.71 - 0.09, 1.24), (0.34, 0.09, 0.16), g, n=4, axis="z")
        frus((s * 0.4, 0.05, 1.53), (0.42, 0.86), (0.26, 0.6), 0.2, M["Armor"], g, bevel=0.03)
    frus((0, 0.6, 0.98), (0.14, 0.2), (0.3, 0.24), 0.74, M["Armor2"], g, bevel=0.03)
    cyl((0, 0.73, 1.12), 0.12, 0.05, M["Frame"], g, rot=ALONG_Y, verts=6, smooth=False)
    cyl((0, 0.76, 1.12), 0.085, 0.04, M["Visor"], g, rot=ALONG_Y, verts=6, smooth=False)
    box((0, -0.06, 1.48), (0.8, 0.8, 0.16), M["Frame"], g, bevel=0.03)
    cyl((0, 0.12, 1.6), 0.23, 0.12, M["Joint"], g, verts=16)
    # ---- arms: stepped square pauldron with a raised outer edge, slim forearm with a small arm blade-guard
    K = kit("P_arms_valor")
    for side, s in SIDES:
        sh = pt(K, "armsvalor", f"M_Shoulder{side}")
        ball((0, 0, 0), 0.29, M["Joint"], sh)
        frus((s * 0.3, 0, 0.12), (0.72, 0.98), (0.6, 0.82), 0.62, M["Armor"], sh, bevel=0.06)
        plate([(-0.5, -0.36), (0.5, -0.36), (0.56, 0.3), (0.2, 0.52), (-0.2, 0.52), (-0.56, 0.3)], 0.09, M["Armor"], sh, (s * 0.69, 0, 0.12), (0, s * R(8), 0), plane="yz", bevel=0.025)
        plate([(-0.3, -0.22), (0.3, -0.22), (0.34, 0.16), (-0.34, 0.16)], 0.05, M["Armor2"], sh, (s * 0.74, 0, 0.1), (0, s * R(8), 0), plane="yz", bevel=0.01)
        box((s * 0.3, 0.46, 0.2), (0.34, 0.06, 0.1), M["Hazard"], sh, bevel=0.01)
        box((s * 0.3, 0, -0.22), (0.62, 0.8, 0.1), M["Accent"], sh, bevel=0.02)
        ar = pt(K, "armsvalor", f"M_Arm{side}")
        cyl((0, 0, -0.4), 0.15, 0.8, M["Frame"], ar)
        frus((0, 0, -0.42), (0.4, 0.42), (0.48, 0.5), 0.56, M["Armor2"], ar, bevel=0.04)
        cyl((0, 0, -0.84), 0.19, 0.46, M["Joint"], ar, rot=ACROSS)
        fo = pt(K, "armsvalor", f"M_Fore{side}")
        ball((0, 0, 0), 0.2, M["Joint"], fo)
        frus((0, 0.36, -0.05), (0.5, 0.52), (0.38, 0.4), 0.86, M["Armor"], fo, rot=ALONG_Y, bevel=0.05)
        plate([(-0.12, -0.2), (0.78, -0.14), (0.9, 0.0), (0.78, 0.14), (-0.12, 0.2), (-0.34, 0.0)], 0.08, M["Armor2"], fo, (s * 0.29, 0.16, -0.05), plane="yz", bevel=0.02)
        box((s * 0.34, 0.5, -0.05), (0.03, 0.42, 0.07), M["Hazard"], fo)
        torus((0, 0.8, -0.06), 0.18, 0.04, M["Accent"], fo, rot=ALONG_Y)
        hand(fo, s, 0.98)
    # ---- legs: white, long shin with a tall kneecap, navy ankle, red shoe; own skirts
    K = kit("P_legs_valor"); h = pt(K, "legsvalor", "M_Hips")
    box((0, 0, 0.02), (0.96, 0.7, 0.46), M["Frame"], h, bevel=0.05)
    cyl((0, 0, -0.08), 0.2, 1.36, M["Joint"], h, rot=ACROSS)
    frus((0, 0.4, -0.12), (0.18, 0.14), (0.34, 0.2), 0.56, M["Armor2"], h, bevel=0.03)
    box((0, 0.51, 0.02), (0.12, 0.04, 0.12), M["Hazard"], h, rot=(0, R(45), 0))
    for s in (-1, 1):
        plate(mir([(0.0, 0.3), (0.44, 0.3), (0.5, -0.26), (0.24, -0.48), (0.02, -0.2)], s), 0.12, M["Armor"], h, (s * 0.16, 0.45, -0.12), (R(16), 0, 0), bevel=0.025)
        box((s * 0.4, 0.54, 0.02), (0.26, 0.06, 0.1), M["Accent"], h, rot=(R(16), 0, 0))
        plate([(-0.36, 0.28), (0.36, 0.28), (0.42, -0.34), (0.0, -0.52), (-0.42, -0.34)], 0.11, M["Armor"], h, (s * 0.84, 0, -0.14), (0, s * R(-10), 0), plane="yz", bevel=0.025)
    frus((0, -0.44, -0.16), (0.9, 0.12), (0.8, 0.16), 0.62, M["Armor"], h, rot=(R(-14), 0, 0), bevel=0.03)
    for side, s in SIDES:
        th = pt(K, "legsvalor", f"M_Thigh{side}")
        ball((0, 0, 0), 0.25, M["Joint"], th)
        cyl((0, 0, -0.55), 0.17, 1.0, M["Frame"], th)
        frus((0, 0.02, -0.52), (0.5, 0.54), (0.58, 0.6), 0.84, M["Armor"], th, bevel=0.05)
        box((0, -0.28, -0.6), (0.3, 0.08, 0.5), M["Armor2"], th, bevel=0.01)
        sh = pt(K, "legsvalor", f"M_Shin{side}")
        cyl((0, 0, 0), 0.22, 0.56, M["Joint"], sh, rot=ACROSS)
        frus((0, 0.02, -0.6), (0.7, 0.84), (0.52, 0.58), 0.98, M["Armor"], sh, bevel=0.06)
        plate([(-0.17, -0.42), (0.17, -0.42), (0.22, 0.1), (0.13, 0.36), (-0.13, 0.36), (-0.22, 0.1)], 0.16, M["Armor"], sh, (0, 0.34, 0.02), (R(-6), 0, 0), bevel=0.03)
        plate([(-0.09, -0.12), (0.09, -0.12), (0.12, 0.06), (0.0, 0.18), (-0.12, 0.06)], 0.05, M["Armor2"], sh, (0, 0.44, 0.1), (R(-6), 0, 0))
        for k in (-1, 1):
            plate([(-0.38, -0.36), (0.1, -0.36), (0.22, 0.3), (-0.16, 0.42)], 0.07, M["Armor2"], sh, (k * 0.34, -0.06, -0.68), (0, k * R(-6), 0), plane="yz", bevel=0.015)
        frus((0, -0.38, -0.62), (0.42, 0.2), (0.34, 0.26), 0.7, M["Frame"], sh, bevel=0.03)
        bell((0, -0.44, -0.92), 0.17, 0.12, 0.2, sh)
        ft = pt(K, "legsvalor", f"M_Foot{side}")
        ball((0, 0, 0), 0.21, M["Joint"], ft)
        frus((0, 0.0, 0.0), (0.72, 0.74), (0.6, 0.56), 0.24, M["Armor2"], ft, bevel=0.03)
        frus((0, 0.18, -0.2), (0.74, 1.5), (0.6, 1.0), 0.28, M["Armor"], ft, off=(0, -0.12), bevel=0.04)
        frus((0, 0.62, -0.16), (0.5, 0.62), (0.36, 0.3), 0.24, M["Armor2"], ft, off=(0, -0.12), bevel=0.03)
        box((0, 0.12, -0.33), (0.78, 1.5, 0.06), M["Frame"], ft)
    # ---- pack: compact box, twin saber hilts angled over the shoulders, two folded fins
    K = kit("P_pack_valor"); g = pt(K, "packvalor", "M_Pack")
    frus((0, 0, 0.06), (0.86, 0.44), (1.06, 0.5), 0.96, M["Armor2"], g, bevel=0.05)
    frus((0, -0.26, 0.14), (0.4, 0.12), (0.52, 0.16), 0.6, M["Armor"], g, bevel=0.03)
    grille((0, -0.35, 0.14), (0.26, 0.04, 0.34), g, n=5)
    for idx, s in ((1, -1), (2, 1)):
        pv(K, "packvalor", f"T_Back{idx}", (s * 0.36, -0.28, -0.72))
        bell((s * 0.36, -0.26, -0.54), 0.24, 0.16, 0.3, g)
        a, b = Vector((s * 0.4, -0.16, 0.42)), Vector((s * 0.72, -0.32, 1.3)); d = (b - a).normalized()
        rod(tuple(a), tuple(a + d * 0.26), 0.12, M["Frame"], g, verts=12)
        rod(tuple(a + d * 0.2), tuple(b), 0.065, M["Armor"], g, verts=12)
        rod(tuple(b - d * 0.12), tuple(b), 0.085, M["Hazard"], g, verts=12)
        rod(tuple(a + d * 0.42), tuple(a + d * 0.48), 0.08, M["Accent"], g, verts=12)
        wg = pt(K, "packvalor", f"M_Wing{side_name(s)}")
        plate(mir([(0.05, 0.12), (0.5, 0.18), (1.0, -0.3), (0.86, -0.66), (0.3, -0.2)], s), 0.07, M["Armor"], wg, (0, -0.1, 0), bevel=0.015)
        plate(mir([(0.5, 0.18), (0.62, 0.17), (1.08, -0.28), (1.0, -0.3)], s), 0.09, M["Accent"], wg, (0, -0.1, 0))

# ================================================================= TROOPER (mono-eye line mech)
def trooper():
    K = kit("P_head_trooper"); g = pt(K, "headtrooper", "M_Head")
    cyl((0, 0, 0.05), 0.2, 0.16, M["Joint"], g)
    ball((0, -0.02, 0.36), 0.38, M["Armor"], g, scale=(1.0, 1.08, 0.84), sub=3)
    cyl((0, 0.0, 0.42), 0.44, 0.07, M["Armor2"], g, r2=0.4, verts=24)                    # helmet brim
    cyl((0, 0.02, 0.3), 0.385, 0.16, M["Black"], g, verts=24)                              # eye rail
    cyl((0, 0.02, 0.2), 0.41, 0.06, M["Armor2"], g, r2=0.4, verts=24)
    cyl((0.1, 0.4, 0.3), 0.085, 0.07, M["Frame"], g, rot=ALONG_Y, verts=16)
    cyl((0.1, 0.44, 0.3), 0.062, 0.05, M["Visor"], g, rot=ALONG_Y, verts=16)
    for s in (-1, 1): box((s * 0.24, 0.31, 0.3), (0.035, 0.1, 0.16), M["Armor2"], g, rot=(0, 0, s * R(-36)))
    frus((0, 0.36, 0.1), (0.24, 0.24), (0.34, 0.3), 0.22, M["Armor2"], g, bevel=0.04)       # respirator
    grille((0, 0.49, 0.1), (0.16, 0.05, 0.1), g, n=3)
    for s in (-1, 1):       # twin filter canisters, splayed; flared neck guard behind
        d = Vector((s * 0.75, 0.6, -0.28)).normalized(); a = Vector((s * 0.14, 0.38, 0.08))
        rod(tuple(a), tuple(a + d * 0.24), 0.1, M["Frame"], g, verts=14); rod(tuple(a + d * 0.2), tuple(a + d * 0.27), 0.115, M["Joint"], g, verts=14)
    frus((0, -0.36, 0.14), (0.86, 0.12), (0.6, 0.2), 0.26, M["Armor2"], g, off=(0, 0.1), bevel=0.03)
    plate([(-0.3, 0.0), (0.24, 0.02), (0.1, 0.13), (-0.24, 0.14)], 0.07, M["Accent"], g, (0, -0.04, 0.65), plane="yz", bevel=0.01)
    cyl((-0.33, -0.12, 0.7), 0.014, 0.52, M["Piston"], g, rot=(R(-14), 0, 0), smooth=False)

    K = kit("P_core_trooper"); g = pt(K, "coretrooper", "M_Torso")
    for side, s in SIDES: pv(K, "coretrooper", f"W_Back{side}", (s * 0.9, -0.62, 1.6))      # shoulder weapons clear of the head
    cyl((0, 0, 0.0), 0.36, 0.2, M["Joint"], g, verts=16)
    cyl((0, 0, 0.26), 0.44, 0.5, M["Frame"], g, r2=0.5, verts=20)
    for i in range(3): torus((0, 0, 0.12 + i * 0.14), 0.47 + i * 0.02, 0.05, M["Joint"], g)
    o = ball((0, 0.02, 1.0), 0.62, M["Armor"], g, scale=(1.42, 0.98, 0.82), sub=3)
    frus((0, -0.06, 1.24), (1.5, 0.8), (1.3, 0.74), 0.4, M["Armor"], g, bevel=0.1)
    frus((0, 0.52, 0.92), (0.5, 0.26), (0.7, 0.2), 0.56, M["Armor2"], g, bevel=0.05)         # hatch
    cyl((0, 0.67, 0.92), 0.1, 0.05, M["Frame"], g, rot=ALONG_Y, verts=14)
    box((0, 0.69, 0.92), (0.12, 0.03, 0.025), M["Accent"], g)
    for s in (-1, 1):
        grille((s * 0.5, 0.5, 1.22), (0.26, 0.1, 0.16), g, n=3)
        cable([(s * 0.36, 0.52, 0.72), (s * 0.62, 0.46, 0.46), (s * 0.68, 0.16, 0.24), (s * 0.58, -0.28, 0.2), (s * 0.44, -0.5, 0.4)], 0.075, M["Frame"], g)
        for p in ((0.5, 0.49, 0.58), (0.65, 0.31, 0.35), (0.63, -0.06, 0.22)): ball((s * p[0], p[1], p[2]), 0.092, M["Joint"], g, sub=1)
        cyl((s * 0.62, 0, 1.45), 0.2, 0.1, M["Armor2"], g, r2=0.15, verts=16)
    cyl((0, 0.06, 1.48), 0.42, 0.16, M["Armor2"], g, r2=0.34, verts=20)
    cyl((0, 0.12, 1.6), 0.25, 0.1, M["Joint"], g, verts=16)

    K = kit("P_arms_trooper")
    for side, s in SIDES:
        sh = pt(K, "armstrooper", f"M_Shoulder{side}")
        ball((0, 0, 0), 0.31, M["Joint"], sh)
        if side == "R":     # rammer: round pauldron with a ridge of four equal ram studs
            ball((s * 0.34, 0, 0.14), 0.56, M["Armor"], sh, scale=(0.92, 1.0, 0.86), sub=3)
            cyl((s * 0.3, 0, -0.1), 0.56, 0.1, M["Armor2"], sh, r2=0.55, verts=24)
            box((s * 0.66, 0, 0.49), (0.34, 0.8, 0.16), M["Armor2"], sh, rot=(0, s * R(42), 0), bevel=0.03)
            d = Vector((s * math.sin(R(42)), 0, math.cos(R(42))))
            for y in (-0.3, -0.1, 0.1, 0.3):
                c = Vector((s * 0.66, y, 0.49)) + d * 0.2
                cyl(tuple(c), 0.095, 0.26, M["Joint"], sh, rot=tuple(d.to_track_quat("Z", "Y").to_euler()), r2=0.03, verts=6, smooth=False)
        else:               # slab shield hung off the shoulder on a bracket
            ball((s * 0.24, 0, 0.1), 0.45, M["Armor"], sh, scale=(0.9, 1.0, 0.86), sub=3)
            box((s * 0.6, 0, 0.12), (0.3, 0.3, 0.2), M["Frame"], sh, bevel=0.02)
            tilt = (0, s * R(90 - 7), 0)            # round buckler with a boss and spokes
            cyl((s * 0.82, 0, 0.0), 0.8, 0.12, M["Armor"], sh, rot=tilt, r2=0.72, verts=28)
            cyl((s * 0.89, 0, 0.0), 0.56, 0.05, M["Armor2"], sh, rot=tilt, verts=28)
            cyl((s * 0.94, 0, 0.0), 0.2, 0.16, M["Accent"], sh, rot=tilt, r2=0.12, verts=16)
            for i in range(6):
                a = R(i * 60 + 30); y, z = 0.64 * math.cos(a), 0.64 * math.sin(a)
                cyl((s * 0.885 - s * z * 0.12, y, z), 0.05, 0.05, M["Joint"], sh, rot=tilt, verts=8)
        ar = pt(K, "armstrooper", f"M_Arm{side}")
        cyl((0, 0, -0.42), 0.25, 0.72, M["Armor2"], ar, r2=0.28, verts=16)
        cyl((0, 0, -0.84), 0.22, 0.5, M["Joint"], ar, rot=ACROSS, verts=16)
        fo = pt(K, "armstrooper", f"M_Fore{side}")
        ball((0, 0, 0), 0.23, M["Joint"], fo)
        cyl((0, 0.4, -0.05), 0.25, 0.84, M["Armor"], fo, rot=ALONG_Y, r2=0.33, verts=18)
        cyl((0, 0.8, -0.05), 0.35, 0.1, M["Armor2"], fo, rot=ALONG_Y, verts=18)
        box((0, 0.4, 0.25), (0.22, 0.4, 0.06), M["Armor2"], fo, bevel=0.015)
        hand(fo, s, 1.0, 1.06, "Joint")

    K = kit("P_legs_trooper"); h = pt(K, "legstrooper", "M_Hips")
    box((0, 0, 0.02), (1.0, 0.76, 0.44), M["Frame"], h, bevel=0.06)
    cyl((0, 0, -0.08), 0.22, 1.4, M["Joint"], h, rot=ACROSS)
    frus((0, 0.42, -0.14), (0.26, 0.2), (0.36, 0.22), 0.56, M["Armor2"], h, bevel=0.06)
    for s in (-1, 1):
        frus((s * 0.4, 0.42, -0.2), (0.52, 0.16), (0.42, 0.16), 0.62, M["Armor"], h, rot=(R(18), 0, 0), bevel=0.05)
        frus((s * 0.86, 0, -0.18), (0.16, 0.96), (0.16, 0.7), 0.66, M["Armor"], h, rot=(0, s * R(-14), 0), bevel=0.05)
    frus((0, -0.44, -0.18), (1.04, 0.16), (0.86, 0.16), 0.66, M["Armor"], h, rot=(R(-16), 0, 0), bevel=0.05)
    for side, s in SIDES:
        th = pt(K, "legstrooper", f"M_Thigh{side}")
        ball((0, 0, 0), 0.27, M["Joint"], th)
        cyl((0, 0, -0.54), 0.31, 0.84, M["Armor2"], th, r2=0.35, verts=18)
        sh = pt(K, "legstrooper", f"M_Shin{side}")
        cyl((0, 0, 0), 0.24, 0.6, M["Joint"], sh, rot=ACROSS, verts=16)
        cyl((0, 0, -0.62), 0.55, 1.0, M["Armor"], sh, r2=0.33, verts=20)                    # flared boot leg
        cyl((0, 0, -1.08), 0.585, 0.12, M["Armor2"], sh, r2=0.565, verts=20)
        ball((0, 0.27, 0.04), 0.25, M["Armor"], sh, scale=(1.0, 0.7, 1.2), sub=3)
        cable([(s * 0.3, 0.1, -0.06), (s * 0.5, 0.0, -0.34), (s * 0.58, -0.14, -0.66), (s * 0.5, -0.3, -0.92)], 0.06, M["Frame"], sh)
        for z in (-0.5, -0.72): box((0, 0.47 - (z + 0.5) * 0.2, z), (0.24, 0.05, 0.05), M["Frame"], sh, rot=(R(12), 0, 0))
        bell((0, -0.5, -0.78), 0.18, 0.13, 0.22, sh)
        ft = pt(K, "legstrooper", f"M_Foot{side}")
        ball((0, 0, 0), 0.23, M["Joint"], ft)
        ball((0, 0.24, -0.2), 0.5, M["Armor2"], ft, scale=(0.84, 1.55, 0.5), sub=3)
        cyl((0, 0.2, -0.31), 0.46, 0.1, M["Frame"], ft, verts=20).scale = (0.98, 1.72, 1)

    K = kit("P_pack_trooper"); g = pt(K, "packtrooper", "M_Pack")
    frus((0, 0, 0.02), (1.0, 0.46), (0.9, 0.46), 0.96, M["Armor2"], g, bevel=0.07)
    cyl((0, -0.24, 0.1), 0.24, 0.78, M["Frame"], g, verts=16)
    for z in (-0.12, 0.1, 0.32): torus((0, -0.24, z), 0.24, 0.03, M["Joint"], g)
    for idx, s in ((1, -1), (2, 1)):
        pv(K, "packtrooper", f"T_Back{idx}", (s * 0.36, -0.36, -0.7))
        cyl((s * 0.4, -0.26, 0.04), 0.25, 0.72, M["Armor"], g, r2=0.2, verts=18)
        ball((s * 0.4, -0.26, 0.4), 0.2, M["Armor"], g, scale=(1, 1, 0.7))
        bell((s * 0.4, -0.3, -0.48), 0.27, 0.18, 0.3, g)
        ph(K, "packtrooper", f"M_Wing{side_name(s)}")

# ================================================================= IRON (super-robot giant)
def iron():
    K = kit("P_head_iron"); g = pt(K, "headiron", "M_Head")
    cyl((0, 0, 0.05), 0.24, 0.16, M["Joint"], g)
    cyl((0, 0, 0.32), 0.34, 0.46, M["Armor"], g, r2=0.3, verts=8, smooth=False)
    frus((0, 0.28, 0.24), (0.3, 0.18), (0.42, 0.18), 0.36, M["Armor2"], g, bevel=0.03)       # steel face
    for i in range(4): box((-0.105 + i * 0.07, 0.385, 0.15), (0.03, 0.03, 0.14), M["Black"], g)
    box((0, 0.37, 0.32), (0.4, 0.05, 0.1), M["Black"], g)
    for s in (-1, 1):
        plate(mir([(0.03, -0.035), (0.18, -0.02), (0.19, 0.045), (0.04, 0.0)], s), 0.03, M["Visor"], g, (0, 0.4, 0.32))
        cyl((s * 0.35, 0, 0.3), 0.15, 0.12, M["Armor2"], g, rot=ACROSS, verts=16)
        cyl((s * 0.43, 0, 0.3), 0.08, 0.08, M["Accent"], g, rot=ACROSS, verts=16)
        rod((s * 0.42, -0.02, 0.36), (s * 0.62, -0.1, 0.62), 0.07, M["Armor2"], g, verts=12)   # bull horns: out, then up
        o = Vector((s * 0.62, -0.1, 0.62)); t = Vector((s * 0.6, -0.12, 0.98)); d = (t - o).normalized()
        cyl(tuple((o + t) / 2), 0.075, (t - o).length, M["Armor2"], g, rot=tuple(d.to_track_quat("Z", "Y").to_euler()), r2=0.008, verts=12)
        ball(tuple(o), 0.078, M["Armor2"], g, sub=2)
    cyl((0, 0.0, 0.56), 0.36, 0.08, M["Accent"], g, r2=0.33, verts=8, smooth=False)            # brow band
    cyl((0, 0, 0.66), 0.27, 0.14, M["Armor"], g, r2=0.12, verts=8, smooth=False)

    K = kit("P_core_iron"); g = pt(K, "coreiron", "M_Torso")
    for side, s in SIDES: pv(K, "coreiron", f"W_Back{side}", (s * 0.98, -0.78, 1.52))      # shoulder weapons clear of the head
    cyl((0, 0, 0.0), 0.42, 0.2, M["Joint"], g, verts=20)
    cyl((0, 0, 0.3), 0.54, 0.6, M["Armor2"], g, r2=0.62, verts=24)
    for z in (0.14, 0.32, 0.5): torus((0, 0, z), 0.55 + (z - 0.1) * 0.13, 0.03, M["Frame"], g)
    cyl((0, 0, 1.02), 0.68, 0.92, M["Armor"], g, r2=0.98, verts=28).scale = (1, 0.8, 1)      # barrel chest
    cyl((0, 0, 1.52), 0.97, 0.12, M["Armor"], g, r2=0.8, verts=28).scale = (1, 0.8, 1)
    # furnace: one trapezoid housing with four stacked red louvres that get narrower downward, hot gaps between
    frus((0, 0.62, 1.06), (0.82, 0.2), (1.34, 0.26), 0.8, M["Frame"], g, off=(0, 0.1), bevel=0.04)
    for i in range(4):
        z = 0.76 + i * 0.2; w = 0.74 + i * 0.13; y = 0.71 + i * 0.026
        frus((0, y, z), (w, 0.16), (w + 0.1, 0.16), 0.145, M["Accent"], g, rot=(R(-16), 0, 0), bevel=0.02)
        if i: box((0, y - 0.0, z - 0.1), (w * 0.9, 0.1, 0.025), M["Furnace"], g)
    for s in (-1, 1):
        for z in (0.75, 1.36): cyl((s * (0.5 + (z - 0.75) * 0.36), 0.66 + (z - 0.75) * 0.1, z), 0.05, 0.1, M["Joint"], g, rot=ALONG_Y, verts=8)
    cyl((0, 0.05, 1.6), 0.4, 0.12, M["Armor2"], g, verts=20)
    frus((0, 0.64, 0.38), (0.34, 0.12), (0.54, 0.16), 0.28, M["Accent"], g, bevel=0.02)

    K = kit("P_arms_iron")
    for side, s in SIDES:
        pv(K, "armsiron", f"W_Hand{side}", (s * 0.0, 0.5, 0.56))      # guns ride on top so the fist stays clear
        sh = pt(K, "armsiron", f"M_Shoulder{side}")
        ball((s * 0.16, 0, 0.04), 0.55, M["Armor"], sh, sub=3)
        torus((s * 0.02, 0, 0.0), 0.44, 0.07, M["Armor2"], sh, rot=ACROSS)
        ar = pt(K, "armsiron", f"M_Arm{side}")
        cyl((0, 0, -0.42), 0.29, 0.76, M["Armor2"], ar, verts=20)
        for z in (-0.34, -0.5, -0.66): torus((0, 0, z), 0.29, 0.028, M["Frame"], ar)
        fo = pt(K, "armsiron", f"M_Fore{side}")
        ball((0, 0, 0), 0.3, M["Joint"], fo)
        cyl((0, 0.42, -0.05), 0.37, 0.86, M["Armor"], fo, rot=ALONG_Y, r2=0.47, verts=24)      # drum forearm
        torus((0, 0.06, -0.05), 0.36, 0.06, M["Accent"], fo, rot=ALONG_Y)
        torus((0, 0.82, -0.05), 0.45, 0.06, M["Accent"], fo, rot=ALONG_Y)
        cyl((0, 0.87, -0.05), 0.4, 0.06, M["Frame"], fo, rot=ALONG_Y, verts=24)
        for k in range(4):      # rocket nozzles round the elbow end
            a = R(45 + k * 90); x, z = 0.27 * math.cos(a), 0.27 * math.sin(a) - 0.05
            cyl((x, -0.1, z), 0.1, 0.2, M["Nozzle"], fo, rot=ALONG_Y, r2=0.07, verts=12)
            cyl((x, -0.205, z), 0.065, 0.02, M["NozzleGlow"], fo, rot=ALONG_Y, verts=12)
        for k in (-1, 1):
            plate([(-0.26, -0.03), (0.26, -0.03), (0.02, 0.24), (-0.26, 0.2)], 0.06, M["Accent"], fo, (k * 0.0 + s * 0.0, 0.42, -0.05), (0, k * R(90), 0), plane="yz").location = (k * 0.42, 0.42, -0.05)
        hand(fo, s, 1.08, 1.62, "Armor2")

    K = kit("P_legs_iron"); h = pt(K, "legsiron", "M_Hips")
    cyl((0, 0, 0.0), 0.64, 0.5, M["Armor"], h, r2=0.6, verts=24)
    frus((0, 0.34, -0.2), (0.34, 0.5), (0.7, 0.56), 0.5, M["Armor"], h, bevel=0.05)
    torus((0, 0, 0.2), 0.62, 0.08, M["Accent"], h)
    cyl((0, 0.66, 0.2), 0.17, 0.12, M["Armor2"], h, rot=ALONG_Y, verts=6, smooth=False)
    cyl((0, 0, -0.1), 0.26, 1.44, M["Joint"], h, rot=ACROSS, verts=18)
    for side, s in SIDES:
        th = pt(K, "legsiron", f"M_Thigh{side}")
        ball((0, 0, 0), 0.38, M["Armor2"], th, sub=3)
        cyl((0, 0, -0.56), 0.36, 0.82, M["Armor2"], th, r2=0.37, verts=22)
        for z in (-0.42, -0.62, -0.82): torus((0, 0, z), 0.365, 0.028, M["Frame"], th)
        sh = pt(K, "legsiron", f"M_Shin{side}")
        ball((0, 0, 0), 0.36, M["Joint"], sh, sub=2)
        cyl((0, 0, -0.62), 0.58, 1.06, M["Armor"], sh, r2=0.44, verts=24)
        torus((0, 0, -0.12), 0.44, 0.07, M["Accent"], sh)
        cyl((0, 0.42, 0.02), 0.2, 0.16, M["Armor2"], sh, rot=ALONG_Y, verts=6, smooth=False)
        plate([(-0.3, -0.3), (0.3, -0.3), (0.22, 0.3), (-0.3, 0.12)], 0.09, M["Accent"], sh, (s * 0.56, -0.08, -0.72), (0, s * R(-7), 0), plane="yz", bevel=0.01)
        bell((0, -0.5, -0.86), 0.17, 0.12, 0.2, sh)
        ft = pt(K, "legsiron", f"M_Foot{side}")
        ball((0, 0, 0), 0.28, M["Joint"], ft)
        cyl((0, 0.0, -0.14), 0.66, 0.4, M["Armor"], ft, r2=0.56, verts=24)
        frus((0, 0.55, -0.2), (0.96, 0.9), (0.66, 0.5), 0.3, M["Armor"], ft, off=(0, -0.14), bevel=0.06)
        frus((0, 0.94, -0.24), (0.8, 0.2), (0.6, 0.14), 0.18, M["Accent"], ft, off=(0, -0.05), bevel=0.02)

    K = kit("P_pack_iron"); g = pt(K, "packiron", "M_Pack")
    frus((0, 0.06, 0.05), (0.9, 0.5), (1.0, 0.5), 0.9, M["Frame"], g, bevel=0.05)
    for idx, s in ((1, -1), (2, 1)):
        pv(K, "packiron", f"T_Back{idx}", (s * 0.46, -0.32, -0.9))
        cyl((s * 0.46, -0.28, 0.02), 0.33, 1.1, M["Armor"], g, verts=22)
        ball((s * 0.46, -0.28, 0.57), 0.33, M["Accent"], g, scale=(1, 1, 0.9), sub=3)
        for z in (-0.32, 0.36): torus((s * 0.46, -0.28, z), 0.33, 0.04, M["Armor2"], g)
        bell((s * 0.46, -0.28, -0.68), 0.35, 0.24, 0.34, g)
        ph(K, "packiron", f"M_Wing{side_name(s)}")
        plate(mir([(0.0, -0.4), (0.42, -0.62), (0.42, -0.2), (0.0, 0.3)], s), 0.07, M["Accent"], g, (s * 0.76, -0.28, 0.0), bevel=0.015)

def build_classic():
    global ball, cyl, torus
    n0 = len(KIT); ball, cyl, torus = lo_ball, lo_cyl, lo_torus
    valor(); trooper(); iron()
    ball, cyl, torus = _ball, _cyl, _torus
    for K in KIT[n0:]: merge_groups(K)
# <<< BUILDERS
build_classic()

# ---------------------------------------------------------------- preview (Eevee, one mech per picture + line-up)
i1 = _src.index("# ================================================================= ARM WEAPONS")
exec(compile("\n".join(_src[_i0:i1]), "build_mech", "exec"))
build_mech(); MECH = bpy.data.objects["Kit_Mech"]
PAINT = {
    "valor": dict(Armor="#eceae4", Armor2="#27416e", Accent="#c8372c", Hazard="#e8b32a", Visor=("#8ff5e0", "#30f0c8")),
    "trooper": dict(Armor="#b08a52", Armor2="#4a4640", Accent="#2f7f8a", Visor=("#ffb060", "#ff7a10")),
    "iron": dict(Armor="#23252c", Armor2="#8d949e", Accent="#b8201c", Visor=("#ffe070", "#ffc010")),
}
def paint(o, tag, cache):
    if o.type != "MESH": return
    o.data = o.data.copy()
    for i, m in enumerate(o.data.materials):
        base = m.name; p = PAINT[tag].get(base)
        if (tag, base) not in cache:
            c = m.copy(); b = c.node_tree.nodes["Principled BSDF"]
            if p:
                col, em = p if isinstance(p, tuple) else (p, None)
                b.inputs["Base Color"].default_value = (*srgb(col), 1)
                if em: b.inputs["Emission Color"].default_value = (*srgb(em), 1)
            if b.inputs["Emission Strength"].default_value > 0: b.inputs["Emission Strength"].default_value = 2.2
            b.inputs["Metallic"].default_value *= 0.5
            cache[(tag, base)] = c
        o.data.materials[i] = cache[(tag, base)]
def dup(o, parent, tag):
    c = o.copy(); link(c); c.name = f"{tag}|{o.name}"; c.parent = parent
    for ch in o.children: dup(ch, c, tag)
    return c
ONLY = argv[argv.index("--only") + 1] if "--only" in argv else None
TAGS = [ONLY] if ONLY else ["valor", "trooper", "iron"]
roots = {}; cache = {}
for n, tag in enumerate(TAGS):
    root = dup(MECH, None, tag); roots[tag] = root; root.location = (n * 5.4, 0, 0)
    byname = {o.name.split("|", 1)[1]: o for o in root.children_recursive}
    for slot in ("head", "core", "arms", "legs", "pack"):
        for ch in bpy.data.objects[f"Kit_P_{slot}_{tag}"].children:
            kind, rest = ch.name.split("_", 1); node = byname[rest.split("__", 1)[1]]
            if kind == "PV": node.location = ch.location
            elif kind == "PH":
                for o in node.children_recursive: o.hide_render = True
            else:
                for o in list(node.children):
                    if o.type == "MESH": o.hide_render = True
                for m in ch.children: dup(m, node, tag)
    # relaxed pose: arms hang a little, slight stance
    for s, sd in ((-1, "L"), (1, "R")):
        byname[f"M_Arm{sd}"].rotation_euler = (R(-12 if sd == "R" else 6), R(s * -7), 0)
        byname[f"M_Fore{sd}"].rotation_euler = (R(-38 if sd == "L" else -12), 0, 0)
        byname[f"M_Thigh{sd}"].rotation_euler = (R(5), R(s * -5), 0); byname[f"M_Shin{sd}"].rotation_euler = (R(-8), 0, 0)
        byname[f"M_Foot{sd}"].rotation_euler = (R(3), R(s * 5), 0)
    for o in root.children_recursive: paint(o, tag, cache)
    print("TRIS", tag, sum(len(p.vertices) - 2 for K in KIT if K.name.endswith("_" + tag) for o in K.children_recursive if o.type == "MESH" for p in o.data.polygons))
for K in KIT:
    for o in K.children_recursive: o.hide_render = True

bpy.ops.mesh.primitive_plane_add(size=2000); fl = bpy.context.object
fl.data.materials.append(mat("Floor", "#5c6168", 0.8))
w = bpy.data.worlds.new("W"); scene.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.5, 0.6, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
def area(loc, power, size, col):
    L = bpy.data.lights.new("A", "AREA"); L.energy = power; L.size = size; L.color = col
    o = bpy.data.objects.new("A", L); link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
sun = bpy.data.lights.new("S", "SUN"); sun.energy = 3.0; sun.angle = 0.05; so = bpy.data.objects.new("S", sun); link(so)
so.rotation_euler = (-Vector((0.6, 0.9, 1.0))).to_track_quat("-Z", "Y").to_euler()
so2 = bpy.data.objects.new("S2", bpy.data.lights.new("S2", "SUN")); link(so2); so2.data.energy = 1.4; so2.data.color = (0.7, 0.85, 1)
so2.rotation_euler = (-Vector((-0.8, -0.7, 0.6))).to_track_quat("-Z", "Y").to_euler()
for e in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
    try: scene.render.engine = e; break
    except TypeError: pass
try: scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError: pass
cd = bpy.data.cameras.new("C"); cd.lens = 70; cam = bpy.data.objects.new("C", cd); link(cam); scene.camera = cam
def shot(name, tgt, dv, dist, res):
    d = Vector(dv).normalized(); cam.location = Vector(tgt) + d * dist
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = os.path.join(PVDIR, name + ".png"); bpy.ops.render.render(write_still=True)
for tag, r in roots.items():
    for o in roots.values():
        for c in o.children_recursive: c.hide_viewport = False
    x = r.location.x
    keep = {k: v.location.copy() for k, v in roots.items()}
    for k, v in roots.items():
        if k != tag: v.location = (0, 0, -60)
    shot(f"{tag}_front", (x, 0, 2.95), (0.55, 1, 0.2), 13.6, (900, 1100))
    shot(f"{tag}_back", (x, 0, 2.95), (-0.6, -1, 0.26), 13.6, (900, 1100))
    shot(f"{tag}_head", (x, 0.2, 4.55), (0.45, 1, 0.08), 7.5, (900, 700))
    for k, v in keep.items(): roots[k].location = v
print("preview done")
