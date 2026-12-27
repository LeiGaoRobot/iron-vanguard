"""Headless Blender script: the scorpion boss of the night-sea mission -> site/assets/scorp.glb.

Run:  D:/AI/tools/Blender/blender.exe -b -P build_scorp.py -- --out . [--pv <dir>]

Contract with site/scorp.js
  * Kit_Z_Scorp, metres, FRONT = +Y (three.js -Z), Z up. Every joint is an Empty; meshes are merged per joint and material.
      SC_Body (carapace, 0,0,9) > SC_Torso > SC_Head, SC_Hatch1/2, SC_Core, SC_ArmL/R > SC_ForeL/R > SC_Jaw1/2 + L/R, SC_MzL/R
                                > SC_Tail0..6 > SC_Sting > SC_MzT
                                > SC_Leg0..5 > SC_Shin0..5
  * arms, legs and tail segments are BONES ALONG +Y with the joint at their origin: scorp.js points them with IK.
    Lengths are in the custom table LEN below and repeated in scorp.js (BONE).
  * materials: SArmor SArmor2 SDark SSteel SHaz (lit) and SGlow SEye SCore (emissive).
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector, Euler

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[argv.index("--out") + 1] if "--out" in argv else os.path.dirname(os.path.abspath(__file__))
PV = argv[argv.index("--pv") + 1] if "--pv" in argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
R = math.radians
rnd = random.Random(11)
LEN = dict(upper=7.5, fore=8.5, femur=9.0, shin=13.0, tail=4.8)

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
mat("SArmor", "#a3231c", 0.36, 0.35); mat("SArmor2", "#5a1412", 0.44, 0.4); mat("SDark", "#1b1d22", 0.48, 0.6); mat("SSteel", "#8b9099", 0.3, 0.85)
mat("SHaz", "#d79a1c", 0.5, 0.2)
mat("SGlow", "#ffb060", 0.3, 0, "#ff8a1c", 4.0); mat("SEye", "#fff2dc", 0.2, 0, "#ffe2b8", 6.0); mat("SCore", "#ffd0a0", 0.2, 0, "#ff5a18", 6.0)

class Joint:
    """One joint: geometry collected per material in the joint's own frame."""
    def __init__(self, name, parent=None, loc=(0, 0, 0)):
        self.e = bpy.data.objects.new(name, None); scene.collection.objects.link(self.e)
        self.e.location = loc; self.e.parent = parent.e if parent else None; self.bm = {}; self.name = name
    def _b(self, m): return self.bm.setdefault(m, bmesh.new())
    def box(self, loc, size, m, rot=(0, 0, 0), bev=0.12, taper=None):
        bm = bmesh.new(); r = bmesh.ops.create_cube(bm, size=1)["verts"]
        if taper:
            for v in r:
                if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ Euler([R(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1)), verts=r)
        self._bevel_into(bm, min(bev, min(size) * 0.28), m)
    def _bevel_into(self, bm, bev, m, limit=0.35):
        if bev > 0:
            bm.normal_update()
            es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > limit]
            if es: bmesh.ops.bevel(bm, geom=es, offset=bev, segments=1, affect="EDGES", clamp_overlap=True)
        me = bpy.data.meshes.new("t"); bm.to_mesh(me); bm.free(); self._b(m).from_mesh(me); bpy.data.meshes.remove(me)
    def cyl(self, a, b, r, m, n=16, r2=None):
        bm = self._b(m); a, b = Vector(a), Vector(b); d = b - a
        q = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=Matrix.Translation((a + b) / 2) @ q)["verts"]
        for f in {f for v in vs for f in v.link_faces}: f.smooth = len(f.verts) == 4 and n > 6
    def hub(self, c, r, w, axis="x", glow=True):
        """Turbine-like joint hub: rings, bolts and a glowing eye on both faces."""
        ax = {"x": Vector((1, 0, 0)), "y": Vector((0, 1, 0)), "z": Vector((0, 0, 1))}[axis]; c = Vector(c)
        self.cyl(c - ax * w * 0.5, c + ax * w * 0.5, r, "SDark", 24)
        for s in (-1, 1):
            f = c + ax * s * w * 0.5
            self.cyl(f - ax * s * 0.05, f + ax * s * 0.14, r * 0.98, "SSteel", 24, r * 0.86)
            self.cyl(f + ax * s * 0.1, f + ax * s * 0.2, r * 0.72, "SDark", 24, r * 0.66)
            self.cyl(f + ax * s * 0.18, f + ax * s * 0.26, r * 0.5, "SSteel", 20, r * 0.42)
            if glow: self.cyl(f + ax * s * 0.24, f + ax * s * 0.3, r * 0.27, "SGlow", 16)
            u = ax.orthogonal().normalized(); v = ax.cross(u)
            for i in range(8):
                a = i * math.pi / 4 + 0.2; p = f + (u * math.cos(a) + v * math.sin(a)) * r * 0.79
                self.cyl(p + ax * s * 0.08, p + ax * s * 0.22, r * 0.065, "SSteel", 6)
    def loft(self, secs, m, n=8, bev=0.1, power=3.2, up=(0, 0, 1), caps=True):
        """Armour shell: superellipse sections [(centre, half width, half height, roll deg)] swept through their centres."""
        bm = bmesh.new(); loops = []; pts = [Vector(s[0]) for s in secs]; up = Vector(up)
        for i, s in enumerate(secs):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); x = t.cross(up).normalized(); z = x.cross(t).normalized()
            roll = R(s[3]) if len(s) > 3 else 0; lp = []
            for k in range(n):
                a = (k + 0.5) / n * math.tau; ca, sa = math.cos(a), math.sin(a)
                px = math.copysign(abs(ca) ** (2 / power), ca) * s[1]; pz = math.copysign(abs(sa) ** (2 / power), sa) * s[2]
                qx = px * math.cos(roll) - pz * math.sin(roll); qz = px * math.sin(roll) + pz * math.cos(roll)
                lp.append(bm.verts.new(pts[i] + x * qx + z * qz))
            loops.append(lp)
        for A, B in zip(loops, loops[1:]):
            for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
        if caps: bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); self._bevel_into(bm, bev, m, 0.3)
    def hull(self, pts, m, bev=0.12):
        """Faceted plate: convex hull of points, bevelled."""
        bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; res = bmesh.ops.convex_hull(bm, input=vs)
        junk = [v for v in bm.verts if not v.link_faces]
        if junk: bmesh.ops.delete(bm, geom=junk, context="VERTS")
        bmesh.ops.dissolve_limit(bm, angle_limit=0.03, verts=bm.verts, edges=bm.edges); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); self._bevel_into(bm, bev, m, 0.25)
    def piston(self, a, b, r=0.22):
        a, b = Vector(a), Vector(b); k = a.lerp(b, 0.55); self.cyl(a, k, r, "SDark", 12); self.cyl(k, b, r * 0.62, "SSteel", 12); self.cyl(k - (b - a).normalized() * 0.12, k, r * 1.2, "SSteel", 12)
    def cable(self, pts, r=0.12, m="SDark"):
        P = [Vector(p) for p in pts]; out = []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            for j in range(5):
                t = j / 5; out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        out.append(P[-1])
        for a, b in zip(out, out[1:]): self.cyl(a, b, r, m, 7)
    def strip(self, loc, size, rot=(0, 0, 0)):
        """Recessed light: dark frame with a glowing bar inside."""
        k = size.index(min(size)); self.box(loc, [v * 0.7 if i == k else v + 0.24 for i, v in enumerate(size)], "SDark", rot, 0.04); self.box(loc, size, "SGlow", rot, 0.02)
    def vent(self, loc, w, h, n, rot=(0, 0, 0)):
        M = Matrix.Translation(loc) @ Euler([R(a) for a in rot]).to_matrix().to_4x4()
        self.box(loc, (w, 0.3, h), "SDark", rot, 0.05)
        for i in range(n):
            p = M @ Vector((0, 0.16, (i + 0.5) / n * h - h / 2)); self.box(p, (w * 0.9, 0.18, h / n * 0.42), "SSteel", (rot[0] + 28, rot[1], rot[2]), 0.02)
    def done(self, turn=False):   # turn: half a turn about Y, so the armoured side faces -Z (outside of the tail's curl)
        for m, bm in self.bm.items():
            if turn: bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, "Y"), verts=bm.verts)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new(self.name + "_" + m); bm.to_mesh(me); bm.free(); me.materials.append(MATS[m])
            o = bpy.data.objects.new(self.name + "_" + m, me); scene.collection.objects.link(o); o.parent = self.e
        self.bm = {}; return self

root = Joint("Kit_Z_Scorp")
LEGS = [(-1, 3.2, 28), (1, 3.2, 28), (-1, -0.6, -4), (1, -0.6, -4), (-1, -4.4, -36), (1, -4.4, -36)]   # side, y, splay

# ------------------------------------------------------------------ carapace
B = Joint("SC_Body", root, (0, 0, 9))
B.loft([((0, 5.2, 0.1), 2.6, 1.2), ((0, 3.4, 0.2), 4.2, 1.9), ((0, 0, 0.35), 4.7, 2.2), ((0, -3.6, 0.3), 4.2, 2.0), ((0, -6.6, 0.4), 2.8, 1.5)], "SDark", 12, 0.12)
for i, (y, w, z, l) in enumerate(((3.6, 4.3, 1.55, 2.9), (1.0, 4.9, 1.9, 2.9), (-1.7, 4.8, 1.95, 2.9), (-4.3, 4.1, 1.8, 2.8))):   # overlapping back plates
    B.hull([(sx * w * k, y + dy, z + dz) for sx in (-1, 1) for k, dy, dz in ((0.32, l * 0.55, 0.75), (0.32, -l * 0.6, 1.25), (0.8, l * 0.5, 0.2), (0.8, -l * 0.55, 0.65), (1.05, l * 0.3, -1.0), (1.05, -l * 0.35, -0.7), (0.3, l * 0.5, 0.0))], "SArmor" if i % 2 == 0 else "SArmor2", 0.14)
    B.box((0, y - l * 0.35, z + 1.22), (0.9, l * 0.62, 0.3), "SDark", (-9, 0, 0), 0.08); B.strip((0, y - l * 0.35, z + 1.36), (0.24, l * 0.4, 0.14), (-9, 0, 0))
    for s in (-1, 1):
        B.strip((s * w * 0.62, y - 0.2, z + 0.78), (0.9, 0.22, 0.16), (0, s * 28, s * 14)); B.hull([(s * (w * 0.92), y - 0.2, z + 0.4), (s * (w * 0.86), y - 1.5, z + 0.45), (s * w * 0.72, y - 0.6, z + 0.6), (s * (w * 1.02), y - 1.9, z + 1.7)], "SSteel", 0.05)
B.hull([(sx * x, y, z) for sx in (-1, 1) for x, y, z in ((1.6, 6.6, 0.6), (2.6, 4.6, 1.2), (2.9, 4.4, -0.6), (1.2, 6.4, -1.2), (2.0, 3.8, -1.8))], "SArmor", 0.14)   # prow
B.box((0, 6.35, -0.3), (1.6, 0.5, 0.6), "SHaz", (10, 0, 0)); B.vent((0, 5.75, -1.25), 2.0, 0.9, 4, (-25, 0, 0))
B.loft([((0, 3.4, -1.9), 2.0, 0.5), ((0, 0, -2.2), 2.6, 0.7), ((0, -4, -1.7), 1.9, 0.5)], "SSteel", 10, 0.1)
for y in (2.2, -0.4, -3): B.cyl((0, y, -2.3), (0, y, -3.05), 0.8, "SDark", 18, 0.6); B.cyl((0, y, -3.0), (0, y, -3.1), 0.45, "SGlow", 14)
for s in (-1, 1):
    B.cable([(s * 1.2, 4, 1.4), (s * 2.0, 5.2, 0.6), (s * 2.6, 3.6, -1.2), (s * 2.3, 1.2, -1.9)], 0.16); B.cable([(s * 2.2, -5.6, 1.0), (s * 3.0, -6.4, 0.2), (s * 2.0, -5.4, -1.4)], 0.18)
for s, y, sp in LEGS:   # hip housings
    c = (s * 4.7, y, -0.35); B.hub(c, 1.25, 1.3, "z"); B.hull([(s * (4.0 + dx), y + dy, dz) for dx, dy, dz in ((0, 1.6, 0.7), (0, -1.6, 0.7), (1.6, 1.0, 0.75), (1.6, -1.0, 0.75), (0, 1.3, 1.5), (0, -1.3, 1.5), (1.1, 0, 1.45))], "SArmor2", 0.1)
B.done()

# ------------------------------------------------------------------ torso
T = Joint("SC_Torso", B, (0, 3.6, 1.6))
T.cyl((0, 0, -0.8), (0, 0, 0.6), 2.0, "SDark", 28); T.cyl((0, 0, 0.35), (0, 0, 0.75), 2.25, "SSteel", 28, 2.1)
for i in range(4): T.loft([((0, 1.55 - 0.04 * i, 1.05 + i * 0.95), 1.75 + i * 0.16, 0.36), ((0, -1.3, 1.05 + i * 0.95), 1.6 + i * 0.16, 0.36)], "SDark" if i % 2 else "SSteel", 10, 0.08)
T.cyl((0, 0, 0.5), (0, 0.1, 5.4), 1.35, "SDark", 20)
for s in (-1, 1):   # abdomen: side plates, pistons, light bars
    T.hull([(s * x, y, z) for x, y, z in ((1.0, 2.1, 0.7), (2.3, 1.2, 0.8), (1.2, 2.5, 4.0), (2.9, 1.6, 4.2), (2.4, 0.0, 1.0), (3.0, 0.2, 4.2))], "SArmor", 0.12); T.strip((s * 1.72, 2.12, 2.6), (0.22, 0.16, 2.0), (-7, s * -9, s * -24))
    T.piston((s * 1.7, -1.6, 0.6), (s * 2.5, -1.7, 4.8), 0.26); T.piston((s * 0.7, -2.0, 0.6), (s * 1.2, -2.1, 5.0), 0.2)
T.box((0, 2.3, 1.4), (1.5, 0.5, 1.3), "SArmor2", (-8, 0, 0), 0.12, (1.2, 1)); T.box((0, 2.62, 1.5), (0.7, 0.1, 0.5), "SHaz", (-8, 0, 0), 0.03)
# rib cage around the reactor bay
T.loft([((0, 2.2, 6.4), 3.0, 1.9), ((0, 0.6, 6.7), 4.2, 2.6), ((0, -1.9, 6.6), 3.6, 2.3), ((0, -3.2, 6.3), 2.4, 1.6)], "SDark", 12, 0.14)
T.cyl((0, 1.9, 6.4), (0, 2.75, 6.4), 1.75, "SSteel", 32, 1.9); T.cyl((0, 2.3, 6.4), (0, 2.82, 6.4), 1.5, "SDark", 32)
for s in (-1, 1):   # pectorals, collars, ribs
    T.hull([(s * x, y, z) for x, y, z in ((1.7, 3.0, 5.5), (1.9, 3.2, 7.6), (4.3, 1.9, 5.7), (4.8, 1.7, 8.0), (1.5, 2.0, 8.8), (4.2, 0.2, 8.9), (2.1, 1.6, 4.7), (3.9, 0.9, 4.9), (4.9, 0.0, 6.6))], "SArmor", 0.16)
    T.strip((s * 3.15, 2.72, 6.75), (1.5, 0.16, 0.28), (4, 0, s * -23)); T.box((s * 3.5, 2.45, 7.6), (1.5, 0.12, 0.34), "SHaz", (4, s * 12, s * -23), 0.03)
    T.hull([(s * x, y, z) for x, y, z in ((0.9, 1.6, 9.0), (1.1, -1.0, 9.6), (3.4, 1.2, 8.8), (3.9, -1.2, 9.2), (1.0, 1.8, 8.4), (3.6, 1.0, 8.2))], "SArmor2", 0.12)
    for i in range(3): T.hull([(s * x, y, 4.7 + i * 0.62 + z) for x, y, z in ((1.5, 2.6, 0), (3.6 + i * 0.25, 1.2, 0.1), (1.6, 2.4, 0.42), (3.6 + i * 0.25, 1.0, 0.5), (2.4, 1.4, 0.2))], "SSteel" if i % 2 else "SDark", 0.05)
    T.hub((s * 5.1, -0.3, 7.6), 1.55, 1.6, "x")
    T.cable([(s * 1.6, -2.4, 5), (s * 2.6, -3.4, 6), (s * 3.4, -2.6, 7.6), (s * 4.4, -1.2, 7.8)], 0.17); T.cable([(s * 1.0, 1.6, 8.9), (s * 1.3, 2.4, 9.7), (s * 0.9, 1.4, 10.2)], 0.11)
    # back: exhaust stacks and heat fins
    T.box((s * 1.7, -3.3, 7.4), (1.6, 1.5, 3.2), "SArmor2", (-14, 0, 0), 0.16, (0.8, 0.8)); T.cyl((s * 1.7, -3.6, 8.6), (s * 2.0, -4.7, 10.4), 0.55, "SDark", 18, 0.7); T.cyl((s * 2.0, -4.68, 10.36), (s * 2.02, -4.74, 10.46), 0.5, "SGlow", 16)
    for i in range(4): T.hull([(s * (2.9 + i * 0.36), -2.6 - i * 0.1, 6.0), (s * (2.9 + i * 0.36), -4.4 + i * 0.2, 6.6), (s * (3.02 + i * 0.36), -3.9 + i * 0.2, 9.6 - i * 0.5), (s * (3.02 + i * 0.36), -2.6, 8.8)], "SSteel", 0.0)
T.box((0, -3.2, 6.4), (1.5, 0.8, 3.4), "SDark", (-6, 0, 0), 0.12)
for i in range(5): T.strip((0, -3.66 + i * 0.06, 5.2 + i * 0.58), (0.9, 0.14, 0.2), (-6, 0, 0))
T.done()
# chest hatch halves: closed over the reactor in phases 1-2, thrown open in phase 3
for i, s in ((1, -1), (2, 1)):
    H = Joint("SC_Hatch%d" % i, T, (s * 1.75, 2.75, 6.4))
    H.hull([(s * (x - 1.75), y, z) for x, y, z in ((0.05, 0.75, 1.5), (0.05, 0.95, 0.0), (0.05, 0.6, -1.6), (1.4, 0.55, 1.45), (1.75, 0.5, 0.0), (1.3, 0.45, -1.4), (0.05, 0.1, 1.6), (0.05, 0.1, -1.7), (1.5, 0.05, 1.5), (1.4, 0.05, -1.5))], "SArmor", 0.1)
    H.strip((s * -1.2, 0.86, 0.15), (0.16, 0.16, 1.5), (0, 0, s * 4)); H.box((s * -0.75, 0.8, -0.75), (0.7, 0.12, 0.24), "SHaz", (0, 0, s * -15), 0.03); H.cyl((0, 0.1, -1.0), (0, 0.1, 1.0), 0.26, "SSteel", 12); H.done()
C = Joint("SC_Core", T, (0, 2.75, 6.4))
C.cyl((0, -0.1, 0), (0, 0.18, 0), 1.0, "SCore", 28, 0.85)
for i in range(3): r = 1.12 + i * 0.14; [C.box((math.cos(a) * r, 0.1 + i * 0.05, math.sin(a) * r), (0.3, 0.22, 0.12), "SSteel", (0, -math.degrees(a) + 90, 0), 0.02) for a in [k * math.tau / 12 + i * 0.26 for k in range(12)]]
C.done()

# ------------------------------------------------------------------ head: narrow hooded mask, twin horns
H = Joint("SC_Head", T, (0, 0.5, 9.7))
H.cyl((0, -0.1, -0.7), (0, 0, 0.5), 0.75, "SDark", 18);
for i in range(3): H.cyl((0, -0.05, -0.5 + i * 0.34), (0, -0.05, -0.36 + i * 0.34), 0.86, "SSteel", 18)
H.hull([(s * x, y, z) for s in (-1, 1) for x, y, z in ((0.25, 2.5, 0.5), (0.9, 1.5, 0.35), (1.15, 0.0, 0.5), (0.8, -1.2, 0.9), (0.3, 2.0, 1.5), (1.05, 0.6, 1.7), (0.85, -1.1, 2.0), (0.3, 1.0, 2.35), (0.35, -0.6, 2.55))], "SArmor", 0.12)
H.hull([(s * x, y, z) for s in (-1, 1) for x, y, z in ((0.14, 2.9, 0.1), (0.75, 1.6, -0.15), (0.62, 0.6, -0.35), (0.12, 2.4, 0.62), (0.8, 1.4, 0.55))], "SArmor2", 0.07)
for s in (-1, 1):
    H.hull([(s * 0.1, 2.52, 0.86), (s * 0.98, 1.46, 1.42), (s * 1.0, 1.3, 1.16), (s * 0.14, 2.6, 0.62), (s * 0.12, 2.1, 0.8), (s * 0.85, 1.1, 1.25)], "SEye", 0.02)
    H.loft([((s * 0.7, 0.2, 1.9), 0.34, 0.5), ((s * 1.05, -0.2, 3.1), 0.27, 0.42), ((s * 1.15, -0.9, 4.3), 0.17, 0.28), ((s * 1.0, -1.7, 5.3), 0.04, 0.06)], "SArmor", 8, 0.03, up=(0, 1, 0))
    H.hull([(s * x, y, z) for x, y, z in ((1.05, 1.0, 0.3), (1.55, 0.3, 0.0), (1.0, -0.8, 0.4), (1.1, 0.8, 1.5), (1.6, -0.5, 1.7), (1.4, -1.4, 1.3))], "SArmor2", 0.07); H.cyl((s * 1.45, -0.1, 0.9), (s * 1.62, -0.1, 0.9), 0.34, "SSteel", 14); H.cyl((s * 1.6, -0.1, 0.9), (s * 1.66, -0.1, 0.9), 0.18, "SGlow", 12)
H.hull([(sx * 0.12, 2.2, 1.5) for sx in (-1, 1)] + [(sx * 0.12, 0.2, 2.5) for sx in (-1, 1)] + [(0, 0.4, 3.5), (0, -1.0, 3.0), (0.1, -1.0, 2.4), (-0.1, -1.0, 2.4)], "SArmor2", 0.03)
H.done()

# ------------------------------------------------------------------ arms: shoulder shell, upper arm, forearm cannon with two pincers
for nm, s in (("L", -1), ("R", 1)):
    U = Joint("SC_Arm" + nm, T, (s * 6.0, -0.3, 7.6)); L = LEN["upper"]
    U.loft([((0, 0.4, 0), 0.95, 0.95), ((0, 3.4, 0), 1.15, 1.2), ((0, L - 0.9, 0), 0.9, 0.95)], "SDark", 10, 0.1); U.hub((0, 0, 0), 1.5, 2.2, "x"); U.hub((0, L, 0), 1.35, 2.3, "x")
    U.hull([(x, y, z) for x, y, z in ((-1.9, -2.0, 0.4), (1.9, -2.0, 0.4), (-2.2, 0.4, 0.9), (2.2, 0.4, 0.9), (-1.6, 3.3, 0.9), (1.6, 3.3, 0.9), (-1.3, -1.6, 2.2), (1.3, -1.6, 2.2), (-1.4, 1.0, 2.7), (1.4, 1.0, 2.7), (-0.9, 3.0, 1.9), (0.9, 3.0, 1.9))], "SArmor", 0.18)   # pauldron
    U.hull([(x, y, z) for x, y, z in ((-1.5, -2.6, 1.3), (1.5, -2.6, 1.3), (-1.0, 0.6, 3.0), (1.0, 0.6, 3.0), (-0.9, -2.2, 2.6), (0.9, -2.2, 2.6), (-1.5, 0.2, 2.4), (1.5, 0.2, 2.4))], "SArmor2", 0.12)
    for k in (-1, 1): U.box((k * 0.55, 1.9, 2.42), (0.34, 1.7, 0.14), "SHaz", (-14, 0, k * -18), 0.03); U.hull([(k * 1.5, -1.6, 1.8), (k * 2.0, -0.6, 1.7), (k * 1.3, -0.6, 2.4), (k * 2.3, -3.2, 3.4)], "SSteel", 0.04); U.piston((k * 1.1, 1.0, -0.9), (k * 1.0, L - 0.6, -0.9), 0.24)
    U.hull([(x, y, z) for x in (-1.25, 1.25) for y, z in ((3.7, 0.7), (6.2, 0.7), (3.9, 1.5), (5.9, 1.35), (4.0, -0.6), (6.0, -0.6))], "SArmor2", 0.12); U.strip((s * 1.3, 4.9, 0.25), (0.14, 1.5, 0.24)); U.cable([(0.5, 0.8, -1.3), (0.9, 3.0, -1.9), (0.6, 5.6, -1.6), (0.4, L, -1.4)], 0.17); U.done()
    F = Joint("SC_Fore" + nm, U, (0, L, 0)); L2 = LEN["fore"]
    F.loft([((0, 0.9, 0), 1.0, 1.0), ((0, 3.0, 0), 1.7, 1.75), ((0, 6.4, 0), 2.0, 2.0), ((0, L2, 0), 1.8, 1.8)], "SDark", 14, 0.12)
    F.hull([(x, y, z) for x in (-1, 1) for y, z, w in ((1.2, 1.2, 1.1), (3.0, 2.4, 1.5), (7.2, 2.6, 1.6), (8.3, 1.9, 1.5)) for x in (-w, w)] + [(-2.4, 3.2, 0.6), (2.4, 3.2, 0.6), (-2.5, 7.6, 0.7), (2.5, 7.6, 0.7), (-1.2, 1.3, 0.6), (1.2, 1.3, 0.6)], "SArmor", 0.18)
    F.hull([(x, y, z) for x, y, z in ((-2.2, 3.4, -0.6), (2.2, 3.4, -0.6), (-2.3, 7.4, -0.7), (2.3, 7.4, -0.7), (-1.3, 3.0, -2.0), (1.3, 3.0, -2.0), (-1.4, 7.0, -2.3), (1.4, 7.0, -2.3))], "SArmor2", 0.16)
    F.box((0, 5.0, 2.66), (1.1, 3.4, 0.3), "SDark", (3, 0, 0), 0.08); F.strip((0, 5.0, 2.8), (0.3, 2.4, 0.16), (3, 0, 0))
    for k in (-1, 1): F.hub((k * 2.35, 5.2, 0), 1.15, 0.5, "x"); F.strip((k * 2.42, 7.2, 0.0), (0.14, 0.9, 0.3)); F.box((k * 1.5, 3.6, 2.36), (0.5, 1.1, 0.14), "SHaz", (18, k * 12, 0), 0.03); F.piston((k * 0.9, 0.2, -1.2), (k * 1.3, 3.6, -1.9), 0.22)
    F.cyl((0, L2 - 0.3, 0), (0, L2 + 0.5, 0), 1.95, "SSteel", 28, 1.75); F.cyl((0, L2 + 0.4, 0), (0, L2 + 1.1, 0), 1.3, "SDark", 24)   # cannon between the pincers
    for i in range(6): a = i * math.pi / 3; F.cyl((math.cos(a) * 0.72, L2 + 0.9, math.sin(a) * 0.72), (math.cos(a) * 0.72, L2 + 2.3, math.sin(a) * 0.72), 0.24, "SSteel", 10); F.cyl((math.cos(a) * 0.72, L2 + 2.28, math.sin(a) * 0.72), (math.cos(a) * 0.72, L2 + 2.32, math.sin(a) * 0.72), 0.15, "SGlow", 8)
    F.cyl((0, L2 + 0.9, 0), (0, L2 + 1.9, 0), 0.42, "SDark", 14); F.done(); Joint("SC_Mz" + nm, F, (0, L2 + 2.5, 0))
    for j, k in ((1, 1), (2, -1)):   # curved pincers, upper is the bigger one; they open about X
        J = Joint("SC_Jaw%d%s" % (j, nm), F, (0, L2 + 0.1, k * 1.7)); g = 1.0 if k > 0 else 0.8
        J.hub((0, 0, 0), 0.85 * g, 3.0, "x")
        J.loft([((0, 0.2, k * 0.2), 1.25 * g, 0.75 * g), ((0, 2.2, k * 1.5 * g), 1.2 * g, 1.0 * g), ((0, 4.6 * g + 0.3, k * 1.9 * g), 0.95 * g, 0.85 * g), ((0, 7.0 * g, k * 1.0 * g), 0.55 * g, 0.55 * g), ((0, 8.7 * g, k * -0.75 * g), 0.08, 0.1)], "SDark", 10, 0.08)
        J.hull([(x * g, y, z * k) for x in (-1.35, 1.35) for y, z in ((0.3, 0.6), (0.6, 1.5 * g), (2.3, 2.3 * g + 0.2), (2.4, 1.4 * g))] , "SArmor", 0.14); J.hull([(x * g, y * g, z * k * g) for x, y, z in ((-1.2, 2.5, 1.6), (1.2, 2.5, 1.6), (-1.1, 2.4, 2.8), (1.1, 2.4, 2.8), (-0.95, 5.2, 2.75), (0.95, 5.2, 2.75), (-1.0, 5.2, 1.8), (1.0, 5.2, 1.8))], "SArmor2", 0.12); J.hull([(x * g, y * g, z * k * g) for x, y, z in ((-0.85, 5.4, 1.6), (0.85, 5.4, 1.6), (-0.7, 5.3, 2.5), (0.7, 5.3, 2.5), (-0.5, 7.2, 1.5), (0.5, 7.2, 1.5), (0, 7.4, 0.8))], "SArmor", 0.08)
        for i in range(5): y = (2.0 + i * 1.15) * g; J.hull([(x, y + dy, k * (zz * g)) for x in (-0.24, 0.24) for dy, zz in ((-0.45, 0.85 - i * 0.02), (0.45, 0.85 - i * 0.1))] + [(0, y + 0.1, k * (0.1 - i * 0.14) * g)], "SSteel", 0.0)   # teeth
        for q in (-1, 1): J.strip((q * 1.22 * g, 3.6 * g, k * 2.15 * g), (0.12, 1.4 * g, 0.2), (k * 3, 0, q * 3))
        J.done()

# ------------------------------------------------------------------ tail: seven ringed segments and the stinger cannon
par, at = B, (0, -6.4, 1.2)
for i in range(7):
    S = Joint("SC_Tail%d" % i, par, at); L = LEN["tail"]; w = 1.75 - i * 0.12
    S.hub((0, 0, 0), w * 0.8, w * 1.75, "x"); S.loft([((0, 0.3, 0), w * 0.62, w * 0.62), ((0, L * 0.5, 0), w * 0.72, w * 0.72), ((0, L - 0.2, 0), w * 0.55, w * 0.55)], "SDark", 12, 0.06)
    S.hull([(x * w, y * L, z * w) for x in (-1, 1) for y, z, k in ((0.14, 0.2, 1.0), (0.86, 0.15, 0.92)) for x in (-k, k)] + [(x * w, y * L, z * w) for x, y, z in ((-0.62, 0.05, 1.1), (0.62, 0.05, 1.1), (-0.55, 0.92, 0.95), (0.55, 0.92, 0.95), (-0.7, 0.3, 1.25), (0.7, 0.3, 1.25), (-0.9, 0.3, -0.5), (0.9, 0.3, -0.5), (-0.8, 0.75, -0.45), (0.8, 0.75, -0.45))], "SArmor" if i % 2 == 0 else "SArmor2", 0.1)
    S.hull([(-0.18, L * 0.2, w * 1.15), (0.18, L * 0.2, w * 1.15), (-0.14, L * 0.7, w * 1.05), (0.14, L * 0.7, w * 1.05), (0, L * 0.06, w * 1.85)], "SSteel", 0.03)
    for q in (-1, 1): S.strip((q * w * 0.96, L * 0.5, w * 0.12), (0.14, L * 0.36, 0.22)); S.piston((q * w * 0.5, 0.5, -w * 0.72), (q * w * 0.45, L - 0.2, -w * 0.66), 0.14)
    S.done(True); par, at = S, (0, L, 0)
S = Joint("SC_Sting", par, at)
S.hub((0, 0, 0), 0.95, 2.3, "x"); S.loft([((0, 0.2, 0), 0.9, 0.9), ((0, 2.2, 0.1), 1.7, 1.7), ((0, 4.6, 0), 1.45, 1.45), ((0, 5.6, 0), 1.15, 1.15)], "SDark", 14, 0.1)
S.hull([(x, y, z) for x, y, z in ((-1.2, 0.4, 1.0), (1.2, 0.4, 1.0), (-2.0, 2.4, 0.6), (2.0, 2.4, 0.6), (-1.1, 2.2, 2.2), (1.1, 2.2, 2.2), (-1.6, 5.0, 0.6), (1.6, 5.0, 0.6), (-0.9, 5.0, 1.7), (0.9, 5.0, 1.7))], "SArmor", 0.14)
S.hull([(x, y, z) for x, y, z in ((-1.2, 1.0, -0.8), (1.2, 1.0, -0.8), (-1.9, 2.6, -0.4), (1.9, 2.6, -0.4), (-1.0, 2.4, -2.0), (1.0, 2.4, -2.0), (-1.4, 4.8, -0.6), (1.4, 4.8, -0.6), (-0.7, 4.8, -1.5), (0.7, 4.8, -1.5))], "SArmor2", 0.12)
S.cyl((0, 5.4, 0), (0, 8.2, 0), 0.8, "SSteel", 22, 0.62); S.cyl((0, 7.6, 0), (0, 8.7, 0), 0.95, "SDark", 22, 0.8); S.cyl((0, 8.68, 0), (0, 8.74, 0), 0.55, "SGlow", 18)
for i in range(5): S.cyl((0, 5.7 + i * 0.4, 0), (0, 5.85 + i * 0.4, 0), 0.98 - i * 0.03, "SGlow" if i % 2 else "SDark", 20)
for a in (90, 210, 330): c, q = math.cos(R(a)), math.sin(R(a)); S.loft([((c * 1.3, 4.6, q * 1.3), 0.3, 0.42), ((c * 1.75, 6.6, q * 1.75), 0.26, 0.4), ((c * 1.3, 8.8, q * 1.3), 0.16, 0.26), ((c * 0.75, 10.2, q * 0.75), 0.03, 0.04)], "SSteel", 8, 0.03, up=(c, 0, q))
for q in (-1, 1): S.strip((q * 1.86, 3.4, 0.1), (0.14, 1.6, 0.3), (0, 0, q * 8))
S.done(True); Joint("SC_MzT", S, (0, 9.2, 0))

# ------------------------------------------------------------------ legs
for i, (s, y, sp) in enumerate(LEGS):
    L = LEN["femur"]; F = Joint("SC_Leg%d" % i, B, (s * 4.9, y, -0.2))
    F.loft([((0, 0.4, 0), 0.75, 0.8), ((0, 3.5, 0.15), 1.0, 1.15), ((0, L - 0.6, 0), 0.75, 0.85)], "SDark", 10, 0.08); F.hub((0, 0, 0), 1.15, 1.9, "x", False); F.hub((0, L, 0), 1.3, 2.2, "x")
    F.hull([(x, yy, z) for x, yy, z in ((-1.2, 0.8, 0.5), (1.2, 0.8, 0.5), (-1.6, 3.6, 0.3), (1.6, 3.6, 0.3), (-0.8, 1.2, 1.6), (0.8, 1.2, 1.6), (-0.95, 4.2, 2.1), (0.95, 4.2, 2.1), (-1.1, 7.6, 0.6), (1.1, 7.6, 0.6), (-0.7, 7.6, 1.5), (0.7, 7.6, 1.5), (-1.1, 3.8, -0.9), (1.1, 3.8, -0.9))], "SArmor", 0.16)
    F.hull([(x, yy, z) for x, yy, z in ((-0.5, 2.2, 1.9), (0.5, 2.2, 1.9), (-0.55, 5.6, 1.9), (0.55, 5.6, 1.9), (0, 3.0, 2.7), (0, 5.2, 2.5))], "SArmor2", 0.08)
    for q in (-1, 1): F.strip((q * 1.44, 5.0, 0.55), (0.12, 1.5, 0.24), (0, 0, q * 8)); F.piston((q * 0.6, 0.9, -1.0), (q * 0.65, L - 0.9, -1.0), 0.2)
    F.done(); K = Joint("SC_Shin%d" % i, F, (0, L, 0)); L2 = LEN["shin"]
    K.loft([((0, 0.6, 0), 0.7, 0.75), ((0, 4.0, 0), 0.9, 1.0), ((0, 9.0, 0), 0.6, 0.7), ((0, L2 - 1.8, 0), 0.42, 0.46)], "SDark", 10, 0.08)
    K.hull([(x, yy, z) for x, yy, z in ((-1.2, -0.9, 1.0), (1.2, -0.9, 1.0), (-1.4, 1.2, 1.0), (1.4, 1.2, 1.0), (-0.7, -1.2, 2.0), (0.7, -1.2, 2.0), (-0.8, 1.2, 2.2), (0.8, 1.2, 2.2), (0, 2.6, 1.7))], "SArmor2", 0.12)   # knee cap
    K.hull([(x, yy, z) for x, yy, z in ((-1.35, 2.0, 0.4), (1.35, 2.0, 0.4), (-0.8, 2.4, 1.7), (0.8, 2.4, 1.7), (-1.3, 5.2, 0.2), (1.3, 5.2, 0.2), (-0.7, 5.6, 1.6), (0.7, 5.6, 1.6), (-0.6, 9.8, 0.2), (0.6, 9.8, 0.2), (0, 10.4, 0.9), (-1.0, 3.2, -1.0), (1.0, 3.2, -1.0), (-0.5, 9.0, -0.7), (0.5, 9.0, -0.7))], "SArmor", 0.14)
    for q in (-1, 1): K.strip((q * 1.2, 4.4, 0.75), (0.12, 2.0, 0.24), (0, 0, q * 4)); K.piston((q * 0.7, 0.2, -1.15), (q * 0.5, 5.0, -1.0), 0.18)
    K.box((0, 7.4, 1.2), (0.7, 0.9, 0.16), "SHaz", (-6, 0, 0), 0.03); K.cyl((0, L2 - 2.4, 0), (0, L2 - 1.9, 0), 0.72, "SSteel", 16)
    for a in (0, 120, 240): c, q = math.sin(R(a)), math.cos(R(a)); K.loft([((c * 0.3, L2 - 2.0, q * 0.3), 0.36, 0.42), ((c * 0.95, L2 - 0.9, q * 0.95), 0.3, 0.4), ((c * 1.15, L2 + 0.3, q * 1.15), 0.08, 0.1)], "SSteel", 8, 0.03, up=(c, 0, q))
    K.done()

bpy.context.view_layer.update()
tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
print("TRIS", tris, "MESHES", sum(o.type == "MESH" for o in bpy.data.objects))
out = os.path.join(OUT, "site", "assets", "scorp.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
print("SIZE", os.path.getsize(out))

if PV:   # a rough standing pose, workbench render
    O = bpy.data.objects
    def aim(o, d, up=(0, 0, 1)):   # +Y along d in the parent's frame
        y = Vector(d).normalized(); x = y.cross(Vector(up)).normalized(); z = x.cross(y); o.rotation_euler = Matrix((x, y, z)).transposed().to_euler()
    for i, (s, y, sp) in enumerate(LEGS):
        c, q = math.cos(R(sp)), math.sin(R(sp)); aim(O["SC_Leg%d" % i], (s * c, q, 0.55)); O["SC_Shin%d" % i].rotation_euler = (R(-104), 0, 0)
    for nm, s in (("L", -1), ("R", 1)):
        aim(O["SC_Arm" + nm], (s * 0.85, 0.35, -0.45)); O["SC_Fore" + nm].rotation_euler = (R(20), 0, R(s * 58)); O["SC_Jaw1" + nm].rotation_euler = (R(16), 0, 0); O["SC_Jaw2" + nm].rotation_euler = (R(-16), 0, 0)
    O["SC_Tail0"].rotation_euler = (R(28), 0, R(180))
    for i in range(1, 7): O["SC_Tail%d" % i].rotation_euler = (R(29), 0, 0)
    O["SC_Sting"].rotation_euler = (R(8), 0, 0)
    scene.render.engine = "BLENDER_WORKBENCH"; sh = scene.display.shading; sh.light = "STUDIO"; sh.color_type = "MATERIAL"; sh.show_cavity = True; sh.show_shadows = True
    w = bpy.data.worlds.new("W"); scene.world = w; cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd); scene.collection.objects.link(cam); scene.camera = cam; cd.lens = 45; cd.clip_end = 900
    scene.render.resolution_x = 1500; scene.render.resolution_y = 1000
    for n, d, dist, z in (("front", (0.35, 1, 0.12), 62, 13), ("side", (1, 0.15, 0.15), 66, 14), ("back", (-0.6, -1, 0.35), 66, 13), ("close", (0.3, 1, 0.05), 27, 17)):
        d = Vector(d).normalized(); cam.location = Vector((0, 0, z)) + d * dist; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); scene.render.filepath = os.path.join(PV, n + ".png"); bpy.ops.render.render(write_still=True)
