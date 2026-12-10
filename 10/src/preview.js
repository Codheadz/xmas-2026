// Art preview for Advent Pairs: the calendar with the conure opening doors,
// and a gallery of the twelve pictures.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { createBoard, createDoor, createRoom, cellCentre, flicker, PICTURES, DOOR, DEPTH } from './props.js';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a1418);
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6b4a3a, 1.9));
const key = new THREE.DirectionalLight(0xfff0d8, 1.6);
key.position.set(3, 6, 8);
scene.add(key);
const fireLight = new THREE.PointLight(0xff8a3a, 6, 8);
fireLight.position.set(0, -1.6, 1);
scene.add(fireLight);

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

// ---------------------------------------------------------------- calendar view
const calView = new THREE.Group();
scene.add(calView);
const room = createRoom();
calView.add(room);

const COLS = 4, ROWS = 6;
const board = createBoard(COLS, ROWS);
const { w: BW, h: BH, roofTop } = board.userData;
board.position.set(0, room.userData.mantelTop + BH / 2 + 0.27, 0);
calView.add(board);

const nums = Array.from({ length: COLS * ROWS }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
const doors = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    const p = cellCentre(c, r, COLS, ROWS);
    const pic = PICTURES[i % 12].make();
    pic.position.set(p.x, p.y, -DEPTH + 0.3);
    pic.scale.setScalar(1.05);
    board.add(pic);
    const door = createDoor(nums[i], (i * 3 + r) % 5);
    door.position.set(p.x - DOOR / 2, p.y, 0);
    board.add(door);
    doors.push({ door, pic, angle: 0, target: 0 });
  }
}

const dog = createDog();
dog.group.position.set(-1.6, room.userData.floor, 1.6);
dog.group.rotation.y = 0.35;
calView.add(dog.group);

const conure = createConure();
conure.group.scale.setScalar(0.9);
const perch = new THREE.Vector3(0.9, board.position.y + BH / 2 + 0.25, 0.25);
conure.group.position.copy(perch);
calView.add(conure.group);

// ---------------------------------------------------------------- gallery view
const galView = new THREE.Group();
galView.visible = false;
scene.add(galView);
const gallery = PICTURES.map((p, i) => {
  const g = p.make();
  const col = i % 3, row = Math.floor(i / 3);
  g.position.set((col - 1) * 1.35, (1.5 - row) * 1.35, 0);
  g.scale.setScalar(1.3);
  galView.add(g);
  return g;
});
const labels = document.getElementById('labels');
const labelEls = PICTURES.map((p) => {
  const s = document.createElement('span');
  s.textContent = p.name;
  labels.appendChild(s);
  return s;
});

// ---------------------------------------------------------------- conure's job
// A little queue: fly to a door, pull it open by the knob, fly back up.
let job = null;
let autoplay = true;
const tmp = new THREE.Vector3();
const knobWorld = (d) => d.door.localToWorld(tmp.set(DOOR - 0.13, -0.05, 0.1)).clone();

function nextJob(t) {
  const shut = doors.filter((d) => d.target === 0);
  if (!shut.length) {
    doors.forEach((d) => { d.target = 0; });
    job = { kind: 'rest', t0: t, until: t + 1.5 };
    return;
  }
  const d = shut[Math.floor(Math.random() * shut.length)];
  job = { kind: 'fly', d, t0: t, from: conure.group.position.clone() };
  conure.set('fly', true);
}

function runJob(t) {
  if (!job) { if (autoplay) nextJob(t); return; }
  const g = conure.group;
  const p = t - job.t0;
  if (job.kind === 'fly') {
    const to = knobWorld(job.d).add(new THREE.Vector3(0.2, -0.55, 0.12));
    const k = Math.min(1, p / 0.55);
    const e = k * k * (3 - 2 * k);
    g.position.lerpVectors(job.from, to, e);
    g.position.y += Math.sin(Math.PI * k) * 0.5;
    g.rotation.y = to.x < job.from.x ? -0.9 : 0.9;
    if (k >= 1) { job = { kind: 'pull', d: job.d, t0: t }; conure.set('fly', false); conure.play('bob', t); }
  } else if (job.kind === 'pull') {
    job.d.target = 1;
    const to = knobWorld(job.d).add(new THREE.Vector3(0.2, -0.55, 0.12));
    g.position.lerp(to, 0.35);
    g.rotation.y = -1.2;
    if (p > 0.6) { job = { kind: 'home', t0: t, from: g.position.clone() }; conure.set('fly', true); }
  } else if (job.kind === 'home') {
    const k = Math.min(1, p / 0.5);
    g.position.lerpVectors(job.from, perch, k * k * (3 - 2 * k));
    g.rotation.y = 0.4;
    if (k >= 1) { conure.set('fly', false); job = { kind: 'rest', t0: t, until: t + 0.5 }; dog.play('wag', t); }
  } else if (job.kind === 'rest') {
    g.rotation.y *= 0.9;
    if (t > job.until) job = null;
  }
}

// ---------------------------------------------------------------- ui
const $ = (id) => document.getElementById(id);
function view(cal) {
  calView.visible = cal;
  galView.visible = !cal;
  labels.style.display = cal ? 'none' : '';
  $('v-cal').classList.toggle('on', cal);
  $('v-pics').classList.toggle('on', !cal);
  resize();
}
$('v-cal').onclick = () => view(true);
$('v-pics').onclick = () => view(false);
$('open-all').onclick = () => { autoplay = false; doors.forEach((d) => { d.target = 1; }); };
$('close-all').onclick = () => { autoplay = true; doors.forEach((d) => { d.target = 0; }); };

// Fit a w × h box (centred at cy) into the view.
function fit(w, h, cy) {
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const distH = h / 2 / Math.tan(vfov / 2);
  const distW = w / 2 / Math.tan(vfov / 2) / camera.aspect;
  const dist = Math.max(distH, distW);
  camera.position.set(0, cy + 0.3, dist + 1);
  camera.lookAt(0, cy, 0);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (calView.visible) {
    const top = board.position.y + roofTop + 0.4;
    const bottom = room.userData.floor - 0.2;
    fit(BW + 0.7, top - bottom + 1.4, (top + bottom) / 2 - 0.5);
  } else {
    fit(4.4, 6.4, -0.3);
  }
}
addEventListener('resize', resize);
view(true);

window.__preview = { view, doors, openAll: () => $('open-all').onclick() };

// ---------------------------------------------------------------- loop
const clock = new THREE.Timer();
renderer.setAnimationLoop(() => {
  clock.update();
  const t = clock.getElapsed();
  if (calView.visible) {
    runJob(t);
    for (const d of doors) {
      d.angle += (d.target - d.angle) * 0.14;
      d.door.rotation.y = -1.95 * d.angle;
    }
    conure.update(t);
    dog.update(t);
    flicker(room.userData.flames, t);
    fireLight.intensity = 5 + Math.sin(t * 13) * 0.8 + Math.sin(t * 7.3) * 0.6;
  } else {
    gallery.forEach((g, i) => {
      g.rotation.y = Math.sin(t * 0.9 + i) * 0.7;
      const v = g.position.clone().add(new THREE.Vector3(0, -0.62, 0)).project(camera);
      labelEls[i].style.left = `${(v.x + 1) / 2 * innerWidth}px`;
      labelEls[i].style.top = `${(1 - v.y) / 2 * innerHeight}px`;
    });
  }
  renderer.render(scene, camera);
});
