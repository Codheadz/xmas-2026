import { retriever, conure } from './art.js';
import { TREATS, TOP, treatSvg } from './treats.js';
import { SIZE, VALUE, move, spawn, canMove, setNextId } from './tray.js';

const BEST_KEY = 'cookie-merge-best';
const SAVE_KEY = 'cookie-merge-game';
const UNDOS = 3;

const app = document.getElementById('app');
app.innerHTML = `
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <div class="box"><small>Score</small><span id="score">0</span></div>
    <div class="box"><small>Best</small><span id="best">0</span></div>
    <button id="mute" aria-label="Sound on or off">🔊</button>
  </header>
  <div id="friends">
    <div id="dog">${retriever}</div>
    <div id="msg" role="status"></div>
    <div id="bird">${conure}</div>
  </div>
  <div id="boardwrap"><div id="tray" aria-label="Baking tray. Swipe or use the arrow keys."></div></div>
  <div id="recipes" aria-label="Recipe book"></div>
  <footer id="bar">
    <button id="undo" class="tool">↩ Undo</button>
    <button id="again" class="tool">🔄 New tray</button>
  </footer>
  <section id="intro" class="overlay">
    <h1>Cookie Merge</h1>
    <button id="door" aria-label="Open door 15 to start">
      <span class="inside">${treatSvg(5)}</span><span class="leaf">15</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Swipe to slide every treat on the tray.<br>Two the same bake into something better!</p>
    <p>Sugar Star → Candy Cane → Peppermint → …<br>can you bake the <b>Grand Christmas Cake</b>?</p>
    <p id="resume" hidden><span id="resumetext"></span><br><button id="startover" class="tool">Start a new tray</button></p>
  </section>
  <section id="end" class="overlay" hidden>
    <h1 id="endtitle"></h1>
    <div class="prize" id="prize"></div>
    <p id="prizename"></p>
    <p class="final"><b id="final"></b> points</p>
    <p id="endbest"></p>
    <div class="row">
      <button id="keepgoing" class="big">Keep baking</button>
      <button id="rescue" class="big"></button>
      <button id="restart" class="big">Bake again</button>
    </div>
  </section>
`;

const $ = (id) => document.getElementById(id);
const tray = $('tray');

$('flakes').innerHTML = Array.from({ length: 22 }, () => {
  const size = 2 + Math.random() * 4;
  const time = 8 + Math.random() * 10;
  return `<i style="left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
    `animation-duration:${time}s;animation-delay:${-Math.random() * time}s"></i>`;
}).join('');

const pos = (n) => `${2.6 + n * 24.35}%`;
tray.innerHTML = Array.from({ length: SIZE * SIZE }, (_, i) =>
  `<div class="slot" style="left:${pos(i % SIZE)};top:${pos(Math.floor(i / SIZE))}"></div>`).join('');

/* ---------- sound: little tones made in the browser ---------- */
let audio;
let master;
let muted = false;
function tone(from, to, length, type = 'sine', level = 0.1, delay = 0) {
  if (!audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.02);
}
const SCALE = [392, 440, 494, 523, 587, 659, 698, 784, 880, 988, 1047, 1175];
const sounds = {
  slide: () => tone(220, 160, 0.06, 'triangle', 0.04),
  bake: (tier) => { const f = SCALE[Math.min(tier - 1, SCALE.length - 1)]; tone(f * 0.6, f, 0.12, 'sine', 0.12); tone(f * 2, f * 2, 0.18, 'triangle', 0.03, 0.05); },
  woof: () => { tone(260, 140, 0.12, 'sawtooth', 0.06); tone(240, 120, 0.14, 'sawtooth', 0.05, 0.16); },
  squawk: () => { tone(1500, 2300, 0.08, 'square', 0.03); tone(2100, 1500, 0.1, 'square', 0.03, 0.09); },
  fresh: () => [659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.07, i * 0.08)),
  bump: () => tone(130, 110, 0.08, 'sine', 0.06),
  over: () => [523, 494, 440, 392, 330].forEach((f, i) => tone(f, f * 0.98, 0.35, 'triangle', 0.07, i * 0.18)),
};

// "The First Noel" on a music box, looping quietly under the game.
const N = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047 };
const VERSE = [['E5', .5], ['D5', .5], ['C5', 1.5], ['D5', .5], ['E5', .5], ['F5', .5], ['G5', 2], ['A5', .5], ['B5', .5],
  ['C6', 1], ['B5', 1], ['A5', 1], ['G5', 2], ['A5', .5], ['B5', .5], ['C6', 1], ['B5', 1], ['A5', 1],
  ['G5', 1], ['A5', 1], ['B5', 1], ['C6', 1], ['G5', 1], ['F5', 1], ['E5', 2]];
const REFRAIN = [['E5', .5], ['D5', .5], ['C5', 1.5], ['D5', .5], ['E5', .5], ['F5', .5], ['G5', 2], ['C6', .5], ['B5', .5],
  ['A5', 2], ['A5', 1], ['G5', 2], ['C6', 1], ['B5', 1], ['A5', 1], ['G5', 1], ['A5', 1], ['B5', 1], ['C6', 1],
  ['G5', 1], ['F5', 1], ['E5', 2.5]];
const TUNE = [...VERSE, ...VERSE, ...REFRAIN];
const BEAT = 0.45;
function playTune() {
  let t = 0.1;
  for (const [n, len] of TUNE) {
    const f = N[n] / 2;
    tone(f, f, Math.max(0.5, len * BEAT * 1.6), 'triangle', 0.045, t);
    tone(f * 2, f * 2, 0.35, 'sine', 0.012, t);
    t += len * BEAT;
  }
  setTimeout(playTune, (t + BEAT * 3) * 1000);
}

/* ---------- saving ---------- */
// Storage can throw in private windows; the game must still work.
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
let saved = null;
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (s && Array.isArray(s.tiles) && s.tiles.length) saved = s;
} catch {}

/* ---------- game state ---------- */
let tiles = [];
let score = 0;
let topTier = 1;
let undos = UNDOS;
let prev = null; // the tray before the last move, for undo
let wonCake = false;
let over = false;
let playing = false;
const els = new Map(); // tile id -> element
let finishing = null; // finishes the last move's animation early if the player is quick

function setMsg(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}
function cheer(id) {
  const el = $(id);
  el.classList.remove('cheer');
  void el.offsetWidth;
  el.classList.add('cheer');
}
function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function tileEl(t, cls = '') {
  const el = document.createElement('div');
  el.className = `tile ${cls}`;
  el.style.left = pos(t.c);
  el.style.top = pos(t.r);
  el.style.background = TREATS[t.tier].bg;
  el.title = TREATS[t.tier].name;
  el.innerHTML = treatSvg(t.tier);
  tray.append(el);
  els.set(t.id, el);
  return el;
}

function drawAll() {
  for (const el of els.values()) el.remove();
  els.clear();
  for (const t of tiles) tileEl(t);
}

function drawRecipes() {
  $('recipes').innerHTML = TREATS.slice(1).map((tr, i) => {
    const tier = i + 1;
    const cls = tier <= topTier ? 'got' : tier === topTier + 1 ? 'locked next' : 'locked';
    return `<span class="${cls}" title="${tier <= topTier ? tr.name : '?'}">${treatSvg(tier)}</span>`;
  }).join('');
}

function drawScores() {
  $('score').textContent = score;
  $('best').textContent = Math.max(best, score);
  $('undo').textContent = `↩ Undo (${undos})`;
  $('undo').disabled = !prev || undos <= 0;
}

function save() {
  try {
    if (over) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify({ tiles, score, topTier, undos, wonCake }));
    if (score > best) { best = score; localStorage.setItem(BEST_KEY, String(best)); }
  } catch {}
}

function newGame() {
  tiles = [];
  score = 0;
  topTier = 1;
  undos = UNDOS;
  prev = null;
  wonCake = false;
  over = false;
  spawn(tiles);
  spawn(tiles);
  for (const t of tiles) topTier = Math.max(topTier, t.tier);
  drawAll();
  for (const el of els.values()) el.classList.add('new');
  drawRecipes();
  drawScores();
  setMsg('Swipe the tray! Two Sugar Stars bake a Candy Cane.');
  save();
}

function resume(s) {
  tiles = s.tiles.map((t) => ({ id: t.id, tier: t.tier, r: t.r, c: t.c }));
  setNextId(Math.max(...tiles.map((t) => t.id)) + 1);
  score = Number(s.score) || 0;
  topTier = Math.max(1, ...tiles.map((t) => t.tier), Number(s.topTier) || 1);
  undos = Number.isInteger(s.undos) ? s.undos : UNDOS;
  wonCake = !!s.wonCake;
  prev = null;
  over = false;
  drawAll();
  drawRecipes();
  drawScores();
  setMsg(`Welcome back! Next to bake: ${TREATS[Math.min(topTier + 1, TOP)].name}.`);
}

const CHAT = ['Mmm, smells lovely!', 'Keep the big treats in a corner.', 'Woof! Is that one for me?',
  'Pretty bird wants a cookie!', 'Sliding into the oven…', 'Don’t let the tray fill up!'];

function go(dir) {
  if (!playing || over) return;
  finishing?.();
  const r = move(tiles, dir);
  if (!r) { sounds.bump(); return; }
  prev = { tiles: tiles.map((t) => ({ ...t })), score, topTier };
  tiles = r.tiles;
  score += r.points;
  sounds.slide();

  // slide the old tiles to where they end up
  for (const s of r.slid) {
    const el = els.get(s.tile.id);
    if (!el) continue;
    el.style.left = pos(s.c);
    el.style.top = pos(s.r);
    if (s.gone) el.classList.add('gone');
  }
  const added = spawn(tiles);

  let newTop = 0;
  for (const m of r.merged) if (m.tier > topTier) newTop = Math.max(newTop, m.tier);
  const biggest = Math.max(0, ...r.merged.map((m) => m.tier));

  const finish = () => {
    finishing = null;
    clearTimeout(timer);
    for (const s of r.slid) if (s.gone) { els.get(s.tile.id)?.remove(); els.delete(s.tile.id); }
    for (const m of r.merged) {
      tileEl(m, 'baked');
      const p = document.createElement('div');
      p.className = 'puff';
      p.style.left = pos(m.c);
      p.style.top = pos(m.r);
      p.textContent = `+${VALUE(m.tier)}`;
      tray.append(p);
      setTimeout(() => p.remove(), 800);
    }
    if (added) tileEl(added, 'new');
  };
  const timer = setTimeout(finish, 120);
  finishing = finish;

  if (r.merged.length) {
    sounds.bake(biggest);
    bump($('score'));
  }
  if (newTop) {
    topTier = newTop;
    drawRecipes();
    const name = TREATS[newTop].name;
    if (newTop === TOP) {
      setMsg(`🎂 You baked the ${name}! 🎂`, 'new');
    } else {
      setMsg(`Squawk! New treat: ${name}! Next: ${TREATS[newTop + 1].name}.`, 'new');
    }
    setTimeout(() => { sounds.fresh(); sounds.squawk(); }, 150);
    cheer('bird');
    if (newTop >= 5) { cheer('dog'); setTimeout(sounds.woof, 500); }
  } else if (biggest >= 6) {
    setMsg(`Woof! Another ${TREATS[biggest].name}!`);
    cheer('dog');
    setTimeout(sounds.woof, 200);
  } else if (tiles.length >= 14) {
    setMsg('The tray’s nearly full. Careful!', 'warn');
  } else if (r.merged.length && Math.random() < 0.12) {
    setMsg(CHAT[Math.floor(Math.random() * CHAT.length)]);
  }

  if (!canMove(tiles)) over = true;
  drawScores();
  save();
  if (newTop === TOP && !wonCake) {
    wonCake = true;
    save();
    setTimeout(() => showEnd(true), 1100);
  } else if (over) {
    setTimeout(() => showEnd(false), 900);
  }
}

function undo() {
  if (!prev || undos <= 0 || !playing) return;
  over = false;
  $('end').hidden = true;
  finishing?.();
  tiles = prev.tiles;
  score = prev.score;
  topTier = prev.topTier;
  prev = null;
  undos -= 1;
  drawAll();
  drawRecipes();
  drawScores();
  sounds.squawk();
  setMsg(undos ? `Squawk! Took that back. ${undos} undo${undos === 1 ? '' : 's'} left.` : 'Squawk! That was the last undo.');
  save();
}

function showEnd(cake) {
  const tier = cake ? TOP : Math.max(...tiles.map((t) => t.tier));
  $('endtitle').textContent = cake ? 'You baked the Grand Cake! 🎉' : 'The tray’s full!';
  $('prize').innerHTML = treatSvg(tier);
  $('prize').style.background = TREATS[tier].bg;
  $('prizename').textContent = cake ? 'The dog and the conure can’t wait to tuck in.' : `Your best bake: ${TREATS[tier].name}`;
  $('final').textContent = score;
  $('endbest').textContent = score >= best ? '🏆 Your best score yet!' : `Your best: ${best}`;
  $('keepgoing').hidden = !cake;
  $('rescue').hidden = cake || !prev || undos <= 0;
  $('rescue').textContent = `↩ Undo (${undos})`;
  $('restart').textContent = cake ? 'New tray' : 'Bake again';
  $('end').hidden = false;
  if (cake) { sounds.fresh(); setTimeout(sounds.fresh, 400); cheer('dog'); cheer('bird'); } else sounds.over();
  if (!cake) setMsg('No moves left. The dog would like the leftovers!');
}

/* ---------- controls ---------- */
function unlockAudio() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (Ctor && !audio) {
    audio = new Ctor();
    master = audio.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(audio.destination);
    playTune();
  }
  audio?.resume();
}

let touch = null;
app.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .overlay')) return;
  touch = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
const swipe = (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  touch = null;
  unlockAudio();
  go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
};
app.addEventListener('pointermove', swipe);
app.addEventListener('pointerup', (e) => { swipe(e); touch = null; });
app.addEventListener('pointercancel', () => { touch = null; });
// stop the page scrolling or refreshing while swiping the tray
app.addEventListener('touchmove', (e) => { if (!e.target.closest('.overlay')) e.preventDefault(); }, { passive: false });

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
window.addEventListener('keydown', (e) => {
  const dir = KEYS[e.key];
  if (dir) { e.preventDefault(); unlockAudio(); go(dir); }
});

function start() {
  $('intro').hidden = true;
  playing = true;
  if (saved) resume(saved);
  else newGame();
  saved = null;
}

$('door').addEventListener('click', () => {
  if ($('door').classList.contains('open')) return;
  unlockAudio();
  sounds.fresh();
  $('door').classList.add('open');
  setTimeout(start, 1100);
});
$('startover').addEventListener('click', () => {
  saved = null;
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  $('resume').hidden = true;
});
$('undo').addEventListener('click', undo);
$('rescue').addEventListener('click', undo);
$('again').addEventListener('click', () => {
  if (!over && score > 0 && !confirm('Start a new tray? This one will be lost.')) return;
  unlockAudio();
  newGame();
});
$('restart').addEventListener('click', () => { $('end').hidden = true; newGame(); });
$('keepgoing').addEventListener('click', () => { $('end').hidden = true; if (over) setTimeout(() => showEnd(false), 300); });
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
  if (master) master.gain.value = muted ? 0 : 1;
});

if (saved) {
  $('resume').hidden = false;
  $('resumetext').textContent = `Your tray is waiting: ${saved.score} points so far.`;
}

// for testing
window.__game = {
  start() { saved = null; start(); },
  go,
  set(tiers) { tiles = []; tiers.forEach((tier, i) => { if (tier) tiles.push({ id: 1000 + i, tier, r: Math.floor(i / SIZE), c: i % SIZE }); }); setNextId(2000); topTier = Math.max(...tiers); drawAll(); drawRecipes(); },
  get tiles() { return tiles; },
};

// a tray behind the title screen, so the layout is ready
drawRecipes();
drawScores();
setMsg('Swipe the tray to bake!');
