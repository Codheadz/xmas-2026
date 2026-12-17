// Dev preview: the new cast, the living room and the house, with OrbitControls.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDog, createConure, toon } from './mascots3d.js';
import { createWeasel, createOwl } from './cast3d.js';
import { createLivingRoom, createHouse, snowfall, present } from './sets.js';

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

const dog = createDog(), bird = createConure();
const rummage = createWeasel('rummage'), snatch = createWeasel('snatch'), owl = createOwl();
const actors = [dog, bird, rummage, snatch, owl];

// ---- cast stage: a snowy patch at dusk with a lamp-lit backdrop
const cast = new THREE.Scene();
cast.background = new THREE.Color(0x26305e);
cast.fog = new THREE.Fog(0x26305e, 8, 20);
cast.add(new THREE.HemisphereLight(0xd8e2ff, 0x5a6490, 1.6));
const key = new THREE.DirectionalLight(0xfff0d8, 2.2);
key.position.set(2, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
cast.add(key);
const disc = new THREE.Mesh(new THREE.CircleGeometry(12, 48), toon(0xeef3fb));
disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; cast.add(disc);
const castSnow = snowfall(cast, { n: 300, x: [-6, 6], y: [0, 6], z: [-6, 4] });
present(cast, { pos: [1.15, 0, -0.9], color: 0x2f7fc4, ribbon: 0xffd447 });

// ---- living room and house
const room = createLivingRoom();
const roomScene = new THREE.Scene();
roomScene.background = new THREE.Color(0x120c08);
roomScene.add(room.group);
roomScene.add(new THREE.HemisphereLight(0xffe8c8, 0x4a3020, 1.2));
const roomKey = new THREE.DirectionalLight(0xffe2b8, 1.2);
roomKey.position.set(1, 5, 4); roomKey.castShadow = true; roomKey.shadow.mapSize.set(1024, 1024);
Object.assign(roomKey.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
roomScene.add(roomKey);

const house = createHouse();
const houseScene = new THREE.Scene();
const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256;
const sg = sky.getContext('2d'), grad = sg.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, '#070b22'); grad.addColorStop(0.7, '#1d2a5e'); grad.addColorStop(1, '#3a4a86');
sg.fillStyle = grad; sg.fillRect(0, 0, 2, 256);
const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
houseScene.background = skyTex;
houseScene.fog = new THREE.Fog(0x1d2a5e, 18, 45);
houseScene.add(house.group);
houseScene.add(new THREE.HemisphereLight(0x9fb2ff, 0x2a3460, 1.3));
const moon = new THREE.DirectionalLight(0xc8d6ff, 1.0);
moon.position.set(-6, 10, 8); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6, far: 40 });
houseScene.add(moon);
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
moonDisc.position.set(-14, 14, -25); houseScene.add(moonDisc);
const houseSnow = snowfall(houseScene, { n: 600, x: [-14, 14], y: [0, 12], z: [-8, 12], size: 0.08 });

let view = 'cast', scene = cast;
function place() {
  for (const a of actors) a.group.removeFromParent(), a.group.rotation.set(0, 0, 0), a.group.position.set(0, 0, 0);
  if (view === 'cast') {
    dog.group.position.set(-1.5, 0, 0); dog.group.rotation.y = 0.5;
    bird.group.position.set(-0.55, 0, 0.6);
    rummage.group.position.set(0.25, 0, 0.2); rummage.group.rotation.y = -0.2;
    snatch.group.position.set(0.95, 0, 0.35); snatch.group.rotation.y = -0.45;
    owl.group.position.set(1.85, 0, -0.1); owl.group.rotation.y = -0.5;
    cast.add(...actors.map((a) => a.group));
    camera.position.set(0.15, 1.6, innerWidth < innerHeight ? 7.6 : 5.2); controls.target.set(0.15, 0.7, 0);
    controls.minDistance = 1.5; controls.maxDistance = 9;
  } else if (view === 'room') {
    dog.group.position.set(1.55, 0.1, -1.6); dog.group.rotation.y = -0.4;
    bird.group.position.set(2.55, 1.48, -2.1); bird.group.rotation.y = -0.3;
    roomScene.add(dog.group, bird.group);
    camera.position.set(0, 1.9, innerWidth < innerHeight ? 7.4 : 6.2); controls.target.set(0, 1.5, -1);
    controls.minDistance = 2; controls.maxDistance = 9;
  } else {
    rummage.group.position.set(-5, 0, 3.9); rummage.group.rotation.y = 0.4;
    snatch.group.position.set(-4.2, 0, 3.95); snatch.group.rotation.y = 0.2;
    houseScene.add(rummage.group, snatch.group);
    camera.position.set(-1.5, 2.6, innerWidth < innerHeight ? 17 : 14); controls.target.set(-1.2, 2.8, 0);
    controls.minDistance = 4; controls.maxDistance = 22;
  }
  scene = { cast, room: roomScene, house: houseScene }[view];
  document.getElementById('title').textContent = { cast: 'The cast', room: 'The living room', house: 'The house at night' }[view];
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
  if (b.dataset.w) for (const w of [rummage, snatch]) toggle ? w.set(b.dataset.w, on) : w.play(b.dataset.w, t);
  if (b.dataset.o) toggle ? owl.set(b.dataset.o, on) : owl.play(b.dataset.o, t);
  if (b.dataset.p === 'wag') dog.play('wag', t);
  if (b.dataset.p === 'flap') bird.play('flap', t);
}));
window.__preview = { setView(v) { view = v; place(); }, rummage, snatch, owl, camera, controls, renderer, clock };

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 58 : 45;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  for (const a of actors) a.update(t, dt);
  if (view === 'cast') castSnow(dt, t);
  if (view === 'room') room.update(t, dt);
  if (view === 'house') { house.update(t); houseSnow(dt, t); }
  controls.update();
  renderer.render(scene, camera);
});
