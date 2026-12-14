// Synthesised sound: a bouncy plucked "Joy to the World" loop and short
// effects for rolling snow, bumps, pick-ups and stacking. Nothing is loaded
// from files.

let ctx = null;
let master, musicBus, sfxBus;
let muted = false;
let musicOn = false;
let nextBeat = 0;
let step = 0;
let rollGain = null, rollFilter = null;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window['webkitAudioContext'];
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicBus = gain(0.24, master);
  sfxBus = gain(0.7, master);
  // The crunch of the rolling ball: one looping noise whose volume follows speed.
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  rollFilter = ctx.createBiquadFilter();
  rollFilter.type = 'bandpass';
  rollFilter.frequency.value = 900;
  rollFilter.Q.value = 0.8;
  rollGain = gain(0, sfxBus);
  src.connect(rollFilter).connect(rollGain);
  src.start();
}

export function pauseAudio() { if (ctx) ctx.suspend(); }

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

// level 0..1 (speed), snowy: true while picking up fresh snow (deeper crunch).
export function setRoll(level, snowy) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rollGain.gain.setTargetAtTime(level * (snowy ? 0.32 : 0.12), t, 0.06);
  rollFilter.frequency.setTargetAtTime(snowy ? 700 + level * 500 : 1800, t, 0.1);
}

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
function noiseBuffer() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function noise(t, dur, vol, out, type = 'highpass', freq = 6000, sweepTo) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = gain(0, out);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const N = { D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, Cs5: 73, D5: 74 };

// Joy to the World (Antioch, traditional) in D, two beats a bar, 19 bars.
const MELODY = parse(`
  D5 Cs5:0.75 B4:0.25  A4:1.5 G4:0.5  Fs4 E4  D4:1.5 A4:0.5
  B4:1.5 B4:0.5  Cs5:1.5 Cs5:0.5  D5:1.5 D5:0.5
  D5:0.5 Cs5:0.5 B4:0.5 A4:0.5  A4:0.75 G4:0.25 Fs4:0.5 D5:0.5
  D5:0.5 Cs5:0.5 B4:0.5 A4:0.5  A4:0.75 G4:0.25 Fs4:0.5 Fs4:0.5
  Fs4:0.5 Fs4:0.5 Fs4:0.5 Fs4:0.25 G4:0.25  A4:1.5 G4:0.25 Fs4:0.25
  E4:0.5 E4:0.5 E4:0.5 E4:0.25 Fs4:0.25  G4:1.5 Fs4:0.25 E4:0.25
  D4:0.5 D5 B4:0.5  A4:0.75 G4:0.25 Fs4:0.5 G4:0.5  Fs4 E4  D4:2
`);
const D = 50, G = 43, A = 45;
const ROOTS = [D, D, A, D, G, A, D, D, D, D, D, D, D, A, A, G, D, A, D];
const BEAT = 0.36;
const LOOP = ROOTS.length * 2 + 2;   // a short breath before it repeats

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

// A plucked, bell-ish note (celesta-like).
function pluck(freq, t, vol, bus = musicBus, len = 0.9) {
  tone('triangle', freq, t, len, vol, bus);
  tone('sine', freq * 2, t, len * 0.5, vol * 0.35, bus);
  tone('sine', freq * 3.01, t, 0.08, vol * 0.15, bus);
}

function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  // Melody notes can start on half or quarter beats.
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) pluck(mtof(n.midi + 12), t + (n.at - b) * BEAT, 0.2, musicBus, Math.min(1.4, n.d * BEAT + 0.4));
  }
  const bar = Math.floor(b / 2);
  if (bar < ROOTS.length) {
    const root = ROOTS[bar];
    if (b % 2 === 0) pluck(mtof(root), t, 0.22, musicBus, BEAT * 1.6);
    else {
      pluck(mtof(root + 12 + 4), t, 0.07, musicBus, BEAT);
      pluck(mtof(root + 12 + 7), t, 0.07, musicBus, BEAT);
    }
    // A light sleigh-bell shake on every beat.
    noise(t, 0.06, 0.05, musicBus, 'highpass', 7000);
  }
}

let musicTimer = 0;
export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  nextBeat = ctx.currentTime + 0.1;
  step = 0;
  musicTimer = setInterval(() => {
    while (nextBeat < ctx.currentTime + 0.5) {
      scheduleBeat(step++, nextBeat);
      nextBeat += BEAT;
    }
  }, 100);
}
export function stopMusic() { clearInterval(musicTimer); musicOn = false; }

const now = () => ctx.currentTime;

export const sfx = {
  bump(strength = 1) {
    if (!ctx) return;
    const t = now();
    noise(t, 0.18, 0.4 * strength, sfxBus, 'lowpass', 900, 300);
    tone('sine', 150, t, 0.18, 0.3 * strength, sfxBus, 70);
  },
  // Snow knocked off: a soft whump with a puffy tail.
  knock() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.35, 0.35, sfxBus, 'bandpass', 1400, 500);
  },
  right() {
    if (!ctx) return;
    const t = now();
    pluck(mtof(81), t, 0.2, sfxBus, 0.6);
    pluck(mtof(86), t + 0.09, 0.2, sfxBus, 0.8);
  },
  tooBig() {
    if (!ctx) return;
    const t = now();
    tone('triangle', 330, t, 0.16, 0.14, sfxBus, 260);
    tone('triangle', 262, t + 0.16, 0.22, 0.14, sfxBus, 200);
  },
  nope() {
    if (!ctx) return;
    tone('triangle', 220, now(), 0.15, 0.15, sfxBus, 170);
  },
  stack() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.2, 0.45, sfxBus, 'lowpass', 600);
    tone('sine', 120, t, 0.2, 0.35, sfxBus, 60);
    [74, 78, 81, 86].forEach((m, i) => pluck(mtof(m + 12), t + 0.12 + i * 0.07, 0.16, sfxBus, 0.6));
  },
  gift() {
    if (!ctx) return;
    const t = now();
    [79, 83, 86, 91].forEach((m, i) => pluck(mtof(m), t + i * 0.05, 0.18, sfxBus, 0.5));
  },
  pop() {
    if (!ctx) return;
    tone('sine', 500, now(), 0.1, 0.18, sfxBus, 900);
  },
  tick() {
    if (!ctx) return;
    tone('square', 1200, now(), 0.04, 0.05, sfxBus);
  },
  timeUp() {
    if (!ctx) return;
    const t = now();
    [74, 70, 67, 62].forEach((m, i) => pluck(mtof(m), t + i * 0.16, 0.2, sfxBus, 0.6));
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
  whoosh() {
    if (!ctx) return;
    noise(now(), 0.4, 0.2, sfxBus, 'bandpass', 800, 2400);
  },
  win() {
    if (!ctx) return;
    const t = now();
    [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => pluck(mtof(m + 12), t + i * 0.08, 0.2, sfxBus, 0.9));
  },
  star(i) {
    if (!ctx) return;
    pluck(mtof(86 + i * 4), now(), 0.24, sfxBus, 0.9);
  }
};
