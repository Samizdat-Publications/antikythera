"""Do any two solid parts of the machine run into each other? Run on the finished .blend:

    blender -b build/antikythera.blend --python-exit-code 1 --python blender/check_fit.py -- [years ...]

Turns the machine to each date and looks for crossing surfaces between every pair of parts whose boxes meet. Left out:
wheels that mesh (their teeth are drawn touching), and a part against the wheel or arbor it is made in one with (parent and
child, and children of one parent), because those are joined on purpose.
"""
import json
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REPO = globals().get("REPO", r"C:\Users\stewa\Documents\Claude\Blender Tests\antikythera")
SPEC = json.load(open(os.path.join(REPO, "data", "gears.json"), encoding="utf-8"))
YEARS = [float(a) for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else [0.0, 0.31, 0.77, 1.9, 7.43,
    0.0417, 0.0585, 0.1175, 0.3686, 0.4278, 0.4667, 0.6547, 0.6669, 0.6769, 0.9278]      # when a pillar, or Mars's wheel, passes the crank's crown or a rim bracket
meshed = {frozenset(p) for p in SPEC["meshes"]}
same = {frozenset((c["a"], c["b"])) for c in SPEC["couplings"] if c["type"] == "same_arbor"}
arbor = {g["id"]: g["arbor"] for g in SPEC["gears"]}
SKIP = ("zodiac_ring", "calendar_ring", "calendar_pin", "fragment_a", "back_inscriptions")
# joined on purpose, though neither is the other's child
JOINED = [("sub_plate", "fix56"), ("sub_plate", "front_plate"), ("fixed_tube", "main_plate"), ("fixed_tube", "nod49"), ("fixed_tube", "fix51"),
          ("b1_disc", "b2"), ("bracket_foot", "bracket_venus"), ("spacer_", "main_plate"), ("rim_bracket_", "main_plate"), ("circular_plate", "tube_b1"), ("strap", "d_plate"), ("mean_sun_bar", "tube_b0"), ("pipe_b", "b2"), ("thumb_catch", "front_plate"), ("catch_bolt", "front_plate"), ("calendar_clip", "front_plate"),
          ("circular_plate", "pillar_long"), ("strap", "pillar_short"), ("case_crank_collar", "case_right"), ("parapegma", "front_plate"),
          ("back_upper_dial", "back_plate"), ("back_lower_dial", "back_plate"), ("back_upper_dial", "back_lower_dial"), ("case_", "case_"),
          ("mean_sun_bar", "mean_sun_block"), ("back_upper_dial", "pin_metonic"), ("back_lower_dial", "pin_saros")]   # each pin runs in its spiral


def host(o):
    """the wheel, or plate, that a part is made in one with"""
    while o and "am_id" not in o:
        if o.parent is None or o.get("am_role") in ("plate_b1", "frame_b1") or o.name.startswith(("mean_sun", "bracket", "b1_disc", "arbor_me1", "pipe_b")):
            return o.name
        o = o.parent
    return o.name if o else ""


def joined(a, b, ha, hb):
    if ha == hb or a.parent == b or b.parent == a:
        return True
    if frozenset((ha, hb)) in same or (ha in arbor and hb in arbor and arbor[ha] == arbor[hb] and frozenset((ha, hb)) in same):
        return True
    for x, y in JOINED:
        if (a.name.startswith(x) and b.name.startswith(y)) or (a.name.startswith(y) and b.name.startswith(x)):
            return True
    return False


def group_of(h):
    """wheels fixed on one arbor move as one part"""
    seen, todo = {h}, [h]
    while todo:
        x = todo.pop()
        for p in same:
            if x in p:
                for y in p - {x}:
                    if y not in seen:
                        seen.add(y); todo.append(y)
    return min(seen)


sc = bpy.context.scene
parts = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith(SKIP)]
hosts = {o.name: host(o) for o in parts}
groups = {n: group_of(h) for n, h in hosts.items()}
master = bpy.data.objects["MASTER"]
found = {}
for y in YEARS:
    master["years"] = y
    master.update_tag()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    box, tree = {}, {}
    for o in parts:
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        box[o.name] = [(min(p[i] for p in pts), max(p[i] for p in pts)) for i in range(3)]

    def bvh(o):
        if o.name not in tree:
            m = o.matrix_world
            tree[o.name] = BVHTree.FromPolygons([m @ v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons], epsilon=0.0)
        return tree[o.name]

    order = sorted(parts, key=lambda o: box[o.name][2][0])
    for i, a in enumerate(order):
        za = box[a.name][2][1]
        for b in order[i + 1:]:
            if box[b.name][2][0] >= za:
                break
            if any(box[a.name][k][0] >= box[b.name][k][1] or box[b.name][k][0] >= box[a.name][k][1] for k in (0, 1)):
                continue
            ga, gb = groups[a.name], groups[b.name]
            if ga == gb or joined(a, b, hosts[a.name], hosts[b.name]) or frozenset((hosts[a.name], hosts[b.name])) in meshed and "am_id" in a and "am_id" in b:
                continue
            hit = bvh(a).overlap(bvh(b))
            if hit:
                key = " x ".join(sorted((a.name, b.name)))
                e = found.setdefault(key, {"faces": 0, "at": []})
                e["faces"] = max(e["faces"], len(hit)); e["at"].append(y)
# Rings and hands turn past one another at angles that the viewer sets, not this file. So each display part is also taken as the
# solid it sweeps when it turns right round, and no two of those may meet
def display(o):
    while o and "am_pointer" not in o:
        o = o.parent
    return o


sweep = {}
for o in parts:
    d = display(o)
    ax = d and d.matrix_world.translation
    if not d or abs(ax.x) > 0.5 or abs(ax.y) > 0.5:
        continue
    s = sweep.setdefault((d["am_pointer"], o.name), {})
    co = [o.matrix_world @ v.co for v in o.data.vertices]
    for t in (e.vertices for e in o.data.edges):
        a, b = co[t[0]], co[t[1]]
        n = max(1, int((a - b).length / 0.2))
        for i in range(n + 1):
            p = a.lerp(b, i / n)
            k = int(p.xy.length / 0.25)
            lo, hi = s.get(k, (1e9, -1e9))
            s[k] = (min(lo, p.z), max(hi, p.z))
names = sorted(sweep)
for i, a in enumerate(names):
    for b in names[i + 1:]:
        if a[0] == b[0]:
            continue
        over = [(k, min(sweep[a][k][1], sweep[b][k][1]) - max(sweep[a][k][0], sweep[b][k][0])) for k in sweep[a].keys() & sweep[b].keys()]
        bad = [q for q in over if q[1] > 0.01]
        if bad:
            found[f"{a[1]} x {b[1]} as they turn"] = {"faces": len(bad), "at": [f"from {min(bad)[0] * 0.25:.1f} to {max(bad)[0] * 0.25:.1f} mm out, {max(q[1] for q in bad):.2f} mm deep"]}
# The square plate comes out by the front: its four catches slid back, it is lifted past the case and its two neighbours
# (Freeth and Jones 2012, on how the machine is taken apart). The shaft of each catch runs clear of its slot all the way
O = bpy.data.objects
solid = lambda n, by=(0.0, 0.0, 0.0): BVHTree.FromPolygons([O[n].matrix_world @ v.co + Vector(by) for v in O[n].data.vertices], [p.vertices[:] for p in O[n].data.polygons])
bolts = {f"catch_bolt_{k}": -4.0 if O[f"thumb_catch_{k}"].matrix_world.translation.y > 0 else 4.0 for k in range(4)}
for n, back in bolts.items():
    for u in (0.0, 0.25, 0.5, 0.75, 1.0):
        if solid(n, (0, back * u, 0)).overlap(solid("front_plate")):
            found[f"{n} x its slot"] = {"faces": 1, "at": [f"{abs(back * u):.0f} mm back"]}
for up in (0.0, 0.7, 1.5, 4.0, 8.0, 12.0, 20.0):
    for n in ("front_plate", *bolts):
        for other in ("parapegma_upper", "parapegma_lower", "case_left", "case_right", "case_top", "case_bottom"):
            if solid(n, (0, bolts.get(n, 0.0), up)).overlap(solid(other)):
                found[f"{n} x {other} as the plate is lifted out"] = {"faces": 1, "at": [f"{up} mm up"]}
print(f"CHECK_FIT {len(parts)} parts, dates {YEARS}: {len(found)} pairs touch")
for k, v in sorted(found.items(), key=lambda kv: -kv[1]["faces"]):
    print("  TOUCH", k, v["faces"], v["at"])
json.dump(found, open(os.path.join(REPO, "build", "fit.json"), "w"), indent=1)
