// 3D versions of the approved mascots (see 02/src/art.js for the 2D ones).
// Built from simple shapes with cartoon (toon) shading and an inverted-hull
// outline, so they match the outlined 2D drawings and stay cheap on phones.
//
// Each builder returns { group, update(t, dt), play(name), set(name, on) }.
// `group` can be positioned freely; animations move an inner rig only.
import * as THREE from 'three';

const ramp = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

const toonCache = new Map();
export function toon(color) {
  if (!toonCache.has(color)) {
    toonCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
  }
  return toonCache.get(color);
}

const SPHERE = new THREE.SphereGeometry(1, 24, 16);

export { SPHERE };

// Returns part(geometry, colour, options): a toon-shaded mesh with an outline.
export function maker(outlineColor) {
  const outlineMat = new THREE.MeshBasicMaterial({ color: outlineColor, side: THREE.BackSide });
  return function part(geo, color, { pos, rot, scale, outline = 0.06, parent } = {}) {
    const mesh = new THREE.Mesh(geo, toon(color));
    if (pos) mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true;
    if (outline) {
      const hull = new THREE.Mesh(geo, outlineMat);
      hull.scale.setScalar(1 + outline);
      mesh.add(hull);
    }
    if (parent) parent.add(mesh);
    return mesh;
  };
}

function pivot(parent, pos) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

// A one-shot timer per named animation: returns progress 0..1, or -1 when idle.
function timers() {
  const start = {};
  const length = {};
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

const hopCurve = (p) => Math.sin(Math.PI * p);

// ---------------------------------------------------------------- dog
export function createDog() {
  const part = maker(0x6b3d1a);
  const FUR = 0xe8ad55, DARK = 0xd9953a, CREAM = 0xfbe0a6, EAR = 0xc97f2c, PAW = 0xf4c56a;

  const group = new THREE.Group();
  const rig = pivot(group, [0, 0, 0]);
  const body = pivot(rig, [0, 0, 0]);

  part(SPHERE, FUR, { pos: [0, 0.62, -0.02], scale: [0.36, 0.33, 0.6], parent: body });
  part(SPHERE, CREAM, { pos: [0, 0.6, 0.42], scale: [0.25, 0.27, 0.2], outline: 0, parent: body });

  const legs = [];
  for (const [x, z] of [[-0.19, 0.34], [0.19, 0.34], [-0.19, -0.36], [0.19, -0.36]]) {
    const hip = pivot(rig, [x, 0.5, z]);
    part(new THREE.CapsuleGeometry(0.1, 0.3, 4, 12), DARK, { pos: [0, -0.24, 0], parent: hip });
    part(SPHERE, PAW, { pos: [0, -0.45, 0.04], scale: [0.12, 0.07, 0.15], parent: hip });
    legs.push(hip);
  }

  part(SPHERE, FUR, { pos: [0, 0.9, 0.42], scale: [0.23, 0.27, 0.23], parent: body });
  const collar = part(new THREE.TorusGeometry(0.2, 0.035, 8, 28), 0xc8202f,
    { pos: [0, 0.9, 0.46], rot: [Math.PI / 2 + 0.5, 0, 0], outline: 0.08, parent: body });
  part(SPHERE, 0xffd447, { pos: [0, 0.79, 0.64], scale: [0.045, 0.045, 0.02], parent: body });
  collar.castShadow = false;

  const head = pivot(rig, [0, 1.12, 0.55]);
  part(SPHERE, FUR, { scale: [0.3, 0.28, 0.29], parent: head });
  part(SPHERE, CREAM, { pos: [0, -0.08, 0.22], scale: [0.17, 0.13, 0.2], parent: head });
  part(SPHERE, 0x2d1c16, { pos: [0, -0.02, 0.42], scale: [0.07, 0.05, 0.05], outline: 0, parent: head });
  part(SPHERE, 0x5a2c20, { pos: [0, -0.17, 0.3], scale: [0.11, 0.035, 0.08], outline: 0, parent: head });
  for (const s of [-1, 1]) {
    part(SPHERE, 0x2d1c16, { pos: [0.12 * s, 0.06, 0.24], scale: [0.05, 0.06, 0.04], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.11 * s + 0.015, 0.085, 0.275], scale: [0.016, 0.016, 0.01], outline: 0, parent: head });
    part(SPHERE, 0xa8661f, { pos: [0.12 * s, 0.15, 0.24], rot: [0, 0, -0.35 * s], scale: [0.055, 0.015, 0.02], outline: 0, parent: head });
  }
  const ears = [-1, 1].map((s) => {
    const ear = pivot(head, [0.25 * s, 0.1, -0.02]);
    part(SPHERE, EAR, { pos: [0.04 * s, -0.18, 0], rot: [0, 0, 0.15 * s], scale: [0.07, 0.2, 0.14], parent: ear });
    return ear;
  });
  const tongue = pivot(head, [0, -0.17, 0.33]);
  part(SPHERE, 0xf27d8b, { pos: [0, -0.04, 0.03], rot: [0.5, 0, 0], scale: [0.06, 0.02, 0.09], outline: 0.15, parent: tongue });

  const tail = pivot(rig, [0, 0.78, -0.56]);
  part(new THREE.CapsuleGeometry(0.075, 0.38, 4, 12), FUR, { pos: [0, 0.16, -0.14], rot: [-0.75, 0, 0], parent: tail });

  const clock = timers();
  let panting = false;
  let running = false;

  return {
    group,
    play(name, t) {
      clock.play(name, { hop: 0.65, wag: 1.6, pant: 2 }[name] ?? 1, t);
    },
    set(name, on) {
      if (name === 'pant') panting = on;
      if (name === 'run') running = on;
    },
    update(t) {
      const wag = clock.progress('wag', t);
      const hop = clock.progress('hop', t);
      const pant = clock.progress('pant', t);

      tail.rotation.z = wag >= 0 ? Math.sin(t * 22) * 0.8 : Math.sin(t * 7) * 0.3;
      tail.rotation.x = wag >= 0 ? -0.2 : 0;

      body.scale.y = 1 + Math.sin(t * 3) * 0.012;
      head.rotation.z = Math.sin(t * 1.3) * 0.06;
      head.rotation.x = Math.sin(t * 0.9) * 0.04;

      const isPanting = panting || pant >= 0;
      tongue.scale.set(1, 1, isPanting ? 1.35 + Math.sin(t * 18) * 0.15 : 1);
      tongue.rotation.x = isPanting ? 0.2 + Math.sin(t * 18) * 0.12 : 0;

      let lift = 0, squash = 1, earLift = 0;
      if (hop >= 0) {
        lift = hopCurve(hop) * 0.45;
        squash = hop < 0.12 ? 1 - hop * 1.2 : 1 + hopCurve(hop) * 0.06;
        earLift = hopCurve(hop) * 0.6;
      }
      if (running) {
        lift = Math.abs(Math.sin(t * 9)) * 0.06;
        legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 18 + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * 0.6; });
      } else {
        legs.forEach((leg) => { leg.rotation.x = hop >= 0 ? hopCurve(hop) * (leg.position.z > 0 ? -0.5 : 0.5) : 0; });
      }
      rig.position.y = lift;
      rig.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      ears.forEach((ear, i) => { ear.rotation.z = (i ? 1 : -1) * (earLift + Math.sin(t * 2 + i) * 0.04); });
    }
  };
}

// ---------------------------------------------------------------- conure
export function createConure() {
  const part = maker(0x1f4a25);
  const GREEN = 0x4caf3f, LIGHT = 0x7cc84a, HEAD = 0x5cc24a;

  const group = new THREE.Group();
  const rig = pivot(group, [0, 0, 0]);

  part(SPHERE, GREEN, { pos: [0, 0.34, 0], rot: [0.2, 0, 0], scale: [0.17, 0.23, 0.17], parent: rig });
  part(SPHERE, LIGHT, { pos: [0, 0.3, 0.09], rot: [0.2, 0, 0], scale: [0.13, 0.17, 0.09], outline: 0, parent: rig });

  for (const s of [-1, 1]) {
    const foot = pivot(rig, [0.06 * s, 0.13, 0.03]);
    part(new THREE.CapsuleGeometry(0.018, 0.08, 3, 8), 0x5c5560, { pos: [0, -0.05, 0], parent: foot });
    part(new THREE.CapsuleGeometry(0.014, 0.06, 3, 8), 0x5c5560, { pos: [0, -0.1, 0.03], rot: [Math.PI / 2, 0, 0], parent: foot });
  }

  const tail = pivot(rig, [0, 0.2, -0.11]);
  part(SPHERE, 0x3f9c36, { pos: [0, -0.06, -0.17], rot: [0.55, 0, 0], scale: [0.06, 0.025, 0.22], parent: tail });
  part(SPHERE, 0x8e2f34, { pos: [0, -0.09, -0.16], rot: [0.55, 0, 0], scale: [0.05, 0.02, 0.19], outline: 0, parent: tail });

  const wings = [-1, 1].map((s) => {
    const shoulder = pivot(rig, [0.15 * s, 0.44, -0.01]);
    const wing = pivot(shoulder, [0, 0, 0]);
    part(SPHERE, GREEN, { pos: [0.01 * s, -0.11, -0.02], rot: [0.3, 0, 0], scale: [0.04, 0.15, 0.11], parent: wing });
    part(SPHERE, 0xffd91f, { pos: [0.035 * s, -0.09, 0.0], rot: [0.3, 0, 0], scale: [0.02, 0.08, 0.08], outline: 0.1, parent: wing });
    part(SPHERE, 0x2f7fc4, { pos: [0.015 * s, -0.23, -0.08], rot: [0.45, 0, 0], scale: [0.03, 0.13, 0.06], parent: wing });
    return shoulder;
  });

  const head = pivot(rig, [0, 0.6, 0.05]);
  part(SPHERE, HEAD, { scale: [0.14, 0.14, 0.14], parent: head });
  for (const s of [-1, 1]) {
    part(SPHERE, 0xd9482b, { pos: [0.12 * s, -0.03, 0.02], scale: [0.03, 0.06, 0.07], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.095 * s, 0.035, 0.075], scale: [0.045, 0.045, 0.045], outline: 0.12, parent: head });
    part(SPHERE, 0x1b120d, { pos: [0.115 * s, 0.035, 0.1], scale: [0.028, 0.028, 0.028], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.125 * s, 0.05, 0.12], scale: [0.009, 0.009, 0.009], outline: 0, parent: head });
  }
  // Short hooked beak: a rounded base with a downturned tip.
  part(SPHERE, 0xeadcc2, { pos: [0, -0.01, 0.13], scale: [0.05, 0.05, 0.05], outline: 0.1, parent: head });
  part(new THREE.ConeGeometry(0.04, 0.08, 14), 0xeadcc2, { pos: [0, -0.06, 0.16], rot: [Math.PI - 0.35, 0, 0], outline: 0.1, parent: head });
  part(SPHERE, 0xcfbd9e, { pos: [0, -0.055, 0.11], scale: [0.035, 0.025, 0.035], parent: head });

  const hat = pivot(head, [0, 0.09, -0.01]);
  hat.rotation.set(-0.25, 0, -0.3);
  part(new THREE.ConeGeometry(0.11, 0.24, 16), 0xd92838, { pos: [0, 0.12, 0], outline: 0.05, parent: hat });
  part(new THREE.TorusGeometry(0.11, 0.032, 8, 24), 0xffffff, { rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: hat });
  part(SPHERE, 0xffffff, { pos: [0, 0.25, 0], scale: [0.04, 0.04, 0.04], parent: hat });

  const clock = timers();
  let flying = false;

  return {
    group,
    play(name, t) {
      clock.play(name, { hop: 0.55, flap: 1.3, bob: 1.4 }[name] ?? 1, t);
    },
    set(name, on) {
      if (name === 'fly') flying = on;
    },
    update(t) {
      const flap = clock.progress('flap', t);
      const bob = clock.progress('bob', t);
      const hop = clock.progress('hop', t);

      let wingAngle = 0;
      if (flying || flap >= 0) wingAngle = 0.5 + Math.sin(t * 26) * 0.9;
      else if (hop >= 0) wingAngle = hopCurve(hop) * 0.7;
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * wingAngle; });

      head.rotation.x = bob >= 0 ? Math.sin(bob * Math.PI * 8) * 0.35 : Math.sin(t * 1.1) * 0.05;
      head.rotation.z = Math.sin(t * 0.8) * 0.12;
      tail.rotation.x = flying ? -0.4 : Math.sin(t * 2) * 0.04;

      let lift = 0;
      if (flying) lift = 0.35 + Math.sin(t * 4) * 0.05;
      else if (flap >= 0) lift = hopCurve(flap) * 0.25;
      else if (hop >= 0) lift = hopCurve(hop) * 0.2;
      if (bob >= 0) lift += Math.abs(Math.sin(bob * Math.PI * 4)) * 0.03;
      rig.position.y = lift;
      rig.rotation.x = flying ? 0.5 : 0;
    }
  };
}

// ---------------------------------------------------------------- sledge
export function createSledge() {
  const part = maker(0x4a1a12);
  const group = new THREE.Group();
  part(new THREE.BoxGeometry(0.72, 0.07, 1.5), 0xc8202f, { pos: [0, 0.26, 0], outline: 0.03, parent: group });
  for (const z of [-0.5, 0, 0.5]) {
    part(new THREE.BoxGeometry(0.76, 0.025, 0.08), 0xffd447, { pos: [0, 0.305, z], outline: 0, parent: group });
  }
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.3 * s, 0.05, -0.8),
      new THREE.Vector3(0.3 * s, 0.03, 0.2),
      new THREE.Vector3(0.3 * s, 0.07, 0.75),
      new THREE.Vector3(0.3 * s, 0.25, 0.95),
      new THREE.Vector3(0.3 * s, 0.4, 0.85)
    ]);
    part(new THREE.TubeGeometry(curve, 30, 0.035, 8), 0xc5cfe0, { outline: 0, parent: group });
    for (const z of [-0.55, 0, 0.5]) {
      part(new THREE.BoxGeometry(0.05, 0.2, 0.05), 0x8a5520, { pos: [0.3 * s, 0.15, z], outline: 0, parent: group });
    }
  }
  group.traverse((o) => { o.castShadow = true; });
  return group;
}
