// Art preview: each garden with a rolled trail, a snowball carrying pick-ups
// and a finished snowman, plus the mascots. Drag to spin.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDog, createConure } from './mascots3d.js';
import { createGarden, createSite, createSnowball, createCandyCane, createGift, createSparkles, dressSnowman, createHat, stackHeights } from './props.js';
import { createSnow } from './snow.js';
import { GARDENS } from './levels.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c4e6);
scene.fog = new THREE.Fog(0xa9c4e6, 30, 60);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const dog = createDog();
dog.group.scale.setScalar(0.75);
const conure = createConure();
conure.group.scale.setScalar(1.3);
let world = null;
let sparkles = [];

function build(ix) {
  if (world) scene.remove(world);
  world = new THREE.Group();
  scene.add(world);
  const def = GARDENS[ix];
  const garden = createGarden(def);
  world.add(garden.group);
  const [sx, sz] = def.site;
  const snow = createSnow(def.W, def.D, (x, z) => {
    if (def.pond && ((x - def.pond.x) / def.pond.rx) ** 2 + ((z - def.pond.z) / def.pond.rz) ** 2 < 1.1) return 0;
    if (Math.hypot(x - sx, z - sz) < 1.2) return 0;
    return def.snow(x, z);
  }, def.base);
  world.add(snow.mesh);
  // A wiggly trail, as if a ball had been rolled about.
  for (let t = 0; t < 1; t += 0.004) {
    const x = Math.sin(t * 9) * 6 - 2, z = -7 + t * 12 + Math.cos(t * 5) * 1.5;
    snow.scoop(x, z, 0.2 + t * 0.6);
  }
  snow.update();

  const site = createSite();
  site.position.set(sx, 0, sz);
  world.add(site);
  const rs = [def.sizes[0][1] - 0.08, def.sizes[1][1] - 0.06, def.sizes[2][1] - 0.04];
  const ys = stackHeights(rs);
  site.userData.ghost.visible = false;
  for (let i = 0; i < 3; i++) {
    const b = createSnowball();
    b.setRadius(rs[i]);
    b.group.position.set(0, ys[i] - rs[i] * 0.95, 0);
    b.shadow.visible = i === 0;
    b.spinner.rotation.set(i, i * 2, 0);
    site.add(b.group);
  }
  dressSnowman(rs, ys, ix).forEach((p) => site.add(p));
  const hat = createHat();
  hat.scale.setScalar(rs[2] * 0.9);
  hat.position.set(0, ys[2] + rs[2] * 0.78, 0);
  hat.rotation.z = -0.15;
  site.add(hat);

  // A rolling ball with things stuck on it.
  const ball = createSnowball();
  ball.setRadius(0.75);
  ball.group.position.set(2.5, 0, 2);
  ball.stick(createCandyCane(), new THREE.Vector3(0.6, 0.7, 0.5));
  ball.stick(createGift(1), new THREE.Vector3(-0.7, 0.4, 0.6));
  ball.spinner.rotation.x = 0.6;
  world.add(ball.group);

  sparkles = [];
  def.items.forEach(([x, z, kind], i) => {
    const it = kind === 'cane' ? createCandyCane() : createGift(i);
    it.position.set(x, 0, z);
    const sp = createSparkles();
    it.add(sp);
    sparkles.push(sp);
    world.add(it);
  });

  world.add(dog.group);
  dog.group.position.set(3.4, 0, 3.6);
  dog.group.rotation.y = -0.6;
  dog.set('run', true);
  world.add(conure.group);
  conure.group.position.copy(site.userData.perch).add(site.position);
  conure.group.rotation.y = 0.35;

  controls.target.set(0, 0.5, 3);
  camera.position.set(0, 9, 15);
  if (innerWidth < innerHeight) camera.position.set(0, 13, 21);
}

document.querySelectorAll('#bar button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#bar button').forEach((o) => o.classList.toggle('on', o === b));
  build(+b.dataset.v);
}));

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
build(+(new URLSearchParams(location.search).get('g') || 0));

const clock = new THREE.Timer();
renderer.setAnimationLoop(() => {
  clock.update();
  const t = clock.getElapsed();
  controls.update();
  dog.update(t);
  conure.update(t);
  sparkles.forEach((s, i) => s.userData.update(t + i));
  renderer.render(scene, camera);
  window.__calls = renderer.info.render.calls;
});
