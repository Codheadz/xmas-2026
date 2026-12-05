import { retriever, conure } from './art.js';

const ROUND_SECONDS = 60;
const BEST_KEY = 'special-delivery-best';

const ITEMS = {
  present: { icon: 'present', points: 10, speed: 1 },
  bone: { icon: 'bone', points: 25, speed: 1.4 },
  star: { icon: 'star', points: 0, speed: 1.15 },
  coal: { icon: 'coal', points: 0, speed: 1.1 }
};

const app = document.getElementById('app');
app.innerHTML = `
  <canvas id="sky"></canvas>
  <div id="bird" class="actor">${conure}</div>
  <div id="dog" class="actor">${retriever}</div>
  <header id="hud">
    <span>⭐ <b id="score">0</b></span>
    <span id="time">${ROUND_SECONDS}s</span>
    <span id="lives"></span>
    <button id="mute" aria-label="Sound on or off">🔊</button>
  </header>
  <div id="banner"></div>
  <section id="intro" class="overlay">
    <h1>Special Delivery</h1>
    <button id="door" aria-label="Open door 1 to start">
      <span class="inside">🎁</span><span class="leaf">1</span>
    </button>
    <p><b>Tap the door to play</b></p>
    <p>Drag to move the dog.<br>Catch 🎁 and bones, grab ⭐ for double points.<br><b>Dodge the coal!</b></p>
    <p class="best"></p>
  </section>
  <section id="end" class="overlay" hidden>
    <h1 id="rating"></h1>
    <p class="final"><b id="final"></b> points</p>
    <p class="best"></p>
    <button id="again">Play again</button>
  </section>
`;

const $ = (id) => document.getElementById(id);
const canvas = $('sky');
const ctx = canvas.getContext('2d');
const dogEl = $('dog');
const birdEl = $('bird');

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
  present: () => tone(520, 880, 0.14, 'triangle'),
  bone: () => { tone(660, 990, 0.1, 'triangle'); tone(990, 1320, 0.14, 'triangle', 0.08); },
  star: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.15, 'sine', i * 0.07)),
  coal: () => tone(220, 60, 0.4, 'sawtooth'),
  squawk: () => { tone(1500, 900, 0.09, 'square'); tone(1700, 1000, 0.11, 'square', 0.12); }
};

/* ---------- layout ---------- */
let W, H, dogW, birdW, itemSize, flakes;
function resize() {
  W = app.clientWidth;
  H = app.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  dogW = Math.min(150, W * 0.34, H * 0.28);
  birdW = dogW * 0.85;
  itemSize = dogW * 0.3;
  dogEl.style.width = `${dogW}px`;
  birdEl.style.width = `${birdW}px`;
  flakes = Array.from({ length: 70 }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: 1 + Math.random() * 2.2, v: 15 + Math.random() * 30
  }));
}
window.addEventListener('resize', resize);

/* ---------- state ---------- */
let state = 'intro';
let dog, bird, items, pops, score, lives, left, streak, doubleLeft;

function reset() {
  dog = { x: W / 2, target: W / 2, dir: 0 };
  bird = { x: W * 0.3, goal: W * 0.8, drop: 1, warn: 0, next: 'present', face: 1 };
  items = [];
  pops = [];
  score = 0;
  lives = 3;
  left = ROUND_SECONDS;
  streak = 0;
  doubleLeft = 0;
  setWag();
  hud();
}

function hud() {
  $('score').textContent = score;
  $('time').textContent = `${Math.ceil(left)}s`;
  $('lives').textContent = '❤️'.repeat(lives) + '🖤'.repeat(3 - lives);
}

function banner(text) {
  $('banner').textContent = text;
}

function setWag() {
  const rate = 1 + Math.min(streak, 15) * 0.2;
  dogEl.querySelector('.tail').getAnimations().forEach((a) => { a.playbackRate = rate; });
}

function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

function pickItem() {
  const progress = 1 - left / ROUND_SECONDS;
  const roll = Math.random();
  if (roll < 0.04) return 'star';
  if (roll < 0.3 + progress * 0.2) return 'coal';
  if (roll < 0.5 + progress * 0.2) return 'bone';
  return 'present';
}

function catchItem(item) {
  if (item.kind === 'coal') {
    lives -= 1;
    streak = 0;
    replay(dogEl, 'shake');
    pop(item, 'Yuck!', '#ff8a80');
    navigator.vibrate?.(150);
  } else if (item.kind === 'star') {
    doubleLeft = 5;
    streak += 1;
    pop(item, 'Double points!', '#ffe14d');
  } else {
    const points = ITEMS[item.kind].points * (doubleLeft > 0 ? 2 : 1);
    score += points;
    streak += 1;
    pop(item, `+${points}`, '#fff');
  }
  sounds[item.kind]();
  setWag();
}

function pop(at, text, colour) {
  pops.push({ x: Math.min(Math.max(at.x, 70), W - 70), y: at.y, text, colour, age: 0 });
}

function update(dt) {
  const progress = 1 - left / ROUND_SECONDS;
  left = Math.max(0, left - dt);
  doubleLeft = Math.max(0, doubleLeft - dt);

  // dog follows the finger
  const move = (dog.target - dog.x) * Math.min(1, dt * 18);
  dog.x += move;
  const dir = Math.abs(move) > 1.5 ? Math.sign(move) : 0;
  if (dir && dir !== dog.dir) {
    dog.dir = dir;
    replay(dogEl, 'flop');
  }

  // bird gets quicker and cheekier as the clock runs down
  const flight = W * (0.3 + progress * 0.45);
  if (Math.abs(bird.goal - bird.x) < 6) {
    bird.goal = birdW / 2 + Math.random() * (W - birdW);
  }
  bird.face = Math.sign(bird.goal - bird.x) || bird.face;
  bird.x += bird.face * Math.min(flight * dt, Math.abs(bird.goal - bird.x));

  if (bird.warn > 0) {
    bird.warn -= dt;
    if (bird.warn <= 0) release('coal');
  } else {
    bird.drop -= dt;
    if (bird.drop <= 0) {
      if (progress > 0.4 && Math.random() < 0.15) {
        // fake drop: a feint, then a real one shortly after
        pop({ x: bird.x, y: birdY() + birdW * 0.6 }, 'Psych!', '#b9f58a');
        replay(birdEl, 'feint');
        bird.drop = 0.35;
      } else {
        const kind = pickItem();
        if (kind === 'coal' && progress > 0.5) {
          bird.warn = 0.4;
          replay(birdEl, 'feint');
          pop({ x: bird.x, y: birdY() + birdW * 0.6 }, 'SQUAWK!', '#ffd91f');
          sounds.squawk();
        } else {
          release(kind);
        }
      }
    }
  }

  const fall = H * (0.32 + progress * 0.22);
  const mouthY = H - dogW * 0.75;
  items = items.filter((item) => {
    const before = item.y;
    item.y += fall * ITEMS[item.kind].speed * dt;
    item.spin += dt * item.twist;
    const reached = item.y >= mouthY - dogW * 0.25 && before <= mouthY + dogW * 0.3;
    if (reached && Math.abs(item.x - dog.x) < dogW * 0.36 + itemSize * 0.2) {
      catchItem(item);
      return false;
    }
    if (item.y > H + itemSize) {
      if (item.kind === 'present' || item.kind === 'bone') {
        streak = 0;
        setWag();
      }
      return false;
    }
    return true;
  });

  banner(doubleLeft > 0 ? `⭐ x2  ${Math.ceil(doubleLeft)}s` : streak >= 3 ? `🔥 ${streak} in a row` : '');
  hud();
  if (lives <= 0 || left <= 0) finish();
}

function release(kind) {
  const progress = 1 - left / ROUND_SECONDS;
  items.push({
    kind, x: bird.x, y: birdY() + birdW * 0.35,
    spin: 0, twist: (Math.random() - 0.5) * 3
  });
  bird.drop = 1.05 - progress * 0.5 + Math.random() * 0.25;
}

const birdY = () => Math.max(96, H * 0.17);

/* ---------- drawing ---------- */
function drawItem({ kind, x, y, spin }) {
  const s = itemSize;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(kind === 'present' ? Math.sin(spin) * 0.3 : spin);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  if (kind === 'present') {
    ctx.fillStyle = '#d92838';
    ctx.strokeStyle = '#7d101b';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(-s * 0.1, -s / 2, s * 0.2, s);
    ctx.fillRect(-s / 2, -s * 0.1, s, s * 0.2);
    ctx.beginPath();
    ctx.ellipse(-s * 0.18, -s * 0.6, s * 0.2, s * 0.11, 0.5, 0, 7);
    ctx.ellipse(s * 0.18, -s * 0.6, s * 0.2, s * 0.11, -0.5, 0, 7);
    ctx.fill();
  } else if (kind === 'bone') {
    // candy-cane striped bone
    const shape = new Path2D();
    shape.rect(-s * 0.4, -s * 0.15, s * 0.8, s * 0.3);
    for (const [cx, cy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      shape.moveTo(cx * s * 0.45 + s * 0.2, cy * s * 0.17);
      shape.arc(cx * s * 0.45, cy * s * 0.17, s * 0.2, 0, 7);
    }
    ctx.fillStyle = '#fff';
    ctx.fill(shape);
    ctx.clip(shape);
    ctx.fillStyle = '#d92838';
    ctx.rotate(0.6);
    for (let i = -4; i <= 4; i += 2) ctx.fillRect(i * s * 0.16, -s, s * 0.16, s * 2);
  } else if (kind === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.28 : s * 0.65;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.shadowColor = '#ffe14d';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffd91f';
    ctx.fill();
  } else {
    ctx.beginPath();
    [[-0.5, -0.1], [-0.25, -0.45], [0.2, -0.5], [0.52, -0.15], [0.4, 0.35], [0, 0.5], [-0.42, 0.3]]
      .forEach(([px, py]) => ctx.lineTo(px * s, py * s));
    ctx.closePath();
    ctx.fillStyle = '#232228';
    ctx.strokeStyle = '#8c8996';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, -s * 0.15);
    ctx.lineTo(0, -s * 0.3);
    ctx.lineTo(s * 0.2, -s * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(dt) {
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(W * 0.82, H * 0.32, 26, 0, 7);
  ctx.fill();

  // rooftops
  for (let i = 0, x = 0; x < W; i++, x += 90) {
    const top = H - 90 - ((i * 47) % 60);
    ctx.fillStyle = '#142445';
    ctx.fillRect(x, top, 82, H - top);
    ctx.fillStyle = '#e8f0ff';
    ctx.beginPath();
    ctx.moveTo(x - 5, top);
    ctx.lineTo(x + 41, top - 34);
    ctx.lineTo(x + 87, top);
    ctx.fill();
    ctx.fillStyle = '#ffcf5c';
    ctx.fillRect(x + 18, top + 18, 16, 18);
    ctx.fillRect(x + 50, top + 18, 16, 18);
  }
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(0, H - 22, W, 22);

  ctx.fillStyle = '#ffffffcc';
  for (const f of flakes) {
    f.y = (f.y + f.v * dt) % H;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, 7);
    ctx.fill();
  }

  items.forEach(drawItem);

  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0d1b3d';
  pops = pops.filter((p) => (p.age += dt) < 0.8);
  for (const p of pops) {
    ctx.globalAlpha = 1 - p.age / 0.8;
    ctx.strokeText(p.text, p.x, p.y - p.age * 50);
    ctx.fillStyle = p.colour;
    ctx.fillText(p.text, p.x, p.y - p.age * 50);
  }
  ctx.globalAlpha = 1;

  dogEl.style.transform = `translate(${dog.x - dogW / 2}px, ${H - dogW * 1.1}px)`;
  birdEl.style.transform =
    `translate(${bird.x - birdW / 2}px, ${birdY() - birdW / 2}px) scaleX(${bird.face})`;
}

let last;
function frame(now) {
  // clamp so returning to a backgrounded tab doesn't jump the game forward
  const dt = Math.min(0.05, (now - (last ?? now)) / 1000);
  last = now;
  if (state === 'playing') update(dt);
  draw(dt);
  requestAnimationFrame(frame);
}

/* ---------- flow ---------- */
function start() {
  reset();
  $('intro').hidden = true;
  $('end').hidden = true;
  state = 'playing';
}

function finish() {
  state = 'over';
  banner('');
  items = [];
  const rating = score >= 700 ? 'Very Good Dog! 🏆'
    : score >= 450 ? 'Nice List 🎄'
    : score >= 200 ? 'Almost Nice 🙂'
    : 'Naughty List 🙈';
  if (score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  $('rating').textContent = rating;
  $('final').textContent = score;
  showBest();
  // brief pause so a frantic thumb doesn't skip the results
  $('again').disabled = true;
  setTimeout(() => { $('again').disabled = false; }, 800);
  $('end').hidden = false;
}

function unlockAudio() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (Ctor) audio ??= new Ctor();
  audio?.resume();
}

$('door').addEventListener('click', () => {
  if ($('door').classList.contains('open')) return;
  unlockAudio();
  sounds.star();
  $('door').classList.add('open');
  setTimeout(start, 1100);
});
$('again').addEventListener('click', start);
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? '🔇' : '🔊';
});

// Relative dragging: the thumb can rest anywhere without covering the dog.
let dragX = null;
app.addEventListener('pointerdown', (e) => { dragX = e.clientX; });
app.addEventListener('pointermove', (e) => {
  if (dragX === null || state !== 'playing') return;
  aim(dog.target + (e.clientX - dragX) * 1.4);
  dragX = e.clientX;
});
['pointerup', 'pointercancel'].forEach((type) =>
  window.addEventListener(type, () => { dragX = null; }));

const keys = { ArrowLeft: -1, ArrowRight: 1 };
window.addEventListener('keydown', (e) => {
  if (keys[e.key] && state === 'playing') aim(dog.target + keys[e.key] * W * 0.1);
});

function aim(x) {
  dog.target = Math.min(W - dogW / 2, Math.max(dogW / 2, x));
}

resize();
reset();
showBest();
requestAnimationFrame(frame);
