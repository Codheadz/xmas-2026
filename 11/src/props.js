// Low-poly garden and targets for Snowball Toss, in the same outlined toon
// style as the mascots: snowmen with hats to knock off, painted wooden
// cut-outs that pop up from behind snow banks, a toy sledge on a track.
import * as THREE from 'three';
import { maker, toon, SPHERE, createSledge } from './mascots3d.js';

const part = maker(0x2a3550);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const SNOW = 0xf4f8fd;
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a3550, side: THREE.BackSide });

const noShadows = (g) => { g.traverse((o) => { o.castShadow = false; }); return g; };

export function blob(r = 0.6, color = 0x6a78a8, opacity = 0.22) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.015;
  m.scale.setScalar(r);
  return m;
}

// ---------------------------------------------------------------- instancing
// Many copies of the same parts drawn with one instanced mesh per part.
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

const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd77a });
const ROOF = (() => {
  const g = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(1.25, 0.8, 1.05);
  g.translate(0, 0.4, 0);
  return g;
})();
function cottage(wall, roof) {
  const g = new THREE.Group();
  part(BOX, wall, { pos: [0, 0.6, 0], scale: [2, 1.2, 1.6], outline: 0.03, parent: g });
  part(ROOF, roof, { pos: [0, 1.2, 0], outline: 0.03, parent: g });
  part(ROOF, SNOW, { pos: [0, 1.62, 0], scale: [1.02, 0.5, 0.5], outline: 0, parent: g });
  for (const x of [-0.5, 0.5]) {
    const w = new THREE.Mesh(BOX, windowMat);
    w.position.set(x, 0.7, 0.81);
    w.scale.set(0.38, 0.4, 0.02);
    g.add(w);
  }
  const door = new THREE.Mesh(BOX, toon(0x7a2a20));
  door.position.set(0, 0.32, 0.81);
  door.scale.set(0.3, 0.6, 0.02);
  g.add(door);
  part(BOX, 0x6b3f20, { pos: [0.75, 2.0, -0.3], scale: [0.25, 0.6, 0.25], outline: 0.04, parent: g });
  return noShadows(g);
}

// ---------------------------------------------------------------- garden
// The thrower stands at the origin looking down -z. A low snow wall frames
// the bottom of the screen; a picket fence, cottages and trees close off the
// back. Returns the group plus the conure's perch and the windsock.
export const FENCE_Z = -24;
export function createGarden() {
  const g = new THREE.Group();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), toon(0xeef3fb));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -30;
  g.add(ground);

  // Picket fence along the back.
  const N = 60;
  const fence = instanced(N, [
    [BOX, toon(0xf6ead2), [0, 0.55, 0], [0.22, 1.1, 0.06]],
    [CONE, toon(0xf6ead2), [0, 1.18, 0], [0.16, 0.18, 0.04]],
    [BOX, outlineMat, [0, 0.55, 0], [0.26, 1.14, 0.08]],
    [BOX, toon(SNOW), [0, 1.12, 0], [0.24, 0.06, 0.1]]
  ]);
  for (let i = 0; i < N; i++) fence.set(i, -18 + i * 0.6, 0, FENCE_Z, 1, 1, 1);
  fence.commit();
  g.add(fence.group);
  for (const y of [0.35, 0.8]) {
    part(BOX, 0xe0cfb0, { pos: [0, y, FENCE_Z - 0.06], scale: [36, 0.1, 0.04], outline: 0, parent: g });
  }

  // Cottages over the fence.
  const c1 = cottage(0xe9d8b8, 0xa8323a);
  c1.position.set(-6.5, 0, -31);
  c1.scale.setScalar(2.4);
  c1.rotation.y = 0.25;
  g.add(c1);
  const c2 = cottage(0xd8e4ee, 0x3f6f9c);
  c2.position.set(5.5, 0, -34);
  c2.scale.setScalar(2.6);
  c2.rotation.y = -0.3;
  g.add(c2);

  // Trees: a line beyond the fence and clumps down the sides.
  const spots = [];
  for (let i = 0; i < 16; i++) spots.push([-16 + i * 2.1 + Math.sin(i * 7) * 0.6, -26.5 - (i % 3) * 1.6, 1.6 + (i % 4) * 0.35]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = -2 - i * 2.6;
      spots.push([s * (6.4 + (i % 3) * 1.3 + Math.max(0, z + 10) * -0.12), z, 1.2 + ((i * 5) % 4) * 0.25]);
    }
  }
  const trees = forest(spots.length);
  spots.forEach(([x, z, sc], i) => trees.set(i, x, 0, z, sc, sc, sc, i * 1.7));
  trees.commit();
  g.add(trees.group);

  // Birdhouse on a post, where the conure waits.
  const bh = new THREE.Group();
  bh.position.set(3.1, 0, -4.2);
  part(CYL, 0x8a5520, { pos: [0, 0.9, 0], scale: [0.07, 1.8, 0.07], parent: bh });
  part(BOX, 0xc8202f, { pos: [0, 2.0, 0], scale: [0.5, 0.45, 0.45], parent: bh });
  part(ROOF, 0x2f7a3e, { pos: [0, 2.2, 0], scale: [0.36, 0.42, 0.36], outline: 0.06, parent: bh });
  part(ROOF, SNOW, { pos: [0, 2.37, 0], scale: [0.3, 0.2, 0.2], outline: 0, parent: bh });
  part(CYL, 0x2b1a12, { pos: [0, 2.0, 0.23], rot: [Math.PI / 2, 0, 0], scale: [0.09, 0.02, 0.09], outline: 0, parent: bh });
  part(CYL, 0x8a5520, { pos: [0, 1.88, 0.3], rot: [Math.PI / 2, 0, 0], scale: [0.02, 0.18, 0.02], outline: 0, parent: bh });
  g.add(noShadows(bh));

  // Windsock: the cone turns to show which way the wind blows.
  const sock = new THREE.Group();
  sock.position.set(-3.4, 0, -5.5);
  part(CYL, 0x8a8f9c, { pos: [0, 1.25, 0], scale: [0.04, 2.5, 0.04], parent: sock });
  const swivel = new THREE.Group();
  swivel.position.y = 2.4;
  sock.add(swivel);
  const cone = new THREE.Group();
  swivel.add(cone);
  for (let k = 0; k < 4; k++) {
    const r0 = 0.2 - k * 0.03;
    const geo = new THREE.CylinderGeometry(r0 - 0.03, r0, 0.28, 10, 1, true);
    geo.rotateZ(-Math.PI / 2);
    part(geo, k % 2 ? 0xffffff : 0xe2492f, { pos: [0.16 + k * 0.28, 0, 0], outline: 0.05, parent: cone });
  }
  g.add(noShadows(sock));

  g.userData.perch = new THREE.Vector3(3.1, 2.42, -4.2);
  g.userData.windsock = { swivel, cone };
  return g;
}

// ---------------------------------------------------------------- snowbank
// A low drift that hides a cut-out lying flat behind it.
export function createBank(w = 1.6) {
  const g = new THREE.Group();
  part(SPHERE, 0xf7fbff, { pos: [0, 0, 0], scale: [w * 0.5, 0.36, 0.34], outline: 0.03, parent: g });
  part(SPHERE, 0xf7fbff, { pos: [w * 0.33, 0, -0.06], scale: [w * 0.24, 0.27, 0.28], outline: 0.04, parent: g });
  part(SPHERE, 0xf7fbff, { pos: [-w * 0.34, 0, -0.04], scale: [w * 0.22, 0.25, 0.26], outline: 0.04, parent: g });
  return noShadows(g);
}

// ---------------------------------------------------------------- snowman
// Faces +z (towards the thrower). userData gives hit spheres in local space:
// the hat (top) and the body. The hat can be knocked off separately.
const SCARVES = [0xc8202f, 0x2f7fc4, 0x3f9c36, 0x8e44ad, 0xf08a3c];
export function createSnowman(i = 0) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  part(SPHERE, 0xfbfdff, { pos: [0, 0.48, 0], scale: [0.55, 0.5, 0.55], parent: body });
  part(SPHERE, 0xfbfdff, { pos: [0, 1.18, 0], scale: [0.4, 0.38, 0.4], parent: body });
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  body.add(head);
  part(SPHERE, 0xfbfdff, { scale: [0.29, 0.28, 0.29], parent: head });
  part(new THREE.ConeGeometry(0.06, 0.32, 8), 0xf08a3c, { pos: [0, -0.02, 0.4], rot: [Math.PI / 2, 0, 0], outline: 0.08, parent: head });
  for (const s of [-1, 1]) {
    part(SPHERE, 0x1b120d, { pos: [0.1 * s, 0.07, 0.25], scale: [0.04, 0.045, 0.03], outline: 0, parent: head });
  }
  for (let k = 0; k < 5; k++) {
    const a = (k - 2) * 0.32;
    part(SPHERE, 0x1b120d, { pos: [Math.sin(a) * 0.15, -0.13 + Math.cos(a) * -0.03 + 0.03, 0.24], scale: [0.022, 0.022, 0.02], outline: 0, parent: head });
  }
  for (const y of [1.06, 1.22, 1.38]) {
    part(SPHERE, 0x1b120d, { pos: [0, y - 0.02, Math.sqrt(Math.max(0, 0.16 - (y - 1.18) ** 2)) * 0.98], scale: [0.04, 0.04, 0.03], outline: 0, parent: body });
  }
  const scarf = SCARVES[i % SCARVES.length];
  part(new THREE.TorusGeometry(0.27, 0.07, 6, 18), scarf, { pos: [0, 1.5, 0], rot: [Math.PI / 2, 0, 0], outline: 0.06, parent: body });
  part(BOX, scarf, { pos: [0.16, 1.3, 0.3], rot: [0.2, 0, 0.15], scale: [0.14, 0.38, 0.05], outline: 0.08, parent: body });
  // Stick arms.
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0.36 * s, 1.25, 0);
    arm.rotation.z = s * -1.0;
    body.add(arm);
    part(CYL, 0x6b4426, { pos: [0, 0.32, 0], scale: [0.025, 0.64, 0.025], outline: 0.1, parent: arm });
    part(CYL, 0x6b4426, { pos: [0.07 * s, 0.56, 0], rot: [0, 0, -0.7 * s], scale: [0.02, 0.2, 0.02], outline: 0.1, parent: arm });
  }
  // Top hat, kept as its own group so it can fly off.
  const hat = new THREE.Group();
  hat.position.set(0, 1.97, 0);
  hat.rotation.z = (i % 2 ? 1 : -1) * 0.12;
  body.add(hat);
  part(CYL, 0x26232a, { pos: [0, 0.2, 0], scale: [0.2, 0.36, 0.2], parent: hat });
  part(CYL, 0x26232a, { pos: [0, 0.02, 0], scale: [0.32, 0.04, 0.32], outline: 0.04, parent: hat });
  part(CYL, 0xc8202f, { pos: [0, 0.1, 0], scale: [0.205, 0.08, 0.205], outline: 0, parent: hat });
  part(SPHERE, 0x3f9c36, { pos: [0.16, 0.13, 0.08], scale: [0.07, 0.04, 0.03], rot: [0, 0, 0.6], outline: 0, parent: hat });
  part(SPHERE, 0xd92838, { pos: [0.19, 0.1, 0.1], scale: [0.03, 0.03, 0.03], outline: 0, parent: hat });

  g.add(blob(0.75));
  g.userData = {
    body, head, hat,
    hatHome: hat.position.clone(), hatRot: hat.rotation.clone(),
    hatHit: { y: 2.18, r: 0.34 },
    bodyHits: [{ y: 0.48, r: 0.58 }, { y: 1.18, r: 0.44 }, { y: 1.72, r: 0.33 }]
  };
  return noShadows(g);
}

// ---------------------------------------------------------------- cut-outs
// Painted plywood cut-outs on a hinge at the base. Drawn on a canvas so each
// is one textured quad (plus a wooden back and stake).
const CUT_W = 256, CUT_H = 352;
function cutCanvas(draw) {
  const c = document.createElement('canvas');
  c.width = CUT_W; c.height = CUT_H;
  const x = c.getContext('2d');
  x.lineJoin = x.lineCap = 'round';
  draw(x);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const INK = '#2a1a1a';
function shape(x, fill, path, line = 7) {
  x.beginPath();
  path(x);
  x.fillStyle = fill;
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = line;
  x.stroke();
}
const circle = (cx, cy, r) => (x) => x.arc(cx, cy, r, 0, Math.PI * 2);
const ellipse = (cx, cy, rx, ry, rot = 0) => (x) => x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
function eyes(x, cx, cy, gap, r = 7) {
  for (const s of [-1, 1]) {
    x.fillStyle = INK;
    x.beginPath(); x.arc(cx + gap * s, cy, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(cx + gap * s + 2, cy - 2.5, r * 0.35, 0, Math.PI * 2); x.fill();
  }
}
function smile(x, cx, cy, w) {
  x.strokeStyle = INK; x.lineWidth = 5;
  x.beginPath(); x.arc(cx, cy - w * 0.5, w, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
}

const CUTOUTS = {
  elf: (x) => {
    // legs, striped
    for (const s of [-1, 1]) {
      shape(x, '#ffffff', (p) => p.rect(128 + s * 26 - 13, 250, 26, 60));
      x.fillStyle = '#d92838';
      for (let k = 0; k < 3; k++) x.fillRect(128 + s * 26 - 10, 256 + k * 18, 20, 9);
      shape(x, '#3f9c36', (p) => { p.moveTo(128 + s * 26 - 18, 300); p.quadraticCurveTo(128 + s * 60, 296, 128 + s * 62, 318); p.lineTo(128 + s * 26 - 18, 326); p.closePath(); });
    }
    // tunic
    shape(x, '#3f9c36', (p) => { p.moveTo(82, 150); p.lineTo(174, 150); p.lineTo(196, 262); p.lineTo(60, 262); p.closePath(); });
    for (let k = 0; k < 6; k++) shape(x, '#3f9c36', (p) => p.arc(72 + k * 22.4, 262, 11, 0, Math.PI), 5);
    shape(x, '#2b1a12', (p) => p.rect(76, 200, 104, 16), 5);
    shape(x, '#ffd447', (p) => p.rect(116, 198, 24, 20), 5);
    // arms
    for (const s of [-1, 1]) {
      shape(x, '#3f9c36', (p) => { p.moveTo(128 + s * 44, 156); p.lineTo(128 + s * 92, 214); p.lineTo(128 + s * 76, 228); p.lineTo(128 + s * 40, 192); p.closePath(); });
      shape(x, '#f6c9a0', circle(128 + s * 88, 226, 13), 5);
    }
    shape(x, '#d92838', (p) => p.rect(90, 140, 76, 20), 5);
    // ears + face
    for (const s of [-1, 1]) shape(x, '#f6c9a0', (p) => { p.moveTo(128 + s * 44, 96); p.lineTo(128 + s * 78, 80); p.lineTo(128 + s * 46, 118); p.closePath(); }, 5);
    shape(x, '#f6c9a0', circle(128, 106, 46));
    eyes(x, 128, 100, 16);
    x.fillStyle = '#f2858f';
    for (const s of [-1, 1]) { x.beginPath(); x.arc(128 + s * 28, 118, 8, 0, Math.PI * 2); x.fill(); }
    smile(x, 128, 124, 14);
    // hat
    shape(x, '#3f9c36', (p) => { p.moveTo(80, 82); p.quadraticCurveTo(118, 10, 196, 22); p.quadraticCurveTo(150, 40, 176, 82); p.closePath(); });
    shape(x, '#d92838', (p) => p.rect(78, 72, 100, 18), 5);
    shape(x, '#ffd447', circle(198, 24, 12), 5);
  },
  gingerbread: (x) => {
    const BR = '#b8692f';
    shape(x, BR, (p) => {
      p.moveTo(98, 140); p.lineTo(158, 140);
      p.quadraticCurveTo(230, 150, 226, 188); p.quadraticCurveTo(222, 210, 168, 198);
      p.lineTo(176, 290); p.quadraticCurveTo(214, 336, 168, 336); p.quadraticCurveTo(140, 330, 128, 276);
      p.quadraticCurveTo(116, 330, 88, 336); p.quadraticCurveTo(42, 336, 80, 290);
      p.lineTo(88, 198); p.quadraticCurveTo(34, 210, 30, 188); p.quadraticCurveTo(26, 150, 98, 140);
      p.closePath();
    });
    shape(x, BR, circle(128, 92, 56));
    // icing
    x.strokeStyle = '#ffffff'; x.lineWidth = 5;
    const zig = (x0, y0, x1, y1, n) => {
      x.beginPath();
      for (let k = 0; k <= n; k++) {
        const t = k / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t + (k % 2 ? 6 : -6);
        k ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    };
    zig(198, 160, 206, 200, 4); zig(58, 160, 50, 200, 4);
    zig(150, 318, 190, 318, 4); zig(66, 318, 106, 318, 4);
    eyes(x, 128, 84, 20, 9);
    x.strokeStyle = '#ffffff'; x.lineWidth = 6;
    x.beginPath(); x.arc(128, 98, 22, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
    for (const [y, c] of [[176, '#d92838'], [212, '#3f9c36'], [248, '#d92838']]) shape(x, c, circle(128, y, 11), 5);
    shape(x, '#3f9c36', (p) => { p.moveTo(128, 148); p.lineTo(98, 134); p.lineTo(98, 162); p.closePath(); p.moveTo(128, 148); p.lineTo(158, 134); p.lineTo(158, 162); p.closePath(); }, 5);
  },
  reindeer: (x) => {
    const FUR = '#9a5b2e';
    // antlers
    x.strokeStyle = INK; x.lineWidth = 20;
    const antler = (s) => {
      x.beginPath();
      x.moveTo(128 + s * 34, 70); x.quadraticCurveTo(128 + s * 60, 30, 128 + s * 90, 12);
      x.moveTo(128 + s * 54, 44); x.lineTo(128 + s * 52, 10);
      x.moveTo(128 + s * 74, 28); x.lineTo(128 + s * 100, 40);
    };
    for (const s of [-1, 1]) { antler(s); x.lineWidth = 20; x.strokeStyle = INK; x.stroke(); antler(s); x.lineWidth = 11; x.strokeStyle = '#d9b37a'; x.stroke(); }
    // body + legs
    shape(x, FUR, (p) => { p.moveTo(78, 170); p.quadraticCurveTo(128, 150, 178, 170); p.lineTo(188, 300); p.lineTo(68, 300); p.closePath(); });
    shape(x, '#e8c9a0', ellipse(128, 236, 34, 52));
    for (const s of [-1, 1]) shape(x, '#3a2418', (p) => p.rect(128 + s * 34 - 16, 296, 32, 36), 5);
    // ears
    for (const s of [-1, 1]) shape(x, FUR, ellipse(128 + s * 62, 92, 28, 12, s * -0.4), 5);
    shape(x, FUR, ellipse(128, 110, 52, 58));
    shape(x, '#e8c9a0', ellipse(128, 140, 34, 26), 5);
    eyes(x, 128, 98, 20, 9);
    shape(x, '#e02030', circle(128, 134, 17), 5);
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(122, 128, 5, 0, Math.PI * 2); x.fill();
    // scarf
    shape(x, '#2f7fc4', (p) => p.rect(80, 164, 96, 20), 5);
    shape(x, '#2f7fc4', (p) => p.rect(140, 176, 22, 48), 5);
  },
  penguin: (x) => {
    for (const s of [-1, 1]) shape(x, '#f08a3c', ellipse(128 + s * 30, 322, 30, 12), 5);
    shape(x, '#22252e', ellipse(128, 210, 84, 116));
    for (const s of [-1, 1]) shape(x, '#22252e', ellipse(128 + s * 84, 220, 18, 56, s * -0.35));
    shape(x, '#ffffff', ellipse(128, 232, 56, 88), 5);
    shape(x, '#ffffff', ellipse(110, 150, 26, 30), 0.1);
    shape(x, '#ffffff', ellipse(146, 150, 26, 30), 0.1);
    eyes(x, 128, 146, 18, 8);
    shape(x, '#f08a3c', (p) => { p.moveTo(110, 168); p.lineTo(146, 168); p.lineTo(128, 190); p.closePath(); }, 5);
    // hat
    shape(x, '#d92838', (p) => { p.moveTo(70, 108); p.quadraticCurveTo(116, 30, 190, 60); p.quadraticCurveTo(176, 84, 186, 108); p.closePath(); });
    shape(x, '#ffffff', (p) => p.rect(64, 98, 128, 20), 5);
    shape(x, '#ffffff', circle(192, 58, 15), 5);
  }
};
export const CUTOUT_KINDS = Object.keys(CUTOUTS);
const cutTex = {};
const cutGeo = new THREE.PlaneGeometry(1, CUT_H / CUT_W);
cutGeo.translate(0, CUT_H / CUT_W / 2, 0);
const woodMat = toon(0xc49a6c);

export const CUT_SIZE = { w: 1.0, h: CUT_H / CUT_W };
export function createCutout(kind) {
  if (!cutTex[kind]) cutTex[kind] = new THREE.MeshToonMaterial({ map: cutCanvas(CUTOUTS[kind]), alphaTest: 0.5, transparent: false });
  const hinge = new THREE.Group();
  const front = new THREE.Mesh(cutGeo, cutTex[kind]);
  front.position.z = 0.02;
  hinge.add(front);
  const back = new THREE.Mesh(cutGeo, new THREE.MeshToonMaterial({ map: cutTex[kind].map, alphaTest: 0.5, color: 0x8a6a4a, side: THREE.BackSide }));
  hinge.add(back);
  const stake = new THREE.Mesh(BOX, woodMat);
  stake.position.set(0, 0.35, -0.04);
  stake.scale.set(0.12, 0.7, 0.05);
  hinge.add(stake);
  const g = new THREE.Group();
  g.add(hinge);
  g.userData = { hinge, kind };
  return g;
}

// ---------------------------------------------------------------- toy sledge
// A little sledge with a present on it, pulled along a track at the back.
export function createToySledge() {
  const g = new THREE.Group();
  const s = createSledge();
  s.scale.setScalar(0.85);
  s.rotation.y = Math.PI / 2;
  g.add(s);
  const gift = new THREE.Group();
  gift.position.y = 0.3;
  g.add(gift);
  part(BOX, 0x8e44ad, { pos: [0, 0.32, 0], scale: [0.62, 0.62, 0.62], outline: 0.04, parent: gift });
  part(BOX, 0xffd447, { pos: [0, 0.32, 0], scale: [0.65, 0.65, 0.14], outline: 0, parent: gift });
  part(BOX, 0xffd447, { pos: [0, 0.32, 0], scale: [0.14, 0.65, 0.65], outline: 0, parent: gift });
  for (const k of [-1, 1]) {
    part(SPHERE, 0xffd447, { pos: [0.12 * k, 0.7, 0], rot: [0, 0, 0.6 * k], scale: [0.14, 0.08, 0.06], outline: 0.08, parent: gift });
  }
  g.add(blob(0.8));
  g.userData = { gift, hit: { y: 0.75, r: 0.5 } };
  return noShadows(g);
}

// Track the sledge runs along: two grooves in the snow.
export function createTrack(z, halfW) {
  const g = new THREE.Group();
  for (const dz of [-0.28, 0.28]) {
    const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0xc9d3e8 }));
    m.position.set(0, 0.012, z + dz);
    m.scale.set(halfW * 2, 0.01, 0.08);
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- gold star
// Spins over whichever target is worth triple points.
const starGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.13 : 0.3;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  g.center();
  return g;
})();
export function createGoldStar() {
  const g = new THREE.Group();
  part(starGeo, 0xffd447, { outline: 0.1, parent: g });
  return noShadows(g);
}

// ---------------------------------------------------------------- snowball
export const BALL_R = 0.16;
export function createSnowball() {
  const g = new THREE.Group();
  part(SPHERE, 0xffffff, { scale: [BALL_R, BALL_R, BALL_R], outline: 0.1, parent: g });
  return noShadows(g);
}
