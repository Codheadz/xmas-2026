// Word search puzzles: themed word pools, grid sizes, and the grid builder.

export const THEMES = {
  Tree: 'TREE STAR BAUBLE TINSEL LIGHTS ANGEL GARLAND BOWS CONES RIBBON'.split(' '),
  Kitchen: 'COCOA MINCE PIE CAKE ICING SUGAR SPICE TURKEY GRAVY PUDDING CANDY ROAST TOAST'.split(' '),
  Winter: 'SNOW SLED SKATE FROST ICE SCARF MITTS BOOTS FLAKE HAT COLD SLEET'.split(' '),
  'North Pole': 'ELF ELVES SANTA SLEIGH REINDEER COMET RUDOLPH TOYS GIFTS NORTH SACK CHIMNEY'.split(' '),
  Pets: 'PUPPY DOG BIRD CONURE PARROT WINGS FEATHER TAIL PAWS FETCH WOOF BONE BEAK PERCH SQUAWK GOLDEN'.split(' '),
};

// Every level has across, down and diagonal words. Later levels add more diagonals, then backwards.
const BASIC = [[1, 0], [0, 1], [1, 1]];
const MORE = [[1, 0], [0, 1], [1, 1], [-1, 1]];
const FORWARD = [[1, 0], [0, 1], [1, 1], [-1, 1], [1, -1]];
const ALL = [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]];

export const LEVELS = [
  { theme: 'Tree', cols: 7, rows: 7, count: 5, dirs: BASIC },
  { theme: 'Kitchen', cols: 8, rows: 8, count: 6, dirs: MORE },
  { theme: 'Winter', cols: 8, rows: 9, count: 7, dirs: FORWARD },
  { theme: 'North Pole', cols: 9, rows: 10, count: 8, dirs: ALL },
  { theme: 'Pets', cols: 9, rows: 10, count: 10, dirs: ALL },
];

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const rev = (s) => [...s].reverse().join('');
const clash = (a, b) => a.includes(b) || b.includes(a) || a.includes(rev(b)) || b.includes(rev(a));

export function makePuzzle(level, rand = Math.random) {
  const { theme, cols, rows, count, dirs } = level;
  for (let attempt = 0; attempt < 400; attempt++) {
    // words that fit, and don't hide inside each other
    const chosen = [];
    for (const w of shuffle(THEMES[theme].slice(), rand)) {
      if (w.length < Math.min(cols, rows) && !chosen.some((c) => clash(c, w))) chosen.push(w);
      if (chosen.length === count) break;
    }
    if (chosen.length < count) continue;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(''));
    const placed = {};
    let ok = true;
    // take it in turns: across, down, diagonal, so every puzzle has a mix of all three
    const kinds = shuffle(['across', 'down', 'diagonal'], rand);
    const kindOf = ([dx, dy]) => (dy === 0 ? 'across' : dx === 0 ? 'down' : 'diagonal');
    let n = 0;
    for (const w of chosen.slice().sort((a, b) => b.length - a.length)) {
      let done = false;
      const kind = kinds[n++ % 3];
      const wanted = dirs.filter((d) => kindOf(d) === kind);
      for (let t = 0; t < 300 && !done; t++) {
        const [dx, dy] = pick(wanted, rand);
        const x = Math.floor(rand() * cols), y = Math.floor(rand() * rows);
        const ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
        if (ex < 0 || ey < 0 || ex >= cols || ey >= rows) continue;
        let fits = true;
        for (let i = 0; i < w.length; i++) {
          const c = grid[y + dy * i][x + dx * i];
          if (c && c !== w[i]) { fits = false; break; }
        }
        if (!fits) continue;
        for (let i = 0; i < w.length; i++) grid[y + dy * i][x + dx * i] = w[i];
        placed[w] = { x, y, dx, dy };
        done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok) continue;
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!grid[y][x]) grid[y][x] = pick(letters, rand);
    return { grid, words: chosen, placed, cols, rows, theme };
  }
  throw new Error('no puzzle');
}
