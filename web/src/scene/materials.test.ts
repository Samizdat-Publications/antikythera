import { expect, it } from "vitest";
import * as THREE from "three";
import { dressMaterials } from "./materials";

const named = (name: string, map = false) => { const m = new THREE.MeshStandardMaterial(); m.name = name; if (map) m.map = new THREE.Texture(); return m; };

it("lays the back plate's inscriptions on it as ink, with no body of their own", () => {
  const root = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(100, 100, 2), named("PlateBronze", true));
  const text = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), named("Inscriptions", true));
  text.position.z = 1.2;
  plate.add(text); root.add(plate);
  for (const theme of ["vitrine", "manuscript"] as const) {
    dressMaterials(root, theme);
    const m = text.material as THREE.MeshStandardMaterial;
    expect(m.transparent).toBe(true);                 // the plate shows between the letters
    expect(m.depthWrite).toBe(false);
    expect(m.polygonOffsetFactor).toBeLessThan(0);
  }
  text.castShadow = true;                              // as a fade does when it ends
  expect(text.castShadow).toBe(false);
  expect(plate.castShadow).toBe(true);
  root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 50), new THREE.Vector3(0, 0, -1));
  expect(ray.intersectObject(root, true).map((h) => h.object)).toEqual([plate, plate]);
});
