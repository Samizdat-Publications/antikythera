"""Everything that holds the wheels: arbors, pipes, studs, the fixed tube, pillars, Strap, Circular Plate and Main Plate.

Called by dials.py, which passes its own helpers in. Every size that comes from the paper is in data/gears.json under
"structure" (Freeth et al. 2021, SI 5.2, 5.3, 6.2.2, 6.2.5 to 6.3 and Figs S12, S14, S22, S23); what is only ours, such as
the thickness of an arbor nobody has found, is a number here.

Roles, which both sites read: "arbor" stays with the wheel it carries; "frame_b1" and "plate_b1" ride on the main wheel and
lift away with the plates when the machine is opened; "plate" is fixed to the case.
"""
from __future__ import annotations

import math

import bmesh
import mathutils

TAU = 2 * math.pi

# What there is something left of in the fragments, by the start of its name; every other support is proposed. The sites
# read it as `am_found` when they show only what survives (2021 SI 5.2 and 5.3 for Fragments A and D).
FOUND = ("pillar_", "b1_disc", "mean_sun_block", "bracket_foot", "fixed_tube", "main_plate", "d_plate", "arbor_ve3", "disk_venus",
         "arbor_c", "arbor_d", "arbor_l", "arbor_m", "arbor_n", "arbor_o", "arbor_p", "arbor_f", "arbor_g", "arbor_h", "arbor_i",
         "arbor_e", "pipe_e", "collar_e", "stud_k", "pipe_b")
NOT_FOUND = ("arbor_cal", "arbor_me", "arbor_nodes")


def found(name):
    return name.startswith(FOUND) and not name.startswith(NOT_FOUND)


def mark(objects):
    """Say of every support, and of the followers and disks built with the wheels, whether any of it was found."""
    for ob in objects:
        if ob.get("am_role") in ("arbor", "frame_b1", "plate_b1", "plate") or ob.name.startswith(("disk_", "arbor_")) or ob.name.endswith(("_ptr_rod", "_ptr_pin")):
            ob["am_found"] = 1 if found(ob.name) or ob.name in ("front_plate", "back_plate") else 0


def build(H, spec, L, OBJ, c_frame, c_ptr, bronze, plate_mat, dark):
    obj, flat, circle, cyl, box, merge = (H[k] for k in ("obj_from_bmesh", "flat_bm", "circle", "cylinder_bm", "box_bm", "merge"))
    G = {g["id"]: g for g in spec["gears"]}
    S = spec["structure"]
    spoke = {k: math.radians(v) for k, v in spec["spokes_deg"].items()}
    b1 = OBJ["b1"]
    B1_FRONT = G["b1"]["thick"] / 2
    made = []

    def add(name, bm, role, parent=None, z=0.0, xy=(0.0, 0.0), turn=0.0, mat=None):
        """Shapes are drawn at their depth in the whole machine; the parent's own depth is taken off here. z is where the
        part's origin goes: a plate's lies in the plate, because the sites lift it away from the wheels by that."""
        if z:
            bmesh.ops.translate(bm, verts=bm.verts, vec=(0.0, 0.0, -z))
        ob = obj(name, bm, c_frame, mat or bronze, parent=parent)
        ob.location = (xy[0], xy[1], z - (depth(parent) if parent else 0.0))
        ob.rotation_euler.z = turn
        ob["am_role"] = role
        made.append(name)
        return ob

    def depth(ob):
        d = 0.0
        while ob:
            d += ob.location.z
            ob = ob.parent
        return d

    def rod(r, z0, z1, n=24, r_in=0.0):
        return cyl(r, z0, z1, n, r_in=r_in)

    def at(bm, x, y):
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, 0.0))
        return bm

    def cross_pin(z, r, turn=0.6):
        """the small pin through the end of an arbor that keeps its wheel on, as on the fragments"""
        bm = box(2 * r + 2.4, 0.7, 0.55, 0.0, 0.0, z)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(turn, 3, "Z"))
        return bm

    def slab(loops, z0, z1):
        return flat(loops, z1 - z0, z0)

    def rounded(w, h, r, n=8):
        out = []
        for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0.0), (-w / 2 + r, h / 2 - r, 0.25), (-w / 2 + r, -h / 2 + r, 0.5), (w / 2 - r, -h / 2 + r, 0.75)):
            out += [(cx + r * math.cos(TAU * (a0 + 0.25 * i / n)), cy + r * math.sin(TAU * (a0 + 0.25 * i / n))) for i in range(n + 1)]
        return out

    def rect(cx, cy, w, h, turn=0.0):
        c, s = math.cos(turn), math.sin(turn)
        return [(cx + c * x - s * y, cy + s * x + c * y) for x, y in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]

    # ------------------------------------------------------------ the arbors of the wheels that turn in the case
    mp = S["main_plate"]
    MP0, MP1 = mp["z"] - mp["thick"] / 2, mp["z"] + mp["thick"] / 2      # back and front faces of the Main Plate
    BACK = -37.6                                                        # the back plate's inner face, just behind it
    for arbor, host, z0, z1 in (("c", "c1", MP0 - 0.2, -4.7), ("d", "d1", -19.1, -8.4), ("l", "l1", MP0 - 0.2, -4.7),
                                ("m", "m1", BACK, -8.6), ("n", "n1", -40.8, MP1 + 0.2), ("o", "o1", -40.9, MP1 + 0.2),
                                ("p", "p1", BACK, MP1 + 0.2), ("cal", "cal1", -40.9, MP1 + 0.2), ("f", "f1", BACK, MP1 + 0.2),
                                ("g", "g1", -40.8, MP1 + 0.2), ("h", "h1", BACK, MP1 + 0.2), ("i", "i1", -40.9, MP1 + 0.2)):
        add("arbor_" + arbor, rod(1.0, z0, z1), "arbor", OBJ[host])
    # the three nested mobiles on axis e, which carry the Moon's motion through the pin and slot and back again
    add("arbor_e", rod(1.0, -27.2, MP1 + 0.2), "arbor", OBJ["e6"])
    add("pipe_e", rod(1.9, -24.8, -17.6, 32, r_in=1.12), "arbor", OBJ["e2"])
    add("collar_e", rod(6.0, -23.7, -20.3, 48, r_in=2.05), "arbor", OBJ["e3"])
    k1, k2 = L["k1"], L["k2"]
    ux, uy = k1.lx / math.hypot(k1.lx, k1.ly), k1.ly / math.hypot(k1.lx, k1.ly)
    dk = math.hypot(k2.lx - k1.lx, k2.ly - k1.ly)
    # k1 and k2 turn on one stepped stud: the step is the 1.1 mm between their axes
    stud = merge(at(rod(1.0, -25.3, -23.0), 0.0, 0.0), at(rod(0.98, -26.6, -25.3), dk * ux, dk * uy))
    add("stud_k", merge(stud, at(rod(1.7, -26.9, -26.45), dk * ux, dk * uy)), "arbor", OBJ["e3"], xy=(k1.lx, k1.ly))

    # ------------------------------------------------------------ Main Plate and the fixed tube through b1
    W, HT, CY = 174.0, 250.0, -8.0
    holes = [circle(1.1, 20, L[k].x, L[k].y) for k in ("c", "d", "l", "m", "n", "o", "p", "cal", "f", "g", "h", "i", "e")]
    ft = S["fixed_tube"]
    plate = slab([rect(0.0, CY, W, HT), circle(ft["r_out"] - 0.05, 32)] + holes, MP0, MP1)
    add("main_plate", H["gridded"](plate, 9.0), "plate", z=mp["z"], mat=plate_mat)
    tube = rod(ft["r_out"], ft["z0"], ft["z1"], 40, r_in=ft["r_in"])
    add("fixed_tube", tube, "arbor")
    add("pipe_b", rod(5.2, G["b2"]["z"] - 0.6, -B1_FRONT + 0.05, 40, r_in=S["b1"]["bore_r"]), "arbor", b1)

    # ------------------------------------------------------------ on the main wheel
    sb = S["b1"]
    F0 = B1_FRONT + sb["disc_thick"]                                    # the central disk's face: the gearing's space starts here
    disc = slab([circle(sb["disc_r"], 96), circle(sb["bore_r"], 40)], B1_FRONT, F0)
    for a in [v + math.radians(d) for v in spoke.values() for d in (-22.0, 22.0)]:
        disc = merge(disc, at(rod(1.5, F0 - 0.05, F0 + 0.18, 16), 14.2 * math.cos(a), 14.2 * math.sin(a)))      # rivets into the spokes
    add("b1_disc", disc, "arbor", b1)

    def pillar(name, spec_p, angle, w, t, foot_w, foot_d, hole_z):
        """A bar standing on the rim: a shoulder carries the plate, a thinner pierced end goes through it and takes a pin."""
        r, sh, ln = spec_p["r"], B1_FRONT + spec_p["shoulder"], B1_FRONT + spec_p["length"]
        bm = box(foot_d, foot_w, 1.4, 0.0, 0.0, B1_FRONT + 0.7)
        bm = merge(bm, box(t, w, sh - B1_FRONT - 1.0, 0.0, 0.0, (sh + B1_FRONT + 1.0) / 2))
        bm = merge(bm, box(t - 1.2, w - 1.6, ln - sh + 0.1, 0.0, 0.0, (ln + sh - 0.1) / 2))
        bm = merge(bm, box(0.7, w + 0.9, 0.7, 0.0, 0.0, hole_z))         # the pin through the end
        bm = merge(bm, at(rod(0.9, B1_FRONT + 1.35, B1_FRONT + 1.65, 14), 0.0, foot_w / 2 - 1.3 if foot_w > w + 2.5 else 0.0))
        a = math.radians(angle)
        return add(name, bm, "frame_b1", b1, xy=(r * math.cos(a), r * math.sin(a)), turn=a)

    st, cp = S["strap"], S["circular_plate"]
    for i, a in enumerate(S["short_pillars"]["angles"]):
        pillar(f"pillar_short_{i}", S["short_pillars"], a, 5.4, 3.4, 5.4, 3.4, st["z"] + st["thick"] / 2 + 0.55)
    for i, a in enumerate(S["long_pillars"]["angles"]):
        pillar(f"pillar_long_{i}", S["long_pillars"], a, 4.6, 3.4, 9.0, 6.0, cp["z"] + cp["thick"] / 2 + 0.55)

    # the mean Sun: the block that survives on Spoke D, and the bar that carries its motion over the two fixed wheels to
    # the tube next to the Moon's arbor (SI 6.2.6)
    ms = S["mean_sun"]
    bl, bd, bh = ms["block"]
    a, r = spoke["D"], ms["block_r"]
    top = B1_FRONT + bh
    block = bmesh.new()
    lo = [block.verts.new(p) for p in ((-bl / 2, -bd / 2, B1_FRONT), (bl / 2, -bd / 2, B1_FRONT), (bl / 2, bd / 2, B1_FRONT), (-bl / 2, bd / 2, B1_FRONT))]
    hi = [block.verts.new(p) for p in ((-2.5, -bd / 2, top), (2.5, -bd / 2, top), (2.5, bd / 2, top), (-2.5, bd / 2, top))]
    for f in ((lo[3], lo[2], lo[1], lo[0]), tuple(hi), (lo[0], lo[1], hi[1], hi[0]), (lo[1], lo[2], hi[2], hi[1]), (lo[2], lo[3], hi[3], hi[2]), (lo[3], lo[0], hi[0], hi[3])):
        block.faces.new(f)
    add("mean_sun_block", block, "arbor", b1, xy=(r * math.cos(a), r * math.sin(a)), turn=a)
    z0, z1 = ms["bar_z0"], ms["bar_z0"] + ms["bar_thick"]
    w = ms["bar_w"]
    reach = r - bl / 2 - 1.0
    phi = math.asin(w / 2 / 4.4)
    hub = [(4.4 * math.cos(t), 4.4 * math.sin(t)) for t in (phi + (TAU - 2 * phi) * i / 32 for i in range(33))]
    bar = slab([hub + [(reach + 0.2, -w / 2), (reach + 0.2, w / 2)], circle(2.38, 32)], z0, z1)
    c0, c1 = B1_FRONT + 1.4, top + 1.0                                  # the cap that fits over the block, open below
    for x, y, ww, hh in ((r, bd / 2 + 0.55, bl + 2.0, 1.0), (r, -bd / 2 - 0.55, bl + 2.0, 1.0), (r + bl / 2 + 0.55, 0.0, 0.9, bd + 0.2), (r - bl / 2 - 0.55, 0.0, 0.9, bd + 0.2)):
        bar = merge(bar, box(ww, hh, c1 - c0, x, y, (c0 + c1) / 2))
    bar = merge(bar, box(bl + 2.0, bd + 2.1, 0.7, r, 0.0, c1 - 0.3))
    pin = rod(0.65, -bd / 2 - 2.2, bd / 2 + 2.2, 14)                    # the fixing pin, 1.4 mm, 2.3 mm up the block
    bmesh.ops.rotate(pin, verts=pin.verts, cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(math.pi / 2, 3, "X"))
    bmesh.ops.translate(pin, verts=pin.verts, vec=(r, 0.0, B1_FRONT + 2.3))
    add("mean_sun_bar", merge(bar, pin), "arbor", b1, turn=a)

    # the bracket on Spoke C that holds the far end of Venus's long arbor
    vb = S["venus_bracket"]
    fl, fw, ft_ = vb["flat"]
    ve1 = math.hypot(L["ve1"].lx, L["ve1"].ly)
    arm_z1 = G["ve34"]["z"] - G["ve34"]["thick"] / 2 - 0.35
    arm_z0 = arm_z1 - 1.1
    up = vb["r"] - fl / 2 + 0.55
    add("bracket_foot", box(fl, fw, ft_, vb["r"], 0.0, B1_FRONT + ft_ / 2), "arbor", b1, turn=spoke["C"])
    arm = box(1.1, fw, arm_z1 - B1_FRONT - ft_, up, 0.0, (arm_z1 + B1_FRONT + ft_) / 2)
    q = 4.2
    tip = [(ve1 + q * math.cos(t), q * math.sin(t)) for t in (math.pi / 2 + math.pi * i / 16 for i in range(17))]
    arm = merge(arm, slab([[(up + 0.5, fw / 2), (up - 4.0, fw / 2)] + tip + [(up - 4.0, -fw / 2), (up + 0.5, -fw / 2)], circle(1.02, 24, ve1, 0.0)], arm_z0, arm_z1))
    add("bracket_venus", arm, "arbor", b1, turn=spoke["C"])

    # arbors between b1 and the Strap
    strap_front = st["z"] + st["thick"] / 2
    strap_back = st["z"] - st["thick"] / 2
    n64 = G["nod64"]
    bm = merge(rod(3.3, -B1_FRONT - 0.3, G["nod62"]["z"] - 0.65, 40), rod(1.2, G["nod62"]["z"] - 0.7, n64["z"] + 0.62))
    add("arbor_nodes", bm, "arbor", OBJ["nod62"])
    foot = box(10.3, 10.5, 1.1, 0.0, 0.0, B1_FRONT - 0.4)
    me_top = G["me89"]["z"] + G["me89"]["thick"] / 2
    bm = merge(merge(foot, rod(1.05, B1_FRONT - 0.2, me_top + 0.75)), cross_pin(me_top + 0.42, 1.05))
    add("arbor_me1", bm, "arbor", b1, xy=(L["me1"].lx, L["me1"].ly), turn=spoke["A"])
    add("pipe_me1", rod(2.2, G["me72"]["z"] - 0.8, me_top + 0.12, 32, r_in=1.12), "arbor", OBJ["me72"])
    dm, dv = S["disks"]["mercury"], S["disks"]["venus"]
    add("arbor_me2", merge(rod(1.0, G["me40"]["z"] - G["me40"]["thick"] / 2 - 0.25, strap_front + 0.9), cross_pin(strap_front + 0.4, 1.0)), "arbor", OBJ["me40"])
    add("arbor_me3", merge(rod(1.0, dm["z"] - dm["thick"] / 2 - 0.1, strap_front + 0.9), cross_pin(strap_front + 0.4, 1.0)), "arbor", OBJ["me20"])
    bm = merge(rod(1.96, -B1_FRONT - 0.3, G["ve44"]["z"] - G["ve44"]["thick"] / 2, 32), rod(1.0, -B1_FRONT, G["ve34"]["z"] + 1.35))
    add("arbor_ve1", merge(bm, cross_pin(G["ve34"]["z"] + 0.95, 1.0)), "arbor", OBJ["ve44"])
    dp = S["d_plate"]
    d0, d1 = dp["z"] - dp["thick"] / 2, dp["z"] + dp["thick"] / 2
    add("arbor_ve2", rod(1.0, G["ve26"]["z"] - 0.8, d1 - 0.02), "arbor", OBJ["ve26"])
    bm = merge(rod(1.0, dv["z"] - dv["thick"] / 2 - 0.1, d1 + 1.1), cross_pin(d1 + 0.45, 1.0))       # its end lies in the Strap's hole
    r1 = G["r1"]
    for k in range(4):                                                  # the rivets that hold the wheel to its disk (Fragment D)
        t = TAU * (k + 0.5) / 4
        for zz in (r1["z"] + r1["thick"] / 2 - 0.05, dv["z"] - dv["thick"] / 2 - 0.15):
            bm = merge(bm, at(rod(0.75, zz, zz + 0.2, 12), 11.0 * math.cos(t), 11.0 * math.sin(t)))
    add("arbor_ve3", bm, "arbor", OBJ["r1"])

    # ------------------------------------------------------------ the Strap on its four short pillars, the D-plate behind it
    turn = math.radians(st["angle"])
    into = lambda x, y: (math.cos(-turn) * x - math.sin(-turn) * y, math.sin(-turn) * x + math.cos(-turn) * y)
    cut = [circle(5.4, 40)]                                             # the planets' tubes
    cut.append(circle(5.8, 40, *into(L["ve3"].lx, L["ve3"].ly)))        # the end of Venus's arbor, sunk below the Strap's face
    for k in ("me2", "me3"):
        cut.append(circle(1.02, 20, *into(L[k].lx, L[k].ly)))
    for deg in S["short_pillars"]["angles"]:
        t = math.radians(deg) - turn
        cut.append(rect(S["short_pillars"]["r"] * math.cos(t), S["short_pillars"]["r"] * math.sin(t), 2.3, 3.9, t))
    body = slab([rounded(st["length"], st["width"], 4.0)] + cut, strap_back, strap_front)
    strap = add("strap", H["gridded"](body, 9.0), "plate_b1", b1, z=st["z"], turn=turn, mat=plate_mat)
    # the D-plate bears Venus's last two wheels: round about the 63, drawn out to the 26
    p3, p2 = into(L["ve3"].lx, L["ve3"].ly), into(L["ve2"].lx, L["ve2"].ly)
    dist, ang = math.hypot(p2[0] - p3[0], p2[1] - p3[1]), math.atan2(p2[1] - p3[1], p2[0] - p3[0])
    ra, rb = dp["r"], 3.0
    lean = math.acos((ra - rb) / dist)
    big = [(p3[0] + ra * math.cos(t), p3[1] + ra * math.sin(t)) for t in (ang + lean + (TAU - 2 * lean) * i / 56 for i in range(57))]
    small = [(p2[0] + rb * math.cos(t), p2[1] + rb * math.sin(t)) for t in (ang - lean + 2 * lean * i / 20 for i in range(21))]
    add("d_plate", slab([big + small, circle(1.02, 20, *p3), circle(1.02, 20, *p2)], d0, d1), "plate_b1", strap, z=dp["z"], mat=dark)

    # ------------------------------------------------------------ the Circular Plate on its four long pillars
    cp0, cp1 = cp["z"] - cp["thick"] / 2, cp["z"] + cp["thick"] / 2
    cut = [circle(cp["bore_r"], 64)]
    for deg in S["long_pillars"]["angles"]:
        t = math.radians(deg)
        cut.append(rect(S["long_pillars"]["r"] * math.cos(t), S["long_pillars"]["r"] * math.sin(t), 2.3, 3.1, t))
    for k, rr in (("sa1", 1.22), ("ju1", 1.22), ("su1", 3.05)):
        cut.append(circle(rr, 28, L[k].lx, L[k].ly))
    disc = slab([circle(cp["r"], 160)] + cut, cp0, cp1)
    plate = add("circular_plate", H["gridded"](disc, 9.0), "plate_b1", b1, z=cp["z"], mat=plate_mat)

    # arbors that go through it, turning
    for k, host, z_in, z_out in (("sa1", "sa52", G["sa61"]["z"], G["sa52"]["z"]), ("ju1", "ju64", G["ma38"]["z"], G["ju64"]["z"])):
        add("arbor_" + k, merge(merge(rod(1.2, z_in - 0.9, z_out + 0.85), cross_pin(z_in - 0.68, 1.2)), rod(2.3, cp1 + 0.02, z_out - 0.45, 28)), "arbor", OBJ[host])
    zs = next(f for f in spec["followers"] if f["id"] == "true_sun_ptr")
    add("arbor_su1", rod(3.0, zs["z"] + zs["thick"] / 2 + 1.5, G["su56"]["z"] + 0.8, 40), "arbor", OBJ["su56"])
    # and studs fixed in its back, on which the idlers and the pairs with a pin and a slot turn. A pair shares a stepped
    # stud: the step is the distance between its two axes, which is what makes the planet run fast, slow and backward
    for k, gid in (("sa2", "sa40"), ("ju2", "ju40"), ("ma2", "ma40")):
        zz = G[gid]["z"]
        add("stud_" + k, merge(merge(rod(1.0, zz - 1.35, cp0 + 0.6), cross_pin(zz - 0.95, 1.0)), rod(1.9, zz + 0.62, cp0, 28)), "plate_b1", plate, xy=(L[k].lx, L[k].ly))
    for k3, k4, pin_g, slot_g, r_big, r_small in (("sa3", "sa4", "sa68", "sa86a", 2.6, 0.8), ("ju3", "ju4", "ju43", "ju65a", 4.0, 1.2), ("ma3", "ma4", "ma71", "ma80a", 8.0, 1.3)):
        zp, zq = G[pin_g]["z"], G[slot_g]["z"]
        step = (zp + zq) / 2
        dx, dy = L[k4].lx - L[k3].lx, L[k4].ly - L[k3].ly
        bm = merge(rod(r_big, step, cp0 + 0.05, 48), at(rod(r_small, zq - 1.15, step + 0.1), dx, dy))
        bm = merge(bm, at(cross_pin(zq - 0.85, r_small, math.atan2(dy, dx) + 1.2), dx, dy))
        if cp0 - (zp + 0.5) > 0.5:                                      # a shoulder keeps the wheel off the plate
            bm = merge(bm, rod(r_big + 0.7, zp + 0.62, cp0, 48))
        add("stud_" + k3, bm, "plate_b1", plate, xy=(L[k3].lx, L[k3].ly))

    # ------------------------------------------------------------ the Sub-Plate, fixed to the back of the front plate
    sp = S["sub_plate"]
    s0, s1 = sp["z"] - sp["thick"] / 2, sp["z"] + sp["thick"] / 2
    arm_r, half = 94.0, 4.0
    b = math.asin(half / sp["r"])
    edge = []
    for k in range(4):                                                  # a disk with four arms to the corners of the dial's plate
        a = math.radians(45 + 90 * k)
        for rr, y in ((arm_r, -half), (arm_r, half)):
            edge.append((math.cos(a) * rr - math.sin(a) * y, math.sin(a) * rr + math.cos(a) * y))
        for i in range(13):
            t = a + b + (math.pi / 2 - 2 * b) * i / 12
            edge.append((sp["r"] * math.cos(t), sp["r"] * math.sin(t)))
    bm = slab([edge, circle(sp["bore_r"], 64)], s0, s1)
    back = S["front_plate_z"] - 0.75
    for k in range(4):
        a = math.radians(45 + 90 * k)
        bm = merge(bm, at(rod(2.0, s1 - 0.05, back, 20), 89.0 * math.cos(a), 89.0 * math.sin(a)))
    fix = G["fix56"]
    front56 = fix["z"] + fix["thick"] / 2
    bm = merge(bm, rod(12.9, front56 - 0.02, s0 + 0.05, 56, r_in=11.0))   # the collar the fixed 56 is riveted to it by
    add("sub_plate", bm, "plate", z=sp["z"], mat=plate_mat)
    return made
