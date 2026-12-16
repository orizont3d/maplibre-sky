// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Putting the sky on a map: one call per moment (a time slider, a story's clock), nothing kept between calls.
import type { Map as MLMap } from 'maplibre-gl';
import { skyAt, type Sky, type SkyOptions } from './sky.js';
import type { LngLatInput } from './sun.js';

/** The map parts this needs (MapLibre's Map has them). */
export type SkyMap = Pick<MLMap, 'setSky' | 'getCenter'>;

/** Sets the map's sky and fog for the Sun at `date` over `lngLat` (default: the map's current center) and returns it. */
export function applySky(map: SkyMap, date: Date, lngLat?: LngLatInput, options: SkyOptions = {}): Sky {
  const sky = skyAt(date, lngLat ?? map.getCenter(), options);
  map.setSky(sky);
  return sky;
}
