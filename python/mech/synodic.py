"""Where the Sun stands from each planet at the events of its synodic cycle, on the machine's own devices.

The 2021 paper has the marks on the planets' rings laid out by turning the mechanism itself (SI 6.4.6). Each device is
a circle on a circle, so its events come in pairs, the same distance either side of the conjunctions: the pin's
circle and the distance between the centres give the greatest elongation, and with the period relation the
stations. Everything here is read from data/gears.json. The results are what Fig. 7 of the paper shows, to a
fifth of a degree (python/tests/test_synodic.py).
"""
from __future__ import annotations

import math

OUTPUT = {"mercury": "me20", "venus": "r1", "mars": "ma80b", "jupiter": "ju65b", "saturn": "sa86b"}
PIN = {"mercury": "me20", "venus": "r1", "mars": "ma71", "jupiter": "ju43", "saturn": "sa68"}


def _root(f, lo: float, hi: float) -> float:
    for _ in range(80):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if (f(lo) > 0) == (f(mid) > 0) else (lo, mid)
    return (lo + hi) / 2


def events(spec: dict, rates: dict) -> dict[str, dict[str, float]]:
    """For each planet the Sun's distance in degrees at a station and, for Mercury and Venus, at greatest elongation."""
    pins = {c["a"]: c for c in spec["couplings"] if c["type"] in ("pin_slot", "pin_follower")}
    out = {}
    for planet, pin in PIN.items():
        c = pins[pin]
        inner = c["type"] == "pin_follower"                     # it swings about the Sun; the others go round the Zodiac themselves
        q = c["pin_r_mm"] / c["centre_r_mm"] if inner else c["offset_mm"] / c["pin_r_mm"]
        mean = 1.0 if inner else float(rates[OUTPUT[planet]])   # turns of the middle of the epicycle in a year
        epi = abs(float(rates[pin] - rates["b1"])) if inner else 1.0 - mean       # and round the epicycle
        swing = lambda a: math.atan2(q * math.sin(a), 1 + q * math.cos(a))
        speed = lambda a: mean + epi * (q * q + q * math.cos(a)) / (1 + q * q + 2 * q * math.cos(a))
        a = _root(speed, math.acos(-q), math.pi)                # it stands still between the edge of the epicycle and its near side
        out[planet] = {"station": math.degrees(swing(a) if inner else a - swing(a))}
        if inner:
            out[planet]["elongation"] = math.degrees(math.asin(q))
    return out
