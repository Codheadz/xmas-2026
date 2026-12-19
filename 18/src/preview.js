// Dev preview: the cast, the toys and machines, and a stretch of factory floor.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDog, createConure, toon } from './mascots3d.js';
import {
  createElf, ELF_LOOKS, makeCar, CAR_COLORS, makeTrain, makeTrolley, makeBelt, makeCrate,
  makeBlocker, BLOCKERS, makeBow, makeBell, createSweeper, laneFloor, createRailDressing,
  createPressLane, createPaintLane, bakeTree, COLS, VAT_Y
} from './factory.js';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(e.message));

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;

function lights(scene, box = 6) {
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x6a4a5a, 1.6));
  const key = new THREE.DirectionalLight(0xffe8c8, 2.0);
  key.position.set(-3, 8, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -box, right: box, top: box, bottom: -box, far: 40 });
  key.shadow.bias = -0.0005;
  scene.add(key);
  return key;
}
const BG = 0x2a1c2e;

// Remi with his own copies of materials so he can be turned pink
const dog = createDog(), bird = createConure();
bakeTree(dog.group); bakeTree(bird.group);
const remiMats = [];
dog.group.traverse((o) => {
  if (o.isMesh && o.material.isMeshToonMaterial) { o.material = o.material.clone(); remiMats.push([o.material, o.material.color.clone()]); }
});
const PINK = new THREE.Color(0xff6fb0);
let pinkUntil = -1;

// ---- cast stage
const cast = new THREE.Scene();
cast.background = new THREE.Color(BG);
cast.fog = new THREE.Fog(BG, 9, 22);
lights(cast, 4);
const castFloor = laneFloor('bench'); castFloor.scale.set(1, 1, 8); castFloor.position.z = 0; cast.add(castFloor);
const elves = ELF_LOOKS.map((l) => createElf(l));

// ---- toys stage
const toys = new THREE.Scene();
toys.background = new THREE.Color(BG);
toys.fog = new THREE.Fog(BG, 14, 34);
lights(toys, 9);
for (let i = -5; i <= 5; i++) { const f = laneFloor(i % 3 === 0 ? 'road' : 'bench'); f.position.z = i; toys.add(f); }
const toyAnims = [];
CAR_COLORS.forEach((c, i) => { const car = makeCar(c); car.position.set(-4.5 + i * 2, 0, 2.6); toys.add(car); toyAnims.push(car); });
const trolley = makeTrolley(ELF_LOOKS[1]); trolley.position.set(3.8, 0, 2.6); toys.add(trolley);
const train = makeTrain(3); train.position.set(4.5, 0, 0.9); toys.add(train); toyAnims.push(train);
const belt = makeBelt(3); belt.position.set(-4, 0.1, -0.8); toys.add(belt);
const crate = makeCrate(); crate.position.set(-1.6, 0.25, -0.8); toys.add(crate);
const bow = makeBow(); bow.position.set(0, 0.45, -0.8); toys.add(bow);
const bell = makeBell(); bell.position.set(1, 0.45, -0.8); toys.add(bell);
BLOCKERS.forEach((k, i) => { const b = makeBlocker(k, i); b.position.set(-5 + i * 2, 0, -2.5); toys.add(b); });
const sweeper = createSweeper(); sweeper.group.position.set(0, 0, -5); sweeper.group.rotation.y = Math.PI; toys.add(sweeper.group);

// ---- a stretch of factory floor, from the game camera
const floor = new THREE.Scene();
floor.background = new THREE.Color(BG);
floor.fog = new THREE.Fog(BG, 14, 26);
const floorKey = lights(floor, 10);
floorKey.position.set(-4, 12, 4);
floorKey.target.position.set(0, 0, -5); floor.add(floorKey.target);
const LANES = ['bench', 'bench', 'bench', 'road', 'road', 'bench', 'rail', 'vat', 'vat', 'vat', 'bench', 'press', 'paint', 'road', 'bench', 'rail', 'road', 'bench'];
const movers = [], machines = [];
let rail = null, railTrain = null, railX = -2;
LANES.forEach((type, i) => {
  const row = i - 2, z = -row;
  const f = laneFloor(type); f.position.z = z; floor.add(f);
  const add = (obj, x, speed, y = 0) => {
    obj.position.set(x, y, z);
    if (speed < 0) obj.rotation.y = Math.PI;
    floor.add(obj); movers.push({ obj, speed, y });
  };
  if (type === 'road') {
    const dir = row % 2 ? 1 : -1;
    if (row === 2) [-7, -1, 5].forEach((x, k) => add(makeTrolley(ELF_LOOKS[k % 3], k), x, 1.1 * dir));
    else [-8, -3, 3, 8].forEach((x, k) => add(makeCar(CAR_COLORS[(k + row) % 4]), x, 2.2 * dir));
  }
  if (type === 'vat') {
    const dir = row % 2 ? 1 : -1;
    if (row === 6) [-9, -4, 1, 6].forEach((x) => add(makeCrate(), x, 1.0 * dir, VAT_Y + 0.2));
    else [-8, -1.5, 5].forEach((x, k) => add(makeBelt(2 + ((k + row) % 3)), x, 1.4 * dir, VAT_Y + 0.1));
  }
  if (type === 'bench' && row > 1) {
    [-3, 1, 3].forEach((c, k) => { const b = makeBlocker(BLOCKERS[(row + k) % 6], row + k); b.position.set(c, 0, z); floor.add(b); });
  }
  if (type === 'rail' && !rail) {
    rail = createRailDressing(); rail.group.position.z = z; floor.add(rail.group);
    railTrain = makeTrain(3, row); railTrain.position.set(railX, 0, z); floor.add(railTrain);
  } else if (type === 'rail') { const r = createRailDressing(); r.group.position.z = z; floor.add(r.group); }
  if (type === 'press') { const p = createPressLane(); p.group.position.z = z; floor.add(p.group); machines.push(p); }
  if (type === 'paint') { const p = createPaintLane(); p.group.position.z = z; floor.add(p.group); machines.push(p); }
});
const bow2 = makeBow(); bow2.position.set(2, 0.45, -3); floor.add(bow2);
const bell2 = makeBell(); bell2.position.set(-2, 0.45, -10); floor.add(bell2);
const floorSweeper = createSweeper(); floorSweeper.group.position.set(0, 0, 2.6); floor.add(floorSweeper.group);

const scenes = { cast, toys, floor };
let view = 'cast', scene = cast;
const actors = [dog, bird, ...elves];
function place() {
  for (const a of [dog, bird, ...elves]) a.group.removeFromParent(), a.group.rotation.set(0, 0, 0), a.group.position.set(0, 0, 0), a.group.scale.setScalar(1);
  const portrait = innerWidth < innerHeight;
  if (view === 'cast') {
    dog.group.position.set(-1.6, 0, 0.3); dog.group.rotation.y = 0.5;
    bird.group.position.set(-0.6, 0, 0.9);
    elves.forEach((e, i) => { e.group.position.set(0.1 + i * 0.6, 0, -0.1 + (i % 2) * 0.4); e.group.rotation.y = -0.25; });
    cast.add(dog.group, bird.group, ...elves.map((e) => e.group));
    camera.position.set(0.1, 1.6, portrait ? 8 : 4.8); controls.target.set(0.1, 0.55, 0);
    controls.minDistance = 1.2; controls.maxDistance = 10;
  } else if (view === 'toys') {
    camera.position.set(0, 7, portrait ? 12 : 9); controls.target.set(0, 0.3, -1.2);
    controls.minDistance = 2; controls.maxDistance = 25;
  } else {
    dog.group.scale.setScalar(0.62); dog.group.rotation.y = Math.PI;
    bird.group.scale.setScalar(0.7); bird.group.position.set(0.6, 1.4, -2.2); bird.group.rotation.y = Math.PI; bird.set('fly', true);
    floor.add(dog.group, bird.group);
    camera.position.set(1.6, portrait ? 11 : 8, portrait ? 4.8 : 5); controls.target.set(0.2, 0, -4.4);
    controls.minDistance = 3; controls.maxDistance = 25;
  }
  if (view !== 'floor') bird.set('fly', false);
  scene = scenes[view];
  document.getElementById('title').textContent = { cast: 'Remi, Gus and the elves', toys: 'Toys and machines', floor: 'The factory floor' }[view];
  document.getElementById('cast-row').hidden = view !== 'cast';
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
}
place();

const clock = new THREE.Clock();
document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  const t = clock.elapsedTime;
  if (b.dataset.view) { view = b.dataset.view; place(); return; }
  const toggle = b.hasAttribute('data-toggle');
  const on = toggle && b.getAttribute('aria-pressed') !== 'true';
  if (toggle) b.setAttribute('aria-pressed', on);
  if (b.dataset.e) for (const e of elves) toggle ? e.set(b.dataset.e, on) : e.play(b.dataset.e, t);
  if (b.dataset.p === 'hop') dog.play('hop', t);
  if (b.dataset.p === 'flap') bird.play('flap', t);
  if (b.dataset.p === 'paint') pinkUntil = t + 1.6;
}));
window.__preview = { setView(v) { view = v; place(); }, camera, controls, renderer, clock, elves, dog, bird, paint: () => (pinkUntil = clock.elapsedTime + 1.6) };

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 55 : 45;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  for (const a of actors) a.update(t, dt);
  const k = pinkUntil > t ? Math.min(1, (pinkUntil - t) * 2) * 0.8 : 0;
  for (const [m, c] of remiMats) m.color.copy(c).lerp(PINK, k);
  if (view === 'toys') {
    for (const c of toyAnims) c.userData.key.rotation.x += dt * 4;
    trolley.userData.elf.update(t);
    bow.rotation.y = t * 2; bell.rotation.z = Math.sin(t * 6) * 0.3;
    sweeper.update(t, dt);
  }
  if (view === 'floor') {
    for (const m of movers) {
      m.obj.position.x += m.speed * dt;
      if (m.obj.position.x > 12) m.obj.position.x -= 24;
      if (m.obj.position.x < -12) m.obj.position.x += 24;
      if (m.obj.userData.key) m.obj.userData.key.rotation.x += dt * 5;
      if (m.obj.userData.elf) m.obj.userData.elf.update(t);
      if (m.obj.userData.top) m.obj.userData.top.material.map.offset.y -= dt * 0.6;
      if (m.y < 0) m.obj.position.y = m.y + Math.sin(t * 2 + m.obj.position.x) * 0.03;
    }
    railX += dt * 9; if (railX > 40) railX = -30;
    railTrain.position.x = railX; railTrain.userData.key.rotation.z += dt * 6;
    rail.signal(railX > -26 && railX < 18, t);
    for (const m of machines) m.update(t);
    bow2.rotation.y = t * 2; bell2.rotation.z = Math.sin(t * 6) * 0.3;
    floorSweeper.update(t, dt);
    const vat = floor.children.find((o) => o.material && o.material.emissive);
    if (vat) vat.material.map.offset.x = Math.sin(t * 0.3) * 0.01;
  }
  controls.update();
  renderer.render(scene, camera);
});
