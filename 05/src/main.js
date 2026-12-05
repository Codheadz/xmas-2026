import { retriever, conure } from './art.js';
import { LEVELS, makePuzzle } from './puzzles.js';

const BEST_KEY = 'christmas-word-search-best';
const HINT_AFTER = 20000; // ms before the conure offers a hint
const WORD_POINTS = 20;
const HINT_COST = 20;
const COLOURS = ['#ff6b6b', '#4cd08a', '#ffd447', '#6db8ff', '#c49bff', '#ff9f5a', '#ff8fc7', '#5fe0d4', '#b8e05a', '#e0a0ff'];
const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const app = document.getElementById('app');
app.innerHTML = `
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span>🔎 <b id="num">1</b><small>/${LEVELS.length}</small> <span id="theme"></span></span>
    <span class="right">⭐ <b id="score">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="friends">
    <div id="dog">${retriever}</div>
    <div id="msg" role="status"></div>
    <button id="bird" aria-label="Ask the conure for a hint">${conure}</button>
  </div>
  <div id="cardwrap"><div id="card"><div id="gr"></div></div></div>
  <div id="bottom">
    <div id="wl"></div>
    <button id="next" class="big" hidden></button>
  </div>
  <section id="intro" class="overlay">
    <h1>Christmas Word Search</h1>
    <button id="door" aria-label="Open door 5 to start">
      <span class="inside">🔎</span><span class="leaf">5</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Find all the hidden words.<br>Drag your finger across the letters in a line.</p>
    <p>Words can go across, down and corner to corner.<br>Later on they can run backwards too!</p>
    <p class="best"></p>
  </section>
  <section id="end" class="overlay" hidden>
    <h1 id="rating"></h1>
    <p class="final"><b id="final"></b> points</p>
    <p id="played"></p>
    <p class="best"></p>
    <button id="restart" class="big">Play again</button>
  </section>
`;

const $ = (id) => document.getElementById(id);
const gr = $('gr');

$('flakes').innerHTML = Array.from({ length: 28 }, () => {
  const size = 2 + Math.random() * 4;
  const time = 8 + Math.random() * 10;
  return `<i style="left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
    `animation-duration:${time}s;animation-delay:${-Math.random() * time}s"></i>`;
}).join('');

// Storage can throw in private windows; the game must still work.
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
const showBest = () => document.querySelectorAll('.best').forEach((el) => {
  el.textContent = best ? `Your best: ${best}` : '';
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
const sounds = {
  step: (n) => tone(500 + n * 60, 520 + n * 60, 0.04, 'triangle', 0.04),
  found: () => [659, 784, 988].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.12, i * 0.08)),
  miss: () => tone(300, 220, 0.12, 'triangle', 0.05),
  hint: () => { tone(900, 1400, 0.1); tone(1200, 1800, 0.12, 'sine', 0.08, 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.1)),
};

/* ---------- state ---------- */
let level = 0;
let score = 0;
let totalHints = 0;
let totalFound = 0;
let puzzle = null;
let found = {};       // word -> colour
let hints = 0;
let startedAt = 0;
let hintAt = 0;
let hintTimer;
let done = true;
let sel = null;       // the line being dragged
let geom = null;
let cheerSide = 0;

function setMsg(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

const cap = (x1, y1, x2, y2, colour, opacity) =>
  `<line x1="${x1 + 0.5}" y1="${y1 + 0.5}" x2="${x2 + 0.5}" y2="${y2 + 0.5}" stroke="${colour}" stroke-opacity="${opacity}" stroke-width="0.78" stroke-linecap="round"/>`;

function drawGrid() {
  const { grid, cols, rows } = puzzle;
  const lines = Object.entries(found).map(([w, c]) => {
    const p = puzzle.placed[w];
    return cap(p.x, p.y, p.x + p.dx * (w.length - 1), p.y + p.dy * (w.length - 1), c, 0.9);
  }).join('');
  $('card').style.setProperty('--cols', cols);
  $('card').style.setProperty('--rows', rows);
  gr.innerHTML = grid.flat().map((c) => `<i>${c}</i>`).join('') +
    `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true"><g id="done">${lines}</g><g id="live"></g><g id="flash"></g></svg>`;
}

function drawList() {
  $('wl').innerHTML = puzzle.words.map((w) =>
    `<span class="${found[w] ? 'f' : ''}" style="${found[w] ? `--c:${found[w]}` : ''}">${w}</span>`).join('');
}

function startLevel() {
  const spec = LEVELS[level];
  puzzle = makePuzzle(spec);
  found = {};
  hints = 0;
  done = false;
  startedAt = Date.now();
  $('num').textContent = level + 1;
  $('theme').textContent = `· ${spec.theme}`;
  $('next').hidden = true;
  $('dog').classList.remove('cheer');
  $('bird').classList.remove('cheer');
  setMsg(level === 0 ? 'Drag across the letters to find the words!' : `New puzzle: ${spec.theme}!`);
  armHint();
  drawGrid();
  drawList();
}

function armHint() {
  clearTimeout(hintTimer);
  hintAt = Date.now() + HINT_AFTER;
  $('bird').classList.remove('ask');
  hintTimer = setTimeout(() => { if (!done) $('bird').classList.add('ask'); }, HINT_AFTER);
}

/* ---------- dragging across the letters ---------- */
function cellAt(x, y) {
  const r = gr.getBoundingClientRect();
  const cw = r.width / puzzle.cols, ch = r.height / puzzle.rows;
  return {
    c: Math.max(0, Math.min(puzzle.cols - 1, Math.floor((x - r.left) / cw))),
    r: Math.max(0, Math.min(puzzle.rows - 1, Math.floor((y - r.top) / ch))),
  };
}

// snap the drag to the nearest of the eight straight directions
function snap(start, to) {
  const dx = to.c - start.c, dy = to.r - start.r;
  if (!dx && !dy) return { ...start, len: 1, dir: null };
  let bestDir = DIRS8[0], bestScore = -Infinity;
  for (const d of DIRS8) {
    const s = (dx * d[0] + dy * d[1]) / Math.hypot(d[0], d[1]);
    if (s > bestScore) { bestScore = s; bestDir = d; }
  }
  const [ux, uy] = bestDir;
  let steps = Math.round(bestScore / Math.hypot(ux, uy));
  // stay inside the grid
  while (steps > 0 && (start.c + ux * steps < 0 || start.c + ux * steps >= puzzle.cols ||
    start.r + uy * steps < 0 || start.r + uy * steps >= puzzle.rows)) steps--;
  return { c: start.c + ux * steps, r: start.r + uy * steps, len: steps + 1, dir: bestDir };
}

function textOf(start, end) {
  const dx = Math.sign(end.c - start.c), dy = Math.sign(end.r - start.r);
  let s = '';
  for (let i = 0; i < end.len; i++) s += puzzle.grid[start.r + dy * i][start.c + dx * i];
  return s;
}

function showLive() {
  $('live').innerHTML = sel ? cap(sel.start.c, sel.start.r, sel.end.c, sel.end.r, '#ffffff', 0.6) : '';
}

gr.addEventListener('pointerdown', (e) => {
  if (done || sel) return;
  e.preventDefault();
  try { gr.setPointerCapture(e.pointerId); } catch {}
  const start = cellAt(e.clientX, e.clientY);
  sel = { start, end: { ...start, len: 1 }, id: e.pointerId };
  sounds.step(0);
  showLive();
});
gr.addEventListener('pointermove', (e) => {
  if (!sel || e.pointerId !== sel.id) return;
  const end = snap(sel.start, cellAt(e.clientX, e.clientY));
  if (end.len !== sel.end.len) sounds.step(end.len);
  sel.end = end;
  showLive();
});
const release = (e, cancelled) => {
  if (!sel || e.pointerId !== sel.id) return;
  const { start, end } = sel;
  sel = null;
  showLive();
  if (cancelled || end.len < 2) return;
  tryWord(textOf(start, end));
};
gr.addEventListener('pointerup', (e) => release(e, false));
gr.addEventListener('pointercancel', (e) => release(e, true));

function tryWord(text) {
  const rev = [...text].reverse().join('');
  const w = puzzle.words.find((x) => !found[x] && (x === text || x === rev));
  if (!w) {
    if (puzzle.words.some((x) => found[x] && (x === text || x === rev))) setMsg('You already found that one!');
    else setMsg('Not a word on the list. Try again!');
    sounds.miss();
    return;
  }
  const used = Object.keys(found).length;
  found[w] = COLOURS[used % COLOURS.length];
  totalFound += 1;
  score += WORD_POINTS;
  $('score').textContent = score;
  sounds.found();
  cheerSide ^= 1;
  const el = $(cheerSide ? 'dog' : 'bird');
  el.classList.remove('cheer'); void el.offsetWidth; el.classList.add('cheer');
  drawGrid();
  drawList();
  const left = puzzle.words.length - Object.keys(found).length;
  if (left === 0) return finishPuzzle();
  setMsg(`${w}! +${WORD_POINTS}. ${left} to go.`);
}

function finishPuzzle() {
  done = true;
  clearTimeout(hintTimer);
  $('bird').classList.remove('ask');
  const seconds = (Date.now() - startedAt) / 1000;
  const par = 10 * puzzle.words.length;
  const bonus = Math.max(0, Math.round(150 - Math.max(0, seconds - par)));
  const net = Math.max(0, bonus - HINT_COST * hints);
  score += net;
  totalHints += hints;
  $('score').textContent = score;
  setMsg(`All found! 🎉 Speed bonus +${net}`, 'win');
  sounds.win();
  for (const id of ['dog', 'bird']) {
    const el = $(id);
    el.classList.remove('cheer'); void el.offsetWidth; el.classList.add('cheer');
  }
  $('next').textContent = level + 1 < LEVELS.length ? 'Next puzzle ➜' : 'See my score ➜';
  $('next').hidden = false;
}

function giveHint() {
  if (done) return;
  if (Date.now() < hintAt) { setMsg('The conure is looking… 🐦'); return; }
  const w = puzzle.words.find((x) => !found[x]);
  if (!w) return;
  hints += 1;
  const p = puzzle.placed[w];
  sounds.hint();
  setMsg(`${w} starts at the flashing letter. (−${HINT_COST} points)`);
  $('flash').innerHTML = `<circle cx="${p.x + 0.5}" cy="${p.y + 0.5}" r="0.5" fill="none" stroke="#ffd447" stroke-width="0.14"><animate attributeName="r" values="0.35;0.62;0.35" dur="0.8s" repeatCount="indefinite"/></circle>`;
  setTimeout(() => { const f = $('flash'); if (f) f.innerHTML = ''; }, 3500);
  armHint();
}

function finishGame() {
  const rating = score >= 1000 ? 'Very Good Dog! 🏆'
    : score >= 750 ? 'Nice List 🎄'
    : score >= 500 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = score;
  $('played').textContent = `${totalFound} words found, ${totalHints} hint${totalHints === 1 ? '' : 's'} used`;
  showBest();
  $('end').hidden = false;
}

function start() {
  level = 0;
  score = 0;
  totalHints = 0;
  totalFound = 0;
  $('score').textContent = 0;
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

$('door').addEventListener('click', () => {
  if ($('door').classList.contains('open')) return;
  unlockAudio();
  sounds.win();
  $('door').classList.add('open');
  setTimeout(start, 1100);
});
$('restart').addEventListener('click', start);
$('next').addEventListener('click', () => {
  level += 1;
  if (level < LEVELS.length) startLevel();
  else finishGame();
});
$('bird').addEventListener('click', giveHint);
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});

// a first puzzle behind the title screen, so the layout is ready
startLevel();
showBest();
