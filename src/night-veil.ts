// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// A veil over the map whose opacity follows the Sun: none while the Sun stands `dayAbove` degrees or more over the
// horizon, the full `max` from `nightBelow` degrees under it, smooth between. The map's own colors stay; the frame
// darkens (a page draws it as a colored overlay, or a style as a background layer on top). Pure.
import { withDefaults } from './options.js';

/** Options of `nightVeil` and `nightVeilAlpha`; the defaults are in `NIGHT_VEIL`. */
export interface NightVeilOptions {
  /** The veil's color (a deep night blue). Default '#0b1230'. */
  color?: string;
  /** Its opacity at full night, 0..1. Default 0.45. */
  max?: number;
  /** The Sun's altitude (degrees) above which there is no veil. Default 2. */
  dayAbove?: number;
  /** The Sun's altitude (degrees) below which the veil is full. Default -6. */
  nightBelow?: number;
}

/** The defaults of `NightVeilOptions`. */
export const NIGHT_VEIL: Required<NightVeilOptions> = { color: '#0b1230', max: 0.45, dayAbove: 2, nightBelow: -6 };

/** The veil's opacity for the Sun `altitude` degrees over the horizon (negative under it). */
export function nightVeilAlpha(altitude: number, options: NightVeilOptions = {}): number {
  const o = withDefaults(NIGHT_VEIL, options);
  if (!(o.max > 0)) return 0;
  const t = Math.min(1, Math.max(0, (o.dayAbove - altitude) / Math.max(1e-6, o.dayAbove - o.nightBelow)));
  return o.max * t * t * (3 - 2 * t);
}

/** The veil's color and opacity for an altitude. */
export function nightVeil(altitude: number, options: NightVeilOptions = {}): { color: string; alpha: number } {
  return { color: options.color ?? NIGHT_VEIL.color, alpha: nightVeilAlpha(altitude, options) };
}
