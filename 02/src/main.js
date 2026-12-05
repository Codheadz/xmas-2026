import { retriever, conure } from './art.js';
import { defs, snowball, house, randomStyle, present } from './scene-art.js';
import { LEVELS, leaf, combine, solve, makePuzzle } from './puzzle.js';

const BEST_KEY = 'snowball-sums-best-2x3';
const HINT_AFTER = 20; // seconds on a house before the conure offers help
const BASE_POINTS = 100;

const app = document.getElementById('app');
app.innerHTML = `
  ${defs}
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span id="round"></span>
    <span class="right">⭐ <b id="score">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="scene">
    <div id="stage">
      <div id="house"></div>
      <div id="gift">${present}</div>
      <div id="dog">${retriever}</div>
      <button id="bird" aria-label="Conure">${conure}</button>
      <div id="bubble" hidden></div>
    </div>
  </div>
  <div id="msg" role="status"></div>
  <div id="balls"></div>
  <div id="controls">
    <div id="play">
      <div class="ops">
        <button class="op" data-op="+" aria-label="Add">+</button>
        <button class="op" data-op="−" aria-label="Take away">−</button>
        <button class="op" data-op="×" aria-label="Multiply">×</button>
        <button class="op" data-op="÷" aria-label="Divide">÷</button>
      </div>
      <div class="tools">
        <button id="undo">↶ Undo</button>
        <button id="reset">⟲ Start over</button>
        <button id="skip">Skip ⏭</button>
      </div>
    </div>
    <button id="next" class="big" hidden></button>
  </div>
  <section id="intro" class="overlay">
    <h1>Snowball Sums</h1>
    <button id="door" aria-label="Open door 2 to start">
      <span class="inside">☃️</span><span class="leaf">2</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Make each house number to deliver its present.<br>Tap a snowball, then a sum, then another snowball.</p>
    <p>Start with <b>+ −</b>, then unlock <b>×</b> and <b>÷</b>.</p>
    <p>You don't have to use them all. Quicker answers score more.</p>
    <p class="best"></p>
  </section>
  <section id="end" class="overlay" hidden>
    <h1 id="rating"></h1>
    <p class="final"><b id="final"></b> points</p>
    <p id="delivered"></p>
    <p class="best"></p>
    <button id="again" class="big">Play again</button>
  </section>
`;

const $ = (id) => document.getElementById(id);
const opButtons = [...document.querySelectorAll('.op')];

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

/* ---------- sound ---------- */
let audio;
let muted = false;
function tone(from, to, length, type = 'sine', delay = 0) {
  if (muted || !audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length);
}
const sounds = {
  pick: () => tone(600, 760, 0.07, 'triangle'),
  merge: () => tone(300, 620, 0.16, 'triangle'),
  nope: () => tone(220, 140, 0.2, 'sawtooth'),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'triangle', i * 0.09)),
  squawk: () => { tone(1500, 900, 0.09, 'square'); tone(1700, 1000, 0.11, 'square', 0.12); }
};

/* ---------- state ---------- */
let houseStyle, level, score, deliveries, puzzle, balls, history, selected, op, done, seconds, hinted, nextId;

const withId = (ball) => ({ ...ball, id: nextId++ });
const freshBalls = () => puzzle.numbers.map((n) => withId(leaf(n)));

function newGame() {
  level = 0;
  score = 0;
  deliveries = 0;
  $('intro').hidden = true;
  $('end').hidden = true;
  newHouse();
}

function drawHouse() {
  houseStyle = randomStyle(houseStyle);
  $('house').innerHTML = house(houseStyle);
}

function newHouse() {
  puzzle = makePuzzle(level);
  nextId = 0;
  balls = freshBalls();
  history = [];
  selected = null;
  op = null;
  done = false;
  seconds = 0;
  hinted = false;
  $('scene').classList.remove('delivered');
  drawHouse();
  document.querySelector('.door-number').textContent = puzzle.target;
  document.querySelector('.tag-number').textContent = puzzle.target;
  $('bubble').hidden = true;
  $('play').hidden = false;
  $('next').hidden = true;
  $('round').textContent = `House ${level + 1} of ${LEVELS.length}`;
  $('score').textContent = score;
  const { ops } = LEVELS[level];
  opButtons.forEach((el) => { el.hidden = !ops.includes(el.dataset.op); });
  const unlocked = level > 0 && ops.find((symbol) => !LEVELS[level - 1].ops.includes(symbol));
  say(unlocked
    ? `New: ${unlocked} unlocked! Make ${puzzle.target}.`
    : `Make ${puzzle.target} to deliver the present!`, unlocked ? 'new' : '');
  render();
}

function say(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function render(fresh) {
  $('balls').replaceChildren(...balls.map((ball) => {
    const el = document.createElement('button');
    el.className = 'ball';
    el.classList.toggle('sel', ball.id === selected);
    el.classList.toggle('made', ball.rank < 3);
    el.classList.toggle('pop', ball.id === fresh);
    el.classList.toggle('answer', done && ball.value === puzzle.target);
    el.setAttribute('aria-label', `Snowball ${ball.value}`);
    el.setAttribute('aria-pressed', ball.id === selected);
    el.innerHTML = snowball(ball.value);
    el.addEventListener('click', () => tapBall(ball.id));
    return el;
  }));
  opButtons.forEach((el) => {
    el.classList.toggle('on', el.dataset.op === op);
    el.setAttribute('aria-pressed', el.dataset.op === op);
  });
  $('undo').disabled = !history.length;
  $('reset').disabled = !history.length;
}

function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

const find = (id) => balls.find((ball) => ball.id === id);

function prompt() {
  if (selected === null) say(`Make ${puzzle.target} to deliver the present!`);
  else say(`${find(selected).value} ${op ?? ''} …`);
}

function tapBall(id) {
  if (done) return;
  if (selected === null || !op || selected === id) {
    selected = selected === id ? null : id;
    if (selected === null) op = null;
    sounds.pick();
    prompt();
    render();
    return;
  }
  const a = find(selected);
  const b = find(id);
  const symbol = op;
  const made = combine(a, symbol, b);
  if (!made) {
    sounds.nope();
    say(symbol === '−'
      ? (a.value === b.value ? 'That leaves nothing! Try another sum.' : 'Start with the bigger snowball to take away.')
      : `${a.value} ÷ ${b.value} isn't a whole number.`, 'warn');
    selected = null;
    op = null;
    render();
    return;
  }
  history.push(balls);
  const ball = withId(made);
  balls = balls.flatMap((old) => (old.id === a.id ? [] : old.id === b.id ? [ball] : [old]));
  selected = null;
  op = null;
  replay($('dog'), 'flop');
  if (ball.value === puzzle.target) {
    deliver(ball);
  } else {
    sounds.merge();
    if (balls.length === 1) say(`${ball.value} isn't ${puzzle.target}. Try Undo!`, 'warn');
    else say(`${a.value} ${symbol} ${b.value} = ${ball.value}`);
    render(ball.id);
  }
}

function tapOp(symbol) {
  if (done) return;
  if (selected === null) {
    say('Pick a snowball first.', 'warn');
    return;
  }
  op = op === symbol ? null : symbol;
  sounds.pick();
  prompt();
  render();
}

function deliver(ball) {
  done = true;
  deliveries += 1;
  // full speed bonus for 10 seconds, then it drops by 2 a second
  let bonus = Math.round(Math.max(0, 100 - Math.max(0, seconds - 10) * 2));
  if (hinted) bonus = Math.round(bonus / 2);
  score += BASE_POINTS + bonus;
  $('score').textContent = score;
  say(`${ball.text} = ${ball.value}. Delivered! 🎉 +${BASE_POINTS + bonus}`, 'win');
  sounds.win();
  $('scene').classList.add('delivered');
  replay($('bird'), 'cheer');
  navigator.vibrate?.(60);
  finishHouse(ball.id);
}

function skip() {
  if (done) return;
  done = true;
  const steps = solve(puzzle.numbers.map(leaf), puzzle.target, LEVELS[level].ops);
  say(`One way: ${steps.at(-1).made.text} = ${puzzle.target}`);
  balls = freshBalls();
  history = [];
  selected = null;
  op = null;
  replay($('dog'), 'shake');
  finishHouse();
}

function finishHouse(fresh) {
  $('bubble').hidden = true;
  $('play').hidden = true;
  $('next').hidden = false;
  $('next').textContent = level + 1 < LEVELS.length ? 'Next house ➜' : 'See my score ➜';
  // brief pause so a double tap doesn't skip the celebration
  $('next').disabled = true;
  setTimeout(() => { $('next').disabled = false; }, 700);
  render(fresh);
}

function next() {
  level += 1;
  if (level < LEVELS.length) newHouse();
  else finishGame();
}

function finishGame() {
  const rating = deliveries === LEVELS.length && score >= 960 ? 'Very Good Dog! 🏆'
    : deliveries >= 5 ? 'Nice List 🎄'
    : deliveries >= 3 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = score;
  $('delivered').textContent = `${deliveries} of ${LEVELS.length} presents delivered`;
  showBest();
  $('end').hidden = false;
}

/* ---------- the conure's hints ---------- */
function speak(text) {
  $('bubble').textContent = text;
  $('bubble').hidden = false;
}

setInterval(() => {
  if (done !== false || document.hidden) return;
  seconds += 1;
  if (seconds === HINT_AFTER && !hinted) {
    speak('Psst! Tap me for a hint');
    replay($('bird'), 'feint');
    sounds.squawk();
  }
}, 1000);

function hint() {
  sounds.squawk();
  replay($('bird'), 'feint');
  if (done !== false) return;
  if (!hinted && seconds < HINT_AFTER) {
    speak('Squawk!');
    setTimeout(() => { if ($('bubble').textContent === 'Squawk!') $('bubble').hidden = true; }, 900);
    return;
  }
  hinted = true;
  const steps = solve(balls, puzzle.target, LEVELS[level].ops);
  if (!steps) {
    speak('Dead end! Try Undo');
    return;
  }
  const { a, op: symbol, b } = steps[0];
  speak(`Try ${a.value} ${symbol} ${b.value}`);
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
  setTimeout(newGame, 1100);
});
$('again').addEventListener('click', newGame);
$('next').addEventListener('click', next);
$('bird').addEventListener('click', hint);
$('bubble').addEventListener('click', hint);
$('skip').addEventListener('click', skip);
$('undo').addEventListener('click', () => {
  if (done || !history.length) return;
  balls = history.pop();
  selected = null;
  op = null;
  $('bubble').hidden = true;
  sounds.pick();
  prompt();
  render();
});
$('reset').addEventListener('click', () => {
  if (done || !history.length) return;
  balls = history[0];
  history = [];
  selected = null;
  op = null;
  $('bubble').hidden = true;
  sounds.pick();
  prompt();
  render();
});
opButtons.forEach((el) => el.addEventListener('click', () => tapOp(el.dataset.op)));
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});

drawHouse(); // so there's a house behind the title screen
showBest();
