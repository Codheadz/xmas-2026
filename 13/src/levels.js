// The three gardens. Coordinates are in world units; the garden runs from
// −W/2..W/2 in x and −D/2 (back, by the house) to D/2 (front, by the camera).
// sizes: the [smallest, largest] radius that counts for each ball, bottom
// first. snow(x, z) gives the starting snow depth there.

const wave = (x, z, a, b) => Math.sin(x * a + z * b * 0.7) * Math.cos(z * a * 0.8 - x * b * 0.5);

export const GARDENS = [
  {
    name: 'Front Garden',
    tip: 'Roll the big bottom ball first. Watch the size bar, then roll it to the yellow ring!',
    W: 22, D: 22,
    time: 100,
    house: 0xc8655a,
    site: [0, 6.8],
    start: [0, 4],
    sizes: [[0.9, 1.1], [0.62, 0.78], [0.4, 0.52]],
    trees: [[-7.5, -6.5, 1.3], [7.8, -5.5, 1.5], [-8.2, 3.5, 1.2], [7, 4.5, 1.1], [3.5, -2.5, 1.0]],
    rocks: [[-3.5, 0.5, 1.1], [5.5, -0.5, 0.9]],
    bushes: [[-3.2, -9.8, 1.1], [3.2, -9.8, 1.1], [-9.5, -1, 1], [9.5, 1, 1]],
    items: [[-6, -2, 'cane'], [6, -8, 'gift'], [-2, -7, 'gift'], [8.5, 8, 'cane'], [-8.5, 8.5, 'gift']],
    snow: (x, z) => 0.9 + 0.15 * wave(x, z, 0.5, 0.7),
    // A cleared path from the front door: rolling here doesn't pick up snow.
    base: (x, z) => (Math.abs(x) < 0.7 && z < 5.2 ? 'path' : 'grass')
  },
  {
    name: 'Back Garden',
    tip: 'Hedges! The gate to the ring is narrow, so the bottom ball must not get too big.',
    W: 22, D: 22,
    time: 100,
    house: 0x6f8fc0,
    site: [0, 7.4],
    start: [0, 2.6],
    sizes: [[0.85, 1.05], [0.6, 0.75], [0.4, 0.5]],
    trees: [[-8, -7.5, 1.4], [8.4, -7, 1.2], [-1.5, -3.5, 1.1]],
    rocks: [[6.5, 2, 1.2], [-6.5, 0.5, 1]],
    bushes: [[-9.3, 9.3, 1], [9.3, 9.3, 1], [5.6, -3.2, 1.1]],
    hedges: [
      [-4.6, 4.6, -1.35, 4.6], [1.35, 4.6, 4.6, 4.6], [-4.6, 4.6, -4.6, 10.6], [4.6, 4.6, 4.6, 10.6],
      [-10.6, -1, -6, -1], [-2.2, -1, 2.6, -1]
    ],
    items: [[-8.5, -4, 'cane'], [0.5, -6.5, 'gift'], [8.6, 5.5, 'gift'], [-8, 6.5, 'cane'], [4.5, -8.6, 'cane'], [0, 9.3, 'gift']],
    // Patchy: deep drifts and thin bits. Hardly any inside the hedged yard.
    snow: (x, z) => {
      if (Math.abs(x) < 4.4 && z > 4.6) return 0.15;
      return 0.75 + 0.45 * wave(x, z, 0.42, 0.55);
    },
    base: () => 'grass'
  },
  {
    name: 'Village Green',
    tip: 'Big snowman! The pond is slippery with no snow on it. Deep drifts in the corners grow your ball fast.',
    W: 24, D: 24,
    time: 120,
    house: 0xd9b45a,
    site: [0, 8.2],
    start: [0, 5.2],
    sizes: [[1.05, 1.28], [0.72, 0.9], [0.46, 0.58]],
    pond: { x: 0, z: -1.5, rx: 5, rz: 3.2 },
    trees: [[-9.5, -8.5, 1.5], [9.5, -8.5, 1.5], [-6.8, 2.2, 1.1], [7, 1.6, 1.2], [-3.2, -8, 1], [3.8, -7.4, 1.1]],
    rocks: [[-2.5, 4, 1], [6.5, 5.6, 1.2], [-6.5, -4.6, 1]],
    bushes: [[-10.3, 3.5, 1.1], [10.3, 4.5, 1.1], [-3.5, 10.5, 1], [3.5, 10.5, 1]],
    items: [[-9, -4, 'gift'], [9, -3.5, 'cane'], [0, -6.5, 'gift'], [-9, 8.5, 'cane'], [9, 9, 'gift'], [0, 2.8, 'cane']],
    snow: (x, z) => {
      const corner = Math.max(0, (Math.abs(x) + Math.abs(z) - 13) / 7);
      return 0.7 + corner * 0.9 + 0.12 * wave(x, z, 0.6, 0.8);
    },
    base: () => 'grass'
  }
];
