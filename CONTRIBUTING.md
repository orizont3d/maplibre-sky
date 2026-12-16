# Contributing

Thank you for helping. Open an issue first for anything bigger than a small fix.

- Setup: `npm install`, then `npm run build`, `npm test` and `npx tsc --noEmit` must all pass. `npm run demo` starts the demo.
- The core (`src/*.ts`) is pure: no Three.js, no DOM, only types from `maplibre-gl`. The Three.js layers live in `src/three/`.
- Tests run without WebGL: pure functions, and fake maps for the layers.
- Anything that moves is a pure function of the injected clock, and stands still (or hides) with reduced motion. Nothing may flash.
- An unknown value is null, never 0: a fog floor not loaded yet means no fog, not fog at sea level.
- This package calls no service. Weather values come from the caller.
- Text in English (US), with a plain hyphen and no long dashes.
- Sign your commits off (Developer Certificate of Origin): `git commit -s` adds `Signed-off-by: Your Name <you@example.com>`, which says you wrote the change or have the right to submit it under the MIT license.
- Contact for conduct or security matters: alexa@maptheclouds.com.
