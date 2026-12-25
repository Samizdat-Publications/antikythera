"""The CT surface of Fragment A (Ashkan Pakzad, CC BY 4.0, Sketchfab d7f48c8999c5406db1a9edba8a350a47) for the web:
welded, thinned, and written in the model's own coordinates, so a viewer adds it to the scene as it is.

    python tools/register_fragment.py                                          (turns, scales and places it: see there)
    blender -b --factory-startup --python blender/fragment.py                  -> dist/fragment_a.glb (mm, Z to the front)
    cd web && npx gltf-transform meshopt ../dist/fragment_a.glb public/models/fragment_a.glb --level medium

The file has 37 meshes that share no vertices, so the surface is welded before it is thinned: thinned as it comes, it falls into
slivers. No texture: the one in the file is a plain brown, and both sites paint the scan themselves.
"""
import os
import numpy as np
import bpy

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = int(os.environ.get("AM_TRIS", "200000"))
d = np.load(os.path.join(REPO, "build", "fragment", "registered.npz"))
V, F = d["V"], d["F"]
key = np.round(V, 3)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
V, F = V[first], inv.reshape(-1)[F]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
me = bpy.data.meshes.new("fragment_a")
me.vertices.add(len(V)); me.vertices.foreach_set("co", V.astype("f4").ravel())
me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype("i4").ravel())
me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype="i4"))
me.update(calc_edges=True); me.validate()
o = bpy.data.objects.new("fragment_a", me); bpy.context.scene.collection.objects.link(o); o["am_role"] = "fragment"
bpy.context.view_layer.objects.active = o; o.select_set(True)
m = o.modifiers.new("thin", "DECIMATE"); m.ratio = min(1.0, TARGET / len(F)); bpy.ops.object.modifier_apply(modifier=m.name)
me = o.data; me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
mat = bpy.data.materials.new("Fragment"); mat.use_nodes = True
b = mat.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.21, 0.09, 0.05, 1.0); b.inputs["Metallic"].default_value = 0.15; b.inputs["Roughness"].default_value = 0.9
me.materials.append(mat)
out = os.path.join(REPO, "dist", "fragment_a.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=False, export_apply=True, export_extras=True,
                          export_animations=False, export_texcoords=False, export_normals=True, export_materials="EXPORT")
e = np.zeros(len(me.edges) * 2, "i4"); me.edges.foreach_get("vertices", e); c = np.zeros(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", c)
c = c.reshape(-1, 3); e = e.reshape(-1, 2); L = np.linalg.norm(c[e[:, 0]] - c[e[:, 1]], axis=1)
print("FRAGMENT", len(F), "->", len(me.polygons), "triangles,", len(me.vertices), "vertices; longest edge", round(float(L.max()), 1), "mm;",
      "size", (c.max(0) - c.min(0)).round(1), os.path.getsize(out) // 1024, "KB")
