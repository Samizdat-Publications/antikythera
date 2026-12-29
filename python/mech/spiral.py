"""The spirals of the two back dials: half circles struck from two centres.

Neither is an even spiral. One half of each dial is made of half circles about the pointer's own arbor and the other of half
circles about a second centre, half a turn's width away toward the far end of the dial, so that every half circle runs on into
the next. Anastasiou, Seiradakis, Carman and Efstathiou (Journal for the History of Astronomy 45, 2014) found both spirals to be
made this way, and Freeth draws them so (2014, Figs 4 and 9). It is also what lets two dials this large interlock.

Everything is in mm from the pointer's arbor. `turns` counts from the inner end of the groove, clockwise as seen from the back.
"""
import math

GROOVE = 1.2                      # how wide the groove is (Freeth 2014, Fig. 9)
OVERRUN = 3.3                     # how far it runs on past the last cell, closed at its end (3.0 to 3.5 mm on both dials in Figs 4 and 9)


def groove(r0, pitch, turns):
    """How far the middle of the groove lies from the arbor after so many turns."""
    k = math.floor(turns)
    f = 2 * math.pi * min(turns - k, 0.5)         # the first half of a turn goes round the second centre
    h = pitch / 2
    return math.sqrt((r0 + pitch * k + h) ** 2 - (h * math.sin(f)) ** 2) - h * math.cos(f)


def point(r0, pitch, turns, start, off=0.0):
    """A point `off` outside the middle of the groove, seen from the back: (x, y) from the arbor."""
    a0 = math.radians(start)
    r, a = groove(r0, pitch, turns), a0 - 2 * math.pi * turns
    x, y = r * math.cos(a), r * math.sin(a)
    h = pitch / 2 if (turns - math.floor(turns)) < 0.5 else 0.0          # the centre this half circle is struck from
    cx, cy = -h * math.cos(a0), -h * math.sin(a0)
    d = math.hypot(x - cx, y - cy)
    return cx + (x - cx) * (d + off) / d, cy + (y - cy) * (d + off) / d


def overrun_turns(r0, pitch, turns):
    """The overrun as a part of a turn."""
    return OVERRUN / (2 * math.pi * groove(r0, pitch, turns))


def strip(r0, pitch, start, t0, t1, half, n=240, soft=0.0):
    """The outline of a strip `half` to each side of the groove's middle from t0 to t1, seen from the back. `soft` takes the
    corners off its ends."""
    k = max(2, math.ceil((t1 - t0) * n))
    ts = [t0 + (t1 - t0) * i / k for i in range(k + 1)]
    ts = sorted(set(ts) | {j / 2 for j in range(math.ceil(2 * t0), math.floor(2 * t1) + 1)})       # and where one half circle runs into the next
    at = lambda t, off: point(r0, pitch, t, start, off)
    if not soft:
        return [at(t, half) for t in ts] + [at(t, -half) for t in reversed(ts)]
    d = lambda t: soft / (2 * math.pi * groove(r0, pitch, t))
    mid = [t for t in ts if t0 + 1.5 * d(t0) < t < t1 - 1.5 * d(t1)]
    run = [t0 + d(t0), *mid, t1 - d(t1)]
    return ([at(t0, half - soft)] + [at(t, half) for t in run] + [at(t1, half - soft), at(t1, soft - half)]
            + [at(t, -half) for t in reversed(run)] + [at(t0, soft - half)])


def edge(r0, pitch, turns, start, back_deg):
    """The outside of the dial, where its last turn of cells is closed, at an angle seen from the back (degrees
    anticlockwise from 3 o'clock). `start` is the angle at which the scale begins."""
    return groove(r0, pitch, turns + ((start - back_deg) % 360.0) / 360.0) - GROOVE / 2
