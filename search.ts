// search.ts — backtracking search over line placements.
//
// Propagation alone cannot finish these puzzles (the generator keeps only
// puzzles line solving leaves unsolved), so when propagation stalls we
// branch: pick the undecided line with the fewest consistent placements and
// try each placement in turn, propagating after each. When a line has too
// many placements to enumerate, branch on one of its unknown cells instead.
//
// Everything is deterministic: fixed branch order, no randomness, no clock.
// The search is capped by a fixed node budget derived from the puzzle size,
// so two executions always agree.

import { countPlacements, enumeratePlacements, UNKNOWN, EMPTY, FILLED } from './line.ts';
import { propagate } from './propagate.ts';

const ENUM_LIMIT = 256; // branch over placements only when few enough
const COUNT_CAP = 4096; // placement counts above this are all "many"

function lineKnown(grid, width, height, isRow, index) {
  const n = isRow ? width : height;
  const known = new Int8Array(n);
  if (isRow) {
    const base = index * width;
    for (let x = 0; x < width; x++) known[x] = grid[base + x];
  } else {
    for (let y = 0; y < height; y++) known[y] = grid[y * width + index];
  }
  return known;
}

function applyPlacement(grid, width, height, isRow, index, clue, starts) {
  const n = isRow ? width : height;
  const cells = new Int8Array(n).fill(EMPTY);
  for (let b = 0; b < clue.length; b++) {
    for (let p = starts[b]; p < starts[b] + clue[b]; p++) cells[p] = FILLED;
  }
  if (isRow) {
    const base = index * width;
    for (let x = 0; x < width; x++) grid[base + x] = cells[x];
  } else {
    for (let y = 0; y < height; y++) grid[y * width + index] = cells[y];
  }
}

/**
 * Pick the most constrained undecided line: fewest consistent placements.
 * Returns { isRow, index, count, known } or null when every line is decided.
 */
function pickBranchLine(grid, width, height, rows, cols) {
  let best = null;
  for (let y = 0; y < height; y++) {
    const known = lineKnown(grid, width, height, true, y);
    let hasUnknown = false;
    for (let i = 0; i < known.length; i++) {
      if (known[i] === UNKNOWN) {
        hasUnknown = true;
        break;
      }
    }
    if (!hasUnknown) continue;
    const c = countPlacements(rows[y], known, COUNT_CAP);
    if (c === 0) return { contradiction: true };
    if (best === null || c < best.count) {
      best = { isRow: true, index: y, count: c, known };
      if (c <= 2) return best;
    }
  }
  for (let x = 0; x < width; x++) {
    const known = lineKnown(grid, width, height, false, x);
    let hasUnknown = false;
    for (let i = 0; i < known.length; i++) {
      if (known[i] === UNKNOWN) {
        hasUnknown = true;
        break;
      }
    }
    if (!hasUnknown) continue;
    const c = countPlacements(cols[x], known, COUNT_CAP);
    if (c === 0) return { contradiction: true };
    if (best === null || c < best.count) {
      best = { isRow: false, index: x, count: c, known };
      if (c <= 2) return best;
    }
  }
  return best;
}

function dfs(grid, width, height, rows, cols, state) {
  if (state.nodes >= state.maxNodes) return null;
  state.nodes++;
  const prop = propagate(grid, width, height, rows, cols);
  if (!prop.ok) return null;
  if (prop.unknown === 0) return grid;

  const pick = pickBranchLine(grid, width, height, rows, cols);
  if (pick === null) return grid; // every line decided
  if (pick.contradiction) return null;
  const clue = pick.isRow ? rows[pick.index] : cols[pick.index];

  if (pick.count <= ENUM_LIMIT) {
    const placements = enumeratePlacements(clue, pick.known, ENUM_LIMIT);
    if (placements !== null) {
      for (const starts of placements) {
        if (state.nodes >= state.maxNodes) return null;
        const child = Int8Array.from(grid);
        applyPlacement(child, width, height, pick.isRow, pick.index, clue, starts);
        const solved = dfs(child, width, height, rows, cols, state);
        if (solved !== null) return solved;
      }
      return null;
    }
  }
  // Too many placements: branch on a single unknown cell of this line.
  let cell = -1;
  for (let i = 0; i < pick.known.length; i++) {
    if (pick.known[i] === UNKNOWN) {
      cell = i;
      break;
    }
  }
  if (cell < 0) return null;
  const idx = pick.isRow
    ? pick.index * width + cell
    : cell * width + pick.index;
  for (const value of [FILLED, EMPTY]) {
    if (state.nodes >= state.maxNodes) return null;
    const child = Int8Array.from(grid);
    child[idx] = value;
    const solved = dfs(child, width, height, rows, cols, state);
    if (solved !== null) return solved;
  }
  return null;
}

/**
 * Solve one puzzle. Returns { grid, solved, nodes }.
 * `maxNodes` is a fixed budget derived from the puzzle size — never the clock.
 */
export function solvePuzzle(width, height, rows, cols, maxNodes) {
  const grid = new Int8Array(width * height).fill(UNKNOWN);
  const state = { nodes: 0, maxNodes };
  const solved = dfs(grid, width, height, rows, cols, state);
  if (solved !== null) return { grid: solved, solved: true, nodes: state.nodes };
  // Search exhausted: return the propagated-but-unsolved grid so the caller
  // can still emit a well-formed (if unscored) answer.
  const fallback = new Int8Array(width * height).fill(UNKNOWN);
  propagate(fallback, width, height, rows, cols);
  return { grid: fallback, solved: false, nodes: state.nodes };
}
