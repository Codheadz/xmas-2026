// Synthesised sound: a Jingle Bells chorus loop with sleigh bells, and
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
const N = { C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71, C5: 72 };

// Jingle Bells chorus (traditional). Each entry: note and length in beats.
const A = 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5';
const MELODY = parse(`${A} E4 D4 D4 E4 D4:2 G4:2 ${A} G4 G4 F4 D4 C4:4`);
// One chord root per bar (16 bars).
const BASS = [48, 48, 48, 48, 53, 48, 50, 43, 48, 48, 48, 48, 53, 48, 43, 48];
const BEAT = 0.27;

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
  const b = beat % 64;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) bell(mtof(n.midi), t + (n.at - b) * BEAT, n.d, 0.32);
  }
  const root = BASS[Math.floor(b / 4)];
  const isFifth = b % 2 === 1;
  tone('triangle', mtof(isFifth ? root + 7 : root), t, BEAT * 0.9, 0.45, musicBus);
  noise(t, 0.09, b % 2 ? 0.08 : 0.14, musicBus);
  noise(t + BEAT / 2, 0.06, 0.06, musicBus);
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
  present() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sine', mtof(84), t, 0.25, 0.35, sfxBus);
    tone('sine', mtof(91), t + 0.07, 0.35, 0.35, sfxBus);
    noise(t, 0.15, 0.1, sfxBus);
  },
  crash() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.45, 0.9, sfxBus, 'lowpass', 900);
    tone('sine', 140, t, 0.4, 0.6, sfxBus, 50);
  },
  jump() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('triangle', 300, t, 0.35, 0.3, sfxBus, 900);
    noise(t, 0.3, 0.2, sfxBus, 'bandpass', 2500);
  },
  land() {
    if (!ctx) return;
    noise(ctx.currentTime, 0.2, 0.35, sfxBus, 'lowpass', 1500);
  },
  squawk() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sawtooth', 1500, t, 0.09, 0.12, sfxBus, 2300);
    tone('sawtooth', 2100, t + 0.1, 0.1, 0.1, sfxBus, 1400);
  },
  gameOver() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [67, 64, 60].forEach((m, i) => tone('triangle', mtof(m), t + i * 0.18, 0.4, 0.35, sfxBus));
  }
};
