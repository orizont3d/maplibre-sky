# Browser testing

What to check by hand in the demo (`npm run demo`, then open the address it prints). Each release or change adds a section.

## The Sun from one place argument

1. The panel shows the same phase and Sun height as before for the same time (at the start: "Golden hour", about 6 degrees up; at 12:30 about 64 degrees). A wrong order of longitude and latitude would put the Sun far off: the sky colors must not change from the last check.

## US English names; layers removed and added again draw once

1. Every public name is now in US English (`center`, `meters`, `color`, ...). The demo opens exactly as before: same place, same view, same colors and controls; the DevTools console shows no errors.
2. The fog, clouds, night veil and "still" checkboxes behave as before. A layer removed and added again is not reachable from the demo; the unit tests cover it.

## 0.1.0: first release

1. The map opens over the Inn valley near Innsbruck, tilted, with the hillshade and the terrain. At the start (21 June, 20:30) the panel says "Golden hour" and the Sun about 6 degrees up; the horizon is warm. Move the slider to 12:30: "Day", the Sun about 64 degrees up, a blue sky paler at the horizon.
2. Drag the time slider slowly from 18:00 to 22:30: the horizon turns warm (golden hour), then teal-blue (blue hour), then dark (night, from the Sun 6 degrees under the horizon). No jump in color at any step, including at sunset. The panel text follows (time, phase, the Sun's height).
3. "Darken the map at night": the map darkens smoothly after sunset; off, the map keeps its colors. Back to midday: no veil.
4. Precipitation "Rain": thin slanted streaks fall over the whole map; "Snow": soft round flakes fall slower and sway; "None": nothing. Nothing flashes or pulses in brightness at any time.
5. "Stop the motion": the drops and flakes stand still where they are; the clouds stop drifting. Off again: they move. With the system setting "reduce motion" on, the demo starts with the box ticked and everything still.
6. "Valley fog": the fog fades in over about 1.5 s (at once with the motion stopped), lies in the valley, thins up the slopes; the peaks stand out of it. Its color follows the hour (pale by day, warm at sunset, dark blue at night). Pan to another valley: once the terrain there loads the fog sits on its floor (no fog at sea level under the relief, no fog hanging in the air).
7. "Clouds": soft clouds at about 2,600 m drift slowly; by day their shadows lie on the ground, away from the Sun; at a low Sun (under 2 degrees) no shadows. Their color darkens with the sky at night.
8. Pitch the camera down into the cloud deck (zoom in on a high peak with clouds on): the view whitens softly inside the deck, never fully white.
9. Keyboard only: Tab reaches the date, the slider (arrow keys move it by 5 minutes, the screen reader reads the time and the phase), the radio buttons (arrows), the checkboxes (Space). The focus ring is visible on each.
10. Rotate, pitch and zoom: rain stays on screen, fog and clouds stay in place on the ground. Zoom out to the whole world (the globe is not used in this demo): nothing breaks.
11. DevTools console: no errors or warnings from the layers. Lighthouse accessibility: no issues on the panel; axe: 0 serious.
