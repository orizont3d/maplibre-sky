# @orizont3d/maplibre-sky

The sky and the weather on a MapLibre map by the hour and the place: the sky and fog colors from the real Sun, plus optional Three.js rain, snow, clouds and valley fog.

**Live demo:** https://orizont3d.github.io/maplibre-sky/

Works with MapLibre GL JS. Not affiliated with or endorsed by the MapLibre project.
Part of the Orizont family, the open engine behind MapTheClouds Map Stories, by MapTheClouds.
Extracted from the Orizont engine (https://github.com/orizont3d/orizont).

## Install

```sh
npm install @orizont3d/maplibre-sky maplibre-gl three
```

`maplibre-gl` (5 or 6) and `three` (0.170 or later) are peer dependencies. The core (`@orizont3d/maplibre-sky`) never imports Three.js; only the layers (`@orizont3d/maplibre-sky/three`) do. The package depends on `@orizont3d/astronomy` (the Sun) and `@orizont3d/maplibre-three-models` (the layers' frame and renderer).

## Example

```js
import { Map } from 'maplibre-gl';
import { applySky, sunState } from '@orizont3d/maplibre-sky';
import { PrecipLayer, HeightFogLayer } from '@orizont3d/maplibre-sky/three';

const map = new Map({ container: 'map', style: 'https://demotiles.maplibre.org/style.json', center: [11.39, 47.27], zoom: 11, pitch: 70 });
const rain = new PrecipLayer({ kind: 'rain', density: 1.5 });
const fog = new HeightFogLayer({ density: 0.006 });
map.on('load', () => {
  map.addLayer(fog); map.addLayer(rain);
  const at = new Date('2026-06-21T18:40:00Z'), place = [11.39, 47.27];
  const sky = applySky(map, at, place);               // map.setSky(skyAt(at, place))
  const sun = sunState(at, place);
  fog.setOptions({ color: sky['fog-color'] });
  fog.setSun(sun.azimuth, sun.altitude);
});
```

## API

### The sky (pure, no Three.js)

- `skyAt(date, lngLat, options?) -> Sky`: MapLibre's sky for the Sun at that place and moment. The result has every property of a `SkySpecification` (`sky-color`, `horizon-color`, `fog-color`, `fog-ground-blend`, `horizon-fog-blend`, `sky-horizon-blend`, `atmosphere-blend`) and goes straight into `map.setSky`. A pure function: the same input always gives the same sky; it is continuous in time (no jump at sunset).
- `applySky(map, date, lngLat?, options?)`: sets it on the map (the map's center by default) and returns it.
- `skyForAltitude(altitude, options?)`, `skyColors(altitude)`: the same from the Sun's altitude in degrees.
- `sunState(date, lngLat)`: `{ altitude, azimuth, phase, day, night, golden }`. `skyPhase(altitude)`: `'night'` under -6 degrees, `'blue'` from -6 to -4, `'golden'` from -4 to +6, `'day'` above.
- Options: `atmosphereBlend` (0.8), `fogGroundBlend` (0.6), `horizonFogBlend` (0.75), `skyHorizonBlend` (0.6), `neutralFog` (false: the ground haze a gray, the warm color kept in the sky).
- `nightVeil(altitude, { color, max, dayAbove, nightBelow }?)`: the color and opacity of an overlay that darkens the map at night.
- `sunlitAbove(altitude)`: the height in meters above which buildings still catch the Sun after sunset. `applyBlueHour(map, altitude, { source, sourceLayer?, heightProperty? })` draws those tops in a warm light as a `fill-extrusion` layer.
- `lngLat` is `[lng, lat]` or `{ lng, lat }`. Wrong input (an invalid date, a latitude over 90, a blend outside 0..1) throws.

### The layers (`@orizont3d/maplibre-sky/three`)

Each is a MapLibre `CustomLayerInterface` drawn in the map's own WebGL context, with `setOptions(partial)`. Every layer takes `clock` (`{ now(): number }` in seconds; `ManualClock` from `@orizont3d/maplibre-three-models` for video export) and `reducedMotion` (`'auto'` follows `prefers-reduced-motion`, or `true` / `false`).

| Layer | Options | |
| --- | --- | --- |
| `PrecipLayer` | `kind` (`'none'`, `'rain'`, `'snow'`), `density` (thousands of drops, 1.5), `speed`, `wind`, `opacity`, `color`, `size` (CSS px), `whenReduced` (`'still'` or `'hide'`) | Screen space, on top of the map. Every drop is placed by a fixed seed and the clock: the same `t` gives the same frame. `precipForHour(look, { rainMm, snowCm })` turns weather you already have into a look. |
| `HeightFogLayer` | `density` (1/m at the floor, 0.004), `thickness` (250 m), `falloff` (2), `slices` (10), `base` (`'auto'` = the low ground in view, or meters), `color`, `groundColor`, `aerial`, `sunGlow`, `clearNear`, `radius`, `ease` | Fog that pools in the valley and thins with height, depth-tested against the terrain. `setSun(azimuth, altitude)` for the glow toward the Sun. A density change eases over `ease` seconds (at once with reduced motion). |
| `CloudLayer` | `style` (`'sprites'` or `'slabs'`), `sky` (`'clear'`, `'fair'`, `'scattered'`, `'broken'`, `'overcast'`), `coverage`, `altitude`, `thickness`, `drift` (m/s), `wind` (degrees, where it blows to), `opacity`, `color`, `shadows`, `size`, `texture` | A field seeded per 4 km cell, drifting with the wind, with shadows along the Sun (`setSun`). The view whitens when the camera is inside the deck. |

The pure parts of the layers are exported from the core too: `dropAt`, `seedOf`, `fogSlices`, `fogDensityAt`, `fogTransmittance`, `cloudsAround`, `shadowOffset`, `deckVeil`, `cloudLook`.

## Accessibility

- With reduced motion (the system setting, or `reducedMotion: true`) the rain and snow stand still (or are hidden, `whenReduced: 'hide'`), the clouds stop drifting and the fog appears without easing. Offer your visitors a switch for it as well (WCAG 2.2.2); the demo has one.
- Nothing flashes (WCAG 2.3.1): there is no lightning, and no brightness pulses; the drops move, their opacity is fixed.
- The sky is decoration. If the hour matters to your readers, say it in text too (the demo announces the time, the phase of the light and the Sun's height in a live region).

Errors: a wrong argument throws at once, a `TypeError` for the wrong kind (a missing id, not a number, not a place) and a `RangeError` for a value not allowed (out of range, an unknown name); a missing 2D canvas is an `Error`. Every message starts with `maplibre-sky:`.

## Limits

- The sky colors are a drawing of a clear sky by the Sun's altitude, not a physical or measured sky. Clouds do not change the sky color.
- No weather service is called. The tool takes what you give it (rain amount, cloud cover); "real" weather is up to your data.
- The fog and the clouds are drawn on the Mercator projection; they are hidden while the globe is shown. The rain and snow draw on both.
- The fog's auto floor reads the terrain in view: until those tiles load there is no fog. On a map without terrain the floor is 0 m.
- Clouds are flat sprites or plates, not volumetric; at most 80 within 14 km of the view.

## Browser support

The browsers MapLibre GL JS 5 and 6 support: recent Chrome, Edge, Firefox and Safari, desktop and mobile, with WebGL 2. The core (`@orizont3d/maplibre-sky`: the sky and fog values, the night veil) needs no WebGL and runs in Node 20 or newer too; the cloud layer draws its texture on a 2D canvas unless you give it one.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the checks a change must pass and the sign-off. Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security issues privately as in [SECURITY.md](SECURITY.md).

## License

MIT, Copyright (c) 2026 Alexa Cristina (MapTheClouds). See THIRD_PARTY.md.
