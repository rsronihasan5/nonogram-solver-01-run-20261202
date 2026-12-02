// propagate.ts — fixpoint propagation over the whole grid.
//
// Grid: Int8Array of width*height, -1 unknown, 0 empty, 1 filled.
// propagate repeatedly line-solves every dirty row and column until no line
// changes anything. Returns false on contradiction, true otherwise.
// `unknown` (out param object) receives the remaining unknown cell count.

import { solveLine, UNKNOWN } from './line.ts';

export function propagate(grid, width, height, rows, cols) {
  const rowDirty = new Uint8Array(height).fill(1);
  const colDirty = new Uint8Array(width).fill(1);
  const rowBuf = new Int8Array(Math.max(width, height));
  const colBuf = new Int8Array(Math.max(width, height));
  let rowQ = [];
  let colQ = [];
  for (let y = 0; y < height; y++) rowQ.push(y);
  for (let x = 0; x < width; x++) colQ.push(x);

  while (rowQ.length > 0 || colQ.length > 0) {
    while (rowQ.length > 0) {
      const y = rowQ.pop();
      rowDirty[y] = 0;
      const base = y * width;
      for (let x = 0; x < width; x++) rowBuf[x] = grid[base + x];
      const r = solveLine(rows[y], rowBuf.subarray(0, width));
      if (r < 0) return { ok: false, unknown: -1 };
      if (r > 0) {
        for (let x = 0; x < width; x++) {
          if (grid[base + x] === UNKNOWN && rowBuf[x] !== UNKNOWN) {
            grid[base + x] = rowBuf[x];
            if (!colDirty[x]) {
              colDirty[x] = 1;
              colQ.push(x);
            }
          }
        }
      }
    }
    while (colQ.length > 0) {
      const x = colQ.pop();
      colDirty[x] = 0;
      for (let y = 0; y < height; y++) colBuf[y] = grid[y * width + x];
      const r = solveLine(cols[x], colBuf.subarray(0, height));
      if (r < 0) return { ok: false, unknown: -1 };
      if (r > 0) {
        for (let y = 0; y < height; y++) {
          const idx = y * width + x;
          if (grid[idx] === UNKNOWN && colBuf[y] !== UNKNOWN) {
            grid[idx] = colBuf[y];
            if (!rowDirty[y]) {
              rowDirty[y] = 1;
              rowQ.push(y);
            }
          }
        }
      }
    }
  }
  let unknown = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) unknown++;
  return { ok: true, unknown };
}
