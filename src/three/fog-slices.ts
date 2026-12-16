// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The fog slices as Three geometry: horizontal translucent planes, premultiplied, depth-tested but not written,
// fading out toward their edge so the stack has no visible rim. Up is z (x east, y north), in meters.
import * as THREE from 'three';
import { fogSlices, groundTint, type HeightFogOptions } from '../height-fog.js';

const VERT = /* glsl */ `varying vec2 vLocal; varying vec3 vWorld; void main() { vLocal = position.xy; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// With uAerial the slice's opacity follows the view's path through its layer (aerialAlpha in the core), with uSunGlow
// it is lit from behind by the Sun (sunGlow), with uClear the meters around the camera stay clear.
const FRAG = /* glsl */ `uniform vec3 uColor; uniform float uAlpha; uniform float uRadius; uniform float uAerial; uniform vec3 uCam; uniform vec3 uSunDir;
uniform float uSunGlow; uniform vec3 uSunGlowColor; uniform float uSunGlowPower; uniform float uClear; varying vec2 vLocal; varying vec3 vWorld;
void main() {
  float a = uAlpha;
  vec3 v = vWorld - uCam; float d = max(length(v), 1e-3); vec3 vd = v / d;
  if (uAerial > 0.5) a = min(0.95, 1.0 - pow(1.0 - min(0.95, uAlpha), 1.0 / clamp(abs(vd.z), 0.03, 1.0)));
  a *= smoothstep(uRadius, uRadius * 0.6, length(vLocal));
  if (uClear > 0.0) a *= smoothstep(uClear * 0.4, uClear, d);
  if (a < 0.002) discard;
  vec3 col = uColor;
  if (uSunGlow > 0.0) { float c = max(dot(vd, uSunDir), 0.0); col += uSunGlowColor * uSunGlow * (0.65 * pow(c, uSunGlowPower) + 0.35 * pow(c, max(1.0, uSunGlowPower * 0.25))); }
  gl_FragColor = vec4(col * a, a); }`;

/** The fog slices made by `fogStack`. */
export interface FogStack {
  /** The group of all the slices, to add to a scene. */
  group: THREE.Group;
  /** The fog's color (the ground tone, if any, stays). */
  setColor: (c: string) => void;
  /** New slice opacities for another density (the same slices, no rebuild). */
  setDensity: (density: number) => void;
  /** The camera (meters) and the unit direction to the Sun, every frame. */
  setView: (cam: THREE.Vector3, sunDir: THREE.Vector3) => void;
  /** Frees the slices' geometry and materials. */
  dispose: () => void;
}

type Look = Required<HeightFogOptions>;

/** Slices in a square `radius` meters from the origin to each side (faded out to nothing at `radius` from it), standing on `floor` (meters). */
export function fogStack(f: Look, radius: number, floor: number): FogStack {
  const group = new THREE.Group();
  const geom = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mats: THREE.ShaderMaterial[] = [];
  const slices = fogSlices(f);
  const cam = new THREE.Vector3(0, 0, 1e6), sun = new THREE.Vector3(0, 0, 1);
  const tintOf = (color: string, h: number) => { const c = new THREE.Color(color), w = groundTint(f, h); return w > 0 ? c.lerp(new THREE.Color(f.groundColor), w) : c; };
  for (const s of slices) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uColor: { value: tintOf(f.color, s.height) }, uAlpha: { value: s.alpha }, uRadius: { value: radius }, uAerial: { value: f.aerial ? 1 : 0 },
        uCam: { value: cam }, uSunDir: { value: sun }, uSunGlow: { value: f.sunGlow }, uSunGlowColor: { value: new THREE.Color(f.sunGlowColor) },
        uSunGlowPower: { value: f.sunGlowPower }, uClear: { value: f.clearNear },
      },
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    mats.push(mat);
    const m = new THREE.Mesh(geom, mat);
    m.frustumCulled = false;
    m.renderOrder = 10;
    m.position.z = floor + s.height;
    group.add(m);
  }
  return {
    group,
    setColor: (c) => { mats.forEach((m, i) => (m.uniforms.uColor.value as THREE.Color).copy(tintOf(c, slices[i].height))); },
    setDensity: (density) => { fogSlices({ ...f, density }).forEach((s, i) => { mats[i].uniforms.uAlpha.value = s.alpha; }); },
    setView: (c, d) => { cam.copy(c); sun.copy(d); },
    dispose: () => { geom.dispose(); for (const m of mats) m.dispose(); },
  };
}
