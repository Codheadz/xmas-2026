// Untangle the Lights: a string of Christmas lights lies tangled on a snowy
// lawn at night. Drag the bulbs until no wires cross. A bulb lights up once
// none of its wires are crossed; light them all to win. The conure can carry
// a bulb to a better spot as a hint, and the dog cheers from the lawn's edge.
import * as THREE from 'three';
import { createDog, createConure, maker, toon } from './mascots3d.js';
import { LEVELS, makeGraph, scramble, analyse, bestMove, fitSolution } from './graph.js';
import { initAudio, startMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

const SAVE_KEY = 'xmas2026-16';
const TOUCH = 0.16;          // a bulb this close to a wire counts as tangled
const MAX_B = 24, MAX_E = 40;
const COLORS = [0xff3b3b, 0x35d65a, 0x3d8bff, 0xffd447, 0xff9326, 0xff5fc4];
const PITCH = THREE.MathUtils.degToRad(58);
const MARGIN = { top: 62, bottom: 112, side: 12 };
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
scene.background = new THREE.Color(0x16224a);
scene.add(new THREE.HemisphereLight(0xc4d2ff, 0x2a3460, 1.8));
const moon = new THREE.DirectionalLight(0xe4ecff, 1.1);
moon.position.set(-3, 8, 5);
scene.add(moon);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

// ---------------------------------------------------------------- scenery
const flat = (geo) => geo.rotateX(-Math.PI / 2);
const ground = new THREE.Mesh(flat(new THREE.PlaneGeometry(120, 120)), new THREE.MeshLambertMaterial({ color: 0x4d5f96 }));
ground.position.y = -0.03;
scene.add(ground);
const lawn = new THREE.Mesh(flat(new THREE.PlaneGeometry(1, 1)), new THREE.MeshLambertMaterial({ color: 0x7f93c6 }));
scene.add(lawn);

const part = maker(0x2a1608);
const POSTS = 120;
const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.42, 0.12).translate(0, 0.21, 0), toon(0x9a6330), POSTS);
const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.07, 0.17).translate(0, 0.45, 0), toon(0xffffff), POSTS);
scene.add(posts, caps);
const rails = [0, 1, 2, 3].map(() => {
  const m = part(new THREE.BoxGeometry(1, 0.06, 0.05), 0x9a6330, { outline: 0 });
  m.position.y = 0.28;
  scene.add(m);
  return m;
});

// Fir trees round the garden: one instanced mesh per layer.
const TREES = 26;
const treeTiers = [
  [new THREE.ConeGeometry(0.75, 1.1, 7).translate(0, 0.95, 0), 0x2f7d4b],
  [new THREE.ConeGeometry(0.58, 0.95, 7).translate(0, 1.5, 0), 0x2f7d4b],
  [new THREE.ConeGeometry(0.36, 0.55, 7).translate(0, 2.05, 0), 0xf4f8ff],
  [new THREE.CylinderGeometry(0.13, 0.15, 0.5, 6).translate(0, 0.25, 0), 0x6b4423]
].map(([g, c]) => { const m = new THREE.InstancedMesh(g, toon(c), TREES); scene.add(m); return m; });
const treeSpots = Array.from({ length: TREES }, (_, i) => ({ t: (i + Math.random() * 0.6) / TREES, out: 0.9 + Math.random() * 2.8, s: 0.7 + Math.random() * 0.6 }));


// ---------------------------------------------------------------- bulbs and wires
// A C9-style bulb on a green socket, built once and drawn as instances.
const bulbGeo = new THREE.LatheGeometry([
  [0, 0.06], [0.07, 0.07], [0.11, 0.11], [0.135, 0.18], [0.125, 0.26], [0.09, 0.33], [0.04, 0.38], [0, 0.39]
].map(([x, y]) => new THREE.Vector2(x, y)), 14);
const outlineGeo = bulbGeo.clone().scale(1.16, 1.08, 1.16).translate(0, -0.012, 0);
const shineGeo = new THREE.SphereGeometry(0.028, 8, 6).scale(1, 1.6, 1).translate(-0.06, 0.25, 0.08);
const socketGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.11, 10).translate(0, 0.055, 0);
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#ffffffaa'); g.addColorStop(1, '#ffffff00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
const bOutline = inst(outlineGeo, new THREE.MeshBasicMaterial({ color: 0x0d1530, side: THREE.BackSide }), MAX_B);
const bGlass = inst(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_B);
const bShine = inst(shineGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), MAX_B);
const bSocket = inst(socketGeo, toon(0x1f6b34), MAX_B);
const bGlow = inst(flat(new THREE.PlaneGeometry(1.3, 1.3)), new THREE.MeshBasicMaterial({
  map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
}), MAX_B);
const wires = inst(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_E);
const wireShade = inst(new THREE.CylinderGeometry(0.06, 0.06, 1, 6).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x0d1530, transparent: true, opacity: 0.35, depthWrite: false }), MAX_E);
bGlow.renderOrder = 1;
// Give the colour buffers a first fill so the instanced meshes create them.
for (let i = 0; i < MAX_B; i++) { bGlass.setColorAt(i, new THREE.Color()); bGlow.setColorAt(i, new THREE.Color()); }
for (let i = 0; i < MAX_E; i++) wires.setColorAt(i, new THREE.Color());
const ring = new THREE.Mesh(flat(new THREE.RingGeometry(0.3, 0.38, 28)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
ring.position.y = 0.02;
ring.visible = false;
scene.add(ring);

// ---------------------------------------------------------------- mascots
// The camera looks steeply down, so the mascots sit in the strip below the
// lawn leaning back towards it (tilt groups), to be seen face on.
const TILT = -0.85;
const dog = createDog();
const dogTilt = new THREE.Group();
dogTilt.rotation.x = TILT;
dogTilt.add(dog.group);
scene.add(dogTilt);
const conure = createConure();
const perch = new THREE.Group();
perch.rotation.x = TILT;
scene.add(perch);
perch.add(conure.group);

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
    burst(x, y, z, count, speed = 2.5, up = 1.5) {
      for (let k = 0; k < count; k++) {
        const i = next++ % n;
        pos.set([x, y, z], i * 3);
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
const gold = particles(160, 0xffd447, 0.14);

const FLAKES = 160;
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePos.set([(Math.random() - 0.5) * 16, Math.random() * 10, (Math.random() - 0.5) * 16], i * 3);
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, map: DOT, alphaTest: 0.5 }));
flakes.frustumCulled = false;
scene.add(flakes);

// ---------------------------------------------------------------- saves
let save = { stars: [], best: [], cur: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY)) }; } catch {}
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
// Drop a saved string that no longer matches its level (the levels changed).
if (save.cur && (!LEVELS[save.cur.lv] || save.cur.pos?.length !== LEVELS[save.cur.lv].k * (LEVELS[save.cur.lv].k - 1) / 2)) save.cur = null;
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

// ---------------------------------------------------------------- game state
let mode = 'title';
let cur = null;          // { lv, n, edges, solution, pos, init, moves, hints, placed, undo }
let state = null;        // analyse() result for cur.pos
let flight = null;       // the conure's hint trip
const litAmt = new Float32Array(MAX_B);
const liftAmt = new Float32Array(MAX_B);
const carried = new Set();

// ---------------------------------------------------------------- layout
// The lawn is sized to fill the screen between the top bar and the buttons.
let half = [2.8, 4.2];
let W = 0, H = 0;
const dogHome = new THREE.Vector3(), conureHome = new THREE.Vector3();
const v3 = new THREE.Vector3();

function aimCamera(d) {
  camera.position.set(0, d * Math.sin(PITCH), d * Math.cos(PITCH));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
}
function extent(hw, hd) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 0.5]) {
    v3.set(x * (hw + 0.3), y, z * (hd + 0.3)).project(camera);
    const px = (v3.x + 1) / 2 * W, py = (1 - v3.y) / 2 * H;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  return { x0, x1, y0, y1 };
}
function fitDistance(hw, hd) {
  let lo = 2, hi = 120;
  for (let i = 0; i < 30; i++) {
    const d = (lo + hi) / 2;
    aimCamera(d);
    const e = extent(hw, hd);
    const ok = e.x0 >= MARGIN.side && e.x1 <= W - MARGIN.side && e.y0 >= MARGIN.top && e.y1 <= H - MARGIN.bottom;
    if (ok) hi = d; else lo = d;
  }
  aimCamera(hi);
  return extent(hw, hd);
}
// Screen point -> spot on the ground.
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function toGround(px, py, out = new THREE.Vector3()) {
  ray.setFromCamera({ x: px / W * 2 - 1, y: -(py / H) * 2 + 1 }, camera);
  return ray.ray.intersectPlane(groundPlane, out) || out.set(0, 0, 0);
}
// World units per pixel at a spot (to size the mascots in screen terms).
function unitsPerPx(p) {
  const depth = p.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3()));
  return (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * depth) / (H + MARGIN.bottom - MARGIN.top);
}

function layout() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H);
  const shift = MARGIN.bottom - MARGIN.top;
  camera.aspect = W / (H + shift);
  camera.setViewOffset(W, H + shift, 0, shift, W, H);
  camera.updateProjectionMatrix();
  const rw = W - 2 * MARGIN.side, rh = H - MARGIN.top - MARGIN.bottom;
  const old = half;
  const fixed = 2.8;
  let lo = 1.6, hi = 9;
  for (let i = 0; i < 22; i++) {
    const s = (lo + hi) / 2;
    const e = rw < rh ? fitDistance(fixed, s) : fitDistance(s, fixed);
    const wUse = (e.x1 - e.x0) / rw, hUse = (e.y1 - e.y0) / rh;
    if (rw < rh ? wUse > hUse : hUse > wUse) lo = s; else hi = s;
  }
  half = rw < rh ? [fixed, lo] : [lo, fixed];
  fitDistance(...half);

  lawn.scale.set(half[0] * 2 + 0.6, 1, half[1] * 2 + 0.6);
  const fw = half[0] + 0.3, fd = half[1] + 0.3;
  rails[0].scale.x = rails[1].scale.x = fw * 2;
  rails[0].position.z = -fd; rails[1].position.z = fd;
  rails[2].scale.x = rails[3].scale.x = fd * 2;
  rails[2].rotation.y = rails[3].rotation.y = Math.PI / 2;
  rails[2].position.x = -fw; rails[3].position.x = fw;
  const m = new THREE.Matrix4();
  let n = 0;
  const addPost = (x, z) => { if (n < POSTS) { m.makeTranslation(x, 0, z); posts.setMatrixAt(n, m); caps.setMatrixAt(n, m); n++; } };
  const nx = Math.max(2, Math.round(fw * 2 / 0.7)), nz = Math.max(2, Math.round(fd * 2 / 0.7));
  for (let i = 0; i <= nx; i++) { addPost(-fw + i * fw * 2 / nx, -fd); addPost(-fw + i * fw * 2 / nx, fd); }
  for (let i = 1; i < nz; i++) { addPost(-fw, -fd + i * fd * 2 / nz); addPost(fw, -fd + i * fd * 2 / nz); }
  posts.count = caps.count = n;
  posts.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;

  // Trees round the back and sides (the front is where the dog sits).
  treeSpots.forEach((s, i) => {
    let d = s.t * (fw * 2 + fd * 4);
    let x, z, ox = 0, oz = 0;
    if (d < fd * 2) { x = -fw; z = fd - d; ox = -1; }
    else if ((d -= fd * 2) < fw * 2) { x = -fw + d; z = -fd; oz = -1; }
    else { d -= fw * 2; x = fw; z = -fd + d; ox = 1; }
    m.compose(new THREE.Vector3(x + ox * s.out, 0, z + oz * s.out), new THREE.Quaternion(), new THREE.Vector3(s.s, s.s, s.s));
    treeTiers.forEach((t) => t.setMatrixAt(i, m));
  });
  treeTiers.forEach((t) => { t.instanceMatrix.needsUpdate = true; });

  // Mascots stand in the strip below the lawn, either side of the buttons.
  const side = Math.min(58, W * 0.15);
  toGround(side, H - 12, dogHome);
  dogTilt.position.copy(dogHome);
  dog.group.scale.setScalar(Math.min(1.2, 92 * unitsPerPx(dogHome) / 1.45));
  toGround(W - side, H - 14, conureHome);
  perch.position.copy(conureHome);
  conure.group.scale.setScalar(Math.min(2.2, 78 * unitsPerPx(conureHome) / 0.9));
  if (!flight) homeConure();

  if (cur) {
    const kx = half[0] / old[0], kz = half[1] / old[1];
    for (const list of [cur.pos, cur.init]) list.forEach((p) => { p[0] *= kx; p[1] *= kz; });
    cur.undo.forEach((u) => { u.from[0] *= kx; u.from[1] *= kz; });
    refresh();
  }
}

function homeConure() {
  perch.add(conure.group);
  conure.group.position.set(0, 0, 0);
  conure.group.rotation.set(0, 0, 0);
}

function refresh() {
  state = analyse(cur.pos, cur.edges, TOUCH);
  const lit = state.lit.filter(Boolean).length;
  $('lit').textContent = `${lit}/${cur.n}`;
  $('lit-stat').classList.toggle('all', lit === cur.n);
  $('moves').textContent = cur.moves;
  $('level').textContent = `${cur.lv + 1}/${LEVELS.length}`;
  $('b-undo').disabled = !cur.undo.length;
  return lit;
}

function persist() {
  if (!cur) return;
  const norm = (list) => list.map((p) => [p[0] / half[0], p[1] / half[1]]);
  save.cur = {
    lv: cur.lv, edges: cur.edges, solution: cur.solution, pos: norm(cur.pos), init: norm(cur.init),
    moves: cur.moves, hints: cur.hints, placed: [...cur.placed]
  };
  store();
}

const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

function begin(i, resume) {
  const s = save.cur;
  if (resume && s && s.lv === i && s.pos?.length) {
    const unnorm = (list) => list.map((p) => [p[0] * half[0], p[1] * half[1]]);
    cur = {
      lv: i, n: s.pos.length, edges: s.edges, solution: s.solution, pos: unnorm(s.pos), init: unnorm(s.init),
      moves: s.moves, hints: s.hints, placed: new Set(s.placed), undo: []
    };
  } else {
    const g = makeGraph(LEVELS[i].k);
    const pos = scramble(g.n, g.edges, half);
    cur = { lv: i, n: g.n, edges: g.edges, solution: g.solution, pos, init: pos.map((p) => [...p]), moves: 0, hints: 0, placed: new Set(), undo: [] };
  }
  timers = [];
  refresh();
  litAmt.fill(0);
  state.lit.forEach((l, v) => { litAmt[v] = l ? 1 : 0; });
  persist();
  mode = 'play';
  $('title').hidden = true;
  $('done').hidden = true;
  $('hud').hidden = false;
  $('tools').hidden = false;
  $('b-hint').disabled = false;
  initAudio();
  startMusic();
  later(0.5, () => say(i === 0 && !resume ? 'Drag the bulbs so no wires cross!'
    : resume ? 'Back to the tangle!' : pick(['What a tangle!', `${cur.n} bulbs this time!`, 'Squawk! Knots everywhere!']), 2.8));
}

function restart() {
  if (mode !== 'play' || !cur || flight) return;
  cur.pos = cur.init.map((p) => [...p]);
  cur.moves = 0; cur.hints = 0; cur.placed.clear(); cur.undo = [];
  refresh();
  persist();
  sfx.undo();
  say('From the start!');
}

function undo() {
  if (mode !== 'play' || flight || !cur?.undo.length) return;
  const u = cur.undo.pop();
  const before = state.lit.filter(Boolean).length;
  cur.pos[u.v] = u.from;
  cur.placed.delete(u.v);
  sfx.undo();
  landed(before, true);
}

// After a bulb lands: sounds, the mascots' reactions, and the win check.
let lastWoof = 0;
function landed(litBefore, quiet) {
  const lit = refresh();
  persist();
  if (lit > litBefore) {
    if (!quiet) sfx.lit(lit / cur.n);
    if (lit - litBefore >= 3 && lit < cur.n) {
      dog.play('wag', now);
      if (now - lastWoof > 6) { lastWoof = now; woof(pick(['Woof!', 'Ooh, bright!', 'Arf!'])); }
    }
  } else if (lit < litBefore && !quiet) sfx.off();
  if (!state.count) win();
}

// ---------------------------------------------------------------- input
const drag = { v: -1, id: -1, off: new THREE.Vector3(), from: null, before: 0 };
const hit = new THREE.Vector3();

function nearestBulb(px, py) {
  let best = -1, bd = 46;
  for (let v = 0; v < cur.n; v++) {
    v3.set(cur.pos[v][0], 0.2, cur.pos[v][1]).project(camera);
    const d = Math.hypot((v3.x + 1) / 2 * W - px, (1 - v3.y) / 2 * H - py);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

stage.addEventListener('pointerdown', (e) => {
  if (e.target !== renderer.domElement || mode !== 'play' || drag.v >= 0 || flight) return;
  initAudio();
  const v = nearestBulb(e.clientX, e.clientY);
  if (v < 0) return;
  drag.v = v; drag.id = e.pointerId;
  drag.from = [...cur.pos[v]];
  drag.before = state.lit.filter(Boolean).length;
  toGround(e.clientX, e.clientY, hit);
  drag.off.set(cur.pos[v][0] - hit.x, 0, cur.pos[v][1] - hit.z);
  // Fingers hide what they hold: on touch, keep the bulb a little above the finger.
  if (e.pointerType === 'touch') drag.off.z -= 0.35;
  sfx.pick();
  try { stage.setPointerCapture(e.pointerId); } catch {}
});
stage.addEventListener('pointermove', (e) => {
  if (drag.v < 0 || e.pointerId !== drag.id) return;
  toGround(e.clientX, e.clientY, hit);
  const x = THREE.MathUtils.clamp(hit.x + drag.off.x, -half[0], half[0]);
  const z = THREE.MathUtils.clamp(hit.z + drag.off.z, -half[1], half[1]);
  cur.pos[drag.v] = [x, z];
  state = analyse(cur.pos, cur.edges, TOUCH);
});
function endDrag(e) {
  if (drag.v < 0 || e.pointerId !== drag.id) return;
  const v = drag.v;
  drag.v = -1;
  if (mode !== 'play') return;
  const moved = Math.hypot(cur.pos[v][0] - drag.from[0], cur.pos[v][1] - drag.from[1]) > 0.05;
  if (moved) {
    cur.moves++;
    cur.undo.push({ v, from: drag.from });
    cur.placed.delete(v);
    sfx.drop();
    const box = $('moves').parentElement;
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
  } else cur.pos[v] = drag.from;
  landed(drag.before);
}
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

// ---------------------------------------------------------------- the conure's hint
function hint() {
  if (mode !== 'play' || flight || drag.v >= 0) return;
  initAudio();
  const m = bestMove(cur.pos, cur.edges, half, TOUCH, cur.solution, cur.placed);
  if (!m) { say('Hmm, keep going!'); return; }
  cur.hints++;
  if (m.layout) cur.placed.add(m.v);
  const before = state.lit.filter(Boolean).length;
  const at = (p, y) => new THREE.Vector3(p[0], y, p[1]);
  scene.attach(conure.group);
  conure.group.rotation.x = 0;
  const start = conure.group.position.clone();
  const bulbTop = at(cur.pos[m.v], 0.6);
  const dropAt = at(m.to, 0.6);
  flight = {
    homeScale: conure.group.scale.x,
    v: m.v, to: m.to, from: [...cur.pos[m.v]], before, i: 0, t0: now,
    legs: [
      { from: start, to: bulbTop, dur: 0.8, arc: 1.4 },
      { from: bulbTop, to: dropAt, dur: Math.max(0.6, bulbTop.distanceTo(dropAt) * 0.22), arc: 1.0, carry: true },
      { from: dropAt, to: conureHome.clone(), dur: 0.8, arc: 1.2 }
    ]
  };
  conure.set('fly', true);
  sfx.flap();
  say(pick(['Let me help!', 'This one goes here!', 'Leave it to me!']), 1.6);
  $('b-hint').disabled = true;
}

function updateFlight() {
  if (!flight) return;
  const leg = flight.legs[flight.i];
  const p = Math.min(1, (now - flight.t0) / leg.dur);
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const g = conure.group;
  g.position.lerpVectors(leg.from, leg.to, e);
  g.position.y += Math.sin(Math.PI * p) * leg.arc;
  const dx = leg.to.x - leg.from.x, dz = leg.to.z - leg.from.z;
  if (Math.hypot(dx, dz) > 0.05) g.rotation.y = Math.atan2(dx, dz);
  if (leg.carry) {
    carried.add(flight.v);
    cur.pos[flight.v] = [g.position.x, g.position.z];
    liftAmt[flight.v] = Math.max(0, g.position.y - 0.6);
  }
  // Shrink to lawn size on the way out, grow back on the way home.
  const k = flight.i === 0 ? e : flight.i === 2 ? 1 - e : 1;
  g.scale.setScalar(THREE.MathUtils.lerp(flight.homeScale, 1.6, k));
  if (p < 1) return;
  flight.i++;
  flight.t0 = now;
  if (leg.carry) {
    carried.delete(flight.v);
    cur.pos[flight.v] = [...flight.to];
    cur.undo.push({ v: flight.v, from: flight.from });
    sfx.drop();
    landed(flight.before);
  }
  if (flight.i >= flight.legs.length) {
    conure.set('fly', false);
    g.scale.setScalar(flight.homeScale);
    flight = null;
    homeConure();
    $('b-hint').disabled = false;
  }
}

// ---------------------------------------------------------------- winning
let winAt = -1;
function win() {
  if (mode !== 'play') return;
  mode = 'win';
  winAt = now;
  drag.v = -1;
  sfx.win();
  dog.play('hop', now);
  later(0.7, () => dog.play('hop', now));
  later(0.3, () => woof('Woof woof!'));
  conure.play('flap', now);
  later(0.4, () => say(pick(['Merry Christmas!', 'Lights on!', 'So sparkly!']), 2.4));
  for (let v = 0; v < cur.n; v++) later(v * 0.06, () => gold.burst(cur.pos[v][0], 0.4, cur.pos[v][1], 6, 1.8, 1.2));
  const stars = Math.min(cur.hints ? 2 : 3, cur.moves <= cur.n ? 3 : cur.moves <= cur.n * 2 ? 2 : 1);
  save.stars[cur.lv] = Math.max(save.stars[cur.lv] || 0, stars);
  const newBest = !cur.hints && (save.best[cur.lv] == null || cur.moves < save.best[cur.lv]);
  if (newBest) save.best[cur.lv] = cur.moves;
  save.cur = null;
  store();
  later(2.6, () => showDone(stars, newBest));
}

function showDone(stars, newBest) {
  mode = 'done';
  $('tools').hidden = true;
  $('done-title').textContent = pick(['Lights on!', 'All untangled!', 'Shining bright!']);
  $('stars').innerHTML = [1, 2, 3].map((k) => `<span class="${k <= stars ? 'lit' : ''}" style="animation-delay:${k * 0.18}s">${STAR_SVG}</span>`).join('');
  $('d-line').textContent = `${cur.n} bulbs lit in ${cur.moves} move${cur.moves === 1 ? '' : 's'}${newBest ? ' (new best!)' : ''}`;
  $('d-note').textContent = cur.hints
    ? `The conure helped ${cur.hints} time${cur.hints === 1 ? '' : 's'}, so 2 stars at most. Try it on your own for 3!`
    : stars < 3 ? `3 stars for ${cur.n} moves or fewer.` : 'Perfect untangling!';
  $('next').textContent = cur.lv === LEVELS.length - 1 ? 'All strings' : 'Next string';
  $('done').hidden = false;
}

// ---------------------------------------------------------------- menus
function showTitle() {
  mode = 'title';
  drag.v = -1;
  $('hud').hidden = true;
  $('tools').hidden = true;
  $('done').hidden = true;
  const next = LEVELS.findIndex((_, i) => !save.stars[i]);
  $('levels').innerHTML = LEVELS.map((lv, i) => {
    const s = save.stars[i] || 0;
    const stars = [1, 2, 3].map((k) => (k <= s ? '<b>★</b>' : '★')).join('');
    return `<button class="lv ${i === next ? 'next' : ''}" data-i="${i}" ${unlocked(i) ? '' : 'disabled'}>${i + 1}<small>${stars}</small><em>${lv.k * (lv.k - 1) / 2} bulbs</em></button>`;
  }).join('');
  const resume = save.cur && unlocked(save.cur.lv);
  $('start').textContent = resume ? 'Carry on' : next < 0 ? 'Play again' : "Let's untangle!";
  $('start').onclick = () => {
    if (resume) begin(save.cur.lv, true);
    else begin(next < 0 ? 0 : next, false);
  };
  $('title').hidden = false;
}
$('levels').addEventListener('click', (e) => {
  const b = e.target.closest('.lv');
  if (!b || b.disabled) return;
  const i = +b.dataset.i;
  begin(i, save.cur?.lv === i);
});
$('next').onclick = () => {
  if (cur.lv === LEVELS.length - 1) showTitle();
  else begin(cur.lv + 1, false);
};
$('again').onclick = () => begin(cur.lv, false);
$('all').onclick = showTitle;
$('b-menu').onclick = () => { if (mode === 'play' && !flight) { persist(); showTitle(); } };
$('b-undo').onclick = undo;
$('b-hint').onclick = hint;
$('b-reset').onclick = restart;
$('mute').onclick = () => {
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'Sound on' : 'Sound off');
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAudio(); else if (mode !== 'title') initAudio(); });

// ---------------------------------------------------------------- speech
const bubble = $('bubble'), bark = $('bark');
let bubbleUntil = 0, barkUntil = 0;
function say(text, secs = 2.2) {
  bubble.textContent = text;
  bubble.classList.add('show');
  bubbleUntil = now + secs;
  sfx.squawk();
  conure.play('bob', now);
}
function woof(text = 'Woof!') {
  bark.textContent = text;
  bark.classList.add('show');
  barkUntil = now + 1.2;
  sfx.woof();
}
function place(el, v) {
  const p = v.clone().project(camera);
  const x = ((p.x + 1) / 2) * W;
  const y = ((1 - p.y) / 2) * H;
  const w = el.offsetWidth || 100;
  const left = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x));
  el.style.left = `${left}px`;
  el.style.top = `${Math.min(H - MARGIN.bottom + 6, Math.max(MARGIN.top + 40, y))}px`;
  el.style.setProperty('--tail', `${Math.max(14, Math.min(w - 14, w / 2 + (x - left)))}px`);
}

// ---------------------------------------------------------------- draw
const dummy = new THREE.Object3D();
const col = new THREE.Color(), dim = new THREE.Color();
const BASE = COLORS.map((c) => new THREE.Color(c));
const WIRE_OK = new THREE.Color(0x1f7a3a), WIRE_BAD = new THREE.Color(0xe8323c), WIRE_HOT = new THREE.Color(0xff9a9a);
const DIM_GREY = new THREE.Color(0x5a6380).multiplyScalar(0.25);
const WHITE = new THREE.Color(0xffffff);

function drawString(dt) {
  if (!cur) return;
  const n = cur.n;
  for (const m of [bOutline, bGlass, bShine, bSocket, bGlow]) m.count = n;
  const party = mode === 'win' || mode === 'done';
  for (let v = 0; v < n; v++) {
    const target = state.lit[v] ? 1 : 0;
    litAmt[v] += (target - litAmt[v]) * Math.min(1, dt * 8);
    if (!carried.has(v)) liftAmt[v] += ((drag.v === v ? 0.3 : 0) - liftAmt[v]) * Math.min(1, dt * 14);
    const [x, z] = cur.pos[v];
    dummy.position.set(x, liftAmt[v], z);
    dummy.rotation.set(0, 0, drag.v === v ? Math.sin(now * 12) * 0.12 : 0);
    dummy.scale.setScalar(1.45);
    dummy.updateMatrix();
    for (const m of [bOutline, bGlass, bShine, bSocket]) m.setMatrixAt(v, dummy.matrix);
    let glow = litAmt[v];
    const wave = Math.sin(now * 4 - v * 0.7);
    if (party) glow *= 1.1 + wave * 0.3 + Math.max(0, 1 - (now - winAt - v * 0.06) * 2) * 1.2;
    else glow *= 0.85 + Math.sin(now * 2.3 + v * 1.7) * 0.08;
    const base = BASE[v % BASE.length];
    dim.copy(base).multiplyScalar(0.28).add(DIM_GREY);
    col.copy(dim).lerp(base, litAmt[v]);
    if (party) col.lerp(WHITE, Math.max(0, wave) * 0.35);
    bGlass.setColorAt(v, col);
    dummy.position.set(x, 0.015, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(Math.max(0.01, 0.75 + glow * 0.45));
    dummy.updateMatrix();
    bGlow.setMatrixAt(v, dummy.matrix);
    bGlow.setColorAt(v, col.copy(base).multiplyScalar(Math.min(1.4, glow) * 0.85));
  }
  for (const m of [bOutline, bGlass, bShine, bSocket, bGlow]) m.instanceMatrix.needsUpdate = true;
  bGlass.instanceColor.needsUpdate = true;
  bGlow.instanceColor.needsUpdate = true;

  wires.count = wireShade.count = cur.edges.length;
  const pulse = 0.5 + Math.sin(now * 7) * 0.5;
  cur.edges.forEach(([a, b], i) => {
    const pa = cur.pos[a], pb = cur.pos[b];
    const ya = 0.07 + liftAmt[a], yb = 0.07 + liftAmt[b];
    const len = Math.hypot(pb[0] - pa[0], yb - ya, pb[1] - pa[1]) || 0.001;
    dummy.position.set((pa[0] + pb[0]) / 2, (ya + yb) / 2, (pa[1] + pb[1]) / 2);
    dummy.scale.set(1, 1, len);
    dummy.lookAt(pb[0], yb, pb[1]);
    dummy.updateMatrix();
    wires.setMatrixAt(i, dummy.matrix);
    dummy.position.set((pa[0] + pb[0]) / 2 + 0.03, 0.012, (pa[1] + pb[1]) / 2 + 0.05);
    dummy.scale.set(1, 1, Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 0.001);
    dummy.lookAt(pb[0] + 0.03, 0.012, pb[1] + 0.05);
    dummy.updateMatrix();
    wireShade.setMatrixAt(i, dummy.matrix);
    if (state.badEdge[i]) col.copy(WIRE_BAD).lerp(WIRE_HOT, pulse * 0.6);
    else col.copy(WIRE_OK);
    wires.setColorAt(i, col);
  });
  wires.instanceMatrix.needsUpdate = wireShade.instanceMatrix.needsUpdate = true;
  wires.instanceColor.needsUpdate = true;

  ring.visible = drag.v >= 0;
  if (ring.visible) {
    ring.position.x = cur.pos[drag.v][0];
    ring.position.z = cur.pos[drag.v][1];
    ring.scale.setScalar(1 + Math.sin(now * 8) * 0.08);
  }
}

// ---------------------------------------------------------------- loop
let last = performance.now();
const headPos = new THREE.Vector3();
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
  last = t;
  now += dt;
  runTimers();
  updateFlight();

  // The dog keeps an eye on the bulb being moved.
  const g = dog.group;
  const watch = drag.v >= 0 ? drag.v : flight ? flight.v : -1;
  let look = 0;
  if (watch >= 0 && cur) look = Math.atan2(cur.pos[watch][0] - dogHome.x, cur.pos[watch][1] - dogHome.z) + Math.PI;
  look = THREE.MathUtils.clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.9, 0.9);
  g.rotation.y += (look - g.rotation.y) * Math.min(1, dt * 4);
  dog.set('pant', mode === 'win' || mode === 'done');
  dog.update(now, dt);
  conure.update(now, dt);
  if (mode === 'done' && Math.random() < dt * 0.4) dog.play('wag', now);

  drawString(dt);
  gold.update(dt);
  for (let i = 0; i < FLAKES; i++) {
    flakePos[i * 3 + 1] -= dt * (0.5 + (i % 5) * 0.1);
    flakePos[i * 3] += Math.sin(now + i) * dt * 0.15;
    if (flakePos[i * 3 + 1] < 0) flakePos[i * 3 + 1] += 10;
  }
  flakeGeo.attributes.position.needsUpdate = true;

  if (now > bubbleUntil) bubble.classList.remove('show');
  else place(bubble, conure.group.localToWorld(headPos.set(0, 0.95, 0)));
  if (now > barkUntil) bark.classList.remove('show');
  else place(bark, dog.group.localToWorld(headPos.set(0, 1.5, 0)));

  renderer.render(scene, camera);
}

addEventListener('resize', layout);
layout();
showTitle();
requestAnimationFrame(frame);

// Dev hooks for screenshots and tests.
window.__game = {
  begin, hint, undo, restart,
  get cur() { return cur; }, get state() { return state; }, get half() { return half; },
  solve() { // put every bulb in its solved place
    cur.pos = fitSolution(cur.solution, half);
    landed(0);
  },
  calls: () => renderer.info.render.calls
};
