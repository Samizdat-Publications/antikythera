/**
 * The machine for this page: the exhibit's own GLB with lighter textures. Geometry, names and the
 * am_* rules that drive it are untouched, so a correction to the exhibit's model reaches this page by
 * running this again:  node apart/make-model.mjs   (from web/)
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { statSync } from "node:fs";

const SRC = "public/models/antikythera.glb", OUT = "apart/assets/machine.glb";
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(SRC);

const DIAL = /^(Front|Parapegma|Back_)/;
const size = new Map();                                             // texture -> longest side
for (const m of doc.getRoot().listMaterials()) {
  const dial = DIAL.test(m.getName());
  if (dial) { m.setMetallicRoughnessTexture(null); m.setMetallicFactor(0.72); m.setRoughnessFactor(0.6); }
  const set = (t, n) => { if (t) size.set(t, Math.max(size.get(t) ?? 0, n)); };
  set(m.getBaseColorTexture(), dial || /^Inscriptions/.test(m.getName()) ? 2048 : 1024);
  set(m.getNormalTexture(), 1024);
  set(m.getMetallicRoughnessTexture(), 512);
}
await doc.transform(prune({ keepExtras: true, keepLeaves: true, keepAttributes: true }));
for (const [t, n] of size) {
  const img = t.getImage(); if (!img) continue;
  const out = await sharp(Buffer.from(img)).resize(n, n, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  t.setImage(new Uint8Array(out)).setMimeType("image/webp");
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(OUT, doc);
const mb = (p) => (statSync(p).size / 1048576).toFixed(1) + " MB";
console.log(`${SRC} ${mb(SRC)} -> ${OUT} ${mb(OUT)}`);
