// Dev only: checks the puzzle logic in src/graph.js.
// node dev/check.mjs
// - every generated string has a layout with no tangles (its solution)
// - the scramble starts properly tangled
// - repeatedly taking the conure's hint untangles it (reports how many hints)
import { LEVELS, makeGraph, scramble, analyse, bestMove } from '../src/graph.js';

const HALF = [2.9, 4.4];      // a phone-shaped lawn, in world units
const TOUCH = 0.16;
let fail = 0;
const RUNS = 6;
const t0 = Date.now();
for (const [i, lv] of LEVELS.entries()) {
  const hints = [], starts = [];
  let stuck = 0;
  for (let r = 0; r < RUNS; r++) {
    const g = makeGraph(lv.k);
    // Fit the solution onto the lawn and check it.
    const s = Math.max(...g.solution.map((p) => Math.max(Math.abs(p[0]) / HALF[0], Math.abs(p[1]) / HALF[1])));
    const sol = g.solution.map((p) => [p[0] / s * 0.9, p[1] / s * 0.9]);
    const a = analyse(sol, g.edges, 0);
    if (a.count) { fail++; console.log(`level ${i + 1}: solution has ${a.count} tangles`); }
    if (g.edges.length !== lv.k * (lv.k - 2)) { fail++; console.log(`level ${i + 1}: ${g.edges.length} wires`); }
    let pos = scramble(g.n, g.edges, HALF);
    const c0 = analyse(pos, g.edges, TOUCH).count;
    starts.push(c0);
    if (c0 < 1) { fail++; console.log(`level ${i + 1}: scramble not tangled`); }
    let n = 0;
    const placed = new Set();
    while (analyse(pos, g.edges, TOUCH).count && n < g.n * 4) {
      const m = bestMove(pos, g.edges, HALF, TOUCH, g.solution, placed);
      if (!m) break;
      if (m.layout) placed.add(m.v);
      pos = pos.map((p, v) => (v === m.v ? m.to : p));
      n++;
    }
    if (analyse(pos, g.edges, TOUCH).count) stuck++;
    else hints.push(n);
  }
  const g = makeGraph(lv.k);
  const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-');
  console.log(`${i + 1}. ${lv.name.padEnd(13)} ${String(g.n).padStart(2)} bulbs ${String(g.edges.length).padStart(2)} wires  start tangles ~${avg(starts)}  hint-only solves ${hints.length}/${RUNS} in ~${avg(hints)} hints`);
  if (stuck > RUNS / 4) { fail++; console.log(`   hints got stuck ${stuck} times`); }
}
console.log(fail ? `FAILED (${fail})` : 'all good', `${Date.now() - t0} ms`);
process.exit(fail ? 1 : 0);
