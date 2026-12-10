// Wreath Flight: the conure flies over a snowy village at dusk, threading
// through floating Christmas wreaths. The world scrolls towards the camera
// (+z); the conure stays at z = 0 and moves up, down, left and right. The
// dog runs along the snow below and barks encouragement.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { wreath, WREATH_TUBE, star, cloud, forest, cottage, blob, snowTexture } from './props.js';
import { initAudio, startMusic, stopMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

// ---------------------------------------------------------------- tuning
const X_MAX = 3.1;                     // how far the conure can fly sideways
const Y_MIN = 0.9, Y_MAX = 5.3;        // and up and down
const PATH_X = 2.5;                    // wreath centres stay inside these
const PATH_Y_MIN = 1.9, PATH_Y_MAX = 4.6;
const SPAWN_Z = -72;
const BIRD_R = 0.14;                   // the conure's size for hit tests
const CLOUD_R = 0.7;
const MAX_HEARTS = 3;
const MAX_MULT = 5;
const DOG_Z = -2.4;
const BEST_KEY = 'xmas2026-09-best';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const HAZE = 0xb9a9cf;
{
  // Dusk sky, drawn once into a gradient texture.
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#1b2557');
  grad.addColorStop(0.4, '#3d4b8f');
  grad.addColorStop(0.62, '#8f7fb8');
  grad.addColorStop(0.75, '#e7b5b4');
  grad.addColorStop(0.85, '#f6cfb0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 512);
  // A few twinkly stars high up.
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
    g.fillRect(Math.random() * 64, Math.random() * 180, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}
scene.fog = new THREE.Fog(HAZE, 34, 80);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

scene.add(new THREE.HemisphereLight(0xe6e4ff, 0x8a86b0, 1.8));
const sun = new THREE.DirectionalLight(0xffdcc0, 1.7);
sun.position.set(4, 10, 6);
scene.add(sun);

// Snow ground with scrolling streaks.
const groundTex = snowTexture();
groundTex.repeat.set(8, 28);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 140), new THREE.MeshToonMaterial({ map: groundTex, color: 0xffffff }));
ground.rotation.x = -Math.PI / 2;
ground.position.z = -50;
scene.add(ground);

// Backdrop: hills and a big moon (not fogged).
{
  const hillMat = new THREE.MeshBasicMaterial({ color: 0x8e86b8, fog: false });
  const capMat = new THREE.MeshBasicMaterial({ color: 0xe9e4f6, fog: false });
  const peak = new THREE.ConeGeometry(1, 1, 6);
  for (let i = 0; i < 9; i++) {
    const x = -80 + i * 20 + Math.random() * 6;
    const h = 8 + Math.random() * 10;
    const m = new THREE.Mesh(peak, hillMat);
    m.scale.set(15 + Math.random() * 6, h, 10);
    m.position.set(x, h / 2 - 1, -130);
    const cap = new THREE.Mesh(peak, capMat);
    cap.scale.set(m.scale.x * 0.35, h * 0.35, 10.1);
    cap.position.set(x, h - 1 - h * 0.175, -129.8);
    scene.add(m, cap);
  }
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }));
  moon.position.set(28, 40, -150);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(11, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc, transparent: true, opacity: 0.18, fog: false }));
  halo.position.set(28, 40, -151);
  scene.add(moon, halo);
}

// Scenery trees lining the route (instanced) and a few cottages.
const SIDE_TREES = 80;
const woods = forest(SIDE_TREES);
scene.add(woods.group);
const sideTrees = [];
for (let i = 0; i < SIDE_TREES; i++) {
  const side = i % 2 ? 1 : -1;
  sideTrees.push({ x: side * (4.6 + Math.random() * 14), z: SPAWN_Z - 8 + Math.random() * 90, s: 1 + Math.random() * 1.2, r: Math.random() * 6 });
}
const COTTAGE_COLOURS = [[0xe9d8b8, 0xa8323a], [0xd6e2ef, 0x2f6e45], [0xf0e2c8, 0x2f5f9c], [0xe9d8b8, 0x8e44ad]];
const cottages = [];
for (let i = 0; i < 8; i++) {
  const [wall, roof] = COTTAGE_COLOURS[i % COTTAGE_COLOURS.length];
  const h = cottage(wall, roof);
  const side = i % 2 ? 1 : -1;
  h.position.set(side * (6.5 + Math.random() * 6), 0, SPAWN_Z - 8 + i * 11 + Math.random() * 4);
  h.rotation.y = side * -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
  h.scale.setScalar(1.1 + Math.random() * 0.3);
  scene.add(h);
  cottages.push(h);
}

// Falling snow around the camera.
const FLAKES = 320;
const flakeGeo = new THREE.BufferGeometry();
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) {
  flakePos[i * 3] = (Math.random() - 0.5) * 24;
  flakePos[i * 3 + 1] = Math.random() * 12;
  flakePos[i * 3 + 2] = -30 + Math.random() * 40;
}
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
scene.add(new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09 })));

// Gold sparkles when a wreath is cleared.
const SPARKS = 160;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3).fill(-999);
const sparkVel = new Float32Array(SPARKS * 3);
const sparkLife = new Float32Array(SPARKS);
let sparkNext = 0;
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
scene.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffe27a, size: 0.13 })));

function burst(x, y, z, n, speed = 3) {
  for (let k = 0; k < n; k++) {
    const i = sparkNext++ % SPARKS;
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.6);
    sparkPos.set([x, y, z], i * 3);
    sparkVel.set([Math.cos(a) * s, Math.sin(a) * s, (Math.random() - 0.5) * 2], i * 3);
    sparkLife[i] = 0.5 + Math.random() * 0.4;
  }
}

// ---------------------------------------------------------------- cast
const bird = createConure();
bird.set('fly', true);
const birdTurn = new THREE.Group();     // faces away from the camera; banks
birdTurn.rotation.y = Math.PI;
birdTurn.add(bird.group);
bird.group.scale.setScalar(1.45);
bird.group.position.y = -0.62;          // centre the body on the flight point
const birdRoot = new THREE.Group();
birdRoot.add(birdTurn);
scene.add(birdRoot);
const birdShadow = blob(0.3);
scene.add(birdShadow);

const dog = createDog();
dog.set('run', true);
dog.group.rotation.y = Math.PI;
dog.group.scale.setScalar(0.75);
dog.group.position.z = DOG_Z;
dog.group.add(blob(0.55));
scene.add(dog.group);

// ---------------------------------------------------------------- course items
const builders = { wreath: () => wreath(false), golden: () => wreath(true), star, cloud };
const pools = { wreath: [], golden: [], star: [], cloud: [] };
let items = [];

function spawn(kind, x, y, z, extra = {}) {
  const obj = pools[kind].pop() || builders[kind]();
  obj.visible = true;
  obj.position.set(x, y, z);
  obj.rotation.set(0, 0, 0);
  obj.scale.setScalar(extra.r ?? 1);
  scene.add(obj);
  const item = { kind, obj, x, y, z, r: extra.r ?? 1, done: false, phase: Math.random() * 6, ...extra };
  items.push(item);
  return item;
}

function recycle(item) {
  scene.remove(item.obj);
  pools[item.kind].push(item.obj);
}

// ---------------------------------------------------------------- game state
const state = {
  mode: 'title',        // title | play | over
  paused: false,
  speed: 0, dist: 0,
  score: 0, wreaths: 0, combo: 0, bestCombo: 0,
  hearts: MAX_HEARTS,
  x: 0, y: 2.8, tx: 0, ty: 2.8, vx: 0, vy: 0,
  until: 0, spawned: 0, pathX: 0, pathY: 2.8, last: null,
  invuln: 0, tumble: 0, shake: 0
};

let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* storage blocked */ }
showBest();

function difficulty() {
  return Math.min(1, state.dist / 2200);
}

function reset() {
  items.forEach(recycle);
  items = [];
  Object.assign(state, {
    speed: 7, dist: 0, score: 0, wreaths: 0, combo: 0, bestCombo: 0, hearts: MAX_HEARTS,
    tx: state.x, ty: state.y, spawned: 0, last: null,
    pathX: state.x * 0.5, pathY: THREE.MathUtils.clamp(state.y, PATH_Y_MIN, PATH_Y_MAX),
    invuln: 0, tumble: 0, shake: 0
  });
  fillCourse();
  updateHud();
}

// Put wreaths in view straight away rather than waiting for them to arrive.
const GAP = 20;
function fillCourse() {
  let z = -26;
  for (; z > SPAWN_Z; z -= GAP) spawnWreath(z);
  state.until = SPAWN_Z + GAP - (z + GAP);
}

// One wreath, plus a trail of stars from the previous one and now and then
// a snow cloud floating off to one side of that trail.
function spawnWreath(z) {
  const d = difficulty();
  const n = state.spawned++;
  const golden = n % 10 === 9;

  // The course wanders further as the game goes on, but there is always a
  // reachable line from one wreath to the next.
  const wander = n < 3 ? 0.6 : 1.1 + 1.6 * d;
  const ang = Math.random() * Math.PI * 2;
  const reach = wander * (0.5 + Math.random() * 0.5);
  state.pathX = THREE.MathUtils.clamp(state.pathX + Math.cos(ang) * reach, -PATH_X, PATH_X);
  state.pathY = THREE.MathUtils.clamp(state.pathY + Math.sin(ang) * reach * 0.75, PATH_Y_MIN, PATH_Y_MAX);
  const r = golden ? 0.95 : 1.25 - 0.45 * d;
  const w = spawn(golden ? 'golden' : 'wreath', state.pathX, state.pathY, z, { r, golden });

  const prev = state.last;
  if (prev && !prev.done) {
    for (const t of [0.3, 0.5, 0.7]) {
      spawn('star', THREE.MathUtils.lerp(prev.x, w.x, t), THREE.MathUtils.lerp(prev.y, w.y, t), THREE.MathUtils.lerp(prev.z, w.z, t));
    }
    if (n > 4 && Math.random() < 0.2 + d * 0.6) {
      // Off to one side of the straight line between the two wreaths.
      const mx = (prev.x + w.x) / 2, my = (prev.y + w.y) / 2;
      const len = Math.hypot(w.x - prev.x, w.y - prev.y);
      const [nx, ny] = len < 0.01 ? [1, 0] : [(w.y - prev.y) / len, -(w.x - prev.x) / len];
      const s = Math.random() < 0.5 ? -1 : 1;
      const off = 1.35 + Math.random() * 0.6;
      const cx = THREE.MathUtils.clamp(mx + nx * s * off, -X_MAX, X_MAX);
      const cy = THREE.MathUtils.clamp(my + ny * s * off, Y_MIN + 0.3, Y_MAX - 0.3);
      // Only keep it if clamping didn't push it back onto the line.
      if (distToSegment(cx, cy, prev.x, prev.y, w.x, w.y) > CLOUD_R + BIRD_R + 0.45) {
        spawn('cloud', cx, cy, (prev.z + w.z) / 2);
      }
    }
  }
  state.last = w;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = THREE.MathUtils.clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

// ---------------------------------------------------------------- HUD and bubbles
const mult = () => Math.min(MAX_MULT, Math.max(1, state.combo));

function updateHud() {
  $('hearts').innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<span class="${i < state.hearts ? '' : 'lost'}">❤️</span>`).join('');
  $('score').textContent = state.score;
  $('combo').textContent = `×${mult()}`;
  $('combo-stat').classList.toggle('hot', mult() >= MAX_MULT);
}

function pop(id) {
  const el = $(id);
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

let clock = 0;
const bubble = $('bubble');
const barkEl = $('bark');
let bubbleTime = 0, barkTime = 0;
function say(text, warn = false, secs = 1.3) {
  bubble.textContent = text;
  bubble.classList.toggle('warn', warn);
  bubble.classList.add('show');
  bubbleTime = secs;
  sfx.squawk();
}
function bark(text, secs = 1.2) {
  barkEl.textContent = text;
  barkEl.classList.add('show');
  barkTime = secs;
  sfx.woof();
  dog.play('wag', clock);
}

function showBest() {
  $('best-title').textContent = best ? `Best score: ${best}` : '';
}

// ---------------------------------------------------------------- input
// Drag anywhere: the conure follows the finger's movement, not its position,
// so a thumb never hides it.
let drag = null;
const keys = { left: false, right: false, up: false, down: false };

stage.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play' || e.target.closest('button')) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty };
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const sweepX = Math.min(innerWidth, 700) * 0.7;
  const sweepY = Math.min(innerHeight, 900) * 0.5;
  state.tx = THREE.MathUtils.clamp(drag.tx + ((e.clientX - drag.x) / sweepX) * X_MAX * 2, -X_MAX, X_MAX);
  state.ty = THREE.MathUtils.clamp(drag.ty - ((e.clientY - drag.y) / sweepY) * (Y_MAX - Y_MIN), Y_MIN, Y_MAX);
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

const KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
addEventListener('keydown', (e) => {
  if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = true; e.preventDefault(); }
  if ((e.key === ' ' || e.key === 'Enter') && state.mode !== 'play') {
    e.preventDefault();
    start();
  }
});
addEventListener('keyup', (e) => {
  if (KEYMAP[e.key]) keys[KEYMAP[e.key]] = false;
});

$('start').onclick = start;
$('again').onclick = start;
$('resume').onclick = resume;
$('mute').onclick = () => {
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'Sound on' : 'Sound off');
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'play' && !state.paused) {
    state.paused = true;
    drag = null;
    pauseAudio();
    $('paused').hidden = false;
  }
});

function resume() {
  state.paused = false;
  $('paused').hidden = true;
  initAudio();
  last = performance.now();
}

function start() {
  initAudio();
  startMusic();
  reset();
  state.mode = 'play';
  $('title').hidden = true;
  $('over').hidden = true;
  $('hud').hidden = false;
  say('Through the wreaths!', false, 1.8);
}

function gameOver() {
  state.mode = 'over';
  drag = null;
  stopMusic();
  sfx.gameOver();
  const isBest = state.score > best;
  if (isBest) {
    best = state.score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* storage blocked */ }
  }
  setTimeout(() => bark(isBest ? 'Woof! New best!' : 'Woof! Good try!', 2.5), 500);
  setTimeout(() => {
    $('o-wreaths').textContent = state.wreaths;
    $('o-combo').textContent = state.bestCombo;
    $('o-score').textContent = state.score;
    $('o-best').textContent = isBest ? 'New best score! 🎉' : best ? `Best score: ${best}` : '';
    $('over-title').textContent = state.wreaths >= 30 ? 'Fabulous flying!' : state.wreaths >= 12 ? 'Lovely flying!' : 'Feathers ruffled!';
    $('over').hidden = false;
    $('hud').hidden = true;
    showBest();
  }, 1300);
}

// ---------------------------------------------------------------- scoring
function cleared(it, perfect) {
  state.wreaths++;
  state.combo++;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const m = mult();
  state.score += (perfect ? 20 : 10) * m + (it.golden ? 50 : 0);
  it.pass = 0;
  sfx.hoop(state.combo);
  burst(it.x, it.y, 0, perfect ? 40 : 22, perfect ? 4 : 3);
  if (perfect) sfx.perfect();
  pop('score-stat');
  if (state.combo > 1 && state.combo <= MAX_MULT) pop('combo-stat');

  if (it.golden) {
    if (state.hearts < MAX_HEARTS) {
      state.hearts++;
      sfx.heal();
      say('Golden wreath! ❤️', false, 1.6);
    } else {
      say('Golden wreath! +50', false, 1.6);
    }
    bark('Woof woof!');
    dog.play('hop', clock);
  } else if (state.combo % 10 === 0) {
    say(`${state.combo} in a row!`, false, 1.5);
    bark('Woof!');
  } else if (perfect) {
    say(['Perfect!', 'Bullseye!', 'Spot on!'][Math.floor(Math.random() * 3)], false, 0.9);
  }
  updateHud();
}

function hurt(text, bumped) {
  state.hearts--;
  state.combo = 0;
  state.shake = bumped ? 0.4 : 0.2;
  if (bumped) {
    state.tumble = 0.6;
    state.invuln = 1.2;
    sfx.bump();
  } else {
    sfx.miss();
  }
  updateHud();
  if (state.hearts <= 0) {
    say('Oh no!', true, 2);
    gameOver();
  } else {
    say(text, true);
  }
}

// ---------------------------------------------------------------- update
const isWreath = (it) => it.kind === 'wreath' || it.kind === 'golden';
function nextWreath() {
  let n = null;
  for (const it of items) if (isWreath(it) && !it.done && (!n || it.z > n.z)) n = it;
  return n;
}

function update(dt, t) {
  const playing = state.mode === 'play';
  const d = difficulty();

  // Speed builds with distance; it stops after game over.
  if (playing) state.speed += (9 + 7 * d - state.speed) * Math.min(1, dt * 0.8);
  else if (state.mode === 'title') state.speed = 8;
  else state.speed = Math.max(0, state.speed - dt * 8);
  const step = state.speed * dt;
  state.dist += step;

  // Steering. On the title screen the conure flies the course by itself.
  const next = nextWreath();
  if (playing) {
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    state.tx = THREE.MathUtils.clamp(state.tx + kx * dt * 5, -X_MAX, X_MAX);
    state.ty = THREE.MathUtils.clamp(state.ty + ky * dt * 4, Y_MIN, Y_MAX);
  }
  if ((state.mode === 'title' || state.auto) && next) {
    state.tx = next.x;
    state.ty = next.y;
  }
  const follow = Math.min(1, dt * (state.mode === 'title' || state.auto ? 2.5 : 10));
  const px = state.x, py = state.y;
  state.x += (state.tx - state.x) * follow;
  state.y += (state.ty - state.y) * follow;
  state.vx = (state.x - px) / Math.max(dt, 1e-3);
  state.vy = (state.y - py) / Math.max(dt, 1e-3);

  // Spawning (on the title screen too, so the conure has wreaths to show off).
  if (state.mode !== 'over') {
    state.until -= step;
    if (state.until <= 0) {
      spawnWreath(SPAWN_Z);
      state.until += GAP - 7 * d;
    }
  }

  // Items.
  for (const it of items) {
    const prevZ = it.z;
    it.z += step;
    it.obj.position.z = it.z;
    // Anything that slips past the conure vanishes before it fills the view.
    if (it.z > 1.2 && it.pass === undefined) it.obj.visible = false;

    if (isWreath(it)) {
      if (it.pass !== undefined) {
        // Cleared: spin and swell, then vanish.
        it.pass += dt;
        it.obj.rotation.y += dt * 9;
        it.obj.scale.setScalar(it.r * (1 + it.pass * 1.6));
        if (it.pass > 0.35) it.obj.visible = false;
        continue;
      }
      it.obj.rotation.z = Math.sin(t * 1.5 + it.phase) * 0.08;
      it.obj.position.y = it.y + Math.sin(t * 1.2 + it.phase) * 0.05;
      const guide = it.obj.userData.guide;
      const lined = it === next && Math.hypot(state.x - it.x, state.y - it.y) < it.r * (1 - WREATH_TUBE) - BIRD_R;
      guide.material.color.setHex(lined ? 0xffd447 : 0xffffff);
      guide.material.opacity = it === next ? (lined ? 0.95 : 0.45) : 0.2;
      guide.scale.setScalar(lined ? 1 + Math.sin(t * 10) * 0.03 : 1);
      if (it.done || prevZ >= 0 || it.z < 0) continue;
      it.done = true;
      if (state.mode === 'title') { it.pass = 0; continue; }
      if (!playing) continue;
      const off = Math.hypot(state.x - it.x, state.y - it.y);
      const inner = it.r * (1 - WREATH_TUBE) - BIRD_R;
      if (off < inner) cleared(it, off < it.r * 0.33);
      else if (off < it.r * (1 + WREATH_TUBE) + BIRD_R + 0.05) hurt(['Bonk!', 'Ouch, holly!'][state.hearts % 2], true);
      else hurt(['Missed one!', 'Oops!', 'Come back!'][state.hearts % 3], false);
      continue;
    }

    if (it.kind === 'star') {
      if (it.pop !== undefined) {
        it.pop += dt;
        it.obj.scale.setScalar(Math.max(0.01, 1 + it.pop * 4 - it.pop * it.pop * 20));
        continue;
      }
      it.obj.rotation.y = t * 3 + it.phase;
      if (it.done || !playing) continue;
      if (prevZ < 0.5 && it.z > -0.5 && Math.hypot(state.x - it.x, state.y - it.y) < 0.55) {
        it.done = true;
        it.pop = 0;
        state.score += 2 * mult();
        sfx.star();
        $('score').textContent = state.score;
      }
      continue;
    }

    if (it.kind === 'cloud') {
      const body = it.obj.userData.body;
      body.position.y = Math.sin(t * 2 + it.phase) * 0.12;
      body.rotation.z = Math.sin(t * 1.3 + it.phase) * 0.1;
      if (it.done || !playing || state.invuln > 0) continue;
      if (prevZ < 0.6 && it.z > -0.6 && Math.hypot(state.x - it.x, state.y - (it.y + body.position.y)) < CLOUD_R + BIRD_R) {
        it.done = true;
        hurt('Brrr! Snow cloud!', true);
      }
    }
  }
  items = items.filter((it) => {
    const gone = it.z > 8 || (it.pop !== undefined && it.pop > 0.3);
    if (gone) recycle(it);
    return !gone;
  });

  // Timers.
  state.invuln = Math.max(0, state.invuln - dt);
  state.tumble = Math.max(0, state.tumble - dt);
  state.shake = Math.max(0, state.shake - dt);

  // Conure pose: banks into turns, tips up or down when climbing or diving.
  birdRoot.position.set(state.x, state.y, 0);
  birdTurn.rotation.z = THREE.MathUtils.clamp(-state.vx * 0.09, -0.7, 0.7) + (state.tumble > 0 ? (1 - state.tumble / 0.6) * Math.PI * 2 : 0);
  birdTurn.rotation.x = THREE.MathUtils.clamp(-state.vy * 0.06, -0.45, 0.45);
  birdRoot.visible = state.invuln <= 0 || state.tumble > 0 || Math.floor(t * 12) % 2 === 0;
  bird.update(t);
  birdShadow.position.set(state.x, 0.03, 0);
  birdShadow.scale.setScalar(0.45 - state.y * 0.04);

  // The dog runs along below, roughly under the conure.
  const dx = THREE.MathUtils.clamp(state.x * 0.85, -2.6, 2.6);
  dog.group.position.x += (dx - dog.group.position.x) * Math.min(1, dt * 3);
  dog.group.rotation.y = Math.PI + (dx - dog.group.position.x) * 0.25;
  dog.set('run', state.speed > 1);
  dog.update(t);

  // Sparkles.
  for (let i = 0; i < SPARKS; i++) {
    if (sparkLife[i] <= 0) continue;
    sparkLife[i] -= dt;
    sparkVel[i * 3 + 1] -= 3 * dt;
    sparkPos[i * 3] += sparkVel[i * 3] * dt;
    sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
    sparkPos[i * 3 + 2] += (sparkVel[i * 3 + 2] + state.speed) * dt;
    if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
  }
  sparkGeo.attributes.position.needsUpdate = true;

  // Scenery.
  groundTex.offset.y += step / 5;
  sideTrees.forEach((tr, i) => {
    tr.z += step;
    if (tr.z > 10) tr.z -= 90;
    woods.set(i, tr.x, tr.z, tr.s, tr.r);
  });
  woods.commit();
  for (const h of cottages) {
    h.position.z += step;
    if (h.position.z > 12) {
      h.position.z -= 88;
      const side = Math.random() < 0.5 ? -1 : 1;
      h.position.x = side * (6.5 + Math.random() * 6);
      h.rotation.y = side * -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    }
  }
  for (let i = 0; i < FLAKES; i++) {
    let y = flakePos[i * 3 + 1] - dt * 1.2;
    let z = flakePos[i * 3 + 2] + step * 0.6;
    if (y < 0) y += 12;
    if (z > 10) z -= 40;
    flakePos[i * 3 + 1] = y;
    flakePos[i * 3 + 2] = z;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  // Speech bubbles follow their speakers.
  if (bubbleTime > 0 && (bubbleTime -= dt) <= 0) bubble.classList.remove('show');
  if (barkTime > 0 && (barkTime -= dt) <= 0) barkEl.classList.remove('show');
  placeBubble(bubble, birdRoot.position, 0.75);
  placeBubble(barkEl, dog.group.position, 1.15);
}

const tmp = new THREE.Vector3();
function placeBubble(el, at, above) {
  tmp.copy(at);
  tmp.y += above;
  tmp.project(camera);
  const x = (tmp.x * 0.5 + 0.5) * innerWidth;
  const y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  const half = el.offsetWidth / 2 + 8;
  el.style.left = `${THREE.MathUtils.clamp(x, half, innerWidth - half)}px`;
  el.style.top = `${THREE.MathUtils.clamp(y, el.offsetHeight + 60, innerHeight - 10)}px`;
}

// ---------------------------------------------------------------- camera
// Behind and a little above the conure, following it part of the way so
// the whole flying area stays in view on any screen shape.
let camDist = 7;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 62 : 52;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  camDist = THREE.MathUtils.clamp(2.3 / (Math.tan(halfFov) * Math.min(1.3, camera.aspect)), 5, 10);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const look = new THREE.Vector3();
function placeCamera() {
  const shake = state.shake > 0 ? state.shake * 0.35 : 0;
  camera.position.set(
    state.x * 0.55 + (Math.random() - 0.5) * shake,
    1.4 + state.y * 0.7 + (Math.random() - 0.5) * shake,
    camDist
  );
  look.set(state.x * 0.7, state.y * 0.8 + 0.1, -14);
  camera.lookAt(look);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  clock = t;
  if (!state.paused) update(dt, t);
  placeCamera();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

fillCourse();
updateHud();

// Hooks for automated screenshots.
window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));
window.__game = { state, start, items: () => items, say, bark, renderer };
