"""Draw the dial faces as textures, in millimetre coordinates, so that every
inscription lands exactly where the pointers expect it.

    python tools/gen_dial_textures.py [face ...]

Writes assets/textures/{front_dial,front_rings,back_upper,back_lower,parapegma_upper,parapegma_lower}.png
plus *_bump.png (white = raised bronze, dark = engraved), back_inscriptions.png (ink on a clear ground) and a
JSON with the spans used. With names, only those faces are drawn.

Conventions: front textures are drawn as seen from the FRONT (x right, y up).
Back textures are composed as seen from the BACK (so text reads correctly and the
spirals run clockwise, as on the real plate) and then mirrored so the same planar
UV mapping (front-view x, y) applies to every dial.
"""
from __future__ import annotations

import json
import math
import os
import sys
from collections import namedtuple
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "python"))
from mech.eym import glyph_table  # noqa: E402
from mech.ratios import load, solve  # noqa: E402
from mech.synodic import events  # noqa: E402
from mech.layout import solve_layout  # noqa: E402
from mech import spiral  # noqa: E402

OUT = os.path.join(ROOT, "assets", "textures")
os.makedirs(OUT, exist_ok=True)
FONT = "C:/Windows/Fonts/pala.ttf"
FONT_B = "C:/Windows/Fonts/palab.ttf"

BRONZE = (163, 116, 58)
BRONZE_DARK = (118, 82, 38)
INK = (28, 20, 12)              # engraved, wax-filled
SLOT = (14, 10, 6)             # the spiral slot, a cut right through to shadow
RING_EDGE = (78, 54, 26)
# What the editors restore in the inscriptions that are read letter by letter (the star calendar with its letters on the zodiac, and
# the eclipse texts): the same ink blended 45% back toward the plate. The scales and their numerals are all in the full ink, as in
# Freeth's own figures
INK_FAINT = tuple(round(a + 0.45 * (b - a)) for a, b in zip(INK, BRONZE))

ZODIAC = ["ΚΡΙΟΣ", "ΤΑΥΡΟΣ", "ΔΙΔΥΜΟΙ", "ΚΑΡΚΙΝΟΣ", "ΛΕΩΝ", "ΠΑΡΘΕΝΟΣ",
          "ΧΗΛΑΙ", "ΣΚΟΡΠΙΟΣ", "ΤΟΞΟΤΗΣ", "ΑΙΓΟΚΕΡΩΣ", "ΥΔΡΟΧΟΟΣ", "ΙΧΘΕΙΣ"]             # both rings spelled as in Freeth et al. 2021, Fig. 7
EGYPT = ["ΘΩΘ", "ΦΑΩΦΙ", "ΑΘΥΡ", "ΧΟΙΑΚ", "ΤΥΒΙ", "ΜΕΧΕΙΡ", "ΦΑΜΕΝΩΘ", "ΦΑΡΜΟΥΘΙ",
         "ΠΑΧΩΝ", "ΠΑΥΝΙ", "ΕΠΙΦΙ", "ΜΕΣΟΡΗ"]
CORINTH = ["ΦΟΙΝΙΚΑΙΟΣ", "ΚΡΑΝΕΙΟΣ", "ΛΑΝΟΤΡΟΠΙΟΣ", "ΜΑΧΑΝΕΥΣ", "ΔΩΔΕΚΑΤΕΥΣ", "ΕΥΚΛΕΙΟΣ",
           "ΑΡΤΕΜΙΣΙΟΣ", "ΨΥΔΡΕΥΣ", "ΓΑΜΕΙΛΙΟΣ", "ΑΓΡΙΑΝΙΟΣ", "ΠΑΝΑΜΟΣ", "ΑΠΕΛΛΑΙΟΣ"]
GREEK_LETTERS = list("ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ")
GREEK_NUMERALS = {1: "Α", 2: "Β", 3: "Γ", 4: "Δ", 5: "Ε", 6: "Ϛ", 7: "Ζ", 8: "Η", 9: "Θ", 10: "Ι",
                  11: "ΙΑ", 12: "ΙΒ", 13: "ΙΓ", 14: "ΙΔ", 15: "ΙΕ", 16: "ΙϚ", 17: "ΙΖ", 18: "ΙΗ",
                  19: "ΙΘ", 20: "Κ", 21: "ΚΑ", 22: "ΚΒ", 23: "ΚΓ", 24: "ΚΔ", 25: "ΚΕ",
                  26: "ΚϚ", 27: "ΚΖ", 28: "ΚΗ", 29: "ΚΘ", 30: "Λ"}
# Eclipse-glyph hours that actually survive on the Saros dial (Freeth 2014, Table S3):
# Saros cell number -> hour of day (1..24) of the lunar (Sigma) and/or solar (Eta) event.
# Keep this in exact step with OBSERVED_HOURS in web/src/astro/eym.ts.
OBSERVED_HOURS = {
    20: {"lunar": 18}, 25: {"solar": 6}, 26: {"lunar": 7}, 72: {"solar": 14}, 78: {"solar": 1},
    79: {"lunar": 10}, 114: {"lunar": 12}, 119: {"solar": 22}, 125: {"lunar": 2, "solar": 3},
    131: {"lunar": 14, "solar": 21}, 137: {"lunar": 5, "solar": 12}, 172: {"lunar": 18, "solar": 12},
    178: {"lunar": 21, "solar": 9}, 184: {"lunar": 4, "solar": 1}, 190: {"lunar": 9},
}

GAMES = [("ΙΣΘΜΙΑ", "ΟΛΥΜΠΙΑ"), ("ΝΕΜΕΑ", "ΝΑΑ"), ("ΙΣΘΜΙΑ", "ΠΥΘΙΑ"), ("ΝΕΜΕΑ", "ΑΛΙΕΙΑ")]

# The Metonic calendar (Freeth et al. 2008 SI 3.2, 3.3): 19 years, the seven 13-month ones being years
# 1, 3, 6, 9, 11, 14 and 17, the evenly spread pattern the inscriptions allow. The month that is repeated is
# the fourth, Machaneus: it stands twice in year 11 on Fragment B, in cells 128 and 129 (Anastasiou et al. 2016;
# Jones 2020, Table 3), and Freeth et al. 2021, Fig. 1a, repeats it in year 14 as well. (The 2008 SI had taken it to
# be the sixth, Eukleios.) The first cell of each year carries the L-shaped etos sign and the year's numeral.
# Keep in exact step with METONIC_* in web/src/mech/mechanism.ts.
METONIC_LONG_YEARS = (1, 3, 6, 9, 11, 14, 17)
# The two back dials fill the back plate from edge to edge, on all four sides, and interlock where they meet (Freeth 2014,
# Fig. 9; Freeth et al. 2021, Fig. 1a; correction received on 28 November 2026). Their spirals are half circles struck from
# two centres (python/mech/spiral.py). The radii are measured on Fig. 9, whose scale is set by the 142.98 mm between the
# arbors n and g. python/tests/test_back_dials.py holds them to the figure and keeps the two dials from touching.
METONIC_R0, METONIC_PITCH, METONIC_TURNS = 35.04, 6.815, 5
SAROS_R0, SAROS_PITCH, SAROS_TURNS = 35.57, 7.77, 4
# Where each scale begins, in degrees anticlockwise from 3 o'clock seen from the back: the Metonic at the bottom,
# as in the 2008 SI Fig. 15, the Saros at the top, as in its Fig. 25 (both confirmed on 28 November 2026).
# Keep in step with SPIRAL_START_DEG in web/src/mech/mechanism.ts.
METONIC_START, SAROS_START = -90.0, 90.0
# The front is three plates (Freeth et al. 2021, Fig. 1a; correction received on 28 November 2026): a square one
# for the dials and, filling the rest of the front above and below it, the two parapegma plates. In mm on the
# machine, y up from the dial's centre: the square's half side, and for each parapegma plate its edges and the
# middle of the part the case leaves showing. dials.py cuts the plates from this table (written into dials.json).
DIAL_PLATE_HALF = 81.5
PARAPEGMA_PLATES = {"parapegma_upper": {"y0": 81.8, "y1": 150.5, "cy": 115.65},
                    "parapegma_lower": {"y0": -163.5, "y1": -81.8, "cy": -122.15}}
FRONT_SHOWN = (-162.5, 149.5)                   # how much of the front the case leaves showing, bottom and top (same figure)
PLATE_SHOWN_W = 162.0                           # the width of plate that shows between the case's side boards
# Each month name split over two or three lines as the 2008 reconstruction (SI Fig. 15) writes them.
METONIC_LINES = {"ΦΟΙΝΙΚΑΙΟΣ": ["ΦΟΙΝΙ", "ΚΑΙΟΣ"], "ΚΡΑΝΕΙΟΣ": ["ΚΡΑ", "ΝΕΙ", "ΟΣ"],
                 "ΛΑΝΟΤΡΟΠΙΟΣ": ["ΛΑΝΟ", "ΤΡΟ", "ΠΙΟΣ"], "ΜΑΧΑΝΕΥΣ": ["ΜΑΧΑ", "ΝΕΥΣ"],
                 "ΔΩΔΕΚΑΤΕΥΣ": ["ΔΩΔΕ", "ΚΑΤΕ", "ΥΣ"], "ΕΥΚΛΕΙΟΣ": ["ΕΥ", "ΚΛΕΙ", "ΟΣ"],
                 "ΑΡΤΕΜΙΣΙΟΣ": ["ΑΡΤΕ", "ΜΙΣΙ", "ΟΣ"], "ΨΥΔΡΕΥΣ": ["ΨΥ", "ΔΡΕΥΣ"],
                 "ΓΑΜΕΙΛΙΟΣ": ["ΓΑΜΕ", "ΙΛΙΟΣ"], "ΑΓΡΙΑΝΙΟΣ": ["ΑΓΡΙ", "ΑΝΙΟΣ"],
                 "ΠΑΝΑΜΟΣ": ["ΠΑΝΑ", "ΜΟΣ"], "ΑΠΕΛΛΑΙΟΣ": ["ΑΠΕΛ", "ΛΑΙΟΣ"]}
METONIC_REPEATED_MONTH = 4


def metonic_cells():
    """(year 1..19, month 1..12, first cell of its year) for each of the 235 cells."""
    out = []
    for y in range(1, 20):
        months = list(range(1, 13))
        if y in METONIC_LONG_YEARS:
            months.insert(METONIC_REPEATED_MONTH, METONIC_REPEATED_MONTH)
        out += [(y, m, i == 0) for i, m in enumerate(months)]
    assert len(out) == 235
    return out


# Numerals for the excluded days, cut inside (below) 22 cells of the innermost turn, each standing for the five months
# on its radius: cell -> numeral. Of the 22 hollow months in
# each turn of 47, eight still have or probably have their numeral (2008 SI 3.2): days 1 (probable), 2, 6, 11, 15, 19,
# 23 and 27, in cells 1 and 33 to 45. Spreading 22 numerals evenly over 47 months gives all of those, and every other
# numeral that can be read in Freeth et al. 2021, Fig. 1a, which has the whole ring; one there is too small to read
# with certainty (day 26 in cell 13, by the same rule).


def excluded_days():
    out = {}
    for i in range(22):
        cell = 1 + i * 47 // 22
        day = (round(i * 90 / 22) % 30) + 1             # 22 steps of 64 days and a little: 3 months over in the day count
        out[cell] = GREEK_NUMERALS[day]
    return out


METONIC_EXCLUDED = excluded_days()

# The index marks of the Saros glyphs: one alphabet, a second whose letters carry a bar, and three further symbols that
# are not letters (Freeth 2014, Fig. 4). The first and the last of the three are cut in line 29 of the inscriptions beside
# the dial, and are drawn as traced there (Freeth 2019, Palgrave Communications 5, 7, Figs 2 and 6; he takes the last to be
# month 219's). Of the second nothing survives, so its place stays empty: the 3 and 4 of his figures only stand in for
# signs that, he says, looked nothing like them. Strokes in a box one letter high, x to the right and y up.
EXTRA_INDEX = {
    "sym1": [[(-.32, .22), (-.24, .42), (-.04, .52), (.16, .42), (.18, .2), (.02, -.08), (-.5, -.46)], [(0, -.06), (.5, -.52)]],
    "sym2": [],
    "sym3": [[(-.42, .08), (-.58, .05), (-.57, -.2), (-.5, -.42), (-.28, -.46), (0, -.42), (.3, -.46), (.48, -.42), (.58, -.2), (.5, -.02)],
             [(.02, -.05), (0, -.42)]],
}
EXTRA_WIDE = {"sym3": 1.2}                                     # of a letter's height; the others 0.9
# The sign for "hour" in the glyphs: omega and rho in one, the rho's stem standing in the cup of the omega (Freeth 2014, Fig. 4,
# whose larger drawings of glyphs 78 and 137 it follows). Strokes as above, half as high again as a letter.
HOUR = [[(0, .75), (0, -.62)], [(0, .72), (.2, .8), (.42, .66), (.36, .4), (.02, .32)],
        [(-.56, .18), (-.54, -.12), (-.34, -.36), (0, -.4), (.34, -.36), (.54, -.12), (.56, .18)]]


def saros_index():
    """Month -> (index mark, whether it carries a bar) for the 51 glyphs, in order round the dial."""
    marks = [(c, False) for c in GREEK_LETTERS] + [(c, True) for c in GREEK_LETTERS] + [(c, False) for c in EXTRA_INDEX]
    return dict(zip(sorted(g.month for g in glyph_table()), marks))


# ------------------------------------------------------------------- parapegma
# Bitsakis and Jones, "The Front Dial and Parapegma Inscriptions", Almagest 7.1 (2016).
# Two alphabetic sequences, one per plate, in four columns of one season each running clockwise
# round the dial: PP1, above the dial, carries col. i (Capricorn to Pisces, Α to Θ) and col. ii
# (Aries to Gemini, Ι to Σ); PP2, below, carries col. iii (Libra to Sagittarius, Α to Λ) and
# col. iv (Cancer to Virgo, Μ to Ω). The same letter therefore stands in two of the columns.
#
# The index letters on the zodiac scale: plate, column, letter, sign (Aries 0), graduation,
# status. A letter is cut immediately clockwise of its graduation mark, and the sign boundary is
# graduation 1, so the degree into the sign is the graduation less one. Status: `scale` read on
# the bronze of Fragment C, `numeral` from the number written after the parapegma line,
# `restored` by the editors, `figure` where only Freeth et al. 2021, Fig. 7 gives a place (its Fig. 1a has the same lines
# beside the letters), `lost` for a letter whose place is gone, which is not drawn.
# Keep this in exact step with PARAPEGMA in web/src/astro/parapegma.ts, which carries the same
# table with each line's event in English.
PARAPEGMA_LETTERS = [
    ("PP1", 1, "Α", 9, 1, "restored"),
    ("PP1", 1, "Β", None, None, "lost"), ("PP1", 1, "Γ", None, None, "lost"),
    ("PP1", 1, "Δ", 10, 1, "figure"), ("PP1", 1, "Ε", 10, 16, "figure"),
    ("PP1", 1, "Ζ", None, None, "lost"), ("PP1", 1, "Η", 11, 1, "figure"),
    ("PP1", 1, "Θ", 11, 11, "figure"),
    ("PP1", 2, "Ι", 0, 1, "restored"), ("PP1", 2, "Κ", 0, 11, "figure"),
    ("PP1", 2, "Λ", 0, 21, "numeral"), ("PP1", 2, "Μ", 1, 1, "numeral"),
    ("PP1", 2, "Ν", 1, 11, "numeral"), ("PP1", 2, "Ξ", 1, 17, "numeral"),
    ("PP1", 2, "Ο", 1, 25, "numeral"), ("PP1", 2, "Π", 2, 1, "restored"),
    ("PP1", 2, "Ρ", 2, None, "lost"), ("PP1", 2, "Σ", 2, 10, "numeral"),
    ("PP2", 3, "Α", 6, 1, "scale"), ("PP2", 3, "Β", 6, 11, "scale"),
    ("PP2", 3, "Γ", 6, 14, "scale"), ("PP2", 3, "Δ", 6, 16, "scale"),
    ("PP2", 3, "Ε", 7, 1, "scale"), ("PP2", 3, "Ζ", 7, 4, "scale"),
    ("PP2", 3, "Η", 7, 17, "scale"), ("PP2", 3, "Θ", 7, 22, "scale"),
    ("PP2", 3, "Ι", 8, 1, "scale"), ("PP2", 3, "Κ", 8, 3, "scale"),
    ("PP2", 3, "Λ", 8, 7, "scale"),
    ("PP2", 4, "Μ", 3, 1, "restored"), ("PP2", 4, "Ν", 3, None, "lost"),
    ("PP2", 4, "Ξ", 3, None, "lost"), ("PP2", 4, "Ο", 3, None, "lost"),
    ("PP2", 4, "Π", 4, 1, "restored"), ("PP2", 4, "Ρ", None, None, "lost"),
    ("PP2", 4, "Σ", None, None, "lost"), ("PP2", 4, "Τ", None, None, "lost"),
    ("PP2", 4, "Υ", None, None, "lost"), ("PP2", 4, "Φ", None, None, "lost"),
    ("PP2", 4, "Χ", None, None, "lost"), ("PP2", 4, "Ψ", 5, 19, "scale"),
    ("PP2", 4, "Ω", 5, 21, "scale"),
]


def num(n, restored=False):
    """A day/degree numeral in Greek, in brackets where the editors supply it."""
    return "[%s]" % GREEK_NUMERALS[n] if restored else GREEK_NUMERALS[n]


# The four columns as they are read out: index letter, the line, the day/degree numeral.
# The events are those of the publication, the wording and the numerals of the lines that open a sign those of
# Freeth et al. 2021, Fig. 1a, which sets the numerals in a column of their own at the right. Square
# brackets keep the editors' convention: what they mark is restored, and is cut in the faint
# ink. A line whose text is wholly lost is written with no text at all and left blank, as he leaves it: its letter stands
# alone, with its numeral where the dial or the inscription gives one. A run of dots stands
# for the lost part of a line of which something is read.
PP1_COL_I = [
    ("[Α]", "[ΑΙΓΟΚΕΡΩΣ ΑΡΧΕΤΑΙ ΑΝΑΤΕΛΛΕΙΝ]", num(1, True)),
    ("", "[ΤΡΟΠΑΙ ΧΕΙΜΕΡΙΝΑΙ]", num(1, True)),
    ("[Β]", "[. . . . . ΕΠΙΤΕΛΛ]ΕΙ ΕΣΠΕΡΙ[. .]", ""), ("[Γ]", "[. . . . . . . .] Ι ΕΣΠΕΡΙ[. .]", ""),
    ("[Δ]", "[ΥΔΡΟΧΟΟΣ ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)), ("[Ε]", "[. . . . . . . . .] ΕΣΠΕΡΙΟΣ", num(16)),
    ("[Ζ]", "[. . . . . . . . . . . . .] ΡΙΑΙ", ""), ("[Η]", "[ΙΧΘΥΕΣ ΑΡΧΟΝΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)), ("[Θ]", "", num(11)),
]
PP1_COL_II = [
    ("[Ι]", "[ΚΡΙΟΣ ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)),
    ("", "[ΙΣΗΜΕΡΙΑ ΕΑΡΙΝΗ]", num(1, True)),
    ("[Κ]", "[ΠΛΕΙΑΣ ΔΥΝ]ΕΙ ΕΣΠΕΡΙΑ", num(11, True)),
    ("Λ", "ΥΑΔΕΣ ΔΥΝΟΥΣΙΝ ΕΣΠΕΡΙΑΙ", num(21)),
    ("Μ", "ΤΑΥΡΟΣ ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ", num(1)),
    ("[Ν]", "ΛΥΡΑ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΑ", num(11)),
    ("Ξ", "ΠΛΕΙΑΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΑ", num(17)),
    ("Ο", "ΥΑΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΑ", num(25)),
    ("Π", "ΔΙΔΥΜΟΙ ΑΡΧΟΝΤΑΙ ΕΠΙΤΕΛΛΕΙΝ", num(1, True)),
    ("Ρ", "ΑΕΤΟΣ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΟΣ", ""),
    ("Σ", "ΑΡΚΤΟΥΡΟΣ ΔΥΝΕΙ ΕΩΙΟΣ", num(10)),
]
PP2_COL_III = [
    ("[Α]", "ΧΗΛΑΙ ΑΡΧΟΝΤΑΙ ΕΠΙΤΕΛΛΕΙΝ", num(1, True)),
    ("", "ΙΣΗΜΕΡΙΑ ΦΘΙΝΟΠΩΡΙΝΗ", num(1)),
    ("[Β]", "[ΕΡΙΦΟΙ] ΑΝΑΤΕΛΛΟΥΣΙΝ ΕΣΠΕΡΙΟΙ", num(11)),
    ("[Γ]", "[ΠΛΕΙΑΣ] ΑΝΑΤΕΛΛΕΙ ΕΣΠΕΡΙΑ", num(14)),
    ("[Δ]", "[ΣΤΕΦΑΝΟΣ ΕΩΙΟΣ ΑΝΑ]ΤΕΛΛΕΙ", num(16)),
    ("[Ε]", "[ΣΚΟΡΠΙΟΣ ΑΡΧΕΤΑΙ] ΑΝΑΤΕΛΛΕΙΝ", num(1)),
    ("[Ζ]", "", num(4, True)), ("[Η]", "", num(17, True)), ("[Θ]", "", num(22, True)),
    ("[Ι]", "[ΤΟΞΟΤΗΣ ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)),
    ("[Κ]", "", num(3, True)), ("[Λ]", "", num(7, True)),
]
PP2_COL_IV = [
    ("Μ", "ΚΑΡΚΙΝΟΣ [ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)),
    ("", "[ΤΡΟΠΑΙ ΘΕΡΙΝΑΙ]", num(1, True)),
    ("Ν", "ΩΡΙΩΝ [ΑΝΤΕΛΛΕΙ ΕΩΙΟΣ]", ""),
    ("Ξ", "ΚΥΩΝ [ΑΝΤΕΛΛΕΙ ΕΩΙΟΣ]", ""),
    ("Ο", "ΑΕΤΟΣ [ΔΥΝΕΙ ΕΩΙΟΣ]", ""),
    ("Π", "ΛΕΩΝ [ΑΡΧΕΤΑΙ ΕΠΙΤΕΛΛΕΙΝ]", num(1, True)),
    ("[Ρ]", "", ""), ("[Σ]", "", ""), ("[Τ]", "", ""),
    ("[Υ]", "", ""), ("[Φ]", "", ""), ("[Χ]", "", ""),
    ("[Ψ]", "[ΑΙΞ ΕΠΙΤΕΛΛΕΙ ΕΣΠΕΡΙΑ]", num(19, True)),
    ("[Ω]", "[ΑΡΚΤΟΥΡΟΣ ΕΠΙΤΕΛΛΕΙ ΕΩΙΟΣ]", num(21, True)),
]


def cut_forms(s):
    """The letters as they are cut: the face's Greek upsilon has curled arms, and the mechanism's is a plain Y."""
    return s.replace("Υ", "Y")


def rounded(stroke, times=3):
    """A stroke drawn as a curve: its corners cut again and again, its ends kept."""
    for _ in range(times):
        mid = [q for (x0, y0), (x1, y1) in zip(stroke, stroke[1:])
               for q in ((0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1), (0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1))]
        stroke = [stroke[0], *mid[1:-1], stroke[-1]]
    return stroke


class Dial:
    """A square texture covering `span` mm centred on (cx, cy) mm."""

    def __init__(self, name, span, px=4096, cx=0.0, cy=0.0, back=False):
        self.name, self.span, self.px, self.cx, self.cy, self.back = name, span, px, cx, cy, back
        self.scale = px / span                        # px per mm
        self.img = Image.new("RGB", (px, px), BRONZE)
        self.bump = Image.new("L", (px, px), 200)
        self.d = ImageDraw.Draw(self.img)
        self.db = ImageDraw.Draw(self.bump)
        self._fonts = {}

    def font(self, mm, bold=False):
        key = (round(mm, 2), bold)
        if key not in self._fonts:
            self._fonts[key] = ImageFont.truetype(FONT_B if bold else FONT, max(6, int(mm * self.scale)))
        return self._fonts[key]

    def P(self, x, y):
        """mm (relative to centre, y up; back dials in BACK-view coordinates) -> px."""
        return ((x) * self.scale + self.px / 2, self.px / 2 - (y) * self.scale)

    def line(self, x0, y0, x1, y1, w_mm=0.12, ink=INK, depth=40):
        """depth is the bump value cut under the line: 40 an engraved line, lower a deeper cut."""
        w = max(1, int(w_mm * self.scale))
        self.d.line([self.P(x0, y0), self.P(x1, y1)], fill=ink, width=w)
        self.db.line([self.P(x0, y0), self.P(x1, y1)], fill=depth, width=w)

    def patch(self, outline, ink=INK, depth=40):
        """A closed outline filled in."""
        pts = [self.P(*p) for p in outline]
        self.d.polygon(pts, fill=ink)
        self.db.polygon(pts, fill=depth)

    def arc(self, r, a0, a1, w_mm=0.12, ink=INK):
        """Arc of radius r (mm) from angle a0 to a1 (degrees, ccw, 0 = +x)."""
        box = [self.P(-r, r), self.P(r, -r)]
        w = max(1, int(w_mm * self.scale))
        # PIL angles are clockwise from +x in image coordinates -> negate
        self.d.arc(box, -a1, -a0, fill=ink, width=w)
        self.db.arc(box, -a1, -a0, fill=40, width=w)

    def circle(self, r, w_mm=0.15, ink=INK, fill=None):
        box = [self.P(-r, r), self.P(r, -r)]
        w = max(1, int(w_mm * self.scale))
        self.d.ellipse(box, outline=ink, width=w, fill=fill)
        self.db.ellipse(box, outline=40, width=w, fill=200 if fill else None)

    def text(self, x, y, s, mm, angle=0.0, bold=False, ink=INK, anchor="mm", faint=False, fit=None):
        """Text centred at (x, y) mm, rotated by angle degrees (ccw).

        faint=True marks reconstructed lettering: lighter ink and a shallower cut.
        fit: the most the line may run, in mm; a longer one is set smaller to fit, as a letter
        cutter squeezes a long month name into a short cell on the inner turns.
        """
        if faint and ink is INK:
            ink = INK_FAINT
        s = cut_forms(s)
        f = self.font(mm, bold)
        bbox = f.getbbox(s)
        if fit is not None and (bbox[2] - bbox[0]) > fit * self.scale:
            mm *= fit * self.scale / (bbox[2] - bbox[0])
            f = self.font(mm, bold)
            bbox = f.getbbox(s)
        w, h = bbox[2] - bbox[0] + 4, bbox[3] - bbox[1] + 4
        tile = Image.new("L", (w, h), 0)
        ImageDraw.Draw(tile).text((-bbox[0] + 2, -bbox[1] + 2), s, font=f, fill=255)
        tile = tile.rotate(angle, expand=True, resample=Image.BICUBIC)
        px, py = self.P(x, y)
        pos = (int(px - tile.width / 2), int(py - tile.height / 2))
        col = Image.new("RGB", tile.size, ink)
        self.img.paste(col, pos, tile)
        dark = Image.new("L", tile.size, 112 if faint else 40)
        self.bump.paste(dark, pos, tile)

    def said_sign(self, s, x, y):
        """A sign that is drawn in strokes is about to be cut here (for the tests, which note what is written where)."""

    def text_run(self, x, y, parts, mm, angle=0.0, bold=False):
        """One line built from [(text, faint), ...] segments, centred at (x, y)."""
        f = self.font(mm, bold)
        widths = [f.getlength(s) / self.scale for s, _ in parts]
        ux, uy = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        off = -sum(widths) / 2
        for (s, faint), w in zip(parts, widths):
            c = off + w / 2
            self.text(x + ux * c, y + uy * c, s, mm, angle=angle, bold=bold, faint=faint)
            off += w

    def curved_text(self, r, a_center, s, mm, bold=False, ink=INK, inward=False):
        """Letters laid along a circle at radius r, centred on angle a_center (deg ccw)."""
        f = self.font(mm, bold)
        widths = [f.getlength(ch) / self.scale for ch in s]       # mm
        gap = 0.18 * mm
        total = sum(widths) + gap * (len(s) - 1)
        # angular extent
        a = a_center + math.degrees(total / 2 / r) * (1 if not inward else -1)
        for ch, w in zip(s, widths):
            step = math.degrees(w / r)
            am = a - step / 2 * (1 if not inward else -1)
            x, y = r * math.cos(math.radians(am)), r * math.sin(math.radians(am))
            rot = am - 90 if not inward else am + 90
            self.text(x, y, ch, mm, angle=rot, bold=bold, ink=ink)
            a -= (step + math.degrees(gap / r)) * (1 if not inward else -1)

    def finish(self, patina=True):
        if patina:
            # subtle mottling so the bronze does not look flat
            noise = Image.effect_noise((self.px, self.px), 18).filter(ImageFilter.GaussianBlur(3))
            noise = noise.point(lambda v: int(128 + (v - 128) * 0.35))
            self.img = Image.composite(self.img, Image.new("RGB", self.img.size, BRONZE_DARK), noise.point(lambda v: min(255, v + 60)))
        if self.back:
            self.img = self.img.transpose(Image.FLIP_LEFT_RIGHT)
            self.bump = self.bump.transpose(Image.FLIP_LEFT_RIGHT)
        self.img.save(os.path.join(OUT, self.name + ".png"))
        bump = self.bump.filter(ImageFilter.GaussianBlur(0.6))
        bump.save(os.path.join(OUT, self.name + "_bump.png"))
        # a real tangent-space normal map for the engraving (the glTF exporter cannot export a Bump node)
        import numpy as np
        from gen_surface_maps import height_to_normal
        h = np.asarray(bump, dtype=np.float64) / 255.0
        Image.fromarray(height_to_normal(h, strength=5.0, wrap=False), "RGB").save(os.path.join(OUT, self.name + "_normal.png"), optimize=True)
        return {"name": self.name, "span_mm": self.span, "px": self.px, "centre_mm": [self.cx, self.cy], "back_view": self.back}


# ------------------------------------------------------------------ front dial
# The Cosmos display of Freeth et al. 2021, Fig. 7, measured off the figure with the calendar's
# outer edge taken as 80 mm, each to 0.15: from the centre, rings for Mercury, Venus, the true Sun, Mars, Jupiter,
# Saturn and the date, then the Zodiac and the Egyptian calendar. Inner and outer radii in mm.
# dials.py builds the rings from this table (it is written into dials.json).
FRONT_RINGS = {
    "mercury": (34.25, 38.4), "venus": (38.7, 43.1), "true_sun": (43.4, 49.3), "mars": (49.6, 54.0),
    "jupiter": (54.3, 58.8), "saturn": (59.1, 63.5), "date": (63.8, 65.8),
}
ZODIAC_R = (66.1, 73.1)
# 0 degrees of Aries stands at the top of the dial (12 o'clock): the parapegma plate above the dial carries
# Capricorn to Gemini and the one below Libra to Sagittarius and Cancer to Virgo, and "each column corresponds
# to the adjacent quarter of the Zodiac Dial" (Freeth et al. 2021 SI); Fig. 7 has KRIOS just right of the top.
# Keep in step with ZODIAC_ZERO_DEG in web/src/mech/gearGraph.ts.
ZODIAC_ZERO_DEG = 90.0
CALENDAR_R = (73.4, 80.0)
DEGREE_MARK, DAY_MARK = 2.75, 3.45  # how far the marks run out from the inner edge, 39 and 52% of each ring as in Fig. 7

# The Index Letter Scheme (Freeth et al. 2021, Fig. 8): one alphabet run through the synodic events of the planets in the
# order of the Front Cover Inscription. A mark stands where the Sun is on the planet's ring at the event, worked out from
# the planet's own device (python/mech/synodic.py), as the paper has them laid out by the mechanism itself. Letter, event,
# and which side of the stone (+1 clockwise).
INDEX_LETTERS = {
    "mercury": [("Α", "conjunction", 1), ("Β", "elongation", -1), ("Γ", "station", -1),
                ("Δ", "conjunction", -1), ("Ε", "elongation", 1), ("Ζ", "station", 1)],
    "venus": [("Η", "conjunction", 1), ("Θ", "elongation", -1), ("Ι", "station", -1),
              ("Κ", "conjunction", -1), ("Λ", "elongation", 1), ("Μ", "station", 1)],
    "mars": [("Ν", "station", -1), ("Ξ", "conjunction", 1), ("Ο", "station", 1), ("Π", "opposition", 1)],
    "jupiter": [("Ρ", "station", -1), ("Σ", "conjunction", 1), ("Τ", "station", 1), ("Υ", "opposition", 1)],
    "saturn": [("Φ", "station", -1), ("Χ", "conjunction", 1), ("Ψ", "station", 1), ("Ω", "opposition", 1)],
}


@lru_cache(maxsize=None)
def ring_events():
    """For each planet's ring its letters, each with its mark's place in degrees clockwise from the stone."""
    spec = load()
    at = events(spec, solve(spec))
    return {planet: [(letter, side * {"conjunction": 0.0, "opposition": 180.0, **at[planet]}[event]) for letter, event, side in letters]
            for planet, letters in INDEX_LETTERS.items()}


STONE_R = 1.8                   # the planet's stone on its ring (dials.py)
OPP_R = 0.9                     # the smaller marker for opposition, opposite a superior planet's stone
SYNODIC_DEG_PER_DAY = 360.0 * 940 / 27759      # the machine's own month: 940 of them in 76 years of 365 1/4 days
# Eclipse limits as the Sun's distance from the node, from the eclipse-year model (python/mech/eym.py):
# 20 and 7 of the 446 eclipse-year units in an eclipse year (180 degrees is 223 of them), either side of
# the Sun pointer: with a double-ended Dragon Hand the narrow solar limit falls on one side for the Head and on
# the other for the Tail, so both sides carry both marks.
ECLIPSE_LIMITS_DEG = (16.1, 5.65)


def front_dial(zodiac_r=ZODIAC_R, cal_r=CALENDAR_R, calendar_holes=365, zero_deg=ZODIAC_ZERO_DEG):
    """Zodiac ring + Egyptian calendar ring. Angles: the Sun pointer turns CLOCKWISE
    seen from the front (the machine's positive sense), so the signs run clockwise
    from the zero, 0 Aries at the top. The calendar ring is drawn from the same zero
    (1 Thoth there) and is turned to the epoch at runtime (gearGraph.ts)."""
    D = Dial("front_dial", 165.0)
    ri, ro = zodiac_r
    ci, co = cal_r
    # ring edges
    for r in (ri, ro, ci, co):
        D.circle(r, 0.25)
    # zodiac: 12 signs clockwise; degree marks along the inner edge, where the pointers end, all of one length, as in Fig. 7
    for k in range(360):
        a = zero_deg - k                                       # clockwise
        rr = ri + 0.1
        D.line(rr * math.cos(math.radians(a)), rr * math.sin(math.radians(a)),
               (rr + DEGREE_MARK) * math.cos(math.radians(a)), (rr + DEGREE_MARK) * math.sin(math.radians(a)), 0.27)
    for i, name in enumerate(ZODIAC):
        a0 = zero_deg - 30 * i
        # sign boundary: it stops short of the outer edge
        D.line(ri * math.cos(math.radians(a0)), ri * math.sin(math.radians(a0)),
               (ro - 0.4) * math.cos(math.radians(a0)), (ro - 0.4) * math.sin(math.radians(a0)), 0.27)
        D.curved_text(ri + 5.35, a0 - 15, name, 2.7, bold=True)
    # parapegma index letters, each one immediately clockwise of its graduation mark: read on
    # the bronze in the full ink, resting on a numeral or on the editors' restoration in the
    # faint ink, and a letter whose place is lost not drawn at all.
    for _plate, _column, letter, sign, grad, status in PARAPEGMA_LETTERS:
        if grad is None:
            continue
        a = zero_deg - 30 * sign - (grad - 1) - 0.75
        D.text((ri + 3.55) * math.cos(math.radians(a)), (ri + 3.55) * math.sin(math.radians(a)),
               letter, 1.8, angle=a - 90, faint=status != "scale")
    # Egyptian calendar ring: 365 days, 12 x 30 + 5 epagomenal, clockwise
    deg_per_day = 360.0 / calendar_holes
    for k in range(calendar_holes):
        a = zero_deg - k * deg_per_day
        D.line((ci + 0.1) * math.cos(math.radians(a)), (ci + 0.1) * math.sin(math.radians(a)),
               (ci + 0.1 + DAY_MARK) * math.cos(math.radians(a)), (ci + 0.1 + DAY_MARK) * math.sin(math.radians(a)), 0.27)
    for i, name in enumerate(EGYPT):
        a0 = zero_deg - 30 * i * deg_per_day
        D.line(ci * math.cos(math.radians(a0)), ci * math.sin(math.radians(a0)),
               co * math.cos(math.radians(a0)), co * math.sin(math.radians(a0)), 0.2)
        D.curved_text(ci + 4.75, a0 - 15 * deg_per_day, name, 2.6, bold=True)
    a_ep = zero_deg - 360 * deg_per_day
    D.line(ci * math.cos(math.radians(a_ep)), ci * math.sin(math.radians(a_ep)),
           co * math.cos(math.radians(a_ep)), co * math.sin(math.radians(a_ep)), 0.2)
    D.curved_text(ci + 4.75, a_ep - 2.5 * deg_per_day, "ΕΠ", 2.6, bold=True)
    return D.finish()


def front_rings():
    """The planet rings and the true Sun ring, one texture for all of them: each ring is a
    separate mesh with planar UVs in its own frame, so it carries its own band of this picture
    round with it. The stone (or the Sun's golden sphere) sits at local +x, angle 0; marks are
    laid out clockwise from it, as the machine turns."""
    D = Dial("front_rings", 134.0)

    def at(r, deg_cw):
        a = math.radians(-deg_cw)
        return r * math.cos(a), r * math.sin(a)

    def tick(r0, deg_cw, length, w=0.16):
        x0, y0 = at(r0, deg_cw)
        x1, y1 = at(r0 + length, deg_cw)
        D.line(x0, y0, x1, y1, w)

    for name, (ri, ro) in FRONT_RINGS.items():
        if name == "date":
            continue
        D.circle(ri + 0.12, 0.2)
        D.circle(ro - 0.12, 0.2)
    # planets: a scale mark across the inner part of the ring at each synodic event with its index letter over it, as in
    # Fig. 7. At a conjunction the stone is the mark and the letters stand either side of it; at opposition the smaller stone is.
    for name, marks in ring_events().items():
        ri, ro = FRONT_RINGS[name]
        sides = {letter: side for letter, _, side in INDEX_LETTERS[name]}
        for letter, deg in marks:
            r = ri + 0.67 * (ro - ri)
            if deg == 0:
                deg = sides[letter] * math.degrees((STONE_R + 1.2) / r)
            elif abs(deg) != 180:
                tick(ri + 0.1, deg, 1.6, 0.2)
            x, y = at(r, deg)
            D.text(x, y, letter, 1.6 if letter == "Ο" else 2.0, angle=-deg - 90, bold=True)     # Omicron small, as in Figs 7 and 8
    # the true Sun ring: the Age of the Moon in days, counted clockwise from the Sun pointer and read
    # by the Moon pointer, and the eclipse-limit triangles either side of the pointer
    ri, ro = FRONT_RINGS["true_sun"]
    for d in range(1, 30):                                     # 29 whole days; the half day that is left, up to the pointer, has no numeral
        tick(ri + 0.1, d * SYNODIC_DEG_PER_DAY, 3.2, 0.3)
        mid = (d - 0.5) * SYNODIC_DEG_PER_DAY if d > 1 else 9.1                       # the first set aside, clear of the Sun's rays
        x, y = at(ri + 1.9, mid)
        D.text(x, y, GREEK_NUMERALS[d], 2.7, angle=-mid - 90, bold=True)
    for lim in ECLIPSE_LIMITS_DEG:
        for side in (-1, 1):
            deg = side * lim
            half = math.degrees(0.8 / (ro - 1.0))
            pts = [at(ro - 0.45, deg - half), at(ro - 0.45, deg + half), at(ro - 2.2, deg)]      # apex in, toward the Sun's sphere
            for p, q in zip(pts, pts[1:] + pts[:1]):           # in outline, as in Fig. 7
                D.line(*p, *q, 0.2)
    return D.finish()


# ------------------------------------------------------------------ spirals
spiral_edge = spiral.edge


def cell_mid(r0, pitch, t):
    """The middle of the strip of cells that lies outside the groove, `t` turns from the start."""
    return (spiral.groove(r0, pitch, t) + spiral.groove(r0, pitch, t + 1)) / 2


def sign_line(D, x, y, signs, size, rot, most):
    """A line of an eclipse glyph, centred: letters, the hour sign ("ωρ") and pairs set one over the other in a letter's room."""
    f = D.font(size, True)
    cap = (lambda b: b[3] - b[1])(f.getbbox("Η")) / D.scale
    wide = [1.2 * cap if s == "ωρ" else 0.75 * cap if isinstance(s, tuple) else f.getlength(cut_forms(s)) / D.scale for s in signs]
    gap = 0.22 * cap
    total = sum(wide) + gap * (len(signs) - 1)
    k = min(1.0, most / total)
    c, s_ = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    at = lambda u, v: (x + u * c - v * s_, y + u * s_ + v * c)
    u = -k * total / 2
    for s, w in zip(signs, wide):
        mid = u + k * w / 2
        if s == "ωρ":
            D.said_sign(s, *at(mid, 0))
            for stroke in HOUR:
                on = [at(mid + k * cap * p, k * cap * q) for p, q in rounded(stroke, 2)]
                for a, b in zip(on, on[1:]):
                    D.line(*a, *b, 0.17)
        elif isinstance(s, tuple):
            for one, v in zip(s, (0.4, -0.4)):
                D.text(*at(mid, v * k * cap), one, 0.66 * k * size, angle=rot, bold=True)
        else:
            D.text(*at(mid, 0), s, k * size, angle=rot, bold=True)
        u += k * (w + gap)


def spiral_dial(D, r0, pitch, turns, cells, start, label_fn=None, mm=1.15, glyph_fn=None, labels_outward=False, glyphs_outward=True):
    """The spiral of half circles (mech/spiral.py), CLOCKWISE in back-view coordinates (angle decreasing), cells
    numbered from 1 at the inner start, which stands at `start` degrees: the Metonic's at the bottom, the Saros's
    at the top. The cells are equal angles about the pointer's arbor, since the pointer turns evenly."""
    a0, tau, half = math.radians(start), 2 * math.pi, spiral.GROOVE / 2
    # The spiral is a slot the pointer's follower pin rides in, cut into the metal (dials.py). Here it is only made dark, which
    # shows on its walls and its floor. A plain rule closes the outside of the last turn of cells.
    D.patch(spiral.strip(r0, pitch, start, -0.8 / (tau * r0), turns + spiral.overrun_turns(r0, pitch, turns) + 0.0006, half + 0.04, n=720), SLOT, 200)
    rule = [spiral.point(r0, pitch, turns + i / 720, start, -half) for i in range(721)]
    for p, q in zip(rule, rule[1:]):
        D.line(*p, *q, 0.3)
    cells_per_turn = cells / turns
    for k in range(cells + 1):
        t = k / cells_per_turn
        r_in, r_out = spiral.groove(r0, pitch, t) + half, spiral.groove(r0, pitch, t + 1) - half
        a = a0 - tau * t
        D.line(r_in * math.cos(a), r_in * math.sin(a), r_out * math.cos(a), r_out * math.sin(a), 0.24)
        if k < cells:
            rm = cell_mid(r0, pitch, (k + 0.5) / cells_per_turn)
            am = a0 - tau * (k + 0.5) / cells_per_turn
            x, y = rm * math.cos(am), rm * math.sin(am)
            width = 0.9 * rm * 2 * math.pi / cells_per_turn
            for fn, size, bold, outward in ((label_fn, mm, False, labels_outward), (glyph_fn, mm, True, glyphs_outward)):
                lines = fn(k) if fn else None
                if not lines:
                    continue
                if isinstance(lines, str):
                    lines = [lines]
                # tops of the letters toward the centre (line 0 nearest it), or outward (line 0 outermost)
                rot = math.degrees(am) + (-90 if outward else 90)
                lh = size * 1.25 if fn is label_fn else (r_out - r_in - 0.9) / 3
                for j, line in enumerate(lines):
                    rr = rm + ((len(lines) - 1) / 2 - j if outward else j - (len(lines) - 1) / 2) * lh
                    lx, ly = rr * math.cos(am), rr * math.sin(am)
                    if isinstance(line, list):
                        sign_line(D, lx, ly, line, size, rot, width)
                        continue
                    text, bar = (line, False) if isinstance(line, str) else line
                    if text in EXTRA_INDEX:                    # one of the three marks that are not letters
                        ca, sa = math.cos(math.radians(rot)), math.sin(math.radians(rot))
                        for stroke in EXTRA_INDEX[text]:
                            on = [(lx + size * 0.8 * (u * ca - v * sa), ly + size * 0.8 * (u * sa + v * ca)) for u, v in rounded(stroke)]
                            for p, q in zip(on, on[1:]):
                                D.line(*p, *q, 0.17)
                        continue
                    D.text(lx, ly, text, size, angle=rot, bold=bold, fit=width)
                    if bar:                                    # a bar over the letter (second alphabet)
                        up = 1 if outward else -1              # above the letter, whichever way its top points
                        ux, uy = up * math.cos(am), up * math.sin(am)
                        tx, ty = -math.sin(am), math.cos(am)
                        cx, cy = lx + ux * 0.48 * size, ly + uy * 0.48 * size
                        D.line(cx - tx * 0.28 * size, cy - ty * 0.28 * size, cx + tx * 0.28 * size, cy + ty * 0.28 * size, 0.17)


def sub_dial(D, cx, cy, r, sectors, labels, mm=1.5, start_deg=90.0, clockwise=True):
    D.circle(r, 0.22)
    for i in range(sectors):
        a = start_deg + (-1 if clockwise else 1) * 360.0 * i / sectors
        D.line(cx, cy, cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)), 0.16)
        am = a + (-1 if clockwise else 1) * 180.0 / sectors
        for j, s in enumerate(labels[i]):
            rr = r * (0.66 - 0.28 * j)
            D.text(cx + rr * math.cos(math.radians(am)), cy + rr * math.sin(math.radians(am)), s, mm, angle=0, bold=True)


GAMES_TILT = 5.6                # degrees anticlockwise, seen from the back, as in Freeth 2014, Fig. 9; keep web/src/astro/calibration.ts in step


SUBDIAL_R = 11.5                # the rim of the Games and Callippic dials, and of the Exeligmos, which just clears the innermost
EXELIGMOS_R = 12.28             # turn of the Saros (all measured on Freeth 2014, Fig. 9). dials.py ends the hands there


def games_dial(D, dx, dy, r=SUBDIAL_R):
    """The Olympiad (Games) dial, seen from the back (Freeth et al. 2008 SI 3.5): quarter k (year k + 1)
    spans the 90-degree sector anticlockwise from -90 + GAMES_TILT + 90k, so year 1 is the lower right.
    Inside the rim, the year: the L-shaped etos sign and its numeral. Outside the rim, the year's games,
    reading outward in the order they were held. All with the tops of the letters toward the centre."""
    box = [D.P(dx - r, dy + r), D.P(dx + r, dy - r)]
    D.d.ellipse(box, outline=INK, width=max(1, int(0.22 * D.scale)))
    D.db.ellipse(box, outline=40, width=max(1, int(0.22 * D.scale)))
    for k in range(4):
        a = -90.0 + GAMES_TILT + 90.0 * k
        D.line(dx, dy, dx + r * math.cos(math.radians(a)), dy + r * math.sin(math.radians(a)), 0.16)
        am = math.radians(a + 45.0)
        rot = math.degrees(am) + 90
        D.text(dx + 0.62 * r * math.cos(am), dy + 0.62 * r * math.sin(am), "L " + GREEK_NUMERALS[k + 1], 1.2, angle=rot, bold=True)
        for j, name in enumerate(GAMES[k]):
            rr = r + 0.8 + 1.1 * j
            D.text(dx + rr * math.cos(am), dy + rr * math.sin(am), name, 0.9, angle=rot, bold=True, fit=1.4 * rr)


def back_upper(n_xy, o_xy, cal_xy):
    """Metonic 5-turn spiral centred on axis n, Games dial on o, Callippic on cal.
    Composed in BACK view: x_back = -x_front."""
    nx, ny = n_xy
    D = Dial("back_upper", 154.0, cx=nx, cy=ny, back=True)
    R0, PITCH = METONIC_R0, METONIC_PITCH
    cells = metonic_cells()

    def label(k):
        y, m, first = cells[k]
        lines = METONIC_LINES[CORINTH[m - 1]]
        return ["L " + GREEK_NUMERALS[y]] + lines if first else lines

    # the month names are cut with the tops of the letters outward, as in the 2008 reconstruction
    spiral_dial(D, R0, PITCH, METONIC_TURNS, 235, METONIC_START, label_fn=label, mm=1.12, labels_outward=True)
    # inside the innermost turn, the excluded days between short divisions, tops outward like the names (2021, Fig. 1a)
    for cell, numeral in METONIC_EXCLUDED.items():
        for edge in (cell - 1, cell):
            a, re = math.radians(METONIC_START) - 2 * math.pi * edge / 47, spiral.groove(R0, PITCH, edge / 47) - spiral.GROOVE / 2
            D.line((re - 2.4) * math.cos(a), (re - 2.4) * math.sin(a), re * math.cos(a), re * math.sin(a), 0.16)
        rr = spiral.groove(R0, PITCH, (cell - 0.5) / 47) - spiral.GROOVE / 2 - 1.5
        am = math.radians(METONIC_START) - 2 * math.pi * (cell - 0.5) / 47
        D.text(rr * math.cos(am), rr * math.sin(am), numeral, 1.15, angle=math.degrees(am) - 90)
    # Games dial (o) and Callippic (cal), positions relative to n, mirrored for back view
    ox, oy = -(o_xy[0] - nx), o_xy[1] - ny
    cxp, cyp = -(cal_xy[0] - nx), cal_xy[1] - ny
    # The Games dial (Freeth et al. 2008 SI): its quarters are turned a little anticlockwise
    # from square, year 1 is the lower right and the years run anticlockwise, as its pointer turns.
    games_dial(D, ox, oy)
    # The Callippic dial (no physical evidence survives for it): "placed symmetrically to the Olympiad
    # Dial, driven by the mirror image of the gearing" (2008 SI 3.7), so the first quarter is at the lower left and they
    # run clockwise, as its pointer turns. The quarters stand square (Freeth 2014, Fig. 9; Freeth et al. 2021, Fig. 1a). Each quarter is one 19-year Metonic cycle.
    r = SUBDIAL_R
    box = [D.P(cxp - r, cyp + r), D.P(cxp + r, cyp - r)]
    D.d.ellipse(box, outline=INK, width=max(1, int(0.22 * D.scale)))
    D.db.ellipse(box, outline=40, width=max(1, int(0.22 * D.scale)))
    for k, letter in enumerate("ΑΒΓΔ"):
        a = 270.0 - 90.0 * k
        D.line(cxp, cyp, cxp + r * math.cos(math.radians(a)), cyp + r * math.sin(math.radians(a)), 0.16)
        am = math.radians(a - 45.0)
        D.text(cxp + 0.6 * r * math.cos(am), cyp + 0.6 * r * math.sin(am), letter, 1.6, angle=math.degrees(am) + 90, bold=True)
    return D.finish()


def back_lower(g_xy, i_xy):
    gx, gy = g_xy
    D = Dial("back_lower", 154.0, cx=gx, cy=gy, back=True)
    R0, PITCH = SAROS_R0, SAROS_PITCH
    glyphs = {g.month: g for g in glyph_table()}

    index = saros_index()

    def glyph(k):
        """The glyph in Saros cell k+1, one line to a prediction and the index letter at the bottom
        (Freeth et al. 2008 SI 4.1, 4.4; Freeth 2014). The index letters run in alphabetical order through
        the glyphs, one alphabet and then a second whose letters carry a bar (Freeth 2014, Fig. 6), then three
        symbols that are not letters. The tops of the letters point outward, so the event stands outermost and the
        index mark nearest the centre (Freeth 2014, Fig. 4; Freeth et al. 2021, Fig. 1a). Where the cell has one eclipse its hour has a
        line of its own; where it has two, each has its hour beside it. Times are on a 12-hour scale: M over H (ἡμέρας, "of the
        day") marks a lunar eclipse in daylight, Y over N (νυκτός, "of the night") a solar one at night. Only the 15
        cells in OBSERVED_HOURS keep their times. The rest carry no number, and keep the hour sign where the cell has
        one eclipse. All of it is as Freeth 2014, Fig. 4 draws them."""
        g = glyphs.get(k + 1)
        if not g:
            return None
        obs = OBSERVED_HOURS.get(k + 1, {})
        lines, both = [], g.lunar and g.solar
        for kind, sym, mark in (("lunar", "Σ", ("Μ", "Η")), ("solar", "Η", ("Υ", "Ν"))):
            if not getattr(g, kind):
                continue
            v = obs.get(kind)
            event, hour = [sym], ["ωρ"]
            if v is not None:
                day = v <= 12                                  # stored 1..24 from dawn: 1..12 day, 13..24 night
                if (kind == "lunar") == day:
                    event.append(mark)
                hour.append(GREEK_NUMERALS[v if day else v - 12])
            lines += [event, hour] if not both else [event + hour] if v is not None else [event]
        return lines + [index[k + 1]]

    spiral_dial(D, R0, PITCH, SAROS_TURNS, 223, SAROS_START, glyph_fn=glyph, mm=1.8)
    # the quarter turns of the Saros dial, each a Full Moon Cycle, marked inside the first turn at 3, 6 and 9
    # o'clock (2008 SI 4.7 and Fig. 25; the start is at 12)
    for turn, a in ((0.25, 0.0), (0.5, -90.0), (0.75, 180.0)):
        re, c, s = spiral.groove(R0, PITCH, turn) - spiral.GROOVE / 2, math.cos(math.radians(a)), math.sin(math.radians(a))
        D.line(re * c, re * s, (re - 6.0) * c, (re - 6.0) * s, 0.2)
    ix, iy = -(i_xy[0] - gx), i_xy[1] - gy
    r = EXELIGMOS_R
    box = [D.P(ix - r, iy + r), D.P(ix + r, iy - r)]
    D.d.ellipse(box, outline=INK, width=max(1, int(0.22 * D.scale)))
    D.db.ellipse(box, outline=40, width=max(1, int(0.22 * D.scale)))
    # The 2008 SI (4.8, Fig. 24) reads H (8) at 7 o'clock and IS (16) at 11 o'clock with "a faint horizontal
    # scale division": three sectors divided at 60, 180 and 300 degrees, the blank one centred at 3 o'clock,
    # in the order 0, 8, 16 the way the pointer turns (clockwise seen from the back).
    for i, s in enumerate(["", "Η", "ΙϚ"]):
        a = 60.0 - 120.0 * i
        D.line(ix, iy, ix + r * math.cos(math.radians(a)), iy + r * math.sin(math.radians(a)), 0.16)
        am = a - 60.0
        if s:                                                  # near the rim, tops outward (Freeth 2014, Fig. 4)
            D.text(ix + 0.8 * r * math.cos(math.radians(am)), iy + 0.8 * r * math.sin(math.radians(am)), s, 2.4, angle=am - 90, bold=True)
    return D.finish()


# ------------------------------------------------------- the eclipse inscriptions
# Beside the lower dial, at the right, the plate carries four short texts on the solar eclipses the dial predicts, each
# followed by the index letters of the glyphs it speaks of and closed by a rule (Freeth 2014, Fig. 8, with lines 18 and 29
# as revised in Freeth 2019, Palgrave Communications 5, 7, Figs 1, 2 and 7c; read, transcribed
# and translated there by Charles Crowther). From the north the shadow ends in the south-west, "medium" and black; from
# the north-north-west in the east, large and red; from the west in the east, medium and black; from the south in the
# east, small and black. Lines 1 to 4 are the end of something else, too broken to read.
#
# Square brackets hold what the editors restore and round ones what they read with doubt (blue and green in the figure):
# both are cut in the faint ink. A blank is a letter lost. The three numbers are the line's left end, right end and
# middle on the 1708 px wide copy of the figure, whose upper and lower halves are placed on the plate by ECLIPSE_FIG.
ECLIPSE_LINES = {
    1: ("ΙΤΟ", 565, 632, 118), 2: ("(ΜΙ)ΚΡΑΙΤ", 400, 672, 157), 3: ("ΙΝΟΝ", 400, 565, 208), 4: ("Ο", 366, 393, 252),
    5: ("ΑΠΟΒΟ[ΡΕΟΥ](Π)Ε(Ρ)ΙΙ(Σ)ΤΑΝΤ[ΑΙ]", 30, 750, 310), 6: ("ΔΕΚΑΙ[ΚΑΤΑ]ΛΗΓΟΥΣΙΠΡ[ΟΣ]", 78, 760, 350),
    7: ("ΛΙΒΑ  (ΩΕ)ΑΙΤ[ΟΔΕ]ΧΡΩ", 78, 745, 387), 8: ("ΜΑΜΕΛΑΝ", 160, 473, 435),
    10: ("ΑΠΟΘΡΑΙΚΙ[ΟΥ](ΠΕΡΙ)", 208, 725, 530), 11: ("ΙΣΤΑΝΤΑΙ(Δ)Ε(Κ)[ΑΙ]", 308, 762, 582), 12: ("ΚΑΤΑΛΗ(Γ)Ο[ΥΣΙ]", 355, 738, 630),
    13: ("ΠΡΟΣΑ(ΠΗ)[ΛΙ]", 365, 700, 675), 14: ("ΩΤΗΝ[ΜΕΓΑ]", 410, 738, 711), 15: ("ΛΗΝΤΟ(Δ)[Ε]", 435, 700, 757),
    16: ("ΧΡΩΜΑ", 455, 663, 803), 17: ("ΠΥΡΡ[ΟΝ]", 487, 690, 851),
    19: ("[ΑΠΟΖΕ]", 567, 707, 1003), 20: ("Φ(Υ)[ΡΟΥΠΕ]", 547, 718, 1050), 21: ("ΡΙΙΣ(Τ)[ΑΝ]", 522, 700, 1091), 22: ("ΤΑΙΔΕ", 512, 662, 1133),
    23: ("ΝΟΤΟΝ(Κ)[ΑΙ]", 478, 717, 1180), 24: ("ΚΑΤΑΛΗΓΟΥ", 437, 716, 1228), 25: ("ΣΙΝΠΡΟΣΑ[ΠΗ]", 417, 735, 1270),
    26: ("ΛΙΩΤΗΝΜ[Ε]", 383, 717, 1320), 27: ("ΣΑΙΤΟΔΕΧΡΩ", 355, 720, 1360), 28: ("ΜΑΜΕΛΑΝ", 310, 632, 1407),
    30: ("ΑΠΟΝΟΤΟΥΠΕΡΙ", 215, 655, 1504), 31: ("ΙΣΤΑΝΤΑΙΔΕΚΑΙ", 265, 723, 1550), 32: ("ΚΑΤΑΛΗΓΟΥΣΙΝ", 255, 700, 1596),
    33: ("ΠΡΟΣΑΠΗΛΙΩΤΗΝ", 242, 723, 1639), 34: ("ΜΙΚΡΑ[Ν]ΤΟΔΕΧΡΩΜΑ", 222, 750, 1685), 35: ("ΜΕΛΑΝ", 230, 430, 1735),
}
# The index letters under each text: the mark, its bar for the second alphabet (None, "cut" or "faint"), whether the mark
# itself is doubtful or restored. The Theta of line 18 has no bar in the tracing, where half of it is lost; the
# transcription gives it to the second alphabet, and so does the rule by which the letters are ordered (Fig. 7).
ECLIPSE_INDEX = {
    9: [("Ν", None, False), ("Λ", "faint", False), ("Β", None, True), ("Φ", "faint", True)],
    18: [("Ζ", None, False), ("Θ", "faint", True), ("Σ", "faint", True), ("Ρ", None, True)],
    29: [("sym3", None, False), ("sym1", None, False), ("Π", "cut", False), ("Κ", None, False), ("Ζ", "faint", False), ("Φ", None, False)],
    36: [("Τ", None, False), ("Η", "cut", False), ("Θ", None, False), ("Ρ", "cut", False), ("Ψ", "faint", True)],
}
ECLIPSE_INDEX_PLACE = {9: (323, 503, 479), 18: (518, 665, 911), 29: (353, 693, 1452), 36: (303, 597, 1783)}
ECLIPSE_RULES = {9: (195, 497), 18: (515, 930), 29: (235, 1476), 36: (228, 1811)}       # left end and height; each runs to the plate's edge
# The figure's scale and place: the plate's edge stands at x = 770 px there, and at 685 px right of the dial's centre in
# Fig. 9, which gives the lettering's place against the whole dial; the dial's reach to the right (610 px there) sets mm.
_FIG9_MM = spiral_edge(SAROS_R0, SAROS_PITCH, SAROS_TURNS, SAROS_START, 0.0) / 610.0
ECLIPSE_FIG = {"mm": 0.4728 * _FIG9_MM, "edge_x": 685 * _FIG9_MM, "upper": (803, 272.5 * _FIG9_MM), "lower": (1685, -560 * _FIG9_MM)}
ECLIPSE_CAP_MM = 1.6                                           # "the letters average 1.6 mm high"
ECLIPSE_RIGHT = 77.8                                           # the last place a letter may reach: the case shows 78.4 mm (dials.py)
Piece = namedtuple("Piece", "line mark x y w cap faint bar")


def eclipse_letters(n):
    """The letters of a line of text as [(letter, faint), ...]; a blank stands for a letter that is lost."""
    out, faint = [], False
    for c in ECLIPSE_LINES[n][0]:
        if c in "[]()":
            faint = c in "[("
        else:
            out.append((c, faint))
    return out


def _eclipse_xy(x, y):
    """A point of Fig. 8 on the plate, in mm from the Saros dial's centre, seen from the back."""
    row, at = ECLIPSE_FIG["upper" if y < 960 else "lower"]
    return ECLIPSE_FIG["edge_x"] - (770 - x) * ECLIPSE_FIG["mm"], at - (y - row) * ECLIPSE_FIG["mm"]


def _saros_side(y0, y1):
    """How far right the Saros dial reaches between two heights."""
    pts = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in (k / 4 - 90 for k in range(721))
           for r in [spiral_edge(SAROS_R0, SAROS_PITCH, SAROS_TURNS, SAROS_START, a)]]
    return max([x for x, y in pts if y0 <= y <= y1], default=0.0)


@lru_cache(maxsize=None)
def _cap_font():
    """The lettering's face at a thousand units to the capital's height, for measuring."""
    f = ImageFont.truetype(FONT, 1000)
    box = f.getbbox("Η")
    return f, float(box[3] - box[1])


def _letter_w(c, cap):
    f, unit = _cap_font()
    if c in EXTRA_INDEX or c == " ":
        return EXTRA_WIDE.get(c, 0.9) * cap
    box = f.getbbox(cut_forms(c))
    return (box[2] - box[0]) / unit * cap


def eclipse_layout():
    """Every letter of the inscriptions with its place on the plate: each line spread between the ends it has in Fig. 8,
    begun clear of the dial and ended on the plate, and cut a little smaller where it would otherwise run together."""
    out = []
    for n in range(1, 37):
        group = n in ECLIPSE_INDEX
        fx0, fx1, fy = ECLIPSE_INDEX_PLACE[n] if group else ECLIPSE_LINES[n][1:]
        letters = [(m, faint, bar) for m, bar, faint in ECLIPSE_INDEX[n]] if group else [(c, f, None) for c, f in eclipse_letters(n)]
        x0, y = _eclipse_xy(fx0, fy)
        x1 = min(_eclipse_xy(fx1, fy)[0], ECLIPSE_RIGHT)
        x0 = max(x0, _saros_side(y - ECLIPSE_CAP_MM * 0.7, y + ECLIPSE_CAP_MM * 0.7) + 0.6)
        cap = ECLIPSE_CAP_MM
        least = 0.12 * cap                                     # between two letters
        need = sum(_letter_w(c, cap) for c, *_ in letters) + least * (len(letters) - 1)
        if need > x1 - x0:
            cap *= (x1 - x0) / need
        ws = [_letter_w(c, cap) for c, *_ in letters]
        gap = (x1 - x0 - sum(ws)) / (len(ws) - 1) if len(ws) > 1 else 0.0
        x = x0
        for (c, faint, bar), w in zip(letters, ws):
            if c != " ":
                out.append(Piece(n, c, x + w / 2, y, w, cap, faint, bar))
            x += w + gap
    return out


def eclipse_sheet():
    """The two blocks of lettering, above and below the dial's widest part, side by side on one sheet: where each lies on
    the plate (mm from the Saros dial's centre, seen from the back) and on the sheet (u to the right, v up)."""
    x0, x1 = 36.6, 78.4
    rows = [(23.6, 70.0), (-71.7, -25.3)]                      # both of one height
    w, h = 2 * (x1 - x0), rows[0][1] - rows[0][0]
    px = (2048, round(2048 * h / w))
    return {"px": list(px), "blocks": [{"x": [x0, x1], "y": list(r), "u": [k / 2, (k + 1) / 2], "v": [0.0, 1.0]} for k, r in enumerate(rows)]}


def back_inscriptions():
    """The lettering alone, ink on a clear ground, so that whatever bronze the plate has shows round it. dials.py lays it
    on the plate. Drawn at twice the size it is kept in."""
    sheet = eclipse_sheet()
    wide, high = (2 * v for v in sheet["px"])
    blocks = sheet["blocks"]
    span = 2 * (blocks[0]["x"][1] - blocks[0]["x"][0])
    D = Dial("back_inscriptions", span, px=wide)
    D.d.rectangle([0, 0, wide, wide], fill=(0, 0, 0))
    shade = lambda faint: (140,) * 3 if faint else (255,) * 3  # how much of the ink there is
    unit = _cap_font()[1] / 1000.0

    def at(x, y):
        k = 0 if y > 0 else 1
        b = blocks[k]
        return x - b["x"][0] + (k - 1) * span / 2, y - (b["y"][0] + b["y"][1]) / 2

    for p in eclipse_layout():
        x, y = at(p.x, p.y)
        if p.mark in EXTRA_INDEX:
            for stroke in EXTRA_INDEX[p.mark]:
                stroke = rounded(stroke)
                for (u0, v0), (u1, v1) in zip(stroke, stroke[1:]):
                    D.line(x + p.cap * u0, y + p.cap * v0, x + p.cap * u1, y + p.cap * v1, 0.17, ink=shade(p.faint))
        else:
            D.text(x, y, p.mark, p.cap / unit, ink=shade(p.faint))
        if p.bar:
            D.line(x - 0.42 * p.cap, y + 0.78 * p.cap, x + 0.42 * p.cap, y + 0.78 * p.cap, 0.14, ink=shade(p.bar == "faint"))
    for n, (fx, fy) in ECLIPSE_RULES.items():
        x0, y = _eclipse_xy(fx, fy)
        x0 = max(x0, _saros_side(y - 0.2, y + 0.2) + 0.3)
        D.line(*at(x0, y), *at(blocks[0]["x"][1], y), 0.12, ink=shade(False))
    ink = D.img.convert("L").crop((0, (wide - high) // 2, wide, (wide + high) // 2)).resize(sheet["px"], Image.LANCZOS)
    out = Image.new("RGBA", ink.size, INK)
    out.putalpha(ink)
    out.save(os.path.join(OUT, "back_inscriptions.png"), optimize=True)
    return {"name": "back_inscriptions", **sheet}


def segments(s):
    """Split a line on the editors' brackets, so that what they restore comes back faint."""
    parts, faint = [], False
    for chunk in s.replace("[", "]").split("]"):
        if chunk:
            parts.append((chunk, faint))
        faint = not faint
    return parts


def parapegma(name, left, right):
    """One plate: its two columns side by side, each line letter, text, day/degree numeral, the numerals under one
    another at the column's right and both columns begun at one height, as in Freeth et al. 2021, Fig. 1a. The
    lettering fills the plate: it is set as large as the longest line and the number of lines allow."""
    pl = PARAPEGMA_PLATES[name]
    w = PLATE_SHOWN_W
    h = 2 * (min(pl["y1"], FRONT_SHOWN[1]) - pl["cy"])         # the part of the plate the case leaves showing
    D = Dial(name, 176.0, px=4096)
    margin, gap = 5.0, 5.0
    col_w = (w - 2 * margin - gap) / 2
    step = min((h - 14.0) / (max(len(left), len(right)) - 1), 6.4)
    probe = D.font(10.0)

    def width(txt, numeral):                                   # of a line, in units of the lettering's size
        body = sum(probe.getlength(s) for s, _ in segments(txt)) / D.scale / 10.0 if txt else 6.0
        return 2.0 + body + (1.0 + probe.getlength(numeral.strip("[]")) / D.scale / 10.0 if numeral else 0.0)

    mm = min(col_w / max(width(t, n) for col in (left, right) for _, t, n in col), step / 1.45)

    def put(x, y, s, size, bold=False, faint=False):
        """A string set from x, since the Dial's own text is centred on its point."""
        s_mm = D.font(size, bold).getlength(s) / D.scale
        D.text(x + s_mm / 2, y, s, size, bold=bold, faint=faint)

    for c, lines in enumerate((left, right)):
        x0 = -w / 2 + margin + c * (col_w + gap)
        y = (max(len(left), len(right)) - 1) * step / 2        # the longer column sits centred on the plate
        for letter, txt, numeral in lines:
            if letter:
                put(x0, y, letter.strip("[]"), mm, bold=True, faint=letter.startswith("["))
            x1 = x0 + 2.0 * mm
            if txt:
                parts = segments(txt)
                run = sum(D.font(mm).getlength(s) for s, _ in parts) / D.scale
                D.text_run(x1 + run / 2, y, parts, mm)
            if numeral:                                        # the day or degree
                s = numeral.strip("[]")
                put(x0 + col_w - D.font(mm).getlength(s) / D.scale, y, s, mm, faint=numeral.startswith("["))
            y -= step
    meta = D.finish(patina=True)
    meta["letter_mm"] = round(mm, 2)
    return meta


def main(only=()):
    """Draw every face, or those named; the others keep the files and the entries they have."""
    spec = load()
    L = solve_layout(spec)
    # independent faces: drawn side by side, since each takes the better part of a minute on its own
    jobs = {"front_dial": (front_dial, ()), "front_rings": (front_rings, ()),
            "back_upper": (back_upper, ((L["n"].x, L["n"].y), (L["o"].x, L["o"].y), (L["cal"].x, L["cal"].y))),
            "back_lower": (back_lower, ((L["g"].x, L["g"].y), (L["i"].x, L["i"].y))),
            "parapegma_upper": (parapegma, ("parapegma_upper", PP1_COL_I, PP1_COL_II)),
            "parapegma_lower": (parapegma, ("parapegma_lower", PP2_COL_III, PP2_COL_IV)),
            "back_inscriptions": (back_inscriptions, ())}
    unknown = set(only) - set(jobs)
    if unknown:
        raise SystemExit(f"no such face: {', '.join(sorted(unknown))}; there are {', '.join(jobs)}")
    path = os.path.join(OUT, "dials.json")
    meta = {}
    if only:
        with open(path, encoding="utf-8") as fh:
            old = json.load(fh)
        meta = {d["name"]: d for d in [*old["dials"], old.get("back_inscriptions")] if d}
    with ProcessPoolExecutor(max_workers=2) as pool:            # each face takes a few GB at its peak: six at once ran out
        made = {k: pool.submit(fn, *args) for k, (fn, args) in jobs.items() if not only or k in only}
        meta.update({k: f.result() for k, f in made.items()})
    with open(path, "w", encoding="utf-8") as fh:
        json.dump({"dials": [meta[k] for k in jobs if k in meta and k != "back_inscriptions"], "back_inscriptions": meta.get("back_inscriptions"),
                   "front_rings": FRONT_RINGS, "zodiac_r": ZODIAC_R, "calendar_r": CALENDAR_R,
                   "dial_plate_half": DIAL_PLATE_HALF, "parapegma_plates": PARAPEGMA_PLATES,
                   "front_shown": FRONT_SHOWN, "subdial_r": {"games": SUBDIAL_R, "callippic": SUBDIAL_R, "exeligmos": EXELIGMOS_R},
                   "spirals": {"metonic": {"r0": METONIC_R0, "pitch": METONIC_PITCH, "turns": METONIC_TURNS, "cells": 235,
                                           "start_deg": METONIC_START},
                               "saros": {"r0": SAROS_R0, "pitch": SAROS_PITCH, "turns": SAROS_TURNS, "cells": 223,
                                         "start_deg": SAROS_START}}}, fh, indent=1)
    for k in made:
        print(meta[k])


if __name__ == "__main__":
    main(sys.argv[1:])
