// output.ts — render a solved grid as solution.txt text.

export function gridToText(grid, width, height) {
  const out = [];
  for (let y = 0; y < height; y++) {
    let line = '';
    const base = y * width;
    for (let x = 0; x < width; x++) {
      line += grid[base + x] === 1 ? '#' : '.';
    }
    out.push(line);
  }
  return out.join('\n') + '\n';
}
