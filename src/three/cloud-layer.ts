// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Clouds on the map: flat soft sprites (or low-poly plates) at cloud height around the view's center, drifting on the
// clock (frame-exact in an export), with their shadows on the ground cast along the Sun; a custom layer in the map's
// own WebGL context, depth-tested so the hills stand through a low deck. With the camera inside the deck, the view
// whitens with it. Mercator only: hidden while the globe is shown. With reduced motion the clouds stand still.
import * as THREE from 'three';
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';
import { drawLayer, groundAt, localFrame, mapRenderer, releaseMapRenderer } from '@orizont3d/maplibre-three-models';
import { cloudLook, cloudsAround, deckVeil, shadowOffset, type CloudLook, type CloudOptions } from '../clouds.js';
import { cloudQuads, cloudTexture, type CloudQuads } from './cloud-sprites.js';
import { cloudSlabs, type CloudSlabs } from './cloud-slabs.js';
import { clockOf, eyeOf, stillOf, sunDirection, type AnimatedLayerOptions } from './common.js';

/** Options of `CloudLayer`: the look of the clouds, the clock, reduced motion, and the layer's id, radius and texture. */
export interface CloudLayerOptions extends CloudOptions, AnimatedLayerOptions {
  /** The layer id. Default 'sky-clouds'. */
  id?: string;
  /** The field's radius around the view, meters. Default 14000. */
  radius?: number;
  /** A texture for the sprites (default: a soft procedural one drawn on a canvas). */
  texture?: THREE.Texture;
}

/** Clouds and their shadows as a MapLibre custom layer, drawn with Three.js around the view and depth-tested against the terrain. */
export class CloudLayer implements CustomLayerInterface {
  /** The MapLibre `CustomLayerInterface` member: the layer's id, `options.id` or 'sky-clouds'. */
  readonly id: string;
  /** The MapLibre `CustomLayerInterface` member: always `'custom'`. */
  readonly type = 'custom' as const;
  /** The MapLibre `CustomLayerInterface` member: `'3d'`, drawn with the map's depth buffer so the hills stand through a low deck. */
  readonly renderingMode = '3d' as const;
  private map?: MLMap;
  private renderer?: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private origin = new THREE.Matrix4();
  private inv = new THREE.Matrix4();
  private center: [number, number] = [0, 0];
  private quads?: CloudQuads;
  private slabs?: CloudSlabs;
  private options: CloudLayerOptions;
  /** The procedural texture made here (a texture given in the options stays the caller's). */
  private ownTexture?: THREE.Texture;
  private sun = { azimuth: 180, altitude: 45 };
  private sunLight = new THREE.DirectionalLight('#fff4e0', 1.2);
  private veilScene = new THREE.Scene();
  private veilCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private veilMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthTest: false, depthWrite: false });

  constructor(options: CloudLayerOptions = {}) {
    this.id = options.id ?? 'sky-clouds';
    this.options = options;
  }

  /** The full look from the current options: the defaults, then the named sky, then the values given (`cloudLook`). */
  look(): CloudLook { return cloudLook(this.options); }

  /**
   * The MapLibre `CustomLayerInterface` member: takes the Three.js renderer shared on the map's WebGL context, builds
   * the sprites, the plates, the lights and the veil, and follows the map's moves.
   */
  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = mapRenderer(map, gl);
    this.ownTexture = this.options.texture ? undefined : cloudTexture();
    this.quads = cloudQuads(this.options.texture ?? this.ownTexture!, this.look().color, 80);
    this.scene.add(this.quads.group);
    this.slabs = cloudSlabs();
    this.scene.add(this.slabs.group);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a97a8', 1.6));
    this.scene.add(this.sunLight);
    this.setSun(this.sun.azimuth, this.sun.altitude);
    this.veilScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.veilMat));
    this.recenter();
    map.on('moveend', this.onMove);
  }

  /**
   * The MapLibre `CustomLayerInterface` member: stops following the map, frees what `onAdd` built (a texture given in
   * the options stays the caller's) and releases the shared renderer.
   */
  onRemove() {
    this.map?.off('moveend', this.onMove);
    this.quads?.dispose();
    this.slabs?.dispose();
    this.quads = undefined;
    this.slabs = undefined;
    this.veilMat.dispose();
    (this.veilScene.children[0] as THREE.Mesh | undefined)?.geometry.dispose();
    // Out of the scenes too, so an add after this one builds a single set (lights included).
    this.scene.clear();
    this.veilScene.clear();
    this.ownTexture?.dispose();
    this.ownTexture = undefined;
    releaseMapRenderer(this.renderer);
    this.renderer = undefined;
    this.map = undefined;
  }

  /** New options (merged into the current ones). */
  setOptions(options: Partial<CloudLayerOptions>) {
    this.options = { ...this.options, ...options };
    this.quads?.setColor(this.look().color);
    this.map?.triggerRepaint();
  }

  /** The Sun (degrees: azimuth from north clockwise, altitude), for the shadows and the plates' light. */
  setSun(azimuth: number, altitude: number) {
    this.sun = { azimuth, altitude };
    sunDirection(azimuth, Math.max(5, altitude), this.sunLight.position);
    this.sunLight.intensity = altitude > 0 ? 1.2 : 0.15;
    this.map?.triggerRepaint();
  }

  private onMove = () => {
    const m = this.map; if (!m) return;
    const c = m.getCenter();
    if (c.distanceTo({ lng: this.center[0], lat: this.center[1] } as never) > (this.options.radius ?? 14000) * 0.3) this.recenter();
  };

  private recenter() {
    const m = this.map; if (!m) return;
    const c = m.getCenter();
    this.center = [c.lng, c.lat];
    localFrame(c, this.origin);
  }

  /** The time the field is drawn at: 0 with reduced motion, else the clock's. */
  timeNow(): number { return stillOf(this.options) ? 0 : clockOf(this.options).now(); }

  /**
   * The MapLibre `CustomLayerInterface` member: draws up to 80 clouds around the view's center at `timeNow()`, with
   * their shadows, then whitens the frame when the camera is inside the deck; asks for the next frame while the clouds
   * drift. Draws nothing while the globe shows or with no coverage.
   */
  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    if (!this.renderer || !this.quads || !this.slabs || !this.map) return;
    if (args.defaultProjectionData.projectionTransition > 0.01) return;
    const m = this.map, look = this.look();
    if (!(look.coverage > 0)) return;
    const c = m.getCenter();
    const [cx, cy] = localFrame(this.center)(c.lng, c.lat);
    const t = this.timeNow();
    const list = cloudsAround(cx, cy, this.options.radius ?? 14000, t, look).slice(0, 80);
    // The shadows lie on the ground at the view's center (null while it has not loaded: no shadows, not shadows at 0).
    const ground = groundAt(m as never, c.lng, c.lat);
    const lift = look.altitude - (ground ?? 0);
    const slabs = look.style === 'slabs';
    this.quads.set(list, shadowOffset(this.sun.azimuth, this.sun.altitude, lift), ground, look.shadows, !slabs);
    this.slabs.sync(slabs ? list : [], look.opacity, look.color);
    drawLayer(this.renderer, this.scene, this.camera, args, this.origin);
    // Inside the deck the frame whitens with the clouds' own color, by the coverage; nothing above or below it.
    const eye = eyeOf(args.defaultProjectionData.mainMatrix as unknown as ArrayLike<number>, this.origin, this.inv);
    const veil = eye ? deckVeil(eye.z, look.altitude, look.thickness, look.coverage) * look.opacity * 1.6 : 0;
    if (veil > 0.01) {
      this.veilMat.color.set(look.color);
      this.veilMat.opacity = Math.min(0.9, veil);
      this.renderer.render(this.veilScene, this.veilCamera);
    }
    if (look.drift > 0 && !stillOf(this.options)) m.triggerRepaint();
  }
}
