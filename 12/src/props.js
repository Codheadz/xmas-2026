// Low-poly scenery and pieces for Frozen Pond, in the same outlined toon
// style as the mascots. The pond is a grid of 1×1 ice tiles centred on the
// origin: column c, row r sits at x = c - (W-1)/2, z = r - (H-1)/2, with
// row 0 at the back (far from the camera).
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x2a3550);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const SNOW = 0xf4f8fd;
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a3550, side: THREE.BackSide });

const noShadows = (g) => { g.traverse((o) => { o.castShadow = false; }); return g; };

export function cellPos(W, H, c, r, out = new THREE.Vector3()) {
  return out.set(c - (W - 1) / 2, 0, r - (H - 1) / 2);
}

export function blob(r = 0.4, opacity = 0.2) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x3a5a8a, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.scale.setScalar(r);
  return m;
}

// ---------------------------------------------------------------- instancing
function instanced(count, partsSpec) {
  const group = new THREE.Group();
  const parts = partsSpec.map(([geo, mat, pos, scale]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, local: new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion(), new THREE.Vector3(...scale)) };
  });
  const world = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  return {
    group,
    set(i, x, y, z, sx, sy, sz, rotY = 0) {
      world.compose(at.set(x, y, z), q.setFromAxisAngle(up, rotY), size.set(sx, sy, sz));
      for (const p of parts) p.mesh.setMatrixAt(i, out.multiplyMatrices(world, p.local));
    },
    commit() { for (const p of parts) p.mesh.instanceMatrix.needsUpdate = true; }
  };
}

function forest(count) {
  const spec = [[CYL, toon(0x6b4426), [0, 0.25, 0], [0.12, 0.5, 0.12]]];
  for (let k = 0; k < 3; k++) {
    const r = 0.75 - k * 0.18;
    spec.push([CONE, toon(0x2f7a3e), [0, 0.85 + k * 0.5, 0], [r, 0.9, r]]);
    spec.push([CONE, outlineMat, [0, 0.85 + k * 0.5, 0], [r * 1.05, 0.9 * 1.05, r * 1.05]]);
    spec.push([CONE, toon(SNOW), [0, 1.17 + k * 0.5, 0], [r * 0.45, 0.26, r * 0.45]]);
  }
  return instanced(count, spec);
}

// ---------------------------------------------------------------- ice texture
// Pale blue ice with faint tile lines (so moves are easy to count) and a few
// white sheen streaks.
function iceTexture(W, H) {
  const px = 64;
  const cv = document.createElement('canvas');
  cv.width = W * px;
  cv.height = H * px;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, cv.width, cv.height);
  grad.addColorStop(0, '#cfeefc');
  grad.addColorStop(0.5, '#b4e0f6');
  grad.addColorStop(1, '#c6e9fa');
  g.fillStyle = grad;
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = 'rgba(120,170,210,0.45)';
  g.lineWidth = 2;
  for (let c = 1; c < W; c++) { g.beginPath(); g.moveTo(c * px, 0); g.lineTo(c * px, cv.height); g.stroke(); }
  for (let r = 1; r < H; r++) { g.beginPath(); g.moveTo(0, r * px); g.lineTo(cv.width, r * px); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineCap = 'round';
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < W * H * 0.35; i++) {
    const x = rnd() * cv.width, y = rnd() * cv.height, l = 14 + rnd() * 30;
    g.lineWidth = 2 + rnd() * 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.6); g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------- pond
// The ice, a snowy bank round the edge, snowy ground and a ring of trees.
// userData.perch is where the conure sits (on top of a signpost).
export function createPond(W, H) {
  const g = new THREE.Group();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), toon(0xeef3fb));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  g.add(ground);

  const ice = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: iceTexture(W, H) }));
  ice.rotation.x = -Math.PI / 2;
  ice.position.y = 0.005;
  g.add(ice);

  // Bank: lumpy snow all the way round, just outside the ice.
  const lumps = [];
  const hw = W / 2 + 0.32, hh = H / 2 + 0.32;
  const perim = 2 * (2 * hw + 2 * hh);
  const n = Math.round(perim / 0.55);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * perim, x, z;
    if (d < 2 * hw) { x = -hw + d; z = -hh; }
    else if ((d -= 2 * hw) < 2 * hh) { x = hw; z = -hh + d; }
    else if ((d -= 2 * hh) < 2 * hw) { x = hw - d; z = hh; }
    else { d -= 2 * hw; x = -hw; z = hh - d; }
    lumps.push([x, z, 0.36 + ((i * 7) % 5) * 0.04]);
  }
  const LUMP = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const bank = instanced(lumps.length, [
    [LUMP, toon(0xf7fbff), [0, 0, 0], [1, 0.62, 1]],
    [LUMP, outlineMat, [0, 0, 0], [1.04, 0.66, 1.04]]
  ]);
  lumps.forEach(([x, z, s], i) => bank.set(i, x, 0, z, s, s, s));
  bank.commit();
  g.add(bank.group);

  // Trees round the outside, thinner at the front so the pond stays clear.
  const spots = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.sin(i * 3.1) * 0.08;
    const rx = W / 2 + 1.6 + (i % 3) * 0.7, rz = H / 2 + 1.5 + ((i * 5) % 3) * 0.7;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz;
    if (z > H / 2 - 0.5 && Math.abs(x) < W / 2 + 1) continue;
    spots.push([x, z, 0.8 + ((i * 7) % 4) * 0.18]);
  }
  const trees = forest(spots.length);
  spots.forEach(([x, z, s], i) => trees.set(i, x, 0, z, s, s, s, i * 1.7));
  trees.commit();
  g.add(trees.group);

  // Signpost by the back-right corner: the conure's perch.
  const sign = new THREE.Group();
  sign.position.set(-W / 2 + 1.1, 0, H / 2 + 1.05);
  sign.rotation.y = 0.2;
  part(CYL, 0x8a5520, { pos: [0, 0.75, 0], scale: [0.06, 1.5, 0.06], parent: sign });
  part(BOX, 0xc8202f, { pos: [0, 1.2, 0.07], scale: [0.85, 0.36, 0.06], outline: 0.05, parent: sign });
  part(BOX, SNOW, { pos: [0, 1.4, 0.07], scale: [0.88, 0.06, 0.1], outline: 0, parent: sign });
  const label = textPlane('POND', 0.75, 0.3);
  label.position.set(0, 1.2, 0.105);
  sign.add(label);
  g.add(noShadows(sign));
  const perch = new THREE.Vector3(0, 1.5, 0).applyMatrix4(new THREE.Matrix4().compose(sign.position, sign.quaternion, new THREE.Vector3(1, 1, 1)));
  g.userData.perch = perch;
  g.userData.signYaw = sign.rotation.y;
  return g;
}

function textPlane(text, w, h) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 100;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff7e0';
  c.font = 'bold 72px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 128, 54);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

// ---------------------------------------------------------------- blockers
// Things the dog bumps into and stops in front of.
export function createRock(seed = 0) {
  const g = new THREE.Group();
  const sx = 0.36 + (seed % 3) * 0.03;
  part(ROCK, 0x8d97a8, { pos: [0, 0.18, 0], rot: [seed * 0.7, seed * 1.3, 0.2], scale: [sx, 0.3, 0.34], outline: 0.06, parent: g });
  part(ROCK, 0x76808f, { pos: [0.2, 0.1, 0.12], rot: [seed, 0.4, 0], scale: [0.16, 0.13, 0.15], outline: 0.08, parent: g });
  part(SPHERE, SNOW, { pos: [-0.02, 0.38, -0.02], scale: [0.24, 0.08, 0.22], outline: 0.08, parent: g });
  g.add(blob(0.42));
  return noShadows(g);
}

const SCARVES = [0xc8202f, 0x2f7fc4, 0x3f9c36, 0x8e44ad];
export function createSnowman(i = 0) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  part(SPHERE, 0xfbfdff, { pos: [0, 0.27, 0], scale: [0.34, 0.3, 0.34], parent: body });
  part(SPHERE, 0xfbfdff, { pos: [0, 0.7, 0], scale: [0.24, 0.23, 0.24], parent: body });
  const head = new THREE.Group();
  head.position.set(0, 1.03, 0);
  body.add(head);
  part(SPHERE, 0xfbfdff, { scale: [0.18, 0.17, 0.18], parent: head });
  part(new THREE.ConeGeometry(0.04, 0.2, 8), 0xf08a3c, { pos: [0, -0.01, 0.25], rot: [Math.PI / 2, 0, 0], outline: 0.08, parent: head });
  for (const s of [-1, 1]) part(SPHERE, 0x1b120d, { pos: [0.065 * s, 0.05, 0.155], scale: [0.026, 0.03, 0.02], outline: 0, parent: head });
  for (let k = 0; k < 3; k++) part(SPHERE, 0x1b120d, { pos: [0, 0.6 + k * 0.1, 0.225 - Math.abs(k - 1) * 0.01], scale: [0.03, 0.03, 0.02], outline: 0, parent: body });
  const scarf = SCARVES[i % SCARVES.length];
  part(new THREE.TorusGeometry(0.17, 0.05, 8, 20), scarf, { pos: [0, 0.89, 0], rot: [Math.PI / 2, 0, 0], outline: 0.06, parent: body });
  part(BOX, scarf, { pos: [0.1, 0.78, 0.15], rot: [0.2, 0, 0.15], scale: [0.08, 0.22, 0.04], outline: 0.06, parent: body });
  part(CYL, 0x2b2730, { pos: [0, 0.16, 0], scale: [0.2, 0.02, 0.2], outline: 0.08, parent: head });
  part(CYL, 0x2b2730, { pos: [0, 0.28, 0], scale: [0.13, 0.22, 0.13], outline: 0.06, parent: head });
  for (const s of [-1, 1]) {
    part(CYL, 0x6b4426, { pos: [0.3 * s, 0.78, 0], rot: [0, 0, -1.0 * s], scale: [0.018, 0.3, 0.018], outline: 0.15, parent: body });
  }
  g.add(blob(0.36));
  g.userData.body = body;
  return noShadows(g);
}

export function createTree(seed = 0) {
  const g = new THREE.Group();
  part(SPHERE, 0xf7fbff, { pos: [0, 0, 0], scale: [0.4, 0.14, 0.4], outline: 0.05, parent: g });
  part(CYL, 0x6b4426, { pos: [0, 0.2, 0], scale: [0.07, 0.3, 0.07], parent: g });
  for (let k = 0; k < 3; k++) {
    const r = 0.42 - k * 0.1;
    part(CONE, 0x2f7a3e, { pos: [0, 0.48 + k * 0.28, 0], rot: [0, seed + k, 0], scale: [r, 0.52, r], outline: 0.05, parent: g });
    part(CONE, SNOW, { pos: [0, 0.66 + k * 0.28, 0], rot: [0, seed + k, 0], scale: [r * 0.45, 0.15, r * 0.45], outline: 0, parent: g });
  }
  return noShadows(g);
}

// ---------------------------------------------------------------- tiles
// A soft snow patch: the dog slides onto it and stops there.
export function createSnowPatch() {
  const g = new THREE.Group();
  part(SPHERE, 0xffffff, { pos: [0, 0, 0], scale: [0.46, 0.06, 0.44], outline: 0.03, parent: g });
  for (const [x, z, s] of [[0.2, -0.15, 0.14], [-0.18, 0.12, 0.12], [0.1, 0.2, 0.1]]) {
    part(SPHERE, 0xffffff, { pos: [x, 0.04, z], scale: [s, s * 0.5, s], outline: 0, parent: g });
  }
  return noShadows(g);
}

// Cracked ice: fine to slide across once, then it breaks into a hole.
function crackTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const fog = c.createRadialGradient(64, 64, 6, 64, 64, 62);
  fog.addColorStop(0, 'rgba(255,255,255,0.95)');
  fog.addColorStop(0.7, 'rgba(240,250,255,0.75)');
  fog.addColorStop(1, 'rgba(235,248,255,0)');
  c.fillStyle = fog;
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = 'rgba(30,60,110,0.95)';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rnd() * 0.4;
    let x = 64, y = 64;
    c.lineWidth = 6.5;
    c.beginPath(); c.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += Math.cos(a + (rnd() - 0.5) * 0.9) * (12 + rnd() * 6);
      y += Math.sin(a + (rnd() - 0.5) * 0.9) * (12 + rnd() * 6);
      c.lineTo(x, y);
      c.lineWidth = 6.5 - s * 1.2;
    }
    c.stroke();
  }
  c.lineWidth = 2;
  c.beginPath(); c.arc(64, 64, 20, 0.3, 2.2); c.stroke();
  c.beginPath(); c.arc(64, 64, 34, 3.4, 5.0); c.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let crackTex;
export function createCrack() {
  crackTex ??= crackTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.014;
  return m;
}

// A broken hole of dark water with jagged ice round the rim. Blocks the dog
// (it stops at the edge rather than falling in).
export function createHole() {
  const g = new THREE.Group();
  const rim = new THREE.CircleGeometry(0.46, 11);
  const pos = rim.attributes.position;
  for (let i = 1; i < pos.count; i++) {
    const k = 0.82 + ((i * 37) % 7) / 30;
    pos.setXY(i, pos.getX(i) * k, pos.getY(i) * k);
  }
  const edge = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
  edge.rotation.x = -Math.PI / 2;
  edge.position.y = 0.012;
  g.add(edge);
  const water = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: 0x1d4f86 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.016;
  water.scale.setScalar(0.8);
  g.add(water);
  const shine = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), new THREE.MeshBasicMaterial({ color: 0x5f9ad0 }));
  shine.rotation.x = -Math.PI / 2;
  shine.position.set(-0.1, 0.018, -0.08);
  shine.scale.set(1.6, 0.6, 1);
  g.add(shine);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.4;
    part(new THREE.TetrahedronGeometry(0.07), 0xdff2ff, { pos: [Math.cos(a) * 0.37, 0.03, Math.sin(a) * 0.37], rot: [a, a * 2, 0], outline: 0.1, parent: g });
  }
  return noShadows(g);
}

// ---------------------------------------------------------------- present
// The goal. userData.lid can bounce open when the dog arrives.
const WRAPS = [[0xc8202f, 0xffd447], [0x2f7fc4, 0xffffff], [0x3f9c36, 0xc8202f], [0x8e44ad, 0xffd447]];
export function createPresent(i = 0) {
  const [paper, ribbon] = WRAPS[i % WRAPS.length];
  const g = new THREE.Group();
  const box = new THREE.Group();
  g.add(box);
  part(BOX, paper, { pos: [0, 0.2, 0], scale: [0.46, 0.4, 0.46], outline: 0.04, parent: box });
  part(BOX, ribbon, { pos: [0, 0.2, 0], scale: [0.1, 0.405, 0.47], outline: 0, parent: box });
  part(BOX, ribbon, { pos: [0, 0.2, 0], scale: [0.47, 0.405, 0.1], outline: 0, parent: box });
  const lid = new THREE.Group();
  lid.position.set(0, 0.4, 0);
  box.add(lid);
  part(BOX, paper, { pos: [0, 0.04, 0], scale: [0.52, 0.09, 0.52], outline: 0.04, parent: lid });
  part(BOX, ribbon, { pos: [0, 0.04, 0], scale: [0.1, 0.095, 0.53], outline: 0, parent: lid });
  part(BOX, ribbon, { pos: [0, 0.04, 0], scale: [0.53, 0.095, 0.1], outline: 0, parent: lid });
  for (const s of [-1, 1]) {
    part(new THREE.TorusGeometry(0.07, 0.025, 6, 14), ribbon, { pos: [0.065 * s, 0.13, 0], rot: [0, 0, 0.5 * s], scale: [1, 0.8, 1], outline: 0.1, parent: lid });
  }
  part(SPHERE, ribbon, { pos: [0, 0.11, 0], scale: [0.04, 0.04, 0.04], outline: 0.1, parent: lid });
  g.add(blob(0.36));
  g.userData.box = box;
  g.userData.lid = lid;
  return noShadows(g);
}

// Little gold sparkles that circle the present so it's easy to spot.
export function createSparkles() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
  const geo = new THREE.OctahedronGeometry(0.045);
  for (let k = 0; k < 4; k++) g.add(new THREE.Mesh(geo, mat));
  g.userData.update = (t) => {
    g.children.forEach((m, k) => {
      const a = t * 1.6 + (k * Math.PI) / 2;
      m.position.set(Math.cos(a) * 0.38, 0.35 + Math.sin(t * 3 + k) * 0.18, Math.sin(a) * 0.38);
      m.scale.setScalar(0.6 + 0.4 * Math.abs(Math.sin(t * 4 + k)));
    });
  };
  return g;
}

// Ice spray that kicks up behind the sliding dog.
export function createSpray(count = 14) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const geo = new THREE.IcosahedronGeometry(0.04, 0);
  const bits = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    g.add(m);
    bits.push({ m, v: new THREE.Vector3(), life: 0 });
  }
  let next = 0;
  return {
    group: g,
    emit(x, z, dirX, dirZ) {
      const b = bits[next++ % count];
      b.m.position.set(x + (Math.random() - 0.5) * 0.3, 0.05, z + (Math.random() - 0.5) * 0.3);
      b.v.set(-dirX * 1.2 + (Math.random() - 0.5) * 1.2, 1.2 + Math.random(), -dirZ * 1.2 + (Math.random() - 0.5) * 1.2);
      b.life = 0.5;
      b.m.visible = true;
    },
    update(dt) {
      for (const b of bits) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.v.y -= 6 * dt;
        b.m.position.addScaledVector(b.v, dt);
        b.m.scale.setScalar(Math.max(0, b.life * 2));
        if (b.life <= 0) b.m.visible = false;
      }
    }
  };
}
