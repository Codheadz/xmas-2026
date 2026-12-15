import { retriever, conure } from './art.js';
import { LEVELS, makePuzzle, powered, turn, tapsBetween, DIRS } from './puzzle.js';
import { boardSvg, paint } from './board.js';

const BEST_KEY = 'light-the-tree-best';

const app = document.getElementById('app');
app.innerHTML = `
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span>🎄 Tree <b id="num">1</b><small>/${LEVELS.length}</small></span>
    <span class="right">⭐ <b id="total">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="boardwrap"></div>
  <div id="friends">
    <div id="dog">${retriever}</div>
    <div id="msg" role="status"></div>
    <button id="bird" aria-label="Ask the conure for a hint">${conure}</button>
  </div>
  <footer id="bar">
    <div id="taps"><span>Taps <b id="count">0</b></span><span id="goal"></span></div>
    <button id="next" class="big" hidden></button>
  </footer>
  <section id="intro" class="overlay">
    <h1>Light the Tree</h1>
    <button id="door" aria-label="Open door 14 to start">
      <span class="inside">💡</span><span class="leaf">14</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Tap the wires to turn them, and join them all<br>up to the plug so every light comes on.</p>
    <p>Taped wires are already right. Stuck?<br>Tap the conure for a hint.</p>
    <p class="best"></p>
    <p id="resume" hidden><span id="resumetext"></span><br><button id="startover" class="tool">Start over</button></p>
  </section>
  <section id="end" class="overlay" hidden>
    <h1 id="rating"></h1>
    <p class="final"><b id="final"></b> ⭐ out of ${LEVELS.length * 3}</p>
    <p id="played"></p>
    <p class="best"></p>
    <button id="restart" class="big">Play again</button>
  </section>
`;

const $ = (id) => document.getElementById(id);
const wrap = $('boardwrap');

$('flakes').innerHTML = Array.from({ length: 28 }, () => {
  const size = 2 + Math.random() * 4;
  const time = 8 + Math.random() * 10;
  return `<i style="left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
    `animation-duration:${time}s;animation-delay:${-Math.random() * time}s"></i>`;
}).join('');

// Storage can throw in private windows; the game must still work.
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
// Progress through the ten trees, so a reload carries on where it left off.
const SAVE_KEY = 'light-the-tree-progress';
let saved = null;
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (s && Number.isInteger(s.level) && s.level > 0 && s.level < LEVELS.length) saved = s;
} catch {}
function saveProgress() {
  if (level + 1 >= LEVELS.length) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: level + 1, total, hintsUsed })); } catch {}
}
function clearProgress() {
  saved = null;
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  showResume();
}
function showResume() {
  $('resume').hidden = !saved;
  if (saved) $('resumetext').textContent = `Carrying on from tree ${saved.level + 1} (${saved.total} ⭐ so far)`;
}
const showBest = () => document.querySelectorAll('.best').forEach((el) => {
  el.textContent = best ? `Your best: ${best} ⭐` : '';
});

/* ---------- sound: little tones made in the browser ---------- */
let audio;
let muted = false;
function tone(from, to, length, type = 'sine', level = 0.1, delay = 0) {
  if (muted || !audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(level, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}
// A major-scale ladder: each new bulb rings one step higher.
const SCALE = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568];
const sounds = {
  click: () => tone(320, 260, 0.05, 'square', 0.04),
  buzz: () => tone(140, 120, 0.12, 'sawtooth', 0.04),
  light: (n) => { const f = SCALE[Math.min(n, SCALE.length - 1)]; tone(f, f, 0.35, 'triangle', 0.09); tone(f * 2, f * 2, 0.2, 'sine', 0.03); },
  off: () => tone(300, 150, 0.12, 'triangle', 0.05),
  hint: () => { tone(900, 1400, 0.1, 'sine'); tone(1200, 1800, 0.12, 'sine', 0.08, 0.1); },
  // "Ding dong merrily on high": the opening bells
  win: () => [[784, 0], [784, 0.22], [880, 0.44], [784, 0.66], [740, 0.88], [659, 1.1], [587, 1.32], [784, 1.76]]
    .forEach(([f, d]) => { tone(f, f, 0.5, 'triangle', 0.1, d); tone(f * 2, f * 2, 0.3, 'sine', 0.03, d); }),
};

/* ---------- game state ---------- */
let level = 0;
let total = 0;
let hintsUsed = 0;
let puzzle;
let svg;
let on = new Set();
let taps = 0;
let hinted = false;
let won = false;
let litBulbs = 0;
let shownLit = 0;

const bulbsLit = () => puzzle.cells.filter((c) => (c.kind === 'bulb' || c.kind === 'star') && on.has(c)).length;
const bulbCount = () => puzzle.cells.filter((c) => c.kind === 'bulb' || c.kind === 'star').length;
const limits = () => {
  const par = puzzle.par;
  return { three: par + Math.ceil(par * 0.25) + 2, two: par + Math.ceil(par * 0.75) + 5 };
};
function starsNow() {
  const { three, two } = limits();
  const s = taps <= three ? 3 : taps <= two ? 2 : 1;
  return hinted ? Math.min(2, s) : s;
}

function setMsg(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function startLevel() {
  puzzle = makePuzzle(LEVELS[level]);
  taps = 0;
  hinted = false;
  won = false;
  $('num').textContent = level + 1;
  $('next').hidden = true;
  $('taps').hidden = false;
  for (const id of ['dog', 'bird']) $(id).classList.remove('cheer');
  drawBoard();
  litBulbs = bulbsLit();
  shownLit = litBulbs;
  setMsg(level === 0 ? 'Tap a wire to turn it. Join them all up to the plug!'
    : ['Every light needs power.', 'Start from the plug and work up.', 'Bulbs only go one way. Wires do the rest.'][level % 3]);
  updateBar();
}

function drawBoard() {
  wrap.innerHTML = boardSvg(puzzle);
  svg = wrap.firstElementChild;
  on = powered(puzzle);
  paint(svg, puzzle, on);
  wrap.classList.toggle('won', won);
  layout();
}

function layout() {
  if (!svg) return;
  const r = wrap.getBoundingClientRect();
  const vw = puzzle.cols * 100 + 12, vh = puzzle.rows * 100 + 12;
  const scale = Math.min((r.width - 8) / vw, (r.height - 8) / vh, 0.8);
  svg.style.width = `${vw * scale}px`;
  svg.style.height = `${vh * scale}px`;
}

function updateBar() {
  $('count').textContent = taps;
  const { three, two } = limits();
  const s = starsNow();
  const left = s === 3 ? three - taps : s === 2 && !hinted ? two - taps : null;
  $('goal').innerHTML = `<span class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>` +
    (left !== null ? ` <small>${left} more ${left === 1 ? 'tap' : 'taps'}</small>` : '');
}

/* ---------- playing ---------- */
function tapCell(c) {
  if (won) return;
  if (c.kind === 'plug' || c.kind === 'star') { setMsg(c.kind === 'plug' ? 'That’s the plug. Power starts here!' : 'The star lights up last.'); return; }
  if (c.fixed) { sounds.buzz(); setMsg('That one’s taped in place.'); shake(c); return; }
  c.spin += 1;
  c.arms = turn(c.arms, 1);
  taps += 1;
  sounds.click();
  refresh();
}

function shake(c) {
  const g = svg.querySelector(`[data-i="${c.i}"] .needles`);
  g?.classList.remove('nope');
  void g?.getBoundingClientRect();
  g?.classList.add('nope');
}

function refresh() {
  on = powered(puzzle);
  paint(svg, puzzle, on);
  const lit = bulbsLit();
  if (lit > litBulbs) sounds.light(lit - 1);
  else if (lit < litBulbs) sounds.off();
  litBulbs = lit;
  updateBar();
  // Every bulb and the star lit is a win, even if a spare wire or two is
  // left dangling (there can be more than one way to light the whole tree).
  if (lit === bulbCount()) {
    on = new Set(puzzle.cells);
    paint(svg, puzzle, on);
    win();
  } else if (lit !== shownLit && lit > 0) setMsg(`${lit} of ${bulbCount()} lights on.`);
  shownLit = lit;
}

function win() {
  won = true;
  const stars = starsNow();
  total += stars;
  $('total').textContent = total;
  saveProgress();
  wrap.classList.add('won');
  $('taps').hidden = true;
  setMsg(`${['', 'Lit up!', 'Lovely and bright!', 'Dazzling!'][stars]} ${'⭐'.repeat(stars)}`, 'win');
  setTimeout(() => sounds.win(), 250);
  for (const id of ['dog', 'bird']) {
    const el = $(id);
    el.classList.remove('cheer', 'ask');
    void el.offsetWidth;
    el.classList.add('cheer');
  }
  $('next').textContent = level + 1 < LEVELS.length ? 'Next tree ➜' : 'See my stars ➜';
  setTimeout(() => { if (won) $('next').hidden = false; }, 900);
}

// The conure fixes the wrong wire nearest the plug, following the answer.
function giveHint() {
  if (won) return;
  const seen = new Set([puzzle.plug]);
  const queue = [puzzle.plug];
  let target = null;
  while (queue.length && !target) {
    const c = queue.shift();
    if (!c.fixed && c.arms !== c.sol) { target = c; break; }
    for (const d of DIRS) {
      if (!(c.sol & d.bit)) continue;
      const n = puzzle.grid[c.y + d.dy]?.[c.x + d.dx];
      if (n && !seen.has(n)) { seen.add(n); queue.push(n); }
    }
  }
  if (!target) { setMsg('Everything’s in place, it just needs checking!'); return; }
  const first = !hinted;
  if (first) hintsUsed += 1;
  hinted = true;
  sounds.hint();
  target.spin += tapsBetween(target.arms, target.sol);
  target.arms = target.sol;
  target.fixed = true;
  target.taped = true;
  setMsg(first ? 'Squawk! I’ve taped that one. (2 stars at most now.)' : 'Squawk! Try that one. 🐦');
  drawBoard();
  refresh();
}

function finish() {
  const max = LEVELS.length * 3;
  const rating = total >= max ? 'Brightest Tree in Town! 🏆'
    : total >= max * 0.8 ? 'Twinkling Beautifully 🎄'
    : total >= max * 0.6 ? 'Nicely Lit ✨'
    : 'A Bit Flickery 🙂';
  if (total > best) {
    best = total;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  clearProgress();
  $('rating').textContent = rating;
  $('final').textContent = total;
  $('played').textContent = `${LEVELS.length} trees lit, ${hintsUsed ? `hints on ${hintsUsed}` : 'no hints'}`;
  showBest();
  $('end').hidden = false;
}

function start() {
  level = saved ? saved.level : 0;
  total = saved ? Number(saved.total) || 0 : 0;
  hintsUsed = saved ? Number(saved.hintsUsed) || 0 : 0;
  saved = null;
  $('total').textContent = total;
  $('intro').hidden = true;
  $('end').hidden = true;
  startLevel();
}

/* ---------- controls ---------- */
function unlockAudio() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (Ctor) audio ??= new Ctor();
  audio?.resume();
}

wrap.addEventListener('click', (e) => {
  const g = e.target.closest?.('.cell');
  if (g) tapCell(puzzle.cells[Number(g.dataset.i)]);
});
$('door').addEventListener('click', () => {
  if ($('door').classList.contains('open')) return;
  unlockAudio();
  sounds.light(4);
  $('door').classList.add('open');
  setTimeout(start, 1100);
});
$('restart').addEventListener('click', () => { clearProgress(); start(); });
$('startover').addEventListener('click', clearProgress);
$('next').addEventListener('click', () => {
  level += 1;
  if (level < LEVELS.length) startLevel();
  else finish();
});
$('bird').addEventListener('click', giveHint);
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});
window.addEventListener('resize', layout);

// for testing: solve the current tree, or jump to a level
window.__game = {
  solve() { for (const c of puzzle.cells) if (!c.fixed) { c.spin += tapsBetween(c.arms, c.sol); c.arms = c.sol; } refresh(); },
  level(n) { level = n; $('intro').hidden = true; startLevel(); },
  get puzzle() { return puzzle; },
};

// a first tree behind the title screen, so the layout is ready
startLevel();
showBest();
showResume();
