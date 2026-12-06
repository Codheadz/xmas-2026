// Sledge Run: the dog sledges down an endless hill while the conure flies
// alongside calling out hazards. The world scrolls towards the camera
// (+z); the sledge stays at z = 0 and only moves sideways or jumps.
import * as THREE from 'three';
import { createDog, createConure, createSledge } from './mascots3d.js';
import { tree, forest, snowman, rock, present, ramp, snowTexture } from './props.js';
import { initAudio, startMusic, stopMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

// ---------------------------------------------------------------- tuning
const LANES = [-1.8, -0.6, 0.6, 1.8];
const HALF_WIDTH = 2.35;      // how far the sledge can steer
const SPAWN_Z = -78;
const RAMP_LEN = 2.2;
const GRAVITY = 20;
const MAX_HEARTS = 3;
const PRESENT_POINTS = 20;
const BEST_KEY = 'xmas2026-07-best';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY_LOW = 0xe4effa;
{
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6fa3d8'); grad.addColorStop(0.75, '#e4effa');
  g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}
scene.fog = new THREE.Fog(SKY_LOW, 32, 80);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x9aa8b8, 1.5));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
scene.add(sun, sun.target);

// Snow ground with scrolling tracks.
const groundTex = snowTexture();
groundTex.repeat.set(6, 24);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 120), new THREE.MeshToonMaterial({ map: groundTex, color: 0xffffff }));
ground.rotation.x = -Math.PI / 2;
ground.position.z = -45;
ground.receiveShadow = true;
scene.add(ground);

// Distant mountains (not fogged, so they stay as a backdrop).
{
  const peakMat = new THREE.MeshBasicMaterial({ color: 0xb4cbe3, fog: false });
  const capMat = new THREE.MeshBasicMaterial({ color: 0xf4f8fd, fog: false });
  const peak = new THREE.ConeGeometry(1, 1, 6);
  for (let i = 0; i < 9; i++) {
    const x = -70 + i * 17 + Math.random() * 6;
    const h = 7 + Math.random() * 9;
    const m = new THREE.Mesh(peak, peakMat);
    m.scale.set(13 + Math.random() * 6, h, 10);
    m.position.set(x, h / 2 - 1, -120);
    const cap = new THREE.Mesh(peak, capMat);
    cap.scale.set(m.scale.x * 0.35, h * 0.35, 10.1);
    cap.position.set(x, h - 1 - h * 0.175, -119.8);
    scene.add(m, cap);
  }
}

// Scenery trees lining the run (instanced).
const SIDE_TREES = 70;
const woods = forest(SIDE_TREES);
scene.add(woods.group);
const sideTrees = [];
for (let i = 0; i < SIDE_TREES; i++) {
  const side = i % 2 ? 1 : -1;
  sideTrees.push({ x: side * (3.4 + Math.random() * 9), z: SPAWN_Z + Math.random() * 90, s: 0.9 + Math.random() * 0.9, r: Math.random() * 6 });
}

// Falling snow around the camera.
const FLAKES = 350;
const flakeGeo = new THREE.BufferGeometry();
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) {
  flakePos[i * 3] = (Math.random() - 0.5) * 24;
  flakePos[i * 3 + 1] = Math.random() * 12;
  flakePos[i * 3 + 2] = -30 + Math.random() * 40;
}
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
scene.add(new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09 })));

// Snow spray from the runners.
const SPRAY = 140;
const sprayGeo = new THREE.BufferGeometry();
const sprayPos = new Float32Array(SPRAY * 3).fill(-999);
const sprayVel = new Float32Array(SPRAY * 3);
const sprayLife = new Float32Array(SPRAY);
let sprayNext = 0;
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
scene.add(new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 })));

function emitSpray(x, y, z, vx, vy, vz) {
  const i = sprayNext++ % SPRAY;
  sprayPos.set([x, y, z], i * 3);
  sprayVel.set([vx, vy, vz], i * 3);
  sprayLife[i] = 0.5 + Math.random() * 0.3;
}

// ---------------------------------------------------------------- cast
const dog = createDog();
const bird = createConure();
const rider = new THREE.Group();      // moves sideways and up
const lean = new THREE.Group();       // spins and leans; faces downhill
lean.rotation.y = Math.PI;
const sledge = createSledge();
dog.group.position.set(0, 0.29, -0.12);
lean.add(sledge, dog.group);
rider.add(lean);
scene.add(rider);

bird.group.rotation.y = Math.PI;
bird.set('fly', true);
scene.add(bird.group);

// ---------------------------------------------------------------- course items
const builders = { tree: () => tree(1 + Math.random() * 0.25), snowman, rock, present, ramp };

const pools = { tree: [], snowman: [], rock: [], present: [], ramp: [] };
let items = [];

function spawn(kind, x, z, extra = {}) {
  const obj = pools[kind].pop() || builders[kind]();
  obj.visible = true;
  obj.position.set(x, 0, z);
  obj.rotation.set(0, kind === 'snowman' ? Math.PI + (Math.random() - 0.5) * 0.6 : Math.random() * 6, 0);
  if (kind === 'ramp') obj.rotation.y = 0;
  obj.scale.setScalar(obj.userData.baseScale ?? (obj.userData.baseScale = obj.scale.x));
  scene.add(obj);
  const item = { kind, obj, x, z, y: 0, r: { tree: 0.42, snowman: 0.42, rock: 0.48, present: 0.62, ramp: 0.65 }[kind], done: false, ...extra };
  if (kind === 'present') {
    item.y = extra.y ?? 0;
    obj.userData.box.position.y = 0.55 + item.y;
    obj.children.forEach((c) => { if (c !== obj.userData.box) c.visible = item.y === 0; });
  }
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
  speed: 0,
  dist: 0,
  presents: 0,
  hearts: MAX_HEARTS,
  x: 0, target: 0, vx: 0,
  y: 0, vy: 0, airborne: false,
  invuln: 0, crashSpin: 0, slow: 1,
  untilRow: 0, freeLane: 1, rowCount: 0, nextRamp: 6,
  shake: 0,
  calloutCooldown: 0,
  streak: 0
};

let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* storage blocked */ }
showBest();

function difficulty() {
  return Math.min(1, state.dist / 1600);
}

function reset() {
  items.forEach(recycle);
  items = [];
  Object.assign(state, {
    speed: 4, dist: 0, presents: 0, hearts: MAX_HEARTS, x: 0, target: 0, vx: 0, y: 0, vy: 0,
    airborne: false, invuln: 0, crashSpin: 0, slow: 1, untilRow: 4, freeLane: 1, rowCount: 0,
    nextRamp: 5, shake: 0, calloutCooldown: 1.5, streak: 0
  });
  // A gentle opening: a few presents to steer into.
  for (let i = 0; i < 4; i++) spawn('present', LANES[1 + (i % 2)], -14 - i * 7);
  updateHud();
}

function spawnRow(z) {
  const d = difficulty();
  state.rowCount++;

  // Pick the free lane near the last one so a gap is always reachable.
  const move = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1;
  state.freeLane = THREE.MathUtils.clamp(state.freeLane + move * (1 + (Math.random() < d * 0.5 ? 1 : 0)), 0, 3);

  let blocked = 1;
  if (Math.random() < 0.35 + d * 0.5) blocked++;
  if (d > 0.4 && Math.random() < d * 0.7) blocked++;
  const lanes = [0, 1, 2, 3].filter((l) => l !== state.freeLane).sort(() => Math.random() - 0.5).slice(0, blocked);

  const isRampRow = state.rowCount >= state.nextRamp;
  for (const l of lanes) {
    const kinds = d < 0.15 ? ['tree', 'tree', 'snowman'] : ['tree', 'tree', 'snowman', 'rock'];
    spawn(kinds[Math.floor(Math.random() * kinds.length)], LANES[l] + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 1.5);
  }

  const fx = LANES[state.freeLane];
  if (isRampRow) {
    state.nextRamp = state.rowCount + 6 + Math.floor(Math.random() * 5);
    spawn('ramp', fx, z);
    for (let k = 0; k < 3; k++) spawn('present', fx, z - 4 - k * 2.6, { y: [1.3, 1.9, 1.5][k] });
    return 9; // extra room to land
  }
  if (Math.random() < 0.65) {
    const trail = Math.random() < 0.35 ? 3 : 1;
    for (let k = 0; k < trail; k++) spawn('present', fx, z - k * 2);
  }
  // Now and then a lone present in another lane, tempting a riskier line.
  if (Math.random() < 0.25 && lanes.length < 3) {
    const open = [0, 1, 2, 3].filter((l) => l !== state.freeLane && !lanes.includes(l));
    if (open.length) spawn('present', LANES[open[0]], z - 5);
  }
  return 0;
}

// ---------------------------------------------------------------- HUD and bubble
function updateHud() {
  $('hearts').innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<span class="${i < state.hearts ? '' : 'lost'}">❤️</span>`).join('');
  $('presents').textContent = state.presents;
  $('metres').textContent = Math.floor(state.dist);
}

function popStat() {
  const el = $('presents-stat');
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

const bubble = $('bubble');
let bubbleTime = 0;
function say(text, warn = false, secs = 1.3) {
  bubble.textContent = text;
  bubble.classList.toggle('warn', warn);
  bubble.classList.add('show');
  bubbleTime = secs;
  sfx.squawk();
}

function score() {
  return Math.floor(state.dist) + state.presents * PRESENT_POINTS;
}

function showBest() {
  $('best-title').textContent = best ? `Best score: ${best}` : '';
}

// ---------------------------------------------------------------- input
let drag = null;
const keys = { left: false, right: false };

stage.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play' || e.target.closest('button')) return;
  drag = { id: e.pointerId, x: e.clientX, target: state.target };
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const sweep = Math.min(innerWidth, 700) * 0.55;
  state.target = THREE.MathUtils.clamp(drag.target + ((e.clientX - drag.x) / sweep) * HALF_WIDTH * 2, -HALF_WIDTH, HALF_WIDTH);
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
  if ((e.key === ' ' || e.key === 'Enter') && state.mode !== 'play') {
    e.preventDefault();
    start();
  }
});
addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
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
  say("Let's go!");
}

function gameOver() {
  state.mode = 'over';
  stopMusic();
  sfx.gameOver();
  const s = score();
  const isBest = s > best;
  if (isBest) {
    best = s;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* storage blocked */ }
  }
  setTimeout(() => {
    $('o-presents').textContent = state.presents;
    $('o-metres').textContent = Math.floor(state.dist);
    $('o-score').textContent = s;
    $('o-best').textContent = isBest ? 'New best score! 🎉' : `Best score: ${best}`;
    $('over-title').textContent = state.presents >= 20 ? 'What a haul!' : 'Wipe out!';
    $('over').hidden = false;
    $('hud').hidden = true;
    showBest();
  }, 1100);
}

// ---------------------------------------------------------------- update
function crash(item) {
  item.done = true;
  item.fly = { vx: (item.x - state.x >= 0 ? 1 : -1) * 4, vy: 6, spin: 8 };
  state.hearts--;
  state.invuln = 1.8;
  state.crashSpin = 0.7;
  state.slow = 0.35;
  state.shake = 0.45;
  state.streak = 0;
  sfx.crash();
  updateHud();
  if (state.hearts <= 0) {
    say('Oh no!', true, 2);
    gameOver();
  } else {
    say(['Ouch!', 'Watch out!', 'Careful!'][state.hearts % 3], true);
  }
}

function collect(item) {
  item.done = true;
  item.pop = 0;
  state.presents++;
  state.streak++;
  sfx.present();
  popStat();
  updateHud();
  if (state.streak > 0 && state.streak % 8 === 0) say(['Brilliant!', 'Good dog!', 'Present party!'][(state.streak / 8) % 3 | 0]);
}

function rampHeightAt(item) {
  // The ramp's low edge is RAMP_LEN ahead of its lip; the sledge is at z = 0.
  const local = -item.z;
  if (local < 0 || local > RAMP_LEN) return -1;
  const u = 1 - local / RAMP_LEN;
  return 0.6 * u * u;
}

function hazardAhead() {
  const near = state.speed * 0.6;
  const far = state.speed * 1.3;
  let hit = null;
  for (const it of items) {
    if (it.done || it.kind === 'present' || it.kind === 'ramp') continue;
    if (it.z < -far || it.z > -near) continue;
    if (Math.abs(it.x - state.x) < it.r + 0.5) { hit = it; break; }
  }
  if (!hit) return null;
  // Suggest the nearest lane with nothing in it around that distance.
  const free = LANES.filter((lx) => !items.some((it) => !it.done && it.kind !== 'present' && it.kind !== 'ramp'
    && Math.abs(it.z - hit.z) < 2.5 && Math.abs(it.x - lx) < it.r + 0.45));
  if (!free.length) return 'Look out!';
  free.sort((a, b) => Math.abs(a - state.x) - Math.abs(b - state.x));
  return free[0] < state.x ? '⬅ Go left!' : 'Go right! ➡';
}

function update(dt, t) {
  const playing = state.mode === 'play';

  // Speed: builds with distance; drops after a crash; stops on game over.
  if (playing) {
    const d = difficulty();
    const cruise = 10 + 8 * d;
    state.slow = Math.min(1, state.slow + dt * 0.45);
    state.speed += (cruise * state.slow - state.speed) * Math.min(1, dt * 1.5);
  } else if (state.mode === 'title') {
    state.speed = 3;
  } else {
    state.speed = Math.max(0, state.speed - dt * 12);
  }
  const step = state.speed * dt;
  state.dist += step;

  // Steering.
  if (playing) {
    if (keys.left) state.target = Math.max(-HALF_WIDTH, state.target - dt * 6);
    if (keys.right) state.target = Math.min(HALF_WIDTH, state.target + dt * 6);
  }
  const prevX = state.x;
  state.x += (state.target - state.x) * Math.min(1, dt * 12);
  state.vx = (state.x - prevX) / Math.max(dt, 1e-3);

  // Spawning rows.
  if (playing) {
    state.untilRow -= step;
    if (state.untilRow <= 0) {
      const extra = spawnRow(SPAWN_Z);
      state.untilRow += 15 - 6 * difficulty() + extra;
    }
  }

  // Items.
  let rampY = -1;
  for (const it of items) {
    const prevZ = it.z;
    it.z += step;
    it.obj.position.z = it.z;

    if (it.fly) {
      it.fly.vy -= GRAVITY * dt;
      it.obj.position.x += it.fly.vx * dt;
      it.obj.position.y = Math.max(-2, it.obj.position.y + it.fly.vy * dt);
      it.obj.rotation.z += it.fly.spin * dt;
      continue;
    }
    if (it.kind === 'present') {
      const box = it.obj.userData.box;
      if (it.pop !== undefined) {
        it.pop += dt;
        box.position.y += dt * 4;
        box.scale.setScalar(Math.max(0.01, 1 + it.pop * 3 - it.pop * it.pop * 14));
        continue;
      }
      box.rotation.y += dt * 2;
      box.position.y = 0.55 + it.y + Math.sin(t * 3 + it.z) * 0.08;
    }
    if (it.done || !playing) continue;

    if (it.kind === 'ramp') {
      if (Math.abs(it.x - state.x) < it.r) {
        const h = rampHeightAt(it);
        if (h >= 0) rampY = Math.max(rampY, h);
        // Leaving the lip launches the sledge.
        if (prevZ < 0 && it.z >= 0 && !state.airborne) {
          state.airborne = true;
          state.vy = 7 + state.speed * 0.12;
          state.y = 0.6;
          sfx.jump();
          say(['Wheee!', 'Big air!', 'Fly, doggy!'][Math.floor(Math.random() * 3)]);
          it.done = true;
        }
      }
      continue;
    }

    // Did this item pass through the sledge's z this frame?
    const crossing = prevZ < 0.55 && it.z > -0.55;
    if (!crossing) continue;
    const dx = Math.abs(it.x - state.x);
    if (it.kind === 'present') {
      const sledgeTop = state.y + 0.6;
      if (dx < it.r && Math.abs(it.y + 0.55 - sledgeTop) < 1.0) collect(it);
    } else if (dx < it.r + 0.3 && state.y < 0.6 && state.invuln <= 0) {
      crash(it);
    }
  }
  items = items.filter((it) => {
    const gone = it.z > 9 || (it.pop !== undefined && it.pop > 0.35);
    if (gone) recycle(it);
    return !gone;
  });

  // Vertical: ramps and jumps.
  if (state.airborne) {
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.airborne = false;
      state.shake = 0.15;
      sfx.land();
      for (let k = 0; k < 14; k++) emitSpray(state.x + (Math.random() - 0.5), 0.1, 0.3, (Math.random() - 0.5) * 4, 2 + Math.random() * 2, Math.random() * 2);
    }
  } else {
    state.y = rampY > 0 ? rampY : 0;
  }

  // Timers.
  state.invuln = Math.max(0, state.invuln - dt);
  state.crashSpin = Math.max(0, state.crashSpin - dt);
  state.shake = Math.max(0, state.shake - dt);

  // Conure's hazard callouts.
  if (playing) {
    state.calloutCooldown -= dt;
    if (state.calloutCooldown <= 0 && !state.airborne) {
      const tip = hazardAhead();
      if (tip) {
        say(tip, true, 1.1);
        state.calloutCooldown = 2.2 + difficulty() * 1.5;
      }
    }
  }

  // Rider pose.
  rider.position.set(state.x, state.y, 0);
  lean.rotation.z = THREE.MathUtils.clamp(state.vx * 0.05, -0.35, 0.35);
  lean.rotation.x = state.airborne ? Math.max(-0.35, -state.vy * 0.05) : 0;
  lean.rotation.y = Math.PI + (state.crashSpin > 0 ? (1 - state.crashSpin / 0.7) * Math.PI * 2 : -state.vx * 0.03);
  rider.visible = state.invuln <= 0 || state.mode !== 'play' || Math.floor(t * 12) % 2 === 0;
  dog.set('pant', state.speed > 6);
  dog.update(t);

  // Conure flies alongside, on the side with more room.
  const side = state.x > 0.4 ? -1 : state.x < -0.4 ? 1 : (bird.group.position.x - state.x >= 0 ? 1 : -1);
  const bx = state.x + side * 1.25;
  bird.group.position.x += (bx - bird.group.position.x) * Math.min(1, dt * 3);
  bird.group.position.y += (1.55 + state.y * 0.6 - bird.group.position.y) * Math.min(1, dt * 4);
  bird.group.position.z = 0.2 + Math.sin(t * 1.3) * 0.15;
  bird.group.rotation.z = (bx - bird.group.position.x) * -0.2;
  bird.update(t);

  // Spray from the runners while on the snow.
  if (!state.airborne && state.speed > 2) {
    const n = 1 + Math.min(4, Math.abs(state.vx) * 0.6) | 0;
    for (let k = 0; k < n; k++) {
      const s = Math.random() < 0.5 ? -1 : 1;
      emitSpray(state.x + s * 0.3, 0.06, 0.8, s * Math.random() * 1.2 - state.vx * 0.15, 0.6 + Math.random() * 1.6, state.speed * 0.15);
    }
  }
  for (let i = 0; i < SPRAY; i++) {
    if (sprayLife[i] <= 0) continue;
    sprayLife[i] -= dt;
    sprayVel[i * 3 + 1] -= 9 * dt;
    sprayPos[i * 3] += sprayVel[i * 3] * dt;
    sprayPos[i * 3 + 1] = Math.max(0.02, sprayPos[i * 3 + 1] + sprayVel[i * 3 + 1] * dt);
    sprayPos[i * 3 + 2] += (sprayVel[i * 3 + 2] + state.speed) * dt;
    if (sprayLife[i] <= 0) sprayPos[i * 3 + 1] = -999;
  }
  sprayGeo.attributes.position.needsUpdate = true;

  // Scenery.
  groundTex.offset.y += step / 5;
  sideTrees.forEach((tr, i) => {
    tr.z += step;
    if (tr.z > 10) tr.z -= 90;
    woods.set(i, tr.x, tr.z, tr.s, tr.r);
  });
  woods.commit();
  for (let i = 0; i < FLAKES; i++) {
    let y = flakePos[i * 3 + 1] - dt * 1.4;
    let z = flakePos[i * 3 + 2] + step * 0.6;
    if (y < 0) y += 12;
    if (z > 10) z -= 40;
    flakePos[i * 3 + 1] = y;
    flakePos[i * 3 + 2] = z;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  // HUD (metres every frame is cheap enough).
  if (playing) $('metres').textContent = Math.floor(state.dist);

  // Speech bubble follows the conure.
  if (bubbleTime > 0) {
    bubbleTime -= dt;
    if (bubbleTime <= 0) bubble.classList.remove('show');
  }
  placeBubble();
}

const tmp = new THREE.Vector3();
function placeBubble() {
  tmp.copy(bird.group.position);
  tmp.y += 0.95;
  tmp.project(camera);
  const x = (tmp.x * 0.5 + 0.5) * innerWidth;
  const y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  const half = bubble.offsetWidth / 2 + 8;
  bubble.style.left = `${THREE.MathUtils.clamp(x, half, innerWidth - half)}px`;
  bubble.style.top = `${Math.max(bubble.offsetHeight + 60, y)}px`;
}

// ---------------------------------------------------------------- camera
// The camera sits behind and above the sledge so that the sledge is low on
// the screen, the horizon is about a quarter of the way down, and the whole
// run is in view at the sledge's distance, whatever the screen shape.
const DOG_DOWN = THREE.MathUtils.degToRad(23);   // angle from camera down to the sledge
const VIEW_DOWN = THREE.MathUtils.degToRad(12);  // angle of the camera's centre line
let camDist = 8;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 56 : 48;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  camDist = THREE.MathUtils.clamp(2.75 / (Math.tan(halfFov) * Math.min(1.4, camera.aspect)), 6, 12);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const look = new THREE.Vector3();
function placeCamera() {
  const shake = state.shake > 0 ? state.shake * 0.4 : 0;
  const cx = state.x * 0.45;
  camera.position.set(
    cx + (Math.random() - 0.5) * shake,
    0.6 + camDist * Math.sin(DOG_DOWN) + state.y * 0.3 + (Math.random() - 0.5) * shake,
    camDist * Math.cos(DOG_DOWN)
  );
  look.set(cx + (state.x - cx) * 0.3, camera.position.y - Math.sin(VIEW_DOWN) * 10, camera.position.z - Math.cos(VIEW_DOWN) * 10);
  camera.lookAt(look);
  sun.position.set(state.x + 3, 8, 4);
  sun.target.position.set(state.x, 0, 0);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!state.paused) update(dt, t);
  placeCamera();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

// Title screen: the dog waits on the sledge with a little idle motion.
updateHud();

// Hooks for automated screenshots.
window.__game = { state, start, items: () => items, say, spawn, renderer };
