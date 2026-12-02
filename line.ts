// line.ts — exact solving of one nonogram line.
//
// A line is a row or a column: `clue` is its block lengths, `known` is an
// Int8Array of length n with -1 = unknown, 0 = empty, 1 = filled.
// solveLine writes every cell the clue forces into `known` and reports
// whether anything changed, or whether the line is contradictory.
//
// Method: forward/backward dynamic programming over block placements.
//   A[i][j] = the first i blocks fit in the first j cells (cells 0..j-1).
//   B[i][j] = blocks i..k-1 fit in cells j..n-1.
// A block that starts at s needs the cell s-1 empty (its separator, unless
// s is 0) and the first i-1 blocks inside the cells before it; a block that
// ends at e needs the cell e+1 empty (unless e is n-1). A cell can be empty
// iff some split (first i blocks before it, rest after it) is feasible; it
// can be filled iff some block covers it with a feasible prefix and suffix.
// Cells with only one possibility are forced.
//
// countPlacements counts consistent placements, capped, for the search
// heuristic (fewest placements = most constrained line).
// enumeratePlacements lists them (capped) for branching.

export const UNKNOWN = -1;
export const EMPTY = 0;
export const FILLED = 1;

/** Prefix sums of "known empty" over a line, for O(1) range tests. */
function prefixSums(known) {
  const n = known.length;
  const emptyPref = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) {
    emptyPref[i + 1] = emptyPref[i] + (known[i] === EMPTY ? 1 : 0);
  }
  return emptyPref;
}

function rangeHasEmpty(emptyPref, a, b) {
  return emptyPref[b + 1] - emptyPref[a] > 0;
}

/**
 * Build the A/B tables. Returns null when the line is contradictory.
 * A and B are flat (k+1) x (n+1) Uint8Arrays, indexed [i*(n+1)+j].
 */
function buildTables(clue, known) {
  const n = known.length;
  const k = clue.length;
  const W = n + 1;
  const emptyPref = prefixSums(known);
  const A = new Uint8Array((k + 1) * W);
  const B = new Uint8Array((k + 1) * W);

  // A[0][j]: no blocks in the first j cells — none of them may be filled.
  A[0] = 1;
  for (let j = 1; j <= n; j++) {
    A[j] = A[j - 1] && known[j - 1] !== FILLED ? 1 : 0;
  }
  for (let i = 1; i <= k; i++) {
    const len = clue[i - 1];
    const row = i * W;
    const prev = (i - 1) * W;
    for (let j = 0; j <= n; j++) {
      let ok = 0;
      // Cell j-1 empty: the first i blocks already fit in the first j-1 cells.
      if (j > 0 && A[row + j - 1] && known[j - 1] !== FILLED) ok = 1;
      // Block i-1 ends exactly at j-1.
      if (!ok && j >= len) {
        const s = j - len;
        if (!rangeHasEmpty(emptyPref, s, j - 1)) {
          if (s === 0) {
            if (i === 1) ok = 1;
          } else if (known[s - 1] !== FILLED && A[prev + s - 1]) {
            ok = 1;
          }
        }
      }
      A[row + j] = ok;
    }
  }
  if (!A[k * W + n]) return null;

  // B[k][j]: no blocks left from cell j — none of them may be filled.
  B[k * W + n] = 1;
  for (let j = n - 1; j >= 0; j--) {
    B[k * W + j] = B[k * W + j + 1] && known[j] !== FILLED ? 1 : 0;
  }
  for (let i = k - 1; i >= 0; i--) {
    const len = clue[i];
    const row = i * W;
    const next = (i + 1) * W;
    for (let j = n; j >= 0; j--) {
      let ok = 0;
      // Cell j empty: blocks i.. fit from j+1.
      if (j < n && B[row + j + 1] && known[j] !== FILLED) ok = 1;
      // Block i starts exactly at j.
      if (!ok && j + len <= n) {
        const e = j + len;
        if (!rangeHasEmpty(emptyPref, j, e - 1)) {
          if (e === n) {
            if (i === k - 1) ok = 1;
          } else if (known[e] !== FILLED && B[next + e + 1]) {
            ok = 1;
          }
        }
      }
      B[row + j] = ok;
    }
  }
  if (!B[0]) return null;
  return { A, B, emptyPref, n, k, W };
}

/**
 * Solve one line in place. Returns:
 *   -1 contradiction, 0 no cell forced, 1 at least one cell forced.
 */
export function solveLine(clue, known) {
  const t = buildTables(clue, known);
  if (t === null) return -1;
  const { A, B, n, k, W } = t;

  // canBeEmpty[p]: some i with the first i blocks before p and the rest after p.
  const canEmpty = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    for (let i = 0; i <= k; i++) {
      if (A[i * W + p] && B[i * W + p + 1]) {
        canEmpty[p] = 1;
        break;
      }
    }
  }
  // canBeFilled[p]: difference array over block placements covering p.
  // A placement of block b at start s needs a feasible prefix (first b blocks
  // before the separator at s-1) and suffix (blocks after the separator at e).
  const diff = new Int32Array(n + 1);
  for (let b = 0; b < k; b++) {
    const len = clue[b];
    const rowA = b * W;
    const rowB = (b + 1) * W;
    for (let s = 0; s + len <= n; s++) {
      const e = s + len;
      if (rangeHasEmpty(t.emptyPref, s, e - 1)) continue;
      // Prefix: first b blocks in the cells before s, cell s-1 empty.
      let pre = 0;
      if (s === 0) pre = b === 0 ? 1 : 0;
      else if (known[s - 1] !== FILLED && A[rowA + s - 1]) pre = 1;
      if (!pre) continue;
      // Suffix: blocks b+1.. from e+1, cell e empty.
      let suf = 0;
      if (e === n) suf = b === k - 1 ? 1 : 0;
      else if (known[e] !== FILLED && B[rowB + e + 1]) suf = 1;
      if (!suf) continue;
      diff[s] += 1;
      diff[e] -= 1;
    }
  }
  let changed = 0;
  let cover = 0;
  for (let p = 0; p < n; p++) {
    cover += diff[p];
    if (known[p] !== UNKNOWN) continue;
    const canF = cover > 0 ? 1 : 0;
    const canE = canEmpty[p];
    if (!canF && !canE) return -1;
    if (!canF) {
      known[p] = EMPTY;
      changed = 1;
    } else if (!canE) {
      known[p] = FILLED;
      changed = 1;
    }
  }
  return changed;
}

/**
 * Count consistent placements of a line, capped at `cap` (returns cap+1 when
 * the true count exceeds cap). 0 means contradiction.
 */
export function countPlacements(clue, known, cap) {
  const n = known.length;
  const k = clue.length;
  const W = n + 1;
  const emptyPref = prefixSums(known);
  const C = new Float64Array((k + 1) * W);
  C[0] = 1;
  for (let j = 1; j <= n; j++) {
    C[j] = known[j - 1] !== FILLED ? C[j - 1] : 0;
    if (C[j] > cap) C[j] = cap + 1;
  }
  for (let i = 1; i <= k; i++) {
    const len = clue[i - 1];
    const row = i * W;
    const prev = (i - 1) * W;
    for (let j = 0; j <= n; j++) {
      let v = 0;
      if (j > 0 && known[j - 1] !== FILLED) v += C[row + j - 1];
      if (j >= len && !rangeHasEmpty(emptyPref, j - len, j - 1)) {
        const s = j - len;
        if (s === 0) {
          if (i === 1) v += 1;
        } else if (known[s - 1] !== FILLED) {
          v += C[prev + s - 1];
        }
      }
      C[row + j] = v > cap ? cap + 1 : v;
    }
  }
  return Math.min(C[k * W + n], cap + 1);
}

/**
 * Enumerate all consistent placements of a line as arrays of block start
 * positions. Returns null when there are more than `limit` placements.
 */
export function enumeratePlacements(clue, known, limit) {
  const n = known.length;
  const k = clue.length;
  const out = [];
  const starts = new Int32Array(k);
  // Minimum cells the remaining blocks need from position p.
  const minTail = new Int32Array(k + 1);
  for (let i = k - 1; i >= 0; i--) {
    minTail[i] = minTail[i + 1] + clue[i] + (i + 1 < k ? 1 : 0);
  }
  function rec(b, pos) {
    if (out.length > limit) return;
    // The cell right before pos is the separator after block b-1: it must
    // not be filled, or blocks b-1 and b would merge into one longer block.
    if (b > 0 && known[pos - 1] === FILLED) return;
    if (b === k) {
      // Remaining cells must hold no filled cell.
      for (let p = pos; p < n; p++) if (known[p] === FILLED) return;
      out.push(Array.from(starts));
      return;
    }
    const len = clue[b];
    const lastStart = n - minTail[b];
    for (let s = pos; s <= lastStart; s++) {
      // Cells between pos and s are empty, so none may be filled. A filled
      // cell there blocks every later start too.
      let ok = true;
      for (let p = pos; p < s; p++) {
        if (known[p] === FILLED) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
      for (let p = s; p < s + len; p++) {
        if (known[p] === EMPTY) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      starts[b] = s;
      rec(b + 1, s + len + 1);
      if (out.length > limit) return;
    }
  }
  rec(0, 0);
  return out.length > limit ? null : out;
}
