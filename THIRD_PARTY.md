# Third-party notes

The code of this package is original work, MIT. No third-party source code is copied into it.

| Source | License | What is used |
| --- | --- | --- |
| suncalc (through `@orizont3d/astronomy`) | BSD-2-Clause | The Sun's position, as a dependency of the family package. |
| three.js | MIT | Imported at run time from the `three` peer dependency; not copied. |
| MapLibre GL JS | BSD-3-Clause | Imported from the `maplibre-gl` peer dependency (types only in the core). |
| Contributor Covenant 2.1 | CC BY 4.0 | The text of CODE_OF_CONDUCT.md. |
| MapLibre demo tiles and terrain (demo only) | see https://demotiles.maplibre.org | The demo's style and DEM tiles, loaded at run time; the elevation data is AW3D30 by JAXA, credited on the map. |

Left out on purpose: no textures, models or data files ship with the package (the cloud texture is drawn in code at run time). No night-lights imagery or weather service is used.
