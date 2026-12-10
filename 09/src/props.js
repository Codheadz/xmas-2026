// Low-poly scenery and course objects in the same outlined toon style as
// the mascots: wreaths to fly through, stars, snow clouds, trees, cottages.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x24323f);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const ROOF = (() => {
  const g = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(1.25, 0.8, 1.05);
  g.translate(0, 0.4, 0);
  return g;
})();

// ---------------------------------------------------------------- wreath
// A torus of greenery facing the camera (its hole runs along z), with
// berries in one merged mesh, a red bow at the bottom and a guide ring
// inside that lights up when the conure is lined up with the hole.
const WREATH_R = 1;            // built at radius 1, scaled per wreath
export const WREATH_TUBE = 0.17;
const ringGeo = new THREE.TorusGeometry(WREATH_R, WREATH_TUBE, 8, 28);
const leafGeo = (() => {
  const parts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const g = new THREE.SphereGeometry(0.11, 6, 4);
    g.scale(1, 0.55, 0.6);
    g.rotateZ(a + 0.6);
    g.translate(Math.cos(a) * (WREATH_R + 0.08), Math.sin(a) * (WREATH_R + 0.08), 0.1);
    parts.push(g);
  }
  return mergeGeometries(parts);
})();
const berryGeo = (() => {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    if (Math.abs(a - Math.PI * 1.5) < 0.45) continue; // leave room for the bow
    for (const k of [0, 1]) {
      const g = new THREE.SphereGeometry(0.06, 8, 6);
      g.translate(Math.cos(a + k * 0.12) * (WREATH_R - 0.05 + k * 0.06), Math.sin(a + k * 0.12) * (WREATH_R - 0.05 + k * 0.06), 0.16);
      parts.push(g);
    }
  }
  return mergeGeometries(parts);
})();
const guideGeo = new THREE.TorusGeometry(WREATH_R - WREATH_TUBE - 0.04, 0.03, 6, 40);

export function wreath(golden = false) {
  const g = new THREE.Group();
  part(ringGeo, golden ? 0xf2c230 : 0x2f7a3e, { outline: 0.03, parent: g });
  part(leafGeo, golden ? 0xffe27a : 0x4a9c4c, { outline: 0, parent: g });
  part(berryGeo, golden ? 0xffffff : 0xd92838, { outline: 0, parent: g });
  const bow = new THREE.Group();
  bow.position.set(0, -WREATH_R - 0.02, 0.18);
  g.add(bow);
  const red = golden ? 0xc8202f : 0xd92838;
  for (const s of [-1, 1]) {
    part(SPHERE, red, { pos: [0.16 * s, 0.02, 0], rot: [0, 0, 0.5 * s], scale: [0.17, 0.09, 0.05], parent: bow });
    part(BOX, red, { pos: [0.08 * s, -0.2, 0], rot: [0, 0, 0.25 * s], scale: [0.07, 0.3, 0.02], outline: 0, parent: bow });
  }
  part(SPHERE, 0xb0182a, { scale: [0.07, 0.07, 0.06], outline: 0, parent: bow });
  const guide = new THREE.Mesh(guideGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
  g.add(guide);
  g.userData.guide = guide;
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

// ---------------------------------------------------------------- star
const starGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.11 : 0.26;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  g.center();
  return g;
})();
export function star() {
  const g = new THREE.Group();
  part(starGeo, 0xffd447, { outline: 0.1, parent: g });
  return g;
}

// ---------------------------------------------------------------- snow cloud
export function cloud() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  for (const [x, y, s] of [[0, 0, 0.62], [-0.55, -0.12, 0.45], [0.55, -0.1, 0.48], [0.2, 0.3, 0.42], [-0.28, 0.24, 0.38]]) {
    part(SPHERE, 0x7d86a3, { pos: [x, y, 0], scale: [s, s * 0.85, s * 0.8], outline: 0.05, parent: body });
  }
  for (const s of [-1, 1]) {
    part(SPHERE, 0xffffff, { pos: [0.2 * s, 0.05, 0.47], scale: [0.09, 0.11, 0.04], outline: 0, parent: body });
    part(SPHERE, 0x1b120d, { pos: [0.2 * s, 0.03, 0.5], scale: [0.045, 0.06, 0.03], outline: 0, parent: body });
    part(BOX, 0x1b120d, { pos: [0.21 * s, 0.2, 0.48], rot: [0, 0, 0.45 * s], scale: [0.16, 0.03, 0.02], outline: 0, parent: body });
  }
  g.userData.body = body;
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

// ---------------------------------------------------------------- scenery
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

const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd77a });
export function cottage(wall = 0xe9d8b8, roof = 0xa8323a) {
  const g = new THREE.Group();
  part(BOX, wall, { pos: [0, 0.6, 0], scale: [2, 1.2, 1.6], outline: 0.03, parent: g });
  part(ROOF, roof, { pos: [0, 1.2, 0], outline: 0.03, parent: g });
  part(ROOF, 0xf4f8fd, { pos: [0, 1.62, 0], scale: [1.02, 0.5, 0.5], outline: 0, parent: g });
  for (const x of [-0.5, 0.5]) {
    const w = new THREE.Mesh(BOX, windowMat);
    w.position.set(x, 0.7, 0.81);
    w.scale.set(0.38, 0.4, 0.02);
    g.add(w);
  }
  part(BOX, 0x6b3f20, { pos: [0.75, 2.0, -0.3], scale: [0.25, 0.6, 0.25], outline: 0.04, parent: g });
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

export function blob(r = 0.6, color = 0x4b5a86) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.scale.setScalar(r);
  return m;
}

// Faint streaks on the snow, scrolled to give a sense of speed.
export function snowTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#eef2fb';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(140,150,200,${0.04 + Math.random() * 0.07})`;
    g.fillRect(Math.random() * 128, Math.random() * 256, 1 + Math.random() * 3, 10 + Math.random() * 50);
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
