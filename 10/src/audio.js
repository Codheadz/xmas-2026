// Synthesised sound: a music-box "O Christmas Tree" loop and short effects.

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
  musicBus = gain(0.32, master);
  sfxBus = gain(0.7, master);
}

export function pauseAudio() {
  if (ctx) ctx.suspend();
}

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
const N = { C4: 60, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72, D5: 74 };

// O Christmas Tree (traditional) in F, 3/4: twelve bars that loop. The
// pickup notes sit on the last beat of bars 4, 8 and 12.
const MELODY = parse(`
  F4:.75 F4:.25 F4:1.5 G4:.5  A4:.75 A4:.25 A4:1.5 A4:.5  G4:.5 A4:.5 Bb4 E4  G4 F4 C5
  C5:.5 A4:.5 D5:1.5 C5:.5  C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5  Bb4:.5 G4:.5 C5:1.5 Bb4:.5  Bb4:.5 A4:.5 A4 C4
  F4:.75 F4:.25 F4:1.5 G4:.5  A4:.75 A4:.25 A4:1.5 A4:.5  G4:.5 A4:.5 Bb4 E4  G4 F4 C4
`);
// One chord root per bar: F F C F | F Bb C F | F F C F
const ROOTS = [41, 41, 36, 41, 41, 34, 36, 41, 41, 41, 36, 41];
const BEAT = 0.42;
const LOOP = 36;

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

// A music-box tine: a bright sine with a quick metallic overtone.
function tine(freq, t, vol, bus = musicBus) {
  tone('sine', freq, t, 1.1, vol, bus);
  tone('sine', freq * 4.02, t, 0.12, vol * 0.18, bus);
  tone('triangle', freq * 2, t, 0.4, vol * 0.12, bus);
}

function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) tine(mtof(n.midi + 12), t + (n.at - b) * BEAT, 0.26);
  }
  const root = ROOTS[Math.floor(b / 3)];
  if (b % 3 === 0) tone('triangle', mtof(root + 12), t, BEAT * 2.5, 0.32, musicBus);
  else {
    tone('sine', mtof(root + 24 + 4), t, BEAT * 0.8, 0.07, musicBus);
    tone('sine', mtof(root + 24 + 7), t, BEAT * 0.8, 0.07, musicBus);
  }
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

export function stopMusic() {
  musicOn = false;
  clearInterval(timer);
}

const now = () => ctx.currentTime;

export const sfx = {
  // A wooden click and a little creak as a door swings open.
  open() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.05, 0.35, sfxBus, 'bandpass', 1800);
    tone('triangle', 520, t + 0.03, 0.22, 0.06, sfxBus, 760);
  },
  shut() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.08, 0.4, sfxBus, 'lowpass', 900);
    tone('sine', 180, t, 0.1, 0.25, sfxBus, 110);
  },
  // Rising chime, higher with each pair in a row.
  match(streak = 1) {
    if (!ctx) return;
    const t = now();
    const base = 72 + Math.min(streak - 1, 6) * 2;
    [0, 4, 7, 12].forEach((s, i) => tine(mtof(base + s), t + i * 0.07, 0.22, sfxBus));
  },
  golden() {
    if (!ctx) return;
    const t = now();
    [84, 88, 91, 96, 100, 103].forEach((m, i) => tine(mtof(m), t + 0.25 + i * 0.06, 0.16, sfxBus));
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
  peek() {
    if (!ctx) return;
    const t = now();
    [79, 83, 86, 91].forEach((m, i) => tone('sine', mtof(m), t + i * 0.04, 0.5, 0.1, sfxBus));
  },
  roundDone() {
    if (!ctx) return;
    const t = now();
    [65, 69, 72, 77, 81, 84].forEach((m, i) => tine(mtof(m), t + i * 0.11, 0.24, sfxBus));
  },
  star(i) {
    if (!ctx) return;
    tine(mtof(84 + i * 4), now(), 0.25, sfxBus);
  }
};
