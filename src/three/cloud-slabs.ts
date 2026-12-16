// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Stylized clouds: each cloud of the field as two or three flat low-poly plates stacked off-center, the look of a toy
// town's sky, flat-shaded by the layer's lights. Shaped by the cloud's seed (the same sky every time); the pool
// follows the field.
import * as THREE from 'three';
import type { Cloud } from '../clouds.js';

/** The pool of cloud plates made by `cloudSlabs`. */
export interface CloudSlabs {
  /** The group of all the plates, to add to a scene. */
  group: THREE.Group;
  /**
   * Shows one stack of plates per cloud of `list` (built once per seed, freed when its cloud leaves the list), in
   * `color`, at `opacity` x 1.8 (at most 1).
   */
  sync: (list: Cloud[], opacity: number, color: string) => void;
  /** Frees the plates' geometries and their material. */
  dispose: () => void;
}

/** A fixed 0..1 number from a seed and an index (no Math.random). */
const rnd = (seed: number, i: number) => { const x = Math.sin(seed * 9301.13 + i * 49.297) * 233280.7; return x - Math.floor(x); };

/** One cloud: 2-3 plates, 7-sided, flat, in the x-y plane, z up, stacked around the origin; every vertex within 1.5 of the z axis. */
export function slabGeometry(seed: number): THREE.BufferGeometry[] {
  const n = 2 + Math.floor(rnd(seed, 0) * 2);
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const r = 0.55 + 0.4 * rnd(seed, i + 1) - i * 0.12;
    const g = new THREE.CylinderGeometry(r, r * 1.08, 0.12, 7, 1);
    g.rotateX(Math.PI / 2); // the cylinder's axis along z
    const pos = g.attributes.position as THREE.BufferAttribute;
    // A little irregular: each rim vertex pulled in or out by its angle (the same angle on top and bottom).
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), a = Math.atan2(y, x);
      if (Math.hypot(x, y) < 1e-6) continue;
      const s = 0.85 + 0.3 * rnd(seed, 10 + Math.round(((a + Math.PI) / (2 * Math.PI)) * 7));
      pos.setXY(k, x * s, y * s);
    }
    g.translate((rnd(seed, i + 20) - 0.5) * 0.5, (rnd(seed, i + 30) - 0.5) * 0.35, i * 0.11);
    g.computeVertexNormals();
    out.push(g);
  }
  return out;
}

/** A pool of low-poly cloud plates that follows the cloud field (the `slabs` style of `CloudLayer`). */
export function cloudSlabs(): CloudSlabs {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, transparent: true, opacity: 0.95 });
  const pool = new Map<number, THREE.Group>();
  const free = (g: THREE.Object3D) => g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  return {
    group,
    sync(list, opacity, color) {
      mat.color.set(color);
      mat.opacity = Math.min(1, opacity * 1.8);
      const seen = new Set<number>();
      for (const c of list) {
        seen.add(c.seed);
        let g = pool.get(c.seed);
        if (!g) {
          g = new THREE.Group();
          for (const geo of slabGeometry(c.seed)) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); }
          pool.set(c.seed, g);
          group.add(g);
        }
        const s = c.size * 0.5;
        g.position.set(c.x, c.y, c.alt); g.rotation.set(0, 0, c.rotation); g.scale.set(s, s, s * 1.6);
        g.updateMatrixWorld();
      }
      for (const [seed, g] of pool) if (!seen.has(seed)) { group.remove(g); free(g); pool.delete(seed); }
    },
    dispose: () => { free(group); mat.dispose(); pool.clear(); },
  };
}
