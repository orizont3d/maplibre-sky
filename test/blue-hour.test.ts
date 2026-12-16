// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { applyBlueHour, sunlitAbove } from '../src/index.js';

describe('the blue hour: only the tops of the tallest towers in the sun', () => {
  it('lights everything while the sun is above the apparent horizon', () => {
    expect(sunlitAbove(2)).toBe(0);
    expect(sunlitAbove(-0.5)).toBe(0);
  });

  it('raises the sunlit line fast as the sun sinks: ~30 m, ~240 m, ~1 km', () => {
    expect(sunlitAbove(-0.75)!).toBeGreaterThan(25);
    expect(sunlitAbove(-0.75)!).toBeLessThan(40);
    expect(sunlitAbove(-1.07)!).toBeGreaterThan(220);
    expect(sunlitAbove(-1.07)!).toBeLessThan(260);
    expect(sunlitAbove(-1.6)!).toBeGreaterThan(1000);
    expect(sunlitAbove(-6)).toBeNull();
  });
});

describe('applyBlueHour on a map', () => {
  const fakeMap = (hasSource = true) => {
    const layers = new Map<string, Record<string, unknown>>();
    return {
      layers,
      getSource: () => (hasSource ? {} : undefined),
      getLayer: (id: string) => layers.get(id),
      addLayer: (l: Record<string, unknown>) => { layers.set(l.id as string, structuredClone(l)); },
      removeLayer: (id: string) => { layers.delete(id); },
      setFilter: (id: string, f: unknown) => { layers.get(id)!.filter = f; },
      setPaintProperty: (id: string, k: string, v: unknown) => { (layers.get(id)!.paint as Record<string, unknown>)[k] = v; },
    };
  };

  it('adds the warm tops at dusk, moves them as the Sun sinks, removes them by day and at night', () => {
    const m = fakeMap();
    const opts = { source: 'buildings', sourceLayer: 'building' };
    const h1 = applyBlueHour(m as never, -0.75, opts)!;
    const l = m.layers.get('sky-blue-hour')!;
    expect(l.type).toBe('fill-extrusion');
    expect((l.paint as Record<string, unknown>)['fill-extrusion-base']).toBe(h1);
    const h2 = applyBlueHour(m as never, -1.07, opts)!;
    expect(h2).toBeGreaterThan(h1);
    expect((m.layers.get('sky-blue-hour')!.paint as Record<string, unknown>)['fill-extrusion-base']).toBe(h2);
    expect(applyBlueHour(m as never, 10, opts)).toBe(0);
    expect(m.layers.size).toBe(0);
    applyBlueHour(m as never, -1, opts);
    expect(applyBlueHour(m as never, -10, opts)).toBeNull();
    expect(m.layers.size).toBe(0);
  });

  it('a new height property or source reaches the layer already on the map', () => {
    const m = fakeMap();
    applyBlueHour(m as never, -0.75, { source: 'buildings', sourceLayer: 'building' });
    applyBlueHour(m as never, -0.8, { source: 'buildings', sourceLayer: 'building', heightProperty: 'height' });
    const l = m.layers.get('sky-blue-hour')!;
    expect(JSON.stringify(l.filter)).toContain('"height"');
    expect(JSON.stringify((l.paint as Record<string, unknown>)['fill-extrusion-height'])).toContain('"height"');
    expect(JSON.stringify(l)).not.toContain('render_height');
    applyBlueHour(m as never, -0.8, { source: 'towers', sourceLayer: 'tall', heightProperty: 'height' });
    expect(m.layers.get('sky-blue-hour')).toMatchObject({ source: 'towers', 'source-layer': 'tall' });
  });

  it('draws nothing without the buildings source', () => {
    const m = fakeMap(false);
    expect(applyBlueHour(m as never, -1, { source: 'buildings' })).toBeNull();
    expect(m.layers.size).toBe(0);
  });
});
