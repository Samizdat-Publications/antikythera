"""The Metonic calendar's month structure against the constraints of Freeth et al. 2008 SI 3.3."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "tools"))
from gen_dial_textures import GREEK_NUMERALS, METONIC_EXCLUDED, metonic_cells  # noqa: E402

CELLS = metonic_cells()


def first_cells():
    return [i + 1 for i, (_y, _m, first) in enumerate(CELLS) if first]


def intercalary_cells():
    """The cell of each repeated month: the second of two consecutive cells with the same month."""
    return [i + 1 for i in range(1, 235) if CELLS[i][1] == CELLS[i - 1][1]]


def test_235_months_19_years():
    assert len(CELLS) == 235
    assert len(first_cells()) == 19


def test_intercalations_where_the_inscriptions_put_them():
    ic = intercalary_cells()
    assert len(ic) == 7
    assert sum(2 < c <= 37 for c in ic) == 2          # "two intercalary months fell between cells 2 and 37"
    assert sum(49 < c <= 87 for c in ic) == 1         # "one between cells 49 and 87"
    assert sum(96 < c <= 133 for c in ic) == 2        # "two between cells 96 and 133"
    assert sum(142 < c <= 175 for c in ic) == 1       # "one between cells 142 and 175"
    assert sum(c > 189 for c in ic) == 1              # "and one after cell 189"


# The months that can still be read, cell by cell (Jones 2020, ISAW Papers 17, Table 3): first cell, year, months.
# The doubled month in year 11 is attested; Freeth et al. 2021, Fig. 1a, doubles the same month in year 14.
PRESERVED = [(1, 1, [1, 2, 3]), (31, 3, list(range(5, 13))), (39, 4, list(range(1, 12))), (79, 7, list(range(4, 13))),
             (88, 8, list(range(1, 11))), (127, 11, [3, 4, 4] + list(range(5, 13))), (138, 12, list(range(1, 7))),
             (175, 15, list(range(1, 13))), (187, 16, [1, 2, 3]), (226, 19, [3, 4]), (235, 19, [12])]


def test_every_preserved_month_stands_in_its_cell():
    for first, year, months in PRESERVED:
        got = [CELLS[first - 1 + i][:2] for i in range(len(months))]
        assert got == [(year, m) for m in months], f"cells from {first}"


def test_the_doubled_month_is_machaneus():
    assert {CELLS[c - 1][1] for c in intercalary_cells()} == {4}
    assert 129 in intercalary_cells()
    assert 137 not in first_cells()                    # year 12 must not begin in cell 137


def test_the_ring_of_excluded_days():
    """22 numerals round the inner turn, one for each hollow month on that radius (Jones 2020; Freeth et al. 2021 SI 6.4.5)."""
    ring = METONIC_EXCLUDED
    assert len(ring) == 22
    surviving = {1: 1, 33: 2, 35: 6, 37: 11, 39: 15, 41: 19, 43: 23, 45: 27}        # Fragment B (2008 SI 3.2)
    drawn = {3: 5, 5: 9, 7: 13, 9: 17, 11: 21, 15: 30, 18: 4, 20: 8, 22: 12, 24: 16, 26: 20, 28: 24, 30: 28}  # 2021, Fig. 1a
    for cell, day in {**surviving, **drawn}.items():
        assert ring[cell][0] == GREEK_NUMERALS[day], f"cell {cell}"
    # one day in 64 or so is dropped, evenly, and the ring closes on itself: 47 months of 30 days less 22
    cells = sorted(ring)
    days = [30 * (c - 1) + next(d for d, g in GREEK_NUMERALS.items() if g == ring[c][0]) for c in cells]
    gaps = [b - a for a, b in zip(days, days[1:] + [days[0] + 47 * 30])]
    assert set(gaps) <= {64, 65}
    assert {c for c in ring if not ring[c][1]} == set(surviving) - {1}               # only what survives is in full ink
