// Low-poly course objects, drawn in the same outlined toon style as the mascots.
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x24323f);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const ICO = new THREE.IcosahedronGeometry(1, 0);

const blobMat = new THREE.MeshBasicMaterial({ color: 0x5b7a99, transparent: true, opacity: 0.22, depthWrite: false });
const BLOB = new THREE.CircleGeometry(1, 20);
function blob(parent, r) {
  const m = new THREE.Mesh(BLOB, blobMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.01;
  m.scale.setScalar(r);
  parent.add(m);
}

function noShadows(g) {
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

export function tree(scale = 1, withBlob = true) {
  const g = new THREE.Group();
  part(CYL, 0x6b4426, { pos: [0, 0.25, 0], scale: [0.12, 0.5, 0.12], outline: 0, parent: g });
  for (let k = 0; k < 3; k++) {
    const r = 0.75 - k * 0.18;
    part(CONE, 0x2f7a3e, { pos: [0, 0.85 + k * 0.5, 0], scale: [r, 0.9, r], outline: 0.05, parent: g });
    part(CONE, 0xf4f8fd, { pos: [0, 1.17 + k * 0.5, 0], scale: [r * 0.45, 0.26, r * 0.45], outline: 0, parent: g });
  }
  g.scale.setScalar(scale);
  if (withBlob) blob(g, 0.8);
  return noShadows(g);
}

// Many scenery trees drawn with one instanced mesh per part, which keeps
// the draw calls low on phones. set() places tree i; call commit() after.
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x24323f, side: THREE.BackSide });
export function forest(count) {
  const group = new THREE.Group();
  const parts = [];
  const add = (geo, mat, pos, scale) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion(), new THREE.Vector3(...scale));
    parts.push({ mesh, local });
  };
  add(CYL, toon(0x6b4426), [0, 0.25, 0], [0.12, 0.5, 0.12]);
  for (let k = 0; k < 3; k++) {
    const r = 0.75 - k * 0.18;
    add(CONE, toon(0x2f7a3e), [0, 0.85 + k * 0.5, 0], [r, 0.9, r]);
    add(CONE, outlineMat, [0, 0.85 + k * 0.5, 0], [r * 1.05, 0.9 * 1.05, r * 1.05]);
    add(CONE, toon(0xf4f8fd), [0, 1.17 + k * 0.5, 0], [r * 0.45, 0.26, r * 0.45]);
  }
  const world = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  return {
    group,
    set(i, x, z, scale, rotY) {
      world.compose(at.set(x, 0, z), q.setFromAxisAngle(up, rotY), size.setScalar(scale));
      for (const p of parts) p.mesh.setMatrixAt(i, out.multiplyMatrices(world, p.local));
    },
    commit() {
      for (const p of parts) p.mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export function snowman() {
  const g = new THREE.Group();
  part(SPHERE, 0xf7fbff, { pos: [0, 0.38, 0], scale: [0.42, 0.4, 0.42], parent: g });
  part(SPHERE, 0xf7fbff, { pos: [0, 0.95, 0], scale: [0.3, 0.29, 0.3], parent: g });
  part(SPHERE, 0xf7fbff, { pos: [0, 1.38, 0], scale: [0.22, 0.22, 0.22], parent: g });
  part(new THREE.ConeGeometry(0.05, 0.25, 8), 0xf08a3c, { pos: [0, 1.38, 0.3], rot: [Math.PI / 2, 0, 0], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(SPHERE, 0x1b120d, { pos: [0.08 * s, 1.45, 0.19], scale: [0.03, 0.03, 0.03], outline: 0, parent: g });
  }
  for (const y of [0.85, 1.0, 1.15]) {
    part(SPHERE, 0x1b120d, { pos: [0, y - 0.03, 0.29], scale: [0.03, 0.03, 0.03], outline: 0, parent: g });
  }
  part(new THREE.TorusGeometry(0.22, 0.05, 6, 16), 0xc8202f, { pos: [0, 1.18, 0], rot: [Math.PI / 2, 0, 0], outline: 0, parent: g });
  part(CYL, 0x26232a, { pos: [0, 1.66, 0], scale: [0.16, 0.2, 0.16], parent: g });
  part(CYL, 0x26232a, { pos: [0, 1.57, 0], scale: [0.26, 0.03, 0.26], outline: 0, parent: g });
  blob(g, 0.6);
  g.rotation.y = Math.PI;
  return noShadows(g);
}

export function rock() {
  const g = new THREE.Group();
  part(ICO, 0x7d8794, { pos: [0, 0.3, 0], scale: [0.55, 0.4, 0.45], parent: g });
  part(ICO, 0xf4f8fd, { pos: [0, 0.55, 0], scale: [0.42, 0.14, 0.34], outline: 0, parent: g });
  part(ICO, 0x6b7480, { pos: [0.35, 0.18, 0.1], scale: [0.25, 0.2, 0.22], parent: g });
  blob(g, 0.6);
  return noShadows(g);
}

const PAPER = [0xc8202f, 0x2f7fc4, 0x3f9c36, 0x8e44ad, 0xf08a3c];
const RIBBON = [0xffd447, 0xffffff, 0xffd447, 0xffd447, 0x2f7fc4];
export function present(i = Math.floor(Math.random() * PAPER.length)) {
  const g = new THREE.Group();
  const box = new THREE.Group();
  g.add(box);
  const paper = PAPER[i % PAPER.length], ribbon = RIBBON[i % PAPER.length];
  part(BOX, paper, { scale: [0.5, 0.5, 0.5], outline: 0.06, parent: box });
  part(BOX, ribbon, { scale: [0.52, 0.52, 0.12], outline: 0, parent: box });
  part(BOX, ribbon, { scale: [0.12, 0.52, 0.52], outline: 0, parent: box });
  for (const s of [-1, 1]) {
    part(SPHERE, ribbon, { pos: [0.08 * s, 0.3, 0], scale: [0.1, 0.06, 0.05], rot: [0, 0, 0.5 * s], parent: box });
  }
  box.position.y = 0.55;
  blob(g, 0.35);
  g.userData.box = box;
  return noShadows(g);
}

export function ramp() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(2.2, 0);
  shape.quadraticCurveTo(0.6, 0.05, 0, 0.6);
  shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.3, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -0.65);
  geo.rotateY(-Math.PI / 2);
  // After rotating, the ramp rises towards -z (the direction of travel) and
  // its low edge sits at about z = +2.2.
  part(geo, 0x8fc6ec, { outline: 0.03, parent: g });
  for (const s of [-1, 1]) {
    part(BOX, 0xc8202f, { pos: [0.62 * s, 0.3, 1.1], rot: [0.27, 0, 0], scale: [0.08, 0.04, 2.1], outline: 0, parent: g });
  }
  part(BOX, 0xffd447, { pos: [0, 0.6, 0], scale: [1.32, 0.05, 0.08], outline: 0, parent: g });
  return noShadows(g);
}

// Faint ski tracks on the snow, scrolled to give a sense of speed.
export function snowTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f7fc';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(150,180,210,${0.05 + Math.random() * 0.08})`;
    const x = Math.random() * 128;
    g.fillRect(x, Math.random() * 256, 1 + Math.random() * 2, 20 + Math.random() * 80);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export { toon };
