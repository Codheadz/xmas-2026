import { retriever, conure } from './art.js';
import { defs, bell, garland } from './bell-art.js';
import { CAROLS, ROUNDS, NOTES, FREQ } from './carols.js';

const BEAT = 0.42; // seconds per beat
const BEST_KEY = 'jingle-bell-echo-best';

const app = document.getElementById('app');
app.innerHTML = `
  ${defs}
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span><span id="carol"></span> <small id="round"></small></span>
    <span class="right">⭐ <b id="score">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="scene">
    <div id="stage">
      <div id="branch"></div>
      <div id="dog">${retriever}</div>
      <div id="bird">${conure}</div>
      <div id="notes" aria-hidden="true"><span>♪</span><span>♫</span><span>♪</span></div>
    </div>
  </div>
  <div id="msg" role="status"></div>
  <div id="bells">
    <div id="garland">${garland}</div>
    <div id="row">${NOTES.map((name, i) =>
      `<button class="bell" data-i="${i}" style="margin-top:${(5 - i) * 6}px" aria-label="Bell ${name}">${bell(i)}</button>`).join('')}</div>
  </div>
  <div id="controls">
    <div id="dots" aria-hidden="true"></div>
    <button id="again" class="tool">🔁 Hear again</button>
    <button id="next" class="big" hidden></button>
  </div>
  <section id="intro" class="overlay">
    <h1>Jingle Bell Echo</h1>
    <button id="door" aria-label="Open door 3 to start">
      <span class="inside">🔔</span><span class="leaf">3</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>The conure whistles a real carol on the bells.<br>Listen, then ring the same bells back.</p>
    <p>Each round adds more of the tune.</p>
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
const bellEls = [...document.querySelectorAll('.bell')];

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

/* ---------- sound: bell tones made in the browser ---------- */
let audio;
let muted = false;
function tone(from, to, length, type = 'sine', gainLevel = 0.12) {
  if (muted || !audio) return;
  const t = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(gainLevel, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length);
}
// a bell is a main tone plus a couple of higher, quicker-fading overtones
function chime(i) {
  if (muted || !audio) return;
  for (const [ratio, level, length] of [[1, 0.2, 1.6], [2.76, 0.07, 0.9], [5.4, 0.035, 0.5]]) {
    tone(FREQ[i] * ratio, FREQ[i] * ratio, length, 'sine', level);
  }
}
const sounds = {
  nope: () => tone(220, 110, 0.35, 'sawtooth'),
  win: () => [0, 2, 4, 5].forEach((bellIndex, k) => setTimeout(() => chime(bellIndex), k * 90))
};

/* ---------- state ---------- */
let phase = 'intro'; // intro, listen, repeat, busy, free, over
let run = 0;         // changes on restart, so an old tune stops playing
let round, score, mistakes, replays, pos, played, seq;

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

function say(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function setBells(state) {
  bellEls.forEach((el) => {
    el.classList.toggle('dim', state === 'dim');
    el.classList.toggle('ready', state === 'ready');
  });
}

function ringBell(i) {
  chime(i);
  replay(bellEls[i], 'ring');
}

function dots(done) {
  $('dots').innerHTML = seq.map((_, k) => `<i class="${k < done ? 'on' : ''}"></i>`).join('');
}

async function playTune(notes, id) {
  $('stage').classList.add('singing');
  for (const note of notes) {
    if (id !== run) return false;
    ringBell(note.bell);
    await sleep(note.beats * BEAT);
  }
  $('stage').classList.remove('singing');
  return id === run;
}

/* ---------- a round ---------- */
async function listen() {
  const id = run;
  const { carol, count } = ROUNDS[round];
  seq = CAROLS[carol].notes.slice(0, count);
  phase = 'listen';
  $('carol').textContent = `♪ ${CAROLS[carol].name}`;
  $('round').textContent = `${round + 1}/${ROUNDS.length}`;
  $('again').disabled = true;
  $('next').hidden = true;
  $('again').hidden = false;
  dots(0);
  setBells('dim');
  say('Listen…');
  await sleep(0.6);
  if (id !== run || !(await playTune(seq, id))) return;
  phase = 'repeat';
  pos = 0;
  $('again').disabled = false;
  setBells('ready');
  say('Your turn!', 'go');
}

function pressBell(i) {
  if (phase === 'free') { ringBell(i); return; }
  if (phase !== 'repeat') return;
  ringBell(i);
  if (i === seq[pos].bell) {
    pos += 1;
    dots(pos);
    if (pos === seq.length) roundDone();
  } else {
    mistakes += 1;
    phase = 'busy';
    sounds.nope();
    replay($('dog'), 'shake');
    navigator.vibrate?.(120);
    say('Not quite. Listen again!', 'warn');
    setBells('dim');
    const id = run;
    sleep(1.1).then(() => { if (id === run) listen(); });
  }
}

async function roundDone() {
  const id = run;
  phase = 'busy';
  const points = Math.max(20, 100 - 30 * mistakes - 20 * replays);
  score += points;
  $('score').textContent = score;
  setBells('dim');
  say(`Perfect! +${points}`, 'win');
  sounds.win();
  replay($('bird'), 'cheer');
  replay($('dog'), 'flop');
  await sleep(1);
  if (id !== run) return;
  const last = ROUNDS[round + 1]?.carol !== ROUNDS[round].carol;
  if (last) carolDone(id);
  else {
    round += 1;
    mistakes = 0;
    replays = 0;
    listen();
  }
}

async function carolDone(id) {
  const carol = CAROLS[ROUNDS[round].carol];
  played += 1;
  say(`🎶 You played ${carol.name}!`, 'win');
  $('stage').classList.add('delivered');
  await playTune(carol.notes, id);
  if (id !== run) return;
  phase = 'free';
  setBells('ready');
  $('again').hidden = true;
  $('next').hidden = false;
  $('next').textContent = round + 1 < ROUNDS.length ? 'Next carol ➜' : 'See my score ➜';
  $('next').disabled = true;
  setTimeout(() => { $('next').disabled = false; }, 600);
  say(`🎶 You played ${carol.name}! Ring the bells if you like.`, 'win');
}

function next() {
  $('stage').classList.remove('delivered');
  round += 1;
  mistakes = 0;
  replays = 0;
  if (round < ROUNDS.length) listen();
  else finish();
}

function finish() {
  phase = 'over';
  const rating = score >= 1000 ? 'Very Good Dog! 🏆'
    : score >= 700 ? 'Nice List 🎄'
    : score >= 400 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = score;
  $('played').textContent = `${played} of ${CAROLS.length} carols played`;
  showBest();
  $('end').hidden = false;
}

function start() {
  run += 1;
  round = 0;
  score = 0;
  mistakes = 0;
  replays = 0;
  played = 0;
  $('score').textContent = 0;
  $('intro').hidden = true;
  $('end').hidden = true;
  $('stage').classList.remove('delivered', 'singing');
  listen();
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
$('next').addEventListener('click', next);
$('again').addEventListener('click', async () => {
  if (phase !== 'repeat') return;
  replays += 1;
  await listen();
});
bellEls.forEach((el) => {
  // pointerdown rather than click, so a quick tap rings straight away
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); pressBell(Number(el.dataset.i)); });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pressBell(Number(el.dataset.i)); }
  });
});
window.addEventListener('keydown', (e) => {
  const i = Number(e.key) - 1;
  if (i >= 0 && i < NOTES.length && document.activeElement?.tagName !== 'BUTTON') pressBell(i);
});
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});

seq = CAROLS[0].notes.slice(0, ROUNDS[0].count);
dots(0);
showBest();
