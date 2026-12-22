"""The back dials and plates against Freeth's figures and the correction received on 28 November 2026."""
import math
import os
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gen_dial_textures as T  # noqa: E402
from mech.layout import solve_layout  # noqa: E402
from mech.ratios import load  # noqa: E402

L = solve_layout(load())
METONIC = (T.METONIC_R0, T.METONIC_PITCH, T.METONIC_TURNS, T.METONIC_START)
SAROS = (T.SAROS_R0, T.SAROS_PITCH, T.SAROS_TURNS, T.SAROS_START)


def test_the_metonic_starts_at_the_bottom_and_the_saros_at_the_top():
    assert T.METONIC_START % 360 == 270
    assert T.SAROS_START % 360 == 90


def test_the_excluded_day_numerals_fall_at_the_right_as_on_fragment_b():
    # cells 33 to 45 of the innermost turn, clockwise from the bottom: the last quarter turn or so, at the right
    for cell in (35, 37, 39, 41, 43, 45):
        a = math.radians(T.METONIC_START - 360.0 * (cell - 0.5) / 47)
        assert math.cos(a) > 0.2


def test_the_two_dials_interlock_without_touching():
    d = L["n"].y - L["g"].y                            # both on the plate's centre line
    assert abs(L["n"].x) < 1e-9 and abs(L["g"].x) < 1e-9
    lower = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
             for a in (k / 10 for k in range(3600)) for r in [T.spiral_edge(*SAROS, a)]]
    worst = min(math.hypot(x, y - d) - T.spiral_edge(*METONIC, math.degrees(math.atan2(y - d, x))) for x, y in lower if y > 40)
    assert 0.25 < worst < 1.0                          # as large as they can be, and clear of each other
    # they do interlock: plain discs of their largest radii would overlap
    assert max(T.spiral_edge(*SAROS, a) for a in range(360)) + max(T.spiral_edge(*METONIC, a) for a in range(360)) > d + 3


def test_the_dials_reach_the_edges_of_the_back_plate():
    half = 146.0 / 2                                   # BACK_SHOWN_W in blender/dials.py
    for sp in (METONIC, SAROS):
        reach = [max(T.spiral_edge(*sp, a) * math.cos(math.radians(a)) * s for a in range(360)) for s in (1, -1)]
        assert all(half - 7.0 < r < half - 1.0 for r in reach)


def test_the_dial_plate_is_square_and_the_parapegma_fills_the_rest():
    up, lo = T.PARAPEGMA_PLATES["parapegma_upper"], T.PARAPEGMA_PLATES["parapegma_lower"]
    assert T.DIAL_PLATE_HALF > 80.5                    # the dial opening's radius
    assert abs(2 * T.DIAL_PLATE_HALF - T.PLATE_SHOWN_W) < 2
    assert 0 < up["y0"] - T.DIAL_PLATE_HALF < 0.5 and 0 < -T.DIAL_PLATE_HALF - lo["y1"] < 0.5
    # the shares of the plate's height in Freeth et al. 2021, Fig. 1a, measured off the figure: 23, 50 and 27%
    shown = 322.0
    assert abs((151 - up["y0"]) / shown - 0.226) < 0.02 and abs((lo["y1"] + 171) / shown - 0.276) < 0.02
