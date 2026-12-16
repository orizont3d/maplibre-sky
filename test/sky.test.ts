// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import type { Map as MLMap } from 'maplibre-gl';
import { goldenWeight, neutralFog, parseHex, skyAt, skyColors, skyForAltitude, skyPhase, sunState, type Sky } from '../src/index.js';

type SkySpecification = NonNullable<Parameters<MLMap['setSky']>[0]>;

const CLUJ: [number, number] = [23.6, 46.77];
const channels = (s: Sky) => [s['sky-color'], s['horizon-color'], s['fog-color']].flatMap((c) => parseHex(c)!);
const numbers = (s: Sky) => [s['fog-ground-blend'], s['horizon-fog-blend'], s['sky-horizon-blend'], s['atmosphere-blend']];

describe('skyAt: the sky from the real Sun', () => {
  it('is a MapLibre sky specification, every property set', () => {
    const s: SkySpecification = skyAt(new Date('2026-06-21T10:00:00Z'), CLUJ);
    expect(Object.keys(s).sort()).toEqual(['atmosphere-blend', 'fog-color', 'fog-ground-blend', 'horizon-color', 'horizon-fog-blend', 'sky-color', 'sky-horizon-blend']);
  });

  it('is pure: the same moment and place give the same sky', () => {
    const d = new Date('2026-03-20T16:12:00Z');
    expect(skyAt(d, CLUJ)).toEqual(skyAt(new Date(d.getTime()), { lng: CLUJ[0], lat: CLUJ[1] }));
  });

  // A day minute by minute, at three latitudes and two seasons: no color channel jumps more than 24 of 255 in a
  // minute, and no blend more than 0.08; the sun's whole range from night to noon is crossed.
  for (const [name, place, day] of [
    ['Cluj, midsummer', CLUJ, '2026-06-21'], ['Cluj, midwinter', CLUJ, '2026-12-21'],
    ['the equator', [0, 0] as [number, number], '2026-03-20'], ['Tromso, autumn', [18.96, 69.65] as [number, number], '2026-10-10'],
  ] as const) {
    it(`is continuous in time over a day (${name})`, () => {
      const start = new Date(`${day}T00:00:00Z`).getTime();
      let prev = skyAt(new Date(start), place);
      let maxStep = 0, maxBlend = 0;
      for (let m = 1; m <= 24 * 60; m++) {
        const s = skyAt(new Date(start + m * 60000), place);
        const a = channels(prev), b = channels(s);
        for (let k = 0; k < a.length; k++) maxStep = Math.max(maxStep, Math.abs(a[k] - b[k]));
        numbers(prev).forEach((v, k) => { maxBlend = Math.max(maxBlend, Math.abs(v - numbers(s)[k])); });
        prev = s;
      }
      expect(maxStep).toBeLessThanOrEqual(24);
      expect(maxBlend).toBeLessThanOrEqual(0.08);
    });
  }

  it('is continuous in the altitude, finely sampled through the horizon and the twilights', () => {
    for (let a = -25; a < 70; a += 0.01) {
      const x = channels(skyForAltitude(a)), y = channels(skyForAltitude(a + 0.01));
      for (let k = 0; k < x.length; k++) expect(Math.abs(x[k] - y[k])).toBeLessThanOrEqual(2);
    }
  });

  it('is night under -6 degrees: a dark sky, the phase night', () => {
    for (const a of [-6.01, -8, -12, -18, -40]) {
      expect(skyPhase(a)).toBe('night');
      const [r, g, b] = parseHex(skyColors(a).zenith)!;
      expect(Math.max(r, g, b)).toBeLessThan(0x40);
    }
    expect(skyPhase(-5.99)).toBe('blue');
    expect(skyPhase(-4)).toBe('golden');
    expect(skyPhase(5.99)).toBe('golden');
    expect(skyPhase(6)).toBe('day');
  });

  it('a real midnight in Cluj is night, a real noon in June is day', () => {
    expect(sunState(new Date('2026-06-21T22:00:00Z'), CLUJ).phase).toBe('night');
    const noon = sunState(new Date('2026-06-21T10:25:00Z'), CLUJ);
    expect(noon.phase).toBe('day');
    expect(noon.altitude).toBeGreaterThan(60);
    expect(noon.altitude).toBeLessThan(70);
  });

  it('warms the sky at the golden hour and gives MapLibre\'s atmosphere back by day', () => {
    expect(goldenWeight(30)).toBe(0);
    expect(goldenWeight(2)).toBe(1);
    expect(goldenWeight(-10)).toBe(0);
    expect(skyForAltitude(30)['atmosphere-blend']).toBeCloseTo(0.8);
    expect(skyForAltitude(2)['atmosphere-blend']).toBeCloseTo(0);
    const [r, , b] = parseHex(skyColors(1).horizon)!;
    expect(r).toBeGreaterThan(b);
  });

  it('a neutral fog is a gray, darker with a low Sun', () => {
    const [r, g, b] = parseHex(neutralFog('#e49a62', 0))!;
    expect(Math.abs(r - g)).toBeLessThan(8);
    expect(Math.abs(b - g)).toBeLessThan(8);
    expect(parseHex(neutralFog('#c6d5e0', 0))![1]).toBeLessThan(parseHex(neutralFog('#c6d5e0', 30))![1]);
    expect(skyForAltitude(1, { neutralFog: true })['fog-color']).not.toBe(skyForAltitude(1)['fog-color']);
  });

  it('fails loud on a wrong input', () => {
    expect(() => skyAt(new Date('nope'), CLUJ)).toThrow(/valid Date/);
    expect(() => skyAt(new Date(), [Number.NaN, 0])).toThrow(/not a place/);
    expect(() => skyAt(new Date(), [0, 120])).toThrow(/not a place/);
    expect(() => skyForAltitude(10, { atmosphereBlend: 2 })).toThrow(/0\.\.1/);
    expect(() => skyColors(Number.NaN)).toThrow(/not a number/);
  });
});

describe('options given as undefined', () => {
  it('keep their defaults, as if left out (no throw for atmosphereBlend: undefined)', () => {
    expect(skyForAltitude(20, { atmosphereBlend: undefined, fogGroundBlend: undefined })).toEqual(skyForAltitude(20));
  });
});
