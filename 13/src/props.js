// Low-poly scenery and pieces for Snowman Roll, in the same outlined toon
// style as the mascots. The garden is W×D units centred on the origin, with
// the house at the back (−z) and the camera looking in from the front (+z).
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

const part = maker(0x2a3550);
const CONE = new THREE.ConeGeometry(1, 1, 8);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const BUSH = new THREE.IcosahedronGeometry(1, 1);
const SNOW = 0xf4f8fd;
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2a3550, side: THREE.BackSide });

const noShadows = (g) => { g.traverse((o) => { o.castShadow = false; }); return g; };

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
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
    mesh.count = count;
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

function bushes(count) {
  const spec = [
    [BUSH, toon(0x2e6b3a), [0, 0.3, 0], [0.62, 0.5, 0.62]],
    [BUSH, outlineMat, [0, 0.3, 0], [0.66, 0.54, 0.66]],
    [SPHERE, toon(SNOW), [0, 0.68, 0], [0.38, 0.14, 0.38]]
  ];
  for (const [x, y, z] of [[0.35, 0.45, 0.35], [-0.42, 0.38, 0.22], [0.05, 0.5, 0.52], [0.45, 0.3, -0.3]]) {
    spec.push([SPHERE, toon(0xd92838), [x, y, z], [0.07, 0.07, 0.07]]);
  }
  return instanced(count, spec);
}

function rocks(count) {
  return instanced(count, [
    [ROCK, toon(0x8d97a8), [0, 0.24, 0], [0.5, 0.4, 0.46]],
    [ROCK, outlineMat, [0, 0.24, 0], [0.53, 0.43, 0.49]],
    [SPHERE, toon(SNOW), [-0.02, 0.52, -0.02], [0.34, 0.1, 0.3]]
  ]);
}

// ---------------------------------------------------------------- garden
// def: { W, D, trees: [[x,z,s]], rocks: [[x,z,s]], bushes: [[x,z,s]],
//        hedges: [[x1,z1,x2,z2]], pond: {x,z,rx,rz}, house: colour }
// Returns { group, circles, segs } where circles/segs are what the ball
// bumps into: circles [x, z, r] and segments [x1, z1, x2, z2, r].
export function createGarden(def) {
  const { W, D } = def;
  const g = new THREE.Group();
  const circles = [];
  const segs = [];

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), toon(0xeef3fb));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  g.add(ground);

  // Fence round the garden. The front one is low so it never hides the ball.
  const hw = W / 2, hd = D / 2;
  const posts = [];
  for (const [ax, az, bx, bz, h] of [[-hw, -hd, hw, -hd, 1.1], [hw, -hd, hw, hd, 1.1], [-hw, -hd, -hw, hd, 1.1], [-hw, hd, hw, hd, 0.55]]) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 1.4);
    for (let i = 0; i <= n; i++) posts.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, h]);
    const yaw = Math.atan2(bx - ax, bz - az);
    for (const y of h > 1 ? [0.45, 0.85] : [0.3]) {
      const rail = part(BOX, 0x9a6634, { pos: [(ax + bx) / 2, y, (az + bz) / 2], rot: [0, yaw, 0], scale: [0.06, 0.12, len], outline: 0.02, parent: g });
      rail.castShadow = false;
    }
  }
  const fence = instanced(posts.length, [
    [BOX, toon(0x8a5520), [0, 0.5, 0], [0.16, 1, 0.16]],
    [BOX, outlineMat, [0, 0.5, 0], [0.2, 1.04, 0.2]],
    [SPHERE, toon(SNOW), [0, 1.02, 0], [0.13, 0.07, 0.13]]
  ]);
  posts.forEach(([x, z, h], i) => fence.set(i, x, 0, z, 1, h, 1));
  fence.commit();
  g.add(fence.group);
  // The fence itself is the edge of the world for the ball.
  segs.push([-hw, -hd, hw, -hd, 0.12], [hw, -hd, hw, hd, 0.12], [hw, hd, -hw, hd, 0.12], [-hw, hd, -hw, -hd, 0.12]);

  // Trees: the garden's own, plus a ring outside the fence.
  const spots = (def.trees || []).map(([x, z, s]) => [x, z, s]);
  spots.forEach(([x, z, s]) => circles.push([x, z, 0.55 * s]));
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const rx = hw + 2.2 + (i % 3) * 1.3, rz = hd + 2.2 + ((i * 5) % 3) * 1.3;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz;
    if (z < -hd && Math.abs(x) < 7) continue;        // the house is there
    if (z > hd - 1 && Math.abs(x) < hw + 3) continue; // keep the front open
    spots.push([x, z, 1.3 + ((i * 7) % 4) * 0.3]);
  }
  const trees = forest(spots.length);
  spots.forEach(([x, z, s], i) => trees.set(i, x, 0, z, s, s, s, i * 1.7));
  trees.commit();
  g.add(trees.group);

  const bs = def.bushes || [];
  const bushMesh = bushes(bs.length);
  bs.forEach(([x, z, s], i) => { bushMesh.set(i, x, 0, z, s, s, s, i * 2.1); circles.push([x, z, 0.6 * s]); });
  bushMesh.commit();
  g.add(bushMesh.group);

  const rs = def.rocks || [];
  const rockMesh = rocks(rs.length);
  rs.forEach(([x, z, s], i) => { rockMesh.set(i, x, 0, z, s, s, s, i * 1.3); circles.push([x, z, 0.45 * s]); });
  rockMesh.commit();
  g.add(rockMesh.group);

  // Hedges: long boxes with snow on top.
  for (const [ax, az, bx, bz] of def.hedges || []) {
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(bx - ax, bz - az);
    const h = new THREE.Group();
    h.position.set((ax + bx) / 2, 0, (az + bz) / 2);
    h.rotation.y = yaw;
    part(BOX, 0x2e6b3a, { pos: [0, 0.3, 0], scale: [0.7, 0.6, len + 0.5], outline: 0.03, parent: h });
    part(BOX, SNOW, { pos: [0, 0.62, 0], scale: [0.62, 0.08, len + 0.42], outline: 0, parent: h });
    g.add(noShadows(h));
    segs.push([ax, az, bx, bz, 0.35]);
  }

  if (def.pond) g.add(createPond(def.pond));
  g.add(createHouse(def.house ?? 0xc8655a, -hd - 3.2));
  return { group: g, circles, segs };
}

function createPond({ x, z, rx, rz }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const rim = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xf2f8ff }));
  rim.rotation.x = -Math.PI / 2;
  rim.scale.set(rx + 0.35, rz + 0.35, 1);
  rim.position.y = 0.006;
  g.add(rim);
  const ice = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xa9daf2 }));
  ice.rotation.x = -Math.PI / 2;
  ice.scale.set(rx, rz, 1);
  ice.position.y = 0.01;
  g.add(ice);
  const sheen = new THREE.MeshBasicMaterial({ color: 0xe4f5ff });
  for (const [sx, sz, l] of [[-0.4, -0.3, 0.5], [0.1, 0.1, 0.7], [0.35, -0.5, 0.35], [-0.1, 0.5, 0.4]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l * rx * 0.5, 0.12), sheen);
    m.rotation.set(-Math.PI / 2, 0, 0.5);
    m.position.set(sx * rx, 0.014, sz * rz);
    g.add(m);
  }
  return g;
}

// A cosy house behind the back fence with lit windows and a wreath.
function createHouse(wall, z) {
  const g = new THREE.Group();
  g.position.set(0, 0, z);
  part(BOX, wall, { pos: [0, 1.6, 0], scale: [9, 3.2, 4], outline: 0.012, parent: g });
  // Gable roof: a triangle pushed out along x.
  const gable = new THREE.Shape([new THREE.Vector2(-2.5, 0), new THREE.Vector2(2.5, 0), new THREE.Vector2(0, 1.9)]);
  const roofGeo = new THREE.ExtrudeGeometry(gable, { depth: 9.6, bevelEnabled: false });
  roofGeo.translate(0, 0, -4.8);
  part(roofGeo, 0x5a3b33, { pos: [0, 3.2, 0], rot: [0, Math.PI / 2, 0], outline: 0.012, parent: g });
  part(BOX, SNOW, { pos: [0, 4.2, 1.2], rot: [0.65, 0, 0], scale: [9.7, 0.16, 3.0], outline: 0.02, parent: g });
  part(BOX, 0x7a4b3a, { pos: [2.6, 4.6, -0.5], scale: [0.7, 1.6, 0.7], outline: 0.04, parent: g });
  part(BOX, SNOW, { pos: [2.6, 5.45, -0.5], scale: [0.8, 0.14, 0.8], outline: 0, parent: g });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd877 });
  for (const x of [-3, -1.6, 1.6, 3]) {
    part(BOX, 0xffffff, { pos: [x, 1.9, 2.0], scale: [0.95, 1.05, 0.06], outline: 0.05, parent: g });
    const w = new THREE.Mesh(BOX, glow);
    w.position.set(x, 1.9, 2.04);
    w.scale.set(0.8, 0.9, 0.04);
    g.add(w);
  }
  part(BOX, 0x2f6b3e, { pos: [0, 1.0, 2.02], scale: [1.1, 2.0, 0.08], outline: 0.04, parent: g });
  part(new THREE.TorusGeometry(0.28, 0.09, 8, 18), 0x2e7a3a, { pos: [0, 1.45, 2.1], outline: 0.08, parent: g });
  part(SPHERE, 0xd92838, { pos: [0, 1.2, 2.16], scale: [0.08, 0.06, 0.04], outline: 0.1, parent: g });
  return noShadows(g);
}

// ---------------------------------------------------------------- build spot
// A trampled circle where the snowman goes, with a little signpost for the
// conure to sit on. `ghost` is a see-through ball showing the size to aim for.
export function createSite() {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0xdfe8f5 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.008;
  g.add(pad);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd447 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  g.add(ring);

  const sign = new THREE.Group();
  sign.position.set(-1.9, 0, 0.5);
  sign.rotation.y = 0.35;
  part(CYL, 0x8a5520, { pos: [0, 0.8, 0], scale: [0.06, 1.6, 0.06], parent: sign });
  part(BOX, 0xc8202f, { pos: [0, 1.28, 0.07], scale: [1.1, 0.38, 0.06], outline: 0.05, parent: sign });
  part(BOX, SNOW, { pos: [0, 1.49, 0.07], scale: [1.13, 0.06, 0.1], outline: 0, parent: sign });
  const label = textPlane('SNOWMAN', 1.0, 0.3);
  label.position.set(0, 1.28, 0.105);
  sign.add(label);
  g.add(noShadows(sign));

  const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.28, depthWrite: false }));
  const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 40), new THREE.MeshBasicMaterial({ color: 0x4aa3e8 }));
  ghostRing.rotation.x = Math.PI / 2;
  ghost.add(ghostRing);
  g.add(ghost);

  g.userData = { ring, pad, ghost, perch: new THREE.Vector3(-1.9, 1.6, 0.5), signYaw: 0.35 };
  return g;
}

function textPlane(text, w, h) {
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 100;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff7e0';
  c.font = 'bold 64px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 160, 54);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

// ---------------------------------------------------------------- snowball
// Soft blue-grey lumps on white so you can see it roll.
let ballMat = null;
function snowballMaterial() {
  if (ballMat) return ballMat;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 256, 128);
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 256, y = 12 + rnd() * 104, r = 5 + rnd() * 14;
    c.fillStyle = rnd() < 0.5 ? 'rgba(206,222,242,0.7)' : 'rgba(228,236,248,0.9)';
    c.beginPath();
    c.ellipse(x, y, r * 1.4, r, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // A few bits of garden caught in it.
  for (let i = 0; i < 8; i++) {
    c.fillStyle = rnd() < 0.6 ? '#93ad74' : '#a08566';
    c.beginPath();
    c.ellipse(rnd() * 256, 24 + rnd() * 80, 2.5, 1.2, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  ballMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: tex, gradientMap: toon(0xffffff).gradientMap });
  return ballMat;
}
const BALL = new THREE.SphereGeometry(1, 28, 18);
const ballOutline = new THREE.MeshBasicMaterial({ color: 0x3a4a6a, side: THREE.BackSide });

// group sits on the ground under the ball's centre; spinner turns as it
// rolls, and things it picks up are stuck to the spinner.
export function createSnowball() {
  const group = new THREE.Group();
  const spinner = new THREE.Group();
  group.add(spinner);
  const mesh = new THREE.Mesh(BALL, snowballMaterial());
  const hull = new THREE.Mesh(BALL, ballOutline);
  hull.scale.setScalar(1.04);
  mesh.add(hull);
  spinner.add(mesh);
  const shadow = blob(1, 0.22);
  group.add(shadow);
  const stuck = [];
  const ball = {
    group, spinner, mesh, shadow, stuck, r: 0.3,
    setRadius(r) {
      ball.r = r;
      spinner.position.y = r * 0.95;
      mesh.scale.setScalar(r);
      shadow.scale.setScalar(r * 0.95);
      for (const s of stuck) s.obj.position.copy(s.dir).multiplyScalar(r * 0.92);
    },
    // Stick obj onto the surface at world direction dirWorld.
    stick(obj, dirWorld) {
      const inv = spinner.getWorldQuaternion(new THREE.Quaternion()).invert();
      const dir = dirWorld.clone().normalize().applyQuaternion(inv);
      obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      obj.position.copy(dir).multiplyScalar(ball.r * 0.92);
      spinner.add(obj);
      stuck.push({ obj, dir });
    }
  };
  ball.setRadius(0.3);
  return ball;
}

// ---------------------------------------------------------------- pick-ups
let caneMat = null;
function candyStripes() {
  if (caneMat) return caneMat;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 8;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 64, 8);
  c.fillStyle = '#d92838';
  for (let i = 0; i < 64; i += 8) c.fillRect(i, 0, 4, 8);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  caneMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: tex, gradientMap: toon(0xffffff).gradientMap });
  return caneMat;
}
export function createCandyCane() {
  const g = new THREE.Group();
  const curve = new THREE.CurvePath();
  curve.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.5, 0)));
  curve.add(new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 0.72, 0), new THREE.Vector3(0.24, 0.72, 0), new THREE.Vector3(0.24, 0.52, 0)));
  const geo = new THREE.TubeGeometry(curve, 24, 0.045, 8);
  const m = new THREE.Mesh(geo, candyStripes());
  const hull = new THREE.Mesh(geo, outlineMat);
  hull.scale.setScalar(1.06);
  m.add(hull);
  m.rotation.z = -0.15;
  m.scale.setScalar(1.4);
  g.add(m);
  return g;
}

const WRAPS = [[0x2f7fc4, 0xffffff], [0xc8202f, 0xffd447], [0x3f9c36, 0xc8202f], [0x8e44ad, 0xffd447]];
export function createGift(i = 0) {
  const [paper, ribbon] = WRAPS[i % WRAPS.length];
  const g = new THREE.Group();
  part(BOX, paper, { pos: [0, 0.21, 0], scale: [0.42, 0.42, 0.42], outline: 0.06, parent: g });
  part(BOX, ribbon, { pos: [0, 0.21, 0], scale: [0.1, 0.425, 0.43], outline: 0, parent: g });
  part(BOX, ribbon, { pos: [0, 0.21, 0], scale: [0.43, 0.425, 0.1], outline: 0, parent: g });
  part(new THREE.TorusGeometry(0.085, 0.028, 6, 12), ribbon, { pos: [0, 0.45, 0], rot: [0, 0.6, 0], outline: 0.1, parent: g });
  return noShadows(g);
}

// Little gold sparkles that circle a pick-up so it's easy to spot.
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
const sparkGeo = new THREE.OctahedronGeometry(0.05);
export function createSparkles() {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) g.add(new THREE.Mesh(sparkGeo, sparkMat));
  g.userData.update = (t) => {
    g.children.forEach((m, k) => {
      const a = t * 1.6 + (k * Math.PI * 2) / 3;
      m.position.set(Math.cos(a) * 0.34, 0.35 + Math.sin(t * 3 + k) * 0.15, Math.sin(a) * 0.34);
      m.scale.setScalar(0.6 + 0.4 * Math.abs(Math.sin(t * 4 + k)));
    });
  };
  return g;
}

// ---------------------------------------------------------------- dressing
// The finishing touches for a snowman made of balls rs = [bottom, middle,
// head] whose centres are at heights ys. Everything faces +z (the camera).
// Returns a list of pieces in the order they should pop on.
const SCARVES = [0xc8202f, 0x2f7fc4, 0x3f9c36];
export function dressSnowman(rs, ys, i = 0) {
  const [, r2, r3] = rs;
  const [, y2, y3] = ys;
  const pieces = [];
  const add = (build) => { const o = new THREE.Group(); build(o); pieces.push(o); return o; };

  // A point on a ball's surface: yaw turns right, pitch tilts up, k is how
  // far out (1 = on the surface).
  const on = (r, y, yaw, pitch, k = 1) => [
    Math.sin(yaw) * Math.cos(pitch) * r * k, y + Math.sin(pitch) * r * k, Math.cos(yaw) * Math.cos(pitch) * r * k
  ];
  // Coal eyes and a smile.
  add((o) => {
    for (const s of [-1, 1]) {
      const e = part(SPHERE, 0x1b120d, { pos: on(r3, y3, 0.36 * s, 0.3, 0.98), scale: [r3 * 0.12, r3 * 0.14, r3 * 0.1], outline: 0, parent: o });
      e.lookAt(e.position.clone().multiplyScalar(2));
    }
    for (let k = 0; k < 5; k++) {
      const a = (k - 2) * 0.2;
      part(SPHERE, 0x1b120d, { pos: on(r3, y3, a, -0.3 + Math.abs(k - 2) * 0.07, 0.99), scale: [r3 * 0.065, r3 * 0.065, r3 * 0.065], outline: 0, parent: o });
    }
  });
  // Carrot nose, turned a little so it doesn't point straight at the camera.
  add((o) => {
    const nose = new THREE.Group();
    nose.position.set(...on(r3, y3, 0.05, 0.02, 0.9));
    nose.rotation.set(0.15, 0.45, 0);
    o.add(nose);
    part(new THREE.ConeGeometry(r3 * 0.14, r3 * 0.8, 8), 0xf08a3c, { pos: [0, 0, r3 * 0.4], rot: [Math.PI / 2, 0, 0], outline: 0.08, parent: nose });
  });
  // Coal buttons down the middle ball.
  add((o) => {
    for (let k = 0; k < 3; k++) {
      part(SPHERE, 0x1b120d, { pos: on(r2, y2, 0, 0.42 - k * 0.38, 0.99), scale: [r2 * 0.1, r2 * 0.1, r2 * 0.1], outline: 0, parent: o });
    }
  });
  // Stick arms with little twigs.
  add((o) => {
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(r2 * 0.85 * s, y2 + r2 * 0.2, 0);
      arm.rotation.z = -s * 0.9;
      o.add(arm);
      part(CYL, 0x6b4426, { pos: [0, r2 * 0.6, 0], scale: [0.035, r2 * 1.3, 0.035], outline: 0.2, parent: arm });
      part(CYL, 0x6b4426, { pos: [s * 0.08, r2 * 1.05, 0], rot: [0, 0, -s * 0.7], scale: [0.025, r2 * 0.35, 0.025], outline: 0.2, parent: arm });
    }
  });
  // Scarf round the neck.
  add((o) => {
    const col = SCARVES[i % SCARVES.length];
    const neck = y2 + r2 * 0.78;
    part(new THREE.TorusGeometry(r3 * 0.82, r3 * 0.2, 8, 24), col, { pos: [0, neck, 0], rot: [Math.PI / 2, 0, 0], outline: 0.06, parent: o });
    part(BOX, col, { pos: [r3 * 0.45, neck - r3 * 0.5, r3 * 0.72], rot: [0.25, 0, 0.15], scale: [r3 * 0.32, r3 * 0.95, r3 * 0.12], outline: 0.06, parent: o });
    part(BOX, 0xffffff, { pos: [r3 * 0.5, neck - r3 * 0.92, r3 * 0.83], rot: [0.25, 0, 0.15], scale: [r3 * 0.33, r3 * 0.08, r3 * 0.13], outline: 0, parent: o });
  });
  pieces.forEach(noShadows);
  return pieces;
}

// A top hat with a sprig of holly; sized for a head of radius 1.
export function createHat() {
  const g = new THREE.Group();
  part(CYL, 0x2b2730, { pos: [0, 0.03, 0], scale: [0.95, 0.06, 0.95], outline: 0.05, parent: g });
  part(CYL, 0x2b2730, { pos: [0, 0.5, 0], scale: [0.62, 0.95, 0.62], outline: 0.04, parent: g });
  part(CYL, 0xc8202f, { pos: [0, 0.18, 0], scale: [0.635, 0.2, 0.635], outline: 0, parent: g });
  for (const s of [-1, 1]) {
    part(SPHERE, 0x2e7a3a, { pos: [0.15 * s, 0.24, 0.6], rot: [0, 0, 0.5 * s], scale: [0.16, 0.07, 0.04], outline: 0.1, parent: g });
  }
  part(SPHERE, 0xd92838, { pos: [0, 0.22, 0.64], scale: [0.07, 0.07, 0.07], outline: 0.1, parent: g });
  return noShadows(g);
}

// Ball centre heights for a stack of balls with radii rs (each one sits a
// little way down into the one below).
export function stackHeights(rs) {
  const ys = [];
  let top = 0;
  rs.forEach((r, i) => {
    const y = i === 0 ? r * 0.92 : top + r * 0.78;
    ys.push(y);
    top = y + r * 0.8;
  });
  return ys;
}
