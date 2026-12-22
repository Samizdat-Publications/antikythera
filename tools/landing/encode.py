"""Frames in .playwright-mcp/film -> the landing page's clips, posters, year frames and share image, in site/media.

    python tools/landing/encode.py                     # every shot that has frames
    python tools/landing/encode.py metonic saros       # only these

Then raise the ?v= number on the media addresses in site/index.html and site/site.js: browsers keep /media/ a week.
"""
import glob, json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORK = os.path.join(ROOT, ".playwright-mcp"); OUT = os.path.join(ROOT, "site", "media")
SHOTS = json.load(open(os.path.join(ROOT, "tools", "landing", "shots.json"), encoding="utf-8"))
def frames(name): return sorted(glob.glob(os.path.join(WORK, "film", f"{name}_*.jpg")))
def enc(src, out, crf=23, extra=()):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "24", "-i", src, *extra, "-c:v", "libx264", "-preset", "slow",
                    "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out], check=True)
def loop_clip(name, fade=24):
    """The last second is blended into the first, so the loop closes."""
    fs = frames(name); body = fs[fade:]; d = os.path.join(WORK, "loopf", name)
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for k, f in enumerate(body):
        im = Image.open(f); j = k - (len(body) - fade)
        if j >= 0: im = Image.blend(im, Image.open(fs[j]), (j + 1) / (fade + 1))
        im.save(os.path.join(d, f"f_{k:04d}.jpg"), quality=92)
    enc(os.path.join(d, "f_%04d.jpg"), os.path.join(OUT, name + ".mp4"))
    Image.open(os.path.join(d, "f_0000.jpg")).save(os.path.join(OUT, name + ".jpg"), quality=84)
    if name == "hero":                                   # the share image is a little wider than the film: full width, trimmed above and below
        im = Image.open(fs[24]); W, H = im.size; h = round(W * 630 / 1200); y = (H - h) // 2
        im.crop((0, y, W, y + h)).resize((1200, 630), Image.LANCZOS).save(os.path.join(OUT, "og.jpg"), quality=86)
def sky(name="sky"):
    """The sky's trails pile up, so it plays once and holds instead of looping."""
    enc(os.path.join(WORK, "film", "sky_%04d.jpg"), os.path.join(OUT, "sky.mp4"), extra=("-vf", "tpad=stop_mode=clone:stop_duration=2"))
    Image.open(frames("sky")[-1]).save(os.path.join(OUT, "sky.jpg"), quality=84)
def scrub(name="scrub"):
    """The year the visitor winds: 73 stills."""
    for k, f in enumerate(frames("scrub")):
        Image.open(f).save(os.path.join(OUT, "scrub", f"f{k:02d}.webp"), quality=82, method=6)
def make(name):
    fs = frames(name); want = SHOTS[name]["n"]
    if not fs: return f"{name}: no frames, left as it is"
    if len(fs) != want: return f"{name}: {len(fs)} frames of {want}, NOT made"
    {"sky": sky, "scrub": scrub}.get(name, loop_clip)(name)
    return f"{name}: {len(fs)} frames"
if __name__ == "__main__":
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(make, sys.argv[1:] or list(SHOTS)): print(line)
