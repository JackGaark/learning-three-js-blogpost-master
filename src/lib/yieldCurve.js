import {
  Scene, PerspectiveCamera, WebGLRenderer, DirectionalLight,
  BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, Mesh, DoubleSide, Vector3,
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

  // --- terrain surface ---
  const { positions, colors } = buildSurfaceAttributes(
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

  const views = {
    perspective() {
      controls.reset();
      camera.fov = 30;
      camera.far = 30000;
      camera.position.copy(startPosition);
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      controls.update();
      render();
    },
    // top() and side() are implemented in Task 6
    top() { views.perspective(); },
    side() { views.perspective(); },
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
