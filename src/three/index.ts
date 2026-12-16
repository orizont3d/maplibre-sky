// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The Three.js layers: rain and snow, height fog, clouds. Each is a MapLibre custom layer on the map's own context.
export { PrecipLayer, type PrecipLayerOptions } from './precip-layer.js';
export { HeightFogLayer, viewFloor, type HeightFogLayerOptions } from './height-fog-layer.js';
export { CloudLayer, type CloudLayerOptions } from './cloud-layer.js';
export { cloudQuads, cloudTexture, type CloudQuads } from './cloud-sprites.js';
export { cloudSlabs, slabGeometry, type CloudSlabs } from './cloud-slabs.js';
export { fogStack, type FogStack } from './fog-slices.js';
export { eyeOf, sunDirection, type AnimatedLayerOptions } from './common.js';
