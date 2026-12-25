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


def test_frames():
    assert L["k1"].frame == "e3" and L["nodes"].frame == "b1" and L["c"].frame == "world"
    assert abs(L["k1"].lx - (L["k1"].x - L["e"].x)) < 1e-12


def test_no_overlaps():
    assert check_clearances(SPEC, L) == []
