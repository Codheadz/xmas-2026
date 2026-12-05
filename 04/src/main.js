import { retriever, conure } from './art.js';
import { LEVELS, makePuzzle, rotate, dims, isSameShape } from './puzzle.js';
import { PATTERNS, defs, pieceSvg, ribbon } from './paper.js';

const BEST_KEY = 'wrap-it-up-best';
const HINT_AFTER = 20000; // ms before the conure offers a hint
const PAD = 10; // board frame thickness in px (matches the CSS border)

const app = document.getElementById('app');
app.innerHTML = `
  ${defs}
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span>🎁 Present <b id="num">1</b><small>/${LEVELS.length}</small></span>
    <span class="right">⭐ <b id="score">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="boardwrap"><div id="board"></div></div>
  <div id="friends">
    <div id="dog">${retriever}</div>
    <div id="msg" role="status"></div>
    <button id="bird" aria-label="Ask the conure for a hint">${conure}</button>
  </div>
  <div id="tray">
    <button id="clear" class="tool">↺ Start over</button>
    <button id="next" class="big" hidden></button>
  </div>
  <section id="intro" class="overlay">
    <h1>Wrap It Up</h1>
    <button id="door" aria-label="Open door 4 to start">
      <span class="inside">🎁</span><span class="leaf">4</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Cover every square of each present<br>with the pieces of wrapping paper.</p>
    <p>Drag a piece onto the box. Tap a piece to turn it.</p>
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
const board = $('board');
const tray = $('tray');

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
  pick: () => tone(500, 700, 0.07, 'triangle'),
  place: () => { tone(220, 110, 0.12, 'sine', 0.2); tone(900, 600, 0.05, 'triangle', 0.05); },
  turn: () => tone(600, 900, 0.06, 'square', 0.04),
  back: () => tone(400, 250, 0.1, 'triangle'),
  hint: () => { tone(900, 1400, 0.1, 'sine'); tone(1200, 1800, 0.12, 'sine', 0.08, 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.1)),
};

/* ---------- game state ---------- */
let level = 0;
let score = 0;
let totalHints = 0;
let pieces = [];
let won = false;
let hints = 0;
let startedAt = 0;
let hintAt = 0;
let hintTimer;
let drag = null;
let geom = { cell: 40, cols: 3, rows: 3 };

const cellsOf = (p) => p.shape.map(([x, y]) => [x + p.placed.ox, y + p.placed.oy]);
const isRight = (p) => p.placed && p.placed.ox === p.sol.ox && p.placed.oy === p.sol.oy && isSameShape(p.shape, p.sol.shape);

function setMsg(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function startLevel() {
  const spec = LEVELS[level];
  const papers = PATTERNS.slice().sort(() => Math.random() - 0.5);
  pieces = makePuzzle(spec).map((p, i) => {
    let shape = p.shape;
    for (let k = Math.floor(Math.random() * 4); k > 0; k--) shape = rotate(shape);
    if (isSameShape(shape, p.shape)) shape = rotate(shape); // never start solved
    return { id: i, pat: papers[i % papers.length], shape, placed: null, fixed: false, sol: { shape: p.shape, ox: p.ox, oy: p.oy } };
  });
  won = false;
  hints = 0;
  startedAt = Date.now();
  $('num').textContent = level + 1;
  $('stage-fx')?.remove();
  document.body.classList.remove('wrapped');
  $('dog').classList.remove('cheer');
  $('bird').classList.remove('cheer');
  $('next').hidden = true;
  $('clear').hidden = false;
  setMsg(level === 0 ? 'Drag the paper onto the box. Tap a piece to turn it.'
    : ['Cover every square!', 'Find a place for every piece.', 'What goes in the corners?'][level % 3]);
  armHint();
  render();
}

function armHint() {
  clearTimeout(hintTimer);
  hintAt = Date.now() + HINT_AFTER;
  $('bird').classList.remove('ask');
  hintTimer = setTimeout(() => { if (!won) $('bird').classList.add('ask'); }, HINT_AFTER);
}

/* ---------- drawing ---------- */
function layout() {
  const { w, h } = LEVELS[level];
  const wrap = $('boardwrap').getBoundingClientRect();
  const cell = Math.max(20, Math.floor(Math.min((wrap.width - 2 * PAD - 12) / w, (wrap.height - 2 * PAD - 12) / h, 70)));
  geom = { cell, cols: w, rows: h };
  board.style.width = `${w * cell}px`;
  board.style.height = `${h * cell}px`;
  board.style.setProperty('--cell', `${cell}px`);
}

function pieceEl(p, px, cls) {
  const [w, h] = dims(p.shape);
  const el = document.createElement('div');
  el.className = `pc ${cls}${p.fixed ? ' fixed' : ''}`;
  el.style.width = `${w * px}px`;
  el.style.height = `${h * px}px`;
  el.innerHTML = pieceSvg(p.shape, p.pat);
  el.dataset.id = p.id;
  el.addEventListener('pointerdown', (e) => grab(e, p, el));
  return el;
}

function render() {
  layout();
  const { cell } = geom;
  board.innerHTML = '<div id="ghost"></div>';
  for (const p of pieces.filter((q) => q.placed)) {
    const el = pieceEl(p, cell, 'placed');
    el.style.left = `${p.placed.ox * cell}px`;
    el.style.top = `${p.placed.oy * cell}px`;
    board.appendChild(el);
  }
  if (won) {
    const fx = document.createElement('div');
    fx.id = 'stage-fx';
    fx.innerHTML = ribbon(geom.cols * cell, geom.rows * cell, cell);
    board.appendChild(fx);
  }
  tray.querySelectorAll('.pc').forEach((el) => el.remove());
  const loose = pieces.filter((p) => !p.placed);
  const box = tray.getBoundingClientRect();
  const gap = 16;
  const availW = box.width - 24, availH = box.height - 48; // keeps clear of the Start over button
  let tc = Math.min(cell, 44);
  let rows;
  for (; tc >= 14; tc -= 2) {
    rows = [];
    let row = { items: [], w: 0, h: 0 };
    for (const p of loose) {
      const [pw, ph] = dims(p.shape).map((n) => n * tc);
      if (row.items.length && row.w + gap + pw > availW) { rows.push(row); row = { items: [], w: 0, h: 0 }; }
      row.items.push({ p, pw, ph });
      row.w += (row.items.length > 1 ? gap : 0) + pw;
      row.h = Math.max(row.h, ph);
    }
    if (row.items.length) rows.push(row);
    if (rows.reduce((s, r) => s + r.h, 0) + gap * (rows.length - 1) <= availH) break;
  }
  if (!rows) rows = [];
  const totalH = rows.reduce((s, r) => s + r.h, 0) + gap * Math.max(0, rows.length - 1);
  let y = 10 + Math.max(0, (availH - totalH) / 2);
  for (const row of rows) {
    let x = 12 + (availW - row.w) / 2;
    for (const { p, pw, ph } of row.items) {
      const el = pieceEl(p, tc, 'loose');
      el.style.left = `${x}px`;
      el.style.top = `${y + (row.h - ph) / 2}px`;
      tray.appendChild(el);
      x += pw + gap;
    }
    y += row.h + gap;
  }
}

/* ---------- dragging ---------- */
function fits(p, ox, oy) {
  const taken = new Set();
  for (const q of pieces) if (q !== p && q.placed) cellsOf(q).forEach(([x, y]) => taken.add(`${x},${y}`));
  return p.shape.every(([x, y]) => {
    const cx = x + ox, cy = y + oy;
    return cx >= 0 && cy >= 0 && cx < geom.cols && cy < geom.rows && !taken.has(`${cx},${cy}`);
  });
}

function grab(e, p, el) {
  if (won || drag || p.fixed || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  const start = { x: e.clientX, y: e.clientY };
  const touch = e.pointerType !== 'mouse';
  const wasPlaced = !!p.placed;
  let moved = false;
  try { el.setPointerCapture(e.pointerId); } catch {}

  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) {
      moved = true;
      begin();
    }
    if (moved) follow(ev.clientX, ev.clientY);
  };
  const finish = (ev, cancelled) => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
    if (moved) end(ev.clientX, ev.clientY, cancelled);
    else if (!cancelled) tap();
  };
  const up = (ev) => finish(ev, false);
  const cancel = (ev) => finish(ev, true);

  function tap() {
    if (wasPlaced) { p.placed = null; sounds.back(); setMsg('Back in the tray.'); }
    else { p.shape = rotate(p.shape); sounds.turn(); }
    render();
  }
  function begin() {
    sounds.pick();
    const { cell } = geom;
    const [w, h] = dims(p.shape);
    const fl = document.createElement('div');
    fl.id = 'drag';
    fl.style.width = `${w * cell}px`;
    fl.style.height = `${h * cell}px`;
    fl.innerHTML = pieceSvg(p.shape, p.pat);
    document.body.appendChild(fl);
    el.style.opacity = '0.25';
    drag = { p, fl, w, h, ox: 0, oy: 0, ok: false, near: false, lift: touch ? cell * 1.4 : cell * 0.4 };
  }
  function follow(x, y) {
    const { cell } = geom;
    const left = x - (drag.w * cell) / 2;
    const top = y - (drag.h * cell) / 2 - drag.lift;
    drag.fl.style.transform = `translate(${left}px, ${top}px) rotate(3deg)`;
    const r = board.getBoundingClientRect();
    drag.ox = Math.round((left - r.left - PAD) / cell);
    drag.oy = Math.round((top - r.top - PAD) / cell);
    drag.near = drag.ox > -drag.w && drag.oy > -drag.h && drag.ox < geom.cols && drag.oy < geom.rows;
    drag.ok = fits(p, drag.ox, drag.oy);
    const ghost = $('ghost');
    ghost.innerHTML = '';
    if (drag.near) {
      ghost.className = drag.ok ? 'good' : 'bad';
      for (const [cx, cy] of p.shape) {
        const sq = document.createElement('i');
        sq.style.left = `${(cx + drag.ox) * cell}px`;
        sq.style.top = `${(cy + drag.oy) * cell}px`;
        ghost.appendChild(sq);
      }
    }
  }
  function end(x, y, cancelled) {
    const d = drag;
    drag = null;
    d.fl.remove();
    if (!cancelled && d.ok) {
      p.placed = { ox: d.ox, oy: d.oy };
      sounds.place();
      setMsg(['Snug!', 'Nice fit.', 'Looking good.', 'Keep going!'][Math.floor(Math.random() * 4)]);
    } else {
      p.placed = null;
      if (!cancelled) {
        if (d.near) setMsg('That doesn’t fit there. Try turning it first.', 'warn');
        sounds.back();
      }
    }
    render();
    checkWin();
  }

  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
}

/* ---------- winning ---------- */
function checkWin() {
  if (won) return;
  const covered = pieces.reduce((n, p) => n + (p.placed ? p.shape.length : 0), 0);
  if (covered !== geom.cols * geom.rows) return;
  won = true;
  clearTimeout(hintTimer);
  $('bird').classList.remove('ask');
  const seconds = (Date.now() - startedAt) / 1000;
  const par = 15 * pieces.length;
  const bonus = Math.max(0, Math.round(60 - Math.max(0, seconds - par)));
  const points = Math.max(30, 100 + bonus - 30 * hints);
  score += points;
  totalHints += hints;
  $('score').textContent = score;
  $('clear').hidden = true;
  $('next').textContent = level + 1 < LEVELS.length ? 'Next present ➜' : 'See my score ➜';
  $('next').hidden = false;
  setMsg(`Perfectly wrapped! 🎀 +${points}`, 'win');
  sounds.win();
  for (const id of ['dog', 'bird']) {
    const el = $(id);
    el.classList.remove('cheer');
    void el.offsetWidth;
    el.classList.add('cheer');
  }
  render();
}

function giveHint() {
  if (won) return;
  if (Date.now() < hintAt) { setMsg('The conure is thinking… 🐦'); return; }
  hints += 1;
  sounds.hint();
  for (const p of pieces) if (p.placed && !isRight(p) ) p.placed = null;
  const next = pieces.find((p) => !isRight(p));
  if (next) {
    next.shape = next.sol.shape;
    next.placed = { ox: next.sol.ox, oy: next.sol.oy };
    next.fixed = true;
  }
  setMsg('Here’s one for you! (−30 points)');
  armHint();
  render();
  checkWin();
}

function finish() {
  const rating = score >= 1000 ? 'Very Good Dog! 🏆'
    : score >= 700 ? 'Nice List 🎄'
    : score >= 450 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = score;
  $('played').textContent = `${LEVELS.length} presents wrapped, ${totalHints} hint${totalHints === 1 ? '' : 's'} used`;
  showBest();
  $('end').hidden = false;
}

function start() {
  level = 0;
  score = 0;
  totalHints = 0;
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
  else finish();
});
$('clear').addEventListener('click', () => {
  if (won) return;
  for (const p of pieces) if (!p.fixed) p.placed = null;
  sounds.back();
  render();
});
$('bird').addEventListener('click', giveHint);
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});
window.addEventListener('resize', () => { if (!drag) render(); });

// a first puzzle behind the title screen, so the layout is ready
startLevel();
showBest();
