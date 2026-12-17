// All sound is synthesised with Web Audio: a small band of instruments, a
// looping score (Jingle Bells, Deck the Halls and an original tiptoe theme),
// ambient beds and sound effects. Adapted from day 6.

let ctx = null;
let master, musicBus, sfxBus, revIn, noiseBuf;
const toggles = { music: true, sfx: true };
let current = null; // the playing song
let ambient = null;

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.2;
  master = gain(0.9); master.connect(comp).connect(ctx.destination);
  const rev = ctx.createConvolver(); rev.buffer = impulse(2.8, 2.4);
  revIn = gain(1); const revOut = gain(0.32);
  revIn.connect(rev).connect(revOut).connect(master);
  musicBus = gain(toggles.music ? 0.6 : 0); musicBus.connect(master);
  const mSend = gain(0.55); musicBus.connect(mSend).connect(revIn);
  sfxBus = gain(toggles.sfx ? 0.9 : 0); sfxBus.connect(master);
  const sSend = gain(0.3); sfxBus.connect(sSend).connect(revIn);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // iOS: play a silent blip inside the gesture to unlock output
  const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
  ctx.resume();
  setInterval(schedule, 40);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
}

export function setMusic(on) {
  toggles.music = on;
  if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.1);
}
export function setSfx(on) {
  toggles.sfx = on;
  if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.1);
}
export const audioOn = () => ({ ...toggles });

function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
function impulse(sec, decay) {
  const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = b.getChannelData(c);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return b;
}
function osc(type, f, t, out) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); return o;
}
function noise(t, out, dur) {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.connect(out);
  n.start(t, Math.random() * 1.5); if (dur) n.stop(t + dur); return n;
}
function filter(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
// attack / exponential decay envelope; returns the gain node
function pluckEnv(t, peak, a, decay, out) {
  const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, decay / 4); g.connect(out); return g;
}
// attack / hold / release envelope for sustained instruments
function padEnv(t, peak, a, dur, rel, out) {
  const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + Math.max(a, dur)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, dur) + rel); g.connect(out); return g;
}
function vibrato(o, t, rate, cents) {
  const l = ctx.createOscillator(), lg = gain(0); l.frequency.value = rate; l.connect(lg).connect(o.detune);
  lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(cents, t + 0.25); l.start(t); return l;
}

/* ------------------------------------------------------------ instruments */

const INST = {
  musicbox(f, t, d, v, out) {
    const g = pluckEnv(t, 0.32 * v, 0.004, 1.6, out);
    [[1, 1], [2, 0.25], [3.98, 0.12]].forEach(([m, a]) => { const og = gain(a); og.connect(g); const o = osc('sine', f * m, t, og); o.stop(t + 2.2); });
    const tg = pluckEnv(t, 0.05 * v, 0.002, 0.08, out); const o = osc('sine', f * 6.1, t, tg); o.stop(t + 0.2);
  },
  celesta(f, t, d, v, out) {
    const g = pluckEnv(t, 0.26 * v, 0.005, 1.1, out);
    [[1, 1], [2, 0.35], [3, 0.08]].forEach(([m, a]) => { const og = gain(a); og.connect(g); osc('sine', f * m, t, og).stop(t + 1.8); });
  },
  bell(f, t, d, v, out) {
    [[0.5, 0.5, 4], [1, 1, 3], [1.19, 0.5, 2], [1.5, 0.35, 2.2], [2, 0.4, 1.6], [2.74, 0.25, 1.1], [3.76, 0.15, 0.7], [5.4, 0.1, 0.4]].forEach(([m, a, dec]) => {
      const g = pluckEnv(t, 0.16 * a * v, 0.003, dec * 1.3, out); osc('sine', f * m, t, g).stop(t + dec * 2);
    });
  },
  flute(f, t, d, v, out) {
    const lp = filter('lowpass', 2800); lp.connect(out);
    const g = padEnv(t, 0.2 * v, 0.06, d * 0.92, 0.12, lp);
    const o = osc('triangle', f, t, g); const g2 = gain(0.1); g2.connect(g); const o2 = osc('sine', f * 2, t, g2);
    const l = vibrato(o, t, 5.2, 14); vibrato(o2, t, 5.2, 14);
    const end = t + d + 0.3; o.stop(end); o2.stop(end); l.stop(end);
    const bg = padEnv(t, 0.02 * v, 0.04, 0.08, 0.1, out); const bp = filter('bandpass', f * 2, 2); bp.connect(bg); noise(t, bp, 0.3);
  },
  fiddle(f, t, d, v, out) {
    const lp = filter('lowpass', 2600, 1.2); lp.connect(out);
    const bp = filter('peaking', 1200, 1); bp.gain.value = 5; bp.connect(lp);
    const g = padEnv(t, 0.11 * v, 0.025, d * 0.85, 0.08, bp);
    const o1 = osc('sawtooth', f, t, g), o2 = osc('sawtooth', f, t, g); o2.detune.value = 7;
    const l1 = vibrato(o1, t, 6, 10), l2 = vibrato(o2, t, 6, 10);
    const end = t + d + 0.2; [o1, o2, l1, l2].forEach((o) => o.stop(end));
  },
  strings(f, t, d, v, out) {
    const lp = filter('lowpass', 1300, 0.7); lp.connect(out);
    const g = padEnv(t, 0.05 * v, Math.min(0.35, d * 0.4), d * 0.95, 0.5, lp);
    const os = [-8, 0, 8].map((c) => { const o = osc('sawtooth', f, t, g); o.detune.value = c; return o; });
    os.forEach((o) => o.stop(t + d + 0.6));
  },
  pizz(f, t, d, v, out) {
    const lp = filter('lowpass', 1800); lp.connect(out);
    const g = pluckEnv(t, 0.3 * v, 0.004, 0.35, lp); osc('triangle', f, t, g).stop(t + 0.8);
  },
  bass(f, t, d, v, out) {
    const lp = filter('lowpass', 600); lp.connect(out);
    const g = pluckEnv(t, 0.42 * v, 0.01, Math.min(1.2, d * 1.2), lp); osc('triangle', f, t, g).stop(t + 1.6);
    const g2 = pluckEnv(t, 0.15 * v, 0.01, 0.4, lp); osc('sine', f * 2, t, g2).stop(t + 0.8);
  },
  drone(f, t, d, v, out) {
    const lp = filter('lowpass', 500, 2); lp.connect(out);
    const l = ctx.createOscillator(), lg = gain(220); l.frequency.value = 0.15; l.connect(lg).connect(lp.frequency); l.start(t); l.stop(t + d + 2);
    const g = padEnv(t, 0.09 * v, d * 0.3, d, 1.5, lp);
    [-5, 5].forEach((c) => { const o = osc('sawtooth', f, t, g); o.detune.value = c; o.stop(t + d + 2); });
  },
  drum(f, t, d, v, out) {
    const g = pluckEnv(t, 0.5 * v, 0.002, 0.25, out); const o = osc('sine', 140, t, g);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.15); o.stop(t + 0.5);
  },
  tamb(f, t, d, v, out) {
    const hp = filter('highpass', 6000); hp.connect(out); const g = pluckEnv(t, 0.12 * v, 0.002, 0.12, hp); noise(t, g, 0.25);
  },
};

function voice(inst, midi, t, d, v, out) { INST[inst](mtof(midi), t, d, v, out); }

/* ---------------------------------------------------------------- scores */

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "E4 F#4:2 r:1 E3+G3+B3:4" -> [[midis|null, duration], ...]
function seq(str) {
  return str.trim().split(/\s+/).map((tok) => {
    const [n, d = '1'] = tok.split(':');
    const midis = n === 'r' ? null : n.split('+').map((p) => {
      const m = p.match(/^([A-G])([#b]?)(-?\d)$/);
      return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
    });
    return [midis, parseFloat(d)];
  });
}
const rep = (s, n) => Array(n).fill(s).join(' ');
// chord shorthand for pads and bass: [name, beats]
const CH = { Em: 'E3+G3+B3', D: 'D3+F#3+A3', Am: 'A3+C4+E4', C: 'C3+E3+G3', G: 'G3+B3+D4', B: 'B2+D#3+F#3', A: 'A3+C#4+E4', Dm: 'D3+F3+A3', Bb: 'Bb2+D3+F3', Gm: 'G3+Bb3+D4', A7: 'A2+C#3+G3', F: 'F3+A3+C4' };
const ROOT = { Em: 'E2', D: 'D2', Am: 'A2', C: 'C2', G: 'G2', B: 'B1', A: 'A2', Dm: 'D2', Bb: 'Bb1', Gm: 'G2', A7: 'A1', F: 'F2' };
const pad = (chords) => chords.map(([c, b]) => (c === 'r' ? `r:${b}` : `${CH[c]}:${b}`)).join(' ');
const FIFTH = { E2: 'B2', D2: 'A2', A2: 'E3', C2: 'G2', G2: 'D3', B1: 'F#2', A1: 'E2', Bb1: 'F2', F2: 'C3' };
const bassLine = (chords, step = 1, fifth = false) => chords.map(([c, b]) => {
  if (c === 'r') return `r:${b}`;
  const out = [];
  for (let x = 0, i = 0; x < b; x += step, i++) out.push(`${fifth && i % 2 ? FIFTH[ROOT[c]] : ROOT[c]}:${Math.min(step, b - x)}`);
  return out.join(' ');
}).join(' ');
// move every note in a score up or down by whole octaves
const octave = (str, n) => str.replace(/([A-G][#b]?)(-?\d)/g, (_, p, o) => `${p}${+o + n}`);


// Jingle Bells (chorus), G major, 4/4.
const JB_A = 'B4 B4 B4:2 B4 B4 B4:2 B4 D5 G4:1.5 A4:.5 B4:4';
const JB_MEL = `${JB_A} C5 C5 C5:1.5 C5:.5 C5 B4 B4 B4:.5 B4:.5 B4 A4 A4 B4 A4:2 D5:2 ${JB_A} C5 C5 C5:1.5 C5:.5 C5 B4 B4 B4:.5 B4:.5 D5 D5 C5 A4 G4:4`;
const JB_CH = [['G', 16], ['C', 4], ['G', 4], ['A', 4], ['D', 4], ['G', 16], ['C', 4], ['G', 4], ['D', 4], ['G', 4]];

// Deck the Halls, C major, 4/4.
const DH_A = 'G4:1.5 F4:.5 E4 D4 C4 D4 E4 C4 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4 B3 C4:2';
const DH_MEL = `${DH_A} ${DH_A} D4:1.5 E4:.5 F4 D4 E4:1.5 F4:.5 G4 D4 E4:.5 F#4:.5 G4 A4:.5 B4:.5 C5 B4 A4 G4:2
  G4:1.5 F4:.5 E4 D4 C4 D4 E4 C4 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4 D4 C4:2`;
const DH_ACH = [['C', 4], ['C', 4], ['G', 2], ['C', 2], ['G', 2], ['C', 2]];
const DH_CH = [...DH_ACH, ...DH_ACH, ['G', 4], ['C', 2], ['G', 2], ['D', 2], ['G', 2], ['D', 2], ['G', 2], ['C', 4], ['C', 4], ['F', 2], ['C', 2], ['G', 2], ['C', 2]];

// An original tiptoe theme for the burglars, E minor.
const TT_MEL = 'E4:.5 r:.5 G4:.5 r:.5 B4:.5 r:.5 C5:.5 B4:.5 r:2 A4:.5 r:.5 G4:.5 r:.5 F#4:.5 r:.5 G4:.5 F#4:.5 r:2 E4:.5 r:.5 G4:.5 r:.5 B4:.5 r:.5 E5:.5 D#5:.5 r:1 D5:.5 C5:.5 B4:.5 r:.5 A4:.5 r:.5 F#4:.5 D#4:.5 E4:.5 r:2.5';
const TT_BASS = rep('E2:.5 r:1.5 B1:.5 r:1.5', 2) + ' ' + rep('A1:.5 r:1.5 B1:.5 r:1.5', 1) + ' ' + rep('E2:.5 r:1.5 B1:.5 r:1.5', 3);

const SONGS = {
  title: { tempo: 112, parts: [
    { inst: 'celesta', vol: 0.9, notes: JB_MEL },
    { inst: 'strings', vol: 0.5, notes: pad(JB_CH) },
    { inst: 'bass', vol: 0.6, notes: bassLine(JB_CH, 2) },
  ] },
  rush: { tempo: 176, parts: [
    { inst: 'flute', vol: 0.8, notes: JB_MEL },
    { inst: 'pizz', vol: 0.6, notes: JB_CH.map(([c, b]) => rep(`r:1 ${octave(CH[c], 1)}:1`, b / 2)).join(' ') },
    { inst: 'bass', vol: 0.8, notes: bassLine(JB_CH, 1, true) },
    { inst: 'tamb', vol: 0.6, notes: rep('C6:1', 64) },
  ] },
  sneak: { tempo: 116, parts: [
    { inst: 'pizz', vol: 1, notes: TT_MEL },
    { inst: 'bass', vol: 0.9, notes: TT_BASS },
    { inst: 'drum', vol: 0.25, notes: rep('C2:2', 12) },
  ] },
  plan: { tempo: 128, parts: [
    { inst: 'celesta', vol: 0.8, notes: DH_MEL },
    { inst: 'pizz', vol: 0.55, notes: octave(DH_MEL, -1) },
    { inst: 'strings', vol: 0.5, notes: pad(DH_CH) },
    { inst: 'bass', vol: 0.7, notes: bassLine(DH_CH, 1, true) },
  ] },
  caught: { tempo: 138, parts: [
    { inst: 'flute', vol: 0.8, notes: DH_MEL },
    { inst: 'strings', vol: 0.7, notes: pad(DH_CH) },
    { inst: 'bass', vol: 0.8, notes: bassLine(DH_CH, 1, true) },
    { inst: 'drum', vol: 0.6, notes: rep('C2:1', 64) },
  ] },
  finale: { tempo: 150, parts: [
    { inst: 'flute', vol: 0.8, notes: JB_MEL },
    { inst: 'celesta', vol: 0.6, notes: octave(JB_MEL, 1) },
    { inst: 'strings', vol: 0.7, notes: pad(JB_CH) },
    { inst: 'bass', vol: 0.8, notes: bassLine(JB_CH, 1, true) },
    { inst: 'bell', vol: 0.3, notes: JB_CH.map(([c, b]) => `${octave(ROOT[c], 3)}:${b}`).join(' ') },
    { inst: 'tamb', vol: 0.6, notes: rep('r:1 C6:1', 32) },
  ] },
};

function compile(def) {
  const events = [];
  let len = 0;
  for (const p of def.parts) {
    let b = 0;
    for (const [n, d] of seq(p.notes)) { if (n) events.push({ b, d, n, inst: p.inst, v: p.vol }); b += d; }
    len = Math.max(len, b);
  }
  events.sort((a, b) => a.b - b.b);
  return { events, len, spu: 60 / def.tempo };
}
const compiled = {};

/** Cross-fade to a song by name (or null for silence). */
export function playMusic(name, { loop = true, fade = 1.2 } = {}) {
  if (!ctx) return;
  if (current && current.name === name) return;
  const now = ctx.currentTime;
  if (current) {
    const old = current.out;
    old.gain.cancelScheduledValues(now); old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + fade);
    setTimeout(() => old.disconnect(), (fade + 4) * 1000);
    current = null;
  }
  if (!name) return;
  const c = compiled[name] || (compiled[name] = compile(SONGS[name]));
  const out = gain(0); out.connect(musicBus);
  out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(1, now + 0.6);
  current = { name, ...c, out, t0: now + 0.15, i: 0, loop: 0, looping: loop };
}

function schedule() {
  if (!current || !ctx || ctx.state !== 'running') return;
  const ahead = ctx.currentTime + 0.3;
  for (;;) {
    const c = current, e = c.events[c.i];
    if (!e) return;
    const t = c.t0 + (c.loop * c.len + e.b) * c.spu;
    if (t > ahead) return;
    if (t > ctx.currentTime - 0.05) for (const m of e.n) voice(e.inst, m, t, e.d * c.spu, e.v, c.out);
    c.i++;
    if (c.i >= c.events.length) {
      if (!c.looping) { current = null; return; }
      c.i = 0; c.loop++;
    }
  }
}

/* --------------------------------------------------------------- ambience */

/** Background beds: wind (0..1), fire crackle, clock tick. */
export function setAmbience({ wind = 0, fire = false, tick = false } = {}) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (!ambient) {
    const bp = filter('bandpass', 500, 0.8), g = gain(0);
    const l = ctx.createOscillator(), lg = gain(260); l.frequency.value = 0.13; l.connect(lg).connect(bp.frequency); l.start();
    noise(now, bp); bp.connect(g).connect(sfxBus);
    ambient = { wind: g, fire: false, tick: false, timer: null };
    ambient.timer = setInterval(ambTick, 1000 / 12);
  }
  ambient.wind.gain.setTargetAtTime(wind * 0.35, now, 0.8);
  ambient.fire = fire; ambient.tick = tick;
}
let tickPhase = 0;
function ambTick() {
  const t = ctx.currentTime;
  if (ambient.fire && Math.random() < 0.45) {
    const hp = filter('highpass', 1500 + Math.random() * 3000); hp.connect(sfxBus);
    const g = pluckEnv(t, 0.08 + Math.random() * 0.12, 0.001, 0.02 + Math.random() * 0.03, hp); noise(t, g, 0.08);
  }
  if (ambient.tick && ++tickPhase % 12 === 0) {
    const bp = filter('bandpass', tickPhase % 24 ? 2400 : 1900, 6); bp.connect(sfxBus);
    const g = pluckEnv(t, 0.5, 0.001, 0.03, bp); noise(t, g, 0.05);
  }
}

/* ---------------------------------------------------------------- effects */

const now = () => ctx.currentTime;
const ok = () => !!ctx;

export const sfx = {

  honk() {
    if (!ok()) return;
    [0, 0.28].forEach((dt) => {
      const t = now() + dt; const lp = filter('lowpass', 1400); lp.connect(sfxBus);
      const g = padEnv(t, 0.35, 0.01, 0.18, 0.05, lp);
      [370, 466].forEach((f) => osc('square', f, t, g).stop(t + 0.3));
    });
  },
  engine(dur = 2.5) {
    if (!ok()) return;
    const t = now(); const lp = filter('lowpass', 300); lp.connect(sfxBus);
    const g = padEnv(t, 0.35, 0.2, dur - 0.6, 0.6, lp);
    const o = osc('sawtooth', 45, t, g); o.frequency.linearRampToValueAtTime(90, t + dur * 0.6); o.stop(t + dur + 0.2);
  },
  chitter(pitch = 1, n = 4) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.07; const bp = filter('bandpass', 2200 * pitch, 3); bp.connect(sfxBus);
      const g = padEnv(t, 0.3, 0.005, 0.03, 0.02, bp);
      const o = osc('sawtooth', (900 + Math.random() * 300) * pitch, t, g); o.frequency.exponentialRampToValueAtTime(600 * pitch, t + 0.05); o.stop(t + 0.1);
    }
  },
  hoot() {
    if (!ok()) return;
    [0, 0.45, 0.65].forEach((dt, i) => {
      const t = now() + dt; const g = padEnv(t, 0.45, 0.04, i ? 0.12 : 0.3, 0.12, sfxBus);
      const o = osc('sine', i ? 420 : 380, t, g); o.frequency.linearRampToValueAtTime(i ? 360 : 340, t + 0.3); o.stop(t + 0.6);
    });
  },
  slip() {
    if (!ok()) return;
    const t = now(); const g = padEnv(t, 0.3, 0.01, 0.35, 0.1, sfxBus);
    const o = osc('triangle', 300, t, g); o.frequency.exponentialRampToValueAtTime(1500, t + 0.4); o.stop(t + 0.6);
    setTimeout(() => this.crash(), 650);
  },
  crash() {
    if (!ok()) return;
    const t = now(); const lp = filter('lowpass', 2500); lp.connect(sfxBus);
    const g = pluckEnv(t, 0.6, 0.002, 0.4, lp); noise(t, g, 0.5);
    this.thud();
  },
  boing() {
    if (!ok()) return;
    const t = now(); const g = pluckEnv(t, 0.4, 0.005, 0.5, sfxBus);
    const o = osc('sine', 180, t, g); o.frequency.exponentialRampToValueAtTime(520, t + 0.12); o.frequency.exponentialRampToValueAtTime(160, t + 0.45);
    vibrato(o, t, 18, 80); o.stop(t + 0.7);
  },
  rumble(n = 10) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.06 + Math.random() * 0.04;
      const g = pluckEnv(t, 0.25, 0.002, 0.08, sfxBus); const o = osc('sine', 160 + Math.random() * 80, t, g); o.frequency.exponentialRampToValueAtTime(90, t + 0.06); o.stop(t + 0.2);
    }
  },
  creak() {
    if (!ok()) return;
    const t = now(); const bp = filter('bandpass', 900, 8); bp.connect(sfxBus);
    const g = padEnv(t, 0.35, 0.1, 0.7, 0.2, bp);
    const o = osc('sawtooth', 70, t, g); o.frequency.linearRampToValueAtTime(110, t + 0.5); o.frequency.linearRampToValueAtTime(80, t + 1); o.stop(t + 1.2);
  },
  jingle(n = 6) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.09 + Math.random() * 0.03;
      [5.1, 7.3].forEach((m) => { const g = pluckEnv(t, 0.08, 0.001, 0.3, sfxBus); osc('sine', 500 * m * (0.97 + Math.random() * 0.06), t, g).stop(t + 0.5); });
    }
  },
  pop() {
    if (!ok()) return;
    const t = now(); const g = pluckEnv(t, 0.5, 0.002, 0.08, sfxBus); const o = osc('sine', 400, t, g); o.frequency.exponentialRampToValueAtTime(900, t + 0.05); o.stop(t + 0.2);
  },
  splat() {
    if (!ok()) return;
    const t = now(); const lp = filter('lowpass', 1200); lp.connect(sfxBus);
    const g = pluckEnv(t, 0.8, 0.003, 0.25, lp); noise(t, g, 0.4);
  },
  hourChime(n = 12) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) INST.bell(mtof(64), now() + i * 0.55, 1.2, 0.6, sfxBus);
  },
  tap() { if (!ok()) return; const t = now(); const g = pluckEnv(t, 0.15, 0.002, 0.06, sfxBus); osc('sine', 900, t, g).frequency.exponentialRampToValueAtTime(1400, t + 0.05); },
  page() { if (!ok()) return; const t = now(); const bp = filter('bandpass', 3000, 0.7); bp.connect(sfxBus); const g = padEnv(t, 0.08, 0.04, 0.12, 0.1, bp); noise(t, g, 0.3); },
  knock() {
    if (!ok()) return;
    [0, 0.32, 0.64].forEach((dt, i) => {
      const t = now() + dt;
      const lp = filter('lowpass', 900); lp.connect(sfxBus);
      const g = pluckEnv(t, 0.9, 0.002, 0.12, lp); noise(t, g, 0.2);
      const g2 = pluckEnv(t, 0.7 - i * 0.1, 0.002, 0.15, sfxBus); const o = osc('sine', 140, t, g2); o.frequency.exponentialRampToValueAtTime(70, t + 0.1); o.stop(t + 0.4);
      const g3 = pluckEnv(t, 0.06, 0.001, 0.4, sfxBus); osc('triangle', 820, t, g3).stop(t + 0.6);
    });
  },
  chime(n = 1) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) INST.bell(mtof(45), now() + i * 2.2, 3, 2.2, sfxBus);
  },
  chains(len = 1.6) {
    if (!ok()) return;
    const n = Math.floor(len * 14);
    for (let i = 0; i < n; i++) {
      const t = now() + i * (len / n) + Math.random() * 0.05;
      const hp = filter('highpass', 2500); hp.connect(sfxBus);
      const g = pluckEnv(t, 0.15 + Math.random() * 0.2, 0.001, 0.04, hp); noise(t, g, 0.1);
      const g2 = pluckEnv(t, 0.05, 0.001, 0.2 + Math.random() * 0.2, sfxBus);
      osc('sine', 2200 + Math.random() * 2600, t, g2).stop(t + 0.6);
    }
  },
  moan(dur = 2.6) {
    if (!ok()) return;
    const t = now();
    const f1 = filter('bandpass', 700, 6), f2 = filter('bandpass', 1100, 7); const mix = gain(1);
    f1.connect(mix); f2.connect(mix); mix.connect(sfxBus);
    const g = padEnv(t, 0.5, 0.5, dur - 0.9, 0.8, f1); g.connect(f2);
    const o = osc('sawtooth', 200, t, g);
    o.frequency.linearRampToValueAtTime(170, t + dur * 0.4); o.frequency.linearRampToValueAtTime(240, t + dur * 0.75); o.frequency.linearRampToValueAtTime(150, t + dur);
    const l = vibrato(o, t, 4.5, 40); o.stop(t + dur + 0.2); l.stop(t + dur + 0.2);
    f1.frequency.linearRampToValueAtTime(400, t + dur);
  },
  whoosh(dur = 0.9) {
    if (!ok()) return;
    const t = now(); const bp = filter('bandpass', 300, 1.5); bp.connect(sfxBus);
    bp.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.6); bp.frequency.exponentialRampToValueAtTime(600, t + dur);
    const g = padEnv(t, 0.5, dur * 0.5, 0, dur * 0.5, bp); noise(t, g, dur + 0.1);
  },
  sparkle(n = 5) {
    if (!ok()) return;
    const scale = [79, 83, 86, 88, 91, 95, 98];
    for (let i = 0; i < n; i++) INST.celesta(mtof(scale[Math.floor(Math.random() * scale.length)]), now() + i * 0.07, 0.3, 0.5, sfxBus);
  },
  collect() {
    if (!ok()) return;
    [84, 88, 91, 96].forEach((m, i) => INST.musicbox(mtof(m), now() + i * 0.06, 0.4, 0.8, sfxBus));
  },
  magic() {
    if (!ok()) return;
    [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => INST.celesta(mtof(m), now() + i * 0.08, 0.5, 0.7, sfxBus));
  },
  coins() {
    if (!ok()) return;
    for (let i = 0; i < 7; i++) {
      const t = now() + i * 0.09 + Math.random() * 0.04;
      [3.1, 4.3].forEach((m) => { const g = pluckEnv(t, 0.07, 0.001, 0.25, sfxBus); osc('sine', 1100 * m * (0.95 + Math.random() * 0.1), t, g).stop(t + 0.5); });
    }
  },
  peal() {
    if (!ok()) return;
    const bells = [79, 77, 76, 74, 72, 71, 69, 67];
    for (let r = 0; r < 3; r++) bells.forEach((m, i) => INST.bell(mtof(m - 12), now() + (r * 8 + i) * 0.28, 1, 0.55, sfxBus));
  },
  thud() {
    if (!ok()) return;
    const t = now(); const g = pluckEnv(t, 0.8, 0.002, 0.3, sfxBus); const o = osc('sine', 90, t, g); o.frequency.exponentialRampToValueAtTime(40, t + 0.3); o.stop(t + 0.8);
  },
  swish() {
    if (!ok()) return;
    const t = now(); const hp = filter('bandpass', 2000, 0.6); hp.connect(sfxBus); const g = padEnv(t, 0.25, 0.15, 0.3, 0.4, hp); noise(t, g, 1);
  },
  reveal() {
    if (!ok()) return;
    this.whoosh(1.2);
    [55, 59, 62, 67, 71, 74, 79].forEach((m, i) => INST.musicbox(mtof(m + 12), now() + 0.4 + i * 0.07, 0.5, 0.8, sfxBus));
  },
  // voices
  cat(kind = 'grumble') {
    if (!ok()) return;
    const sylls = kind === 'grumble' ? [[230, 170, 0.22], [200, 150, 0.34]] : kind === 'humbug' ? [[260, 190, 0.18], [0, 0, 0.12], [240, 200, 0.16], [210, 150, 0.3]] : [[420, 620, 0.25], [600, 420, 0.3]];
    let t = now();
    for (const [a, b, d] of sylls) {
      if (a) {
        const f1 = filter('bandpass', kind === 'meow' ? 1400 : 800, 4); f1.connect(sfxBus);
        const g = padEnv(t, 0.6, 0.02, d * 0.6, d * 0.4, f1);
        const o = osc('sawtooth', a, t, g); o.frequency.exponentialRampToValueAtTime(b, t + d); o.stop(t + d + 0.1);
        f1.frequency.linearRampToValueAtTime(kind === 'meow' ? 900 : 500, t + d);
      }
      t += d;
    }
  },
  squeak(n = 2) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.14; const g = padEnv(t, 0.08, 0.01, 0.06, 0.03, sfxBus);
      const o = osc('sine', 2600, t, g); o.frequency.exponentialRampToValueAtTime(3400, t + 0.08); o.stop(t + 0.15);
    }
  },
  bark(n = 1) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 0.3; const bp = filter('bandpass', 700, 1.2); bp.connect(sfxBus);
      const g = padEnv(t, 0.7, 0.01, 0.07, 0.08, bp);
      const o = osc('sawtooth', 340, t, g); o.frequency.exponentialRampToValueAtTime(180, t + 0.14); o.stop(t + 0.2);
      const gn = padEnv(t, 0.2, 0.005, 0.05, 0.05, bp); noise(t, gn, 0.15);
    }
  },
  squawk() {
    if (!ok()) return;
    const t = now(); const bp = filter('bandpass', 2200, 2); bp.connect(sfxBus);
    const g = padEnv(t, 0.45, 0.01, 0.14, 0.06, bp);
    const o = osc('sawtooth', 1100, t, g); o.frequency.linearRampToValueAtTime(1700, t + 0.08); o.frequency.linearRampToValueAtTime(1300, t + 0.2);
    const am = ctx.createOscillator(), ag = gain(400); am.frequency.value = 70; am.connect(ag).connect(o.frequency); am.start(t); am.stop(t + 0.3); o.stop(t + 0.3);
  },
  hush() {
    if (!ok()) return;
    const t = now(); const g = padEnv(t, 0.5, 0.6, 1.2, 1.4, sfxBus);
    [36, 43, 48].forEach((m) => osc('sine', mtof(m), t, g).stop(t + 3.5));
  },
};
