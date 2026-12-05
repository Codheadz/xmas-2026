// A Christmas Carol: an animated story in five staves, one interaction per scene.
import { retriever, conure } from './art.js';
import { scrooge, marley, mouse, yetToCome } from './cast.js';
import * as S from './scenes.js';
import { initAudio, playMusic, setAmbience, setMusic, setSfx, sfx } from './audio.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage'), world = $('#world'), card = $('#card');
const caption = $('#caption'), capWho = caption.querySelector('.speaker'), capText = caption.querySelector('.text');
const hintEl = $('#hint'), staveEl = $('#stave');
// Test mode: ?stave=N jumps ahead, ?demo plays every interaction by itself.
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo'), START = +params.get('stave') || 0, PAUSE = +params.get('pause') || 0;
if (params.has('still')) document.documentElement.classList.add('still');
let sayCount = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, DEMO ? Math.min(ms, 300) : ms));
// headless test browsers barely run animation frames, so the demo uses timers
const raf = DEMO ? (f) => setTimeout(() => f(performance.now()), 16) : requestAnimationFrame;
addEventListener('error', (e) => { document.body.dataset.error = e.message; });
addEventListener('unhandledrejection', (e) => { document.body.dataset.error = String(e.reason); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------------ layout */

let scale = 1;
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  scale = Math.max(w / 400, h / 720);
  world.style.transform = `translate(${(w - 400 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`;
  snow.resize();
}
// pointer position in world units (0..400, 0..720)
function toWorld(e) {
  const r = world.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 720 };
}

/* ------------------------------------------------------------ falling snow */

const snow = (() => {
  const cv = $('#snow'), cx = cv.getContext('2d');
  let flakes = [], target = 0, w = 0, h = 0, dpr = 1, running = false, last = 0;
  const add = () => flakes.push({ x: Math.random() * w, y: -10, r: 1 + Math.random() * 2.6, s: 20 + Math.random() * 40, d: Math.random() * 6 });
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    while (flakes.length < target) { add(); flakes[flakes.length - 1].y = Math.random() * h; }
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.fillStyle = '#ffffffd8';
    flakes = flakes.filter((f) => {
      f.y += f.s * dt; f.d += dt; f.x += Math.sin(f.d) * 12 * dt;
      cx.beginPath(); cx.arc(f.x * dpr, f.y * dpr, f.r * dpr, 0, 7); cx.fill();
      if (f.y > h + 5) { if (flakes.length <= target) { f.y = -5; f.x = Math.random() * w; return true; } return false; }
      return true;
    });
    if (target || flakes.length) requestAnimationFrame(frame); else { running = false; cx.clearRect(0, 0, cv.width, cv.height); }
  }
  return {
    set(n) { target = n; if (!running && n) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
    resize() { dpr = Math.min(2, devicePixelRatio || 1); w = stage.clientWidth; h = stage.clientHeight; cv.width = w * dpr; cv.height = h * dpr; },
  };
})();

/* ------------------------------------------------------------ scene pieces */

let cur = null;
function scene(bg, { fg = '', cls = '' } = {}) {
  const el = document.createElement('div');
  el.className = `scene ${cls}`;
  el.innerHTML = bg + fg;
  world.appendChild(el);
  setTimeout(() => el.classList.add('in'), 30);
  const old = cur;
  cur = el;
  if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 1000); }
  return el;
}
/** An actor placed by left / bottom / width, all in % of the story frame. */
function actor(svg, l, b, w, cls = '') {
  if (b <= 9) b += 8; // stand clear of the caption box
  const d = document.createElement('div');
  d.className = `actor ${cls}`;
  Object.assign(d.style, { left: `${l}%`, bottom: `${b}%`, width: `${w}%` });
  d.innerHTML = svg;
  cur.appendChild(d);
  return d;
}
const moveTo = (el, l, b) => { if (l != null) el.style.left = `${l}%`; if (b != null) el.style.bottom = `${b}%`; };
const pulse = (el, cls, ms = 600) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
function flash(gold = false) { const f = document.createElement('div'); f.className = `flash${gold ? ' gold' : ''}`; stage.appendChild(f); setTimeout(() => f.remove(), 1500); }
function place(el, x, y) { el.style.left = `${x / 4}%`; el.style.top = `${y / 7.2}%`; }

/* ---------------------------------------------------------------- captions */

let reformed = false;
const VOICE = {
  scrooge: ['Scrooge', () => sfx.cat(reformed ? 'meow' : 'grumble')],
  bob: ['Bob Cratchit', () => sfx.squeak(2)],
  tim: ['Tiny Tim', () => sfx.squeak(3)],
  marley: ["Marley's Ghost", () => sfx.moan(1.8)],
  past: ['Ghost of Christmas Past', () => sfx.squawk()],
  present: ['Ghost of Christmas Present', () => sfx.bark(1)],
  yet: ['Ghost of Christmas Yet to Come', null],
  boy: ['A boy in the street', () => sfx.squeak(1)],
  fezziwig: ['Old Fezziwig', null],
};
let advance = null;

/**
 * Show a caption and wait for a tap. `who` is a VOICE key (or '' for the narrator),
 * `el` is the actor to bounce, `auto` advances on its own after that many ms.
 */
function say(text, who = '', el = null, { auto = 0, voice = true } = {}) {
  const v = VOICE[who];
  capWho.textContent = v ? v[0] : '';
  caption.classList.toggle('narration', !v);
  caption.classList.remove('waiting');
  caption.classList.add('show');
  if (v && v[1] && voice) v[1]();
  if (el) pulse(el, 'talk', 600);
  capText.textContent = '';
  let i = 0, typing = true;
  const chars = [...text];
  return new Promise((resolve) => {
    const typer = setInterval(() => {
      i += 2; capText.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) finishTyping();
    }, 28);
    let autoTimer = null;
    function finishTyping() {
      clearInterval(typer); typing = false; capText.textContent = text; caption.classList.add('waiting');
      if (DEMO && PAUSE && ++sayCount >= PAUSE) return;
      if (auto || DEMO) autoTimer = setTimeout(done, DEMO ? 150 : auto);
    }
    function done() { clearTimeout(autoTimer); advance = null; caption.classList.remove('waiting'); resolve(); }
    advance = () => { if (typing) finishTyping(); else { sfx.page(); done(); } };
  });
}
function hideCaption() { caption.classList.remove('show', 'waiting'); }
function hint(text) { hintEl.textContent = text || ''; hintEl.classList.toggle('show', !!text); }

stage.addEventListener('pointerup', (e) => {
  if (!advance || e.target.closest('button, .hotspot, .prop, .wipe')) return;
  advance();
});
addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && advance) { e.preventDefault(); advance(); } });

/* ------------------------------------------------------------ interactions */

/** Wait for a tap on a glowing ring at (x, y) in world units. */
function tapAt(x, y, size, text, { square = false, w = size, h = size } = {}) {
  hint(text);
  const b = document.createElement('button');
  b.className = `hotspot${square ? ' square' : ''}`;
  b.setAttribute('aria-label', text);
  Object.assign(b.style, { width: `${w / 4}%`, height: `${h / 7.2}%` });
  place(b, x, y);
  cur.appendChild(b);
  if (DEMO && !(PAUSE && sayCount >= PAUSE - 1)) setTimeout(() => b.click(), 300);
  return new Promise((resolve) => {
    b.addEventListener('click', () => { b.remove(); hint(''); sfx.tap(); resolve(); }, { once: true });
  });
}

/** Drag a prop until its centre is within `r` of (tx, ty). */
function dragTo(el, tx, ty, r, text, { zone = true } = {}) {
  hint(text);
  el.classList.add('prop');
  let ring = null;
  if (zone) { ring = document.createElement('div'); ring.className = 'dropzone'; Object.assign(ring.style, { width: `${(r * 1.6) / 4}%`, height: `${(r * 1.6) / 7.2}%` }); place(ring, tx, ty); cur.appendChild(ring); }
  if (DEMO) setTimeout(() => {
    const r = el.getBoundingClientRect(), w = world.getBoundingClientRect();
    const c = { x: ((r.left + r.width / 2 - w.left) / w.width) * 400, y: ((r.top + r.height / 2 - w.top) / w.height) * 720 };
    const o = { pointerId: 1, bubbles: true, clientX: 0, clientY: 0 };
    const at = (x, y) => ({ ...o, clientX: w.left + (x / 400) * w.width, clientY: w.top + (y / 720) * w.height });
    el.dispatchEvent(new PointerEvent('pointerdown', at(c.x, c.y)));
    el.dispatchEvent(new PointerEvent('pointermove', at(tx, ty)));
    el.dispatchEvent(new PointerEvent('pointerup', at(tx, ty)));
  }, 300);
  return new Promise((resolve) => {
    let start = null;
    const centre = () => { const a = el.getBoundingClientRect(), w = world.getBoundingClientRect(); return { x: ((a.left + a.width / 2 - w.left) / w.width) * 400, y: ((a.top + a.height / 2 - w.top) / w.height) * 720 }; };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      start = { p: toWorld(e), l: parseFloat(el.style.left), b: parseFloat(el.style.bottom), c: centre() };
      start.last = start.p;
      el.classList.add('dragging'); sfx.tap();
    });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const p = toWorld(e);
      start.last = p;
      el.style.left = `${start.l + ((p.x - start.p.x) / 400) * 100}%`;
      el.style.bottom = `${start.b - ((p.y - start.p.y) / 720) * 100}%`;
    });
    const up = () => {
      if (!start) return;
      el.classList.remove('dragging');
      // where the prop's centre is now, from the pointer (its rect may still be animating)
      const c = { x: start.c.x + start.last.x - start.p.x, y: start.c.y + start.last.y - start.p.y };
      if (Math.hypot(c.x - tx, (c.y - ty) * 0.8) < r) {
        el.classList.remove('prop'); ring?.remove(); hint('');
        el.style.left = `${parseFloat(el.style.left) + ((tx - c.x) / 400) * 100}%`;
        el.style.bottom = `${parseFloat(el.style.bottom) - ((ty - c.y) / 720) * 100}%`;
        start = null; resolve();
      } else { el.style.left = `${start.l}%`; el.style.bottom = `${start.b}%`; start = null; }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
}

function sparkAt(x, y, n = 3) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div'); s.className = 'spark';
    place(s, x, y);
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
    s.style.setProperty('--dy', `${20 + Math.random() * 60}px`);
    cur.appendChild(s); setTimeout(() => s.remove(), 1000);
  }
}
function notesFrom(x, y, ms) {
  const glyphs = ['♪', '♫', '♩', '♬'];
  const id = setInterval(() => {
    const n = document.createElement('div'); n.className = 'note';
    n.textContent = glyphs[Math.floor(Math.random() * 4)];
    place(n, x, y); n.style.setProperty('--dx', `${(Math.random() - 0.3) * 80}px`);
    cur.appendChild(n); setTimeout(() => n.remove(), 2500);
  }, 420);
  setTimeout(() => clearInterval(id), ms);
}

/* -------------------------------------------------------------- the cards */

function showCard(html, { cls = '' } = {}) {
  card.className = cls;
  card.innerHTML = html;
  setTimeout(() => card.classList.add('show'), 30);
}
function hideCard() { card.classList.remove('show'); }
async function staveCard(n, title) {
  hideCaption(); hint('');
  staveEl.textContent = `Stave ${n}`;
  showCard(`<div><div class="card-kicker">Stave ${['', 'One', 'Two', 'Three', 'Four', 'Five'][n]}</div><h2 class="card-title">${title}</h2></div>`);
  sfx.page();
  await sleep(2800);
}

/* ================================================================ STORY == */

async function stave1() {
  await staveCard(1, 'Marley’s Ghost');
  // --- counting house
  scene(S.countingHouse());
  setAmbience({ wind: 0.35 }); snow.set(0);
  const bob = actor(mouse(), 14, 12, 28, 'shiver');
  const sc = actor(scrooge({ hat: 'top' }), 60, 8, 34);
  hideCard(); await sleep(900);
  await say('Marley was dead, to begin with. Seven years dead, this very Christmas Eve.');
  await say('But his old partner, Ebenezer Scrooge, a squeezing, grasping, covetous old cat, kept right on counting his money.');
  await say('His clerk, Bob Cratchit, shivered by a fire so small it looked like one coal.', '', bob);
  hideCaption();
  await tapAt(232, 440, 64, 'Someone’s at the keyhole. Tap it!');
  playMusic('singer', { fade: 0.6 });
  notesFrom(232, 430, 5200);
  await say('A carol singer stooped down at the keyhole: “God rest ye merry, gentlemen, let nothing you dismay!”', '', null, { auto: 2600 });
  playMusic(null, { fade: 0.15 });
  sc.classList.add('shout'); sfx.thud(); sfx.cat('humbug');
  await say('Bah! Humbug!', 'scrooge', null, { voice: false });
  sc.classList.remove('shout');
  await say('The singer fled in terror, leaving the keyhole to the fog.');
  bob.classList.remove('shiver');
  await say('If quite convenient, sir… tomorrow is Christmas Day. Might I have the whole day off?', 'bob', bob);
  await say('A poor excuse for picking a man’s pocket every twenty-fifth of December! Be here all the earlier next morning.', 'scrooge', sc);

  // --- the knocker
  hideCaption();
  const door = scene(S.frontDoor());
  setAmbience({ wind: 0.6 }); snow.set(40);
  const sc2 = actor(scrooge({ hat: 'top' }), 6, 3, 32);
  const face = document.createElement('div');
  face.className = 'marley-face';
  face.innerHTML = marley().replace(/viewBox="[^"]*"/, 'viewBox="88 26 124 124"');
  Object.assign(face.style, { width: `${84 / 4}%`, height: `${84 / 7.2}%` });
  place(face, 158, 334); door.appendChild(face);
  await sleep(900);
  await say('Scrooge walked home through the fog and darkness to his gloomy old house.');
  hideCaption();
  await tapAt(200, 392, 96, 'Tap the door knocker');
  door.classList.add('ghosted'); face.classList.add('on'); sc2.classList.add('scared');
  sfx.moan(2.6);
  await say('It was not a knocker. It was Marley’s face, with a dismal light about it, like a bad lobster in a dark cellar.');
  door.classList.remove('ghosted'); face.classList.remove('on'); sc2.classList.remove('scared');
  await say('Pooh, pooh!', 'scrooge', sc2);
  sfx.knock();
  moveTo(sc2, 30); sc2.classList.add('away');
  await say('He shut the door with a bang that rang through the house like thunder.');
}

async function stave1b() {
  hideCaption();
  const room = scene(S.bedroom());
  setAmbience({ wind: 0.15, tick: true }); snow.set(0);
  const sc = actor(scrooge({ outfit: 'gown', hat: 'night' }), 36, 6, 38);
  await sleep(900);
  await say('Scrooge locked himself in, put on his nightgown and nightcap, and sat down by the fire with his gruel.');
  sfx.chains(2.4);
  await say('Then, from deep below, came a clanking noise, as if someone were dragging a heavy chain up the stairs…');
  const mar = actor(marley(), -40, 30, 46, 'hidden');
  sc.classList.add('scared'); playMusic('ghost');
  await sleep(50); mar.classList.remove('hidden'); moveTo(mar, 2); sfx.moan(2.8);
  await sleep(1300);
  await say('How now! What do you want with me?', 'scrooge', sc);
  await say('In life I was your partner, Jacob Marley.', 'marley', mar);
  sfx.chains(1.4);
  await say('I wear the chain I forged in life. I made it link by link, and yard by yard!', 'marley', mar, { voice: false });
  await say('You will be haunted by Three Spirits. Expect the first tomorrow, when the bell tolls One.', 'marley', mar);
  sfx.chains(1.2); moveTo(mar, 20, 46); mar.classList.add('away');
  await say('The ghost floated backwards out of the window, and was gone into the night.');
  sc.classList.remove('scared');
  playMusic(null, { fade: 3 });
  await say('Scrooge went straight to bed and fell asleep upon the instant. When he woke, the clock was about to strike…');
  hideCaption();
  await tapAt(336, 400, 80, 'Tap the clock', { square: true, w: 84, h: 400 });
  room.classList.add('strike');
  await sleep(2200);
  sfx.chime(1);
  sc.classList.add('scared');
  await say('Ding, dong! ONE.', '', null, { auto: 1800 });

  // --- Stave Two: the conure arrives in the bedroom
  await staveCard(2, 'The First of the Three Spirits');
  hideCard();
  flash(true); sfx.magic(); playMusic('past');
  const past = actor(conure({ past: true }), 4, 42, 50, 'appear');
  setAmbience({ tick: true });
  await sleep(1400);
  await say('Light flashed up in the room, and there stood a strange little figure with a bright clear jet of light springing from its head.');
  await say('I am the Ghost of Christmas Past.', 'past', past);
  await say('Long past?', 'scrooge', sc);
  await say('No. Your past. Rise, and walk with me!', 'past', past);
}

async function stave2() {
  hideCaption();
  sfx.whoosh(1.4);
  const sky = scene('<div class="strip">' + S.rooftops({ width: 1600 }) + '</div>');
  setAmbience({ wind: 0.45 }); snow.set(30);
  const strip = sky.querySelector('.strip');
  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  flyer.innerHTML = `<div class="rider scared">${scrooge({ outfit: 'gown', hat: 'night' })}</div>` + conure({ past: true });
  sky.appendChild(flyer);
  await sleep(700);
  await say('They passed through the wall and flew out over the snowy rooftops of London.', '', null, { auto: 2600 });
  hideCaption();
  hint('Drag to fly. Catch 6 glowing memories ✦ 0/6');
  await new Promise((resolve) => {
    let y = 300, ty = 300, got = 0, spawn = 0, last = performance.now();
    const t0 = last, orbs = [];
    const onMove = (e) => { ty = clamp(toWorld(e).y, 70, 470); };
    stage.addEventListener('pointerdown', onMove);
    stage.addEventListener('pointermove', onMove);
    function step(t) {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const el = (t - t0) / 1000;
      strip.style.transform = `translateX(${-Math.min(75, el * 1.9)}%)`;
      y += (ty - y) * Math.min(1, dt * 6);
      const tilt = clamp((ty - y) * 0.15, -14, 14);
      flyer.style.left = '6%'; flyer.style.top = `${(y - 90) / 7.2}%`; flyer.style.transform = `rotate(${tilt}deg)`;
      spawn -= dt;
      if (spawn <= 0 && got + orbs.length < 9) {
        spawn = 1.5;
        const o = document.createElement('div'); o.className = 'orb';
        o.x = 430; o.y = 90 + Math.random() * 360; sky.appendChild(o); orbs.push(o);
      }
      const fx = 6 * 4 + 120, fy = y;
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        o.x -= 130 * dt; place(o, o.x, o.y);
        if (Math.hypot(o.x - fx, o.y - fy) < 62) {
          got++; o.classList.add('got'); orbs.splice(i, 1); setTimeout(() => o.remove(), 500);
          sfx.collect(); sparkAt(o.x, o.y, 5);
          hint(`Drag to fly. Catch 6 glowing memories ✦ ${got}/6`);
        } else if (o.x < -30) { o.remove(); orbs.splice(i, 1); }
      }
      if (got >= 6 || el > 45 || (DEMO && el > 2)) {
        stage.removeEventListener('pointerdown', onMove); stage.removeEventListener('pointermove', onMove);
        orbs.forEach((o) => o.remove());
        flyer.style.transition = 'left 1.4s ease-in, top 1.4s ease-in';
        flyer.style.left = '110%'; flyer.style.top = '30%';
        sfx.whoosh(1.2); hint('');
        setTimeout(resolve, 1300);
        return;
      }
      raf(step);
    }
    raf(step);
  });

  // --- Fezziwig's
  const hall = scene(S.fezziwig());
  setAmbience({ fire: true }); snow.set(0); playMusic(null, { fade: 1.5 });
  const young = actor(scrooge({ young: true }), 34, 4, 34);
  const old = actor(scrooge({ outfit: 'gown', hat: 'night' }), 66, 3, 24, 'unseen');
  const past = actor(conure({ past: true }), 56, 50, 34);
  await sleep(900);
  await say('Why, it’s old Fezziwig’s warehouse! I was apprenticed here!', 'scrooge', old);
  old.classList.add('happy');
  await say('And there was young Scrooge himself, with his fellow apprentice, finishing work on Christmas Eve.', '', young);
  await say('Yo ho, my boys! No more work tonight. Christmas Eve! Clear away, and let’s have lots of room here!', 'fezziwig');
  hideCaption();
  await tapAt(80, 455, 110, 'Tap the fiddler to start the dance');
  hall.classList.add('fiddling'); playMusic('fezziwig', { fade: 0.3 });
  young.classList.add('happy', 'dance');
  await sleep(2600);
  await say('In came the fiddler, and in came all the dancers, and away they went to Sir Roger de Coverley!');
  await say('He had the power to make us happy or unhappy, and the happiness he gave was quite as great as if it cost a fortune.', 'scrooge', old);
  await say('Something wrong?', 'past', past);
  await say('No… I should like to be able to say a word or two to my clerk just now. That’s all.', 'scrooge', old);
}

async function stave3() {
  playMusic(null, { fade: 2 });
  await staveCard(3, 'The Second of the Three Spirits');
  playMusic('present');
  const out = scene(S.cratchitOutside());
  setAmbience({ wind: 0.2 }); snow.set(35);
  const pres = actor(retriever({ present: true }), 2, 3, 54, 'appear');
  const sc = actor(scrooge({ outfit: 'gown', hat: 'night' }), 64, 4, 28);
  const torch = actor(S.torch(), 40, 36, 18);
  hideCard(); await sleep(1200);
  await say('I am the Ghost of Christmas Present. Look upon me!', 'present', pres);
  await say('Spirit, conduct me where you will. Tonight, if you have aught to teach me, let me profit by it.', 'scrooge', sc);
  await say('The jolly Giant led Scrooge through the snowy streets to Bob Cratchit’s little house. It had only four rooms.');
  hideCaption();
  // sprinkle cheer: drag the torch over the house
  hint('Drag the torch over the house to sprinkle Christmas cheer');
  const meter = document.createElement('div'); meter.className = 'meter'; meter.innerHTML = '<i></i>'; meter.style.top = '15%';
  out.appendChild(meter);
  torch.classList.add('prop');
  await new Promise((resolve) => {
    let start = null, cheer = 0, lastP = null, lastSound = 0;
    torch.addEventListener('pointerdown', (e) => {
      e.preventDefault(); try { torch.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      start = { p: toWorld(e), l: parseFloat(torch.style.left), b: parseFloat(torch.style.bottom) }; lastP = start.p;
      torch.classList.add('dragging');
    });
    torch.addEventListener('pointermove', (e) => {
      if (!start) return;
      const p = toWorld(e);
      torch.style.left = `${start.l + ((p.x - start.p.x) / 400) * 100}%`;
      torch.style.bottom = `${start.b - ((p.y - start.p.y) / 720) * 100}%`;
      const r = torch.getBoundingClientRect(), w = world.getBoundingClientRect();
      const tip = { x: ((r.left + r.width * 0.58 - w.left) / w.width) * 400, y: ((r.top + r.height * 0.1 - w.top) / w.height) * 720 };
      const moved = Math.hypot(p.x - lastP.x, p.y - lastP.y); lastP = p;
      sparkAt(tip.x, tip.y, 1);
      if (tip.x > 90 && tip.x < 320 && tip.y > 180 && tip.y < 660) {
        cheer = Math.min(1, cheer + moved / 1400);
        out.style.setProperty('--cheer', cheer);
        meter.firstChild.style.width = `${cheer * 100}%`;
        if (performance.now() - lastSound > 260) { lastSound = performance.now(); sfx.sparkle(2); }
        if (cheer >= 1) { start = null; torch.classList.remove('dragging', 'prop'); resolve(); }
      }
    });
    const up = () => { start = null; torch.classList.remove('dragging'); };
    if (DEMO) setTimeout(() => { meter.firstChild.style.width = '100%'; out.style.setProperty('--cheer', 1); resolve(); }, 400);
    torch.addEventListener('pointerup', up); torch.addEventListener('pointercancel', up);
  });
  hint(''); meter.remove(); sfx.magic(); flash(true);
  moveTo(torch, 40, 36);
  await say('The torch sprinkled its cheer on the little house, and the windows glowed brighter than ever.');

  // --- inside
  hideCaption();
  const room = scene(S.cratchitInside(), { fg: S.cratchitTable() });
  setAmbience({ fire: true }); snow.set(0);
  const bob = actor(mouse(), 8, 19, 28);
  const tim = actor(mouse({ tim: true }), 64, 19, 26);
  room.appendChild(room.querySelector('.fg'));
  const pud = actor(S.pudding(), 2, 4, 18);
  await sleep(900);
  await say('Inside, the Cratchits were ready for their Christmas dinner. Scrooge watched, unseen.');
  await say('Is the pudding coming?', 'tim', tim);
  hideCaption();
  await dragTo(pud, 200, 548, 60, 'Carry the pudding to the table');
  pud.classList.add('lit'); sfx.magic(); sfx.squeak(4);
  pulse(tim, 'talk'); pulse(bob, 'talk');
  await say('Oh, a wonderful pudding! Blazing in brandy, with Christmas holly stuck into the top. Everybody said so.');
  await say('A merry Christmas to us all, my dears. God bless us!', 'bob', bob);
  await say('God bless us, every one!', 'tim', tim);
  await say('Spirit, tell me if Tiny Tim will live.', 'scrooge');
  await say('I see an empty stool by the fire, and a little crutch with no owner. If these shadows stay unchanged, the child will not be here next Christmas.', 'present');
  await say('No, no! Oh, say he will be spared!', 'scrooge');
}

async function stave4() {
  playMusic(null, { fade: 2 });
  await staveCard(4, 'The Last of the Spirits');
  playMusic('future');
  const yard = scene(S.churchyard());
  setAmbience({ wind: 0.55 }); snow.set(25);
  const yet = actor(yetToCome(), 4, 6, 42, 'hidden');
  const sc = actor(scrooge({ outfit: 'gown', hat: 'night' }), 64, 4, 28, 'scared');
  // snow over the gravestone, to wipe away
  const wipe = document.createElement('canvas');
  wipe.className = 'wipe';
  Object.assign(wipe.style, { left: `${136 / 4}%`, top: `${376 / 7.2}%`, width: `${128 / 4}%`, height: `${270 / 7.2}%` });
  wipe.width = 256; wipe.height = 540;
  const wx = wipe.getContext('2d');
  wx.fillStyle = '#e8eef6';
  wx.beginPath(); wx.moveTo(0, 540); wx.lineTo(0, 120); wx.arc(128, 128, 128, Math.PI, 0); wx.lineTo(256, 540); wx.fill();
  for (let i = 0; i < 400; i++) { wx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#cfd9e8'; wx.globalAlpha = 0.6; wx.beginPath(); wx.arc(Math.random() * 256, 20 + Math.random() * 520, 2 + Math.random() * 5, 0, 7); wx.fill(); }
  wx.globalAlpha = 1;
  yard.appendChild(wipe);
  hideCard(); await sleep(900);
  yet.classList.remove('hidden'); sfx.hush();
  await sleep(900);
  await say('The Phantom slowly, gravely, silently approached. It did not speak. It only pointed.', '', yet);
  await say('Ghost of the Future! I fear you more than any spectre I have seen.', 'scrooge', sc);
  await say('It led him to a lonely churchyard, and pointed to one neglected grave.');
  hideCaption();
  hint('Wipe the snow from the gravestone');
  await new Promise((resolve) => {
    let down = false, last = 0;
    const erase = (e) => {
      const r = wipe.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 256, y = ((e.clientY - r.top) / r.height) * 540;
      wx.globalCompositeOperation = 'destination-out';
      wx.beginPath(); wx.arc(x, y, 30, 0, 7); wx.fill();
      wx.globalCompositeOperation = 'source-over';
      if (performance.now() - last > 120) {
        last = performance.now(); sfx.swish();
        // how much of the name band is clear?
        const band = wx.getImageData(20, 200, 216, 170).data;
        let clear = 0;
        for (let i = 3; i < band.length; i += 32) if (band[i] < 40) clear++;
        if (clear / (band.length / 32) > 0.72) { done(); }
      }
    };
    let finished = false;
    const done = () => { if (finished) return; finished = true; down = false; wipe.style.transition = 'opacity 1s'; wipe.style.opacity = '0'; setTimeout(() => wipe.remove(), 1000); resolve(); };
    wipe.addEventListener('pointerdown', (e) => { e.preventDefault(); try { wipe.setPointerCapture(e.pointerId); } catch { /* synthetic */ } down = true; erase(e); });
    wipe.addEventListener('pointermove', (e) => { if (down) erase(e); });
    wipe.addEventListener('pointerup', () => { if (down) down = false; });
    if (DEMO) setTimeout(done, 400);
  });
  hint(''); sfx.chime(1);
  await say('Scrooge read upon the stone of the neglected grave his own name: EBENEZER SCROOGE.');
  await say('No, Spirit! Oh no, no! I will honour Christmas in my heart, and try to keep it all the year!', 'scrooge', sc);
  await say('Tell me I may yet change these shadows!', 'scrooge', sc);
  flash(); sfx.whoosh(1.4); playMusic(null, { fade: 1.5 });
}

async function stave5() {
  await staveCard(5, 'The End of It');
  reformed = true;
  const room = scene(S.bedroom({ morning: true, open: false }));
  setAmbience({ tick: true }); snow.set(0);
  const sun = document.createElement('div'); sun.className = 'sunlight'; room.appendChild(sun);
  const sc = actor(scrooge({ outfit: 'gown', hat: 'night' }), 30, 6, 40, 'happy');
  hideCard(); await sleep(900);
  await say('Yes! The bedpost was his own. The bed was his own, the room was his own!');
  await say('I don’t know what day of the month it is! I don’t know anything! I’m quite a baby!', 'scrooge', sc);
  hideCaption();
  await tapAt(200, 200, 130, 'Open the curtains', { square: true, w: 170, h: 230 });
  room.classList.add('opened'); sfx.swish(); sun.classList.add('on');
  setTimeout(() => sfx.peal(), 700);
  playMusic('morning');
  sc.classList.add('hop');
  await say('Golden sunlight; heavenly sky; sweet fresh air; merry bells. Oh, glorious! Glorious!');
  await say('What’s today, my fine fellow?', 'scrooge', sc);
  await say('Today? Why, CHRISTMAS DAY!', 'boy');
  await say('I haven’t missed it! The Spirits have done it all in one night!', 'scrooge', sc);

  // --- the prize turkey
  hideCaption();
  const st = scene(S.street(), { cls: 'ringing' });
  setAmbience({}); snow.set(8);
  const sc2 = actor(scrooge({ hat: 'top' }), 56, 4, 34, 'happy');
  const tk = actor(S.turkey(), 8, 8, 32);
  const sign = document.createElement('div'); sign.className = 'signpost'; sign.textContent = 'To Bob Cratchit’s →'; place(sign, 300, 410); st.appendChild(sign);
  await sleep(900);
  await say('Do you know the Poulterer’s? Not the little prize turkey: the big one! Go and buy it!', 'scrooge', sc2);
  await say('I’ll send it to Bob Cratchit’s. He shan’t know who sends it. It’s twice the size of Tiny Tim!', 'scrooge', sc2);
  hideCaption();
  await dragTo(tk, 312, 520, 80, 'Send the turkey to Bob Cratchit’s');
  sfx.coins(); sfx.whoosh(); sign.remove();
  moveTo(tk, 120); tk.classList.add('away');
  await say('It was a Turkey! He never could have stood upon his legs, that bird. He would have snapped ’em short off in a minute, like sticks of sealing-wax.');
}

async function finale() {
  hideCaption();
  playMusic('finale');
  scene(S.street(), { cls: 'ringing' });
  snow.set(14);
  const yet = actor(yetToCome(), 6, 3, 36, 'hidden');
  const dog = actor(retriever(), 7, 3, 36, 'hidden');
  const bird = actor(conure(), 12, 27, 21, 'hidden');
  const bob = actor(mouse(), -30, 3, 22);
  const tim = actor(mouse({ tim: true }), -30, 3, 19);
  const sc = actor(scrooge({ hat: 'top' }), 65, 3, 28, 'happy');
  await sleep(700);
  moveTo(bob, 40); moveTo(tim, 53);
  await sleep(1400);
  await say('A merry Christmas, Bob! I’ll raise your salary, and help your struggling family!', 'scrooge', sc);
  sfx.coins();
  await say('Scrooge was better than his word. He did it all, and infinitely more. And to Tiny Tim, who did NOT die, he was a second father.');
  yet.classList.remove('hidden'); sfx.hush();
  await sleep(700);
  await say('Eh? Spirit? Is that you again?', 'scrooge', sc);
  hideCaption();
  await tapAt(100, 480, 120, 'Tap the hooded figure');
  dog.classList.remove('hidden'); bird.classList.remove('hidden');
  yet.classList.add('drop'); sfx.reveal();
  setTimeout(() => { sfx.bark(2); }, 700); setTimeout(() => sfx.squawk(), 1300);
  dog.classList.add('hop');
  await sleep(1500);
  await say('Under the hood were two old friends. The conure and the golden retriever had been the Spirits all along!');
  sfx.peal();
  await say('God bless us, every one!', 'tim', tim);
  hideCaption();
  await sleep(600);
  snow.set(60);
  showCard(`<div><h2 class="title-art">The End</h2>
    <p class="card-sub">And so, as Tiny Tim observed, God bless Us, Every One!</p>
    <button class="big-btn" id="again">Play again ↻</button>
    <p class="card-small">After Charles Dickens, 1843. Day 6 of the Christmas games.</p></div>`, { cls: 'clear' });
  staveEl.textContent = '';
  document.body.dataset.finished = '1';
  await new Promise((r) => $('#again').addEventListener('click', r, { once: true }));
}

async function title() {
  scene(S.street({ night: true }));
  actor(scrooge({ hat: 'top' }), 30, 6, 40);
  snow.set(50);
  showCard(`<div><h1 class="title-art"><small>Charles Dickens’</small>A Christmas Carol</h1>
    <p class="card-sub">A ghost story of Christmas, told by a grumpy cat, two mice, a conure and a golden retriever.</p>
    <button class="big-btn" id="begin">Begin the story ▸</button>
    <p class="card-small">Best with the sound on. Tap to read on.</p></div>`, { cls: 'clear' });
  if (DEMO) await sleep(300);
  else await new Promise((r) => $('#begin').addEventListener('click', r, { once: true }));
  initAudio();
  playMusic('title');
  sfx.page();
}

const STAVES = [stave1, stave1b, stave2, stave3, stave4, stave5, finale];
async function run() {
  let from = START ? START - 1 : 0;
  for (;;) {
    reformed = from >= 5;
    world.innerHTML = ''; cur = null; staveEl.textContent = '';
    if (!from) await title();
    for (const part of STAVES.slice(from)) await part();
    hideCard();
    from = 0;
  }
}

/* ----------------------------------------------------------------- buttons */

const btnMusic = $('#btn-music'), btnSfx = $('#btn-sfx');
btnMusic.addEventListener('click', () => {
  const on = btnMusic.getAttribute('aria-pressed') !== 'true';
  btnMusic.setAttribute('aria-pressed', on); setMusic(on);
});
btnSfx.addEventListener('click', () => {
  const on = btnSfx.getAttribute('aria-pressed') !== 'true';
  btnSfx.setAttribute('aria-pressed', on); setSfx(on); btnSfx.textContent = on ? '🔊' : '🔈';
});

addEventListener('resize', fit);
fit();
run();
