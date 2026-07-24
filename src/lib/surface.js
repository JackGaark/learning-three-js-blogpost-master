// Framework-free transform from the flat [x, y, value] data rows into typed
// arrays for a modern BufferGeometry plane. Vertex order matches the legacy
// THREE.PlaneGeometry(w, d, cols-1, rows-1): iy outer, ix inner, y negated.
//
// Two behaviors are load-bearing (see the plan's Global Constraints):
//   - Truncation: the data file has more rows (27566) than the grid has
//     vertices (cols*rows = 26466). Only the first cols*rows are used.
//   - Null handling: a null value becomes z=0 and color index 0, NOT NaN.
//     A NaN-bounded mesh gets culled by modern Three.js and vanishes.
import { Color } from 'three';

export function buildSurfaceAttributes(data, dims, palette) {
  const cols = dims.cols; // x segments + 1 (11)
  const rows = dims.rows; // depth segments + 1 (2406)
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const columnMap = new Map(); // x → flat [x,y,z, x,y,z, ...] for the column polyline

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
      const py = halfD - iy * stepY; // y negated (top row = +halfD)

      const row = data[i];
      const value = row ? row[2] : null;
      const z = value == null ? 0 : value * 100;
      const idx =
        value == null
          ? 0
          : Math.min(Math.max(Math.round(value * 4), 0), palette.length - 1);

      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = z;

      c.set(palette[idx]);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      // column polylines keyed by x (skip nulls, matching the original)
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
    black: n === 0, // leading edge column is drawn black
  }));

  return { positions, colors, columnLines, cols, rows };
}
