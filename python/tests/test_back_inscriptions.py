"""The eclipse inscriptions beside the lower back dial, against Freeth 2014 (PLOS ONE 9(7), e103275), Figs 7, 8 and 9, and the
index letters under them against his revision of 2019 (Palgrave Communications 5, 7), Figs 1, 2, 6 and 7c."""
import math
import os
import re
import sys
import unicodedata

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gen_dial_textures as T  # noqa: E402
from mech.eym import glyph_table  # noqa: E402

# Fig. 8 (B), Charles Crowther's transcription as printed: square brackets round what is restored
PRINTED = {
    1: "ΙΤΟ", 2: "ΙΚΡΑΙΤ", 3: "ΙΝΟΝ", 4: "Ο",
    5: "ἀπὸ Βο[ρέου,] περιΐσταντ[αι]", 6: "δὲ καὶ [κατα]λήγουσι πρ[ὸς]", 7: "Λίβα ΩΕΑΙ, τ[ὸ δὲ] χρῶ-", 8: "μα μέλαν.",
    10: "ἀπὸ Θραικί[ου,] περι-", 11: "ΐστανται δὲ κ[αὶ]", 12: "καταλήγο[υσι]", 13: "πρὸς Ἀπη[λι]-", 14: "ώτην [μεγά]-",
    15: "λην, τὸ δ[ὲ]", 16: "χρῶμα", 17: "πυρρ[όν.]",
    19: "[ἀπὸ Ζε]-", 20: "φύ[ρου, πε]-", 21: "ριΐστ[αν]-", 22: "ται δὲ", 23: "Νότον κ[αὶ]", 24: "καταλήγου-", 25: "σιν πρὸς Ἀ[πη]-",
    26: "λιώτην μ[έ]-", 27: "σαι, τὸ δὲ χρῶ-", 28: "μα μέλαν.",
    30: "ἀπὸ Νότου, περι-", 31: "ΐστανται δὲ καὶ", 32: "καταλήγουσιν", 33: "πρὸς Ἀπηλιώτην", 34: "μικράν, τὸ δὲ χρῶμα", 35: "μέλαν",
}
# the index letters under each text, first alphabet 1 and second 2, as revised in 2019 (Fig. 7c): the sign of month 219 was
# found at the head of line 29, and Chi moved from line 18 to a text of which nothing is left
GROUPS = {9: "Ν1 Λ2 Β1 Φ2", 18: "Ζ1 Θ2 Σ2 Ρ1", 29: "sym3 sym1 Π2 Κ1 Ζ2 Φ1", 36: "Τ1 Η2 Θ1 Ρ2 Ψ2"}


def capitals(s):
    """Letters only, as cut: capitals without accents, final sigma as any other; with whether each is restored."""
    out, inside = [], False
    for c in unicodedata.normalize("NFD", s):
        if c in "[]":
            inside = c == "["
        elif c.isalpha():
            out.append((c.upper().replace("ς", "Σ"), inside))
    return out


def test_the_text_is_the_published_one():
    assert sorted(T.ECLIPSE_LINES) == sorted(PRINTED)
    for n, printed in PRINTED.items():
        want, got = capitals(printed), [(c, f) for c, f in T.eclipse_letters(n) if c != " "]
        if n == 2:                                     # the tracing shows a doubtful Mu before it
            assert got.pop(0) == ("Μ", True)
        assert [c for c, _ in got] == [c for c, _ in want], n
        for (c, faint), (_, restored) in zip(got, want):
            assert faint or not restored, (n, c)       # nothing he restores is cut as if it survived


def test_most_of_the_text_survives():
    letters = [f for n in T.ECLIPSE_LINES for c, f in T.eclipse_letters(n) if c != " "]
    assert 0.7 < letters.count(False) / len(letters) < 0.85
    assert all(f for c, f in T.eclipse_letters(19))    # the one line of which nothing can be read
    assert [c for n in range(30, 36) for c, f in T.eclipse_letters(n) if f] == ["Ν"]        # one letter of the last text is doubtful


def test_the_index_letters_are_the_glyphs_they_key():
    """2019, Fig. 7c: solar eclipses in descending order of distance north of the node, with one letter out of its place."""
    month = {mark: m for m, mark in T.saros_index().items()}
    glyph = {g.month: g for g in glyph_table()}
    north = lambda g: g.nm_dist if g.nm_node == "A" else -g.nm_dist
    seen = []
    for n, printed in GROUPS.items():
        marks = [(m, bar is not None) for m, bar, _ in T.ECLIPSE_INDEX[n]]
        assert [m if m.startswith("sym") else m + "12"[b] for m, b in marks] == printed.split(), n
        solar = [glyph[month[m]] for m in marks]
        assert all(g.solar for g in solar)
        seen.append([north(g) for g in solar])
    assert seen == [[15, 14, 13, 12], [10, 9, 11, 8], [3, 2, 1, 0, -1, -2], [-3, -4, -5, -6, -7]]
    # the two texts with nothing left hold the rest, 5 and 4: 28 solar eclipses in all
    assert sorted(north(g) for g in glyph_table() if g.solar and north(g) not in sum(seen, [])) == [4, 5, 6, 7, 16, 17, 18, 19, 20]


def test_the_sign_at_the_head_of_line_29_is_the_one_he_traced():
    """2019, Figs 2 and 6: wide, low, open at the top, on the line, just left of the sign like a 2."""
    line = [p for p in T.eclipse_layout() if p.line == 29]
    assert [p.mark for p in line[:2]] == ["sym3", "sym1"] and line[0].x < line[1].x
    assert not line[0].faint and line[0].bar is None   # traced in the metal
    pts = [q for s in T.EXTRA_INDEX["sym3"] for q in s]
    wide, high = (max(q[k] for q in pts) - min(q[k] for q in pts) for k in (0, 1))
    assert 1.0 < wide < 1.3 and 0.45 < high < 0.6 and min(q[1] for q in pts) < -0.4


def shown_half():
    src = open(os.path.join(ROOT, "blender", "dials.py"), encoding="utf-8").read()
    return float(re.search(r"^BACK_SHOWN_W, BACK_SHOWN_H = ([\d.]+)", src, re.M).group(1)) / 2


def test_the_plate_shows_as_much_at_the_sides_as_in_the_figure():
    """Fig. 9: the plate is 1362 px wide where the Saros dial reaches 610 px to the right of its centre."""
    reach = T.spiral_edge(T.SAROS_R0, T.SAROS_PITCH, T.SAROS_TURNS, T.SAROS_START, 0.0)
    assert abs(2 * shown_half() - 1362 / 610 * reach) < 1.5


def test_every_letter_stands_on_the_plate_clear_of_the_dial():
    half = shown_half()
    for p in T.eclipse_layout():
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y = p.x + sx * p.w / 2, p.y + sy * p.cap / 2
                edge = T.spiral_edge(T.SAROS_R0, T.SAROS_PITCH, T.SAROS_TURNS, T.SAROS_START, math.degrees(math.atan2(y, x)))
                assert math.hypot(x, y) > edge + 0.2, p
                assert 0 < x < half - 0.3, p


def test_the_lettering_is_the_size_he_gives():
    """'The letters average 1.6 mm high' at a line spacing of 2.5 mm; the drawing's scale is a few per cent under his."""
    pieces = T.eclipse_layout()
    assert 1.4 < sum(p.cap for p in pieces) / len(pieces) < 1.7
    ys = {p.line: p.y for p in pieces}
    assert sorted(ys) == list(range(1, 37))
    steps = [ys[n] - ys[n + 1] for n in range(1, 36) if n != 18]
    assert all(s > 1.8 for s in steps) and 2.3 < sum(steps) / len(steps) < 2.7
    assert ys[18] - ys[19] > 40                        # the widest part of the dial stands between the two pairs


def test_letters_of_a_line_do_not_run_into_each_other():
    by = {}
    for p in T.eclipse_layout():
        by.setdefault(p.line, []).append(p)
    for n, ps in by.items():
        ps.sort(key=lambda p: p.x)
        assert all(a.x + a.w / 2 <= b.x - b.w / 2 + 0.02 for a, b in zip(ps, ps[1:])), n


def test_the_sheet_holds_every_letter_once():
    sheet = T.eclipse_sheet()
    for p in T.eclipse_layout():
        inside = [b for b in sheet["blocks"] if b["x"][0] < p.x - p.w / 2 and p.x + p.w / 2 < b["x"][1]
                  and b["y"][0] < p.y - p.cap / 2 and p.y + p.cap / 2 < b["y"][1]]
        assert len(inside) == 1, p
    for b in sheet["blocks"]:                          # the lettering keeps its proportions on the plate
        mm = (b["x"][1] - b["x"][0]) / (b["y"][1] - b["y"][0])
        uv = (b["u"][1] - b["u"][0]) * sheet["px"][0] / ((b["v"][1] - b["v"][0]) * sheet["px"][1])
        assert abs(mm / uv - 1) < 1e-3
        assert b["x"][1] <= shown_half()
