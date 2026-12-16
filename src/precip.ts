// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Rain and snow: screen-space drops over the map, placed by a fixed seed and a clock, so the same t always gives the
// same weather (a video export shows the same drops every time). Pure positions here; the Three layer draws them on
// the GPU with the same formula.

/** What falls: nothing, rain or snow. */
export type PrecipKind = 'none' | 'rain' | 'snow';

/** The look of the rain or snow. */
export interface PrecipOptions {
  /** What falls; `none` draws no drops. */
  kind: PrecipKind;
  /** Drops on screen, in thousands (0..20). Default 1.5. */
  density?: number;
  /** Falls per second through the frame for a near drop (rain); snow falls at a fifth of it. Default 1.4. */
  speed?: number;
  /** Sideways drift, as a share of the fall (+ = to the right). Default 0.15. */
  wind?: number;
  /** 0..1. Default 0.45. */
  opacity?: number;
  /** Default: a cold white for the rain, white for the snow. */
  color?: string;
  /** Streak length (rain) or flake size (snow) in CSS pixels, for a near drop. Default 18. */
  size?: number;
}

/** The defaults of `PrecipOptions` (the color's default depends on the kind). */
export const PRECIP_DEFAULTS = { density: 1.5, speed: 1.4, wind: 0.15, opacity: 0.45, size: 18 } as const;

/** A drop's fixed seed: x, y and depth, each 0..1. */
export type Seed = [number, number, number];

/** Drop `i`'s fixed seed: x, y and depth in 0..1 (a hash, the same on every run). */
export function seedOf(i: number): Seed {
  const h = (k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  return [h(1), h(2), h(3)];
}

/** Where a drop is at `t` seconds, as a share of the frame (0..1, y down): the shader's formula. Near drops (depth 1)
 *  fall faster than far ones (0.4 x); snow sways. */
export function dropAt(seed: Seed, t: number, look: Pick<PrecipOptions, 'kind' | 'speed' | 'wind'>): [number, number] {
  const [sx, sy, z] = seed;
  const speed = look.speed ?? PRECIP_DEFAULTS.speed, wind = look.wind ?? PRECIP_DEFAULTS.wind;
  const v = speed * (look.kind === 'snow' ? 0.2 : 1) * (0.4 + 0.6 * z);
  const fall = sy + t * v;
  const sway = look.kind === 'snow' ? 0.012 * Math.sin(t * 1.3 + sx * 40) : 0;
  const frac = (x: number) => x - Math.floor(x);
  return [frac(sx + fall * wind + sway), frac(fall)];
}

/** The number of drops a look draws (density x 1000, 0 to 20,000). */
export function dropCount(look: Pick<PrecipOptions, 'kind' | 'density'>): number {
  if (look.kind === 'none') return 0;
  return Math.round(Math.min(20, Math.max(0, look.density ?? PRECIP_DEFAULTS.density)) * 1000);
}

/** The precipitation of an hour of weather the caller already has (this package calls no service): snow if more snow
 *  than rain fell, rain from 0.1 mm, none on a dry hour; denser with the amount (2 mm of rain or 0.5 cm of snow in the
 *  hour = the base density, between 0.25 x and 2 x). With no weather (null) the base look stays as it is. */
export function precipForHour(base: PrecipOptions, hour: { rainMm: number | null; snowCm: number | null } | null): PrecipOptions {
  if (!hour || hour.rainMm === null || hour.snowCm === null) return base;
  const snow = hour.snowCm >= 0.05 && hour.snowCm * 10 >= hour.rainMm;
  const rain = !snow && hour.rainMm >= 0.1;
  if (!snow && !rain) return { ...base, kind: 'none' };
  const k = snow ? hour.snowCm / 0.5 : hour.rainMm / 2;
  return { ...base, kind: snow ? 'snow' : 'rain', density: (base.density ?? PRECIP_DEFAULTS.density) * Math.min(2, Math.max(0.25, k)) };
}
