// Wrapping puzzles: a rectangular box is cut into connected paper pieces.
// Cutting the grid up is how we know every puzzle can be solved.

export const LEVELS = [
  { w: 3, h: 3, n: 3 },
  { w: 3, h: 4, n: 4 },
  { w: 4, h: 4, n: 4 },
  { w: 4, h: 4, n: 5 },
  { w: 4, h: 5, n: 5 },
  { w: 5, h: 5, n: 6 },
  { w: 5, h: 5, n: 7 },
  { w: 5, h: 6, n: 7 },
];

export function normalize(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

// a quarter turn clockwise
export const rotate = (cells) => normalize(cells.map(([x, y]) => [-y, x]));

export const dims = (cells) => [
  Math.max(...cells.map((c) => c[0])) + 1,
  Math.max(...cells.map((c) => c[1])) + 1,
];

const sameShape = (a, b) => a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1]);
export const isSameShape = sameShape;

const isLine = (cells) => cells.length >= 4 &&
  (cells.every((c) => c[0] === cells[0][0]) || cells.every((c) => c[1] === cells[0][1]));

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function makePuzzle({ w, h, n }, rand = Math.random) {
  const total = w * h;
  const base = Math.floor(total / n);
  const extra = total - base * n;
  const neighbours = (c) => {
    const x = c % w, y = Math.floor(c / w), out = [];
    if (x > 0) out.push(c - 1);
    if (x < w - 1) out.push(c + 1);
    if (y > 0) out.push(c - w);
    if (y < h - 1) out.push(c + w);
    return out;
  };
  for (let attempt = 0; attempt < 5000; attempt++) {
    const owner = Array(total).fill(-1);
    const sizes = shuffle(Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0)), rand);
    const groups = [];
    let ok = true;
    for (let p = 0; p < n && ok; p++) {
      const start = owner.indexOf(-1);
      const group = [start];
      owner[start] = p;
      while (group.length < sizes[p]) {
        const options = [];
        for (const c of group) for (const nb of neighbours(c)) if (owner[nb] === -1 && !options.includes(nb)) options.push(nb);
        if (!options.length) { ok = false; break; }
        const pick = options[Math.floor(rand() * options.length)];
        owner[pick] = p;
        group.push(pick);
      }
      groups.push(group);
    }
    if (!ok) continue;
    const pieces = groups.map((group, id) => {
      const abs = group.map((c) => [c % w, Math.floor(c / w)]);
      const shape = normalize(abs);
      const ox = Math.min(...abs.map((c) => c[0]));
      const oy = Math.min(...abs.map((c) => c[1]));
      return { id, shape, ox, oy };
    });
    if (pieces.some((p) => isLine(p.shape))) continue;
    return pieces;
  }
  throw new Error('no puzzle');
}
