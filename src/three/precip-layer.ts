// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Rain and snow over the map: a Three.js custom layer drawn in screen space on top of the map, in MapLibre's context.
// One quad per drop, placed by the vertex shader from a fixed seed and the clock (`dropAt` in the core is the same
// formula): rain as thin streaks along its fall, snow as soft flakes; near drops bigger and faster. Nothing flashes:
// the drops move, their brightness never pulses. With reduced motion they stand still (or are hidden).
import * as THREE from 'three';
import type { CustomLayerInterface, Map as MLMap } from 'maplibre-gl';
import { mapRenderer, releaseMapRenderer } from '@orizont3d/maplibre-three-models';
import { dropCount, PRECIP_DEFAULTS, seedOf, type PrecipOptions } from '../precip.js';
import { clockOf, stillOf, type AnimatedLayerOptions } from './common.js';

const VERT = /* glsl */ `
attribute vec3 aSeed;
attribute vec2 aCorner;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uSpeed;
uniform float uWind;
uniform float uSize;
uniform float uSnow;
varying vec2 vCorner;
varying float vDepth;
void main() {
  float z = aSeed.z;
  float v = uSpeed * mix(1.0, 0.2, uSnow) * (0.4 + 0.6 * z);
  float fall = aSeed.y + uTime * v;
  float sway = uSnow * 0.012 * sin(uTime * 1.3 + aSeed.x * 40.0);
  vec2 at = vec2(fract(aSeed.x + fall * uWind + sway), fract(fall));
  vec2 ndc = vec2(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0);
  // A unit of fall moves the drop wind x the frame's width across and the whole height down (y up in clip space).
  vec2 dir = normalize(vec2(uWind * uResolution.x, -uResolution.y));
  float len = uSize * uPixelRatio * (0.35 + 0.65 * z);
  vec2 along = uSnow > 0.5 ? vec2(0.0, 1.0) : dir;
  vec2 across = vec2(-along.y, along.x);
  vec2 px = uSnow > 0.5 ? aCorner * len * 0.5 : along * aCorner.y * len * 0.5 + across * aCorner.x * max(1.0, 1.2 * z) * uPixelRatio;
  gl_Position = vec4(ndc + px * 2.0 / uResolution, 0.0, 1.0);
  vCorner = aCorner;
  vDepth = z;
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uSnow;
varying vec2 vCorner;
varying float vDepth;
void main() {
  float a;
  if (uSnow > 0.5) a = smoothstep(1.0, 0.35, length(vCorner));
  else a = (1.0 - abs(vCorner.x)) * smoothstep(-1.0, 0.6, vCorner.y);
  a *= uOpacity * (0.35 + 0.65 * vDepth);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;

/** Options of `PrecipLayer`: the look of the rain or snow, the clock, reduced motion and the layer's id. */
export interface PrecipLayerOptions extends PrecipOptions, AnimatedLayerOptions {
  /** The layer id. Default 'sky-precip'. */
  id?: string;
  /** With reduced motion: 'still' draws the drops where they stand at t = 0, 'hide' draws none. Default 'still'. */
  whenReduced?: 'still' | 'hide';
}

/** Rain or snow over the map: a MapLibre custom layer that draws the drops in screen space with Three.js. */
export class PrecipLayer implements CustomLayerInterface {
  /** The MapLibre `CustomLayerInterface` member: the layer's id, `options.id` or 'sky-precip'. */
  readonly id: string;
  /** The MapLibre `CustomLayerInterface` member: always `'custom'`. */
  readonly type = 'custom' as const;
  /** The MapLibre `CustomLayerInterface` member: `'2d'`, the drops are drawn over the map without a depth test. */
  readonly renderingMode = '2d' as const;
  private map?: MLMap;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private mesh?: THREE.Mesh;
  private count = 0;
  private options: PrecipLayerOptions;
  private uniforms = {
    uResolution: { value: new THREE.Vector2(1920, 1080) }, uPixelRatio: { value: 1 }, uTime: { value: 0 }, uSpeed: { value: 1 }, uWind: { value: 0 },
    uSize: { value: 18 }, uSnow: { value: 0 }, uColor: { value: new THREE.Color('#ffffff') }, uOpacity: { value: 0.5 },
  };
  private material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });

  constructor(options: PrecipLayerOptions) {
    this.id = options.id ?? 'sky-precip';
    this.options = options;
    this.apply();
  }

  /** New options (merged into the current ones); the drops keep their seeds, so the same t gives the same frame. */
  setOptions(options: Partial<PrecipLayerOptions>) {
    this.options = { ...this.options, ...options };
    this.apply();
    this.map?.triggerRepaint();
  }

  /** The current options. */
  getOptions(): Readonly<PrecipLayerOptions> { return this.options; }

  /** Whether the drops stand still (reduced motion). */
  get still(): boolean { return stillOf(this.options); }

  private apply() {
    const o = this.options, u = this.uniforms;
    u.uSpeed.value = o.speed ?? PRECIP_DEFAULTS.speed;
    u.uWind.value = o.wind ?? PRECIP_DEFAULTS.wind;
    u.uSize.value = o.size ?? PRECIP_DEFAULTS.size;
    u.uSnow.value = o.kind === 'snow' ? 1 : 0;
    u.uOpacity.value = Math.min(1, Math.max(0, o.opacity ?? PRECIP_DEFAULTS.opacity));
    u.uColor.value.set(o.color || (o.kind === 'snow' ? '#ffffff' : '#cfe3ff'));
    const count = dropCount(o);
    if (count !== this.count) this.build(count);
  }

  private build(count: number) {
    this.count = count;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    const seed = new Float32Array(count * 6 * 3), corner = new Float32Array(count * 6 * 2);
    for (let i = 0; i < count; i++) {
      const s = seedOf(i);
      for (let k = 0; k < 6; k++) { seed.set(s, (i * 6 + k) * 3); corner.set(corners[k], (i * 6 + k) * 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6 * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    else { this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  }

  /** The MapLibre `CustomLayerInterface` member: takes the Three.js renderer shared on the map's WebGL context. */
  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = mapRenderer(map, gl);
  }

  /** The MapLibre `CustomLayerInterface` member: frees the drops' geometry and material and releases the shared renderer. */
  onRemove() {
    this.mesh?.geometry.dispose();
    this.material.dispose();
    releaseMapRenderer(this.renderer);
    this.renderer = undefined;
    this.map = undefined;
  }

  /** The time the drops are drawn at: 0 with reduced motion, else the clock's. */
  timeNow(): number { return this.still ? 0 : clockOf(this.options).now(); }

  /**
   * The MapLibre `CustomLayerInterface` member: draws the drops at `timeNow()` and, unless they stand still, asks for
   * the next frame. Draws nothing for `kind: 'none'`, or with reduced motion and `whenReduced: 'hide'`.
   */
  render() {
    if (!this.renderer || !this.mesh || !this.count || this.options.kind === 'none') return;
    const still = this.still;
    if (still && (this.options.whenReduced ?? 'still') === 'hide') return;
    const canvas = this.renderer.domElement;
    this.uniforms.uResolution.value.set(canvas.width, canvas.height);
    this.uniforms.uPixelRatio.value = canvas.clientWidth > 0 ? canvas.width / canvas.clientWidth : 1;
    this.uniforms.uTime.value = this.timeNow();
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    if (!still) this.map?.triggerRepaint();
  }
}
