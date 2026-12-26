"""The marks on the planets' rings against Fig. 7 of Freeth et al. 2021, unrolled round its centre."""
import os
import sys

import pytest
from mech.ratios import load, solve
from mech.synodic import events

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "tools"))
import gen_dial_textures as gen  # noqa: E402

SPEC = load()
EVENTS = events(SPEC, solve(SPEC))

# degrees from the planet's stone to each mark that shows in the figure (its sense aside: see NOTES.md), read to about 0.3
FIG_7 = {
    "mercury": {"station": (18.3, 18.4), "elongation": (23.2,)},
    "venus": {"station": (28.2, 28.4), "elongation": (46.0, 46.0)},
    "mars": {"station": (135.8, 135.9)},
    "jupiter": {"station": (115.7, 115.8)},
    "saturn": {"station": (109.0,)},
}


@pytest.mark.parametrize("planet", FIG_7)
def test_the_machines_own_events_are_the_marks_of_figure_7(planet):
    for event, read in FIG_7[planet].items():
        for deg in read:
            assert EVENTS[planet][event] == pytest.approx(deg, abs=0.4)


def test_the_marks_come_in_pairs_about_the_stone():
    for planet, marks in gen.ring_events().items():
        away = sorted(deg for _, deg, _ in marks if abs(deg) not in (0.0, 180.0))
        assert away == pytest.approx([-d for d in reversed(away)])
        assert sorted({round(abs(d), 6) for d in away}) == pytest.approx(sorted(EVENTS[planet].values()), abs=1e-5)


def test_one_alphabet_runs_through_the_rings():
    letters = "".join(letter for marks in gen.ring_events().values() for letter, _, _ in marks)
    assert letters == "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ"
