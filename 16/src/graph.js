// Puzzle logic for Untangle the Lights (no three.js here, so dev/check.mjs
// can run it in node).
//
// Each string of lights is built from k random straight lines: every place
// two lines cross becomes a bulb, and neighbouring bulbs along a line are
// joined by a wire. That layout has no crossings, so every puzzle can be
// solved. The bulbs are then scrambled round a ring.

export const LEVELS = [
  { k: 4, name: 'Porch Rail' },
  { k: 4, name: 'Front Door' },
  { k: 5, name: 'Garden Gate' },
  { k: 5, name: 'Bird Table' },
  { k: 5, name: 'Window Box' },
  { k: 6, name: 'Dog Kennel' },
  { k: 6, name: 'Big Fir Tree' },
  { k: 6, name: 'Whole House' }
];

export function makeGraph(k, rand = Math.random) {
  for (let tries = 0; ; tries++) {
    // Loosen the fairness rules if a good layout is slow to turn up, so this
    // never stalls the page.
    const relax = tries < 400 ? 1 : tries < 1500 ? 0.5 : 0;
    const lines = [];
    for (let i = 0; i < k; i++) {
      const a = rand() * Math.PI;
      lines.push({ p: [rand() - 0.5, rand() - 0.5], d: [Math.cos(a), Math.sin(a)] });
    }
    // Lines that are nearly parallel put their crossing far away: try again.
    let ok = true;
    for (let i = 0; i < k && ok; i++) {
      for (let j = i + 1; j < k && ok; j++) {
        if (Math.abs(cross(lines[i].d, lines[j].d)) < 0.3) ok = false;
      }
    }
    if (!ok) continue;
    const pts = [];
    const onLine = lines.map(() => []);
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const A = lines[i], B = lines[j];
        const den = cross(A.d, B.d);
        const w = [B.p[0] - A.p[0], B.p[1] - A.p[1]];
        const t = cross(w, B.d) / den;
        const s = cross(w, A.d) / den;
        const v = pts.length;
        pts.push([A.p[0] + t * A.d[0], A.p[1] + t * A.d[1]]);
        onLine[i].push([t, v]);
        onLine[j].push([s, v]);
      }
    }
    // Keep the solved layout fair: bulbs well apart and not sitting on wires.
    const span = Math.max(...pts.map((p) => Math.hypot(p[0], p[1])));
    if (relax && span > 2.2 / relax) continue;
    const edges = [];
    for (const list of onLine) {
      list.sort((a, b) => a[0] - b[0]);
      for (let q = 1; q < list.length; q++) edges.push([list[q - 1][1], list[q][1]]);
    }
    const gap = span * Math.max(0.015, 0.07 * relax);
    let tight = false;
    for (let a = 0; a < pts.length && !tight; a++) {
      for (let b = 0; b < edges.length && !tight; b++) {
        const [u, w] = edges[b];
        if (u !== a && w !== a && segDist(pts[a], pts[u], pts[w]) < gap) tight = true;
      }
    }
    if (tight || analyse(pts, edges, 0).count) continue;
    return { n: pts.length, edges, solution: pts };
  }
}

// Bulbs round a ring in random order, retried until it's properly tangled.
export function scramble(n, edges, half, rand = Math.random) {
  const [hw, hd] = half;
  let best = null, bestC = -1;
  for (let tries = 0; tries < 40; tries++) {
    const order = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const spin = rand() * Math.PI * 2;
    const pos = new Array(n);
    order.forEach((v, i) => {
      const a = spin + (i / n) * Math.PI * 2;
      pos[v] = [Math.cos(a) * hw * 0.82, Math.sin(a) * hd * 0.82];
    });
    const c = analyse(pos, edges, 0.1).count;
    if (c > bestC) { best = pos; bestC = c; }
    if (c >= Math.max(3, n * 0.6)) break;
  }
  return best;
}

const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

export function segCross(a, b, c, d) {
  // A little slack so wires along the same straight line don't count as
  // crossing through rounding errors.
  const e = 1e-9 * ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (d[0] - c[0]) ** 2 + (d[1] - c[1]) ** 2);
  const opp = (p, q) => (p > e && q < -e) || (p < -e && q > e);
  return opp(orient(a, b, c), orient(a, b, d)) && opp(orient(c, d, a), orient(c, d, b));
}

export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

// Count crossings (and bulbs sitting on wires that aren't theirs) and mark
// which wires and bulbs are tangled. A bulb is lit when it and all its wires
// are clear.
export function analyse(pos, edges, touch) {
  const badEdge = new Array(edges.length).fill(false);
  const badBulb = new Array(pos.length).fill(false);
  let count = 0;
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const [c, d] = edges[j];
      if (a === c || a === d || b === c || b === d) continue;
      if (segCross(pos[a], pos[b], pos[c], pos[d])) { count++; badEdge[i] = badEdge[j] = true; }
    }
    for (let v = 0; v < pos.length; v++) {
      if (v === a || v === b) continue;
      if (segDist(pos[v], pos[a], pos[b]) < touch) { count++; badEdge[i] = true; badBulb[v] = true; }
    }
  }
  const lit = pos.map((_, v) => !badBulb[v]);
  edges.forEach(([a, b], i) => { if (badEdge[i]) lit[a] = lit[b] = false; });
  return { count, badEdge, lit };
}

// Tangles that involve bulb v (sitting at p): the only ones that change when v moves.
function local(v, p, pos, edges, inc, touch) {
  let c = 0;
  const at = (u) => (u === v ? p : pos[u]);
  for (const i of inc[v]) {
    const [a, b] = edges[i];
    for (let j = 0; j < edges.length; j++) {
      const [x, y] = edges[j];
      if (x === a || x === b || y === a || y === b) continue;
      if (segCross(at(a), at(b), pos[x], pos[y])) c++;
    }
    for (let u = 0; u < pos.length; u++) {
      if (u !== a && u !== b && segDist(pos[u], at(a), at(b)) < touch) c++;
    }
  }
  for (const [x, y] of edges) {
    if (x !== v && y !== v && segDist(p, pos[x], pos[y]) < touch) c++;
  }
  return c;
}

export function incidence(n, edges) {
  const inc = Array.from({ length: n }, () => []);
  edges.forEach(([a, b], i) => { inc[a].push(i); inc[b].push(i); });
  return inc;
}

// The solved layout scaled to fit the lawn.
export function fitSolution(solution, half) {
  const xs = solution.map((p) => p[0]), ys = solution.map((p) => p[1]);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const s = Math.min(half[0] * 0.85 / ((Math.max(...xs) - Math.min(...xs)) / 2 || 1),
    half[1] * 0.85 / ((Math.max(...ys) - Math.min(...ys)) / 2 || 1));
  return solution.map((p) => [(p[0] - cx) * s, (p[1] - cy) * s]);
}

// The conure's hint: the single bulb move that clears the most tangles,
// searched over a grid of free spots on the lawn. If no single move helps,
// it moves the most tangled bulb to its place in the solved layout instead.
// Bulbs it has put in their solved place (`placed`) stay put, so taking hint
// after hint always finishes the puzzle.
export function bestMove(pos, edges, half, touch, solution, placed = new Set(), rand = Math.random) {
  const [hw, hd] = half;
  const inc = incidence(pos.length, edges);
  const { lit } = analyse(pos, edges, touch);
  const spots = [];
  const G = 14, H = Math.max(10, Math.round(G * hd / hw));
  for (let i = 0; i <= G; i++) {
    for (let j = 0; j <= H; j++) {
      spots.push([(i / G * 2 - 1) * hw * 0.92 + (rand() - 0.5) * 0.05, (j / H * 2 - 1) * hd * 0.92 + (rand() - 0.5) * 0.05]);
    }
  }
  const room = touch * 3;
  let best = null;
  for (let v = 0; v < pos.length; v++) {
    if (lit[v] || placed.has(v)) continue;
    const now = local(v, pos[v], pos, edges, inc, touch);
    for (const s of spots) {
      if (pos.some((q, u) => u !== v && Math.hypot(q[0] - s[0], q[1] - s[1]) < room)) continue;
      const gain = now - local(v, s, pos, edges, inc, touch);
      // Prefer bigger gains, then shorter trips.
      const score = gain - Math.hypot(s[0] - pos[v][0], s[1] - pos[v][1]) * 0.01;
      if (!best || score > best.score) best = { v, to: s, gain, score };
    }
  }
  if (best && best.gain > 0) return best;
  if (!solution) return best;
  const sol = fitSolution(solution, half);
  let pick = null;
  for (let v = 0; v < pos.length; v++) {
    if (placed.has(v)) continue;
    const c = local(v, pos[v], pos, edges, inc, touch);
    if (!pick || c > pick.c) pick = { v, c };
  }
  if (!pick) return best;
  return { v: pick.v, to: sol[pick.v], gain: 0, score: 0, layout: true };
}
