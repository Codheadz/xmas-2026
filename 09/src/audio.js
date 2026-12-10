// Synthesised sound: a waltzing "We Wish You a Merry Christmas" loop on
// bells with an oom-pah bass, and short effects. Nothing is loaded from files.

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
const N = { D4: 62, E4: 64, 'F#4': 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74 };

// We Wish You a Merry Christmas (traditional), 3/4, eight bars that loop.
// The pickup "we" sits on the last beat of bar 8.
const MELODY = parse(`
  G4 G4:.5 A4:.5 G4:.5 F#4:.5  E4 E4 E4  A4 A4:.5 B4:.5 A4:.5 G4:.5  F#4 D4 D4
  B4 B4:.5 C5:.5 B4:.5 A4:.5  G4 E4 D4:.5 D4:.5  E4 A4 F#4  G4:2 D4
`);
// One bass root per beat (24 beats): G | C | A | D | B | E | C C D | G
const BASS = [43, 43, 43, 48, 48, 48, 45, 45, 45, 50, 50, 50, 47, 47, 47, 52, 52, 52, 48, 48, 50, 43, 43, 43];
const BEAT = 0.26;
const LOOP = 24;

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

function bell(freq, t, d, vol) {
  tone('sine', freq, t, Math.max(0.35, d * BEAT * 1.4), vol, musicBus);
  tone('sine', freq * 2.76, t, 0.25, vol * 0.25, musicBus);
  tone('triangle', freq * 2, t, d * BEAT, vol * 0.15, musicBus);
}

function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) bell(mtof(n.midi), t + (n.at - b) * BEAT, n.d, 0.32);
  }
  const root = BASS[b];
  if (b % 3 === 0) {
    tone('triangle', mtof(root), t, BEAT * 0.95, 0.5, musicBus);
    noise(t, 0.09, 0.12, musicBus);
  } else {
    // "pah": a soft chord of the third and fifth an octave up.
    tone('triangle', mtof(root + 16), t, BEAT * 0.5, 0.12, musicBus);
    tone('triangle', mtof(root + 19), t, BEAT * 0.5, 0.12, musicBus);
    noise(t, 0.05, 0.06, musicBus);
  }
}

export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  nextBeat = ctx.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => {
    while (nextBeat < ctx.currentTime + 0.4) {
      scheduleBeat(step++, nextBeat);
      nextBeat += BEAT;
    }
  }, 100);
}

export function stopMusic() {
  musicOn = false;
  clearInterval(timer);
}

export const sfx = {
  // Rising chime: higher with each wreath in a row.
  hoop(combo = 1) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = 76 + Math.min(combo - 1, 7) * 2;
    [0, 4, 7].forEach((s, i) => tone('sine', mtof(base + s), t + i * 0.05, 0.3, 0.3, sfxBus));
    noise(t, 0.25, 0.12, sfxBus, 'bandpass', 4000);
  },
  perfect() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [88, 91, 95, 100].forEach((m, i) => tone('sine', mtof(m), t + 0.12 + i * 0.045, 0.25, 0.18, sfxBus));
  },
  star() {
    if (!ctx) return;
    tone('sine', mtof(96), ctx.currentTime, 0.18, 0.18, sfxBus);
  },
  miss() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('triangle', 330, t, 0.35, 0.4, sfxBus, 140);
    noise(t, 0.3, 0.25, sfxBus, 'lowpass', 1200);
  },
  bump() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.4, 0.8, sfxBus, 'lowpass', 900);
    tone('sine', 160, t, 0.35, 0.55, sfxBus, 60);
  },
  heal() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => tone('triangle', mtof(m), t + i * 0.07, 0.35, 0.22, sfxBus));
  },
  squawk() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sawtooth', 1500, t, 0.09, 0.1, sfxBus, 2300);
    tone('sawtooth', 2100, t + 0.1, 0.1, 0.08, sfxBus, 1400);
  },
  woof() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sawtooth', 320, t, 0.14, 0.25, sfxBus, 160);
    noise(t, 0.1, 0.15, sfxBus, 'bandpass', 700);
  },
  gameOver() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [67, 64, 60].forEach((m, i) => tone('triangle', mtof(m), t + i * 0.18, 0.4, 0.35, sfxBus));
  }
};
