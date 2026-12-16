// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The blue hour: just after sunset the street is in shadow while the tops of the tallest towers still catch the sun.
// A point at height h sees the sun while the horizon's dip from there, about sqrt(2h / R), is larger than the sun's
// depth below the apparent horizon (atmospheric refraction lifts it about 0.57 degrees at the horizon). So above
// h = R x depth^2 / 2 a facade is still sunlit: computed from the real sun and the buildings' heights.
import type { ExpressionSpecification, FilterSpecification, Map as MLMap } from 'maplibre-gl';

const R = 6371000;
/** How much atmospheric refraction lifts the Sun at the horizon, in degrees. */
export const REFRACTION_DEG = 0.57;

/** The height (m) above which a facade still sees the sun at this solar altitude (degrees); 0 while the sun is up for
 *  the street, null once it is too deep for any building (deeper than `maxDepth` degrees under the apparent horizon). */
export function sunlitAbove(altitude: number, maxDepth = 4): number | null {
  const depth = -(altitude + REFRACTION_DEG);
  if (depth <= 0) return 0;
  if (depth > maxDepth) return null;
  const d = (depth * Math.PI) / 180;
  return (R * d * d) / 2;
}

/** Options of `applyBlueHour`. */
export interface BlueHourOptions {
  /** The layer's id. Default 'sky-blue-hour'. */
  id?: string;
  /** The id of the map's vector source with the buildings. */
  source: string;
  /** The buildings' layer in that vector source (`source-layer`); left out, none is set. */
  sourceLayer?: string;
  /** The feature property with the building's height in meters. Default 'render_height' (OpenMapTiles). */
  heightProperty?: string;
  /** The warm light on the lit tops. Default '#e8a865'. */
  color?: string;
  /** Degrees under the apparent horizon past which no building is lit. Default 4. */
  maxDepth?: number;
  /** The layer to insert before. */
  beforeId?: string;
}

/** The map parts this needs (MapLibre's Map has them). */
export type BlueHourMap = Pick<MLMap, 'getLayer' | 'addLayer' | 'removeLayer' | 'getSource' | 'setFilter' | 'setPaintProperty'>;

/** Draws the buildings' parts above the sunlit height again in the warm light, over the map's own extrusion (base =
 *  that height, top = the building's), for the Sun at `altitude` degrees. Removes the layer when no building is lit
 *  (the Sun up for the street, or too deep) or when the map has no source with the id `options.source`. Returns the
 *  sunlit height in meters: 0 while the Sun is up for the street, null when it is too deep or that source is not on the map. */
export function applyBlueHour(map: BlueHourMap, altitude: number, options: BlueHourOptions): number | null {
  const id = options.id ?? 'sky-blue-hour', prop = options.heightProperty ?? 'render_height', color = options.color ?? '#e8a865';
  const above = sunlitAbove(altitude, options.maxDepth ?? 4);
  if (above === null || above === 0 || !map.getSource(options.source)) {
    if (map.getLayer(id)) map.removeLayer(id);
    return above === 0 ? 0 : null;
  }
  const filter = ['>', ['coalesce', ['get', prop], 0], above] as FilterSpecification;
  const height = ['+', ['coalesce', ['get', prop], 0], 0.3] as ExpressionSpecification;
  // A layer drawn from another source (or source layer) cannot be moved to the new one: it is added again.
  const on = map.getLayer(id) as { source?: string; sourceLayer?: string } | undefined;
  if (on && (on.source !== options.source || (on.sourceLayer ?? undefined) !== (options.sourceLayer || undefined))) map.removeLayer(id);
  if (!map.getLayer(id)) {
    map.addLayer({
      id, type: 'fill-extrusion', source: options.source, ...(options.sourceLayer ? { 'source-layer': options.sourceLayer } : {}), filter,
      paint: { 'fill-extrusion-color': color, 'fill-extrusion-base': above, 'fill-extrusion-height': height, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': false },
    }, options.beforeId);
  } else {
    map.setFilter(id, filter);
    map.setPaintProperty(id, 'fill-extrusion-base', above);
    map.setPaintProperty(id, 'fill-extrusion-height', height);
    map.setPaintProperty(id, 'fill-extrusion-color', color);
  }
  return above;
}
