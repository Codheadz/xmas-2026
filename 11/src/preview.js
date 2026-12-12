// Art preview for Snowball Toss: the garden from the thrower's view with
// every kind of target, and a close-up line-up of the new props.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { createGarden, createBank, createSnowman, createCutout, createToySledge, createTrack, createGoldStar, createSnowball, CUTOUT_KINDS } from './props.js';

window.__errors = [];
addEventListener('error', (e) => window.__errors.push(String(e.message)));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c4e6);
scene.fog = new THREE.Fog(0xa9c4e6, 30, 70);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9ac0, 2.2));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.4);
sun.position.set(-4, 8, 6);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 150);

// ---------------------------------------------------------------- garden view
const gardenView = new THREE.Group();
scene.add(gardenView);
const garden = createGarden();
gardenView.add(garden);

const snowmen = [[-2.2, -11], [2.3, -12.5], [0, -18.5]].map(([x, z], i) => {
  const s = createSnowman(i);
  s.position.set(x, 0, z);
  gardenView.add(s);
  return s;
});

const cutouts = [[-1.4, -7.5], [1.5, -8.2], [-2.7, -15], [2.8, -16]].map(([x, z], i) => {
  const bank = createBank();
  bank.position.set(x, 0, z + 0.45);
  gardenView.add(bank);
  const c = createCutout(CUTOUT_KINDS[i]);
  c.position.set(x, 0, z);
  gardenView.add(c);
  return c;
});

gardenView.add(createTrack(-21.5, 8));
const sledge = createToySledge();
sledge.position.set(0, 0, -21.5);
gardenView.add(sledge);

const star = createGoldStar();
gardenView.add(star);

const dog = createDog();
dog.group.position.set(-1.7, 0, 0.2);
dog.group.rotation.y = Math.PI + 0.5;
gardenView.add(dog.group);

const conure = createConure();
conure.group.position.copy(garden.userData.perch);
conure.group.rotation.y = -0.4;
gardenView.add(conure.group);

const ball = createSnowball();
gardenView.add(ball);

// ---------------------------------------------------------------- line-up view
const lineup = new THREE.Group();
lineup.visible = false;
scene.add(lineup);
const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshToonMaterial({ color: 0xeef3fb }));
ground.rotation.x = -Math.PI / 2;
lineup.add(ground);
const items = [];
const lsm = createSnowman(1);
items.push(lsm);
for (const k of CUTOUT_KINDS) items.push(createCutout(k));
items.push(createToySledge());
const ls = createGoldStar();
ls.position.y = 1;
const starHolder = new THREE.Group();
starHolder.add(ls);
items.push(starHolder);
items.forEach((it, i) => {
  it.position.set((i - (items.length - 1) / 2) * 1.55, 0, 0);
  lineup.add(it);
});
const labels = ['Snowman', 'Elf', 'Gingerbread', 'Reindeer', 'Penguin', 'Toy sledge', 'Gold star'];

// ---------------------------------------------------------------- views
let view = 'garden';
const labelBox = document.getElementById('labels');
function setView(v) {
  view = v;
  gardenView.visible = v === 'garden';
  lineup.visible = v === 'lineup';
  document.querySelectorAll('#bar button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  labelBox.innerHTML = '';
  if (v === 'lineup') labels.forEach((t) => { const s = document.createElement('span'); s.textContent = t; labelBox.appendChild(s); });
  resize();
}
document.querySelectorAll('#bar button[data-v]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.v)));
let knocked = false;
document.getElementById('hit').addEventListener('click', () => { knocked = !knocked; knockT = 0; });
let knockT = 0;

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const tmp = new THREE.Vector3();
const clock = new THREE.Timer();
renderer.setAnimationLoop(() => {
  clock.update();
  const t = clock.getElapsed();
  const dt = Math.min(clock.getDelta(), 0.05);

  if (view === 'garden') {
    camera.position.set(0, 2.5, 4.6);
    camera.lookAt(0, 0.2, -12);
  } else {
    const w = items.length * 1.55;
    const d = Math.max(7, (w / 2 + 0.8) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.aspect);
    camera.position.set(0, 2.2, d);
    camera.lookAt(0, 0.9, 0);
    items.forEach((it, i) => {
      it.rotation.y = Math.sin(t * 0.8 + i) * 0.6;
      it.updateMatrixWorld();
      const p = it.getWorldPosition(tmp).setY(-0.05).project(camera);
      const el = labelBox.children[i];
      if (el) { el.style.left = `${((p.x + 1) / 2) * innerWidth}px`; el.style.top = `${((1 - p.y) / 2) * innerHeight + 8}px`; }
    });
    ls.rotation.y = t * 2;
  }

  // Cut-outs bob up and down on their hinges.
  cutouts.forEach((c, i) => {
    const up = Math.sin(t * 0.9 + i * 1.6) > -0.3 ? 0 : -Math.PI / 2;
    const h = c.userData.hinge;
    h.rotation.x += (up - h.rotation.x) * (1 - Math.exp(-dt * 10));
  });

  sledge.position.x = Math.sin(t * 0.5) * 5;
  sledge.rotation.y = Math.cos(t * 0.5) > 0 ? 0 : Math.PI;

  const target = snowmen[1];
  star.position.set(target.position.x, 3.0 + Math.sin(t * 3) * 0.1, target.position.z);
  star.rotation.y = t * 2.5;

  // Knock the first snowman's hat off and back.
  const sm = snowmen[0].userData;
  if (knocked) {
    knockT += dt;
    const k = Math.min(knockT, 1.2);
    sm.hat.position.set(sm.hatHome.x - k * 0.9, sm.hatHome.y + k * 1.6 - k * k * 1.8, sm.hatHome.z - k * 0.5);
    sm.hat.rotation.z = sm.hatRot.z - k * 5;
    snowmen[0].userData.body.rotation.z = Math.sin(knockT * 14) * 0.12 * Math.exp(-knockT * 3);
  } else {
    sm.hat.position.copy(sm.hatHome);
    sm.hat.rotation.copy(sm.hatRot);
  }

  // A snowball loops through the air.
  const p = (t * 0.7) % 1;
  ball.position.set(-0.4 + p * 2.2, 1.3 + p * 9 - p * p * 9.6, 0.5 - p * 12);

  dog.update(t);
  conure.update(t);
  if (Math.floor(t) % 4 === 0) dog.play('wag', t);
  renderer.render(scene, camera);
});

window.__preview = { setView, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), knock: () => { knocked = true; knockT = 0; } };
