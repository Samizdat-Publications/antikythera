import math
from mech.ratios import load
from mech.layout import solve_layout, check_meshes, check_clearances

SPEC = load()
L = solve_layout(SPEC)


def test_every_arbor_placed():
    arbors = {g["arbor"] for g in SPEC["gears"]}
    missing = sorted(a for a in arbors if a not in L)
    assert not missing, missing


def test_mesh_distances_exact():
    assert check_meshes(SPEC, L) == []


def test_dial_centres_on_vertical_axis():
    assert abs(L["n"].x) < 1e-9 and L["n"].y > 0        # Metonic dial, upper back
    assert abs(L["g"].x) < 1e-9 and L["g"].y < 0        # Saros dial, lower back


def test_pin_slot_offsets():
    assert abs(math.hypot(L["k2"].x - L["k1"].x, L["k2"].y - L["k1"].y) - 1.1) < 1e-9
    assert abs(math.hypot(L["sa3"].x - L["sa4"].x, L["sa3"].y - L["sa4"].y) - 1.50) < 1e-9
    assert abs(math.hypot(L["ju3"].x - L["ju4"].x, L["ju3"].y - L["ju4"].y) - 1.58) < 1e-9
    assert abs(math.hypot(L["ma3"].x - L["ma4"].x, L["ma3"].y - L["ma4"].y) - 6.58) < 1e-9


def test_epicycle_radii_match_table_s9():
    assert abs(math.hypot(L["me3"].lx, L["me3"].ly) - 36.0) < 1e-9
    assert abs(math.hypot(L["ve3"].lx, L["ve3"].ly) - 27.8) < 1e-9
    assert abs(math.hypot(L["nodes"].lx, L["nodes"].ly) - 27.0) < 1e-6      # the hole in Spoke B


def test_the_fragments_fix_where_the_arbors_stand():
    """SI Fig. S12: a flat on Spoke A 31.6 mm out, a hole in Spoke B at 27.0, a hole in Spoke C at 25.6."""
    spokes = SPEC["spokes_deg"]
    for arbor, spoke, r in (("me1", "A", 31.6), ("nodes", "B", 27.0), ("ve1", "C", 25.6)):
        x, y = L[arbor].lx, L[arbor].ly
        assert abs(math.hypot(x, y) - r) < 0.05, arbor
        assert abs((math.degrees(math.atan2(y, x)) - spokes[spoke] + 180) % 360 - 180) < 0.01, arbor


def test_layers_in_front_of_b1_match_the_pillars():
    """SI 6.2.2: 15.0 mm from the disk on b1 to the Strap and 9.7 mm from the Strap to the Circular Plate; everything in
    each space fits inside it, no two wheels on one axis or over one another share a depth, and the wheel with the pin
    of each outer planet lies next to the Circular Plate, its slotted partner behind it (Fig. 6b, S23a)."""
    s = SPEC["structure"]
    front = lambda p: p["z"] + p["thick"] / 2
    back = lambda p: p["z"] - p["thick"] / 2
    g = {x["id"]: x for x in SPEC["gears"]}
    disc = g["b1"]["thick"] / 2 + s["b1"]["disc_thick"]
    assert abs(back(s["strap"]) - disc - 15.0) < 0.01
    assert abs(back(s["circular_plate"]) - front(s["strap"]) - 9.7) < 0.01
    flat = [x for x in SPEC["gears"] if x.get("kind", "spur") == "spur"] + [{**f, "carrier": "b1"} for f in SPEC["followers"]]
    for x in flat:
        if x["z"] > front(g["b1"]) and x["id"] not in ("b0", "q1"):
            assert back(x) >= disc - 1e-9, x["id"]
            for p in ("strap", "circular_plate", "sub_plate"):
                assert front(x) <= back(s[p]) or back(x) >= front(s[p]), (x["id"], p)
    for pin, slot in (("sa68", "sa86a"), ("ju43", "ju65a"), ("ma71", "ma80a")):
        assert back(s["circular_plate"]) > g[pin]["z"] > g[slot]["z"] > front(s["strap"]), pin


def test_five_layers_between_strap_and_circular_plate():
    """SI 6.2.2: five layers of wheels there, interleaved. Fig. 6b, 6c and 6d, from the plate back: Saturn's and Jupiter's first
    wheels, Mars's first wheels, then the pairs of 86, of 65 and of 80, and last the slotted follower of the true Sun."""
    s, g = SPEC["structure"], {x["id"]: x for x in SPEC["gears"]}
    layers = [("sa61", "sa40", "sa68", "ju45", "ju40", "ju43"), ("ma38", "ma40", "ma71"), ("sa86a", "sa86b"), ("ju65a", "ju65b"), ("ma80a", "ma80b")]
    lo, hi = s["strap"]["z"], s["circular_plate"]["z"]
    assert {x["id"] for x in SPEC["gears"] if lo < x["z"] < hi} == {i for layer in layers for i in layer}
    depth = [{g[i]["z"] for i in layer} for layer in layers]
    assert all(len(d) == 1 for d in depth)
    z = [d.pop() for d in depth]
    assert z == sorted(z, reverse=True) and len(set(z)) == 5
    assert next(f["z"] for f in SPEC["followers"] if f["id"] == "true_sun_ptr") < z[-1]


def test_the_pin_disks_are_fixed_to_their_wheels():
    """SI 4.2.2 and 5.4: the disk that carries the pin is fixed to the back of the wheel, for Mercury as for Venus."""
    s, g = SPEC["structure"], {x["id"]: x for x in SPEC["gears"]}
    for disk, wheel in (("mercury", "me20"), ("venus", "r1")):
        d = s["disks"][disk]
        assert abs(d["z"] + d["thick"] / 2 - (g[wheel]["z"] - g[wheel]["thick"] / 2)) < 0.01, disk
    assert s["disks"]["mercury"]["z"] + s["disks"]["mercury"]["thick"] / 2 < g["me40"]["z"] - g["me40"]["thick"] / 2


def test_axes_behind_b1_stand_where_the_ct_slice_shows_them():
    """SI Fig. S16a, scaled by the wheels in the picture: l at 36 to 37 degrees, m at 88 degrees and 47.0 mm out."""
    polar = lambda k: (math.hypot(L[k].x, L[k].y), math.degrees(math.atan2(L[k].y, L[k].x)))
    assert 35.5 < polar("l")[1] < 37.5
    r, a = polar("m")
    assert abs(r - 47.0) < 0.1 and abs(a - 88.3) < 0.5
    assert abs(polar("n")[1] - 90) < 0.01 and abs(polar("g")[1] + 90) < 0.01              # the back dials share the middle line


def test_mercury_and_venus_stand_on_the_line_of_spokes_b_and_d():
    """SI Fig. S21a: the axes of their followers lie over Spoke B and Spoke D."""
    for arbor, spoke in (("me3", "B"), ("ve3", "D")):
        a = math.degrees(math.atan2(L[arbor].ly, L[arbor].lx))
        assert abs((a - SPEC["spokes_deg"][spoke] + 180) % 360 - 180) < 0.01, arbor


def test_layers_behind_b1_lie_close_and_in_order():
    """SI 5.5 and Fig. S16f: the Main Plate about 7.4 mm behind the middle of b1, then b3 and e1, e2, e3, the ring e4 with
    k1 and e5 inside it, k2 and e6, face to face in about 8 mm, and the back plate about 20 mm behind."""
    s, g = SPEC["structure"], {x["id"]: x for x in SPEC["gears"]}
    front, back = (lambda p: p["z"] + p["thick"] / 2), (lambda p: p["z"] - p["thick"] / 2)
    assert abs(s["main_plate"]["z"] + 7.4) < 0.1 and 19.5 < -s["back_plate_z"] < 21
    for near in ("b2", "c1", "c2", "l1", "l2", "m1", "d1"):
        assert back(g[near]) >= front(s["main_plate"]) - 1e-9, near
    order = [("b3", "e1"), ("e2", "d2"), ("e3", "m3"), ("e4", "e5", "k1"), ("e6", "k2")]
    for a, b in zip(order, order[1:]):
        gap = min(back(g[x]) for x in a) - max(front(g[x]) for x in b)
        assert -1e-9 <= gap < 0.6, (a, b, gap)
    assert 6.5 < front(g["e1"]) - back(g["e6"]) < 8.5
    assert g["e4"]["ring_r_in"] > math.hypot(L["k1"].lx, L["k1"].ly) + g["k1"]["module"] * (g["k1"]["teeth"] + 2) / 2


def test_the_solid_wheels_and_square_arbors_behind_b1():
    """The CT shows e3, d2 and m1 as solid discs (SI Figs S16 and S20), and square holes in the wheels fixed to an arbor:
    m1's 4.7 mm (Fig. S16a), those on f and d about 5 (Fig. S16c). A square must leave metal under the teeth."""
    s, g = SPEC["structure"], {x["id"]: x for x in SPEC["gears"]}
    for solid in ("e3", "d2", "m1"):
        assert g[solid]["spokes"] == 0, solid
    side = s["back_arbors"]["squares"]
    assert abs(side["m1"] - 4.7) < 0.2 and abs(side["f1"] - 5.0) < 0.6
    for wheel, a in side.items():
        root = g[wheel]["module"] * (g[wheel]["teeth"] / 2 - 1.25)
        assert a / math.sqrt(2) < root - 0.25, wheel                               # h2, of 15 teeth, is the tightest
    hub, a1 = s["a1_hub"], g["a1"]
    assert abs(hub["key"] - 5.5) < 0.1 and abs(hub["length"] + a1["thick"] - 5.5) < 0.1                      # Fig. S11b


def test_the_bridge_over_the_lunar_wheels():
    """SI Fig. S1 shows its one surviving foot 25.4 mm from axis e. It must stand inside the ring e4, clear of k1 and k2."""
    kb, g = SPEC["structure"]["k_bridge"], {x["id"]: x for x in SPEC["gears"]}
    assert abs(math.hypot(kb["along"], kb["across"]) - 25.4) < 0.2
    assert math.hypot(kb["along"] + kb["foot"][0] / 2, kb["across"] + kb["foot"][1] / 2) < g["e4"]["ring_r_in"]
    for k in ("k1", "k2"):
        near = math.hypot(kb["along"] - math.hypot(L[k].lx, L[k].ly), max(0.0, kb["across"] - kb["foot"][1] / 2))
        assert near > g[k]["module"] * (g[k]["teeth"] + 2) / 2, k


def test_only_two_words_for_what_a_wheel_rests_on():
    assert {x["status"] for x in SPEC["gears"]} == {"surviving", "hypothesised"}


def test_frames():
    assert L["k1"].frame == "e3" and L["nodes"].frame == "b1" and L["c"].frame == "world"
    assert abs(L["k1"].lx - (L["k1"].x - L["e"].x)) < 1e-12


def test_no_overlaps():
    assert check_clearances(SPEC, L) == []
