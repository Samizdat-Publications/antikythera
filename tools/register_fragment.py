"""Put the CT surface of Fragment A where the fragment belongs in the model, by its own main wheel.

    python tools/register_fragment.py        # assets/raw/antikythera_mechanism_main_fragment_ct.zip -> build/fragment/registered.npz
    blender -b --factory-startup --python blender/fragment.py                                         -> dist/fragment_a.glb

The surface is by Ashkan Pakzad (CC BY 4.0). Two things about the file had to be put right before it could be laid over anything:
it is a mirror image of the fragment (compare the photographs and CT slices in Freeth et al. 2021, Figs S12 and S16a: Spoke A, with
the milled recess and the countersink, points up and to the right, and Spokes B, C and D follow clockwise), and a loose rod 60 mm
long lies beside the fragment in it.

What is measured on the surface, in mm of the file at 186.158 mm a unit, seen from the front:
  the axis of b1 at the arbor in the hub, the plane of its rim, the outer edge of its rim, axis c at the arbor below Spoke C, and
  axis e as the centre of the inner edge of the ring e4.
The scale and the turn come from b1's radius and from axes c and e; the depth from the front of b1's rim. The outcome is printed."""
import json, math, os, sys, zipfile
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "python"))
from mech import layout, ratios

UNIT = 186.1584033                          # mm a unit of the file, before the scale found here
B, C = np.array([85.45, 107.30]), np.array([81.18, 82.73])      # axes b and c on the surface seen from the front
E = np.array([100.52, 97.83])                                    # axis e, a circle fitted to 150 points of the inner edge of e4 (0.2 mm)
RIM_R = 64.1                                                     # outer edge of b1's rim
RIM_Z, RIM_TILT = 22.49, (-1.02, -0.57)                          # front of the rim at the axis; its slope along x and y, degrees
SPOKE_A = 57.0                                                   # from the axis to the recess and the countersink on Spoke A

def main():
    import trimesh
    from scipy import ndimage
    work = os.path.join(R, "build", "fragment"); os.makedirs(work, exist_ok=True)
    if not os.path.exists(os.path.join(work, "scene.gltf")):
        zipfile.ZipFile(os.path.join(R, "assets/raw/antikythera_mechanism_main_fragment_ct.zip")).extractall(work)
    s = trimesh.load(os.path.join(work, "scene.gltf"), process=False); g = s.to_geometry() if hasattr(s, "to_geometry") else s.dump(concatenate=True)
    V, F = np.asarray(g.vertices) * UNIT, np.asarray(g.faces); V = V - V.min(0)
    q = np.floor(V).astype(int); G = np.zeros(q.max(0) + 3, bool); G[tuple((q + 1).T)] = 1                # pieces on a 1 mm grid
    lab, n = ndimage.label(G, structure=np.ones((3, 3, 3))); L = lab[tuple((q + 1).T)]; F = F[(L[F] == np.bincount(L).argmax()).all(1)]
    P = np.c_[-V[:, 2], V[:, 1], -V[:, 0]]; P -= P[np.unique(F)].min(0)                                   # front view, the mirror undone
    F = F[:, ::-1]                                                                                         # so the faces still look outward

    spec = ratios.load(os.path.join(R, "data", "gears.json")); ax = layout.solve_layout(spec); st = spec["structure"]
    b1 = next(x for x in spec["gears"] if x["id"] == "b1"); tip = b1["module"] * (b1["teeth"] / 2 + 0.5)
    turn = lambda v: math.degrees(math.atan2(v[1], v[0]))
    marks = [("c", C - B), ("e", E - B)]
    scales = [tip / RIM_R] + [math.hypot(ax[k].x, ax[k].y) / np.hypot(*v) for k, v in marks]
    turns = [(turn((ax[k].x, ax[k].y)) - turn(v) + 180) % 360 - 180 for k, v in marks]
    scale, phi = float(np.mean(scales)), float(np.average(turns, weights=[1, 1]))
    print("scale from b1, c, e", np.round(scales, 3), "->", round(scale, 3)); print("turn from c, e", np.round(turns, 1), "->", round(phi, 1))

    a, b = (math.tan(math.radians(t)) for t in RIM_TILT); nz = np.array([-a, -b, 1.0]); nz /= np.linalg.norm(nz)
    x = np.array([1.0, 0, 0]); x -= nz * (x @ nz); x /= np.linalg.norm(x); y = np.cross(nz, x)
    c, s_ = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    M = scale * np.array([[c, -s_, 0], [s_, c, 0], [0, 0, 1]]) @ np.array([x, y, nz])
    face = b1["z"] + b1["thick"] / 2
    W = (P - np.array([*B, RIM_Z])) @ M.T + np.array([0, 0, face])
    spoke = SPOKE_A + phi; years = ((60.0 - spoke) % 360) / 360
    print(f"b1 was found with Spoke A at {spoke:.1f} degrees: {years:.4f} years on from the start"); print("bounds", W[np.unique(F)].min(0).round(1), W[np.unique(F)].max(0).round(1), len(F), "triangles")
    for k, v in marks:
        w = (np.array([*(v + B), RIM_Z]) - np.array([*B, RIM_Z])) @ M.T; print(f"axis {k}: surface {w[0]:.1f} {w[1]:.1f}, model {ax[k].x:.1f} {ax[k].y:.1f}")
    used, F2 = np.unique(F, return_inverse=True)                                                          # without the rod's points
    np.savez(os.path.join(work, "registered.npz"), V=W[used].astype("f4"), F=F2.reshape(-1, 3).astype("i4"), years=years)

if __name__ == "__main__":
    main()
