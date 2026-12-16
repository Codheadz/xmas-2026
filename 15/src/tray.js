// Game rules for the 4×4 baking tray, kept free of the page so they can be tested.
// Each tile is { id, tier, r, c }. A move slides every tile as far as it goes;
// two of the same treat that meet join into the next treat up (once per move).

export const SIZE = 4;
export const VALUE = (tier) => 2 ** tier; // points for baking a treat of this tier

let nextId = 1;
export const newTile = (tier, r, c) => ({ id: nextId++, tier, r, c });
export const setNextId = (n) => { nextId = Math.max(nextId, n); };

export function emptyCells(tiles) {
  const used = new Set(tiles.map((t) => t.r * SIZE + t.c));
  const out = [];
  for (let i = 0; i < SIZE * SIZE; i++) if (!used.has(i)) out.push({ r: Math.floor(i / SIZE), c: i % SIZE });
  return out;
}

// A new treat appears on an empty spot: usually a Sugar Star, sometimes a Candy Cane.
export function spawn(tiles, rnd = Math.random) {
  const free = emptyCells(tiles);
  if (!free.length) return null;
  const { r, c } = free[Math.floor(rnd() * free.length)];
  const t = newTile(rnd() < 0.9 ? 1 : 2, r, c);
  tiles.push(t);
  return t;
}

export const DIRS = {
  left: { dr: 0, dc: -1 }, right: { dr: 0, dc: 1 },
  up: { dr: -1, dc: 0 }, down: { dr: 1, dc: 0 },
};

// Slide everything one way. Returns the new tiles and what happened, or null if nothing moved.
// `slid` lists every old tile with where it ends up (gone: true if it was baked into
// something new); `merged` lists the new treats baked.
export function move(tiles, dir) {
  const { dr, dc } = DIRS[dir];
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (const t of tiles) grid[t.r][t.c] = t;
  const slid = [];
  const merged = [];
  const out = [];
  let moved = false;
  for (let line = 0; line < SIZE; line++) {
    // the cells of this line, starting from the edge the tiles slide towards
    const cells = [];
    for (let k = 0; k < SIZE; k++) {
      const far = SIZE - 1 - k;
      cells.push(dr === 0 ? { r: line, c: dc > 0 ? far : k } : { r: dr > 0 ? far : k, c: line });
    }
    const placed = []; // { tile, from, fresh } in slide order
    for (const { r, c } of cells) {
      const t = grid[r][c];
      if (!t) continue;
      const top = placed[placed.length - 1];
      if (top && !top.fresh && top.tile.tier === t.tier) {
        const baked = newTile(t.tier + 1, top.tile.r, top.tile.c);
        slid.push({ tile: t, r: baked.r, c: baked.c, gone: true });
        top.from.gone = true;
        placed[placed.length - 1] = { tile: baked, fresh: true };
        merged.push(baked);
        moved = true;
      } else {
        const at = cells[placed.length];
        if (at.r !== r || at.c !== c) moved = true;
        const from = { tile: t, r: at.r, c: at.c, gone: false };
        slid.push(from);
        placed.push({ tile: { ...t, r: at.r, c: at.c }, from, fresh: false });
      }
    }
    for (const p of placed) out.push(p.tile);
  }
  if (!moved) return null;
  const points = merged.reduce((sum, m) => sum + VALUE(m.tier), 0);
  return { tiles: out, slid, merged, points };
}

export const canMove = (tiles) => Object.keys(DIRS).some((d) => move(tiles, d));
