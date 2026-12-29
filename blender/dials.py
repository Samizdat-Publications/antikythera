"""Dials, plates, pointers, rings, hub and case for the built mechanism.

Runs AFTER build_all.py in the same session (needs the gear objects and MASTER):
    python tools/bl.py blender/dials.py 600

Every dial face is a flat mesh with planar UVs in mm so the textures from
tools/gen_dial_textures.py land exactly (see assets/textures/dials.json).
Pointer assembly offsets (am_role = pointer) are set by the web app from the
epoch calibration; here they sit at their gear's zero.
"""
from __future__ import annotations

import importlib
import json
import math
import os
import sys

import bmesh
import mathutils
import bpy

REPO = globals().get("REPO", r"C:\Users\stewa\Documents\Claude\Blender Tests\antikythera")
for p in (REPO + "\\python", REPO + "\\blender"):
    if p not in sys.path:
        sys.path.insert(0, p)
import mech.ratios as ratios     # noqa: E402
import mech.layout as layout     # noqa: E402
import mech.spiral as spiral     # noqa: E402
import gear_gen                  # noqa: E402
import structure                 # noqa: E402
for _m in (ratios, layout, spiral, gear_gen, structure):
    importlib.reload(_m)

TAU = 2 * math.pi
TEX = os.path.join(REPO, "assets", "textures")
DIALS = json.load(open(os.path.join(TEX, "dials.json"), encoding="utf-8"))
SPEC = ratios.load(os.path.join(REPO, "data", "gears.json"))
GEARS = {g["id"]: g for g in SPEC["gears"]}
# the z of every arbor a front output rides on: the gears, and the three pin-follower carriers
# (mercury_ptr, venus_ptr, true_sun_ptr), which are not gears but sit at their own depth on b1.
# Leaving the followers out put the Sun pointer 29.5 mm and Mercury and Venus 10 mm too far forward.
HOST_Z = {**{k: g["z"] for k, g in GEARS.items()}, **{f["id"]: f["z"] for f in SPEC.get("followers", [])}}
L = layout.solve_layout(SPEC)
R = ratios.solve(SPEC)
OBJ = bpy.data.objects
sc = bpy.context.scene

FRONT_PLATE_Z = SPEC["structure"]["front_plate_z"]      # mid-plane of the 1.5 mm front plate
BACK_PLATE_Z = SPEC["structure"]["back_plate_z"]
PLATE_W, PLATE_H = 174.0, 314.0    # the back plate, let into the case walls. At the front the case leaves 312 mm of height showing (Freeth et al. 2021, Fig. 1a)
FRONT_W = 2 * DIALS["dial_plate_half"]    # the front plate is as wide as it is tall, and the parapegma plates are as wide as it is (2021, Fig. S25)
BACK_SHOWN_W, BACK_SHOWN_H = 156.8, 300.7     # how much of the back plate its frame leaves showing, as measured on Freeth 2014, Fig. 9
PLATE_CY = -6.5
CATCH_SLIDE = 4.0         # how far a catch of the front plate slides back: its bolt reaches 3.8 mm behind the next plate
R_WINDOW = 2.95           # of the window in the Moon's cap; the ball in it is 3.0 in radius
# In Freeth's figures the back plate and its two dials are one flat sheet with the spirals cut in it (2014, Figs 4 and 11). Here the
# dials are parts of their own, so that they can carry their lettering, and are let into the plate until the faces are level
SHEET, GROOVE_D = 0.75, 0.6
WOOD_SPAN = 270.0             # mm of a board to the width of wood_case.png: its depth then fits between two of the picture's seams
CASE_W, CASE_H, CASE_D = 180.0, 330.0, FRONT_PLATE_Z - BACK_PLATE_Z + 21.0
# The Cosmos display is a set of flat rings on one level, flush with the Zodiac (2021 paper, Figs 5 to 7: a ring display does away
# with the parallax that hands at different depths have). Each ring stands on four arms from the front end of its own tube; the arms
# of an outer ring start further back, pass behind the rings inside it, and turn up to it at their ends
RING_Z = FRONT_PLATE_Z + 0.7                              # the back of the rings, 0.6 mm thick
ARM_STEP = 0.65
ARM_Z = {name: RING_Z - ARM_STEP * k for k, name in enumerate(("mercury", "venus", "true_sun", "mars", "jupiter", "saturn", "date"))}
UP = RING_Z - 33.2            # what stands in front of the rings was drawn for rings that ended at 33.2: it clears the beads on them
SUN_Z = 3.4                   # the Sun's ray, from the back of its ring: over the planets' stones, whose tops stand at 3.25
ROD_Z = -0.15                 # the Dragon Hand's rods, from the back of its disk: over the Sun's sphere, whose top stands at 4.8

# ----------------------------------------------------------------------------- helpers
def coll(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        sc.collection.children.link(c)
    return c


def obj_from_bmesh(name, bm, c, material=None, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    if parent:
        ob.parent = parent
    return ob


def image_material(name, albedo, bump=None, roughness=0.45, metallic=1.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(albedo, check_existing=True)
    tex.location = (-500, 300)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if bump:
        bt = nt.nodes.new("ShaderNodeTexImage")
        bt.image = bpy.data.images.load(bump, check_existing=True)
        bt.image.colorspace_settings.name = "Non-Color"
        bt.location = (-700, -100)
        # engraving is rougher than polished bronze
        nt.links.new(bt.outputs["Color"], bsdf.inputs["Roughness"])
        # the engraving relief: a real normal map (tools/gen_surface_maps.py derives it from the
        # bump), which the glTF exporter can export; a Bump node it cannot
        normal_png = bump.replace("_bump.png", "_normal.png")
        if os.path.exists(normal_png):
            nrm = nt.nodes.new("ShaderNodeTexImage")
            nrm.image = bpy.data.images.load(normal_png, check_existing=True)
            nrm.image.colorspace_settings.name = "Non-Color"
            nrm.location = (-700, -400)
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = 1.0
            nm.location = (-300, -400)
            nt.links.new(nrm.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        else:
            bn = nt.nodes.new("ShaderNodeBump")
            bn.inputs["Strength"].default_value = 0.35
            bn.inputs["Distance"].default_value = 0.15
            bn.location = (-300, -100)
            nt.links.new(bt.outputs["Color"], bn.inputs["Height"])
            nt.links.new(bn.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def ink_material(name, png):
    """Lettering on a clear ground: the ink where the picture has it, and nothing at all round it."""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.surface_render_method = "BLENDED"
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.8
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(png, check_existing=True)
    tex.location = (-500, 300)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    return mat


def lettering_bm(blocks, cy, z):
    """Flat pieces facing the back, one to a block of lettering on the sheet `gen_dial_textures.py` draws (`blocks`: mm
    from (0, cy) seen from the back, and where each lies on the sheet)."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for b in blocks:
        (x0, x1), (y0, y1), (u0, u1), (v0, v1) = b["x"], b["y"], b["u"], b["v"]
        corners = [(x0, y0, u0, v0), (x1, y0, u1, v0), (x1, y1, u1, v1), (x0, y1, u0, v1)]
        f = bm.faces.new([bm.verts.new((-x, cy + y, z)) for x, y, _, _ in corners])
        for lp, (_, _, u, v) in zip(f.loops, corners):
            lp[uv].uv = (u, v)
    return bm


def plain_material(name, rgb, metallic=1.0, roughness=0.4, emission=None):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    if emission:
        b.inputs["Emission Color"].default_value = (*emission, 1.0)
        b.inputs["Emission Strength"].default_value = 1.0
    return mat


def annulus_bm(r_in, r_out, n=256, thick=0.8, z0=0.0, uv_span=None, uv_centre=(0.0, 0.0)):
    """Flat annulus (or disc if r_in == 0) with planar UVs: u = (x - cx)/span + 0.5."""
    bm = bmesh.new()
    if r_in > 0:
        vo = [bm.verts.new((r_out * math.cos(TAU * i / n), r_out * math.sin(TAU * i / n), z0)) for i in range(n)]
        vi = [bm.verts.new((r_in * math.cos(TAU * i / n), r_in * math.sin(TAU * i / n), z0)) for i in range(n)]
        eo = [bm.edges.new((vo[i], vo[(i + 1) % n])) for i in range(n)]
        ei = [bm.edges.new((vi[i], vi[(i + 1) % n])) for i in range(n)]
        faces = bmesh.ops.bridge_loops(bm, edges=eo + ei)["faces"]
    else:
        vo = [bm.verts.new((r_out * math.cos(TAU * i / n), r_out * math.sin(TAU * i / n), z0)) for i in range(n)]
        faces = [bm.faces.new(vo)]
    res = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=verts, vec=(0, 0, thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv_span:
        uv = bm.loops.layers.uv.new("UVMap")
        cx, cy = uv_centre
        for f in bm.faces:
            for lp in f.loops:
                x, y, _ = lp.vert.co
                lp[uv].uv = ((x - cx) / uv_span + 0.5, (y - cy) / uv_span + 0.5)
    return bm


def box_bm(w, h, d, cx=0.0, cy=0.0, cz=0.0, uv_span=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    if uv_span:
        # a real box unwrap: each face takes the two axes it actually spans, so the grain keeps
        # its scale on all six. Projecting x across a board only 9 mm thick smeared its broad
        # faces into vertical streaks (see NOTES.md, 2026-09-18). Same rule as surface.py's
        # box_uvs, so a mesh that arrives here and one that is projected there agree.
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            n = f.normal
            for lp in f.loops:
                x, y, z = lp.vert.co
                if abs(n.z) >= 0.5:
                    u, v = x, y
                elif abs(n.x) >= abs(n.y):
                    u, v = y, z
                else:
                    u, v = x, z
                lp[uv].uv = (u / uv_span + 0.5, v / uv_span + 0.5)
    return bm


def carve(bm, cuts):
    """The board with each of the solids in `cuts` taken out of it."""
    c = bpy.context.scene.collection
    tools = [obj_from_bmesh(f"_cut_{i}", b, c) for i, b in enumerate(cuts)]
    ob = obj_from_bmesh("_board", bm, c)
    for t in tools:
        m = ob.modifiers.new("cut", "BOOLEAN")
        m.operation, m.solver, m.use_self, m.object = "DIFFERENCE", "EXACT", True, t
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    out = bmesh.new()
    out.from_mesh(me)
    for o in (ob, *tools):
        old = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(old)
    bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(out, verts=out.verts, dist=1e-4)
    return out


def board_cuts(side, axle, at):
    """What is let into a board of the case, whose middle is `at`: each plate in a groove, with 0.05 mm to spare all round, and
    through the right side the crank's axle. Beside the square plate the sides are open to the front, so that it lifts out when its
    catches are slid back (Freeth and Jones 2012, on how the machine is taken apart): it rests on a narrow step in the wood."""
    groove = lambda w, h, y, deep, z: box_bm(w + 0.1, h + 0.1, deep + 0.1, -at[0], y - at[1], z - at[2])
    cuts = [groove(PLATE_W, PLATE_H, PLATE_CY, 1.5, BACK_PLATE_Z), groove(FRONT_W, PLATE_H, PLATE_CY, 1.5, FRONT_PLATE_Z)]
    if side:                                                   # the Main Plate reaches only the two sides
        z0, z1 = FRONT_PLATE_Z - 0.8, (FRONT_PLATE_Z + BACK_PLATE_Z + CASE_D) / 2 + 1.0
        cuts.append(box_bm(FRONT_W + 0.1, FRONT_W + 0.3, z1 - z0, -at[0], -at[1], (z0 + z1) / 2 - at[2]))
        bpy.context.view_layer.update()
        mp = [OBJ["main_plate"].matrix_world @ mathutils.Vector(c) for c in OBJ["main_plate"].bound_box]
        (x0, x1), (y0, y1), (z0, z1) = ((min(p[i] for p in mp), max(p[i] for p in mp)) for i in range(3))
        cuts.append(groove(x1 - x0, y1 - y0, (y0 + y1) / 2, z1 - z0, (z0 + z1) / 2))
    if axle:
        bore = cylinder_bm(2.85, -9.0, 9.0, 48)
        bmesh.ops.rotate(bore, verts=bore.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(math.pi / 2, 3, "Y"))
        bmesh.ops.translate(bore, verts=bore.verts, vec=(0.0, axle.y - at[1], axle.z - at[2]))
        cuts.append(bore)
    return cuts


def board_bm(plans, grain, strip, flip=1, cuts=()):
    """A board of the case, from (outline seen from the front, back, front) for each thickness of it. `grain`: "x" or "y", the way
    the wood runs (up the v of wood_case.png). The picture is laid once along the board, so the grain is long, and across it about
    `strip`, the middle of a plank in the picture, so that no seam shows."""
    bm = bmesh.new()
    for plan, z0, z1 in plans:
        bm = merge(bm, flat_bm([plan], z1 - z0, z0))
    if cuts:
        bm = carve(bm, cuts)
    bm = gridded(bm, 9.0)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for lp in f.loops:                                     # v along the board on every face, u across it
            x, y, z = lp.vert.co
            along, across = (y, x) if grain == "y" else (x, y)
            lp[uv].uv = ((z if abs(f.normal.z) < 0.5 else across) / WOOD_SPAN + strip, flip * along / 345.0 + 0.5)
    return bm


def lathe_bm(profile, n=96, closed=False):
    """A turned part: the profile, (radius, z) points in order, spun about Z. Radius 0 closes on the axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((0.0, 0.0, z))] if r <= 0 else
             [bm.verts.new((r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), z)) for i in range(n)] for r, z in profile]
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for i in range(n):
            j = (i + 1) % n
            quad = [a[0]] if len(a) == 1 else [a[i], a[j]]
            quad += [b[0]] if len(b) == 1 else [b[j], b[i]]
            if len(quad) > 2:
                bm.faces.new(quad)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def flat_bm(loops, thick, z0=0.0):
    """A flat plate from closed outlines (the first its edge, the rest holes), from z0 to z0 + thick."""
    bm = bmesh.new()
    gear_gen._prism(bm, loops, z0, thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def circle(r, n=96, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n)) for i in range(n)]


def sheet_bm(add, cut, thick, z0=0.0, uv_span=None):
    """A flat sheet from z0 to z0 + thick: all that lies inside the outlines `add`, less what lies inside those of `cut`.
    The outlines may run across one another. Planar UVs over `uv_span`."""
    verts, faces = [], []
    for lp in [*add, *cut]:
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(lp, [*lp[1:], lp[0]])) < 0:
            lp = lp[::-1]
        faces.append(list(range(len(verts), len(verts) + len(lp))))
        verts += [mathutils.Vector(p) for p in lp]
    vs, _, tris, _, _, of = mathutils.geometry.delaunay_2d_cdt(verts, [], faces, 1, 1e-4)
    bm = bmesh.new()
    vs = [bm.verts.new((v.x, v.y, z0)) for v in vs]
    keep = [bm.faces.new([vs[i] for i in f]) for f, src in zip(tris, of) if min(src) < len(add) and max(src) < len(add)]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    gear_gen._extrude_z(bm, keep, thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv_span:
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for lp in f.loops:
                lp[uv].uv = (lp.vert.co.x / uv_span + 0.5, lp.vert.co.y / uv_span + 0.5)
    return bm


def small_hand_bm(reach, w, thick):
    """A hand of the small back dials: widest, `w`, a little behind its arbor and drawn out straight to a point at `reach`
    along +x (as the CT shows them; correction received on 28 November 2026). It sits on the end of its arbor, which has a
    slot across it. The shape is Freeth 2014, Fig. 11: rounded 3.7 mm behind the arbor, whose end is 2.8 mm across."""
    r, back = w / 2, 3.7 - w / 2                               # the round part, and how far its middle lies behind the arbor
    phi = math.acos(r / (reach + back))                        # where the straight sides leave it
    n = 40
    pts = [(reach, 0.0)] + [(r * math.cos(a) - back, r * math.sin(a)) for a in
                            (phi + (TAU - 2 * phi) * i / n for i in range(n + 1))]
    bm = flat_bm([pts], thick)
    lean = math.asin(0.3 / 1.4)                                # the slot is 0.6 mm wide
    for turn in (0.0, math.pi):
        half = [(1.4 * math.cos(a), 1.4 * math.sin(a)) for a in (turn + lean + (math.pi - 2 * lean) * i / 16 for i in range(17))]
        bm = merge(bm, flat_bm([half], 0.36, -0.35))
    return bm


def gridded(bm, step):
    """Cut a flat part into cells of about `step` mm. Ambient occlusion is baked at the vertices: a board or a
    plate with nothing but its corners takes the light of its corners, and those are under the frame."""
    for axis in (0, 1, 2):
        lo, hi = min(v.co[axis] for v in bm.verts), max(v.co[axis] for v in bm.verts)
        cells = max(1, round((hi - lo) / step))
        no = tuple(1.0 if a == axis else 0.0 for a in range(3))
        for c in range(1, cells):
            at = lo + (hi - lo) * c / cells
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4,
                                   plane_co=tuple(at * n for n in no), plane_no=no)
    return bm


def plate_with_hole_bm(w, h, hole_r, thick, cy=0.0, n=256):
    """Rectangular plate with a circular opening, extruded; planar UVs over the plate."""
    bm = bmesh.new()
    # rectangle loop with n vertices (perimeter subdivided)
    per = 2 * (w + h)
    rect = []
    for i in range(n):
        s = per * i / n
        if s < w:
            p = (-w / 2 + s, -h / 2)
        elif s < w + h:
            p = (w / 2, -h / 2 + (s - w))
        elif s < 2 * w + h:
            p = (w / 2 - (s - w - h), h / 2)
        else:
            p = (-w / 2, h / 2 - (s - 2 * w - h))
        rect.append(bm.verts.new((p[0], p[1] + cy, 0.0)))
    hole = [bm.verts.new((hole_r * math.cos(TAU * i / n), hole_r * math.sin(TAU * i / n), 0.0)) for i in range(n)]
    er = [bm.edges.new((rect[i], rect[(i + 1) % n])) for i in range(n)]
    eh = [bm.edges.new((hole[i], hole[(i + 1) % n])) for i in range(n)]
    faces = bmesh.ops.bridge_loops(bm, edges=er + eh)["faces"]
    res = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=verts, vec=(0, 0, thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cylinder_bm(r, z0, z1, n=48, r_in=0.0):
    return annulus_bm(r_in, r, n=n, thick=z1 - z0, z0=z0)


def sphere_bm(r, u=32, v=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    return bm


def stone_material(name, png, roughness):
    """A stone with a pattern in it (tools/gen_surface_maps.py). A saved blend may still hold the plain one of that name: it goes."""
    old = bpy.data.materials.get(name)
    if old and not any(n.type == "TEX_IMAGE" for n in old.node_tree.nodes):
        bpy.data.materials.remove(old)
    return image_material(name, os.path.join(TEX, png), roughness=roughness, metallic=0.0)


def bead_bm(r, back, u=32, v=16):
    """A round bead of radius r, flat behind: cut off half a millimetre under the ring's face, which is `back` from its middle.
    Its picture lies flat over it, as wide as the bead."""
    bm = sphere_bm(r, u, v)
    cut = back - 0.5
    if cut > -r:
        res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, 1), clear_inner=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x / (2 * r) + 0.5, lp.vert.co.y / (2 * r) + 0.5)
    return bm


def hand_bm(x0, tip, w, point, thick, z=0.0, ridge=0.25, both=False):
    """A hand along +x with parallel sides and a pointed end, as all three single hands are in Fig. 7: `point` is the length of
    the end, and the front rises by `ridge` to a line down the middle. `both`: the inner end is pointed too."""
    if both:
        mid = (x0 + tip) / 2
        bm = hand_bm(mid, tip, w, point, thick, z, ridge)
        tail = hand_bm(mid, tip, w, point, thick, z, ridge)
        for v in tail.verts:
            v.co.x = 2 * mid - v.co.x
        bmesh.ops.reverse_faces(tail, faces=tail.faces)
        bm = merge(bm, tail)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        inside = [f for f in bm.faces if all(abs(v.co.x - mid) < 1e-6 for v in f.verts)]
        bmesh.ops.delete(bm, geom=inside, context="FACES_ONLY")
        return bm
    bm = bmesh.new()
    rim = [(x0, -w / 2), (tip - point, -w / 2), (tip, 0.0), (tip - point, w / 2), (x0, w / 2)]
    lo, hi = [[bm.verts.new((x, y, h)) for x, y in rim] for h in (z, z + thick - ridge)]
    a, b = bm.verts.new((x0, 0.0, z + thick)), bm.verts.new((tip - point, 0.0, z + thick))
    bm.faces.new(lo[::-1])
    for i in range(5):
        j = (i + 1) % 5
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]) if j else (lo[4], lo[0], hi[0], a, hi[4]))
    for f in ((hi[0], hi[1], b, a), (hi[1], hi[2], b), (hi[2], hi[3], b), (hi[3], hi[4], a, b)):
        bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ridged_bm(half, h, peak):
    """The end of a clock hand: half its outline, (along, across) from the tip back to the root on the middle line, mirrored,
    thickest (h to each side) at `peak` on it and thin at the edge."""
    bm = bmesh.new()
    edge = half[1:-1]
    root, tip = half[-1], half[0]
    rim = [bm.verts.new((x, y, 0.0)) for x, y in [tip, *edge, root, *[(x, -y) for x, y in reversed(edge)]]]
    for z in (h, -h):
        top = bm.verts.new((peak, 0.0, z))
        for a, b in zip(rim, rim[1:] + rim[:1]):
            bm.faces.new((a, b, top) if z > 0 else (b, a, top))
    return bm


def pointer_bm(length, w0=2.2, w1=0.9, thick=0.8, hub_r=None, hub_z=0.0, z=0.0, tail=0.18, x0=0.0):
    """Tapered pointer along +X from x0 with a round hub; `tail` is a counterweight behind it,
    as a fraction of the length (0 for none)."""
    bm = bmesh.new()
    pts = [(-tail * length, -w0 * 0.55, z), (0.6 * length, -w0 / 2, z), (length, -w1 / 2, z), (length + 1.2, 0, z),
           (length, w1 / 2, z), (0.6 * length, w0 / 2, z), (-tail * length, w0 * 0.55, z)]
    pts = [(x + x0, y, zz) for x, y, zz in pts]
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=verts, vec=(0, 0, thick))
    if hub_r:
        hub = annulus_bm(0.0, hub_r, n=32, thick=thick * 1.6, z0=z - thick * 0.3)
        hub_me = bpy.data.meshes.new("_tmp_hub")
        hub.to_mesh(hub_me); hub.free()
        bm.from_mesh(hub_me)
        bpy.data.meshes.remove(hub_me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def merge(bm, other):
    me = bpy.data.meshes.new("_tmp")
    other.to_mesh(me); other.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    return bm


KEEP = {"MASTER", "Camera", "Sun", "Key", "Fill", "Rim"}


def clear_collection(name):
    """Remove decoration meshes from an earlier dials.py / build_all run, never the
    kinematic nodes (anything carrying am_id) or the scene rig."""
    c = bpy.data.collections.get(name)
    if c:
        for ob in list(c.objects):
            # kinematic nodes are build_all's, except the few dials.py makes itself (a saved blend keeps them)
            if ob.name in KEEP or ob.name == "arbor_su1_head" or ("am_id" in ob and not ob.name.startswith(("calendar_", "pin_"))):
                continue
            if ob.name.startswith(("ptr_", "ring_", "spoke_", "stone_", "tube_", "pillar_", "case_", "crank_",
                                   "pin_", "arbor_", "pipe_", "stud_", "collar_", "bracket_", "mean_sun_", "fixed_tube", "b1_disc", "d_plate", "main_plate", "strap", "circular_plate", "sub_plate", "spacer_", "rim_bracket_", "dragon_", "sun_ball", "sun_rays", "lunar_disc", "phase_axle", "opp_", "centre_disc", "moon_cap", "earth_dome", "thumb_catch", "date_hand", "bridge_k", "bush_b", "lug_k", "washer_", "calendar_", "catch_bolt",
                                   "front_plate", "back_plate", "back_inscriptions", "zodiac_ring", "parapegma", "back_upper",
                                   "back_lower")):
                bpy.data.objects.remove(ob, do_unlink=True)


def add_driver_loc_x(ob, expr, master):
    fc = ob.driver_add("location", 0)
    d = fc.driver
    d.type = "SCRIPTED"
    d.expression = expr
    v = d.variables.new()
    v.name = "y"; v.type = "SINGLE_PROP"; v.targets[0].id = master; v.targets[0].data_path = '["years"]'


# ----------------------------------------------------------------------------- build
def build():
    for n in ("Dials", "Pointers", "Frame", "Case"):
        clear_collection(n)
    c_dial, c_ptr, c_frame, c_case = coll("Dials"), coll("Pointers"), coll("Frame"), coll("Case")
    master = OBJ["MASTER"]
    bronze = gear_gen.bronze_material()
    plate_mat = plain_material("PlateBronze", (0.55, 0.38, 0.18), roughness=0.5)
    dark = plain_material("DarkBronze", (0.25, 0.17, 0.08), roughness=0.55)
    gold = plain_material("Gold", (1.0, 0.78, 0.35), roughness=0.25)
    silver = plain_material("MoonSilver", (0.9, 0.9, 0.92), roughness=0.3)
    black = plain_material("MoonBlack", (0.02, 0.02, 0.02), metallic=0.2, roughness=0.6)
    stones = {
        "mercury": stone_material("Turquoise", "stone_turquoise.png", roughness=0.35),
        "venus": stone_material("Lapis", "stone_lapis.png", roughness=0.3),
        "mars": stone_material("RedOnyx", "stone_onyx.png", roughness=0.3),
        "jupiter": plain_material("Crystal", (0.92, 0.92, 0.95), metallic=0.1, roughness=0.15),
        "saturn": plain_material("Obsidian", (0.05, 0.05, 0.06), metallic=0.2, roughness=0.2),
    }
    wood_path = os.path.join(TEX, "wood_case.png")
    wood = image_material("Wood", wood_path, roughness=0.6, metallic=0.0) if os.path.exists(wood_path) else plain_material("Wood", (0.30, 0.19, 0.10), metallic=0.0, roughness=0.65)

    dial_meta = {d["name"]: d for d in DIALS["dials"]}

    # ---- the front: a square plate with the dial opening, and the parapegma plates filling the rest of the
    # front above and below it (Freeth et al. 2021, Fig. 1a; correction received on 28 November 2026) --------
    # behind the calendar ring the plate goes on, thinner, and carries 365 small holes, one for each day: a pin on the back of the
    # ring stands in one of them, and the ring is moved back a hole every fourth year (2021 SI 6.4.2)
    cal_mid = 77.1                                            # the radius of the circle of holes, as measured on Fragment C
    day = [circle(0.35, 10, cal_mid * math.cos(TAU * k / 365 + TAU / 4), cal_mid * math.sin(TAU * k / 365 + TAU / 4)) for k in range(365)]
    bed = flat_bm([circle(80.6, 256), circle(DIALS["zodiac_r"][0] + 0.2, 192)] + day, 1.05)
    # under each catch a slot for the shaft that joins it to its bolt, as long as the bolt slides, and covered by the catch
    slots = [box_bm(2.1, 2.0 + CATCH_SLIDE + 0.1, 3.0, x, y * (72.0 - CATCH_SLIDE / 2), 0.75) for x in (-67.0, 67.0) for y in (-1, 1)]
    ob = obj_from_bmesh("front_plate", merge(gridded(carve(plate_with_hole_bm(FRONT_W, FRONT_W, 80.5, 1.5, n=128), slots), 9.0), bed),
                        c_frame, plate_mat)
    ob.location.z = FRONT_PLATE_Z - 0.75
    ob["am_role"] = "plate"
    fd = dial_meta["front_dial"]
    fmat = image_material("FrontDial", os.path.join(TEX, "front_dial.png"), os.path.join(TEX, "front_dial_bump.png"))
    zod = obj_from_bmesh("zodiac_ring", annulus_bm(*DIALS["zodiac_r"], 360, 1.0, 0.0, fd["span_mm"]), c_dial, fmat)
    zod.location.z = FRONT_PLATE_Z + 0.3
    zod["am_role"] = "dial"
    cal = obj_from_bmesh("calendar_ring", annulus_bm(*DIALS["calendar_r"], 360, 1.0, 0.0, fd["span_mm"]), c_dial, fmat)
    cal.location.z = FRONT_PLATE_Z + 0.35
    cal["am_role"] = "dial"
    cal["am_id"] = "calendar_ring"
    cal["am_rate"] = 0.0
    cal["am_rate_rel"] = 0.0
    cal["am_frame"] = "world"
    # the pin on its back, which stands in one of the holes behind it (2021 SI 6.4.2); gearGraph.ts sets it over the nearest hole
    pin = obj_from_bmesh("calendar_pin", merge(cylinder_bm(0.28, -0.95, 0.05, 16), cylinder_bm(0.6, -0.04, 0.05, 20)), c_dial, bronze, parent=cal)
    pin.location.y = cal_mid
    # four curved clips on the plate that hold the ring down and let it be lifted out (Fig. 7): 25 degrees of arc, 2 mm wide,
    # their lips 0.7 mm over the ring's edge, each with a tab at its middle
    def sector(r0, r1, half, n=24):
        a = [math.radians(-half + 2 * half * i / n) for i in range(n + 1)]
        return [(r1 * math.cos(t), r1 * math.sin(t)) for t in a] + [(r0 * math.cos(t), r0 * math.sin(t)) for t in reversed(a)]
    edge = DIALS["calendar_r"][1]
    for k in range(4):
        clip = merge(merge(flat_bm([sector(edge + 0.6, edge + 1.35, 12.6)], 0.8), flat_bm([sector(edge - 0.7, edge + 1.35, 12.6)], 0.6, 0.72)),
                     flat_bm([sector(edge + 1.3, edge + 2.9, 2.0, 6)], 0.7))
        cl = obj_from_bmesh(f"calendar_clip_{k}", clip, c_frame, bronze)
        cl.location.z = FRONT_PLATE_Z + 0.75
        cl.rotation_euler.z = TAU * (k + 0.5) / 4
        cl["am_role"] = "plate"
    for name, pl in DIALS["parapegma_plates"].items():
        pm = dial_meta[name]
        m = image_material(name.capitalize(), os.path.join(TEX, name + ".png"), os.path.join(TEX, name + "_bump.png"))
        bm = gridded(box_bm(FRONT_W, pl["y1"] - pl["y0"], 1.5, 0.0, (pl["y0"] + pl["y1"]) / 2 - pl["cy"], 0.0), 5.0)
        uv = bm.loops.layers.uv.verify()                       # planar, centred on the part of the plate that shows
        for f in bm.faces:
            for lp in f.loops:
                lp[uv].uv = (lp.vert.co.x / pm["span_mm"] + 0.5, lp.vert.co.y / pm["span_mm"] + 0.5)
        o = obj_from_bmesh(name, bm, c_dial, m)
        o.location = (0.0, pl["cy"], FRONT_PLATE_Z)
        o["am_role"] = "dial"

    # the four thumb catches at the corners of the dial (Fig. 7; the "little shields" of the Back Cover
    # Inscription may refer to them, 2021 SI 2.3), fixed to the front plate: round, with a rolled rim, a dished face and a
    # small circle turned in the middle of it. Radii as measured on the figure; how far they stand out is not given
    catch = [(0, 0), (4.95, 0), (5.3, 0.25), (5.45, 0.8), (5.35, 1.3), (5.05, 1.65), (4.65, 1.8), (4.2, 1.68), (3.9, 1.4), (3.75, 1.2),
             (2.5, 1.02), (1.25, 0.95), (1.22, 0.8), (1.08, 0.8), (1.05, 0.95), (0, 0.95)]
    for k in range(4):
        cx, cy = (67.0 if k in (0, 3) else -67.0), (72.0 if k < 2 else -72.0)
        tc = obj_from_bmesh(f"thumb_catch_{k}", lathe_bm(catch, 64), c_frame, plate_mat)
        tc.location = (cx, cy, FRONT_PLATE_Z + 0.75)
        tc["am_role"] = "plate"
        # behind each, a bolt that slides across the joint and holds the square plate to its neighbour, in a strap (Fig. S25)
        s, back = (1 if cy > 0 else -1), -0.02
        bolt = merge(box_bm(5.2, 18.0, 1.0, 0.0, s * 76.3, back - 0.5), box_bm(15.0, 2.8, 0.5, 0.0, s * 77.6, back - 1.27))
        for x in (-5.4, 5.4):
            bolt = merge(bolt, box_bm(4.2, 2.8, 1.02, x, s * 77.6, back - 0.51))
        bolt = merge(bolt, box_bm(2.0, 2.0, 1.5 - back, 0.0, cy, (1.5 + back) / 2))      # the shaft, through the plate to the catch
        cb = obj_from_bmesh(f"catch_bolt_{k}", bolt, c_frame, plate_mat)
        cb.location = (cx, 0.0, FRONT_PLATE_Z - 0.75)
        cb["am_role"] = "plate"

    # ---- back plate + spiral dials ----------------------------------------------------
    back = (("back_upper", "n", DIALS["spirals"]["metonic"]), ("back_lower", "g", DIALS["spirals"]["saros"]))
    dial_out, groove_end, slot = {}, {}, {}                    # each dial's edge, the plate round the end of its groove, and the groove
    for name, arb, sp in back:
        r0, pitch, turns, start = sp["r0"], sp["pitch"], sp["turns"], sp["start_deg"]
        on_plate = lambda pts, a=L[arb]: [(a.x - x, a.y + y) for x, y in pts]      # from the back view about the arbor to the plate seen from the front
        end = turns + spiral.overrun_turns(r0, pitch, turns)
        dial_out[name] = on_plate([spiral.point(r0, pitch, turns + k / 360, start, 0.12 - spiral.GROOVE / 2) for k in range(361)])
        slot[name] = on_plate(spiral.strip(r0, pitch, start, -0.6 / (TAU * r0), end, spiral.GROOVE / 2, soft=0.25))
        groove_end[name] = on_plate(spiral.strip(r0, pitch, start, turns - 0.004, end + 0.35 / (TAU * r0), spiral.GROOVE / 2 + 0.35, n=720))
    carry = [circle(1.05, 28, L[k].x, L[k].y) for k in ("n", "o", "cal", "g", "i")]      # the arbors that carry a hand on the back
    x0, x1, y0, y1 = -PLATE_W / 2, PLATE_W / 2, PLATE_CY - PLATE_H / 2, PLATE_CY + PLATE_H / 2
    whole = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    bm = merge(sheet_bm([whole], carry, 1.5 - SHEET, SHEET - 0.75),
               sheet_bm([whole], [*dial_out.values(), *groove_end.values()], SHEET, -0.75))
    bp = obj_from_bmesh("back_plate", gridded(bm, 6.0), c_frame, plate_mat)
    bp.location.z = BACK_PLATE_Z
    bp["am_role"] = "plate"
    # the eclipse inscriptions, in the two corners at the right of the lower dial: ink laid a hair above the plate, which it goes with
    ink = obj_from_bmesh("back_inscriptions", lettering_bm(DIALS["back_inscriptions"]["blocks"], L["g"].y, -0.9), c_frame,
                         ink_material("Inscriptions", os.path.join(TEX, "back_inscriptions.png")), parent=bp)
    ink["am_found"] = 1
    for name, arb, sp in back:
        md, other = dial_meta[name], next(k for k in slot if k != name)
        m = image_material(name.capitalize(), os.path.join(TEX, name + ".png"), os.path.join(TEX, name + "_bump.png"))
        here = lambda lp, a=L[arb]: [(x - a.x, y - a.y) for x, y in lp]
        # the groove is cut through the dial, and its floor carries the dark of the picture there. The two dials interlock where the
        # end of each groove reaches in against the other's edge (Freeth 2014, Fig. 9), so each gives way to the other's there
        bm = sheet_bm([here(dial_out[name]), here(groove_end[name])], [here(groove_end[other]), here(slot[name]), *map(here, carry)], SHEET, 0.0, md["span_mm"])
        bm = merge(gridded(bm, 8.0), sheet_bm([here(slot[name])], [], SHEET - GROOVE_D, GROOVE_D, md["span_mm"]))
        o = obj_from_bmesh(name + "_dial", bm, c_dial, m)
        o.location = (L[arb].x, L[arb].y, BACK_PLATE_Z - 0.75)            # its face level with the plate's
        o["am_role"] = "dial"

    # ---- what holds the wheels: arbors, pillars, Strap, Circular Plate, Main Plate ---------------
    structure.build({**globals(), "squared": gear_gen.squared}, SPEC, L, OBJ, c_frame, c_ptr, bronze, plate_mat, dark)

    # ---- central hub: nested output tubes -----------------------------------------------
    # Each tube starts at its own wheel or follower and ends at its ring. The nearer the middle, the further back it starts
    # (2021 SI 6.2.3). The Date tube stands on the front of the Circular Plate and steadies all the others.
    plate = SPEC["structure"]["circular_plate"]
    base = lambda gid: GEARS[gid]["z"] - GEARS[gid]["thick"] / 2
    foot = {f["id"]: f["z"] - f["thick"] / 2 for f in SPEC["followers"]}
    top = lambda name: ARM_Z[name] + 0.5
    tubes = [("b1", 10.5, 9.6, plate["z"] + plate["thick"] / 2 - 0.05, top("date")), ("sa86b", 9.2, 8.4, base("sa86b"), top("saturn")),
             ("ju65b", 8.0, 7.3, base("ju65b"), top("jupiter")), ("ma80b", 6.9, 6.2, base("ma80b"), top("mars")),
             ("true_sun_ptr", 5.8, 5.1, foot["true_sun_ptr"], top("true_sun")), ("venus_ptr", 4.8, 4.2, foot["venus_ptr"], top("venus")),
             ("mercury_ptr", 3.9, 3.3, foot["mercury_ptr"], top("mercury")), ("nod48", 3.1, 2.6, base("nod48"), 39.3 + UP),
             ("b0", 2.4, 1.9, SPEC["structure"]["mean_sun"]["bar_z0"] + 0.02, 41.5 + UP), ("b3", 1.7, 0.0, base("b3") - 0.15, 59.5 + UP)]      # the lunar arbor goes up to the dome on the cap
    for host, ro, ri, z0, z1 in tubes:
        h = OBJ[host]
        bm = cylinder_bm(ro, 0.0, z1 - z0, 32, r_in=ri)
        t = obj_from_bmesh("tube_" + host, bm, c_ptr, bronze, parent=h)
        t.location.z = z0 - h.location.z if h.parent is None else z0 - HOST_Z.get(host, 0.0)
        t["am_role"] = "tube"

    # ---- the Cosmos display (Freeth et al. 2021, Fig. 7) -----------------------------------
    # From the centre: the dome of the Earth on a raised central disc, the Moon pointer with its phase
    # ball, then rings for Mercury, Venus, the true Sun, Mars, Jupiter, Saturn and the date, each on
    # its own tube, at the radii of the paper's figure (FRONT_RINGS in tools/gen_dial_textures.py,
    # carried in dials.json). The rings lie on one level; above them the true Sun's ray, the Dragon Hand,
    # the central disc and the Moon pointer.
    def front_z(host):
        return HOST_Z.get(host, 0.0)

    RINGS = DIALS["front_rings"]
    tube_r = {host: ro for host, ro, _ri, _z0, _z1 in tubes}
    rmat = image_material("FrontRings", os.path.join(TEX, "front_rings.png"), os.path.join(TEX, "front_rings_bump.png"))
    span_r = dial_meta["front_rings"]["span_mm"]
    zod_in = DIALS["zodiac_r"][0]
    cal_in, cal_out = DIALS["calendar_r"]

    def arms(name, host, parent):
        """The four arms of a ring (Figs 5c, 5d and 6f), in the ring's own coordinates: out from the tube, then up to the ring."""
        r0, r1, z, w = tube_r[host] - 0.3, RINGS[name][0] + 1.3, ARM_Z[name] - RING_Z, 3.4
        bm = bmesh.new()
        for k in range(4):
            arm = box_bm(r1 - r0, w, 0.5, (r0 + r1) / 2, 0.0, z + 0.25)
            if z < -0.1:
                arm = merge(arm, box_bm(0.8, w, 0.05 - z, r1 - 0.4, 0.0, (z + 0.05) / 2))
            bmesh.ops.rotate(arm, verts=arm.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(TAU * k / 4, 3, "Z"))
            bm = merge(bm, arm)
        return obj_from_bmesh("spoke_" + name, bm, c_ptr, bronze, parent=parent)

    # the narrow date ring on b1, with a short Date pointer out over the calendar
    ri, ro = RINGS["date"]
    o = obj_from_bmesh("ptr_date", annulus_bm(ri, ro, 256, 0.6, 0.0, span_r), c_ptr, rmat, parent=OBJ["b1"])
    o.location.z = RING_Z
    o["am_role"] = "pointer"; o["am_pointer"] = "date"
    x0 = ro - 2.0                                          # it lies on the ring and passes over the Zodiac to the calendar
    bm = hand_bm(x0, cal_in + 1.4, 1.6, 3.0, 0.55, z=0.72, ridge=0.2)      # its tip among the days, short of the names (Fig. 7)
    obj_from_bmesh("date_hand", merge(bm, box_bm(1.6, 1.6, 0.3, x0 + 0.9, 0.0, 0.65)), c_ptr, bronze, parent=o)
    arms("date", "b1", o)
    # planet rings, each with its stone at local +x and, for the superior planets, a smaller marker
    # opposite for opposition; scale marks and index letters are in the ring texture
    for host, name in (("sa86b", "saturn"), ("ju65b", "jupiter"), ("ma80b", "mars"), ("venus_ptr", "venus"), ("mercury_ptr", "mercury")):
        h = OBJ[host]
        ri, ro = RINGS[name]
        r = (ri + ro) / 2
        ring = obj_from_bmesh(f"ring_{name}", annulus_bm(ri, ro, 256, 0.6, 0.0, span_r), c_ptr, rmat, parent=h)
        ring.location.z = RING_Z - front_z(host)
        ring["am_role"] = "pointer"; ring["am_pointer"] = name
        arms(name, host, ring)
        # a round stone, the "little sphere" of the inscription, standing in a hole in the ring (Figs 5, 6f and 7)
        stone = obj_from_bmesh(f"stone_{name}", bead_bm(1.8, -0.85), c_ptr, stones[name], parent=ring)
        stone.location = (r, 0.0, 0.6 + 0.85)
        if name in ("mars", "jupiter", "saturn"):
            opp = obj_from_bmesh(f"opp_{name}", bead_bm(0.9, -0.4, 20, 10), c_ptr, stones[name], parent=ring)
            opp.location = (-(ri + 0.27 * (ro - ri)), 0.0, 0.6 + 0.4)              # low on the ring, its letter over it
    # the true Sun ring: the Age of the Moon scale and the eclipse-limit triangles (in the texture),
    # the "little golden sphere" on the ring and its pointer, a ray that lies just over the rings
    # so that it reads every one's scale marks and runs out to the Zodiac
    ts = OBJ["true_sun_ptr"]
    ri, ro = RINGS["true_sun"]
    ring = obj_from_bmesh("ring_true_sun", annulus_bm(ri, ro, 256, 0.6, 0.0, span_r), c_ptr, rmat, parent=ts)
    ring.location.z = RING_Z - HOST_Z["true_sun_ptr"]
    ring["am_role"] = "pointer"; ring["am_pointer"] = "true_sun"
    arms("true_sun", "true_sun_ptr", ring)
    # its inner end runs to the inner edge of Mercury's ring and is pointed as well (Fig. 7)
    ray = obj_from_bmesh("ptr_true_sun", hand_bm(RINGS["mercury"][0] + 0.1, zod_in + 2.0, 1.5, 3.3, 0.6, both=True), c_ptr, gold, parent=ring)
    ray.location.z = SUN_Z                                # over the stones, and over the Date hand, which stands at almost the same angle all year
    ray["am_role"] = "pointer"
    ball = obj_from_bmesh("sun_ball", bead_bm(2.3, -1.9, 40, 20), c_ptr, gold, parent=ring)
    ball.location = ((ri + ro) / 2, 0.0, 0.6 + 1.9)
    # the sunburst round the sphere in Fig. 7: a collar with sixteen points, two of them along the ray
    star = [((4.4 if i % 2 == 0 else 2.85) * math.cos(math.pi * i / 16), (4.4 if i % 2 == 0 else 2.85) * math.sin(math.pi * i / 16)) for i in range(32)]
    sr = obj_from_bmesh("sun_rays", flat_bm([star, circle(2.1, 32)], 0.3), c_ptr, gold, parent=ring)
    sr.location = ((ri + ro) / 2, 0.0, SUN_Z + 0.02)
    # the Dragon Hand on the nodes tube: head (the ascending node) at +x, tail opposite
    nd = OBJ["nod48"]
    tip = zod_in + 2.0                                     # both ends reach the Zodiac's degree marks
    # a round disk with a hole for the mean Sun's tube, which comes up through it, and a round bronze rod out to each side, let
    # into the back of the disk (Figs 5b, 6f). The two ends are silver and unlike, so that the nodes can be told apart (Fig. 7):
    # the Head a barbed point, the Tail a feathered one.
    hub, r_rod = 0.56 * (RINGS["mercury"][0] - 0.5), 0.8
    bm = merge(flat_bm([circle(hub, 96), circle(2.45, 40)], 0.7), cylinder_bm(3.6, 0.65, 0.95, 40, r_in=2.45))
    for turn, end in ((0.0, 3.6), (math.pi, 7.2)):
        rod = cylinder_bm(r_rod, hub - 9.0, tip - end, 20)
        bmesh.ops.rotate(rod, verts=rod.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(math.pi / 2, 3, "Y"))
        bmesh.ops.rotate(rod, verts=rod.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(turn, 3, "Z"))
        bmesh.ops.translate(rod, verts=rod.verts, vec=(0.0, 0.0, ROD_Z))
        bm = merge(bm, rod)
    o = obj_from_bmesh("ptr_dragon", bm, c_ptr, bronze, parent=nd)
    o.location.z = 39.2 + UP - GEARS["nod48"]["z"]
    o["am_role"] = "pointer"; o["am_pointer"] = "nodes"
    for name, turn, half, peak in (("dragon_head", 0.0, [(0.0, 0.0), (-5.8, 2.6), (-4.4, 0.0)], -3.5),          # half outlines, from the tip back
                                   ("dragon_tail", math.pi, [(0.0, 0.0), (-2.4, 0.9), (-4.1, 0.9), (-2.7, 2.5), (-5.6, 1.5), (-7.2, 0.9), (-8.5, 0.0)], -6.2)):
        end = obj_from_bmesh(name, ridged_bm(half, 0.95, peak), c_ptr, silver, parent=o)
        end.location = (tip * math.cos(turn), 0.0, ROD_Z)
        end.rotation_euler.z = turn
    # The centre (2021 paper and SI 6.2.4, 6.2.6, Fig. 7): the mean Sun comes up the tube next to the lunar arbor
    # to b0, which turns the crown gear q1 of the lunar phase device. All of it is inside the Moon phase cap, a
    # deep round box on the lunar arbor: b0, q1 and the arbor that turns the ball are behind the cap's face, the
    # half silver, half black Moon shows in a round window near its edge, and the Moon pointer is fixed to the
    # cap's rim (correction received on 28 November 2026: the pointer is no extension of the ball's axis). The
    # Earth's dome stands at the middle of the cap.
    mp = OBJ["b3"]
    q1 = OBJ["q1"]
    z_arm = GEARS["q1"]["z"]                               # q1's axle height
    z_b3 = GEARS["b3"]["z"]
    r_ball = 28.0                                          # near the edge of the cap, as in Fig. 7
    r_cap = RINGS["mercury"][0] - 0.5
    z0, z1, face = 40.2 + UP, 48.3 + UP, 0.5                         # the cap's back edge and face, and the face's thickness
    # the Moon pointer: silver, from the cap's rim out to the Zodiac, on the lunar arbor
    x0 = r_cap - 0.4
    ptr = merge(hand_bm(x0, zod_in + 2.0, 2.0, 5.8, 0.9, z=-0.6, ridge=0.4),
                box_bm(2.6, 3.6, 1.7, r_cap + 0.6, 0.0, -0.2))         # the foot it is fixed to the rim by
    o = obj_from_bmesh("ptr_moon", ptr, c_ptr, silver, parent=mp)
    o.location.z = z_arm - 0.4 - z_b3
    o["am_role"] = "pointer"; o["am_pointer"] = "moon"
    up = o.location.z + z_b3                               # world height of the pointer's own origin
    # the cap moves under the pointer, so the pointer's setting carries the window round with the ball
    wall = lathe_bm([(r_cap, z0 - up), (r_cap, z1 - 0.7 - up), (r_cap - 0.7, z1 - up), (r_cap - 1.6, z1 - up),
                     (r_cap - 1.6, z0 - up)], 160, closed=True)
    # The window is a little narrower than the ball, whose middle lies behind it: from the front nothing shows round the ball, and its
    # arbor stays hidden behind the cap (correction received on 28 November 2026)
    lid = flat_bm([circle(r_cap - 1.6, 160), circle(R_WINDOW, 48, r_ball), circle(10.0, 48)], face, z1 - face - up)
    lip = annulus_bm(R_WINDOW, R_WINDOW + 0.6, 48, 0.3, z1 - up)
    bmesh.ops.translate(lip, verts=lip.verts, vec=(r_ball, 0.0, 0.0))
    # its back, a plate with a hole for the tubes, and on that a spacer round three quarters of a turn that keeps it steady against the
    # next hand, the Dragon's: the mark where one was soldered survives on the back of the device (2021 SI 5.5.2, Fig. S16d)
    floor = flat_bm([circle(r_cap - 1.6, 160), circle(2.9, 48)], 0.6, z0 - up)
    bow = [math.radians(45 + 270 * i / 54) for i in range(55)]
    spacer = flat_bm([[(5.6 * math.cos(a), 5.6 * math.sin(a)) for a in bow] + [(4.2 * math.cos(a), 4.2 * math.sin(a)) for a in bow[::-1]]], 0.27, z0 - 0.27 - up)
    cap = obj_from_bmesh("moon_cap", merge(merge(merge(wall, lid), lip), merge(floor, spacer)), c_ptr, plate_mat, parent=o)
    cap["am_role"] = "pointer"
    r_dome, z_dome = 12.0, z1                                   # half a ball on the cap's face, of the radius it has in Fig. 7
    a_lo = math.asin((z1 - 0.3 - z_dome) / r_dome)
    arc = [a_lo + (math.pi / 2 - a_lo) * i / 24 for i in range(25)]
    shell = [(r_dome * math.cos(a) if i < 24 else 0.0, z_dome + r_dome * math.sin(a) - z_b3) for i, a in enumerate(arc)]
    inner = [((r_dome - 0.8) * math.cos(a) if i < 24 else 0.0, z_dome + (r_dome - 0.8) * math.sin(a) - z_b3) for i, a in enumerate(arc)]
    dome = obj_from_bmesh("earth_dome", lathe_bm(shell + inner[::-1], 72, closed=True), c_ptr, bronze, parent=mp)
    for poly in dome.data.polygons:
        poly.use_smooth = True
    dome["am_role"] = "pointer"
    # q1 moves under the Moon pointer, so the pointer's setting carries it round with the ball; b0 is round,
    # so q1 meets it wherever it stands. Its rate is still relative to the lunar arbor.
    qx = q1.location.x
    q1.parent = o
    q1.matrix_parent_inverse.identity()
    q1.location = (qx, 0.0, 0.4)
    arm = obj_from_bmesh("phase_axle", cylinder_bm(0.75, 0.0, r_ball - qx, 20), c_ptr, gold, parent=q1)
    arm.rotation_euler.y = math.radians(90)
    arm["am_role"] = "pointer"
    ball = OBJ["moon_ball"]                                # half silver, half black; turned by q1 (gearGraph.ts sets its phase)
    ball.parent = q1
    ball.matrix_parent_inverse.identity()
    ball.location = (r_ball - qx, 0.0, 0.0)
    ball.rotation_euler = (0.0, 0.0, 0.0)
    for key in ("am_id", "am_kind", "am_rate", "am_rate_rel", "am_frame"):
        if key in ball:
            del ball[key]
    ball["am_role"] = "pointer"
    for poly in ball.data.polygons:                        # black half on local +y
        poly.material_index = 1 if poly.center.y > 0 else 0
    # The crank, on a1's axle outside the case. No trace of it survives. A knob a few millimetres across was too
    # small to turn the machine by (correction received on 28 November 2026), so this is a small crank: an arm
    # of 24 mm with a turned wooden grip.
    a1 = OBJ["a1"]
    out = CASE_W / 2 - a1.location.x                       # the case's right face, on a1's own axis
    key = SPEC["structure"]["a1_hub"]                      # its end is square, in the keyway of a1 (2021 SI Figs S10b, S11b)
    end = GEARS["a1"]["thick"] / 2 + key["length"]
    axle = obj_from_bmesh("crank_axle", merge(flat_bm([gear_gen.squared(key["key"] - 0.06)], end + 0.3 + GEARS["a1"]["thick"] / 2, -GEARS["a1"]["thick"] / 2),
                                              cylinder_bm(2.7, end + 0.2, out + 6.2, 32)), c_case, bronze, parent=a1)
    axle.rotation_euler.y = math.radians(90)
    collar = obj_from_bmesh("case_crank_collar", merge(cylinder_bm(7.0, -0.5, 1.2, 48, r_in=2.85), cylinder_bm(4.4, 1.2, 2.6, 40, r_in=2.85)), c_case, bronze)
    collar.rotation_euler.y = math.radians(90)
    collar.location = (CASE_W / 2, a1.location.y, a1.location.z)
    collar["am_role"] = "case"
    r_arm, r_hub, r_end = 24.0, 4.4, 3.2                   # the arm lies along local +y, its thickness along the axle
    lean = math.asin((r_hub - r_end) / r_arm)              # the straight sides touch the hub's and the end's rounds
    a_hub = [math.pi / 2 - lean + (math.pi + 2 * lean) * i / 28 for i in range(29)]
    a_end = [-math.pi / 2 + lean + (math.pi - 2 * lean) * i / 20 for i in range(21)]
    outline = [(r_hub * math.cos(a), r_hub * math.sin(a)) for a in a_hub] + [(r_arm + r_end * math.cos(a), r_end * math.sin(a)) for a in a_end]
    arm_bm = merge(flat_bm([outline], 2.4), cylinder_bm(3.0, 2.4, 3.6, 32))
    stand = mathutils.Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))        # (along, across, up) -> (y, z, x)
    bmesh.ops.transform(arm_bm, matrix=stand.to_4x4(), verts=arm_bm.verts)
    crank = obj_from_bmesh("crank_arm", arm_bm, c_case, bronze, parent=a1)
    crank.location.x = out + 3.2
    grip = [(0.0, 0.0), (2.6, 0.0), (3.1, 0.8), (3.0, 2.2), (3.9, 6.5), (4.4, 11.5), (4.1, 16.5), (3.2, 20.5), (1.8, 22.3), (0.0, 22.8)]
    grip_bm = lathe_bm(grip, 40)
    uv = grip_bm.loops.layers.uv.new("UVMap")              # a clean strip of the wood, its grain along the grip
    for f in grip_bm.faces:
        for lp in f.loops:
            x, y, z = lp.vert.co
            lp[uv].uv = (0.70 + 0.05 * (y if abs(f.normal.x) > abs(f.normal.y) else x) / 4.4, 0.3 + z / 90.0)
    handle = obj_from_bmesh("crank_knob", grip_bm, c_case, wood, parent=a1)
    for poly in handle.data.polygons:
        poly.use_smooth = True
    handle.rotation_euler.y = math.radians(90)
    handle.location = (out + 5.6, r_arm, 0.0)

    # ---- back pointers with spiral follower pins -----------------------------------------
    spirals = DIALS["spirals"]
    for pid, host, sp, rate in (("metonic", "n1", spirals["metonic"], R["n1"]), ("saros", "g1", spirals["saros"], R["g1"])):
        h = OBJ[host]
        # The pointer is a bar of fixed length and the same width throughout that slides through a guide on its
        # arbor (Freeth 2014, Fig. 4). It ends at its follower pin, which rides in the spiral groove: the pin marks
        # the turn being read and the month is the cell just outside it, which nothing covers (correction received on
        # 28 November 2026). The other end runs past the hub. The guide turns with the arbor; the bar rides on the pin.
        # Bar 4.2 by 2.2 mm (Freeth and Jones 2012, 2.8). The guide as in Freeth 2014, Figs 4 and 11: a plate 14.0 by 10.0 mm with
        # a round boss of 3.5 mm radius on it and at each end an upright plate, 1.65 mm thick, with a square hole for the bar.
        guide = merge(box_bm(14.0, 10.0, 0.5, 0.0, 0.0, 4.25), cylinder_bm(3.5, 2.8, 4.01, 40))
        frame = flat_bm([[(0.1, -5.0), (4.0, -5.0), (4.0, 5.0), (0.1, 5.0)], [(0.45, -2.16), (2.8, -2.16), (2.8, 2.16), (0.45, 2.16)]], 1.65, -0.825)
        bmesh.ops.transform(frame, matrix=mathutils.Matrix(((0, 0, 1), (0, 1, 0), (1, 0, 0))).to_4x4(), verts=frame.verts)      # (up, across, along) -> (z, y, x)
        for x in (-6.175, 6.175):
            one = frame.copy()
            bmesh.ops.translate(one, verts=one.verts, vec=(x, 0.0, 0.0))
            guide = merge(guide, one)
        frame.free()
        bmesh.ops.recalc_face_normals(guide, faces=guide.faces)
        o = obj_from_bmesh("ptr_" + pid, gridded(guide, 1.6), c_ptr, bronze, parent=h)
        o.location.z = BACK_PLATE_Z - 5.8 - GEARS[host]["z"]
        o["am_role"] = "pointer"; o["am_pointer"] = pid
        # At its end the bar turns down in a foot as wide as itself, 0.84 mm short of the middle of the groove, which bears the pin on
        # a tongue no wider than the pin: seen from the back nothing else reaches the groove (Figs 4 and 11)
        pin = obj_from_bmesh("pin_" + pid, merge(cylinder_bm(0.45, 3.4, 5.4, 16), box_bm(0.9, 0.9, 1.2, -0.45, 0.0, 4.0)), c_ptr, dark, parent=o)
        length = sp["r0"] + sp["pitch"] * sp["turns"] + 7.8    # 74.4 mm for the lower one, as in Fig. 4: still through the guide at the last turn
        bar = obj_from_bmesh("ptr_" + pid + "_bar", gridded(merge(box_bm(length, 4.2, 2.2, -0.84 - length / 2, 0.0, 1.63), box_bm(0.8, 4.2, 2.0, -1.24, 0.0, 3.7)), 2.1), c_ptr, bronze, parent=pin)
        bar["am_role"] = "pointer"
        # the follower slides along the pointer as the groove takes it (mech/spiral.py): outward through the half of the dial
        # struck from the second centre, and not at all through the half struck from the pointer's own arbor. Turns made =
        # -rate*y (the rate is negative). The web adds the turns made at the epoch (gearGraph.ts).
        turns = sp["turns"]
        made, half = f"({-float(rate)!r}*y%{turns})", sp["pitch"] / 2
        round_ = f"6.2831853*min({made}%1,.5)"
        expr = f"sqrt(({sp['r0'] + half:.5g}+{sp['pitch']}*({made}//1))**2-({half}*sin({round_}))**2)-{half}*cos({round_})"
        assert len(expr) < 256, len(expr)                  # as much as a driver takes
        for y in (0.0, 1.1, 2.9, 7.77, 13.3, 17.9):
            assert abs(eval(expr, {"y": y, "min": min, "sqrt": math.sqrt, "sin": math.sin, "cos": math.cos})
                       - spiral.groove(sp["r0"], sp["pitch"], -float(rate) * y % turns)) < 1e-3
        add_driver_loc_x(pin, expr, master)
        pin["am_coupling"] = json.dumps({"type": "spiral", "rate": float(rate), "turns": turns, "r0": sp["r0"], "pitch": sp["pitch"]})
        pin["am_id"] = "pin_" + pid
        pin["am_order"] = 40
        pin["am_frame"] = host
    # each subsidiary pointer ends well inside its dial's rim, short of the numerals (Freeth 2014, Fig. 11; Freeth et al. 2021,
    # Fig. 1a). The Exeligmos's survives: 5.4 mm across and 1.0 thick (Freeth and Jones 2012, 2.8); the other two are made like it
    for pid, host in (("games", "o1"), ("callippic", "cal1"), ("exeligmos", "i1")):
        h, reach = OBJ[host], 0.795 * DIALS["subdial_r"][pid]
        o = obj_from_bmesh("ptr_" + pid, small_hand_bm(reach, 5.4, 1.0), c_ptr, bronze, parent=h)
        o.location.z = BACK_PLATE_Z - 2.45 - GEARS[host]["z"]
        o["am_role"] = "pointer"; o["am_pointer"] = pid

    # ---- wooden case ----------------------------------------------------------------------
    t = 9.0
    zc = (FRONT_PLATE_Z + BACK_PLATE_Z) / 2
    # Four boards joined at a mitre (Freeth et al. 2021, Figs 1a and S25), the grain up the sides and across the top and bottom
    # (correction received on 28 November 2026). Behind the back plate they are thicker and hold it: they leave as much of it showing
    # round its two dials as Freeth 2014, Fig. 9 draws, so that the dials go right up to the edge on all four sides (correction
    # received on the same day)
    ow, oh = CASE_W / 2, CASE_H / 2
    iw, ih = ow - t, oh - t
    sw, sh = BACK_SHOWN_W / 2, BACK_SHOWN_H / 2
    z0, z1, zp = -CASE_D / 2, CASE_D / 2, BACK_PLATE_Z - 0.75 - zc         # the back edge, the front edge, the back face of the plate
    for name, sx, sy, grain, strip, flip in (("case_left", -1, 0, "y", 0.75, 1), ("case_right", 1, 0, "y", 0.75, -1),
                                             ("case_top", 0, 1, "x", 0.25, 1), ("case_bottom", 0, -1, "x", 0.25, -1)):
        cx, cy = sx * (ow - t / 2), sy * (oh - t / 2)
        def plan(a, b):                                        # a board between two corners of the case, in its own coordinates
            (ax, ay), (bx, by) = a, b
            q = [(sx * ax, -ay), (sx * bx, -by), (sx * bx, by), (sx * ax, ay)] if sx else [(-ax, sy * ay), (-bx, sy * by), (bx, sy * by), (ax, sy * ay)]
            return [(x - cx, y - cy) for x, y in q]
        cuts = board_cuts(bool(sx), a1.location if name == "case_right" else None, (cx, PLATE_CY + cy, zc))
        o = obj_from_bmesh(name, board_bm([(plan((ow, oh), (iw, ih)), z0, z1), (plan((iw, ih), (sw, sh)), z0, zp)], grain, strip, flip, cuts), c_case, wood)
        o.location = (cx, PLATE_CY + cy, zc)
        o["am_role"] = "case"

    # placeholder pointer bars from build_all are superseded
    for ob in list(bpy.data.objects):
        if ob.name.startswith("ptr_") and "am_role" not in ob:
            bpy.data.objects.remove(ob, do_unlink=True)
    for name in ("moon_ball",):
        if name in OBJ:
            OBJ[name]["am_role"] = "pointer"
    twice = [ob.name for ob in bpy.data.objects if ob.name[-4:-3] == "." and ob.name[-3:].isdigit()]
    assert not twice, f"left over from an earlier run, add them to clear_collection: {twice}"
    return {"dials": [d["name"] for d in DIALS["dials"]], "objects": len(bpy.data.objects)}


result = build()
