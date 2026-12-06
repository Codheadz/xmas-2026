import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDog, createConure, createSledge, toon } from './mascots3d.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const sky = document.createElement('canvas');
sky.width = 2; sky.height = 256;
const sg = sky.getContext('2d');
const grad = sg.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, '#7fb0e0'); grad.addColorStop(1, '#eaf3fb');
sg.fillStyle = grad; sg.fillRect(0, 0, 2, 256);
scene.background = new THREE.CanvasTexture(sky);
scene.fog = new THREE.Fog(0xeaf3fb, 9, 22);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
camera.position.set(1.6, 1.7, 4.2);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.7, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.5;
controls.maxDistance = 8;
controls.maxPolarAngle = Math.PI / 2 - 0.05;

scene.add(new THREE.HemisphereLight(0xdff0ff, 0x9aa8b8, 1.4));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(3, 6, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
scene.add(sun);

const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), toon(0xf4f8fd));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
  const r = 7 + Math.random() * 5;
  const tree = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9 - k * 0.22, 1.1, 8), toon(0x2f6b3a));
    cone.position.y = 0.9 + k * 0.6;
    tree.add(cone);
  }
  tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  tree.scale.setScalar(0.8 + Math.random() * 0.8);
  scene.add(tree);
}

const flakes = new THREE.BufferGeometry();
const N = 500;
const pos = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 16;
  pos[i * 3 + 1] = Math.random() * 8;
  pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
}
flakes.setAttribute('position', new THREE.BufferAttribute(pos, 3));
scene.add(new THREE.Points(flakes, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05 })));

const dog = createDog();
const bird = createConure();
const sledge = createSledge();
sledge.visible = false;
scene.add(dog.group, bird.group, sledge);

function layout(onSledge) {
  sledge.visible = onSledge;
  if (onSledge) {
    dog.group.position.set(0, 0.29, -0.15);
    dog.group.rotation.y = 0;
    bird.group.position.set(0, 1.42, 0.52);
    bird.group.rotation.y = 0;
  } else {
    dog.group.position.set(-0.5, 0, 0);
    dog.group.rotation.y = 0.45;
    bird.group.position.set(0.75, 0, 0.35);
    bird.group.rotation.y = -0.35;
  }
}
layout(false);
const q = new URLSearchParams(location.search);

const t0 = performance.now();
const now = () => (performance.now() - t0) / 1000;

document.querySelectorAll('[data-dog]').forEach((b) => b.onclick = () => dog.play(b.dataset.dog, now()));
document.querySelectorAll('[data-bird]').forEach((b) => b.onclick = () => bird.play(b.dataset.bird, now()));
function toggle(btn, fn) {
  btn.onclick = () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', on);
    fn(on);
  };
}
document.querySelectorAll('[data-dog-toggle]').forEach((b) => toggle(b, (on) => dog.set(b.dataset.dogToggle, on)));
document.querySelectorAll('[data-bird-toggle]').forEach((b) => toggle(b, (on) => bird.set(b.dataset.birdToggle, on)));
toggle(document.getElementById('sledge'), layout);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 55 : 40;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
if (q.has('sledge')) document.getElementById('sledge').click();
if (q.has('fly')) document.querySelector('[data-bird-toggle]').click();
resize();

function frame() {
  const t = now();
  dog.update(t);
  bird.update(t);
  if (sledge.visible) sledge.position.y = Math.sin(t * 5) * 0.01;
  const p = flakes.attributes.position;
  for (let i = 0; i < N; i++) {
    let y = p.getY(i) - 0.012;
    if (y < 0) y = 8;
    p.setY(i, y);
  }
  p.needsUpdate = true;
  controls.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
window.__preview = { dog, bird, layout, camera, controls, now };
