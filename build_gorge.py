"""Headless Blender script: industrial modules and enemies for the rain-gorge mission -> site/assets/gorge.glb.

Run:  D:/AI/tools/Blender/blender.exe -b -P build_gorge.py -- --out D:/AI/mech_arena [--pv <dir>]

Contract with site/gorge.js
  * every item is an Empty Kit_G_<Name>. Wall bays (G_Bay*) are 20 m long (along Y), their toe at x = 0, growing
    toward +X (away from the road), Z up; the page rotates them 180 deg for the left wall.
  * one mesh per material inside a static item. Materials: GConc GSteel GDark GOchre GRed GBlue GWhite GHaz (surfaces, shaded by
    gorge.js) and GWarm GCool GWin GRedL (emissive).
  * enemies G_Mantis / G_Hornet keep a node hierarchy (MN_*, HN_*); FRONT = +Y like the rest of the kit.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector, Euler

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[argv.index("--out") + 1] if "--out" in argv else os.path.dirname(os.path.abspath(__file__))
PV = argv[argv.index("--pv") + 1] if "--pv" in argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
R = math.radians
rnd = random.Random(7)

def lin(h):
    h = h.lstrip("#"); f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
MATS = {}
def mat(name, col, rough=0.6, metal=0.0, emit=None, st=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(col), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*lin(emit), 1); b.inputs["Emission Strength"].default_value = st
    m.diffuse_color = (*lin(col), 1); MATS[name] = m
mat("GConc", "#8a857c", 0.85); mat("GSteel", "#5a616a", 0.5, 0.5); mat("GDark", "#24282e", 0.55, 0.5)
mat("GOchre", "#a8792c", 0.6, 0.2); mat("GRed", "#a23320", 0.55, 0.25); mat("GBlue", "#2f5468", 0.6, 0.2); mat("GWhite", "#b9b8b0", 0.6, 0.1)
mat("GHaz", "#d8a21c", 0.6)
mat("GWarm", "#ffd9a0", 0.3, 0, "#ffb050", 5.0); mat("GCool", "#d8ecff", 0.3, 0, "#a8d0ff", 4.0)
mat("GWin", "#ffcf90", 0.3, 0, "#ff9c3c", 1.6); mat("GRedL", "#ff7a60", 0.3, 0, "#ff2a14", 5.0)
mat("MRed", "#b01d18", 0.34, 0.35); mat("MRed2", "#6a1210", 0.42, 0.4); mat("MDark", "#1c1e23", 0.45, 0.6); mat("MSteel", "#8c929b", 0.3, 0.8)
mat("MGlow", "#ffb080", 0.2, 0, "#ff5a20", 5.0)
mat("HYel", "#d89a14", 0.4, 0.3); mat("HWhite", "#d8d6cc", 0.45, 0.2)

class Mod:
    """Accumulates chamfered boxes / cylinders into one bmesh per material, then links them under an Empty."""
    def __init__(self, name, parent=None, loc=(0, 0, 0), raw=False):
        self.e = bpy.data.objects.new(name if raw else "Kit_" + name, None); scene.collection.objects.link(self.e)
        self.e.location = loc; self.e.parent = parent; self.bm = {}; self.name = name; self.smooth = {}
    def _b(self, m): return self.bm.setdefault(m, bmesh.new())
    def box(self, loc, size, m, rot=(0, 0, 0), bev=0.0, taper=None):
        bm = self._b(m); M = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))
        r = bmesh.ops.create_cube(bm, size=1)["verts"]
        if taper:
            for v in r:
                if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        bmesh.ops.transform(bm, matrix=M, verts=r)
        if bev > 0:
            es = list({e for v in r for e in v.link_edges})
            bmesh.ops.bevel(bm, geom=es, offset=min(bev, min(size) * 0.3), segments=1, affect="EDGES")
    def cyl(self, a, b, r, m, n=10, r2=None):
        bm = self._b(m); a, b = Vector(a), Vector(b); d = b - a
        q = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
        fs = len(bm.faces)
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=Matrix.Translation((a + b) / 2) @ q)["verts"]
        for f in {f for v in vs for f in v.link_faces}: f.smooth = len(f.verts) == 4
    def ring(self, c, r, t, w, m, n=24, a0=0.0, a1=360.0):
        """Ring in the YZ plane (axis X): radial thickness t, width w along X."""
        bm = self._b(m); prev = None; full = abs(a1 - a0) >= 359.9; first = None
        k = n if full else n + 1
        loops = []
        for i in range(k):
            a = R(a0 + (a1 - a0) * i / n); cy, cz = math.cos(a), math.sin(a)
            loops.append([bm.verts.new((c[0] + x, c[1] + cy * rr, c[2] + cz * rr)) for x, rr in ((-w / 2, r), (w / 2, r), (w / 2, r + t), (-w / 2, r + t))])
        for i in range(k if full else k - 1):
            A, B = loops[i], loops[(i + 1) % k]
            for j in range(4):
                bm.faces.new((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j]))
        if not full: bm.faces.new(loops[0]); bm.faces.new(loops[-1][::-1])
    def prism(self, pts, y0, y1, m):
        """Extrude an XZ polygon from y0 to y1."""
        bm = self._b(m); A = [bm.verts.new((x, y0, z)) for x, z in pts]; B = [bm.verts.new((x, y1, z)) for x, z in pts]; n = len(pts)
        bm.faces.new(A); bm.faces.new(B[::-1])
        for i in range(n): bm.faces.new((A[i], B[i], B[(i + 1) % n], A[(i + 1) % n]))
    def plate(self, pts, x0, x1, m):
        bm = self._b(m); A = [bm.verts.new((x0, y, z)) for y, z in pts]; B = [bm.verts.new((x1, y, z)) for y, z in pts]; n = len(pts)
        bm.faces.new(A); bm.faces.new(B[::-1])
        for i in range(n): bm.faces.new((A[i], B[i], B[(i + 1) % n], A[(i + 1) % n]))
    def done(self):
        for m, bm in self.bm.items():
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new(self.name + "_" + m); bm.to_mesh(me); bm.free(); me.materials.append(MATS[m])
            o = bpy.data.objects.new(self.name + "_" + m, me); scene.collection.objects.link(o); o.parent = self.e
        self.bm = {}; return self.e

L = 20.0
# ------------------------------------------------------------------ lower wall: leaning buttressed revetment (common to all bays)
def base(K, v):
    K.prism([(0, 0), (3.4, 9), (9, 9), (9, 0)], -10, 10, "GConc")
    nx, nz = math.cos(math.atan2(3.4, 9)), -math.sin(math.atan2(3.4, 9)); lean = math.atan2(3.4, 9)
    P = lambda y, h, o=0.0: (h * 3.4 / 9 - o * nx, y, h + o * math.sin(lean) * 0.9)
    for y in (-10, -5, 0, 5): K.box(P(y + 0.0, 4.5, 0.25), (0.7, 0.55, 9.4), "GConc", (0, lean, 0), 0.08)
    for y in (-7.5, -2.5, 2.5, 7.5):
        K.box(P(y, 5.6, 0.06), (0.18, 3.9, 5.2), "GSteel" if (y + v) % 5 == 0 else "GConc", (0, lean, 0), 0.06)
        for j in range(3): K.box(P(y, 4.2 + j * 1.35, 0.18), (0.1, 3.5, 0.09), "GDark", (0, lean, 0))
    # vents, doors, cabinets
    y = -7.5 + 5 * (v % 4)
    K.box(P(y, 5.4, 0.2), (0.3, 2.7, 2.7), "GDark", (0, lean, 0), 0.05)
    for j in range(7): K.box(P(y, 4.3 + j * 0.36, 0.4), (0.12, 2.5, 0.14), "GSteel", (R(0), lean + 0.5, 0))
    y = -7.5 + 5 * ((v + 2) % 4)
    K.box((0.0, y, 1.6), (1.5, 2.6, 3.2), "GOchre", (0, 0, 0), 0.1); K.box((-0.78, y, 1.7), (0.06, 1.0, 2.3), "GDark"); K.box((-0.82, y + 0.9, 2.5), (0.05, 0.35, 0.35), "GWarm")
    K.box((-0.8, y - 0.9, 2.2), (0.05, 0.4, 0.9), "GHaz")
    y = -7.5 + 5 * ((v + 3) % 4)
    for j in (-1, 0, 1): K.cyl((P(y + j * 0.6, 0.3, 0.45)), (P(y + j * 0.6, 8.7, 0.45)), 0.17, "GSteel" if j else "GRed", 8)
    # kerb, hazard toe, longitudinal pipes, coping
    K.box((-1.2, 0, 0.3), (0.7, 20, 0.6), "GConc", bev=0.08); K.box((-1.58, 0, 0.34), (0.06, 20, 0.34), "GHaz")
    K.box((-1.2, 0, 0.72), (0.12, 20, 0.12), "GSteel")
    for yy in range(-10, 10, 4): K.box((-1.2, yy, 0.9), (0.1, 0.1, 0.6), "GSteel")
    K.box((-1.2, 0, 1.2), (0.1, 20, 0.1), "GOchre")
    K.box((3.0, 0, 9.1), (1.6, 20, 0.5), "GConc", bev=0.1); K.box((2.18, 0, 9.05), (0.06, 20, 0.34), "GHaz")
    for yy in (-7.5, 2.5):   # floodlights bracketed off the coping, aimed at the road
        K.box((1.4, yy, 9.3), (1.8, 0.18, 0.18), "GSteel"); K.box((0.5, yy, 9.15), (0.7, 1.7, 0.35), "GDark", (0, -0.35, 0), 0.05); K.box((0.42, yy, 8.95), (0.5, 1.5, 0.06), "GWarm", (0, -0.35, 0))
    for yy in (-9, -4, 1, 6): K.box((P(yy, 2.4, 0.42)), (0.12, 0.5, 0.18), "GWarm" if (yy + v) % 2 else "GCool", (0, lean, 0))

def rail(K, x, z, y0=-10, y1=10):
    K.box((x, (y0 + y1) / 2, z + 1.1), (0.08, y1 - y0, 0.08), "GOchre"); K.box((x, (y0 + y1) / 2, z + 0.6), (0.05, y1 - y0, 0.05), "GSteel")
    y = y0
    while y < y1: K.box((x, y, z + 0.55), (0.07, 0.07, 1.1), "GSteel"); y += 2.5

def deck(K, x0, x1, z, m="GSteel"):
    K.box(((x0 + x1) / 2, 0, z), (x1 - x0, 20, 0.35), m, bev=0.05); K.box((x0 - 0.03, 0, z), (0.06, 20, 0.3), "GHaz"); rail(K, x0 + 0.1, z + 0.17)
    for y in (-7.5, -2.5, 2.5, 7.5):
        K.box(((x0 + x1) / 2, y, z - 0.5), (x1 - x0, 0.25, 0.7), "GDark"); K.box((x0 + 0.8, y + 1.2, z - 0.24), (0.3, 1.4, 0.08), "GWarm")

def cables(K, x, z, n=3, sag=1.2):
    for j in range(n):
        pts = [Vector((x + j * 0.3, y, z - j * 0.4 - sag * (1 - (((y + 10) % 10) / 5 - 1) ** 2))) for y in range(-10, 11, 2)]
        for a, b in zip(pts, pts[1:]): K.cyl(a, b, 0.07, "GDark", 5)

# ------------------------------------------------------------------ upper storeys
def bay_pipes():
    K = Mod("G_BayPipes"); base(K, 0)
    K.box((13, 0, 24), (8, 20, 32), "GSteel", bev=0.15); deck(K, 4.6, 9, 13.2); deck(K, 5.6, 9, 24.5)
    for i, (y, r) in enumerate(((-7.6, 1.25), (-4.3, 0.8), (-2.2, 0.8), (6.4, 1.6))):
        m = ("GSteel", "GRed", "GWhite", "GConc")[i]
        K.cyl((8.0 - r * 0.2, y, 9), (8.0 - r * 0.2, y, 40), r, m, 16)
        for z in (11.5, 18, 22.5, 30, 36): K.cyl((8.0 - r * 0.2, y, z - 0.22), (8.0 - r * 0.2, y, z + 0.22), r + 0.18, "GDark", 16)
    K.cyl((6.6, -10, 11), (6.6, 10, 11), 0.55, "GOchre", 12); K.cyl((6.9, -10, 21.6), (6.9, 10, 21.6), 0.75, "GSteel", 14)
    for y in (-9, -1, 4): K.cyl((6.9, y, 21.6), (9, y, 21.6), 0.35, "GDark", 8)
    for z in (15.6, 18.4, 27, 30, 33): K.box((8.9, 1.9, z), (0.3, 4.4, 1.0), "GWin"); K.box((8.8, 1.9, z + 0.62), (0.5, 4.8, 0.14), "GDark"); K.box((8.8, 1.9, z), (0.36, 0.12, 1.0), "GDark")
    cables(K, 5.0, 16.4, 3); K.box((5.0, 9.4, 15.4), (0.5, 0.5, 4.4), "GOchre"); K.box((4.9, 9.4, 17.7), (0.8, 1.0, 0.3), "GCool")
    return K.done()

def bay_racks():
    K = Mod("G_BayRacks"); base(K, 1); cols = ["GBlue", "GOchre", "GRed", "GWhite", "GSteel", "GBlue"]
    K.box((15, 0, 25), (6, 20, 32), "GDark")
    for z in range(10, 40, 5):
        K.box((8.4, 0, z), (7.4, 20, 0.4), "GSteel", bev=0.05); K.box((4.68, 0, z), (0.08, 20, 0.34), "GOchre")
        for y in (-7.4, -2.4, 2.6, 7.6): K.box((4.85, y, z - 0.26), (0.24, 1.6, 0.1), "GWarm")
        rail(K, 4.8, z + 0.2)
        for i, y in enumerate((-6.7, 0, 6.7)):
            r = rnd.random()
            if r < 0.16: continue
            n = 1 if r < 0.45 else 2; h = 2.0
            for k in range(n):
                K.box((8.2, y, z + 0.25 + h * (k + 0.5)), (5.4, 6.0, h - 0.08), cols[rnd.randrange(6)], bev=0.06)
                for j in range(7): K.box((5.48, y - 2.6 + j * 0.87, z + 0.25 + h * (k + 0.5)), (0.08, 0.16, h - 0.4), "GDark")
    for y in (-10, 0, 10): K.box((5.0, y, 24.5), (0.6, 0.6, 31), "GSteel", bev=0.06); K.box((11.6, y, 24.5), (0.6, 0.6, 31), "GSteel")
    for z in range(10, 35, 10):
        K.cyl((4.75, -10, z + 0.3), (4.75, 0, z + 9.7), 0.13, "GOchre", 6)
    return K.done()

def bay_turbine():
    K = Mod("G_BayTurbine"); base(K, 2); K.box((13.5, 0, 24), (7, 20, 32), "GSteel", bev=0.15); deck(K, 4.6, 10, 12.0)
    c = (8.6, 0, 23.5)
    K.ring((c[0], 0, c[2]), 7.6, 1.5, 3.4, "GDark", 40); K.ring((c[0] - 1.2, 0, c[2]), 9.1, 0.35, 1.2, "GOchre", 40)
    K.ring((c[0] - 1.62, 0, c[2]), 7.35, 0.28, 0.2, "GWarm", 48); K.ring((c[0] + 1.0, 0, c[2]), 6.2, 0.5, 1.2, "GSteel", 36); K.ring((c[0] + 0.3, 0, c[2]), 5.9, 0.16, 0.2, "GWarm", 40)
    K.cyl((c[0] - 1.6, 0, c[2]), (c[0] + 1.5, 0, c[2]), 1.7, "GDark", 20, 1.2); K.cyl((c[0] - 1.75, 0, c[2]), (c[0] - 1.6, 0, c[2]), 0.8, "GWarm", 16)
    for i in range(14):
        a = i / 14 * math.tau; m = Euler((a, 0, 0)).to_matrix(); p = m @ Vector((0, 0, 4.0))
        K.box((c[0], p.y, c[2] + p.z), (0.7, 1.15, 5.0), "GSteel", (a, 0.0, 0.5))
    for i in range(20):
        a = i / 20 * math.tau; K.box((c[0] - 1.4, math.cos(a) * 8.4, c[2] + math.sin(a) * 8.4), (0.5, 0.5, 0.5), "GSteel", (a, 0, 0), 0.05)
    for s in (-1, 1):
        K.box((7.6, s * 9.2, 24), (3.2, 1.5, 31), "GConc", bev=0.15); K.box((5.95, s * 9.2, 17), (0.1, 0.5, 5), "GCool"); K.box((5.96, s * 9.2, 32), (0.1, 0.9, 1.6), "GHaz")
    K.box((8, 0, 36.5), (5, 20, 2.2), "GConc", bev=0.15); K.cyl((5.2, -10, 35.0), (5.2, 10, 35.0), 0.4, "GRed", 10)
    return K.done()

def bay_arch():
    K = Mod("G_BayArch"); base(K, 3); K.box((16.5, 0, 24), (2, 20, 32), "GDark"); deck(K, 4.6, 9, 12.4)
    K.ring((8.0, 0, 18.5), 7.0, 1.6, 5.0, "GConc", 24, 0, 180); K.ring((5.4, 0, 18.5), 7.05, 0.3, 0.25, "GWarm", 24, 8, 172)
    for s in (-1, 1): K.box((8.0, s * 8.9, 13.8), (5.2, 2.5, 9.6), "GConc", bev=0.12); K.box((5.3, s * 8.9, 15.5), (0.12, 0.4, 4.0), "GCool")
    K.box((8.6, 0, 33.4), (5.4, 20, 13), "GConc", bev=0.15)
    for s in (-1, 1):   # spandrel blocks fill the corners over the arch
        for j in range(4): K.box((8.3, s * (9.3 - j * 1.5), 25.9 - j * j * 0.02 + j * 0.28), (4.7, 1.6, 2.6 - j * 0.45), "GConc")
    for y in (-7.5, -2.5, 2.5, 7.5): K.box((5.8, y, 33.4), (0.5, 0.8, 12.6), "GConc", bev=0.08); K.box((5.82, y + 2.5, 31), (0.2, 2.6, 1.1), "GWin")
    K.cyl((14.5, -4, 9), (14.5, -4, 30), 1.4, "GSteel", 14); K.cyl((14.0, 3, 9), (14.0, 3, 30), 1.0, "GRed", 14)
    for y in (-6, -1, 5): K.box((15.4, y, 18), (0.1, 1.2, 3.4), "GWin")
    cables(K, 5.0, 28.0, 2, 2.0)
    return K.done()

def bay_block():
    K = Mod("G_BayBlock"); base(K, 2); deck(K, 4.6, 9, 11.4); deck(K, 4.0, 9, 20.4)
    K.box((13, 0, 24), (9, 20, 32), "GConc", bev=0.2)
    K.box((7.2, -5.2, 15.4), (4.6, 7.6, 6.4), "GOchre", bev=0.15); K.box((4.86, -5.2, 16.2), (0.1, 6.4, 1.5), "GWin"); 
    for y in (-7.4, -5.9, -4.4, -2.9): K.box((4.82, y, 16.2), (0.12, 0.14, 1.6), "GDark")
    K.box((6.4, 5.4, 14.6), (3.4, 6.0, 5.4), "GSteel", bev=0.12); K.cyl((4.6, 3.9, 14.8), (4.75, 3.9, 14.8), 1.1, "GDark", 18); K.cyl((4.6, 6.9, 14.8), (4.75, 6.9, 14.8), 1.1, "GDark", 18)
    for y in (3.9, 6.9): K.ring((4.6, y, 14.8), 1.1, 0.16, 0.2, "GSteel", 18)
    K.box((7.0, 3.4, 26.8), (4.4, 10.5, 11.8), "GSteel", bev=0.2)
    for z in range(4): 
        for j in range(4): 
            if rnd.random() < 0.72: K.box((4.76, -0.6 + j * 2.6, 22.8 + z * 2.6), (0.1, 1.7, 0.9), "GWin" if rnd.random() < 0.8 else "GCool")
    K.box((7.6, -7.2, 27), (2.6, 4.0, 12), "GDark", bev=0.12); K.cyl((5.6, -7.2, 21), (5.6, -7.2, 39), 0.5, "GWhite", 12); K.cyl((5.6, -5.6, 21), (5.6, -5.6, 39), 0.3, "GRed", 10)
    K.box((3.9, 9.2, 21.6), (0.3, 0.5, 2.0), "GRedL"); K.cyl((5.2, -10, 19.4), (5.2, 10, 19.4), 0.45, "GSteel", 10)
    K.box((8, 0, 39.4), (6, 20, 1.4), "GSteel", bev=0.1)
    return K.done()

# ------------------------------------------------------------------ spans (origin on the road centre line)
def truss(K, y, z0, z1, m, x=21, step=4.2):
    for z in (z0, z1): K.box((0, y, z), (2 * x, 0.55, 0.55), m, bev=0.06)
    n = int(2 * x / step); s = 2 * x / n
    for i in range(n): 
        a = -x + i * s; K.cyl((a, y, z0 if i % 2 else z1), (a + s, y, z1 if i % 2 else z0), 0.17, m, 6); K.box((a, y, (z0 + z1) / 2), (0.3, 0.3, z1 - z0), m)
def span_truss():
    K = Mod("G_SpanTruss")
    for y in (-2.4, 2.4): truss(K, y, 22, 26, "GSteel")
    for i in range(11): K.box((-21 + i * 4.2, 0, 22), (0.35, 4.8, 0.3), "GDark"); K.box((-21 + i * 4.2, 0, 26), (0.3, 4.8, 0.25), "GDark")
    K.box((0, 0, 22.3), (42, 2.4, 0.2), "GDark")
    for i in range(10): K.box((-18.9 + i * 4.2, 0, 21.72), (1.7, 0.5, 0.14), "GWarm" if i % 3 else "GCool")
    K.cyl((-21, 1.4, 27), (21, 1.4, 27), 0.6, "GOchre", 12); K.cyl((-21, -1.0, 26.8), (21, -1.0, 26.8), 0.4, "GSteel", 10)
    for x in (-9, 6):   # hanging signal boxes / cables
        K.box((x, -2.8, 20.6), (2.2, 0.5, 1.5), "GDark", bev=0.05); K.box((x, -3.08, 20.6), (1.8, 0.06, 0.24), "GRedL"); K.box((x, -2.6, 21.6), (0.2, 0.2, 1.2), "GSteel")
    return K.done()
def span_dock():
    K = Mod("G_SpanDock")
    for s in (-1, 1):
        for y in (-3, 3):
            K.box((s * 17.6, y, 16.5), (2.0, 1.7, 33), "GRed", (0, 0, 0), 0.12)
            for z in (4, 11, 18, 25): K.box((s * 17.6, y, z), (2.2, 1.9, 0.5), "GDark", bev=0.05)
        for z0 in (2, 9, 16, 23): K.cyl((s * 17.6, -3, z0), (s * 17.6, 3, z0 + 7), 0.32, "GRed", 8); K.cyl((s * 17.6, 3, z0), (s * 17.6, -3, z0 + 7), 0.32, "GRed", 8)
        K.box((s * 16.5, 0, 1.4), (0.3, 7.2, 2.8), "GHaz"); K.box((s * 16.4, -3.9, 7), (0.3, 0.14, 6), "GCool")
    for y in (-3, 3): truss(K, y, 33.4, 39, "GRed", 22, 5.5)
    K.box((0, -3.5, 36.2), (15, 0.35, 4.2), "GDark", bev=0.05); K.box((0, 3.5, 36.2), (15, 0.35, 4.2), "GDark", bev=0.05)
    for i in range(12): K.box((-20 + i * 3.64, 0, 33.05), (1.5, 0.6, 0.14), "GWarm")
    K.box((0, 0, 39.6), (44, 6.4, 0.4), "GDark"); K.box((-8, 0, 41.4), (5, 4.4, 3.2), "GOchre", bev=0.12); K.box((-8, -2.24, 41.6), (3.8, 0.06, 1.1), "GWin")
    return K.done()
def span_pipes():
    K = Mod("G_SpanPipes")
    for i, (z, r, m) in enumerate(((17.5, 1.3, "GSteel"), (19.6, 0.7, "GRed"), (17.2, 0.6, "GOchre"))):
        y = (-1.6, 0.3, 1.4)[i]; K.cyl((-21, y, z), (21, y, z), r, m, 16)
        for x in range(-18, 19, 6): K.cyl((x - 0.25, y, z), (x + 0.25, y, z), r + 0.17, "GDark", 16)
    truss(K, 0, 14.6, 15.8, "GSteel", 21, 2.8)
    for x in (-14, -5, 4, 13): K.box((x, 0, 14.2), (1.5, 0.6, 0.14), "GWarm")
    return K.done()
def crane():
    K = Mod("G_Crane")   # stands on the right wall, jib over the road, a container on the hook
    K.box((21, 0, 33), (4, 4, 14), "GOchre", bev=0.15); K.box((19, 0, 38.5), (6, 4.6, 4), "GWhite", bev=0.15); K.box((15.96, 0, 38.8), (0.08, 3.6, 1.5), "GWin")
    for y in (-1.3, 1.3): K.cyl((17, y, 40), (-6, y, 43), 0.28, "GOchre", 8); K.cyl((17, y, 37.2), (-6, y, 42), 0.22, "GOchre", 8)
    for i in range(9): 
        t = i / 9; x = 17 - 23 * t; K.cyl((x, -1.3, 40 + 3 * t), (x - 2.4, 1.3, 40.3 + 3 * t), 0.13, "GOchre", 6)
    for y in (-2, 2): K.cyl((-5, 0, 42), (-5, y, 31), 0.07, "GDark", 5)
    K.box((-5, 0, 29.6), (2.5, 6.2, 2.6), "GRed", bev=0.08)
    for j in range(7): K.box((-6.28, -2.6 + j * 0.87, 29.6), (0.08, 0.16, 2.2), "GDark")
    K.box((-6, 0, 43.4), (0.5, 0.5, 0.5), "GRedL")
    return K.done()
def tower(name, seed, H):
    K = Mod(name); r = random.Random(seed); w = 11 + r.random() * 5
    K.box((0, 0, H * 0.3), (w, w, H * 0.6), "GSteel", bev=0.3); K.box((1, 0, H * 0.72), (w * 0.75, w * 0.8, H * 0.35), "GDark", bev=0.3); K.box((0, 1, H * 0.93), (w * 0.5, w * 0.5, H * 0.16), "GSteel", bev=0.2)
    for s in (-1, 1):
        K.box((-w / 2 - 0.6, s * w * 0.3, H * 0.34), (1.4, 1.6, H * 0.66), "GConc", bev=0.15); K.cyl((-w / 2 - 0.8, s * w * 0.1, 0), (-w / 2 - 0.8, s * w * 0.1, H * 0.8), 0.6, "GSteel", 10)
    for k in range(int(H / 4)):
        z = 6 + k * 3.6
        if z > H * 0.86: break
        for j in range(4):
            if r.random() < 0.55: K.box((-w * (0.5 if z < H * 0.6 else 0.29) - (0.04 if z < H * 0.6 else -0.96), -w * 0.33 + j * w * 0.22, z), (0.12, w * 0.13, 0.7), "GWin" if r.random() < 0.7 else "GCool")
    K.cyl((0, 0, H), (0, 0, H + 12), 0.25, "GDark", 6); K.box((0, 0, H + 12), (0.7, 0.7, 0.7), "GRedL")
    return K.done()
def train():
    K = Mod("G_Train")
    K.box((0, 0, 1.9), (3.0, 17.6, 2.9), "GOchre", bev=0.25); K.box((0, 0, 3.5), (2.5, 16.8, 0.4), "GDark", bev=0.1); K.box((0, 0, 0.35), (2.6, 16.6, 0.6), "GDark")
    for s in (-1, 1):
        K.box((s * 1.51, 0, 2.35), (0.05, 16.6, 1.05), "GDark"); K.box((s * 1.53, 0, 1.2), (0.05, 17.0, 0.3), "GWhite")
        for i in range(8): K.box((s * 1.55, -7.2 + i * 2.06, 2.35), (0.05, 1.5, 0.8), "GWin")
    return K.done()
def truck():
    K = Mod("G_Truck")
    K.box((0, 3.4, 1.5), (2.4, 2.0, 2.0), "GOchre", bev=0.15); K.box((0, 4.42, 1.9), (2.0, 0.06, 0.8), "GDark"); K.box((0, -1.0, 1.75), (2.5, 6.4, 2.3), "GWhite", bev=0.1); K.box((0, 0.6, 0.5), (2.1, 8.0, 0.4), "GDark")
    for s in (-1, 1):
        K.box((s * 0.8, 4.44, 1.0), (0.4, 0.06, 0.22), "GCool"); K.box((s * 0.9, -4.22, 0.9), (0.4, 0.06, 0.2), "GRedL")
        for y in (3.3, -1.6, -3.2): K.cyl((s * 0.95, y, 0.5), (s * 1.25, y, 0.5), 0.5, "GDark", 12)
    return K.done()

# ------------------------------------------------------------------ enemies
def mantis():
    K = Mod("G_Mantis"); K.done(); root = K.e
    def part(n, p, loc): return Mod(n, p, loc, True)
    B = part("MN_Body", root, (0, 0, 4.1))
    B.box((0, 0, 0), (1.3, 1.0, 0.8), "MDark", bev=0.12); B.box((0, 0.1, 0.75), (0.8, 0.7, 1.0), "MDark", bev=0.1); B.cyl((0, -0.1, 0.3), (0, 0.1, 1.5), 0.34, "MSteel", 10)
    B.box((0, 0.25, 1.75), (1.5, 1.5, 1.3), "MRed", (R(14), 0, 0), 0.16, (0.75, 0.8)); B.box((0, 1.0, 1.7), (0.8, 0.5, 0.9), "MRed2", (R(20), 0, 0), 0.1, (0.7, 0.6)); B.box((0, 1.25, 1.9), (0.42, 0.14, 0.3), "MGlow", (R(20), 0, 0), 0.03)
    for s in (-1, 1):
        B.box((s * 1.15, -0.05, 2.05), (0.95, 1.5, 0.9), "MRed", (R(8), s * R(16), 0), 0.14, (0.7, 0.6)); B.box((s * 1.3, -0.1, 2.5), (0.5, 1.8, 0.16), "MRed2", (R(-12), s * R(22), 0), 0.04)
        B.box((s * 0.62, 0.52, -0.35), (0.42, 0.3, 1.0), "MRed", (R(12), s * R(-8), 0), 0.07, (1, 0.6))
        B.box((s * 0.55, -0.95, 2.3), (0.42, 0.9, 1.5), "MDark", (R(-24), 0, 0), 0.1); B.box((s * 0.55, -1.5, 3.6), (0.2, 0.75, 3.0), "MRed", (R(-22), s * R(6), 0), 0.05, (0.5, 0.25)); B.cyl((s * 0.55, -1.25, 1.75), (s * 0.55, -1.7, 1.3), 0.3, "MDark", 10, 0.42); B.cyl((s * 0.55, -1.7, 1.3), (s * 0.55, -1.74, 1.26), 0.3, "MGlow", 10)
    B.box((0, -0.5, 0.15), (0.5, 1.4, 0.4), "MRed2", (R(24), 0, 0), 0.08, (0.8, 0.5)); B.box((0, -1.5, -0.35), (0.3, 1.4, 0.26), "MDark", (R(34), 0, 0), 0.05)
    B.done()
    H = part("MN_Head", B.e, (0, 0.75, 2.55))
    H.box((0, 0.2, 0.2), (0.55, 0.95, 0.5), "MRed", (R(-8), 0, 0), 0.08, (0.7, 0.7)); H.box((0, 0.62, 0.14), (0.62, 0.2, 0.13), "MGlow", bev=0.03); H.box((0, 0.45, -0.1), (0.34, 0.6, 0.24), "MDark", (R(14), 0, 0), 0.05)
    H.box((0, -0.3, 0.95), (0.13, 0.5, 1.7), "MRed", (R(-26), 0, 0), 0.03, (0.6, 0.2))
    for s in (-1, 1): H.box((s * 0.3, -0.25, 0.65), (0.1, 0.4, 1.2), "MRed2", (R(-34), s * R(18), 0), 0.03, (0.6, 0.2)); H.box((s * 0.24, 0.75, -0.15), (0.1, 0.5, 0.12), "MSteel", (R(20), 0, s * R(10)), 0.02)
    H.done()
    for nm, s in (("L", -1), ("R", 1)):
        A = part("MN_Arm" + nm, B.e, (s * 1.55, 0.05, 1.95))
        A.cyl((-0.3, 0, 0), (0.3, 0, 0), 0.32, "MSteel", 12); A.box((s * 0.16, 0.05, -0.75), (0.42, 0.5, 1.4), "MRed", (R(-6), 0, 0), 0.09, (0.8, 0.8)); A.cyl((s * 0.16, -0.2, -1.5), (s * 0.16, 0.25, -1.5), 0.26, "MDark", 10); A.done()
        F = part("MN_Fore" + nm, A.e, (s * 0.16, 0.05, -1.5))
        F.box((0, 0.7, -0.15), (0.46, 1.6, 0.5), "MDark", (0, 0, 0), 0.09); F.box((0, 0.6, 0.16), (0.56, 1.5, 0.26), "MRed", (R(-4), 0, 0), 0.07, (0.7, 0.8))
        for k, (y0, z0, y1, z1, h0, h1) in enumerate(((1.3, -0.1, 2.9, 0.02, 0.85, 0.72), (2.9, 0.02, 4.2, -0.18, 0.72, 0.5), (4.2, -0.18, 5.4, -0.75, 0.5, 0.04))):   # hooked scythe in three convex plates
            F.plate([(y0, z0), (y1, z1), (y1, z1 - h1), (y0, z0 - h0)], -0.07, 0.07, "MSteel"); F.plate([(y0, z0 - h0 + 0.06), (y1, z1 - h1 + 0.03), (y1, z1 - h1 - 0.06), (y0, z0 - h0 - 0.08)], -0.05, 0.05, "MGlow")
        F.box((0, 1.35, -0.3), (0.3, 0.5, 0.8), "MRed2", bev=0.06); F.done()
        T = part("MN_Leg" + nm, root, (s * 0.8, 0, 3.9))
        T.cyl((-0.35, 0, 0), (0.35, 0, 0), 0.42, "MSteel", 12); T.box((s * 0.12, 0.42, -0.7), (0.62, 0.85, 1.9), "MRed", (R(32), 0, 0), 0.12, (0.9, 0.8)); T.box((s * 0.12, 0.2, -0.8), (0.4, 0.5, 1.7), "MDark", (R(32), 0, 0), 0.06); T.cyl((-0.2, 0.95, -1.45), (0.4 * s, 0.95, -1.45), 0.34, "MDark", 12); T.done()
        S = part("MN_Shin" + nm, T.e, (s * 0.12, 0.95, -1.45))
        S.box((0, -0.55, -0.72), (0.42, 0.5, 1.9), "MDark", (R(-38), 0, 0), 0.08); S.box((0, -0.35, -0.55), (0.52, 0.5, 1.5), "MRed", (R(-38), 0, 0), 0.09, (0.7, 0.7)); S.box((0, 0.16, 0.12), (0.36, 0.3, 0.8), "MRed2", (R(-20), 0, 0), 0.05, (0.5, 0.5)); S.cyl((-0.25, -1.1, -1.42), (0.25, -1.1, -1.42), 0.26, "MSteel", 10); S.done()
        O = part("MN_Foot" + nm, S.e, (0, -1.1, -1.42))
        O.box((0, 0.3, -0.42), (0.36, 0.5, 1.0), "MDark", (R(30), 0, 0), 0.06)
        for k in (-1, 0, 1): O.box((k * 0.3, 0.95, -0.88), (0.2, 0.95, 0.24), "MRed2" if k else "MRed", (R(-10), 0, R(-16 * k)), 0.05, (0.8, 0.7)); O.box((k * 0.42, 1.5, -0.95), (0.11, 0.5, 0.14), "MSteel", (R(-16), 0, R(-16 * k)), 0.02)
        O.box((0, -0.3, -0.85), (0.2, 0.7, 0.2), "MRed2", (R(16), 0, 0), 0.04); O.done()

def hornet():
    K = Mod("G_Hornet"); K.done(); root = K.e; B = Mod("HN_Body", root, (0, 0, 0), True)
    B.box((0, 0.2, 0), (1.3, 2.4, 0.95), "HYel", (0, 0, 0), 0.2, (0.6, 0.75)); B.box((0, 0.1, -0.4), (0.9, 2.6, 0.5), "MDark", bev=0.12); B.box((0, -1.5, 0.05), (0.8, 1.2, 0.7), "MDark", bev=0.15); B.box((0, -2.5, 0.0), (0.5, 1.2, 0.45), "HYel", (R(8), 0, 0), 0.1, (0.5, 0.8))
    B.box((0, 1.45, -0.05), (0.75, 0.5, 0.5), "MDark", bev=0.1); B.box((0, 1.72, -0.02), (0.6, 0.06, 0.16), "MGlow"); B.cyl((0, 1.2, -0.7), (0, 2.7, -0.7), 0.13, "MSteel", 8); B.cyl((0, 0.6, -0.7), (0, 1.6, -0.7), 0.24, "MDark", 10)
    for s in (-1, 1): B.cyl((s * 0.45, -1.9, 0), (s * 0.45, -2.3, 0), 0.22, "MDark", 10, 0.32); B.cyl((s * 0.45, -2.3, 0), (s * 0.45, -2.33, 0), 0.24, "MGlow", 10); B.box((s * 0.55, 0.3, 0.42), (0.25, 1.5, 0.12), "HWhite", (0, s * R(20), 0), 0.03)
    B.done()
    for i, (sx, y, a) in enumerate(((-1, 0.7, 18), (1, 0.7, 18), (-1, -0.6, -22), (1, -0.6, -22))):
        W = Mod("HN_Wing%d" % (i + 1), root, (sx * 0.55, y, 0.3), True)
        W.box((sx * 1.7, 0, 0.12), (3.2, 0.62, 0.1), "HYel", (0, sx * R(-10), sx * R(a)), 0.03, (0.96, 0.6)); W.box((sx * 0.7, 0, 0.0), (1.4, 0.34, 0.24), "MDark", (0, sx * R(-10), sx * R(a)), 0.05); W.box((sx * 3.15, 1.5 * math.sin(R(a)), 0.42), (0.6, 0.85, 0.07), "MDark", (0, sx * R(-40), sx * R(a)), 0.02); W.done()

ITEMS = [bay_pipes, bay_racks, bay_turbine, bay_arch, bay_block, span_truss, span_dock, span_pipes, crane, lambda: tower("G_Tower1", 1, 70), lambda: tower("G_Tower2", 5, 96), train, truck, mantis, hornet]
for f in ITEMS: f()
bpy.context.view_layer.update()
tris = {}
for o in bpy.data.objects:
    if o.type == "MESH":
        r = o
        while r.parent: r = r.parent
        tris[r.name] = tris.get(r.name, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print("TRIS", tris)
out = os.path.join(OUT, "site", "assets", "gorge.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
print("SIZE", os.path.getsize(out))

if PV:   # workbench looks at the enemies and one bay of each kind
    scene.render.engine = "BLENDER_WORKBENCH"; sh = scene.display.shading; sh.light = "STUDIO"; sh.color_type = "MATERIAL"; sh.show_cavity = True
    w = bpy.data.worlds.new("W"); scene.world = w; cd = bpy.data.cameras.new("C"); cd.type = "ORTHO"; cam = bpy.data.objects.new("C", cd); scene.collection.objects.link(cam); scene.camera = cam
    scene.render.resolution_x = 1600; scene.render.resolution_y = 800
    roots = [o for o in bpy.data.objects if o.parent is None and o.name.startswith("Kit_")]
    def shot(name, items, gap, scale, dv, cz):
        for r in roots:
            on = r.name[4:] in items; r.location = ((0, (items.index(r.name[4:]) - (len(items) - 1) / 2) * gap, 0) if name.startswith("bay") else ((items.index(r.name[4:]) - (len(items) - 1) / 2) * gap, 0, 0)) if on else (0, 0, -999)
        d = Vector(dv).normalized(); cd.ortho_scale = scale; cd.clip_end = 900; cam.location = Vector((0, 0, cz)) + d * 200; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(PV, name + ".png"); bpy.ops.render.render(write_still=True)
    shot("foe_front", ["G_Mantis", "G_Hornet"], 9, 20, (0.5, 1, 0.2), 3.6); shot("foe_side", ["G_Mantis", "G_Hornet"], 9, 20, (-1, 0.25, 0.15), 3.6)
    shot("bay", ["G_BayPipes", "G_BayRacks", "G_BayTurbine", "G_BayArch", "G_BayBlock"], 20, 104, (-1, 0.25, 0.12), 20)
    shot("span", ["G_SpanDock"], 0, 60, (0.3, -1, 0.1), 18)
