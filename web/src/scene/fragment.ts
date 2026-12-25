/**
 * Fragment A, as both sites show it. `models/fragment_a.glb` is the CT surface by Ashkan Pakzad (CC BY 4.0) in the model's own
 * coordinates: tools/register_fragment.py turns the file the right way round (it is a mirror image), drops a loose rod that lies
 * beside the fragment in it, and places it by the main wheel's rim, arbor and two of the axes behind it.
 */
import * as THREE from "three";

/** Years from the start at which our main wheel stands as it was found, Spoke A at 53.9 degrees (register_fragment.py prints it). */
export const FOUND_YEARS = 0.0169;
const clamp = (x: number): number => Math.max(0, Math.min(1, x));

/** An X-ray scan has no colour. This gives it that of bronze after two thousand years in the sea: green, with earth and pale lime. */
export function corrode(g: THREE.BufferGeometry): void {
  const p = g.attributes.position, n = g.attributes.normal, out = new Float32Array(p.count * 3);
  g.computeBoundingSphere();
  const k = 11 / (g.boundingSphere?.radius || 1);
  const [green, deep, earth, lime] = [0x6f9c88, 0x2f5a50, 0x6b4c33, 0xb7c6ae].map((c) => new THREE.Color(c)), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * k, y = p.getY(i) * k, z = p.getZ(i) * k, w = Math.sin(x * 0.9 + Math.sin(z * 1.3)) + Math.sin(y * 1.1 + Math.sin(x * 0.7) * 1.4) + Math.sin(z * 0.8 + y * 0.5);
    const fine = Math.sin(x * 7.1 + y * 3.3) * Math.sin(y * 8.3 - z * 5.7) * Math.sin(z * 6.9 + x * 2.9);
    c.copy(green).lerp(deep, clamp(0.35 - w * 0.22 + fine * 0.5)).lerp(earth, clamp((w - 0.9) * 0.6 + fine * 0.4) * 0.85).lerp(lime, clamp((fine - 0.25) * 1.6 + (n ? Math.abs(n.getZ(i)) - 0.85 : 0)) * 0.7);
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
}
