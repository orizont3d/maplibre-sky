// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Clouds: a field of soft flat sprites at cloud height, seeded per 4 km cell so the same place and moment always give
// the same sky (a video export is a pure function of time), drifting with the wind from the clock, and their shadows on
// the ground, cast along the Sun. The math lives here; the Three layer draws them.

/** A named sky, from clear to overcast; its values are in `SKIES`. */
export type CloudSky = 'clear' | 'fair' | 'scattered' | 'broken' | 'overcast';

/** The look of the cloud field; the defaults are in `CLOUD_DEFAULTS`. */
export interface CloudOptions {
  /** Soft flat sprites, or flat low-poly plates (a toy-town look). Default 'sprites'. */
  style?: 'sprites' | 'slabs';
  /** A named sky in one word: it fills coverage, opacity, size and thickness, unless set here too. */
  sky?: CloudSky;
  /** Share of the 4 km cells that carry a cloud, 0..1. Default 0.4. */
  coverage?: number;
  /** Meters above the sea of the middle of the cloud deck. Default 1500. */
  altitude?: number;
  /** The deck's depth in meters: the clouds' heights spread over it. Default 600. */
  thickness?: number;
  /** Meters per second the clouds move along the wind. Default 3. */
  drift?: number;
  /** The wind's direction: degrees from north, clockwise, where it blows TO. Default 250. */
  wind?: number;
  /** 0..1. Default 0.5. */
  opacity?: number;
  /** The clouds' color. Default '#ffffff' (give a sky tint for the hour if you like). */
  color?: string;
  /** The strength of their shadows on the ground, 0..1 (0 = none). Default 0.4. */
  shadows?: number;
  /** Typical width of a cloud, meters. Default 1200. */
  size?: number;
}

/** The full look of the clouds: every option set, the named sky resolved (see `cloudLook`). */
export type CloudLook = Required<Omit<CloudOptions, 'sky'>>;

/** The defaults of `CloudOptions`, before a named sky. */
export const CLOUD_DEFAULTS: CloudLook = { style: 'sprites', coverage: 0.4, altitude: 1500, thickness: 600, drift: 3, wind: 250, opacity: 0.5, color: '#ffffff', shadows: 0.4, size: 1200 };

/** The named skies (the amounts of the WMO oktas, roughly: fair 1-2, scattered 3-4, broken 5-7, overcast 8). */
export const SKIES: Record<CloudSky, Pick<CloudLook, 'coverage' | 'opacity' | 'size' | 'thickness'>> = {
  clear: { coverage: 0.08, opacity: 0.35, size: 900, thickness: 300 },
  fair: { coverage: 0.3, opacity: 0.55, size: 1300, thickness: 500 },
  scattered: { coverage: 0.5, opacity: 0.6, size: 1500, thickness: 600 },
  broken: { coverage: 0.75, opacity: 0.7, size: 1900, thickness: 800 },
  overcast: { coverage: 1, opacity: 0.85, size: 2600, thickness: 1000 },
};

/** The full look: the defaults, then the named sky, then the values given (the numbers win over the word). */
export function cloudLook(o: CloudOptions = {}): CloudLook {
  const given = Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== 'sky' && v !== undefined));
  return { ...CLOUD_DEFAULTS, ...(o.sky ? SKIES[o.sky] : {}), ...given } as CloudLook;
}

/** The side of a cloud cell, in meters: each cell carries at most one cloud. */
export const CELL_M = 4000;

/** A stable 0..1 number for an integer cell and a salt (the same cell always gives the same cloud). */
export function hash(i: number, j: number, salt = 0): number {
  let h = (i * 374761393 + j * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One cloud of the field, from `cloudsAround`. */
export interface Cloud {
  /** Local meters east, in the frame of `cloudsAround`'s `cx`. */
  x: number;
  /** Local meters north, in the frame of `cloudsAround`'s `cy`. */
  y: number;
  /** Meters above the sea: the deck's `altitude`, give or take half its `thickness`. */
  alt: number;
  /** Width in meters: 0.6 to 1.4 times the look's `size`. */
  size: number;
  /** 0.7 to 1 times the look's `opacity`. */
  opacity: number;
  /** Turn around the vertical, in radians, 0..2 pi. */
  rotation: number;
  /** A fixed 0..1 number of the cloud's cell, for its shape. */
  seed: number
}

/** The clouds within `radius` meters of (cx, cy) (local meters, x east, y north) at `t` seconds: one per cell that the
 *  coverage picks, drifted with the wind and wrapped inside its cell so the field never empties. */
export function cloudsAround(cx: number, cy: number, radius: number, t: number, p: CloudLook): Cloud[] {
  if (p.coverage <= 0) return [];
  const out: Cloud[] = [];
  const w = (p.wind * Math.PI) / 180;
  const dx = Math.sin(w) * p.drift * t, dy = Math.cos(w) * p.drift * t;
  const i0 = Math.floor((cx - radius) / CELL_M), i1 = Math.floor((cx + radius) / CELL_M);
  const j0 = Math.floor((cy - radius) / CELL_M), j1 = Math.floor((cy + radius) / CELL_M);
  const wrap = (v: number) => ((v % CELL_M) + CELL_M) % CELL_M;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    if (hash(i, j, 1) > p.coverage) continue;
    const x = i * CELL_M + wrap(hash(i, j, 2) * CELL_M + dx), y = j * CELL_M + wrap(hash(i, j, 3) * CELL_M + dy);
    if (Math.hypot(x - cx, y - cy) > radius) continue;
    out.push({ x, y, alt: p.altitude + (hash(i, j, 4) - 0.5) * p.thickness, size: p.size * (0.6 + 0.8 * hash(i, j, 5)), opacity: p.opacity * (0.7 + 0.3 * hash(i, j, 6)), rotation: hash(i, j, 7) * Math.PI * 2, seed: hash(i, j, 8) });
  }
  return out;
}

/** Where a cloud `height` meters over the ground puts its shadow, along the Sun (local meters); null with the Sun
 *  under 2 degrees (no shadow drawn, rather than one stretched to the horizon). */
export function shadowOffset(sunAzimuth: number, sunAltitude: number, height: number): [number, number] | null {
  if (sunAltitude <= 2) return null;
  const az = (sunAzimuth * Math.PI) / 180, el = (sunAltitude * Math.PI) / 180;
  const d = height / Math.tan(el);
  // The shadow falls away from the Sun: opposite to its azimuth.
  return [-Math.sin(az) * d, -Math.cos(az) * d];
}

/** How much the view whitens (0..1) with the camera `camZ` meters above the sea inside a deck centered at `altitude`,
 *  `thickness` thick, of `coverage` 0..1. Soft at the deck's two faces (a fifth of the thickness, at least 80 m), never
 *  fully opaque, so the map is always seen through it. */
export function deckVeil(camZ: number, altitude: number, thickness: number, coverage: number): number {
  if (coverage <= 0 || thickness <= 0) return 0;
  const half = thickness / 2, soft = Math.max(80, thickness * 0.2);
  const inside = Math.min(1, Math.max(0, (half + soft - Math.abs(camZ - altitude)) / soft));
  return Math.min(0.9, inside * inside * (3 - 2 * inside) * (0.25 + 0.65 * Math.min(1, coverage)));
}
