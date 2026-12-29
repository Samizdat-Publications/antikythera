"""Guided-tour narration and sound effects via ElevenLabs.

    python tools/narration.py            # writes web/public/audio/*.mp3 + tour.json

Reads ELEVENLABS_API_KEY from the environment and never prints it.
"""
import base64
import json
import os
import sys
import urllib.request

KEY = os.environ.get("ELEVENLABS_API_KEY")
if not KEY:
    sys.exit("ELEVENLABS_API_KEY not set")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "public", "audio")
os.makedirs(OUT, exist_ok=True)

# One clip per walkthrough leaf, in the order of STEPS in web/src/ui/onboarding.ts. Each is the
# leaf's body said aloud: keep the two in step when either changes.
TOUR = [
    ("welcome", "iso",
     "Welcome. This is a working reconstruction of the Antikythera mechanism, the geared astronomical calculator "
     "recovered from a Roman-era shipwreck in 1901. Thirty of its gears survive in the fragments, most with their tooth counts "
     "estimated from broken rims in the X-ray scans. The other thirty-nine follow the model Tony Freeth's team published in 2021. "
     "Sixty-six of them turn here, at the ratios their teeth give, and three are held still for others to roll round, so every pointer moves as that model says the bronze would have."),
    ("discovery", "front",
     "In 1901, sponge divers working a Roman-era wreck off the island of Antikythera brought up a corroded lump of bronze. "
     "It lay unregarded until May 1902, when Spyridon Stais, visiting the museum his cousin Valerios directed, noticed a gearwheel in it. "
     "Today it is eighty-two fragments, about a third of the machine, in the National Archaeological Museum in Athens. "
     "This is Fragment A, the largest, from a CT scan of the original. Two thousand years of seawater have turned the metal to a crust of corrosion, "
     "but the four spokes of the main wheel still show through it."),
    ("xray", "front",
     "In 2005 an eight-tonne X-ray machine was shipped to Athens, and scanned the fragments slice by slice. "
     "Inside the crust were the gears, their teeth countable where the rims survive, and thousands of letters of Greek, "
     "many of them read for the first time since antiquity. "
     "Here the reconstruction is laid inside the scan, so the wheels show through the corrosion."),
    ("crank", "crank",
     "Everything begins at the crank on the right-hand side. It turns a forty-eight-tooth crown wheel against the great "
     "two-hundred-and-twenty-three-tooth main wheel. "
     "About four and two-thirds turns of the crank carry the main wheel once around: one year. "
     "Every other pointer is geared off that single rotation."),
    ("epoch", "front",
     "The machine has no clock inside it. It was set by hand once, on one particular day, and after that it only ever counts turns. "
     "That day is the epoch. Nothing on the bronze states it, so scholars have worked it out, by different methods. "
     "Carman and Evans, and Tony Freeth, both in 2014, arrived at the full moon of the twelfth of May, two hundred and five BC, for the start of the Saros dial, "
     "both from the eclipse glyphs, and Freeth with the caution that his model is not exact. "
     "Voulgaris and his colleagues argue for the eclipse of the twenty-second of December, one hundred and seventy-eight BC. "
     "Switch to it, and every dial moves to that date on Freeth's eclipse cycle. Their proposal begins the cycle itself there, so this is not a test of it. "
     "The epoch is a setting, not the day it was made: the wreck went down around seventy to sixty BC. "
     "Because the machine only knows turns, dates here are written as years since the epoch, and its errors grow the further you crank from it."),
    ("zodiac", "front",
     "The front dial is the sky. The inner ring is the zodiac, twelve signs of thirty degrees. "
     "The outer ring names the months of the Egyptian calendar, with its 365 days as the 2021 model has it, "
     "so the owner could slip it round a day every four years. A count of the holes beneath the ring has been read as "
     "three hundred and fifty-four, a lunar year, but that reading is disputed, and this copy keeps the 365-day ring. "
     "The date pointer, on its narrow ring, reads the calendar; the true-Sun pointer, rising from its golden sphere, reads the zodiac. "
     "The plates above and below carry the parapegma, a list of star risings and settings, keyed to letters on the dial."),
    ("moon", "front",
     "The moon pointer is driven through three pairs of gears: sixty-four on thirty-eight, forty-eight on twenty-four, "
     "and a hundred and twenty-seven on thirty-two. "
     "Multiplied out, they give exactly two hundred and fifty-four over nineteen: in nineteen years the Moon circles the zodiac "
     "two hundred and fifty-four times, the Metonic relation. "
     "The little ball, half pale and half dark, turns once a lunar month. It is driven by the difference between the Moon "
     "and the mean Sun, which is taken off the main wheel, and so it shows the phase. "
     "Watch it now, at a month a second. The Moon in the column is lit the way the ball is."),
    ("pinslot", "back",
     "Hidden at the back is the machine's most astonishing device. Two fifty-tooth gears sit face to face on axes offset by "
     "just over a millimetre, a pin on one riding in a slot on the other. As they turn, the slotted gear runs up to "
     "six and a half degrees ahead, then as far behind: the Moon hurrying near perigee, and lagging near apogee. And because the pair rides on a platform that creeps "
     "round in just under nine years, the swing follows the slowly turning orbit of the Moon. "
     "Nothing this intricate survives from the next thousand years."),
    ("backdials", "back",
     "Turn the machine round. The upper spiral is the Metonic calendar: 235 months in five turns, nineteen years. "
     "Its month names belong to a Corinthian family of calendars, most likely that of Epirus, in north-west Greece. "
     "Inside it, a small dial counts the four-year cycle of the games: "
     "the Isthmia, Olympia, Nemea and Pythia, and two lesser games, the Naa at Dodona and the Halieia of Rhodes. "
     "A second, conjectural dial opposite it, of which no trace survives, is given to the seventy-six-year Callippic period. "
     "Each spiral pointer is a bar that slides through a guide on its arbor. A pin at its tip runs in the groove, and the current month "
     "is the cell just outside the pin. This scale starts at the bottom of its dial. The one below starts at the top."),
    ("saros", "back",
     "The lower spiral is the eclipse predictor. Its 223 cells are the months of a Saros, after which eclipses repeat. "
     "In Freeth's 2014 reconstruction, fifty-one cells carry glyphs, eighteen of which survive: "
     "sigma for a possible eclipse of the Moon, eta for one of the Sun, with the hour. "
     "A Saros is a third of a day longer than 6,585 days, so the small Exeligmos dial adds nought, eight or sixteen hours. "
     "The panel compares the glyph in the current cell with NASA's catalogue of real eclipses. "
     "We have jumped to the next eclipse of the Moon."),
    ("cosmos", "front",
     "The 2021 reconstruction adds a cosmos on the front: rings for Mercury, Venus, the true Sun, Mars, Jupiter and Saturn, "
     "each planet with its own epicyclic module and a coloured stone. Two periods are read on the cover inscription, "
     "462 years for Venus and 442 for Saturn; the others, and all the planetary gearing but one wheel, found in Fragment D and given to Venus by the paper, are the 2021 team's reconstruction. "
     "The team also proposes that each ring was marked where the Sun stands on it at its planet's greatest elongations, stations, conjunctions "
     "and oppositions, with index letters keying those marks to the lines of the cover inscription. "
     "Here they are cut where this machine puts them. "
     "Watch the red stone of Mars now. Its ring slows, stops, and runs backwards through its retrograde loop."),
    ("sky", "front",
     "This is the same machine, drawn as a sky. Earth sits in the middle, and each body is placed where its own epicycle puts it, "
     "trailing the path it has followed. The outer planets loop backwards each time the Earth overtakes them. "
     "These are the loops a Greek epicycle predicts: the geometry Apollonius developed and Ptolemy later refined. "
     "The green ticks on the rim are the true sky, so you can see for yourself how close the bronze comes."),
    ("accuracy", "front",
     "How good was it? Here a turn of the main wheel is three hundred and sixty-five and a quarter days, the year the machine keeps "
     "by moving its calendar ring a day every fourth year. That makes the mean Sun fall behind by only a degree in a hundred and thirty years, "
     "so its band on the chart is mostly the real Sun's yearly swing about its mean. "
     "The Moon, thanks to the pin and slot, stays within about three degrees for ten years either side of the epoch. "
     "What remains is the evection and the variation, which the machine does not model, and a slow drift of about a degree "
     "every twenty-two years, because two hundred and fifty-four turns in nineteen years is not quite the Moon's true rate. "
     "The planets keep the model's period relations exactly, but one epicycle each cannot follow their loops. "
     "Mars strays by up to forty-seven degrees, more than a sign and a half, within ten years of the epoch, and the machine brings its "
     "loops round every two point one four years like clockwork, where the real ones come anywhere from two point oh nine "
     "to two point two one years apart. "
     "Over three Saros cycles, from May of two hundred and five BC, most of the lunar glyphs land on real eclipses, and every solar glyph falls in a month with an "
     "eclipse of the Sun somewhere on Earth, though many could not have been seen from Greece. "
     "One caution. These wheels are cut perfectly, and the originals were filed by hand. "
     "A 2025 simulation, using the tooth errors Mike Edmunds estimated in 2011, argues that errors that large would have jammed it, "
     "so either the maker worked finer than "
     "the corroded remains now show, or it never ran this smoothly."),
    ("explore", "iso",
     "That is the machine. Drag to orbit, scroll to zoom, hover any gear for its tooth count and rate, and click it to see its train alone. "
     "Inside lifts the plates away; Taken apart spreads the wheels out, layer by layer. "
     "Drag the crank handle to wind it by hand, jump to the next eclipse, type a year, "
     "or press today, and see how far twenty-two centuries have carried the pointers. "
     "Share copies a link to whatever you have set up, and save keeps the view as a picture. Enjoy the cosmos."),
]

SFX = {
    "crank_loop": ("Slow steady mechanical ratchet of a hand crank turning a bronze gear train, soft clicking, seamless loop, no music", 4.0, True),
    "gear_tick": ("Single soft click of a small bronze gear tooth engaging, dry, close, very short", 0.5, False),
    "eclipse_chime": ("Deep soft resonant bronze bowl strike, single note, long gentle decay", 4.0, False),
}


def api(path, data=None, raw=False):
    req = urllib.request.Request(
        "https://api.elevenlabs.io" + path,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"xi-api-key": KEY, "Content-Type": "application/json"},
        method="POST" if data is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read() if raw else json.loads(r.read().decode())


# "David - Documentary", from the ElevenLabs library, on the v3 model: the voice Stewart picked by ear for
# the Seked project (its scripts/narrate_script.py, 21 October 2026), chosen for this exhibit on 23 October
# 2026 in place of Arthur. Found by id; the fallbacks below only matter if it is ever removed.
VOICE_ID = "ppLqTilh7rH7fbUVlXsf"
MODEL_ID = "eleven_v3"
VOICE_SETTINGS = {"stability": 0.5, "similarity_boost": 0.8, "style": 0.0, "use_speaker_boost": True}   # as Seked has them


def pick_voice():
    try:
        return api(f"/v1/voices/{VOICE_ID}")                         # library voices answer here even when not in the list
    except Exception:
        pass
    voices = api("/v1/voices")["voices"]
    for v in voices:
        if v["voice_id"] == VOICE_ID:
            return v
    prefs = ("George", "Daniel", "Brian", "Adam", "Bill")
    for name in prefs:
        for v in voices:
            if v["name"] == name:
                return v
    for v in voices:
        labels = v.get("labels") or {}
        if "narrat" in (labels.get("use_case", "") + labels.get("description", "")).lower():
            return v
    return voices[0]


def main():
    voice = pick_voice()
    print("voice:", voice["name"])
    # the durations of clips already on disk are not re-measured: they are carried over from the
    # manifest of the last run, so regenerating one leaf does not null the other thirteen
    known = {}
    try:
        with open(os.path.join(OUT, "tour.json"), encoding="utf-8") as fh:
            known = {c["id"]: c.get("duration") for c in json.load(fh)["clips"]}
    except (OSError, ValueError, KeyError):
        pass
    manifest = {"voice": voice["name"], "clips": []}
    for key, view, text in TOUR:
        mp3 = os.path.join(OUT, f"tour_{key}.mp3")
        if not os.path.exists(mp3):
            res = api(f"/v1/text-to-speech/{voice['voice_id']}/with-timestamps?output_format=mp3_44100_128",
                      {"text": text, "model_id": MODEL_ID, "voice_settings": VOICE_SETTINGS})
            with open(mp3, "wb") as fh:
                fh.write(base64.b64decode(res["audio_base64"]))
            al = res["alignment"]
            dur = al["character_end_times_seconds"][-1]
        else:
            dur = known.get(key)
        manifest["clips"].append({"id": key, "view": view, "text": text, "file": f"audio/tour_{key}.mp3", "duration": dur})
        print("clip", key, dur)
    for key, (prompt, dur, loop) in SFX.items():
        mp3 = os.path.join(OUT, f"sfx_{key}.mp3")
        if os.path.exists(mp3):
            continue
        try:
            audio = api("/v1/sound-generation", {"text": prompt, "duration_seconds": dur, "prompt_influence": 0.4, "loop": loop}, raw=True)
            with open(mp3, "wb") as fh:
                fh.write(audio)
            print("sfx", key, len(audio))
        except Exception as e:
            print("sfx", key, "FAILED", e)
    with open(os.path.join(OUT, "tour.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=1)


if __name__ == "__main__":
    main()
