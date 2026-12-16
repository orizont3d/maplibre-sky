// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Colors as '#rrggbb', mixed in sRGB (enough for sky gradients). Pure.

/** Red, green and blue channels, 0..255. */
export type RGB = [number, number, number];

/** '#rrggbb' or '#rgb' (with or without '#') to 0..255 channels; null for anything else (a name, rgba()). */
export function parseHex(c: string): RGB | null {
  const h = c.trim().replace('#', '');
  const s = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

/** Channels to '#rrggbb', rounded and clamped. */
export function toHex(c: readonly number[]): string {
  return `#${c.slice(0, 3).map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** `a` toward `b` by `t` (0..1). Throws on a color that is not hex: a wrong input fails loud. */
export function mixHex(a: string, b: string, t: number): string {
  const x = parseHex(a), y = parseHex(b);
  if (!x || !y) throw new RangeError(`maplibre-sky: not a hex color: ${!x ? a : b}`);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/** 0 below `a`, 1 above `b`, smooth in between. */
export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
