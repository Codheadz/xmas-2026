// Frozen Pond rules and solver (no three.js, so dev scripts can use it too).
//
// Map characters (row 0 is the back of the pond):
//   .  ice            R S T  rock, snowman, tree (solid)
//   O  hole (solid)   ~  snow patch: the dog stops on it
//   C  cracked ice: breaks into a hole once the dog has slid off it
//   P  present: the dog stops on it and picks it up
//   D  the dog's starting square (ice)
//
// A swipe slides the dog until the next square is solid (or the bank). It
// stops early on a snow patch or an uncollected present.

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
const SOLID = 'RSTO';

export function parse(map) {
  const rows = map.trim().split(/\s+/);
  const H = rows.length, W = rows[0].length;
  const grid = rows.map((r) => [...r]);
  let start = null;
  const presents = [], cracks = [];
  grid.forEach((row, r) => row.forEach((ch, c) => {
    if (ch === 'D') { start = [c, r]; row[c] = '.'; }
    if (ch === 'P') presents.push([c, r]);
    if (ch === 'C') cracks.push([c, r]);
  }));
  const index = (list) => new Map(list.map(([c, r], i) => [r * W + c, i]));
  return { W, H, grid, start, presents, cracks, presentAt: index(presents), crackAt: index(cracks) };
}

export function initialState(lv) {
  return { c: lv.start[0], r: lv.start[1], got: 0, broken: 0 };
}

// Returns { state, path: [[c, r], ...], picked: index|-1, broke: [indexes] }
// or null when the dog can't move that way.
export function move(lv, s, [dc, dr]) {
  let { c, r } = s;
  const path = [[c, r]];
  let broken = s.broken;
  const broke = [];
  let picked = -1;
  const leave = (cc, rr) => {
    const k = lv.crackAt.get(rr * lv.W + cc);
    if (k !== undefined && !(broken & (1 << k))) { broken |= 1 << k; broke.push(k); }
  };
  for (;;) {
    const nc = c + dc, nr = r + dr;
    if (nc < 0 || nr < 0 || nc >= lv.W || nr >= lv.H) break;
    const ch = lv.grid[nr][nc];
    if (SOLID.includes(ch)) break;
    const ck = lv.crackAt.get(nr * lv.W + nc);
    if (ck !== undefined && (broken & (1 << ck))) break;
    leave(c, r);
    c = nc; r = nr;
    path.push([c, r]);
    if (ch === '~') break;
    const pk = lv.presentAt.get(r * lv.W + c);
    if (pk !== undefined && !(s.got & (1 << pk))) { picked = pk; break; }
  }
  if (path.length === 1) return null;
  return { state: { c, r, got: picked >= 0 ? s.got | (1 << picked) : s.got, broken }, path, picked, broke };
}

export const won = (lv, s) => s.got === (1 << lv.presents.length) - 1;
const key = (s) => `${s.c},${s.r},${s.got},${s.broken}`;

// Breadth-first search. Returns { par, moves: [dirName...], states } or
// { par: -1 } when there is no solution.
export function solve(lv, from = initialState(lv), limit = 200000) {
  const seen = new Map([[key(from), null]]);
  let frontier = [from];
  let depth = 0;
  while (frontier.length && seen.size < limit) {
    depth++;
    const next = [];
    for (const s of frontier) {
      for (const name of DIR_NAMES) {
        const m = move(lv, s, DIRS[name]);
        if (!m) continue;
        const k = key(m.state);
        if (seen.has(k)) continue;
        seen.set(k, [key(s), name, s]);
        if (won(lv, m.state)) {
          const moves = [name];
          let back = seen.get(k);
          while (back && seen.get(back[0])) { back = seen.get(back[0]); moves.unshift(back[1]); }
          return { par: depth, moves, states: seen.size };
        }
        next.push(m.state);
      }
    }
    frontier = next;
  }
  return { par: -1, states: seen.size };
}
