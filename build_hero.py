"""Headless Blender script: the high-detail player mech for the rain gorge -> site/assets/hero.glb.

Run:  D:/AI/tools/Blender/blender.exe -b -P build_hero.py -- --out D:/AI/mech_arena [--pv <dir>]

Contract with site/gorge.js (wearHero)
  * Kit_G_Hero has one empty HX_<node> per mech node (M_Hips, M_ThighL ...), geometry in that node's own frame. The page
    hides the standard meshes of the node and hangs this group there, so pivots, animation and weapon mounts are mech.js's.
    REST below must match build_kit.py build_mech(). HP_<node> empties move a mount (nozzles) in its parent's frame.
  * materials HArmor HArmor2 HAccent take the player's paint; HFrame HSteel HBlack HHeat HHaz HMark are fixed;
    HVisor and HGlow are emissive. Vertex colour = baked ambient occlusion. FRONT = +Y, Z up.
How the armour is made: a lofted hull is split into plates along chosen seams; every plate is inset, given thickness and
bevelled over a dark liner, so seams are real gaps with rounded edges. Openings show the liner and whatever sits in it.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Matrix, Vector, Euler
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[argv.index("--out") + 1] if "--out" in argv else os.path.dirname(os.path.abspath(__file__))
PV = argv[argv.index("--pv") + 1] if "--pv" in argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; R = math.radians; rnd = random.Random(11); PI = math.pi
BW = 0.03   # bevel width at weight 1

def lin(h):
    h = h.lstrip("#"); f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
MATS = {}
def mat(name, col, rough, metal=0.0, emit=None, st=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(col), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*lin(emit), 1); b.inputs["Emission Strength"].default_value = st
    m.diffuse_color = (*lin(col), 1); MATS[name] = m
mat("HArmor", "#e6e4df", 0.42, 0.05); mat("HArmor2", "#a9adb3", 0.45, 0.15); mat("HAccent", "#cf3a2b", 0.4, 0.1)
mat("HFrame", "#33373e", 0.46, 0.7); mat("HSteel", "#9aa0a8", 0.26, 0.92); mat("HBlack", "#15171a", 0.7, 0.1)
mat("HHeat", "#7a5a44", 0.34, 0.9); mat("HHaz", "#d8a21c", 0.5, 0.05); mat("HMark", "#3a3e45", 0.6)
mat("HBlade", "#ffb060", 0.3, 0, "#ff6a1a", 2.7); mat("HIce", "#bfeeff", 0.12, 0, "#5ac8ff", 1.1); mat("HRail", "#d6a4ff", 0.2, 0, "#b06bff", 3.0); mat("HLens", "#ff9df0", 0.2, 0, "#ff5fe0", 3.0); mat("HVisor", "#9fe8ff", 0.2, 0, "#40c8ff", 2.2); mat("HGlow", "#cfe4ff", 0.2, 0, "#78b4ff", 3.0)

REST = {"M_Hips": (0, 0, 2.75), "M_Torso": (0, 0, 3.05), "M_Head": (0, .15, 4.67), "M_Pack": (0, -.72, 4.05)}
for q, s in (("L", -1), ("R", 1)):
    REST.update({"M_Thigh" + q: (s * .62, 0, 2.63), "M_Shin" + q: (s * .62, 0, 1.48), "M_Foot" + q: (s * .62, 0, .28),
                 "M_Shoulder" + q: (s * 1.12, 0, 4.17), "M_Arm" + q: (s * 1.42, 0, 3.99), "M_Fore" + q: (s * 1.42, 0, 3.14)})
root = bpy.data.objects.new("Kit_G_Hero", None); scene.collection.objects.link(root)
ACC, EMP = {}, {}
def T(x=0, y=0, z=0, rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Euler((R(rx), R(ry), R(rz))).to_matrix().to_4x4()

class Node:
    """Geometry sink for one mech node. Coordinates are written for the right side; s = -1 mirrors them."""
    def __init__(self, name, s=1, kit=None):
        self.name, self.s = name, s
        e = EMP[name] = bpy.data.objects.new(name if kit else "HX_" + name, None); scene.collection.objects.link(e)
        if kit: e.location = kit   # an item of its own (Kit_G_*), parked clear of the mech for the occlusion bake
        else: e.parent = root; e.location = REST[name]
    def put(self, bm, m, bev=0.0, M=None, ang=32, flat=False):
        if M is not None: bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        if self.s < 0: bmesh.ops.transform(bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        lay = bm.edges.layers.float.get("bevel_weight_edge") or bm.edges.layers.float.new("bevel_weight_edge")
        for f in bm.faces: f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > R(ang):
                if bev > 0: e[lay] = min(1, bev / BW)
                else: e.smooth = False
        me = bpy.data.meshes.new("t"); bm.to_mesh(me); bm.free()
        k = (self.name, m)
        if k not in ACC: ACC[k] = bmesh.new(); ACC[k].edges.layers.float.new("bevel_weight_edge")
        ACC[k].from_mesh(me); bpy.data.meshes.remove(me)
    # ---- primitives
    def box(self, c, size, m, rot=(0, 0, 0), bev=0.012, taper=None):
        bm = bmesh.new(); vs = bmesh.ops.create_cube(bm, size=1)["verts"]
        if taper:
            for v in vs:
                if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        self.put(bm, m, min(bev, min(size) * 0.3), T(*c, *rot) @ Matrix.Diagonal((*size, 1)))
    def slab(self, pts, th, m, M, bev=0.012):
        """Polygon plate: pts in local XY, thickness along local Z (0..th)."""
        bm = bmesh.new(); A = [bm.verts.new((x, y, 0)) for x, y in pts]; B = [bm.verts.new((x, y, th)) for x, y in pts]; n = len(pts)
        bm.faces.new(A[::-1]); bm.faces.new(B)
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
        self.put(bm, m, min(bev, th * 0.4), M)
    def lathe(self, prof, m, M, n=28, bev=0.0, ang=32):
        """Closed profile [(r, z)] spun about local Z. Radii of 0 close the ends."""
        bm = bmesh.new(); rings = []
        for r, z in prof:
            rings.append([bm.verts.new((0, 0, z))] if r < 1e-5 else [bm.verts.new((r * math.cos(2 * PI * i / n), r * math.sin(2 * PI * i / n), z)) for i in range(n)])
        closed = prof[0][0] > 1e-5 and prof[-1][0] > 1e-5
        for a, b in list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else []):
            for i in range(n):
                j = (i + 1) % n
                if len(a) == 1 and len(b) == 1: continue
                if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
                elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
                else: bm.faces.new((a[i], a[j], b[j], b[i]))
        self.put(bm, m, bev, M, ang)
    def rod(self, a, b, r, m, n=12, r2=None):
        a, b = Vector(a), Vector(b); d = b - a; q = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4(); L = d.length; r2 = r if r2 is None else r2
        self.lathe([(0, 0), (r, 0), (r2, L), (0, L)], m, Matrix.Translation(a) @ q, n)
    def piston(self, a, b, r=0.045):
        a, b = Vector(a), Vector(b); mid = a.lerp(b, 0.52); self.rod(a, mid, r, "HFrame", 14); self.rod(mid, b, r * 0.58, "HSteel", 12)
        d = (b - a).normalized(); self.rod(mid - d * 0.03, mid + d * 0.012, r * 1.22, "HSteel", 14)
        for p in (a, b): self.ball(p, r * 1.15, "HFrame")
    def ball(self, c, r, m):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=r); self.put(bm, m, 0, T(*c), 60)
    def hose(self, pts, r, m="HBlack", ribs=True):
        P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; path = []
        for i in range(1, len(P) - 2):
            for k in range(7):
                t = k / 7; a, b, c, d = P[i - 1:i + 3]; path.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        path.append(P[-2]); bm = bmesh.new(); rings = []; n = 9; up = Vector((0.13, 0.31, 0.94))
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); u = d.cross(up).normalized(); v = d.cross(u); rr = r * (1.16 if ribs and i % 2 else 1)
            rings.append([bm.verts.new(p + (u * math.cos(2 * PI * k / n) + v * math.sin(2 * PI * k / n)) * rr) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1]); self.put(bm, m, 0, None, 70)
        for a, b in ((path[0], path[1]), (path[-1], path[-2])): self.rod(a, a.lerp(b, 0.9), r * 1.45, "HSteel", 10)
    def bolts(self, pts, M, r=0.018):
        for x, y in pts: self.lathe([(0, 0), (r, 0), (r, 0.008), (r * 0.6, 0.013), (0, 0.013)], "HSteel", M @ T(x, y, 0), 6)
    def vent(self, M, w, h, n=5, m="HFrame", fr="HArmor2"):
        """Louvred vent lying in local XY, facing +Z: raised frame, black well, tilted slats."""
        self.box_m(M, (0, 0, 0.004), (w, h, 0.012), "HBlack", 0)
        t = 0.022
        for c, z in (((0, h / 2, 0.014), (w + t, t, 0.036)), ((0, -h / 2, 0.014), (w + t, t, 0.036)), ((w / 2, 0, 0.014), (t, h + t, 0.036)), ((-w / 2, 0, 0.014), (t, h + t, 0.036))): self.box_m(M, c, z, fr, 0.006)
        for i in range(n): self.box_m(M @ T(0, -h / 2 + (i + 0.5) * h / n, 0.02, 38), (0, 0, 0), (w - 0.012, h / n * 0.8, 0.01), m, 0.002)
    def box_m(self, M, c, size, m, bev=0.008):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); self.put(bm, m, min(bev, min(size) * 0.3), M @ T(*c) @ Matrix.Diagonal((*size, 1)))
    def text(self, s, size, M, m="HMark"):
        """Flat lettering, never mirrored: M is the placement on the right side, mirrored in position only."""
        cu = bpy.data.curves.new("x", "FONT"); cu.body = s; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 2
        o = bpy.data.objects.new("x", cu); scene.collection.objects.link(o); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        bm = bmesh.new(); bm.from_mesh(me); 
        if self.s < 0: bmesh.ops.transform(bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm.verts)   # put() mirrors it back
        n0 = (M.to_3x3() @ Vector((0, 0, 1))); n0 = Vector((n0.x * self.s, n0.y, n0.z)); s0 = self.s
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        if s0 < 0: bmesh.ops.transform(bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm.verts)
        bm.normal_update()
        for f in bm.faces:
            f.smooth = False
            if f.normal.dot(n0) < 0: f.normal_flip()
        k = (self.name, m); t = bpy.data.meshes.new("t"); bm.to_mesh(t); bm.free()
        if k not in ACC: ACC[k] = bmesh.new(); ACC[k].edges.layers.float.new("bevel_weight_edge")
        ACC[k].from_mesh(t)
    def shell(self, secs, m="HArmor", axis="z", rows=(), cols=(), open=(), th=0.045, gap=0.011, bev=0.013, n=20, M=None, liner="HFrame", alt=None, sub=2, cap=(), capm=None):
        """Armour hull. secs: (t, cu, cv, hu, hv, e) along the axis: centre, half sizes, squareness. rows / cols: seam
        positions (section index, column index; column 0 = +u, n/4 = +v). open: (r0, r1, c0, c1) face ranges cut out.
        alt: {(row band, col band): material} for plates in another colour."""
        S = []   # smooth the profile between the given sections
        for i in range(len(secs) - 1):
            a, b = secs[i], secs[i + 1]; p = secs[max(i - 1, 0)]; q = secs[min(i + 2, len(secs) - 1)]
            for k in range(sub):
                t = k / sub; S.append(tuple(0.5 * (2 * a[j] + (b[j] - p[j]) * t * 0.6 + (-0.0) + 0) * (1 - t) * 1.0 + b[j] * t - 0 if False else a[j] + (b[j] - a[j]) * t + ((b[j] - a[j]) - (q[j] - p[j]) * 0.5) * 0.0 + (t * (1 - t)) * 0.25 * ((a[j] - p[j]) - (q[j] - b[j])) * (1 if j else 0) for j in range(6)))
        S.append(secs[-1]); nr = len(S)
        def pts(off):
            out = []
            for t, cu, cv, hu, hv, e in S:
                ring = []
                for j in range(n):
                    a = 2 * PI * j / n; c, s = math.cos(a), math.sin(a); f = lambda x: math.copysign(abs(x) ** (2 / e), x) if abs(x) > 1e-6 else 0.0
                    u, v = cu + (hu - off) * f(c), cv + (hv - off) * f(s); ring.append((u, v, t) if axis == "z" else (u, t, v) if axis == "y" else (t, u, v))
                out.append(ring)
            return out
        if liner:
            bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in pts(th * 0.85)]
            for i in range(nr - 1):
                for j in range(n): bm.faces.new((V[i][j], V[i][(j + 1) % n], V[i + 1][(j + 1) % n], V[i + 1][j]))
            bm.faces.new(V[0]); bm.faces.new(V[-1]); self.put(bm, liner, 0.01, M)
        for end in cap:   # close an end with its own armour plate
            bm = bmesh.new(); q = pts(th * 0.7)[end]; ax = {"z": 2, "y": 1, "x": 0}[axis]; o = .02 if end else -.02
            A = [bm.verts.new(v) for v in q]; B = [bm.verts.new(tuple(x + (o if i == ax else 0) for i, x in enumerate(v))) for v in q]; bm.faces.new(A); bm.faces.new(B)
            for j in range(n): bm.faces.new((A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]))
            self.put(bm, capm or m, .004, M)
        P = pts(0); rb = [0] + [r * sub for r in rows] + [nr - 1]; cb = sorted(cols); holes = set()
        for r0, r1, c0, c1 in open:
            for i in range(int(r0 * sub), int(r1 * sub)):
                for j in range(c0, c1): holes.add((i, j % n))
        bands = [(cb[i], cb[(i + 1) % len(cb)] + (n if i == len(cb) - 1 else 0)) for i in range(len(cb))] if cb else [(0, n)]
        for bi in range(len(rb) - 1):
            for ci, (c0, c1) in enumerate(bands):
                bm = bmesh.new(); vm = {}
                def V(i, j):
                    k = (i, j % n) if not cb else (i, j)
                    if k not in vm: vm[k] = bm.verts.new(P[i][j % n])
                    return vm[k]
                for i in range(rb[bi], rb[bi + 1]):
                    for j in range(c0, c1):
                        if (i, j % n) in holes: continue
                        bm.faces.new((V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j)))
                if not bm.faces: bm.free(); continue
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
                cen = Vector((sum(q[0] for r in P for q in r), sum(q[1] for r in P for q in r), sum(q[2] for r in P for q in r))) / (nr * n)
                if sum((f.calc_center_median() - cen).dot(f.normal) * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
                r = bmesh.ops.inset_region(bm, faces=bm.faces[:], thickness=gap / 2, use_even_offset=False, use_boundary=True); bmesh.ops.delete(bm, geom=r["faces"], context="FACES")
                bm.normal_update(); top = bm.faces[:]
                r = bmesh.ops.duplicate(bm, geom=top + list({e for f in top for e in f.edges}) + list({v for f in top for v in f.verts}))   # inner skin
                vmap = r["vert_map"]; nrm = {v: v.normal.copy() for f in top for v in f.verts}; bnd = [e for f in top for e in f.edges if len([1 for g in e.link_faces if g in set(top)]) == 1] if False else None
                tops = set(top); inner = [f for f in bm.faces if f not in tops]
                edges = [e for e in {e for f in top for e in f.edges} if sum(1 for g in e.link_faces if g in tops) == 1]
                for v, nn in nrm.items(): vmap[v].co = v.co - nn * th
                for e in edges:
                    a, b = e.verts; bm.faces.new((a, b, vmap[b], vmap[a]))
                bmesh.ops.reverse_faces(bm, faces=inner)
                self.put(bm, (alt or {}).get((bi, ci), m), bev, M, 38)

def bell(N, M, r, L, glow=True, petals=12, hot="HHeat"):
    """Rocket bell pointing down local -Z from the origin (throat) to -L (lip): turned wall, cooling ribs, petal ring, glowing throat."""
    N.lathe([(r * .55, 0), (r * .66, -L * .25), (r * .84, -L * .62), (r, -L), (r * .93, -L), (r * .76, -L * .62), (r * .56, -L * .25), (r * .45, -.02)], hot, M, 32)
    for k in range(3): z = -L * (.3 + .2 * k); rr = r * (.7 + .1 * k); N.lathe([(rr, z - .012), (rr + .02, z - .008), (rr + .02, z + .008), (rr, z + .012)], "HSteel", M, 32)
    N.lathe([(r * .98, -L + .02), (r * 1.07, -L + .012), (r * 1.07, -L - .012), (r * .93, -L - .014)], "HFrame", M, 32)
    if petals:
        for i in range(petals): N.slab([(-r * .2, 0), (r * .2, 0), (r * .17, L * .42), (-r * .17, L * .42)], .018, "HFrame", M @ T(0, 0, 0, 0, 0, 360 * i / petals) @ T(0, r * .97, -L * .98, 82), .005)
    if glow: N.lathe([(0, -L * .3), (r * .6, -L * .3), (r * .6, -L * .27), (0, -L * .27)], "HGlow", M, 24); N.lathe([(r * .30, -L * .33), (r * .36, -L * .33), (r * .36, -L * .31), (r * .30, -L * .31)], "HFrame", M, 20)
def joint(N, M, r, w):
    """Turned hinge drum about local Z, both faces detailed."""
    N.lathe([(0, -w / 2), (r * .62, -w / 2), (r * .66, -w / 2 + .02), (r * .9, -w / 2 + .02), (r, -w / 2 + .05), (r, -w * .18), (r * .9, -w * .16), (r * .9, w * .16), (r, w * .18), (r, w / 2 - .05), (r * .9, w / 2 - .02), (r * .66, w / 2 - .02), (r * .62, w / 2), (0, w / 2)], "HFrame", M, 28)
    for k in (-1, 1):
        N.lathe([(r * .36, w / 2 * k), (r * .5, w / 2 * k), (r * .5, (w / 2 + .014) * k), (r * .36, (w / 2 + .014) * k)], "HSteel", M, 24)
        for i in range(6): a = i * PI / 3; N.lathe([(0, w / 2 * k - .02 * k), (.02, w / 2 * k - .02 * k), (.02, (w / 2 + .004) * k), (0, (w / 2 + .004) * k)], "HSteel", M @ T(math.cos(a) * r * .77, math.sin(a) * r * .77, 0), 6)
XA = T(0, 0, 0, 0, 90, 0)   # local Z -> +X

# ================================================================= hips
H = Node("M_Hips")
H.box((0, 0, .02), (.92, .6, .42), "HFrame", bev=.03); joint(H, T(0, 0, -.1) @ XA, .24, 1.0)
for z in (.12, .02, -.08): H.box((0, .31, z), (.7, .03, .05), "HSteel", bev=.006)
H.shell([(-.6, 0, .0, .10, .06, 3), (-.38, 0, .03, .15, .12, 3.4), (.02, 0, .05, .2, .16, 4), (.2, 0, .03, .18, .12, 4)], "HAccent", rows=(2,), M=T(0, .33, 0, 6), alt={(1, 0): "HArmor2"})
for s in (1, -1):
    H.s = s
    sk = [(-.25, .0), (.26, .0), (.29, -.3), (.22, -.62), (.03, -.74), (-.17, -.62), (-.25, -.3)]   # front skirt: base plate, raised plate, trim
    F = T(.38, .4, .16, 0, 0, -8) @ Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, -13)
    H.slab(sk, .06, "HArmor", F, .018); H.slab([(x * .72 + .01, y * .62 - .1) for x, y in sk], .035, "HArmor", F @ T(0, 0, .062), .012)
    H.slab([(-.2, -.045), (.2, -.045), (.2, -.085), (-.2, -.085)], .02, "HAccent", F @ T(0, 0, .058), .004); H.slab([(x * .9, y * .9 - .03) for x, y in sk], .05, "HFrame", F @ T(0, 0, -.05), .01)
    H.bolts([(-.2, -.3), (.24, -.3), (-.13, -.6), (.18, -.6)], F @ T(0, 0, .06)); H.text("02" if s > 0 else "01", .1, F @ T(.0, -.4, .1))
    sd = [(-.36, .06), (.36, .06), (.42, -.2), (.34, -.6), (.1, -.72), (-.24, -.64), (-.42, -.24)]
    G = T(.74, 0, .12, 0, 0, 0) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, -10)
    H.slab(sd, .07, "HArmor", G, .02); H.slab([(x * .94, y * .94) for x, y in sd], .05, "HFrame", G @ T(0, 0, -.05), .01)
    H.slab([(-.3, .0), (.3, .0), (.33, -.14), (-.34, -.14)], .035, "HArmor2", G @ T(0, 0, .07), .01); H.vent(G @ T(.0, -.36, .072), .34, .24, 5)
    H.bolts([(-.32, -.24), (.32, -.24), (-.22, -.58), (.22, -.6)], G @ T(0, 0, .07)); H.slab([(-.16, -.6), (.12, -.62), (.1, -.65), (-.14, -.63)], .01, "HHaz", G @ T(0, 0, .07), 0)
    B = T(.27, -.4, .14) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, -14)   # rear skirt + vernier
    H.slab([(-.24, .02), (.24, .02), (.28, -.3), (.16, -.56), (-.18, -.56), (-.25, -.3)], .06, "HArmor", B, .018); H.slab([(-.14, -.06), (.16, -.06), (.17, -.26), (-.15, -.26)], .03, "HArmor2", B @ T(0, 0, .06), .01)
    bell(H, B @ T(.0, -.4, .1), .075, .14, petals=0)
    H.hose([(.2, .2, .2), (.48, .3, .12), (.56, .2, -.08)], .026); H.piston((.44, -.22, .14), (.6, -.2, -.24), .04)
H.s = 1

for q, s in (("L", -1), ("R", 1)):
    # ============================================================= thigh
    N = Node("M_Thigh" + q, s); joint(N, XA, .27, .44); N.rod((0, 0, -.1), (0, 0, -1.05), .15, "HFrame", 16)
    N.shell([(-1.0, 0, .03, .24, .25, 3.4), (-.82, 0, .05, .31, .32, 3.6), (-.5, .01, .07, .345, .36, 3.6), (-.24, .02, .06, .33, .33, 3.4), (-.1, .02, .04, .25, .25, 3)],
            rows=(1, 3), cols=(2, 8, 12, 18), open=((1, 3, 13, 17),), alt={(0, 0): "HArmor2", (2, 1): "HArmor2"})
    for k in (-1, 1): N.piston((k * .11, -.27, -.2), (k * .1, -.25, -.95), .045)
    O = T(.345, .06, -.5) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(-.2, .24), (.16, .24), (.22, .1), (.2, -.2), (.08, -.3), (-.18, -.28), (-.24, 0)], .05, "HArmor", O, .016); N.slab([(-.12, .14), (.1, .14), (.13, .02), (-.14, .02)], .02, "HArmor2", O @ T(0, 0, .05), .006)
    N.bolts([(-.17, .18), (.14, .18), (.15, -.18), (-.14, -.22)], O @ T(0, 0, .05)); N.text("NO STEP", .042, O @ T(0, -.08, .054))
    U = T(0, .425, -.5) @ Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(-.13, .22), (.13, .22), (.17, .06), (.12, -.26), (-.12, -.26), (-.17, .06)], .045, "HArmor", U, .015); N.slab([(-.035, .16), (.035, .16), (.035, -.18), (-.035, -.18)], .014, "HAccent", U @ T(0, 0, .045), .004)
    N.hose([(-.2, -.2, -.18), (-.36, -.12, -.45), (-.26, -.16, -.98)], .028)
    # ============================================================= shin
    N = Node("M_Shin" + q, s); joint(N, XA, .25, .56); N.box((0, 0, -.55), (.3, .34, 1.0), "HFrame", bev=.03)
    N.shell([(-1.04, 0, .06, .235, .23, 3), (-.9, 0, .07, .31, .30, 3.2), (-.62, 0, .06, .385, .40, 3.4), (-.34, 0, .05, .395, .41, 3.4), (-.12, 0, .05, .33, .34, 3.2)],
            rows=(1, 2), cols=(1, 4, 6, 9, 12, 18), open=((1, 3, 13, 17),), alt={(0, 1): "HAccent", (1, 5): "HArmor2", (1, 3): "HArmor2"})
    N.shell([(-.2, 0, .0, .16, .06, 3), (-.06, 0, .03, .24, .12, 3), (.14, 0, .04, .27, .15, 3.2), (.32, 0, .0, .2, .1, 3)], "HArmor", M=T(0, .33, 0), rows=(2,), alt={(1, 0): "HAccent"}, liner="HFrame", cap=(-1,), capm="HArmor2")   # knee cap
    for k in (-1, 1):
        K = T(k * .3, .06, .0) @ Matrix(((0, 0, k, 0), (k, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); N.lathe([(0, 0), (.17, 0), (.17, .035), (.14, .055), (.07, .055), (.06, .035), (0, .035)], "HArmor2", K, 24); N.bolts([(.11 * math.cos(a * PI / 3), .11 * math.sin(a * PI / 3)) for a in range(6)], K @ T(0, 0, .055), .013)
    V = T(.392, .06, -.5) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(-.22, .2), (.2, .24), (.25, .05), (.17, -.32), (-.12, -.34), (-.25, -.06)], .05, "HArmor", V, .016); N.vent(V @ T(0, .06, .05), .26, .16, 4); N.text("CAUTION", .035, V @ T(.0, -.13, .054)); N.slab([(-.12, -.18), (.13, -.18), (.12, -.215), (-.11, -.215)], .008, "HHaz", V @ T(0, 0, .05), 0)
    Z = T(0, .452, -.5) @ Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, 3)
    N.slab([(-.15, .2), (.15, .2), (.2, .02), (.13, -.27), (-.13, -.27), (-.2, .02)], .05, "HArmor", Z, .016); N.slab([(-.08, .14), (.08, .14), (.1, .02), (.06, -.17), (-.06, -.17), (-.1, .02)], .03, "HArmor2", Z @ T(0, 0, .05), .01)
    N.box_m(Z @ T(0, .0, .085), (0, 0, 0), (.022, .22, .012), "HVisor", .003); N.bolts([(-.13, .15), (.13, .15), (-.1, -.23), (.1, -.23)], Z @ T(0, 0, .05), .014)
    for k in (-1, 1): N.slab([(-.05, .16), (.05, .13), (.05, -.12), (-.05, -.2)], .03, "HArmor2", T(k * .325, .395, -.5, 0, 0, -k * 42) @ Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .01)
    N.box((0, -.36, -.42), (.36, .3, .6), "HFrame", bev=.03)              # calf booster
    N.shell([(-.2, 0, 0, .24, .2, 3), (0, 0, 0, .28, .24, 3), (.38, 0, .0, .26, .22, 3), (.54, 0, .04, .15, .12, 3)], "HArmor", M=T(0, -.42, -.55, -5), rows=(1, 2), cols=(0, 5, 10), n=20, alt={(0, 0): "HArmor2", (0, 1): "HArmor2", (0, 2): "HArmor2"})
    bell(N, T(0, -.44, -.74, -5), .2, .27)
    for k in (-1, 1): N.piston((k * .17, -.12, -.72), (k * .17, -.1, -1.14), .036); N.piston((k * .12, .24, -.9), (k * .13, .26, -1.16), .03)
    N.box((0, 0, -1.1), (.36, .42, .14), "HFrame", bev=.02)
    # ============================================================= foot
    N = Node("M_Foot" + q, s); joint(N, XA, .2, .5)
    N.slab([(-.32, -.55), (.32, -.55), (.4, -.2), (.44, .4), (.38, .74), (-.38, .74), (-.44, .4), (-.4, -.2)], .1, "HBlack", T(0, 0, -.28), .02)
    N.slab([(-.28, -.5), (.28, -.5), (.36, -.18), (.4, .4), (.34, .7), (-.34, .7), (-.4, .4), (-.36, -.18)], .08, "HFrame", T(0, 0, -.19), .015)
    N.shell([(-.28, 0, -.02, .24, .12, 3), (-.05, 0, .02, .31, .19, 3.2), (.24, 0, -.02, .34, .16, 3.4), (.5, 0, -.09, .33, .09, 3.6)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 15), open=((0, 1, 3, 7),), alt={(1, 0): "HArmor2"})   # instep
    for k in (-1, 1):
        N.shell([(.5, 0, 0, .17, .1, 3.4), (.72, 0, -.01, .175, .11, 3.4), (.96, 0, -.05, .15, .075, 3.2), (1.12, 0, -.08, .105, .052, 3)], "HArmor", axis="y", M=T(k * .2, 0, -.16, 0, 0, -k * 4), rows=(1,), cols=(5, 15), n=20, cap=(-1,))   # toes
        N.box((k * .2, .56, -.2), (.3, .1, .16), "HFrame", bev=.01); N.piston((k * .27, .1, .06), (k * .28, .5, -.1), .03)
        N.box((k * .425, .1, -.14), (.05, .5, .12), "HArmor2", bev=.012); N.box((k * .452, .1, -.14), (.01, .3, .03), "HHaz", bev=0)
    N.shell([(-.66, 0, 0, .13, .06, 3), (-.52, 0, .03, .2, .13, 3), (-.3, 0, .06, .23, .17, 3)], "HArmor2", axis="y", M=T(0, 0, -.12), cols=(5, 15), cap=(0,))

# ================================================================= torso
N = Node("M_Torso")
N.lathe([(0, -.12), (.34, -.12), (.38, -.07), (.38, -.02), (.33, .0), (.33, .06), (.37, .08), (.37, .14), (.32, .16), (.32, .22), (.37, .24), (.37, .3), (.33, .32), (.33, .5), (0, .5)], "HFrame", T(0, 0, 0), 32)
N.box((0, -.04, .28), (.84, .56, .44), "HFrame", bev=.04)
for i, (w, z, y) in enumerate(((.27, -.02, .30), (.33, .16, .35), (.39, .34, .40))):   # abdomen lames
    N.shell([(-.1, 0, 0, w * .92, .1, 3.6), (0, 0, .015, w, .13, 3.6), (.1, 0, .0, w * .97, .1, 3.6)], "HArmor" if i != 1 else "HArmor2", M=T(0, y - .06, z, -8), cols=(4, 6) if i == 2 else (), liner="HFrame")
N.box((0, .0, .53), (1.16, .74, .1), "HFrame", bev=.02)
N.shell([(.54, 0, .02, .66, .40, 4), (.72, 0, .05, .80, .53, 4.4), (1.0, 0, .07, .88, .60, 4.6), (1.28, 0, .06, .9, .58, 4.4), (1.48, 0, .0, .72, .43, 3.8)],
        rows=(1, 3), cols=(3, 7, 9, 11, 13, 17), n=20, open=((0, 1, 3, 7), (1, 3, 19, 21), (1, 3, 9, 11)), th=.06, bev=.018, alt={(0, 5): "HArmor2", (0, 1): "HArmor2"})
for s in (1, -1):
    N.s = s
    N.vent(T(.3, .52, .66, 78, 0, -6), .34, .15, 4, fr="HFrame")
    C = T(.42, .655, 1.08, 0, 0, -9) @ Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, -8)        # pectoral plates (local x runs inboard)
    pc = [(-.35, .24), (.23, .3), (.27, .08), (.2, -.26), (-.1, -.34), (-.36, -.12)]
    N.slab(pc, .09, "HArmor", C, .024); N.slab([(x * .66 - .03, y * .5 + .06) for x, y in pc], .035, "HArmor", C @ T(0, 0, .09), .011)
    N.slab([(-.33, -.13), (-.1, -.31), (-.1, -.355), (-.33, -.185)], .11, "HAccent", C, .01); N.slab([(.13, .2), (.165, .2), (.15, -.16), (.115, -.16)], .012, "HVisor", C @ T(0, 0, .09), .003)
    N.bolts([(-.3, .19), (.2, .25), (.2, -.2), (-.28, -.08)], C @ T(0, 0, .09)); N.text("IV-01" if s < 0 else "VANGUARD", .06 if s < 0 else .042, C @ T(-.02, .13, .1295) @ T(0, 0, 0, 0, 0, 0))
    W = T(.87, .02, 1.0) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); N.vent(W, .3, .34, 6, fr="HFrame")
    N.shell([(-.2, 0, 0, .15, .1, 3), (0, 0, .02, .18, .13, 3), (.2, 0, .02, .15, .1, 3)], "HArmor2", axis="y", M=T(.47, .1, 1.56, 0, 10), cols=(0, 10), cap=(0, -1)); N.box((.47, -.27, 1.52), (.3, .24, .14), "HFrame", bev=.02); N.bolts([(-.08, 0), (.08, 0)], T(.47, -.27, 1.59))
    for k in (0, 1): N.hose([(.3 + k * .07, -.26, .1), (.52 + k * .05, -.1 + k * .06, .28), (.5 + k * .06, .06, .56)], .03)
    N.piston((.36, .16, -.02), (.56, .24, .52), .042); N.piston((.3, -.3, .0), (.52, -.32, .56), .045)
N.s = 1
N.shell([(-.3, 0, .0, .1, .05, 3.4), (-.1, 0, .03, .15, .09, 3.6), (.2, 0, .03, .17, .1, 3.6), (.34, 0, -.02, .12, .06, 3.2)], "HArmor2", M=T(0, .68, 1.02, -4), rows=(2,), cols=(0, 10), cap=(0, -1), th=.03, bev=.006)   # cockpit spine
N.box((0, .785, 1.12), (.12, .03, .05), "HVisor", bev=.006); N.box((0, .775, .92), (.14, .02, .02), "HHaz", bev=0)
N.lathe([(0, 1.44), (.36, 1.44), (.38, 1.5), (.33, 1.56), (.27, 1.57), (.27, 1.62), (.22, 1.66), (0, 1.66)], "HFrame", T(0, .1, 0), 28)
for a in range(-60, 241, 30): N.box((math.cos(R(a)) * .34, .1 + math.sin(R(a)) * .34, 1.54), (.05, .05, .05), "HSteel", (0, 0, a), .008)

# ================================================================= head
N = Node("M_Head"); N.lathe([(0, -.03), (.17, -.03), (.17, .1), (0, .1)], "HFrame", T(0, 0, 0), 20)
N.shell([(.06, 0, .0, .24, .28, 3), (.17, 0, .02, .315, .38, 3), (.30, 0, .02, .335, .41, 2.9), (.42, 0, -.01, .30, .37, 2.7), (.53, 0, -.05, .16, .22, 2.4)], n=20, rows=(3,), cols=(0, 4, 6, 10, 15), open=((1, 2.5, 2, 8),), th=.04, bev=.012, alt={(1, 1): "HArmor2", (1, 0): "HArmor", (0, 1): "HArmor2"})
N.shell([(.17, 0, .0, .27, .34, 3), (.36, 0, .0, .29, .37, 3)], "HBlack", liner=None, th=.02, bev=0)
def strip(z0, z1, hu, hv, x1, m, th=.018, k=22):   # a band wrapped round the front of the visor
    bm = bmesh.new(); G = []
    for i in range(k + 1):
        x = -x1 + 2 * x1 * i / k; y = hv * (1 - (abs(x) / hu) ** 3) ** (1 / 3); f = 1 - .35 * (abs(x) / x1) ** 4; zm = (z0 + z1) / 2; h = (z1 - z0) / 2 * f
        G.append([bm.verts.new(v) for v in ((x, y, zm - h), (x, y, zm + h), (x * .98, y - th, zm + h), (x * .98, y - th, zm - h))])
    for a, b in zip(G, G[1:]):
        for q in range(4): bm.faces.new((a[q], a[(q + 1) % 4], b[(q + 1) % 4], b[q]))
    bm.faces.new(G[0]); bm.faces.new(G[-1][::-1]); N.put(bm, m, 0)
strip(.246, .29, .33, .425, .24, "HVisor", .03); strip(.203, .213, .325, .418, .2, "HAccent", .03)
for s in (1, -1):
    N.s = s; E = T(.32, .0, .24) @ XA; N.lathe([(0, 0), (.13, 0), (.13, .03), (.1, .06), (.055, .06), (.05, .045), (0, .045)], "HArmor2", E, 24); N.lathe([(0, .045), (.03, .045), (.03, .07), (0, .07)], "HSteel", E, 12)
    N.slab([(-.02, .12), (.26, .06), (.34, -.06), (.24, -.17), (.02, -.13)], .05, "HArmor", T(.29, .06, .13) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ T(0, 0, 0, 0, 10), .014)   # cheek guard
    N.rod((.36, -.06, .28), (.41, -.36, .82), .014, "HSteel", 8, .006); N.box((.36, -.08, .3), (.05, .09, .1), "HFrame", (28, 0, 0), .008); N.hose([(.12, -.3, .1), (.2, -.36, .02), (.2, -.26, -.06)], .022)
N.s = 1
N.slab([(-.13, .03), (.13, .03), (.09, -.1), (.03, -.14), (-.03, -.14), (-.09, -.1)], .1, "HArmor", T(0, .31, .1, 80), .014); N.slab([(-.05, -.05), (.05, -.05), (.03, -.11), (-.03, -.11)], .02, "HAccent", T(0, .41, .118, 80), .004)
N.slab([(-.36, -.02), (.28, .02), (.31, .07), (.0, .12), (-.44, .15)], .05, "HAccent", T(-.025, .02, .5) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .014)   # crest
N.box((0, .33, .48), (.1, .05, .06), "HVisor", (-30, 0, 0), .01)

# ================================================================= backpack
N = Node("M_Pack"); N.box((0, .02, .02), (.96, .42, .96), "HFrame", bev=.04)
N.shell([(-.44, 0, 0, .15, .1, 3), (-.2, 0, .0, .2, .16, 3.6), (.3, 0, .0, .21, .17, 3.6), (.56, 0, .06, .15, .1, 3.2)], "HArmor", M=T(0, -.24, .02), rows=(1, 2), cols=(0, 10), alt={(0, 1): "HArmor2", (0, 0): "HArmor2"})
Bk = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
N.vent(T(0, -.42, .14) @ Bk, .24, .3, 6, fr="HFrame"); N.text("IV-01", .075, T(0, -.418, .38) @ Bk)
for s in (1, -1):
    N.s = s; X, Y, tilt = .53, -.4, -7; Q = T(X, Y, .02, tilt)
    def prof(z0, z1, r0, r1): return [(z0, 0, 0, r0, r0, 2), ((z0 + z1) / 2, 0, 0, max(r0, r1) * 1.03, max(r0, r1) * 1.03, 2), (z1, 0, 0, r1, r1, 2)]
    N.lathe([(0, -.55), (.3, -.55), (.3, .5), (0, .5)], "HFrame", Q, 28)
    N.shell(prof(-.42, .12, .36, .385), "HArmor", M=Q, n=24, cols=(2, 8, 14, 20), rows=(), open=((.5, 1.5, 9, 12),), liner=None, th=.05, bev=.014)
    N.shell(prof(.15, .42, .385, .345), "HArmor", M=Q, n=24, cols=(5, 17), liner=None, th=.05, bev=.014, alt={(0, 0): "HArmor"})
    N.lathe([(.35, .425), (.372, .43), (.372, .475), (.34, .5), (.3, .5), (.3, .425)], "HAccent", Q, 32)
    N.lathe([(.33, .5), (.35, .53), (.33, .6), (.27, .62), (.25, .56), (.25, .5)], "HArmor2", Q, 32)      # intake lip, fan, spinner
    for i in range(14): N.slab([(-.02, .06), (.02, .06), (.045, .25), (-.03, .25)], .012, "HSteel", Q @ T(0, 0, .53, 0, 0, i * 360 / 14) @ T(0, 0, 0, 0, 28), 0)
    N.lathe([(0, .5), (.075, .5), (.07, .56), (.035, .61), (0, .62)], "HFrame", Q, 20)
    for z, r in ((-.45, .375), (-.5, .365)): N.lathe([(r - .06, z - .018), (r, z - .014), (r, z + .014), (r - .06, z + .018)], "HSteel", Q, 32)
    N.lathe([(.2, -.76), (.3, -.7), (.345, -.55), (.3, -.52), (.2, -.52)], "HHeat", Q, 32); bell(N, Q @ T(0, 0, -.6), .345, .4, petals=16)
    for i in range(8): a = R(i * 45 + 20); N.piston(Q @ Vector((math.cos(a) * .335, math.sin(a) * .335, -.5)), Q @ Vector((math.cos(a) * .315, math.sin(a) * .315, -.8)), .02)
    for k in (-1, 0, 1): N.box_m(Q @ T(0, 0, 0, 0, 0, -58 + k * 24) @ T(0, -.33, -.13), (0, 0, 0), (.05, .05, .2), "HSteel", .008)
    for a in (-52, 52):   # raised service plates on the sleeve
        Y2 = Q @ T(0, 0, 0, 0, 0, a) @ T(0, -.375, -.12) @ Bk; N.slab([(-.11, .18), (.11, .18), (.13, .02), (.09, -.2), (-.09, -.2), (-.13, .02)], .035, "HArmor2", Y2, .011); N.bolts([(-.08, .14), (.08, .14), (-.065, -.16), (.065, -.16)], Y2 @ T(0, 0, .035), .014); N.vent(Y2 @ T(0, .0, .036), .11, .12, 4, fr="HFrame")
    N.slab([(-.03, -.3), (.03, -.3), (.03, .34), (-.03, .22)], .16, "HArmor2", Q @ T(.36, -.0, 0, 0, 90, 0) @ T(0, 0, 0, 0, 0, 90) @ T(0, 0, 0), .01)
    N.box((.27, -.08, .28), (.2, .2, .1), "HSteel", bev=.012); N.box((.27, -.08, -.26), (.2, .2, .1), "HSteel", bev=.012)
    N.hose([(X, Y + .3, .42), (.4, .02, .62), (.18, .02, .5)], .036); N.hose([(.3, -.24, -.4), (.2, -.32, -.52), (.06, -.2, -.46)], .03); N.hose([(.46, .1, .1), (.62, .12, .3), (.5, .2, .48)], .028)
    N.text("DANGER", .05, Q @ T(0, 0, -.12, 0, 0, 0) @ T(0, -.402, 0) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    e = bpy.data.objects.new("HP_T_Back" + ("1" if s < 0 else "2"), None); scene.collection.objects.link(e); e.parent = root; p = Q @ Vector((0, 0, -.98)); e.location = (p.x * s, p.y, p.z)
N.s = 1

for q, s in (("L", -1), ("R", 1)):
    # ============================================================= shoulder
    N = Node("M_Shoulder" + q, s); N.ball((0, 0, 0), .27, "HFrame"); joint(N, T(.05, 0, 0) @ XA, .25, .4)
    N.shell([(-.32, .34, 0, .3, .46, 4), (-.14, .33, 0, .39, .58, 4.6), (.16, .31, 0, .42, .61, 4.8), (.42, .27, 0, .38, .54, 4.4), (.56, .23, 0, .25, .38, 3.6)],
            rows=(1, 3), cols=(2, 4, 6, 14, 16, 18), n=20, open=((1.5, 3, 19, 21),), th=.06, bev=.02, alt={(0, 5): "HArmor2", (0, 0): "HArmor2", (0, 2): "HArmor2", (2, 5): "HAccent"}, cap=(-1,))
    N.vent(T(.23, .0, .575), .2, .3, 5, fr="HArmor2"); N.bolts([(-.12, .2), (.12, .2), (-.12, -.2), (.12, -.2)], T(.23, 0, .57))
    O = T(.70, 0, .15) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); N.vent(O, .26, .24, 5, fr="HFrame")
    for k in (-1, 1):
        A = T(.742, k * .37, .1) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); N.slab([(-.13, .2), (.13, .2), (.13, -.2), (.06, -.26), (-.06, -.26), (-.13, -.2)], .03, "HArmor", A @ T(0, 0, -.03), .01); N.bolts([(-.09, .16), (.09, .16), (-.09, -.17), (.09, -.17)], A)
    N.text("01", .19, T(.742 + .004, s * -.37, .1) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    Fr = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(-.22, .16), (.22, .16), (.24, -.1), (.12, -.2), (-.2, -.2), (-.24, 0)], .035, "HArmor", T(.32, .6, .12) @ Fr, .012); N.slab([(-.16, .1), (.16, .1), (.16, .07), (-.16, .07)], .012, "HVisor", T(.32, .634, .12) @ Fr, .003)
    bell(N, T(.32, -.6, .08) @ T(0, 0, 0, -90), .1, .12, petals=0); N.lathe([(.12, -.02), (.16, -.02), (.16, .03), (.12, .03)], "HArmor2", T(.32, -.6, .08, -90), 24)
    for k in (-1, 1): N.box((.32, k * .575, -.2), (.5, .05, .05), "HHaz" if k > 0 else "HFrame", (k * 12, 0, 0), .008); N.bolts([(-.18, .13), (.18, .13), (.19, -.07), (-.15, -.17)], T(.32, .635, .12) @ Fr, .014)
    N.box((.3, 0, -.32), (.36, .5, .1), "HFrame", bev=.02); N.hose([(.0, -.2, -.06), (.06, -.36, -.2), (.2, -.3, -.36)], .03)
    # ============================================================= upper arm
    N = Node("M_Arm" + q, s); N.lathe([(0, 0), (.2, 0), (.2, -.08), (.16, -.1), (.16, -.72), (0, -.72)], "HFrame", T(), 20)
    N.shell([(-.66, 0, 0, .2, .2, 3.2), (-.52, 0, 0, .245, .26, 3.6), (-.26, .01, 0, .25, .27, 3.6), (-.12, .01, 0, .2, .22, 3.2)], rows=(1,), cols=(2, 8, 12, 18), open=((1, 3, 3, 7),), alt={(0, 0): "HArmor2", (0, 1): "HArmor2", (0, 2): "HArmor2", (0, 3): "HArmor2"})
    for k in (-1, 1): N.piston((k * .09, .22, -.14), (k * .09, .2, -.68), .036)
    N.slab([(-.13, .13), (.13, .13), (.15, -.08), (.05, -.17), (-.1, -.15)], .035, "HArmor", T(.255, 0, -.36) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .011)
    # ============================================================= forearm + fist
    N = Node("M_Fore" + q, s); joint(N, XA, .2, .46); N.rod((0, -.1, 0), (0, .82, -.03), .13, "HFrame", 16)
    N.shell([(-.3, 0, .0, .15, .14, 3), (-.16, 0, .0, .22, .21, 3.2)], "HArmor2", axis="y", cols=(0, 10), cap=(0,))
    N.shell([(.12, 0, -.01, .22, .22, 3.4), (.28, 0, -.01, .285, .285, 3.8), (.54, 0, -.02, .295, .29, 3.8), (.72, 0, -.03, .22, .22, 3.4)], "HArmor", axis="y", rows=(1, 2), cols=(2, 8, 12, 18), open=((1, 2, 13, 17),), alt={(0, 1): "HArmor2", (2, 3): "HAccent"})
    O = T(.292, .42, -.01) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(-.26, .13), (.2, .15), (.27, .02), (.18, -.15), (-.22, -.14), (-.29, 0)], .05, "HArmor", O, .015); N.slab([(-.2, .03), (.18, .03), (.18, -.01), (-.2, -.01)], .012, "HAccent", O @ T(0, 0, .05), .003); N.bolts([(-.2, .09), (.16, .1), (.13, -.1), (-.18, -.1)], O @ T(0, 0, .05), .014)
    N.vent(T(0, .42, .275), .2, .24, 5, fr="HArmor2"); N.piston((-.24, .02, -.12), (-.2, .66, -.16), .032); N.hose([(.1, .0, -.2), (.12, .3, -.32), (.06, .66, -.24)], .026)
    N.lathe([(0, .7), (.17, .7), (.18, .73), (.18, .78), (.13, .8), (0, .8)], "HSteel", T(0, 0, -.06, -90) @ T(0, 0, 0), 24)
    N.box((0, .9, -.08), (.27, .2, .22), "HFrame", bev=.03); N.box((0, .89, .045), (.24, .18, .04), "HArmor2", bev=.012)
    for i in range(4): N.box((-.1 + i * .067, 1.02, -.06), (.055, .1, .1), "HFrame", bev=.014); N.box((-.1 + i * .067, 1.0, -.16), (.052, .12, .08), "HFrame", (24, 0, 0), .014)

for q, s in (("L", -1), ("R", 1)):   # wings hang off the pack; build_mech has them as M_WingL/R with this rotation
    nm = "M_Wing" + q; REST[nm] = (s * .55, -.72, 4.43); N = Node(nm, s); EMP[nm].rotation_euler = (R(-18), 0, s * R(-28))
    P = T(.16, -.1, 0) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N.slab([(0, -.2), (.1, .24), (.95, .3), (1.06, .16), (.98, -.36), (.8, -.46), (.3, -.32)], .06, "HArmor", P, .018); N.slab([(.12, -.1), (.2, .15), (.78, .19), (.8, -.2), (.34, -.19)], .03, "HArmor", P @ T(0, 0, .06), .01)
    N.slab([(.1, .25), (.95, .31), (.93, .36), (.12, .3)], .08, "HAccent", P @ T(0, 0, -.01), .01); N.slab([(.86, .24), (.98, .2), (.92, -.36), (.82, -.38)], .09, "HArmor2", P @ T(0, 0, -.015), .012)
    N.slab([(.03, -.16), (.12, .2), (.92, .25), (1.0, .14), (.93, -.32), (.32, -.27)], .03, "HFrame", P @ T(0, 0, -.03), .008); N.vent(P @ T(.5, -.0, .09), .34, .16, 5, fr="HArmor2"); N.bolts([(.16, .12), (.22, -.1), (.74, -.15), (.74, .14)], P @ T(0, 0, .09), .015)
    N.lathe([(0, -.1), (.1, -.1), (.12, -.04), (.12, .04), (.1, .1), (0, .1)], "HFrame", T(.1, -.1, 0) @ T(0, 0, 0, 90), 20); bell(N, T(1.03, -.12, -.36), .07, .13, petals=0); N.text("IV", .11, P @ T(.5, -.255, .064))

# ================================================================= heat sword (length +Y, edge -Z, flat +-X) and missile pod
N = Node("Kit_G_Sword", 1, (20, 0, 0)); L1 = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
N.slab([(.3, -.3), (4.72, -.26), (5.62, .08), (4.5, .27), (.3, .3)], .1, "HFrame", L1 @ T(0, 0, -.05), .02)
N.slab([(.62, -.4), (4.74, -.35), (5.9, .1), (5.6, .1), (4.7, -.25), (.62, -.29)], .056, "HSteel", L1 @ T(0, 0, -.028), .018)      # ground edge
N.slab([(.66, -.44), (4.76, -.385), (5.98, .115), (5.88, .11), (4.73, -.345), (.66, -.395)], .03, "HBlade", L1 @ T(0, 0, -.015), 0)
for s in (1, -1):
    N.s = s; x0 = .62
    for i, w in enumerate((.98, .98, .98, .9)):   # segmented flats with the hot channel showing between them
        a, b = x0 + .02, x0 + w - .03; k = .17 - i * .012; o = [(a, -.05), (a + .12, -k), (b + .1, -k), (b, .0), (b + .04, .1 + .1 - i * .01), (a + .08, .2 - i * .01)]
        N.slab(o, .042, "HArmor2" if i % 2 else "HFrame", L1 @ T(0, 0, .046), .012); N.slab([(a + .2, -.09), (b - .1, -.09), (b - .14, -.03), (a + .17, -.03)], .012, "HBlack", L1 @ T(0, 0, .084), .003)
        for j in range(6): N.slab([(a + .22 + j * .09, -.085), (a + .26 + j * .09, -.085), (a + .24 + j * .09, -.035), (a + .2 + j * .09, -.035)], .016, "HSteel", L1 @ T(0, 0, .086), 0)
        N.bolts([(a + .11, .13 - i * .01), (b - .06, .13 - i * .01), (b - .02, -.12 + i * .01)], L1 @ T(0, 0, .088), .017); N.slab([(b - .015, -.16), (b + .035, -.16), (b + .0, .18), (b - .05, .18)], .012, "HBlade", L1 @ T(0, 0, .046), 0); x0 += w
    N.slab([(.64, -.235), (4.66, -.205), (5.3, .045), (5.2, .045), (4.63, -.182), (.64, -.21)], .016, "HBlade", L1 @ T(0, 0, .046), 0)
    N.slab([(4.58, -.13), (5.12, .06), (4.62, .16)], .036, "HArmor2", L1 @ T(0, 0, .046), .01); N.text("KT-07", .11, L1 @ T(1.24, .085, .089)); N.text("HEAT EDGE", .06, L1 @ T(3.16, .08, .089)); N.slab([(2.2, .12), (2.9, .115), (2.88, .085), (2.18, .09)], .006, "HHaz", L1 @ T(0, 0, .088), 0)
    # guard
    N.slab([(-.02, -.5), (.34, -.46), (.56, -.3), (.6, .28), (.42, .46), (-.02, .56), (-.1, .3), (-.1, -.3)], .1, "HArmor", L1 @ T(0, 0, .06), .024); N.slab([(.06, -.3), (.36, -.27), (.44, -.05), (.4, .24), (.08, .3)], .05, "HArmor2", L1 @ T(0, 0, .16), .014)
    N.vent(L1 @ T(.22, .1, .212), .2, .2, 4, fr="HFrame"); N.slab([(.1, -.2), (.34, -.18), (.35, -.13), (.1, -.15)], .012, "HAccent", L1 @ T(0, 0, .21), .003); N.bolts([(.02, .42), (.36, .36), (.02, -.4), (.36, -.36)], L1 @ T(0, 0, .16), .024)
N.s = 1; N.slab([(-.12, -.42), (.5, -.36), (.56, .34), (-.12, .46)], .14, "HFrame", L1 @ T(0, 0, -.07), .02)
for i in range(26): N.box((0, 1.0 + i * .13, .325 - i * .0012), (.12, .05, .09), "HSteel", (18, 0, 0), .008)      # heat-sink spine
N.box((0, 2.6, .28), (.07, 3.5, .06), "HFrame", bev=.01); N.lathe([(.12, -.3), (.2, -.28), (.22, -.12), (.2, -.08), (.12, -.08)], "HSteel", T(0, 0, 0, -90), 28); N.lathe([(0, -.34), (.13, -.34), (.13, -.05), (0, -.05)], "HFrame", T(0, 0, 0, -90), 24)
for k in (-1, 1): N.hose([(k * .1, -.2, .2), (k * .18, .1, .48), (k * .06, .62, .34)], .028)
bell(N, T(0, .62, .42, -68), .09, .2, petals=0); N.box((0, .74, .38), (.16, .34, .12), "HArmor2", bev=.02)

N = Node("Kit_G_Pod", 1, (30, 0, 0)); N.box((0, .08, .36), (.64, .96, .5), "HFrame", bev=.02); N.box((0, -.2, .06), (.28, .34, .16), "HFrame", bev=.02)
N.shell([(-.5, 0, .36, .3, .23, 4), (-.34, 0, .36, .38, .3, 4.6), (.3, 0, .36, .39, .31, 4.6), (.62, 0, .36, .38, .3, 4.6)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HArmor2", (2, 0): "HAccent"}, cap=(0,), capm="HArmor2")
N.box((0, .6, .36), (.66, .05, .5), "HBlack", bev=.01)
for i in range(3):
    for j in range(2):
        Q = T(-.21 + i * .21, .62, .245 + j * .23, -90); N.lathe([(.072, -.03), (.094, -.03), (.094, .03), (.085, .04), (.072, .03)], "HSteel", Q, 20); N.lathe([(0, -.04), (.062, -.04), (.056, .0), (.03, .035), (0, .045)], "HAccent" if (i + j) % 2 else "HHaz", Q, 16)
for k in (-1, 1): N.vent(T(k * .392, .08, .36) @ Matrix(((0, 0, k, 0), (k, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), .34, .18, 4, fr="HArmor2")
N.slab([(-.2, -.24), (.2, -.24), (.24, .1), (.16, .3), (-.16, .3), (-.24, .1)], .035, "HArmor2", T(0, .08, .665), .011); N.slab([(-.14, -.02), (.14, -.02), (.14, .02), (-.14, .02)], .008, "HHaz", T(0, .1, .7), 0)
N.text("MS-6", .1, T(0, -.02, .7022)); N.text("MS-6", .1, T(0, .24, .7022) @ Matrix.Rotation(math.pi, 4, "Z"))   # one reads from behind, one from the front
for k in (-1, 1):   # bolts sit on the curved top plates: find the skin under each one
    for y in (-.2, .16):
        h = [r for m in ("HArmor", "HArmor2", "HAccent") for r in [BVHTree.FromBMesh(ACC[("Kit_G_Pod", m)]).ray_cast(Vector((k * .275, y, 2)), Vector((0, 0, -1)))] if r[0]]
        p = max(h, key=lambda r: r[0].z); n = p[1] if p[1].z > 0 else -p[1]
        N.lathe([(0, -.012), (.02, -.012), (.02, .008), (.012, .013), (0, .013)], "HSteel", Matrix.Translation(p[0]) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4(), 6)

# ================================================================= left-arm and shoulder weapons for the canyon
# Same frame as the standard kits they replace: origin at the mount, barrel along +Y, bore end at the old muzzle point (the
# game fires from the standard kit's Muzzle_ node). The fist fills y -.05 .. .25, z -.12 .. .14 of the arm weapons.
def AY(y, z=0, x=0): return T(x, y, z, -90)
def prof(N, pts, w, m, bev=.014): N.slab(pts, w, m, L1 @ T(0, 0, -w / 2), bev)
def both(N, fn):
    for s in (1, -1): N.s = s; fn()
    N.s = 1
def side(N, pts, x, th, m, bev=.01): both(N, lambda: N.slab(pts, th, m, L1 @ T(0, 0, x), bev))
def sbolts(N, pts, x, r=.016): both(N, lambda: N.bolts(pts, L1 @ T(0, 0, x), r))
def stext(N, s, size, y, z, x): both(N, lambda: N.text(s, size, L1 @ T(y, z, x + .002)))
def tube(N, y0, y1, r, z=0, x=0, m="HSteel", bore=.62, n=24):
    L = y1 - y0; c = min(.014, r * .15); N.lathe([(r * bore, 0), (r, 0), (r, L - c), (r - c, L), (r * bore, L)], m, AY(y0, z, x), n); N.lathe([(0, L * .6), (r * bore * 1.02, L * .6), (r * bore * 1.02, L * .6 + .01), (0, L * .6 + .01)], "HBlack", AY(y0, z, x), n)
def ring(N, y, r, w, z=0, x=0, m="HSteel", n=24, inn=.7): N.lathe([(r * inn, -w / 2), (r - .008, -w / 2), (r, -w / 2 + .008), (r, w / 2 - .008), (r - .008, w / 2), (r * inn, w / 2)], m, AY(y, z, x), n)
def torus(N, y, R0, r, z, m, n=32, k=8): N.lathe([(R0 + r * math.cos(2 * PI * i / k), r * math.sin(2 * PI * i / k)) for i in range(k)], m, AY(y, z), n, ang=70)
def toprail(N, y0, y1, z, w=.09):
    N.box((0, (y0 + y1) / 2, z), (w * .7, y1 - y0, .03), "HFrame", bev=.005); n = int((y1 - y0) / .05)
    for i in range(n): N.box((0, y0 + (i + .5) * (y1 - y0) / n, z + .022), (w, .028, .022), "HSteel", bev=.004)
def optic(N, y, z, m="HVisor", s=1.0):
    prof(N, [(y - .2 * s, z), (y - .2 * s, z + .1 * s), (y - .12 * s, z + .15 * s), (y + .12 * s, z + .15 * s), (y + .2 * s, z + .1 * s), (y + .16 * s, z)], .13 * s, "HArmor2", .012)
    N.lathe([(.035 * s, 0), (.06 * s, 0), (.066 * s, .07 * s), (.05 * s, .07 * s), (.05 * s, .03 * s), (.035 * s, .03 * s)], "HFrame", AY(y + .18 * s, z + .085 * s), 18); N.lathe([(0, .02 * s), (.05 * s, .02 * s), (.03 * s, .045 * s), (0, .05 * s)], m, AY(y + .18 * s, z + .085 * s), 18)
    N.box((0, y - .2 * s, z + .085 * s), (.08 * s, .02, .05 * s), m, bev=.004); N.box((.08 * s, y, z + .09 * s), (.05 * s, .06 * s, .05 * s), "HSteel", bev=.01)
def gun(name, i): return Node("Kit_G_" + name, 1, (40 + 8 * i, 0, 0))

# ---- AR-77 rifle, muzzle y 1.95 z .04
N = gun("Rifle", 0)
prof(N, [(-.34, .16), (-.38, .3), (-.24, .385), (.5, .385), (.64, .32), (1.0, .25), (1.02, -.1), (.52, -.17), (.32, -.17), (.27, .16)], .24, "HFrame", .02)
side(N, [(-.3, .18), (-.32, .29), (-.2, .355), (.46, .355), (.56, .3), (.54, .15), (.36, .12), (.3, .18)], .12, .045, "HArmor", .014); side(N, [(.6, .28), (.95, .22), (.97, -.06), (.56, -.13), (.38, -.13), (.36, .08), (.56, .11)], .12, .04, "HArmor2", .012)
side(N, [(-.18, .2), (.22, .2), (.26, .235), (-.18, .235)], .165, .01, "HAccent", .003); side(N, [(.66, .2), (.9, .165), (.9, .13), (.66, .16)], .16, .01, "HHaz", 0); both(N, lambda: N.vent(L1 @ T(.7, .015, .155), .26, .14, 5, fr="HFrame"))
sbolts(N, [(-.25, .27), (.48, .3), (.44, .18)], .165); sbolts(N, [(.42, -.08), (.92, -.03), (.92, .19)], .16, .013); stext(N, "AR-77", .085, .06, .295, .165)
prof(N, [(.0, .16), (.19, .16), (.15, -.36), (-.05, -.33)], .11, "HBlack", .02); N.box((0, .05, -.37), (.14, .24, .05), "HArmor2", (8, 0, 0), .012); N.hose([(0, .3, -.17), (0, .33, -.27), (0, .22, -.29), (0, .15, -.25)], .016, "HFrame", False)
prof(N, [(.44, -.12), (.74, -.12), (.68, -.42), (.6, -.72), (.31, -.66), (.38, -.4)], .17, "HArmor", .02); N.box((0, .455, -.71), (.2, .34, .06), "HAccent", (-12, 0, 0), .014)
for i in range(4): side(N, [(.43 - i * .025, -.26 - i * .1), (.68 - i * .03, -.27 - i * .105), (.67 - i * .03, -.31 - i * .105), (.42 - i * .025, -.3 - i * .1)], .085, .016, "HFrame", .004)
N.lathe([(.07, 0), (.135, 0), (.15, .03), (.15, .5), (.125, .54), (.07, .54)], "HFrame", AY(.98, .04) @ T(0, 0, 0, 0, 0, 22.5), 8, .012)
for i in range(4):
    for a in range(4): N.box_m(AY(1.08 + i * .105, .04) @ T(0, 0, 0, 0, 0, 45 * a * 2) @ T(.137, 0, 0), (0, 0, 0), (.02, .06, .066), "HBlack", 0)
N.slab([(-.1, 0), (.1, 0), (.08, .42), (-.08, .42)], .05, "HArmor", T(0, 1.02, .17), .014); N.box((0, 1.24, -.13), (.13, .42, .07), "HArmor2", bev=.018); N.rod((0, .98, -.12), (0, 1.62, -.07), .026, "HSteel", 12)
tube(N, 1.45, 1.76, .068, .04); ring(N, 1.56, .088, .035, .04, 0, "HFrame"); tube(N, 1.72, 1.95, .105, .04, 0, "HFrame", .5)
for i in range(3): N.box((0, 1.775 + i * .055, .04), (.226, .024, .07), "HBlack", bev=0); N.box((0, 1.775 + i * .055, .118), (.08, .024, .05), "HBlack", bev=0)
ring(N, 1.93, .112, .025, .04, 0, "HHeat", inn=.55); toprail(N, -.18, .56, .4); optic(N, .22, .43); N.box((0, 1.48, .16), (.03, .03, .12), "HSteel", bev=.006); N.box((0, 1.48, .215), (.012, .012, .02), "HVisor", bev=0)

# ---- GX-6 gatling, muzzle y 1.9; the barrel cluster is its own kit, built along +Z so the page can spin it about its axis
N = gun("Gatling", 1)
N.shell([(-.12, 0, 0, .29, .29, 3), (.04, 0, 0, .37, .37, 3.2), (.46, 0, 0, .385, .385, 3.2), (.68, 0, 0, .33, .33, 2.6)], "HArmor", axis="y", rows=(1, 2), cols=(2, 8, 12, 18), alt={(0, 1): "HArmor2", (2, 0): "HAccent", (2, 2): "HArmor2"}, open=((1, 2, 4, 6),))
N.lathe([(.12, 0), (.3, 0), (.32, .02), (.32, .08), (.26, .1), (.12, .1)], "HSteel", AY(.66), 32); N.lathe([(0, 0), (.22, 0), (.22, .04), (0, .04)], "HBlack", AY(.7), 24)
for i in range(12): a = i * PI / 6; N.lathe([(0, 0), (.018, 0), (.018, .014), (0, .014)], "HSteel", AY(.74, math.sin(a) * .285, math.cos(a) * .285), 6)
N.vent(T(0, .25, .37), .22, .3, 6, fr="HArmor2"); N.lathe([(0, 0), (.12, 0), (.13, .03), (.13, .34), (.1, .38), (0, .38)], "HFrame", AY(.24, .5), 20)
for i in range(6): ring(N, .3 + i * .045, .142, .018, .5, 0, "HSteel", 20, .85)
N.box((0, .42, .4), (.1, .26, .1), "HFrame", bev=.015); N.hose([(.1, .26, .5), (.24, .1, .46), (.3, .0, .3), (.27, -.06, .12)], .024)
prof(N, [(-.12, -.4), (.52, -.4), (.6, -.5), (.56, -.86), (-.06, -.86), (-.16, -.76)], .42, "HArmor2", .03); prof(N, [(-.06, -.36), (.4, -.36), (.4, -.44), (-.06, -.44)], .3, "HFrame")
side(N, [(-.06, -.48), (.46, -.48), (.5, -.55), (.47, -.78), (-.02, -.78), (-.08, -.7)], .21, .03, "HArmor", .012); side(N, [(.0, -.72), (.42, -.72), (.42, -.755), (.0, -.755)], .24, .008, "HHaz", 0); stext(N, "GX-6", .1, .18, -.6, .24); sbolts(N, [(-.02, -.53), (.42, -.53)], .24)
for i in range(9):   # belt from the drum box up into the breech
    a = R(-62 + i * 20); N.box((.3 + math.cos(a) * .17, .3, -.32 + math.sin(a) * .24), (.05, .2, .05), "HFrame", (0, -math.degrees(a), 0), .008); N.lathe([(0, 0), (.02, 0), (.02, .15), (.008, .2), (0, .2)], "HHaz", AY(.21, -.32 + math.sin(a) * .24, .3 + math.cos(a) * .17) @ T(.0, 0, 0), 8)
N.piston((-.3, .1, -.3), (-.2, .62, -.28), .03); both(N, lambda: N.slab([(.1, -.09), (.42, -.09), (.45, .09), (.07, .09)], .03, "HArmor2", L1 @ T(0, 0, .375), .01)); sbolts(N, [(.12, -.05), (.39, -.05), (.12, .05), (.39, .05)], .405, .014)
N = Node("Kit_G_Barrels", 1, (52, 0, 0))
N.lathe([(0, -.05), (.07, -.05), (.07, 1.02), (.045, 1.1), (0, 1.1)], "HFrame", T(), 16)
for i in range(6):
    a = i * PI / 3; M = T(math.cos(a) * .185, math.sin(a) * .185, 0); N.lathe([(.03, 0), (.056, 0), (.056, .32), (.048, .34), (.048, 1.0), (.064, 1.02), (.064, 1.13), (.056, 1.15), (.03, 1.15)], "HSteel", M, 14); N.lathe([(0, .9), (.031, .9), (.031, .91), (0, .91)], "HBlack", M, 10); N.lathe([(.05, 1.03), (.067, 1.03), (.067, 1.1), (.05, 1.1)], "HHeat", M, 14)
for z, r, m in ((.06, .27, "HFrame"), (.36, .262, "HArmor2"), (.68, .262, "HFrame"), (.97, .27, "HAccent")): N.lathe([(.06, z - .035), (r - .012, z - .035), (r, z - .02), (r, z + .02), (r - .012, z + .035), (.06, z + .035)], m, T(), 6 if m == "HFrame" else 24)

# ---- SG-12 scattergun, muzzle y 1.55
N = gun("Shotgun", 2)
prof(N, [(-.34, .17), (-.36, .34), (-.26, .43), (.6, .43), (.76, .36), (.76, -.26), (.36, -.28), (.28, .17)], .34, "HFrame", .025); side(N, [(-.29, .19), (-.3, .33), (-.22, .395), (.4, .395), (.46, .34), (.46, .2), (.3, .19)], .17, .05, "HArmor", .016)
side(N, [(.5, .38), (.72, .33), (.72, -.22), (.4, -.24), (.35, .12), (.5, .18)], .17, .04, "HArmor2", .012); side(N, [(.54, -.15), (.69, -.15), (.69, -.18), (.54, -.18)], .21, .01, "HHaz", 0); sbolts(N, [(-.24, .3), (.4, .34), (.4, .24)], .22, .018); sbolts(N, [(.67, .28), (.45, -.18)], .21); stext(N, "SG-12", .095, .06, .3, .22)
prof(N, [(.0, .17), (.2, .17), (.15, -.38), (-.06, -.35)], .13, "HBlack", .02); N.box((0, .045, -.39), (.16, .26, .05), "HAccent", (8, 0, 0), .012)
for z in (.13, -.12):
    tube(N, .74, 1.55, .118, z, 0, "HSteel", .72); ring(N, 1.5, .142, .09, z, 0, "HHeat", inn=.84); ring(N, .82, .14, .06, z, 0, "HFrame")
for i in range(7): N.box((0, .8 + i * .1, .262), (.05, .05, .05), "HFrame", bev=.006)
N.box((0, 1.14, .295), (.07, .82, .025), "HFrame", bev=.006); N.box((0, 1.5, .33), (.02, .05, .05), "HVisor", bev=.003); N.box((0, 1.42, 0), (.1, .06, .1), "HFrame", bev=.01)
N.shell([(.9, 0, 0, .17, .29, 4), (.96, 0, 0, .21, .315, 4.4), (1.26, 0, 0, .21, .315, 4.4), (1.33, 0, 0, .165, .28, 4)], "HArmor", axis="y", cols=(3, 7, 13, 17), alt={(0, 1): "HArmor2", (0, 3): "HAccent"}, liner=None)
for i in range(5): side(N, [(.98 + i * .058, -.17), (1.01 + i * .058, -.17), (1.01 + i * .058, .17), (.98 + i * .058, .17)], .207, .014, "HFrame", .004)
both(N, lambda: N.box((.235, .16, .07), (.03, .5, .05), "HFrame", bev=.008) if N.s < 0 else None)
N.s = -1
for i in range(5): M = T(.265, -.02 + i * .095, -.02); N.lathe([(0, 0), (.036, 0), (.036, .2), (.026, .215), (0, .215)], "HAccent", M, 14); N.lathe([(0, -.03), (.04, -.03), (.04, .05), (0, .05)], "HHaz", M, 14)
N.s = 1; toprail(N, -.2, .5, .445); optic(N, .1, .47, s=.85)

# ---- RG-9 railgun, muzzle y 1.95
N = gun("Rail", 3)
prof(N, [(-.36, .17), (-.4, .34), (-.28, .46), (.42, .46), (.66, .3), (.66, -.3), (.4, -.36), (.3, -.3), (.27, .17)], .36, "HFrame", .025); side(N, [(-.32, .19), (-.34, .33), (-.24, .42), (.38, .42), (.54, .31), (.5, .19)], .18, .05, "HArmor", .016); side(N, [(.36, .15), (.62, .15), (.62, -.26), (.42, -.31), (.34, -.25)], .18, .045, "HArmor2", .014)
stext(N, "RG-9", .1, .02, .31, .23); sbolts(N, [(-.27, .3), (.3, .37), (.42, .24)], .23, .018); side(N, [(-.2, .22), (.28, .22), (.3, .245), (-.2, .245)], .23, .008, "HAccent", 0); prof(N, [(.0, .17), (.2, .17), (.15, -.36), (-.06, -.33)], .13, "HBlack", .02)
side(N, [(.6, -.19), (.6, .19), (1.62, .17), (1.95, .06), (1.95, -.06), (1.62, -.17)], .085, .075, "HFrame", .014); side(N, [(.62, -.05), (.62, .05), (1.93, .035), (1.93, -.035)], .07, .018, "HRail", 0); side(N, [(.62, .17), (.62, .185), (1.6, .165), (1.6, .15)], .158, .006, "HRail", 0)
for i in range(3):
    a = .7 + i * .33; k = .15 - i * .012; side(N, [(a, -k), (a - .03, 0), (a, k), (a + .24, k - .006), (a + .29, 0), (a + .24, -k + .006)], .16, .045, "HArmor" if i != 1 else "HArmor2", .013); sbolts(N, [(a + .04, k - .04), (a + .04, -k + .04), (a + .22, 0)], .205, .014); both(N, lambda: N.vent(L1 @ T(a + .11, 0, .2), .1, .1, 3, fr="HFrame"))
for y in (.68, 1.01, 1.34, 1.66):
    for z in (1, -1): N.box((0, y, z * .2), (.36 if y < 1.6 else .3, .06, .07), "HSteel", bev=.012); N.box((0, y, z * .24), (.16, .09, .03), "HFrame", bev=.008)
for x in (-.1, .1): N.lathe([(0, 0), (.07, 0), (.085, .02), (.085, .5), (.07, .52), (0, .52)], "HArmor2", AY(-.22, .53, x), 20); [ring(N, -.12 + i * .16, .092, .03, .53, x, "HRail", 20, .85) for i in range(3)]; N.hose([(x, .3, .53), (x * 1.3, .5, .48), (x * 1.4, .64, .3), (x * 1.2, .72, .22)], .024)
N.box((0, .04, .47), (.3, .1, .1), "HFrame", bev=.012); prof(N, [(.7, -.22), (1.3, -.21), (1.24, -.29), (.78, -.32)], .12, "HArmor2", .014)

# ---- GL-4 grenade launcher, muzzle y 1.5 z .06
N = gun("Grenade", 4)
prof(N, [(-.34, .17), (-.36, .34), (-.24, .42), (.66, .42), (.8, .32), (.8, -.06), (.3, -.06), (.27, .17)], .34, "HFrame", .025); side(N, [(-.29, .19), (-.3, .33), (-.2, .385), (.62, .385), (.74, .3), (.74, .02), (.62, -.02), (.5, .14), (.34, .19)], .17, .05, "HArmor", .016)
stext(N, "GL-4", .1, .08, .29, .22); sbolts(N, [(-.24, .29), (.58, .33), (.68, .08)], .22, .018); side(N, [(.34, .24), (.62, .24), (.62, .275), (.34, .275)], .22, .01, "HHaz", 0); prof(N, [(.0, .17), (.18, .17), (.12, -.38), (-.08, -.35)], .13, "HBlack", .02)
N.lathe([(0, 0), (.12, 0), (.15, .02), (.15, .07), (0, .07)], "HSteel", AY(.24, -.28), 20); N.lathe([(0, 0), (.28, 0), (.31, .03), (.31, .16), (.29, .18), (.29, .3), (.31, .32), (.31, .45), (.28, .48), (0, .48)], "HArmor2", AY(.3, -.28), 36)
for i in range(6):
    a = i * PI / 3 + PI / 6; x, z = math.cos(a) * .19, -.28 + math.sin(a) * .19; N.lathe([(.07, 0), (.086, 0), (.086, .02), (.07, .02)], "HSteel", AY(.775, z, x), 18); N.lathe([(0, 0), (.066, 0), (.06, .02), (.03, .055), (0, .06)], "HAccent" if i % 2 else "HHaz", AY(.77, z, x), 16)
    b = i * PI / 3; N.box((math.cos(b) * .3, .54, -.28 + math.sin(b) * .3), (.03, .34, .07), "HFrame", (0, -math.degrees(b), 0), .008)
N.lathe([(0, .0), (.05, 0), (.05, .06), (0, .06)], "HSteel", AY(.77, -.28), 6)
tube(N, .78, 1.5, .175, .06, 0, "HSteel", .74, 32); ring(N, .86, .215, .12, .06, 0, "HFrame", 8, .8); ring(N, 1.44, .212, .11, .06, 0, "HHeat", 32, .8); [ring(N, 1.0 + i * .07, .196, .028, .06, 0, "HFrame", 32, .85) for i in range(5)]
N.slab([(-.09, 0), (.09, 0), (.07, .46), (-.07, .46)], .04, "HArmor", T(0, .84, .235), .012); toprail(N, -.18, .6, .435); N.box((0, .5, .52), (.12, .03, .13), "HFrame", bev=.008); N.box((0, .5, .525), (.06, .034, .07), "HVisor", bev=0); N.piston((0, .82, -.1), (0, 1.3, -.13), .026)

# ---- LC-3 arc coil, muzzle y 1.75
N = gun("Coil", 5)
prof(N, [(-.34, .17), (-.36, .32), (-.24, .4), (.42, .4), (.56, .28), (.56, -.26), (.36, -.3), (.27, .17)], .34, "HFrame", .025); side(N, [(-.29, .19), (-.3, .31), (-.2, .365), (.38, .365), (.5, .27), (.5, -.21), (.38, -.25), (.33, .19)], .17, .05, "HArmor", .016)
stext(N, "LC-3", .09, .04, .28, .22); sbolts(N, [(-.24, .28), (.36, .32), (.44, -.17)], .22, .018); both(N, lambda: N.vent(L1 @ T(.42, .04, .215), .11, .26, 6, fr="HArmor2")); prof(N, [(.0, .17), (.2, .17), (.15, -.36), (-.06, -.33)], .13, "HBlack", .02)
N.lathe([(0, 0), (.24, 0), (.27, .03), (.27, .09), (.2, .12), (0, .12)], "HArmor2", AY(.54), 32); N.lathe([(0, 0), (.085, 0), (.085, .88), (.06, .94), (0, .94)], "HGlow", AY(.62), 20)
for i in range(4): N.lathe([(.08, 0), (.15, .012), (.16, .035), (.15, .058), (.08, .07)], "HArmor", AY(.665 + i * .21), 24)
for y in (.8, 1.01, 1.22): torus(N, y, .235, .042, 0, "HHeat"); torus(N, y, .235, .012, .0, "HGlow", 24, 5); [torus(N, y + k, .235, .03, 0, "HHeat") for k in (-.045, .045)]
for i in range(4):
    a = PI / 4 + i * PI / 2; c, s = math.cos(a), math.sin(a); N.rod((c * .3, .6, s * .3), (c * .3, 1.36, s * .3), .024, "HFrame", 10); [N.box((c * .275, y, s * .275), (.05, .07, .09), "HArmor2", (0, -math.degrees(a), 0), .01) for y in (.8, 1.01, 1.22)]
N.lathe([(.1, 0), (.32, 0), (.34, .02), (.34, .06), (.3, .08), (.1, .08)], "HFrame", AY(1.34), 32)
side(N, [(1.36, .1), (1.36, -.1), (1.52, -.13), (1.75, -.02), (1.75, .02), (1.52, .13)], .15, .05, "HSteel", .012); side(N, [(1.4, .05), (1.4, -.05), (1.52, -.07), (1.66, 0), (1.52, .07)], .2, .02, "HArmor", .006); N.ball((0, 1.58, 0), .075, "HGlow")
for x in (-.09, .09): N.hose([(x, .1, .4), (x * 1.2, .34, .5), (x * 1.2, .56, .42), (x, .66, .25)], .03)
N.box((0, .1, .42), (.26, .2, .08), "HArmor2", bev=.014); N.box((0, .1, .465), (.14, .05, .014), "HVisor", bev=0)

# ---- shoulder weapons: PC-2 plasma cannon (muzzle y 2.05 z .32), LZ-1 beam laser (y .95 z .32), RP-12 rockets (y .7)
def foot(N): N.box((0, -.2, .06), (.28, .34, .16), "HFrame", bev=.02); N.box((0, -.2, .12), (.4, .5, .06), "HFrame", bev=.014)
N = gun("Cannon", 6); foot(N)
N.shell([(-.62, 0, .34, .26, .22, 4), (-.44, 0, .34, .34, .3, 4.4), (.2, 0, .34, .35, .31, 4.4), (.52, 0, .33, .25, .24, 3.4)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HArmor2", (2, 1): "HAccent"}, cap=(0,), capm="HArmor2")
both(N, lambda: N.vent(L1 @ T(-.12, .34, .345), .36, .2, 6, fr="HArmor2")); N.slab([(-.17, -.3), (.17, -.3), (.2, .1), (.12, .2), (-.12, .2), (-.2, .1)], .04, "HArmor2", T(0, -.1, .635), .012); N.text("PC-2", .1, T(0, -.24, .677)); N.text("PC-2", .1, T(0, .025, .677) @ Matrix.Rotation(math.pi, 4, "Z")); N.slab([(-.12, 0), (.12, 0), (.12, .03), (-.12, .03)], .008, "HHaz", T(0, -.08, .674), 0)
N.lathe([(0, 0), (.22, 0), (.24, .03), (.24, .1), (.18, .14), (0, .14)], "HSteel", AY(.5, .32), 32); N.lathe([(0, 0), (.115, 0), (.115, .95), (0, .95)], "HBlade", AY(.6, .32), 24)
for i in range(5): N.lathe([(.11, 0), (.19, .01), (.2, .03), (.2, .1), (.19, .12), (.11, .13)], "HFrame" if i % 2 else "HArmor2", AY(.64 + i * .19, .32), 28)
for i in range(4): a = PI / 4 + i * PI / 2; c, s = math.cos(a), math.sin(a); N.rod((c * .23, .56, .32 + s * .23), (c * .23, 1.66, .32 + s * .23), .028, "HSteel", 12)
N.lathe([(.13, 0), (.24, 0), (.27, .04), (.27, .3), (.24, .42), (.2, .42), (.17, .3), (.13, .1)], "HArmor", AY(1.62, .32), 32, .012); ring(N, 1.76, .282, .05, .32, 0, "HAccent", 32, .9); ring(N, 2.03, .25, .035, .32, 0, "HHeat", 32, .78); N.lathe([(0, 0), (.15, 0), (.15, .02), (0, .02)], "HBlade", AY(1.78, .32), 24)
for i in range(6): N.slab([(-.05, 0), (.05, 0), (.035, .2), (-.035, .2)], .025, "HFrame", AY(1.82, .32) @ T(0, 0, 0, 0, 0, 60 * i) @ T(0, .262, 0, 90), .006)
for x in (-.13, .13): N.hose([(x, .3, .6), (x * 1.3, .6, .66), (x * 1.3, .9, .6), (x, 1.05, .5)], .03)
N = gun("Laser", 7); foot(N)
N.shell([(-.6, 0, .33, .24, .2, 4), (-.42, 0, .34, .31, .27, 4.6), (.3, 0, .34, .32, .27, 4.6), (.66, 0, .32, .23, .21, 4)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HArmor2", (2, 1): "HArmor2"}, cap=(0, -1), capm="HFrame")
for i in range(9): N.box((0, -.4 + i * .075, .65), (.3, .025, .13), "HSteel", bev=.005)
N.box((0, -.1, .62), (.2, .74, .06), "HFrame", bev=.01); side(N, [(-.38, .43), (.26, .43), (.34, .36), (.3, .27), (-.38, .27)], .305, .04, "HArmor2", .012); side(N, [(-.32, .31), (.22, .31), (.22, .335), (-.32, .335)], .345, .01, "HLens", 0); stext(N, "LZ-1", .075, -.18, .385, .345); sbolts(N, [(-.34, .4), (.24, .4)], .345, .013)
for r0, y, m in ((.2, .66, "HFrame"), (.175, .74, "HSteel"), (.19, .82, "HArmor2")): N.lathe([(.11, 0), (r0, 0), (r0, .06), (r0 - .015, .08), (.11, .08)], m, AY(y, .32), 32)
N.lathe([(.12, 0), (.17, 0), (.18, .03), (.165, .05), (.12, .03)], "HSteel", AY(.9, .32), 32); N.lathe([(0, 0), (.125, 0), (.1, .035), (.05, .055), (0, .06)], "HLens", AY(.87, .32), 28)
for i in range(3): a = PI / 2 + i * 2 * PI / 3; N.box((math.cos(a) * .2, .79, .32 + math.sin(a) * .2), (.05, .3, .05), "HAccent", (0, -math.degrees(a), 0), .01)
both(N, lambda: N.hose([(.2, -.3, .14), (.3, .0, .1), (.28, .4, .14), (.18, .68, .22)], .026))
N = gun("Rockets", 8); foot(N); N.box((0, .04, .36), (.8, .96, .54), "HFrame", bev=.02)
N.shell([(-.55, 0, .36, .4, .27, 4), (-.38, 0, .36, .48, .345, 4.8), (.34, 0, .36, .49, .355, 4.8), (.62, 0, .36, .48, .345, 4.8)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HArmor2", (2, 1): "HAccent", (2, 3): "HArmor2"}, cap=(0,), capm="HArmor2"); N.box((0, .6, .36), (.85, .05, .58), "HBlack", bev=.01)
for i in range(4):
    for j in range(3): M = AY(.62, .175 + j * .185, -.3 + i * .2); N.lathe([(.062, -.03), (.084, -.03), (.084, .04), (.074, .05), (.062, .04)], "HSteel", M, 18); N.lathe([(0, -.04), (.052, -.04), (.048, .0), (.02, .06), (0, .07)], "HAccent" if (i + j) % 2 else "HHaz", M, 14)
both(N, lambda: N.vent(L1 @ T(-.05, .36, .485), .36, .22, 5, fr="HArmor2")); N.slab([(-.24, -.24), (.24, -.24), (.28, .1), (.2, .24), (-.2, .24), (-.28, .1)], .04, "HArmor2", T(0, -.02, .705), .012); N.text("RP-12", .1, T(0, -.12, .747)); N.text("RP-12", .1, T(0, .15, .747) @ Matrix.Rotation(math.pi, 4, "Z")); N.slab([(-.2, 0), (.2, 0), (.2, .04), (-.2, .04)], .008, "HHaz", T(0, -.005, .744), 0)
for x in (-.4, .4): N.piston((x, -.45, .05), (x, .3, .02), .028)

# ================================================================= second batch: flak, flame, cryo, melter, concussion; drone bay, EMP, mortar, aegis
def recv(N, w, tail=.0, nose=.7, top=.42, low=-.1):   # shared grip and receiver spine; the fist closes on the grip
    prof(N, [(-.34 - tail, .17), (-.37 - tail, .32), (-.25 - tail, top), (nose - .1, top), (nose, top - .1), (nose, low + .06), (nose - .08, low), (.33, low), (.27, .17)], w, "HFrame", .025); prof(N, [(.0, .17), (.19, .17), (.14, -.37), (-.07, -.34)], .13, "HBlack", .02); N.box((0, .035, -.375), (.16, .26, .05), "HArmor2", (8, 0, 0), .012)
def cell(N, M, r, L, m="HGlow", cap="HSteel", n=24):   # glowing canister between metal caps, along local z
    N.lathe([(0, .04), (r * .86, .04), (r * .86, L - .04), (0, L - .04)], m, M, n)
    for z in (0, L - .09): N.lathe([(0, z), (r - .015, z), (r, z + .015), (r, z + .075), (r - .015, z + .09), (0, z + .09)], cap, M, n)
    for i in range(4): N.box_m(M @ T(0, 0, 0, 0, 0, 45 + 90 * i) @ T(r * .93, 0, L / 2), (0, 0, 0), (.02, .05, L - .12), "HFrame", 0)

# ---- FL-8 flak cannon, muzzle y 1.32 z .05
N = gun("Flak", 9); recv(N, .34, 0, .66, .44, -.2)
side(N, [(-.29, .19), (-.3, .32), (-.21, .405), (.3, .405), (.38, .34), (.38, .19)], .17, .05, "HArmor", .016); side(N, [(.42, .39), (.56, .39), (.63, .32), (.63, -.13), (.57, -.17), (.36, -.17), (.36, .13), (.42, .17)], .17, .045, "HArmor2", .014); stext(N, "FL-8", .095, .04, .3, .22); sbolts(N, [(-.24, .3), (.32, .35), (.32, .24)], .22, .018); sbolts(N, [(.58, .3), (.41, -.12), (.58, -.12)], .215); side(N, [(-.18, .215), (.26, .215), (.28, .24), (-.18, .24)], .22, .008, "HAccent", 0)
for x in (-.13, .13):
    tube(N, .62, 1.32, .078, .05, x, "HSteel", .7); N.lathe([(.085, 0), (.125, 0), (.13, .02), (.13, .42), (.12, .44), (.085, .44)], "HFrame", AY(.66, .05, x), 24)
    for i in range(4):
        for a in range(8): N.box_m(AY(.73 + i * .095, .05, x) @ T(0, 0, 0, 0, 0, 45 * a + 22.5 * (i % 2)) @ T(.128, 0, 0), (0, 0, 0), (.012, .04, .055), "HBlack", 0)
    ring(N, 1.24, .118, .12, .05, x, "HHeat", 24, .7); ring(N, 1.16, .125, .025, .05, x, "HHaz", 24, .7); N.piston((x, .55, .24), (x, .98, .2), .03)
N.box((0, .98, .05), (.12, .12, .16), "HSteel", bev=.014); N.slab([(-.2, 0), (.2, 0), (.15, .4), (-.15, .4)], .04, "HArmor", T(0, .64, .2), .014); N.box((0, .82, -.12), (.3, .34, .06), "HArmor2", bev=.016)
M = T(-.2, .42, .02, 0, -90); N.lathe([(0, 0), (.2, 0), (.2, .05), (.29, .06), (.31, .08), (.31, .24), (.29, .26), (.12, .26), (.1, .29), (0, .29)], "HArmor", M, 36, .008); N.lathe([(.2, .255), (.265, .255), (.265, .275), (.2, .275)], "HAccent", M, 36); N.lathe([(0, .28), (.07, .28), (.06, .32), (0, .32)], "HSteel", M, 6)
for i in range(8): N.box_m(M @ T(0, 0, 0, 0, 0, 45 * i) @ T(.31, 0, .16), (0, 0, 0), (.025, .06, .16), "HFrame"); N.box_m(M @ T(0, 0, 0, 0, 0, 45 * i + 22) @ T(.16, 0, .262), (0, 0, 0), (.07, .026, .016), "HBlack", 0)
toprail(N, -.18, .52, .455); optic(N, .2, .485, s=.9); N.hose([(.17, .1, .4), (.27, .34, .36), (.27, .56, .2), (.2, .7, .12)], .024)

# ---- FT-2 flamethrower, muzzle y 1.46 z .04
N = gun("Flamer", 10); recv(N, .34, 0, .62, .42, -.12)
side(N, [(-.29, .19), (-.3, .32), (-.2, .385), (.5, .385), (.58, .31), (.58, .02), (.4, .02), (.34, .19)], .17, .05, "HArmor", .016); stext(N, "FT-2", .1, .02, .28, .22); sbolts(N, [(-.24, .29), (.46, .34), (.52, .08)], .22, .018); side(N, [(.26, .24), (.5, .24), (.5, .275), (.26, .275)], .22, .01, "HHaz", 0)
for x in (-.155, .155):
    N.lathe([(0, 0), (.07, .01), (.125, .05), (.145, .11), (.145, .6), (.125, .66), (.07, .7), (0, .71)], "HAccent", AY(.3, -.3, x), 28, ang=50); [ring(N, y, .156, .035, -.3, x, "HSteel", 28, .88) for y in (.44, .64, .84)]
    N.lathe([(0, 0), (.04, 0), (.04, .07), (0, .07)], "HSteel", AY(1.0, -.3, x), 12); N.lathe([(.02, 0), (.055, 0), (.055, .02), (.02, .02)], "HHaz", AY(1.04, -.3, x), 8); N.hose([(x, 1.08, -.3), (x * 1.1, 1.2, -.24), (x * .8, 1.18, -.12), (x * .45, 1.06, -.04)], .022)
N.box((0, .62, -.16), (.3, .5, .06), "HFrame", bev=.012); N.box((0, .64, -.3), (.07, .56, .2), "HFrame", bev=.012);
tube(N, .6, 1.3, .1, .04, 0, "HSteel", .7)
N.lathe([(.11, 0), (.165, 0), (.175, .02), (.175, .5), (.16, .53), (.11, .53)], "HFrame", AY(.62, .04), 28)
for i in range(4):
    for a in range(6): N.box_m(AY(.71 + i * .115, .04) @ T(0, 0, 0, 0, 0, 60 * a + 30) @ T(.17, 0, 0), (0, 0, 0), (.022, .075, .06), "HBlack", 0)
N.slab([(-.1, 0), (.1, 0), (.08, .46), (-.08, .46)], .04, "HArmor", T(0, .64, .205), .012)
N.lathe([(.11, 0), (.14, 0), (.15, .04), (.2, .2), (.2, .24), (.185, .26), (.165, .26), (.12, .06)], "HHeat", AY(1.2, .04), 32, ang=40); ring(N, 1.2, .175, .05, .04, 0, "HArmor2"); N.lathe([(0, 0), (.1, 0), (.1, .015), (0, .015)], "HBlade", AY(1.3, .04), 20)
N.rod((0, 1.02, .24), (0, 1.36, .27), .022, "HSteel", 10); N.lathe([(.018, 0), (.04, 0), (.045, .07), (.018, .07)], "HFrame", AY(1.34, .27), 14); N.ball((0, 1.41, .27), .03, "HBlade"); toprail(N, -.18, .54, .43); optic(N, .12, .46, s=.8)

# ---- CR-3 cryo lance, muzzle y 1.58 z .04
N = gun("Cryo", 11); recv(N, .34, 0, .6, .42, -.16)
side(N, [(-.29, .19), (-.31, .31), (-.2, .385), (.36, .385), (.56, .27), (.56, .15), (.3, .19)], .17, .05, "HArmor", .016); stext(N, "CR-3", .1, .02, .285, .22); sbolts(N, [(-.25, .28), (.33, .33), (.5, .2)], .22, .018); side(N, [(-.16, .21), (.26, .21), (.28, .235), (-.16, .235)], .22, .008, "HAccent", 0)
for x in (-.26, .26):
    cell(N, AY(.34, -.12, x), .135, .66, "HIce"); N.hose([(x, 1.0, -.12), (x * 1.05, 1.12, -.06), (x * .7, 1.14, .0), (x * .4, 1.06, .04)], .024); N.box((x * .72, .6, -.06), (.08, .3, .14), "HFrame", bev=.014)
prof(N, [(.36, -.14), (.86, -.14), (.8, -.27), (.42, -.27)], .2, "HArmor2", .02); N.lathe([(0, 0), (.055, 0), (.055, .03), (0, .03)], "HIce", T(0, .1, .425), 18); N.lathe([(.05, 0), (.075, 0), (.075, .04), (.05, .04)], "HSteel", T(0, .1, .42), 18)
tube(N, .56, 1.34, .1, .04, 0, "HSteel", .6)
for i in range(7):
    k = .2 - i * .011; N.slab([(-k, -.07), (-.07, -k), (.07, -k), (k, -.07), (k, .07), (.07, k), (-.07, k), (-k, .07)], .028, "HArmor2" if i % 3 else "HFrame", AY(.64 + i * .085, .04), .006)
for a in range(4): N.rod((math.cos(PI / 4 + a * PI / 2) * .115, .6, .04 + math.sin(PI / 4 + a * PI / 2) * .115), (math.cos(PI / 4 + a * PI / 2) * .1, 1.3, .04 + math.sin(PI / 4 + a * PI / 2) * .1), .016, "HIce", 8)
N.lathe([(.05, 0), (.15, 0), (.165, .02), (.165, .08), (.13, .12), (.05, .12)], "HArmor", AY(1.22, .04), 32)
for a in range(4): N.slab([(0, -.03), (.2, -.022), (.27, 0), (.2, .022), (0, .03)], .026, "HSteel", T(0, 1.3, .04) @ T(0, 0, 0, 0, 45 + 90 * a) @ T(.115, 0, 0, 0, 90) @ T(0, 0, 0, 0, 0, 90), .006)
N.lathe([(0, 0), (.06, .04), (.075, .1), (.05, .2), (0, .3)], "HIce", AY(1.28, .04), 6, ang=10); toprail(N, .16, .56, .43, .08)

# ---- HL-5 melter, muzzle y 1.12 z .05
N = gun("Melter", 12); recv(N, .36, 0, .6, .4, -.2)
side(N, [(-.29, .19), (-.3, .32), (-.21, .37), (.26, .37), (.34, .3), (.34, .19)], .18, .05, "HArmor", .016); stext(N, "HL-5", .09, .02, .28, .23); sbolts(N, [(-.24, .28), (.28, .32)], .23, .018); side(N, [(.38, .34), (.56, .34), (.56, -.15), (.36, -.15)], .18, .05, "HArmor2", .014); both(N, lambda: N.vent(L1 @ T(.47, .09, .23), .13, .36, 8, fr="HFrame"))
for i in range(9): h = .16 - abs(i - 4) * .012; N.box((0, -.2 + i * .085, .39 + h / 2), (.34, .024, h), "HSteel", bev=.005)
N.rod((0, -.24, .47), (0, .54, .47), .03, "HHeat", 12)
N.lathe([(.12, 0), (.26, 0), (.28, .02), (.28, .1), (.24, .14), (.12, .14)], "HFrame", AY(.56, .05), 36); N.lathe([(0, 0), (.19, 0), (.19, .3), (0, .3)], "HBlade", AY(.68, .05), 28)
for i in range(3): N.lathe([(.185, 0), (.245, .008), (.25, .02), (.25, .05), (.245, .062), (.185, .07)], "HArmor2", AY(.72 + i * .095, .05), 32)
for a in range(6): c, s = math.cos(a * PI / 3), math.sin(a * PI / 3); N.box((c * .262, .85, .05 + s * .262), (.05, .36, .07), "HFrame", (0, -math.degrees(a * PI / 3), 0), .012)
N.lathe([(.19, 0), (.285, 0), (.3, .02), (.3, .1), (.27, .15), (.215, .15), (.2, .08)], "HArmor", AY(.97, .05), 36, .01); N.lathe([(.205, .13), (.232, .13), (.232, .155), (.205, .155)], "HHeat", AY(.97, .05), 36); N.lathe([(0, 0), (.2, 0), (.17, .035), (.09, .06), (0, .068)], "HBlade", AY(1.02, .05), 32, ang=60)
for a in range(3): t = PI / 2 + a * 2 * PI / 3; N.box((math.cos(t) * .302, 1.02, .05 + math.sin(t) * .302), (.05, .13, .09), "HAccent", (0, 90 - math.degrees(t) - 90, 0), .01)
for x in (-.2, .2): N.hose([(x, .1, .36), (x * 1.5, .34, .4), (x * 1.5, .54, .34), (x * 1.1, .66, .24)], .03)
prof(N, [(.38, -.19), (.74, -.17), (.68, -.34), (.44, -.34)], .22, "HArmor2", .02); N.box((0, .56, -.35), (.14, .18, .03), "HHaz", bev=.006)

# ---- KN-3 concussion cannon, muzzle y 1.14 z 0 (RK-8 and RC-6 use this body unlettered)
N = gun("Concuss", 13); recv(N, .36, .04, .5, .42, -.22)
side(N, [(-.33, .19), (-.35, .32), (-.25, .385), (.3, .385), (.44, .28), (.44, -.17), (.36, -.17), (.34, .19)], .18, .05, "HArmor", .016); stext(N, "KN-3", .1, -.02, .285, .23); sbolts(N, [(-.29, .28), (.28, .33), (.39, -.1)], .23, .018); side(N, [(-.2, .21), (.24, .21), (.26, .235), (-.2, .235)], .23, .008, "HAccent", 0)
N.lathe([(0, 0), (.24, 0), (.26, .02), (.26, .09), (.22, .12), (0, .12)], "HArmor2", AY(.46), 36); N.lathe([(0, 0), (.17, 0), (.17, .36), (0, .36)], "HGlow", AY(.54), 28)
for i in range(3): N.lathe([(.16, 0), (.25, .012), (.262, .03), (.262, .06), (.25, .078), (.16, .09)], "HArmor" if i == 1 else "HFrame", AY(.6 + i * .1), 32)
N.lathe([(.12, 0), (.2, 0), (.24, .06), (.36, .24), (.385, .25), (.385, .3), (.365, .32), (.33, .32), (.29, .22), (.12, .06)], "HArmor", AY(.82), 40, .008, ang=40); N.lathe([(.366, .24), (.396, .24), (.396, .31), (.366, .31)], "HHeat", AY(.82), 40); N.lathe([(0, .1), (.17, .1), (.2, .13), (0, .13)], "HBlack", AY(.82), 32)
for r in (.09, .16): torus(N, .965, r, .014, 0, "HGlow", 32, 6)
N.ball((0, .97, 0), .05, "HSteel")
for a in range(3): t = PI / 2 + a * 2 * PI / 3; c, s = math.cos(t), math.sin(t); N.rod((c * .05, .97, s * .05), (c * .3, 1.07, s * .3), .014, "HSteel", 8)
for a in range(8): t = PI / 8 + a * PI / 4; c, s = math.cos(t), math.sin(t); N.rod((c * .245, .84, s * .245), (c * .36, 1.04, s * .36), .017, "HFrame", 8)
N.lathe([(0, 0), (.075, 0), (.09, .02), (.09, .62), (.075, .64), (0, .64)], "HArmor2", AY(-.2, .5), 24); [ring(N, -.1 + i * .16, .1, .04, .5, 0, "HGlow" if i % 2 else "HSteel", 24, .85) for i in range(4)]; N.box((0, .1, .42), (.14, .5, .06), "HFrame", bev=.012); N.hose([(0, .44, .5), (.06, .58, .46), (.08, .66, .36), (.05, .66, .26)], .03)
for x in (-.2, .2): N.piston((x, .3, -.2), (x, .8, -.17), .03)

# ---- DP-4 drone bay (drone docked at y .05 z .78) and the drone itself, front +Y
N = gun("Drones", 14); foot(N)
N.shell([(-.6, 0, .3, .32, .2, 4), (-.46, 0, .3, .42, .26, 4.6), (.4, 0, .3, .42, .26, 4.6), (.6, 0, .28, .34, .19, 4)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(2, 1): "HArmor2", (0, 1): "HArmor2", (2, 3): "HArmor2"}, cap=(0, -1), capm="HFrame")
N.box((0, .02, .575), (.6, .84, .05), "HFrame", bev=.012); N.lathe([(.1, 0), (.2, 0), (.2, .025), (.1, .025)], "HHaz", T(0, .05, .595), 32); N.lathe([(0, 0), (.07, 0), (.07, .05), (.05, .07), (0, .07)], "HSteel", T(0, .05, .595), 20)
both(N, lambda: (N.slab([(-.42, .5), (.42, .5), (.36, .7), (-.32, .7)], .05, "HArmor2", L1 @ T(0, 0, .335), .014), N.box((.36, .03, .705), (.075, .62, .03), "HAccent", bev=.008), N.vent(L1 @ T(-.14, .3, .415), .3, .17, 5, fr="HArmor2"), N.box((.16, -.2, .63), (.05, .1, .08), "HSteel", bev=.01), N.box((.16, .3, .63), (.05, .1, .08), "HSteel", bev=.01)))
stext(N, "DP-4", .1, .02, .565, .385); sbolts(N, [(-.38, .6), (.36, .58)], .385, .016)
for i in range(5): N.box((-.2 + i * .1, .6, .28), (.05, .05, .2), "HSteel", bev=.006)
for x in (-.24, .24): N.box((x, .425, .61), (.05, .05, .03), "HVisor", bev=.004)
N.piston((-.28, -.52, .1), (-.2, -.3, .02), .03); N.hose([(.2, -.56, .34), (.34, -.66, .28), (.3, -.62, .1), (.14, -.44, .06)], .028)
N = Node("Kit_G_Drone", 1, (40 + 8 * 18, 0, 0))
N.shell([(-.36, 0, 0, .1, .07, 3), (-.22, 0, .01, .19, .13, 3.4), (.14, 0, .01, .2, .13, 3.4), (.36, 0, -.01, .11, .075, 3)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HAccent", (2, 1): "HArmor2", (1, 3): "HArmor2"}, cap=(0, -1), capm="HFrame", th=.03)
N.lathe([(.05, 0), (.085, 0), (.09, .05), (.07, .06), (.05, .05)], "HFrame", AY(.35, -.01), 20); N.lathe([(0, .01), (.056, .01), (.04, .045), (0, .055)], "HVisor", AY(.35, -.01), 20)
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * .4, sy * .38; N.slab([(-.045, 0), (.045, 0), (.03, .3), (-.03, .3)], .045, "HFrame", T(sx * .14, sy * .16, 0, 0, 0, math.degrees(math.atan2(y - sy * .16, x - sx * .14)) - 90), .01)
        N.lathe([(.155, -.035), (.185, -.035), (.195, -.02), (.195, .03), (.18, .05), (.155, .05)], "HArmor2" if sy < 0 else "HArmor", T(x, y, .02), 28); N.lathe([(0, -.03), (.04, -.03), (.04, .04), (.025, .06), (0, .06)], "HSteel", T(x, y, .02), 14)
        for b in range(3): N.box_m(T(x, y, .03, 0, 0, 120 * b + 20) @ T(.09, 0, 0, 14), (0, 0, 0), (.125, .035, .008), "HBlack", 0); N.box_m(T(x, y, -.005, 0, 0, 120 * b + 60) @ T(.095, 0, 0), (0, 0, 0), (.12, .014, .014), "HFrame", 0)
N.box((0, .1, -.15), (.09, .24, .07), "HFrame", bev=.012); tube(N, .16, .52, .032, -.16, 0, "HSteel", .6, 14); ring(N, .47, .044, .06, -.16, 0, "HHeat", 14, .7); N.rod((.06, -.2, .12), (.09, -.3, .3), .008, "HBlack", 6)
for x in (-.05, .05): N.lathe([(.02, 0), (.045, 0), (.05, .05), (.02, .05)], "HHeat", AY(-.41, 0, x), 14); N.lathe([(0, .02), (.03, .02), (.03, .03), (0, .03)], "HGlow", AY(-.41, 0, x), 12)

# ---- EP-5 EMP emitter (z .86), CM-6 cluster mortar (muzzle y .72 z .55), AS-3 aegis projector (y .56 z .32)
N = gun("Emp", 15); foot(N)
N.shell([(-.56, 0, .28, .3, .19, 4), (-.42, 0, .29, .4, .25, 4.6), (.42, 0, .29, .4, .25, 4.6), (.58, 0, .27, .3, .18, 4)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(2, 1): "HArmor2", (0, 1): "HAccent", (2, 3): "HArmor2"}, cap=(0, -1), capm="HFrame"); stext(N, "EP-5", .075, .0, .4, .405)
for x in (-1, 1):
    for i in range(3):
        M = T(x * .36, -.27 + i * .27, .24, 0, 90 * x); N.lathe([(0, 0), (.1, 0), (.11, .015), (.11, .09), (.09, .11), (0, .11)], "HFrame", M, 24); N.lathe([(.055, .1), (.082, .1), (.082, .12), (.055, .12)], "HGlow", M, 24); N.lathe([(0, .1), (.04, .1), (.03, .135), (0, .135)], "HSteel", M, 16)
M = T(0, 0, .5); N.lathe([(0, 0), (.34, 0), (.36, .02), (.36, .07), (.31, .11), (0, .11)], "HArmor2", M, 40, .008); N.lathe([(0, .1), (.21, .1), (.21, .24), (0, .24)], "HGlow", M, 32)
for i in range(3): N.lathe([(.2, 0), (.29 - i * .02, .006), (.29 - i * .02, .024), (.2, .03)], "HSteel", M @ T(0, 0, .12 + i * .045), 36)
for i in range(6): a = i * PI / 3; c, s = math.cos(a), math.sin(a); N.rod((c * .3, s * .3, .6), (c * .22, s * .22, .79), .024, "HFrame", 10); N.lathe([(0, 0), (.02, 0), (.02, .015), (0, .015)], "HSteel", T(c * .33, s * .33, .58), 6)
N.lathe([(.13, 0), (.25, 0), (.26, .015), (.24, .05), (.13, .06)], "HArmor", M @ T(0, 0, .25), 36); N.lathe([(0, 0), (.13, 0), (.11, .07), (.06, .1), (0, .11)], "HGlow", M @ T(0, 0, .25), 28, ang=60)
for x in (-.16, .16): N.hose([(x, -.3, .5), (x, -.42, .62), (x, -.56, .5), (x, -.6, .3)], .028)
N = gun("Cluster", 16); foot(N); D = T(0, .72, .55, -64.2) @ T(0, 0, -1.0)   # bore axis, z = 1 at the muzzle
both(N, lambda: (N.slab([(-.5, .1), (.3, .1), (.34, .3), (.16, .5), (-.06, .5), (-.42, .32)], .08, "HArmor", L1 @ T(0, 0, .31), .018), N.lathe([(0, 0), (.13, 0), (.14, .015), (.14, .05), (.1, .07), (0, .07)], "HArmor2", T(.38, .1, .33, 0, 90), 28), N.lathe([(0, .06), (.05, .06), (.05, .09), (0, .09)], "HSteel", T(.38, .1, .33, 0, 90), 6)))
stext(N, "CM-6", .075, -.2, .24, .39); sbolts(N, [(-.42, .16), (.24, .16), (-.34, .3)], .39, .016); both(N, lambda: N.piston((.24, -.36, .12), (.25, .24, .3), .034))
N.lathe([(0, .0), (.2, 0), (.27, .05), (.29, .1), (.29, .34), (.26, .37), (.26, .8), (.29, .83), (.29, .98), (.27, 1.0), (.225, 1.0), (.225, .9), (0, .9)], "HArmor", D, 40, .008); N.lathe([(.255, .4), (.272, .4), (.272, .46), (.255, .46)], "HHaz", D, 40); N.lathe([(.25, .72), (.276, .72), (.276, .77), (.25, .77)], "HAccent", D, 40); N.lathe([(.226, .96), (.296, .96), (.296, 1.012), (.226, 1.012)], "HHeat", D, 40); N.lathe([(0, .89), (.224, .89), (.224, .905), (0, .905)], "HBlack", D, 32)
for i in range(7):
    c, s = (0, 0) if i == 6 else (math.cos(i * PI / 3) * .145, math.sin(i * PI / 3) * .145); M = D @ T(c, s, .89); N.lathe([(.055, 0), (.069, 0), (.069, .06), (.055, .06)], "HSteel", M, 18); N.lathe([(0, .0), (.05, 0), (.045, .02), (.02, .05), (0, .055)], "HAccent" if i % 2 else "HHaz", M, 14)
for i in range(8): N.box_m(D @ T(0, 0, 0, 0, 0, 45 * i) @ T(.268, 0, .59), (0, 0, 0), (.03, .06, .2), "HFrame")
N.box((0, -.42, .3), (.5, .3, .36), "HArmor2", bev=.03); N.box((0, -.42, .49), (.3, .2, .03), "HAccent", bev=.01); N.vent(T(0, -.575, .3, 90), .34, .2, 5, fr="HFrame")
N = gun("Shield", 17); foot(N)
N.shell([(-.58, 0, .3, .24, .19, 4), (-.42, 0, .32, .36, .27, 4.4), (.12, 0, .32, .37, .28, 4.4), (.34, 0, .32, .31, .25, 3.4)], "HArmor", axis="y", rows=(1, 2), cols=(3, 7, 13, 17), alt={(1, 1): "HArmor2", (2, 1): "HAccent", (2, 3): "HArmor2"}, cap=(0, -1), capm="HFrame"); stext(N, "AS-3", .08, -.17, .4, .374); both(N, lambda: N.vent(L1 @ T(-.17, .24, .37), .32, .13, 4, fr="HArmor2"))
N.lathe([(0, 0), (.24, 0), (.26, .02), (.3, .1), (.32, .12), (.32, .17), (.3, .19), (.27, .19), (.2, .1), (0, .08)], "HFrame", AY(.34, .32), 40); N.lathe([(.3, .11), (.335, .11), (.335, .175), (.3, .175)], "HSteel", AY(.34, .32), 40)
for r in (.12, .185, .245): torus(N, .47 + (r - .12) * .4, r, .015, .32, "HGlow", 36, 6)
N.lathe([(0, 0), (.08, 0), (.07, .05), (.03, .09), (0, .1)], "HGlow", AY(.43, .32), 24, ang=60); N.lathe([(.07, 0), (.1, 0), (.1, .03), (.07, .03)], "HSteel", AY(.42, .32), 24)
for i in range(4):
    a = PI / 4 + i * PI / 2; c, s = math.cos(a), math.sin(a); N.box((c * .335, .42, .32 + s * .335), (.05, .3, .13), "HArmor", (0, -math.degrees(a), 0), .014); N.box((c * .33, .57, .32 + s * .33), (.035, .05, .07), "HGlow", (0, -math.degrees(a), 0), .006)
for x in (-.12, .12): N.lathe([(0, 0), (.06, 0), (.075, .02), (.075, .38), (.06, .4), (0, .4)], "HArmor2", AY(-.34, .64, x), 20); [ring(N, -.25 + i * .13, .082, .03, .64, x, "HGlow", 20, .85) for i in range(3)]; N.hose([(x, .06, .64), (x * 1.3, .22, .66), (x * 1.3, .34, .6), (x, .42, .54)], .024)

# ------------------------------------------------------------------ mesh, bevel, normals, baked occlusion
objs = []
for (nm, m), bm in ACC.items():
    me = bpy.data.meshes.new(nm + "_" + m); bm.to_mesh(me); bm.free(); me.materials.append(MATS[m])
    o = bpy.data.objects.new("HM_" + nm + "_" + m, me); scene.collection.objects.link(o); o.parent = EMP[nm]
    if m not in ("HMark",):
        b = o.modifiers.new("b", "BEVEL"); b.width = BW; b.segments = 2; b.limit_method = "WEIGHT"; b.use_clamp_overlap = False
        w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.keep_sharp = True; w.mode = "FACE_AREA"
    objs.append(o)
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); new = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)) for o in objs]
for o, me in new: o.modifiers.clear(); o.data = me
bpy.context.view_layer.update()
VS, FS = [], []
for o in objs:
    k = len(VS); VS += [o.matrix_world @ v.co for v in o.data.vertices]; FS += [[k + i for i in p.vertices] for p in o.data.polygons]
bvh = BVHTree.FromPolygons(VS, FS); rays = []
for i in range(18):
    z = 1 - (i + .5) / 18; a = i * 2.39996; r = math.sqrt(1 - z * z); rays.append(Vector((r * math.cos(a), r * math.sin(a), z)))
for o in objs:
    me = o.data; ca = me.color_attributes.new("AO", "BYTE_COLOR", "POINT"); me.color_attributes.active_color = ca; M3 = o.matrix_world.to_3x3()
    glow = o.name.endswith(("HVisor", "HGlow", "HMark", "HBlade", "HRail", "HLens", "HIce"))
    for v in me.vertices:
        if glow: ca.data[v.index].color = (1, 1, 1, 1); continue
        nn = (M3 @ v.normal).normalized(); p = o.matrix_world @ v.co + nn * .006; q = nn.to_track_quat("Z", "Y"); occ = 0; tot = 0
        for d in rays:
            w = .35 + d.z; tot += w; h = bvh.ray_cast(p, q @ d, .55)
            if h[0] is not None: occ += w * (1 - (h[3] / .55) ** .7 * .75)
        c = max(.12, 1 - 1.05 * occ / tot); ca.data[v.index].color_srgb = (c ** .8,) * 3 + (1,)
tri = {}
for o in objs: k = o.parent.name; tri[k] = tri.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print("TRIS", sum(tri.values()), tri, "MESHES", len(objs), "VERTS", len(VS))
out = os.path.join(OUT, "site", "assets", "hero.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_texcoords=False, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
print("SIZE", os.path.getsize(out))

if PV:
    for r in (EMP["M_WingL"], EMP["M_WingR"]): pass
    try: scene.render.engine = "BLENDER_EEVEE"
    except Exception: scene.render.engine = "BLENDER_EEVEE_NEXT"
    for m in MATS.values():
        nt = m.node_tree; b = nt.nodes["Principled BSDF"]; a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "AO"; x = nt.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1; x.inputs[6].default_value = b.inputs["Base Color"].default_value[:]; nt.links.new(a.outputs[0], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs["Base Color"])
    w = bpy.data.worlds.new("W"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.32, .36, .42, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .6
    for rot, e, c in (((50, 0, 30), 3.2, (1, .93, .84)), ((60, 0, 205), 2.0, (.7, .85, 1))):
        l = bpy.data.lights.new("s", "SUN"); l.energy = e; l.color = c; l.angle = .1; lo = bpy.data.objects.new("s", l); scene.collection.objects.link(lo); lo.rotation_euler = [R(a) for a in rot]
    cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd); scene.collection.objects.link(cam); scene.camera = cam; cd.lens = 70
    scene.render.resolution_x = 900; scene.render.resolution_y = 1000; scene.view_settings.view_transform = "AgX"
    for nm, d, tz, dist in (("front", (.55, 1, .12), 2.75, 14.5), ("back", (-.6, -1, .18), 2.75, 14.5), ("top", (.5, .9, .35), 4.2, 7.2), ("legs", (.75, .8, .05), 1.4, 7.5), ("sword", (1, -.25, .15), 0, 17), ("pod", (.7, 1, .5), .35, 4.5)):
        d = Vector(d).normalized(); cam.location = Vector(((20, 2.9, 0) if nm == "sword" else (30, 0, tz) if nm == "pod" else (0, 0, tz))) + d * dist; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); scene.render.filepath = os.path.join(PV, "hero_" + nm + ".png"); bpy.ops.render.render(write_still=True)
    ONLY = argv[argv.index("--guns") + 1].split(",") if "--guns" in argv else None
    scene.render.resolution_x = 1100; scene.render.resolution_y = 620
    for i, nm in enumerate(("Rifle", "Gatling", "Shotgun", "Rail", "Grenade", "Coil", "Cannon", "Laser", "Rockets", "Flak", "Flamer", "Cryo", "Melter", "Concuss", "Drones", "Emp", "Cluster", "Shield", "Drone")):
        if ONLY and nm not in ONLY: continue
        arm = i < 6 or 9 <= i < 14
        if nm == "Gatling": EMP["Kit_G_Barrels"].location = (48, .75, 0); EMP["Kit_G_Barrels"].rotation_euler = (R(-90), 0, 0)
        d = Vector((1, .55, .45)).normalized(); cam.location = Vector((40 + 8 * i, 0 if i == 18 else .6 if arm else .7 if i == 6 else .2, 0 if arm or i == 18 else .32)) + d * (3.6 if i == 18 else 6.6 if i < 7 else 5.4 if arm else 5); cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); scene.render.filepath = os.path.join(PV, "gun_" + nm + ".png"); bpy.ops.render.render(write_still=True)
