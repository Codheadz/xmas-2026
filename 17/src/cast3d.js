// The story's own cast, built like the mascots in mascots3d.js: simple shapes,
// toon shading and an outline. Each builder returns { group, update(t), play(name, t), set(name, on) }.
//
//   createWeasel('rummage')  tall, thin weasel: green striped jumper, bobble hat
//   createWeasel('snatch')   short, round weasel: red striped jumper, flat cap, swag sack
//   createOwl()              the owl constable: navy tunic, helmet, notebook
import * as THREE from 'three';
import { maker, toon, SPHERE } from './mascots3d.js';

const ramp = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

/** A toon material with a canvas texture drawn by draw(ctx, w, h). */
export function toonTex(w, h, draw, { repeat } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  if (repeat) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(...repeat); }
  return new THREE.MeshToonMaterial({ map, gradientMap: ramp });
}

const stripes = (a, b, n = 6) => toonTex(16, 256, (c, w, h) => {
  for (let i = 0; i < n * 2; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(0, (i * h) / (n * 2), w, h / (n * 2) + 1); }
});

/** Like maker(), but the mesh uses a ready-made material (e.g. a textured one). */
function texPart(part, mat) {
  return (geo, opts) => { const m = part(geo, 0xffffff, opts); m.material = mat; return m; };
}

function pivot(parent, pos = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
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
const ease = (p) => p * p * (3 - 2 * p);

const STAR = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).center();
})();
export { STAR };

/** Little stars that circle a head when dazed. */
function dizzyStars(parent, part, y) {
  const ring = pivot(parent, [0, y, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    part(STAR, 0xffd447, { pos: [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], scale: [0.045, 0.045, 0.045], outline: 0.1, parent: ring });
  }
  ring.visible = false;
  return ring;
}

// ---------------------------------------------------------------- weasels
export function createWeasel(kind = 'rummage') {
  const tall = kind === 'rummage';
  const part = maker(0x2e1a0e);
  const FUR = 0xa8683a, CREAM = 0xf6e4c0, DARK = 0x6b3d1f, MASK = 0x2b1a14, PINK = 0xe89a9a;
  const jumper = tall ? stripes('#2f7d4a', '#f2ecd9', 7) : stripes('#c8202f', '#2b2b38', 5);
  const sleeve = tall ? stripes('#2f7d4a', '#f2ecd9', 4) : stripes('#c8202f', '#2b2b38', 3);
  const jp = texPart(part, jumper), sp = texPart(part, sleeve);

  // tall: long and thin; short: round and tubby
  const W = tall ? 0.78 : 1.18, H = tall ? 1.3 : 0.88;
  const legLen = tall ? 0.3 : 0.2;

  const group = new THREE.Group();
  const rig = pivot(group);          // whole body: hops, falls
  const hips = pivot(rig, [0, legLen + 0.06, 0]);

  const legs = [-1, 1].map((s) => {
    const hip = pivot(hips, [0.08 * W * s, 0, 0]);
    part(new THREE.CapsuleGeometry(0.055, legLen, 4, 10), FUR, { pos: [0, -legLen / 2 - 0.02, 0], parent: hip });
    part(SPHERE, DARK, { pos: [0, -legLen - 0.05, 0.05], scale: [0.07, 0.04, 0.11], parent: hip });
    return hip;
  });

  const torso = pivot(hips, [0, 0, 0]);
  const bodyR = 0.19 * W, bodyL = 0.32 * H;
  jp(new THREE.CapsuleGeometry(bodyR, bodyL, 6, 16), { pos: [0, bodyR + bodyL / 2 - 0.04, 0], parent: torso });
  part(new THREE.TorusGeometry(bodyR * 0.98, 0.035, 8, 24), tall ? 0x235f38 : 0x9e1622,
    { pos: [0, 0.02, 0], rot: [Math.PI / 2, 0, 0], outline: 0, parent: torso });
  const top = bodyR * 2 + bodyL - 0.06;
  part(SPHERE, FUR, { pos: [0, top + 0.02, 0.01], scale: [0.1, 0.09, 0.1], parent: torso });

  // arms
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, [(bodyR + 0.02) * s, top - 0.1, 0.02]);
    sp(new THREE.CapsuleGeometry(0.05, 0.2 * H, 4, 10), { pos: [0.02 * s, -0.13 * H, 0], rot: [0, 0, 0.12 * s], parent: sh });
    part(SPHERE, FUR, { pos: [0.04 * s, -0.27 * H, 0.01], scale: [0.06, 0.06, 0.06], parent: sh });
    return sh;
  });

  // head: a long weasel face with a burglar's mask
  const head = pivot(torso, [0, top + 0.17, 0.03]);
  part(SPHERE, FUR, { scale: [0.16, 0.14, 0.16], parent: head });
  part(SPHERE, FUR, { pos: [0, -0.03, 0.13], scale: [0.09, 0.075, 0.12], parent: head });
  part(SPHERE, CREAM, { pos: [0, -0.07, 0.12], scale: [0.1, 0.055, 0.12], outline: 0.03, parent: head });
  part(SPHERE, 0x1b1110, { pos: [0, -0.01, 0.25], scale: [0.035, 0.028, 0.025], outline: 0, parent: head });
  part(SPHERE, MASK, { pos: [0, 0.035, 0.07], scale: [0.165, 0.05, 0.11], outline: 0.02, parent: head });
  const lids = [];
  for (const s of [-1, 1]) {
    part(SPHERE, 0xffffff, { pos: [0.065 * s, 0.04, 0.135], scale: [0.038, 0.038, 0.03], outline: 0.1, parent: head });
    part(SPHERE, 0x1b120d, { pos: [0.07 * s, 0.04, 0.16], scale: [0.02, 0.022, 0.012], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.076 * s, 0.05, 0.168], scale: [0.006, 0.006, 0.004], outline: 0, parent: head });
    const lid = part(SPHERE, FUR, { pos: [0.065 * s, 0.04, 0.135], scale: [0.041, 0.041, 0.033], outline: 0, parent: head });
    lid.visible = false; lids.push(lid);
    // ears
    part(SPHERE, FUR, { pos: [0.11 * s, 0.1, -0.03], scale: [0.055, 0.05, 0.025], parent: head });
    part(SPHERE, PINK, { pos: [0.112 * s, 0.098, -0.01], scale: [0.035, 0.032, 0.012], outline: 0, parent: head });
    // whiskers
    for (const k of [-1, 0, 1]) {
      part(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), 0x2b1a14,
        { pos: [0.1 * s, -0.025 + k * 0.012, 0.2], rot: [0, 0, Math.PI / 2 + k * 0.15 * s], outline: 0, parent: head });
    }
  }
  // a cheeky grin
  part(new THREE.TorusGeometry(0.035, 0.007, 4, 12, Math.PI), 0x3a1f16,
    { pos: [0, -0.085, 0.215], rot: [0.2, 0, Math.PI], outline: 0, parent: head });

  // hats
  if (tall) {
    const hat = pivot(head, [0, 0.09, -0.01]);
    hat.rotation.set(-0.15, 0, 0.12);
    part(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xe3a72f, { scale: [0.15, 0.15, 0.15], parent: hat });
    part(new THREE.TorusGeometry(0.145, 0.035, 8, 24), 0xc78a1f, { rot: [Math.PI / 2, 0, 0], outline: 0.05, parent: hat });
    part(SPHERE, 0xf2ecd9, { pos: [0, 0.17, 0], scale: [0.055, 0.055, 0.055], parent: hat });
  } else {
    const hat = pivot(head, [0, 0.1, -0.01]);
    hat.rotation.set(-0.12, 0, -0.08);
    part(new THREE.CylinderGeometry(0.15, 0.16, 0.06, 20), 0x6d6a60, { parent: hat });
    part(SPHERE, 0x6d6a60, { pos: [0, 0.03, 0.02], scale: [0.15, 0.04, 0.16], parent: hat });
    part(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 20, 1, false, -Math.PI / 2, Math.PI), 0x56534a,
      { pos: [0, -0.02, 0.12], rot: [0.12, 0, 0], parent: hat });
  }

  // tail: a chain of segments that curls up behind
  const tail = [];
  let seg = pivot(hips, [0, 0.04, -bodyR + 0.02]);
  seg.rotation.x = -2.1;
  for (let i = 0; i < 4; i++) {
    const len = 0.13;
    part(new THREE.CapsuleGeometry(0.045 - i * 0.004, len, 4, 8), i === 3 ? MASK : FUR, { pos: [0, len / 2, 0], parent: seg });
    tail.push(seg);
    seg = pivot(seg, [0, len, 0]);
  }

  // Snatch carries the swag sack
  let sack = null;
  if (!tall) {
    sack = pivot(torso, [0.05, top - 0.02, -0.2]);
    part(SPHERE, 0xc9a26a, { pos: [0.05, 0.05, -0.1], scale: [0.24, 0.27, 0.2], parent: sack });
    part(new THREE.ConeGeometry(0.06, 0.12, 10), 0xc9a26a, { pos: [-0.05, 0.28, -0.04], rot: [0.3, 0, 0.5], parent: sack });
    part(new THREE.TorusGeometry(0.05, 0.015, 6, 12), 0x6b4a2a, { pos: [-0.03, 0.24, -0.05], rot: [Math.PI / 2, 0.4, 0], outline: 0, parent: sack });
    // a big dollar-free patch and a sneaky gift poking out
    part(new THREE.BoxGeometry(0.1, 0.1, 0.02), 0x8f6f45, { pos: [0.12, 0.0, 0.1], rot: [0, 0.4, 0.2], outline: 0.05, parent: sack });
  }

  // trap results: tinsel wound round the body, and a lump of snow on the head
  const tinsel = pivot(torso);
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const p = i / 80, a = p * Math.PI * 9;
    pts.push(new THREE.Vector3(Math.cos(a) * (bodyR + 0.06), -0.05 + p * (top + 0.02), Math.sin(a) * (bodyR + 0.06)));
  }
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.03, 5), 0xf3c94a, { outline: 0.15, parent: tinsel });
  for (let i = 0; i < 8; i++) part(SPHERE, [0xc8202f, 0x2f7fc4, 0xffd447][i % 3], { pos: pts[i * 10 + 5].toArray(), scale: [0.035, 0.035, 0.035], outline: 0.1, parent: tinsel });
  tinsel.visible = false;
  const snowLump = pivot(head, [0, 0.12, 0]);
  part(SPHERE, 0xf7faff, { pos: [0, 0.06, 0], scale: [0.24, 0.17, 0.22], parent: snowLump });
  for (const [x, z] of [[0.17, 0.05], [-0.15, 0.08], [0.02, 0.18], [-0.05, -0.16]]) part(SPHERE, 0xf7faff, { pos: [x, -0.05, z], scale: [0.08, 0.1, 0.08], parent: snowLump });
  snowLump.visible = false;

  const dizzy = dizzyStars(head, part, tall ? 0.42 : 0.4);
  const clock = timers();
  const state = { sneak: false, run: false, dizzy: false, sack: !!sack, look: 0, tangled: false, snowy: false, spin: false };

  return {
    group, head,
    play(name, t) { clock.play(name, { slip: 1.6, jump: 0.8, talk: 0.9, blink: 0.18, shiver: 0.8 }[name] ?? 1, t); },
    set(name, on) { state[name] = on; if (name === 'sack' && sack) sack.visible = on; },
    update(t) {
      const slip = clock.progress('slip', t), jump = clock.progress('jump', t);
      const talk = clock.progress('talk', t), shiver = clock.progress('shiver', t);
      let blink = clock.progress('blink', t);
      if (blink < 0 && Math.sin(t * 0.7 + (tall ? 0 : 2)) > 0.997) clock.play('blink', 0.18, t), blink = 0;
      lids.forEach((l) => { l.visible = blink >= 0; });

      // base pose
      let hipY = legLen + 0.06, lean = 0, rigRot = 0, lift = 0;
      let armX = [0, 0], armZ = [0.15, -0.15], legX = [0, 0];
      head.rotation.set(Math.sin(t * 1.1) * 0.04, Math.sin(t * 0.6) * 0.25 + state.look, Math.sin(t * 0.9) * 0.05);
      torso.scale.y = 1 + Math.sin(t * 2.4) * 0.015;
      tail.forEach((s, i) => { s.rotation.z = Math.sin(t * 2 - i * 0.7) * 0.18; if (i) s.rotation.x = 0.45; });

      if (state.sneak) {
        // tiptoe: crouch, paws up front, big slow steps
        const c = t * 4.2;
        hipY -= 0.05; lean = 0.32;
        legX = [Math.sin(c) * 0.55 - 0.15, Math.sin(c + Math.PI) * 0.55 - 0.15];
        lift = Math.abs(Math.sin(c)) * 0.04;
        armX = [-1.2 + Math.sin(c) * 0.1, -1.2 - Math.sin(c) * 0.1]; armZ = [0.35, -0.35];
        head.rotation.y = Math.sin(t * 1.6) * 0.5;
      } else if (state.run) {
        const c = t * 16;
        lean = 0.35; legX = [Math.sin(c) * 0.9, -Math.sin(c) * 0.9];
        lift = Math.abs(Math.sin(c)) * 0.06;
        armX = [-Math.sin(c) * 0.9, Math.sin(c) * 0.9];
      }
      if (talk >= 0) { head.rotation.x += Math.sin(talk * Math.PI * 4) * 0.12; armZ[0] = 0.15 + bump(talk) * 0.9; armX[0] = -bump(talk) * 0.6; }
      if (jump >= 0) {
        // startled: leaps up, arms and tail straight up
        lift = bump(jump) * 0.45; armZ = [0.15 + bump(jump) * 2.4, -0.15 - bump(jump) * 2.4];
        tail.forEach((s, i) => { if (i) s.rotation.x = 0.45 - bump(jump) * 0.45; });
        legX = [bump(jump) * 0.5, -bump(jump) * 0.5];
      }
      if (slip >= 0) {
        // feet fly forward, lands flat on its back, then sits up
        const fall = slip < 0.3 ? ease(slip / 0.3) : slip < 0.75 ? 1 : 1 - ease((slip - 0.75) / 0.25);
        rigRot = -fall * 1.45;
        lift = (slip < 0.3 ? bump(slip / 0.3) * 0.35 : 0) + fall * 0.12;
        legX = [-fall * 1.2, -fall * 0.9];
        armZ = [0.15 + fall * 1.6, -0.15 - fall * 1.6];
      }
      if (shiver >= 0) group.position.x += Math.sin(t * 90) * 0.003;

      hips.position.y = hipY;
      torso.rotation.x = lean;
      rig.rotation.x = rigRot;
      rig.position.y = lift;
      legs.forEach((l, i) => { l.rotation.x = legX[i]; });
      arms.forEach((a, i) => { a.rotation.x = armX[i]; a.rotation.z = armZ[i]; });
      if (state.tangled) { arms.forEach((a, i) => { a.rotation.set(0, 0, i ? -0.05 : 0.05); }); legs.forEach((l) => { l.rotation.x = 0; }); }
      if (state.spin) rig.rotation.y = t * 14; else rig.rotation.y = 0;
      tinsel.visible = state.tangled; snowLump.visible = state.snowy;
      dizzy.visible = state.dizzy;
      if (state.dizzy) { dizzy.rotation.y = t * 5; head.rotation.z = Math.sin(t * 6) * 0.15; }
    }
  };
}

// ---------------------------------------------------------------- owl constable
export function createOwl() {
  const part = maker(0x2c2016);
  const BROWN = 0x8c6b4a, LIGHT = 0xe8d5b5, NAVY = 0x1f2b55, SILVER = 0xd7dde6;

  const group = new THREE.Group();
  const rig = pivot(group);

  // feet
  for (const s of [-1, 1]) {
    for (const a of [-0.4, 0, 0.4]) {
      part(new THREE.CapsuleGeometry(0.02, 0.06, 3, 6), 0xe59a2b,
        { pos: [0.1 * s + Math.sin(a) * 0.05, 0.03, 0.06 + Math.cos(a) * 0.03], rot: [Math.PI / 2, 0, -a], outline: 0.1, parent: rig });
    }
  }
  // tunic body
  part(SPHERE, NAVY, { pos: [0, 0.4, 0], scale: [0.32, 0.37, 0.29], parent: rig });
  part(new THREE.TorusGeometry(0.31, 0.03, 8, 28), 0x14182a, { pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.93, 1], outline: 0, parent: rig });
  part(new THREE.BoxGeometry(0.07, 0.06, 0.03), SILVER, { pos: [0, 0.32, 0.285], outline: 0.08, parent: rig });
  for (const y of [0.46, 0.56, 0.64]) part(SPHERE, SILVER, { pos: [0, y, 0.285 - (y - 0.46) * 0.35], scale: [0.022, 0.022, 0.015], outline: 0.1, parent: rig });
  // feathery chest showing at the collar
  part(SPHERE, LIGHT, { pos: [0, 0.66, 0.15], scale: [0.14, 0.1, 0.09], outline: 0.03, parent: rig });

  const wings = [-1, 1].map((s) => {
    const sh = pivot(rig, [0.3 * s, 0.56, -0.02]);
    part(SPHERE, NAVY, { pos: [0.02 * s, -0.15, 0], rot: [0, 0, 0.12 * s], scale: [0.07, 0.2, 0.15], parent: sh });
    part(SPHERE, BROWN, { pos: [0.03 * s, -0.33, 0.0], rot: [0, 0, 0.12 * s], scale: [0.05, 0.08, 0.11], parent: sh });
    return sh;
  });
  // notebook in the right wing
  const book = pivot(wings[1], [0.02, -0.34, 0.12]);
  part(new THREE.BoxGeometry(0.12, 0.16, 0.02), 0x2d2d2d, { rot: [-0.4, -0.5, 0], outline: 0.05, parent: book });
  part(new THREE.BoxGeometry(0.105, 0.145, 0.022), 0xfaf6ea, { pos: [0, 0, 0.003], rot: [-0.4, -0.5, 0], outline: 0, parent: book });

  // head
  const head = pivot(rig, [0, 0.9, 0]);
  part(SPHERE, BROWN, { scale: [0.27, 0.24, 0.25], parent: head });
  const lids = [];
  for (const s of [-1, 1]) {
    part(SPHERE, LIGHT, { pos: [0.1 * s, -0.01, 0.17], scale: [0.12, 0.12, 0.06], outline: 0.03, parent: head });
    part(SPHERE, 0xf3b51f, { pos: [0.1 * s, 0.0, 0.215], scale: [0.065, 0.065, 0.03], outline: 0.08, parent: head });
    part(SPHERE, 0x120c08, { pos: [0.1 * s, 0.0, 0.24], scale: [0.035, 0.035, 0.012], outline: 0, parent: head });
    part(SPHERE, 0xffffff, { pos: [0.11 * s, 0.015, 0.25], scale: [0.01, 0.01, 0.005], outline: 0, parent: head });
    const lid = part(SPHERE, BROWN, { pos: [0.1 * s, 0.0, 0.215], scale: [0.068, 0.068, 0.034], outline: 0, parent: head });
    lid.visible = false; lids.push(lid);
    // eyebrows: a stern constable look
    part(SPHERE, 0x5e4630, { pos: [0.1 * s, 0.08, 0.215], rot: [0, 0, 0.3 * s], scale: [0.07, 0.015, 0.02], outline: 0, parent: head });
    // ear tufts
    part(new THREE.ConeGeometry(0.04, 0.12, 8), BROWN, { pos: [0.19 * s, 0.16, -0.02], rot: [0, 0, -0.45 * s], parent: head });
  }
  part(new THREE.ConeGeometry(0.03, 0.09, 10), 0xd8a03a, { pos: [0, -0.07, 0.24], rot: [Math.PI + 0.35, 0, 0], outline: 0.1, parent: head });

  // the helmet
  const helmet = pivot(head, [0, 0.17, -0.02]);
  helmet.rotation.x = -0.1;
  part(SPHERE, NAVY, { pos: [0, 0.1, 0], scale: [0.2, 0.25, 0.22], parent: helmet });
  part(new THREE.TorusGeometry(0.2, 0.03, 8, 28), NAVY, { pos: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1.08, 1], parent: helmet });
  part(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 12), SILVER, { pos: [0, 0.36, 0], outline: 0.08, parent: helmet });
  part(SPHERE, SILVER, { pos: [0, 0.39, 0], scale: [0.04, 0.03, 0.04], outline: 0.08, parent: helmet });
  part(STAR, SILVER, { pos: [0, 0.12, 0.215], rot: [-0.2, 0, 0], scale: [0.06, 0.06, 0.06], outline: 0.08, parent: helmet });
  part(SPHERE, 0xf3c94a, { pos: [0, 0.12, 0.235], scale: [0.02, 0.02, 0.01], outline: 0, parent: helmet });

  const clock = timers();
  const state = { write: false, fly: false };

  return {
    group, head,
    play(name, t) { clock.play(name, { hop: 0.55, flap: 1.2, turn: 1.6, blink: 0.2, nod: 0.9 }[name] ?? 1, t); },
    set(name, on) { state[name] = on; },
    update(t) {
      const hop = clock.progress('hop', t), flap = clock.progress('flap', t), turn = clock.progress('turn', t), nod = clock.progress('nod', t);
      let blink = clock.progress('blink', t);
      if (blink < 0 && Math.sin(t * 0.5 + 1) > 0.996) clock.play('blink', 0.2, t), blink = 0;
      lids.forEach((l) => { l.visible = blink >= 0; });

      head.rotation.set(Math.sin(t * 0.8) * 0.03, 0, Math.sin(t * 0.7) * 0.06);
      if (turn >= 0) head.rotation.y = Math.sin(turn * Math.PI * 2) * 1.6 * bump(turn);  // the famous owl swivel
      if (nod >= 0) head.rotation.x = Math.sin(nod * Math.PI * 3) * 0.2;
      rig.scale.y = 1 + Math.sin(t * 2) * 0.01;

      let wing = 0, lift = 0;
      if (state.fly || flap >= 0) { wing = 0.6 + Math.sin(t * 20) * 0.9; lift = state.fly ? 0.3 + Math.sin(t * 4) * 0.05 : bump(flap) * 0.2; }
      else if (hop >= 0) { lift = bump(hop) * 0.2; wing = bump(hop) * 0.5; }
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * wing; });
      if (state.write) { wings[0].rotation.x = -0.9 + Math.sin(t * 9) * 0.1; wings[1].rotation.x = -0.6; head.rotation.x = 0.25; }
      else { wings[0].rotation.x = 0; wings[1].rotation.x = 0; }
      rig.position.y = lift;
    }
  };
}

export { toon };
