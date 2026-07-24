import { describe, it, expect } from 'vitest';
import { Color } from 'three';
import { buildSurfaceAttributes } from './surface.js';

const DIMS = { w: 1000, d: 2405, cols: 11, rows: 2406 };
const PALETTE = ['#000000', '#111111', '#222222']; // stub; index only

// n vertices of data in the real file's shape [x, y, value], x-outer/y-inner.
// Vertex 0 is null; the rest carry value 0.5.
function tinyData(n) {
  const rows = [];
  for (let i = 0; i < n; i++) rows.push([1, (i % 11) + 1, i === 0 ? null : 0.5]);
  return rows;
}

describe('buildSurfaceAttributes', () => {
  it('maps null value to z=0 and color index 0', () => {
    const { positions, colors } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    expect(positions[2]).toBe(0); // z of vertex 0 (null)
    expect(colors[0]).toBeCloseTo(0, 5); // r of palette[0] = #000000
  });

  it('maps value 0.5 to z=50', () => {
    const { positions } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    expect(positions[5]).toBe(50); // z of vertex 1 (0.5 * 100)
  });

  it('selects the palette color by round(value*4) (color-managed like the renderer)', () => {
    // value 0.5 → round(0.5*4)=2 → palette[2] = #222222.
    // Compare against three's own Color, which linearizes the sRGB hex.
    const expected = new Color('#222222');
    const { colors } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    expect(colors[3]).toBeCloseTo(expected.r, 5); // r of vertex 1
  });

  it('truncates to cols*rows vertices even if data is longer', () => {
    const { positions, cols, rows } = buildSurfaceAttributes(tinyData(30000), DIMS, PALETTE);
    expect(positions.length).toBe(cols * rows * 3);
    expect(cols * rows).toBe(26466);
  });

  it('emits vertices in PlaneGeometry order (iy outer, ix inner, y negated)', () => {
    const { positions } = buildSurfaceAttributes(tinyData(26466), DIMS, PALETTE);
    const halfW = DIMS.w / 2;
    const halfD = DIMS.d / 2;
    // vertex 0: ix=0, iy=0 → x=-halfW, y=+halfD
    expect(positions[0]).toBeCloseTo(-halfW, 5);
    expect(positions[1]).toBeCloseTo(halfD, 5);
    // vertex 1: ix=1, iy=0 → x advances, y unchanged (inner loop is ix)
    expect(positions[3]).toBeGreaterThan(positions[0]);
    expect(positions[4]).toBeCloseTo(halfD, 5);
    // vertex `cols`: ix=0, iy=1 → x back to -halfW, y decreased
    const v = DIMS.cols * 3;
    expect(positions[v]).toBeCloseTo(-halfW, 5);
    expect(positions[v + 1]).toBeLessThan(halfD);
  });
});
