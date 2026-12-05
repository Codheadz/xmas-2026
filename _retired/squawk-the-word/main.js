import { retriever, conure } from './art.js';
import { ANSWERS, VALID } from './words.js';
import { CLUES } from './clues.js';

const BEST_KEY = 'squawk-the-word-best';
const WORDS_PER_GAME = 3;
const TRIES = 6;
const POINTS = [300, 220, 160, 110, 70, 40]; // by number of guesses used
const HINT_COST = 50;
const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

const app = document.getElementById('app');
app.innerHTML = `
  <div id="flakes" aria-hidden="true"></div>
  <header id="hud">
    <span>🎄 Word <b id="num">1</b><small>/${WORDS_PER_GAME}</small></span>
    <span class="right">⭐ <b id="score">0</b>
    <button id="mute" aria-label="Sound on or off">🔊</button></span>
  </header>
  <div id="friends">
    <div id="dog">${retriever}</div>
    <div id="msg" role="status"></div>
    <button id="bird" aria-label="Ask the conure for a hint">${conure}</button>
  </div>
  <div id="clue"></div>
  <div id="gridwrap"><div id="grid"></div></div>
  <div id="kb">
    ${KEYS.map((row, i) => `<div class="kr">${i === 2 ? '<button class="k w" data-k="Enter">ENTER</button>' : ''}${
      [...row].map((c) => `<button class="k" data-k="${c}">${c}</button>`).join('')}${
      i === 2 ? '<button class="k w" data-k="Backspace" aria-label="Delete">⌫</button>' : ''}</div>`).join('')}
    <button id="next" class="big" hidden></button>
  </div>
  <section id="intro" class="overlay">
    <h1>Squawk the Word</h1>
    <button id="door" aria-label="Open door 5 to start">
      <span class="inside">🔤</span><span class="leaf">5</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Guess the secret Christmas word in six tries.<br>Three words to a game. The first is today’s word.</p>
    <p>★ right place &nbsp; ● wrong place</p>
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
const gridEl = $('grid');
gridEl.innerHTML = Array.from({ length: TRIES }, () =>
  `<div class="r">${'<div class="t"><span></span></div>'.repeat(5)}</div>`).join('');
const rows = [...gridEl.children].map((r) => [...r.children]);
const keyEls = Object.fromEntries([...document.querySelectorAll('.k')].map((k) => [k.dataset.k, k]));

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
  key: () => tone(700, 800, 0.04, 'triangle', 0.05),
  right: () => tone(784, 784, 0.18, 'triangle', 0.12),
  wrong: () => tone(587, 587, 0.15, 'triangle', 0.09),
  none: () => tone(262, 220, 0.15, 'triangle', 0.07),
  error: () => tone(200, 140, 0.18, 'sawtooth', 0.06),
  hint: () => { tone(900, 1400, 0.1); tone(1200, 1800, 0.12, 'sine', 0.08, 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.1)),
  lose: () => { tone(330, 220, 0.3, 'triangle', 0.1); tone(247, 165, 0.4, 'triangle', 0.1, 0.25); },
};

/* ---------- words ---------- */
const dayNumber = () => {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - Date.UTC(2026, 11, 1)) / 86400000);
};
const wordOfTheDay = () => ANSWERS[((dayNumber() % ANSWERS.length) + ANSWERS.length) % ANSWERS.length].toUpperCase();

// right place 'c', wrong place 'p', not in the word 'x' (repeated letters handled like Wordle)
export function score(guess, answer) {
  const res = Array(5).fill('x');
  const left = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) res[i] = 'c';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] !== 'c' && left[guess[i]] > 0) { res[i] = 'p'; left[guess[i]]--; }
  }
  return res;
}

/* ---------- game state ---------- */
let wordNo = 0;
let total = 0;
let totalHints = 0;
let solved = 0;
let answer = '';
let used = [];       // answers already played this game
let guesses = [];    // submitted guesses
let cur = [];        // letters in the current row (5 slots, '' when empty)
let locked = [];     // slots filled by a hint
let hinted = false;
let busy = true;
let over = true;
let keyState = {};

const rank = { x: 0, p: 1, c: 2 };

function setMsg(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function startWord() {
  answer = wordNo === 0 ? wordOfTheDay() : (() => {
    const pool = ANSWERS.map((w) => w.toUpperCase()).filter((w) => !used.includes(w));
    return pool[Math.floor(Math.random() * pool.length)];
  })();
  used.push(answer);
  $('clue').innerHTML = `<span><b>Clue:</b>${CLUES[answer.toLowerCase()]}</span>`;
  guesses = [];
  cur = Array(5).fill('');
  locked = Array(5).fill(false);
  hinted = false;
  over = false;
  busy = false;
  keyState = {};
  for (const r of rows) for (const t of r) { t.className = 't'; t.firstChild.textContent = ''; }
  Object.values(keyEls).forEach((k) => { k.className = k.className.replace(/ ?[cpx]\b/g, ''); });
  $('kb').classList.remove('done');
  $('next').hidden = true;
  $('dog').classList.remove('cheer', 'shake');
  $('bird').classList.remove('cheer');
  $('num').textContent = wordNo + 1;
  setMsg(wordNo === 0 ? 'Guess the 5-letter Christmas word!' : 'Another word! You have six tries.');
  drawRow();
}

function drawRow() {
  if (over) return;
  const r = rows[guesses.length];
  r.forEach((t, i) => {
    t.firstChild.textContent = cur[i];
    t.classList.toggle('filled', !!cur[i]);
    t.classList.toggle('hint', locked[i]);
  });
}

function typeLetter(ch) {
  if (busy || over) return;
  const i = cur.findIndex((c, k) => !c && !locked[k]);
  if (i < 0) return;
  cur[i] = ch;
  sounds.key();
  const t = rows[guesses.length][i];
  t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
  drawRow();
}

function backspace() {
  if (busy || over) return;
  for (let i = 4; i >= 0; i--) {
    if (cur[i] && !locked[i]) { cur[i] = ''; break; }
  }
  drawRow();
}

function shakeRow() {
  const r = gridEl.children[guesses.length];
  r.classList.remove('nope'); void r.offsetWidth; r.classList.add('nope');
  sounds.error();
}

function submit() {
  if (busy || over) return;
  if (cur.some((c) => !c)) { setMsg('Squawk! I need 5 letters.', 'warn'); shakeRow(); return; }
  const word = cur.join('');
  if (!VALID.has(word.toLowerCase())) { setMsg(`“${word}” isn’t in my word list.`, 'warn'); shakeRow(); return; }
  busy = true;
  const row = guesses.length;
  guesses.push(word);
  const result = score(word, answer);
  const hintedNow = locked.some(Boolean);
  cur = Array(5).fill('');
  locked = Array(5).fill(false);
  rows[row].forEach((t) => t.classList.remove('filled', 'hint'));
  // turn the tiles over one at a time
  rows[row].forEach((t, i) => {
    setTimeout(() => t.classList.add('turn'), i * 280);
    setTimeout(() => {
      t.classList.add(result[i]);
      t.classList.remove('turn');
      (result[i] === 'c' ? sounds.right : result[i] === 'p' ? sounds.wrong : sounds.none)();
    }, i * 280 + 220);
  });
  setTimeout(() => {
    word.split('').forEach((ch, i) => {
      if ((rank[result[i]] ?? 0) >= (rank[keyState[ch]] ?? -1)) keyState[ch] = result[i];
      const k = keyEls[ch];
      k.className = `k ${keyState[ch]}`;
    });
    afterGuess(word, result, hintedNow);
  }, 5 * 280 + 260);
}

function afterGuess(word, result, hintedNow) {
  const g = result.filter((r) => r === 'c').length;
  const p = result.filter((r) => r === 'p').length;
  if (word === answer) return finishWord(true, hintedNow);
  if (guesses.length >= TRIES) return finishWord(false, hintedNow);
  const left = TRIES - guesses.length;
  const bits = [];
  if (g) bits.push(`${g} in the right place`);
  if (p) bits.push(`${p} in the wrong place`);
  setMsg(!bits.length ? 'Squawk! Nothing matches. Try new letters.'
    : (g >= 3 ? 'So close! ' : 'Ooh! ') + bits.join(', ') + `.${left === 1 ? ' Last try!' : ''}`);
  busy = false;
  drawRow();
}

function finishWord(win, hintedNow) {
  over = true;
  busy = false;
  const n = guesses.length;
  let points = 0;
  if (win) {
    points = Math.max(20, POINTS[n - 1] - (hinted ? HINT_COST : 0));
    solved += 1;
    total += points;
    $('score').textContent = total;
    setMsg(`Got it in ${n}! 🎉 +${points}`, 'win');
    sounds.win();
    for (const id of ['dog', 'bird']) {
      const el = $(id);
      el.classList.remove('cheer'); void el.offsetWidth; el.classList.add('cheer');
    }
    rows[n - 1].forEach((t, i) => setTimeout(() => t.classList.add('dance'), i * 90));
  } else {
    setMsg(`It was ${answer}. Better luck next time!`, 'warn');
    sounds.lose();
    const el = $('dog');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }
  totalHints += hinted ? 1 : 0;
  $('kb').classList.add('done');
  $('next').textContent = wordNo + 1 < WORDS_PER_GAME ? 'Next word ➜' : 'See my score ➜';
  $('next').hidden = false;
}

function giveHint() {
  if (busy || over) return;
  if (!guesses.length) { setMsg('Have a first guess, then ask me! 🐦'); return; }
  if (hinted) { setMsg('One hint per word is all I’ve got.'); return; }
  // reveal a position that hasn't been found yet
  const found = Array(5).fill(false);
  for (const g of guesses) score(g, answer).forEach((r, i) => { if (r === 'c') found[i] = true; });
  const slots = [0, 1, 2, 3, 4].filter((i) => !found[i] && !locked[i]);
  if (!slots.length) { setMsg('You already have every right-place letter!'); return; }
  const i = slots[Math.floor(Math.random() * slots.length)];
  // make room: if the slot is taken by a typed letter, move it out
  cur[i] = answer[i];
  locked[i] = true;
  hinted = true;
  sounds.hint();
  setMsg(`Letter ${i + 1} is ${answer[i]}. (−${HINT_COST} points)`);
  drawRow();
}

function finishGame() {
  const rating = total >= 600 ? 'Very Good Dog! 🏆'
    : total >= 380 ? 'Nice List 🎄'
    : total >= 150 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (total > best) {
    best = total;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = total;
  $('played').textContent = `${solved} of ${WORDS_PER_GAME} words solved, ${totalHints} hint${totalHints === 1 ? '' : 's'} used`;
  showBest();
  $('end').hidden = false;
}

function start() {
  wordNo = 0;
  total = 0;
  totalHints = 0;
  solved = 0;
  used = [];
  $('score').textContent = 0;
  $('intro').hidden = true;
  $('end').hidden = true;
  startWord();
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
  wordNo += 1;
  if (wordNo < WORDS_PER_GAME) startWord();
  else finishGame();
});
$('bird').addEventListener('click', giveHint);
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});
document.querySelectorAll('.k').forEach((k) => {
  // pointerdown rather than click, so a quick tap types straight away
  k.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const key = k.dataset.k;
    if (key === 'Enter') submit();
    else if (key === 'Backspace') backspace();
    else typeLetter(key);
  });
});
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !$('intro').hidden || !$('end').hidden) return;
  if (e.key === 'Enter') { if (document.activeElement?.tagName === 'BUTTON') return; e.preventDefault(); submit(); }
  else if (e.key === 'Backspace') backspace();
  else if (/^[a-z]$/i.test(e.key)) typeLetter(e.key.toUpperCase());
});

showBest();
