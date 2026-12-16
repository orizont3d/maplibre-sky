// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// What the Three layers share: the clock, the reduced-motion choice, and the camera's eye in a layer's meters.
import * as THREE from 'three';
import { performanceClock, systemReducedMotion, type Clock } from '@orizont3d/maplibre-three-models';

/** The options every animated layer of this package takes: its clock and the reduced-motion choice. */
export interface AnimatedLayerOptions {
  /** `{ now(): number }` in seconds. Default the browser's clock; `ManualClock` (from @orizont3d/maplibre-three-models)
   *  for a video export, so every frame is a pure function of t. */
  clock?: Clock;
  /** `true` stands the layer still (or hides it, by the layer's own rule); `'auto'` follows `prefers-reduced-motion`.
   *  Default 'auto'. */
  reducedMotion?: boolean | 'auto';
}

export const clockOf = (o: AnimatedLayerOptions): Clock => o.clock ?? performanceClock;
export const stillOf = (o: AnimatedLayerOptions): boolean => (o.reducedMotion === undefined || o.reducedMotion === 'auto' ? systemReducedMotion() : o.reducedMotion);

const EYE = new THREE.Vector4();
/** The camera's eye in a layer's local units from MapLibre's main matrix and the layer's origin; null if degenerate. */
export function eyeOf(main: ArrayLike<number>, origin: THREE.Matrix4, scratch = new THREE.Matrix4()): THREE.Vector3 | null {
  scratch.fromArray(Array.from(main)).multiply(origin).invert();
  EYE.set(0, 0, 1, 0).applyMatrix4(scratch);
  if (Math.abs(EYE.w) < 1e-12) return null;
  return new THREE.Vector3(EYE.x / EYE.w, EYE.y / EYE.w, EYE.z / EYE.w);
}

/** The unit direction to the Sun (x east, y north, z up) for an azimuth and an altitude in degrees. */
export function sunDirection(azimuth: number, altitude: number, out = new THREE.Vector3()): THREE.Vector3 {
  const az = (azimuth * Math.PI) / 180, al = (altitude * Math.PI) / 180;
  return out.set(Math.sin(az) * Math.cos(al), Math.cos(az) * Math.cos(al), Math.sin(al)).normalize();
}
