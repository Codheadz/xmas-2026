// Dev only: check every pond is solvable in exactly its listed par.
// node dev/check.mjs
import { parse, solve } from '../src/rules.js';
import { LEVELS } from '../src/levels.js';

let ok = true;
LEVELS.forEach((lv, i) => {
  const s = solve(parse(lv.map));
  const good = s.par === lv.par;
  ok &&= good;
  console.log(`${good ? 'ok ' : 'BAD'} ${i + 1} ${lv.name.padEnd(14)} par ${lv.par} solver ${s.par} (${s.states} states) ${s.moves?.join(' ')}`);
});
process.exit(ok ? 0 : 1);
