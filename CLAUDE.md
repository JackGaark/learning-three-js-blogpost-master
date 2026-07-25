# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Svelte 5 + Three.js single-page app that recreates the NYT "3-D View of the Yield Curve" chart (originally a Bocoup blog-post demo by Sue Lockwood, since rewritten). It renders 2005–2015 U.S. Treasury yield data as a 3D terrain surface, wrapped in NYT-style article chrome with a 4-step narrative that drives the camera.

## Running

```
pnpm install
pnpm dev        # Vite dev server on http://localhost:5173
pnpm build      # production build to dist/
pnpm preview    # serve the production build
pnpm test       # Vitest (src/lib/surface.test.js)
```

## Architecture

Three layers, deliberately separated:

- **`src/lib/`** — framework-free Three.js code. `yieldCurve.js` exports `createYieldCurve(container, data) → { setView, resize, render, dispose }` plus the `GRAPH`/`PALETTE`/`LABELS` constants; it owns the scene, camera, OrbitControls, bounding grids, column lines, and label sprites. `surface.js` is the pure data→geometry transform (`buildSurfaceAttributes`), unit-tested in `surface.test.js`.
- **`src/components/`** — Svelte 5 components (runes). `Scene.svelte` mounts/disposes the Three.js scene and reacts to a `view` prop; `CameraButtons`, `StoryPlacard`, `Dots` are the interactive chrome; `Masthead`, `Headline`, `Credit` are static. CSS is scoped per component; global tokens/resets live in `src/app.css`.
- **`src/App.svelte`** — composition + shared state: `view` (camera preset) and `step` (story step). A `$effect` maps `step → view`; camera pills write `view` directly without changing `step`.

Key invariants (violating these desyncs the render from the data):

- **Grid shape.** The terrain is an 11×2406-vertex grid (`COLS`/`ROWS` in `yieldCurve.js`), equivalent to the legacy `PlaneGeometry(1000, 2405, 10, 2405)`. `public/2005-2015.json` has 27566 rows `[x, y, value]` but only the first 26466 are used — the truncation is deliberate and load-bearing.
- **Null values** (323 rows) must become `z = 0` and color index 0, never NaN — a NaN-bounded mesh gets frustum-culled and the surface vanishes.
- **Mappings.** `z = value * 100`; color = `PALETTE[round(value * 4)]` (clamped). The first x-column's polyline is black; the rest are white.
- **Rendering is on-demand,** not a render loop: drawing happens in `render()` on the OrbitControls `change` event, resize, and view changes. The RAF loop only pumps `controls.update()`. New animation must call `render()` itself.
- **Camera presets** in `yieldCurve.js` were captured from the live original app: perspective is an aerial hero pose; top `(0, 165000, 69000)` and side `(0, 0, 174000)` use a dynamic fov (`2·atan(innerHeight/70000)` degrees) with `far = 1e6`.
- **Dispose.** `Scene.svelte` calls `dispose()` on teardown (frees geometries/materials/textures/renderer, cancels the RAF). Keep this wired or Vite HMR exhausts WebGL contexts.

## Verification

`baseline/` holds reference screenshots (perspective/top/side) captured from the pre-rewrite app; visual changes should be compared against them. There is no CI — run `pnpm test` and eyeball the three views.
