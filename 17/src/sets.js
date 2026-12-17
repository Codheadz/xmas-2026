// Scenery for Paws Off the Presents!, built from simple shapes and canvas textures.
// Each builder returns { group, update(t), ...handles } so scenes can move props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { maker, toon, SPHERE } from './mascots3d.js';
import { toonTex, STAR } from './cast3d.js';

const part = maker(0x2a1a10);
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function group(parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...pos); g.rotation.set(...rot);
  if (parent) parent.add(g);
  return g;
}
const glow = (color) => new THREE.MeshBasicMaterial({ color });
function glowPart(geo, color, { pos, rot, scale, parent }) {
  const m = new THREE.Mesh(geo, glow(color));
  if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale);
  parent.add(m);
  return m;
}
// Everything receives shadows; only big things cast them (small props would
// double their draw calls in the shadow pass for no visible gain).
const shade = (m) => {
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (o.castShadow && !o.isInstancedMesh) {
      o.geometry.computeBoundingSphere();
      const sc = o.getWorldScale(new THREE.Vector3());
      if (o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < 0.3) o.castShadow = false;
    }
  });
  return m;
};

// ----------------------------------------------------------------- textures
const floorMat = () => toonTex(256, 256, (c, w, h) => {
  const r = rng(7);
  for (let i = 0; i < 8; i++) {
    const y = (i * h) / 8, off = r() * w;
    c.fillStyle = ['#a8693a', '#9a5f33', '#b27443'][i % 3]; c.fillRect(0, y, w, h / 8);
    c.fillStyle = '#00000014';
    for (let k = 0; k < 5; k++) c.fillRect(0, y + 4 + r() * (h / 8 - 8), w, 1);
    c.fillStyle = '#5a3418'; c.fillRect(0, y, w, 2); c.fillRect(off % w, y, 2, h / 8);
  }
}, { repeat: [3, 3] });

const wallpaperMat = () => toonTex(128, 128, (c, w, h) => {
  c.fillStyle = '#2e5a46'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#3a6b54'; c.fillRect(0, 0, w / 2, h);
  c.fillStyle = '#d9b45a';
  for (const [x, y] of [[32, 32], [96, 96], [32, 96], [96, 32]]) {
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
    c.beginPath(); c.arc(x, y, 2, 0, 7); c.fillStyle = '#2e5a46'; c.fill(); c.fillStyle = '#d9b45a';
  }
}, { repeat: [10, 3] });

const brickMat = (rep) => toonTex(128, 128, (c, w, h) => {
  c.fillStyle = '#d8cbb6'; c.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 32 + (row % 2) * 16, y = row * 16;
      c.fillStyle = ['#a9543d', '#b8603f', '#9c4a36', '#b25a45'][Math.floor(r() * 4)];
      c.fillRect(x + 2, y + 2, 28, 12);
    }
  }
}, { repeat: rep });

const rugMat = () => toonTex(256, 256, (c, w, h) => {
  const g = (r, col) => { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.fillStyle = col; c.fill(); };
  g(128, '#8e1c26'); g(116, '#e3c27a'); g(108, '#a8242f'); g(80, '#7c1a22'); g(74, '#e3c27a'); g(70, '#a8242f');
  c.fillStyle = '#e3c27a';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath(); c.arc(w / 2 + Math.cos(a) * 94, h / 2 + Math.sin(a) * 94, 5, 0, 7); c.fill();
  }
  c.save(); c.translate(w / 2, h / 2);
  for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-3, 10, 6, 40); }
  c.restore();
});

const paintingMat = () => toonTex(128, 96, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a3a6e'); g.addColorStop(1, '#8ea7d6');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(0, 70); c.quadraticCurveTo(60, 50, 128, 72); c.lineTo(128, 96); c.lineTo(0, 96); c.fill();
  c.fillStyle = '#1f4b33';
  for (const [x, s] of [[20, 1], [36, 0.7], [100, 0.9]]) { c.beginPath(); c.moveTo(x, 70 - 34 * s); c.lineTo(x - 10 * s, 72); c.lineTo(x + 10 * s, 72); c.fill(); }
  c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(98, 20, 8, 0, 7); c.fill();
  c.fillStyle = '#7a3b24'; c.fillRect(58, 54, 22, 16); c.fillStyle = '#e9edf7';
  c.beginPath(); c.moveTo(55, 55); c.lineTo(69, 44); c.lineTo(83, 55); c.fill();
  c.fillStyle = '#ffd27a'; c.fillRect(63, 59, 5, 5); c.fillRect(71, 59, 5, 5);
});

const nightMat = () => new THREE.MeshBasicMaterial({ map: (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0d1433'); g.addColorStop(1, '#2c3d78');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const r = rng(11);
  c.fillStyle = '#fff';
  for (let i = 0; i < 60; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.fillRect(r() * 256, r() * 140, 1.5, 1.5); }
  c.globalAlpha = 1;
  // a neighbour's house with lit windows, and snowy garden
  c.fillStyle = '#1a2246'; c.fillRect(30, 120, 120, 90); c.beginPath(); c.moveTo(20, 122); c.lineTo(90, 78); c.lineTo(160, 122); c.fill();
  c.fillStyle = '#ffd27a'; c.fillRect(50, 140, 20, 24); c.fillRect(105, 140, 20, 24); c.fillRect(80, 175, 16, 35);
  c.fillStyle = '#123a2a'; for (const x of [190, 225]) { c.beginPath(); c.moveTo(x, 110); c.lineTo(x - 22, 200); c.lineTo(x + 22, 200); c.fill(); }
  c.fillStyle = '#dfe7f6'; c.beginPath(); c.moveTo(0, 200); c.quadraticCurveTo(128, 185, 256, 205); c.lineTo(256, 256); c.lineTo(0, 256); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})() });

const dayMat = () => new THREE.MeshBasicMaterial({ map: (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#8ec1ec'); g.addColorStop(1, '#e8f3fc');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#fff8e0'; c.beginPath(); c.arc(200, 40, 18, 0, 7); c.fill();
  c.fillStyle = '#b8a58a'; c.fillRect(30, 120, 120, 90);
  c.fillStyle = '#5a3a52'; c.beginPath(); c.moveTo(20, 122); c.lineTo(90, 78); c.lineTo(160, 122); c.fill();
  c.fillStyle = '#f7faff'; c.beginPath(); c.moveTo(40, 110); c.lineTo(90, 78); c.lineTo(140, 110); c.lineTo(90, 90); c.fill();
  c.fillStyle = '#3d5a7a'; c.fillRect(50, 140, 20, 24); c.fillRect(105, 140, 20, 24); c.fillStyle = '#b01e2b'; c.fillRect(80, 175, 16, 35);
  c.fillStyle = '#24593a'; for (const x of [190, 225]) { c.beginPath(); c.moveTo(x, 110); c.lineTo(x - 22, 200); c.lineTo(x + 22, 200); c.fill(); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 200); c.quadraticCurveTo(128, 185, 256, 205); c.lineTo(256, 256); c.lineTo(0, 256); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})() });

/** The swag sack (also carried by Snatch). */
export function makeSack(parent, pos = [0, 0, 0]) {
  const g = group(parent, pos);
  part(SPHERE, 0xc9a26a, { pos: [0, 0.3, 0], scale: [0.34, 0.32, 0.3], parent: g });
  part(new THREE.ConeGeometry(0.08, 0.16, 10), 0xc9a26a, { pos: [0, 0.66, 0], parent: g });
  part(new THREE.TorusGeometry(0.07, 0.02, 6, 12), 0x6b4a2a, { pos: [0, 0.6, 0], rot: [Math.PI / 2, 0, 0], outline: 0, parent: g });
  part(new THREE.BoxGeometry(0.14, 0.14, 0.02), 0x8f6f45, { pos: [0.15, 0.28, 0.28], rot: [0, 0.4, 0.2], outline: 0.05, parent: g });
  return g;
}

// ----------------------------------------------------------------- props
export function present(parent, { w = 0.4, h = 0.3, d = 0.4, color = 0xc8202f, ribbon = 0xffd447, pos = [0, 0, 0], rotY = 0 }) {
  const g = group(parent, pos, [0, rotY, 0]);
  part(new RoundedBoxGeometry(w, h, d, 2, 0.02), color, { pos: [0, h / 2, 0], outline: 0.03, parent: g });
  part(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.06), ribbon, { pos: [0, h / 2, 0], outline: 0, parent: g });
  part(new THREE.BoxGeometry(0.06, h + 0.012, d + 0.012), ribbon, { pos: [0, h / 2, 0], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(new THREE.TorusGeometry(0.055, 0.02, 6, 14), ribbon, { pos: [0.05 * s, h + 0.04, 0], rot: [0, 0, 0.5 * s], scale: [1, 0.8, 1], outline: 0.08, parent: g });
  }
  return g;
}

export function tennisBall(parent, pos) {
  return part(SPHERE, 0xd7e83a, { pos, scale: [0.07, 0.07, 0.07], outline: 0.08, parent });
}

function stocking(parent, pos, color, cuff = 0xffffff) {
  const g = group(parent, pos);
  part(new THREE.CapsuleGeometry(0.1, 0.28, 4, 10), color, { pos: [0, -0.24, 0], parent: g });
  part(SPHERE, color, { pos: [0.08, -0.42, 0], scale: [0.16, 0.1, 0.1], parent: g });
  part(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 14), cuff, { pos: [0, -0.04, 0], parent: g });
  return g;
}

/** A Christmas tree with baubles, twinkling lights and a star. */
export function christmasTree(parent, pos, size = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(size);
  part(new THREE.CylinderGeometry(0.28, 0.22, 0.32, 14), 0xc8202f, { pos: [0, 0.16, 0], parent: g });
  part(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), 0xffd447, { pos: [0, 0.31, 0], outline: 0, parent: g });
  part(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 8), 0x6b3d1a, { pos: [0, 0.42, 0], parent: g });
  const tiers = [[0.95, 0.9, 0.85], [0.8, 0.85, 1.35], [0.62, 0.78, 1.8], [0.44, 0.7, 2.22], [0.26, 0.55, 2.6]];
  for (const [r, h, y] of tiers) part(new THREE.ConeGeometry(r, h, 12), 0x2f7a3e, { pos: [0, y, 0], outline: 0.03, parent: g });
  // tinsel spiral
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const p = i / 120, y = 0.6 + p * 2.15, r = 0.92 * (1 - p) + 0.12;
    pts.push(new THREE.Vector3(Math.cos(p * 18) * r, y, Math.sin(p * 18) * r));
  }
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.022, 5), 0xf3c94a, { outline: 0, parent: g });
  // baubles and lights scattered over the cones
  const r = rng(5);
  const spots = (n) => Array.from({ length: n }, () => {
    const tier = tiers[Math.floor(r() * 4)], a = r() * Math.PI * 2;
    const yy = tier[2] - tier[1] / 2 + r() * tier[1] * 0.75;
    const rr = tier[0] * (1 - (yy - (tier[2] - tier[1] / 2)) / tier[1]) + 0.03;
    return new THREE.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr);
  });
  const baubles = new THREE.InstancedMesh(SPHERE, toon(0xffffff), 34);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const BAUBLE = [0xc8202f, 0xffd447, 0x2f7fc4, 0xe6e6f0, 0xd05ac8];
  spots(34).forEach((p, i) => {
    m.makeScale(0.07, 0.07, 0.07).setPosition(p); baubles.setMatrixAt(i, m);
    baubles.setColorAt(i, col.setHex(BAUBLE[i % BAUBLE.length]));
  });
  g.add(baubles);
  const lights = new THREE.InstancedMesh(SPHERE, new THREE.MeshBasicMaterial(), 60);
  const LIGHT = [0xff5a5a, 0xffe066, 0x6ad1ff, 0x7dff8a, 0xff9de2];
  const lightPos = spots(60);
  lightPos.forEach((p, i) => { m.makeScale(0.032, 0.032, 0.032).setPosition(p); lights.setMatrixAt(i, m); lights.setColorAt(i, col.setHex(LIGHT[i % 5])); });
  g.add(lights);
  const star = glowPart(STAR, 0xffe066, { pos: [0, 3.0, 0], scale: [0.2, 0.2, 0.2], parent: g });
  part(STAR, 0xe0a020, { pos: [0, 3.0, -0.03], scale: [0.23, 0.23, 0.3], outline: 0, parent: g });
  const update = (t, on = true) => {
    for (let i = 0; i < 60; i++) {
      const k = on ? 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + i * 1.7)) : 0.12;
      lights.setColorAt(i, col.setHex(LIGHT[i % 5]).multiplyScalar(k));
    }
    lights.instanceColor.needsUpdate = true;
    star.scale.setScalar(0.2 + Math.sin(t * 3) * 0.012);
    star.rotation.y = Math.sin(t * 0.8) * 0.3;
  };
  return { group: g, update };
}

/** Falling snow as points inside a box. */
export function snowfall(parent, { n = 400, x = [-8, 8], y = [0, 8], z = [-8, 8], size = 0.06 } = {}) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = x[0] + Math.random() * (x[1] - x[0]);
    pos[i * 3 + 1] = y[0] + Math.random() * (y[1] - y[0]);
    pos[i * 3 + 2] = z[0] + Math.random() * (z[1] - z[0]);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size, transparent: true, opacity: 0.9, depthWrite: false }));
  parent.add(pts);
  return (dt, t) => {
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= dt * (0.5 + (i % 7) * 0.08);
      pos[i * 3] += Math.sin(t + i) * dt * 0.15;
      if (pos[i * 3 + 1] < y[0]) pos[i * 3 + 1] = y[1];
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ----------------------------------------------------------------- living room
/**
 * The front room on Christmas Eve: back wall at z = -3, side walls at x = ±4,
 * open towards +z. Fireplace in the middle, tree in the left corner,
 * window on the right, hall door on the left wall.
 */
export function createLivingRoom() {
  const g = new THREE.Group();
  const W = 8, D = 6, H = 3.3;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 2), floorMat());
  floor.rotation.x = -Math.PI / 2; floor.position.z = 1; floor.receiveShadow = true; g.add(floor);
  const paper = wallpaperMat();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paper); back.position.set(0, H / 2, -D / 2); back.receiveShadow = true; g.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D + 2, H), paper);
    side.position.set((W / 2) * s, H / 2, 1); side.rotation.y = -s * Math.PI / 2; side.receiveShadow = true; g.add(side);
  }
  // ceiling with wooden beams and paper chains
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 2), toon(0xf3ead6));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1); g.add(ceil);
  for (let z = -2.2; z <= 3.5; z += 1.4) part(new THREE.BoxGeometry(W, 0.16, 0.22), 0x6b4424, { pos: [0, H - 0.08, z], outline: 0.02, parent: g });
  const CHAIN = [0xc8202f, 0x2f7a3e, 0xffd447, 0x2f7fc4];
  for (const [x0, x1] of [[-3.9, 0], [0, 3.9]]) {
    for (let i = 0; i <= 16; i++) {
      const p = i / 16, x = x0 + (x1 - x0) * p, y = H - 0.25 - Math.sin(p * Math.PI) * 0.45;
      part(new THREE.TorusGeometry(0.07, 0.018, 4, 10), CHAIN[i % 4], { pos: [x, y, -2.75], rot: [0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2], outline: 0, parent: g });
    }
  }
  // panelling, dado rail, skirting and cornice
  const cream = 0xf1e6cf;
  part(new THREE.BoxGeometry(W, 0.95, 0.04), cream, { pos: [0, 0.475, -D / 2 + 0.02], outline: 0, parent: g });
  part(new THREE.BoxGeometry(W, 0.06, 0.08), 0xd9c9a8, { pos: [0, 0.97, -D / 2 + 0.04], outline: 0, parent: g });
  part(new THREE.BoxGeometry(W, 0.14, 0.06), 0xffffff, { pos: [0, 0.07, -D / 2 + 0.05], outline: 0, parent: g });
  part(new THREE.BoxGeometry(W, 0.12, 0.12), 0xffffff, { pos: [0, H - 0.06, -D / 2 + 0.06], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.04, 0.95, D + 2), cream, { pos: [(W / 2 - 0.02) * s, 0.475, 1], outline: 0, parent: g });
    part(new THREE.BoxGeometry(0.08, 0.06, D + 2), 0xd9c9a8, { pos: [(W / 2 - 0.04) * s, 0.97, 1], outline: 0, parent: g });
  }
  for (let x = -3.5; x <= 3.5; x += 1) {
    if (Math.abs(x) < 1.3) continue;
    part(new THREE.BoxGeometry(0.7, 0.55, 0.02), 0xe6d8bb, { pos: [x, 0.5, -D / 2 + 0.05], outline: 0, parent: g });
  }

  // rug
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), rugMat());
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, -0.3); rug.scale.set(1.25, 1, 1); rug.receiveShadow = true; g.add(rug);

  // fireplace
  const fp = group(g, [0, 0, -D / 2]);
  const bricks = brickMat([2, 3]);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.3, H, 0.5), bricks); chimney.position.set(0, H / 2, 0.25); chimney.receiveShadow = true; fp.add(chimney);
  part(new THREE.BoxGeometry(1.1, 0.95, 0.1), 0x15100d, { pos: [0, 0.6, 0.47], outline: 0, parent: fp });
  part(new THREE.BoxGeometry(2.7, 0.14, 0.7), 0xf4efe6, { pos: [0, 1.32, 0.55], outline: 0.02, parent: fp });
  part(new THREE.BoxGeometry(2.5, 0.12, 0.5), 0xe2d9c9, { pos: [0, 1.2, 0.5], outline: 0, parent: fp });
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.3, 1.2, 0.5), 0xf4efe6, { pos: [0.95 * s, 0.6, 0.52], outline: 0.02, parent: fp });
  part(new THREE.BoxGeometry(2.4, 0.1, 0.8), 0x5b5f6a, { pos: [0, 0.05, 0.85], outline: 0.02, parent: fp });
  // logs and fire
  for (const [x, r] of [[-0.18, 0.3], [0.18, -0.3]]) part(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 10), 0x6b3d1a, { pos: [x, 0.2, 0.62], rot: [0, r, Math.PI / 2], parent: fp });
  const flames = [];
  for (const [x, h, c] of [[0, 0.55, 0xff7a1a], [-0.17, 0.4, 0xffa31a], [0.17, 0.42, 0xff8c1a], [0, 0.32, 0xffe066], [-0.08, 0.25, 0xfff2a8]]) {
    const f = glowPart(new THREE.ConeGeometry(0.13, h, 8), c, { pos: [x, 0.25 + h / 2, 0.62 + (c > 0xffd000 ? 0.05 : 0)], parent: fp });
    f.userData.h = h; flames.push(f);
  }
  const fire = new THREE.PointLight(0xff9a3a, 6, 6, 1.6); fire.position.set(0, 0.7, 1.0); fp.add(fire);
  // fire guard
  for (let i = 0; i < 9; i++) part(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), 0x2c2c30, { pos: [-0.56 + i * 0.14, 0.32, 1.05], outline: 0, parent: fp });
  part(new THREE.BoxGeometry(1.2, 0.03, 0.03), 0x2c2c30, { pos: [0, 0.56, 1.05], outline: 0, parent: fp });

  // mantel: garland with bulbs, candles, clock, stockings
  const garland = [];
  for (let i = 0; i <= 30; i++) { const p = i / 30; garland.push(new THREE.Vector3(-1.3 + p * 2.6, 1.3 - Math.sin(p * Math.PI * 4) ** 2 * 0.1, 0.9)); }
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garland), 60, 0.06, 6), 0x2f7a3e, { outline: 0.05, parent: fp });
  const mantelBulbs = [];
  for (let i = 0; i < 12; i++) {
    const p = garland[Math.round((i / 11) * 30)];
    mantelBulbs.push(glowPart(SPHERE, [0xff5a5a, 0xffe066, 0x6ad1ff, 0x7dff8a][i % 4], { pos: [p.x, p.y - 0.06, p.z + 0.04], scale: [0.03, 0.04, 0.03], parent: fp }));
  }
  for (const x of [-1.05, 1.05]) {
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), 0xf4efe6, { pos: [x, 1.54, 0.5], parent: fp });
    flames.push(Object.assign(glowPart(new THREE.ConeGeometry(0.025, 0.08, 6), 0xffcf4a, { pos: [x, 1.74, 0.5], parent: fp }), { userData: { h: 0.08, candle: true } }));
  }
  const clockG = group(fp, [0, 1.39, 0.45]);
  part(new RoundedBoxGeometry(0.4, 0.42, 0.16, 2, 0.05), 0x7a4a24, { pos: [0, 0.21, 0], parent: clockG });
  part(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20), 0xfaf3e0, { pos: [0, 0.24, 0.085], rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: clockG });
  const hands = [0.1, 0.07].map((l, i) => {
    const h = group(clockG, [0, 0.24, 0.1]);
    part(new THREE.BoxGeometry(0.012, l, 0.005), 0x1b1b1b, { pos: [0, l / 2, 0], outline: 0, parent: h });
    h.rotation.z = i ? -Math.PI / 6 : 0;
    return h;
  });
  // the family's stockings, plus a big one for the dog and a tiny one for the conure
  const stockings = [
    stocking(fp, [-0.85, 1.26, 0.86], 0xc8202f),
    stocking(fp, [-0.3, 1.26, 0.86], 0x2f7a3e),
    stocking(fp, [0.3, 1.26, 0.86], 0xc8202f),
    stocking(fp, [0.85, 1.26, 0.86], 0x2f7fc4, 0xffd447)
  ];
  stockings[3].scale.setScalar(0.6);
  // painting over the mantel
  part(new THREE.BoxGeometry(1.15, 0.88, 0.06), 0xc79a3a, { pos: [0, 2.3, 0.52], parent: fp });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.74), paintingMat()); pic.position.set(0, 2.3, 0.56); fp.add(pic);

  // window on the right of the back wall, with the snowy night outside
  const win = group(g, [2.55, 0, -D / 2]);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), nightMat()); view.position.set(0, 1.85, 0.01); win.add(view);
  for (const x of [-0.7, 0, 0.7]) part(new THREE.BoxGeometry(0.07, 1.56, 0.08), 0xffffff, { pos: [x, 1.85, 0.05], outline: 0, parent: win });
  for (const y of [1.1, 1.85, 2.6]) part(new THREE.BoxGeometry(1.47, 0.07, 0.08), 0xffffff, { pos: [0, y, 0.05], outline: 0, parent: win });
  part(new THREE.BoxGeometry(1.7, 0.07, 0.25), 0xffffff, { pos: [0, 1.07, 0.12], outline: 0.03, parent: win });
  part(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 8), 0xc79a3a, { pos: [0, 2.85, 0.18], rot: [0, 0, Math.PI / 2], outline: 0, parent: win });
  for (const s of [-1, 1]) {
    const cur = part(new THREE.CylinderGeometry(0.16, 0.26, 2.0, 10, 1, true), 0xa31d2a, { pos: [0.95 * s, 1.85, 0.2], outline: 0.03, parent: win });
    cur.material = cur.material.clone(); cur.material.side = THREE.DoubleSide;
    part(new THREE.TorusGeometry(0.2, 0.025, 6, 14), 0xffd447, { pos: [0.95 * s, 1.6, 0.22], rot: [Math.PI / 2, 0, 0], outline: 0, parent: win });
  }
  // a candle and a poinsettia on the sill
  part(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 12), 0xc8202f, { pos: [-0.4, 1.17, 0.12], parent: win });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part(SPHERE, 0xd3202f, { pos: [-0.4 + Math.cos(a) * 0.08, 1.29, 0.12 + Math.sin(a) * 0.08], rot: [0, -a, 0], scale: [0.09, 0.02, 0.04], outline: 0.05, parent: win });
  }
  part(SPHERE, 0xffd447, { pos: [-0.4, 1.3, 0.12], scale: [0.03, 0.03, 0.03], outline: 0, parent: win });
  const snowOut = snowfall(win, { n: 70, x: [-0.68, 0.68], y: [1.12, 2.6], z: [-0.02, -0.01], size: 0.035 });

  // the Christmas tree and presents
  const tree = christmasTree(g, [-2.7, 0, -1.9], 0.95);
  const presents = group(g, [-2.7, 0, -1.9]);
  const P = [[0.75, 0.25, 0.45, 0.32, 0.4, 0xc8202f, 0xffd447], [0.25, 0.85, 0.4, 0.25, 0.35, 0x2f7fc4, 0xffffff],
    [-0.4, 0.8, 0.5, 0.42, 0.4, 0xffd447, 0xc8202f], [0.95, -0.35, 0.35, 0.5, 0.35, 0x2f7a3e, 0xc8202f],
    [-0.85, 0.2, 0.3, 0.2, 0.3, 0xd05ac8, 0xffffff], [0.55, 0.65, 0.22, 0.18, 0.22, 0xffffff, 0xc8202f],
    [1.1, 0.4, 0.28, 0.3, 0.28, 0xe6772a, 0x2f7a3e]];
  const presentList = P.map(([x, z, w, h, d, c, r], i) => present(presents, { w, h, d, color: c, ribbon: r, pos: [x, 0, z], rotY: i * 0.7 }));

  // sofa along the right wall, facing the fire
  const sofa = group(g, [3.25, 0, 0.3], [0, -Math.PI / 2, 0]);
  const SOFA = 0x3e6f8f;
  part(new RoundedBoxGeometry(2.4, 0.45, 0.95, 3, 0.1), SOFA, { pos: [0, 0.32, 0], parent: sofa });
  part(new RoundedBoxGeometry(2.4, 0.75, 0.25, 3, 0.1), SOFA, { pos: [0, 0.75, -0.38], parent: sofa });
  for (const s of [-1, 1]) part(new RoundedBoxGeometry(0.25, 0.65, 0.95, 3, 0.1), SOFA, { pos: [1.2 * s, 0.5, 0], parent: sofa });
  for (const s of [-1, 1]) part(new RoundedBoxGeometry(1.05, 0.14, 0.75, 2, 0.06), 0x4d82a3, { pos: [0.53 * s, 0.6, 0.06], parent: sofa });
  part(new RoundedBoxGeometry(0.42, 0.42, 0.14, 2, 0.06), 0xc8202f, { pos: [-0.75, 0.85, -0.18], rot: [-0.2, 0, 0.2], parent: sofa });
  part(new RoundedBoxGeometry(0.42, 0.42, 0.14, 2, 0.06), 0xf1e6cf, { pos: [0.75, 0.85, -0.18], rot: [-0.2, 0, -0.2], parent: sofa });
  // a knitted throw over the arm
  part(new RoundedBoxGeometry(0.4, 0.05, 1.0, 2, 0.02), 0xc8202f, { pos: [1.2, 0.84, 0], parent: sofa });

  // side table and lamp by the sofa
  const lampG = group(g, [3.4, 0, -1.5]);
  part(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), 0x7a4a24, { pos: [0, 0.6, 0], parent: lampG });
  part(new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), 0x7a4a24, { pos: [0, 0.3, 0], parent: lampG });
  part(new THREE.CylinderGeometry(0.1, 0.13, 0.35, 12), 0x2f7a3e, { pos: [0, 0.8, 0], parent: lampG });
  part(new THREE.CylinderGeometry(0.16, 0.28, 0.3, 16, 1, true), 0xf6e4b0, { pos: [0, 1.15, 0], outline: 0.03, parent: lampG });
  const lamp = new THREE.PointLight(0xffd59a, 2.5, 5, 1.5); lamp.position.set(0, 1.1, 0); lampG.add(lamp);

  // armchair on the left, angled to the fire
  const chair = group(g, [2.1, 0, 2.3], [0, -0.75, 0]);
  const CHAIR = 0x8a3b2e;
  part(new RoundedBoxGeometry(1.0, 0.45, 0.9, 3, 0.1), CHAIR, { pos: [0, 0.32, 0], parent: chair });
  part(new RoundedBoxGeometry(1.0, 0.85, 0.22, 3, 0.1), CHAIR, { pos: [0, 0.8, -0.35], parent: chair });
  for (const s of [-1, 1]) part(new RoundedBoxGeometry(0.2, 0.6, 0.9, 3, 0.08), CHAIR, { pos: [0.5 * s, 0.5, 0], parent: chair });
  part(new RoundedBoxGeometry(0.72, 0.12, 0.66, 2, 0.05), 0xa34a3a, { pos: [0, 0.6, 0.06], parent: chair });

  // hall door on the left wall
  const door = group(g, [-W / 2, 0, 0.2], [0, Math.PI / 2, 0]);
  // the doorway: a dark hall behind, a frame, and the door on a hinge
  const hallBack = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.15), toon(0x2a1d16)); hallBack.position.set(0, 1.08, 0.01); door.add(hallBack);
  part(new THREE.BoxGeometry(1.25, 0.1, 0.1), 0xffffff, { pos: [0, 2.2, 0.05], outline: 0, parent: door });
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.1, 2.2, 0.1), 0xffffff, { pos: [0.57 * s, 1.1, 0.05], outline: 0, parent: door });
  const hallLight = new THREE.PointLight(0xffc070, 0, 3, 1.5); hallLight.position.set(0, 1.8, -0.4); door.add(hallLight);
  const doorHinge = group(door, [-0.5, 0, 0.06]);
  part(new THREE.BoxGeometry(1.0, 2.15, 0.06), 0xf4efe6, { pos: [0.5, 1.08, 0], outline: 0.01, parent: doorHinge });
  for (const y of [0.6, 1.6]) part(new THREE.BoxGeometry(0.75, 0.7, 0.03), 0xe5ddcd, { pos: [0.5, y, 0.04], outline: 0, parent: doorHinge });
  part(SPHERE, 0xd8b04a, { pos: [0.88, 1.05, 0.07], scale: [0.045, 0.045, 0.045], outline: 0.1, parent: doorHinge });

  // the pets' own things: dog bed by the fire, conure's perch by the window, toys
  const bed = group(g, [1.55, 0, -1.6]);
  part(new THREE.TorusGeometry(0.5, 0.15, 10, 24), 0xc8202f, { pos: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0], parent: bed });
  part(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 20), 0xf1e6cf, { pos: [0, 0.08, 0], parent: bed });
  const perch = group(g, [2.55, 0, -2.1]);
  part(new THREE.CylinderGeometry(0.25, 0.3, 0.05, 14), 0x7a4a24, { pos: [0, 0.03, 0], parent: perch });
  part(new THREE.CylinderGeometry(0.03, 0.03, 1.45, 8), 0x9a6a3a, { pos: [0, 0.75, 0], parent: perch });
  part(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), 0x9a6a3a, { pos: [0, 1.45, 0], rot: [0, 0, Math.PI / 2], parent: perch });
  part(new THREE.CylinderGeometry(0.09, 0.07, 0.08, 12), 0xd7dde6, { pos: [0.24, 1.42, 0], parent: perch });
  const bell = part(SPHERE, 0xffd447, { pos: [-0.25, 1.32, 0], scale: [0.06, 0.07, 0.06], parent: perch });
  const basket = group(g, [-3.62, 0, -1.25]);
  part(new THREE.CylinderGeometry(0.3, 0.24, 0.32, 14, 1, true), 0xb98a4a, { pos: [0, 0.16, 0], parent: basket }).material.side = THREE.DoubleSide;
  part(new THREE.TorusGeometry(0.3, 0.03, 6, 18), 0x8a5f2a, { pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0], outline: 0, parent: basket });
  const balls = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, r = i < 5 ? 0.12 : 0.05;
    balls.push(tennisBall(basket, [Math.cos(a) * r, 0.3 + (i >= 5 ? 0.09 : 0) + (i >= 8 ? 0.08 : 0), Math.sin(a) * r]));
  }
  const toys = group(g);
  tennisBall(toys, [0.9, 0.07, 0.7]); tennisBall(toys, [-1.0, 0.07, 1.6]);
  part(new THREE.TorusGeometry(0.1, 0.035, 8, 16), 0xe6772a, { pos: [1.3, 0.035, 0.5], rot: [Math.PI / 2, 0, 0.3], parent: toys });
  const bowl = group(g, [0.75, 0, -2.05]);
  part(new THREE.CylinderGeometry(0.2, 0.25, 0.12, 16), 0xc8202f, { pos: [0, 0.06, 0], parent: bowl });
  glowPart(new THREE.CircleGeometry(0.17, 16), 0x8cc8f0, { pos: [0, 0.115, 0], rot: [-Math.PI / 2, 0, 0], parent: bowl });

  // paper chains across the ceiling corner and a wreath on the side wall
  const wreath = group(g, [W / 2 - 0.05, 2.2, -1.1], [0, -Math.PI / 2, 0]);
  part(new THREE.TorusGeometry(0.32, 0.1, 10, 24), 0x2f7a3e, { parent: wreath });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(SPHERE, 0xc8202f, { pos: [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.08], scale: [0.04, 0.04, 0.04], outline: 0.1, parent: wreath }); }
  part(SPHERE, 0xc8202f, { pos: [0, -0.34, 0.1], scale: [0.12, 0.07, 0.05], parent: wreath });

  // lights for evening, midnight and Christmas morning
  const hemi = new THREE.HemisphereLight(0xffe8c8, 0x4a3020, 1.2); g.add(hemi);
  const key = new THREE.DirectionalLight(0xffe2b8, 1.2);
  key.position.set(1, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  g.add(key);
  const night = nightMat(), day = dayMat();
  let fireBase = 6, treeOn = true;
  const setTime = (mode) => {
    const M = {
      evening: { hemi: [0xffe8c8, 0x4a3020, 1.2], key: [0xffe2b8, 1.2], lamp: 2.5, fire: 6, view: night },
      midnight: { hemi: [0x7a88d0, 0x2a2030, 0.85], key: [0x9eb0ff, 0.6], lamp: 0, fire: 2.2, view: night },
      morning: { hemi: [0xfff4e8, 0x8a7060, 1.6], key: [0xffffff, 1.7], lamp: 0, fire: 4, view: day },
    }[mode];
    hemi.color.setHex(M.hemi[0]); hemi.groundColor.setHex(M.hemi[1]); hemi.intensity = M.hemi[2];
    key.color.setHex(M.key[0]); key.intensity = M.key[1];
    lamp.intensity = M.lamp; fireBase = M.fire; view.material = M.view;
  };

  shade(g);
  const update = (t, dt) => {
    for (const f of flames) {
      const k = 1 + Math.sin(t * 13 + f.position.x * 20) * 0.12 + Math.sin(t * 23 + f.position.x * 7) * 0.08;
      f.scale.set(1 / k, k, 1 / k);
    }
    fire.intensity = fireBase + Math.sin(t * 11) * 0.8 + Math.sin(t * 17) * 0.5;
    mantelBulbs.forEach((b, i) => { b.visible = Math.sin(t * 2 + i * 1.3) > -0.6; });
    tree.update(t);
    snowOut(dt, t);
  };
  return { group: g, update, setTime, tree, presents, presentList, clockHands: hands, bell, door: doorHinge, hallLight, sofa, chair, bed, perch, stockings, fire, lamp, basket, balls, bowl, toys };
}

// ----------------------------------------------------------------- house outside
/**
 * The family's house from the street: two storeys with a snowy roof, a front
 * door that opens onto the hall, a real front-room window you can see into
 * (Remi can stand at it), fairy lights, a picket fence with a gate and a
 * driveway, trees and the neighbours' houses behind. Front faces +z; the
 * house is centred at z = -1, so the front wall is at z = 1.
 */
export function createHouse() {
  const g = new THREE.Group();
  const snow = toon(0xf2f6fc);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), snow); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  // road and pavement
  part(new THREE.BoxGeometry(70, 0.02, 3), 0x3d4250, { pos: [0, 0.01, 6.2], outline: 0, parent: g });
  for (let x = -33; x < 34; x += 2.4) part(new THREE.BoxGeometry(1.1, 0.025, 0.12), 0xe8e8e8, { pos: [x, 0.015, 6.2], outline: 0, parent: g });
  part(new THREE.BoxGeometry(70, 0.08, 1.2), 0xb8bfcb, { pos: [0, 0.04, 4.2], outline: 0, parent: g });
  part(new THREE.BoxGeometry(70, 0.1, 0.2), 0xd9dee6, { pos: [0, 0.05, 4.7], outline: 0, parent: g });
  // driveway on the left, path to the door
  part(new THREE.BoxGeometry(2.3, 0.03, 4.0), 0xaeb5c2, { pos: [-3.9, 0.02, 2.6], outline: 0, parent: g });
  part(new THREE.BoxGeometry(1.2, 0.03, 2.6), 0xb8bfcb, { pos: [0, 0.02, 2.3], outline: 0, parent: g });

  const house = group(g, [0, 0, -1]);
  const plaster = (rep) => toonTex(64, 64, (c, w, h) => {
    c.fillStyle = '#efe2c6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e4d4b2'; for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 1);
  }, { repeat: rep });
  // the main block stops short of the front; a front wall with holes closes it
  const body = new THREE.Mesh(new THREE.BoxGeometry(6, 4.4, 3.1), plaster([3, 3])); body.position.set(0, 2.2, -0.45); body.castShadow = body.receiveShadow = true; house.add(body);
  const front = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 4.4), new THREE.Vector2(-3, 4.4)]);
  const hole = (x0, y0, x1, y1) => new THREE.Path([new THREE.Vector2(x0, y0), new THREE.Vector2(x0, y1), new THREE.Vector2(x1, y1), new THREE.Vector2(x1, y0)]);
  front.holes.push(hole(-2.45, 0.925, -1.15, 2.175), hole(-0.5, 0.15, 0.5, 2.15));
  const frontWall = new THREE.Mesh(new THREE.ExtrudeGeometry(front, { depth: 0.1, bevelEnabled: false }), plaster([0.5, 0.5]));
  frontWall.position.z = 1.9; frontWall.castShadow = frontWall.receiveShadow = true; house.add(frontWall);
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.4, 0.85), plaster([0.3, 3])); strip.position.set(2.95 * s, 2.2, 1.5); house.add(strip);
  }
  // the front room you see through the window: wallpaper, floor, a little tree
  const paper = toon(0x2e5a46);
  const fr = group(house, [-1.8, 0, 1.5]);
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.5), paper); bw.position.set(0, 1.25, -0.38); fr.add(bw);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.5), paper); sw.position.set(0.85 * s, 1.25, 0); sw.rotation.y = -s * Math.PI / 2; fr.add(sw); }
  part(new THREE.BoxGeometry(1.8, 0.02, 0.8), 0xa8693a, { pos: [0, 0.01, 0], outline: 0, parent: fr });
  part(new THREE.BoxGeometry(1.8, 0.02, 0.8), 0xf3ead6, { pos: [0, 2.45, 0], outline: 0, parent: fr });
  const miniTree = christmasTree(fr, [-0.45, 0, -0.1], 0.5);
  part(new THREE.BoxGeometry(1.8, 0.4, 0.04), 0x1f3f30, { pos: [0, 2.2, -0.36], outline: 0, parent: fr });
  const roomLight = new THREE.PointLight(0xffc880, 5, 3, 1.4); roomLight.position.set(0.2, 1.8, 0.1); fr.add(roomLight);
  // the dark hall behind the front door
  const hall = group(house, [0, 0, 1.5]);
  const hb = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), toon(0x4a3426)); hb.position.set(0, 1.15, -0.38); hall.add(hb);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.3), toon(0x5a4030)); sw.position.set(0.55 * s, 1.15, 0); sw.rotation.y = -s * Math.PI / 2; hall.add(sw); }
  part(new THREE.BoxGeometry(1.1, 0.02, 0.8), 0x7a4a2a, { pos: [0, 0.16, 0], outline: 0, parent: hall });
  const hallLight = new THREE.PointLight(0xffb060, 0, 2.5, 1.5); hallLight.position.set(0, 1.9, 0); hall.add(hallLight);

  // roof: a triangular prism whose ridge runs left to right, snow on top
  const tri = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const roofGeo = new THREE.ExtrudeGeometry(tri([[-2.45, 0], [0, 2.0], [2.45, 0]]), { depth: 6.6, bevelEnabled: false }).translate(0, 0, -3.3);
  part(roofGeo, 0x8a3a32, { pos: [0, 4.4, 0], rot: [0, Math.PI / 2, 0], outline: 0.01, parent: house });
  const snowGeo = new THREE.ExtrudeGeometry(tri([[-2.6, 0.12], [0, 2.22], [2.6, 0.12], [2.35, 0.12], [0, 1.95], [-2.35, 0.12]]), { depth: 6.75, bevelEnabled: false }).translate(0, 0, -3.375);
  part(snowGeo, 0xf7faff, { pos: [0, 4.4, 0], rot: [0, Math.PI / 2, 0], outline: 0.01, parent: house });
  // chimney with smoke
  const chim = group(house, [1.6, 5.3, -0.6]);
  part(new THREE.BoxGeometry(0.6, 1.8, 0.6), 0xa9543d, { pos: [0, 0.9, 0], parent: chim });
  part(new THREE.BoxGeometry(0.75, 0.16, 0.75), 0xf7faff, { pos: [0, 1.85, 0], parent: chim });
  const smoke = [0, 1, 2, 3].map((i) => part(SPHERE, 0xd5dbe7, { pos: [0, 2.2 + i * 0.5, 0], scale: [0.25, 0.25, 0.25], outline: 0, parent: chim }));

  // windows: warm and lit (the front-room one is real glass)
  const windows = [];
  const windowAt = (x, y, w = 1.0, h = 1.1, glass = false) => {
    const wg = group(house, [x, y, 2.01]);
    if (glass) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.1, depthWrite: false }));
      wg.add(gl);
    } else windows.push(glowPart(new THREE.PlaneGeometry(w, h), 0xffcf7a, { parent: wg }));
    part(new THREE.BoxGeometry(w + 0.16, 0.08, 0.08), 0xffffff, { pos: [0, h / 2 + 0.04, 0.04], outline: 0, parent: wg });
    part(new THREE.BoxGeometry(w + 0.3, 0.1, 0.22), 0xffffff, { pos: [0, -h / 2 - 0.05, 0.1], outline: 0.03, parent: wg });
    part(new THREE.BoxGeometry(w + 0.2, 0.08, 0.2), 0xf7faff, { pos: [0, -h / 2 + 0.02, 0.12], outline: 0, parent: wg });
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.08, h + 0.16, 0.08), 0xffffff, { pos: [(w / 2 + 0.04) * s, 0, 0.04], outline: 0, parent: wg });
    if (!glass) {
      part(new THREE.BoxGeometry(0.05, h, 0.05), 0xffffff, { pos: [0, 0, 0.03], outline: 0, parent: wg });
      part(new THREE.BoxGeometry(w, 0.05, 0.05), 0xffffff, { pos: [0, 0, 0.03], outline: 0, parent: wg });
    } else {
      part(new THREE.BoxGeometry(w, 0.04, 0.04), 0xffffff, { pos: [0, h * 0.28, 0.03], outline: 0, parent: wg });
    }
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.35, h + 0.1, 0.05), 0x2f6b4a, { pos: [(w / 2 + 0.3) * s, 0, 0.02], outline: 0.03, parent: wg });
    return wg;
  };
  const bigWin = windowAt(-1.8, 1.55, 1.3, 1.25, true);
  windowAt(1.8, 1.55, 1.3, 1.25);
  windowAt(-1.8, 3.4); windowAt(0, 3.4, 0.7, 0.9); windowAt(1.8, 3.4);

  // front door on a hinge, porch roof, wreath, lamp, steps
  const door = group(house, [0, 0, 2.01]);
  const hinge = group(door, [-0.5, 0, 0]);
  part(new THREE.BoxGeometry(1.0, 2.0, 0.08), 0xb01e2b, { pos: [0.5, 1.15, -0.04], outline: 0.02, parent: hinge });
  for (const y of [0.65, 1.55]) part(new THREE.BoxGeometry(0.7, 0.6, 0.04), 0x9a1925, { pos: [0.5, y, 0.01], outline: 0, parent: hinge });
  part(SPHERE, 0xe7c04a, { pos: [0.86, 1.1, 0.04], scale: [0.05, 0.05, 0.05], outline: 0.1, parent: hinge });
  part(new THREE.TorusGeometry(0.26, 0.08, 10, 22), 0x2f7a3e, { pos: [0.5, 1.65, 0.06], parent: hinge });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; part(SPHERE, 0xc8202f, { pos: [0.5 + Math.cos(a) * 0.26, 1.65 + Math.sin(a) * 0.26, 0.13], scale: [0.035, 0.035, 0.035], outline: 0.1, parent: hinge }); }
  part(SPHERE, 0xc8202f, { pos: [0.5, 1.38, 0.12], scale: [0.1, 0.06, 0.04], parent: hinge });
  part(new THREE.BoxGeometry(1.2, 0.12, 0.12), 0xffffff, { pos: [0, 2.2, 0.06], outline: 0, parent: door });
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.1, 2.1, 0.12), 0xffffff, { pos: [0.55 * s, 1.1, 0.06], outline: 0, parent: door });
  part(new THREE.BoxGeometry(1.8, 0.1, 1.0), 0x6b6f78, { pos: [0, 2.45, 0.5], rot: [0.15, 0, 0], parent: door });
  part(new THREE.BoxGeometry(1.85, 0.08, 1.05), 0xf7faff, { pos: [0, 2.53, 0.5], rot: [0.15, 0, 0], outline: 0, parent: door });
  for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), 0xffffff, { pos: [0.8 * s, 1.2, 0.9], parent: door });
  part(new THREE.BoxGeometry(1.6, 0.15, 0.6), 0xb8bfcb, { pos: [0, 0.075, 0.3], parent: door });
  part(new THREE.BoxGeometry(1.4, 0.08, 0.4), 0xb8bfcb, { pos: [0, 0.04, 0.8], parent: door });
  const porchLamp = glowPart(SPHERE, 0xffe9a8, { pos: [0.75, 1.9, 0.15], scale: [0.09, 0.12, 0.09], parent: door });
  const porch = new THREE.PointLight(0xffc870, 4, 5, 1.6); porch.position.set(0, 1.9, 0.6); door.add(porch);

  // fairy lights along the gutter
  const N = 36;
  const bulbs = new THREE.InstancedMesh(SPHERE, new THREE.MeshBasicMaterial(), N);
  const m = new THREE.Matrix4(), col = new THREE.Color(), LIGHT = [0xff5a5a, 0xffe066, 0x6ad1ff, 0x7dff8a];
  for (let i = 0; i < N; i++) {
    const x = -3.2 + (i / (N - 1)) * 6.4, sag = Math.sin(((x + 3.2) / 0.8) * Math.PI) ** 2 * 0.08;
    m.makeScale(0.05, 0.07, 0.05).setPosition(x, 4.33 - sag, 2.15); bulbs.setMatrixAt(i, m); bulbs.setColorAt(i, col.setHex(LIGHT[i % 4]));
  }
  house.add(bulbs);
  part(new THREE.BoxGeometry(6.6, 0.1, 0.14), 0xffffff, { pos: [0, 4.42, 2.08], outline: 0, parent: house });

  // picket fence with gaps for the gate and the driveway
  const fence = group(g, [0, 0, 3.6]);
  const pickets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.8, 0.05), toon(0xffffff), 120);
  let k = 0;
  const runs = [[-14, -5.1], [-2.7, -0.8], [0.8, 14]];
  for (const [x0, x1] of runs) {
    for (let x = x0; x <= x1 + 0.01; x += 0.3) { m.makeTranslation(x, 0.4, 0); pickets.setMatrixAt(k++, m); }
    const len = x1 - x0, mid = (x0 + x1) / 2;
    part(new THREE.BoxGeometry(len, 0.08, 0.04), 0xffffff, { pos: [mid, 0.6, -0.04], outline: 0, parent: fence });
    part(new THREE.BoxGeometry(len, 0.08, 0.04), 0xffffff, { pos: [mid, 0.25, -0.04], outline: 0, parent: fence });
    part(new THREE.BoxGeometry(len + 0.1, 0.06, 0.1), 0xf7faff, { pos: [mid, 0.82, 0], outline: 0, parent: fence });
  }
  pickets.count = k; pickets.castShadow = true; fence.add(pickets);
  // the open gate
  const gate = group(fence, [0.8, 0, 0], [0, -1.2, 0]);
  for (let x = -0.15; x > -1.5; x -= 0.3) part(new THREE.BoxGeometry(0.1, 0.75, 0.05), 0xffffff, { pos: [x, 0.4, 0], outline: 0, parent: gate });
  part(new THREE.BoxGeometry(1.5, 0.08, 0.04), 0xffffff, { pos: [-0.75, 0.55, -0.04], outline: 0, parent: gate });

  const snowman = group(g, [2.6, 0, 2.2]);
  part(SPHERE, 0xf7faff, { pos: [0, 0.42, 0], scale: [0.45, 0.42, 0.45], parent: snowman });
  part(SPHERE, 0xf7faff, { pos: [0, 1.0, 0], scale: [0.32, 0.3, 0.32], parent: snowman });
  part(SPHERE, 0xf7faff, { pos: [0, 1.45, 0], scale: [0.22, 0.22, 0.22], parent: snowman });
  part(new THREE.ConeGeometry(0.04, 0.2, 8), 0xe6772a, { pos: [0, 1.45, 0.28], rot: [Math.PI / 2, 0, 0], parent: snowman });
  for (const s of [-1, 1]) part(SPHERE, 0x1b1b1b, { pos: [0.08 * s, 1.52, 0.19], scale: [0.025, 0.025, 0.025], outline: 0, parent: snowman });
  part(new THREE.TorusGeometry(0.22, 0.05, 8, 18), 0xc8202f, { pos: [0, 1.25, 0], rot: [Math.PI / 2, 0, 0], parent: snowman });
  part(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), 0x2b2b2b, { pos: [0, 1.74, 0], parent: snowman });
  part(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 14), 0x2b2b2b, { pos: [0, 1.62, 0], parent: snowman });
  for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), 0x6b3d1a, { pos: [0.42 * s, 1.1, 0], rot: [0, 0, 1.0 * s], outline: 0, parent: snowman });
  // snow drifts and bushes along the house
  for (const [x, z, sx] of [[-3.0, 1.25, 0.7], [2.0, 1.3, 0.9], [-0.9, 1.25, 0.35], [0.9, 1.25, 0.35]]) {
    part(SPHERE, 0x2f6b40, { pos: [x, 0.25, z], scale: [sx, 0.32, 0.3], parent: g });
    part(SPHERE, 0xf7faff, { pos: [x, 0.42, z], scale: [sx * 0.85, 0.16, 0.26], outline: 0, parent: g });
  }

  const firs = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), toon(0x24593a), 60);
  const fsnow = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), toon(0xf7faff), 60);
  let fi = 0;
  const fir = (x, z, s) => {
    for (let t = 0; t < 3; t++) {
      const r = (0.9 - t * 0.25) * s, h = (1.2 - t * 0.2) * s, y = (0.8 + t * 0.6) * s;
      m.makeScale(r, h, r).setPosition(x, y, z); firs.setMatrixAt(fi, m);
      m.makeScale(r * 0.55, h * 0.35, r * 0.55).setPosition(x, y + h * 0.33, z); fsnow.setMatrixAt(fi++, m);
    }
  };
  for (const [x, z, s] of [[-6.4, 1.6, 1.2], [-6.2, -1.2, 1.5], [4.6, 0.2, 1.3], [5.8, -2.2, 1.6], [-8, -4, 1.8], [8, -4.5, 1.7], [-11, 1, 1.4], [10, 1.5, 1.3], [-3, -5, 1.6], [3, -5.5, 1.7]]) fir(x, z, s);
  firs.count = fsnow.count = fi; firs.castShadow = true;
  g.add(firs, fsnow);

  const post = group(g, [-2.2, 0, 4.95]);
  part(new THREE.CylinderGeometry(0.06, 0.09, 3, 8), 0x2a2d36, { pos: [0, 1.5, 0], parent: post });
  part(new THREE.CylinderGeometry(0.22, 0.14, 0.35, 6), 0x2a2d36, { pos: [0, 3.1, 0], parent: post });
  const postLamp = glowPart(new THREE.CylinderGeometry(0.18, 0.12, 0.28, 6), 0xffe2a0, { pos: [0, 3.08, 0], parent: post });
  const street = new THREE.PointLight(0xffd28a, 8, 9, 1.4); street.position.set(0, 2.9, 0); post.add(street);
  part(SPHERE, 0xc8202f, { pos: [0, 2.6, 0.1], scale: [0.14, 0.08, 0.05], parent: post });

  // neighbours' houses, with windows that can light up
  const neighbourWindows = [];
  const neigh = (x, z, w, h, roofCol, wallCol, rotY = 0) => {
    const n = group(g, [x, 0, z], [0, rotY, 0]);
    part(new THREE.BoxGeometry(w, h, 3), wallCol, { pos: [0, h / 2, 0], outline: 0.01, parent: n });
    part(new THREE.ConeGeometry(w * 0.78, 1.6, 4), roofCol, { pos: [0, h + 0.8, 0], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.6], outline: 0.01, parent: n });
    part(new THREE.ConeGeometry(w * 0.8, 0.5, 4), 0xf7faff, { pos: [0, h + 1.38, 0], rot: [0, Math.PI / 4, 0], scale: [0.35, 1, 0.21], outline: 0, parent: n });
    for (const [wx, wy] of [[-w / 4, h * 0.3], [w / 4, h * 0.3], [-w / 4, h * 0.72], [w / 4, h * 0.72]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.7), new THREE.MeshBasicMaterial({ color: 0x2a3150 }));
      win.position.set(wx, wy, 1.51); n.add(win); neighbourWindows.push(win);
    }
  };
  neigh(-10, -3.5, 4.5, 3.6, 0x5a3a52, 0xb8a58a);
  neigh(10.2, -4, 5, 3.8, 0x3a4a5a, 0xa89a88);
  neigh(-16.5, -5.5, 5, 3.4, 0x4a3a3a, 0x9a8f80);
  neigh(17, -6, 5, 3.6, 0x5a3a3a, 0xa0907a);
  neigh(-6, 11.5, 5, 3.6, 0x3a4a5a, 0xb0a08a, Math.PI);
  neigh(6, 11.5, 5, 3.4, 0x5a3a52, 0xa89a88, Math.PI);

  shade(g);
  const setNeighbours = (n) => neighbourWindows.forEach((w, i) => w.material.color.setHex(i < n ? 0xffcf7a : 0x2a3150));
  const update = (t) => {
    for (let i = 0; i < N; i++) bulbs.setColorAt(i, col.setHex(LIGHT[i % 4]).multiplyScalar(0.6 + 0.4 * Math.max(0, Math.sin(t * 2.5 + i * 2.1))));
    bulbs.instanceColor.needsUpdate = true;
    smoke.forEach((s, i) => {
      const p = ((t * 0.25 + i / 4) % 1);
      s.position.set(Math.sin(p * 4) * 0.15 + p * 0.5, 2.0 + p * 1.8, 0);
      s.scale.setScalar(0.1 + p * 0.25);
    });
    miniTree.update(t);
  };
  return { group: g, update, house, door: hinge, hallLight, windows, porch, porchLamp, postLamp, street, roomLight, setNeighbours, frontRoom: fr };
}

/** The family's van: faces +z. Suitcases are a separate group for the roof rack. */
export function createVan() {
  const g = new THREE.Group();
  const body = group(g, [0, 0, 0]);
  const BLUE = 0x2f6fb3;
  part(new RoundedBoxGeometry(1.7, 1.15, 3.6, 3, 0.18), BLUE, { pos: [0, 0.95, 0], parent: body });
  part(new RoundedBoxGeometry(1.6, 0.7, 2.6, 3, 0.18), BLUE, { pos: [0, 1.75, -0.4], parent: body });
  const GLASS = 0x1e2c48;
  part(new THREE.BoxGeometry(1.62, 0.45, 2.3), GLASS, { pos: [0, 1.78, -0.45], outline: 0, parent: body });
  part(new THREE.BoxGeometry(1.4, 0.5, 0.1), GLASS, { pos: [0, 1.7, 0.88], rot: [-0.45, 0, 0], outline: 0, parent: body });
  part(new THREE.BoxGeometry(1.74, 0.12, 3.62), 0xf4efe6, { pos: [0, 0.8, 0], outline: 0, parent: body });
  for (const s of [-1, 1]) for (const z of [-1.15, 1.15]) {
    const w = part(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16), 0x22222a, { pos: [0.78 * s, 0.36, z], rot: [0, 0, Math.PI / 2], parent: g });
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10), 0xc5cfe0, { parent: w, outline: 0 });
  }
  for (const s of [-1, 1]) {
    glowPart(SPHERE, 0xfff2b0, { pos: [0.6 * s, 1.0, 1.8], scale: [0.13, 0.1, 0.03], parent: body });
    glowPart(new THREE.BoxGeometry(0.22, 0.3, 0.03), 0xff3030, { pos: [0.65 * s, 1.1, -1.81], parent: body });
  }
  part(new THREE.BoxGeometry(1.0, 0.2, 0.05), 0x3a3f4a, { pos: [0, 0.75, 1.81], outline: 0, parent: body });
  // a wreath on the grille
  part(new THREE.TorusGeometry(0.2, 0.06, 8, 18), 0x2f7a3e, { pos: [0, 1.15, 1.83], parent: body });
  part(SPHERE, 0xc8202f, { pos: [0, 0.98, 1.88], scale: [0.08, 0.05, 0.03], parent: body });
  // roof rack
  for (const z of [-1.3, -0.4, 0.5]) part(new THREE.BoxGeometry(1.5, 0.05, 0.06), 0x2a2d36, { pos: [0, 2.15, z], outline: 0, parent: body });
  const cases = group(body, [0, 2.18, 0]);
  [[-0.35, -0.9, 0.6, 0.35, 0.9, 0xc8202f], [0.35, -0.85, 0.6, 0.3, 0.8, 0x2f7a3e], [0, 0.15, 1.0, 0.3, 0.6, 0xe3a72f], [0.05, -0.85, 0.5, 0.25, 0.6, 0x8a5ab3]].forEach(([x, z, w, h, d, c], i) => {
    const cg = group(cases, [x, (i === 3 ? 0.33 : 0) + h / 2, z]);
    part(new RoundedBoxGeometry(w, h, d, 2, 0.04), c, { parent: cg });
    part(new THREE.BoxGeometry(0.2, 0.05, 0.05), 0x2a2d36, { pos: [0, h / 2 + 0.02, 0], outline: 0, parent: cg });
  });
  shade(g);
  const wheels = g.children.filter((c) => c.geometry && c.geometry.type === 'CylinderGeometry');
  return { group: g, body, cases, spin(d) { wheels.forEach((w) => { w.rotation.x += d; }); } };
}
