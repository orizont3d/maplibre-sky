// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The cloud sprites as Three geometry: flat soft quads at cloud height (seen from above and obliquely, as a map is)
// and their shadow quads on the ground, from one procedural texture (no asset to license): a dozen soft blobs in a
// circle, drawn once on a canvas in white, the shape in the alpha.
import * as THREE from 'three';
import { hash, type Cloud } from '../clouds.js';

/** The soft cloud texture, drawn on a canvas (a browser, or anything with `document`). */
export function cloudTexture(size = 256, seed = 11): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) throw new Error('maplibre-sky: no 2D canvas for the cloud texture');
  for (let k = 0; k < 14; k++) {
    const a = hash(seed, k, 1) * Math.PI * 2, r = hash(seed, k, 2) * size * 0.26;
    const x = size / 2 + Math.cos(a) * r, y = size / 2 + Math.sin(a) * r * 0.7;
    const rad = size * (0.1 + 0.14 * hash(seed, k, 3));
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)'); grad.addColorStop(0.6, 'rgba(255,255,255,0.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The cloud and shadow quads made by `cloudQuads`. */
export interface CloudQuads {
  /** The group of all the quads, to add to a scene. */
  group: THREE.Group;
  /** Places the clouds (local meters, z up) and their shadows on the ground at `ground` meters. */
  set: (clouds: Cloud[], shadow: [number, number] | null, ground: number | null, shadowStrength: number, drawClouds?: boolean) => void;
  /** Sets the clouds' color (the shadows stay black). */
  setColor: (c: string) => void;
  /** Frees the geometry and the materials; the texture stays the caller's. */
  dispose: () => void;
}

/** Up to `max` cloud quads and as many shadow quads. */
export function cloudQuads(texture: THREE.Texture, color: string, max = 80): CloudQuads {
  const group = new THREE.Group();
  const geom = new THREE.PlaneGeometry(1, 1);
  const cloudMat = new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(color), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const shadowMat = new THREE.MeshBasicMaterial({ map: texture, color: 0x000000, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const clouds: THREE.Mesh[] = [], shadows: THREE.Mesh[] = [];
  for (let i = 0; i < max; i++) {
    const m = new THREE.Mesh(geom, cloudMat.clone()); m.frustumCulled = false; m.visible = false; m.renderOrder = 20; group.add(m); clouds.push(m);
    const s = new THREE.Mesh(geom, shadowMat.clone()); s.frustumCulled = false; s.visible = false; s.renderOrder = 5; group.add(s); shadows.push(s);
  }
  return {
    group,
    set(list, shadow, ground, shadowStrength, drawClouds = true) {
      for (let i = 0; i < max; i++) {
        const c = list[i], m = clouds[i], s = shadows[i];
        if (!c) { m.visible = s.visible = false; continue; }
        m.visible = drawClouds;
        (m.material as THREE.MeshBasicMaterial).opacity = c.opacity;
        m.scale.set(c.size, c.size * 0.7, 1);
        m.position.set(c.x, c.y, c.alt);
        m.rotation.set(0, 0, c.rotation);
        s.visible = !!shadow && ground !== null && shadowStrength > 0;
        if (s.visible && shadow && ground !== null) {
          (s.material as THREE.MeshBasicMaterial).opacity = c.opacity * shadowStrength;
          s.scale.copy(m.scale);
          s.position.set(c.x + shadow[0], c.y + shadow[1], ground + 1.5);
          s.rotation.set(0, 0, c.rotation);
        }
      }
    },
    setColor: (c) => { for (const m of clouds) (m.material as THREE.MeshBasicMaterial).color.set(c); },
    dispose: () => { geom.dispose(); cloudMat.dispose(); shadowMat.dispose(); for (const m of [...clouds, ...shadows]) (m.material as THREE.Material).dispose(); },
  };
}
