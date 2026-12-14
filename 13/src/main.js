// Snowman Roll: drag to roll a snowball round a snowy garden. It picks up the
// snow it rolls over and grows. Get each ball to the right size (bottom,
// middle, head) and roll it into the yellow ring to stack the snowman before
// the time runs out. Bumping into things knocks snow off. The dog chases the
// ball; the conure keeps watch from the signpost and brings the hat.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import {
  createGarden, createSite, createSnowball, createCandyCane, createGift, createSparkles,
  dressSnowman, createHat, stackHeights
} from './props.js';
import { createSnow } from './snow.js';
import { GARDENS } from './levels.js';
import { initAudio, startMusic, pauseAudio, setMuted, isMuted, setRoll, sfx } from './audio.js';

const SAVE_KEY = 'xmas2026-13';
const START_R = 0.3;
const GROW = 0.14;           // ball volume gained per unit of snow scooped
const BALL_NAMES = ['Bottom ball', 'Middle ball', 'Head'];
const STAR_SVG = '<svg viewBox="0 0 24 24" width="46" height="46"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor" stroke="#b07a1a" stroke-width="1.2" stroke-linejoin="round"/></svg>';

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
scene.fog = new THREE.Fog(0xa9c4e6, 32, 62);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

// ---------------------------------------------------------------- mascots
const dog = createDog();
dog.group.scale.setScalar(0.75);
scene.add(dog.group);
const conure = createConure();
conure.group.scale.setScalar(1.3);
scene.add(conure.group);
const hat = createHat();

// Arrow on the snow pointing from the ball to the ring once it's the right size.
const arrow = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.42); s.lineTo(0.3, 0.08); s.lineTo(0.12, 0.08); s.lineTo(0.12, -0.32);
  s.lineTo(-0.12, -0.32); s.lineTo(-0.12, 0.08); s.lineTo(-0.3, 0.08); s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const g = new THREE.Group();
  const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8a5a00 }));
  back.scale.setScalar(1.25);
  const front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd447 }));
  for (const m of [back, front]) { m.rotation.x = -Math.PI / 2; g.add(m); }
  back.position.y = 0.03; back.position.z = 0.02; front.position.y = 0.04;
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
const gold = particles(90, 0xffd447, 0.16);
const snowPuff = particles(120, 0xffffff, 0.16);

// Gentle snowfall round the camera.
const FLAKES = 140;
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 26, Math.random() * 14, (Math.random() - 0.5) * 26], i * 3);
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.1, map: DOT, alphaTest: 0.5 }));
flakes.frustumCulled = false;
scene.add(flakes);

// ---------------------------------------------------------------- saves
let save = { stars: [], best: [] };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY)) }; } catch {}
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
const unlocked = (i) => i === 0 || (save.stars[i - 1] || 0) > 0;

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

// ---------------------------------------------------------------- garden state
let gIx = 0;
let def = null;
let world = null;
let snow = null;
let garden = null;
let site = null;
const sitePos = new THREE.Vector2();
let ball = null;
let stack = [];           // [{ ball, r, pts }]
let items = [];           // [{ obj, sparkle, x, z, taken }]
const vel = new THREE.Vector2();
let phase = 'title';      // title | play | stacking | finale | done
let timeLeft = 0;
let lastTick = 0;
let score = { balls: 0, items: 0, time: 0 };
let ballState = 'small';  // small | right | big (for messages)
let anim = null;
let lastBump = 0;
let lastRingMsg = 0;
let dressing = [];

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector2();

function disposeWorld() {
  if (!world) return;
  scene.remove(world);
  snow?.dispose();
}

function buildGarden(i) {
  disposeWorld();
  gIx = i;
  def = GARDENS[i];
  world = new THREE.Group();
  scene.add(world);
  garden = createGarden(def);
  world.add(garden.group);
  sitePos.set(def.site[0], def.site[1]);
  const pond = def.pond;
  snow = createSnow(def.W, def.D, (x, z) => {
    if (pond && ((x - pond.x) / pond.rx) ** 2 + ((z - pond.z) / pond.rz) ** 2 < 1.15) return 0;
    return def.snow(x, z);
  }, def.base);
  world.add(snow.mesh);

  site = createSite();
  site.position.set(sitePos.x, 0, sitePos.y);
  world.add(site);
  conure.group.position.copy(site.userData.perch).add(site.position);
  conure.group.rotation.y = site.userData.signYaw;
  conure.set('fly', false);
  hat.removeFromParent();

  items = def.items.map(([x, z, kind], k) => {
    const obj = kind === 'cane' ? createCandyCane() : createGift(k);
    obj.position.set(x, 0, z);
    obj.rotation.y = k * 1.9;
    const sparkle = createSparkles();
    obj.add(sparkle);
    world.add(obj);
    return { obj, sparkle, x, z, taken: false, kind };
  });

  stack = [];
  dressing = [];
  score = { balls: 0, items: 0, time: 0 };
  timeLeft = def.time;
  lastTick = Math.ceil(timeLeft);
  anim = null;
  newBall();
  dog.group.position.set(def.start[0] + 1.6, 0, def.start[1] + 1.2);
  dog.group.rotation.y = Math.PI;
  snapCamera();
}

function newBall() {
  ball = createSnowball();
  ball.setRadius(START_R);
  ball.group.position.set(def.start[0], 0, def.start[1]);
  world.add(ball.group);
  vel.set(0, 0);
  ballState = 'small';
  updateGhost();
  hud();
}

// The see-through ball at the ring shows the size (and place) of the next one.
function updateGhost() {
  const ghost = site.userData.ghost;
  const n = stack.length;
  if (n >= 3) { ghost.visible = false; return; }
  const [lo, hi] = def.sizes[n];
  const mid = (lo + hi) / 2;
  const ys = stackHeights([...stack.map((s) => s.r), mid]);
  ghost.visible = true;
  ghost.scale.setScalar(mid);
  ghost.position.set(0, ys[n], 0);
}

// ---------------------------------------------------------------- hud
function hud() {
  $('garden').textContent = `${gIx + 1}/${GARDENS.length}`;
  const t = Math.max(0, Math.ceil(timeLeft));
  $('time').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('time-stat').classList.toggle('low', t <= 15);
  $('score').textContent = score.balls + score.items + score.time;
  gauge();
}

function gauge() {
  const n = stack.length;
  if (n >= 3 || !ball || phase === 'title' || phase === 'done') { $('gauge').hidden = true; return; }
  $('gauge').hidden = false;
  const [lo, hi] = def.sizes[n];
  const max = def.sizes[0][1] * 1.3;
  $('g-label').textContent = BALL_NAMES[n];
  $('g-zone').style.left = `${(lo / max) * 100}%`;
  $('g-zone').style.width = `${((hi - lo) / max) * 100}%`;
  $('g-mark').style.left = `${Math.min(100, (ball.r / max) * 100)}%`;
  $('gauge').dataset.state = ballState;
  $('g-say').textContent = ballState === 'right' ? 'Just right!' : ballState === 'big' ? 'Too big!' : 'Roll to grow';
}

function pop(id) {
  const el = $(id).parentElement;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function floatText(text, worldPos, cls = '') {
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.textContent = text;
  const p = worldPos.clone().project(camera);
  el.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  el.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

// ---------------------------------------------------------------- speech
const bubble = $('bubble'), bark = $('bark');
let bubbleUntil = 0, barkUntil = 0;
function say(text, kind = '', secs = 2.4) {
  bubble.textContent = text;
  bubble.className = `bubble show ${kind}`;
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
// Keep a bubble on screen; when its speaker is off screen it sits near the top.
function place(el, v, offTop) {
  const p = v.clone().project(camera);
  const x = ((p.x + 1) / 2) * innerWidth;
  let y = ((1 - p.y) / 2) * innerHeight;
  const w = el.offsetWidth || 100;
  const h = el.offsetHeight || 30;
  const off = p.z > 1 || x < 0 || x > innerWidth || y < offTop + h || y > innerHeight - 10;
  const left = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, off ? innerWidth / 2 : x));
  if (off) y = offTop + h;
  el.style.left = `${left}px`;
  el.style.top = `${y}px`;
  el.classList.toggle('pinned', off);
  el.style.setProperty('--tail', `${Math.max(14, Math.min(w - 14, w / 2 + (x - left)))}px`);
}

// ---------------------------------------------------------------- input
// Drag anywhere: the ball rolls the way you drag, like a joystick.
const joy = { on: false, id: -1, x0: 0, y0: 0, dx: 0, dy: 0 };
const JOY_R = 60;
const keys = new Set();
const joyEl = $('joy'), knob = $('knob');
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .overlay') || joy.on) return;
  Object.assign(joy, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 });
  joyEl.style.left = `${e.clientX}px`;
  joyEl.style.top = `${e.clientY}px`;
  knob.style.transform = 'translate(-50%, -50%)';
  joyEl.classList.toggle('show', phase === 'play');
});
stage.addEventListener('pointermove', (e) => {
  if (!joy.on || e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0;
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) {
    // Drag past the edge and the joystick follows your finger.
    joy.x0 += (dx / d) * (d - JOY_R);
    joy.y0 += (dy / d) * (d - JOY_R);
    dx = e.clientX - joy.x0; dy = e.clientY - joy.y0;
    joyEl.style.left = `${joy.x0}px`;
    joyEl.style.top = `${joy.y0}px`;
  }
  joy.dx = dx / JOY_R;
  joy.dy = dy / JOY_R;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
});
const endJoy = (e) => {
  if (e.pointerId !== joy.id) return;
  joy.on = false; joy.dx = joy.dy = 0;
  joyEl.classList.remove('show');
};
stage.addEventListener('pointerup', endJoy);
stage.addEventListener('pointercancel', endJoy);
const KEYS = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
addEventListener('keydown', (e) => { if (KEYS[e.key]) { e.preventDefault(); keys.add(KEYS[e.key]); } });
addEventListener('keyup', (e) => { if (KEYS[e.key]) keys.delete(KEYS[e.key]); });

let autopilot = null;   // test hook: { x, z }
function steer() {
  if (autopilot) {
    const dx = autopilot.x - ball.group.position.x, dz = autopilot.z - ball.group.position.z;
    const d = Math.hypot(dx, dz);
    return d < 0.3 ? tmp2.set(0, 0) : tmp2.set(dx / d, dz / d).multiplyScalar(Math.min(1, d));
  }
  let x = joy.dx, z = joy.dy;
  if (keys.size) {
    x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
  }
  tmp2.set(x, z);
  if (tmp2.length() > 1) tmp2.normalize();
  return tmp2;
}

// ---------------------------------------------------------------- physics
const onIce = (x, z) => def.pond && ((x - def.pond.x) / def.pond.rx) ** 2 + ((z - def.pond.z) / def.pond.rz) ** 2 < 1;

// Push a circle at p (radius r) out of everything; returns the hardest hit
// { speed, nx, nz, kind } or null. v is the velocity (bounced in place).
function collide(p, r, v, withSite) {
  let hit = null;
  const push = (nx, nz, depth, kind) => {
    p.x += nx * depth; p.y += nz * depth;
    const into = -(v.x * nx + v.y * nz);
    if (into > 0) {
      v.x += nx * into * 1.35; v.y += nz * into * 1.35;   // bounce a little
      if (!hit || into > hit.speed) hit = { speed: into, nx, nz, kind };
    }
  };
  for (const [cx, cz, cr] of garden.circles) {
    const dx = p.x - cx, dz = p.y - cz, d = Math.hypot(dx, dz), m = r + cr;
    if (d < m && d > 1e-4) push(dx / d, dz / d, m - d, 'thing');
  }
  for (const [ax, az, bx, bz, sr] of garden.segs) {
    const ex = bx - ax, ez = bz - az;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.y - az) * ez) / (ex * ex + ez * ez)));
    const qx = ax + ex * t, qz = az + ez * t;
    const dx = p.x - qx, dz = p.y - qz, d = Math.hypot(dx, dz), m = r + sr;
    if (d < m && d > 1e-4) push(dx / d, dz / d, m - d, 'wall');
  }
  if (withSite) {
    const sr = stack.length ? stack[0].r : 0.45;
    const dx = p.x - sitePos.x, dz = p.y - sitePos.y, d = Math.hypot(dx, dz), m = r + sr;
    if (d < m && d > 1e-4) push(dx / d, dz / d, m - d, 'site');
  }
  return hit;
}

const pos2 = new THREE.Vector2();
const spinAxis = new THREE.Vector3();
const spinQ = new THREE.Quaternion();
function updateBall(dt) {
  const r = ball.r;
  const g = ball.group.position;
  const ice = onIce(g.x, g.z);
  const input = phase === 'play' ? steer() : tmp2.set(0, 0);
  const accel = 13 / (0.7 + r);
  vel.addScaledVector(input, accel * dt);
  const fr = (input.lengthSq() > 0.01 ? 1.0 : 3.2) * (ice ? 0.12 : 1);
  vel.multiplyScalar(Math.exp(-fr * dt));
  const maxV = (2.8 + 2.0 * r) * (ice ? 1.25 : 1);
  if (vel.length() > maxV) vel.setLength(maxV);

  pos2.set(g.x, g.z).addScaledVector(vel, dt);

  // Reaching the ring?
  if (phase === 'play') {
    const sr = stack.length ? stack[0].r : 0.45;
    if (pos2.distanceTo(sitePos) < r + sr + 0.12) {
      tryDeliver();
      if (phase !== 'play') return;
    }
  }
  const hit = collide(pos2, r * 0.92, vel, true);
  const moved = Math.hypot(pos2.x - g.x, pos2.y - g.z);
  g.x = pos2.x; g.z = pos2.y;

  // Roll: turn about the axis at right angles to the way it's going.
  if (moved > 1e-5) {
    spinAxis.set(vel.y, 0, -vel.x).normalize();
    spinQ.setFromAxisAngle(spinAxis, moved / r);
    ball.spinner.quaternion.premultiply(spinQ);
  }

  // Scoop up snow and grow.
  let snowy = false;
  if (moved > 1e-4 && !ice && phase === 'play') {
    const got = snow.scoop(g.x, g.z, r * 0.6 + 0.08);
    if (got > 0) {
      snowy = true;
      const v = (4 / 3) * Math.PI * r ** 3 + got * GROW;
      ball.setRadius(Math.cbrt((3 * v) / (4 * Math.PI)));
      if (Math.random() < 0.3) snowPuff.burst(tmp.set(g.x - vel.x * 0.1, 0.1, g.z - vel.y * 0.1), 1, 0.8, 0.6);
    }
  }
  setRoll(Math.min(1, vel.length() / 5), snowy);

  // A hard knock shakes snow off.
  if (hit && hit.kind !== 'site' && hit.speed > 2.8 && now - lastBump > 0.25 && phase === 'play') {
    lastBump = now;
    const nr = Math.max(START_R, ball.r * (hit.speed > 4 ? 0.9 : 0.94));
    const lost = ball.r - nr;
    ball.setRadius(nr);
    snowPuff.burst(tmp.set(g.x - hit.nx * nr, nr, g.z - hit.nz * nr), Math.round(8 + lost * 120), 2.6, 1.5);
    sfx.bump(Math.min(1, hit.speed / 4));
    if (lost > 0.005) sfx.knock();
    if (Math.random() < 0.4) { dog.play('hop', now); woof(); }
  } else if (hit && hit.speed > 1 && now - lastBump > 0.25) {
    lastBump = now;
    sfx.bump(0.4);
  }

  // Pick-ups stick to the ball.
  for (const it of items) {
    if (it.taken) continue;
    if (Math.hypot(it.x - g.x, it.z - g.z) < ball.r + 0.3) {
      it.taken = true;
      it.obj.remove(it.sparkle);
      world.remove(it.obj);
      it.obj.rotation.set(0, 0, 0);
      it.obj.scale.setScalar(0.8);
      ball.stick(it.obj, tmp.set(it.x - g.x, ball.r * 0.8, it.z - g.z));
      score.items += 25;
      gold.burst(tmp.set(it.x, 0.5, it.z), 22, 2.4, 1.5);
      floatText('+25', tmp.set(it.x, 0.8, it.z), 'gold');
      sfx.gift();
      pop('score');
      hud();
      if (items.every((i) => i.taken)) later(0.3, () => say('You found them all!'));
    }
  }

  // Size messages as it crosses into or out of the right size.
  if (phase === 'play') {
    const [lo, hi] = def.sizes[stack.length];
    const st = ball.r < lo ? 'small' : ball.r <= hi ? 'right' : 'big';
    if (st !== ballState) {
      if (st === 'right' && ballState === 'small') {
        sfx.right();
        say('Just right! Roll it to the ring.');
        conure.play('flap', now);
      } else if (st === 'big') {
        sfx.tooBig();
        say('Too big! Bump it on something to knock snow off.', 'warn', 3);
      } else if (st === 'right') sfx.right();
      ballState = st;
    }
  }

  // Arrow to the ring when the size is right.
  arrow.visible = phase === 'play' && ballState === 'right';
  if (arrow.visible) {
    const dx = sitePos.x - g.x, dz = sitePos.y - g.z, d = Math.hypot(dx, dz);
    const k = Math.min(ball.r + 0.6, d * 0.5);
    arrow.position.set(g.x + (dx / d) * k, 0, g.z + (dz / d) * k);
    arrow.rotation.y = Math.atan2(dx, dz);
    arrow.scale.setScalar(1 + Math.sin(now * 8) * 0.1);
  }
}

function tryDeliver() {
  const [lo, hi] = def.sizes[stack.length];
  if (ball.r >= lo && ball.r <= hi) { deliver(); return; }
  if (now - lastRingMsg < 2.5) return;
  lastRingMsg = now;
  sfx.nope();
  if (ball.r < lo) say(`Too small for the ${BALL_NAMES[stack.length].toLowerCase()}! Roll it bigger.`, 'warn');
  else say(stack.length ? "Too big! It won't fit on top." : 'Too big! Knock some snow off.', 'warn');
}

function deliver() {
  const n = stack.length;
  const [lo, hi] = def.sizes[n];
  const acc = Math.max(0, 1 - Math.abs(ball.r - (lo + hi) / 2) / ((hi - lo) / 2));
  const pts = 50 + Math.round(50 * acc);
  const perfect = acc >= 0.6;
  const rs = [...stack.map((s) => s.r), ball.r];
  const ys = stackHeights(rs);
  phase = 'stacking';
  ball.group.scale.setScalar(1);   // in case it was still popping in
  arrow.visible = false;
  vel.set(0, 0);
  setRoll(0, false);
  const from = ball.group.position.clone();
  // The ball's group sits on the ground under its centre.
  const to = new THREE.Vector3(sitePos.x, ys[n] - ball.r * 0.95, sitePos.y);
  site.userData.ghost.visible = false;
  sfx.whoosh();
  const b = ball;
  anim = {
    t0: now, dur: n ? 0.8 : 0.5, from, to, lift: n ? 0.8 : 0.15,
    done() {
      stack.push({ ball: b, r: b.r, pts });
      b.shadow.visible = n === 0;
      score.balls += pts;
      sfx.stack();
      snowPuff.burst(tmp.set(sitePos.x, ys[n] - b.r * 0.5, sitePos.y), 18, 2, 1);
      floatText(`${perfect ? 'Perfect!' : 'Good!'} +${pts}`, tmp.set(sitePos.x, ys[n] + b.r + 0.4, sitePos.y), perfect ? 'gold' : '');
      pop('score');
      hud();
      dog.play('wag', now);
      if (stack.length === 3) { finale(); return; }
      say(stack.length === 1 ? 'Now a middle ball, a bit smaller!' : 'Last one: the head!');
      later(0.4, () => {
        phase = 'play';
        newBall();
        ball.group.scale.setScalar(0.01);
        anim = { pop: true, t0: now, dur: 0.35 };
      });
    }
  };
  hud();
}

function updateAnim() {
  if (!anim) return;
  const p = Math.min(1, (now - anim.t0) / anim.dur);
  if (anim.pop) {
    ball.group.scale.setScalar(Math.max(0.01, (1 + Math.sin(p * Math.PI) * 0.25) * Math.min(1, p * 2)));
    if (p >= 1) { ball.group.scale.setScalar(1); anim = null; }
    return;
  }
  const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
  ball.group.position.lerpVectors(anim.from, anim.to, e);
  ball.group.position.y += Math.sin(p * Math.PI) * anim.lift;
  if (p >= 1) { const a = anim; anim = null; a.done(); }
}

// ---------------------------------------------------------------- finale
let hatFlight = null;
function finale() {
  phase = 'finale';
  const left = Math.max(0, Math.floor(timeLeft));
  score.time = 100 + left * 3;
  $('gauge').hidden = true;
  const rs = stack.map((s) => s.r);
  const ys = stackHeights(rs);
  dressing = dressSnowman(rs, ys, gIx);
  dressing.forEach((d, k) => {
    d.scale.setScalar(0.01);
    site.add(d);
    later(0.3 + k * 0.28, () => { d.userData.popAt = now; sfx.pop(); });
  });
  // The conure fetches the hat and drops it on top.
  later(1.8, () => {
    hat.scale.setScalar(rs[2] * 0.9 / 1.3);
    hat.position.set(0, -0.02, 0.05);
    hat.rotation.set(0, 0, 0);
    conure.group.add(hat);
    conure.set('fly', true);
    sfx.whoosh();
    const top = new THREE.Vector3(sitePos.x, ys[2] + rs[2] * 0.78, sitePos.y);
    hatFlight = { t0: now, from: conure.group.position.clone(), to: top, back: site.userData.perch.clone().add(site.position), r3: rs[2] };
  });
  dog.play('hop', now);
  woof('Woof woof!');
}

function updateHatFlight() {
  if (!hatFlight) return;
  const f = hatFlight;
  const a = now - f.t0;
  const g = conure.group;
  if (a < 1.1) {
    const p = a / 1.1;
    const e = p * p * (3 - 2 * p);
    g.position.lerpVectors(f.from, f.to, e);
    g.position.y += Math.sin(p * Math.PI) * 1.5 + e * 0.15;
    g.rotation.y = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z);
  } else if (!f.dropped) {
    f.dropped = true;
    site.add(hat);
    hat.scale.setScalar(f.r3 * 0.9);
    hat.position.set(0, f.to.y, 0);
    hat.rotation.set(0, 0, -0.15);
    f.dropAt = now;
    sfx.stack();
    gold.burst(f.to.clone().setY(f.to.y + 0.3), 40, 3, 2);
    finished();
  } else if (a < 2.5) {
    const p = (a - 1.1) / 1.4;
    const e = p * p * (3 - 2 * p);
    g.position.lerpVectors(f.to, f.back, e);
    g.position.y += Math.sin(p * Math.PI) * 1.2 + (1 - e) * 0.15;
    g.rotation.y = Math.atan2(f.back.x - f.to.x, f.back.z - f.to.z);
  } else {
    g.position.copy(f.back);
    g.rotation.y = site.userData.signYaw;
    conure.set('fly', false);
    hatFlight = null;
  }
  if (f.dropAt) {
    const p = Math.min(1, (now - f.dropAt) / 0.3);
    hat.position.y = f.to.y + (1 - p) * 0.6;
  }
}

function finished() {
  const perfects = stack.filter((s) => s.pts >= 80).length;
  let got = 1;
  if (timeLeft >= 30) got++;
  if (perfects === 3) got++;
  const total = score.balls + score.items + score.time;
  if (got > (save.stars[gIx] || 0)) save.stars[gIx] = got;
  const best = total > (save.best[gIx] || 0);
  if (best) save.best[gIx] = total;
  store();
  sfx.win();
  dog.play('hop', now);
  dog.play('pant', now);
  woof('Woof woof!');
  say(got === 3 ? 'A perfect snowman!' : 'What a snowman!');
  hud();
  later(2.4, () => showDone(got, total, best, perfects));
}

function timeUp() {
  phase = 'done';
  $('gauge').hidden = true;
  setRoll(0, false);
  arrow.visible = false;
  sfx.timeUp();
  say("Time's up! The snowman isn't finished.", 'warn', 3);
  later(1.8, () => {
    $('done-title').textContent = "Time's up!";
    $('stars').innerHTML = '';
    $('d-lines').innerHTML = `<p class="result">${stack.length} of 3 balls stacked</p>`;
    $('d-note').textContent = 'Roll through deep, fresh snow and keep an eye on the size bar.';
    $('next').hidden = true;
    $('again').textContent = 'Try again';
    $('done').hidden = false;
  });
}

function showDone(got, total, best, perfects) {
  phase = 'done';
  const last = gIx === GARDENS.length - 1;
  $('done-title').textContent = last ? 'All three snowmen built!' : `${def.name} done!`;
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
  const left = Math.max(0, Math.floor(timeLeft));
  $('d-lines').innerHTML = `
    <div class="lines">
      <span>Snowballs (${perfects} perfect)</span><b>${score.balls}</b>
      <span>Pick-ups</span><b>${score.items}</b>
      <span>Finished with ${left}s left</span><b>${score.time}</b>
      <span class="tot">Total</span><b class="tot">${total}</b>
    </div>`;
  const tips = [];
  if (timeLeft < 30) tips.push('finish with 30 seconds left');
  if (perfects < 3) tips.push('make all three balls perfect');
  $('d-note').textContent = got < 3 ? `For more stars: ${tips.join(' and ')}.` : best ? 'New best for this garden!' : '';
  $('next').textContent = last ? 'All gardens' : 'Next garden';
  $('next').hidden = false;
  $('again').textContent = 'Play again';
  $('done').hidden = false;
}

// ---------------------------------------------------------------- screens
function showMenu() {
  phase = 'title';
  timers = [];
  setRoll(0, false);
  arrow.visible = false;
  $('done').hidden = true;
  $('hud').hidden = true;
  $('gauge').hidden = true;
  const box = $('levels');
  box.innerHTML = '';
  const nextIx = GARDENS.findIndex((_, i) => !save.stars[i]);
  GARDENS.forEach((gd, i) => {
    const b = document.createElement('button');
    b.className = `lv${i === nextIx ? ' next' : ''}`;
    b.disabled = !unlocked(i);
    const s = save.stars[i] || 0;
    b.innerHTML = `<span>${gd.name}</span><small>${b.disabled ? '🔒' : `<b>${'★'.repeat(s)}</b>${'★'.repeat(3 - s)}`}</small>${save.best[i] ? `<em>Best ${save.best[i]}</em>` : ''}`;
    b.setAttribute('aria-label', `${gd.name}${b.disabled ? ', locked' : `, ${s} stars`}`);
    b.addEventListener('click', () => play(i));
    box.appendChild(b);
  });
  $('start').textContent = nextIx > 0 ? `Play ${GARDENS[nextIx].name}` : nextIx === -1 ? 'Play again' : "Let's roll!";
  $('start').onclick = () => play(nextIx === -1 ? 0 : nextIx);
  $('title').hidden = false;
}

function play(i) {
  initAudio();
  startMusic();
  timers = [];
  hatFlight = null;
  $('title').hidden = true;
  $('done').hidden = true;
  $('hud').hidden = false;
  phase = 'play';
  buildGarden(i);
  hud();
  later(0.5, () => {
    say(def.tip, '', 5);
    dog.play('wag', now);
  });
}

$('next').addEventListener('click', () => {
  if (gIx === GARDENS.length - 1) showMenu();
  else play(gIx + 1);
});
$('again').addEventListener('click', () => play(gIx));
$('all').addEventListener('click', showMenu);
$('b-menu').addEventListener('click', showMenu);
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

// ---------------------------------------------------------------- dog
const dogVel = new THREE.Vector2();
const dogPos = new THREE.Vector2();
const built = () => phase === 'finale' || (phase === 'done' && stack.length === 3);
function updateDog(dt) {
  const d = dog.group.position;
  let tx, tz;
  if (built()) {
    tx = sitePos.x + 1.9; tz = sitePos.y + 1.4;
  } else if (ball) {
    const b = ball.group.position;
    const sp = vel.length();
    // Trot behind and a little to the side of the ball.
    const bx = sp > 0.3 ? -vel.x / sp : 0.6, bz = sp > 0.3 ? -vel.y / sp : 0.8;
    const k = ball.r + 1.1;
    tx = b.x + bx * k - bz * 0.6; tz = b.z + bz * k + bx * 0.6;
  } else return;
  const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
  const want = dist > 0.25 ? Math.min(6.5, dist * 3) : 0;
  const ax = dist > 1e-3 ? (dx / dist) * want : 0, az = dist > 1e-3 ? (dz / dist) * want : 0;
  dogVel.x += (ax - dogVel.x) * Math.min(1, dt * 6);
  dogVel.y += (az - dogVel.y) * Math.min(1, dt * 6);
  dogPos.set(d.x + dogVel.x * dt, d.z + dogVel.y * dt);
  collide(dogPos, 0.35, dogVel, true);
  if (ball && stack.length < 3 && !built()) {
    const b = ball.group.position;
    const bx = dogPos.x - b.x, bz = dogPos.y - b.z, bd = Math.hypot(bx, bz), m = ball.r + 0.4;
    if (bd < m && bd > 1e-4) dogPos.set(b.x + (bx / bd) * m, b.z + (bz / bd) * m);
  }
  d.x = dogPos.x; d.z = dogPos.y;
  const sp = dogVel.length();
  dog.set('run', sp > 0.6);
  const face = (yaw, rate) => {
    let dy = yaw - dog.group.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    dog.group.rotation.y += dy * Math.min(1, dt * rate);
  };
  if (sp > 0.3) face(Math.atan2(dogVel.x, dogVel.y), 10);
  else if (ball) {
    const b = built() ? site.position : ball.group.position;
    face(Math.atan2(b.x - d.x, b.z - d.z), 4);
  }
}

// ---------------------------------------------------------------- camera
// Follows the ball from behind and above; further back on tall screens.
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
const lookAt = new THREE.Vector3();
function cameraGoal() {
  const aspect = innerWidth / innerHeight;
  const f = Math.max(1, 0.8 / aspect) ** 0.85 * 1.1;
  if (built()) {
    const ys = stackHeights(stack.map((s) => s.r));
    const h = ys[2] + stack[2].r;
    camTarget.set(sitePos.x, h * 0.48, sitePos.y);
    camPos.set(sitePos.x, h * 0.6 + 1.5 * f, sitePos.y + (2.4 + h) * f * 0.92);
    return;
  }
  if (!ball) return;
  const { x, z } = ball.group.position;
  const r = ball.r;
  camTarget.set(x, r * 0.5, z - 1.3);
  camPos.set(x, 7.4 * f + r * 2.4, z + 5.6 * f + r * 1.8);
}
function snapCamera() {
  cameraGoal();
  camera.position.copy(camPos);
  lookAt.copy(camTarget);
  camera.lookAt(lookAt);
}
function updateCamera(dt) {
  cameraGoal();
  const k = 1 - Math.exp(-dt * 3.5);
  camera.position.lerp(camPos, k);
  lookAt.lerp(camTarget, k);
  camera.lookAt(lookAt);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- loop
const clock = new THREE.Timer();
buildGarden(0);
showMenu();
renderer.setAnimationLoop(() => {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  now = clock.getElapsed();
  runTimers();
  updateAnim();
  if (ball && phase === 'play' && !anim?.from) updateBall(dt);

  if (phase === 'play') {
    timeLeft -= dt;
    const t = Math.ceil(timeLeft);
    if (t < lastTick) {
      lastTick = t;
      if (t <= 10 && t > 0) sfx.tick();
      if (t === 30) say('30 seconds left!', 'warn');
      hud();
    }
    if (timeLeft <= 0) { timeLeft = 0; hud(); timeUp(); }
    else gauge();
  }
  if (phase === 'title') {
    // Slow drift round the garden behind the title card.
    camPos.set(Math.sin(now * 0.1) * 15, 10, Math.cos(now * 0.1) * 15);
    camera.position.lerp(camPos, 0.05);
    camera.lookAt(0, 0, 0);
  } else updateCamera(dt);

  // Dressing pops on with a little overshoot.
  for (const d of dressing) {
    if (d.userData.popAt === undefined) continue;
    const p = Math.min(1, (now - d.userData.popAt) / 0.35);
    d.scale.setScalar(Math.max(0.01, p < 1 ? Math.sin(p * Math.PI * 0.75) * 1.25 : 1));
  }
  updateHatFlight();

  items.forEach((it, i) => { if (!it.taken) it.sparkle.userData.update(now + i); });
  if (site) {
    site.userData.ring.material.color.setHex(phase === 'play' && ballState === 'right' && Math.sin(now * 8) > 0 ? 0xffffff : 0xffd447);
    site.userData.ghost.material.opacity = 0.2 + Math.sin(now * 3) * 0.08;
  }

  // Snow falls round the camera.
  const cx = camera.position.x, cz = camera.position.z - 6;
  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3 + 1] -= dt * (0.6 + (i % 7) * 0.07);
    flakePos[i * 3] += dt * Math.sin(now + i) * 0.2;
    if (flakePos[i * 3 + 1] < 0) {
      flakePos[i * 3 + 1] = 14;
      flakePos[i * 3] = cx + (Math.random() - 0.5) * 26;
      flakePos[i * 3 + 2] = cz + (Math.random() - 0.5) * 26;
    }
  }
  flakeGeo.attributes.position.needsUpdate = true;

  if (phase !== 'title') updateDog(dt);
  snow?.update();
  gold.update(dt);
  snowPuff.update(dt);
  dog.update(now);
  conure.update(now);

  if (now > bubbleUntil) bubble.classList.remove('show');
  if (now > barkUntil) bark.classList.remove('show');
  place(bubble, tmp.copy(conure.group.position).setY(conure.group.position.y + 1.2), 118);
  place(bark, tmp.copy(dog.group.position).setY(1.3), 170);

  renderer.render(scene, camera);
});

// Test hooks.
window.__game = {
  play,
  drive(x, z) { autopilot = x === null ? null : { x, z }; },
  setR(r) { ball.setRadius(r); },
  setTime(t) { timeLeft = t; },
  // Stack the next ball at the middle of its size band (for testing).
  quick() { const [lo, hi] = def.sizes[stack.length]; ball.setRadius((lo + hi) / 2); deliver(); },
  dressing: () => dressing.map((d) => [d.scale.x, d.children.length, d.children.map((c) => c.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)))]),
  info: () => ({
    calls: renderer.info.render.calls, tris: renderer.info.render.triangles, gIx, phase, timeLeft,
    r: ball?.r, pos: ball && [ball.group.position.x, ball.group.position.z], stack: stack.map((s) => s.r),
    score, save, snowLeft: snow?.total(), errors: window.__errors
  })
};
