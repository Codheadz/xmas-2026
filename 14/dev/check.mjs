// Dev only: checks the generator for every tree.
import { LEVELS, makePuzzle, powered, armCount } from '../src/puzzle.js';
LEVELS.forEach((spec, li) => {
  let bad = 0, preSolved = 0, par = 0, bulbs = 0, crosses = 0, startLit = 0;
  for (let n = 0; n < 300; n++) {
    const p = makePuzzle(spec);
    const start = powered(p).size;
    if (start === p.cells.length) preSolved++;
    startLit += start / p.cells.length;
    par += p.par;
    bulbs += p.cells.filter((c) => c.kind === 'bulb').length;
    crosses += p.cells.filter((c) => c.sol === 15).length;
    const star = p.cells.find((c) => c.kind === 'star');
    if (star.sol !== 4 || p.plug.sol !== 1) bad++;
    for (const c of p.cells) c.arms = c.sol;
    if (powered(p).size !== p.cells.length) bad++;
  }
  const cells = spec.rows.reduce((a, b) => a + b, 1);
  console.log(`tree ${li + 1}: ${cells} cells, par ${(par / 300).toFixed(1)}, bulbs ${(bulbs / 300).toFixed(1)}, crosses ${(crosses / 300).toFixed(2)}, start lit ${(100 * startLit / 300).toFixed(0)}%, pre-solved ${preSolved}, bad ${bad}`);
});
