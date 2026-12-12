// Art preview for Frozen Pond: a sample pond where the dog solves the puzzle
// in three slides (crossing cracked ice, which breaks behind it), and a
// close-up line-up of the new pieces.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { createPond, createRock, createSnowman, createTree, createSnowPatch, createCrack, createHole, createPresent, createSparkles, createSpray, cellPos } from './props.js';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c4e6);
scene.fog = new THREE.Fog(0xa9c4e6, 22, 45);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

// ---------------------------------------------------------------- sample pond
const W = 7, H = 9;
const LEVEL = [
  '....R..',
  '.....P.',
  '.R.....',
  '...T...',
  '......R',
  'S..C.~.',
  '..R....',
  '.O...S.',
  '...D...'
];
const pondView = new THREE.Group();
scene.add(pondView);
const pond = createPond(W, H);
pondView.add(pond);

const v = new THREE.Vector3();
const place = (obj, c, r) => { cellPos(W, H, c, r, v); obj.position.set(v.x, 0, v.z); pondView.add(obj); return obj; };
let start, present, crack, hole, crackCell;
let n = 0;
LEVEL.forEach((row, r) => [...row].forEach((ch, c) => {
  if (ch === 'R') place(createRock(n++), c, r);
  if (ch === 'S') place(createSnowman(n++), c, r).rotation.y = 0.3;
  if (ch === 'T') place(createTree(n++), c, r);
  if (ch === '~') place(createSnowPatch(), c, r);
  if (ch === 'O') place(createHole(), c, r);
  if (ch === 'C') { crack = place(createCrack(), c, r); hole = place(createHole(), c, r); hole.visible = false; crackCell = [c, r]; }
  if (ch === 'P') { present = place(createPresent(0), c, r); present.add(createSparkles()); }
  if (ch === 'D') start = [c, r];
}));
const sparkles = present.children.at(-1);

const dog = createDog();
dog.group.scale.setScalar(0.72);
pondView.add(dog.group);
const spray = createSpray();
pondView.add(spray.group);

const conure = createConure();
conure.group.position.copy(pond.userData.perch);
conure.group.rotation.y = pond.userData.signYaw + 0.3;
conure.group.scale.setScalar(1.3);
pondView.add(conure.group);

// Slide rules: stop in front of anything solid or the bank, stop on a snow
// patch or the present.
const at = (c, r) => (r < 0 || r >= H || c < 0 || c >= W ? '#' : LEVEL[r][c]);
function slide([c, r], [dc, dr], broken) {
  for (;;) {
    const nc = c + dc, nr = r + dr, ch = at(nc, nr);
    if ('#RSTO'.includes(ch) || (broken && nc === crackCell[0] && nr === crackCell[1])) return [c, r];
    c = nc; r = nr;
    if (ch === '~' || ch === 'P') return [c, r];
  }
}
const MOVES = [[0, -1], [1, 0], [0, -1]];
const yawOf = ([dc, dr]) => Math.atan2(dc, dr);

let demo;
function resetDemo(t) {
  demo = { cell: [...start], step: 0, phase: 'wait', t0: t, broken: false, from: null, to: null, dir: null };
  crack.visible = true; hole.visible = false;
  present.userData.lid.position.y = 0.4; present.userData.lid.rotation.z = 0;
  cellPos(W, H, ...start, dog.group.position);
  dog.group.rotation.set(0, Math.PI, 0);
}

function runDemo(t) {
  const d = demo;
  const g = dog.group;
  if (d.phase === 'wait' && t - d.t0 > 1.0) {
    if (d.step >= MOVES.length) { resetDemo(t); return; }
    d.dir = MOVES[d.step++];
    d.from = [...d.cell];
    d.to = slide(d.cell, d.dir, d.broken);
    d.len = Math.abs(d.to[0] - d.from[0]) + Math.abs(d.to[1] - d.from[1]);
    d.phase = 'slide'; d.t0 = t;
    g.rotation.y = yawOf(d.dir);
  }
  if (d.phase === 'slide') {
    const dur = 0.12 + d.len * 0.13;
    const p = Math.min(1, (t - d.t0) / dur);
    const e = 1 - (1 - p) * (1 - p);
    const k = d.len * e;
    const c = d.from[0] + d.dir[0] * k, r = d.from[1] + d.dir[1] * k;
    cellPos(W, H, c, r, g.position);
    g.rotation.z = Math.sin(t * 20) * 0.06;
    g.rotation.x = -0.12;
    if (Math.random() < 0.6) spray.emit(g.position.x, g.position.z, d.dir[0], d.dir[1]);
    // Cracked ice breaks once the dog has passed over it.
    const [cc, cr] = crackCell;
    const passed = (d.dir[0] && cr === d.from[1] && (cc - d.from[0]) * d.dir[0] > 0 && (c - cc) * d.dir[0] > 0.6)
      || (d.dir[1] && cc === d.from[0] && (cr - d.from[1]) * d.dir[1] > 0 && (r - cr) * d.dir[1] > 0.6);
    if (passed && !d.broken) { d.broken = true; crack.visible = false; hole.visible = true; }
    if (p >= 1) {
      d.cell = d.to; g.rotation.z = 0; g.rotation.x = 0;
      d.phase = 'wait'; d.t0 = t;
      dog.play(d.step >= MOVES.length ? 'hop' : 'wag', t);
      if (d.step >= MOVES.length) { conure.play('flap', t); d.t0 = t - 1.5; d.won = t; }
    }
  }
  // Present pops its lid when reached.
  if (d.step >= MOVES.length && d.phase === 'wait') {
    const q = Math.min(1, (t - d.won) * 3);
    present.userData.lid.position.y = 0.4 + Math.sin(q * Math.PI * 0.5) * 0.35;
    present.userData.lid.rotation.z = q * 0.6;
  }
}

// ---------------------------------------------------------------- line-up
const lineup = new THREE.Group();
lineup.visible = false;
scene.add(lineup);
const lg = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ color: 0xc6e9fa }));
lg.rotation.x = -Math.PI / 2;
lineup.add(lg);
const lp = createPresent(1);
lp.add(createSparkles());
const items = [createRock(1), createSnowman(1), createTree(2), createSnowPatch(), createCrack(), createHole(), lp];
const names = ['Rock', 'Snowman', 'Tree', 'Snow patch', 'Cracked ice', 'Hole', 'Present'];
const GAP = 1.15;
items.forEach((it, i) => { it.position.set((i - (items.length - 1) / 2) * GAP, 0, 0); lineup.add(it); });

// ---------------------------------------------------------------- views
let view = 'pond';
const labelBox = document.getElementById('labels');
function setView(name) {
  view = name;
  pondView.visible = name === 'pond';
  lineup.visible = name === 'lineup';
  document.querySelectorAll('#bar button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === name));
  labelBox.innerHTML = '';
  if (name === 'lineup') names.forEach((t) => { const s = document.createElement('span'); s.textContent = t; labelBox.appendChild(s); });
}
document.querySelectorAll('#bar button[data-v]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.v)));

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const tmp = new THREE.Vector3();
const clock = new THREE.Timer();
clock.update();
resetDemo(0);
renderer.setAnimationLoop(() => {
  clock.update();
  const t = clock.getElapsed();
  const dt = Math.min(clock.getDelta(), 0.05);
  const fov = THREE.MathUtils.degToRad(camera.fov / 2);

  if (view === 'pond') {
    // Fit the whole pond plus bank, whatever the screen shape.
    const need = Math.max((H + 2.2) / 2 / Math.tan(fov), (W + 1.6) / 2 / Math.tan(fov) / camera.aspect);
    camera.position.set(0, need * 0.86, need * 0.52 + 0.6);
    camera.lookAt(0, 0, -0.4);
    runDemo(t);
  } else {
    const w = items.length * GAP;
    const d = Math.max(5, (w / 2 + 0.6) / Math.tan(fov) / camera.aspect);
    camera.position.set(0, d * 0.55, d * 0.85);
    camera.lookAt(0, 0.35, 0);
    items.forEach((it, i) => {
      if (i !== 4 && i !== 5) it.rotation.y = Math.sin(t * 0.8 + i) * 0.6;
      it.updateMatrixWorld();
      const p = it.getWorldPosition(tmp).setZ(0.6).project(camera);
      const el = labelBox.children[i];
      if (el) { el.style.left = `${((p.x + 1) / 2) * innerWidth}px`; el.style.top = `${((1 - p.y) / 2) * innerHeight + 6}px`; }
    });
    lp.children.at(-1).userData.update(t);
  }

  present.userData.box.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05;
  sparkles.userData.update(t);
  spray.update(dt);
  dog.update(t);
  conure.update(t);
  renderer.render(scene, camera);
});

window.__preview = { setView, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
