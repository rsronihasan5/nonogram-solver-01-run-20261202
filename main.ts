// main.ts — entry point. Reads /input/<id>/puzzle.txt for i001..i010 and
// writes /output/<id>/solution.txt, creating /output/<id>/ itself.
//
// Node 22 runs this file as-is (erasable TypeScript; this code is plain
// JavaScript). Usage: node main.ts [inputDir] [outputDir] — the grader runs
// it with no arguments, in which case the input/output directories come
// from the MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR environment variables the
// harness sets (in the grading container those are /input and /output), and
// fall back to /input and /output when unset. No clock, no randomness, no
// other environment reads: the same input always yields byte-identical
// output. Work is budgeted by puzzle size only, never by elapsed time, so
// the run stays well inside the 60 s wall budget on any machine.
//
// Strategy by size (the set mixes 15-25, 20-30, 40-50 and 60-70 puzzles):
//   - Small puzzles (max side <= 32): propagation + backtracking search
//     over line placements. Line solving nearly finishes these, so the
//     search is a handful of nodes and solves them.
//   - Large puzzles (max side > 32): propagation only. These are
//     nearly-unique random puzzles where line solving leaves almost every
//     cell unknown and search cannot finish inside the budget, so the
//     solver writes the propagated grid (unknown cells as '.') — a
//     well-formed answer that scores 0 rather than risking the wall.
// A puzzle the search cannot finish inside its node budget still gets a
// well-formed answer file (unknown cells written as '.'), so the instance is
// answered in format even when it scores 0.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parsePuzzle } from './parse.ts';
import { solvePuzzle } from './search.ts';
import { propagate } from './propagate.ts';
import { UNKNOWN } from './line.ts';
import { gridToText } from './output.ts';

const IDS = ['i001', 'i002', 'i003', 'i004', 'i005', 'i006', 'i007', 'i008', 'i009', 'i010'];

/** Puzzles up to this side use the backtracking search. */
export const SEARCH_MAX_SIDE = 32;

/** Node budget for one puzzle, from its size only. */
export function nodeBudget(width, height) {
  return 4000 + 6 * width * height;
}

export function run(inputDir, outputDir) {
  const results = [];
  for (const id of IDS) {
    const text = readFileSync(join(inputDir, id, 'puzzle.txt'), 'utf8');
    const { width, height, rows, cols } = parsePuzzle(text);
    let grid;
    let solved = false;
    if (Math.max(width, height) <= SEARCH_MAX_SIDE) {
      const r = solvePuzzle(width, height, rows, cols, nodeBudget(width, height));
      grid = r.grid;
      solved = r.solved;
    } else {
      grid = new Int8Array(width * height).fill(UNKNOWN);
      propagate(grid, width, height, rows, cols);
      solved = false;
    }
    mkdirSync(join(outputDir, id), { recursive: true });
    writeFileSync(join(outputDir, id, 'solution.txt'), gridToText(grid, width, height));
    results.push({ id, width, height, solved });
  }
  return results;
}

const inputDir =
  process.argv[2] ?? process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir =
  process.argv[3] ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
run(inputDir, outputDir);
