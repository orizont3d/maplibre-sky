// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Height fog on the map: the fog slices in the map's own WebGL context, around the view's center, depth-tested against
// the map's terrain and 3D content (what stands above a slice stands out of the fog). The floor is the low ground in
// view (or given meters); while the terrain in view has not loaded, there is no fog (a floor at 0 would put the slices
// between the camera and a ground not drawn yet). Mercator only: hidden while the globe is shown.
import * as THREE from 'three';
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';
import { drawLayer, groundAt, localFrame, mapRenderer, releaseMapRenderer, type GroundMap } from '@orizont3d/maplibre-three-models';
import { autoBase, HEIGHT_FOG_DEFAULTS, type HeightFogOptions } from '../height-fog.js';
import { clockOf, eyeOf, stillOf, sunDirection, type AnimatedLayerOptions } from './common.js';
import { fogStack, type FogStack } from './fog-slices.js';

/** Options of `HeightFogLayer`: the look of the fog, the clock, reduced motion, and the layer's id, size and easing. */
export interface HeightFogLayerOptions extends HeightFogOptions, AnimatedLayerOptions {
  /** The layer id. Default 'sky-height-fog'. */
  id?: string;
  /** Half the side of the fog's square around the view, meters. Default 12000. */
  radius?: number;
  /** Seconds a density change eases over on the clock (none with reduced motion). Default 1.5. */
  ease?: number;
}

/** The low ground in view: the 10th percentile of a 5 x 5 grid of terrain samples over the view's middle; 0 on a map
 *  without terrain, null while none of the samples has loaded. */
export function viewFloor(map: Pick<MLMap, 'getBounds' | 'getTerrain'> & GroundMap): number | null {
  if (!map.getTerrain()) return 0;
  const b = map.getBounds();
  const w = b.getWest(), e = b.getEast(), s = b.getSouth(), n = b.getNorth();
  const samples: (number | null)[] = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    // The middle 80% of the view (its far edge at a high pitch is the horizon).
    samples.push(groundAt(map, w + (e - w) * (0.1 + 0.2 * i), s + (n - s) * (0.1 + 0.2 * j)));
  }
  return autoBase(samples);
}

/** Height fog as a MapLibre custom layer: Three.js slices around the view, depth-tested against the map's terrain and 3D content. */
export class HeightFogLayer implements CustomLayerInterface {
  /** The MapLibre `CustomLayerInterface` member: the layer's id, `options.id` or 'sky-height-fog'. */
  readonly id: string;
  /** The MapLibre `CustomLayerInterface` member: always `'custom'`. */
  readonly type = 'custom' as const;
  /** The MapLibre `CustomLayerInterface` member: `'3d'`, drawn with the map's depth buffer so taller things stand out of the fog. */
  readonly renderingMode = '3d' as const;
  private map?: MLMap;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private origin = new THREE.Matrix4();
  private center: [number, number] = [0, 0];
  private stack?: FogStack;
  private options: HeightFogLayerOptions;
  /** Meters above the sea of the fog's floor; null while the auto floor is unknown. */
  private floor: number | null = null;
  private sunDir = new THREE.Vector3(0, 0, 1);
  private cam = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  /** The density easing: from, to, and the clock's time it started (-1 = settled). */
  private dens = { from: 0, to: 0, at: -1 };

  constructor(options: HeightFogLayerOptions = {}) {
    this.id = options.id ?? 'sky-height-fog';
    this.options = options;
    const d = this.look().density;
    this.dens = { from: d, to: d, at: -1 };
  }

  /** The full look: the defaults under the options given. */
  look(): Required<HeightFogOptions> {
    const given = Object.fromEntries(Object.entries(this.options).filter(([, v]) => v !== undefined));
    return { ...HEIGHT_FOG_DEFAULTS, ...given } as Required<HeightFogOptions>;
  }

  /** The floor the fog stands on now (meters above the sea), or null while the terrain in view has not loaded. */
  getFloor(): number | null { return this.floor; }

  /**
   * The MapLibre `CustomLayerInterface` member: takes the Three.js renderer shared on the map's WebGL context, places
   * the fog around the view's center and follows the map's moves and terrain changes.
   */
  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = mapRenderer(map, gl);
    map.on('moveend', this.onMove);
    map.on('terrain', this.onMove);
    this.recenter();
  }

  /** The MapLibre `CustomLayerInterface` member: stops following the map, frees the slices and releases the shared renderer. */
  onRemove() {
    this.map?.off('moveend', this.onMove);
    this.map?.off('terrain', this.onMove);
    if (this.stack) { this.scene.remove(this.stack.group); this.stack.dispose(); }
    this.stack = undefined;
    releaseMapRenderer(this.renderer);
    this.renderer = undefined;
    this.map = undefined;
  }

  /** New options (merged into the current ones). A density change eases on the clock; anything else rebuilds. */
  setOptions(options: Partial<HeightFogLayerOptions>) {
    const before = this.look();
    this.options = { ...this.options, ...options };
    const after = this.look();
    if (after.density !== this.dens.to) {
      const t = clockOf(this.options).now();
      const now = this.densityNow(t);
      this.dens = stillOf(this.options) || !((this.options.ease ?? 1.5) > 0) ? { from: after.density, to: after.density, at: -1 } : { from: now, to: after.density, at: t };
    }
    const shape = (l: Required<HeightFogOptions>) => JSON.stringify({ ...l, density: 0, color: '' });
    if (shape(before) !== shape(after) || !this.stack) this.rebuild();
    else if (before.color !== after.color) this.stack.setColor(after.color);
    this.map?.triggerRepaint();
  }

  /** The fog's color (the sky's fog color for the hour, `skyAt(...)['fog-color']`). */
  setColor(color: string) { this.setOptions({ color }); }

  /** The Sun (degrees: azimuth from north clockwise, altitude), for the glow toward it. */
  setSun(azimuth: number, altitude: number) {
    sunDirection(azimuth, altitude, this.sunDir);
    this.map?.triggerRepaint();
  }

  private densityNow(t: number): number {
    const d = this.dens;
    if (d.at < 0) return d.to;
    const k0 = Math.min(1, Math.max(0, (t - d.at) / (this.options.ease ?? 1.5))), k = k0 * k0 * (3 - 2 * k0);
    if (k0 >= 1) d.at = -1;
    return d.from + (d.to - d.from) * k;
  }

  private onMove = () => {
    const m = this.map; if (!m) return;
    const c = m.getCenter();
    if (c.distanceTo({ lng: this.center[0], lat: this.center[1] } as never) > (this.options.radius ?? 12000) * 0.25) this.recenter();
    else this.measure();
  };

  private measure() {
    const m = this.map; if (!m) return;
    const base = this.look().base;
    const f = base === 'auto' ? viewFloor(m as never) : base;
    if (f === this.floor || (f !== null && this.floor !== null && Math.abs(f - this.floor) < 1)) return;
    this.floor = f;
    this.rebuild();
  }

  private recenter() {
    const m = this.map; if (!m) return;
    const c = m.getCenter();
    this.center = [c.lng, c.lat];
    localFrame(c, this.origin);
    this.floor = null;
    this.measure();
    this.rebuild();
  }

  private rebuild() {
    if (this.stack) { this.scene.remove(this.stack.group); this.stack.dispose(); this.stack = undefined; }
    const look = this.look();
    if (this.floor === null || !(look.density > 0 || this.dens.from > 0)) return;
    this.stack = fogStack(look, this.options.radius ?? 12000, this.floor);
    this.scene.add(this.stack.group);
  }

  /**
   * The MapLibre `CustomLayerInterface` member: draws the slices at the density of the moment, and asks for the next
   * frame while a density change eases. Draws nothing while the globe shows, or while the floor is unknown (then it
   * measures again on the next frame).
   */
  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    if (!this.renderer || !this.map) return;
    if (this.floor === null) { this.measure(); if (this.floor === null) { this.map.triggerRepaint(); return; } }
    if (!this.stack || args.defaultProjectionData.projectionTransition > 0.01) return;
    const easing = this.dens.at >= 0;
    const density = this.densityNow(clockOf(this.options).now());
    this.stack.setDensity(density);
    if (density > 1e-6) {
      const look = this.look();
      if (look.aerial || look.sunGlow || look.clearNear) {
        const e = eyeOf(args.defaultProjectionData.mainMatrix as unknown as ArrayLike<number>, this.origin, this.inv);
        if (e) this.cam.copy(e);
        this.stack.setView(this.cam, this.sunDir);
      }
      drawLayer(this.renderer, this.scene, this.camera, args, this.origin);
    }
    if (easing) this.map.triggerRepaint();
  }
}
