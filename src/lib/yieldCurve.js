import {
  Scene, PerspectiveCamera, WebGLRenderer, DirectionalLight,
  BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, Mesh, DoubleSide, Vector3,
  LineSegments, LineBasicMaterial, Line, Object3D,
  Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildSurfaceAttributes } from './surface.js';

export const GRAPH = { w: 1000, d: 2405, h: 800 };

export const PALETTE = ["#eef4f8","#ddecf4","#cce5f0","#bcddec","#aed5e7","#a0cde2","#94c5dc","#89bcd6","#7eb4d0","#74abc9","#6aa2c2","#619abb","#5892b4","#4f8aad","#4781a6","#3f799f","#3a7195","#35688c","#326082","#2f5877","#2c506c","#243d52"];

export const LABELS = {
  y: ["2%", "4%", "6%", "8%"],
  x: ['', "'14", "'13", "'12", "'11", "'10", "'09", "'08", "'07", "'06", "'05"],
  z: ["1-month", "3-month", "6-month", "1-year", "2-year", "3-year", "5-year", "7-year", "10-year", "20-year", "30-year"],
};

// grid vertex counts equivalent to legacy PlaneGeometry(w, d, 10, 2405)
const COLS = 11;
const ROWS = 2406;

// One of the three bounding-box grids (a plane of crossing lines).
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

// Canvas-texture text sprite (adapted from Lee Stemkoski's original).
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

// A row of evenly spaced label sprites along one axis direction.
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

export function createYieldCurve(container, data) {
  let w = window.innerWidth;
  let h = window.innerHeight;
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

  // --- bounding grids + axis labels (verbatim geometry from legacy gridInit) ---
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

  // --- terrain surface ---
  const { positions, colors, columnLines } = buildSurfaceAttributes(
    data, { w: GRAPH.w, d: GRAPH.d, cols: COLS, rows: ROWS }, PALETTE,
  );
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  // two triangles per grid cell, matching legacy PlaneGeometry faces
  const indices = [];
  for (let iy = 0; iy < ROWS - 1; iy++) {
    for (let ix = 0; ix < COLS - 1; ix++) {
      const a = iy * COLS + ix;
      const b = a + 1;
      const c = a + COLS;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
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

  // --- per-column terrain lines (white, with the leading edge in black) ---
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

  function render() {
    camera.lookAt(scene.position);
    renderer.render(scene, camera);
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    render();
  }

  // Camera presets captured verbatim from the original app's live camera.
  // The "perspective" hero is the app's aerial resting view; top/side are the
  // original's far-away, tiny-fov framings (the old rotateUp() call is gone,
  // reproduced here with explicit position + target). Top/Side fov is computed
  // dynamically from viewport height, matching the original formula.
  function farFov() {
    return 2 * Math.atan(h / 70000) * 180 / Math.PI;
  }
  const views = {
    perspective() {
      controls.reset();
      camera.fov = 30;
      camera.far = 30000;
      camera.position.set(1002.6393, -243.2669, 2817.0083);
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      controls.update();
      render();
    },
    top() {
      controls.reset();
      camera.fov = farFov();
      camera.far = 1000000;
      camera.position.set(0, 165000, 69000);
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      controls.update();
      render();
    },
    side() {
      controls.reset();
      camera.fov = farFov();
      camera.far = 1000000;
      camera.position.set(0, 0, 174000);
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      controls.update();
      render();
    },
  };
  function setView(name) {
    (views[name] || views.perspective)();
  }

  // on-demand render: the animation loop only pumps the controls damping;
  // actual drawing happens in render() on the controls 'change' event.
  let raf = requestAnimationFrame(function tick() {
    raf = requestAnimationFrame(tick);
    controls.update();
  });

  function dispose() {
    cancelAnimationFrame(raf);
    controls.dispose();
    disposables.forEach((d) => d.dispose && d.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  }

  render();
  return { setView, resize, render, dispose };
}
