// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Height fog: fog that pools in the valley and thins with height, as a stack of translucent horizontal slices between
// a floor and a top. Each slice's opacity is the fog it stands for (exponential in height, so the bottom slices are the
// thickest), and the depth test lets anything taller than a slice stand out of it. Pure math here.

/** The look of the height fog; the defaults are in `HEIGHT_FOG_DEFAULTS`. */
export interface HeightFogOptions {
  /** Meters above the sea of the fog's floor, or 'auto' = the low ground in view (the valley floor). Default 'auto'. */
  base?: number | 'auto';
  /** Meters from the floor to where the fog is gone. Default 250. */
  thickness?: number;
  /** Fog per meter at the floor (1/m): 0.004 over 250 m covers about 60% of the valley floor with `falloff` 0, about
   *  35% with the default `falloff` 2. Default 0.004. */
  density?: number;
  /** How fast it thins with height: 0 even, 2 most of it in the lower half, 4 a thin sheet on the floor. Default 2. */
  falloff?: number;
  /** The number of slices in the stack. Default 10. */
  slices?: number;
  /** The fog's color. Default '#c6d5e0' (give the sky's fog color for the hour, `skyAt(...)['fog-color']`). */
  color?: string;
  /** The low air in another tone ('' = none): the slices go from `groundColor` at the floor to `color` above. */
  groundColor?: string;
  /** How fast the ground tone gives way to `color` with height. Default 3. */
  groundFalloff?: number;
  /** Each slice's fog by the length of the view's path through its layer, so the far ground, seen at a grazing
   *  angle, melts into the air. Default false. */
  aerial?: boolean;
  /** The fog lit from behind by the Sun (forward scattering), 0 = none. Default 0. */
  sunGlow?: number;
  /** The glow's color. Default a warm sunlight, '#ffc98f'. */
  sunGlowColor?: string;
  /** The lobe's sharpness (higher = tighter around the Sun). Default 6. */
  sunGlowPower?: number;
  /** Meters around the camera kept clear (the data in front stays sharp); 0 = none. Default 0. */
  clearNear?: number;
}

/** The defaults of `HeightFogOptions`. */
export const HEIGHT_FOG_DEFAULTS: Required<HeightFogOptions> = {
  base: 'auto', thickness: 250, density: 0.004, falloff: 2, slices: 10, color: '#c6d5e0', groundColor: '', groundFalloff: 3,
  aerial: false, sunGlow: 0, sunGlowColor: '#ffc98f', sunGlowPower: 6, clearNear: 0,
};

type Column = Pick<Required<HeightFogOptions>, 'thickness' | 'density' | 'falloff'>;

/** The fog per meter at `height` meters above the floor: the floor's density, thinning as exp(-falloff h / thickness),
 *  none above the top or under the floor. Never grows with height. */
export function fogDensityAt(f: Column, height: number): number {
  if (height < 0 || height >= f.thickness) return 0;
  return f.density * Math.exp(-f.falloff * (height / f.thickness));
}

/** The height (above the floor) and the opacity of each slice, bottom first. Through transmittance the opacities add
 *  up to the fog of the whole column: product of (1 - a_i) = exp(-density x the weighted thickness). */
export function fogSlices(f: Column & { slices: number }): { height: number; alpha: number }[] {
  const n = Math.max(1, Math.round(f.slices));
  const dz = f.thickness / n;
  const out: { height: number; alpha: number }[] = [];
  for (let i = 0; i < n; i++) {
    const height = dz * (i + 0.5);
    out.push({ height, alpha: Math.min(0.95, 1 - Math.exp(-dz * fogDensityAt(f, height))) });
  }
  return out;
}

/** The share (0..1) of `groundColor` in the slice at `height` meters above the floor; 0 without one. */
export function groundTint(f: { thickness: number; groundColor?: string; groundFalloff?: number }, height: number): number {
  if (!f.groundColor) return 0;
  return Math.min(1, Math.exp(-Math.max(0, f.groundFalloff ?? 3) * Math.max(0, height) / Math.max(1, f.thickness)));
}

/** The fog's floor from ground samples: the 10th percentile (the valley floor, not a single pit); null without any
 *  known sample (a ground not loaded is not a floor at 0). */
export function autoBase(samples: readonly (number | null)[]): number | null {
  const s = samples.filter((v): v is number => v !== null && Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.1))];
}

/** How much of a light at `z` meters above the floor shows through the fog above it (1 = all). */
export function fogTransmittance(f: Column, z: number): number {
  if (z >= f.thickness) return 1;
  const k = f.falloff / f.thickness;
  const from = Math.max(0, z);
  const column = k > 0 ? (f.density / k) * (Math.exp(-k * from) - Math.exp(-k * f.thickness)) : f.density * (f.thickness - from);
  return Math.exp(-column);
}

/** The slice's opacity seen along a view whose direction's vertical share is `mu` (|cos| of the angle from the
 *  vertical): 1 - (1 - alpha)^(1 / mu), floored at mu 0.03 and capped at 0.95 as the slices are. The GLSL twin is in
 *  the fog's shader. */
export function aerialAlpha(alpha: number, mu: number): number {
  const m = Math.max(0.03, Math.min(1, Math.abs(mu)));
  return Math.min(0.95, 1 - Math.pow(1 - Math.min(0.95, alpha), 1 / m));
}

/** The forward-scattering gain looking at `cosToSun` (the cosine between the view and the Sun's direction): a tight
 *  lobe around the Sun over a broad one. */
export function sunGlow(cosToSun: number, glow: number, power: number): number {
  const c = Math.max(0, cosToSun);
  return glow * (0.65 * Math.pow(c, power) + 0.35 * Math.pow(c, Math.max(1, power / 4)));
}
