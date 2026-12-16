// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The Three side without WebGL: geometry, the fog stack, and the layers' clocks and options on a fake map.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ManualClock } from '@orizont3d/maplibre-three-models';
import { CloudLayer, cloudSlabs, fogStack, HeightFogLayer, PrecipLayer, slabGeometry, sunDirection, viewFloor } from '../src/three/index.js';
import { HEIGHT_FOG_DEFAULTS } from '../src/index.js';

describe('stylised cloud plates', () => {
  it('two or three low-poly plates, the same for the same seed', () => {
    const a = slabGeometry(0.42), b = slabGeometry(0.42);
    expect(a.length).toBeGreaterThanOrEqual(2);
    expect(a.length).toBeLessThanOrEqual(3);
    expect(Array.from(a[0].attributes.position.array)).toEqual(Array.from(b[0].attributes.position.array));
    for (const g of a) expect((g.index?.count ?? 0) / 3).toBeLessThan(60);
  });
  it('flat: much wider than deep', () => {
    const box = new THREE.Box3();
    for (const g of slabGeometry(0.7)) { g.computeBoundingBox(); box.union(g.boundingBox!); }
    expect(box.max.z - box.min.z).toBeLessThan(0.5 * (box.max.x - box.min.x));
  });
  it('the pool follows the field', () => {
    const s = cloudSlabs();
    const c = { x: 0, y: 0, alt: 1500, size: 1000, opacity: 0.5, rotation: 0, seed: 0.3 };
    s.sync([c, { ...c, seed: 0.6, x: 4000 }], 0.5, '#ffffff');
    expect(s.group.children).toHaveLength(2);
    s.sync([c], 0.5, '#ffffff');
    expect(s.group.children).toHaveLength(1);
    s.dispose();
  });
});

describe('the fog stack', () => {
  it('one slice per layer, bottom first, on the floor, thinning upwards; a density change keeps the slices', () => {
    const st = fogStack(HEIGHT_FOG_DEFAULTS, 1000, 300);
    const meshes = st.group.children as THREE.Mesh[];
    expect(meshes).toHaveLength(10);
    expect(meshes[0].position.z).toBeCloseTo(312.5);
    const alpha = () => meshes.map((m) => (m.material as THREE.ShaderMaterial).uniforms.uAlpha.value as number);
    const a = alpha();
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeLessThan(a[i - 1]);
    st.setDensity(0);
    expect(alpha().every((v) => v === 0)).toBe(true);
    st.setDensity(HEIGHT_FOG_DEFAULTS.density);
    expect(alpha()).toEqual(a);
    st.dispose();
  });
});

describe('the Sun direction', () => {
  it('east at azimuth 90 on the horizon, straight up at 90 degrees', () => {
    const e = sunDirection(90, 0);
    expect(e.x).toBeCloseTo(1); expect(e.y).toBeCloseTo(0); expect(e.z).toBeCloseTo(0);
    expect(sunDirection(0, 90).z).toBeCloseTo(1);
  });
});

describe('the layers keep time by the injected clock', () => {
  it('precipitation: the clock\'s t, or 0 and still with reduced motion', () => {
    const clock = new ManualClock(12.5);
    const p = new PrecipLayer({ kind: 'rain', clock, reducedMotion: false });
    expect(p.timeNow()).toBe(12.5);
    clock.set(30);
    expect(p.timeNow()).toBe(30);
    const still = new PrecipLayer({ kind: 'snow', clock, reducedMotion: true });
    expect(still.still).toBe(true);
    expect(still.timeNow()).toBe(0);
    p.setOptions({ reducedMotion: true });
    expect(p.timeNow()).toBe(0);
    expect(p.getOptions().kind).toBe('rain');
  });
  it('clouds: the same, and the named sky in the look', () => {
    const clock = new ManualClock(7);
    const c = new CloudLayer({ sky: 'broken', clock, reducedMotion: false });
    expect(c.timeNow()).toBe(7);
    expect(c.look().coverage).toBe(0.75);
    c.setOptions({ reducedMotion: true });
    expect(c.timeNow()).toBe(0);
  });
  it('ids by default and as given', () => {
    expect(new PrecipLayer({ kind: 'rain' }).id).toBe('sky-precip');
    expect(new CloudLayer().id).toBe('sky-clouds');
    expect(new HeightFogLayer({ id: 'fog' }).id).toBe('fog');
  });
});

describe('the fog\'s floor in view', () => {
  const bounds = { getWest: () => 11, getEast: () => 12, getSouth: () => 47, getNorth: () => 48 };
  it('0 on a map without terrain', () => {
    expect(viewFloor({ getBounds: () => bounds, getTerrain: () => null } as never)).toBe(0);
  });
  it('the low ground of the view, null while none of it has loaded', () => {
    const ground = (ll: [number, number]) => 500 + (ll[0] - 11) * 1000;
    const loaded = { getBounds: () => bounds, getTerrain: () => ({ source: 'dem' }), queryTerrainElevation: ground };
    expect(viewFloor(loaded as never)).toBeCloseTo(600);
    const notYet = { ...loaded, terrain: { getElevationAndDEMStateForLngLat: () => ({ elevation: 0, demState: 'loading' }) }, getZoom: () => 10 };
    expect(viewFloor(notYet as never)).toBeNull();
  });
  it('a layer has no floor (and draws nothing) before it is on a map', () => {
    expect(new HeightFogLayer().getFloor()).toBeNull();
  });
});
