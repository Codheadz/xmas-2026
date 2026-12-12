// Frozen Pond: an ice-sliding puzzle. Swipe and the dog slides across the
// pond until it bumps into something. Collect every present in as few moves
// as possible; snow patches stop the dog, cracked ice breaks behind it. The
// conure sits on the signpost and gives hints.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import {
  createPond, createRock, createSnowman, createTree, createSnowPatch, createCrack, createHole,
  createPresent, createSparkles, createSpray, cellPos
} from './props.js';
import { parse, initialState, move, solve, won, DIRS } from './rules.js';
import { LEVELS } from './levels.js';
import { initAudio, startMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

const SAVE_KEY = 'xmas2026-12-stars';
const DOG_SCALE = 0.72;
const STAR_SVG = '<svg viewBox="0 0 24 24" width="46" height="46"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor" stroke="#b07a1a" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const DIR_WORDS = { up: 'up', down: 'down', left: 'left', right: 'right' };

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c4e6);
scene.fog = new THREE.Fog(0xa9c4e6, 24, 50);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

// ---------------------------------------------------------------- mascots
const dog = createDog();
dog.group.scale.setScalar(DOG_SCALE);
scene.add(dog.group);
const conure = createConure();
conure.group.scale.setScalar(1.3);
scene.add(conure.group);
const spray = createSpray(18);
scene.add(spray.group);

// Hint arrow: lies flat on the ice in front of the dog.
const arrow = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.42); s.lineTo(0.3, 0.08); s.lineTo(0.12, 0.08); s.lineTo(0.12, -0.32);
  s.lineTo(-0.12, -0.32); s.lineTo(-0.12, 0.08); s.lineTo(-0.3, 0.08); s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const g = new THREE.Group();
  const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8a5a00 }));
  back.scale.setScalar(1.2);
  back.position.set(0, -0.012, 0);
  const front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd447 }));
  for (const m of [back, front]) { m.rotation.x = -Math.PI / 2; g.add(m); }
  back.position.y = 0.03; front.position.y = 0.04;
  g.visible = false;
  scene.add(g);
  return g;
})();

// ---------------------------------------------------------------- particles
const DOT = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.beginPath(); x.arc(16, 16, 14, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
  return new THREE.CanvasTexture(c);
})();
function particles(n, color, size) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3).fill(-999);
  const vel = new Float32Array(n * 3);
  const life = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: DOT, alphaTest: 0.5 }));
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  return {
    burst(p, count, speed = 2.5, up = 1.5) {
      for (let k = 0; k < count; k++) {
        const i = next++ % n;
        pos.set([p.x, p.y, p.z], i * 3);
        const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
        const r = Math.sqrt(1 - u * u) * speed * (0.4 + Math.random() * 0.6);
        vel.set([Math.cos(a) * r, Math.abs(u) * speed + up, Math.sin(a) * r], i * 3);
        life[i] = 0.5 + Math.random() * 0.4;
      }
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
        vel[i * 3 + 1] -= 9 * dt;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}
const gold = particles(80, 0xffd447, 0.14);
const snowPuff = particles(60, 0xffffff, 0.12);
const splash = particles(40, 0x8fc6ee, 0.1);

// Gentle snowfall.
const FLAKES = 120;
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 20, Math.random() * 12, (Math.random() - 0.5) * 20], i * 3);
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, map: DOT, alphaTest: 0.5 }));
flakes.frustumCulled = false;
scene.add(flakes);

// ---------------------------------------------------------------- saves
let stars = [];
try { stars = JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch {}
const saveStars = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(stars)); } catch {} };
const unlocked = (i) => i === 0 || (stars[i - 1] || 0) > 0;

// ---------------------------------------------------------------- clock + timers
let now = 0;
let timers = [];
function later(secs, fn) { timers.push({ at: now + secs, fn }); }
function runTimers() {
  const due = timers.filter((j) => j.at <= now);
  if (!due.length) return;
  timers = timers.filter((j) => j.at > now);
  due.forEach((j) => j.fn());
}

// ---------------------------------------------------------------- level
let lvIx = 0;
let L = null;            // parsed level
let par = 0;
let state = null;
let history = [];
let moves = 0;
let hintUsed = false;
let playing = false;
let world = null;
let cracks = [];         // [{ crack, hole, c, r }]
let gifts = [];          // [{ g, c, r, taken }]
let anim = null;
let queued = null;
let perch = new THREE.Vector3();

const tmp = new THREE.Vector3();

function disposeWorld() {
  if (!world) return;
  scene.remove(world);
  world.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.material?.map && o.material.map.image?.width > 128) o.material.map.dispose();
  });
}

function buildLevel(i) {
  disposeWorld();
  lvIx = i;
  const def = LEVELS[i];
  L = parse(def.map);
  par = solve(L).par;
  world = new THREE.Group();
  scene.add(world);
  const pond = createPond(L.W, L.H);
  world.add(pond);
  perch = pond.userData.perch.clone();
  conure.group.position.copy(perch);
  conure.group.rotation.y = pond.userData.signYaw + 0.3;
  conure.set('fly', false);

  cracks = [];
  gifts = [];
  let n = 0;
  L.grid.forEach((row, r) => row.forEach((ch, c) => {
    const add = (obj) => { cellPos(L.W, L.H, c, r, tmp); obj.position.x = tmp.x; obj.position.z = tmp.z; world.add(obj); return obj; };
    if (ch === 'R') add(createRock(n++));
    if (ch === 'S') add(createSnowman(n++)).rotation.y = Math.sin(n * 2.3) * 0.4;
    if (ch === 'T') add(createTree(n++));
    if (ch === 'O') add(createHole());
    if (ch === '~') add(createSnowPatch());
    if (ch === 'C') {
      const hole = add(createHole());
      hole.visible = false;
      cracks.push({ crack: add(createCrack()), hole, c, r });
    }
    if (ch === 'P') {
      const g = add(createPresent(gifts.length + i));
      g.add(createSparkles());
      gifts.push({ g, c, r, taken: -1 });
    }
  }));
  restart(true);
  fitCamera();
}

function restart(quiet) {
  anim = null;
  queued = null;
  state = initialState(L);
  history = [];
  moves = 0;
  hintUsed = false;
  arrow.visible = false;
  syncWorld();
  placeDog(state.c, state.r);
  dog.group.rotation.set(0, Math.PI, 0);
  if (!quiet) { sfx.undo(); dog.play('hop', now); }
  hud();
}

// Make the cracks and presents match the current state.
function syncWorld() {
  cracks.forEach((k, i) => {
    const broken = (state.broken >> i) & 1;
    k.crack.visible = !broken;
    k.hole.visible = !!broken;
  });
  gifts.forEach((p, i) => {
    const got = (state.got >> i) & 1;
    p.g.visible = !got;
    p.taken = -1;
    p.g.scale.setScalar(1);
    p.g.position.y = 0;
    p.g.userData.lid.position.y = 0.4;
    p.g.userData.lid.rotation.z = 0;
  });
}

function placeDog(c, r) {
  cellPos(L.W, L.H, c, r, dog.group.position);
}

// ---------------------------------------------------------------- hud
function hud() {
  $('pond').textContent = `${lvIx + 1}/${LEVELS.length}`;
  $('moves').textContent = moves;
  $('par').textContent = par;
  $('par-stat').classList.toggle('over', moves > par);
  $('b-undo').disabled = !history.length;
}
function pop(id) {
  const el = $(id).parentElement;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

// ---------------------------------------------------------------- speech
const bubble = $('bubble'), bark = $('bark');
let bubbleUntil = 0, barkUntil = 0;
function say(text, kind = '', secs = 2.2) {
  bubble.textContent = text;
  bubble.className = `bubble show below ${kind}`;
  bubbleUntil = now + secs;
  sfx.squawk();
  conure.play('bob', now);
}
function woof(text = 'Woof!') {
  bark.textContent = text;
  bark.classList.add('show');
  barkUntil = now + 1.1;
  sfx.woof();
}
function place(el, v, below = false) {
  const p = v.project(camera);
  const x = ((p.x + 1) / 2) * innerWidth;
  const y = ((1 - p.y) / 2) * innerHeight;
  const w = el.offsetWidth || 100;
  const left = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, x));
  el.style.left = `${left}px`;
  // Under the conure's signpost there's free space above the buttons.
  el.style.top = below
    ? `${Math.min(innerHeight - 92 - el.offsetHeight, y)}px`
    : `${Math.max(el.offsetHeight + 60, y)}px`;
  el.style.setProperty('--tail', `${Math.max(14, Math.min(w - 14, w / 2 + (x - left)))}px`);
}

// ---------------------------------------------------------------- moves
function tryMove(name) {
  if (!playing) return;
  if (anim) { queued = name; return; }
  const dir = DIRS[name];
  const m = move(L, state, dir);
  dog.group.rotation.y = Math.atan2(dir[0], dir[1]);
  if (!m) {
    // Blocked straight away: a little nudge.
    anim = { kind: 'nudge', dir, t0: now, dur: 0.25 };
    sfx.nope();
    return;
  }
  arrow.visible = false;
  history.push(state);
  moves++;
  pop('moves');
  hud();
  const len = m.path.length - 1;
  const dur = 0.14 + len * 0.11;
  // Each crack breaks once the dog is clear of it.
  const breaks = m.broke.map((k) => ({ k, at: m.path.findIndex(([c, r]) => c === cracks[k].c && r === cracks[k].r) + 0.75, done: false }));
  const [ec, er] = m.path[len];
  const endCh = L.grid[er][ec];
  anim = { kind: 'slide', m, dir, len, dur, t0: now, breaks, end: m.picked >= 0 ? 'gift' : endCh === '~' ? 'snow' : 'bump' };
  sfx.slide(dur);
}

function updateAnim() {
  if (!anim) return;
  const g = dog.group;
  const p = Math.min(1, (now - anim.t0) / anim.dur);
  const [dc, dr] = anim.dir;
  if (anim.kind === 'nudge') {
    const k = Math.sin(p * Math.PI) * 0.12;
    placeDog(state.c + dc * k, state.r + dr * k);
    if (p >= 1) { placeDog(state.c, state.r); anim = null; afterMove(); }
    return;
  }
  const { m, len } = anim;
  const e = 1 - (1 - p) ** 2;
  const k = len * e;
  const [c0, r0] = m.path[0];
  placeDog(c0 + dc * k, r0 + dr * k);
  g.rotation.z = Math.sin(now * 20) * 0.06;
  g.rotation.x = -0.12;
  if (Math.random() < 0.7 && p < 0.92) {
    spray.emit(g.position.x - dc * 0.3, g.position.z - dr * 0.3, dc, dr);
  }
  for (const b of anim.breaks) {
    if (!b.done && k >= b.at) {
      b.done = true;
      const ck = cracks[b.k];
      ck.crack.visible = false;
      ck.hole.visible = true;
      splash.burst(ck.hole.position.clone().setY(0.05), 14, 1.6, 1.2);
      sfx.crack();
    }
  }
  if (p >= 1) {
    g.rotation.z = 0;
    g.rotation.x = 0;
    state = m.state;
    const end = anim.end;
    anim = null;
    if (end === 'gift') pickUp(m.picked);
    else if (end === 'snow') {
      snowPuff.burst(g.position.clone().setY(0.1), 12, 1.2, 1);
      sfx.crunch();
    } else {
      sfx.bump();
      dog.play('hop', now);
    }
    afterMove();
  }
}

function pickUp(i) {
  const p = gifts[i];
  p.taken = now;
  gold.burst(p.g.position.clone().setY(0.5), 26, 2.6, 1.5);
  sfx.gift();
  dog.play('wag', now);
}

function afterMove() {
  if (won(L, state)) { solved(); return; }
  if (queued) { const q = queued; queued = null; tryMove(q); return; }
  if (solve(L, state).par === -1) {
    later(0.4, () => { if (playing && !anim) say('Oh no, stuck! Tap Undo or Restart.', 'warn', 3); });
  }
}

function undo() {
  if (!playing || anim || !history.length) return;
  state = history.pop();
  moves = Math.max(0, moves - 1);
  arrow.visible = false;
  syncWorld();
  placeDog(state.c, state.r);
  sfx.undo();
  hud();
}

function hint() {
  if (!playing || anim) return;
  const s = solve(L, state);
  if (s.par === -1) { say('No way out from here! Tap Undo or Restart.', 'warn', 3); return; }
  const name = s.moves[0];
  const [dc, dr] = DIRS[name];
  hintUsed = true;
  cellPos(L.W, L.H, state.c + dc * 0.95, state.r + dr * 0.95, arrow.position);
  arrow.rotation.y = Math.atan2(-dc, -dr);
  arrow.visible = true;
  sfx.hint();
  say(`Go ${DIR_WORDS[name]}!${s.par > 1 ? ` (${s.par} moves to go)` : ''}`);
  conure.play('flap', now);
}

// ---------------------------------------------------------------- winning
function solved() {
  playing = false;
  queued = null;
  let got = moves <= par ? 3 : moves <= par + 2 ? 2 : 1;
  if (hintUsed) got = Math.min(got, 2);
  const isNew = got > (stars[lvIx] || 0);
  if (isNew) { stars[lvIx] = got; saveStars(); }
  later(0.5, () => {
    sfx.win();
    dog.play('hop', now);
    dog.play('pant', now);
    woof('Woof woof!');
    conure.play('flap', now);
    say(got === 3 ? 'Perfect sliding!' : 'Hooray!');
    gold.burst(dog.group.position.clone().setY(1), 40, 3.2, 2);
  });
  later(1.9, () => {
    const last = lvIx === LEVELS.length - 1;
    $('done-title').textContent = last ? 'All ponds done!' : `${LEVELS[lvIx].name} solved!`;
    const el = $('stars');
    el.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.innerHTML = STAR_SVG;
      if (i < got) {
        s.className = 'lit';
        s.style.animationDelay = `${0.15 + i * 0.25}s`;
        setTimeout(() => sfx.star(i), 150 + i * 250);
      }
      el.appendChild(s);
    }
    $('d-moves').textContent = `${moves} move${moves === 1 ? '' : 's'}. Fewest possible: ${par}`;
    $('d-note').textContent = got === 3
      ? (moves <= par ? 'You found the shortest way!' : '')
      : hintUsed && moves <= par + 2
        ? 'Solve it without a hint for three stars.'
        : `Can you do it in ${par}? Then it's three stars.`;
    $('next').textContent = last ? 'Back to the ponds' : 'Next pond';
    $('next').hidden = false;
    $('done').hidden = false;
  });
}

// ---------------------------------------------------------------- screens
function showMenu() {
  playing = false;
  $('done').hidden = true;
  $('hud').hidden = true;
  $('bar').hidden = true;
  const box = $('levels');
  box.innerHTML = '';
  const nextIx = LEVELS.findIndex((_, i) => !stars[i]);
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button');
    b.className = `lv${i === nextIx ? ' next' : ''}`;
    b.disabled = !unlocked(i);
    const s = stars[i] || 0;
    b.innerHTML = `${i + 1}<small>${b.disabled ? '🔒' : `<b>${'★'.repeat(s)}</b>${'★'.repeat(3 - s)}`}</small>`;
    b.setAttribute('aria-label', `Pond ${i + 1}, ${lv.name}${b.disabled ? ', locked' : `, ${s} stars`}`);
    b.addEventListener('click', () => play(i));
    box.appendChild(b);
  });
  $('start').textContent = nextIx > 0 ? `Play pond ${nextIx + 1}` : nextIx === -1 ? 'Play again' : "Let's slide!";
  $('start').onclick = () => play(nextIx === -1 ? 0 : nextIx);
  $('title').hidden = false;
}

function play(i) {
  initAudio();
  startMusic();
  $('title').hidden = true;
  $('done').hidden = true;
  $('hud').hidden = false;
  $('bar').hidden = false;
  buildLevel(i);
  playing = true;
  const tip = LEVELS[i].tip;
  later(0.6, () => {
    say(tip || `Pond ${i + 1}: ${LEVELS[i].name}`, '', tip ? 4.5 : 2.2);
    dog.play('wag', now);
  });
}

$('next').addEventListener('click', () => {
  if (lvIx === LEVELS.length - 1) showMenu();
  else play(lvIx + 1);
});
$('again').addEventListener('click', () => play(lvIx));
$('all').addEventListener('click', showMenu);
$('b-menu').addEventListener('click', showMenu);
$('b-undo').addEventListener('click', undo);
$('b-reset').addEventListener('click', () => { if (playing) restart(false); });
$('b-hint').addEventListener('click', hint);
$('mute').addEventListener('click', () => {
  initAudio();
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'Sound on' : 'Sound off');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAudio();
  else if ($('title').hidden) initAudio();
});

// ---------------------------------------------------------------- input
// A swipe counts as soon as it has gone far enough; one move per touch.
const swipe = { on: false, id: -1, x0: 0, y0: 0, used: false };
const SWIPE_MIN = 28;
function swipeDir(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || swipe.on) return;
  Object.assign(swipe, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, used: false });
});
stage.addEventListener('pointermove', (e) => {
  if (!swipe.on || e.pointerId !== swipe.id || swipe.used) return;
  const d = swipeDir(e.clientX - swipe.x0, e.clientY - swipe.y0);
  if (d) { swipe.used = true; tryMove(d); }
});
const endSwipe = (e) => { if (e.pointerId === swipe.id) swipe.on = false; };
stage.addEventListener('pointerup', endSwipe);
stage.addEventListener('pointercancel', endSwipe);
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
addEventListener('keydown', (e) => {
  if (KEYS[e.key]) { e.preventDefault(); tryMove(KEYS[e.key]); }
  else if (e.key === 'z' || e.key === 'Backspace') undo();
  else if (e.key === 'r') { if (playing) restart(false); }
});

// ---------------------------------------------------------------- camera
// Fit the pond (and the conure's signpost) between the HUD and the buttons,
// looking down at a fixed angle, whatever the screen shape.
const ELEV = THREE.MathUtils.degToRad(66);
function fitCamera() {
  if (!L) return;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const top = 64, bottom = 150;   // room for the conure's speech under its sign
  const yHi = 1 - (2 * top) / innerHeight, yLo = -1 + (2 * bottom) / innerHeight;
  const xLim = 0.97;
  const hw = L.W / 2 + 0.55, hh = L.H / 2 + 0.55;
  const pts = [[-hw, 0, -hh], [hw, 0, -hh], [-hw, 0, hh], [hw, 0, hh], [perch.x, perch.y + 0.9, perch.z], [perch.x - 0.5, 0, perch.z + 0.3]]
    .map((p) => new THREE.Vector3(...p));
  const dir = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
  let d = 14, zc = 0;
  for (let it = 0; it < 40; it++) {
    camera.position.set(0, 0, zc).addScaledVector(dir, d);
    camera.lookAt(0, 0, zc);
    camera.updateMatrixWorld();
    let minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (const p of pts) {
      const q = tmp.copy(p).project(camera);
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
      minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    }
    const s = Math.max((maxY - minY) / (yHi - yLo), (maxX - minX) / (2 * xLim));
    d *= 1 + (s - 1) * 0.8;
    zc -= (((maxY + minY) / 2) - ((yHi + yLo) / 2)) * d * 0.25;
  }
}
addEventListener('resize', fitCamera);

// ---------------------------------------------------------------- loop
const clock = new THREE.Timer();
buildLevel(0);
showMenu();
renderer.setAnimationLoop(() => {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  now = clock.getElapsed();
  runTimers();
  updateAnim();

  // Presents bob; a picked-up one pops its lid and floats away.
  gifts.forEach((p, i) => {
    if (!p.g.visible) return;
    if (p.taken >= 0) {
      const a = now - p.taken;
      p.g.userData.lid.position.y = 0.4 + Math.min(1, a * 4) * 0.4;
      p.g.userData.lid.rotation.z = Math.min(1, a * 4) * 0.7;
      p.g.position.y = a * a * 3;
      p.g.scale.setScalar(Math.max(0.01, 1 - a * 1.4));
      if (a > 0.7) p.g.visible = false;
    } else {
      p.g.userData.box.position.y = Math.abs(Math.sin(now * 2.2 + i)) * 0.05;
    }
    p.g.children.at(-1).userData.update?.(now + i);
  });

  if (arrow.visible) {
    const s = 1 + Math.sin(now * 8) * 0.1;
    arrow.scale.setScalar(s);
  }

  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3 + 1] -= dt * (0.6 + (i % 7) * 0.07);
    flakePos[i * 3] += dt * Math.sin(now + i) * 0.2;
    if (flakePos[i * 3 + 1] < 0) flakePos[i * 3 + 1] = 12;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  spray.update(dt);
  gold.update(dt);
  snowPuff.update(dt);
  splash.update(dt);
  dog.update(now);
  conure.update(now);

  if (now > bubbleUntil) bubble.classList.remove('show');
  if (now > barkUntil) bark.classList.remove('show');
  place(bubble, conure.group.position.clone().add(new THREE.Vector3(0, -1.2, 0.5)), true);
  place(bark, dog.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)));

  renderer.render(scene, camera);
});

// Test hooks.
window.__game = {
  play,
  move: tryMove,
  undo,
  hint,
  solve: () => solve(L, state),
  autoSolve() {
    const list = [...solve(L, state).moves];
    const tick = setInterval(() => {
      if (anim) return;
      if (!list.length) { clearInterval(tick); return; }
      tryMove(list.shift());
    }, 60);
    return list.join(' ');
  },
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, lvIx, moves, par, state, stars, errors: window.__errors })
};
