// Dev only: search random ponds for each level spec and print the best map.
// node dev/gen.mjs [levelNumber]
import { parse, solve } from '../src/rules.js';

const SPECS = [
  { W: 5, H: 6, solid: 4, patch: 0, crack: 0, hole: 0, gifts: 1, par: [2, 3] },
  { W: 5, H: 7, solid: 6, patch: 0, crack: 0, hole: 0, gifts: 1, par: [3, 4] },
  { W: 6, H: 7, solid: 7, patch: 0, crack: 0, hole: 0, gifts: 1, par: [4, 5] },
  { W: 6, H: 8, solid: 7, patch: 1, crack: 0, hole: 0, gifts: 1, par: [5, 6], need: ['patch'] },
  { W: 6, H: 8, solid: 8, patch: 2, crack: 0, hole: 1, gifts: 1, par: [6, 7], need: ['patch'] },
  { W: 7, H: 8, solid: 8, patch: 0, crack: 2, hole: 0, gifts: 1, par: [5, 6], need: ['crack'] },
  { W: 7, H: 9, solid: 9, patch: 1, crack: 3, hole: 1, gifts: 1, par: [7, 8], need: ['crack', 'patch'] },
  { W: 7, H: 9, solid: 9, patch: 1, crack: 0, hole: 1, gifts: 2, par: [6, 8], need: ['patch'] },
  { W: 7, H: 9, solid: 9, patch: 1, crack: 3, hole: 1, gifts: 2, par: [8, 9], need: ['crack'] },
  { W: 7, H: 10, solid: 10, patch: 2, crack: 2, hole: 2, gifts: 2, par: [9, 10], need: ['crack', 'patch'] },
  { W: 7, H: 10, solid: 10, patch: 2, crack: 2, hole: 1, gifts: 3, par: [9, 11], need: ['patch'] },
  { W: 7, H: 10, solid: 11, patch: 2, crack: 4, hole: 2, gifts: 3, par: [11, 13], need: ['crack', 'patch'] }
];

let seed = 12345;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const ri = (n) => Math.floor(rnd() * n);

function make(sp) {
  const g = Array.from({ length: sp.H }, () => Array(sp.W).fill('.'));
  const free = () => { for (;;) { const c = ri(sp.W), r = ri(sp.H); if (g[r][c] === '.') return [c, r]; } };
  const put = (ch, n) => { for (let i = 0; i < n; i++) { const [c, r] = free(); g[r][c] = typeof ch === 'function' ? ch() : ch; } };
  put(() => 'RRRSTT'[ri(6)], sp.solid);
  put('~', sp.patch);
  put('C', sp.crack);
  put('O', sp.hole);
  put('P', sp.gifts);
  // The dog starts somewhere in the front two rows.
  for (;;) { const c = ri(sp.W), r = sp.H - 1 - ri(2); if (g[r][c] === '.') { g[r][c] = 'D'; break; } }
  return g.map((r) => r.join('')).join('\n');
}

const swap = (map, from, to) => map.replace(new RegExp(`[${from}]`, 'g'), to);

function score(map, sp) {
  const lv = parse(map);
  const s = solve(lv);
  if (s.par < sp.par[0] || s.par > sp.par[1]) return null;
  let bonus = 0;
  if (sp.need?.includes('patch')) {
    const p = solve(parse(swap(map, '~', '.'))).par;
    if (p !== -1 && p <= s.par) return null;
  }
  if (sp.need?.includes('crack')) {
    const solid = solve(parse(swap(map, 'C', 'O'))).par;
    if (solid !== -1 && solid <= s.par) return null;
    const ice = solve(parse(swap(map, 'C', '.'))).par;
    if (ice !== -1 && ice < s.par) bonus += 40; // breaking ice costs you: a trap.
  }
  // Prefer lots of places to get lost.
  return { par: s.par, moves: s.moves, states: s.states, score: s.states + bonus + s.par * 10 };
}

const which = process.argv[2] ? [Number(process.argv[2]) - 1] : SPECS.map((_, i) => i);
for (const i of which) {
  const sp = SPECS[i];
  let best = null;
  for (let tries = 0; tries < 40000; tries++) {
    const map = make(sp);
    const sc = score(map, sp);
    if (sc && (!best || sc.score > best.score)) best = { map, ...sc };
  }
  console.log(`// ${i + 1}: par ${best?.par} states ${best?.states} ${best?.moves?.join(' ')}`);
  console.log(best ? `\`\n${best.map}\`,` : 'none');
}
