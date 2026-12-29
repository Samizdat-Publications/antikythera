"""The README's pictures from filmed frames in .playwright-mcp/film: the fourteen leaves, the six views and the moving picture at the top.

    python tools/landing/readme_media.py shots     # write the Playwright scripts for the views and the top picture
    python tools/landing/readme_media.py           # after they and readme_stills.js have run: docs/landing/clips, docs/media/hero.gif
"""
import glob, json, os, subprocess, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FILM = os.path.join(ROOT, ".playwright-mcp", "film"); CLIPS = os.path.join(ROOT, "docs", "landing", "clips")
OPEN = "const x=document.querySelector('#%s'); x.checked=true; x.dispatchEvent(new Event('change'));"
VIEWS = {
    "front": {"q": "?view=front&quality=high", "dy": 0.0333333},
    "back": {"q": "?view=back&quality=high", "dy": 0.12},
    "inside": {"q": "?view=iso&quality=high&inside=1", "after": 6000, "dolly": 0.8, "orbit": 25, "dy": 0.01},
    "apart": {"q": "?view=iso&quality=high", "setup": OPEN % "apart", "after": 6000, "dolly": 0.8, "orbit": 25, "dy": 0.01},
    "survives": {"q": "?view=iso&quality=high", "setup": OPEN % "survives", "after": 6000, "dolly": 0.8, "orbit": 25, "dy": 0.01},
    "sky": {"q": "?sky=1&expose=1&quality=high", "setup": "window.__cosmos.setExposure(true);", "sky": True, "dy": 0.2666667},
    "manuscript": {"q": "?theme=manuscript&view=front&quality=high", "dy": 0.0333333},
}
HERO = {"q": "?view=iso&quality=high&inside=1&trails=0", "after": 6000, "dolly": 0.62, "orbit": 30, "y0": 0, "dy": 0.0125, "n": 80, "w": 1280, "h": 720}
def got(name, n):
    fs = sorted(glob.glob(os.path.join(FILM, name + "_*.jpg")))[:n]
    if len(fs) != n: sys.exit(f"{name}: {len(fs)} frames of {n}")
    return [Image.open(f).convert("RGB") for f in fs]
if sys.argv[1:] == ["shots"]:
    shots = {f"rv_{k}": dict(v, y0=0, n=30, w=1200, h=922) for k, v in VIEWS.items()}; shots["rv_hero"] = HERO
    for k, v in shots.items():
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "landing", "mkshot.py"), json.dumps(dict(v, name=k))], check=True)
    sys.exit()
for i in range(1, 15):
    Image.open(os.path.join(FILM, f"leaf_{i:02d}.png")).convert("RGB").resize((1200, 750), Image.LANCZOS).save(os.path.join(CLIPS, f"leaf{i:02d}.jpg"), quality=84, optimize=True, progressive=True)
for k in VIEWS:
    fs = [f.resize((800, 615), Image.LANCZOS) for f in got("rv_" + k, 30)]
    fs[0].save(os.path.join(CLIPS, f"view-{k}.webp"), save_all=True, append_images=fs[1:], duration=100, loop=0, quality=72, method=5)
    fs[0].save(os.path.join(CLIPS, f"view-{k}.jpg"), quality=82, optimize=True, progressive=True)
got("rv_hero", 80)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "12.5", "-i", os.path.join(FILM, "rv_hero_%04d.jpg"), "-filter_complex",
                "scale=640:360:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", os.path.join(ROOT, "docs", "media", "hero.gif")], check=True)
print("README media made;", "hero.gif", round(os.path.getsize(os.path.join(ROOT, "docs", "media", "hero.gif")) / 1e6, 1), "MB")
