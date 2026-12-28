"""The spirals of the two back dials: half circles struck from two centres.

Neither is an even spiral. One half of each dial is made of half circles about the pointer's own arbor and the other of half
circles about a second centre, half a turn's width away toward the far end of the dial, so that every half circle runs on into
the next. Anastasiou, Seiradakis, Carman and Efstathiou (Journal for the History of Astronomy 45, 2014) found both spirals to be
made this way, and Freeth draws them so (2014, Figs 4 and 9). It is also what lets two dials this large interlock.

Everything is in mm from the pointer's arbor. `turns` counts from the inner end of the groove, clockwise as seen from the back.
"""
import math

GROOVE = 1.2                      # how wide the groove is (Freeth 2014, Fig. 9)


def groove(r0, pitch, turns):
    """How far the middle of the groove lies from the arbor after so many turns."""
    k = math.floor(turns)
    f = 2 * math.pi * min(turns - k, 0.5)         # the first half of a turn goes round the second centre
    h = pitch / 2
    return math.sqrt((r0 + pitch * k + h) ** 2 - (h * math.sin(f)) ** 2) - h * math.cos(f)


def edge(r0, pitch, turns, start, back_deg):
    """The outside of the dial, where its last turn of cells is closed, at an angle seen from the back (degrees
    anticlockwise from 3 o'clock). `start` is the angle at which the scale begins."""
    return groove(r0, pitch, turns + ((start - back_deg) % 360.0) / 360.0) - GROOVE / 2
