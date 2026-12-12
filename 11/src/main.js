// Snowball Toss: flick up the screen to throw snowballs across a snowy
// garden. Knock the hats off snowmen, hit the cut-outs that pop up from
// behind the snow banks and the present on the toy sledge. The conure hovers
// by the gold-star target (triple points); the dog fetches the misses.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import {
  createGarden, createBank, createSnowman, createCutout, createToySledge, createTrack,
  createGoldStar, createSnowball, CUTOUT_KINDS, CUT_SIZE, BALL_R
} from './props.js';
import { initAudio, startMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

// ---------------------------------------------------------------- tuning
const ROUNDS = [
  { name: 'Front garden', time: 40, upTime: 3.2, gap: [1.5, 4], sledge: 0, wind: false, stars: [1000, 2000, 3200] },
  { name: 'Sledge run', time: 40, upTime: 2.3, gap: [1.2, 3.2], sledge: 2.2, wind: false, stars: [1300, 2600, 4000] },
  { name: 'Windy day', time: 40, upTime: 1.9, gap: [1, 2.8], sledge: 2.8, wind: true, stars: [1200, 2400, 3800] }
];
const GRAVITY = 12;
const LAUNCH_ANGLE = 0.36;
const COOLDOWN = 0.32;
const STAR_TIME = 7;
const BEST_KEY = 'xmas2026-11-best';
const SLEDGE_Z = -21.5, SLEDGE_X = 5.5;
const SNOWMEN = [[-2.2, -11], [2.3, -12.5], [0.1, -18]];
const BANKS = [[-1.4, -7.5], [1.5, -8.2], [-2.7, -15.2], [2.8, -16.2]];
const PTS = { hat: 150, body: 50, cutout: 100, gift: 250 };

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
scene.fog = new THREE.Fog(0xa9c4e6, 32, 75);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 150);
const CAM_POS = new THREE.Vector3(0, 2.8, 3.5);
const CAM_LOOK = new THREE.Vector3(0, 0.5, -11);
camera.position.copy(CAM_POS);
camera.lookAt(CAM_LOOK);

const garden = createGarden();
scene.add(garden);
const { perch, windsock } = garden.userData;

// ---------------------------------------------------------------- targets
const snowmen = SNOWMEN.map(([x, z], i) => {
  const g = createSnowman(i);
  g.position.set(x, 0, z);
  scene.add(g);
  return { g, kind: 'snowman', x, z, hatOn: true, hatVel: new THREE.Vector3(), hatSpin: 0, hatBack: 0, hatDrop: -1, wobble: -1 };
});

const cutouts = BANKS.map(([x, z], i) => {
  const bank = createBank();
  bank.position.set(x, 0, z + 0.45);
  scene.add(bank);
  const g = createCutout(CUTOUT_KINDS[i]);
  g.position.set(x, 0, z);
  g.userData.hinge.rotation.x = -Math.PI / 2;
  scene.add(g);
  return { g, kind: 'cutout', x, z, up: false, angle: -Math.PI / 2, until: 0, next: 1 + i * 0.7, spin: -1 };
});

scene.add(createTrack(SLEDGE_Z, SLEDGE_X + 1));
const sledgeG = createToySledge();
sledgeG.position.set(-SLEDGE_X - 3, 0, SLEDGE_Z);
scene.add(sledgeG);
const sledge = { g: sledgeG, kind: 'sledge', dir: 1, active: false, giftOff: -1 };

const goldStar = createGoldStar();
goldStar.visible = false;
scene.add(goldStar);
let starOn = null;           // the target carrying the gold star
let starUntil = 0;

// ---------------------------------------------------------------- mascots
const dog = createDog();
const DOG_HOME = new THREE.Vector3(-1.45, 0, -3.6);
const DOG_FACE = 0.55;
dog.group.position.copy(DOG_HOME);
dog.group.rotation.y = DOG_FACE;
dog.group.scale.setScalar(0.8);
scene.add(dog.group);
const dogBall = createSnowball();
dogBall.position.set(0, 0.98, 0.88);
dogBall.scale.setScalar(0.8);
dogBall.visible = false;
dog.group.add(dogBall);
const fetch = { state: 'home', to: new THREE.Vector3(), until: 0 };

const conure = createConure();
conure.group.position.copy(perch);
scene.add(conure.group);

// ---------------------------------------------------------------- particles
const DOT = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.beginPath(); x.arc(16, 16, 14, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
  return new THREE.CanvasTexture(c);
})();
const dotMat = (color, size, extra = {}) => new THREE.PointsMaterial({ color, size, map: DOT, alphaTest: 0.5, ...extra });
function particles(n, color, size) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3).fill(-999);
  const vel = new Float32Array(n * 3);
  const life = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, dotMat(color, size));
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
const puffs = particles(240, 0xffffff, 0.14);
const sparks = particles(120, 0xffd447, 0.16);

// Falling snow drifting with the wind.
const FLAKES = 400;
const flakeGeo = new THREE.BufferGeometry();
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 30, Math.random() * 12, -Math.random() * 30 + 4], i * 3);
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, dotMat(0xffffff, 0.08));
flakes.frustumCulled = false;
scene.add(flakes);

// Splats left on the snow by misses.
const splatGeo = new THREE.CircleGeometry(0.32, 14);
splatGeo.rotateX(-Math.PI / 2);
const splats = Array.from({ length: 10 }, () => {
  const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color: 0xc7d2ea, transparent: true, opacity: 0, depthWrite: false }));
  m.position.y = 0.02;
  scene.add(m);
  return { m, born: -99 };
});
let splatNext = 0;

// ---------------------------------------------------------------- snowballs
const hand = createSnowball();
hand.scale.setScalar(0.75);
scene.add(hand);
const HAND = new THREE.Vector3(0.3, 1.75, 0.9);
hand.position.copy(HAND);

const balls = Array.from({ length: 8 }, () => {
  const g = createSnowball();
  g.visible = false;
  scene.add(g);
  return { g, vel: new THREE.Vector3(), live: false };
});

// Dotted guide for the first part of the throw.
const GUIDE_N = 14;
const guideGeo = new THREE.BufferGeometry();
const guidePos = new Float32Array(GUIDE_N * 3);
guideGeo.setAttribute('position', new THREE.BufferAttribute(guidePos, 3));
const guide = new THREE.Points(guideGeo, dotMat(0x3a5a9a, 0.11, { depthWrite: false }));
guide.frustumCulled = false;
guide.visible = false;
scene.add(guide);

// ---------------------------------------------------------------- timers
let now = 0;
let timers = [];
function later(secs, fn) { timers.push({ at: now + secs, fn }); }
function runTimers() {
  const due = timers.filter((j) => j.at <= now);
  if (!due.length) return;
  timers = timers.filter((j) => j.at > now);
  due.forEach((j) => j.fn());
}

// ---------------------------------------------------------------- state
let roundIx = 0;
let playing = false;
let timeLeft = 0;
let score = 0, roundScore = 0, throws = 0, hits = 0, streak = 0, bestStreak = 0;
let cooldown = 0;
let wind = 0, windGoal = 0, windNext = 0;
let lastTick = 0;
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}

const mult = () => (streak >= 10 ? 4 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- speech
const bubble = $('bubble'), bark = $('bark');
let bubbleUntil = 0, barkUntil = 0;
function say(text, kind = '') {
  bubble.textContent = text;
  bubble.className = `bubble show ${kind}`;
  bubbleUntil = now + 1.6;
}
function woof(text = 'Woof!') {
  bark.textContent = text;
  bark.classList.add('show');
  barkUntil = now + 1.1;
  sfx.woof();
}
function place(el, v) {
  const p = v.project(camera);
  el.style.left = `${Math.max(70, Math.min(innerWidth - 70, ((p.x + 1) / 2) * innerWidth))}px`;
  el.style.top = `${Math.max(95, ((1 - p.y) / 2) * innerHeight)}px`;
}
function floatText(text, at, cls = '') {
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.textContent = text;
  place(el, at.clone());
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

// ---------------------------------------------------------------- hud
function hud() {
  $('round').textContent = `${roundIx + 1}/${ROUNDS.length}`;
  $('time').textContent = Math.ceil(Math.max(0, timeLeft));
  $('score').textContent = score;
  const m = mult();
  $('mult').textContent = `×${m}`;
  $('mult-stat').classList.toggle('hot', m > 1);
}
function pop(id) {
  const el = $(id).parentElement;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}
function showWind() {
  const el = $('wind');
  el.hidden = !ROUNDS[roundIx].wind || !playing;
  const bars = Math.max(1, Math.round(Math.abs(windGoal) / 1.2));
  el.textContent = windGoal < 0 ? `Wind ${'←'.repeat(bars)}` : `Wind ${'→'.repeat(bars)}`;
}

// ---------------------------------------------------------------- input
const drag = { on: false, id: -1, x0: 0, y0: 0, x: 0, y: 0 };
function aimFrom(dx, up) {
  const yaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(up, 1)) * 0.5, -0.42, 0.42);
  const f = THREE.MathUtils.clamp(up / (innerHeight * 0.42), 0, 1);
  const range = 4 + f * 21;
  const h0 = HAND.y;
  const c = Math.cos(LAUNCH_ANGLE);
  const v = Math.sqrt((GRAVITY * range * range) / (2 * c * c * (range * Math.tan(LAUNCH_ANGLE) + h0)));
  const dir = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
  return dir.multiplyScalar(v * c).setY(v * Math.sin(LAUNCH_ANGLE));
}

stage.addEventListener('pointerdown', (e) => {
  if (!playing || drag.on || e.target.closest('button')) return;
  Object.assign(drag, { on: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
});
stage.addEventListener('pointermove', (e) => {
  if (!drag.on || e.pointerId !== drag.id) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
});
stage.addEventListener('pointerup', (e) => {
  if (!drag.on || e.pointerId !== drag.id) return;
  drag.on = false;
  guide.visible = false;
  const up = drag.y0 - e.clientY;
  if (!playing || up < 25) return;
  throwBall(aimFrom(e.clientX - drag.x0, up));
});
stage.addEventListener('pointercancel', (e) => { if (e.pointerId === drag.id) { drag.on = false; guide.visible = false; } });

function updateGuide() {
  const up = drag.y0 - drag.y;
  guide.visible = drag.on && playing && up > 15 && cooldown <= 0;
  if (!guide.visible) return;
  const v = aimFrom(drag.x - drag.x0, up);
  const flight = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * HAND.y)) / GRAVITY;
  for (let i = 0; i < GUIDE_N; i++) {
    const t = ((i + 1) / GUIDE_N) * flight * 0.42;
    guidePos.set([HAND.x + v.x * t + 0.5 * wind * t * t, HAND.y + v.y * t - 0.5 * GRAVITY * t * t, HAND.z + v.z * t], i * 3);
  }
  guideGeo.attributes.position.needsUpdate = true;
}

function throwBall(vel) {
  if (cooldown > 0) return;
  const b = balls.find((x) => !x.live);
  if (!b) return;
  b.live = true;
  b.g.visible = true;
  b.g.position.copy(HAND);
  b.vel.copy(vel);
  cooldown = COOLDOWN;
  throws++;
  sfx.throw();
}

// ---------------------------------------------------------------- hits
const tmp = new THREE.Vector3();
const hitR = BALL_R + 0.06;

function award(base, at, target, label) {
  const starred = starOn === target;
  streak++;
  bestStreak = Math.max(bestStreak, streak);
  hits++;
  const m = mult();
  const pts = base * m * (starred ? 3 : 1);
  score += pts;
  roundScore += pts;
  hud();
  pop('score');
  if (m > 1 && (streak === 3 || streak === 6 || streak === 10)) {
    sfx.combo(m);
    pop('mult');
    say(`${streak} in a row! ×${m}`);
  }
  floatText(`+${pts}`, at.clone().add(new THREE.Vector3(0, 0.4, 0)), starred ? 'gold' : '');
  if (label) floatText(label, at.clone().add(new THREE.Vector3(0, 1.2, 0)), 'small');
  if (starred) {
    sfx.golden();
    sparks.burst(at, 40, 3.5, 2);
    say(pick(['Gold star! ✨', 'Triple points!', 'Bullseye!']), 'gold');
    conure.play('flap', now);
    dog.play('hop', now);
    if (fetch.state === 'home') woof('Woof woof!');
    moveStar(true);
  } else if (Math.random() < 0.18 && streak < 3) {
    say(pick(['Nice shot!', 'Splat!', 'Got it!', 'Squawk!']));
  }
}

function checkHits(b) {
  const p = b.g.position;
  // Snowmen: hat first, then body.
  for (const s of snowmen) {
    const dx = p.x - s.x, dz = p.z - s.z;
    if (dx * dx + dz * dz > 1.6) continue;
    const ud = s.g.userData;
    if (s.hatOn) {
      const dy = p.y - ud.hatHit.y;
      if (dx * dx + dy * dy + dz * dz < (ud.hatHit.r + hitR) ** 2) {
        s.hatOn = false;
        s.hatVel.set(b.vel.x * 0.15 + rand(-0.6, 0.6), 4.5, b.vel.z * 0.12);
        s.hatSpin = rand(-9, 9);
        s.hatBack = now + 3.5;
        s.wobble = now;
        sfx.hat();
        const at = new THREE.Vector3(s.x, ud.hatHit.y, s.z);
        puffs.burst(at, 10, 1.5);
        award(PTS.hat, at, s, 'Hat trick!');
        return true;
      }
    }
    for (const h of ud.bodyHits) {
      const dy = p.y - h.y;
      if (dx * dx + dy * dy + dz * dz < (h.r + hitR) ** 2) {
        s.wobble = now;
        sfx.thud();
        puffs.burst(p, 16, 2);
        award(PTS.body, p.clone(), s);
        return true;
      }
    }
  }
  // Cut-outs, while standing up.
  for (const c of cutouts) {
    if (c.angle < -0.6) continue;
    const h = CUT_SIZE.h * Math.cos(c.angle);
    if (Math.abs(p.x - c.x) < CUT_SIZE.w / 2 + hitR - 0.08 && p.y > 0.1 && p.y < h + hitR && Math.abs(p.z - c.z) < 0.15 + hitR) {
      c.up = false;
      c.spin = now;
      c.next = now + rand(...ROUNDS[roundIx].gap);
      sfx.wood();
      puffs.burst(p, 16, 2);
      award(PTS.cutout, new THREE.Vector3(c.x, 0.9, c.z), c);
      return true;
    }
  }
  // Present on the toy sledge.
  if (sledge.active && sledge.giftOff < 0) {
    const ud = sledge.g.userData;
    const at = new THREE.Vector3(sledge.g.position.x, ud.hit.y, SLEDGE_Z);
    if (p.distanceToSquared(at) < (ud.hit.r + hitR) ** 2) {
      sledge.giftOff = now;
      sfx.gift();
      sparks.burst(at, 24, 2.5);
      puffs.burst(p, 12, 2);
      award(PTS.gift, at, sledge, 'Present!');
      return true;
    }
  }
  // The dog, if it's out on the lawn fetching.
  if (fetch.state !== 'home') {
    tmp.copy(dog.group.position).setY(0.75);
    if (p.distanceToSquared(tmp) < (0.55 + hitR) ** 2) {
      puffs.burst(p, 16, 2);
      streak = 0;
      hud();
      dog.play('hop', now);
      woof(pick(['Hey! Ruff!', 'Not me!', 'Brrr!']));
      say('Don\'t hit the dog!', 'warn');
      sfx.squawk();
      return true;
    }
  }
  return false;
}

function miss(b) {
  const p = b.g.position;
  const s = splats[splatNext++ % splats.length];
  s.m.position.set(p.x, 0.02 + (splatNext % 5) * 0.002, p.z);
  s.born = now;
  puffs.burst(new THREE.Vector3(p.x, 0.1, p.z), 10, 1.2, 1);
  sfx.splat();
  if (streak >= 3) say('Streak lost!', 'warn');
  streak = 0;
  hud();
  // The dog dashes out to fetch misses that land on the lawn.
  if (fetch.state === 'home' && p.z < -1 && p.z > -22 && Math.abs(p.x) < 6 && playing) {
    fetch.state = 'out';
    fetch.to.set(p.x, 0, p.z);
    fetch.splat = s;
  }
}

function updateBalls(dt) {
  const STEPS = 3;
  const h = dt / STEPS;
  for (const b of balls) {
    if (!b.live) continue;
    for (let k = 0; k < STEPS && b.live; k++) {
      b.vel.y -= GRAVITY * h;
      b.vel.x += wind * h;
      b.g.position.addScaledVector(b.vel, h);
      if (checkHits(b)) { b.live = false; break; }
      if (b.g.position.y < BALL_R * 0.5 || b.g.position.z < -40) { miss(b); b.live = false; }
    }
    if (!b.live) b.g.visible = false;
    else b.g.rotation.x -= dt * 8;
  }
}

// ---------------------------------------------------------------- targets
function moveStar(hitNow) {
  const options = snowmen.filter((s) => s.hatOn);
  if (sledge.active && sledge.giftOff < 0) options.push(sledge);
  const pool = options.filter((o) => o !== starOn);
  starOn = pool.length ? pick(pool) : null;
  starUntil = now + STAR_TIME;
  if (!playing || !starOn) return;
  if (hitNow) later(1.5, () => playing && say('Now this one!', 'gold'));
  else say(pick(['Hit the gold one!', 'Over here!', 'This one!']), 'gold');
}

function starPos(o, out) {
  if (o.kind === 'snowman') return out.set(o.x, 2.95, o.z);
  return out.set(o.g.position.x, 1.75, SLEDGE_Z);
}

function updateTargets(dt) {
  const R = ROUNDS[roundIx];
  // Snowmen: wobble when hit, hat flies off and drops back in later.
  for (const s of snowmen) {
    const ud = s.g.userData;
    const w = s.wobble >= 0 ? now - s.wobble : 99;
    ud.body.rotation.z = w < 1.2 ? Math.sin(w * 16) * 0.14 * Math.exp(-w * 3) : 0;
    ud.body.rotation.x = w < 1.2 ? Math.sin(w * 13) * -0.06 * Math.exp(-w * 3) : 0;
    if (!s.hatOn && s.hatDrop < 0) {
      if (s.hatVel.lengthSq() > 0 || ud.hat.position.y > 0.2) {
        s.hatVel.y -= GRAVITY * dt;
        ud.hat.position.addScaledVector(s.hatVel, dt);
        ud.hat.rotation.z += s.hatSpin * dt;
        ud.hat.rotation.x += s.hatSpin * 0.4 * dt;
        if (ud.hat.position.y < 0.2) {
          ud.hat.position.y = 0.2;
          s.hatVel.set(0, 0, 0);
          ud.hat.rotation.set(Math.PI / 2, 0, s.hatSpin > 0 ? 0.4 : -0.4);
        }
      }
      if (now > s.hatBack) { s.hatDrop = now; sfx.pop(); }
    }
    if (s.hatDrop >= 0) {
      const p = Math.min(1, (now - s.hatDrop) / 0.5);
      ud.hat.position.set(ud.hatHome.x, ud.hatHome.y + (1 - p * p) * 3, ud.hatHome.z);
      ud.hat.rotation.copy(ud.hatRot);
      ud.hat.rotation.y = (1 - p) * 6;
      if (p >= 1) { s.hatDrop = -1; s.hatOn = true; s.wobble = now; }
    }
  }
  // Cut-outs pop up and drop back down.
  for (const c of cutouts) {
    if (playing) {
      if (!c.up && now > c.next) {
        c.up = true;
        c.until = now + R.upTime * rand(0.85, 1.15);
        sfx.pop();
      } else if (c.up && now > c.until) {
        c.up = false;
        c.next = now + rand(...R.gap);
      }
    } else if (c.up) {
      c.up = false;
    }
    const goal = c.up ? 0 : -Math.PI / 2;
    c.angle += (goal - c.angle) * (1 - Math.exp(-dt * (c.up ? 14 : 9)));
    const h = c.g.userData.hinge;
    h.rotation.x = c.angle;
    const sp = c.spin >= 0 ? now - c.spin : 99;
    h.rotation.y = sp < 0.5 ? sp * Math.PI * 4 : 0;
  }
  // The toy sledge glides back and forth along its track.
  if (sledge.active) {
    const p = sledge.g.position;
    p.x += sledge.dir * R.sledge * dt;
    if (Math.abs(p.x) > SLEDGE_X) { p.x = Math.sign(p.x) * SLEDGE_X; sledge.dir *= -1; }
    sledge.g.rotation.y = sledge.dir > 0 ? 0 : Math.PI;
  } else {
    sledge.g.position.x += (-SLEDGE_X - 4 - sledge.g.position.x) * (1 - Math.exp(-dt * 2));
  }
  const gift = sledge.g.userData.gift;
  if (sledge.giftOff >= 0) {
    const t = now - sledge.giftOff;
    gift.position.y = 0.3 + Math.max(0, t * 6 - t * t * 9);
    gift.rotation.y = t * 10;
    gift.scale.setScalar(t < 0.6 ? 1 : Math.max(0.01, 1 - (t - 0.6) * 3));
    if (t > 2.2) { sledge.giftOff = -1; gift.scale.setScalar(1); gift.rotation.y = 0; gift.position.y = 0.3; sfx.pop(); }
  }
  // Gold star hovers over its target; it moves on after a while.
  if (playing && (!starOn || now > starUntil || (starOn.kind === 'snowman' && !starOn.hatOn) || (starOn === sledge && sledge.giftOff >= 0))) moveStar(false);
  goldStar.visible = playing && !!starOn;
  if (goldStar.visible) {
    starPos(starOn, goldStar.position);
    goldStar.position.y += Math.sin(now * 3) * 0.1;
    goldStar.rotation.y = now * 3;
  }
}

// ---------------------------------------------------------------- mascots
const birdGoal = new THREE.Vector3();
function updateConure(dt) {
  const g = conure.group;
  let face;
  if (playing && starOn) {
    starPos(starOn, birdGoal).add(tmp.set(0.75, -0.2, 0.3));
    face = -0.3;
  } else {
    birdGoal.copy(perch);
    face = -0.4;
  }
  const dx = birdGoal.x - g.position.x;
  const dist = g.position.distanceTo(birdGoal);
  g.position.lerp(birdGoal, 1 - Math.exp(-dt * 3.5));
  conure.set('fly', dist > 0.25 || (playing && !!starOn));
  const want = dist > 0.6 ? (Math.abs(dx) > 0.2 ? Math.sign(dx) * 1.2 : Math.PI) : face;
  g.rotation.y += (want - g.rotation.y) * (1 - Math.exp(-dt * 6));
}

function turnTo(g, want, dt, rate) {
  const diff = Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y));
  g.rotation.y += diff * (1 - Math.exp(-dt * rate));
}

function updateDog(dt) {
  const g = dog.group;
  if (fetch.state === 'sniff' && now > fetch.until) {
    fetch.state = 'back';
    dogBall.visible = true;
    if (fetch.splat) fetch.splat.born = -99;
  }
  const goal = fetch.state === 'out' ? fetch.to : fetch.state === 'back' ? DOG_HOME : null;
  if (!goal) {
    dog.set('run', false);
    if (fetch.state === 'home') turnTo(g, DOG_FACE, dt, 5);
    return;
  }
  const d = tmp.copy(goal).sub(g.position).setY(0);
  const len = d.length();
  if (len < 0.15) {
    dog.set('run', false);
    if (fetch.state === 'out') { fetch.state = 'sniff'; fetch.until = now + 0.5; dog.play('wag', now); }
    else {
      fetch.state = 'home';
      dogBall.visible = false;
      dog.play('hop', now);
      if (Math.random() < 0.5) woof(pick(['Woof!', 'Got it!', 'Again!']));
    }
    return;
  }
  dog.set('run', true);
  g.position.addScaledVector(d.normalize(), Math.min(len, 7 * dt));
  turnTo(g, Math.atan2(d.x, d.z), dt, 12);
}

// ---------------------------------------------------------------- rounds
function setupRound(i) {
  roundIx = i;
  const R = ROUNDS[i];
  timeLeft = R.time;
  roundScore = 0;
  throws = 0;
  hits = 0;
  streak = 0;
  bestStreak = 0;
  cooldown = 0;
  windGoal = 0;
  windNext = 0;
  timers = [];
  sledge.active = R.sledge > 0;
  if (sledge.active) { sledge.g.position.x = -SLEDGE_X; sledge.dir = 1; }
  cutouts.forEach((c, k) => { c.up = false; c.next = now + 0.8 + k * 0.6; });
  starOn = null;
  $('wind').hidden = true;
  $('time-stat').classList.remove('low');
  hud();
}

function begin() {
  playing = true;
  $('hud').hidden = false;
  if (ROUNDS[roundIx].wind) newWind();
  showWind();
  say(roundIx === 0 ? 'Flick up to throw!' : `${ROUNDS[roundIx].name}!`);
  sfx.whistle();
  lastTick = Math.ceil(timeLeft);
}

function newWind() {
  windGoal = (windGoal > 0 ? -1 : windGoal < 0 ? 1 : (Math.random() < 0.5 ? -1 : 1)) * rand(1.4, 3.6);
  windNext = now + 10;
  showWind();
  later(1.8, () => playing && say(windGoal < 0 ? 'Wind blowing left!' : 'Wind blowing right!', 'warn'));
}

const STAR_SVG = '<svg viewBox="0 0 24 24" width="46" height="46"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor" stroke="#b07a1a" stroke-width="1.2" stroke-linejoin="round"/></svg>';

function roundDone() {
  playing = false;
  drag.on = false;
  guide.visible = false;
  windGoal = 0;
  $('wind').hidden = true;
  $('time-stat').classList.remove('low');
  sfx.whistle();
  later(0.6, () => {
    sfx.roundDone();
    dog.play('hop', now);
    dog.play('pant', now);
    woof('Woof woof!');
    conure.play('flap', now);
    say('Time\'s up!');
  });
  const R = ROUNDS[roundIx];
  const stars = R.stars.filter((s) => roundScore >= s).length;
  const last = roundIx === ROUNDS.length - 1;
  if (last && score > best) {
    best = score;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch {}
  }
  later(1.8, () => {
    $('done-title').textContent = last ? 'Snowball champion!' : `${R.name} done!`;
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
    $('d-hits').textContent = `${hits}/${throws}`;
    $('d-streak').textContent = bestStreak;
    $('d-score').textContent = roundScore;
    $('d-note').textContent = stars === 3 ? 'Three stars!' : `Score ${R.stars[stars]} in this round for ${stars === 2 ? 'the third' : 'another'} star.`;
    $('d-best').textContent = last ? (score >= best ? `Total ${score}: new best!` : `Total ${score}. Best: ${best}`) : `Total so far: ${score}`;
    $('next').textContent = last ? 'Play again' : `Next: ${ROUNDS[roundIx + 1].name}`;
    $('done').hidden = false;
  });
}

function startGame() {
  score = 0;
  setupRound(0);
  begin();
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
  else { setupRound(roundIx + 1); begin(); }
});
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
if (best) $('best-title').textContent = `Best score: ${best}`;

// ---------------------------------------------------------------- camera
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // Keep the middle of the garden in view on narrow phones.
  const dist = CAM_POS.distanceTo(CAM_LOOK);
  const vfov = 2 * Math.atan(3.4 / dist / camera.aspect);
  camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vfov), 38, 58);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- loop
const clock = new THREE.Timer();
renderer.setAnimationLoop(() => {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  now = clock.getElapsed();
  runTimers();

  if (playing) {
    timeLeft -= dt;
    const sec = Math.ceil(timeLeft);
    if (sec !== lastTick) {
      lastTick = sec;
      if (sec <= 5 && sec > 0) { sfx.tick(); $('time-stat').classList.add('low'); }
      hud();
    }
    if (ROUNDS[roundIx].wind && now > windNext) newWind();
    if (timeLeft <= 0) { timeLeft = 0; hud(); roundDone(); }
  }
  wind += (windGoal - wind) * (1 - Math.exp(-dt * 2));

  cooldown -= dt;
  hand.visible = playing && cooldown <= 0;
  if (hand.visible) {
    const lift = drag.on ? THREE.MathUtils.clamp((drag.y0 - drag.y) / innerHeight, 0, 0.3) : 0;
    const side = drag.on ? THREE.MathUtils.clamp((drag.x - drag.x0) / innerWidth, -0.2, 0.2) : 0;
    hand.position.set(HAND.x + side, HAND.y - 0.12 + lift * 0.5 + Math.sin(now * 3) * 0.015, HAND.z);
  }
  updateGuide();
  updateBalls(dt);
  updateTargets(dt);
  updateConure(dt);
  updateDog(dt);
  conure.update(now);
  dog.update(now);
  puffs.update(dt);
  sparks.update(dt);

  for (const s of splats) {
    const age = now - s.born;
    s.m.material.opacity = age < 4 ? 0.7 * Math.min(1, 4 - age) : 0;
  }
  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3 + 1] -= dt * (0.8 + (i % 7) * 0.08);
    flakePos[i * 3] += dt * (wind * 0.6 + Math.sin(now + i) * 0.2);
    if (flakePos[i * 3 + 1] < 0) { flakePos[i * 3 + 1] = 12; flakePos[i * 3] = (Math.random() - 0.5) * 30; }
    if (flakePos[i * 3] > 15) flakePos[i * 3] -= 30;
    if (flakePos[i * 3] < -15) flakePos[i * 3] += 30;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  // Windsock points downwind; it droops when calm.
  const ws = Math.min(1, Math.abs(wind) / 3);
  windsock.swivel.rotation.y = wind < 0 ? Math.PI : 0;
  windsock.cone.rotation.z = -(1 - ws) * 1.2 + Math.sin(now * 6) * 0.05 * ws;
  windsock.cone.rotation.x = Math.sin(now * 4) * 0.1;

  if (now > bubbleUntil) bubble.classList.remove('show');
  if (now > barkUntil) bark.classList.remove('show');
  place(bubble, conure.group.position.clone().add(new THREE.Vector3(0, 0.85, 0)));
  place(bark, dog.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)));

  renderer.render(scene, camera);
});

// Test hooks.
window.__game = {
  start: () => $('start').click(),
  throwAt(x, y, z) {
    // Aims straight at a point (for testing): solves the launch speed at the fixed angle.
    const range = Math.hypot(x - HAND.x, z - HAND.z);
    const c = Math.cos(LAUNCH_ANGLE), drop = HAND.y - y;
    const v = Math.sqrt((GRAVITY * range * range) / (2 * c * c * (range * Math.tan(LAUNCH_ANGLE) + drop)));
    const d = new THREE.Vector3(x - HAND.x, 0, z - HAND.z).normalize().multiplyScalar(v * c).setY(v * Math.sin(LAUNCH_ANGLE));
    cooldown = 0;
    throwBall(d);
  },
  flick(dx, up) { cooldown = 0; throwBall(aimFrom(dx, up)); },
  aim(dx, up) { Object.assign(drag, { on: true, id: -2, x0: 200, y0: 700, x: 200 + dx, y: 700 - up }); },
  end() { timeLeft = 0.01; },
  round(i) { $('title').hidden = true; $('done').hidden = true; setupRound(i); begin(); },
  get state() { return { snowmen, cutouts, sledge, starOn, fetch }; },
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, score, hits, throws, roundIx, timeLeft: +timeLeft.toFixed(1), errors: window.__errors })
};
