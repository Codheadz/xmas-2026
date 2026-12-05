// Scene backgrounds and props for A Christmas Carol.
// Every background is a 400 x 720 portrait SVG (wider for the rooftop flight).
// Keep anything the player must tap between x 35 and 365: wide phones crop the sides.

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (n) => Math.round(n * 10) / 10;

const frame = (name, body, { w = 400, defs = '' } = {}) =>
  `<svg class="bg bg-${name}" viewBox="0 0 ${w} 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;

function stars(seed, n, w, h) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(0.6 + r() * 1.3)}" opacity="${f(0.35 + r() * 0.6)}"/>`;
  return `<g class="stars" fill="#fff">${s}</g>`;
}

function flakes(seed, n, w, h, x0 = 0, y0 = 0) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${f(x0 + r() * w)}" cy="${f(y0 + r() * h)}" r="${f(1 + r() * 2.2)}" opacity="${f(0.5 + r() * 0.5)}"/>`;
  return `<g class="flakes" fill="#fff">${s}</g>`;
}

// Wavy snow bank from y to the bottom of the frame.
function snowBank(seed, y, w, fill, amp = 10) {
  const r = rng(seed);
  let d = `M0 ${y}`;
  for (let x = 0; x < w; x += 50) d += ` Q${x + 25} ${f(y - amp + r() * amp * 2)} ${x + 50} ${f(y + (r() - 0.5) * amp)}`;
  return `<path d="${d} V720 H0Z" fill="${fill}"/>`;
}

// A row of terraced houses with snowy roofs, chimneys and windows.
function terrace(seed, o) {
  const { x0 = -20, x1 = 420, base, minH, maxH, wall, roof, snow = '#e3e9f3', win = '#ffd27a', dark = '#121830', lit = 0.4, s = 1, smoke = false } = o;
  const r = rng(seed);
  let x = x0, out = '';
  while (x < x1) {
    const w = (55 + r() * 45) * s, h = minH + r() * (maxH - minH), top = base - h;
    const gable = r() < 0.6, peak = (20 + r() * 16) * s;
    // chimney first so the roof hides its foot
    if (r() < 0.75) {
      const cx = x + w * (0.15 + r() * 0.6), cw = 11 * s, ct = top - (gable ? peak * 0.6 : 6) - (16 + r() * 14) * s;
      out += `<rect x="${f(cx)}" y="${f(ct)}" width="${f(cw)}" height="${f(top - ct + 2)}" fill="${roof}"/>`;
      out += `<rect x="${f(cx - 2 * s)}" y="${f(ct - 3 * s)}" width="${f(cw + 4 * s)}" height="${f(4 * s)}" rx="${f(2 * s)}" fill="${snow}"/>`;
      if (smoke && r() < 0.6) out += `<g class="smoke" fill="#cfd6e6" opacity=".35"><circle cx="${f(cx + cw / 2)}" cy="${f(ct - 12 * s)}" r="${f(6 * s)}"/><circle cx="${f(cx + cw / 2 + 6 * s)}" cy="${f(ct - 26 * s)}" r="${f(8 * s)}"/><circle cx="${f(cx + cw / 2 + 14 * s)}" cy="${f(ct - 44 * s)}" r="${f(10 * s)}"/></g>`;
    }
    out += `<rect x="${f(x)}" y="${f(top)}" width="${f(w + 0.6)}" height="${f(h + 2)}" fill="${wall}"/>`;
    const ww = 12 * s, wh = 18 * s;
    for (let y = top + 16 * s; y + wh < base - 12 * s; y += 34 * s) {
      for (const cx of [x + w * 0.3, x + w * 0.7]) {
        const on = r() < lit;
        out += `<rect x="${f(cx - ww / 2)}" y="${f(y)}" width="${f(ww)}" height="${f(wh)}" fill="${on ? win : dark}"${on ? ' class="lit"' : ''}/>`;
        out += `<rect x="${f(cx - ww / 2 - 1.5 * s)}" y="${f(y + wh)}" width="${f(ww + 3 * s)}" height="${f(2.5 * s)}" fill="${snow}" opacity=".8"/>`;
      }
    }
    if (gable) {
      out += `<path d="M${f(x - 4 * s)} ${f(top)} L${f(x + w / 2)} ${f(top - peak)} L${f(x + w + 4 * s)} ${f(top)}Z" fill="${roof}"/>`;
      out += `<path d="M${f(x - 4 * s)} ${f(top)} L${f(x + w / 2)} ${f(top - peak)} L${f(x + w + 4 * s)} ${f(top)}" fill="none" stroke="${snow}" stroke-width="${f(5 * s)}" stroke-linejoin="round"/>`;
    } else {
      out += `<rect x="${f(x - 2 * s)}" y="${f(top - 6 * s)}" width="${f(w + 4 * s)}" height="${f(7 * s)}" fill="${roof}"/>`;
      out += `<rect x="${f(x - 3 * s)}" y="${f(top - 10 * s)}" width="${f(w + 6 * s)}" height="${f(5 * s)}" rx="${f(2.5 * s)}" fill="${snow}"/>`;
    }
    x += w;
  }
  return out;
}

function windowFrame(x, y, w, h, cols, rows, frameCol, sill = '#e8eef6') {
  let bars = '';
  for (let i = 1; i < cols; i++) bars += `M${f(x + (w * i) / cols)} ${y}V${y + h}`;
  for (let i = 1; i < rows; i++) bars += `M${x} ${f(y + (h * i) / rows)}H${x + w}`;
  return `<path d="${bars}" stroke="${frameCol}" stroke-width="4" fill="none"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${frameCol}" stroke-width="8"/>
    <rect x="${x - 8}" y="${y + h + 2}" width="${w + 16}" height="8" rx="3" fill="${sill}"/>`;
}

/* ---------------------------------------------------------------- street */

/** London street, by night (title) or on a bright Christmas morning (turkey, finale). */
export function street({ night = false } = {}) {
  const sky = night ? ['#0b1030', '#2d3d70'] : ['#6fb0ea', '#dff0ff'];
  const brick = night ? '#3a2f46' : '#b7735a', brick2 = night ? '#2e2a48' : '#8f8aa0', brick3 = night ? '#352a3a' : '#a86a4e';
  const glass = night ? '#ffd27a' : '#bfe3ff';
  const defs = `<linearGradient id="st-sky${night ? 'n' : 'd'}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
    <radialGradient id="st-glow${night ? 'n' : 'd'}"><stop offset="0" stop-color="${night ? '#ffe7a8' : '#fffbe0'}" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const g = `url(#st-glow${night ? 'n' : 'd'})`;
  const turkeys = [40, 70, 100].map((x) => `<g transform="translate(${x} 528)"><path d="M0 0v8" stroke="#555" stroke-width="2"/><ellipse cx="0" cy="22" rx="10" ry="14" fill="#f1d9b8" stroke="#8a6a4a" stroke-width="2"/><path d="M-4 36 l-3 10 M4 36 l3 10" stroke="#e0b070" stroke-width="3"/></g>`).join('');
  const swag = (x0, x1, y) => `<path d="M${x0} ${y} Q${(x0 + x1) / 2} ${y + 34} ${x1} ${y}" fill="none" stroke="#2f7a3a" stroke-width="9" stroke-linecap="round"/><path d="M${x0} ${y} Q${(x0 + x1) / 2} ${y + 34} ${x1} ${y}" fill="none" stroke="#c8202f" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/><path d="M${x0 - 8} ${y - 6} l8 6 l8 -6 l-4 12 h-8z" fill="#c8202f"/>`;
  const body = `
  <rect width="400" height="720" fill="url(#st-sky${night ? 'n' : 'd'})"/>
  ${night ? stars(11, 70, 400, 330) : ''}
  ${night
    ? `<circle cx="310" cy="105" r="80" fill="${g}"/><circle cx="310" cy="105" r="32" fill="#fbf3d5"/><circle cx="298" cy="96" r="6" fill="#e8dcb4"/><circle cx="318" cy="116" r="4" fill="#e8dcb4"/>`
    : `<circle cx="318" cy="96" r="90" fill="${g}"/><circle cx="318" cy="96" r="34" fill="#fff6c4"/>
       <g fill="#fff" opacity=".9"><ellipse cx="90" cy="120" rx="44" ry="14"/><ellipse cx="116" cy="108" rx="28" ry="16"/><ellipse cx="220" cy="190" rx="36" ry="10"/></g>`}
  <!-- church tower -->
  <g fill="${night ? '#151a3a' : '#9aa6bd'}">
    <path d="M58 560 V250 L79 160 L100 250 V560Z"/>
    <rect x="50" y="250" width="58" height="12"/>
  </g>
  <circle cx="79" cy="300" r="13" fill="${night ? '#e9e1c3' : '#f7f1df'}" stroke="${night ? '#0d1128' : '#6e7890'}" stroke-width="3"/>
  <path d="M79 300 V291 M79 300 h7" stroke="#222" stroke-width="2" stroke-linecap="round"/>
  <path d="M68 340 a11 11 0 0 1 22 0 v26 h-22z" fill="${night ? '#0a0d20' : '#5a6478'}"/>
  <path class="bell" d="M72 362 q0 -18 7 -18 q7 0 7 18 z" fill="#d9a93a"/>
  <path d="M79 160 V146 M74 151 h10" stroke="${night ? '#151a3a' : '#9aa6bd'}" stroke-width="3"/>
  ${terrace(21, { base: 560, minH: 120, maxH: 210, wall: night ? '#1b2347' : '#a9b4c8', roof: night ? '#141a38' : '#8291ab', lit: night ? 0.5 : 0, s: 0.7, win: night ? '#ffd27a' : '#dbe9f7', dark: night ? '#10152c' : '#8796b0', x0: 110 })}
  <!-- poulterer's shop -->
  <rect x="-10" y="330" width="150" height="320" fill="${brick}"/>
  <path d="M-14 330 h158 v-12 h-158z" fill="${night ? '#21192c' : '#6b4a3a'}"/><rect x="-14" y="312" width="158" height="7" rx="3" fill="#eef3fa"/>
  <rect x="25" y="360" width="34" height="48" fill="${night ? '#ffd27a' : '#a9cdee'}" opacity=".9"/>
  <rect x="85" y="360" width="34" height="48" fill="${night ? '#1a1630' : '#a9cdee'}"/>
  ${windowFrame(25, 360, 34, 48, 2, 3, night ? '#d9d2c0' : '#f3eee2')}${windowFrame(85, 360, 34, 48, 2, 3, night ? '#d9d2c0' : '#f3eee2')}
  <rect x="0" y="478" width="135" height="30" rx="3" fill="#1f4a2e" stroke="#c9a227" stroke-width="2"/>
  <text x="67" y="499" font-family="Georgia, serif" font-weight="700" font-size="15" text-anchor="middle" fill="#e8c65a" letter-spacing="1">POULTERER</text>
  <rect x="14" y="518" width="110" height="94" fill="${night ? '#2a2236' : glass}"/>
  ${night ? '' : turkeys}
  <path d="M14 518 h110 v94 h-110z M69 518 v94" fill="none" stroke="#1f4a2e" stroke-width="6"/>
  <path d="M8 512 h122 l-8 -6 h-106z" fill="#c8202f"/>
  <path d="M8 512 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l2 -10" fill="#c8202f" stroke="#c8202f" stroke-width="1" stroke-linejoin="round"/>
  <path d="M8 512 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10 l9 -10 l9 10" fill="none" stroke="#f2ede0" stroke-width="3" stroke-dasharray="9 9" stroke-dashoffset="0"/>
  <!-- middle house with wreath -->
  <rect x="140" y="300" width="132" height="350" fill="${brick2}"/>
  <path d="M136 300 h140 v-10 h-140z" fill="${night ? '#1c1830' : '#6f6a80'}"/><rect x="134" y="284" width="144" height="8" rx="4" fill="#eef3fa"/>
  ${[[160, 330], [222, 330], [160, 420], [222, 420]].map(([x, y]) => `<rect x="${x}" y="${y}" width="32" height="52" fill="${night && (x + y) % 3 ? '#ffd27a' : night ? '#141026' : '#b6dcfa'}"/>${windowFrame(x, y, 32, 52, 2, 3, '#f3eee2')}`).join('')}
  <rect x="180" y="520" width="52" height="122" rx="3" fill="#1f4a2e" stroke="#123020" stroke-width="3"/>
  <path d="M180 520 a26 26 0 0 1 52 0" fill="${night ? '#ffd27a' : '#bfe3ff'}" stroke="#f3eee2" stroke-width="4"/>
  <circle cx="206" cy="566" r="15" fill="none" stroke="#2f7a3a" stroke-width="9"/><circle cx="206" cy="566" r="15" fill="none" stroke="#1f5a2a" stroke-width="2" stroke-dasharray="3 5"/>
  <path d="M200 580 l6 -4 l6 4 l-3 8 h-6z" fill="#c8202f"/><circle cx="198" cy="555" r="2.5" fill="#d82a3a"/><circle cx="214" cy="560" r="2.5" fill="#d82a3a"/>
  <circle cx="221" cy="590" r="3" fill="#d9b14a"/>
  <rect x="172" y="640" width="68" height="10" fill="#cfc8bb"/>
  <!-- right house -->
  <rect x="272" y="350" width="140" height="300" fill="${brick3}"/>
  <path d="M268 350 h148 v-10 h-148z" fill="${night ? '#21192c' : '#6b4a3a'}"/><rect x="266" y="334" width="152" height="8" rx="4" fill="#eef3fa"/>
  ${[[292, 380], [348, 380], [292, 480], [348, 480]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="32" height="52" fill="${night && i % 2 === 0 ? '#ffd27a' : night ? '#141026' : '#b6dcfa'}"/>${windowFrame(x, y, 32, 52, 2, 3, '#f3eee2')}`).join('')}
  ${night ? '' : `<circle cx="308" cy="412" r="8" fill="none" stroke="#2f7a3a" stroke-width="5"/><circle cx="364" cy="412" r="8" fill="none" stroke="#2f7a3a" stroke-width="5"/>`}
  <rect x="300" y="566" width="48" height="76" fill="#5a1d24" stroke="#3a1015" stroke-width="3"/>
  ${night ? '' : swag(-10, 140, 470) + swag(140, 272, 470) + swag(272, 410, 470)}
  ${night ? `<circle cx="64" cy="560" r="70" fill="${g}"/><circle cx="296" cy="440" r="60" fill="${g}" opacity=".6"/>` : ''}
  <!-- pavement and snow -->
  ${snowBank(5, 640, 400, night ? '#c9d3e6' : '#f4f8fd', 8)}
  ${snowBank(9, 690, 400, night ? '#e2e9f5' : '#ffffff', 6)}
  <g fill="${night ? '#9eabc4' : '#cfdbeb'}" opacity=".7"><ellipse cx="120" cy="680" rx="7" ry="3"/><ellipse cx="140" cy="672" rx="7" ry="3"/><ellipse cx="160" cy="682" rx="7" ry="3"/><ellipse cx="180" cy="674" rx="7" ry="3"/></g>
  <!-- lamp post -->
  <g>
    <path d="M362 690 V440" stroke="#1d1f26" stroke-width="7"/>
    <path d="M352 690 h20 v-14 h-20z" fill="#1d1f26"/>
    <path d="M346 440 h32 l-6 -36 h-20z" fill="${night ? '#ffe7a8' : '#dfe8f0'}" stroke="#1d1f26" stroke-width="4" stroke-linejoin="round"/>
    <path d="M342 404 h40 l-20 -16z" fill="#1d1f26"/>
    <path d="M346 400 h32" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    ${night ? `<circle cx="362" cy="422" r="64" fill="${g}" class="lamp-glow"/>` : ''}
  </g>
  ${flakes(night ? 3 : 4, night ? 60 : 25, 400, 640)}`;
  return frame(night ? 'street-night' : 'street-day', body, { defs });
}

/* -------------------------------------------------------- counting house */

/** Scrooge and Marley's counting house: dim, cold, one coal in Bob's grate. */
export function countingHouse() {
  const defs = `<linearGradient id="ch-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f3829"/><stop offset="1" stop-color="#262017"/></linearGradient>
    <linearGradient id="ch-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16203e"/><stop offset="1" stop-color="#34436b"/></linearGradient>
    <radialGradient id="ch-candle"><stop offset="0" stop-color="#ffd88a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd88a" stop-opacity="0"/></radialGradient>
    <radialGradient id="ch-coal"><stop offset="0" stop-color="#ff8a3a" stop-opacity=".7"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>
    <clipPath id="ch-win"><rect x="44" y="104" width="104" height="164"/></clipPath>`;
  const panels = [12, 92, 262, 332].map((x) => `<rect x="${x}" y="488" width="60" height="96" rx="3" fill="none" stroke="#2b2013" stroke-width="3"/>`).join('');
  const books = [['#6b1f24', 22], ['#2e4a2f', 18], ['#5a4426', 24], ['#6b1f24', 16], ['#3b3a5a', 20], ['#5a4426', 22]];
  let bx = 248;
  const bookRow = books.map(([c, w], i) => { const h = 50 + (i % 3) * 6, s = `<rect x="${bx}" y="${170 - h}" width="${w}" height="${h}" fill="${c}" stroke="#1a140c" stroke-width="2"/><path d="M${bx + 3} ${170 - h + 10}h${w - 6}M${bx + 3} ${166}h${w - 6}" stroke="#c9a227" stroke-width="1.5"/>`; bx += w + 1; return s; }).join('');
  const body = `
  <rect width="400" height="720" fill="url(#ch-wall)"/>
  <g stroke="#352e22" stroke-width="1.5" opacity=".7">${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 30 + 8} 0 V470"/>`).join('')}</g>
  <!-- sign -->
  <rect x="66" y="26" width="268" height="46" rx="4" fill="#17241c" stroke="#8a6d1a" stroke-width="3"/>
  <text x="200" y="57" font-family="Georgia, serif" font-weight="700" font-size="21" text-anchor="middle" fill="#c9a227" letter-spacing="1.5">SCROOGE &amp; MARLEY</text>
  <!-- window with snow outside -->
  <rect x="44" y="104" width="104" height="164" fill="url(#ch-glass)"/>
  <g clip-path="url(#ch-win)">
    <path d="M44 230 L70 214 L70 200 L92 200 L92 220 L120 206 L148 222 V268 H44Z" fill="#141a30"/>
    <path d="M44 230 L70 214 M92 220 L120 206 L148 222" stroke="#d9e2f0" stroke-width="3" fill="none"/>
    ${flakes(17, 26, 104, 160, 44, 104)}
  </g>
  ${windowFrame(44, 104, 104, 164, 2, 4, '#5a4630')}
  <path d="M44 104 q14 4 18 18 q-10 -2 -18 6z M148 104 q-14 4 -18 18 q10 -2 18 6z M44 268 q12 -8 22 -2 q-8 2 -22 10z" fill="#eaf2ff" opacity=".55"/>
  <!-- shelves and ledgers -->
  ${bookRow}
  <rect x="236" y="170" width="140" height="8" fill="#4e3a22" stroke="#1a140c" stroke-width="2"/>
  <rect x="246" y="206" width="34" height="22" rx="3" fill="#5c5446" stroke="#1a140c" stroke-width="2"/><circle cx="263" cy="217" r="3" fill="#c9a227"/>
  <path d="M292 228 l8 -26 h48 l8 26z" fill="#d9ceb0" stroke="#7a6d50" stroke-width="2"/>
  <rect x="236" y="228" width="140" height="8" fill="#4e3a22" stroke="#1a140c" stroke-width="2"/>
  <!-- cobwebs -->
  <g stroke="#cfc8b8" stroke-width="1" fill="none" opacity=".45">
    <path d="M0 0 L40 0 M0 0 L0 40 M0 0 L32 32 M0 0 L38 16 M0 0 L16 38 M0 18 Q10 12 18 0 M0 30 Q22 22 30 0"/>
    <path d="M400 0 L360 0 M400 0 L400 44 M400 0 L368 34 M400 0 L362 16 M400 0 L384 40 M400 20 Q390 12 382 0 M400 32 Q378 24 370 0"/>
  </g>
  <!-- wainscot -->
  <rect x="0" y="470" width="400" height="134" fill="#4a3923"/>
  <rect x="0" y="468" width="400" height="8" fill="#5e4a2e"/>
  ${panels}
  <!-- Bob's tiny grate with one coal -->
  <rect x="34" y="520" width="58" height="66" fill="#5b5248" stroke="#2c2620" stroke-width="3"/>
  <rect x="44" y="532" width="38" height="54" fill="#0f0d0b"/>
  <path d="M40 512 h66 v8 h-66z" fill="#6d6358" stroke="#2c2620" stroke-width="2"/>
  <circle class="coal-glow" cx="63" cy="574" r="26" fill="url(#ch-coal)"/>
  <path d="M46 580 h34 M46 586 h34" stroke="#3b3631" stroke-width="3"/>
  <circle class="coal" cx="63" cy="575" r="6" fill="#ff7a2a" stroke="#7a2a0a" stroke-width="2"/>
  <!-- the door, with the keyhole the carol singer sings through -->
  <path d="M164 592 V262 a46 46 0 0 1 92 0 V592Z" fill="#3a2a1b" stroke="#1d140c" stroke-width="4"/>
  <path d="M176 290 a34 34 0 0 1 68 0 v70 h-68z M176 380 h68 v90 h-68z M176 490 h68 v90 h-68z" fill="#33251a" stroke="#1d140c" stroke-width="3"/>
  <circle cx="186" cy="440" r="5" fill="#b8892e" stroke="#5a420f" stroke-width="2"/>
  <g class="keyhole">
    <circle cx="232" cy="440" r="22" fill="url(#ch-candle)" opacity=".7"/>
    <ellipse cx="232" cy="440" rx="8" ry="12" fill="#b8892e" stroke="#5a420f" stroke-width="2"/>
    <path d="M232 434 a3 3 0 1 1 0.1 0 l2.5 9 h-5z" fill="#0b0805"/>
  </g>
  <path d="M168 592 l18 -4 l8 4z" fill="#e3eaf4" opacity=".8"/>
  <!-- Scrooge's desk with candle -->
  <path d="M262 600 V470 M366 600 V470" stroke="#2a1d10" stroke-width="8"/>
  <path d="M252 470 h124 l-6 -36 h-112z" fill="#5a3e22" stroke="#1d140c" stroke-width="3" stroke-linejoin="round"/>
  <path d="M272 446 l40 -4 l4 22 l-40 4z" fill="#ece3c9" stroke="#7a6d50" stroke-width="2"/>
  <path d="M286 452 h20 M286 458 h16" stroke="#7a6d50" stroke-width="1.5"/>
  <path d="M330 436 q10 -30 26 -40 q-6 18 -22 42z" fill="#efe9dc" stroke="#9a907e" stroke-width="1.5"/>
  <circle cx="356" cy="412" r="44" fill="url(#ch-candle)"/>
  <rect x="350" y="414" width="12" height="22" fill="#efe6cc" stroke="#8a7d60" stroke-width="1.5"/>
  <path d="M344 436 h24 v4 h-24z" fill="#b8892e"/>
  <path class="flame" d="M356 414 q-6 -8 0 -18 q6 10 0 18z" fill="#ffcf5a"/>
  <!-- floor -->
  <rect x="0" y="600" width="400" height="120" fill="#2d2116"/>
  <path d="M0 600 H400" stroke="#1a130b" stroke-width="4"/>
  <g stroke="#1f170e" stroke-width="2">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 60 - 40} 720 L${i * 50 + 30} 600"/>`).join('')}<path d="M0 650 H400 M0 690 H400"/></g>`;
  return frame('counting', body, { defs });
}

/* ------------------------------------------------------------- front door */

/** Scrooge's front door at night, with the brass knocker that turns into Marley. */
export function frontDoor() {
  const defs = `<pattern id="dr-brick" width="44" height="36" patternUnits="userSpaceOnUse">
      <rect width="44" height="36" fill="#2e2628"/>
      <path d="M0 0.5 H44 M0 18.5 H44 M0.5 0 V18 M22.5 18 V36" stroke="#1d1718" stroke-width="2.5"/>
    </pattern>
    <radialGradient id="dr-glow"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>
    <linearGradient id="dr-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb0cc" stop-opacity="0"/><stop offset="1" stop-color="#9fb0cc" stop-opacity=".55"/></linearGradient>`;
  let rays = '';
  for (let a = 15; a < 180; a += 30) { const t = (a * Math.PI) / 180; rays += `M200 214 L${f(200 - Math.cos(t) * 62)} ${f(214 - Math.sin(t) * 62)}`; }
  const body = `
  <rect width="400" height="720" fill="url(#dr-brick)"/>
  <circle cx="330" cy="200" r="120" fill="url(#dr-glow)"/>
  <!-- stone surround and fanlight -->
  <path d="M96 640 V214 a104 104 0 0 1 208 0 V640Z" fill="#6d6a66" stroke="#3d3b38" stroke-width="4"/>
  <path d="M138 214 a62 62 0 0 1 124 0z" fill="#1b2233" stroke="#c9c2b0" stroke-width="5"/>
  <path d="${rays}" stroke="#c9c2b0" stroke-width="3"/>
  <path d="M188 152 h24 l-4 16 h-16z" fill="#8a8680" stroke="#3d3b38" stroke-width="2"/>
  <!-- door -->
  <rect x="120" y="222" width="160" height="410" fill="#18261f" stroke="#0b130f" stroke-width="4"/>
  <path d="M136 238 h56 v110 h-56z M208 238 h56 v110 h-56z M136 446 h56 v80 h-56z M208 446 h56 v80 h-56z M136 540 h56 v80 h-56z M208 540 h56 v80 h-56z" fill="#1c2d24" stroke="#0b130f" stroke-width="3"/>
  <rect x="176" y="492" width="48" height="9" rx="2" fill="#b8892e" stroke="#5a420f" stroke-width="2"/>
  <circle cx="262" cy="430" r="6" fill="#b8892e" stroke="#5a420f" stroke-width="2"/>
  <!-- brass lion knocker -->
  <g class="knocker">
    <circle cx="200" cy="378" r="38" fill="#a87a24" stroke="#5a420f" stroke-width="3"/>
    <g fill="#c99a3a" stroke="#5a420f" stroke-width="2">
      ${Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return `<circle cx="${f(200 + Math.cos(t) * 28)}" cy="${f(374 + Math.sin(t) * 28)}" r="9"/>`; }).join('')}
      <ellipse cx="200" cy="376" rx="23" ry="25"/>
    </g>
    <path d="M187 366 q5 -5 10 0 M203 366 q5 -5 10 0" stroke="#5a420f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M194 380 h12 l-6 8z" fill="#6e4f12"/>
    <path d="M190 392 q10 8 20 0" stroke="#5a420f" stroke-width="2.5" fill="none"/>
    <circle cx="200" cy="420" r="24" fill="none" stroke="#5a420f" stroke-width="10"/>
    <circle cx="200" cy="420" r="24" fill="none" stroke="#d9aa48" stroke-width="5"/>
  </g>
  <!-- steps -->
  <rect x="92" y="632" width="216" height="26" fill="#7d7975" stroke="#3d3b38" stroke-width="3"/>
  <rect x="70" y="658" width="260" height="28" fill="#8a8681" stroke="#3d3b38" stroke-width="3"/>
  <path d="M92 634 q30 -8 60 -2 q40 6 70 -2 q50 -6 86 2 v6 h-216z M70 660 q60 -10 120 -2 q70 6 140 -2 v6 h-260z" fill="#e3e9f3"/>
  ${snowBank(7, 686, 400, '#d7dfec', 6)}
  <!-- gas lamp on a bracket -->
  <path d="M370 150 h-40 v-6" stroke="#15161a" stroke-width="5" fill="none"/>
  <path d="M316 200 h28 l-4 -34 h-20z" fill="#ffe7a8" stroke="#15161a" stroke-width="4" stroke-linejoin="round"/>
  <path d="M312 166 h36 l-18 -16z" fill="#15161a"/>
  <rect class="fog" y="420" width="400" height="300" fill="url(#dr-fog)"/>
  ${flakes(31, 30, 400, 640)}`;
  return frame('door', body, { defs });
}

/* ---------------------------------------------------------------- bedroom */

/**
 * Scrooge's bedroom. Night: dark, curtains open on the moon, tall clock to strike one.
 * Morning: bright, the curtains are the thing to open (classes curtain-l / curtain-r).
 */
export function bedroom({ morning = false, open = !morning } = {}) {
  const k = morning ? 'm' : 'n';
  const wall = morning ? '#ead8b2' : '#25213b', stripe = morning ? '#dfc89c' : '#2d2846';
  const floor = morning ? '#9a6a44' : '#1d1824';
  const defs = `<linearGradient id="bd-view${k}" x1="0" y1="0" x2="0" y2="1">${morning ? '<stop offset="0" stop-color="#5ea8ea"/><stop offset="1" stop-color="#d9efff"/>' : '<stop offset="0" stop-color="#0a0f2c"/><stop offset="1" stop-color="#253666"/>'}</linearGradient>
    <radialGradient id="bd-glow${k}"><stop offset="0" stop-color="${morning ? '#fff4c0' : '#ffd88a'}" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <clipPath id="bd-win${k}"><rect x="136" y="96" width="128" height="190"/></clipPath>`;
  const view = morning
    ? `<circle cx="226" cy="140" r="22" fill="#fff6c4"/><circle cx="226" cy="140" r="44" fill="url(#bd-glow${k})"/>
       <path d="M136 232 L160 214 V196 H176 V214 L204 206 L218 178 L232 206 L264 214 V286 H136Z" fill="#c7cfdd"/>
       <path d="M136 232 L160 214 M176 214 L204 206 L218 178 L232 206 L264 214" stroke="#fff" stroke-width="5" fill="none"/>
       <path d="M218 178 V160 M213 166 h10" stroke="#9aa6bd" stroke-width="3"/>`
    : `${stars(43, 22, 128, 110).replace('<g ', '<g transform="translate(136 96)" ')}<circle cx="232" cy="134" r="18" fill="#fbf3d5"/><circle cx="232" cy="134" r="40" fill="url(#bd-glow${k})" opacity=".6"/>
       <path d="M136 240 L160 222 V204 H176 V222 L204 214 L218 186 L232 214 L264 222 V286 H136Z" fill="#141a33"/>
       <path d="M136 240 L160 222 M176 222 L204 214 L218 186 L232 214 L264 222" stroke="#cfd8ea" stroke-width="4" fill="none"/>
       <rect x="186" y="244" width="8" height="10" fill="#ffd27a"/>`;
  const curtain = (side) => {
    const l = side === 'l';
    const x0 = l ? 112 : 288, x1 = 200;
    const sx = open ? 0.32 : 1;
    const folds = [0.25, 0.5, 0.75].map((t) => `M${f(x0 + (x1 - x0) * t)} 88 V${morning ? 300 : 300}`).join(' ');
    return `<g class="curtain-${side}" transform="translate(${x0} 0) scale(${sx} 1) translate(${-x0} 0)">
      <path d="M${x0} 84 H${x1} V306 Q${(x0 + x1) / 2} 316 ${x0} 306Z" fill="${morning ? '#9c2a36' : '#5a1b26'}" stroke="${morning ? '#5e1219' : '#300c13'}" stroke-width="3"/>
      <path d="${folds}" stroke="${morning ? '#7a1d28' : '#3e1019'}" stroke-width="4"/>
    </g>`;
  };
  const ticks = Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return `M${f(336 + Math.sin(t) * 18)} ${f(268 - Math.cos(t) * 18)} L${f(336 + Math.sin(t) * 22)} ${f(268 - Math.cos(t) * 22)}`; }).join('');
  const body = `
  <rect width="400" height="720" fill="${wall}"/>
  <g fill="${stripe}">${Array.from({ length: 14 }, (_, i) => `<rect x="${i * 30}" y="0" width="12" height="600"/>`).join('')}</g>
  <!-- window -->
  <rect x="136" y="96" width="128" height="190" fill="url(#bd-view${k})"/>
  <g clip-path="url(#bd-win${k})">${view}</g>
  ${windowFrame(136, 96, 128, 190, 2, 3, morning ? '#f3eee2' : '#3b3550', morning ? '#f3eee2' : '#4a4360')}
  ${morning && open ? `<path d="M136 290 L264 290 L330 720 L40 720Z" fill="#fff6c4" opacity=".22"/>` : ''}
  <path d="M100 82 H300" stroke="${morning ? '#8a5a2a' : '#3b2a1a'}" stroke-width="6" stroke-linecap="round"/>
  <circle cx="100" cy="82" r="6" fill="#b8892e"/><circle cx="300" cy="82" r="6" fill="#b8892e"/>
  ${curtain('l')}${curtain('r')}
  <!-- four-poster bed -->
  <path d="M30 620 V238 M150 620 V238" stroke="${morning ? '#6b4426' : '#3a2616'}" stroke-width="10"/>
  <rect x="16" y="226" width="148" height="30" rx="4" fill="${morning ? '#9c2a36' : '#4a1620'}" stroke="${morning ? '#5e1219' : '#2a0b10'}" stroke-width="3"/>
  <path d="M16 256 q20 14 37 0 q18 14 37 0 q18 14 37 0 q18 14 37 0" fill="${morning ? '#9c2a36' : '#4a1620'}" stroke="${morning ? '#5e1219' : '#2a0b10'}" stroke-width="3"/>
  <path d="M30 256 C10 330 14 420 30 470 L46 470 C40 400 44 320 52 262Z" fill="${morning ? '#8a2430' : '#43141d'}" stroke="${morning ? '#5e1219' : '#2a0b10'}" stroke-width="3"/>
  <rect x="34" y="400" width="112" height="44" rx="10" fill="${morning ? '#f7f2e6' : '#bdb6a8'}" stroke="#6e6658" stroke-width="2"/>
  <path d="M22 470 h136 v110 h-136z" fill="${morning ? '#3e6a8a' : '#24364a'}" stroke="#1a2430" stroke-width="3"/>
  <path d="M22 470 h136 v20 h-136z" fill="${morning ? '#f7f2e6' : '#bdb6a8'}"/>
  <path d="M22 580 h136 v14 h-136z" fill="${morning ? '#6b4426' : '#3a2616'}"/>
  <!-- bedside table and candle -->
  <rect x="166" y="540" width="44" height="70" fill="${morning ? '#7a5030' : '#3a2616'}" stroke="#1d140c" stroke-width="3"/>
  <rect x="160" y="532" width="56" height="10" rx="2" fill="${morning ? '#8a5e38' : '#4a3220'}" stroke="#1d140c" stroke-width="2"/>
  <ellipse cx="188" cy="530" rx="12" ry="4" fill="#b8892e"/>
  <rect x="183" y="506" width="10" height="24" fill="#efe6cc" stroke="#8a7d60" stroke-width="1.5"/>
  ${morning ? `<path d="M188 506 q-3 -8 2 -14" stroke="#bbb" stroke-width="2" fill="none" opacity=".7"/>` : `<circle cx="188" cy="496" r="34" fill="url(#bd-glow${k})"/><path class="flame" d="M188 506 q-5 -7 0 -15 q5 8 0 15z" fill="#ffcf5a"/>`}
  <!-- tall clock -->
  <g class="clock">
    <rect x="304" y="232" width="64" height="74" rx="4" fill="${morning ? '#7a4a26' : '#3e2614'}" stroke="#1d140c" stroke-width="3"/>
    <path d="M300 232 q36 -30 72 0z" fill="${morning ? '#7a4a26' : '#3e2614'}" stroke="#1d140c" stroke-width="3"/>
    <circle cx="336" cy="214" r="5" fill="#b8892e"/>
    <circle cx="336" cy="268" r="27" fill="#efe6cc" stroke="#b8892e" stroke-width="4"/>
    <path d="${ticks}" stroke="#2a2018" stroke-width="2.5"/>
    <path class="hand-m" d="M336 268 V248" stroke="#1a1410" stroke-width="3" stroke-linecap="round"/>
    <path class="hand-h" d="M336 268 L348 270" stroke="#1a1410" stroke-width="4" stroke-linecap="round"/>
    <circle cx="336" cy="268" r="3" fill="#b8892e"/>
    <rect x="312" y="306" width="48" height="236" fill="${morning ? '#6b4020' : '#352010'}" stroke="#1d140c" stroke-width="3"/>
    <rect x="322" y="324" width="28" height="150" rx="14" fill="${morning ? '#3a2412' : '#120b06'}" stroke="#b8892e" stroke-width="2"/>
    <g class="pendulum"><path d="M336 326 V440" stroke="#b8892e" stroke-width="2"/><circle cx="336" cy="448" r="10" fill="#d9aa48" stroke="#7a5a1a" stroke-width="2"/></g>
    <rect x="300" y="540" width="72" height="72" fill="${morning ? '#7a4a26' : '#3e2614'}" stroke="#1d140c" stroke-width="3"/>
  </g>
  <!-- floor and rug -->
  <rect x="0" y="606" width="400" height="114" fill="${floor}"/>
  <path d="M0 606 H400" stroke="#120d08" stroke-width="4"/>
  <ellipse cx="220" cy="660" rx="150" ry="34" fill="${morning ? '#2f5a3e' : '#1d3226'}" stroke="${morning ? '#c9a227' : '#6e5a1a'}" stroke-width="4" stroke-dasharray="10 6"/>`;
  return frame(morning ? 'morning' : 'bedroom', body, { defs });
}

/* --------------------------------------------------------------- rooftops */

/** Night flight over London. width > 400 gives a wide strip to pan for parallax. */
export function rooftops({ width = 400 } = {}) {
  const domeX = width > 400 ? width * 0.55 : 270;
  const defs = `<linearGradient id="rf-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b24"/><stop offset=".7" stop-color="#26346a"/><stop offset="1" stop-color="#40508a"/></linearGradient>
    <radialGradient id="rf-moon"><stop offset="0" stop-color="#fff6d8" stop-opacity=".7"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>`;
  const body = `
  <rect width="${width}" height="720" fill="url(#rf-sky)"/>
  ${stars(57, Math.round(width / 4), width, 420)}
  <circle cx="90" cy="120" r="90" fill="url(#rf-moon)"/><circle cx="90" cy="120" r="36" fill="#fbf3d5"/><circle cx="80" cy="110" r="7" fill="#e8dcb4"/><circle cx="102" cy="132" r="5" fill="#e8dcb4"/>
  <!-- St Paul's -->
  <g fill="#18204a">
    <rect x="${f(domeX - 50)}" y="440" width="100" height="80"/>
    <rect x="${f(domeX - 40)}" y="410" width="80" height="34"/>
    <path d="M${f(domeX - 40)} 412 a40 44 0 0 1 80 0z"/>
    <rect x="${f(domeX - 6)}" y="350" width="12" height="22"/>
    <path d="M${f(domeX)} 336 V352 M${f(domeX - 5)} 342 h10" stroke="#18204a" stroke-width="3"/>
  </g>
  <path d="M${f(domeX - 34)} 380 a40 44 0 0 1 34 -16" stroke="#e3e9f3" stroke-width="4" fill="none" opacity=".8"/>
  ${terrace(61, { x1: width + 20, base: 540, minH: 50, maxH: 110, wall: '#1a2048', roof: '#141a3c', lit: 0.35, s: 0.55, dark: '#10152e' })}
  ${terrace(67, { x1: width + 20, base: 630, minH: 70, maxH: 130, wall: '#222a56', roof: '#181f45', lit: 0.4, s: 0.8, smoke: true, dark: '#141a36' })}
  ${terrace(71, { x1: width + 20, base: 740, minH: 90, maxH: 150, wall: '#2c3466', roof: '#1d2449', lit: 0.45, s: 1.1, smoke: true, dark: '#18203f' })}
  ${flakes(73, Math.round(width / 8), width, 700)}`;
  return frame('rooftops', body, { w: width, defs });
}

/* -------------------------------------------------------------- Fezziwig */

/** The hedgehog fiddler, standing on the dais. class fbow is the bow arm. */
function fiddler(x, y) {
  const spikes = Array.from({ length: 13 }, (_, i) => {
    const t = Math.PI * (0.92 - i * 0.07);
    const tx = -6 + Math.cos(t) * 64, ty = -52 - Math.sin(t) * 68, n = 0.12;
    return `M${f(-6 + Math.cos(t - n) * 46)} ${f(-52 - Math.sin(t - n) * 50)} L${f(tx)} ${f(ty)} L${f(-6 + Math.cos(t + n) * 46)} ${f(-52 - Math.sin(t + n) * 50)}`;
  }).join(' ');
  return `<g class="fiddler" transform="translate(${x} ${y})" stroke="#3a2614" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="${spikes}" fill="#5a3d24"/>
    <ellipse cx="-6" cy="-52" rx="48" ry="52" fill="#6b4a2e"/>
    <ellipse cx="-20" cy="-2" rx="14" ry="6" fill="#3a2614"/><ellipse cx="10" cy="-2" rx="14" ry="6" fill="#3a2614"/>
    <ellipse cx="4" cy="-44" rx="28" ry="38" fill="#ecd4a8"/>
    <path d="M-20 -40 L28 -40 L26 -8 L-18 -8Z" fill="#a3262e"/>
    <circle cx="4" cy="-30" r="2.5" fill="#d9b14a" stroke="none"/><circle cx="4" cy="-18" r="2.5" fill="#d9b14a" stroke="none"/>
    <path d="M14 -78 C30 -78 46 -70 54 -62 C44 -58 30 -56 16 -56Z" fill="#ecd4a8"/>
    <circle cx="54" cy="-62" r="4.5" fill="#1a1410" stroke="none"/>
    <circle cx="20" cy="-76" r="4" fill="#1a1410" stroke="none"/><circle cx="21.5" cy="-77.5" r="1.3" fill="#fff" stroke="none"/>
    <circle cx="-4" cy="-92" r="6" fill="#ecd4a8"/>
    <path d="M10 -58 q6 4 12 0" fill="none"/>
    <!-- fiddle under the chin -->
    <g transform="rotate(28 -6 -56)">
      <path d="M-6 -56 h-46" stroke="#2a1a0c" stroke-width="5"/>
      <path d="M-56 -60 h-8 v8 h8z" fill="#2a1a0c"/>
      <path d="M-10 -68 c12 -2 14 8 8 12 c6 4 4 14 -8 12 c-6 -1 -10 -6 -10 -12 c0 -6 4 -11 10 -12z" fill="#b5652a"/>
    </g>
    <circle cx="-36" cy="-40" r="7" fill="#ecd4a8"/>
    <g class="fbow"><path d="M30 -30 L-24 -92" stroke="#7a4a1a" stroke-width="3"/><path d="M28 -28 L-22 -88" stroke="#f3ead6" stroke-width="1.5"/><circle cx="30" cy="-30" r="7" fill="#ecd4a8"/></g>
  </g>`;
}

/** Fezziwig's warehouse ball: garlands, lanterns, a fiddler and a supper table. */
export function fezziwig() {
  const defs = `<linearGradient id="fz-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a361c"/><stop offset="1" stop-color="#7a4a26"/></linearGradient>
    <radialGradient id="fz-glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".65"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
    <radialGradient id="fz-floor" cx=".5" cy=".3"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>`;
  const garland = (x0, x1) => {
    const mx = (x0 + x1) / 2, d = `M${x0} 96 Q${mx} 170 ${x1} 96`;
    let berries = '';
    for (let t = 0.1; t < 1; t += 0.16) { const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1, y = (1 - t) ** 2 * 96 + 2 * (1 - t) * t * 170 + t * t * 96; berries += `<circle cx="${f(x)}" cy="${f(y + 4)}" r="4" fill="#d82a3a"/>`; }
    return `<path d="${d}" fill="none" stroke="#24582c" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#3f8a45" stroke-width="5" stroke-dasharray="6 8" stroke-linecap="round"/>${berries}`;
  };
  const lantern = (x) => `<g class="lantern"><circle cx="${x}" cy="206" r="70" fill="url(#fz-glow)"/><path d="M${x} 96 V180" stroke="#2a1a0c" stroke-width="2"/>
    <path d="M${x - 14} 184 h28 l-4 40 h-20z" fill="#ffdf8a" stroke="#2a1a0c" stroke-width="3" stroke-linejoin="round"/><path d="M${x - 16} 184 h32 l-16 -10z M${x - 12} 224 h24 v5 h-24z" fill="#2a1a0c"/>
    <path d="M${x} 186 V222" stroke="#2a1a0c" stroke-width="2"/></g>`;
  const body = `
  <rect width="400" height="720" fill="url(#fz-wall)"/>
  <g stroke="#4a2c14" stroke-width="2">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 26 + 6} 90 V560"/>`).join('')}</g>
  <!-- back window onto the snowy night -->
  <rect x="154" y="196" width="92" height="120" fill="#1b2650"/>
  ${flakes(81, 14, 92, 116, 154, 198)}
  ${windowFrame(154, 196, 92, 120, 2, 3, '#3e2614', '#e3e9f3')}
  <path d="M188 328 h24 v-10 h-24z" fill="#efe6cc"/><path d="M200 318 q-3 -7 0 -12 q3 5 0 12z" fill="#ffcf5a"/>
  <!-- beams -->
  <rect x="0" y="0" width="400" height="96" fill="#3a2210"/>
  <rect x="0" y="86" width="400" height="16" fill="#2a1808"/>
  <path d="M30 0 V102 M200 0 V102 M370 0 V102" stroke="#2a1808" stroke-width="10"/>
  ${garland(-10, 200)}${garland(200, 410)}
  <path d="M188 92 l12 10 l12 -10 l-6 16 h-12z" fill="#c8202f"/><path d="M-4 92 l10 8 l10 -8" fill="#c8202f"/><path d="M394 92 l10 8 l10 -8" fill="#c8202f"/>
  ${lantern(96)}${lantern(304)}
  <!-- paper chains -->
  <path d="M0 40 Q100 70 200 40 Q300 70 400 40" fill="none" stroke="#e8c65a" stroke-width="6" stroke-dasharray="10 6"/>
  <path d="M0 40 Q100 70 200 40 Q300 70 400 40" fill="none" stroke="#c8202f" stroke-width="6" stroke-dasharray="10 6" stroke-dashoffset="8"/>
  <!-- dais for the fiddler -->
  <path d="M18 556 h120 v-36 h-120z" fill="#5a361c" stroke="#2a1808" stroke-width="3"/>
  <path d="M12 520 h132 v-8 h-132z" fill="#7a4a26" stroke="#2a1808" stroke-width="3"/>
  ${fiddler(80, 512)}
  <!-- supper table -->
  <path d="M262 470 h126 v90 h-126z" fill="#f3ede0" stroke="#a89f88" stroke-width="3"/>
  <path d="M262 470 q16 12 31 0 q16 12 31 0 q16 12 31 0 q16 12 33 0" fill="none" stroke="#a89f88" stroke-width="2"/>
  <ellipse cx="300" cy="458" rx="26" ry="10" fill="#c9a227" stroke="#6e5a1a" stroke-width="2"/>
  <path d="M276 458 q24 22 48 0" fill="#c9a227" stroke="#6e5a1a" stroke-width="2"/>
  <ellipse cx="300" cy="456" rx="20" ry="6" fill="#b3332e"/>
  <g fill="#c98a4a" stroke="#6b4426" stroke-width="2"><ellipse cx="346" cy="462" rx="10" ry="5"/><ellipse cx="366" cy="462" rx="10" ry="5"/><ellipse cx="356" cy="454" rx="10" ry="5"/></g>
  <!-- floor -->
  <rect x="0" y="556" width="400" height="164" fill="#9a6236"/>
  <g stroke="#6e4222" stroke-width="2">${Array.from({ length: 13 }, (_, i) => `<path d="M${200 + (i - 6) * 18} 556 L${200 + (i - 6) * 90} 720"/>`).join('')}</g>
  <path d="M0 556 H400" stroke="#4a2c14" stroke-width="5"/>
  <ellipse class="floor-glow" cx="200" cy="630" rx="190" ry="80" fill="url(#fz-floor)"/>`;
  return frame('fezziwig', body, { defs });
}

/* ------------------------------------------------------------- Cratchits */

/** The Cratchits' little house in Camden Town at night. class house-glow brightens with cheer. */
export function cratchitOutside() {
  const defs = `<linearGradient id="co-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120d2e"/><stop offset="1" stop-color="#3a3466"/></linearGradient>
    <radialGradient id="co-glow"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>`;
  const body = `
  <rect width="400" height="720" fill="url(#co-sky)"/>
  ${stars(91, 60, 400, 300)}
  <path d="M340 70 a30 30 0 1 0 22 50 a24 24 0 1 1 -22 -50z" fill="#fbf3d5"/>
  ${terrace(93, { base: 480, minH: 90, maxH: 150, wall: '#1c1a3c', roof: '#141230', lit: 0.25, s: 0.7, dark: '#110f26' })}
  <!-- dim neighbours -->
  <rect x="-10" y="300" width="112" height="350" fill="#2e2638"/>
  <path d="M-14 300 L46 250 L106 300Z" fill="#1d1828"/><path d="M-14 300 L46 250 L106 300" stroke="#dfe6f2" stroke-width="5" fill="none"/>
  <rect x="300" y="310" width="112" height="340" fill="#2e2638"/>
  <path d="M296 310 L356 262 L416 310Z" fill="#1d1828"/><path d="M296 310 L356 262 L416 310" stroke="#dfe6f2" stroke-width="5" fill="none"/>
  ${[[22, 360], [22, 470], [326, 370], [326, 480]].map(([x, y]) => `<rect x="${x}" y="${y}" width="44" height="58" fill="#15112a"/>${windowFrame(x, y, 44, 58, 2, 2, '#4a4060', '#cfd6e6')}`).join('')}
  <!-- the Cratchit house -->
  <rect x="252" y="150" width="20" height="80" fill="#3d2620"/><rect x="248" y="144" width="28" height="8" rx="4" fill="#e3e9f3"/>
  <g class="smoke" fill="#cfd6e6" opacity=".35"><circle cx="262" cy="128" r="9"/><circle cx="270" cy="104" r="12"/><circle cx="284" cy="76" r="15"/></g>
  <rect x="104" y="268" width="196" height="380" fill="#6a3d2e"/>
  <g stroke="#55302a" stroke-width="2">${Array.from({ length: 19 }, (_, i) => `<path d="M104 ${284 + i * 19} H300"/>`).join('')}</g>
  <path d="M94 270 L202 190 L310 270Z" fill="#3d2620"/>
  <path d="M94 270 L202 190 L310 270" stroke="#e3e9f3" stroke-width="8" fill="none" stroke-linejoin="round"/>
  <rect x="124" y="296" width="18" height="10" fill="#8a6a50" stroke="#3a2016" stroke-width="1.5" transform="rotate(-8 133 301)"/>
  <circle class="house-glow" cx="168" cy="500" r="120" fill="url(#co-glow)" opacity=".7"/>
  <rect x="168" y="318" width="68" height="62" fill="#ffd27a"/>${windowFrame(168, 318, 68, 62, 2, 2, '#e9e0cc')}
  <rect x="126" y="452" width="92" height="92" fill="#ffc85a"/>
  <path d="M146 544 v-34 a10 10 0 0 1 20 0 v34z M178 544 v-26 a8 8 0 0 1 16 0 v26z" fill="#a0602a" opacity=".55"/>
  ${windowFrame(126, 452, 92, 92, 3, 2, '#e9e0cc')}
  <rect x="236" y="520" width="50" height="124" fill="#2f4a5a" stroke="#1a2a32" stroke-width="3"/>
  <circle cx="261" cy="560" r="14" fill="none" stroke="#2f7a3a" stroke-width="8"/><circle cx="256" cy="550" r="2.5" fill="#d82a3a"/><circle cx="268" cy="556" r="2.5" fill="#d82a3a"/><path d="M256 572 l5 -4 l5 4 l-2 7 h-6z" fill="#c8202f"/>
  <circle cx="278" cy="588" r="3" fill="#b8892e"/>
  <rect x="228" y="642" width="66" height="8" fill="#9a958c"/>
  ${snowBank(97, 642, 400, '#d4dcea', 8)}
  ${snowBank(99, 692, 400, '#e8eef8', 6)}
  <ellipse cx="170" cy="660" rx="80" ry="12" fill="#ffd27a" opacity=".25" class="house-glow"/>
  ${flakes(101, 40, 400, 640)}`;
  return frame('cratchit-out', body, { defs });
}

/** Inside the Cratchits' one room: a warm fire and a mended Christmas table. */
export function cratchitInside() {
  const defs = `<radialGradient id="ci-fire"><stop offset="0" stop-color="#ffb04a" stop-opacity=".7"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>`;
  const r = rng(111);
  let dots = '';
  for (let y = 20; y < 560; y += 40) for (let x = (y / 40) % 2 ? 20 : 0; x < 400; x += 40) dots += `<path d="M${x} ${y + (r() - 0.5) * 4} l4 -6 l4 6 l-4 6z"/>`;
  const body = `
  <rect width="400" height="720" fill="#7a4a34"/>
  <g fill="#8c5a40" opacity=".8">${dots}</g>
  <rect x="300" y="140" width="40" height="30" fill="#8e6048" stroke="#5a3424" stroke-width="2" transform="rotate(6 320 155)"/>
  <!-- window -->
  <rect x="34" y="150" width="78" height="110" fill="#1e2a54"/>
  ${flakes(113, 12, 78, 106, 34, 152)}
  ${windowFrame(34, 150, 78, 110, 2, 2, '#4a2c1c', '#e3e9f3')}
  <path d="M26 144 h94 v24 q-12 8 -24 0 q-12 8 -23 0 q-12 8 -23 0 q-12 8 -24 0z" fill="#3f6a3e" stroke="#26402a" stroke-width="2"/>
  <!-- fireplace -->
  <circle class="fire-glow" cx="200" cy="470" r="150" fill="url(#ci-fire)"/>
  <rect x="134" y="326" width="132" height="200" fill="#6a3424" stroke="#3a1a10" stroke-width="3"/>
  <g stroke="#4e2418" stroke-width="2">${Array.from({ length: 9 }, (_, i) => `<path d="M134 ${348 + i * 20} H266"/>`).join('')}</g>
  <path d="M158 526 V414 a42 42 0 0 1 84 0 V526Z" fill="#1a0c06"/>
  <g class="fire">
    <path d="M168 526 q-4 -40 14 -60 q-2 24 10 30 q-2 -36 20 -56 q-4 30 14 46 q4 -16 2 -26 q16 24 8 66z" fill="#ff8a2a"/>
    <path d="M182 526 q-2 -24 10 -36 q0 16 8 20 q2 -18 14 -28 q0 26 6 44z" fill="#ffd25a"/>
  </g>
  <path d="M170 526 h60 l-6 -10 h-48z" fill="#2a1a10"/>
  <path d="M200 380 V420" stroke="#1a1410" stroke-width="2"/><path d="M186 420 h28 v14 q-14 10 -28 0z" fill="#2a2420" stroke="#111" stroke-width="2"/>
  <rect x="120" y="314" width="160" height="14" rx="2" fill="#4a2c1c" stroke="#2a1608" stroke-width="2"/>
  <rect x="134" y="292" width="8" height="22" fill="#efe6cc"/><path d="M138 292 q-3 -6 0 -10 q3 4 0 10z" fill="#ffcf5a"/>
  <rect x="258" y="292" width="8" height="22" fill="#efe6cc"/><path d="M262 292 q-3 -6 0 -10 q3 4 0 10z" fill="#ffcf5a"/>
  <path d="M180 314 q8 -16 20 -6 q12 -10 20 6z" fill="#2f7a3a"/><circle cx="196" cy="306" r="3" fill="#d82a3a"/><circle cx="204" cy="306" r="3" fill="#d82a3a"/>
  <!-- floor -->
  <rect x="0" y="560" width="400" height="160" fill="#5b3a24"/>
  <path d="M0 560 H400" stroke="#2a1608" stroke-width="5"/>
  <g stroke="#43281a" stroke-width="2"><path d="M0 600 H400 M0 650 H400 M0 700 H400"/></g>`;
  return frame('cratchit-in', body, { defs });
}

/** The Christmas table, drawn in front of the Cratchits. pudding-spot marks where the pudding goes. */
export function cratchitTable() {
  const body = `
  <path d="M40 560 h320 v100 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0 q-20 14 -40 0z" fill="#f4efe2" stroke="#a89f88" stroke-width="3"/>
  <path d="M112 600 h30 v24 h-30z" fill="#e6dcc6" stroke="#bdb29a" stroke-width="2"/>
  <path d="M40 560 h320" stroke="#a89f88" stroke-width="3"/>
  <path d="M60 720 V660 M340 720 V660" stroke="#3a2214" stroke-width="12"/>
  <g stroke="#7a6d50" stroke-width="2">
    <ellipse cx="78" cy="556" rx="26" ry="8" fill="#fbf8f0"/>
    <ellipse cx="322" cy="556" rx="26" ry="8" fill="#fbf8f0"/>
    <ellipse cx="138" cy="550" rx="38" ry="12" fill="#fbf8f0"/>
    <path d="M114 548 c0 -22 48 -22 48 0z" fill="#c98a3a" stroke="#6b4426"/>
    <path d="M118 540 q20 -8 40 0" stroke="#e0a95a" fill="none"/>
    <path d="M110 546 l-10 -6 M166 546 l10 -6" stroke="#f3ead6" stroke-width="4"/>
    <ellipse cx="262" cy="550" rx="18" ry="7" fill="#e9d9a8"/>
    <circle cx="256" cy="546" r="5" fill="#d9c088"/><circle cx="266" cy="545" r="5" fill="#d9c088"/>
    <path d="M296 532 h16 v20 h-16z" fill="#b8892e"/><path d="M312 536 q8 2 0 12" fill="none" stroke="#b8892e" stroke-width="3"/>
  </g>
  <ellipse class="pudding-spot" cx="200" cy="552" rx="30" ry="8" fill="#fff" opacity=".0" stroke="#c9a227" stroke-width="2" stroke-dasharray="4 4"/>`;
  return `<svg class="fg fg-cratchit-table" viewBox="0 0 400 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
}

/* ------------------------------------------------------------ churchyard */

function bareTree(seed, x, y, len, ang, depth) {
  const r = rng(seed);
  let d = '';
  const grow = (x0, y0, l, a, n) => {
    const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
    d += `<path d="M${f(x0)} ${f(y0)} L${f(x1)} ${f(y1)}" stroke-width="${f(Math.max(1.2, n * 2.6))}"/>`;
    if (n <= 0) return;
    grow(x1, y1, l * (0.66 + r() * 0.12), a - 0.35 - r() * 0.3, n - 1);
    grow(x1, y1, l * (0.62 + r() * 0.12), a + 0.3 + r() * 0.3, n - 1);
  };
  grow(x, y, len, ang, depth);
  return `<g stroke="#1c2028" stroke-linecap="round">${d}</g>`;
}

/** Foggy churchyard. The main stone (class grave) carries the name, hidden under snow in the story. */
export function churchyard() {
  const defs = `<linearGradient id="cy-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3140"/><stop offset="1" stop-color="#76808f"/></linearGradient>
    <linearGradient id="cy-mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe5ee" stop-opacity="0"/><stop offset=".5" stop-color="#dfe5ee" stop-opacity=".45"/><stop offset="1" stop-color="#dfe5ee" stop-opacity="0"/></linearGradient>`;
  const stone = (x, y, w, h, rot, cross = false) => cross
    ? `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - 5} ${y} v-${h} h-14 v-12 h14 v-14 h10 v14 h14 v12 h-14 v${h}z" fill="#5f6672" stroke="#2f343c" stroke-width="2"/><path d="M${x - 19} ${y - h - 12} h38" stroke="#e8edf4" stroke-width="3"/></g>`
    : `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - w / 2} ${y} V${y - h + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 V${y}z" fill="#5f6672" stroke="#2f343c" stroke-width="2"/><path d="M${x - w / 2 + 3} ${y - h + w / 2} a${w / 2 - 3} ${w / 2 - 3} 0 0 1 ${w - 6} 0" stroke="#e8edf4" stroke-width="4" fill="none"/></g>`;
  let rails = '';
  for (let x = -4; x < 410; x += 14) rails += `<path d="M${x} 540 V468"/><path d="M${x - 4} 470 l4 -10 l4 10z" fill="#1d2026"/>`;
  const body = `
  <rect width="400" height="720" fill="url(#cy-sky)"/>
  <circle cx="300" cy="120" r="26" fill="#c9cfd8" opacity=".5"/>
  <!-- church -->
  <g fill="#262b36">
    <path d="M250 520 V320 L296 270 L342 320 V520Z"/>
    <path d="M322 520 V200 L348 90 L374 200 V520Z"/>
    <rect x="200" y="400" width="60" height="120"/>
  </g>
  <path d="M282 360 a14 14 0 0 1 28 0 v46 h-28z" fill="#3f4656"/><path d="M296 346 V406 M282 380 h28" stroke="#262b36" stroke-width="3"/>
  <path d="M340 230 a8 8 0 0 1 16 0 v20 h-16z" fill="#3f4656"/>
  ${bareTree(121, 50, 520, 120, -1.5, 6)}
  ${bareTree(127, 380, 540, 80, -1.75, 5)}
  <rect class="mist" x="-40" y="380" width="480" height="150" fill="url(#cy-mist)"/>
  <!-- railings -->
  <g stroke="#1d2026" stroke-width="3">${rails}<path d="M-4 480 H410 M-4 530 H410"/></g>
  <!-- ground -->
  ${snowBank(131, 540, 400, '#9aa3b0', 12)}
  ${stone(46, 590, 34, 70, -8)}${stone(352, 586, 30, 60, 7)}${stone(106, 600, 0, 60, -4, true)}${stone(300, 604, 0, 52, 5, true)}
  <!-- the stone that matters -->
  <g class="grave">
    <path d="M142 640 V440 a58 58 0 0 1 116 0 V640z" fill="#868d99" stroke="#3a3f48" stroke-width="3"/>
    <path d="M152 640 V444 a48 48 0 0 1 96 0 V640" fill="none" stroke="#6e7480" stroke-width="2"/>
    <path d="M146 442 a54 54 0 0 1 108 0" stroke="#eef2f7" stroke-width="8" fill="none" stroke-linecap="round"/>
    <g class="grave-name" font-family="Georgia, serif" font-weight="700" fill="#3a3f48" text-anchor="middle">
      <text x="200" y="500" font-size="15" letter-spacing="1">EBENEZER</text>
      <text x="200" y="526" font-size="21" letter-spacing="1">SCROOGE</text>
      <path d="M170 544 h60" stroke="#3a3f48" stroke-width="2"/>
    </g>
  </g>
  ${snowBank(137, 630, 400, '#c3cad6', 8)}
  ${snowBank(139, 680, 400, '#d6dce6', 6)}
  <!-- a crow on the railings -->
  <g transform="translate(330 462)"><path d="M-14 0 q4 -14 18 -12 l10 -6 l-2 8 q4 10 -8 14 l-18 2z" fill="#111317"/><circle cx="6" cy="-10" r="1.6" fill="#ddd"/><path d="M14 -16 l8 2 l-8 3z" fill="#2a2a2a"/></g>
  <rect class="mist" x="-60" y="560" width="520" height="140" fill="url(#cy-mist)"/>`;
  return frame('churchyard', body, { defs });
}

/* ------------------------------------------------------------------ props */

/** The prize turkey from the poulterer's, with a ribbon. */
export function turkey() {
  return `<svg class="turkey" viewBox="0 0 160 120" role="img" aria-label="The prize turkey">
  <g stroke="#6b3a12" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="80" cy="104" rx="66" ry="10" fill="#e9eef4"/>
    <path d="M30 70 C20 30 70 18 96 30 C130 40 140 76 120 96 C100 110 50 108 34 92Z" fill="#d98a3a"/>
    <path d="M44 56 C56 38 86 34 104 44" fill="none" stroke="#f0b060" stroke-width="5"/>
    <path d="M120 80 L146 62" stroke-width="12" stroke="#c4782e"/><path d="M120 80 L146 62" stroke-width="6" stroke="#d98a3a"/>
    <circle cx="148" cy="60" r="7" fill="#fff"/><path d="M144 56 l-3 -5 M152 56 l3 -5" stroke="#ccc"/>
    <path d="M34 84 L14 66" stroke-width="12" stroke="#c4782e"/><path d="M34 84 L14 66" stroke-width="6" stroke="#d98a3a"/>
    <circle cx="12" cy="64" r="7" fill="#fff"/>
    <path d="M70 26 l-10 -14 l16 8 l8 -14 l2 18z" fill="#c8202f" stroke="#7d101b"/>
    <circle cx="74" cy="24" r="5" fill="#ffd447" stroke="#a87f00"/>
  </g>
</svg>`;
}

/** The Christmas pudding, blazing with brandy, topped with holly. */
export function pudding() {
  return `<svg class="pudding" viewBox="0 0 120 120" role="img" aria-label="Christmas pudding">
  <g stroke="#2a140a" stroke-width="3" stroke-linejoin="round">
    <ellipse cx="60" cy="104" rx="50" ry="10" fill="#f4efe2" stroke="#a89f88"/>
    <path d="M18 98 C14 50 106 50 102 98Z" fill="#5a2d16"/>
    <g fill="#2a140a" stroke="none"><circle cx="40" cy="86" r="2.5"/><circle cx="62" cy="80" r="2.5"/><circle cx="80" cy="90" r="2.5"/><circle cx="52" cy="94" r="2"/><circle cx="88" cy="78" r="2"/></g>
    <path d="M26 70 C34 52 86 52 94 70 C90 74 88 80 84 76 C80 72 78 82 72 78 C66 74 64 84 58 78 C52 72 48 82 42 78 C36 74 34 80 30 76Z" fill="#fbf8f0" stroke="#bdb29a"/>
    <path d="M50 56 C44 46 52 40 60 48 C68 40 76 46 70 56Z" fill="#2f7a3a" stroke="#1a4a22" stroke-width="2"/>
    <circle cx="56" cy="54" r="4" fill="#d82a3a" stroke="#7d101b" stroke-width="1.5"/><circle cx="64" cy="54" r="4" fill="#d82a3a" stroke="#7d101b" stroke-width="1.5"/>
  </g>
  <g class="pudflame" opacity=".8">
    <path d="M38 62 q-6 -14 4 -26 q0 12 6 16 q0 -10 6 -14 q-2 14 2 22z" fill="#7ab8ff"/>
    <path d="M70 60 q-4 -12 4 -22 q2 10 6 14 q2 -8 6 -10 q0 12 -2 20z" fill="#9ccaff"/>
  </g>
</svg>`;
}

/** The Ghost of Christmas Present's torch, shaped like a horn of plenty. */
export function torch() {
  return `<svg class="torch" viewBox="0 0 120 160" role="img" aria-label="Glowing torch">
  <defs><radialGradient id="tc-glow"><stop offset="0" stop-color="#fff2b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd24a" stop-opacity="0"/></radialGradient></defs>
  <circle class="torch-glow" cx="70" cy="40" r="44" fill="url(#tc-glow)"/>
  <g stroke="#7a5a10" stroke-width="3" stroke-linejoin="round">
    <path d="M20 150 C30 120 44 86 50 56 L90 56 C80 90 54 124 26 152Z" fill="#e0b040"/>
    <path d="M34 120 l30 -6 M42 96 l34 -6 M48 74 l36 -6" fill="none" stroke="#a87f10"/>
    <ellipse cx="70" cy="56" rx="21" ry="7" fill="#f4cf60"/>
  </g>
  <g class="torch-flame">
    <path d="M52 54 C44 34 60 22 62 6 C70 20 72 12 76 2 C88 22 96 40 88 54Z" fill="#ffb02a"/>
    <path d="M60 54 C56 40 66 30 68 20 C74 32 82 38 80 54Z" fill="#fff1a0"/>
  </g>
  <g class="sparkles" fill="#fff6c4"><path d="M100 30 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z"/><path d="M30 24 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z"/></g>
</svg>`;
}
