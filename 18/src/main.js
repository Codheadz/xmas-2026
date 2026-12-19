// Toy Factory Dash: Remi hops across Santa's toy factory floor on Christmas Eve.
// Lanes are made as Remi goes. Everything that moves is a function of game
// time T, so hazards can be checked now or in the future (the demo player uses that).
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import {
  ELF_LOOKS, makeCar, CAR_COLORS, makeTrain, makeTrolley, makeBelt, makeCrate, makeBlocker, BLOCKERS,
  makeBow, makeBell, createSweeper, laneFloor, createRailDressing, createPressLane, createPaintLane,
  bakeTree, COLS, VAT_Y
} from './factory.js';
import { initAudio, playMusic, setMusic, setSfx, sfx } from './audio.js';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(e.message));

const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
const W = 12;          // movers wrap round at ±W
const HOP = 0.17;      // seconds per hop
const MAX_HEARTS = 3;
const BEST_KEY = 'toyFactoryDash.best';
const wrapX = (x) => ((((x + W) % (2 * W)) + 2 * W) % (2 * W)) - W;
const mod = (a, n) => ((a % n) + n) % n;
const rand = Math.random;
const pick = (a) => a[Math.floor(rand() * a.length)];

// ------------------------------------------------------------ renderer and scene
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.prepend(renderer.domElement);

const BG = 0x2a1c2e;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 14, 27);
scene.add(new THREE.HemisphereLight(0xfff0e0, 0x6a4a5a, 1.6));
const sun = new THREE.DirectionalLight(0xffe8c8, 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -10, far: 40 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);

// ------------------------------------------------------------ Remi, Gus and the sweeper
const dog = createDog();
bakeTree(dog.group, { shadows: true });
const remiMats = [];
dog.group.traverse((o) => {
  if (o.isMesh && o.material.isMeshToonMaterial) { o.material = o.material.clone(); remiMats.push([o.material, o.material.color.clone()]); }
});
dog.group.scale.setScalar(0.62);
const remiRoot = new THREE.Group();
remiRoot.add(dog.group);
scene.add(remiRoot);

const bird = createConure();
bakeTree(bird.group);
bird.group.scale.setScalar(0.7);
bird.group.rotation.y = Math.PI;
bird.set('fly', true);
scene.add(bird.group);

const sweeper = createSweeper();
sweeper.group.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) o.castShadow = true; });
scene.add(sweeper.group);

// glitter splash
const SPLASH_N = 60;
const splashGeo = new THREE.BufferGeometry();
const splashPos = new Float32Array(SPLASH_N * 3), splashVel = new Float32Array(SPLASH_N * 3);
splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
splashGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPLASH_N * 3).map((_, i) => [1, 0.85, 1, 1, 0.9, 0.4, 0.6, 1, 1][i % 9]), 3));
const splash = new THREE.Points(splashGeo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, depthWrite: false }));
splash.visible = false; splash.frustumCulled = false;
scene.add(splash);
let splashT = 0;
function burst(x, y, z) {
  for (let i = 0; i < SPLASH_N; i++) {
    splashPos.set([x, y, z], i * 3);
    const a = rand() * Math.PI * 2, r = 0.5 + rand() * 1.6;
    splashVel.set([Math.cos(a) * r, 2 + rand() * 3, Math.sin(a) * r], i * 3);
  }
  splash.visible = true; splashT = 1;
}

// ------------------------------------------------------------ pools
const pools = new Map();
function take(key, build) { const p = pools.get(key); return p && p.length ? p.pop() : build(); }
function give(key, obj) {
  obj.removeFromParent();
  if (!pools.has(key)) pools.set(key, []);
  pools.get(key).push(obj);
}

// ------------------------------------------------------------ lanes
const lanes = new Map();
let genRow = -5, queue = [], lastRoadDir = 1, lastVatDir = 1, lastBellRow = 0, lastSeg = '';
const difficulty = (row) => Math.min(1, Math.max(0, row / 160));

function queueSegment(row) {
  const d = difficulty(row);
  const opts = [['road', 3]];
  if (row > 5) opts.push(['vat', 2.2]);
  if (row > 10) opts.push(['rail', 1.3]);
  if (row > 16) opts.push(['press', 1.4]);
  if (row > 22) opts.push(['paint', 1.4]);
  const choices = opts.filter(([t]) => t !== lastSeg || opts.length === 1);
  let r = rand() * choices.reduce((n, [, w]) => n + w, 0), type = choices[0][0];
  for (const [t, w] of choices) { if ((r -= w) < 0) { type = t; break; } }
  lastSeg = type;
  const n = type === 'road' ? 1 + Math.floor(rand() * (1.6 + d * 2.5))
    : type === 'vat' ? 1 + Math.floor(rand() * (1.5 + d * 2))
    : type === 'rail' ? 1 + (rand() < 0.2 + d * 0.4)
    : 1 + (rand() < d * 0.5);
  for (let i = 0; i < n; i++) queue.push(type);
  // a resting lane between segments, sometimes skipped later on
  if (!(d > 0.4 && rand() < 0.25 && type !== 'vat')) queue.push('bench');
}

function nextType(row) {
  if (row <= 2) return 'bench';
  if (!queue.length) queueSegment(row);
  return queue.shift();
}

function moverX(m, t) { return wrapX(m.base + m.lane.speed * m.lane.dir * t); }

function makeLane(row) {
  const type = nextType(row);
  const d = difficulty(row);
  const z = -row;
  const lane = { row, type, z, objs: [], movers: [], blockers: new Set(), pickups: new Map(), speed: 0, dir: 1 };
  const own = (key, obj) => { lane.objs.push([key, obj]); scene.add(obj); return obj; };
  const floor = own('floor-' + type, take('floor-' + type, () => laneFloor(type)));
  floor.position.z = z;

  if (type === 'road') {
    lane.dir = lastRoadDir = rand() < 0.7 ? -lastRoadDir : lastRoadDir;
    const trolley = row > 4 && rand() < 0.3;
    lane.kind = trolley ? 'trolley' : 'car';
    lane.speed = trolley ? 0.8 + rand() * 0.4 + d * 0.6 : 1.5 + rand() * 1.1 + d * 1.8;
    const len = trolley ? 1.75 : 1.5;
    const n = Math.min(5, 2 + Math.floor(rand() * 2 + d * 1.6 + (row > 30 ? 0.5 : 0)));
    const seg = (2 * W) / n;
    const colour = Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const key = trolley ? 'trolley' : 'car' + ((colour + i) % 4);
      const obj = own(key, take(key, () => (trolley ? makeTrolley(ELF_LOOKS[Math.floor(rand() * 3)], Math.floor(rand() * 50)) : makeCar(CAR_COLORS[(colour + i) % 4]))));
      obj.rotation.y = lane.dir < 0 ? Math.PI : 0;
      obj.position.set(0, 0, z);
      lane.movers.push({ obj, lane, len, base: -W + i * seg + rand() * Math.max(0, seg - len - 2.4) });
    }
  } else if (type === 'rail') {
    lane.dir = rand() < 0.5 ? 1 : -1;
    const n = 2 + Math.floor(rand() * 2);
    const dress = own('raild', take('raild', () => { const r = createRailDressing(); r.group.userData.api = r; return r.group; }));
    dress.position.z = z;
    dress.scale.x = lane.dir;  // signal on the side the train comes from
    lane.dress = dress.userData.api;
    const train = own('train' + n, take('train' + n, () => makeTrain(n, Math.floor(rand() * 9))));
    train.rotation.y = lane.dir < 0 ? Math.PI : 0;
    train.position.z = z;
    lane.train = train;
    lane.back = -(2.91 + (n - 1) * 1.8); lane.front = 1.25;
    lane.speed = 11 + d * 5;
    lane.travel = (2 * W + 4 + lane.front - lane.back) / lane.speed;
    lane.period = lane.travel + 3.2 + rand() * 3 - d * 1.2;
    lane.off = rand() * lane.period;
  } else if (type === 'vat') {
    lane.dir = lastVatDir = -lastVatDir;
    const crates = rand() < 0.3;
    lane.speed = (crates ? 0.7 : 0.8) + rand() * 0.5 + d * 0.7;
    let cursor = -W + rand() * 2;
    while (cursor < W - 2) {
      if (crates) {
        const k = 2 + Math.floor(rand() * (d > 0.5 ? 2 : 3));
        for (let i = 0; i < k; i++) {
          const obj = own('crate', take('crate', makeCrate));
          obj.position.set(0, VAT_Y + 0.2, z);
          lane.movers.push({ obj, lane, len: 1, base: cursor + 0.5 + i, top: VAT_Y + 0.45, y: VAT_Y + 0.2, bob: rand() * 6 });
        }
        cursor += k + 1.3 + rand() * (1 + d * 1.3);
      } else {
        const len = 2 + Math.floor(rand() * (d > 0.5 ? 2 : 3));
        const obj = own('belt' + len, take('belt' + len, () => makeBelt(len)));
        obj.rotation.y = lane.dir < 0 ? Math.PI : 0;
        obj.position.set(0, VAT_Y + 0.1, z);
        lane.movers.push({ obj, lane, len, base: cursor + len / 2, top: VAT_Y + 0.21, y: VAT_Y + 0.1, bob: rand() * 6 });
        cursor += len + 1.2 + rand() * (1.2 + d * 1.2);
      }
    }
  } else if (type === 'press') {
    const p = own('press', take('press', () => { const api = createPressLane(); api.group.userData.api = api; return api.group; }));
    p.position.z = z;
    lane.press = p.userData.api;
    lane.press.configure({ period: 2.8 - d * 0.6 + rand() * 0.4, wave: 0.15 + rand() * 0.5, offset: rand() * 5 });
  } else if (type === 'paint') {
    const c = Math.floor(rand() * 3);
    const p = own('paint' + c, take('paint' + c, () => {
      const api = createPaintLane({ color: [0xff6fb0, 0x59c46a, 0x4f9ee8][c] }); api.group.userData.api = api; return api.group;
    }));
    p.position.z = z;
    lane.paint = p.userData.api;
    lane.paint.configure({ speed: 0.45 + rand() * 0.3 + d * 0.35, offset: rand() * 10, sprayOn: 1.4 + d * 0.6, sprayOff: 1.0 - d * 0.3 });
  } else if (type === 'bench') {
    if (row < 3) {
      for (const c of [-4, 4, row % 2 ? -3 : 3]) if (rand() < 0.7 || row === 1) lane.blockers.add(c);
    } else {
      const n = Math.floor(rand() * (2.2 + d * 1.5));
      while (lane.blockers.size < Math.min(3, n)) lane.blockers.add(Math.floor(rand() * (2 * COLS + 1)) - COLS);
    }
    for (const c of lane.blockers) {
      const kind = pick(BLOCKERS), v = Math.floor(rand() * 3);
      const obj = own('blk-' + kind + v, take('blk-' + kind + v, () => makeBlocker(kind, v)));
      obj.position.set(c, 0, z);
      obj.rotation.y = (rand() - 0.5) * 0.3;
    }
  }
  // pick-ups on the safer lanes
  if ((type === 'bench' || type === 'road') && row > 3 && rand() < 0.32) {
    const free = [];
    for (let c = -COLS + 1; c <= COLS - 1; c++) if (!lane.blockers.has(c)) free.push(c);
    const c = pick(free);
    const bell = row - lastBellRow > 30 && rand() < 0.45;
    if (bell) lastBellRow = row;
    const obj = own(bell ? 'bell' : 'bow', take(bell ? 'bell' : 'bow', bell ? makeBell : makeBow));
    obj.position.set(c, 0.42, z);
    obj.visible = true;
    lane.pickups.set(c, { obj, kind: bell ? 'bell' : 'bow' });
  }
  lanes.set(row, lane);
  return lane;
}

function dropLane(lane) {
  for (const [key, obj] of lane.objs) give(key, obj);
  lanes.delete(lane.row);
}

function trainOrigin(lane, t) {
  const u = mod(t + lane.off, lane.period);
  return { u, origin: -W - 2 - lane.front + u * lane.speed, on: u < lane.travel };
}

// ------------------------------------------------------------ hazards (also used by the demo player)
/** What would happen to Remi standing at (row, x) at time t: null if safe. */
function hazardAt(row, x, t, hopping = false) {
  const lane = lanes.get(row);
  if (!lane) return null;
  if (lane.type === 'road') {
    for (const m of lane.movers) if (Math.abs(x - moverX(m, t)) < m.len / 2 + 0.28) return 'car';
  } else if (lane.type === 'rail') {
    const { origin, on } = trainOrigin(lane, t);
    const lx = x * lane.dir;
    if (on && lx > origin + lane.back - 0.3 && lx < origin + lane.front + 0.3) return 'train';
  } else if (lane.type === 'press') {
    if (!hopping && lane.press.down(Math.round(x), t)) return 'press';
  } else if (lane.type === 'paint') {
    if (lane.paint.hits(x, t)) return 'paint';
  }
  return null;
}
function floaterAt(lane, x, t) {
  for (const m of lane.movers) {
    const mx = moverX(m, t);
    if (Math.abs(x - mx) <= m.len / 2 + 0.12) {
      const j = Math.max(0, Math.min(m.len - 1, Math.round(x - mx + (m.len - 1) / 2)));
      return { m, off: j - (m.len - 1) / 2 };
    }
  }
  return null;
}

// ------------------------------------------------------------ game state
const remi = {};
let state = 'title'; // title | play | paused | over
let T = 0, hearts = MAX_HEARTS, bows = 0, maxRow = 0, sweepRow = -5;
let best = +(localStorage.getItem(BEST_KEY) || 0);
let camX = 0, camZ = 0;

function resetRemi() {
  Object.assign(remi, {
    row: 0, x: 0, y: 0, facing: Math.PI, hop: null, ride: null, queued: null,
    inv: 0, tint: null, tintUntil: 0, spinUntil: 0, flatUntil: 0, fall: null, dead: false, landT: -1, bumpT: -1
  });
}

function resetWorld() {
  for (const lane of [...lanes.values()]) dropLane(lane);
  genRow = -5; queue = []; lastBellRow = 0; lastSeg = '';
  T = 0; hearts = MAX_HEARTS; bows = 0; maxRow = 0; sweepRow = -5;
  resetRemi();
  ensureLanes();
  camX = 0; camZ = 0;
  updateHud();
}

function ensureLanes() {
  while (genRow <= remi.row + 22) makeLane(genRow++);
  for (const lane of [...lanes.values()]) if (lane.row < Math.min(remi.row, camZ) - 9) dropLane(lane);
}

const score = () => maxRow + bows * 5;

// ------------------------------------------------------------ moving Remi
const laneTop = (lane) => (lane && lane.type === 'vat' ? VAT_Y + 0.21 : 0);

function canHop(dx, dz, forced = false) {
  const row = remi.row + dz;
  const lane = lanes.get(row);
  if (!lane) return null;
  const onVat = lane.type === 'vat';
  const x = onVat ? remi.x + dx : Math.round(remi.x + dx);
  if (Math.abs(Math.round(x)) > COLS) return null;
  if (!forced && row < sweepRow + 0.9) return null;
  if (lane.blockers.has(Math.round(x))) return null;
  return { row, x };
}

function hop(dx, dz, forced = false) {
  if (remi.dead || remi.fall) return;
  if (remi.hop) { if (!forced) remi.queued = [dx, dz]; return; }
  remi.facing = dz > 0 ? Math.PI : dz < 0 ? 0 : dx < 0 ? -Math.PI / 2 : Math.PI / 2;
  const target = canHop(dx, dz, forced);
  if (!target) { remi.bumpT = T; sfx.tap(); return; }
  remi.hop = { t0: T, x0: remi.x, y0: remi.y, z0: -remi.row, x1: target.x, z1: -target.row, row: target.row, y1: laneTop(lanes.get(target.row)) };
  remi.ride = null;
  sfx.pop();
}

function land() {
  const h = remi.hop;
  remi.hop = null;
  remi.row = h.row; remi.x = h.x1; remi.y = h.y1;
  remi.landT = T;
  const lane = lanes.get(remi.row);
  if (lane.type === 'vat') {
    const f = floaterAt(lane, remi.x, T);
    if (f) { remi.ride = f; remi.y = f.m.top; }
    else return fall();
  }
  const p = lane.pickups.get(Math.round(remi.x));
  if (p && p.obj.visible) {
    p.obj.visible = false;
    if (p.kind === 'bow') { bows++; sfx.collect(); popStat('bows-stat'); }
    else {
      sfx.jingle(8);
      if (hearts < MAX_HEARTS) { hearts++; say('Extra heart!'); } else { bows += 3; say('Jingle!'); }
      bird.play('flap', T);
    }
  }
  if (remi.row > maxRow) {
    maxRow = remi.row;
    if (maxRow % 25 === 0) { say(`${maxRow} rows!`); setTimeout(() => sfx.bark(2), 250); bird.play('bob', T); dog.play('wag', T); }
  }
  updateHud();
  if (remi.queued) { const q = remi.queued; remi.queued = null; hop(...q); }
}

function hurt(kind) {
  if (remi.inv > 0 || remi.dead) return;
  hearts--;
  remi.inv = 1.8;
  if (kind === 'car' || kind === 'train') { remi.spinUntil = T + 0.6; sfx.crash(); }
  if (kind === 'press') { remi.flatUntil = T + 0.7; sfx.thud(); setTimeout(() => sfx.boing(), 200); }
  if (kind === 'paint') {
    const lane = lanes.get(remi.row);
    remi.tint = new THREE.Color(lane?.paint?.color ?? 0xff6fb0); remi.tintUntil = T + 2.2; sfx.splat();
  }
  sfx.bark(1);
  say({ car: 'Ouch!', train: 'Toot toot!', press: 'Squish!', paint: 'Painted pup!', glitter: 'Sparkly!' }[kind] ?? 'Ouch!', true);
  updateHud();
  if (hearts <= 0) die();
}

function fall() {
  remi.ride = null; remi.hop = null; remi.queued = null;
  remi.fall = { t0: T, x: remi.x, z: -remi.row };
  burst(remi.x, VAT_Y, -remi.row);
  sfx.splat(); sfx.sparkle(6);
  if (remi.inv > 0) remi.inv = Math.max(remi.inv, 1.2);
  else hurt('glitter');
}

function finishFall() {
  remi.fall = null;
  if (remi.dead) return;
  // back to the nearest bench lane that the sweeper hasn't reached
  let spot = null;
  for (let k = 0; k < 12 && !spot; k++) {
    for (const r of [remi.row - k, remi.row + k]) {
      const lane = lanes.get(r);
      if (!lane || lane.type !== 'bench' || r < sweepRow + 1.5) continue;
      const cols = [];
      for (let c = -COLS; c <= COLS; c++) if (!lane.blockers.has(c)) cols.push(c);
      cols.sort((a, b) => Math.abs(a - remi.x) - Math.abs(b - remi.x));
      if (cols.length) { spot = { row: r, x: cols[0] }; break; }
    }
  }
  if (!spot) spot = { row: remi.row + 1, x: 0 };
  remi.row = spot.row; remi.x = spot.x; remi.y = 0;
  sweepRow = Math.min(sweepRow, remi.row - 3);
  remi.inv = Math.max(remi.inv, 1.4);
  remi.landT = T;
}

function die() {
  remi.dead = true;
  remi.inv = 0;
  sfx.hush();
  playMusic(null);
  const s = score();
  const newBest = s > best;
  if (newBest) { best = s; localStorage.setItem(BEST_KEY, best); }
  setTimeout(() => {
    state = 'over';
    document.getElementById('o-rows').textContent = maxRow;
    document.getElementById('o-bows').textContent = bows;
    document.getElementById('o-score').textContent = s;
    document.getElementById('o-best').textContent = newBest ? '🎉 New best score!' : `Best: ${best}`;
    document.getElementById('over-title').textContent = maxRow >= 100 ? 'What a shift!' : maxRow >= 40 ? 'Great hopping!' : 'Shift over!';
    show('over');
    if (DEMO) setTimeout(() => start(), 1500);
  }, 1400);
}

// ------------------------------------------------------------ Gus's speech bubble
const bubble = document.getElementById('bubble');
let bubbleUntil = 0, lastSay = -9, saidFor = '';
function say(text, warn = false) {
  bubble.textContent = text;
  bubble.classList.toggle('warn', warn);
  bubble.classList.add('show');
  bubbleUntil = T + 1.3;
  lastSay = T;
  if (!warn) sfx.squawk();
}
function coach() {
  if (remi.hop || remi.fall || T - lastSay < 1.6) return;
  const next = lanes.get(remi.row + 1);
  if (!next) return;
  const key = (w) => `${next.row}:${w}`;
  const c = Math.round(remi.x);
  if (sweepRow > remi.row - 1.8 && saidFor !== `sweep${remi.row}`) { saidFor = `sweep${remi.row}`; say('Behind you!', true); return; }
  if (next.type === 'press') {
    if (next.press.down(c, T - 0.2) && !next.press.down(c, T) && saidFor !== key('now')) { saidFor = key('now'); say('Now!'); }
  } else if (next.type === 'rail') {
    const { u, on } = trainOrigin(next, T);
    if (!on && u > next.period - 1.8 && saidFor !== key('train')) { saidFor = key('train'); say('Train coming!', true); sfx.chime(1); }
  } else if (next.type === 'paint') {
    if (!next.paint.spraying(T) && next.paint.spraying(T - 0.2) && saidFor !== key('now')) { saidFor = key('now'); say('Now!'); }
  }
}

// ------------------------------------------------------------ HUD and screens
const heartsEl = document.getElementById('hearts');
let shownHearts = -1;
function updateHud() {
  if (shownHearts !== hearts) {
    const gained = shownHearts >= 0 && hearts > shownHearts;
    heartsEl.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) =>
      `<span class="${i < hearts ? (gained && i === hearts - 1 ? 'gain' : '') : 'lost'}">❤️</span>`).join('');
    shownHearts = hearts;
  }
  document.getElementById('bows').textContent = bows;
  document.getElementById('score').textContent = score();
}
function popStat(id) { const el = document.getElementById(id); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function show(id) {
  for (const s of ['title', 'over', 'paused']) document.getElementById(s).hidden = s !== id;
  document.getElementById('hud').hidden = id === 'title';
}
function bestLine() { document.getElementById('best-title').textContent = best ? `Best score: ${best}` : ''; }

function start() {
  initAudio();
  resetWorld();
  state = 'play';
  show(null);
  playMusic('play');
  say("Let's go, Remi!");
}

document.getElementById('start').addEventListener('click', start);
document.getElementById('again').addEventListener('click', start);
document.getElementById('resume').addEventListener('click', () => { state = 'play'; show(null); initAudio(); });
const muteBtn = document.getElementById('mute');
let muted = localStorage.getItem('toyFactoryDash.muted') === '1';
function applyMute() {
  setMusic(!muted); setSfx(!muted);
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off');
}
muteBtn.addEventListener('click', (e) => { e.stopPropagation(); muted = !muted; localStorage.setItem('toyFactoryDash.muted', muted ? '1' : '0'); initAudio(); applyMute(); });
applyMute();
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !DEMO) { state = 'paused'; show('paused'); } });

// ------------------------------------------------------------ input
let down = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .card')) return;
  if (state === 'title') { initAudio(); playMusic('title'); }
  down = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
stage.addEventListener('pointerup', (e) => {
  if (!down || down.id !== e.pointerId) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  down = null;
  if (state !== 'play') return;
  if (Math.hypot(dx, dy) < 22) return hop(0, 1);
  if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 1 : -1, 0);
  else hop(0, dy < 0 ? 1 : -1);
});
stage.addEventListener('pointercancel', () => { down = null; });
addEventListener('keydown', (e) => {
  if (state !== 'play') { if ((e.key === 'Enter' || e.key === ' ') && (state === 'title' || state === 'over')) { e.preventDefault(); start(); } return; }
  const k = e.key.toLowerCase();
  const move = { arrowup: [0, 1], w: [0, 1], ' ': [0, 1], arrowdown: [0, -1], s: [0, -1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
  if (move) { e.preventDefault(); if (!e.repeat) hop(...move); }
});

// ------------------------------------------------------------ demo player (?demo) for testing
function safeOver(row, x, t0, t1) {
  const lane = lanes.get(row);
  if (!lane) return false;
  if (lane.blockers.has(Math.round(x)) || Math.abs(Math.round(x)) > COLS) return false;
  if (lane.type === 'vat') {
    const f = floaterAt(lane, x, t0);
    if (!f) return false;
    for (let t = t0; t <= t1 + 0.6; t += 0.05) if (Math.abs(moverX(f.m, t) + f.off) > COLS + 0.2) return false;
    return true;
  }
  for (let t = t0; t <= t1; t += 0.04) if (hazardAt(row, x, t)) return false;
  return true;
}
let demoWait = 0;
function demoThink() {
  if (remi.hop || remi.fall || remi.dead || T < demoWait) return;
  const tryMove = (dx, dz) => {
    const tg = canHop(dx, dz);
    if (!tg) return false;
    return safeOver(tg.row, tg.x, T + HOP * 0.4, T + HOP + 0.45);
  };
  const here = lanes.get(remi.row);
  const stay = here.type === 'vat'
    ? !!remi.ride && Math.abs(moverX(remi.ride.m, T + 0.8) + remi.ride.off) < COLS + 0.2
    : safeOver(remi.row, remi.x, T, T + 0.45);
  const sweepClose = sweepRow > remi.row - 1.2;
  const toward = remi.x > 0 ? -1 : 1;
  if (tryMove(0, 1)) return hop(0, 1);
  if (!stay || sweepClose || rand() < 0.02) {
    for (const [dx, dz] of [[toward, 0], [-toward, 0], [0, -1]]) if (tryMove(dx, dz)) return hop(dx, dz);
  }
  demoWait = T + 0.05;
}

// ------------------------------------------------------------ loop
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 50 : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

resetWorld();
show('title');
bestLine();
if (DEMO) start();

let last = performance.now();
const v3 = new THREE.Vector3();
let beltScroll = 0, beltTopMat = null;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (state !== 'paused') T += dt;
  const playing = state === 'play';

  if (playing && !remi.dead) {
    if (DEMO) demoThink();
    if (remi.hop && (T - remi.hop.t0) / HOP >= 1) land();
    // riding a belt or crate
    if (remi.ride && !remi.hop) {
      remi.x = moverX(remi.ride.m, T) + remi.ride.off;
      if (Math.abs(remi.x) > COLS + 0.6) fall();
    }
    if (remi.fall && T - remi.fall.t0 > 0.7) finishFall();
    // hazards
    if (!remi.fall) {
      let row = remi.row, x = remi.x, hopping = false;
      if (remi.hop) {
        const p = Math.min(1, (T - remi.hop.t0) / HOP);
        row = p < 0.5 ? remi.row : remi.hop.row;
        x = remi.hop.x0 + (remi.hop.x1 - remi.hop.x0) * p;
        hopping = p > 0.15 && p < 0.85;
      }
      const h = hazardAt(row, x, T, hopping);
      if (h) hurt(h);
    }
    remi.inv = Math.max(0, remi.inv - dt);
    // the floor sweeper creeps up from behind
    const d = difficulty(remi.row);
    sweepRow = Math.max(sweepRow + (0.4 + d * 0.45) * dt, remi.row - 5);
    sweepRow = Math.min(sweepRow, remi.row - 0.4);
    if (sweepRow >= remi.row - 0.45 && !remi.hop && !remi.fall && !remi.dead) {
      sfx.honk();
      let moved = false;
      for (const dx of [0, -1, 1, -2, 2, -3, 3]) { if (canHop(dx, 1, true)) { hop(dx, 1, true); moved = true; break; } }
      if (!moved) { remi.row += 1; remi.x = 0; }
      say('Beep beep!', true);
    }
    if (!remi.dead) coach();
    ensureLanes();
  }

  // lanes
  beltScroll += dt * 0.7;
  for (const lane of lanes.values()) {
    if (lane.row < camZ - 7 || lane.row > camZ + 21) continue;
    for (const m of lane.movers) {
      const x = moverX(m, T);
      m.obj.position.x = x;
      m.obj.visible = Math.abs(x) < W - 0.3;
      if (m.y !== undefined) m.obj.position.y = m.y + Math.sin(T * 2 + m.bob) * 0.025;
      if (m.obj.userData.key) m.obj.userData.key.rotation.x += dt * 5;
      if (m.obj.userData.elf) m.obj.userData.elf.update(T);
      if (!beltTopMat && m.obj.userData.top) beltTopMat = m.obj.userData.top.material;
    }
    if (lane.type === 'rail') {
      const { u, origin, on } = trainOrigin(lane, T);
      lane.train.visible = on;
      lane.train.position.x = origin * lane.dir;
      lane.train.userData.key.rotation.z += dt * 6;
      lane.dress.signal(on || u > lane.period - 1.8, T);
    }
    if (lane.press) lane.press.update(T);
    if (lane.paint) lane.paint.update(T);
    for (const p of lane.pickups.values()) if (p.obj.visible) {
      p.obj.rotation.y = T * 2.2;
      p.obj.position.y = 0.42 + Math.sin(T * 3 + lane.row) * 0.06;
    }
  }
  if (beltTopMat) beltTopMat.map.offset.y = -beltScroll;

  // Remi
  let rx = remi.x, rz = -remi.row, ry = remi.y, lift = 0, squash = 1;
  if (remi.hop) {
    const p = Math.min(1, (T - remi.hop.t0) / HOP);
    rx = remi.hop.x0 + (remi.hop.x1 - remi.hop.x0) * p;
    rz = remi.hop.z0 + (remi.hop.z1 - remi.hop.z0) * p;
    ry = remi.hop.y0 + (remi.hop.y1 - remi.hop.y0) * p;
    lift = Math.sin(Math.PI * p) * 0.4;
    squash = 1 + Math.sin(Math.PI * p) * 0.1;
  } else if (remi.landT >= 0 && T - remi.landT < 0.1) {
    squash = 1 - Math.sin(((T - remi.landT) / 0.1) * Math.PI) * 0.15;
  }
  if (remi.fall) {
    const p = (T - remi.fall.t0) / 0.7;
    rx = remi.fall.x; rz = remi.fall.z; ry = VAT_Y - Math.min(p, 1.2) * 0.8;
  }
  if (remi.flatUntil > T) squash = 0.35 + (1 - (remi.flatUntil - T) / 0.7) * 0.2;
  remiRoot.position.set(rx, ry + lift, rz);
  let yaw = remi.facing;
  if (remi.spinUntil > T) yaw += (remi.spinUntil - T) * 20;
  remiRoot.rotation.set(0, yaw, remi.dead && !remi.fall ? Math.PI / 2 : 0);
  if (remi.dead && !remi.fall) remiRoot.position.y = ry + 0.25;
  if (remi.bumpT >= 0 && T - remi.bumpT < 0.2) remiRoot.position.x += Math.sin((T - remi.bumpT) * 60) * 0.05;
  remiRoot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  dog.group.visible = !(remi.inv > 0 && !remi.dead && Math.floor(T * 12) % 2 === 0);
  const tintK = remi.tint && remi.tintUntil > T ? Math.min(1, (remi.tintUntil - T) * 1.5) * 0.85 : 0;
  for (const [m, c] of remiMats) { m.color.copy(c); if (tintK) m.color.lerp(remi.tint, tintK); }
  dog.set('pant', sweepRow > remi.row - 2 || remi.dead);
  dog.update(T, dt);

  // Gus flies ahead
  const gx = camX * 0.6 + 0.9, gz = -Math.max(remi.row, camZ - 0.5) - 2.3;
  bird.group.position.x += (gx - bird.group.position.x) * Math.min(1, dt * 3);
  bird.group.position.z += (gz - bird.group.position.z) * Math.min(1, dt * 3);
  bird.group.position.y = 1.45 + Math.sin(T * 2.2) * 0.1;
  bird.update(T, dt);

  // sweeper
  sweeper.group.position.set(0, 0, -sweepRow + 0.5);
  sweeper.group.visible = sweepRow > camZ - 6;
  sweeper.update(T, dt, playing ? 1 : 0.3);

  // splash
  if (splash.visible) {
    splashT -= dt;
    for (let i = 0; i < SPLASH_N; i++) {
      splashVel[i * 3 + 1] -= 9 * dt;
      for (let k = 0; k < 3; k++) splashPos[i * 3 + k] += splashVel[i * 3 + k] * dt;
    }
    splashGeo.attributes.position.needsUpdate = true;
    splash.material.opacity = Math.max(0, splashT);
    if (splashT <= 0) splash.visible = false;
  }

  // camera follows, never swinging far back
  const targetZ = Math.max(remi.row, camZ - 1.5);
  camZ += (targetZ - camZ) * Math.min(1, dt * 4);
  camX += (remi.x * 0.45 - camX) * Math.min(1, dt * 3);
  const portrait = camera.aspect < 0.8;
  if (portrait) { camera.position.set(camX + 1.6, 11, -camZ + 4.8); v3.set(camX + 0.2, 0, -camZ - 4.4); }
  else { camera.position.set(camX + 1.4, 8.5, -camZ + 5.6); v3.set(camX + 0.2, 0, -camZ - 3.0); }
  camera.lookAt(v3);
  sun.position.set(camX - 4, 12, -camZ + 4);
  sun.target.position.set(camX, 0, -camZ - 4);

  // bubble over Gus
  if (bubbleUntil > T) {
    v3.copy(bird.group.position); v3.y += 0.75; v3.project(camera);
    bubble.style.left = `${Math.max(70, Math.min(innerWidth - 70, (v3.x * 0.5 + 0.5) * innerWidth))}px`;
    bubble.style.top = `${(-v3.y * 0.5 + 0.5) * innerHeight}px`;
  } else bubble.classList.remove('show');

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = {
  get state() { return state; }, get T() { return T; }, remi, lanes, renderer, start, hop,
  get score() { return score(); }, get hearts() { return hearts; }, get maxRow() { return maxRow; },
  calls: () => renderer.info.render.calls
};
