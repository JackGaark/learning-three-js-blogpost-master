# Design: Remove jQuery, port the yield-curve demo to Svelte 5 + modern Three.js

**Date:** 2026-07-24
**Status:** Approved (pending spec review)

## Goal

Replace the jQuery + vendored-r70-Three.js single-page demo with a Svelte 5
(runes) app built by Vite, running against the modern `three` npm package. The
rendered output — the 3D yield-curve terrain and its surrounding NYT-style
article chrome — must match the current version. Three baseline screenshots
(`baseline/perspective.png`, `baseline/top.png`, `baseline/side.png`) captured
from the current build are the regression oracle.

## Scope

Full port. jQuery is removed entirely. Every part of the page becomes Svelte:
the 3D scene, the camera pills, the narrative placard, the dots nav. The inline
vanilla-JS stepper and the jQuery camera bridge are replaced by Svelte `$state`
+ `$effect`.

Out of scope: changing the data, the copy, the visual design, or the camera
framings. This is a like-for-like migration, not a redesign.

## Stack decisions

- **Vite + Svelte 5**, plain Vite (not SvelteKit). Single static page; no
  routing or SSR. Build output stays static-deployable.
- **`three` from npm** (modern). The r70 API in the current `js/main.js` does
  not exist in modern Three.js, so the rendering code is genuinely rewritten,
  not copied.
- **Dropped:** jQuery, `Detector.js`, `Stats.js` (FPS meter),
  `CSS3DRenderer.js`, `TrackballControls.js`. All either unused or replaceable.
- WebGL support: a `try/catch` around renderer creation shows a fallback
  message instead of `Detector.js`.

## Architecture — three layers

### 1. `src/lib/yieldCurve.js` — framework-free scene module

A single factory:

```js
export function createYieldCurve(container, data) {
  // build renderer, scene, camera, OrbitControls, terrain, grids, labels
  return { setView, resize, dispose };
}
```

- No Svelte, no jQuery, no DOM chrome. Owns everything Three.js.
- `setView(name)` where `name ∈ {'perspective','top','side'}` reproduces the
  three camera presets currently in `main.js`'s jQuery click handler.
- `resize()` recomputes aspect + renderer size (replaces `onWindowResize`).
- `dispose()` frees geometries, materials, textures, controls, and the
  renderer, and removes the canvas. Wired to component teardown so Vite HMR
  does not exhaust the WebGL context budget.
- Rendering stays on-demand (render on `OrbitControls 'change'`, on resize, on
  view change) — matching current behavior. `animate()` only calls
  `controls.update()`.

### 2. Svelte components

- **`Scene.svelte`** — renders the canvas container div. `onMount`: fetch
  `2005-2015.json`, call `createYieldCurve`, add resize listener. `onDestroy`:
  remove listener, call `dispose()`. Receives the current `view` as a prop and
  calls `curve.setView(view)` via `$effect`.
- **`CameraButtons.svelte`** — the Top / Side / Perspective pills. Emits the
  chosen view upward (bindable prop or callback).
- **`StoryPlacard.svelte`** — heading, "Step N of 4", step body copy, Back/Next
  buttons.
- **`Dots.svelte`** — the four step dots (tablist).
- **`Masthead.svelte`**, **`Headline.svelte`**, **`Credit.svelte`** — static
  chrome (may be inlined into `App.svelte` if trivially small).
- **`App.svelte`** — composes everything; holds shared state.

### 3. State (runes, in `App.svelte`)

```js
let view = $state('perspective'); // current camera preset
let step = $state(0);             // current story step (0..3)
```

- Story steps are a static array `[{ view, html }, ...]` (the 4 entries
  currently inline in index.html).
- `$effect`: when `step` changes, set `view = steps[step].view`.
- `CameraButtons` sets `view` directly (a manual pill click changes the camera
  without changing the story step, matching current behavior where clicking a
  pill just re-frames).
- `Scene` reacts to `view` and calls `setView`.

This replaces the jQuery `jQuery('#'+camId).trigger('click')` bridge with plain
reactive data flow.

## Three.js modernization details (r70 → modern)

These are the execution landmines; each must be verified against the baseline.

1. **Geometry.** `THREE.Geometry` → `BufferGeometry`. The terrain is a plane
   grid; build `position` and per-vertex `color` `Float32BufferAttribute`s.
   Surface material: `MeshBasicMaterial({ side: DoubleSide, vertexColors: true })`.
2. **Vertex order.** Legacy and modern `PlaneGeometry(w, d, 10, 2405)` are both
   row-major (iy outer, ix inner, y negated), so `realData[i]` maps to vertex
   `i` directly. Confirm against the baseline after first render; if the terrain
   is scrambled, this mapping is the cause.
3. **Null values (323 rows).** Old code set `vertex.z = "null"` → NaN, which
   happened to render. Modern frustum culling makes a NaN-bounded mesh vanish.
   Fix: null → `z = 0` and color index `0` (lightest blue, `#eef4f8`) — matches
   what the baseline shows for those cells. Do NOT rely on NaN.
4. **Height + color mapping** (unchanged formulas): `z = value * 100`;
   `color = colors[Math.round(value * 4)]` from the 22-entry palette.
5. **Grid lines.** Per-column polylines built with `THREE.Line + LinePieces` →
   `LineSegments` (or `Line` per column). The `x === -500` column stays black;
   the rest white. Same rotations/offsets.
6. **Bounding grids.** `createAGrid` (three XY/YZ/XZ planes) rebuilt with
   `BufferGeometry` + `LineSegments` and `LineBasicMaterial`. Same positions,
   rotations, colors, opacity.
7. **Axis-label sprites.** `makeTextSprite` keeps the canvas-texture approach;
   `useScreenCoordinates` is removed, texture uses `CanvasTexture` with correct
   `colorSpace`. Same label text (`data.labels`), positions, scale.
8. **Camera "Top" preset.** `controls.rotateUp()` no longer exists. Reproduce
   the top-down framing with direct `camera.position` + `controls.target` +
   `controls.update()`, tuned to match `baseline/top.png`.
9. **OrbitControls.** Modern constructor requires the DOM element:
   `new OrbitControls(camera, renderer.domElement)`. Wire the `'change'` event
   to the on-demand render.
10. **Renderer.** `WebGLRenderer` with `setPixelRatio`, `setClearColor(0xf0f0f0)`,
    `setSize`. `dispose()` on teardown.

## CSS

Scoped per-component. Each component's `<style>` block holds its own styles
(placard CSS in `StoryPlacard.svelte`, pill CSS in `CameraButtons.svelte`,
etc.). A small `src/app.css` (imported once) holds the CSS custom properties
(`--ink`, `--paper`, `--steel`, fonts) and resets currently in the `:root` /
`body` rules.

## File layout (target)

```
index.html              # Vite entry, <div id="app"></div>, module script
vite.config.js
package.json            # svelte, @sveltejs/vite-plugin-svelte, three, vite
public/2005-2015.json   # data, fetched at runtime
src/
  main.js               # mount App to #app
  app.css               # tokens + resets
  App.svelte
  lib/yieldCurve.js     # framework-free Three.js scene
  components/
    Scene.svelte
    CameraButtons.svelte
    StoryPlacard.svelte
    Dots.svelte
    Masthead.svelte
    Headline.svelte
    Credit.svelte
```

The current `js/`, `bower_components/`, `index-basic.html`, and `serve.js` are
removed once the port renders correctly (kept until then for reference/baseline
comparison).

## Verification plan

After each milestone, run `pnpm dev`, load the page via chrome-devtools MCP,
and screenshot each of the three views, comparing against `baseline/`:

- Perspective: terrain shape, blue gradient, black leading edge, axis labels.
- Top: overhead heatmap framing.
- Side: profile framing.

Milestones: (1) Vite+Svelte skeleton renders the chrome (no 3D); (2) terrain +
grids + labels render in perspective matching baseline; (3) camera presets +
story stepper match baselines; (4) cleanup of old files.

## Risks

- **Vertex-order mismatch** → whole terrain wrong. Mitigation: baseline diff at
  milestone 2.
- **NaN culling** → surface vanishes. Mitigation: sanitize null → 0 up front.
- **Top-view framing** hard to match exactly without `rotateUp`. Mitigation:
  iterate camera position against `baseline/top.png`.
- **HMR context exhaustion.** Mitigation: `dispose()` wired from day one.
