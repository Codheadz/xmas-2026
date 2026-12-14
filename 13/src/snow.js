// The snow lying on the garden: a grid of depths drawn into a small texture.
// Rolling the ball over a cell scoops its snow up (the ball grows by that much)
// and leaves trampled grass behind.
import * as THREE from 'three';

export const RES = 8;            // cells per world unit

const GRASS = [104, 138, 82];
const MUD = [128, 128, 96];
const SNOW = [247, 250, 255];
const SHADE = [214, 226, 244];
const PATH = [170, 160, 146];

function hash(i) {
  let h = (i * 374761393) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// depthFn(x, z) gives the starting depth (0 = bare, 1 = normal, up to ~1.5
// for drifts). baseFn(x, z) can return 'path' for paving under the snow.
export function createSnow(W, D, depthFn, baseFn = () => 'grass') {
  const nx = W * RES, nz = D * RES;
  const depth = new Float32Array(nx * nz);
  const base = new Uint8Array(nx * nz);
  const tone = new Float32Array(nx * nz);
  const data = new Uint8Array(nx * nz * 4);
  const cellX = (i) => -W / 2 + (i + 0.5) / RES;
  const cellZ = (j) => D / 2 - (j + 0.5) / RES;

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const x = cellX(i), z = cellZ(j);
      base[k] = baseFn(x, z) === 'path' ? 1 : 0;
      depth[k] = base[k] ? 0 : Math.max(0, depthFn(x, z));
      // Soft blue shading in big gentle drifts, not per-pixel speckle.
      tone[k] = 0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 1.5) * Math.cos(z * 1.1 - x * 0.3);
      paint(k);
    }
  }

  function paint(k) {
    const n = hash(k);
    const d = depth[k];
    const ground = base[k] ? PATH : n < 0.25 ? MUD : GRASS;
    const s = Math.min(1, d * 1.3);
    const sh = Math.max(0, tone[k] * 0.55 - Math.max(0, d - 1) * 0.8);
    for (let c = 0; c < 3; c++) {
      const top = SNOW[c] + (SHADE[c] - SNOW[c]) * sh + (n - 0.5) * 4;
      const g = ground[c] + (n - 0.5) * 18;
      // Bare cells keep a dusting of slush so the trail doesn't look like a hole.
      const v = g + (top - g) * (d > 0 ? s : 0.18 + n * 0.12);
      data[k * 4 + c] = Math.max(0, Math.min(255, v));
    }
    data[k * 4 + 3] = 255;
  }

  const texture = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.001;

  let dirty = false;
  const cellArea = 1 / (RES * RES);

  return {
    mesh,
    texture,
    // Scoop up everything inside the circle; returns the amount picked up
    // (depth × area).
    scoop(x, z, rad) {
      const i0 = Math.max(0, Math.floor((x - rad + W / 2) * RES));
      const i1 = Math.min(nx - 1, Math.floor((x + rad + W / 2) * RES));
      const j0 = Math.max(0, Math.floor((D / 2 - z - rad) * RES));
      const j1 = Math.min(nz - 1, Math.floor((D / 2 - z + rad) * RES));
      let got = 0;
      const r2 = rad * rad, inner2 = r2 * 0.6;
      for (let j = j0; j <= j1; j++) {
        const dz = cellZ(j) - z;
        for (let i = i0; i <= i1; i++) {
          const dx = cellX(i) - x;
          const d2 = dx * dx + dz * dz;
          if (d2 > r2) continue;
          const k = j * nx + i;
          if (depth[k] <= 0) continue;
          // Clear the middle; only thin the rim, so trails have soft edges.
          const f = d2 < inner2 ? 1 : 0.35;
          const take = depth[k] * f;
          got += take;
          depth[k] = depth[k] - take < 0.04 ? 0 : depth[k] - take;
          paint(k);
          dirty = true;
        }
      }
      return got * cellArea;
    },
    // Fraction of the circle that still has snow on it (0..1).
    cover(x, z, rad) {
      let n = 0, s = 0;
      for (let a = 0; a < 8; a++) {
        const px = x + Math.cos(a * 0.785) * rad * 0.6, pz = z + Math.sin(a * 0.785) * rad * 0.6;
        const i = Math.floor((px + W / 2) * RES), j = Math.floor((D / 2 - pz) * RES);
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        n++;
        if (depth[j * nx + i] > 0) s++;
      }
      return n ? s / n : 0;
    },
    total() { let t = 0; for (let k = 0; k < depth.length; k++) t += depth[k]; return t * cellArea; },
    update() { if (dirty) { texture.needsUpdate = true; dirty = false; } },
    dispose() { texture.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
  };
}
