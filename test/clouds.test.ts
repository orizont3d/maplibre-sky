// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { CELL_M, CLOUD_DEFAULTS, cloudLook, cloudsAround, deckVeil, shadowOffset } from '../src/index.js';

const look = cloudLook();

describe('the cloud field', () => {
  it('is the same for the same place and moment', () => {
    expect(cloudsAround(1000, -2000, 14000, 12.5, look)).toEqual(cloudsAround(1000, -2000, 14000, 12.5, look));
  });
  it('is empty with no coverage, one cloud in every cell at full coverage', () => {
    expect(cloudsAround(0, 0, 14000, 0, cloudLook({ coverage: 0 }))).toEqual([]);
    const full = cloudsAround(0, 0, 100000, 0, cloudLook({ coverage: 1 }));
    const cells = new Set(full.map((c) => `${Math.floor(c.x / CELL_M)},${Math.floor(c.y / CELL_M)}`));
    expect(cells.size).toBe(full.length);
    expect(full.length).toBeGreaterThan(1500);
  });
  it('drifts with the wind (to the east at 90 degrees), and stands still without drift', () => {
    const east = cloudLook({ wind: 90, drift: 10 });
    const a = cloudsAround(0, 0, 30000, 0, east), b = cloudsAround(0, 0, 30000, 10, east);
    const byseed = new Map(a.map((c) => [c.seed, c]));
    const moved = b.filter((c) => byseed.has(c.seed)).map((c) => [c.x - byseed.get(c.seed)!.x, c.y - byseed.get(c.seed)!.y]);
    expect(moved.length).toBeGreaterThan(5);
    expect(moved.filter(([dx, dy]) => Math.abs(dx - 100) < 1e-6 && Math.abs(dy) < 1e-6).length).toBeGreaterThan(moved.length * 0.9);
    const still = cloudLook({ drift: 0 });
    expect(cloudsAround(0, 0, 14000, 0, still)).toEqual(cloudsAround(0, 0, 14000, 999, still));
  });
  it('the named sky fills the amounts, the numbers given win', () => {
    expect(cloudLook({ sky: 'overcast' }).coverage).toBe(1);
    expect(cloudLook({ sky: 'overcast', coverage: 0.2 }).coverage).toBe(0.2);
    expect(cloudLook({}).coverage).toBe(CLOUD_DEFAULTS.coverage);
    expect(cloudLook({ coverage: undefined }).coverage).toBe(CLOUD_DEFAULTS.coverage);
  });
});

describe('shadows and the deck veil', () => {
  it('a shadow falls away from the Sun, longer when it is low; none with the Sun under 2 degrees', () => {
    const [x, y] = shadowOffset(180, 45, 1000)!;
    expect(x).toBeCloseTo(0, 6);
    expect(y).toBeCloseTo(1000, 6);
    expect(Math.hypot(...shadowOffset(90, 10, 1000)!)).toBeGreaterThan(5000);
    expect(shadowOffset(90, 1, 1000)).toBeNull();
  });
  it('whitens only inside the deck, never fully', () => {
    expect(deckVeil(5000, 1500, 600, 1)).toBe(0);
    expect(deckVeil(1500, 1500, 600, 1)).toBeGreaterThan(0.8);
    expect(deckVeil(1500, 1500, 600, 1)).toBeLessThanOrEqual(0.9);
    expect(deckVeil(1500, 1500, 600, 0)).toBe(0);
  });
});
