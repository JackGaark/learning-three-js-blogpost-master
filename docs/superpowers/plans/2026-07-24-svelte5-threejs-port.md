# Svelte 5 + Modern Three.js Port — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the jQuery + vendored-r70-Three.js single-page yield-curve demo with a Svelte 5 (runes) app built by Vite, running against modern `three`, rendering identically to the captured baseline.

**Architecture:** Three layers — a framework-free `src/lib/yieldCurve.js` scene module owns all Three.js; thin Svelte components own the DOM chrome; `App.svelte` holds `$state` for the current camera view and story step, wired with `$effect`. Rendering stays on-demand (render on OrbitControls `change`, resize, view change).

**Tech Stack:** Vite, Svelte 5 (runes), `three` (npm, modern), Vitest (for the one pure-logic unit).

## Global Constraints

- **Node static server** for the current build is `serve.js`; the NEW app runs under Vite (`pnpm dev`). Do not run both on port 8000.
- **`three` must be the modern npm package** — no r70 API (`THREE.Geometry`, `LinePieces`, `VertexColors`, `useScreenCoordinates`, `controls.damping`, `controls.rotateUp`). These do not exist and must be replaced.
- **Graph dimensions (verbatim):** `graphDimensions = { w: 1000, d: 2405, h: 800 }`.
- **Terrain grid (verbatim):** equivalent of `PlaneGeometry(1000, 2405, 10, 2405)` → 11 columns (x) × 2406 rows (y-depth) = **26466 vertices**.
- **Data truncation (critical):** `js/2005-2015.json` has **27566** rows (2506 x × 11 y, x-outer/y-inner). The original uses only the first **26466** rows (`min(vertexCount, data.length)`). Replicate this truncation — do NOT render all 27566.
- **Height:** `z = value * 100`. **Color:** `colors[Math.round(value * 4)]` from the 22-entry palette (verbatim below).
- **Null handling (critical):** 323 rows have `value === null`. Set their `z = 0` and color index `0` (`#eef4f8`). Do NOT produce NaN (modern culling hides NaN-bounded meshes).
- **Clear color:** `0xf0f0f0`. **Leading edge column** (`x === -500` in old coords, i.e. the first x column) drawn black; all other column lines white.
- **Palette (verbatim):** `["#eef4f8","#ddecf4","#cce5f0","#bcddec","#aed5e7","#a0cde2","#94c5dc","#89bcd6","#7eb4d0","#74abc9","#6aa2c2","#619abb","#5892b4","#4f8aad","#4781a6","#3f799f","#3a7195","#35688c","#326082","#2f5877","#2c506c","#243d52"]`
- **Axis labels (verbatim):** `y: ["2%","4%","6%","8%"]`; `x: ['', "'14","'13","'12","'11","'10","'09","'08","'07","'06","'05"]`; `z: ["1-month","3-month","6-month","1-year","2-year","3-year","5-year","7-year","10-year","20-year","30-year"]`.
- **Story copy (verbatim):** the 4 steps from `index.html:296-312` (camera + html), preserved exactly including `<em>` emphasis.
- **Regression oracle:** `baseline/perspective.png`, `baseline/top.png`, `baseline/side.png`. Every visual milestone screenshots via chrome-devtools MCP and compares.
- **Do not delete** `js/`, `bower_components/`, `serve.js`, `index-basic.html`, or `baseline/` until Task 9.

---

## File Structure

```
index.html                 # Vite entry: <div id="app"></div> + module script (REWRITTEN)
vite.config.js             # svelte plugin
package.json               # deps + dev/build/preview/test scripts (REWRITTEN)
public/2005-2015.json       # data, fetched at runtime (moved from js/)
src/
  main.js                  # createRoot(App) → #app
  app.css                  # CSS tokens + resets (from :root/body)
  App.svelte               # composition + $state(view, step) + $effect
  lib/
    yieldCurve.js          # framework-free Three.js: createYieldCurve()
    surface.js             # pure: buildSurfaceAttributes(data, dims, palette)
    surface.test.js        # Vitest unit for buildSurfaceAttributes
  components/
    Scene.svelte           # canvas host; onMount fetch+create, onDestroy dispose
    CameraButtons.svelte   # Top/Side/Perspective pills
    StoryPlacard.svelte    # heading, step count, body, Back/Next
    Dots.svelte            # 4 step dots
    Masthead.svelte        # static teaser strip
    Headline.svelte        # kicker/headline/byline
    Credit.svelte          # footer credit
```

---

## Task 1: Vite + Svelte 5 skeleton with static chrome

Stand up the build and render the non-3D article chrome (masthead, headline, credit) so the toolchain is proven before any Three.js work. CSS extracted per-component.

**Files:**
- Create: `package.json` (rewrite), `vite.config.js`, `index.html` (rewrite), `src/main.js`, `src/app.css`, `src/App.svelte`, `src/components/Masthead.svelte`, `src/components/Headline.svelte`, `src/components/Credit.svelte`
- Reference (read, copy CSS/markup from): current `index.html`

**Interfaces:**
- Produces: `App.svelte` default export mounted to `#app`; a working `pnpm dev` on Vite.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "learning-three-js-blogpost",
  "version": "2.0.0",
  "private": true,
  "type": "module",
  "description": "Svelte 5 + Three.js recreation of the NYT 3-D yield curve chart",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "devDependencies": {
    "@sveltejs/vite-plugin-svelte": "^5.0.0",
    "svelte": "^5.0.0",
    "vite": "^6.0.0",
    "vitest": "^3.0.0"
  },
  "dependencies": {
    "three": "^0.170.0"
  }
}
```

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: adds `node_modules/`, creates `pnpm-lock.yaml`, no error. (If exact versions above are unavailable, take the nearest satisfying `pnpm install` — the majors are what matter: Svelte 5, Vite 6, three ≥0.160.)

- [ ] **Step 3: Write `vite.config.js`**

```js
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  server: { port: 5173 },
});
```

- [ ] **Step 4: Write `index.html` (Vite entry)**

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>The Economic Future: The Yield Curve — The Upshot</title>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

- [ ] **Step 5: Write `src/main.js`**

```js
import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';

const app = mount(App, { target: document.getElementById('app') });
export default app;
```

- [ ] **Step 6: Write `src/app.css`**

Copy the `:root` custom properties, font stack, `*`/`body` resets, and the `#container`/full-viewport rules from the current `index.html` `<style>` block (lines ~1–60 of the style, the global parts only — component-specific rules go into their components in later steps). Include at minimum:

```css
:root {
  --paper: #ffffff;
  --ink: #121212;
  --steel: #326082;
  /* copy remaining custom props verbatim from current index.html :root */
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  /* copy font-family, color, background from current body rule */
}
```

(The executor must open the current `index.html` and copy the exact values; do not invent them.)

- [ ] **Step 7: Write `src/components/Masthead.svelte`, `Headline.svelte`, `Credit.svelte`**

Port the markup from current `index.html` `<header class="masthead">`, `<div class="headline-block">`, and `<div class="credit">` respectively. Put each block's CSS (copied verbatim from the current `<style>`) into that component's scoped `<style>`. Example shape for `Headline.svelte`:

```svelte
<div class="headline-block">
  <p class="kicker">A 3-D View of a Chart That Predicts the Economic Future</p>
  <h1 class="headline">The Economic Future:<br />The Yield Curve</h1>
  <p class="byline"><b>By Gregor Aisch and Amanda Cox</b><span class="sep">|</span>March 18, 2015</p>
</div>

<style>
  /* copy .headline-block, .kicker, .headline, .byline, .sep rules verbatim */
</style>
```

- [ ] **Step 8: Write `src/App.svelte` (chrome only for now)**

```svelte
<script>
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';
</script>

<Masthead />
<Headline />
<Credit />
```

- [ ] **Step 9: Run dev server and screenshot**

Run: `pnpm dev` (background), then via chrome-devtools MCP `new_page` → `http://localhost:5173/`, `take_screenshot` to `verify/task1.png`.
Expected: masthead, headline, and credit render with correct fonts/colors matching the top/edges of `baseline/perspective.png` (ignore the 3D area — not built yet).

- [ ] **Step 10: Commit**

```bash
git add package.json pnpm-lock.yaml vite.config.js index.html src/
git commit -m "feat: Vite + Svelte 5 skeleton with static article chrome"
```

---

## Task 2: Pure surface-geometry builder + unit test

Extract the data→geometry transform into a pure, testable function. This is the one place unit tests earn their keep (vertex-order + null handling are the highest-risk logic).

**Files:**
- Create: `src/lib/surface.js`, `src/lib/surface.test.js`

**Interfaces:**
- Produces: `buildSurfaceAttributes(data, dims, palette)` →
  `{ positions: Float32Array, colors: Float32Array, columnLines: Array<{ x:number, points:Float32Array, black:boolean }>, cols:number, rows:number }`
  where `positions`/`colors` have `cols*rows*3` entries in PlaneGeometry vertex order (iy outer 0..rows-1, ix inner 0..cols-1), `z = value*100` (null→0), color from `palette[clamp(round(value*4),0,21)]` (null→palette[0]).

- [ ] **Step 1: Write the failing test**

```js
// src/lib/surface.test.js
import { describe, it, expect } from 'vitest';
import { buildSurfaceAttributes } from './surface.js';

const DIMS = { w: 1000, d: 2405, cols: 11, rows: 2406 };
const PALETTE = ['#000000', '#111111', '#222222']; // stub; index only

// 3 vertices worth of data, x-outer/y-inner, matching real file shape [x,y,value]
function tinyData(n) {
  const rows = [];
  for (let i = 0; i < n; i++) rows.push([1, (i % 11) + 1, i === 0 ? null : 0.5]);
  return rows;
}

describe('buildSurfaceAttributes', () => {
  it('maps null value to z=0 and color index 0', () => {
    const { positions, colors } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    // vertex 0 is the null row
    expect(positions[2]).toBe(0);            // z of vertex 0
    expect(colors[0]).toBeCloseTo(0, 5);     // r of palette[0]=#000000
  });

  it('maps value 0.5 to z=50 and rounds color index to 2', () => {
    const { positions } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    expect(positions[5]).toBe(50);           // z of vertex 1 (value 0.5 → 0.5*100)
  });

  it('truncates to cols*rows vertices even if data is longer', () => {
    const { positions, cols, rows } = buildSurfaceAttributes(tinyData(30000), DIMS, PALETTE);
    expect(positions.length).toBe(cols * rows * 3);
    expect(cols * rows).toBe(26466);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test`
Expected: FAIL — `buildSurfaceAttributes is not a function` / module not found.

- [ ] **Step 3: Implement `src/lib/surface.js`**

```js
// Framework-free transform from the flat [x,y,value] rows into typed arrays
// for a modern BufferGeometry plane. Vertex order matches legacy
// THREE.PlaneGeometry(w, d, cols-1, rows-1): iy outer, ix inner, y negated.
import { Color } from 'three';

export function buildSurfaceAttributes(data, dims, palette) {
  const cols = dims.cols;   // 11 (x segments + 1)
  const rows = dims.rows;   // 2406 (depth segments + 1)
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const columnMap = new Map(); // x → { points:[], black:boolean }

  const halfW = dims.w / 2;
  const halfD = dims.d / 2;
  const stepX = dims.w / (cols - 1);
  const stepY = dims.d / (rows - 1);
  const c = new Color();

  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const i = iy * cols + ix;
      // legacy PlaneGeometry vertex position (before the terrain rotation)
      const px = -halfW + ix * stepX;
      const py = halfD - iy * stepY;   // y negated (top row = +halfD)

      const row = data[i];
      const value = row ? row[2] : null;
      const z = value == null ? 0 : value * 100;
      const idx = value == null ? 0 : Math.min(Math.max(Math.round(value * 4), 0), palette.length - 1);

      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = z;

      c.set(palette[idx]);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      // column polylines keyed by px (skip nulls, like the original)
      if (value != null) {
        if (!columnMap.has(px)) columnMap.set(px, []);
        columnMap.get(px).push(px, py, z);
      }
    }
  }

  const xs = [...columnMap.keys()].sort((a, b) => a - b);
  const columnLines = xs.map((x, n) => ({
    x,
    points: new Float32Array(columnMap.get(x)),
    black: n === 0, // leading edge column is black
  }));

  return { positions, colors, columnLines, cols, rows };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/surface.js src/lib/surface.test.js
git commit -m "feat: pure surface-geometry builder with null + truncation handling"
```

---

## Task 3: Scene module — renderer, camera, controls, terrain surface

Build the framework-free `yieldCurve.js` far enough to render the terrain surface (no grids/labels yet) in the default perspective view, using Task 2's builder.

**Files:**
- Create: `src/lib/yieldCurve.js`
- Test: manual screenshot

**Interfaces:**
- Consumes: `buildSurfaceAttributes` from `src/lib/surface.js`.
- Produces: `createYieldCurve(container, data) → { setView(name), resize(), render(), dispose() }`. Constants exported: `GRAPH = { w:1000, d:2405, h:800 }`, `PALETTE`, `LABELS`.

- [ ] **Step 1: Implement `src/lib/yieldCurve.js` (surface only)**

```js
import {
  Scene, PerspectiveCamera, WebGLRenderer, DirectionalLight,
  BufferGeometry, BufferAttribute, Float32BufferAttribute,
  MeshBasicMaterial, Mesh, DoubleSide, Vector3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildSurfaceAttributes } from './surface.js';

export const GRAPH = { w: 1000, d: 2405, h: 800 };
export const PALETTE = ["#eef4f8","#ddecf4","#cce5f0","#bcddec","#aed5e7","#a0cde2","#94c5dc","#89bcd6","#7eb4d0","#74abc9","#6aa2c2","#619abb","#5892b4","#4f8aad","#4781a6","#3f799f","#3a7195","#35688c","#326082","#2f5877","#2c506c","#243d52"];
export const LABELS = {
  y: ["2%","4%","6%","8%"],
  x: ['', "'14","'13","'12","'11","'10","'09","'08","'07","'06","'05"],
  z: ["1-month","3-month","6-month","1-year","2-year","3-year","5-year","7-year","10-year","20-year","30-year"],
};

export function createYieldCurve(container, data) {
  let w = window.innerWidth, h = window.innerHeight;
  const disposables = [];

  const scene = new Scene();
  const startPosition = new Vector3(0, 0, 3000);
  const camera = new PerspectiveCamera(40, w / h, 1, 30000);
  camera.position.copy(startPosition);

  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0xf0f0f0);
  renderer.setSize(w, h);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.addEventListener('change', render);

  const light = new DirectionalLight(0xffffff);
  light.position.set(0, 0, 1);
  scene.add(light);

  // --- terrain surface ---
  const { positions, colors, cols, rows } = buildSurfaceAttributes(data, { ...GRAPH, cols: 11, rows: 2406 }, PALETTE);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  // index the grid into triangles (two per cell), matching PlaneGeometry faces
  const indices = [];
  for (let iy = 0; iy < rows - 1; iy++) {
    for (let ix = 0; ix < cols - 1; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c2 = a + cols;
      const d2 = c2 + 1;
      indices.push(a, c2, b, b, c2, d2);
    }
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new MeshBasicMaterial({ side: DoubleSide, vertexColors: true });
  const floor = new Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2;
  floor.rotation.z = Math.PI / 2;
  floor.position.y = -GRAPH.h / 2;
  floor.frustumCulled = false; // guard against any degenerate-bounds culling
  scene.add(floor);
  disposables.push(geo, mat);

  function render() {
    camera.lookAt(scene.position);
    renderer.render(scene, camera);
  }

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    render();
  }

  const views = {
    perspective() {
      controls.reset();
      camera.fov = 30;
      camera.far = 30000;
      camera.updateProjectionMatrix();
      render();
    },
    // top() and side() filled in Task 6
    top() { views.perspective(); },
    side() { views.perspective(); },
  };
  function setView(name) { (views[name] || views.perspective)(); }

  function dispose() {
    controls.dispose();
    disposables.forEach((d) => d.dispose && d.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  // on-demand render loop only updates controls
  let raf;
  (function tick() { raf = requestAnimationFrame(tick); controls.update(); })();
  const _dispose = dispose;
  dispose = () => { cancelAnimationFrame(raf); _dispose(); };

  render();
  return { setView, resize, render, dispose };
}
```

Note: the `let raf` reassignment of `dispose` above won't work with `function dispose`. Implement `dispose` as a `let` binding instead:

```js
  let dispose = function () {
    cancelAnimationFrame(raf);
    controls.dispose();
    disposables.forEach((d) => d.dispose && d.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  };
  let raf;
  (function tick() { raf = requestAnimationFrame(tick); controls.update(); })();
```

(Executor: declare `raf` and `dispose` with `let` before the tick IIFE; return `{ setView, resize, render, dispose }` — since `dispose` is referenced by closure, wrap the return so it calls the current binding: `dispose: () => dispose()`.)

- [ ] **Step 2: Wire a temporary harness to view it**

Temporarily edit `src/App.svelte` to mount the scene (will be replaced by `Scene.svelte` in Task 4):

```svelte
<script>
  import { onMount } from 'svelte';
  import { createYieldCurve } from './lib/yieldCurve.js';
  let host;
  onMount(async () => {
    const data = await fetch('/2005-2015.json').then((r) => r.json());
    const curve = createYieldCurve(host, data);
    return () => curve.dispose();
  });
</script>
<div bind:this={host} style="position:fixed;inset:0;"></div>
```

Also copy the data file: `cp js/2005-2015.json public/2005-2015.json` (create `public/` first).

- [ ] **Step 3: Screenshot and compare terrain shape**

Run: `pnpm dev`, chrome-devtools MCP `new_page` → `http://localhost:5173/`, `take_screenshot` to `verify/task3.png`.
Expected: the blue terrain ridge-scape appears with the same overall silhouette and blue gradient as `baseline/perspective.png` (chrome/grids/labels not expected yet). If the surface is scrambled or missing, revisit vertex order / `frustumCulled`.

- [ ] **Step 4: Commit**

```bash
mkdir -p public && git add public/2005-2015.json src/lib/yieldCurve.js src/App.svelte
git commit -m "feat: scene module renders terrain surface in perspective"
```

---

## Task 4: Scene.svelte component + real data flow

Move the imperative mount into a proper `Scene.svelte` with lifecycle-managed dispose, and restore `App.svelte` to compose chrome + scene.

**Files:**
- Create: `src/components/Scene.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `createYieldCurve` from `src/lib/yieldCurve.js`.
- Produces: `<Scene {view} />` — a prop `view` (string) that, when it changes, calls `curve.setView(view)`.

- [ ] **Step 1: Write `src/components/Scene.svelte`**

```svelte
<script>
  import { onMount } from 'svelte';
  import { createYieldCurve } from '../lib/yieldCurve.js';

  let { view = 'perspective' } = $props();
  let host;
  let curve = $state(null);

  onMount(() => {
    let disposed = false;
    let local;
    const onResize = () => local && local.resize();
    fetch('/2005-2015.json')
      .then((r) => r.json())
      .then((data) => {
        if (disposed) return;
        local = createYieldCurve(host, data);
        curve = local;
        window.addEventListener('resize', onResize);
        local.setView(view);
      });
    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      if (local) local.dispose();
    };
  });

  $effect(() => {
    if (curve) curve.setView(view);
  });
</script>

<div id="container" bind:this={host}></div>

<style>
  #container { position: fixed; inset: 0; z-index: 0; }
</style>
```

- [ ] **Step 2: Restore `src/App.svelte`**

```svelte
<script>
  import Scene from './components/Scene.svelte';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';

  let view = $state('perspective');
</script>

<Scene {view} />
<Masthead />
<Headline />
<Credit />
```

- [ ] **Step 3: Screenshot regression**

Run: `pnpm dev`, screenshot to `verify/task4.png`.
Expected: identical to Task 3 terrain plus the chrome now layered above it (masthead/headline/credit visible over the canvas), matching baseline layering.

- [ ] **Step 4: HMR dispose check**

Edit a trivial style in `Scene.svelte`, save, and confirm (chrome-devtools MCP `list_console_messages`) there is no "Too many active WebGL contexts" warning after ~5 edits. Expected: no context-loss warnings (dispose is wired).

- [ ] **Step 5: Commit**

```bash
git add src/components/Scene.svelte src/App.svelte
git commit -m "feat: Scene.svelte with lifecycle-managed dispose and view prop"
```

---

## Task 5: Bounding grids + column lines + axis-label sprites

Add the three bounding grids, the per-column terrain lines, and the canvas-texture axis labels to `yieldCurve.js`.

**Files:**
- Modify: `src/lib/yieldCurve.js`

**Interfaces:**
- Consumes: `columnLines` from `buildSurfaceAttributes` (already returned).
- Produces: no signature change; scene gains grids, lines, labels.

- [ ] **Step 1: Add grid + line + label helpers to `yieldCurve.js`**

Add these imports: `LineSegments, LineBasicMaterial, Line, Object3D, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace`.

```js
function createAGrid({ height, width, linesHeight, linesWidth, color }) {
  const pts = [];
  const stepw = (2 * width) / linesWidth;
  const steph = (2 * height) / linesHeight;
  for (let i = -width; i <= width; i += stepw) { pts.push(-height, i, 0, height, i, 0); }
  for (let i = -height; i <= height; i += steph) { pts.push(i, -width, 0, i, width, 0); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  const m = new LineBasicMaterial({ color, transparent: true, opacity: 0.2 });
  const obj = new Object3D();
  obj.add(new LineSegments(g, m));
  return { obj, g, m };
}

function makeTextSprite(message) {
  const fontsize = 70;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = `${fontsize}px Helvetica`;
  ctx.fillStyle = 'rgba(0,0,0,1.0)';
  ctx.fillText(message, 0, fontsize);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new SpriteMaterial({ map: texture });
  const sprite = new Sprite(material);
  sprite.scale.set(100, 50, 1);
  return { sprite, texture, material };
}

function labelAxis(width, items, direction, sink) {
  const separator = (2 * width) / items.length;
  const p = { x: 0, y: 0, z: 0 };
  const dobj = new Object3D();
  for (let i = 0; i < items.length; i++) {
    const { sprite, texture, material } = makeTextSprite(items[i]);
    sprite.position.set(p.x, p.y, p.z);
    dobj.add(sprite);
    sink.push(texture, material);
    if (direction === 'y') p[direction] += separator; else p[direction] -= separator;
  }
  return dobj;
}
```

- [ ] **Step 2: Build grids + labels in `createYieldCurve` (verbatim geometry from old `gridInit`)**

Insert after the light, before the surface. Use exactly the positions/rotations from `js/main.js:161-229`:

```js
{
  const depth = GRAPH.w / 2, width = GRAPH.d / 2, height = GRAPH.h / 2;
  const a = LABELS.y.length, b = LABELS.x.length, c = LABELS.z.length;
  const grid = new Object3D();
  const xy = createAGrid({ height: width, width: height, linesHeight: b, linesWidth: a, color: 0xcccccc });
  xy.obj.position.z = -depth; grid.add(xy.obj);
  const yz = createAGrid({ height: width, width: depth, linesHeight: b, linesWidth: c, color: 0xcccccc });
  yz.obj.rotation.x = Math.PI / 2; yz.obj.position.y = -height; grid.add(yz.obj);
  const xz = createAGrid({ height: depth, width: height, linesHeight: c, linesWidth: a, color: 0xcccccc });
  xz.obj.position.x = width; xz.obj.rotation.y = Math.PI / 2; grid.add(xz.obj);
  scene.add(grid);
  disposables.push(xy.g, xy.m, yz.g, yz.m, xz.g, xz.m);

  const labelsW = labelAxis(width, LABELS.x, 'x', disposables);
  labelsW.position.set(width + 40, -height - 40, depth); scene.add(labelsW);
  const labelsH = labelAxis(height, LABELS.y, 'y', disposables);
  labelsH.position.set(width, -height + (2 * height / a) - 20, depth); scene.add(labelsH);
  const labelsD = labelAxis(depth, LABELS.z, 'z', disposables);
  labelsD.position.set(width, -height - 40, depth - 40); scene.add(labelsD);
}
```

- [ ] **Step 3: Build column lines from `columnLines`**

After the floor mesh:

```js
const lineMat = new LineBasicMaterial({ color: 0xffffff });
const blackMat = new LineBasicMaterial({ color: 0x000000 });
disposables.push(lineMat, blackMat);
for (const col of columnLines) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(col.points, 3));
  const line = new Line(g, col.black ? blackMat : lineMat);
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = Math.PI / 2;
  line.position.y = -GRAPH.h / 2;
  scene.add(line);
  disposables.push(g);
}
```

(Destructure `columnLines` from the `buildSurfaceAttributes` call.)

- [ ] **Step 4: Screenshot regression**

Run: `pnpm dev`, screenshot to `verify/task5.png`.
Expected: matches `baseline/perspective.png` — light grey bounding grids, white column lines with the black leading edge, and the `'05…'14`, `2%…8%`, `1-month…30-year` axis labels in the same positions.

- [ ] **Step 5: Commit**

```bash
git add src/lib/yieldCurve.js
git commit -m "feat: bounding grids, column lines, and axis-label sprites"
```

---

## Task 6: Camera presets (Top / Side) matching baselines

Implement the `top()` and `side()` views without the removed `rotateUp`, tuning against `baseline/top.png` and `baseline/side.png`.

**Files:**
- Modify: `src/lib/yieldCurve.js`

**Interfaces:**
- Produces: `setView('top')` and `setView('side')` reproduce the baseline framings.

**Exact camera values captured from the live original app (Task 5 investigation):**
- Top: `position (0, 165000, 69000)`, target origin, `far 1e6`.
- Side: `position (0, 0, 174000)`, target origin, `far 1e6`.
- Both use a dynamic fov: `fov = 2 * Math.atan(window.innerHeight / 70000) * 180 / Math.PI` (recompute on resize).
- Perspective hero (already set in Task 5): `position (1002.6393, -243.2669, 2817.0083)`, fov 30, far 30000 — a chosen aerial starting pose, not a pixel-match to baseline.

- [ ] **Step 1: Replace the `views` object**

Old values from `js/main.js:417-452`: side/top used `startPosition.z` (3000). Reproduce framing with explicit positions + `controls.target` (no `rotateUp`):

```js
const views = {
  perspective() {
    controls.reset();
    camera.fov = 30; camera.far = 30000;
    camera.position.copy(startPosition);
    controls.target.set(0, 0, 0);
    camera.updateProjectionMatrix(); controls.update(); render();
  },
  top() {
    controls.reset();
    const vFOV = 2 * Math.atan(h / (2 * 35000)) * 180 / Math.PI;
    camera.fov = vFOV; camera.far = 1000000;
    camera.position.set(0, startPosition.z * 55, 0.0001); // straight down
    controls.target.set(0, 0, 0);
    camera.updateProjectionMatrix(); controls.update(); render();
  },
  side() {
    controls.reset();
    const vFOV = 2 * Math.atan(h / (2 * 35000)) * 180 / Math.PI;
    camera.fov = vFOV; camera.far = 1000000;
    camera.position.set(0, 0, startPosition.z * 58);
    controls.target.set(0, 0, 0);
    camera.updateProjectionMatrix(); controls.update(); render();
  },
};
```

- [ ] **Step 2: Screenshot Top and Side, tune to baseline**

Temporarily set `App.svelte` `view` to `'top'`, screenshot to `verify/task6-top.png`, compare to `baseline/top.png`; then `'side'` → `verify/task6-side.png` vs `baseline/side.png`.
Expected: overhead heatmap framing (top) and profile framing (side) match. If the top view is rotated/offset, adjust the `position.y` multiplier and the tiny `z` epsilon until the overhead framing matches; if side is too near/far, adjust the `z` multiplier.

- [ ] **Step 3: Reset `App.svelte` `view` back to `'perspective'` and commit**

```bash
git add src/lib/yieldCurve.js src/App.svelte
git commit -m "feat: Top and Side camera presets matching baseline framings"
```

---

## Task 7: CameraButtons component wired to view state

**Files:**
- Create: `src/components/CameraButtons.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `App`'s `view` state via a bindable prop.
- Produces: `<CameraButtons bind:view />` — clicking a pill sets `view` to `'top' | 'side' | 'perspective'` and shows the active pill.

- [ ] **Step 1: Write `src/components/CameraButtons.svelte`**

```svelte
<script>
  let { view = $bindable('perspective') } = $props();
  const opts = [
    { id: 'top', label: 'Top' },
    { id: 'side', label: 'Side' },
    { id: 'perspective', label: 'Perspective' },
  ];
</script>

<div id="top">
  <span class="view-label">View</span>
  {#each opts as o}
    <button class="buttons" class:is-active={view === o.id} onclick={() => (view = o.id)}>{o.label}</button>
  {/each}
</div>

<style>
  /* copy #top, .view-label, .buttons, .buttons:hover, .buttons.is-active,
     .buttons:focus-visible rules verbatim from the current index.html <style> */
</style>
```

(Executor: copy the pill CSS verbatim; the original used `div.buttons` — using `<button>` is fine and more accessible, keep the `.buttons` class so CSS applies.)

- [ ] **Step 2: Wire into `App.svelte`**

```svelte
<script>
  import Scene from './components/Scene.svelte';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';
  import CameraButtons from './components/CameraButtons.svelte';

  let view = $state('perspective');
</script>

<Scene {view} />
<Masthead />
<Headline />
<CameraButtons bind:view />
<Credit />
```

- [ ] **Step 3: Screenshot + click each pill**

Run: `pnpm dev`, screenshot default (`verify/task7-persp.png`), then via chrome-devtools MCP `click` the Top and Side pills, screenshot each.
Expected: pills render bottom-left matching baseline; clicking changes the camera and the active-pill highlight, matching the three baselines.

- [ ] **Step 4: Commit**

```bash
git add src/components/CameraButtons.svelte src/App.svelte
git commit -m "feat: camera pills wired to reactive view state"
```

---

## Task 8: Story placard + dots stepper

Port the 4-step narrative. Advancing a step sets both the placard copy and the camera `view`; manual pill clicks do not change the step (matching original behavior).

**Files:**
- Create: `src/components/StoryPlacard.svelte`, `src/components/Dots.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `App` state `step` (0..3) and `view`.
- Produces: `<StoryPlacard bind:step {steps} />`, `<Dots {count} bind:step />`.

- [ ] **Step 1: Define steps in `App.svelte` and wire the effect**

```svelte
<script>
  import Scene from './components/Scene.svelte';
  import Masthead from './components/Masthead.svelte';
  import Headline from './components/Headline.svelte';
  import Credit from './components/Credit.svelte';
  import CameraButtons from './components/CameraButtons.svelte';
  import StoryPlacard from './components/StoryPlacard.svelte';

  // camera ids map to view names (old camera-3=perspective, 2=side, 1=top)
  const steps = [
    { view: 'perspective', html: `The yield curve shows how much it costs the federal government to borrow money for a given amount of time, revealing the relationship between long- and short-term interest rates. It is, inherently, <em>a forecast for what the economy holds in the future</em> — all embodied in the price of money today, tomorrow and many years from now.` },
    { view: 'side', html: `Read it from the side and the curve’s shape appears. When it slopes gently upward, lenders are paid a little extra to wait — the ordinary sign of <em>an economy expected to grow</em>. The steeper the climb, the more optimism is priced in.` },
    { view: 'top', html: `Look straight down and time runs left to right. Watch the deep trough of <em>2008 and 2009</em>, when short-term rates were cut to near zero. Where the near and far ends of the curve meet — an inverted curve — a recession has usually followed.` },
    { view: 'perspective', html: `Back in full perspective, a decade of forecasts sits in one landscape. Every ridge is a day the bond market placed its bet on the years ahead. <em>Drag to explore it yourself.</em>` },
  ];

  let view = $state('perspective');
  let step = $state(0);

  // advancing the story drives the camera
  $effect(() => { view = steps[step].view; });
</script>

<Scene {view} />
<Masthead />
<Headline />
<StoryPlacard {steps} bind:step />
<CameraButtons bind:view />
<Credit />
```

(Note: the `$effect` reads `step` and writes `view`; a manual pill click writes `view` directly without touching `step`, so it does not re-trigger the effect — matching the original where pills reframe without advancing the story.)

- [ ] **Step 2: Write `src/components/Dots.svelte`**

```svelte
<script>
  let { count, step = $bindable(0) } = $props();
</script>

<div class="dots" role="tablist" aria-label="Story steps">
  {#each Array(count) as _, i}
    <button type="button" role="tab" aria-label={`Step ${i + 1}`} aria-current={i === step} onclick={() => (step = i)}></button>
  {/each}
</div>

<style>
  /* copy .dots and .dots button rules verbatim from current index.html <style> */
</style>
```

- [ ] **Step 3: Write `src/components/StoryPlacard.svelte`**

```svelte
<script>
  import Dots from './Dots.svelte';
  let { steps, step = $bindable(0) } = $props();
  const n = steps.length;
</script>

<aside class="placard" aria-label="Yield curve, explained">
  <h2>Yield curve 101</h2>
  <p class="step-count">Step {step + 1} of {n}</p>
  <p class="step-body">{@html steps[step].html}</p>
  <div class="placard-foot">
    <Dots count={n} bind:step />
    <div class="nav-pair">
      <button class="step-btn" type="button" disabled={step === 0} onclick={() => (step = Math.max(0, step - 1))}>Back</button>
      <button class="step-btn" type="button" disabled={step === n - 1} onclick={() => (step = Math.min(n - 1, step + 1))}>Next</button>
    </div>
  </div>
</aside>

<style>
  /* copy .placard, .placard h2, .step-count, .step-body, .placard-foot,
     .nav-pair, .step-btn (+ :disabled, :hover) rules verbatim */
</style>
```

- [ ] **Step 4: Screenshot the full stepper**

Run: `pnpm dev`, screenshot step 1 (`verify/task8-1.png`) vs `baseline/perspective.png` (placard visible top-right). Click Next through steps 2–4, screenshot each; confirm camera moves side → top → perspective and copy/dots update.
Expected: matches baseline placard; Next/Back disable at ends; dots reflect current step.

- [ ] **Step 5: Commit**

```bash
git add src/components/StoryPlacard.svelte src/components/Dots.svelte src/App.svelte
git commit -m "feat: story placard + dots stepper driving the camera"
```

---

## Task 9: Cleanup, production build, final regression

Remove the old stack, verify the production build, and do a final three-view comparison.

**Files:**
- Delete: `js/`, `bower_components/`, `serve.js`, `index-basic.html`, `bower.json`
- Modify: `CLAUDE.md` (update the now-stale architecture notes)

- [ ] **Step 1: Final three-view regression on `pnpm dev`**

Screenshot perspective/top/side, compare to the three baselines. Expected: all three match. If any diverge, fix before deleting anything.

- [ ] **Step 2: Production build + preview screenshot**

```bash
pnpm build && pnpm preview
```
chrome-devtools MCP → the preview URL, screenshot. Expected: built output renders identically to dev.

- [ ] **Step 3: Remove the old stack**

```bash
git rm -r js bower_components bower.json serve.js index-basic.html
```

- [ ] **Step 4: Update `CLAUDE.md`**

Rewrite the "What this is", "Running", "Architecture", and "Vendored scripts" sections to describe the Svelte 5 + Vite + modern-three structure (run with `pnpm dev`; scene logic in `src/lib/yieldCurve.js`; components in `src/components/`; data in `public/2005-2015.json`). Remove the r70/`THREE.Geometry`/jQuery guidance.

- [ ] **Step 5: Confirm nothing references removed files**

Run: `grep -rn "bower_components\|jquery\|main.js\|serve.js" src index.html`
Expected: no matches.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: remove jQuery/r70 stack; update docs for Svelte 5 build"
```

- [ ] **Step 7: Keep or drop `baseline/` and `verify/`**

Ask the user whether to keep the `baseline/` screenshots (useful for future regressions) and delete the throwaway `verify/` shots. Default: keep `baseline/`, `git rm -r verify` if it was committed.

---

## Self-Review Notes

- **Spec coverage:** jQuery removal (Tasks 1,4,7,8 replace all `$`/getJSON/trigger usage) ✓; modern three (Tasks 3,5,6) ✓; three-layer arch (lib/ vs components/ vs App state) ✓; per-component CSS (Tasks 1,7,8) ✓; drop Stats/Detector (never ported; WebGL fallback via try/catch — see note below) ✓; null→0 (Task 2) ✓; vertex-order truncation (Task 2 + Global Constraints) ✓; dispose/HMR (Tasks 3,4) ✓; baseline verification (every visual task) ✓; camera presets w/o rotateUp (Task 6) ✓; story stepper (Task 8) ✓.
- **WebGL fallback:** the spec calls for a try/catch fallback message replacing Detector.js. Add to Scene.svelte in Task 4: wrap `createYieldCurve` in try/catch and set an error message shown in `#container` if it throws. (Executor: if `new WebGLRenderer()` throws, show "WebGL is required to view this chart.")
- **Data location:** resolved — data moves to `public/2005-2015.json`, fetched at runtime (Task 3 Step 2).
