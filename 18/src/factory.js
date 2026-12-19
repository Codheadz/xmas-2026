// Toy Factory Dash: the factory, its workers and its toys, built from simple
// shapes with toon shading and outlines, like the mascots in mascots3d.js.
//
// Animated characters return { group, update(t, dt), play(name, t), set(name, on) }.
// Static props are returned as Groups. bakeTree() merges the meshes inside each
// animation pivot so a character or toy costs a handful of draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x2a1a10);
export const TILE = 1;
export const COLS = 4; // playable columns are -COLS..COLS
export const LANE_W = 25; // floors run past both sides so traffic can come in out of the dark

const ramp = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
/** A toon material with a canvas texture drawn by draw(ctx, w, h). */
export function toonTex(w, h, draw, extra = {}) {
  return new THREE.MeshToonMaterial({ map: canvasTex(w, h, draw), gradientMap: ramp, ...extra });
}
/** Like part(), but with a ready-made material. */
function mpart(geo, mat, opts) { const m = part(geo, 0xffffff, opts); m.material = mat; return m; }

function pivot(parent, pos = [0, 0, 0], rot) {
  const g = new THREE.Group();
  g.position.set(...pos);
  if (rot) g.rotation.set(...rot);
  if (parent) parent.add(g);
  return g;
}
function timers() {
  const start = {}, length = {};
  return {
    play(name, secs, t) { start[name] = t; length[name] = secs; },
    progress(name, t) {
      if (start[name] === undefined) return -1;
      const p = (t - start[name]) / length[name];
      if (p >= 1) { delete start[name]; return -1; }
      return p;
    }
  };
}
const bump = (p) => Math.sin(Math.PI * p);
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ------------------------------------------------------------ baking
const _m = new THREE.Matrix4();
/**
 * Merge the meshes under each pivot (Group) of root into one mesh per
 * material. Pivots are kept, so animations still work.
 */
export function bakeTree(root, { shadows = false } = {}) {
  root.updateMatrixWorld(true);
  const pivots = [];
  root.traverse((o) => { if (!o.isMesh && !o.isPoints) pivots.push(o); });
  for (const g of pivots) {
    const meshes = [];
    const collect = (o) => {
      for (const c of o.children) if (c.isMesh && !c.isInstancedMesh && !c.userData.keep) { meshes.push(c); collect(c); }
    };
    collect(g);
    if (meshes.length < 2) continue;
    const inv = g.matrixWorld.clone().invert();
    const buckets = new Map();
    for (const m of meshes) {
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geo.applyMatrix4(_m.multiplyMatrices(inv, m.matrixWorld));
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.clearGroups();
      const key = m.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { mat: m.material, outline: m.material.side === THREE.BackSide, geos: [] });
      buckets.get(key).geos.push(geo);
    }
    for (const m of meshes) m.removeFromParent();
    for (const { mat, outline, geos } of buckets.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = shadows && !outline;
      mesh.receiveShadow = !outline;
      g.add(mesh);
    }
  }
  return root;
}

// ------------------------------------------------------------ elves
const stripeCache = new Map();
function stripeMat(a, b, n = 5) {
  const key = a + b + n;
  if (!stripeCache.has(key)) stripeCache.set(key, toonTex(8, 128, (c, w, h) => {
    for (let i = 0; i < n * 2; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(0, (i * h) / (n * 2), w, h / (n * 2) + 1); }
  }));
  return stripeCache.get(key);
}

export const ELF_LOOKS = [
  { tunic: 0x2f8a3e, trim: 0xffd447, hat: 0xc8202f, hair: 0x8a4a22, legs: ['#c8202f', '#f6f0e0'], shoes: 0x2f8a3e },
  { tunic: 0xc8202f, trim: 0xf6f0e0, hat: 0x2f8a3e, hair: 0xe0a640, legs: ['#2f8a3e', '#f6f0e0'], shoes: 0x6b3d1a },
  { tunic: 0x2f6fb4, trim: 0xf6f0e0, hat: 0x6a3fa0, hair: 0xb2502a, legs: ['#ffd447', '#2f6fb4'], shoes: 0xc8202f },
  { tunic: 0x6b8a2f, trim: 0xc8202f, hat: 0x2c3a7a, hair: 0xe8e2d4, legs: ['#2c3a7a', '#f6f0e0'], shoes: 0x2c3a7a, nightcap: true }
];

/** A factory elf, about 0.95 tall. Looks: ELF_LOOKS[0..3] (3 wears a nightcap). */
export function createElf(look = ELF_LOOKS[0], { bake = true } = {}) {
  const SKIN = 0xf6c9a4;
  const group = new THREE.Group();
  const rig = pivot(group);
  const hips = pivot(rig, [0, 0.27, 0]);
  const legs = [-1, 1].map((s) => {
    const hip = pivot(hips, [0.065 * s, 0, 0]);
    mpart(new THREE.CapsuleGeometry(0.045, 0.14, 4, 10), stripeMat(...look.legs, 3), { pos: [0, -0.12, 0], parent: hip });
    part(SPHERE, look.shoes, { pos: [0, -0.23, 0.04], scale: [0.06, 0.045, 0.11], parent: hip });
    part(new THREE.ConeGeometry(0.03, 0.1, 8), look.shoes, { pos: [0, -0.2, 0.15], rot: [-0.7, 0, 0], parent: hip });
    part(SPHERE, 0xffd447, { pos: [0, -0.16, 0.18], scale: [0.022, 0.022, 0.022], outline: 0.1, parent: hip });
    return hip;
  });
  const body = pivot(hips);
  // tunic with a zigzag hem (an 8-sided flared cone) and a belt
  part(new THREE.CylinderGeometry(0.11, 0.2, 0.34, 8), look.tunic, { pos: [0, 0.17, 0], parent: body });
  part(new THREE.CylinderGeometry(0.205, 0.215, 0.05, 8), look.trim, { pos: [0, 0.015, 0], outline: 0.04, parent: body });
  part(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 16), 0x3a2214, { pos: [0, 0.17, 0], outline: 0.04, parent: body });
  part(new RoundedBoxGeometry(0.075, 0.06, 0.03, 1, 0.01), 0xffd447, { pos: [0, 0.17, 0.155], outline: 0.08, parent: body });
  part(new THREE.CylinderGeometry(0.135, 0.11, 0.05, 8), look.trim, { pos: [0, 0.34, 0], outline: 0.04, parent: body });
  const arms = [-1, 1].map((s) => {
    const sh = pivot(body, [0.12 * s, 0.3, 0]);
    part(new THREE.CapsuleGeometry(0.04, 0.13, 4, 8), look.tunic, { pos: [0.02 * s, -0.09, 0], rot: [0, 0, 0.2 * s], parent: sh });
    part(SPHERE, SKIN, { pos: [0.04 * s, -0.19, 0.01], scale: [0.045, 0.045, 0.045], parent: sh });
    return sh;
  });
  const head = pivot(body, [0, 0.5, 0]);
  part(SPHERE, SKIN, { scale: [0.15, 0.145, 0.14], parent: head });
  part(SPHERE, look.hair, { pos: [0, 0.06, -0.02], scale: [0.155, 0.1, 0.15], outline: 0.03, parent: head });
  part(SPHERE, 0xe8806a, { pos: [0, -0.01, 0.14], scale: [0.035, 0.03, 0.03], outline: 0.08, parent: head });
  for (const s of [-1, 1]) {
    part(SPHERE, 0x1b120d, { pos: [0.055 * s, 0.025, 0.125], scale: [0.02, 0.026, 0.012], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.06 * s, 0.035, 0.135], scale: [0.006, 0.006, 0.004], outline: 0, parent: head });
    part(SPHERE, 0xf29a9a, { pos: [0.085 * s, -0.035, 0.1], scale: [0.03, 0.02, 0.015], outline: 0, parent: head });
    part(new THREE.ConeGeometry(0.035, 0.13, 8), SKIN, { pos: [0.16 * s, 0.03, -0.01], rot: [0, 0, -1.15 * s], parent: head });
  }
  part(new THREE.TorusGeometry(0.035, 0.007, 4, 12, Math.PI), 0x6a2a1a,
    { pos: [0, -0.055, 0.125], rot: [0.25, 0, Math.PI], outline: 0, parent: head });
  // floppy hat: brim, two cone sections bending back, and a bell or pompom
  const hat = pivot(head, [0, 0.08, -0.01], [-0.25, 0, 0.1]);
  part(new THREE.TorusGeometry(0.13, 0.035, 8, 20), look.nightcap ? 0xf6f0e0 : look.trim, { rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: hat });
  part(new THREE.CylinderGeometry(0.07, 0.13, 0.2, 14), look.hat, { pos: [0, 0.1, 0], outline: 0.04, parent: hat });
  const tip = pivot(hat, [0, 0.2, 0], [-0.7, 0, 0.3]);
  part(new THREE.ConeGeometry(0.07, 0.22, 14), look.hat, { pos: [0, 0.1, 0], outline: 0.04, parent: tip });
  part(SPHERE, look.nightcap ? 0xf6f0e0 : 0xffd447, { pos: [0, 0.22, 0], scale: [0.04, 0.04, 0.04], outline: 0.08, parent: tip });

  if (bake) bakeTree(group);
  const clock = timers();
  const state = { walk: false, push: false, sleep: false };
  const seed = Math.random() * 10;
  return {
    group,
    play(name, t) { clock.play(name, { wave: 1.6, cheer: 0.9, jump: 0.6 }[name] ?? 1, t); },
    set(name, on) { state[name] = on; },
    update(t) {
      const wave = clock.progress('wave', t), cheer = Math.max(clock.progress('cheer', t), clock.progress('jump', t));
      const w = t * 11 + seed;
      let lift = 0, lean = 0;
      legs.forEach((l, i) => { l.rotation.x = state.walk ? Math.sin(w + i * Math.PI) * 0.6 : 0; });
      if (state.walk) lift = Math.abs(Math.sin(w)) * 0.03;
      let armX = [0, 0], armZ = [-0.12, 0.12];
      if (state.push) { armX = [-1.3, -1.3]; armZ = [-0.25, 0.25]; lean = 0.22; }
      if (wave >= 0) { const up = Math.min(1, wave * 6, (1 - wave) * 6); armZ[1] = 0.12 + up * (2.35 + Math.sin(wave * Math.PI * 8) * 0.35); armX[1] = -0.25 * up; }
      if (cheer >= 0) { lift = bump(cheer) * 0.25; const up = Math.min(1, cheer * 5, (1 - cheer) * 5); armZ = [-0.12 - up * 2.4, 0.12 + up * 2.4]; armX = [-0.2 * up, -0.2 * up]; }
      arms.forEach((a, i) => { a.rotation.x = armX[i]; a.rotation.z = armZ[i]; });
      body.rotation.x = lean;
      body.rotation.z = state.walk ? Math.sin(w) * 0.06 : 0;
      head.rotation.set(state.sleep ? 0.35 + Math.sin(t * 1.2) * 0.05 : Math.sin(t * 1.3 + seed) * 0.05,
        state.sleep ? 0 : Math.sin(t * 0.7 + seed) * 0.2, state.sleep ? 0.2 : 0);
      tip.rotation.z = 0.3 + Math.sin(t * 3 + seed) * 0.1 + (state.walk ? Math.sin(w) * 0.15 : 0);
      rig.position.y = lift;
    }
  };
}

// ------------------------------------------------------------ toy traffic
/** Make a mover's look (built facing +x) point the way it travels. */
export const CAR_COLORS = [0xd92838, 0x2f7fc4, 0xf0b52a, 0x2f9a4e];

/** A tin wind-up car, 1.5 long along x, with a turning key on the roof. */
export function makeCar(color = 0xd92838) {
  const g = new THREE.Group();
  const body = pivot(g);
  part(new RoundedBoxGeometry(1.45, 0.36, 0.78, 3, 0.12), color, { pos: [0, 0.36, 0], outline: 0.03, parent: body });
  part(new RoundedBoxGeometry(0.78, 0.34, 0.66, 3, 0.11), color, { pos: [-0.12, 0.66, 0], outline: 0.04, parent: body });
  part(new THREE.BoxGeometry(0.62, 0.17, 0.68), 0xbfe3f5, { pos: [-0.12, 0.68, 0], outline: 0, parent: body });
  part(new THREE.BoxGeometry(0.8, 0.17, 0.5), 0xbfe3f5, { pos: [-0.12, 0.68, 0], outline: 0, parent: body });
  part(new THREE.BoxGeometry(1.47, 0.06, 0.8), 0xf6f0e0, { pos: [0, 0.4, 0], outline: 0, parent: body });
  part(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), 0xf6f0e0, { pos: [0.15, 0.36, 0.395], rot: [Math.PI / 2, 0, 0], outline: 0, parent: body });
  part(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), 0xf6f0e0, { pos: [0.15, 0.36, -0.395], rot: [Math.PI / 2, 0, 0], outline: 0, parent: body });
  for (const x of [-0.75, 0.75]) part(new RoundedBoxGeometry(0.08, 0.1, 0.82, 1, 0.03), 0xd8dde6, { pos: [x, 0.27, 0], outline: 0.05, parent: body });
  for (const z of [-0.24, 0.24]) part(SPHERE, 0xfff4c2, { pos: [0.72, 0.42, z], scale: [0.04, 0.07, 0.07], outline: 0.1, parent: body });
  for (const x of [-0.45, 0.45]) for (const z of [-0.38, 0.38]) {
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16), 0x2a2a32, { pos: [x, 0.17, z], rot: [Math.PI / 2, 0, 0], outline: 0.04, parent: body });
    part(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 12), 0xd8dde6, { pos: [x, 0.17, z], rot: [Math.PI / 2, 0, 0], outline: 0, parent: body });
  }
  const key = pivot(g, [-0.62, 0.62, 0]);
  part(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), 0xc99a2a, { pos: [-0.1, 0, 0], rot: [0, 0, Math.PI / 2], outline: 0, parent: key });
  for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.09, 0.03, 6, 14), 0xffd447, { pos: [-0.22, 0.1 * s, 0], rot: [0, Math.PI / 2, 0], outline: 0.06, parent: key });
  bakeTree(g);
  g.userData.key = key;
  g.userData.len = 1.5;
  return g;
}

/** A clockwork engine (2.1 long) plus n carriages (1.7 each), all along -x behind the engine. */
export function makeTrain(n = 3, seed = 1) {
  const g = new THREE.Group();
  const eng = pivot(g);
  part(new THREE.BoxGeometry(2.0, 0.18, 0.8), 0x3a3a48, { pos: [0, 0.3, 0], outline: 0.03, parent: eng });
  part(new THREE.CylinderGeometry(0.32, 0.32, 1.15, 18), 0x2f6fb4, { pos: [0.35, 0.68, 0], rot: [0, 0, Math.PI / 2], outline: 0.04, parent: eng });
  for (const x of [0.0, 0.45, 0.85]) part(new THREE.CylinderGeometry(0.335, 0.335, 0.06, 18), 0xffd447, { pos: [x, 0.68, 0], rot: [0, 0, Math.PI / 2], outline: 0, parent: eng });
  part(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 18), 0xd8dde6, { pos: [0.94, 0.68, 0], rot: [0, 0, Math.PI / 2], outline: 0.06, parent: eng });
  part(new THREE.CylinderGeometry(0.13, 0.08, 0.32, 12), 0x2a2a32, { pos: [0.7, 1.12, 0], outline: 0.06, parent: eng });
  part(SPHERE, 0xffd447, { pos: [0.2, 1.0, 0], scale: [0.12, 0.1, 0.12], parent: eng });
  part(new RoundedBoxGeometry(0.7, 0.72, 0.8, 2, 0.06), 0xc8202f, { pos: [-0.6, 0.75, 0], outline: 0.03, parent: eng });
  part(new RoundedBoxGeometry(0.86, 0.08, 0.92, 2, 0.03), 0x2a2a32, { pos: [-0.6, 1.14, 0], outline: 0.04, parent: eng });
  part(new THREE.BoxGeometry(0.4, 0.26, 0.82), 0xbfe3f5, { pos: [-0.6, 0.86, 0], outline: 0, parent: eng });
  part(new THREE.ConeGeometry(0.34, 0.4, 4), 0xffd447, { pos: [1.05, 0.28, 0], rot: [0, Math.PI / 4, -Math.PI / 2], scale: [1, 1, 1.4], outline: 0.04, parent: eng });
  part(SPHERE, 0xfff4c2, { pos: [0.98, 0.98, 0], scale: [0.06, 0.08, 0.08], outline: 0.1, parent: eng });
  for (const x of [-0.6, 0, 0.6]) for (const z of [-0.42, 0.42]) {
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), 0xc8202f, { pos: [x, 0.22, z], rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: eng });
    part(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10), 0xffd447, { pos: [x, 0.22, z], rot: [Math.PI / 2, 0, 0], outline: 0, parent: eng });
  }
  // the big wind-up key on the side of the cab
  const key = pivot(eng, [-0.6, 0.8, 0.46]);
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), 0xc99a2a, { pos: [0, 0, 0.09], rot: [Math.PI / 2, 0, 0], outline: 0, parent: key });
  for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.12, 0.035, 6, 14), 0xffd447, { pos: [0.13 * s, 0, 0.2], outline: 0.06, parent: key });
  const r = rng(seed * 97 + 3);
  const CARGO = [0xc8202f, 0x2f7fc4, 0xffd447, 0x2f9a4e, 0xd05ac8];
  for (let i = 0; i < n; i++) {
    const c = pivot(g, [-1.15 - 0.95 - i * 1.8, 0, 0]);
    part(new THREE.BoxGeometry(1.62, 0.16, 0.76), [0x2f9a4e, 0xd92838, 0x2f6fb4][i % 3], { pos: [0, 0.34, 0], outline: 0.03, parent: c });
    for (const z of [-0.36, 0.36]) part(new THREE.BoxGeometry(1.62, 0.18, 0.05), 0xffd447, { pos: [0, 0.5, z], outline: 0.06, parent: c });
    for (const x of [-0.5, 0.5]) for (const z of [-0.42, 0.42]) {
      part(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), 0x2a2a32, { pos: [x, 0.18, z], rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: c });
    }
    part(new THREE.BoxGeometry(0.26, 0.05, 0.05), 0x2a2a32, { pos: [0.92, 0.3, 0], outline: 0, parent: c });
    // cargo: presents, or a big teddy
    if (i % 2 === 1) teddy(c, [0, 0.42, 0], 0.55);
    else for (const [x, w, h] of [[-0.45, 0.5, 0.4], [0.1, 0.45, 0.55], [0.55, 0.35, 0.3]]) {
      present(c, { pos: [x, 0.42, (r() - 0.5) * 0.15], w, h, d: 0.5, color: CARGO[Math.floor(r() * 5)], ribbon: r() > 0.5 ? 0xffd447 : 0xf6f0e0, rotY: (r() - 0.5) * 0.4 });
    }
  }
  bakeTree(g);
  g.userData.key = key;
  g.userData.len = 2.1 + n * 1.8;
  g.userData.chimney = new THREE.Vector3(0.7, 1.3, 0);
  return g;
}

/** A trolley of presents pushed by an elf: 1.75 long, travels towards +x. */
export function makeTrolley(look = ELF_LOOKS[0], seed = 1) {
  const g = new THREE.Group();
  const cart = pivot(g, [0.32, 0, 0]);
  part(new RoundedBoxGeometry(1.0, 0.1, 0.72, 2, 0.03), 0x8a5520, { pos: [0, 0.24, 0], outline: 0.03, parent: cart });
  for (const x of [-0.4, 0.4]) for (const z of [-0.28, 0.28]) {
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6), 0x9aa0ac, { pos: [x, 0.14, z], outline: 0, parent: cart });
    part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), 0x2a2a32, { pos: [x, 0.075, z], rot: [Math.PI / 2, 0, 0], outline: 0.06, parent: cart });
  }
  const bar = [new THREE.Vector3(-0.48, 0.28, -0.3), new THREE.Vector3(-0.6, 0.6, -0.3), new THREE.Vector3(-0.6, 0.6, 0.3), new THREE.Vector3(-0.48, 0.28, 0.3)];
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bar, false, 'catmullrom', 0.1), 20, 0.025, 6), 0x9aa0ac, { outline: 0.15, parent: cart });
  const r = rng(seed * 31 + 7);
  const COL = [0xc8202f, 0x2f7fc4, 0xffd447, 0x2f9a4e, 0xd05ac8, 0xf6f0e0];
  present(cart, { pos: [-0.18, 0.29, -0.1], w: 0.5, h: 0.36, d: 0.45, color: COL[Math.floor(r() * 6)], ribbon: 0xffd447, rotY: 0.1 });
  present(cart, { pos: [0.25, 0.29, 0.1], w: 0.4, h: 0.3, d: 0.4, color: COL[Math.floor(r() * 6)], ribbon: 0xf6f0e0, rotY: -0.2 });
  present(cart, { pos: [-0.1, 0.65, -0.05], w: 0.3, h: 0.25, d: 0.3, color: COL[Math.floor(r() * 6)], ribbon: 0xc8202f, rotY: 0.5 });
  bakeTree(cart);
  const elf = createElf(look);
  elf.group.position.set(-0.55, 0, 0);
  elf.group.rotation.y = Math.PI / 2;
  elf.set('walk', true); elf.set('push', true);
  g.add(elf.group);
  g.userData.len = 1.75;
  g.userData.elf = elf;
  return g;
}

/** A wrapped present (base at y = 0 of pos). */
export function present(parent, { w = 0.4, h = 0.3, d = 0.4, color = 0xc8202f, ribbon = 0xffd447, pos = [0, 0, 0], rotY = 0 }) {
  const g = pivot(parent, pos, [0, rotY, 0]);
  part(new RoundedBoxGeometry(w, h, d, 2, 0.02), color, { pos: [0, h / 2, 0], outline: 0.03, parent: g });
  part(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.06), ribbon, { pos: [0, h / 2, 0], outline: 0, parent: g });
  part(new THREE.BoxGeometry(0.06, h + 0.012, d + 0.012), ribbon, { pos: [0, h / 2, 0], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(new THREE.TorusGeometry(0.055, 0.02, 6, 14), ribbon, { pos: [0.05 * s, h + 0.04, 0], rot: [0, 0, 0.5 * s], scale: [1, 0.8, 1], outline: 0.08, parent: g });
  }
  return g;
}

/** A sitting teddy bear with a red bow tie. */
export function teddy(parent, pos, size = 1, color = 0xb07038) {
  const g = pivot(parent, pos);
  g.scale.setScalar(size);
  const MUZ = 0xf0d2a0;
  part(SPHERE, color, { pos: [0, 0.32, 0], scale: [0.3, 0.32, 0.27], parent: g });
  part(SPHERE, MUZ, { pos: [0, 0.3, 0.17], scale: [0.18, 0.2, 0.12], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(SPHERE, color, { pos: [0.18 * s, 0.1, 0.18], scale: [0.11, 0.1, 0.16], parent: g });
    part(SPHERE, MUZ, { pos: [0.18 * s, 0.1, 0.33], scale: [0.07, 0.07, 0.02], outline: 0, parent: g });
    part(SPHERE, color, { pos: [0.3 * s, 0.38, 0.06], rot: [0, 0, 0.5 * s], scale: [0.09, 0.17, 0.09], parent: g });
    part(SPHERE, color, { pos: [0.16 * s, 0.98, 0], scale: [0.09, 0.09, 0.06], parent: g });
    part(SPHERE, MUZ, { pos: [0.16 * s, 0.98, 0.03], scale: [0.05, 0.05, 0.04], outline: 0, parent: g });
    part(SPHERE, 0x1b120d, { pos: [0.08 * s, 0.82, 0.19], scale: [0.03, 0.035, 0.02], outline: 0, parent: g });
  }
  part(SPHERE, color, { pos: [0, 0.78, 0], scale: [0.23, 0.22, 0.21], parent: g });
  part(SPHERE, MUZ, { pos: [0, 0.73, 0.16], scale: [0.1, 0.08, 0.08], outline: 0.05, parent: g });
  part(SPHERE, 0x1b120d, { pos: [0, 0.76, 0.24], scale: [0.04, 0.03, 0.03], outline: 0, parent: g });
  for (const s of [-1, 1]) part(new THREE.ConeGeometry(0.06, 0.12, 8), 0xc8202f, { pos: [0.06 * s, 0.57, 0.2], rot: [0, 0, -Math.PI / 2 * s], outline: 0.08, parent: g });
  part(SPHERE, 0xc8202f, { pos: [0, 0.57, 0.21], scale: [0.035, 0.035, 0.035], outline: 0.08, parent: g });
  return g;
}

// ------------------------------------------------------------ vat floaters
let beltTopMat = null;
function beltTop() {
  if (!beltTopMat) {
    beltTopMat = toonTex(64, 64, (c, w, h) => {
      c.fillStyle = '#2d2f38'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#4a4e5c'; c.lineWidth = 6;
      for (let y = -16; y < h + 16; y += 32) { c.beginPath(); c.moveTo(w * 0.15, y); c.lineTo(w * 0.5, y + 16); c.lineTo(w * 0.85, y); c.stroke(); }
    });
    beltTopMat.map.wrapS = beltTopMat.map.wrapT = THREE.RepeatWrapping;
  }
  return beltTopMat;
}
/** A floating conveyor belt raft, len tiles long along x. */
export function makeBelt(len = 3) {
  const g = new THREE.Group();
  const L = len * TILE - 0.12;
  part(new THREE.BoxGeometry(L, 0.2, 0.84), 0x3a3d48, { pos: [0, 0, 0], outline: 0.02, parent: g });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, 0.7), beltTop());
  top.rotation.x = -Math.PI / 2; top.position.y = 0.105;
  const uv = top.geometry.attributes.uv; // run the chevrons along x
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1, uv.getX(i) * len * 1.5);
  top.userData.keep = true;
  g.add(top);
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(L, 0.08, 0.07), 0xffd447, { pos: [0, 0.12, 0.42 * s], outline: 0.06, parent: g });
    part(new THREE.CylinderGeometry(0.14, 0.14, 0.86, 14), 0x9aa0ac, { pos: [(L / 2) * s, 0, 0], rot: [Math.PI / 2, 0, 0], outline: 0.04, parent: g });
  }
  bakeTree(g);
  g.userData.len = len;
  g.userData.top = top;
  return g;
}

let crateMat = null;
/** A wooden crate that floats in the glitter, 0.9 across. */
export function makeCrate() {
  if (!crateMat) crateMat = toonTex(64, 64, (c, w, h) => {
    c.fillStyle = '#c08a4a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#a87236'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 2);
    c.strokeStyle = '#7a4c22'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, h - 6);
    c.beginPath(); c.moveTo(6, 6); c.lineTo(w - 6, h - 6); c.stroke();
  });
  const g = new THREE.Group();
  mpart(new RoundedBoxGeometry(0.86, 0.5, 0.86, 2, 0.04), crateMat, { pos: [0, 0, 0], outline: 0.03, parent: g });
  bakeTree(g);
  g.userData.len = 1;
  return g;
}

// ------------------------------------------------------------ blockers on rest lanes
let blockMats = null;
function letterMat(ch, bg, fg) {
  return toonTex(64, 64, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = fg; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch, w / 2, h / 2 + 2);
  });
}
export const BLOCKERS = ['presents', 'shelf', 'bench', 'horse', 'blocks', 'teddy'];
/** Something that fills one tile on a rest lane. */
export function makeBlocker(kind, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed * 13 + 5);
  const COL = [0xc8202f, 0x2f7fc4, 0xffd447, 0x2f9a4e, 0xd05ac8];
  const pick = () => COL[Math.floor(r() * COL.length)];
  if (kind === 'presents') {
    present(g, { pos: [-0.12, 0, -0.08], w: 0.6, h: 0.45, d: 0.55, color: pick(), ribbon: 0xffd447, rotY: 0.15 });
    present(g, { pos: [0.25, 0, 0.2], w: 0.38, h: 0.32, d: 0.38, color: pick(), ribbon: 0xf6f0e0, rotY: -0.4 });
    present(g, { pos: [-0.1, 0.45, -0.05], w: 0.4, h: 0.3, d: 0.38, color: pick(), ribbon: 0xc8202f, rotY: 0.6 });
  } else if (kind === 'shelf') {
    const WOOD = 0x9a6430;
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.07, 1.25, 0.5), WOOD, { pos: [0.42 * s, 0.625, 0], outline: 0.03, parent: g });
    for (const y of [0.05, 0.45, 0.85, 1.22]) part(new THREE.BoxGeometry(0.9, 0.06, 0.5), WOOD, { pos: [0, y, 0], outline: 0.03, parent: g });
    part(new THREE.BoxGeometry(0.84, 1.2, 0.04), 0x7a4c22, { pos: [0, 0.62, -0.23], outline: 0, parent: g });
    teddy(g, [-0.18, 0.08, 0.02], 0.36, 0xd8a060);
    part(SPHERE, 0xc8202f, { pos: [0.2, 0.2, 0.02], scale: [0.14, 0.14, 0.14], parent: g });
    part(new THREE.TorusGeometry(0.14, 0.02, 6, 16), 0xf6f0e0, { pos: [0.2, 0.2, 0.02], rot: [0.3, 0.6, 0], outline: 0, parent: g });
    for (let i = 0; i < 3; i++) part(new RoundedBoxGeometry(0.16, 0.16, 0.16, 1, 0.02), pick(), { pos: [-0.25 + i * 0.19, 0.56, 0.05], rot: [0, r(), 0], outline: 0.05, parent: g });
    part(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 12), 0x2f9a4e, { pos: [0.2, 1.03, 0], outline: 0.05, parent: g });
    part(new THREE.ConeGeometry(0.1, 0.12, 12), 0xc8202f, { pos: [0.2, 1.24, 0], outline: 0.05, parent: g });
    part(SPHERE, 0xffd447, { pos: [-0.2, 1.0, 0], scale: [0.12, 0.12, 0.12], parent: g });
  } else if (kind === 'bench') {
    const WOOD = 0xb87a3c;
    part(new RoundedBoxGeometry(0.95, 0.09, 0.72, 2, 0.02), WOOD, { pos: [0, 0.62, 0], outline: 0.03, parent: g });
    for (const x of [-0.4, 0.4]) for (const z of [-0.28, 0.28]) part(new THREE.BoxGeometry(0.08, 0.6, 0.08), 0x8a5520, { pos: [x, 0.3, z], outline: 0.04, parent: g });
    part(new THREE.BoxGeometry(0.8, 0.05, 0.56), 0x8a5520, { pos: [0, 0.16, 0], outline: 0.03, parent: g });
    // a half-built toy soldier and a hammer
    part(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 12), 0xc8202f, { pos: [-0.15, 0.78, 0.05], parent: g });
    part(SPHERE, 0xf6c9a4, { pos: [-0.15, 0.94, 0.05], scale: [0.07, 0.07, 0.07], parent: g });
    part(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), 0x2a2a32, { pos: [-0.15, 1.06, 0.05], parent: g });
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), 0x8a5520, { pos: [0.22, 0.69, 0.1], rot: [0, 0.5, Math.PI / 2], outline: 0.1, parent: g });
    part(new THREE.BoxGeometry(0.06, 0.06, 0.14), 0x6a6f7a, { pos: [0.34, 0.69, 0.03], rot: [0, 0.5, 0], outline: 0.08, parent: g });
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), 0xffd447, { pos: [0.1, 0.7, -0.2], outline: 0.08, parent: g });
  } else if (kind === 'horse') {
    const BODY = 0xf6f0e0, MANE = 0xc8202f;
    for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.55, 0.035, 6, 24, 1.3), MANE, { pos: [0, 0.6, 0.18 * s], rot: [0, 0, Math.PI * 1.5 - 0.65], outline: 0.08, parent: g });
    for (const x of [-0.25, 0.25]) for (const z of [-0.14, 0.14]) part(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), BODY, { pos: [x, 0.25, z], rot: [0, 0, x > 0 ? -0.25 : 0.25], outline: 0.08, parent: g });
    part(new THREE.CapsuleGeometry(0.16, 0.45, 4, 12), BODY, { pos: [0, 0.52, 0], rot: [0, 0, Math.PI / 2], parent: g });
    for (let i = 0; i < 9; i++) part(SPHERE, [0xc8202f, 0x2f7fc4, 0xffd447][i % 3], { pos: [-0.2 + (i % 3) * 0.2, 0.5 + Math.floor(i / 3) * 0.06 - 0.06, 0.15], scale: [0.03, 0.03, 0.02], outline: 0, parent: g });
    part(new THREE.CapsuleGeometry(0.09, 0.22, 4, 10), BODY, { pos: [0.33, 0.75, 0], rot: [0, 0, -0.5], parent: g });
    part(new THREE.CapsuleGeometry(0.08, 0.16, 4, 10), BODY, { pos: [0.45, 0.88, 0], rot: [0, 0, -1.3], parent: g });
    part(SPHERE, MANE, { pos: [0.3, 0.88, 0], scale: [0.05, 0.16, 0.06], rot: [0, 0, -0.6], parent: g });
    for (const s of [-1, 1]) part(SPHERE, 0x1b120d, { pos: [0.47, 0.92, 0.07 * s], scale: [0.02, 0.025, 0.015], outline: 0, parent: g });
    part(new RoundedBoxGeometry(0.24, 0.06, 0.34, 1, 0.02), 0x2f7fc4, { pos: [-0.02, 0.67, 0], outline: 0.06, parent: g });
    part(new THREE.ConeGeometry(0.06, 0.22, 8), MANE, { pos: [-0.38, 0.55, 0], rot: [0, 0, 1.9], outline: 0.08, parent: g });
  } else if (kind === 'blocks') {
    if (!blockMats) blockMats = [letterMat('A', '#c8202f', '#ffe9a8'), letterMat('B', '#2f7fc4', '#ffffff'), letterMat('C', '#ffd447', '#2f3f7a'), letterMat('N', '#2f9a4e', '#ffffff'), letterMat('O', '#d05ac8', '#ffffff'), letterMat('E', '#e07a2a', '#ffffff')];
    const spots = [[-0.18, 0.18, -0.12, 0.1], [0.2, 0.18, 0.08, -0.3], [0.0, 0.18, 0.28, 0.6], [0.0, 0.54, -0.04, 0.25], [0.02, 0.9, -0.02, -0.15]];
    spots.forEach(([x, y, z, rot], i) => mpart(new RoundedBoxGeometry(0.36, 0.36, 0.36, 1, 0.03), blockMats[(seed + i) % blockMats.length], { pos: [x, y, z], rot: [0, rot, 0], outline: 0.04, parent: g }));
  } else if (kind === 'teddy') {
    teddy(g, [0, 0, 0], 0.95, [0xb07038, 0xd8a060, 0x8a5a3a][seed % 3]);
  }
  bakeTree(g);
  return g;
}

// ------------------------------------------------------------ pick-ups
/** A red ribbon bow (points). */
export function makeBow() {
  const g = new THREE.Group();
  const RED = 0xd92838;
  for (const s of [-1, 1]) {
    part(new THREE.TorusGeometry(0.13, 0.05, 8, 18), RED, { pos: [0.14 * s, 0.03, 0], rot: [0, 0, 0.35 * s], scale: [1, 0.7, 0.9], outline: 0.06, parent: g });
    part(new THREE.BoxGeometry(0.06, 0.24, 0.035), RED, { pos: [0.07 * s, -0.16, 0], rot: [0, 0, 0.45 * s], outline: 0.1, parent: g });
  }
  part(SPHERE, 0xb01828, { scale: [0.07, 0.07, 0.06], outline: 0.08, parent: g });
  bakeTree(g);
  return g;
}

/** A golden bell with a holly sprig (gives a heart back). */
export function makeBell() {
  const g = new THREE.Group();
  const prof = [[0, 0.32], [0.06, 0.31], [0.11, 0.27], [0.13, 0.18], [0.15, 0.08], [0.2, -0.02], [0.22, -0.06], [0.19, -0.06], [0, -0.04]].map(([x, y]) => new THREE.Vector2(x, y));
  part(new THREE.LatheGeometry(prof, 20), 0xf2c230, { outline: 0.05, parent: g });
  part(SPHERE, 0xc99a2a, { pos: [0, -0.08, 0], scale: [0.05, 0.05, 0.05], outline: 0.1, parent: g });
  part(new THREE.TorusGeometry(0.04, 0.015, 6, 12), 0xc99a2a, { pos: [0, 0.35, 0], outline: 0.1, parent: g });
  for (const s of [-1, 1]) part(SPHERE, 0x2f8a3e, { pos: [0.08 * s, 0.32, 0.04], rot: [0, 0, 0.6 * s], scale: [0.09, 0.035, 0.03], outline: 0.08, parent: g });
  for (const x of [-0.02, 0.02]) part(SPHERE, 0xd92838, { pos: [x, 0.33, 0.07], scale: [0.03, 0.03, 0.03], outline: 0.08, parent: g });
  bakeTree(g);
  return g;
}

// ------------------------------------------------------------ the night-shift floor sweeper
let rollerMat = null;
/** A wide sweeping machine with a candy-striped roller and a sleepy elf driver. Spans the play width. */
export function createSweeper() {
  if (!rollerMat) {
    rollerMat = toonTex(256, 64, (c, w, h) => {
      c.fillStyle = '#f6f0e0'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d92838';
      for (let x = -h; x < w + h; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x + 16 + h, h); c.lineTo(x + h, h); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 400; i++) c.fillRect(Math.random() * w, Math.random() * h, 1, 3);
    });
    rollerMat.map.wrapS = rollerMat.map.wrapT = THREE.RepeatWrapping;
    rollerMat.map.repeat.set(4, 1);
  }
  const W = 2 * COLS + 1.6;
  const group = new THREE.Group();
  const roller = pivot(group, [0, 0.5, 0]);
  mpart(new THREE.CylinderGeometry(0.5, 0.5, W - 0.6, 24), rollerMat, { rot: [0, 0, Math.PI / 2], outline: 0.02, parent: roller });
  const frame = pivot(group);
  part(new THREE.CylinderGeometry(0.66, 0.66, W - 0.5, 24, 1, false, Math.PI * 0.5, Math.PI * 1.05), 0x2f8a3e,
    { pos: [0, 0.5, 0.02], rot: [0, 0, Math.PI / 2], outline: 0.02, parent: frame });
  part(new THREE.BoxGeometry(W - 0.45, 0.08, 0.1), 0xffd447, { pos: [0, 1.15, 0.05], outline: 0.05, parent: frame });
  for (const s of [-1, 1]) {
    part(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 20), 0xc8202f, { pos: [(W / 2) * s, 0.72, 0.15], rot: [0, 0, Math.PI / 2], outline: 0.03, parent: frame });
    part(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 12), 0xffd447, { pos: [(W / 2) * s, 0.72, 0.15], rot: [0, 0, Math.PI / 2], outline: 0.05, parent: frame });
    part(new THREE.BoxGeometry(0.12, 0.12, 1.4), 0x3a3a48, { pos: [(W / 2 - 0.3) * s, 0.55, 0.75], outline: 0.04, parent: frame });
    part(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14), 0x2a2a32, { pos: [(W / 2 - 0.3) * s, 0.28, 1.4], rot: [0, 0, Math.PI / 2], outline: 0.04, parent: frame });
  }
  // the driver's seat and cab behind the roller
  part(new RoundedBoxGeometry(1.6, 0.6, 1.1, 2, 0.08), 0x2f8a3e, { pos: [0, 0.6, 1.2], outline: 0.03, parent: frame });
  part(new RoundedBoxGeometry(1.5, 0.08, 1.4, 2, 0.03), 0x3a3a48, { pos: [0, 0.3, 0.9], outline: 0.03, parent: frame });
  part(new RoundedBoxGeometry(0.6, 0.5, 0.12, 2, 0.04), 0xc8202f, { pos: [0, 1.15, 1.55], outline: 0.05, parent: frame });
  part(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), 0x3a3a48, { pos: [0.65, 1.3, 1.0], outline: 0.1, parent: frame });
  part(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 10), 0x3a3a48, { pos: [0.65, 1.85, 1.0], outline: 0.08, parent: frame });
  const lamp = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0xffb030 }));
  lamp.scale.setScalar(0.09); lamp.position.set(0.65, 1.95, 1.0); lamp.userData.keep = true; frame.add(lamp);
  part(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), 0x2a2a32, { pos: [0, 0.95, 0.75], rot: [0.5, 0, 0], outline: 0.08, parent: frame });
  part(new THREE.TorusGeometry(0.13, 0.03, 6, 16), 0x2a2a32, { pos: [0, 1.15, 0.65], rot: [1.1, 0, 0], outline: 0.08, parent: frame });
  bakeTree(group);
  const driver = createElf(ELF_LOOKS[3]);
  driver.group.position.set(0, 0.9, 1.15);
  driver.group.rotation.y = Math.PI;
  driver.set('sleep', true);
  group.add(driver.group);
  return {
    group,
    update(t, dt, speed = 1) {
      roller.rotation.x -= dt * 3 * speed;
      driver.update(t);
      lamp.material.color.setHex(Math.sin(t * 6) > 0 ? 0xffb030 : 0xff7a20);
    }
  };
}

// ------------------------------------------------------------ lane floors
const FLOOR_PX = 40; // canvas pixels per tile
const FLOOR_H = 48;  // 40 px for the top + 8 px for the front edge
function floorCanvas(draw, { edge = '#3a3036', dark = true } = {}) {
  return (c, w) => {
    const top = FLOOR_PX;
    draw(c, w, top);
    if (dark) {
      const mid = w / 2, half = (COLS + 0.5) * FLOOR_PX;
      const gl = c.createLinearGradient(mid - half - FLOOR_PX * 2.5, 0, mid - half, 0);
      gl.addColorStop(0, 'rgba(20,10,20,0.55)'); gl.addColorStop(1, 'rgba(20,10,20,0)');
      c.fillStyle = gl; c.fillRect(0, 0, mid - half, top);
      const gr = c.createLinearGradient(mid + half, 0, mid + half + FLOOR_PX * 2.5, 0);
      gr.addColorStop(0, 'rgba(20,10,20,0)'); gr.addColorStop(1, 'rgba(20,10,20,0.55)');
      c.fillStyle = gr; c.fillRect(mid + half, 0, w, top);
      c.fillStyle = 'rgba(20,10,20,0.55)';
      c.fillRect(0, 0, mid - half - FLOOR_PX * 2.5, top); c.fillRect(mid + half + FLOOR_PX * 2.5, 0, w, top);
    }
    c.fillStyle = edge; c.fillRect(0, top, w, FLOOR_H - top);
  };
}
function speckle(c, w, h, col, n, size = 2) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) c.fillRect(Math.random() * w, Math.random() * h, size, size);
}
function hazardEdges(c, w, h) {
  // yellow-and-black stripes marking the edge of the play area
  const mid = w / 2, x0 = [mid - (COLS + 0.5) * FLOOR_PX - 6, mid + (COLS + 0.5) * FLOOR_PX];
  for (const x of x0) {
    c.fillStyle = '#f0c030'; c.fillRect(x, 0, 6, h);
    c.fillStyle = '#2a2a32'; for (let y = 0; y < h; y += 10) c.fillRect(x, y, 6, 5);
  }
}
const FLOORS = {
  bench: (c, w, h) => { // warm floorboards
    c.fillStyle = '#c48a4c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b07838'; c.fillRect(0, 0, w, 2); c.fillRect(0, h / 2, w, 2);
    for (let row = 0; row < 2; row++) for (let x = (row * 37) % 90; x < w; x += 90 + ((x * 7) % 40)) c.fillRect(x, row * h / 2, 2, h / 2);
    speckle(c, w, h, 'rgba(120,70,30,0.25)', 500, 2);
    hazardEdges(c, w, h);
  },
  road: (c, w, h) => { // painted factory floor with a dashed lane line
    c.fillStyle = '#5e6680'; c.fillRect(0, 0, w, h);
    speckle(c, w, h, 'rgba(255,255,255,0.06)', 600, 2);
    speckle(c, w, h, 'rgba(0,0,0,0.08)', 600, 2);
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (let x = 4; x < w; x += 40) c.fillRect(x, 0, 22, 2);
  },
  rail: (c, w, h) => { // dark floor with sleepers
    c.fillStyle = '#4c4048'; c.fillRect(0, 0, w, h);
    speckle(c, w, h, 'rgba(0,0,0,0.12)', 500, 2);
    c.fillStyle = '#7a5030';
    for (let x = 2; x < w; x += 20) c.fillRect(x, 5, 10, h - 10);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    for (let x = 2; x < w; x += 20) c.fillRect(x + 8, 5, 2, h - 10);
  },
  press: (c, w, h) => { // steel plate with a hazard square under each press
    c.fillStyle = '#868c9c'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 4; y < h; y += 8) for (let x = (y % 16) ? 0 : 4; x < w; x += 8) c.fillRect(x, y, 3, 1);
    const mid = w / 2;
    for (let i = -COLS; i <= COLS; i++) {
      const x = mid + i * FLOOR_PX - FLOOR_PX / 2 + 3;
      c.fillStyle = '#f0c030'; c.fillRect(x, 3, FLOOR_PX - 6, h - 6);
      c.save(); c.beginPath(); c.rect(x, 3, FLOOR_PX - 6, h - 6); c.clip();
      c.strokeStyle = '#2a2a32'; c.lineWidth = 4;
      for (let k = -h; k < FLOOR_PX; k += 10) { c.beginPath(); c.moveTo(x + k, 3); c.lineTo(x + k + h, h - 3); c.stroke(); }
      c.restore();
      c.fillStyle = '#868c9c'; c.fillRect(x + 6, 9, FLOOR_PX - 18, h - 18);
    }
  },
  paint: (c, w, h) => { // pale floor covered in paint splats
    c.fillStyle = '#e8e0d2'; c.fillRect(0, 0, w, h);
    const PAINT = ['#ff6fb0', '#59c46a', '#4f9ee8', '#ffd447', '#b06ae0'];
    for (let i = 0; i < 70; i++) {
      c.fillStyle = PAINT[i % PAINT.length];
      const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 6;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + (Math.random() - 0.5) * r * 3, y + (Math.random() - 0.5) * r * 3, r * 0.3, 0, Math.PI * 2); c.fill(); }
    }
    hazardEdges(c, w, h);
  },
  vat: (c, w, h) => { // pink glitter
    c.fillStyle = '#b8329e'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 25; i++) { c.fillStyle = `rgba(255,140,230,${0.15 + Math.random() * 0.2})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 30, 4 + Math.random() * 5, 0, 0, Math.PI * 2); c.fill(); }
    const SP = ['#ffffff', '#ffe066', '#9ff0ff', '#ffc2ee'];
    for (let i = 0; i < 900; i++) { c.fillStyle = SP[i % 4]; c.fillRect(Math.random() * w, Math.random() * h, 1 + (i % 3 === 0), 1 + (i % 3 === 0)); }
  }
};
const floorMats = {};
export function floorMaterial(type) {
  if (!floorMats[type]) {
    const draw = floorCanvas(FLOORS[type], { dark: type !== 'vat', edge: type === 'vat' ? '#6a1a5a' : '#2e2630' });
    const mat = toonTex(LANE_W * FLOOR_PX, FLOOR_H, draw);
    if (type === 'vat') { mat.emissive = new THREE.Color(0x5a1050); mat.map.wrapS = THREE.RepeatWrapping; }
    floorMats[type] = mat;
  }
  return floorMats[type];
}
/** One lane's floor: a top face (y = top) plus a front face down to y = -0.8, facing +z. */
export function floorGeometry(top = 0) {
  const W = LANE_W / 2, vTop = (FLOOR_H - FLOOR_PX) / FLOOR_H, vEdge = vTop * 0.9;
  const pos = [], uv = [], nrm = [];
  const quad = (a, b, c, d, n, ua, ub, uc, ud) => {
    for (const [p, u] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { pos.push(...p); uv.push(...u); nrm.push(...n); }
  };
  quad([-W, top, 0.5], [W, top, 0.5], [W, top, -0.5], [-W, top, -0.5], [0, 1, 0], [0, vTop], [1, vTop], [1, 1], [0, 1]);
  quad([-W, -0.8, 0.5], [W, -0.8, 0.5], [W, top, 0.5], [-W, top, 0.5], [0, 0, 1], [0, 0], [1, 0], [1, vEdge], [0, vEdge]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const FLOOR_GEO = { 0: null, vat: null };
export const VAT_Y = -0.38;
export function laneFloor(type) {
  const vat = type === 'vat';
  const key = vat ? 'vat' : 0;
  if (!FLOOR_GEO[key]) FLOOR_GEO[key] = floorGeometry(vat ? VAT_Y : 0);
  const m = new THREE.Mesh(FLOOR_GEO[key], floorMaterial(type));
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------ lane machinery
const RAIL_GEO = new THREE.BoxGeometry(LANE_W, 0.07, 0.07);
/** Two steel rails and a signal at the left edge whose lamps flash when a train comes. */
export function createRailDressing() {
  const group = new THREE.Group();
  for (const z of [-0.24, 0.24]) {
    const r = new THREE.Mesh(RAIL_GEO, toon(0xc5cad6)); r.position.set(0, 0.04, z); group.add(r);
  }
  const sig = pivot(group, [-(COLS + 1.1), 0, 0.42]);
  part(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 8), 0x3a3a48, { pos: [0, 0.7, 0], outline: 0.08, parent: sig });
  part(new RoundedBoxGeometry(0.5, 0.26, 0.14, 2, 0.04), 0x2a2a32, { pos: [0, 1.35, 0], outline: 0.05, parent: sig });
  part(new THREE.BoxGeometry(0.55, 0.06, 0.04), 0xf6f0e0, { pos: [0, 1.15, 0], rot: [0, 0, 0.5], outline: 0.08, parent: sig });
  part(new THREE.BoxGeometry(0.55, 0.06, 0.04), 0xf6f0e0, { pos: [0, 1.15, 0], rot: [0, 0, -0.5], outline: 0.08, parent: sig });
  bakeTree(sig);
  const lamps = [-1, 1].map((s) => {
    const l = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0x4a1a1a }));
    l.scale.setScalar(0.08); l.position.set(0.13 * s, 1.35, 0.08); sig.add(l);
    return l;
  });
  return {
    group,
    signal(on, t) {
      lamps.forEach((l, i) => l.material.color.setHex(on && (Math.floor(t * 5) + i) % 2 ? 0xff3030 : 0x4a1a1a));
    }
  };
}

/**
 * A gantry of wrapping presses across one lane: one head per column.
 * update(t) moves them; down(col, t) says whether that column is being stamped.
 * Each head waits up, shakes as a warning, slams down, holds, then rises.
 */
export function createPressLane({ period = 2.6, wave = 0.35, offset = 0 } = {}) {
  const group = new THREE.Group();
  const n = COLS * 2 + 1;
  const Y_UP = 1.05, Y_DOWN = 0.02, BEAM = 1.55;
  const gantry = pivot(group);
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.3, BEAM + 0.2, 0.3), 0xc8202f, { pos: [(COLS + 0.95) * s, (BEAM + 0.2) / 2, -0.1], outline: 0.04, parent: gantry });
    part(new THREE.BoxGeometry(0.5, 0.1, 0.5), 0x3a3a48, { pos: [(COLS + 0.95) * s, 0.05, -0.1], outline: 0.04, parent: gantry });
  }
  part(new THREE.BoxGeometry(2 * COLS + 2.2, 0.26, 0.34), 0xffd447, { pos: [0, BEAM + 0.1, -0.1], outline: 0.03, parent: gantry });
  part(new THREE.BoxGeometry(2 * COLS + 2.24, 0.06, 0.36), 0x2a2a32, { pos: [0, BEAM - 0.02, -0.1], outline: 0, parent: gantry });
  bakeTree(gantry);
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a1a10, side: THREE.BackSide });
  const HEAD = new RoundedBoxGeometry(0.74, 0.26, 0.74, 2, 0.05);
  const PLATE = new THREE.BoxGeometry(0.66, 0.06, 0.66);
  const ROD = new THREE.CylinderGeometry(0.07, 0.07, 1, 8).translate(0, 0.5, 0);
  const inst = (geo, mat, outline) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = !outline; group.add(m); m.userData.outline = outline; return m;
  };
  const heads = inst(HEAD, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp }), 0);
  const headHull = inst(HEAD, outlineMat, 0.05);
  const plates = inst(PLATE, toon(0xffd447), 0);
  const rods = inst(ROD, toon(0xd8dde6), 0);
  const col = new THREE.Color();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const state = new Float32Array(n);
  /** Height of a head (0 = down, 1 = up) and warning shake for column c at time t. */
  function phase(c, t) {
    let p = ((t + offset - c * wave * period / n) / period) % 1;
    if (p < 0) p += 1;
    // 0..0.55 up, 0.55..0.75 warning shake, 0.75..0.8 slam, 0.8..0.9 hold, 0.9..1 rise
    if (p < 0.55) return [1, 0];
    if (p < 0.75) return [1, (p - 0.55) / 0.2];
    if (p < 0.8) return [1 - (p - 0.75) / 0.05, 0];
    if (p < 0.9) return [0, 0];
    return [(p - 0.9) / 0.1, 0];
  }
  function update(t) {
    for (let i = 0; i < n; i++) {
      const c = i - COLS;
      const [h, warn] = phase(i, t);
      state[i] = h;
      const y = Y_DOWN + (Y_UP - Y_DOWN) * h;
      const shake = warn > 0 ? Math.sin(t * 70 + i) * 0.03 * warn : 0;
      v.set(c * TILE + shake, y + 0.16, 0); s.set(1, 1, 1); q.identity();
      m4.compose(v, q, s); heads.setMatrixAt(i, m4);
      s.setScalar(1.05); m4.compose(v, q, s); headHull.setMatrixAt(i, m4);
      v.y = y + 0.02; s.set(1, 1, 1); m4.compose(v, q, s); plates.setMatrixAt(i, m4);
      v.y = y + 0.28; s.set(1, BEAM - (y + 0.28), 1); m4.compose(v, q, s); rods.setMatrixAt(i, m4);
      heads.setColorAt(i, col.setHex(warn > 0 && Math.sin(t * 30) > 0 ? 0xff8a3a : 0xd92838));
    }
    for (const m of [heads, headHull, plates, rods]) m.instanceMatrix.needsUpdate = true;
    heads.instanceColor.needsUpdate = true;
  }
  update(0);
  return {
    group, update,
    configure(o) { period = o.period ?? period; wave = o.wave ?? wave; offset = o.offset ?? offset; },
    /** true while the head over column c is low enough to squash */
    down(c, t) { return phase(c + COLS, t)[0] < 0.35; },
    /** true while the head over column c is shaking (about to drop) */
    warning(c, t) { return phase(c + COLS, t)[1] > 0; }
  };
}

/**
 * A robot paint arm on an overhead rail that slides across the lane, spraying
 * paint in bursts. update(t) moves it; hits(x, t) says whether x is being sprayed.
 */
export function createPaintLane({ speed = 0.5, offset = 0, color = 0xff6fb0, sprayOn = 1.6, sprayOff = 0.9 } = {}) {
  const group = new THREE.Group();
  const RAIL_Y = 2.05;
  const gantry = pivot(group);
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.22, RAIL_Y + 0.1, 0.22), 0x2f6fb4, { pos: [(COLS + 0.95) * s, (RAIL_Y + 0.1) / 2, -0.35], outline: 0.04, parent: gantry });
  part(new THREE.BoxGeometry(2 * COLS + 2.1, 0.16, 0.2), 0x9aa0ac, { pos: [0, RAIL_Y, -0.35], outline: 0.03, parent: gantry });
  bakeTree(gantry);
  const arm = pivot(group, [0, RAIL_Y, -0.35]);
  part(new RoundedBoxGeometry(0.55, 0.3, 0.4, 2, 0.05), 0xffd447, { pos: [0, -0.05, 0.05], outline: 0.04, parent: arm });
  part(SPHERE, 0x2a2a32, { pos: [0, -0.22, 0.2], scale: [0.1, 0.1, 0.1], parent: arm });
  part(new THREE.CapsuleGeometry(0.07, 0.4, 4, 10), 0xf6f0e0, { pos: [0, -0.35, 0.33], rot: [0.9, 0, 0], parent: arm });
  part(SPHERE, 0x2a2a32, { pos: [0, -0.5, 0.5], scale: [0.09, 0.09, 0.09], parent: arm });
  part(new THREE.CapsuleGeometry(0.06, 0.25, 4, 10), 0xf6f0e0, { pos: [0, -0.68, 0.45], rot: [-0.4, 0, 0], parent: arm });
  part(new THREE.CylinderGeometry(0.05, 0.11, 0.18, 12), color, { pos: [0, -0.86, 0.38], outline: 0.06, parent: arm });
  // two little camera eyes on the carriage
  for (const s of [-1, 1]) part(SPHERE, 0x2a2a32, { pos: [0.12 * s, -0.02, 0.26], scale: [0.05, 0.05, 0.02], outline: 0, parent: arm });
  bakeTree(arm);
  const sprayMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
  const spray = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 16, 1, true).translate(0, -0.5, 0), sprayMat);
  spray.position.set(0, -0.95, 0.38);
  arm.add(spray);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(0, 0.02, 0.03);
  group.add(puddle);
  let cycle = sprayOn + sprayOff;
  const xAt = (t) => Math.sin((t + offset) * speed) * (COLS + 0.3);
  const spraying = (t) => (((t + offset * 1.7) % cycle) + cycle) % cycle < sprayOn;
  return {
    group,
    update(t) {
      const x = xAt(t);
      arm.position.x = x;
      const on = spraying(t);
      spray.visible = puddle.visible = on;
      spray.scale.set(1 + Math.sin(t * 40) * 0.06, 1, 1 + Math.cos(t * 37) * 0.06);
      puddle.position.x = x;
      arm.rotation.z = Math.cos((t + offset) * speed) * 0.12;
    },
    hits(x, t) { return spraying(t) && Math.abs(x - xAt(t)) < 0.6; },
    armX: xAt, spraying,
    configure(o) { speed = o.speed ?? speed; offset = o.offset ?? offset; sprayOn = o.sprayOn ?? sprayOn; sprayOff = o.sprayOff ?? sprayOff; cycle = sprayOn + sprayOff; },
    color
  };
}
