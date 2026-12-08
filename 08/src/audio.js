// Synthesised sound: a We Wish You a Merry Christmas loop on bells, and
// short effects. Nothing is loaded from files.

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
  musicBus = gain(0.35, master);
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
const N = { C4: 60, D4: 62, E4: 64, 'F#4': 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74 };

// We Wish You a Merry Christmas (traditional), in 3/4. The loop starts on
// "wish" and ends with the "We" pickup, so it repeats cleanly (24 beats).
const MELODY = parse(`
  G4 G4:.5 A4:.5 G4:.5 F#4:.5 E4 E4 E4
  A4 A4:.5 B4:.5 A4:.5 G4:.5 F#4 D4 D4
  B4 B4:.5 C5:.5 B4:.5 A4:.5 G4 E4 D4:.5 D4:.5
  E4 A4 F#4 G4:2 D4`);
// One chord root per bar (G, C, A, D, B, Em, D, G).
const BASS = [43, 48, 45, 50, 47, 52, 50, 43];
const THIRD = [4, 4, 4, 4, 4, 3, 4, 4];
const LOOP = 24;
const BEAT = 0.3;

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
  tone('sine', freq * 2.76, t, 0.25, vol * 0.22, musicBus);
  tone('triangle', freq * 2, t, d * BEAT, vol * 0.12, musicBus);
}

// Oom-pah-pah: the root on the first beat, a soft chord on the other two.
function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) bell(mtof(n.midi), t + (n.at - b) * BEAT, n.d, 0.3);
  }
  const bar = Math.floor(b / 3);
  const root = BASS[bar];
  if (b % 3 === 0) {
    tone('triangle', mtof(root), t, BEAT * 1.2, 0.5, musicBus);
    noise(t, 0.08, 0.1, musicBus);
  } else {
    tone('triangle', mtof(root + 12 + THIRD[bar]), t, BEAT * 0.6, 0.12, musicBus);
    tone('triangle', mtof(root + 19), t, BEAT * 0.6, 0.1, musicBus);
    noise(t, 0.05, 0.05, musicBus);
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

// Short effects. place() climbs a scale as the perfect streak grows.
const SCALE = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88];
export const sfx = {
  place() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.12, 0.35, sfxBus, 'lowpass', 700);
    tone('sine', 180, t, 0.15, 0.4, sfxBus, 90);
  },
  slice() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.22, 0.25, sfxBus, 'bandpass', 3000);
    tone('triangle', 500, t, 0.2, 0.12, sfxBus, 200);
  },
  perfect(streak) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const m = SCALE[Math.min(SCALE.length - 1, streak - 1)];
    tone('sine', mtof(m), t, 0.4, 0.35, sfxBus);
    tone('sine', mtof(m + 7), t + 0.06, 0.45, 0.25, sfxBus);
    tone('sine', mtof(m) * 2.76, t, 0.2, 0.06, sfxBus);
  },
  grow() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [79, 84, 88, 91].forEach((m, i) => tone('sine', mtof(m), t + i * 0.05, 0.3, 0.18, sfxBus));
  },
  fall() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('triangle', 600, t, 0.7, 0.3, sfxBus, 120);
    noise(t + 0.5, 0.35, 0.5, sfxBus, 'lowpass', 900);
  },
  star() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [84, 88, 91, 96, 100].forEach((m, i) => {
      tone('sine', mtof(m), t + i * 0.07, 0.6, 0.2, sfxBus);
      tone('sine', mtof(m) * 2.76, t + i * 0.07, 0.25, 0.05, sfxBus);
    });
  },
  squawk() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sawtooth', 1500, t, 0.09, 0.1, sfxBus, 2300);
    tone('sawtooth', 2100, t + 0.1, 0.1, 0.08, sfxBus, 1400);
  }
};
