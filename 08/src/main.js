// Tree Topper Stack: presents slide across the top of a growing tower and
// the player taps to drop each one. Any overhang is chopped off, so the
// tower gets narrower unless the drops are lined up. At the end the conure
// puts a star on top. The dog watches from the bottom.
import * as THREE from 'three';
import { createDog, createConure } from './mascots3d.js';
import { PAPERS, presentLayer, bow, star, stump, forest, cottage, dogBlob, flashSquare } from './props.js';
import { initAudio, startMusic, stopMusic, pauseAudio, setMuted, isMuted, sfx } from './audio.js';

// ---------------------------------------------------------------- tuning
const H = 0.36;               // height of one present
const BASE_Y = 0.6;           // top of the stump
const BASE_SIZE = 2.2;        // width of the first present
const SLIDE = 3.1;            // how far a present slides each side of the tower
const PERFECT = 0.1;          // how close counts as a perfect drop
const GROW = 0.15;            // growth per perfect drop once the streak is 3+
const GRAVITY = 16;
const BEST_KEY = 'xmas2026-08-best';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const HAZE = 0x9e98c4;
{
  // Dusk sky, drawn once into a gradient texture.
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#141c45');
  grad.addColorStop(0.45, '#33407e');
  grad.addColorStop(0.62, '#7b6fa8');
  grad.addColorStop(0.72, '#9e98c4');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}
scene.fog = new THREE.Fog(HAZE, 30, 90);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

scene.add(new THREE.HemisphereLight(0xd8dcff, 0x7a7aa6, 1.7));
const sun = new THREE.DirectionalLight(0xffdcb8, 1.8);
sun.position.set(6, 10, 3);
scene.add(sun);

// Ground, stump, scenery.
const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 40), new THREE.MeshToonMaterial({ color: 0xeef2fb }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
scene.add(stump());

const TREES = 60;
const woods = forest(TREES);
for (let i = 0; i < TREES; i++) {
  // Keep clear of the camera's side of the tower (+x, +z).
  let a, r;
  do {
    a = Math.random() * Math.PI * 2;
    r = 7 + Math.random() * 30;
  } while (Math.cos(a) + Math.sin(a) > -0.3 && r < 34);
  woods.set(i, Math.cos(a) * r, Math.sin(a) * r, 1 + Math.random() * 1.4, Math.random() * 6);
}
woods.commit();
scene.add(woods.group);

// Cottages behind the tower (the camera looks towards -x, -z).
for (const [x, z, ry, wall, roof] of [
  [-9, -14, 0.5, 0xe9d8b8, 0xa8323a], [-16, -6, 1.2, 0xd6e2ef, 0x2f6e45], [-4, -20, 0.2, 0xf0e2c8, 0x2f5f9c],
  [-20, -18, 0.8, 0xe9d8b8, 0x8e44ad]
]) {
  const h = cottage(wall, roof);
  h.position.set(x, 0, z);
  h.rotation.y = ry;
  h.scale.setScalar(1.3);
  scene.add(h);
}

// Falling snow, kept around the camera's target.
const FLAKES = 300;
const flakeGeo = new THREE.BufferGeometry();
const flakePos = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) {
  // In a column around the tower, so no flake drifts right up to the camera.
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 5.5;
  flakePos[i * 3] = Math.cos(a) * r;
  flakePos[i * 3 + 1] = Math.random() * 16;
  flakePos[i * 3 + 2] = Math.sin(a) * r;
}
flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08 }));
scene.add(flakes);

// ---------------------------------------------------------------- cast
const dog = createDog();
dog.group.position.set(-1.6, 0, 2.5);
dog.group.rotation.y = Math.PI / 4 + 0.5;
dog.group.scale.setScalar(1.15);
scene.add(dog.group);
{
  const b = dogBlob(0.65);
  b.position.set(-1.6, 0.02, 2.55);
  scene.add(b);
}

const bird = createConure();
bird.set('fly', true);
bird.group.rotation.y = Math.PI / 4;
bird.group.position.set(2.2, 3, -0.4);
scene.add(bird.group);

const topStar = star();
topStar.visible = false;
topStar.rotation.y = Math.PI / 4;
scene.add(topStar);

const moverBow = bow();
const flash = flashSquare();
scene.add(flash);

// The tower group sways a little as it grows; layers and the moving present
// are inside it, so lining up is not affected.
const tower = new THREE.Group();
scene.add(tower);

// ---------------------------------------------------------------- game state
const state = {
  mode: 'title',          // title | play | ending | over
  paused: false,
  count: 0,               // presents stacked this round
  perfects: 0,
  streak: 0,
  endT: 0,
  camY: 2.2,
  camDist: 12,
  warned: false
};
let layers = [];          // { x, z, w, d, obj }
let mover = null;         // { x, z, w, d, axis, dir, speed, colour, obj }
let chunks = [];          // falling offcuts

let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* storage blocked */ }

const layerY = (i) => BASE_Y + H / 2 + i * H;
const top = () => layers[layers.length - 1];
const topSurface = () => BASE_Y + layers.length * H;

function addLayer(x, z, w, d, colour) {
  const obj = presentLayer(w, H, d, colour);
  obj.position.set(x, layerY(layers.length), z);
  tower.add(obj);
  layers.push({ x, z, w, d, obj });
}

function reset() {
  layers.forEach((l) => tower.remove(l.obj));
  chunks.forEach((c) => scene.remove(c.obj));
  if (mover) tower.remove(mover.obj);
  layers = [];
  chunks = [];
  mover = null;
  addLayer(0, 0, BASE_SIZE, BASE_SIZE, 0);
  Object.assign(state, { count: 0, perfects: 0, streak: 0, endT: 0, warned: false });
  topStar.visible = false;
  tower.rotation.set(0, 0, 0);
  updateHud();
}

function spawnMover() {
  const t = top();
  const i = layers.length;
  const axis = i % 2 ? 'x' : 'z';
  const colour = i % PAPERS.length;
  const m = { x: t.x, z: t.z, w: t.w, d: t.d, axis, dir: 1, colour };
  m[axis] = t[axis] - SLIDE;
  m.speed = Math.min(5.2, 2.5 + state.count * 0.07);
  m.obj = presentLayer(m.w, H, m.d, colour);
  m.obj.position.set(m.x, layerY(i), m.z);
  moverBow.setColour(PAPERS[colour][1]);
  moverBow.group.position.y = H / 2;
  m.obj.add(moverBow.group);
  tower.add(m.obj);
  mover = m;
}

function addChunk(x, z, w, d, colour, axis, sign) {
  const obj = presentLayer(w, H, d, colour, false);
  obj.position.set(x, layerY(layers.length), z);
  // Into world space, since the tower may be swaying.
  tower.localToWorld(obj.position);
  obj.rotation.copy(tower.rotation);
  scene.add(obj);
  chunks.push({
    obj, vy: 0.5,
    vx: axis === 'x' ? sign * 1.4 : 0, vz: axis === 'z' ? sign * 1.4 : 0,
    spinX: axis === 'z' ? sign * 3 : 0, spinZ: axis === 'x' ? -sign * 3 : 0
  });
}

// ---------------------------------------------------------------- dropping
function drop() {
  if (state.mode !== 'play' || state.paused || !mover) return;
  $('tap-hint').hidden = true;
  const t = top();
  const m = mover;
  const { axis } = m;
  const sizeKey = axis === 'x' ? 'w' : 'd';
  const size = t[sizeKey];
  const delta = m[axis] - t[axis];
  const off = Math.abs(delta);
  tower.remove(m.obj);
  mover = null;

  if (off >= size) {
    // Missed the tower completely.
    addChunk(m.x, m.z, m.w, m.d, m.colour, axis, Math.sign(delta) || 1);
    sfx.fall();
    finish();
    return;
  }

  let x = m.x, z = m.z, w = m.w, d = m.d;
  if (off <= PERFECT) {
    state.streak++;
    state.perfects++;
    if (axis === 'x') x = t.x; else z = t.z;
    let grew = false;
    if (state.streak >= 3) {
      const before = axis === 'x' ? w : d;
      const after = Math.min(BASE_SIZE, before + GROW);
      if (after > before + 0.001) {
        if (axis === 'x') w = after; else d = after;
        grew = true;
      }
    }
    sfx.perfect(state.streak);
    if (grew) sfx.grow();
    flashAt(x, z, w, d, grew);
    if (grew && state.streak === 3) say('Three in a row! It grows!');
    else if (state.streak >= 2) say([`${state.streak} in a row!`, 'Perfect!', 'Spot on!', 'Squawk-tastic!'][state.streak % 4]);
    else say(['Perfect!', 'Spot on!', 'Lovely!'][state.perfects % 3]);
    dog.play('wag', clock);
  } else {
    state.streak = 0;
    const sign = Math.sign(delta);
    const kept = size - off;
    const centre = t[axis] + delta / 2;
    const chunkCentre = m[axis] + sign * (size - off) / 2;
    if (axis === 'x') {
      x = centre; w = kept;
      addChunk(chunkCentre, z, off, d, m.colour, 'x', sign);
    } else {
      z = centre; d = kept;
      addChunk(x, chunkCentre, w, off, m.colour, 'z', sign);
    }
    sfx.slice();
  }
  sfx.place();
  addLayer(x, z, w, d, m.colour);
  state.count++;
  updateHud(true);

  // Milestones and worries.
  if (state.count % 10 === 0) {
    say(`${state.count} presents!`, false, 1.6);
    dog.play('hop', clock);
  }
  const area = w * d;
  if (area < 0.6 && !state.warned) {
    state.warned = true;
    say('Careful now…', true, 1.6);
  }
  if (area > 1.2) state.warned = false;
  dog.set('pant', area < 0.9);

  spawnMover();
}

function flashAt(x, z, w, d, big) {
  flash.position.set(x, topSurface() + 0.02, z);
  tower.localToWorld(flash.position);
  flash.userData = { t: 0, w, d, big };
}

// ---------------------------------------------------------------- end of round
function finish() {
  state.mode = 'ending';
  state.endT = 0;
  stopMusic();
  $('hud').hidden = true;
  $('tap-hint').hidden = true;
  dog.set('pant', false);
  const t = top();
  const dest = new THREE.Vector3(t.x, topSurface() + 0.62, t.z);
  tower.localToWorld(dest);
  state.starFrom = bird.group.position.clone();
  state.starTo = dest;
  topStar.visible = true;
  topStar.scale.setScalar(0.6);
  say(state.count >= 5 ? 'Time for the star!' : 'Oops! Star time!', false, 1.4);
}

function showResults() {
  state.mode = 'over';
  const isBest = state.count > best;
  if (isBest) {
    best = state.count;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* storage blocked */ }
  }
  $('o-count').textContent = state.count;
  $('o-perfect').textContent = state.perfects;
  $('o-best').textContent = isBest ? 'New best tower! 🎉' : `Best tower: ${best}`;
  $('over-title').textContent = state.count >= 40 ? 'Sky high!' : state.count >= 20 ? 'What a tower!' : state.count >= 8 ? 'Topped off!' : 'Wobbly start!';
  $('over').hidden = false;
  showBest();
}

// ---------------------------------------------------------------- HUD and bubble
function updateHud(pop) {
  $('count').textContent = state.count;
  if (pop) {
    const el = $('count');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }
}

function showBest() {
  $('best-title').textContent = best ? `Best tower: ${best} presents` : '';
  $('best-hud').textContent = best ? `Best ${best}` : '';
}
showBest();

const bubble = $('bubble');
let bubbleTime = 0;
function say(text, warn = false, secs = 1.2) {
  bubble.textContent = text;
  bubble.classList.toggle('warn', warn);
  bubble.classList.add('show');
  bubbleTime = secs;
  sfx.squawk();
}

const tmp = new THREE.Vector3();
function placeBubble() {
  tmp.copy(bird.group.position);
  tmp.y += 0.95;
  tmp.project(camera);
  const x = (tmp.x * 0.5 + 0.5) * innerWidth;
  const y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  const half = bubble.offsetWidth / 2 + 8;
  bubble.style.left = `${THREE.MathUtils.clamp(x, half, innerWidth - half)}px`;
  bubble.style.top = `${THREE.MathUtils.clamp(y, bubble.offsetHeight + 80, innerHeight - 20)}px`;
}

// ---------------------------------------------------------------- input
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  drop();
});
addEventListener('keydown', (e) => {
  if (e.key !== ' ' && e.key !== 'Enter') return;
  e.preventDefault();
  if (state.mode === 'play') drop();
  else if (state.mode === 'title' || state.mode === 'over') start();
});

$('start').onclick = start;
$('again').onclick = start;
$('resume').onclick = resume;
$('mute').onclick = () => {
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'Sound on' : 'Sound off');
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'play' && !state.paused) {
    state.paused = true;
    pauseAudio();
    $('paused').hidden = false;
  }
});

function resume() {
  state.paused = false;
  $('paused').hidden = true;
  initAudio();
  last = performance.now();
}

function start() {
  initAudio();
  startMusic();
  reset();
  state.mode = 'play';
  $('title').hidden = true;
  $('over').hidden = true;
  $('hud').hidden = false;
  $('tap-hint').hidden = false;
  spawnMover();
  say('Tap to drop!');
}

// ---------------------------------------------------------------- update
let clock = 0;
const birdSpot = new THREE.Vector3();

function update(dt) {
  clock += dt;
  const t = clock;

  // The moving present slides back and forth across the top.
  if (mover) {
    const tp = top();
    const p = mover[mover.axis] + mover.dir * mover.speed * dt;
    const lo = tp[mover.axis] - SLIDE, hi = tp[mover.axis] + SLIDE;
    if (p > hi) { mover.dir = -1; mover[mover.axis] = hi; } else if (p < lo) { mover.dir = 1; mover[mover.axis] = lo; } else mover[mover.axis] = p;
    mover.obj.position.x = mover.x;
    mover.obj.position.z = mover.z;
  }

  // A gentle sway that grows with height.
  const sway = Math.min(0.012, state.count * 0.0004);
  tower.rotation.z = Math.sin(t * 1.1) * sway;
  tower.rotation.x = Math.sin(t * 0.8 + 1) * sway * 0.6;

  // Offcuts tumble down into the snow.
  chunks = chunks.filter((c) => {
    c.vy -= GRAVITY * dt;
    c.obj.position.x += c.vx * dt;
    c.obj.position.y += c.vy * dt;
    c.obj.position.z += c.vz * dt;
    c.obj.rotation.x += c.spinX * dt;
    c.obj.rotation.z += c.spinZ * dt;
    if (c.obj.position.y < -1.5) { scene.remove(c.obj); return false; }
    return true;
  });

  // Perfect flash.
  if (flash.userData.t !== undefined) {
    const f = flash.userData;
    f.t += dt;
    const k = 1 + f.t * (f.big ? 1.6 : 0.9);
    flash.scale.set(f.w * k + 0.1, f.d * k + 0.1, 1);
    flash.material.opacity = Math.max(0, 1 - f.t * 2.5);
    if (f.t > 0.4) { flash.userData = {}; flash.material.opacity = 0; }
  }

  // The conure hovers to the right of the top of the tower.
  const surface = topSurface();
  if (state.mode === 'ending' || state.mode === 'over') {
    state.endT += dt;
    const e = state.endT;
    if (e < 1.3) {
      const p = THREE.MathUtils.smootherstep(e / 1.3, 0, 1);
      bird.group.position.lerpVectors(state.starFrom, state.starTo, p);
      bird.group.position.y += Math.sin(p * Math.PI) * 1.2 + 0.55;
      topStar.position.copy(bird.group.position);
      topStar.position.y -= 0.35;
      topStar.rotation.y = Math.PI / 4 + Math.sin(t * 3) * 0.2;
    } else {
      if (!state.starPlaced) {
        state.starPlaced = true;
        topStar.position.copy(state.starTo);
        sfx.star();
        dog.play('hop', clock);
        dog.play('wag', clock);
        say(state.count >= 20 ? 'Beautiful!' : 'Ta-da!', false, 1.6);
      }
      const s = e - 1.3;
      topStar.scale.setScalar(0.6 + Math.min(1, s * 4) * 0.5 + Math.max(0, Math.sin(Math.min(Math.PI, s * 8))) * 0.15);
      topStar.rotation.y = Math.PI / 4 + Math.sin(t * 1.5) * 0.25;
      birdSpot.set(state.starTo.x + 1.6, state.starTo.y + 0.6, state.starTo.z - 0.6);
      bird.group.position.lerp(birdSpot, Math.min(1, dt * 3));
      if (e > 3.2 && state.mode === 'ending') showResults();
    }
  } else {
    state.starPlaced = false;
    const tp = top();
    birdSpot.set(tp.x + 2.3, surface + 2.0 + Math.sin(t * 1.7) * 0.15, tp.z - 0.5);
    bird.group.position.lerp(birdSpot, Math.min(1, dt * 2.5));
  }
  if (topStar.visible) topStar.userData.glow.material.opacity = 0.7 + Math.sin(t * 4) * 0.3;
  bird.update(t);
  dog.update(t);

  // Camera goal: follow the top while playing; pull back to show the whole
  // tower once the star is on.
  const towerTop = surface + (topStar.visible ? 1.2 : 0);
  if ((state.mode === 'ending' && state.endT > 1.4) || state.mode === 'over') {
    // The results card covers about the top third, so fit the tower (and
    // star) into the lower part of the screen, with the stump at the bottom.
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const view = (towerTop + 1.2) / 0.6;
    state.camGoalDist = Math.max(baseDist, view / span);
    state.camGoalY = (state.camGoalDist * span) / 2 - 1.2;
  } else {
    state.camGoalY = Math.max(2.2, surface + 0.6);
    state.camGoalDist = baseDist;
  }
  const ease = Math.min(1, dt * (state.mode === 'play' ? 3 : 1.6));
  state.camY += (state.camGoalY - state.camY) * ease;
  state.camDist += (state.camGoalDist - state.camDist) * ease;

  // Snow drifts down around the view.
  for (let i = 0; i < FLAKES; i++) {
    let y = flakePos[i * 3 + 1] - dt * 1.1;
    if (y < 0) y += 16;
    flakePos[i * 3 + 1] = y;
  }
  flakeGeo.attributes.position.needsUpdate = true;
  flakes.position.y = Math.max(0, state.camY - 8);

  if (bubbleTime > 0) {
    bubbleTime -= dt;
    if (bubbleTime <= 0) bubble.classList.remove('show');
  }
}

// ---------------------------------------------------------------- camera
// Looking down at about 24 degrees from the +x, +z corner, so both slide
// directions cross the screen. Far enough back to show the whole slide.
const PITCH = THREE.MathUtils.degToRad(24);
let baseDist = 12;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = 50;
  const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  baseDist = Math.max(11.5 / span, 7.4 / (span * Math.min(camera.aspect, 1.6)));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
state.camDist = baseDist;

const look = new THREE.Vector3();
function placeCamera() {
  const d = state.camDist;
  look.set(0, state.camY, 0);
  camera.position.set(Math.cos(PITCH) * d * Math.SQRT1_2, state.camY + Math.sin(PITCH) * d, Math.cos(PITCH) * d * Math.SQRT1_2);
  camera.lookAt(look);
  scene.fog.near = d + 6;
  scene.fog.far = d + 60;
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) update(dt);
  placeCamera();
  placeBubble();
  renderer.render(scene, camera);
}

reset();
renderer.setAnimationLoop(frame);

// Hooks for automated screenshots.
window.__game = { state, start, drop, renderer, layers: () => layers, mover: () => mover };
