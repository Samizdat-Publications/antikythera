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
    """As near as Freeth 2014, Fig. 9 has them: measured there from each dial's rim to the plate's edge, right and left,
    at the scale of the Saros dial. The inscriptions need the room at the right."""
    half = 154.0 / 2                                   # BACK_SHOWN_W in blender/dials.py
    for sp, figure in ((METONIC, (2.9, 5.6)), (SAROS, (8.4, 3.6))):
        reach = [max(T.spiral_edge(*sp, a) * math.cos(math.radians(a)) * s for a in range(360)) for s in (1, -1)]
        assert all(abs(half - r - f) < 1.8 for r, f in zip(reach, figure))


def test_the_dial_plate_is_square_and_the_parapegma_fills_the_rest():
    up, lo = T.PARAPEGMA_PLATES["parapegma_upper"], T.PARAPEGMA_PLATES["parapegma_lower"]
    assert T.DIAL_PLATE_HALF > 80.5                    # the dial opening's radius
    assert abs(2 * T.DIAL_PLATE_HALF - T.PLATE_SHOWN_W) < 2
    assert 0 < up["y0"] - T.DIAL_PLATE_HALF < 0.5 and 0 < -T.DIAL_PLATE_HALF - lo["y1"] < 0.5
    # the shares of the plate's height in Freeth et al. 2021, Fig. 1a, measured off the figure: 23, 50 and 27%
    shown = 322.0
    assert abs((151 - up["y0"]) / shown - 0.226) < 0.02 and abs((lo["y1"] + 171) / shown - 0.276) < 0.02


class Recorder(T.Dial):
    """The dial as it is drawn, with every piece of lettering noted: text, place, angle, size."""

    def __init__(self, *a, **k):
        super().__init__(*a, **{**k, "px": 256})
        self.said = []
        Recorder.last = self

    def text(self, x, y, s, mm, angle=0.0, **k):
        self.said.append((s, x, y, angle % 360, mm))

    def finish(self, patina=True):
        return {}


def drawn(monkeypatch, make, *axes):
    monkeypatch.setattr(T, "Dial", Recorder)
    make(*axes)
    return Recorder.last


def tops(x, y, angle):
    """+1 if the tops of the letters point away from the centre, -1 if toward it, 0 if neither."""
    a = math.radians(angle + 90)
    c = (x * math.cos(a) + y * math.sin(a)) / math.hypot(x, y)
    return 1 if c > 0.99 else -1 if c < -0.99 else 0


XY = {k: (L[k].x, L[k].y) for k in ("n", "o", "cal", "g", "i")}


def test_the_glyphs_stand_with_their_tops_outward_and_the_index_letter_inmost(monkeypatch):
    """Freeth 2014, Fig. 4, traced from the fragments; Freeth et al. 2021, Fig. 1a."""
    D = drawn(monkeypatch, T.back_lower, XY["g"], XY["i"])
    r0 = T.SAROS_R0
    glyphs = [(s, x, y, a) for s, x, y, a, _ in D.said if math.hypot(x, y) > r0]
    assert len(glyphs) > 100
    assert all(tops(x, y, a) == 1 for _, x, y, a in glyphs)
    # cell 2, the first glyph: Sigma outside, its index letter Alpha inside
    near = sorted((g for g in glyphs if math.hypot(g[1], g[2]) < r0 + T.SAROS_PITCH * 1.1 and g[1] > 0 and g[2] > 0
                   and abs(math.degrees(math.atan2(g[1], g[2])) - 1.5 * 360 / 55.75) < 2), key=lambda g: -math.hypot(g[1], g[2]))
    assert [g[0] for g in near] == ["Σ ωρ", "Α"]


def test_all_51_glyphs_carry_an_index_mark():
    """Two alphabets and three further symbols, in months 213, 214 and 219 (Freeth 2014, Fig. 4 and Table S1; 2019)."""
    marks = T.saros_index()
    assert len(marks) == 51 and len(set(marks.values())) == 51
    assert [marks[m] for m in (2, 102, 107, 208)] == [("Α", False), ("Ω", False), ("Α", True), ("Ω", True)]
    assert [marks[m][0] for m in (213, 214, 219)] == ["sym1", "sym2", "sym3"]
    # 213 and 219 are cut in line 29. Of the sign for 214 nothing survives (2019), so its place is left empty: the
    # 3 and 4 of the figures are stand-ins that "looked nothing like" the signs
    assert T.EXTRA_INDEX["sym1"] and T.EXTRA_INDEX["sym3"] and not T.EXTRA_INDEX["sym2"]


def test_a_restored_glyph_with_one_eclipse_keeps_the_hour_sign(monkeypatch):
    """Freeth 2014, Fig. 4: the hour sign without a number where a cell has one eclipse and its time is lost, and no
    room for it where there are two."""
    D = drawn(monkeypatch, T.back_lower, XY["g"], XY["i"])
    glyphs = {g.month: g for g in T.glyph_table()}
    single = [m for m, g in glyphs.items() if g.lunar != g.solar and m not in T.OBSERVED_HOURS]
    double = [m for m, g in glyphs.items() if g.lunar and g.solar and m not in T.OBSERVED_HOURS]
    said = [s for s, x, y, *_ in D.said if math.hypot(x, y) > T.SAROS_R0]
    assert sum(s in ("Σ ωρ", "Η ωρ") for s in said) == len(single)
    assert 67 in single and len(double) > 0


def test_the_exeligmos_numerals_follow_the_rim(monkeypatch):
    """Freeth 2014, Fig. 4: Eta and Iota-stigma near the rim, tops outward."""
    D = drawn(monkeypatch, T.back_lower, XY["g"], XY["i"])
    cx, cy = -(XY["i"][0] - XY["g"][0]), XY["i"][1] - XY["g"][1]
    said = {s: (x - cx, y - cy, a) for s, x, y, a, _ in D.said if math.hypot(x - cx, y - cy) < T.SUBDIAL_R}
    assert set(said) == {"Η", "ΙϚ"}
    for x, y, a in said.values():
        assert tops(x, y, a) == 1 and math.hypot(x, y) > 0.75 * T.SUBDIAL_R


def test_the_excluded_days_stand_with_their_tops_outward(monkeypatch):
    """Freeth et al. 2021, Fig. 1a, as the month names above them do."""
    D = drawn(monkeypatch, T.back_upper, XY["n"], XY["o"], XY["cal"])
    ring = [(s, x, y, a) for s, x, y, a, _ in D.said if T.METONIC_R0 - 3 < math.hypot(x, y) < T.METONIC_R0 + T.METONIC_PITCH - 1.2
            and s in {g for g, _ in T.METONIC_EXCLUDED.values()}]
    assert len(ring) == 22
    assert all(tops(x, y, a) == 1 for _, x, y, a in ring)
