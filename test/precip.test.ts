// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { dropAt, dropCount, precipForHour, seedOf, type PrecipOptions } from '../src/index.js';

const rain: PrecipOptions = { kind: 'rain' };
const snow: PrecipOptions = { kind: 'snow' };

describe('drops: deterministic on the clock', () => {
  it('a seed is fixed and inside 0..1', () => {
    expect(seedOf(42)).toEqual(seedOf(42));
    for (let i = 0; i < 500; i++) for (const v of seedOf(i)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    expect(seedOf(1)).not.toEqual(seedOf(2));
  });

  it('the same t gives the same frame, every time', () => {
    for (const t of [0, 0.5, 13.37, 3600]) {
      const a = Array.from({ length: 200 }, (_, i) => dropAt(seedOf(i), t, rain));
      const b = Array.from({ length: 200 }, (_, i) => dropAt(seedOf(i), t, rain));
      expect(a).toEqual(b);
    }
  });

  it('stays in the frame, falls down, and snow falls slower than rain', () => {
    const s = seedOf(7);
    for (let t = 0; t < 30; t += 0.37) for (const v of dropAt(s, t, rain)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    const fall = (look: PrecipOptions) => { const a = dropAt(s, 0, look)[1], b = dropAt(s, 0.05, look)[1]; return (b - a + 1) % 1; };
    expect(fall(rain)).toBeGreaterThan(0);
    expect(fall(snow)).toBeLessThan(fall(rain));
  });

  it('a near drop falls faster than a far one', () => {
    const near: [number, number, number] = [0.5, 0.1, 1], far: [number, number, number] = [0.5, 0.1, 0];
    expect(dropAt(near, 0.1, rain)[1] - 0.1).toBeGreaterThan(dropAt(far, 0.1, rain)[1] - 0.1);
  });

  it('counts drops by density, none for none, capped at 20,000', () => {
    expect(dropCount(rain)).toBe(1500);
    expect(dropCount({ kind: 'none', density: 5 })).toBe(0);
    expect(dropCount({ kind: 'snow', density: 99 })).toBe(20000);
  });
});

describe('precipForHour: the caller\'s weather, no service', () => {
  it('snow over rain, rain from 0.1 mm, none on a dry hour, denser with the amount', () => {
    expect(precipForHour(rain, { rainMm: 0, snowCm: 0 }).kind).toBe('none');
    expect(precipForHour(snow, { rainMm: 2, snowCm: 0 })).toMatchObject({ kind: 'rain', density: 1.5 });
    expect(precipForHour(rain, { rainMm: 0.2, snowCm: 1 })).toMatchObject({ kind: 'snow', density: 3 });
    expect(precipForHour(rain, { rainMm: 0.1, snowCm: 0 }).density).toBeCloseTo(0.375);
  });
  it('no weather (null) is not a dry hour: the look stays', () => {
    expect(precipForHour(rain, null)).toBe(rain);
    expect(precipForHour(rain, { rainMm: null, snowCm: 0 })).toBe(rain);
  });
});
