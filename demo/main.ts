// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The demo: MapLibre's demo tiles and terrain, the sky of the chosen hour from the real Sun, and the optional rain,
// snow, valley fog and clouds. Everything follows the time slider; nothing calls a weather service.
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { placeTime } from '@orizont3d/astronomy';
import { applySky, mixHex, nightVeil, sunState, type SkyPhase } from '../src/index.js';
import { CloudLayer, HeightFogLayer, PrecipLayer } from '../src/three/index.js';
import { systemReducedMotion } from '@orizont3d/maplibre-three-models';

const CENTER: [number, number] = [11.39, 47.27];
const ZONE = 'Europe/Vienna';

maplibregl.setWorkerUrl(workerUrl);

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json',
  center: CENTER,
  zoom: 11.2,
  pitch: 72,
  bearing: 60,
  maxPitch: 85,
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const date = $<HTMLInputElement>('date'), time = $<HTMLInputElement>('time'), now = $('now'), status = $('status');
const fogBox = $<HTMLInputElement>('fog'), cloudBox = $<HTMLInputElement>('clouds'), veilBox = $<HTMLInputElement>('veil-on');
const stillBox = $<HTMLInputElement>('still'), veil = $('veil');

stillBox.checked = systemReducedMotion();
const precip = new PrecipLayer({ kind: 'none', reducedMotion: stillBox.checked });
const fog = new HeightFogLayer({ density: 0, thickness: 400, falloff: 2.5, aerial: true, sunGlow: 0.5, reducedMotion: stillBox.checked });
const clouds = new CloudLayer({ sky: 'scattered', altitude: 2600, coverage: 0, reducedMotion: stillBox.checked });

const PHASE: Record<SkyPhase, string> = { night: 'Night', blue: 'Blue hour', golden: 'Golden hour', day: 'Day' };
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function update() {
  const minutes = Number(time.value);
  const at = placeTime(`${date.value}T${hhmm(minutes)}`, ZONE);
  const sun = sunState(at, CENTER);
  const sky = applySky(map, at, CENTER);
  const text = `${hhmm(minutes)}: ${PHASE[sun.phase]}, the Sun ${Math.abs(sun.altitude).toFixed(1)} degrees ${sun.altitude >= 0 ? 'above' : 'below'} the horizon`;
  time.setAttribute('aria-valuetext', text);
  now.textContent = text;
  fog.setOptions({ color: sky['fog-color'] });
  fog.setSun(sun.azimuth, sun.altitude);
  clouds.setOptions({ color: mixHex('#ffffff', sky['fog-color'], 0.45) });
  clouds.setSun(sun.azimuth, sun.altitude);
  const v = nightVeil(sun.altitude);
  veil.style.background = v.color;
  veil.style.opacity = veilBox.checked ? String(v.alpha) : '0';
}

map.on('load', () => {
  map.addSource('dem', { type: 'raster-dem', url: 'https://demotiles.maplibre.org/terrain-tiles/tiles.json', tileSize: 256 });
  map.addSource('hillshade', { type: 'raster-dem', url: 'https://demotiles.maplibre.org/terrain-tiles/tiles.json', tileSize: 256 });
  map.addLayer({ id: 'hillshade', type: 'hillshade', source: 'hillshade', paint: { 'hillshade-shadow-color': '#473b24' } });
  map.setTerrain({ source: 'dem', exaggeration: 1.3 });
  map.addLayer(fog);
  map.addLayer(clouds);
  map.addLayer(precip);
  update();
  status.textContent = 'Ready. Move the time slider; the sky follows the real Sun over the valley.';
});

date.addEventListener('change', update);
time.addEventListener('input', update);
veilBox.addEventListener('change', update);
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="precip"]')) {
  r.addEventListener('change', () => { if (r.checked) precip.setOptions({ kind: r.value as 'none' | 'rain' | 'snow', density: r.value === 'snow' ? 2 : 1.5 }); });
}
fogBox.addEventListener('change', () => fog.setOptions({ density: fogBox.checked ? 0.006 : 0 }));
cloudBox.addEventListener('change', () => clouds.setOptions({ coverage: cloudBox.checked ? 0.5 : 0 }));
stillBox.addEventListener('change', () => {
  for (const l of [precip, fog, clouds]) l.setOptions({ reducedMotion: stillBox.checked });
  map.triggerRepaint();
});
