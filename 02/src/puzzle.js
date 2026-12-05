// Puzzle rules and generator for Snowball Sums. No DOM code, so it can be tested in Node.

export const OPS = ['+', '−', '×', '÷'];
const EASY = OPS.slice(0, 2);
const MEDIUM = OPS.slice(0, 3);

// need = fewest sums that can make the target, so no house is a one-step giveaway.
// must = a sum introduced at this stage that the target can't be made without.
export const LEVELS = [
  { ops: EASY, count: 3, max: 6, low: 5, high: 14, need: 2 },
  { ops: EASY, must: '−', count: 4, max: 20, low: 25, high: 50, need: 3 },
  { ops: MEDIUM, must: '×', count: 3, max: 9, low: 16, high: 50, need: 2 },
  { ops: MEDIUM, must: '×', count: 4, max: 12, low: 80, high: 180, need: 3 },
  { ops: OPS, must: '÷', count: 4, max: 12, low: 10, high: 60, need: 3 },
  { ops: OPS, must: '÷', count: 5, max: 20, low: 100, high: 250, need: 3 }
];

// Every house can be solved without any step going above this, to keep the mental maths fair.
export const EASY_LIMIT = 500;

export const leaf = (value) => ({ value, text: String(value), rank: 3 });

// Joins two snowballs. Returns null when the sum isn't allowed:
// nothing left over, below zero, or a division that isn't exact.
export function combine(a, op, b) {
  const value = op === '+' ? a.value + b.value
    : op === '−' ? a.value - b.value
    : op === '×' ? a.value * b.value
    : a.value / b.value;
  if (value < 1 || !Number.isInteger(value)) return null;
  const rank = op === '×' || op === '÷' ? 2 : 1;
  const wrap = (ball, needed) => (needed ? `(${ball.text})` : ball.text);
  const left = wrap(a, a.rank < rank);
  const right = wrap(b, b.rank < rank || (op === '−' && b.rank === 1) || (op === '÷' && b.rank === 2));
  return { value, text: `${left} ${op} ${right}`, rank };
}

function* moves(balls, ops, limit) {
  for (let i = 0; i < balls.length; i++) {
    for (let j = 0; j < balls.length; j++) {
      if (i === j) continue;
      for (const op of ops) {
        if ((op === '+' || op === '×') && i > j) continue; // + and × work either way round
        const made = combine(balls[i], op, balls[j]);
        if (!made || made.value > limit) continue;
        const next = balls.filter((_, k) => k !== i && k !== j);
        next.push(made);
        yield { a: balls[i], op, b: balls[j], made, next };
      }
    }
  }
}

// Shortest list of moves from these snowballs to the target, or null if it can't be done.
// Prefers a way that keeps the numbers small; the player's own moves may leave only a bigger one.
export function solve(balls, target, ops) {
  for (const limit of [EASY_LIMIT, Infinity]) {
    for (let depth = 1; depth < balls.length; depth++) {
      const found = search(balls, target, ops, depth, limit);
      if (found) return found;
    }
  }
  return null;
}

function search(balls, target, ops, depth, limit) {
  for (const move of moves(balls, ops, limit)) {
    if (depth === 1) {
      if (move.made.value === target) return [move];
    } else {
      const rest = search(move.next, target, ops, depth - 1, limit);
      if (rest) return [move, ...rest];
    }
  }
  return null;
}

// Every value that can be made, mapped to the fewest sums it takes.
function reachable(balls, ops, limit = Infinity) {
  const fewest = new Map();
  (function walk(current, used) {
    for (const move of moves(current, ops, limit)) {
      const { value } = move.made;
      if (!fewest.has(value) || fewest.get(value) > used + 1) fewest.set(value, used + 1);
      walk(move.next, used + 1);
    }
  })(balls, 0);
  return fewest;
}

export function makePuzzle(level, random = Math.random) {
  const { ops, must, count, max, low, high, need } = LEVELS[level];
  const int = (n) => Math.floor(random() * n);
  for (;;) {
    const numbers = [];
    while (numbers.length < count) {
      const n = 1 + int(max);
      if (!numbers.includes(n)) numbers.push(n);
    }
    const balls = numbers.map(leaf);
    const fewest = reachable(balls, ops, EASY_LIMIT);
    const without = must && reachable(balls, ops.filter((op) => op !== must));
    const targets = [...fewest.keys()].filter((v) =>
      v >= low && v <= high && fewest.get(v) >= need && !numbers.includes(v) && !without?.has(v));
    if (targets.length) return { numbers, target: targets[int(targets.length)] };
  }
}
