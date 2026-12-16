// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { aerialAlpha, autoBase, fogDensityAt, fogSlices, fogTransmittance, groundTint, HEIGHT_FOG_DEFAULTS as F, sunGlow } from '../src/index.js';

describe('fogSlices', () => {
  it('is thickest at the bottom and adds up, through transmittance, to the column', () => {
    const s = fogSlices(F);
    expect(s).toHaveLength(10);
    expect(s[0].height).toBeCloseTo(12.5);
    expect(s[0].alpha).toBeGreaterThan(s[9].alpha);
    const through = s.reduce((t, x) => t * (1 - x.alpha), 1);
    expect(through).toBeCloseTo(fogTransmittance(F, 0), 1);
  });
  it('is even with no falloff and never fully opaque', () => {
    const s = fogSlices({ thickness: 100, density: 0.1, falloff: 0, slices: 4 });
    expect(s[0].alpha).toBeCloseTo(s[3].alpha);
    expect(Math.max(...s.map((x) => x.alpha))).toBeLessThanOrEqual(0.95);
  });
});

describe('the fog is monotone with altitude', () => {
  for (const falloff of [0, 0.5, 2, 4]) {
    it(`never thickens going up (falloff ${falloff})`, () => {
      const f = { ...F, falloff };
      let prevD = Infinity, prevT = 0;
      for (let h = -10; h <= 300; h += 0.5) {
        const d = fogDensityAt(f, h), t = fogTransmittance(f, h);
        if (h >= 0) { expect(d).toBeLessThanOrEqual(prevD + 1e-15); prevD = d; }
        expect(t).toBeGreaterThanOrEqual(prevT - 1e-12);
        prevT = t;
      }
      const s = fogSlices({ ...f, slices: 16 });
      for (let i = 1; i < s.length; i++) { expect(s[i].alpha).toBeLessThanOrEqual(s[i - 1].alpha + 1e-12); expect(s[i].height).toBeGreaterThan(s[i - 1].height); }
    });
  }
  it('none above the top and under the floor', () => {
    expect(fogDensityAt(F, 250)).toBe(0);
    expect(fogDensityAt(F, -1)).toBe(0);
    expect(fogTransmittance(F, 300)).toBe(1);
  });
});

describe('autoBase and transmittance', () => {
  it('takes the 10th percentile of the ground, ignoring holes; null without any ground', () => {
    expect(autoBase([340, 330, 335, 600, 700, NaN, 345, 350, 355, 360, 365])).toBe(335);
    expect(autoBase([null, 300, null, 310])).toBe(300);
    expect(autoBase([])).toBeNull();
    expect(autoBase([null, null])).toBeNull();
  });
  it('a light above the fog shows fully, one on the floor the least', () => {
    expect(fogTransmittance(F, 0)).toBeLessThan(fogTransmittance(F, 100));
    expect(fogTransmittance(F, 0)).toBeGreaterThan(0.3);
  });
});

describe('the look helpers', () => {
  it('the ground tone fades with height, none without a color', () => {
    expect(groundTint({ thickness: 250 }, 0)).toBe(0);
    expect(groundTint({ thickness: 250, groundColor: '#334455' }, 0)).toBe(1);
    expect(groundTint({ thickness: 250, groundColor: '#334455' }, 200)).toBeLessThan(0.2);
  });
  it('a grazing view sees more fog than a vertical one; the glow peaks toward the Sun', () => {
    expect(aerialAlpha(0.1, 1)).toBeCloseTo(0.1);
    expect(aerialAlpha(0.1, 0.1)).toBeGreaterThan(0.5);
    expect(aerialAlpha(0.5, 0)).toBeLessThanOrEqual(0.95);
    expect(sunGlow(1, 1, 6)).toBeCloseTo(1);
    expect(sunGlow(0.5, 1, 6)).toBeLessThan(0.2);
    expect(sunGlow(-1, 1, 6)).toBe(0);
  });
});
