// Dev only: checks the tray rules. node dev/check.mjs
import { move, spawn, canMove, newTile, SIZE } from '../src/tray.js';
const assert = (ok, msg) => { if (!ok) { console.error('FAIL', msg); process.exit(1); } };
const row = (tiers, r = 0) => tiers.map((t, c) => t && newTile(t, r, c)).filter(Boolean);
const tiersOf = (tiles, r = 0) => { const a = Array(SIZE).fill(0); for (const t of tiles) if (t.r === r) a[t.c] = t.tier; return a.join(','); };
const cases = [
  [[1, 1, 0, 0], 'left', '2,0,0,0'], [[1, 1, 1, 1], 'left', '2,2,0,0'], [[1, 1, 1, 0], 'left', '2,1,0,0'],
  [[1, 1, 1, 0], 'right', '0,0,1,2'], [[2, 1, 1, 0], 'left', '2,2,0,0'], [[1, 0, 0, 1], 'right', '0,0,0,2'],
  [[3, 3, 2, 2], 'right', '0,0,4,3'], [[1, 2, 3, 4], 'left', null],
];
for (const [inp, dir, want] of cases) {
  const r = move(row(inp), dir);
  assert(want === null ? r === null : r && tiersOf(r.tiles) === want, `${inp} ${dir} -> ${r && tiersOf(r.tiles)} want ${want}`);
}
// columns
const col = [newTile(1, 0, 2), newTile(1, 3, 2)];
const up = move(col, 'up'); assert(up.tiles.length === 1 && up.tiles[0].r === 0 && up.tiles[0].tier === 2, 'up merge');
const down = move(col, 'down'); assert(down.tiles[0].r === 3, 'down merge');
// every old tile is accounted for in slid, merged ones marked gone
const m = move(row([1, 1, 2, 2]), 'left');
assert(m.slid.length === 4 && m.slid.filter((s) => s.gone).length === 4 && m.points === 4 + 8, 'slid and points');
// random games: tile count, ids unique, play to the end
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let bestTier = 0, totalMoves = 0;
for (let g = 0; g < 200; g++) {
  let tiles = []; spawn(tiles, rnd); spawn(tiles, rnd);
  let n = 0;
  while (canMove(tiles) && n < 5000) {
    const dirs = ['left', 'down', 'right', 'up'];
    let r = null;
    for (const d of dirs.sort(() => rnd() - 0.5)) { r = move(tiles, d); if (r) break; }
    tiles = r.tiles; spawn(tiles, rnd); n++;
    const cells = new Set(tiles.map((t) => t.r * 4 + t.c));
    assert(cells.size === tiles.length && tiles.length <= 16, 'overlap');
    assert(new Set(tiles.map((t) => t.id)).size === tiles.length, 'ids');
  }
  totalMoves += n; bestTier = Math.max(bestTier, ...tiles.map((t) => t.tier));
}
console.log('ok; random play avg moves', Math.round(totalMoves / 200), 'best tier', bestTier);
