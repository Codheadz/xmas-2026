// Synthesised sound: a music-box "Hark! The Herald Angels Sing" loop and
// short effects for picking up and dropping bulbs, lights coming on, the
// conure and the dog. Nothing is loaded from files.

let ctx = null;
let master, musicBus, sfxBus;
let muted = false;
let musicOn = false;
let idx = 0;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window['webkitAudioContext'];
  if (!AC) return;
  ctx = new AC();
  master = gain(muted ? 0 : 0.8, ctx.destination);
  musicBus = gain(0.22, master);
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
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(t, dur, vol, freq, q = 1, type = 'bandpass') {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = gain(0, sfxBus);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "D5" -> midi; "F#4" -> midi
function midi(s) {
  const m = /^([A-G])(#?)(\d)$/.exec(s);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0);
}

// ---------------------------------------------------------------- music
// Melody as "note:beats", with a bass note every half bar (two beats).
const PHRASES = [
  ['D4:1 G4:1 G4:1.5 F#4:.5 G4:1 B4:1 B4:1 A4:1', 'G2 G2 G2 D3'],
  ['D5:1 D5:1 D5:1.5 C5:.5 B4:1 A4:1 B4:2', 'G2 C3 G2 G2'],
  ['D4:1 G4:1 G4:1.5 F#4:.5 G4:1 B4:1 B4:1 A4:1', 'G2 G2 G2 D3'],
  ['D5:1 A4:1 A4:1.5 F#4:.5 F#4:1 E4:1 D4:2', 'D3 D3 A2 D3'],
  ['D5:1 D5:1 D5:1 G4:1 C5:1 B4:1 B4:1 A4:1', 'G2 G2 C3 D3'],
  ['D5:1 D5:1 D5:1 G4:1 C5:1 B4:1 B4:1 A4:1', 'G2 G2 C3 D3'],
  ['E5:1 E5:1 E5:1 D5:1 C5:1 B4:1 C5:2', 'C3 D3 G2 C3'],
  ['A4:1.5 B4:.5 C5:1 D5:1 G4:1 A4:1 B4:2', 'D3 D3 E3 G2'],
  ['E5:1.5 E5:.5 E5:1 D5:1 C5:1 B4:1 C5:2', 'C3 D3 G2 C3'],
  ['A4:1.5 B4:.5 C5:1 D5:1 G4:1 A4:1 G4:2', 'D3 D3 D3 G2']
];
const BEAT = 0.42;
const SONG = [];
{
  let at = 0;
  for (const [mel, bass] of PHRASES) {
    const start = at;
    for (const tok of mel.split(' ')) {
      const [n, b] = tok.split(':');
      SONG.push({ at, m: midi(n), v: 1 });
      at += +b;
    }
    bass.split(' ').forEach((n, i) => SONG.push({ at: start + i * 2, m: midi(n), v: 0 }));
    at = start + 8;
  }
  SONG.sort((a, b) => a.at - b.at);
  SONG.length_ = at + 2; // a short rest before it loops
}

function musicBox(f, t, vol) {
  tone('sine', f, t, 1.6, vol, musicBus);
  tone('sine', f * 2, t, 0.6, vol * 0.35, musicBus);
  tone('triangle', f * 3, t, 0.18, vol * 0.12, musicBus);
}

function scheduleMusic() {
  if (!ctx || !musicOn) return;
  const ahead = ctx.currentTime + 0.4;
  for (;;) {
    const n = SONG[idx % SONG.length];
    const t = songStart + (Math.floor(idx / SONG.length) * SONG.length_ + n.at) * BEAT;
    if (t > ahead) break;
    if (t > ctx.currentTime - 0.05) {
      if (n.v) musicBox(hz(n.m), t, 0.5);
      else tone('sine', hz(n.m), t, 0.9, 0.45, musicBus);
    }
    idx++;
  }
}
let songStart = 0;
setInterval(scheduleMusic, 120);

export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  idx = 0;
  songStart = ctx.currentTime + 0.3;
}

// ---------------------------------------------------------------- effects
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

export const sfx = {
  pick() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sine', 520, t, 0.12, 0.25, sfxBus, 880);
  },
  drop() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.12, 0.35, 700, 0.7);
    tone('sine', 300, t, 0.1, 0.2, sfxBus, 180);
  },
  // A bulb came on: higher notes as more of the string is lit.
  lit(frac) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = 72 + SCALE[Math.min(SCALE.length - 1, Math.floor(frac * (SCALE.length - 1)))];
    tone('sine', hz(n), t, 0.9, 0.28, sfxBus);
    tone('sine', hz(n + 12), t + 0.04, 0.5, 0.1, sfxBus);
  },
  off() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('triangle', 330, t, 0.18, 0.15, sfxBus, 220);
  },
  undo() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sine', 700, t, 0.12, 0.2, sfxBus, 420);
  },
  flap() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 4; i++) noise(t + i * 0.09, 0.07, 0.25, 1400, 0.6);
  },
  squawk() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone('sawtooth', 1500, t, 0.09, 0.08, sfxBus, 2300);
    tone('sawtooth', 2100, t + 0.11, 0.12, 0.08, sfxBus, 1300);
  },
  woof() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const d of [0, 0.22]) {
      tone('sawtooth', 210, t + d, 0.14, 0.18, sfxBus, 110);
      noise(t + d, 0.1, 0.3, 500, 1.2);
    }
  },
  win() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [67, 71, 74, 79, 83, 86, 91].forEach((n, i) => {
      tone('sine', hz(n), t + i * 0.09, 1.2, 0.25, sfxBus);
      tone('triangle', hz(n + 12), t + i * 0.09, 0.4, 0.06, sfxBus);
    });
    [55, 59, 62].forEach((n) => tone('sine', hz(n), t + 0.7, 1.8, 0.18, sfxBus));
  }
};
