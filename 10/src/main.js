// Advent Pairs: a match-the-pairs memory game on a 3D advent calendar. The
// player taps doors; the conure flies over and pulls each one open by its
// knob. Matching pictures stay open, others swing shut. Four calendars that
// grow from 12 doors to the full 24. The dog sits by the fire and cheers.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { createBoard, createDoor, createRoom, cellCentre, flicker, PICTURES, DOOR, GAP, DEPTH } from './props.js';
import { initAudio, startMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

// ---------------------------------------------------------------- tuning
const ROUNDS = [[3, 4], [4, 4], [4, 5], [4, 6]];   // columns × rows
const MISMATCH_SHUT = 1.0;     // seconds before a wrong pair shuts
const PEEK_TIME = 1.5;
const OPEN_ANGLE = -1.95;
const BEST_KEY = 'xmas2026-10-best';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5a1a22);
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6b4a3a, 1.9));
const keyLight = new THREE.DirectionalLight(0xfff0d8, 1.6);
keyLight.position.set(3, 6, 8);
scene.add(keyLight);
const fireLight = new THREE.PointLight(0xff8a3a, 6, 8);
fireLight.position.set(0, -1.6, 1);
scene.add(fireLight);

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const camGoal = new THREE.Vector3(0, 3, 22);

const room = createRoom();
scene.add(room);
const FLOOR = room.userData.floor;

const dog = createDog();
dog.group.position.set(-1.75, FLOOR, 1.6);
dog.group.rotation.y = 0.35;
scene.add(dog.group);

const conure = createConure();
conure.group.scale.setScalar(0.85);
scene.add(conure.group);

// ---------------------------------------------------------------- sparkles
const SPARKS = 200;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3).fill(-999);
const sparkVel = new Float32Array(SPARKS * 3);
const sparkLife = new Float32Array(SPARKS);
let sparkNext = 0;
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({ color: 0xffe27a, size: 0.12 });
const sparks = new THREE.Points(sparkGeo, sparkMat);
sparks.frustumCulled = false;
scene.add(sparks);

function burst(p, n, speed = 2.4) {
  for (let k = 0; k < n; k++) {
    const i = sparkNext++ % SPARKS;
    sparkPos.set([p.x, p.y, p.z + 0.2], i * 3);
    const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
    const r = Math.sqrt(1 - u * u) * speed * (0.4 + Math.random() * 0.6);
    sparkVel.set([Math.cos(a) * r, Math.sin(a) * r + 1, u * speed * 0.5 + 0.8], i * 3);
    sparkLife[i] = 0.7 + Math.random() * 0.5;
  }
}

function updateSparks(dt) {
  for (let i = 0; i < SPARKS; i++) {
    if (sparkLife[i] <= 0) continue;
    sparkLife[i] -= dt;
    if (sparkLife[i] <= 0) { sparkPos[i * 3 + 1] = -999; continue; }
    sparkVel[i * 3 + 1] -= 4 * dt;
    for (let k = 0; k < 3; k++) sparkPos[i * 3 + k] += sparkVel[i * 3 + k] * dt;
  }
  sparkGeo.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- timers
let now = 0;
let timers = [];
function later(secs, fn) {
  const job = { at: now + secs, fn };
  timers.push(job);
  return job;
}
function cancel(job) { timers = timers.filter((j) => j !== job); }
function runTimers() {
  const due = timers.filter((j) => j.at <= now);
  if (!due.length) return;
  timers = timers.filter((j) => j.at > now);
  due.forEach((j) => j.fn());
}

// ---------------------------------------------------------------- state
let board = null;
let cells = [];
let cols = 3, rows = 4;
let boardY = 0;
let perch = new THREE.Vector3();
let roundIx = 0;
let score = 0, tries = 0, streak = 0, bestStreak = 0;
let peekUsed = false;
let up = [];                 // opened doors that aren't matched yet
let pendingShut = null;
let playing = false;
let locked = false;
let left = 0;                // pairs still to find
let celebrateAt = -1;

let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function disposeBoard(b) {
  scene.remove(b);
  b.traverse((o) => {
    if (o.material && !Array.isArray(o.material) && o.material.map) {
      o.material.map.dispose();
      o.material.dispose();
    }
  });
}

const goldBackMat = new THREE.MeshBasicMaterial({ color: 0xffcf4a });
const goldBackGeo = new THREE.PlaneGeometry(DOOR * 0.98, DOOR * 0.98);

function buildRound(i) {
  timers = [];
  pendingShut = null;
  if (board) disposeBoard(board);
  roundIx = i;
  [cols, rows] = ROUNDS[i];
  const n = cols * rows;
  const pairs = n / 2;
  const picks = shuffle([...PICTURES.keys()]).slice(0, pairs);
  const golden = picks[Math.floor(Math.random() * pairs)];
  const deck = shuffle([...picks, ...picks]);
  const nums = shuffle(Array.from({ length: n }, (_, k) => k + 1));

  board = createBoard(cols, rows);
  const { h: BH, roofW, roofH } = board.userData;
  boardY = room.userData.mantelTop + BH / 2 + 0.27;
  board.position.set(0, boardY, 0);
  scene.add(board);

  cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c;
      const p = cellCentre(c, r, cols, rows);
      const picIdx = deck[k];
      const pic = PICTURES[picIdx].make();
      pic.position.set(p.x, p.y, -DEPTH + 0.3);
      pic.scale.setScalar(1.05);
      pic.visible = false;
      board.add(pic);
      let back = null;
      if (picIdx === golden) {
        back = new THREE.Mesh(goldBackGeo, goldBackMat);
        back.position.set(p.x, p.y, -DEPTH + 0.012);
        back.visible = false;
        board.add(back);
      }
      const door = createDoor(nums[k], (k * 3 + r) % 5);
      door.position.set(p.x - DOOR / 2, p.y, 0);
      board.add(door);
      cells.push({
        k, picIdx, golden: picIdx === golden, pic, back, door,
        centre: new THREE.Vector3(p.x, p.y + boardY, 0),
        state: 'shut', angle: 0, target: 0, hop: -1
      });
    }
  }

  // The conure perches on the roof, to the right of the star.
  const px = Math.min(1.1, roofW * 0.2);
  perch.set(px, boardY + BH / 2 + 0.08 + roofH * (1 - px / (roofW / 2)) - 0.05, 0.5);
  if (!bird.follow) conure.group.position.copy(perch);

  left = pairs;
  tries = 0;
  streak = 0;
  bestStreak = 0;
  peekUsed = false;
  up = [];
  locked = false;
  celebrateAt = -1;
  $('peek').disabled = false;
  frame();
  hud();
}

// ---------------------------------------------------------------- camera
function frame() {
  if (!board) return;
  const H = innerHeight;
  const topPx = 64, botPx = 12;
  const { roofW, roofTop } = board.userData;
  const top = boardY + roofTop + 0.25;
  const bottom = FLOOR - 0.35;
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const usable = (H - topPx - botPx) / H;
  const visH = Math.max((top - bottom) / usable, (roofW + 0.4) / camera.aspect);
  const dist = visH / 2 / Math.tan(vfov / 2);
  const offsetPx = topPx + (H - topPx - botPx) / 2 - H / 2;
  const cy = (top + bottom) / 2 + (offsetPx / H) * visH;
  camGoal.set(0, cy, dist);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  frame();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- conure
const bird = { follow: null, homeAt: 0 };
const tmp = new THREE.Vector3();
const PULL_OFFSET = new THREE.Vector3(0.2, -0.5, 0.12);

function knobWorld(cell) {
  return cell.door.localToWorld(tmp.set(DOOR - 0.13, -0.05, 0.1)).clone();
}

function sendBird(cell, stay = 0.75) {
  bird.follow = cell;
  bird.homeAt = now + stay;
}

function updateBird(dt) {
  const g = conure.group;
  let goal, face;
  if (bird.follow && now < bird.homeAt) {
    goal = knobWorld(bird.follow).add(PULL_OFFSET);
    face = -1.2;
  } else {
    bird.follow = null;
    goal = perch;
    face = 0.35;
  }
  const dx = goal.x - g.position.x;
  const dist = g.position.distanceTo(goal);
  g.position.lerp(goal, 1 - Math.exp(-dt * 10));
  const flying = dist > 0.12;
  conure.set('fly', flying);
  const want = flying ? (Math.abs(dx) > 0.1 ? Math.sign(dx) * 0.9 : g.rotation.y) : face;
  g.rotation.y += (want - g.rotation.y) * (1 - Math.exp(-dt * 10));
}

// ---------------------------------------------------------------- speech
const bubble = $('bubble'), bark = $('bark');
let bubbleUntil = 0, barkUntil = 0;
function say(text, kind = '') {
  bubble.textContent = text;
  bubble.className = `bubble show ${kind}`;
  bubbleUntil = now + 1.5;
}
function woof(text = 'Woof!') {
  bark.textContent = text;
  bark.classList.add('show');
  barkUntil = now + 1.1;
  sfx.woof();
}
function place(el, v) {
  const p = v.project(camera);
  el.style.left = `${Math.max(60, Math.min(innerWidth - 60, ((p.x + 1) / 2) * innerWidth))}px`;
  el.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
}

function floatText(text, at, gold) {
  const el = document.createElement('div');
  el.className = `float${gold ? ' gold' : ''}`;
  el.textContent = text;
  place(el, at.clone());
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

const MATCH_LINES = ['A pair!', 'Squawk-tastic!', 'Got it!', 'Pretty bird, clever you!', 'Snap!'];
const MISS_LINES = ['Not a pair!', 'Hmm, no…', 'Try again!', 'Squawk! Wrong one'];
const STAR_SVG = '<svg viewBox="0 0 24 24" width="46" height="46"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor" stroke="#b07a1a" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- hud
function hud() {
  $('round').textContent = `${roundIx + 1}/${ROUNDS.length}`;
  $('tries').textContent = tries;
  $('score').textContent = score;
}
function pop(id) {
  const el = $(id).parentElement;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

// ---------------------------------------------------------------- play
function tap(e) {
  if (!playing || locked) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit)) return;
  const step = DOOR + GAP;
  const fc = hit.x / step + (cols - 1) / 2;
  const fr = (rows - 1) / 2 - (hit.y - boardY) / step;
  const c = Math.round(fc), r = Math.round(fr);
  if (c < 0 || c >= cols || r < 0 || r >= rows) return;
  open(cells[r * cols + c]);
}
renderer.domElement.addEventListener('pointerdown', tap);

function open(cell) {
  if (!cell || cell.state !== 'shut') return;
  if (up.length === 2) shutPair();
  cell.state = 'open';
  cell.target = 1;
  up.push(cell);
  sfx.open();
  sendBird(cell);
  if (up.length < 2) return;

  tries++;
  hud();
  pop('tries');
  const [a, b] = up;
  if (a.picIdx === b.picIdx) {
    up = [];
    a.state = b.state = 'matched';
    later(0.3, () => matched(a, b));
  } else {
    streak = 0;
    pendingShut = later(MISMATCH_SHUT, shutPair);
    later(0.35, () => { say(pick(MISS_LINES), 'warn'); sfx.squawk(); conure.play('hop', now); });
  }
}

function shutPair() {
  if (pendingShut) cancel(pendingShut);
  pendingShut = null;
  if (!up.length) return;
  for (const c of up) { c.state = 'shut'; c.target = 0; }
  up = [];
  sfx.shut();
}

function matched(a, b) {
  streak++;
  bestStreak = Math.max(bestStreak, streak);
  let pts = 100 + 50 * (streak - 1);
  if (a.golden) pts += 250;
  score += pts;
  hud();
  pop('score');
  a.hop = b.hop = now;
  for (const c of [a, b]) burst(c.centre, a.golden ? 40 : 18, a.golden ? 3.2 : 2.2);
  floatText(`+${pts}`, b.centre.clone().add(new THREE.Vector3(0, 0.3, 0.3)), a.golden);
  sfx.match(streak);
  if (a.golden) {
    sfx.golden();
    say('Golden pair! ✨', 'gold');
  } else if (streak >= 3) {
    say(`${streak} in a row!`);
  } else {
    say(pick(MATCH_LINES));
  }
  conure.play('bob', now);
  dog.play('wag', now);
  if (streak >= 2 || a.golden || Math.random() < 0.4) { dog.play('hop', now); woof(streak >= 3 ? 'Woof woof!' : 'Woof!'); }

  left--;
  if (left === 0) {
    playing = false;
    later(0.9, roundDone);
  }
}

function starsFor(pairs, t) {
  if (t <= Math.ceil(pairs * 1.75)) return 3;
  if (t <= Math.ceil(pairs * 2.5)) return 2;
  return 1;
}

function roundDone() {
  const pairs = (cols * rows) / 2;
  const stars = starsFor(pairs, tries);
  const bonus = [0, 50, 150, 300][stars];
  score += bonus;
  hud();
  celebrateAt = now;
  sfx.roundDone();
  dog.play('hop', now);
  dog.play('pant', now);
  woof('Woof woof!');
  say(stars === 3 ? 'Perfect memory!' : 'All the pairs!');
  for (const c of cells) burst(c.centre, 4, 2);
  $('peek').hidden = true;

  const last = roundIx === ROUNDS.length - 1;
  if (last && score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  later(1.4, () => {
    $('done-title').textContent = last ? 'Advent calendar complete!' : `Calendar ${roundIx + 1} done!`;
    const starsEl = $('stars');
    starsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.innerHTML = STAR_SVG;
      if (i < stars) {
        s.className = 'lit';
        s.style.animationDelay = `${0.15 + i * 0.25}s`;
        setTimeout(() => sfx.star(i), 150 + i * 250);
      }
      starsEl.appendChild(s);
    }
    $('d-tries').textContent = tries;
    $('d-streak').textContent = bestStreak;
    $('d-score').textContent = score;
    $('d-note').textContent = `${pairs} pairs in ${tries} tries. ${stars === 3 ? 'Three stars' : `Find them in ${Math.ceil(pairs * (stars === 2 ? 1.75 : 2.5))} tries or fewer for another star`}. Star bonus +${bonus}.`;
    $('d-best').textContent = last ? (score >= best ? `New best score: ${best}!` : `Best score: ${best}`) : '';
    $('next').textContent = last ? 'Play again' : 'Next calendar';
    $('done').hidden = false;
  });
}

function peek() {
  if (!playing || locked || peekUsed) return;
  initAudio();
  peekUsed = true;
  $('peek').disabled = true;
  if (up.length === 2) shutPair();
  locked = true;
  const peeking = cells.filter((c) => c.state === 'shut');
  peeking.forEach((c) => { c.target = 1; });
  sfx.peek();
  say('Quick, look!');
  conure.play('flap', now);
  later(PEEK_TIME, () => {
    peeking.forEach((c) => { if (c.state === 'shut') c.target = 0; });
    sfx.shut();
    locked = false;
  });
}
$('peek').addEventListener('click', peek);

function startGame() {
  score = 0;
  buildRound(0);
  begin();
}

function begin() {
  playing = true;
  $('hud').hidden = false;
  $('peek').hidden = false;
  say(`${cols * rows} doors to open!`);
}

$('start').addEventListener('click', () => {
  initAudio();
  startMusic();
  $('title').hidden = true;
  startGame();
});

$('next').addEventListener('click', () => {
  initAudio();
  $('done').hidden = true;
  if (roundIx === ROUNDS.length - 1) startGame();
  else { buildRound(roundIx + 1); begin(); }
});

$('mute').addEventListener('click', () => {
  initAudio();
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'Sound on' : 'Sound off');
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAudio();
  else if (!$('title').hidden) return;
  else initAudio();
});

if (best) $('best-title').textContent = `Best score: ${best}`;

// ---------------------------------------------------------------- loop
buildRound(0);
resize();
camera.position.copy(camGoal);

const clock = new THREE.Timer();
renderer.setAnimationLoop(() => {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  now = clock.getElapsed();
  runTimers();

  camera.position.lerp(camGoal, 1 - Math.exp(-dt * 4));
  camera.lookAt(0, camera.position.y, 0);

  const doorEase = 1 - Math.exp(-dt * 16);
  for (const c of cells) {
    c.angle += (c.target - c.angle) * doorEase;
    c.door.rotation.y = OPEN_ANGLE * c.angle;
    const show = c.angle > 0.02;
    c.pic.visible = show;
    if (c.back) c.back.visible = show;
    let s = 1.05;
    if (c.hop >= 0) {
      const p = (now - c.hop) / 0.5;
      if (p >= 1) c.hop = -1;
      else s *= 1 + Math.sin(Math.PI * p) * 0.35;
    }
    c.pic.scale.setScalar(s);
    if (celebrateAt >= 0 && now - celebrateAt < 1.2) c.pic.rotation.y = (now - celebrateAt) * Math.PI * 1.67;
    else if (c.golden && c.state === 'matched') c.pic.rotation.y = Math.sin(now * 2) * 0.5;
    else c.pic.rotation.y = 0;
  }

  updateBird(dt);
  conure.update(now);
  dog.update(now);
  updateSparks(dt);
  flicker(room.userData.flames, now);
  fireLight.intensity = 5 + Math.sin(now * 13) * 0.8 + Math.sin(now * 7.3) * 0.6;

  if (now > bubbleUntil) bubble.classList.remove('show');
  if (now > barkUntil) bark.classList.remove('show');
  place(bubble, conure.group.position.clone().add(new THREE.Vector3(0, 0.85, 0)));
  place(bark, dog.group.position.clone().add(new THREE.Vector3(0.2, 1.55, 0)));

  renderer.render(scene, camera);
});

window.__game = {
  start: () => $('start').click(),
  get cells() { return cells; },
  open: (k) => open(cells[k]),
  solve() {
    // Opens every pair in order (for testing).
    const seen = new Map();
    cells.forEach((c) => { if (!seen.has(c.picIdx)) seen.set(c.picIdx, []); seen.get(c.picIdx).push(c); });
    let d = 0;
    for (const [a, b] of seen.values()) { setTimeout(() => { open(a); open(b); }, d); d += 250; }
  },
  peek,
  round(i) { buildRound(i); begin(); },
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, score, tries, roundIx })
};
