// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The core: no Three.js, no DOM. The Three layers are in '@orizont3d/maplibre-sky/three'.
export { mixHex, parseHex, smoothstep, toHex, type RGB } from './color.js';
export { lngLatOf, PHASE_LIMITS, skyPhase, sunState, sunStateOf, type LngLatInput, type SkyPhase, type SunState } from './sun.js';
export { goldenWeight, neutralFog, SKY_DEFAULTS, skyAt, skyColors, skyForAltitude, type Sky, type SkyColors, type SkyOptions } from './sky.js';
export { applySky, type SkyMap } from './apply.js';
export { NIGHT_VEIL, nightVeil, nightVeilAlpha, type NightVeilOptions } from './night-veil.js';
export { applyBlueHour, REFRACTION_DEG, sunlitAbove, type BlueHourMap, type BlueHourOptions } from './blue-hour.js';
export { dropAt, dropCount, PRECIP_DEFAULTS, precipForHour, seedOf, type PrecipKind, type PrecipOptions, type Seed } from './precip.js';
export {
  aerialAlpha, autoBase, fogDensityAt, fogSlices, fogTransmittance, groundTint, HEIGHT_FOG_DEFAULTS, sunGlow, type HeightFogOptions,
} from './height-fog.js';
export {
  CELL_M, CLOUD_DEFAULTS, cloudLook, cloudsAround, deckVeil, hash, shadowOffset, SKIES, type Cloud, type CloudLook, type CloudOptions, type CloudSky,
} from './clouds.js';
