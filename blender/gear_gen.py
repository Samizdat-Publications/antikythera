"""Build gear meshes in Blender from the pure-Python outlines in mech.gearprofile.

Usage inside Blender (headless or over the MCP socket):
    import sys; sys.path[:0] = [REPO + "/python", REPO + "/blender"]
    import gear_gen
    ob = gear_gen.make_gear("b1", teeth=223, module=0.578, thick=2.7, spokes=4, ...)

Every gear is one mesh object centred on its own axis at the origin of its
parent; +Z is toward the front of the mechanism. Tooth 0 points along local +X.
Scene units are millimetres (unit scale 0.001).
"""
from __future__ import annotations
import math

import bmesh
import bpy

from mech.gearprofile import outline as _outline

TAU = 2 * math.pi


def _ring_verts(bm, r, n, z=0.0, a0=0.0):
    return [bm.verts.new((r * math.cos(a0 + TAU * i / n), r * math.sin(a0 + TAU * i / n), z)) for i in range(n)]


def _loop_edges(bm, verts):
    return [bm.edges.new((verts[i], verts[(i + 1) % len(verts)])) for i in range(len(verts))]


def _extrude_z(bm, faces, dz):
    res = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=verts, vec=(0.0, 0.0, dz))


def _annulus(bm, r_in, r_out, n, thick, z0):
    """Closed annular prism from z0 to z0+thick (separate shell)."""
    vo = _ring_verts(bm, r_out, n, z0)
    vi = _ring_verts(bm, r_in, n, z0)
    eo, ei = _loop_edges(bm, vo), _loop_edges(bm, vi)
    res = bmesh.ops.bridge_loops(bm, edges=eo + ei)
    _extrude_z(bm, res["faces"], thick)


def _box(bm, x0, x1, hw, z0, z1, angle):
    """Axis-aligned box along local X from x0..x1, half-width hw, rotated by angle."""
    c, s = math.cos(angle), math.sin(angle)
    pts = []
    for x, y, z in ((x0, -hw, z0), (x1, -hw, z0), (x1, hw, z0), (x0, hw, z0),
                    (x0, -hw, z1), (x1, -hw, z1), (x1, hw, z1), (x0, hw, z1)):
        pts.append(bm.verts.new((c * x - s * y, s * x + c * y, z)))
    faces = ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))
    for f in faces:
        bm.faces.new([pts[i] for i in f])


def _slot_loop(r_mid, half_len, half_w, n=12):
    """Outline of a radial slot along local +x: a stadium `half_w` either side of the axis whose round ends
    are centred on r_mid +/- half_len (the two extremes the pin reaches)."""
    out = [(r_mid + half_len + half_w * math.cos(a), half_w * math.sin(a))
           for a in (-math.pi / 2 + math.pi * i / n for i in range(n + 1))]
    out += [(r_mid - half_len + half_w * math.cos(a), half_w * math.sin(a))
            for a in (math.pi / 2 + math.pi * i / n for i in range(n + 1))]
    return out


def _prism(bm, loops, z0, thick):
    """A flat plate from closed outlines, the first its edge and the rest holes through it, `thick` deep."""
    edges = []
    for lp in loops:
        edges += _loop_edges(bm, [bm.verts.new((x, y, z0)) for x, y in lp])
    res = bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True)
    _extrude_z(bm, [g for g in res["geom"] if isinstance(g, bmesh.types.BMFace)], thick)


def cup_bmesh(r, z1, depth, z0, n=40):
    """What is left of the metal under a countersink of radius r and `depth`: a plug from z0 to z1 with a cone sunk in its face."""
    bm = bmesh.new()
    ring = lambda rr, z: [bm.verts.new((rr * math.cos(TAU * i / n), rr * math.sin(TAU * i / n), z)) for i in range(n)]
    lo, hi, tip = ring(r, z0), ring(r, z1), bm.verts.new((0.0, 0.0, z1 - depth))
    bm.faces.new(lo[::-1])
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        bm.faces.new((hi[i], hi[j], tip))
    return bm


def squared(side, r_max=1e9, grow=0.0, n=16):
    """A square of `side`, its corners rounded off at `r_max` from the middle: a round bar filed to four flats.
    `grow` makes the hole for it that much larger all round."""
    h, r_max = side / 2 + grow, r_max + grow
    corner = [(h, h)] if r_max >= h * math.sqrt(2) else []
    if not corner:
        a0, a1 = math.acos(h / r_max), math.asin(h / r_max)
        corner = [(r_max * math.cos(a0 + (a1 - a0) * i / n), r_max * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    out = []
    for k in range(4):
        c, s = (1, 0, -1, 0)[k], (0, 1, 0, -1)[k]
        out += [(c * x - s * y, s * x + c * y) for x, y in corner]
    return out


def pin_travel(pin_r, offset, pin_radius, clearance=0.1):
    """(r_mid, half_len, half_w) of the slot a pin at pin_r on a gear whose axis stands `offset` away needs."""
    return pin_r, offset, pin_radius + clearance


def gear_bmesh(teeth, module, thick, profile="triangular", phase=0.0, bore_r=1.0,
               spokes=0, hub_r=None, rim_w=None, spoke_w=None, tip_r=None, root_r=None,
               spoke_angle0=0.0, slot=None, holes=(), bore=None, flats=()):
    """slot: (r_mid, half_len, half_w) of a radial slot along local +x for another gear's pin (pin_travel). A
    solid gear has it cut through the web; a spoked one through the spoke that lies along +x.
    holes: (x, y, r) bearings bored through whichever spoke they fall on.
    flats: (spoke angle, r_mid, along, across, depth) of a square-cornered recess sunk in the front of that spoke.
    bore: the outline of a hole that is not round (squared()), for a solid wheel on a squared arbor."""
    kw = {}
    if tip_r is not None:
        kw["tip_r"] = tip_r
    if root_r is not None:
        kw["root_r"] = root_r
    pts = _outline(profile, teeth, module, phase, **kw)
    n = len(pts)
    rp = module * teeth / 2
    rf = min(math.hypot(x, y) for x, y in pts)
    bm = bmesh.new()
    z0 = -thick / 2
    # rim / web: outline loop bridged to an inner loop of the same vertex count
    if (slot or bore) and not spokes:
        bore = bore or [(bore_r * math.cos(TAU * i / 32), bore_r * math.sin(TAU * i / 32)) for i in range(32)]
        _prism(bm, [pts, bore] + ([_slot_loop(*slot)] if slot else []), z0, thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm
    vo = [bm.verts.new((x, y, z0)) for x, y in pts]
    eo = _loop_edges(bm, vo)
    if spokes:
        rim_w = rim_w if rim_w is not None else max(2.0 * module, 0.08 * rp)
        r_in = rf - rim_w
    else:
        r_in = bore_r
    vi = _ring_verts(bm, r_in, n, z0, a0=math.atan2(pts[0][1], pts[0][0]))
    ei = _loop_edges(bm, vi)
    res = bmesh.ops.bridge_loops(bm, edges=eo + ei)
    _extrude_z(bm, res["faces"], thick)
    if spokes:
        hub_r = hub_r if hub_r is not None else max(bore_r + 2.0 * module, 0.12 * rp)
        hub_r = min(hub_r, r_in - 0.5)
        _annulus(bm, bore_r, hub_r, 48, thick, z0)
        spoke_w = spoke_w if spoke_w is not None else max(1.5 * module, 0.16 * rp)
        root = lambda hw: math.sqrt(max(0.0, hub_r ** 2 - hw ** 2)) - 0.2      # where a spoke this wide meets the round hub
        for k in range(spokes):
            ang = spoke_angle0 + TAU * k / spokes
            if slot and k == 0:                               # the slotted spoke: metal left either side of the slot
                hw = max(spoke_w / 2, slot[2] + 1.1)
                x0, x1 = root(hw), r_in + 0.2
                _prism(bm, [[(x0, -hw), (x1, -hw), (x1, hw), (x0, hw)], _slot_loop(*slot)], z0 + 0.02 * thick, 0.96 * thick)
                continue
            c, s = math.cos(ang), math.sin(ang)
            own = [(c * x + s * y, c * y - s * x, r) for x, y, r in holes]          # in the spoke's own frame
            own = [h for h in own if h[0] > 0 and abs(h[1]) < spoke_w / 2]
            sunk = [q for q in flats if math.cos(q[0] - ang) > 0.999]
            if own or sunk:
                x0, x1, hw = root(spoke_w / 2), r_in + 0.2, spoke_w / 2
                loops = [[(x0, -hw), (x1, -hw), (x1, hw), (x0, hw)]]
                loops += [[(x + r * math.cos(TAU * i / 40), y + r * math.sin(TAU * i / 40)) for i in range(40)] for x, y, r in own]
                loops += [[(r - a / 2, -w / 2), (r + a / 2, -w / 2), (r + a / 2, w / 2), (r - a / 2, w / 2)] for _, r, a, w, _ in sunk]
                _prism(bm, [[(c * x - s * y, s * x + c * y) for x, y in lp] for lp in loops], z0 + 0.02 * thick, 0.96 * thick)
                for _, r, a, w, d in sunk:                    # and the metal left under a recess
                    _box(bm, r - a / 2 - 0.02, r + a / 2 + 0.02, w / 2 + 0.02, z0 + 0.02 * thick, z0 + 0.98 * thick - d, ang)
                continue
            _box(bm, root(spoke_w / 2), r_in + 0.2, spoke_w / 2, z0 + 0.02 * thick, z0 + 0.98 * thick, ang)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def crown_bmesh(teeth, module, thick, r_mean=None, face_w=None, tooth_h=None, phase=0.0, bore_r=1.0, hub=None):
    """Contrate (crown) gear: a flat ring with triangular teeth standing on its face,
    pointing +Z. Used for a1 (input) and q1 (phase-ball drive). hub: (radius, length, side) of a boss behind the
    ring with a square hole right through both, the keyway of a1."""
    r_mean = r_mean if r_mean is not None else module * teeth / 2
    face_w = face_w if face_w is not None else 3.0 * module
    tooth_h = tooth_h if tooth_h is not None else 1.8 * module
    bm = bmesh.new()
    z0 = -thick / 2
    if hub:
        ring = lambda r: [(r * math.cos(TAU * i / 64), r * math.sin(TAU * i / 64)) for i in range(64)]
        _prism(bm, [ring(r_mean + face_w / 2 + 0.6 * module), squared(hub[2])], z0, thick)
        _prism(bm, [ring(hub[0]), squared(hub[2])], z0 - hub[1], hub[1] + 0.02)
    else:
        _annulus(bm, bore_r, r_mean + face_w / 2 + 0.6 * module, 64, thick, z0)
    r_in, r_out = r_mean - face_w / 2, r_mean + face_w / 2
    p = TAU / teeth
    for k in range(teeth):
        c = phase + k * p
        half = 0.42 * p                                   # base half-angle
        # triangular prism: base on the ring top, ridge at tooth_h
        base = [(r_in, c - half), (r_out, c - half), (r_out, c + half), (r_in, c + half)]
        vb = [bm.verts.new((r * math.cos(a), r * math.sin(a), z0 + thick)) for r, a in base]
        vt = [bm.verts.new((r * math.cos(c), r * math.sin(c), z0 + thick + tooth_h)) for r in (r_in, r_out)]
        bm.faces.new((vb[0], vb[1], vt[1], vt[0]))
        bm.faces.new((vb[3], vt[0], vt[1], vb[2]))
        bm.faces.new((vb[0], vt[0], vb[3]))
        bm.faces.new((vb[1], vb[2], vt[1]))
        bm.faces.new((vb[0], vb[3], vb[2], vb[1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bronze_material(name="Bronze"):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.80, 0.55, 0.25, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.38
    return mat


def make_gear(name, teeth, module, thick, profile="triangular", phase=0.0, bore_r=1.0,
              spokes=0, tip_r=None, root_r=None, kind="spur", collection=None, material=None,
              props=None, axis="Z", **kw):
    """axis: 'Z' (default, spur gears lying in XY), '+X' / '-X' for crown gears whose
    teeth must point along the local X axis (radial arbors such as a1 and q1)."""
    if kind == "contrate":
        bm = crown_bmesh(teeth, module, thick, phase=phase, bore_r=bore_r, hub=kw.get("hub"))
    else:
        bm = gear_bmesh(teeth, module, thick, profile, phase, bore_r, spokes, tip_r=tip_r, root_r=root_r, **kw)
    if axis in ("+X", "-X"):
        import mathutils
        rot = mathutils.Matrix.Rotation(math.radians(90 if axis == "+X" else -90), 4, "Y")
        bmesh.ops.transform(bm, matrix=rot, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    for poly in me.polygons:
        poly.use_smooth = False
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    ob.data.materials.append(material or bronze_material())
    ob["am_teeth"] = teeth
    ob["am_module"] = module
    ob["am_profile"] = profile
    ob["am_kind"] = kind
    for k, v in (props or {}).items():
        ob[k] = v
    return ob
