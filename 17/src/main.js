// Paws Off the Presents! A 3D Christmas Eve story in six chapters.
// Remi (golden retriever) and Gus (Hoffmann's conure) are left home alone and
// defend the presents from two bumbling weasel burglars, Rummage and Snatch.
// Each chapter has a tap, swipe, drag or wipe for the reader.
import * as THREE from 'three';
import { createDog, createConure, maker, toon, SPHERE } from './mascots3d.js';
import { createWeasel, createOwl, STAR } from './cast3d.js';
import { createLivingRoom, createHouse, createVan, snowfall, present, makeSack } from './sets.js';
import { initAudio, playMusic, setAmbience, setMusic, setSfx, sfx } from './audio.js';

const $ = (s) => document.querySelector(s);
// Test mode: ?scene=N starts at chapter N (0-5), ?demo plays every interaction
// by itself, ?pause=K stops at the K-th caption (for screenshots).
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo'), START = +params.get('scene') || 0, PAUSE = +params.get('pause') || 0;
const SPEED = DEMO ? 0.25 : 1;
window.__errors = [];
addEventListener('error', (e) => window.__errors.push(e.message));
addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * SPEED));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const part = maker(0x2a1a10);

/* ---------------------------------------------------------------- renderer */

const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 150);
let W = 1, H = 1;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H);
  camera.aspect = W / H;
  // keep at least ~40 degrees across on tall phones, without going fish-eye
  const v = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) / camera.aspect)) * 180 / Math.PI;
  camera.fov = THREE.MathUtils.clamp(v, 46, 66);
  // nudge the picture up so the caption box doesn't cover the action
  camera.setViewOffset(W, H, 0, H * 0.1, W, H);
  camera.updateProjectionMatrix();
  frost.resize();
}

/* ---------------------------------------------------------------- outside */

const outside = new THREE.Scene();
const skyCv = document.createElement('canvas'); skyCv.width = 2; skyCv.height = 256;
const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace;
outside.background = skyTex;
outside.fog = new THREE.Fog(0x1d2a5e, 22, 55);
const house = createHouse();
outside.add(house.group);
const oHemi = new THREE.HemisphereLight(0x9fb2ff, 0x2a3460, 1.2);
const oSun = new THREE.DirectionalLight(0xc8d6ff, 1.0);
oSun.position.set(-6, 10, 8); oSun.castShadow = true; oSun.shadow.mapSize.set(2048, 2048);
Object.assign(oSun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -8, far: 40 });
outside.add(oHemi, oSun);
const moon = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
moon.position.set(-14, 15, -26); outside.add(moon);
const starPos = [];
for (let i = 0; i < 260; i++) starPos.push((Math.random() - 0.5) * 110, 8 + Math.random() * 40, -42 + Math.random() * 6);
const starsGeo = new THREE.BufferGeometry();
starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const starPts = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, fog: false }));
outside.add(starPts);
const outSnow = snowfall(outside, { n: 700, x: [-14, 14], y: [0, 12], z: [-8, 14], size: 0.08 });
const van = createVan();
outside.add(van.group);

// The ice on the front step, with sparkles
const ice = new THREE.Group();
ice.add(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.02, 0.55), new THREE.MeshToonMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.85 })));
const iceGlints = [0, 1, 2, 3].map((i) => {
  const m = new THREE.Mesh(STAR, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  m.position.set(-0.5 + i * 0.33, 0.05, (i % 2 ? 0.1 : -0.12)); m.scale.setScalar(0.05); m.rotation.x = -0.6;
  ice.add(m); return m;
});
ice.position.set(0, 0.16, 1.31);
outside.add(ice);

const SKIES = {
  dawn: { sky: ['#1c2552', '#6a5a8a', '#f0a88a'], fog: 0xb89aa8, hemi: [0xd8d0ff, 0x6a6080, 1.5], sun: [0xffc8a0, 1.4, [-10, 5, 10]], moon: false },
  dusk: { sky: ['#141a44', '#3a3f7a', '#8a7aa8'], fog: 0x5a5a8a, hemi: [0xa8b4ff, 0x3a3a60, 1.3], sun: [0xb8c0ff, 0.8, [-6, 10, 8]], moon: true },
  night: { sky: ['#070b22', '#1d2a5e', '#3a4a86'], fog: 0x1d2a5e, hemi: [0x9fb2ff, 0x2a3460, 1.2], sun: [0xc8d6ff, 1.0, [-6, 10, 8]], moon: true },
};
function setOutside(mode) {
  const S = SKIES[mode];
  const c = skyCv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, S.sky[0]); g.addColorStop(0.65, S.sky[1]); g.addColorStop(1, S.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, 2, 256); skyTex.needsUpdate = true;
  outside.fog.color.setHex(S.fog);
  oHemi.color.setHex(S.hemi[0]); oHemi.groundColor.setHex(S.hemi[1]); oHemi.intensity = S.hemi[2];
  oSun.color.setHex(S.sun[0]); oSun.intensity = S.sun[1]; oSun.position.set(...S.sun[2]);
  moon.visible = starPts.visible = S.moon;
}

/* ---------------------------------------------------------------- inside */

const inside = new THREE.Scene();
inside.background = new THREE.Color(0x120c08);
const room = createLivingRoom();
inside.add(room.group);

// the tinsel trap: lies flat on the floor, then springs up to ankle height
const tinselCurve = (lift) => new THREE.CatmullRomCurve3([V(-3.95, 0.04 + lift, -0.35), V(-3.3, 0.03 + lift * 0.9, -0.42), V(-2.6, 0.03 + lift, -0.5), V(-1.95, 0.05 + lift, -0.58)]);
const tinsel = new THREE.Mesh(new THREE.TubeGeometry(tinselCurve(0), 40, 0.03, 5), toon(0xf3c94a));
inside.add(tinsel);
function liftTinsel(k) { tinsel.geometry.dispose(); tinsel.geometry = new THREE.TubeGeometry(tinselCurve(k * 0.2), 40, 0.03, 5); }
// the snowball up on the beam, and the swag sack
const snowball = part(SPHERE, 0xf7faff, { scale: [0.2, 0.2, 0.2], outline: 0.05, parent: inside });
const roomSack = makeSack(inside, [0, 0, 0]);
// medals and the heroes' present
function medal(parent, pos, s) {
  const m = new THREE.Group(); m.position.set(...pos); m.scale.setScalar(s); parent.add(m);
  for (const k of [-1, 1]) part(new THREE.BoxGeometry(0.06, 0.16, 0.012), k < 0 ? 0xc8202f : 0x2f7fc4, { pos: [0.03 * k, 0.07, 0], rot: [0, 0, -0.35 * k], outline: 0.05, parent: m });
  part(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), 0xf3c94a, { rot: [Math.PI / 2, 0, 0], outline: 0.08, parent: m });
  part(STAR, 0xe0a020, { pos: [0, 0, 0.014], scale: [0.045, 0.045, 0.02], outline: 0, parent: m });
  m.visible = false;
  return m;
}
const heroBox = new THREE.Group(); inside.add(heroBox);
const heroBase = present(heroBox, { w: 0.6, h: 0.42, d: 0.6, color: 0x2f7a3e, ribbon: 0xffd447 });
heroBase.children.slice(-2).forEach((b) => { b.visible = false; });   // the bow sits on the lid instead
const heroLid = new THREE.Group(); heroLid.position.y = 0.42; heroBox.add(heroLid);
part(new THREE.BoxGeometry(0.66, 0.1, 0.66), 0x2f7a3e, { pos: [0, 0.03, 0], outline: 0.03, parent: heroLid });
for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.08, 0.028, 6, 14), 0xffd447, { pos: [0.07 * s, 0.12, 0], rot: [0, 0, 0.5 * s], outline: 0.08, parent: heroLid });
const giantBall = part(SPHERE, 0xd7e83a, { pos: [0, 0.3, 0], scale: [0.22, 0.22, 0.22], outline: 0.05, parent: heroBox });
const medalBox = [medal(heroBox, [-0.1, 0.4, 0], 1.6), medal(heroBox, [0.1, 0.4, 0], 1.6)];
const medalHome = medalBox.map((m) => m.position.clone());

// confetti
const CONF = 160;
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF);
confetti.frustumCulled = false; confetti.visible = false; inside.add(confetti);
const confState = Array.from({ length: CONF }, () => ({ p: V(0, 0, 0), v: V(0, 0, 0), r: 0 }));
{ const c = new THREE.Color(); const CC = [0xc8202f, 0xffd447, 0x2f7fc4, 0x3f9c36, 0xffffff, 0xd05ac8];
  for (let i = 0; i < CONF; i++) confetti.setColorAt(i, c.setHex(CC[i % CC.length])); }
function burst(at) {
  confetti.visible = true;
  confState.forEach((s) => { s.p.copy(at); s.v.set((Math.random() - 0.5) * 3, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 3); s.r = Math.random() * 6; });
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1);
function updateConfetti(dt) {
  if (!confetti.visible) return;
  confState.forEach((s, i) => {
    s.v.y -= 4 * dt; s.v.multiplyScalar(0.985); s.p.addScaledVector(s.v, dt);
    if (s.p.y < 0.02) { s.p.y = 0.02; s.v.set(0, 0, 0); }
    else s.r += dt * 6;
    _q.setFromEuler(_e.set(s.r, s.r * 0.7, 0));
    confetti.setMatrixAt(i, _m.compose(s.p, _q, _s));
  });
  confetti.instanceMatrix.needsUpdate = true;
}

// Gus's crayon map of the house, for the plan
const mapCv = document.createElement('canvas'); mapCv.width = 512; mapCv.height = 352;
const MAPSPOT = { step: [256, 322], hall: [256, 236], door: [256, 160], tree: [404, 92] };
function drawMap() {
  const c = mapCv.getContext('2d');
  c.fillStyle = '#fbf5e4'; c.fillRect(0, 0, 512, 352);
  c.lineCap = c.lineJoin = 'round';
  const crayon = (col, w, pts, close = false) => {
    c.strokeStyle = col; c.lineWidth = w;
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + (Math.random() - 0.5) * 3, y + (Math.random() - 0.5) * 3));
      if (close) c.closePath();
      c.stroke();
    }
  };
  // walls
  crayon('#5a3a2a', 6, [[40, 40], [472, 40], [472, 300], [40, 300]], true);
  crayon('#5a3a2a', 5, [[40, 160], [226, 160]]); crayon('#5a3a2a', 5, [[286, 160], [472, 160]]);
  crayon('#5a3a2a', 5, [[200, 160], [200, 300]]); crayon('#5a3a2a', 5, [[312, 160], [312, 300]]);
  // stairs, fireplace, tree
  for (let y = 180; y < 290; y += 16) crayon('#8a6a4a', 3, [[330, y], [460, y]]);
  crayon('#c8202f', 6, [[230, 46], [282, 46], [282, 62], [230, 62]], true);
  c.fillStyle = '#2f7a3e'; c.beginPath(); c.moveTo(404, 52); c.lineTo(374, 120); c.lineTo(434, 120); c.fill();
  c.fillStyle = '#ffd447'; c.beginPath(); c.arc(404, 52, 7, 0, 7); c.fill();
  c.font = 'bold 20px "Comic Sans MS", cursive'; c.textAlign = 'center';
  c.fillStyle = '#3a2a6a';
  c.fillText('FRONT ROOM', 140, 104); c.fillText('KITCHEN', 120, 236); c.fillText('STAIRS', 392, 206);
  c.fillText('HALL', 256, 286); c.font = 'bold 15px "Comic Sans MS", cursive'; c.fillText('PRESENTS!', 404, 146);
  // the burglars' route: a dashed red arrow from the street to the tree
  c.setLineDash([10, 9]);
  crayon('#c8202f', 4, [[256, 350], [256, 186], [330, 120], [372, 98]]);
  c.setLineDash([]);
  crayon('#c8202f', 4, [[356, 92], [372, 98], [362, 110]]);
  // trap spots: a dashed ring with a dot the colour of what goes there
  c.setLineDash([6, 6]);
  for (const [k, [x, y]] of Object.entries(MAPSPOT)) {
    crayon('#2f6fb3', 4, Array.from({ length: 17 }, (_, i) => [x + Math.cos(i / 16 * Math.PI * 2) * 24, y + Math.sin(i / 16 * Math.PI * 2) * 24]));
    c.fillStyle = { step: '#7fc8ff', hall: '#cfe03a', door: '#f3c94a', tree: '#ffffff' }[k];
    c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
  }
  c.setLineDash([]);
  c.font = 'bold 14px "Comic Sans MS", cursive'; c.fillStyle = '#2f6fb3';
  c.fillText('STEP', 306, 340);
}
drawMap();
const mapTex = new THREE.CanvasTexture(mapCv); mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.anisotropy = 4;
const mapG = new THREE.Group(); inside.add(mapG);
const MAP = { x: 0, z: 0.45, w: 1.6, d: 1.1 };
const mapPaper = new THREE.Mesh(new THREE.PlaneGeometry(MAP.w, MAP.d), new THREE.MeshToonMaterial({ map: mapTex }));
mapPaper.rotation.x = -Math.PI / 2; mapPaper.position.set(MAP.x, 0.02, MAP.z); mapPaper.receiveShadow = true; mapG.add(mapPaper);
const mapToWorld = ([u, v]) => V(MAP.x + (u / 512 - 0.5) * MAP.w, 0.03, MAP.z + (v / 352 - 0.5) * MAP.d);
for (const [i, col] of [0xc8202f, 0x2f7fc4, 0xffd447, 0x3f9c36].entries()) {
  part(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), col, { pos: [-0.95 + i * 0.05, 0.02, 0.2 + i * 0.07], rot: [Math.PI / 2, 0, 0.5 + i * 0.3], outline: 0.1, parent: mapG });
}
// the four trap tokens, waiting below the map
function token(kind) {
  const g = new THREE.Group();
  if (kind === 'step') {
    part(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 14), 0xc8202f, { pos: [0, 0.035, 0], parent: g });
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.095, 14), new THREE.MeshBasicMaterial({ color: 0x8cc8f0 })); w.rotation.x = -Math.PI / 2; w.position.y = 0.072; g.add(w);
  } else if (kind === 'hall') {
    for (const [x, z] of [[-0.05, 0], [0.06, 0.03], [0, -0.07]]) part(SPHERE, 0xd7e83a, { pos: [x, 0.05, z], scale: [0.055, 0.055, 0.055], outline: 0.08, parent: g });
  } else if (kind === 'door') {
    for (let i = 0; i < 3; i++) part(new THREE.TorusGeometry(0.08 - i * 0.012, 0.016, 5, 16), 0xf3c94a, { pos: [0, 0.02 + i * 0.025, 0], rot: [Math.PI / 2, 0, 0], outline: 0.1, parent: g });
  } else {
    part(SPHERE, 0xf7faff, { pos: [0, 0.09, 0], scale: [0.09, 0.09, 0.09], outline: 0.06, parent: g });
  }
  g.traverse((o) => { o.castShadow = true; });
  mapG.add(g);
  return g;
}
const TRAPS = [
  { kind: 'step', home: V(-0.6, 0.02, 1.25), who: 'bird', line: 'A bowl of water on the front step. By midnight it will be solid ice.' },
  { kind: 'hall', home: V(-0.2, 0.02, 1.25), who: 'dog', line: 'Every one of my tennis balls, ready to roll.' },
  { kind: 'door', home: V(0.2, 0.02, 1.25), who: 'bird', line: 'Tinsel across the doorway, at exactly weasel-ankle height.' },
  { kind: 'tree', home: V(0.6, 0.02, 1.25), who: 'bird', line: 'And one enormous snowball, up on the beam above the presents.' },
].map((t) => ({ ...t, obj: token(t.kind), spot: mapToWorld(MAPSPOT[t.kind]) }));
const spotRings = TRAPS.map((t) => {
  const r = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 24), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 }));
  r.rotation.x = -Math.PI / 2; r.position.copy(t.spot).setY(0.035); mapG.add(r); return r;
});

/* ---------------------------------------------------------------- cast */

const dog = createDog(), bird = createConure();
const rummage = createWeasel('rummage'), snatch = createWeasel('snatch'), owl = createOwl();
const cast = [dog, bird, rummage, snatch, owl];
function put(a, scene, pos, rotY = 0) {
  scene.add(a.group);
  a.group.position.set(...pos);
  a.group.rotation.set(0, rotY, 0);
  a.group.visible = true;
}
const worldPos = (obj, off = [0, 0, 0]) => { obj.updateWorldMatrix(true, false); return obj.localToWorld(V(...off)); };

/* ---------------------------------------------------------------- tweens & camera */

const clock = new THREE.Clock();
let T = 0;
const tweens = new Set();
const smooth = (p) => p * p * (3 - 2 * p);
const linear = (p) => p;
function tween(secs, fn, ease = smooth) {
  return new Promise((res) => tweens.add({ t0: T, dur: Math.max(0.001, secs * SPEED), fn, ease, res }));
}
const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** Move an object (or actor) along points over secs, turning to face the way it goes. */
function travel(target, pts, secs, { mode = null, face = true, ease = linear, onStep = null } = {}) {
  const a = target.group ? target : null, g = a ? a.group : target;
  const P = [g.position.clone(), ...pts.map((p) => (p.isVector3 ? p.clone() : V(...p)))];
  const seg = []; let total = 0;
  for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]); seg.push(l); total += l; }
  if (a && mode) a.set(mode, true);
  const dir = V(0, 0, 0), prev = V(0, 0, 0);
  return tween(secs, (k) => {
    let d = k * total, i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const f = seg[i] ? Math.min(1, d / seg[i]) : 1;
    prev.copy(g.position);
    g.position.lerpVectors(P[i], P[i + 1], f);
    dir.subVectors(P[i + 1], P[i]);
    if (face && (dir.x || dir.z)) g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(dir.x, dir.z), 0.2);
    if (onStep) onStep(g.position.distanceTo(prev));
  }, ease).then(() => { if (a && mode) a.set(mode, false); });
}
function turnTo(target, angle, secs = 0.4) {
  const g = target.group || target, a0 = g.rotation.y;
  return tween(secs, (k) => { g.rotation.y = lerpAngle(a0, angle, k); });
}

const cam = { pos: V(0, 2, 8), look: V(0, 1, 0), sway: 1 };
function shot(pos, look, secs = 0) {
  if (!secs) { cam.pos.set(...pos); cam.look.set(...look); return Promise.resolve(); }
  const p0 = cam.pos.clone(), l0 = cam.look.clone(), p1 = V(...pos), l1 = V(...look);
  return tween(secs, (k) => { cam.pos.lerpVectors(p0, p1, k); cam.look.lerpVectors(l0, l1, k); });
}

let active = outside;
let orbit = false;

/* ---------------------------------------------------------------- captions & interactions */

const caption = $('#caption'), capWho = caption.querySelector('.speaker'), capText = caption.querySelector('.text');
const hintEl = $('#hint'), ring = $('#target'), swipeEl = $('#swipe'), fadeEl = $('#fade'), noteEl = $('#note'), card = $('#card');
const VOICE = {
  dog: ['Remi', () => sfx.bark(1), () => dog.play('wag', T)],
  bird: ['Gus', () => sfx.squawk(), () => bird.play('bob', T)],
  rummage: ['Rummage', () => sfx.chitter(1.15, 3), () => rummage.play('talk', T)],
  snatch: ['Snatch', () => sfx.chitter(0.8, 3), () => snatch.play('talk', T)],
  owl: ['Constable Owl', () => sfx.hoot(), () => owl.play('nod', T)],
  family: ['The family', null, null],
};
let advance = null, sayCount = 0;

/** Show a caption and wait for a tap. who is a VOICE key, or '' for the narrator. */
function say(text, who = '', { voice = true, auto = 0 } = {}) {
  const v = VOICE[who];
  capWho.textContent = v ? v[0] : '';
  caption.dataset.who = who;
  caption.classList.toggle('narration', !v);
  caption.classList.remove('waiting');
  caption.classList.add('show');
  if (v && voice && v[1]) v[1]();
  if (v && v[2]) v[2]();
  capText.textContent = '';
  const chars = [...text];
  let i = 0, typing = true;
  return new Promise((resolve) => {
    let autoTimer = null;
    const typer = setInterval(() => { i += 2; capText.textContent = chars.slice(0, i).join(''); if (i >= chars.length) finishTyping(); }, 26);
    function finishTyping() {
      clearInterval(typer); typing = false; capText.textContent = text; caption.classList.add('waiting');
      if (DEMO && PAUSE && ++sayCount >= PAUSE) return;
      if (auto || DEMO) autoTimer = setTimeout(done, DEMO ? 120 : auto);
    }
    function done() { clearTimeout(autoTimer); advance = null; caption.classList.remove('waiting'); resolve(); }
    advance = () => { if (typing) finishTyping(); else { sfx.page(); done(); } };
  });
}
function hideCaption() { caption.classList.remove('show', 'waiting'); }
function hint(text) { hintEl.textContent = text || ''; hintEl.classList.toggle('show', !!text); }
stage.addEventListener('pointerdown', (e) => { if (advance && !e.target.closest('button')) advance(); });

const toScreen = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }; };
let ringAt = null;

/** Wait for a tap near a point in the scene (at is a function returning a world position). */
function tapOn(at, text) {
  hideCaption(); hint(text); ringAt = at; ring.classList.add('show');
  return new Promise((res) => {
    const done = () => { stage.removeEventListener('pointerdown', down); ringAt = null; ring.classList.remove('show'); hint(''); sfx.tap(); res(); };
    const down = (e) => {
      if (e.target.closest('button')) return;
      const s = toScreen(at());
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < Math.max(80, W * 0.16)) done();
    };
    setTimeout(() => stage.addEventListener('pointerdown', down), 50);
    if (DEMO) setTimeout(done, 400);
  });
}

function swipe(dir, text) {
  hideCaption(); hint(text);
  swipeEl.classList.toggle('left', dir === 'left'); swipeEl.classList.add('show');
  return new Promise((res) => {
    let x0 = null;
    const down = (e) => { x0 = e.clientX; };
    const up = (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (dir === 'right' ? dx > 40 : dx < -40) done();
    };
    const done = () => {
      stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointerup', up);
      swipeEl.classList.remove('show'); hint(''); sfx.swish(); res();
    };
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointerup', up);
    if (DEMO) setTimeout(done, 400);
  });
}

function showNote(html) {
  hideCaption();
  noteEl.innerHTML = `${html}<small>tap to put it back</small>`;
  noteEl.hidden = false; sfx.page();
  return new Promise((res) => {
    const close = () => { noteEl.hidden = true; stage.removeEventListener('pointerdown', close); sfx.page(); res(); };
    setTimeout(() => stage.addEventListener('pointerdown', close), 300);
    if (DEMO) setTimeout(close, 500);
  });
}

// A frosty window to wipe clear with a finger.
const frost = (() => {
  const cv = $('#frost'), cx = cv.getContext('2d', { willReadFrequently: true });
  let dpr = 1, wiping = false, resolveWipe = null, lastCheck = 0;
  function paint() {
    const w = cv.width, h = cv.height;
    cx.globalCompositeOperation = 'source-over';
    const g = cx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.1, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, '#dfe9f6f0'); g.addColorStop(1, '#f6fbffff');
    cx.fillStyle = g; cx.fillRect(0, 0, w, h);
    // ice ferns
    cx.strokeStyle = '#ffffffcc'; cx.lineWidth = 1.5 * dpr;
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2;
      for (let j = 0; j < 7; j++) {
        const nx = x + Math.cos(a) * 26 * dpr, ny = y + Math.sin(a) * 26 * dpr;
        cx.beginPath(); cx.moveTo(x, y); cx.lineTo(nx, ny); cx.stroke();
        for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(nx, ny); cx.lineTo(nx + Math.cos(a + s * 0.8) * 12 * dpr, ny + Math.sin(a + s * 0.8) * 12 * dpr); cx.stroke(); }
        x = nx; y = ny; a += (Math.random() - 0.5) * 0.6;
      }
    }
  }
  function rub(e) {
    if (!resolveWipe || !(e.buttons || e.pointerType === 'touch')) return;
    const r = cv.getBoundingClientRect();
    cx.globalCompositeOperation = 'destination-out';
    const R = 48 * dpr;
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, '#000f'); g.addColorStop(0.7, '#000c'); g.addColorStop(1, '#0000');
    cx.save(); cx.translate((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, R, 0, 7); cx.fill(); cx.restore();
    if (Math.random() < 0.12) sfx.swish();
    if (performance.now() - lastCheck > 150) { lastCheck = performance.now(); check(); }
  }
  function check() {
    const w = cv.width, h = cv.height, d = cx.getImageData(0, 0, w, h).data, step = Math.round(14 * dpr);
    let clear = 0, n = 0;
    for (let y = Math.floor(h * 0.08); y < h * 0.8; y += step) for (let x = 0; x < w; x += step) { n++; if (d[(y * w + x) * 4 + 3] < 90) clear++; }
    if (clear / n > 0.42) finish();
  }
  function finish() {
    if (!resolveWipe) return;
    const r = resolveWipe; resolveWipe = null;
    cv.classList.remove('on'); hint(''); sfx.sparkle(5);
    r();
  }
  cv.addEventListener('pointermove', rub);
  cv.addEventListener('pointerdown', rub);
  return {
    resize() { dpr = Math.min(2, devicePixelRatio || 1); cv.width = stage.clientWidth * dpr; cv.height = stage.clientHeight * dpr; if (wiping) paint(); },
    show() { wiping = true; paint(); cv.classList.add('on'); },
    wait(text) {
      hideCaption(); hint(text);
      return new Promise((res) => { resolveWipe = () => { wiping = false; res(); }; if (DEMO) setTimeout(finish, 500); });
    },
  };
})();

async function chapterCard(n) {
  const [title, sub] = CHAPTERS[n];
  fadeEl.innerHTML = `<div class="title"><small>Chapter ${n + 1}</small>${title}<small style="margin-top:8px;text-transform:none;letter-spacing:0">${sub}</small></div>`;
  fadeEl.classList.add('on');
  await sleep(1700);
  $('#chapter').textContent = `${n + 1} · ${title}`;
}
async function fadeIn() { await sleep(300); fadeEl.classList.remove('on'); await sleep(500); }

/* ---------------------------------------------------------------- reset between chapters */

const ballHome = room.balls.map((b) => b.position.clone());
function resetWorld() {
  for (const a of cast) { a.group.removeFromParent(); a.group.visible = true; a.group.rotation.set(0, 0, 0); }
  for (const w of [rummage, snatch]) { for (const k of ['sneak', 'run', 'dizzy', 'tangled', 'snowy', 'spin']) w.set(k, false); }
  snatch.set('sack', true);
  bird.set('fly', false); dog.set('run', false); owl.set('fly', false); owl.set('write', false);
  house.door.rotation.y = 0; house.hallLight.intensity = 0; house.setNeighbours(0);
  van.group.position.set(-3.9, 0, 1.9); van.group.rotation.set(0, 0, 0); van.group.visible = true; van.cases.visible = true;
  ice.visible = false;
  room.door.rotation.y = 0; room.hallLight.intensity = 0;
  room.basket.rotation.set(0, 0, 0);
  room.balls.forEach((b, i) => { b.removeFromParent(); room.basket.add(b); b.position.copy(ballHome[i]); });
  tinsel.visible = false; liftTinsel(0);
  snowball.visible = false; roomSack.visible = false; roomSack.rotation.set(0, 0, 0);
  for (const g of gifts) g.removeFromParent();
  gifts.length = 0;
  mapG.visible = false;
  heroBox.visible = false; heroLid.position.set(0, 0.42, 0); heroLid.rotation.set(0, 0, 0);
  giantBall.visible = false; giantBall.position.y = 0.3;
  medalBox.forEach((m, i) => { m.visible = false; m.removeFromParent(); heroBox.add(m); m.position.copy(medalHome[i]); m.rotation.set(0, 0, 0); m.scale.setScalar(1.6); });
  confetti.visible = false;
  room.clockHands[0].rotation.z = 0; room.clockHands[1].rotation.z = Math.PI / 2;
  cam.sway = 1; orbit = false;
}
const gifts = [];

/* ---------------------------------------------------------------- chapters */

const CHAPTERS = [
  ['The Rush', 'Christmas Eve, at the crack of dawn'],
  ['The Plotters', 'Christmas Eve, as the snow came down'],
  ['The Plan', 'Christmas Eve, by the fire'],
  ['Midnight', 'The stroke of twelve'],
  ['Caught!', 'Five past twelve'],
  ['Home Again', 'Christmas morning'],
];

async function ch1() {
  resetWorld(); active = outside; setOutside('dawn');
  playMusic('rush'); setAmbience({ wind: 0.2 });
  // Remi at the front-room window, Gus on his head
  put(dog, outside, [-1.85, 0.45, 0.22]);
  put(bird, outside, [-1.33, 0.93, 0.72], -0.3);
  // suitcases start by the front door
  const cases = van.cases.children, rest = cases.map((c) => c.position.clone());
  van.cases.visible = false;
  await shot([-0.2, 2.4, 12], [-1.6, 1.9, 1.5]);
  await fadeIn();
  await say('Christmas Eve, at the crack of dawn. The alarm clock had not gone off.');
  await say('Upstairs a door banged. Downstairs somebody shouted, "The flight is at NINE!"');
  // suitcases fly out of the door and onto the roof rack
  van.cases.visible = true;
  hideCaption();
  await Promise.all(cases.map((c, i) => {
    const from = V(3.9, -1.2, -0.5), to = rest[i];
    c.position.copy(from);
    return sleep(i * 350).then(() => tween(0.7, (k) => { c.position.lerpVectors(from, to, k); c.position.y += Math.sin(Math.PI * k) * 1.6; c.rotation.z = (1 - k) * 3; }).then(() => sfx.thud()));
  }));
  await say('Suitcases flew onto the roof. Coats flew onto backs. Everyone piled into the van.');
  sfx.honk();
  await say('"Come ON, everybody!" HONK HONK!');
  await swipe('right', 'Swipe to send the van off to the airport!');
  sfx.engine(3);
  shot([-0.5, 2.4, 13], [0.5, 1.4, 4], 3);
  await travel(van.group, [[-3.9, 0, 4.8], [-3.2, 0, 6.3], [-1.5, 0, 6.6], [22, 0, 6.6]], 3.2, { ease: (p) => p * p, onStep: (d) => van.spin(d / 0.36) });
  van.group.visible = false;
  await shot([-1.3, 1.7, 4.7], [-1.7, 1.45, 0.6], 2.2);
  dog.play('hop', T); bird.play('flap', T);
  await say('Bye! Bye! Have a lovely Christmas! See you... in a...', 'dog');
  await say('Remi. REMI. They have gone to the airport. Without us!', 'bird');
  await say('Don\'t panic, Gus. The pet sitter is coming. There\'s a note on the fridge, look.', 'dog');
  await showNote('<h3>PET SITTER</h3><p>Mrs Mopp will pop in to feed<br>Remi &amp; Gus on the</p><span class="date">26th</span><p>Love, the family xx</p>');
  bird.play('hop', T);
  await say('The twenty-SIXTH?!', 'bird');
  await say('That\'s... two whole sleeps away.', 'dog', { voice: false });
  await say('Luckily the food bowls were full, the fire was glowing, and the tree was twinkling. And under the tree sat a great big pile of presents.');
  dog.play('wag', T);
  await say('Well then. We\'ll just have to look after the house ourselves.', 'dog');
  await say('They had no idea how right that would turn out to be.');
}

async function ch2() {
  resetWorld(); active = outside; setOutside('dusk');
  van.group.visible = false;
  playMusic('sneak'); setAmbience({ wind: 0.35 });
  put(dog, outside, [-1.85, 0.45, 0.22]);
  put(bird, outside, [0.55, 2.62, 1.55], 0.4);
  put(rummage, outside, [11, 0, 4.2], -Math.PI / 2);
  put(snatch, outside, [12, 0, 4.25], -Math.PI / 2);
  await shot([5.6, 1.5, 9.5], [2.2, 1.2, 3.2]);
  await fadeIn();
  await say('That evening the snow came down, thick and soft. Gus sat up on the porch roof, catching snowflakes.');
  await say('And two shadows crept along the street.');
  hideCaption();
  await Promise.all([
    travel(rummage, [[2.1, 0, 4.15]], 4.2, { mode: 'sneak' }),
    sleep(500).then(() => travel(snatch, [[2.9, 0, 4.2]], 4.0, { mode: 'sneak' })),
    shot([4.2, 1.45, 7.6], [1.2, 1.3, 2.4], 4.2),
  ]);
  await Promise.all([turnTo(rummage, Math.PI * 0.92), turnTo(snatch, Math.PI * 0.95)]);
  await shot([5.6, 1.6, 6.8], [0.8, 1.2, 2.2], 1.6);
  await say('Psst. Snatch. Look at that window.', 'rummage');
  await say('Coo! A tree full of fairy lights, and a mountain of presents under it.', 'snatch');
  await tapOn(() => worldPos(bird.group, [0, 0.35, 0]), 'Gus has spotted them. Tap Gus to listen in!');
  // Gus drops silently down onto the snowman's hat
  bird.set('fly', true);
  await travel(bird, [[1.8, 2.4, 2.8], [2.6, 1.86, 2.2]], 1.4);
  bird.set('fly', false); bird.group.rotation.y = 0.9;
  await say('And the family went off in their van this morning. Nobody home.', 'rummage');
  await say('Nobody but a soppy dog and a feather duster.', 'snatch');
  bird.play('hop', T);
  await say('(A FEATHER DUSTER?!)', 'bird', { voice: false });
  await say('So we come back at midnight...', 'rummage');
  await say('...and we take THE LOT!', 'snatch');
  sfx.chitter(1, 8);
  rummage.play('jump', T); snatch.play('jump', T);
  await say('Hee hee hee! Shh! Hee hee!', 'rummage', { voice: false });
  hideCaption();
  shot([2.6, 2.4, 10.5], [-1.5, 1.4, 3.5], 3.2);
  await Promise.all([
    travel(rummage, [[1.6, 0, 4.25], [-12, 0, 4.25]], 5, { mode: 'sneak' }),
    sleep(300).then(() => travel(snatch, [[2.2, 0, 4.3], [-11, 0, 4.3]], 5, { mode: 'sneak' })),
  ]);
  bird.set('fly', true);
  shot([-0.6, 1.8, 4.6], [-1.6, 1.55, 0.8], 2.2);
  await travel(bird, [[0.5, 2.4, 2.6], [-1.3, 1.5, 1.25]], 1.6);
  bird.set('fly', false); bird.group.rotation.y = Math.PI;
  bird.play('flap', T);
  await say('Remi! REMI! Burglars! Two weasels in stripy jumpers! They\'re coming back at MIDNIGHT for the presents!', 'bird');
  dog.play('hop', T);
  await say('Burgle OUR presents? On Christmas Eve? Not on my watch.', 'dog');
}

async function ch3() {
  resetWorld(); active = inside; room.setTime('evening');
  playMusic('plan'); setAmbience({ fire: true });
  mapG.visible = true;
  TRAPS.forEach((t, i) => { t.obj.position.copy(t.home); t.done = false; spotRings[i].visible = true; });
  put(dog, inside, [0.15, 0, -0.75], 0);
  put(bird, inside, [0.75, 0, -0.25], -0.6);
  await shot([1.4, 2.2, 3.6], [0, 0.5, -0.2]);
  await fadeIn();
  await say('Back inside, by the fire, Remi and Gus made a plan. Gus drew the map. Gus is very good with crayons.');
  await shot([0, 3.1, 2.25], [0, 0, 0.55], 1.8);
  await say('They\'ll come up the path, in at the front door, along the hall and into the front room. Straight for the tree.', 'dog');
  await say('Then that\'s where we\'ll be waiting for them!', 'bird');
  await planTraps();
  await say('That should do it.', 'dog');
  // they wait... the clock creeps round to midnight
  await shot([0.1, 2.05, -0.35], [0, 1.72, -2.5], 2);
  setAmbience({ fire: true, tick: true });
  await say('Then they waited. And waited. Tick... tock... tick... tock...');
  hideCaption();
  const [mHand, hHand] = room.clockHands;
  await tween(4, (k) => {
    mHand.rotation.z = -k * Math.PI * 6; hHand.rotation.z = Math.PI / 2 * (1 - k);
    room.lamp.intensity = 2.5 * (1 - k);
  });
  room.setTime('midnight');
  setAmbience({ fire: true });
  sfx.hourChime(12);
  await say('BONG! BONG! BONG! ... twelve times. Midnight.');
}

async function planTraps() {
  hint('Drag each trap to its spot on the map');
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 1, 0), -0.12), hit = V(0, 0, 0);
  let drag = null, busy = false, left = TRAPS.length;
  const ndc = (e) => new THREE.Vector2((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
  return new Promise((resolve) => {
    const place = async (t) => {
      busy = true; t.done = true; left--;
      const from = t.obj.position.clone();
      spotRings[TRAPS.indexOf(t)].visible = false;
      await tween(0.25, (k) => t.obj.position.lerpVectors(from, t.spot, k));
      sfx.collect(); dog.play('wag', T);
      hint('');
      await say(t.line, t.who);
      hideCaption();
      busy = false;
      if (!left) { stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); resolve(); }
      else hint('Drag each trap to its spot on the map');
    };
    const down = (e) => {
      if (busy || advance) return;
      let best = null, bd = Math.max(60, W * 0.13);
      for (const t of TRAPS) {
        if (t.done) continue;
        const s = toScreen(t.obj.position.clone().setY(0.08)), d = Math.hypot(e.clientX - s.x, e.clientY - s.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (best) { drag = best; sfx.tap(); }
    };
    const move = (e) => {
      if (!drag) return;
      ray.setFromCamera(ndc(e), camera);
      if (ray.ray.intersectPlane(plane, hit)) drag.obj.position.set(hit.x, 0.12, hit.z);
    };
    const up = () => {
      if (!drag) return;
      const t = drag; drag = null;
      if (t.obj.position.distanceTo(t.spot.clone().setY(0.12)) < 0.22) place(t);
      else {
        const from = t.obj.position.clone();
        sfx.boing();
        tween(0.35, (k) => t.obj.position.lerpVectors(from, t.home, k));
      }
    };
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up);
    if (DEMO) (async () => { for (const t of TRAPS) { await sleep(300); if (!t.done) await place(t); } })();
  });
}

async function ch4() {
  resetWorld(); active = outside; setOutside('night');
  van.group.visible = false;
  playMusic('sneak'); setAmbience({ wind: 0.25 });
  ice.visible = true;
  put(rummage, outside, [9, 0, 4.2], -Math.PI / 2);
  put(snatch, outside, [10, 0, 4.25], -Math.PI / 2);
  await shot([2.6, 1.5, 6.6], [0.2, 0.7, 2.2]);
  await fadeIn();
  await say('Midnight. Not a creature was stirring, not even a mouse... but two weasels were.');
  hideCaption();
  await Promise.all([
    travel(rummage, [[0.1, 0, 4.2], [0.05, 0, 2.2], [0.05, 0.15, 1.35]], 5.5, { mode: 'sneak' }),
    sleep(700).then(() => travel(snatch, [[0.3, 0, 4.25], [0.3, 0, 2.7]], 5, { mode: 'sneak' })),
    shot([2.5, 2.7, 5.6], [0.05, 0.6, 1.4], 5.5),
  ]);
  await say('Tiptoe, Snatch. Tiptoe...', 'rummage');
  hideCaption();
  let wobble = true;
  const wob = (async () => { while (wobble) { rummage.group.rotation.z = Math.sin(T * 9) * 0.12; await new Promise((r) => setTimeout(r, 30)); } rummage.group.rotation.z = 0; })();
  await tapOn(() => V(0, 0.2, 1.35), 'Rummage is on the icy step. Tap the ice!');
  wobble = false; await wob;
  sfx.slip(); rummage.play('slip', T);
  await travel(rummage, [[-0.9, 0.15, 1.6], [-1.7, 0, 2.1]], 1.0, { face: false, ease: (p) => 1 - (1 - p) ** 2 });
  rummage.set('dizzy', true);
  await say('WHOA-whoa-whoa... OOF!', 'rummage');
  await say('Shhh! You\'ll wake the whole street!', 'snatch');
  await say('It\'s like a flipping ice rink...', 'rummage', { voice: false });
  rummage.set('dizzy', false);
  // Snatch picks the lock; the door swings open
  hideCaption();
  await travel(snatch, [[0.3, 0.15, 1.3]], 1.2, { mode: 'sneak' });
  snatch.group.rotation.y = Math.PI;
  sfx.jingle(5); await sleep(900);
  sfx.creak();
  house.hallLight.intensity = 0.6;
  await tween(1.2, (k) => { house.door.rotation.y = 1.7 * k; });
  await say('Click. Creeeeak.');
  hideCaption();
  await Promise.all([
    travel(snatch, [[0.1, 0.16, 0.55]], 1.1, { mode: 'sneak' }),
    travel(rummage, [[-0.4, 0.15, 1.4], [0, 0.16, 0.6]], 1.6, { mode: 'sneak' }),
  ]);

  // ---- inside, in the dark
  active = inside; room.setTime('midnight'); setAmbience({ fire: true });
  rummage.group.removeFromParent(); snatch.group.removeFromParent();
  put(dog, inside, [-3.25, 0, -0.85], -0.3);
  put(bird, inside, [-2.45, 3.3, -0.78], 0.6);
  snowball.visible = true; snowball.position.set(-2.45, 3.62, -0.66);
  tinsel.visible = true; liftTinsel(0);
  await shot([0.5, 2.4, 4.6], [-2.7, 0.7, 0.0], 0);
  await say('Inside, the front room was dark but for the twinkling tree. Remi hid by the tree with his basket of balls. Gus waited up on the beam.');
  hideCaption();
  sfx.creak(); room.hallLight.intensity = 2;
  await tween(1.2, (k) => { room.door.rotation.y = 1.5 * k; });
  put(rummage, inside, [-4.3, 0, 0.0], Math.PI / 2);
  put(snatch, inside, [-4.3, 0, 0.45], Math.PI / 2);
  await Promise.all([
    travel(rummage, [[-3.5, 0, 0.1], [-3.1, 0, 0.75]], 2.0, { mode: 'sneak' }),
    travel(snatch, [[-3.5, 0, 0.6], [-2.65, 0, 1.15]], 2.2, { mode: 'sneak' }),
  ]);
  await say('Ooooh. Look at it all...', 'snatch');

  // tennis balls
  await tapOn(() => worldPos(dog.group, [0, 1.2, 0]), 'Tap Remi to tip over the tennis balls!');
  dog.play('hop', T);
  sfx.rumble(16);
  await tween(0.35, (k) => { room.basket.rotation.z = 1.3 * k; });
  await Promise.all(room.balls.map((b, i) => {
    const p = worldPos(b); room.basket.remove(b); inside.add(b); b.position.copy(p);
    const to = V(-3.6 + Math.random() * 1.5, 0.07, 0.3 + Math.random() * 1.2), from = b.position.clone();
    return sleep(i * 50).then(() => tween(0.9, (k) => { b.position.lerpVectors(from, to, k); b.position.y = 0.07 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.15 * (1 - k); b.rotation.x += 0.3; }, (p) => 1 - (1 - p) ** 2));
  }));
  sfx.slip(); snatch.play('slip', T);
  snatch.set('sack', false);
  roomSack.visible = true; roomSack.position.set(-2.65, 1.0, 1.0);
  const sackFrom = roomSack.position.clone();
  await Promise.all([
    travel(snatch, [[-1.6, 0, 1.9]], 1.3, { face: false, ease: (p) => 1 - (1 - p) ** 3 }),
    tween(1.0, (k) => { roomSack.position.lerpVectors(sackFrom, V(-1.9, 0, 1.5), k); roomSack.position.y = Math.sin(Math.PI * k) * 1.2; roomSack.rotation.z = k * 1.2; }),
  ]);
  await say('Wheeeee... OOF!', 'snatch');

  // tinsel
  hideCaption();
  await travel(rummage, [[-3.1, 0, -0.3]], 1.2, { mode: 'sneak' });
  await tapOn(() => V(-3.0, 0.15, -0.45), 'Rummage is at the tinsel. Tap it to pull it tight!');
  sfx.boing();
  await tween(0.2, (k) => liftTinsel(k));
  rummage.set('spin', true); rummage.set('tangled', true); tinsel.visible = false;
  sfx.jingle(10);
  await sleep(1300);
  rummage.set('spin', false); rummage.play('slip', T); sfx.crash();
  await say('Help! I\'m all wrapped up like a Christmas present!', 'rummage');

  // snowball
  await say('Never mind him. Presents, presents, PRESENTS...', 'snatch');
  hideCaption();
  await travel(snatch, [[-2.2, 0, -0.85]], 1.8, { mode: 'sneak' });
  snatch.group.rotation.y = Math.PI;
  bird.play('bob', T);
  // Gus swoops down off the beam, clutching the snowball, and hovers over Snatch
  bird.set('fly', true);
  shot([-0.4, 1.8, 3.0], [-2.3, 1.55, -0.7], 1.0);
  await travel(bird, [[-2.3, 2.75, -0.5], [-2.2, 2.2, -0.75]], 1.2, { onStep: () => snowball.position.copy(bird.group.position).add(V(0, 0.28, 0.12)) });
  await tapOn(() => worldPos(bird.group, [0, 0.4, 0]), 'Gus is right above Snatch. Tap Gus to drop the snowball!');
  const sbFrom = snowball.position.clone(), head = worldPos(snatch.head, [0, 0.15, 0]);
  sfx.whoosh(0.5);
  await tween(0.45, (k) => snowball.position.lerpVectors(sbFrom, head, k), (p) => p * p);
  snowball.visible = false; sfx.splat();
  snatch.set('snowy', true); snatch.set('dizzy', true); snatch.play('shiver', T);
  bird.set('fly', false);
  await say('Direct hit!', 'bird');
  await say('Brrrrr! Who threw that?!', 'snatch');
  // Remi's big moment
  hideCaption();
  shot([0.5, 2.4, 4.6], [-2.7, 0.7, 0.0], 0.8);
  await travel(dog, [[-2.4, 0, 0.9]], 0.9, { mode: 'run' });
  dog.group.rotation.y = -2.4;
  sfx.bark(3); dog.play('hop', T);
  await say('WOOF! WOOF! WOOOOF!', 'dog', { voice: false });
  rummage.play('jump', T); snatch.play('jump', T);
  snatch.set('dizzy', false);
  await say('A DOG! RUN FOR IT!', 'rummage');
  hideCaption();
  await Promise.all([
    travel(rummage, [[-3.4, 0, 0.1], [-4.5, 0, 0.1]], 1.3, { mode: 'run' }),
    travel(snatch, [[-3.3, 0, 0.3], [-4.5, 0, 0.3]], 1.1, { mode: 'run' }),
  ]);
}

async function ch5() {
  resetWorld(); active = outside; setOutside('night');
  van.group.visible = false;
  playMusic('caught'); setAmbience({ wind: 0.2 });
  house.door.rotation.y = 1.7; house.hallLight.intensity = 0.8;
  put(dog, outside, [0, 0.16, 1.2], 0);
  put(rummage, outside, [-0.15, 0, 2.4], 0);
  put(snatch, outside, [0.3, 0, 2.2], 0);
  rummage.set('tangled', true); snatch.set('snowy', true);
  await shot([2.0, 1.6, 6.2], [0, 0.9, 2.2]);
  await fadeIn();
  await say('Out of the front door shot two weasels: one wrapped in tinsel, one wearing a snowball for a hat.');
  const flee = Promise.all([
    (async () => { for (let i = 0; i < 6; i++) { rummage.play('jump', T); await travel(rummage, [[-0.15, 0, 2.4 + (i + 1) * 0.25]], 0.55, { face: false }); } })(),
    travel(snatch, [[0.3, 0, 3.6]], 3.2, { mode: 'sneak' }),
  ]);
  for (let n = 1; n <= 3; n++) {
    await tapOn(() => worldPos(dog.group, [0, 1.2, 0.4]), n === 1 ? 'Tap Remi to bark and wake up the street!' : `Again! Louder! (${n}/3)`);
    sfx.bark(2); dog.play('hop', T);
    house.setNeighbours(n * 8);
  }
  await flee;
  await say('All along the street, lights flicked on.');
  // Gus watches from the frosty front-room window
  hideCaption();
  put(bird, outside, [-1.55, 1.12, 0.78], Math.PI);
  bird.group.visible = false;
  await shot([-1.75, 1.6, 0.25], [-0.2, 0.9, 4.2], 0);
  put(owl, outside, [6, 7, 7], -2.4);
  frost.show();
  await frost.wait('Gus is peeping through the frosty window. Wipe away the frost to see!');
  owl.set('fly', true);
  sfx.hoot();
  await travel(owl, [[2.4, 3, 5.5], [1.15, 0.4, 3.95]], 2.2);
  owl.set('fly', false); owl.group.position.y = 0; owl.group.rotation.y = -1.15;
  await Promise.all([turnTo(rummage, 1.2), turnTo(snatch, 1.35)]);
  await say('HALT! In the name of the law!', 'owl');
  await shot([-0.1, 1.6, 7.5], [0.2, 0.85, 3.4], 1.6);
  await say('Well, well, well. Rummage and Snatch. I\'ve been after you two all week, pinching presents all over town.', 'owl');
  owl.set('write', true);
  await say('Now then. Who set all these clever traps?', 'owl', { voice: false });
  owl.set('write', false);
  hideCaption();
  bird.group.visible = true; bird.group.position.set(-0.4, 2.0, 1.4);
  bird.set('fly', true);
  await Promise.all([
    travel(dog, [[-0.95, 0, 2.9]], 1, { mode: 'run' }),
    travel(bird, [[-0.95, 1.6, 3.1]], 1.0),
  ]);
  bird.set('fly', false); bird.group.position.set(-0.95, 1.4, 3.25); bird.group.rotation.y = 0.3; dog.group.rotation.y = 0.3;
  await say('That was us!', 'dog');
  await say('Mostly me.', 'bird');
  owl.play('turn', T);
  await say('Splendid work, the pair of you. And very handy, this tinsel.', 'owl');
  hideCaption();
  owl.set('fly', true); owl.group.position.y = 0.25;
  shot([1.0, 2.2, 9.5], [3.5, 0.8, 4.5], 3);
  const away = Promise.all([
    travel(owl, [[1.0, 0.25, 4.9], [12, 0.25, 4.9]], 7),
    sleep(300).then(() => travel(rummage, [[0.2, 0, 4.4], [11, 0, 4.4]], 7.2, { mode: 'sneak' })),
    sleep(500).then(() => travel(snatch, [[0.6, 0, 4.3], [11.6, 0, 4.4]], 7.2, { mode: 'sneak' })),
  ]);
  await sleep(600);
  await say('And off they all went down the snowy street, to spend Christmas at the police station. (They got mince pies. Even burglars get mince pies at Christmas.)');
  await away;
  await say('Remi and Gus curled up by the fire, and were fast asleep before the clock struck one.');
}

async function ch6() {
  resetWorld(); active = inside; room.setTime('morning');
  playMusic('title'); setAmbience({ fire: true });
  // the mess from last night
  room.basket.rotation.z = 1.3;
  room.balls.forEach((b, i) => { b.removeFromParent(); inside.add(b); b.position.set(-3.7 + (i * 0.37) % 1.3, 0.07, 0.2 + ((i * 0.53) % 1.1)); });
  roomSack.visible = true; roomSack.position.set(-1.9, 0, 1.5); roomSack.rotation.set(0, 0.4, 0);
  put(dog, inside, [1.55, 0.1, -1.6], -0.5);
  put(bird, inside, [2.55, 1.48, -2.1], -0.4);
  await shot([1.3, 2.0, 4.8], [0.9, 1.1, -1.2]);
  await fadeIn();
  await say('Christmas morning. The snow had stopped, and the sun was shining.');
  hideCaption();
  sfx.engine(2); await sleep(1500); sfx.honk();
  await say('Then, from outside... a very familiar HONK HONK.');
  sfx.creak(); room.hallLight.intensity = 2;
  await tween(1, (k) => { room.door.rotation.y = 1.5 * k; });
  dog.play('hop', T); bird.play('flap', T);
  await say('We\'re HOME! The airport was snowed in, so we drove straight back!', 'family');
  await say('Oh, Remi! Gus! You poor things, all on your own on Christmas Eve!', 'family');
  await shot([-0.3, 2.0, 4.0], [-2.0, 0.5, 1.2], 1.6);
  await say('...Why are there tennis balls everywhere? And whose sack is THIS?', 'family');
  await tapOn(() => worldPos(roomSack, [0, 0.35, 0]), 'Tap the sack to see what\'s inside');
  sfx.pop();
  await Promise.all([[0xc8202f, 0xffd447], [0x2f7fc4, 0xffffff], [0xd05ac8, 0xffd447], [0xe6772a, 0x2f7a3e]].map(([c, r], i) => {
    const g = present(inside, { w: 0.26, h: 0.2, d: 0.26, color: c, ribbon: r, pos: [-1.9, 0.4, 1.5], rotY: i });
    gifts.push(g);
    return tween(0.7, (k) => { g.position.set(-1.9 + (i - 1.5) * 0.4 * k, 0.4 + Math.sin(Math.PI * k) * 0.8 - k * 0.4, 1.5 + k * 0.5); });
  }));
  await say('Inside were presents with labels: "For No. 3". "To the Hendersons". "For Grandma Pip at No. 12". Presents from all over the street!');
  sfx.knock();
  await say('Knock knock knock.');
  hideCaption();
  put(owl, inside, [-4.3, 0, 0.3], Math.PI / 2);
  await travel(owl, [[-2.85, 0, 0.75]], 1.4);
  owl.group.rotation.y = 1.0;
  await say('Merry Christmas! I\'ve come for those presents, to take them back to the neighbours.', 'owl');
  await say('Your two caught the Weasel Gang last night. Ice on the step, tennis balls, tinsel AND a snowball. Best guard dog and guard conure in town.', 'owl');
  await say('They did WHAT?!', 'family');
  await say('The police station sent them this.', 'owl', { voice: false });
  hideCaption();
  heroBox.visible = true; heroBox.position.set(-0.4, 0, 0.6); heroBox.rotation.set(0, 0.3, 0);
  // Remi and Gus come over
  dog.group.position.set(0.5, 0, -0.5); dog.group.rotation.y = -0.69;
  bird.group.position.set(0.15, 1.38, -0.08); bird.group.rotation.y = -0.69;
  await shot([0.2, 1.85, 3.2], [-0.05, 0.85, 0.0], 1.4);
  await tapOn(() => V(-0.4, 0.5, 0.6), 'Tap the present to open it!');
  playMusic('finale');
  sfx.reveal();
  await tween(0.6, (k) => { heroLid.position.set(-k * 0.75, 0.42 + Math.sin(Math.PI * k) * 0.8 - k * 0.3, -k * 0.3); heroLid.rotation.z = k * 1.5; });
  burst(V(-0.4, 0.6, 0.6));
  giantBall.visible = true;
  medalBox.forEach((m) => { m.visible = true; });
  await tween(0.6, (k) => { giantBall.position.y = 0.3 + k * 0.5; medalBox.forEach((m, i) => { m.position.y = 0.4 + k * 0.6; m.position.x = (i ? 0.15 : -0.15); }); });
  // the medals fly to Remi's collar and Gus's chest
  // attach to the inner rig (the part the hop/flap animations move), not the outer group
  const targets = [[dog.group.children[0], [0, 0.66, 0.72], 1.3], [bird.group.children[0], [0, 0.3, 0.19], 0.55]];
  await Promise.all(medalBox.map((m, i) => {
    const [obj, off, s] = targets[i];
    inside.attach(m);
    const from = m.position.clone(), to = worldPos(obj, off), s0 = m.scale.x;
    return tween(0.8, (k) => { m.position.lerpVectors(from, to, k); m.position.y += Math.sin(Math.PI * k) * 0.4; m.scale.setScalar(s0 + (s - s0) * k); })
      .then(() => { obj.attach(m); });
  }));
  sfx.collect(); dog.play('wag', T); bird.play('bob', T);
  await say('Two gold medals: one for the bravest dog, one for the cleverest conure. And a giant tennis ball, just for Remi.');
  await say('Merry Christmas, you two heroes!', 'family');
  dog.play('hop', T);
  await say('Merry Christmas, everyone!', 'dog');
  bird.play('flap', T);
  await say('Merry Christmas! ...Can I have more crayons for Christmas too?', 'bird');
  await say('And it was the merriest Christmas that house had ever had.');
}

const CHAPTER_FNS = [ch1, ch2, ch3, ch4, ch5, ch6];

/* ---------------------------------------------------------------- title & end */

function titleScene() {
  resetWorld(); active = outside; setOutside('dusk'); van.group.visible = false;
  put(dog, outside, [-1.85, 0.45, 0.22]);
  put(bird, outside, [-1.33, 0.93, 0.72], -0.3);
  orbit = true;
  cam.look.set(-0.6, 2.2, 1);
  $('#chapter').textContent = '';
}

const chapterButtons = () => `<div class="chapters">${CHAPTERS.map(([t], i) => `<button data-ch="${i}">${i + 1}. ${t}</button>`).join('')}</div>`;

function showCard(html) {
  card.innerHTML = `<div class="box">${html}</div>`;
  card.classList.add('show');
  return new Promise((res) => {
    card.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      initAudio(); sfx.tap();
      card.classList.remove('show');
      res(+b.dataset.ch || 0);
    }));
  });
}

async function run(from) {
  for (let i = from; i < CHAPTER_FNS.length; i++) {
    hint(''); hideCaption();
    await chapterCard(i);
    await CHAPTER_FNS[i]();
    hideCaption();
    await sleep(400);
  }
  fadeEl.innerHTML = ''; hideCaption();
  const pick = await showCard(`<h2>The End</h2><p class="sub">Merry Christmas from Remi and Gus!</p>
    <p>Rummage and Snatch say sorry. (Mostly.)</p>
    <button class="big" data-ch="0">Read it again</button>${chapterButtons()}`);
  run(pick);
}

async function main() {
  titleScene();
  if (DEMO) { initAudio(); run(START); return; }
  const pick = await showCard(`<h1>Paws Off the Presents!</h1><p class="sub">A Christmas Eve story starring Remi and Gus</p>
    <p>Tap to turn the page. When the story needs your help, it will ask you to tap, swipe, drag or wipe.</p>
    <button class="big" data-ch="${START}">Begin the story</button>${chapterButtons()}`);
  run(pick);
}

/* ---------------------------------------------------------------- audio toggles */

const bm = $('#btn-music'), bs = $('#btn-sfx');
bm.addEventListener('click', () => { const on = bm.getAttribute('aria-pressed') !== 'true'; bm.setAttribute('aria-pressed', on); initAudio(); setMusic(on); });
bs.addEventListener('click', () => { const on = bs.getAttribute('aria-pressed') !== 'true'; bs.setAttribute('aria-pressed', on); initAudio(); setSfx(on); });
card.addEventListener('pointerdown', () => { initAudio(); playMusic('title'); }, { once: true });

/* ---------------------------------------------------------------- loop */

addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  T = clock.elapsedTime;
  for (const tw of [...tweens]) {
    const p = Math.min(1, (T - tw.t0) / tw.dur);
    tw.fn(tw.ease(p), p);
    if (p >= 1) { tweens.delete(tw); tw.res(); }
  }
  for (const a of cast) if (a.group.parent) a.update(T, dt);
  if (active === outside) {
    house.update(T); outSnow(dt, T);
    if (ice.visible) iceGlints.forEach((g, i) => g.scale.setScalar(0.05 * Math.max(0, Math.sin(T * 3 + i * 1.7))));
  } else {
    room.update(T, dt); updateConfetti(dt);
    if (mapG.visible) spotRings.forEach((r, i) => r.scale.setScalar(1 + Math.sin(T * 5 + i) * 0.15));
  }
  if (orbit) {
    const a = Math.sin(T * 0.12) * 0.35;
    cam.pos.set(-0.6 + Math.sin(a) * 13, 3.0, 1 + Math.cos(a) * 13);
  }
  camera.position.copy(cam.pos);
  camera.position.x += Math.sin(T * 0.37) * 0.04 * cam.sway;
  camera.position.y += Math.sin(T * 0.29) * 0.03 * cam.sway;
  camera.lookAt(cam.look);
  if (ringAt) {
    const s = toScreen(ringAt());
    ring.style.left = `${s.x}px`; ring.style.top = `${s.y}px`;
  }
  renderer.render(active, camera);
});

window.__story = { traps: TRAPS, toScreen, hint: () => hintEl.textContent, renderer, camera, cam, room, house, cast: { dog, bird, rummage, snatch, owl }, calls: () => renderer.info.render.calls, T: () => T };
main();
