// Light the Tree: the puzzle logic.
// Each cell holds a piece of wire with arms pointing N, E, S or W (a bitmask).
// Wires join when two neighbouring arms point at each other. Power starts at
// the plug in the trunk; the puzzle is solved when every cell is powered.

export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [
  { bit: N, dx: 0, dy: -1, back: S },
  { bit: E, dx: 1, dy: 0, back: W },
  { bit: S, dx: 0, dy: 1, back: N },
  { bit: W, dx: -1, dy: 0, back: E },
];

// Turn a set of arms a quarter turn clockwise, `k` times.
export function turn(arms, k = 1) {
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) arms = ((arms << 1) | (arms >> 3)) & 15;
  return arms;
}
export const armCount = (arms) => (arms & 1) + ((arms >> 1) & 1) + ((arms >> 2) & 1) + ((arms >> 3) & 1);

// Fewest clockwise taps to get from `from` to `to` (or -1 if impossible).
export function tapsBetween(from, to) {
  for (let k = 0; k < 4; k++) if (turn(from, k) === to) return k;
  return -1;
}

// Rows of the tree, top to bottom (cells in each row). A trunk with the plug
// is added below the last row.
export const LEVELS = [
  { rows: [1, 3, 5], taped: 1 },
  { rows: [1, 3, 5, 7], taped: 2 },
  { rows: [1, 3, 5, 3, 5, 7], taped: 2 },
  { rows: [1, 3, 5, 7, 5, 7], taped: 2 },
  { rows: [1, 3, 5, 3, 5, 7, 5, 7], taped: 2 },
  { rows: [1, 3, 5, 7, 5, 7, 9], taped: 2 },
  { rows: [1, 3, 5, 3, 5, 7, 5, 7, 9], taped: 1 },
  { rows: [1, 3, 5, 7, 5, 7, 9, 7, 9], taped: 1 },
  { rows: [1, 3, 5, 3, 5, 7, 5, 7, 9, 7, 9], taped: 0 },
  { rows: [1, 3, 5, 7, 3, 5, 7, 9, 5, 7, 9], taped: 0 },
];

export const BULB_COLOURS = ['red', 'gold', 'blue', 'green', 'pink', 'orange'];

function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Builds a solved tree, then scrambles it.
export function makePuzzle(spec, rnd = Math.random) {
  const cols = Math.max(...spec.rows);
  const rows = spec.rows.length + 1;
  const mid = (cols - 1) / 2;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  const cells = [];
  spec.rows.forEach((w, y) => {
    for (let x = mid - (w - 1) / 2; x <= mid + (w - 1) / 2; x++) {
      const c = { i: cells.length, x, y, sol: 0, kind: 'wire' };
      cells.push(c);
      grid[y][x] = c;
    }
  });
  const plug = { i: cells.length, x: mid, y: rows - 1, sol: 0, kind: 'plug' };
  cells.push(plug);
  grid[plug.y][plug.x] = plug;
  const at = (x, y) => (y >= 0 && y < rows && x >= 0 && x < cols ? grid[y][x] : null);

  // Random spanning tree grown out from the plug (randomised Prim's), which
  // gives lots of short branches, so lots of bulbs.
  const inTree = new Set([plug]);
  let frontier = [];
  const addEdges = (c) => {
    for (const d of DIRS) {
      const n = at(c.x + d.dx, c.y + d.dy);
      if (n && !inTree.has(n)) frontier.push({ from: c, to: n, d });
    }
  };
  addEdges(plug);
  while (inTree.size < cells.length) {
    frontier = frontier.filter((e) => !inTree.has(e.to));
    // Mostly random, but no crosses unless there is no other way.
    shuffle(frontier, rnd);
    const i = frontier.findIndex((e) => armCount(e.from.sol) < 3);
    const e = frontier.splice(i < 0 ? 0 : i, 1)[0];
    e.from.sol |= e.d.bit;
    e.to.sol |= e.d.back;
    inTree.add(e.to);
    addEdges(e.to);
  }

  // Leaves are bulbs; the single cell at the top is the star.
  const colours = shuffle(BULB_COLOURS.slice(), rnd);
  let ci = 0;
  for (const c of cells) {
    if (c.kind === 'plug') continue;
    if (c.y === 0) c.kind = 'star';
    else if (armCount(c.sol) === 1) { c.kind = 'bulb'; c.colour = colours[ci++ % colours.length]; }
  }

  // Scramble. The plug and the star only have one way to go, so they are
  // fixed; a few wires come "taped" in the right place as a foothold.
  const turnable = cells.filter((c) => c.kind !== 'plug' && c.kind !== 'star');
  const taped = new Set(shuffle(turnable.filter((c) => armCount(c.sol) >= 2 && c.sol !== 15), rnd).slice(0, spec.taped));
  for (const c of cells) {
    c.fixed = c.kind === 'plug' || c.kind === 'star' || taped.has(c);
    c.taped = taped.has(c);
    c.arms = c.sol;
    c.spin = 0; // total quarter turns, for smooth animation
    if (!c.fixed && c.sol !== 15) {
      let k = 1 + Math.floor(rnd() * 3);
      if (turn(c.sol, k) === c.sol) k = 1; // a straight has only two looks
      c.arms = turn(c.sol, k);
      c.spin = k;
    }
    c.par = c.fixed ? 0 : tapsBetween(c.arms, c.sol);
  }
  return { cols, rows, cells, grid, plug, par: cells.reduce((n, c) => n + c.par, 0) };
}

// Which cells have power, following joined wires from the plug.
export function powered(p) {
  const on = new Set([p.plug]);
  const stack = [p.plug];
  while (stack.length) {
    const c = stack.pop();
    for (const d of DIRS) {
      if (!(c.arms & d.bit)) continue;
      const n = p.grid[c.y + d.dy]?.[c.x + d.dx];
      if (n && !on.has(n) && n.arms & d.back) {
        on.add(n);
        stack.push(n);
      }
    }
  }
  return on;
}
