"""Everything that holds the wheels: arbors, pipes, studs, the fixed tube, pillars, Strap, Circular Plate and Main Plate.

Called by dials.py, which passes its own helpers in. Every size that comes from the paper is in data/gears.json under
"structure" (Freeth et al. 2021, SI 5.2 to 5.5, 6.2.2, 6.2.5 to 6.3 and Figs S10 to S16, S20 to S23); what is only ours,
such as the thickness of an arbor nobody has found, is a number here. Depths follow the wheels'.

Roles, which both sites read: "arbor" stays with the wheel it carries; "frame_b1" and "plate_b1" ride on the main wheel and
lift away with the plates when the machine is opened; "plate" is fixed to the case.
"""
from __future__ import annotations

import math

import bmesh
import mathutils

TAU = 2 * math.pi

# What there is something left of in the fragments, by the start of its name; every other support is proposed. The sites
# read it as `am_found` when they show only what survives (2021 SI 5.2 to 5.5 for Fragments A and D; for the arbors at the
# back the colours of Fig. S20, where red is hypothetical: only the far ends of n and o are black, p and the Callippic's are
# red). Of the eight pillars two short ones are left, next to Spoke B,
# and on either side of them one long one and the root of a second (SI 5.2, Fig. S11a). Of the four catches of the front plate one
# is in Fragment C with its bolt, at the lower left of the dial (2021 SI 2.3; Bitsakis and Jones, Almagest 7.1, 2016, 3.2).
FOUND = ("pillar_short_2", "pillar_short_3", "pillar_long_0", "pillar_long_3", "bush_b", "b1_disc", "mean_sun_block", "bracket_foot", "fixed_tube",
         "main_plate", "d_plate", "arbor_ve3", "disk_venus", "arbor_c", "arbor_d", "arbor_l", "arbor_m", "arbor_n", "arbor_o",
         "arbor_f", "arbor_g", "arbor_h", "arbor_i", "arbor_e", "pipe_e", "collar_e", "stud_k", "bridge_k", "lug_k_found", "pipe_b", "spacer_", "rim_bracket_",
         "thumb_catch_2", "catch_bolt_2")
NOT_FOUND = ("arbor_cal", "arbor_me", "arbor_nodes")
# Of what the found wheels carry at the front, at the back and on the crank's side: the Moon's cap is Fragment C, with the axle of
# its ball; of the hands only part of the Metonic's and of the Exeligmos's are left (Freeth and Jones 2012, 2.8); the rest nobody has found
CARRIED = {"moon_cap": 1, "phase_axle": 1, "crank_axle": 0, "crank_arm": 0, "crank_knob": 0, "tube_b1": 0, "ptr_date": 0, "spoke_date": 0, "date_hand": 0,
           "earth_dome": 0, "ptr_moon": 0, "moon_ball": 0, "ptr_metonic": 1, "pin_metonic": 1, "ptr_metonic_bar": 1, "ptr_exeligmos": 1,
           "ptr_saros": 0, "pin_saros": 0, "ptr_saros_bar": 0, "ptr_games": 0, "ptr_callippic": 0}


def found(name):
    return name.startswith(FOUND) and not name.startswith(NOT_FOUND)


def mark(objects):
    """Say of every support, and of the followers and disks built with the wheels, whether any of it was found."""
    for ob in objects:
        if ob.name in CARRIED:
            ob["am_found"] = CARRIED[ob.name]
        elif ob.get("am_role") in ("arbor", "frame_b1", "plate_b1", "plate") or ob.name.startswith(("disk_", "arbor_")) or ob.name.endswith(("_ptr_rod", "_ptr_pin")):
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

    def ring_sector(r0, r1, a0, a1, z0, z1):
        """A flat strip bent round the axis, its ends rounded off a little."""
        n = max(6, round((a1 - a0) / 3))
        ang = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
        mid, e = (r0 + r1) / 2, (r1 - r0) / 2 / r1 * 0.55                # the ends bulge by about half the strip's half width
        edge = [(r1 * math.cos(a), r1 * math.sin(a)) for a in ang] + [(mid * math.cos(ang[-1] + e), mid * math.sin(ang[-1] + e))]
        edge += [(r0 * math.cos(a), r0 * math.sin(a)) for a in ang[::-1]] + [(mid * math.cos(ang[0] - e), mid * math.sin(ang[0] - e))]
        return slab([edge], z0, z1)

    F = lambda gid: G[gid]["z"] + G[gid]["thick"] / 2                   # a wheel's front face
    K = lambda gid: G[gid]["z"] - G[gid]["thick"] / 2                   # and its back face

    # ------------------------------------------------------------ the arbors of the wheels that turn in the case
    mp = S["main_plate"]
    MP0, MP1 = mp["z"] - mp["thick"] / 2, mp["z"] + mp["thick"] / 2      # back and front faces of the Main Plate
    BACK = S["back_plate_z"] + 0.75                                     # the back plate's inner face
    HAND = S["back_plate_z"] - 2.35                                     # where the arbors that carry a hand end, behind it
    # Each is a bar filed square where its wheels sit, turned round for its bearing in the Main Plate (Fig. S16a, c) and kept
    # there by a cap (Fig. S16c, S20). Only the five that carry a hand, and that of the Moon's wheels, reach the back plate;
    # the others stop behind their last wheel, with a pin across the end where there is room for one (Fig. S20)
    ba = S["back_arbors"]
    side = ba["squares"]
    square = lambda s, z0, z1: slab([H["squared"](s)], z0, z1)
    bearing = {}                                                         # the hole each needs in the Main Plate
    for arbor, front, back, tail, cap in (("c", ("c1", "c2"), (), "cap", None), ("l", ("l1", "l2"), (), "cap", None), ("d", ("d1",), ("d2",), "flush", None),
                                          ("m", ("m1",), ("m2", "m3"), "pin", None), ("f", (), ("f1", "f2"), "pin", 3.6), ("p", (), ("p1", "p2"), "pin", 3.0),
                                          ("h", (), ("h1", "h2"), "flush", 3.6), ("g", (), ("g1", "g2"), "hand", 3.6), ("i", (), ("i1",), "hand", 3.6),
                                          ("n", (), ("n1", "n2", "n3"), "hand", None), ("o", (), ("o1",), "hand", 3.0), ("cal", (), ("cal1",), "hand", None)):      # n and the Callippic have no cap: m1 turns over their ends
        r = side[(back or front)[0]] / 2                                # turned down to the flats of the square
        bearing[arbor] = r + 0.05
        top, low = MP1 + (1.4 if cap else 0.2), MP0 - (1.4 if tail == "cap" else 0.1)
        if front:
            bm = square(side[front[0]], min(K(g) for g in front) - 0.05, max(F(g) for g in front) + 0.2)
            top = min(K(g) for g in front) + 0.1
            if arbor in ("c", "l"):
                bm = merge(bm, rod(ba["cap_r"], MP0 - 1.2, MP0 - 0.05, 40))
        else:
            bm = rod(cap, MP1 + 0.05, MP1 + 1.2, 32) if cap else bmesh.new()
        if back:
            last, first = min(K(g) for g in back), max(F(g) for g in back)
            bm = merge(bm, square(side[back[0]], last - 0.1, first + 0.15))
            low = first
            if tail == "pin":
                bm = merge(bm, merge(rod(r, last - 0.85, last), cross_pin(last - 0.42, r)))
            elif tail == "hand":
                bm = merge(bm, rod(1.0, HAND, last))
        bm = merge(bm, rod(r, low, top, 32))
        if arbor == "d":                                                # a wedge through the arbor, behind the plate (the slot in Fig. S16c)
            bm = merge(bm, box(8.6, 1.4, 0.8, 0.0, 0.0, (MP0 + F("d2")) / 2))
        add("arbor_" + arbor, bm, "arbor", OBJ[(front or back)[0]])
    # the three nested mobiles on axis e, which carry the Moon's motion through the pin and slot and back again. The inner one
    # turns in both plates (Fig. S20), and a pin holds e1 to it (Fig. S16c)
    r_e, r_p = ba["e_r"], ba["e_pipe_r"]
    bearing["e"] = r_e + 0.05
    ab = merge(rod(r_e, BACK, MP1 + 1.4, 32), rod(3.6, MP1 + 0.05, MP1 + 1.2, 32))
    add("arbor_e", merge(ab, box(8.7, 1.0, 0.3, 0.0, 0.0, F("e1") + 0.08)), "arbor", OBJ["e6"])
    add("pipe_e", rod(r_p, K("e5") + 0.05, F("e2") - 0.1, 40, r_in=r_e + 0.1), "arbor", OBJ["e2"])
    add("collar_e", rod(6.0, F("e5") + 0.06, F("e3") - 0.05, 48, r_in=r_p + 0.12), "arbor", OBJ["e3"])
    add("washer_e", rod(6.0, F("e6") + 0.06, K("e5") + 0.02, 48, r_in=r_e + 0.1), "arbor", OBJ["e5"])
    k1, k2 = L["k1"], L["k2"]
    ux, uy = k1.lx / math.hypot(k1.lx, k1.ly), k1.ly / math.hypot(k1.lx, k1.ly)
    dk = math.hypot(k2.lx - k1.lx, k2.ly - k1.ly)
    # k1 and k2 turn on one stepped stud: the step is the 1.1 mm between their axes. Washers fill what the wheels leave
    # between them, as "the gears and spacers ... had their faces in contact with each other" (SI 5.5.2)
    kb = S["k_bridge"]
    step, b1_, b0_ = K("k1") - 0.05, K("k2") - 0.4, K("k2") - 1.5        # the step, and the bridge's front and back
    off = lambda bm: at(bm, dk * ux, dk * uy)
    stud = merge(rod(2.2, step - 0.1, G["e3"]["z"], 32), off(rod(0.98, b0_ - 0.02, step + 0.1)))
    stud = merge(stud, off(rod(2.4, b1_ - 0.02, K("k2") - 0.06, 28)))
    add("stud_k", stud, "arbor", OBJ["e3"], xy=(k1.lx, k1.ly))
    add("washer_k", merge(rod(5.0, F("k1") + 0.06, K("e3") + 0.02, 40), rod(5.0, F("k2") + 0.06, K("k1") - 0.06, 40)), "arbor", OBJ["e3"], xy=(k1.lx, k1.ly))
    # the bridge over them: a band that bows out behind the end of the stud, down on e3 at both ends. A lug on e3 comes
    # through each foot, with a pin in it. x runs from the middle of e3 to the stud
    fu, fv = kb["foot"]
    cu, cv, ru = kb["along"], kb["across"], math.hypot(k2.lx, k2.ly)
    ve = cv - fv / 2 + 1.2                                               # where the band stands up from the foot
    R = (ve * ve + (ru - cu) ** 2) / (2 * (ru - cu))
    ang = math.asin(ve / R)
    band = [(ru - R + (R + 2.5) * math.cos(t), (R + 2.5) * math.sin(t)) for t in (-ang + 2 * ang * i / 40 for i in range(41))]
    band += [(ru - R + (R - 2.5) * math.cos(t), (R - 2.5) * math.sin(t)) for t in (ang - 2 * ang * i / 40 for i in range(41))]
    bridge = slab([band], b0_, b1_)
    back3 = K("e3")
    for sy in (-1, 1):
        bridge = merge(bridge, slab([rect(cu, sy * cv, fu, fv), rect(cu, sy * cv, 3.2, 1.7)], back3 - 1.1, back3 - 0.02))
        bridge = merge(bridge, box(5.0, 1.3, back3 - b1_ + 0.3, cu, sy * (ve + 0.2), (back3 + b1_ - 0.3) / 2))
        lug = merge(box(3.1, 1.6, 2.9, cu, sy * cv, back3 - 1.35), box(0.7, 5.0, 0.7, cu, sy * cv, back3 - 1.5))
        add("lug_k_" + ("found" if sy == kb["found_side"] else "other"), lug, "arbor", OBJ["e3"], turn=math.atan2(uy, ux))
    add("bridge_k", bridge, "arbor", OBJ["e3"], turn=math.atan2(uy, ux))

    # ------------------------------------------------------------ Main Plate and the fixed tube through b1
    W, HT, CY = 174.0, 250.0, -8.0
    holes = [circle(r, 28, L[k].x, L[k].y) for k, r in bearing.items()]
    ft = S["fixed_tube"]
    plate = slab([rect(0.0, CY, W, HT), circle(ft["r_out"] - 0.05, 32)] + holes, MP0, MP1)
    add("main_plate", H["gridded"](plate, 9.0), "plate", z=mp["z"], mat=plate_mat)
    F0 = B1_FRONT + S["b1"]["disc_thick"]                                # the central disk's face: the gearing's space starts here
    tube = rod(ft["r_out"], MP0 - 0.05, F0 + 0.1, 48, r_in=ft["r_in"])
    tube = merge(tube, slab([H["squared"](ft["square"], ft["r_out"]), circle(ft["r_in"], 48)], F0 + 0.08, ft["z1"]))      # filed square for the fixed wheels
    add("fixed_tube", tube, "arbor")
    add("pipe_b", rod(6.6, F("b2") - 0.05, -B1_FRONT + 0.05, 40, r_in=S["b1"]["bore_r"]), "arbor", b1)

    # what lies between b1 and the Main Plate: five strips that b1 slides on, and four brackets whose tops hold its edge down;
    # and behind the plate the horseshoe that keeps d2 off it (SI 5.5.2, Fig. S16a to c)
    sp = S["b1_spacers"]
    for i, q in enumerate(sp["strips"]):
        strip = ring_sector(q["r0"], q["r1"], q["a0"], q["a1"], MP1, -B1_FRONT - 0.04)
        for a in q["rivets"]:                                            # their heads are flush with its face
            t, rr = math.radians(a), (q["r0"] + q["r1"]) / 2
            strip = merge(strip, at(rod(1.1, MP1 + 0.1, -B1_FRONT - 0.02, 18), rr * math.cos(t), rr * math.sin(t)))
        add(f"spacer_b1_{i}", strip, "plate", z=(MP1 - B1_FRONT) / 2)
    rb = S["rim_brackets"]
    length, across = rb["size"]
    for i, a in enumerate(rb["angles"]):
        t, r_in = math.radians(a), rb["r"] - length / 2
        bm = box(length, across, B1_FRONT + 0.1 - MP1, 0.0, 0.0, (B1_FRONT + 0.1 + MP1) / 2)
        bm = merge(bm, box(length + r_in - rb["lip_r"], across, 1.2, (rb["lip_r"] - r_in) / 2, 0.0, B1_FRONT + 0.1 + 0.55))
        for x, y in ((-1.2, 0.9), (2.4, -0.9)):
            bm = merge(bm, at(rod(1.2, B1_FRONT + 1.2, B1_FRONT + 1.4, 18), x, y))
        add(f"rim_bracket_{i}", bm, "plate", z=MP1 + 0.5, xy=(rb["r"] * math.cos(t), rb["r"] * math.sin(t)), turn=t)
    hs = S["d_spacer"]
    add("spacer_d", ring_sector(hs["r0"], hs["r1"], hs["a0"], hs["a1"], F("d2") + 0.04, MP0), "plate", z=MP0 - 0.5, xy=(L["d"].x, L["d"].y))

    # ------------------------------------------------------------ on the main wheel
    sb = S["b1"]
    disc = slab([circle(sb["disc_r"], 96), circle(sb["bore_r"], 40)], B1_FRONT, F0)
    for a in spoke.values():                                            # one rivet to a spoke, flush, right through to b2 (Figs S12, S16a)
        disc = merge(disc, at(rod(sb["rivet_d"] / 2, K("b2") - 0.05, F0 + 0.05, 28), sb["rivet_r"] * math.cos(a), sb["rivet_r"] * math.sin(a)))
    add("b1_disc", disc, "arbor", b1)
    # the bush in Spoke B in which the arbor of 62 and 64 turns: 9.7 mm across outside, 6.6 inside (Freeth & Jones 2012, Fig. 13)
    nx, ny = L["nodes"].lx, L["nodes"].ly
    add("bush_b", rod(sb["bush_B_r"], -B1_FRONT - 0.12, B1_FRONT + 0.12, 48, r_in=sb["bearing_B_r"]), "arbor", b1, xy=(nx, ny))

    def pillar(name, q, angle, hole_z):
        """A bar standing on the rim: a shoulder carries the plate, a thinner pierced end goes through it and takes a pin. A long
        one stands at the outer end of a foot that reaches in toward the centre, with its rivet at the inner end."""
        r, sh, ln = q["r"], B1_FRONT + q["shoulder"], B1_FRONT + q["length"]
        t, w = q["section"]                                             # along the radius and across it
        bm = box(t, w, sh - B1_FRONT, 0.0, 0.0, (sh + B1_FRONT) / 2)
        bm = merge(bm, box(t - 1.2, w - 1.6, ln - sh + 0.1, 0.0, 0.0, (ln + sh - 0.1) / 2))
        bm = merge(bm, box(0.7, w + 0.9, 0.7, 0.0, 0.0, hole_z))         # the pin through the end
        if "foot" in q:
            fr, fa = q["foot"]
            bm = merge(bm, box(fr, fa, 1.4, (t - fr) / 2, 0.0, B1_FRONT + 0.7))
            bm = merge(bm, at(rod(1.0, B1_FRONT + 1.35, B1_FRONT + 1.65, 18), t / 2 - fr + 2.0, 0.0))
        a = math.radians(angle)
        return add(name, bm, "frame_b1", b1, xy=(r * math.cos(a), r * math.sin(a)), turn=a)

    st, cp = S["strap"], S["circular_plate"]
    for i, a in enumerate(S["short_pillars"]["angles"]):
        pillar(f"pillar_short_{i}", S["short_pillars"], a, st["z"] + st["thick"] / 2 + 0.55)
    for i, a in enumerate(S["long_pillars"]["angles"]):
        pillar(f"pillar_long_{i}", S["long_pillars"], a, cp["z"] + cp["thick"] / 2 + 0.55)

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
    foot = merge(box(fl, fw, ft_, vb["r"], 0.0, B1_FRONT + ft_ / 2), at(rod(1.1, B1_FRONT + ft_ - 0.05, B1_FRONT + ft_ + 0.12, 18), vb["r"] + 1.0, 0.0))
    add("bracket_foot", foot, "arbor", b1, turn=spoke["C"])
    arm = box(1.1, fw, arm_z1 - B1_FRONT - ft_, up, 0.0, (arm_z1 + B1_FRONT + ft_) / 2)
    q = 4.2
    tip = [(ve1 + q * math.cos(t), q * math.sin(t)) for t in (math.pi / 2 + math.pi * i / 16 for i in range(17))]
    arm = merge(arm, slab([[(up + 0.5, fw / 2), (up - 4.0, fw / 2)] + tip + [(up - 4.0, -fw / 2), (up + 0.5, -fw / 2)], circle(1.02, 24, ve1, 0.0)], arm_z0, arm_z1))
    add("bracket_venus", arm, "arbor", b1, turn=spoke["C"])

    # arbors between b1 and the Strap
    strap_front = st["z"] + st["thick"] / 2
    strap_back = st["z"] - st["thick"] / 2
    n64 = G["nod64"]
    bm = merge(rod(S["b1"]["bearing_B_r"] - 0.03, -B1_FRONT - 0.3, G["nod62"]["z"] - 0.65, 40), rod(1.2, G["nod62"]["z"] - 0.7, n64["z"] + 0.62))
    add("arbor_nodes", bm, "arbor", OBJ["nod62"])
    fa, face = S["b1"]["flat_A"], 0.48 * G["b1"]["thick"]                # the foot fills the flat on Spoke A and stands level with the spoke (Fig. S12a)
    foot = box(fa["along"] - 0.1, fa["across"] - 0.1, fa["depth"] - 0.02, 0.0, 0.0, face - fa["depth"] / 2 + 0.01)
    me_top = G["me89"]["z"] + G["me89"]["thick"] / 2
    bm = merge(merge(foot, rod(1.05, B1_FRONT - 0.2, me_top + 0.75)), cross_pin(me_top + 0.42, 1.05))
    add("arbor_me1", bm, "arbor", b1, xy=(L["me1"].lx, L["me1"].ly), turn=spoke["A"])
    add("pipe_me1", rod(2.2, G["me72"]["z"] - 0.8, me_top + 0.12, 32, r_in=1.12), "arbor", OBJ["me72"])
    dm, dv = S["disks"]["mercury"], S["disks"]["venus"]
    ma = S["mercury_arbors"]                                             # each turns in the Strap, a drum between it and the wheel (Fig. 6f)
    for k, gid, z0 in (("me2", "me40", K("me40") - 0.08), ("me3", "me20", dm["z"] - dm["thick"] / 2 - 0.1)):
        bm = merge(rod(ma["r"], z0, strap_front + 0.9, 32), cross_pin(strap_front + 0.4, ma["r"]))
        add("arbor_" + k, merge(bm, rod(ma["drum_r"], F(gid) - 0.02, strap_back - 0.12, 56)), "arbor", OBJ[gid])
    bm = merge(rod(1.96, -B1_FRONT - 0.3, G["ve44"]["z"] - G["ve44"]["thick"] / 2, 32), rod(1.0, -B1_FRONT, G["ve34"]["z"] + 1.35))
    add("arbor_ve1", merge(bm, cross_pin(G["ve34"]["z"] + 0.95, 1.0)), "arbor", OBJ["ve44"])
    dp = S["d_plate"]
    d0, d1 = dp["z"] - dp["thick"] / 2, dp["z"] + dp["thick"] / 2
    add("arbor_ve2", rod(1.0, G["ve26"]["z"] - 0.8, d1 - 0.02), "arbor", OBJ["ve26"])
    # Fragment D (SI 5.4, Fig. S13): the arbor is square through the disk and the wheel, flush with the disk, round where it turns
    # in the D-plate, and ends beyond it, in the Strap's hole, with a pin across it. Three flush rivets join disk and wheel
    r1, va = G["r1"], S["venus_arbor"]
    back, front = dv["z"] - dv["thick"] / 2, r1["z"] + r1["thick"] / 2
    bm = slab([H["squared"](va["square"])], back - 0.03, front + 0.01)
    bm = merge(bm, merge(rod(va["round_r"], front + 0.01, d1 + 0.9, 36), cross_pin(d1 + 0.45, va["round_r"])))
    bm = merge(bm, merge(rod(va["round_r"] - 0.3, d1 + 0.88, d1 + 1.05, 36), rod(va["round_r"] - 1.0, d1 + 1.03, d1 + 1.17, 36)))      # its end a little rounded
    for deg in va["rivet_angles"]:
        t = math.radians(deg)
        bm = merge(bm, at(rod(va["rivet_d"] / 2, back - 0.03, front + 0.01, 20), va["rivet_r"] * math.cos(t), va["rivet_r"] * math.sin(t)))
    add("arbor_ve3", bm, "arbor", OBJ["r1"])

    # ------------------------------------------------------------ the Strap on its four short pillars, the D-plate behind it
    turn = math.radians(st["angle"])
    into = lambda x, y: (math.cos(-turn) * x - math.sin(-turn) * y, math.sin(-turn) * x + math.cos(-turn) * y)
    pt, pw = S["short_pillars"]["section"]
    cut = [circle(5.4, 40)]                                             # the planets' tubes
    cut.append(circle(5.8, 40, *into(L["ve3"].lx, L["ve3"].ly)))        # the end of Venus's arbor, sunk below the Strap's face
    for k in ("me2", "me3"):
        cut.append(circle(S["mercury_arbors"]["r"] + 0.03, 32, *into(L[k].lx, L[k].ly)))
    for deg in S["short_pillars"]["angles"]:
        t = math.radians(deg) - turn
        cut.append(rect(S["short_pillars"]["r"] * math.cos(t), S["short_pillars"]["r"] * math.sin(t), pt - 1.1, pw - 1.5, t))
    body = slab([rounded(st["length"], st["width"], 1.0)] + cut, strap_back, strap_front)
    strap = add("strap", H["gridded"](body, 9.0), "plate_b1", b1, z=st["z"], turn=turn, mat=plate_mat)
    # the D-plate bears Venus's last two wheels. It is as wide as the Strap it is soldered to; its outer end is a half round, its
    # inner end squared with the corners taken off (Figs S13e, S14, S21a). x runs along the Strap, outward on the side of Spoke D
    p3, p2 = into(L["ve3"].lx, L["ve3"].ly), into(L["ve2"].lx, L["ve2"].ly)
    hw, cr = st["width"] / 2, 3.5
    xc, xi = p3[0] + dp["outer"] - hw, dp["inner_x"]
    edge = [(xc + hw * math.cos(t), hw * math.sin(t)) for t in (-math.pi / 2 + math.pi * i / 48 for i in range(49))]
    for sy, a0 in ((1, math.pi / 2), (-1, math.pi)):
        edge += [(xi + cr + cr * math.cos(t), sy * (hw - cr) + cr * math.sin(t)) for t in (a0 + math.pi / 2 * i / 10 for i in range(11))]
    add("d_plate", slab([edge, circle(S["venus_arbor"]["round_r"] + 0.03, 36, *p3), circle(1.02, 20, *p2)], d0, d1), "plate_b1", strap, z=dp["z"], mat=dark)

    # ------------------------------------------------------------ the Circular Plate on its four long pillars
    cp0, cp1 = cp["z"] - cp["thick"] / 2, cp["z"] + cp["thick"] / 2
    cut = [circle(cp["bore_r"], 64)]
    pt, pw = S["long_pillars"]["section"]
    for deg in S["long_pillars"]["angles"]:
        t = math.radians(deg)
        cut.append(rect(S["long_pillars"]["r"] * math.cos(t), S["long_pillars"]["r"] * math.sin(t), pt - 1.1, pw - 1.5, t))
    ca = S["cp_arbors"]
    for k in ("sa1", "ju1", "su1"):
        cut.append(circle(ca["round_r"] + 0.04, 40, L[k].lx, L[k].ly))
    for k, side in ca["tangs"].items():                                 # the squares of the fixed ones, in line with the spokes (Fig. 6a)
        cut.append(rect(L[k].lx, L[k].ly, side + 0.08, side + 0.08, spoke["A"]))
    disc = slab([circle(cp["r"], 160)] + cut, cp0, cp1)
    plate = add("circular_plate", H["gridded"](disc, 9.0), "plate_b1", b1, z=cp["z"], mat=plate_mat)

    # arbors that go through it, turning
    for k, host, z_in, z_out in (("sa1", "sa52", G["sa61"]["z"], G["sa52"]["z"]), ("ju1", "ju64", G["ma38"]["z"], G["ju64"]["z"])):
        bm = merge(slab([H["squared"](ca["square"])], z_in - 2.5, z_out + 1.0), cross_pin(z_in - 1.45, ca["square"] / 2 + 1.0))
        bm = merge(bm, rod(ca["round_r"], z_in + 0.52 if k == "sa1" else G["ju45"]["z"] + 0.52, z_out - 0.48, 40))
        add("arbor_" + k, merge(bm, rod(3.5, cp1 + 0.02, z_out - 0.48, 40)), "arbor", OBJ[host])      # a collar keeps the wheel off the plate
    # the Sun's ends behind the plate in a boss, pinned to it, that carries the pin out of centre (Fig. 6c)
    zs = next(f for f in spec["followers"] if f["id"] == "true_sun_ptr")
    zf, z_out = zs["z"] + zs["thick"] / 2, G["su56"]["z"]
    bm = merge(slab([H["squared"](ca["square"])], z_out - 0.52, z_out + 1.0), rod(ca["round_r"], cp0 - 0.2, z_out - 0.48, 40))
    bm = merge(merge(bm, rod(3.5, cp1 + 0.02, z_out - 0.48, 40)), rod(ca["sun_boss_r"], zf + 1.5, cp0 - 0.15, 48))
    add("arbor_su1", merge(bm, cross_pin(cp0 - 2.2, ca["sun_boss_r"] + 0.3)), "arbor", OBJ["su56"])
    tang = lambda k: at(slab([rect(0.0, 0.0, ca["tangs"][k], ca["tangs"][k], spoke["A"])], cp0 - 0.02, cp1), 0.0, 0.0)
    # and studs fixed in its back, on which the idlers and the pairs with a pin and a slot turn. A pair shares a stepped
    # stud: the step is the distance between its two axes, which is what makes the planet run fast, slow and backward
    for k, gid in (("sa2", "sa40"), ("ju2", "ju40"), ("ma2", "ma40")):
        zz = G[gid]["z"]
        add("stud_" + k, merge(merge(merge(rod(1.6, zz - 1.6, cp0, 32), cross_pin(zz - 1.05, 1.6)), rod(2.4, zz + 0.62, cp0, 32)), tang(k)), "plate_b1", plate, xy=(L[k].lx, L[k].ly))
    for k3, k4, pin_g, slot_g, r_big, r_small in (("sa3", "sa4", "sa68", "sa86a", 3.0, 1.3), ("ju3", "ju4", "ju43", "ju65a", 3.1, 1.3), ("ma3", "ma4", "ma71", "ma80a", 8.0, 1.3)):
        zp, zq = G[pin_g]["z"], G[slot_g]["z"]
        step = zq + 0.62                                                 # the thick part reaches down to the slotted wheel
        dx, dy = L[k4].lx - L[k3].lx, L[k4].ly - L[k3].ly
        bm = merge(rod(r_big, step, cp0 + 0.05, 48), at(rod(r_small, zq - 1.15, step + 0.1), dx, dy))
        bm = merge(merge(bm, at(cross_pin(zq - 0.85, r_small, math.atan2(dy, dx) + 1.2), dx, dy)), tang(k3))
        bm = merge(bm, rod(r_big + 0.6, zp - 1.1, zp - 0.62, 48))       # and a collar on it holds the wheel with the pin up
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
    bm = merge(bm, rod(12.9, front56 - 0.02, s0 + 0.05, 56, r_in=sp["bore_r"]))   # the collar between it and the fixed 56: with them, a long bearing for the tubes
    for k in range(8):                                                  # and the rivets through all three (SI 6.3)
        t = TAU * (k + 0.5) / 8
        bm = merge(bm, at(rod(0.6, fix["z"] - fix["thick"] / 2 - 0.12, s1 + 0.15, 16), 11.8 * math.cos(t), 11.8 * math.sin(t)))
    add("sub_plate", H["gridded"](bm, 9.0), "plate", z=sp["z"], mat=plate_mat)
    return made
