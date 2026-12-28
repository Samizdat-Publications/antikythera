"""The teeth of the surviving wheels are as deep as they were measured (Freeth et al. 2021, SI Table S8), and every pair runs free."""
import json
import os

import pytest

SPEC = json.load(open(os.path.join(os.path.dirname(__file__), "..", "..", "data", "gears.json"), encoding="utf-8"))
G = {g["id"]: g for g in SPEC["gears"]}

# outer and inner radius in mm, each to 0.1. The table prints f1's two the wrong way round. a1 and q1 are crown wheels and have none.
TABLE_S8 = {
    "b1": (65.0, 63.8), "b2": (15.7, 15.0), "b3": (9.2, 8.3), "c1": (10.3, 9.4), "c2": (11.0, 10.5), "d1": (5.8, 5.1), "d2": (31.7, 30.6),
    "e1": (9.7, 8.6), "e2": (7.8, 7.1), "e3": (52.4, 51.5), "e4": (49.9, 49.1), "e5": (13.1, 12.2), "e6": (13.9, 12.9), "f1": (13.6, 12.9),
    "f2": (8.2, 7.4), "g1": (14.4, 13.4), "g2": (4.9, 4.1), "h1": (13.7, 13.0), "h2": (3.8, 3.0), "i1": (13.2, 12.6), "k1": (13.3, 12.6),
    "k2": (14.0, 13.1), "l1": (9.0, 8.3), "l2": (13.3, 12.5), "m1": (24.7, 23.6), "m2": (4.0, 3.7), "o1": (12.8, 12.2), "r1": (16.9, 15.9),
}
# k2 and e6 are cut to 0.534 so that both pairs of the Moon's four wheels of 50 can stand 1.1 mm apart (test_layout.py)
CLOSE = {"k2": 0.21}


def depth(g):
    return g.get("tooth_mm", 1.8 * g["module"])


@pytest.mark.parametrize("gid", TABLE_S8)
def test_the_surviving_teeth_are_as_deep_as_measured(gid):
    g, (outer, inner) = G[gid], TABLE_S8[gid]
    assert g["status"] == "surviving" and "tooth_mm" in g
    assert depth(g) == pytest.approx(outer - inner, abs=0.101)                      # each radius is rounded to 0.1
    r = g["teeth"] * g["module"] / 2
    assert r + depth(g) / 2 == pytest.approx(outer, abs=CLOSE.get(gid, 0.101))
    assert r - depth(g) / 2 == pytest.approx(inner, abs=CLOSE.get(gid, 0.101))


@pytest.mark.parametrize("pair", [m for m in SPEC["meshes"] if all(G[i].get("kind", "spur") == "spur" for i in m[:2])], ids=lambda m: "~".join(m[:2]))
def test_no_tooth_reaches_the_bottom_of_the_space_it_enters(pair):
    a, b = (G[i] for i in pair[:2])
    plays = SPEC["mesh_play_mm"]
    play = plays.get("~".join(pair[:2]), plays.get("~".join(pair[1::-1]), SPEC["backlash_mm"]))
    assert abs(depth(a) - depth(b)) / 2 <= play + 1e-9                               # tip into root
    assert (depth(a) + depth(b)) / 2 - play >= 0.3                                   # and still in mesh
