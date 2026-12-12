// Synthesised sound: a jingly "Good King Wenceslas" loop and short effects.

let ctx = null;
let master, musicBus, sfxBus;
let muted = false;
let musicOn = false;
let nextBeat = 0;
let step = 0;
let timer = null;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicBus = gain(0.28, master);
  sfxBus = gain(0.7, master);
}

export function pauseAudio() { if (ctx) ctx.suspend(); }

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

function gain(v, out) {
  const g = ctx.createGain();
  g.gain.value = v;
  if (out) g.connect(out);
  return g;
}

function tone(type, freq, t, dur, vol, out, glideTo) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  const g = gain(0, out);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(t, dur, vol, out, type = 'highpass', freq = 6000) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = gain(0, out);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const N = { D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74 };

// Good King Wenceslas (traditional) in G, 4/4: seventeen bars that loop.
const PHRASE = 'G4 G4 G4 A4  G4 G4 D4:2  E4 D4 E4 Fs4  G4:2 G4:2';
const MELODY = parse(`
  ${PHRASE} ${PHRASE}
  D5 C5 B4 A4  B4 A4 G4:2  E4 D4 E4 Fs4  G4:2 G4:2
  D4 D4 E4 Fs4  G4 G4 A4:2  D5 C5 B4 A4  G4:2 C5:2  G4:4
`);
// One chord root per bar (G, D or C).
const G = 43, D = 38, C = 36;
const ROOTS = [G, D, C, G, G, D, C, G, G, D, C, G, D, D, G, C, G];
const THIRD = { [G]: 4, [D]: 4, [C]: 4 };
const BEAT = 0.36;
const LOOP = ROOTS.length * 4;

function parse(s) {
  const out = [];
  let at = 0;
  for (const tok of s.trim().split(/\s+/)) {
    const [n, len] = tok.split(':');
    const d = len ? Number(len) : 1;
    out.push({ at, midi: N[n], d });
    at += d;
  }
  return out;
}

// A bright bell: a sine with a quick metallic overtone.
function bell(freq, t, vol, bus = musicBus, len = 0.9) {
  tone('sine', freq, t, len, vol, bus);
  tone('sine', freq * 3.01, t, 0.15, vol * 0.2, bus);
  tone('triangle', freq * 2, t, 0.35, vol * 0.14, bus);
}

function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) bell(mtof(n.midi + 12), t + (n.at - b) * BEAT, 0.24, musicBus, Math.min(1.4, n.d * BEAT + 0.3));
  }
  const root = ROOTS[Math.floor(b / 4)];
  if (b % 2 === 0) tone('triangle', mtof(root + 12), t, BEAT * 1.6, 0.3, musicBus);
  else {
    tone('sine', mtof(root + 24 + THIRD[root]), t, BEAT * 0.7, 0.06, musicBus);
    tone('sine', mtof(root + 24 + 7), t, BEAT * 0.7, 0.06, musicBus);
  }
  // Sleigh bells on the off-beats.
  noise(t + BEAT / 2, 0.07, 0.05, musicBus, 'highpass', 7500);
  if (b % 2) noise(t, 0.12, 0.07, musicBus, 'highpass', 6500);
}

export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  nextBeat = ctx.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => {
    while (nextBeat < ctx.currentTime + 0.5) {
      scheduleBeat(step++, nextBeat);
      nextBeat += BEAT;
    }
  }, 100);
}

const now = () => ctx.currentTime;

export const sfx = {
  throw() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.18, 0.25, sfxBus, 'bandpass', 1200);
    tone('sine', 300, t, 0.15, 0.05, sfxBus, 600);
  },
  // Soft crunch when a snowball hits snow.
  splat() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.16, 0.45, sfxBus, 'lowpass', 1400);
    tone('sine', 140, t, 0.08, 0.15, sfxBus, 80);
  },
  thud() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.12, 0.5, sfxBus, 'lowpass', 900);
    tone('sine', 220, t, 0.12, 0.3, sfxBus, 120);
  },
  hat() {
    if (!ctx) return;
    const t = now();
    tone('square', 500, t, 0.08, 0.08, sfxBus, 900);
    tone('sine', 700, t + 0.05, 0.3, 0.18, sfxBus, 1400);
  },
  wood() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.05, 0.5, sfxBus, 'bandpass', 2200);
    tone('triangle', 420, t, 0.1, 0.25, sfxBus, 260);
    noise(t + 0.18, 0.06, 0.3, sfxBus, 'bandpass', 1400);
  },
  pop() {
    if (!ctx) return;
    const t = now();
    tone('sine', 300, t, 0.1, 0.12, sfxBus, 700);
  },
  gift() {
    if (!ctx) return;
    const t = now();
    [79, 83, 86, 91].forEach((m, i) => bell(mtof(m), t + i * 0.06, 0.18, sfxBus, 0.6));
  },
  golden() {
    if (!ctx) return;
    const t = now();
    [84, 88, 91, 96, 100].forEach((m, i) => bell(mtof(m), t + 0.1 + i * 0.05, 0.14, sfxBus, 0.6));
  },
  combo(level) {
    if (!ctx) return;
    const t = now();
    [0, 4, 7].forEach((s, i) => bell(mtof(74 + level * 2 + s), t + i * 0.06, 0.16, sfxBus, 0.5));
  },
  squawk() {
    if (!ctx) return;
    const t = now();
    tone('sawtooth', 1500, t, 0.09, 0.1, sfxBus, 2300);
    tone('sawtooth', 2100, t + 0.1, 0.1, 0.08, sfxBus, 1400);
  },
  woof() {
    if (!ctx) return;
    const t = now();
    tone('sawtooth', 320, t, 0.14, 0.25, sfxBus, 160);
    noise(t, 0.1, 0.15, sfxBus, 'bandpass', 700);
  },
  tick() {
    if (!ctx) return;
    tone('square', 1200, now(), 0.05, 0.06, sfxBus);
  },
  whistle() {
    if (!ctx) return;
    const t = now();
    tone('sine', 1800, t, 0.5, 0.12, sfxBus, 1600);
    tone('sine', 2400, t, 0.5, 0.04, sfxBus, 2200);
  },
  roundDone() {
    if (!ctx) return;
    const t = now();
    [67, 71, 74, 79, 83, 86].forEach((m, i) => bell(mtof(m), t + i * 0.1, 0.22, sfxBus));
  },
  star(i) {
    if (!ctx) return;
    bell(mtof(84 + i * 4), now(), 0.25, sfxBus);
  }
};
