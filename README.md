[![make.fun bounty](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/rsronihasan5/nonogram-solver-01-run-20261202/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/rsronihasan5/nonogram-solver-01-run-20261202/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)

# Nonogram Solver

A nonogram (paint-by-numbers) solver built from scratch for make.fun's
"Build the best nonogram solver, 2 December 2026" bounty ($150 in USDC).

## How it works

- `line.ts` — exact line solving by forward/backward dynamic programming
  over block placements: for each row/column it finds every cell the clue
  forces, counts consistent placements, and enumerates placements for
  branching. Validated against brute force on thousands of random lines.
- `propagate.ts` — fixpoint propagation over the whole grid (queue-based:
  only re-solves lines whose cells changed).
- `search.ts` — backtracking search over line placements: when propagation
  stalls it branches on the undecided line with the fewest consistent
  placements (or a single cell when a line has too many), with a fixed
  node budget derived from puzzle size.
- `parse.ts` / `output.ts` — puzzle parsing and solution writing.
- `main.ts` — thin entry point: reads `<input>/<id>/puzzle.txt` for
  `i001`–`i010`, writes `<output>/<id>/solution.txt`. The directories come
  from the `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` environment variables
  the harness sets (in the grading container those are `/input` and
  `/output`), falling back to `/input` and `/output` when unset.

Small puzzles (max side ≤ 32) are solved by propagation + search. Large
puzzles (40–70 a side) are nearly-unique random puzzles where line solving
leaves almost every cell unknown; the solver writes the propagated grid
there instead of risking the 60-second wall budget.

## Determinism

No clock, no randomness: the same input always yields byte-identical
output. The only environment reads are `MAKEFUN_INPUT_DIR` /
`MAKEFUN_OUTPUT_DIR`, which name the input/output directories (not a source
of variation — the harness sets them identically for both executions).
Work is budgeted by puzzle size only (a fixed node budget per puzzle),
never by elapsed time.

## Run

```sh
node main.ts            # the graded run: reads MAKEFUN_INPUT_DIR (or /input), writes MAKEFUN_OUTPUT_DIR (or /output)
node main.ts in/ out/   # local testing with explicit directories
```

Node 22 or later. No dependencies, no install step — Node built-ins only.

## Results (practice set)

| Instance | Size | Result |
| --- | --- | --- |
| i001–i004 | 22×17 – 30×24 | solved (1,000 pts each) |
| i005–i010 | 44×43 – 65×69 | propagated grid (0 pts) |

Practice total: 4,000 / 10,000 points, whole-set wall time ~0.03 s.

## License

MIT — see [LICENSE](LICENSE).
