// Props for Advent Pairs: the advent calendar (board, doors, cubbies) and the
// twelve little Christmas pictures hidden behind the doors. Everything is
// built from simple shapes with the toon + outline helpers from mascots3d.js.
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

export const DOOR = 1;        // door size (square)
export const GAP = 0.2;       // space between doors
export const DEPTH = 0.42;    // how deep each cubby is

const ink = maker(0x3a1a10);

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Door faces in a handful of painted styles, each with its number.
const DOOR_STYLES = [
  { bg: '#c8202f', edge: '#ffd447', ink: '#fff7e0', deco: 'dots' },
  { bg: '#1f6b3a', edge: '#ffd447', ink: '#fff7e0', deco: 'holly' },
  { bg: '#f4e6c8', edge: '#c8202f', ink: '#c8202f', deco: 'stripes' },
  { bg: '#24427a', edge: '#e9ecf5', ink: '#fff7e0', deco: 'snow' },
  { bg: '#e7a92a', edge: '#8a3a12', ink: '#5a2410', deco: 'stars' }
];

function star5(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

export function doorTexture(num, styleIndex) {
  const s = DOOR_STYLES[styleIndex % DOOR_STYLES.length];
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = s.bg;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.28;
    g.fillStyle = s.ink;
    if (s.deco === 'dots') {
      for (let y = 10; y < h; y += 22) for (let x = (y / 22) % 2 ? 10 : 21; x < w; x += 22) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    } else if (s.deco === 'stripes') {
      g.fillStyle = '#c8202f';
      for (let x = -w; x < w; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 10, h); g.lineTo(x + 10 + h, 0); g.lineTo(x + h, 0); g.fill(); }
    } else if (s.deco === 'snow') {
      for (let i = 0; i < 18; i++) { g.beginPath(); g.arc((i * 47) % w, (i * 31) % h, 2 + (i % 3), 0, 7); g.fill(); }
    } else if (s.deco === 'stars') {
      g.fillStyle = '#fff3c0';
      for (let i = 0; i < 7; i++) star5(g, (i * 41 + 12) % w, (i * 57 + 14) % h, 6);
    } else if (s.deco === 'holly') {
      g.fillStyle = '#9fd18a';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse((i * 45 + 14) % w, (i * 39 + 16) % h, 10, 5, i, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    g.strokeStyle = s.edge;
    g.lineWidth = 6;
    g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = s.ink;
    g.font = 'bold 64px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowOffsetY = 3;
    g.fillText(String(num), w / 2, h / 2 + 4);
  });
}

function stripeTexture(a, b, n) {
  const tex = canvasTex(64, 8, (g, w, h) => {
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * w) / n, 0, w / n + 1, h); }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function wallpaperTexture() {
  const tex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#7a2230';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#86293a';
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = 'rgba(255,214,120,0.22)';
    for (const [x, y] of [[32, 32], [96, 96]]) {
      g.beginPath();
      g.moveTo(x, y - 14); g.lineTo(x + 9, y); g.lineTo(x, y + 14); g.lineTo(x - 9, y); g.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---------------------------------------------------------------- calendar
// The board is a wooden "house" with a snowy roof. The grid is cols × rows,
// centred on (0, 0) in the board's local space, doors facing +z.
export function cellCentre(col, row, cols, rows) {
  const step = DOOR + GAP;
  return new THREE.Vector2((col - (cols - 1) / 2) * step, ((rows - 1) / 2 - row) * step);
}

export function boardSize(cols, rows) {
  const step = DOOR + GAP;
  return { w: cols * step + 0.5, h: rows * step + 0.5 };
}

export function createBoard(cols, rows) {
  const group = new THREE.Group();
  const { w, h } = boardSize(cols, rows);
  const WOOD = 0x9a5a2c;

  // Back panel and a raised frame.
  ink(new THREE.BoxGeometry(w, h, 0.2), WOOD, { pos: [0, 0, -DEPTH - 0.1], outline: 0.015, parent: group });
  const frameMat = 0x7a3f1c;
  for (const s of [-1, 1]) {
    ink(new THREE.BoxGeometry(0.22, h + 0.22, DEPTH + 0.12), frameMat, { pos: [s * (w / 2), 0, -DEPTH / 2 + 0.02], outline: 0.02, parent: group });
    ink(new THREE.BoxGeometry(w + 0.22, 0.22, DEPTH + 0.12), frameMat, { pos: [0, s * (h / 2), -DEPTH / 2 + 0.02], outline: 0.02, parent: group });
  }

  // Front face: one plane with a hole per cubby (ShapeGeometry with holes).
  const face = new THREE.Shape();
  face.moveTo(-w / 2, -h / 2); face.lineTo(w / 2, -h / 2); face.lineTo(w / 2, h / 2); face.lineTo(-w / 2, h / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = cellCentre(c, r, cols, rows);
      const d = DOOR / 2;
      const hole = new THREE.Path();
      hole.moveTo(p.x - d, p.y - d); hole.lineTo(p.x - d, p.y + d); hole.lineTo(p.x + d, p.y + d); hole.lineTo(p.x + d, p.y - d);
      face.holes.push(hole);
    }
  }
  const front = new THREE.Mesh(new THREE.ShapeGeometry(face), toon(0xb8743d));
  group.add(front);

  // Cubby walls: a grid of thin slats between the face and the back.
  const slatMat = toon(0x5e2f15);
  const step = DOOR + GAP;
  for (let c = 0; c <= cols; c++) {
    const x = (c - cols / 2) * step;
    const m = new THREE.Mesh(new THREE.BoxGeometry(GAP, h - 0.3, DEPTH), slatMat);
    m.position.set(x, 0, -DEPTH / 2);
    group.add(m);
  }
  for (let r = 0; r <= rows; r++) {
    const y = (r - rows / 2) * step;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, GAP, DEPTH), slatMat);
    m.position.set(0, y, -DEPTH / 2);
    group.add(m);
  }
  // Warm, slightly darker inside back so the pictures pop.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, h - 0.3), toon(0x3d1f12));
  back.position.z = -DEPTH + 0.005;
  group.add(back);

  // Roof: a triangular prism with snow on top, and a gold star.
  const roofW = w + 0.8;
  const roofH = Math.min(1.6, roofW * 0.3);
  const tri = new THREE.Shape();
  tri.moveTo(-roofW / 2, 0); tri.lineTo(roofW / 2, 0); tri.lineTo(0, roofH); tri.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: DEPTH + 0.5, bevelEnabled: false });
  ink(roofGeo, 0xa8262f, { pos: [0, h / 2 + 0.08, -DEPTH - 0.2], outline: 0.015, parent: group });
  const snow = new THREE.Shape();
  const sw = roofW / 2 + 0.06;
  snow.moveTo(-sw, -0.05); snow.lineTo(0, roofH + 0.1); snow.lineTo(sw, -0.05);
  // Lumpy lower edge running back along under both slopes.
  for (let i = 0; i <= 12; i++) {
    const x = sw - 0.15 - ((2 * sw - 0.3) * i) / 12;
    const y = (1 - Math.abs(x) / sw) * (roofH + 0.1) - 0.05 - 0.22 - (i % 2) * 0.1;
    snow.lineTo(x, y);
  }
  snow.closePath();
  const snowGeo = new THREE.ExtrudeGeometry(snow, { depth: 0.12, bevelEnabled: false });
  ink(snowGeo, 0xf7fbff, { pos: [0, h / 2 + 0.08, 0.32], outline: 0.012, parent: group });
  const topStar = starMesh(0.36, 0.14, 0xffd447);
  topStar.position.set(0, h / 2 + roofH + 0.42, 0);
  group.add(topStar);

  // Little feet so it stands on the mantelpiece.
  for (const s of [-1, 1]) ink(new THREE.BoxGeometry(0.5, 0.18, 0.5), frameMat, { pos: [s * (w / 2 - 0.3), -h / 2 - 0.18, -0.2], parent: group });

  group.userData = { w, h, roofW, roofH, roofTop: h / 2 + roofH + 0.42 };
  return group;
}

// A door hinged on its left edge. `hinge.rotation.y` opens it (0 shut, about
// -2 fully open towards the viewer).
export function createDoor(num, styleIndex) {
  const hinge = new THREE.Group();
  const size = DOOR - 0.04;
  // A painted face on a plain slab: two draw calls rather than six.
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshToonMaterial({ map: doorTexture(num, styleIndex), gradientMap: toon(0).gradientMap }));
  face.position.set(DOOR / 2, 0, 0.056);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.05), toon(0xe9d6b0));
  slab.position.set(DOOR / 2, 0, 0.03);
  const knob = new THREE.Mesh(SPHERE, toon(0xffd447));
  knob.scale.setScalar(0.05);
  knob.position.set(DOOR - 0.13, 0, 0.08);
  hinge.add(face, slab, knob);
  return hinge;
}

// ---------------------------------------------------------------- pictures
// Each picture is about 0.7 units tall, centred on its origin, facing +z.
function starMesh(r, depth, color) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return ink(geo, color, { outline: 0.05 });
}

function bauble() {
  const g = new THREE.Group();
  ink(SPHERE, 0xd9283a, { scale: [0.27, 0.27, 0.27], pos: [0, -0.05, 0], parent: g });
  ink(SPHERE, 0xffffff, { scale: [0.06, 0.06, 0.03], pos: [-0.1, 0.05, 0.22], outline: 0, parent: g });
  ink(new THREE.TorusGeometry(0.27, 0.025, 6, 32), 0xffd447, { pos: [0, -0.05, 0], rot: [Math.PI / 2 - 0.2, 0, 0], outline: 0, parent: g });
  ink(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12), 0xffd447, { pos: [0, 0.25, 0], parent: g });
  ink(new THREE.TorusGeometry(0.05, 0.015, 6, 16), 0xffd447, { pos: [0, 0.32, 0], outline: 0, parent: g });
  return g;
}

function stocking() {
  const g = new THREE.Group();
  const leg = new THREE.CapsuleGeometry(0.12, 0.34, 4, 12);
  ink(leg, 0xc8202f, { pos: [0.04, 0.02, 0], parent: g });
  ink(new THREE.CapsuleGeometry(0.11, 0.18, 4, 12), 0xc8202f, { pos: [-0.06, -0.2, 0], rot: [0, 0, Math.PI / 2], parent: g });
  ink(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 16), 0xffffff, { pos: [0.04, 0.27, 0], parent: g });
  ink(SPHERE, 0x2a8a45, { pos: [0.06, 0.03, 0.12], scale: [0.04, 0.04, 0.02], outline: 0, parent: g });
  ink(SPHERE, 0x2a8a45, { pos: [0.0, -0.08, 0.12], scale: [0.04, 0.04, 0.02], outline: 0, parent: g });
  return g;
}

function candyCane() {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, -0.35, 0), new THREE.Vector3(0.05, 0.05, 0), new THREE.Vector3(0.02, 0.22, 0),
    new THREE.Vector3(-0.08, 0.32, 0), new THREE.Vector3(-0.18, 0.25, 0), new THREE.Vector3(-0.2, 0.15, 0)
  ]);
  const geo = new THREE.TubeGeometry(curve, 40, 0.055, 10);
  const mat = new THREE.MeshToonMaterial({ map: stripeTexture('#ffffff', '#d9283a', 14), gradientMap: toon(0).gradientMap });
  const m = new THREE.Mesh(geo, mat);
  const hull = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3a1a10, side: THREE.BackSide }));
  hull.scale.setScalar(1.04);
  g.add(m, hull);
  g.rotation.z = -0.25;
  return g;
}

function goldStar() {
  const g = new THREE.Group();
  g.add(starMesh(0.33, 0.1, 0xffc928));
  return g;
}

function bell() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(0.05 + 0.2 * Math.pow(t, 1.8) + (t > 0.9 ? (t - 0.9) * 0.6 : 0), 0.2 - t * 0.4));
  }
  pts.unshift(new THREE.Vector2(0, 0.22));
  pts.reverse();
  const geo = new THREE.LatheGeometry(pts, 18);
  ink(geo, 0xf2b31b, { pos: [0, 0.02, 0], parent: g });
  ink(SPHERE, 0xb07a12, { pos: [0, -0.22, 0.04], scale: [0.06, 0.06, 0.06], parent: g });
  for (const s of [-1, 1]) ink(SPHERE, 0xc8202f, { pos: [0.09 * s, 0.27, 0.02], rot: [0, 0, 0.5 * s], scale: [0.1, 0.05, 0.04], parent: g });
  ink(SPHERE, 0xc8202f, { pos: [0, 0.26, 0.04], scale: [0.04, 0.04, 0.04], parent: g });
  return g;
}

function present() {
  const g = new THREE.Group();
  ink(new THREE.BoxGeometry(0.46, 0.4, 0.3), 0x2f73c9, { pos: [0, -0.08, 0], outline: 0.04, parent: g });
  ink(new THREE.BoxGeometry(0.08, 0.41, 0.31), 0xffd447, { pos: [0, -0.08, 0], outline: 0, parent: g });
  ink(new THREE.BoxGeometry(0.47, 0.08, 0.31), 0xffd447, { pos: [0, -0.08, 0], outline: 0, parent: g });
  for (const s of [-1, 1]) ink(new THREE.TorusGeometry(0.07, 0.025, 6, 14), 0xffd447, { pos: [0.07 * s, 0.17, 0], rot: [0, 0, s * 0.6], outline: 0.08, parent: g });
  return g;
}

function gingerbread() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  // Head, arms, legs as one outline.
  s.absarc(0, 0.2, 0.13, -Math.PI * 0.3, Math.PI * 1.3, false);
  s.lineTo(-0.27, 0.07); s.absarc(-0.27, 0.0, 0.065, Math.PI / 2, Math.PI * 1.5, false);
  s.lineTo(-0.1, -0.07); s.lineTo(-0.2, -0.3); s.absarc(-0.15, -0.32, 0.06, Math.PI, Math.PI * 2, false);
  s.lineTo(0, -0.14); s.lineTo(0.09, -0.33); s.absarc(0.15, -0.32, 0.06, Math.PI, Math.PI * 2, false);
  s.lineTo(0.1, -0.07); s.lineTo(0.27, -0.065); s.absarc(0.27, 0.0, 0.065, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0.1, 0.08);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  geo.translate(0, 0, -0.04);
  ink(geo, 0xb8692c, { outline: 0.04, parent: g });
  const icing = 0xffffff;
  for (const x of [-0.045, 0.045]) ink(SPHERE, 0x3a1a10, { pos: [x, 0.23, 0.07], scale: [0.022, 0.022, 0.01], outline: 0, parent: g });
  ink(new THREE.TorusGeometry(0.05, 0.012, 4, 12, Math.PI), icing, { pos: [0, 0.18, 0.07], rot: [0, 0, Math.PI], outline: 0, parent: g });
  for (const y of [0.04, -0.06]) ink(SPHERE, 0xd9283a, { pos: [0, y, 0.07], scale: [0.028, 0.028, 0.015], outline: 0, parent: g });
  for (const x of [-0.24, 0.24]) ink(new THREE.BoxGeometry(0.012, 0.09, 0.01), icing, { pos: [x, 0, 0.07], outline: 0, parent: g });
  return g;
}

function snowman() {
  const g = new THREE.Group();
  ink(SPHERE, 0xffffff, { pos: [0, -0.17, 0], scale: [0.19, 0.18, 0.17], parent: g });
  ink(SPHERE, 0xffffff, { pos: [0, 0.1, 0], scale: [0.13, 0.13, 0.12], parent: g });
  ink(new THREE.TorusGeometry(0.11, 0.035, 6, 18), 0xc8202f, { pos: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], outline: 0.06, parent: g });
  ink(new THREE.ConeGeometry(0.025, 0.12, 8), 0xff8a1f, { pos: [0, 0.09, 0.16], rot: [Math.PI / 2, 0, 0], outline: 0, parent: g });
  for (const x of [-0.045, 0.045]) ink(SPHERE, 0x1b120d, { pos: [x, 0.14, 0.11], scale: [0.018, 0.018, 0.01], outline: 0, parent: g });
  ink(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12), 0x2b2b38, { pos: [0, 0.27, 0], parent: g });
  ink(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14), 0x2b2b38, { pos: [0, 0.22, 0], parent: g });
  return g;
}

function holly() {
  const g = new THREE.Group();
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0);
  const pts = [[0.06, 0.05], [0.04, 0.1], [0.1, 0.13], [0.08, 0.2], [0.14, 0.23], [0.09, 0.28], [0, 0.34],
    [-0.09, 0.28], [-0.14, 0.23], [-0.08, 0.2], [-0.1, 0.13], [-0.04, 0.1], [-0.06, 0.05]];
  for (const [x, y] of pts) leaf.lineTo(x, y);
  leaf.closePath();
  const geo = new THREE.ExtrudeGeometry(leaf, { depth: 0.04, bevelEnabled: false });
  for (const a of [0.9, -0.9, 0]) {
    const m = ink(geo, a ? 0x2a8a45 : 0x237a3b, { rot: [0, 0, a + Math.PI], outline: 0.05, parent: g });
    m.position.set(0, 0.05, a ? -0.02 : -0.04);
  }
  for (const [x, y] of [[-0.06, 0.08], [0.06, 0.08], [0, 0.15]]) ink(SPHERE, 0xd9283a, { pos: [x, y, 0.06], scale: [0.065, 0.065, 0.065], parent: g });
  g.position.y = 0.05;
  return g;
}

function pudding() {
  const g = new THREE.Group();
  ink(SPHERE, 0x6b3418, { pos: [0, -0.05, 0], scale: [0.27, 0.23, 0.25], parent: g });
  const cap = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32);
  ink(cap, 0xfff5e0, { pos: [0, -0.06, 0], scale: [0.285, 0.25, 0.265], outline: 0.02, parent: g });
  for (const [x, y] of [[-0.1, -0.1], [0.12, -0.15], [0.02, -0.2], [-0.15, -0.2], [0.18, -0.03]]) {
    ink(SPHERE, 0x2a120a, { pos: [x, y, 0.22], scale: [0.02, 0.02, 0.01], outline: 0, parent: g });
  }
  for (const s of [-1, 1]) ink(SPHERE, 0x2a8a45, { pos: [0.06 * s, 0.2, 0.02], rot: [0, 0, 0.6 * s], scale: [0.08, 0.03, 0.03], parent: g });
  ink(SPHERE, 0xd9283a, { pos: [0, 0.2, 0.04], scale: [0.04, 0.04, 0.04], parent: g });
  return g;
}

function cracker() {
  const g = new THREE.Group();
  ink(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 14), 0x8e44ad, { rot: [0, 0, Math.PI / 2], parent: g });
  for (const s of [-1, 1]) {
    ink(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), 0x8e44ad, { pos: [0.17 * s, 0, 0], rot: [0, 0, Math.PI / 2], outline: 0, parent: g });
    ink(new THREE.ConeGeometry(0.1, 0.12, 14), 0x8e44ad, { pos: [0.24 * s, 0, 0], rot: [0, 0, (Math.PI / 2) * s], parent: g });
    ink(new THREE.TorusGeometry(0.092, 0.018, 6, 16), 0xffd447, { pos: [0.1 * s, 0, 0], rot: [0, Math.PI / 2, 0], outline: 0, parent: g });
  }
  ink(SPHERE, 0xffd447, { pos: [0, 0, 0.08], scale: [0.04, 0.04, 0.02], outline: 0, parent: g });
  g.rotation.z = 0.35;
  return g;
}

function candle() {
  const g = new THREE.Group();
  ink(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 18), 0xffd447, { pos: [0, -0.3, 0], parent: g });
  ink(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 14), 0xf3efe6, { pos: [0, -0.08, 0], parent: g });
  ink(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 4), 0x1b120d, { pos: [0, 0.14, 0], outline: 0, parent: g });
  const flame = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0xffb02e }));
  flame.scale.set(0.05, 0.09, 0.05);
  flame.position.y = 0.22;
  const inner = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  inner.scale.set(0.5, 0.55, 0.5);
  inner.position.y = -0.2;
  flame.add(inner);
  g.add(flame);
  for (const s of [-1, 1]) ink(SPHERE, 0x2a8a45, { pos: [0.12 * s, -0.26, 0.06], rot: [0, 0, 0.4 * s], scale: [0.09, 0.03, 0.04], parent: g });
  ink(SPHERE, 0xd9283a, { pos: [0, -0.26, 0.11], scale: [0.04, 0.04, 0.04], parent: g });
  g.userData.flame = flame;
  return g;
}

export const PICTURES = [
  { name: 'Bauble', make: bauble },
  { name: 'Stocking', make: stocking },
  { name: 'Candy cane', make: candyCane },
  { name: 'Star', make: goldStar },
  { name: 'Bell', make: bell },
  { name: 'Present', make: present },
  { name: 'Gingerbread', make: gingerbread },
  { name: 'Snowman', make: snowman },
  { name: 'Holly', make: holly },
  { name: 'Pudding', make: pudding },
  { name: 'Cracker', make: cracker },
  { name: 'Candle', make: candle }
];

// ---------------------------------------------------------------- room
export function createRoom() {
  const group = new THREE.Group();
  const paper = wallpaperTexture();
  paper.repeat.set(10, 8);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), new THREE.MeshToonMaterial({ map: paper, gradientMap: toon(0).gradientMap }));
  wall.position.set(0, 5, -1.2);
  group.add(wall);
  const FLOOR = -2.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), toon(0x6b3d22));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR, 4);
  group.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), toon(0x2f6e45));
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(1.6, 0.8, 1);
  rug.position.set(0, FLOOR + 0.01, 2);
  group.add(rug);
  // Mantelpiece the calendar stands on, over a low fireplace.
  ink(new THREE.BoxGeometry(8, 0.35, 1.4), 0xeee4d2, { pos: [0, 0, -0.3], outline: 0.01, parent: group });
  ink(new THREE.BoxGeometry(7.2, 2.4, 0.8), 0xd8cbb5, { pos: [0, FLOOR / 2 - 0.1, -0.6], outline: 0.01, parent: group });
  const fire = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.1), toon(0x1e1210));
  fire.position.set(0, FLOOR + 0.8, -0.15);
  group.add(fire);
  const flames = [];
  for (const [x, s, c] of [[-0.6, 0.5, 0xff7a1f], [0, 0.7, 0xffa62e], [0.6, 0.45, 0xff7a1f], [0, 0.35, 0xfff0a0]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1, 7), new THREE.MeshBasicMaterial({ color: c }));
    f.scale.set(s, s * 1.3, s * 0.4);
    f.position.set(x, FLOOR + 0.2 + s * 0.65, -0.05 + (c === 0xfff0a0 ? 0.08 : 0));
    group.add(f);
    flames.push(f);
  }
  for (const x of [-0.5, 0.5]) ink(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), 0x5a3018, { pos: [x * 0.6, FLOOR + 0.15, 0], rot: [0, 0.3, Math.PI / 2], outline: 0.03, parent: group });
  group.userData = { mantelTop: 0.175, floor: FLOOR, flames };
  return group;
}

export function flicker(flames, t) {
  flames.forEach((f, i) => {
    f.userData.base ??= f.scale.y;
    f.scale.y = f.userData.base * (0.85 + Math.sin(t * (9 + i * 2.3) + i) * 0.15);
  });
}
