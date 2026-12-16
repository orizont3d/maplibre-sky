# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-25

First public release.

### Added

- `skyAt(date, lngLat)`: MapLibre's sky and fog (`map.setSky`) from the real Sun at a place and moment, continuous through day, golden hour, blue hour and night. `skyForAltitude`, `skyColors`, `sunState`, `skyPhase` for the parts.
- `applySky(map, date, lngLat?)`: sets it on a map.
- `nightVeil`: an overlay's color and opacity by the Sun. `sunlitAbove` and `applyBlueHour`: the tops of tall buildings still lit after sunset.
- `PrecipLayer`: rain and snow in screen space, deterministic on an injectable clock, still or hidden with reduced motion. `precipForHour` turns the caller's rain and snow amounts into a look.
- `HeightFogLayer`: valley fog thinning with height, on the low ground in view, depth-tested against the terrain.
- `CloudLayer`: soft sprites or low-poly plates at cloud height, drifting with the wind, with shadows along the Sun.

[0.1.0]: https://github.com/orizont3d/maplibre-sky/releases/tag/v0.1.0
