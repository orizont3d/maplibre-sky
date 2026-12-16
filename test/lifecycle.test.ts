// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Removed and added again, a Three layer holds what one add builds: no second set of lights, plates or slices.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@orizont3d/maplibre-three-models', async (orig) => ({
  ...(await orig<typeof import('@orizont3d/maplibre-three-models')>()),
  mapRenderer: () => ({}),
  releaseMapRenderer: () => {},
}));
const { CloudLayer, HeightFogLayer } = await import('../src/three/index.js');

function fakeMap() {
  const on = new Map<string, Set<() => void>>();
  return {
    getCenter: () => ({ lng: 11.39, lat: 47.27, distanceTo: () => 0 }),
    on: (t: string, f: () => void) => { if (!on.has(t)) on.set(t, new Set()); on.get(t)!.add(f); },
    off: (t: string, f: () => void) => { on.get(t)?.delete(f); },
    triggerRepaint: () => {},
    getTerrain: () => null,
    listeners: (t: string) => on.get(t)?.size ?? 0,
  };
}
const gl = {} as WebGL2RenderingContext;
const scenes = (layer: object) => layer as unknown as { scene: THREE.Scene; veilScene?: THREE.Scene };

describe('Three layers removed and added again', () => {
  it('CloudLayer: the same lights, groups and veil after a second add, and nothing after a remove', () => {
    const layer = new CloudLayer({ reducedMotion: true, texture: new THREE.Texture() }), map = fakeMap(); // a texture given: no canvas needed
    layer.onAdd(map as never, gl);
    const once = scenes(layer).scene.children.length, veil = scenes(layer).veilScene!.children.length;
    layer.onRemove();
    expect(scenes(layer).scene.children).toHaveLength(0);
    expect(scenes(layer).veilScene!.children).toHaveLength(0);
    layer.onAdd(map as never, gl);
    expect(scenes(layer).scene.children).toHaveLength(once);
    expect(scenes(layer).veilScene!.children).toHaveLength(veil);
    expect(scenes(layer).scene.children.filter((c) => (c as THREE.Light).isLight)).toHaveLength(2);
    layer.onRemove();
    expect(map.listeners('moveend')).toBe(0);
  });
  it('HeightFogLayer: one stack of slices after a second add, none after a remove', () => {
    const layer = new HeightFogLayer({ base: 0, reducedMotion: true }), map = fakeMap();
    layer.onAdd(map as never, gl);
    expect(scenes(layer).scene.children).toHaveLength(1);
    layer.onRemove();
    expect(scenes(layer).scene.children).toHaveLength(0);
    layer.onAdd(map as never, gl);
    expect(scenes(layer).scene.children).toHaveLength(1);
    layer.onRemove();
  });
});
