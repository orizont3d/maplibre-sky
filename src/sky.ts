// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The sky and the fog of a MapLibre map from the real Sun: every value is a function of the Sun's altitude at the place
// and moment shown, so a time slider moves the whole sky. The colors are anchors by solar altitude through the day
// and the three twilights, interpolated in between: a drawing of a clear sky (the shape of a Rayleigh daylight sky,
// a deep zenith over a paler horizon that turns amber near sunset, then teal-blue, then night), not a measurement.
import { mixHex, parseHex, smoothstep, toHex } from './color.js';
import { sunState, type LngLatInput } from './sun.js';
import { withDefaults } from './options.js';

/** Zenith, horizon and the haze the distance melts into, at a solar altitude (degrees). Night first. */
const ANCHORS: readonly { alt: number; zenith: string; horizon: string; fog: string }[] = [
  // Night and the three twilights (astronomical to -18, nautical to -12, civil to -6): the fog is the horizon.
  { alt: -18, zenith: '#03060b', horizon: '#060a10', fog: '#060a10' },
  { alt: -12, zenith: '#08121e', horizon: '#0f1b26', fog: '#0f1b26' },
  { alt: -6, zenith: '#0f243a', horizon: '#1d3340', fog: '#1d3340' },
  { alt: -3, zenith: '#16334d', horizon: '#2d4954', fog: '#2d4954' },
  { alt: -2, zenith: '#24476b', horizon: '#5b7682', fog: '#5b7682' },
  // The day: the low anchors deep and warm, the zenith a dusty violet-blue, so the warmth reads up the sky.
  { alt: 0, zenith: '#5d6f9e', horizon: '#f08a45', fog: '#e49a62' },
  { alt: 3, zenith: '#6479a8', horizon: '#f39d55', fog: '#e8aa74' },
  { alt: 6, zenith: '#6886b8', horizon: '#f2b878', fog: '#e2bf98' },
  { alt: 10, zenith: '#6a93c8', horizon: '#e8d3b4', fog: '#d8d0c2' },
  { alt: 15, zenith: '#5a8cc8', horizon: '#d7e3ec', fog: '#cdd8df' },
  { alt: 30, zenith: '#4479be', horizon: '#cfe0ee', fog: '#c6d5e0' },
  { alt: 60, zenith: '#3a6fb8', horizon: '#cadff0', fog: '#c2d3e1' },
];

/** The sky's three colors at a solar altitude, each '#rrggbb'. */
export interface SkyColors {
  /** The color at the zenith (MapLibre's `sky-color`). */
  zenith: string;
  /** The color at the horizon. */
  horizon: string;
  /** The haze the distance melts into (the fog). */
  fog: string
}

/** The sky's colors at a solar altitude (degrees): continuous in the altitude, clamped under -18 and over 60. */
export function skyColors(altitude: number): SkyColors {
  if (!Number.isFinite(altitude)) throw new TypeError(`maplibre-sky: the Sun's altitude is not a number: ${altitude}`);
  const a = Math.max(ANCHORS[0].alt, Math.min(ANCHORS[ANCHORS.length - 1].alt, altitude));
  let i = 1;
  while (i < ANCHORS.length - 1 && ANCHORS[i].alt < a) i++;
  const p = ANCHORS[i - 1], q = ANCHORS[i], t = (a - p.alt) / (q.alt - p.alt);
  return { zenith: mixHex(p.zenith, q.zenith, t), horizon: mixHex(p.horizon, q.horizon, t), fog: mixHex(p.fog, q.fog, t) };
}

/** How much the low Sun warms the whole sky: 1 from just under the horizon to 4 degrees, 0 from 12 degrees up and
 *  from 5 degrees under the horizon down; smooth both ways. The warm horizon then climbs the sky and MapLibre's own
 *  blue atmosphere steps back, so the golden hour is not a noon sky with a warm rim. */
export function goldenWeight(altitude: number): number {
  return (1 - smoothstep(4, 12, altitude)) * smoothstep(-5, -1, altitude);
}

/** The ground's haze without hue: the fog's luminance as a cool-neutral gray, darker as the Sun lowers (x1 from 15
 *  degrees, x0.55 at the horizon and under). */
export function neutralFog(fog: string, altitude: number): string {
  const rgb = parseHex(fog);
  if (!rgb) throw new RangeError(`maplibre-sky: not a hex color: ${fog}`);
  const [r, g, b] = rgb, l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const v = l * (0.55 + 0.45 * smoothstep(0, 15, altitude));
  return toHex([v * 0.97, v, v * 1.04]);
}

/** How the sky's colors are blended on the map. A blend outside 0..1 makes `skyForAltitude` and `skyAt` throw. */
export interface SkyOptions {
  /** MapLibre's atmosphere (the globe's halo) in full day, 0..1; it steps back at the golden hour. Default 0.8. */
  atmosphereBlend?: number;
  /** How far the fog reaches over the ground, 0..1 (MapLibre's `fog-ground-blend`). Default 0.6. */
  fogGroundBlend?: number;
  /** The fog's share of the horizon, 0..1. Default 0.75. */
  horizonFogBlend?: number;
  /** How high the horizon color climbs the sky, 0..1. Default 0.6. */
  skyHorizonBlend?: number;
  /** The ground's haze a neutral gray (the warm horizon kept in the sky only). Default false. */
  neutralFog?: boolean;
}

/** The defaults of `SkyOptions`. */
export const SKY_DEFAULTS: Required<SkyOptions> = { atmosphereBlend: 0.8, fogGroundBlend: 0.6, horizonFogBlend: 0.75, skyHorizonBlend: 0.6, neutralFog: false };

/** A MapLibre sky (assignable to `SkySpecification`, for `map.setSky`), every property set. */
export interface Sky {
  /** The color at the zenith. */
  'sky-color': string;
  /** The color at the horizon. */
  'horizon-color': string;
  /** The haze the distance melts into; a neutral gray with `neutralFog`. */
  'fog-color': string;
  /** How far the fog reaches over the ground, 0..1: `fogGroundBlend`. */
  'fog-ground-blend': number;
  /** The fog's share of the horizon, 0..1: `horizonFogBlend`, moved toward 0.92 by the golden hour (toward 0 with `neutralFog`). */
  'horizon-fog-blend': number;
  /** How high the horizon color climbs the sky, 0..1: `skyHorizonBlend`, moved toward 0.95 by the golden hour. */
  'sky-horizon-blend': number;
  /** MapLibre's atmosphere, 0..1: `atmosphereBlend`, moved toward 0 by the golden hour. */
  'atmosphere-blend': number;
}

const unit = (name: string, v: number) => {
  if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(`maplibre-sky: ${name} must be 0..1, got ${v}`);
  return v;
};

/** The sky for a solar altitude (degrees). Pure. */
export function skyForAltitude(altitude: number, options: SkyOptions = {}): Sky {
  const o = withDefaults(SKY_DEFAULTS, options);
  const blend = unit('atmosphereBlend', o.atmosphereBlend), ground = unit('fogGroundBlend', o.fogGroundBlend);
  const hf = unit('horizonFogBlend', o.horizonFogBlend), sh = unit('skyHorizonBlend', o.skyHorizonBlend);
  const c = skyColors(altitude), g = goldenWeight(altitude);
  return {
    'sky-color': c.zenith,
    'horizon-color': c.horizon,
    'fog-color': o.neutralFog ? neutralFog(c.fog, altitude) : c.fog,
    'fog-ground-blend': ground,
    // With a neutral fog the warm horizon stays the sky's own: the fog's share of it goes as the Sun lowers.
    'horizon-fog-blend': o.neutralFog ? hf * (1 - g) : hf + (0.92 - hf) * g,
    'sky-horizon-blend': sh + (0.95 - sh) * g,
    'atmosphere-blend': blend * (1 - g),
  };
}

/** The sky over a place at a moment: MapLibre's sky and fog from the real Sun there. Pure. */
export function skyAt(date: Date, lngLat: LngLatInput, options: SkyOptions = {}): Sky {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new TypeError('maplibre-sky: skyAt needs a valid Date');
  return skyForAltitude(sunState(date, lngLat).altitude, options);
}
