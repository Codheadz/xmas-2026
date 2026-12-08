// Scenery and presents for Tree Topper Stack, in the same outlined toon style
// as the mascots (see mascots3d.js).
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x2a1d2e);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);

// Wrapping paper and ribbon colours, used in turn up the tower.
export const PAPERS = [
  [0xc8202f, 0xffd447], [0x3f9c36, 0xfff4dc], [0x2f7fc4, 0xffd447], [0x8e44ad, 0xfff4dc],
  [0xe8b030, 0xc8202f], [0x1f9e9a, 0xffd447], [0xe0608a, 0xfff4dc], [0xf08a3c, 0x2f7fc4]
];

// The outline is a back-face hull a fixed distance bigger than the box, so
// it stays the same thickness however much the present has been trimmed.
const lineMat = new THREE.MeshBasicMaterial({ color: 0x2a1d2e, side: THREE.BackSide });
export function presentLayer(w, h, d, colour, withRibbon = true) {
  const g = new THREE.Group();
  const [paper, ribbon] = PAPERS[colour % PAPERS.length];
  const box = new THREE.Mesh(BOX, toon(paper));
  box.scale.set(w, h, d);
  const hull = new THREE.Mesh(BOX, lineMat);
  hull.scale.set(w + 0.07, h + 0.02, d + 0.07);
  g.add(box, hull);
  if (withRibbon) {
    const band = Math.min(0.2, w * 0.3, d * 0.3);
    const a = new THREE.Mesh(BOX, toon(ribbon));
    a.scale.set(w + 0.012, h + 0.012, band);
    const b = new THREE.Mesh(BOX, toon(ribbon));
    b.scale.set(band, h + 0.012, d + 0.012);
    g.add(a, b);
  }
  return g;
}

// A bow for the present that is moving. setColour() matches it to the ribbon.
export function bow() {
  const mat = new THREE.MeshToonMaterial({ color: 0xffd447, gradientMap: toon(0xffffff).gradientMap });
  const outline = new THREE.MeshBasicMaterial({ color: 0x2a1d2e, side: THREE.BackSide });
  const g = new THREE.Group();
  const add = (pos, rot, scale) => {
    const m = new THREE.Mesh(SPHERE, mat);
    m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale);
    const o = new THREE.Mesh(SPHERE, outline);
    o.scale.setScalar(1.12);
    m.add(o);
    g.add(m);
  };
  for (const s of [-1, 1]) add([0.13 * s, 0.09, 0], [0, 0, -0.6 * s], [0.15, 0.08, 0.09]);
  add([0, 0.06, 0], [0, 0, 0], [0.07, 0.06, 0.07]);
  g.rotation.y = Math.PI / 4;
  return { group: g, setColour(c) { mat.color.setHex(c); } };
}

// The gold star the conure puts on top at the end.
export function star() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.5;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  geo.center();
  const g = new THREE.Group();
  part(geo, 0xffd447, { outline: 0.08, parent: g });
  // A soft glow behind it.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,240,170,0.9)');
  grad.addColorStop(1, 'rgba(255,220,120,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(2.2);
  glow.position.z = -0.1;
  g.add(glow);
  g.userData.glow = glow;
  return g;
}

// A big snowy tree stump that the tower stands on.
export function stump() {
  const g = new THREE.Group();
  part(CYL, 0x7a4a26, { pos: [0, 0.3, 0], scale: [1.85, 0.6, 1.85], outline: 0.02, parent: g });
  part(CYL, 0xd9b483, { pos: [0, 0.605, 0], scale: [1.7, 0.01, 1.7], outline: 0, parent: g });
  part(new THREE.TorusGeometry(1.0, 0.025, 6, 32), 0xb98a5a, { pos: [0, 0.615, 0], rot: [Math.PI / 2, 0, 0], outline: 0, parent: g });
  // Snow drifts around the foot, and a red rug for the first present.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    part(SPHERE, 0xf4f8fd, { pos: [Math.cos(a) * 1.85, 0.05, Math.sin(a) * 1.85], scale: [0.55, 0.22, 0.45], rot: [0, -a, 0], outline: 0, parent: g });
  }
  for (const [x, z, a] of [[1.6, 1.2, 0.4], [-1.5, 1.3, 2.2], [0.2, -1.95, 1.2]]) {
    const root = part(BOX, 0x6b3f20, { pos: [x, 0.1, z], rot: [0, a, 0.25], scale: [0.7, 0.18, 0.26], outline: 0.04, parent: g });
    root.castShadow = false;
  }
  return g;
}

// Many trees drawn with one instanced mesh per part, to keep draw calls low.
export function forest(count) {
  const group = new THREE.Group();
  const parts = [];
  const add = (geo, mat, pos, scale) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    group.add(mesh);
    parts.push({ mesh, local: new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion(), new THREE.Vector3(...scale)) });
  };
  add(CYL, toon(0x6b4426), [0, 0.25, 0], [0.12, 0.5, 0.12]);
  for (let k = 0; k < 3; k++) {
    const r = 0.75 - k * 0.18;
    add(CONE, toon(0x2f6e45), [0, 0.85 + k * 0.5, 0], [r, 0.9, r]);
    add(CONE, lineMat, [0, 0.85 + k * 0.5, 0], [r * 1.05, 0.9 * 1.05, r * 1.05]);
    add(CONE, toon(0xf4f8fd), [0, 1.17 + k * 0.5, 0], [r * 0.45, 0.26, r * 0.45]);
  }
  const world = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  return {
    group,
    set(i, x, z, scale, rotY) {
      world.compose(at.set(x, 0, z), q.setFromAxisAngle(up, rotY), size.setScalar(scale));
      for (const p of parts) p.mesh.setMatrixAt(i, out.multiplyMatrices(world, p.local));
    },
    commit() {
      for (const p of parts) { p.mesh.instanceMatrix.needsUpdate = true; p.mesh.computeBoundingSphere(); }
    }
  };
}

// A little cottage with a glowing window, for the background.
const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd36b });
const ROOF = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.95, 0); s.lineTo(0.95, 0); s.lineTo(0, 0.8); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 2.3, bevelEnabled: false });
  geo.translate(0, 0, -1.15);
  geo.rotateY(Math.PI / 2);
  return geo;
})();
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
  return g;
}

export function dogBlob(r = 0.6) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x4b5a86, transparent: true, opacity: 0.25, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.scale.setScalar(r);
  return m;
}

// A flat square outline that flashes around a perfectly placed present.
export function flashSquare() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff';
  x.lineWidth = 6;
  x.strokeRect(4, 4, 56, 56);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
