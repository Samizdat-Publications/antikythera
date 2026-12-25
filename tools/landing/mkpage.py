"""showcase_page.json + showcase_page_tpl.js -> .playwright-mcp/shots/page.js, for the Playwright MCP.
    python tools/landing/mkpage.py                       every frame of the film
    python tools/landing/mkpage.py 0 120 239 240         only these frames, 1280 x 720, into film/page-test"""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(os.path.join(R, "tools/landing/showcase_page.json"), encoding="utf-8"))
if sys.argv[1:]: P.update(name="page-test", w=1280, h=720, only=[int(a) for a in sys.argv[1:]])
js = open(os.path.join(R, "tools/landing/showcase_page_tpl.js"), encoding="utf-8").read().replace("__PARAMS__", json.dumps(P))
js = js[js.index("async (page)"):]
out = os.path.join(R, ".playwright-mcp/shots/page.js"); os.makedirs(os.path.dirname(out), exist_ok=True)
for d in ("film/" + P["name"],): os.makedirs(os.path.join(R, ".playwright-mcp", d), exist_ok=True)
open(out, "w", encoding="utf-8", newline="\n").write(js); print(out)
