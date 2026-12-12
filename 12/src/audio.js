// Synthesised sound: a gentle music-box "O Come, All Ye Faithful" loop and
// short effects for sliding, bumping, cracking ice and presents.

let ctx = null;
let master, musicBus, sfxBus;
let muted = false;
let musicOn = false;
let nextBeat = 0;
let step = 0;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window['webkitAudioContext'];
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicBus = gain(0.26, master);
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
function noise(t, dur, vol, out, type = 'highpass', freq = 6000, sweepTo) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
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
const N = { D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74 };

// O Come, All Ye Faithful (traditional) in G, 4/4. A one-beat pickup, then
// twenty bars: the verse, "Come and behold him" and the refrain.
const MELODY = parse(`
  G4
  G4:2 D4 G4  A4:2 D4:2  B4 A4 B4 C5  B4:2 A4 G4
  G4:2 Fs4 E4  Fs4 G4 A4 B4  Fs4:2 E4:1.5 D4:0.5  D4:4
  D5:2 C5 B4  C5:2 B4:2  A4 B4 G4 A4  Fs4:1.5 E4:0.5 D4 G4
  G4 Fs4 G4 A4  G4:2 D4 B4  B4 A4 B4 C5  B4:2 A4 B4
  C5 B4 A4 G4  Fs4:2 G4 C5  B4:2 A4:1.5 G4:0.5  G4:4
`);
// Bass root for each half bar (bars 1 to 20). E is minor; the rest major.
const G = 43, C = 48, D = 50, E = 52, A = 45;
const ROOTS = [
  G, G, D, D, G, C, G, D, G, E, D, G, D, A, D, D,
  G, G, C, G, D, G, D, G, G, D, G, G, G, C, G, D,
  C, G, D, C, G, D, G, G
];
const BEAT = 0.42;
const LOOP = 1 + ROOTS.length * 2;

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

// Music box: a pure tine with a quick bright overtone and a long fade.
function tine(freq, t, vol, bus = musicBus, len = 1.4) {
  tone('sine', freq, t, len, vol, bus);
  tone('sine', freq * 4.02, t, 0.12, vol * 0.18, bus);
  tone('triangle', freq * 2, t, 0.3, vol * 0.1, bus);
}

function scheduleBeat(beat, t) {
  const b = beat % LOOP;
  for (const n of MELODY) {
    if (n.at >= b && n.at < b + 1) tine(mtof(n.midi + 12), t + (n.at - b) * BEAT, 0.22, musicBus, Math.min(1.8, n.d * BEAT + 0.6));
  }
  if (b >= 1 && (b - 1) % 2 === 0) {
    const root = ROOTS[(b - 1) / 2];
    const third = root === E ? 3 : 4;
    tine(mtof(root + 12), t, 0.16, musicBus, BEAT * 2.2);
    tine(mtof(root + 24 + third), t + BEAT, 0.06, musicBus, BEAT);
    tine(mtof(root + 24 + 7), t + BEAT, 0.06, musicBus, BEAT);
  }
}

export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  nextBeat = ctx.currentTime + 0.1;
  step = 0;
  setInterval(() => {
    while (nextBeat < ctx.currentTime + 0.5) {
      scheduleBeat(step++, nextBeat);
      nextBeat += BEAT;
    }
  }, 100);
}

const now = () => ctx.currentTime;

export const sfx = {
  // A swishy glide across the ice, as long as the slide.
  slide(dur) {
    if (!ctx) return;
    const t = now();
    noise(t, dur + 0.15, 0.22, sfxBus, 'bandpass', 2600, 1300);
    tone('sine', 900, t, dur, 0.02, sfxBus, 700);
  },
  bump() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.12, 0.45, sfxBus, 'lowpass', 700);
    tone('sine', 180, t, 0.14, 0.3, sfxBus, 90);
  },
  crunch() {
    if (!ctx) return;
    const t = now();
    for (let i = 0; i < 3; i++) noise(t + i * 0.05, 0.07, 0.35, sfxBus, 'bandpass', 1500 + i * 400);
  },
  nope() {
    if (!ctx) return;
    const t = now();
    tone('triangle', 220, t, 0.12, 0.15, sfxBus, 180);
  },
  crack() {
    if (!ctx) return;
    const t = now();
    noise(t, 0.05, 0.6, sfxBus, 'highpass', 3000);
    noise(t + 0.06, 0.04, 0.5, sfxBus, 'highpass', 2500);
    noise(t + 0.12, 0.35, 0.3, sfxBus, 'lowpass', 900, 300);
    tone('sine', 400, t + 0.12, 0.25, 0.12, sfxBus, 150);
  },
  gift() {
    if (!ctx) return;
    const t = now();
    [79, 83, 86, 91].forEach((m, i) => tine(mtof(m), t + i * 0.06, 0.2, sfxBus, 0.7));
  },
  undo() {
    if (!ctx) return;
    tone('sine', 700, now(), 0.12, 0.1, sfxBus, 450);
  },
  hint() {
    if (!ctx) return;
    const t = now();
    tine(mtof(88), t, 0.15, sfxBus, 0.5);
    tine(mtof(91), t + 0.08, 0.15, sfxBus, 0.5);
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
  win() {
    if (!ctx) return;
    const t = now();
    [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => tine(mtof(m), t + i * 0.09, 0.22, sfxBus, 1));
  },
  star(i) {
    if (!ctx) return;
    tine(mtof(84 + i * 4), now(), 0.25, sfxBus);
  }
};
