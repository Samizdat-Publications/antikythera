"""The back dials and plates against Freeth's figures and the correction received on 28 November 2026."""
import math
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gen_dial_textures as T  # noqa: E402
from mech import spiral  # noqa: E402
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


def test_the_spirals_are_half_circles_from_two_centres():
    """Anastasiou et al. 2014; measured ray by ray on Freeth 2014, Fig. 9: on one side of each dial the turns are circles
    about the pointer's arbor, on the other about a point half a pitch away, up for the Metonic and down for the Saros."""
    for (r0, p, turns, start), sign in ((METONIC, 1), (SAROS, -1)):
        for k in range(turns):
            at = lambda t: (spiral.groove(r0, p, t) * math.cos(math.radians(start - 360 * t)),
                            spiral.groove(r0, p, t) * math.sin(math.radians(start - 360 * t)))
            first = [at(k + f / 100) for f in range(51)]
            second = [at(k + 0.5 + f / 100) for f in range(50)]
            assert all(abs(math.hypot(x, y - sign * p / 2) - (r0 + p * k + p / 2)) < 1e-9 for x, y in first)
            assert all(abs(math.hypot(x, y) - (r0 + p * (k + 1))) < 1e-9 for x, y in second)
        assert all(abs(spiral.groove(r0, p, t - 1e-9) - spiral.groove(r0, p, t + 1e-9)) < 1e-6 for t in (0.5, 1, 1.5, 2, 2.5, 3))


def test_the_turns_lie_where_the_figure_has_them():
    """Freeth 2014, Fig. 9, in mm at the scale of the two arbors: the groove on the side struck from the arbor, then the rim."""
    for sp, grooves, rim in ((METONIC, (41.85, 48.65, 55.45, 62.3, 69.1), 75.3), (SAROS, (43.35, 51.1, 58.9, 66.65), 73.85)):
        assert all(abs(spiral.groove(*sp[:2], k + 0.75) - g) < 0.1 for k, g in enumerate(grooves))
        assert abs(T.spiral_edge(*sp, sp[3] - 270) - rim) < 0.1


def test_the_two_dials_interlock_without_touching():
    d = L["n"].y - L["g"].y                            # both on the plate's centre line
    assert abs(L["n"].x) < 1e-9 and abs(L["g"].x) < 1e-9
    lower = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
             for a in (k / 10 for k in range(3600)) for r in [T.spiral_edge(*SAROS, a)]]
    worst = min(math.hypot(x, y - d) - T.spiral_edge(*METONIC, math.degrees(math.atan2(y - d, x))) for x, y in lower if y > 40)
    assert 0.4 < worst < 1.0                           # as large as they can be, and clear of each other
    # they do interlock: plain discs of their largest radii would overlap
    assert max(T.spiral_edge(*SAROS, a) for a in range(360)) + max(T.spiral_edge(*METONIC, a) for a in range(360)) > d + 3


def built(name):
    """A size the Blender build uses, read from its source."""
    src = open(os.path.join(ROOT, "blender", "dials.py"), encoding="utf-8").read()
    names, values = next(line for line in src.splitlines() if re.match(rf"([A-Z_]+, )*{name}\b.* = ", line)).split(" = ", 1)
    return float(values.split("#")[0].split(", ")[names.split(", ").index(name)])


def test_the_dials_go_right_up_to_the_edge_of_the_back_plate():
    """All four sides, to within half a millimetre of Freeth 2014, Fig. 9 (correction received on 28 November 2026)."""
    w, h, cy = built("BACK_SHOWN_W") / 2, built("BACK_SHOWN_H") / 2, built("PLATE_CY")
    far = lambda sp, c, s: max(T.spiral_edge(*sp, a / 4) * f(math.radians(a / 4)) * s for a in range(1440) for f in [c])
    top = cy + h - (L["n"].y + far(METONIC, math.sin, 1))
    bottom = (L["g"].y - far(SAROS, math.sin, -1)) - (cy - h)
    assert abs(top - 4.4) < 0.5 and abs(bottom - 4.2) < 0.5
    for sp, right, left in ((METONIC, 2.8, 6.8), (SAROS, 8.2, 5.0)):
        assert abs(w - far(sp, math.cos, 1) - right) < 0.5 and abs(w - far(sp, math.cos, -1) - left) < 0.5


def test_the_small_dials_stand_where_the_figure_has_them():
    """Freeth 2014, Fig. 9, seen from the back, from the arbor of the great dial they stand in. The Games dial's distance is
    that of its gears, which the 2008 SI gives as 24.4 mm; the figure has it a millimetre nearer."""
    seen = lambda a, b: (-(L[a].x - L[b].x), L[a].y - L[b].y)
    for a, b, want, tol in (("i", "g", (24.04, 7.32), 0.05), ("cal", "n", (-19.86, -0.96), 0.05), ("o", "n", (23.43, -0.97), 1.1)):
        got = seen(a, b)
        assert math.hypot(got[0] - want[0], got[1] - want[1]) < tol, a
    x, y = seen("i", "g")                              # the Exeligmos dial just clears the innermost turn of the Saros
    for a in range(360):
        px, py = x + T.EXELIGMOS_R * math.cos(math.radians(a)), y + T.EXELIGMOS_R * math.sin(math.radians(a))
        t = ((T.SAROS_START - math.degrees(math.atan2(py, px))) % 360) / 360
        assert math.hypot(px, py) < spiral.groove(T.SAROS_R0, T.SAROS_PITCH, t) - spiral.GROOVE / 2


def test_the_dial_plate_is_square_and_the_parapegma_fills_the_rest():
    up, lo = T.PARAPEGMA_PLATES["parapegma_upper"], T.PARAPEGMA_PLATES["parapegma_lower"]
    assert T.DIAL_PLATE_HALF > 80.5                    # the dial opening's radius
    assert abs(2 * T.DIAL_PLATE_HALF - T.PLATE_SHOWN_W) < 2
    assert 0 < up["y0"] - T.DIAL_PLATE_HALF < 0.5 and 0 < -T.DIAL_PLATE_HALF - lo["y1"] < 0.5
    # the shares of the front's height in Freeth et al. 2021, Fig. 1a, measured along the figure: 21.9, 52.3 and 25.8%
    y0, y1 = T.FRONT_SHOWN
    shown = y1 - y0
    assert abs((y1 - T.DIAL_PLATE_HALF) / shown - 0.219) < 0.005 and abs(2 * T.DIAL_PLATE_HALF / shown - 0.523) < 0.005
    assert abs((-T.DIAL_PLATE_HALF - y0) / shown - 0.258) < 0.005
    # and the case leaves just that much showing: its boards are 9 mm thick
    src = open(os.path.join(ROOT, "blender", "dials.py"), encoding="utf-8").read()
    assert 'FRONT_W = 2 * DIALS["dial_plate_half"]' in src and "plate_with_hole_bm(FRONT_W, FRONT_W," in src and "box_bm(FRONT_W, pl[" in src    # the metal too, not only what shows (2021, Fig. S25)
    assert built("CASE_H") - 18 == shown and built("PLATE_CY") == (y0 + y1) / 2
    assert abs(built("PLATE_CY") + built("PLATE_H") / 2 - up["y1"]) < 1e-9 and abs(built("PLATE_CY") - built("PLATE_H") / 2 - lo["y0"]) < 1e-9


class Recorder(T.Dial):
    """The dial as it is drawn, with every piece of lettering noted: text, place, angle, size."""

    def __init__(self, *a, **k):
        super().__init__(*a, **{**k, "px": 256})
        self.said, self.signs = [], []
        Recorder.last = self

    def text(self, x, y, s, mm, angle=0.0, **k):
        self.said.append((s, x, y, angle % 360, mm))

    def said_sign(self, s, x, y):
        self.signs.append((s, x, y))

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
    # cell 2, the first glyph: Sigma outside, the hour sign under it and its index letter Alpha inside
    near = sorted((g for g in [*glyphs, *D.signs] if math.hypot(g[1], g[2]) < r0 + T.SAROS_PITCH * 1.1 and g[1] > 0 and g[2] > 0
                   and abs(math.degrees(math.atan2(g[1], g[2])) - 1.5 * 360 / 55.75) < 2), key=lambda g: -math.hypot(g[1], g[2]))
    assert [g[0] for g in near] == ["Σ", "ωρ", "Α"]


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
    assert len(D.signs) == len(single) + sum(len(T.OBSERVED_HOURS[m]) for m in glyphs if m in T.OBSERVED_HOURS)
    assert 67 in single and len(double) > 0


def test_the_signs_for_day_and_night_stand_one_over_the_other(monkeypatch):
    """Freeth 2014, Fig. 4: Mu over Eta for "of the day", Upsilon over Nu for "of the night", beside the eclipse and before its hour."""
    lines = []
    monkeypatch.setattr(T, "sign_line", lambda D, x, y, signs, *a: lines.append(signs))
    drawn(monkeypatch, T.back_lower, XY["g"], XY["i"])
    stacks = [s for line in lines for s in line if isinstance(s, tuple)]
    assert set(stacks) == {("Μ", "Η"), ("Υ", "Ν")}
    assert all(line[0] == ("Σ" if ("Μ", "Η") in line else "Η") for line in lines if any(isinstance(s, tuple) for s in line))
    assert ["Σ", ("Μ", "Η"), "ωρ", "Ε"] in lines and ["Σ", ("Μ", "Η")] in lines          # a cell with two eclipses, and one with one


def test_the_exeligmos_numerals_follow_the_rim(monkeypatch):
    """Freeth 2014, Fig. 4: Eta and Iota-stigma near the rim, tops outward."""
    D = drawn(monkeypatch, T.back_lower, XY["g"], XY["i"])
    cx, cy = -(XY["i"][0] - XY["g"][0]), XY["i"][1] - XY["g"][1]
    said = {s: (x - cx, y - cy, a) for s, x, y, a, _ in D.said if math.hypot(x - cx, y - cy) < T.EXELIGMOS_R}
    assert set(said) == {"Η", "ΙϚ"}
    for x, y, a in said.values():
        assert tops(x, y, a) == 1 and math.hypot(x, y) > 0.75 * T.EXELIGMOS_R


def test_the_excluded_days_stand_with_their_tops_outward(monkeypatch):
    """Freeth et al. 2021, Fig. 1a, as the month names above them do."""
    D = drawn(monkeypatch, T.back_upper, XY["n"], XY["o"], XY["cal"])
    ring = [(s, x, y, a) for s, x, y, a, _ in D.said if T.METONIC_R0 - 3 < math.hypot(x, y) < T.METONIC_R0 + T.METONIC_PITCH - 1.2
            and s in T.METONIC_EXCLUDED.values()]
    assert len(ring) == 22
    assert all(tops(x, y, a) == 1 for _, x, y, a in ring)
