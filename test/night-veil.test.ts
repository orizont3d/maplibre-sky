// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { NIGHT_VEIL, nightVeil, nightVeilAlpha } from '../src/index.js';

describe('the night veil follows the Sun', () => {
  it('nothing by day, the full opacity at night, between at dusk, growing as the Sun sinks', () => {
    expect(nightVeilAlpha(30)).toBe(0);
    expect(nightVeilAlpha(2)).toBe(0);
    expect(nightVeilAlpha(-6)).toBeCloseTo(NIGHT_VEIL.max, 6);
    expect(nightVeilAlpha(-20)).toBeCloseTo(NIGHT_VEIL.max, 6);
    const dusk = nightVeilAlpha(-2);
    expect(dusk).toBeGreaterThan(0);
    expect(dusk).toBeLessThan(NIGHT_VEIL.max);
    expect(nightVeilAlpha(-1)).toBeLessThan(nightVeilAlpha(-3));
  });
  it('an option given as undefined keeps its default, as if left out', () => {
    expect(nightVeilAlpha(-20, { max: undefined })).toBeCloseTo(NIGHT_VEIL.max, 6);
    expect(nightVeilAlpha(-2, { dayAbove: undefined, nightBelow: undefined })).toBe(nightVeilAlpha(-2));
    expect(nightVeil(-20, { color: undefined }).color).toBe(NIGHT_VEIL.color);
  });
  it('none with max 0; the color as given', () => {
    expect(nightVeilAlpha(-20, { max: 0 })).toBe(0);
    expect(nightVeil(-20, { color: '#000000' })).toEqual({ color: '#000000', alpha: NIGHT_VEIL.max });
  });
});
