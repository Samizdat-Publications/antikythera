"""The marks on the planets' rings against Fig. 7 of Freeth et al. 2021, unrolled round its centre."""
import math
import os
import sys

import pytest
from mech.ratios import load, solve
from mech.synodic import OUTPUT, PIN, events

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


# the letters in the order their events come, from the conjunction beyond the Sun: Fig. 8, and the days its lines count
# between them ("349 days to the morning station" after Mars's conjunction)
IN_TIME = {"mercury": "ΑΒΓΔΖΕ", "venus": "ΗΘΙΚΜΛ", "mars": "ΞΟΠΝ", "jupiter": "ΣΤΥΡ", "saturn": "ΧΨΩΦ"}


@pytest.mark.parametrize("planet", IN_TIME)
def test_the_sun_pointer_meets_each_mark_when_its_event_comes(planet):
    """Turn the device through one cycle and note where the Sun pointer stands from the stone, clockwise, at each event as it comes."""
    rates, pins = solve(SPEC), {c["a"]: c for c in SPEC["couplings"] if c["type"] in ("pin_slot", "pin_follower")}
    c, inner = pins[PIN[planet]], planet in ("mercury", "venus")
    q = c["pin_r_mm"] / c["centre_r_mm"] if inner else c["offset_mm"] / c["pin_r_mm"]
    mean = 1.0 if inner else float(rates[OUTPUT[planet]])
    epi = abs(float(rates[PIN[planet]] - rates["b1"])) if inner else 1.0 - mean          # turns round the epicycle in a year
    n, ahead = 72000, []                                                                 # how far the stone is ahead of the Sun
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        swing = math.degrees(math.atan2(q * math.sin(a), 1 + q * math.cos(a)))
        ahead.append(swing if inner else swing - math.degrees(a))
    dt = 1 / epi / n
    speed = [(ahead[i + 1] - ahead[i]) / dt + 360 for i in range(n)]                     # of the stone along the Zodiac, degrees a year
    seen = [(0, 0.0)] + [(i, -ahead[i]) for i in range(1, n) if speed[i - 1] * speed[i] < 0]      # the conjunction, then the two stations
    seen.append((n // 2, -ahead[n // 2]))                                                # half way round: nearest the Earth
    if inner:
        seen += [(k, -ahead[k]) for k in (max(range(n), key=ahead.__getitem__), min(range(n), key=ahead.__getitem__))]
    marks = {letter: deg for letter, deg, _ in gen.ring_events()[planet]}
    assert len(seen) == len(IN_TIME[planet])
    for letter, (_, sun) in zip(IN_TIME[planet], sorted(seen)):
        assert abs((marks[letter] - sun + 180) % 360 - 180) < 0.05, letter


def test_one_alphabet_runs_through_the_rings():
    letters = "".join(letter for marks in gen.ring_events().values() for letter, _, _ in marks)
    assert letters == "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ"
