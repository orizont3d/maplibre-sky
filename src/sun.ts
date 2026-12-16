// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Where the Sun is for a place and a moment, and what that means for the sky: the phase of the light (day, golden
// hour, blue hour, night) and smooth weights for mixing looks. The position comes from @orizont3d/astronomy.
import { sunPosition } from '@orizont3d/astronomy';
import { smoothstep } from './color.js';

/** A place: [lng, lat] or { lng, lat }. */
export type LngLatInput = readonly [number, number] | { lng: number; lat: number };

/** [lng, lat] of a place; throws on a place that is not one (a wrong input fails loud). */
export function lngLatOf(p: LngLatInput): [number, number] {
  const ll: [number, number] = Array.isArray(p) ? [p[0], p[1]] : [(p as { lng: number }).lng, (p as { lat: number }).lat];
  if (!Number.isFinite(ll[0]) || !Number.isFinite(ll[1]) || Math.abs(ll[1]) > 90) throw new TypeError(`maplibre-sky: not a place: ${JSON.stringify(p)}`);
  return ll;
}

/** The light of the hour, by the Sun's altitude: night under -6 degrees (past civil twilight), the blue hour from -6
 *  to -4, the golden hour from -4 to +6, day above. */
export type SkyPhase = 'night' | 'blue' | 'golden' | 'day';

/** The Sun's altitudes (degrees) where the phase changes: night under `night`, blue under `blue`, golden under `golden`. */
export const PHASE_LIMITS = { night: -6, blue: -4, golden: 6 } as const;

/** The phase of the light for the Sun at `altitude` degrees (see `SkyPhase`). */
export function skyPhase(altitude: number): SkyPhase {
  if (altitude < PHASE_LIMITS.night) return 'night';
  if (altitude < PHASE_LIMITS.blue) return 'blue';
  if (altitude < PHASE_LIMITS.golden) return 'golden';
  return 'day';
}

/** Where the Sun is, the phase of the light, and three weights (0..1) for mixing the looks of the hour. */
export interface SunState {
  /** Degrees above the horizon (negative under it). */
  altitude: number;
  /** Degrees from north, clockwise, 0..360. */
  azimuth: number;
  /** The phase of the light, from `skyPhase(altitude)`. */
  phase: SkyPhase;
  /** 0 at night, 1 in full day (smooth from 6 to 18 degrees). */
  day: number;
  /** 0 by day, 1 at night (smooth from -2 down to -10 degrees). */
  night: number;
  /** What is left between: the low, warm Sun. day + night + golden = 1. */
  golden: number;
}

/** The Sun's state for an altitude and an azimuth (degrees). Pure. */
export function sunStateOf(altitude: number, azimuth: number): SunState {
  const day = smoothstep(6, 18, altitude);
  const night = 1 - smoothstep(-10, -2, altitude);
  return { altitude, azimuth, phase: skyPhase(altitude), day, night, golden: Math.max(0, 1 - day - night) };
}

/** The Sun at a place and moment. */
export function sunState(date: Date, lngLat: LngLatInput): SunState {
  const [lng, lat] = lngLatOf(lngLat);
  const p = sunPosition(date, [lng, lat]);
  return sunStateOf(p.altitude, p.azimuth);
}
