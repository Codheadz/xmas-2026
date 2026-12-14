// Light the Tree: drawing the board as one SVG. Each cell is 100×100 units.
import { DIRS, armCount } from './puzzle.js';

export const COLOURS = {
  red: '#ff4040', gold: '#ffd23f', blue: '#4aa8ff',
  green: '#5cff8a', pink: '#ff70d8', orange: '#ff9330',
};

const angleOf = (bit) => ({ 1: 0, 2: 90, 4: 180, 8: 270 })[bit];

const defs = `<defs>
  ${Object.entries(COLOURS).map(([k, v]) => `
  <radialGradient id="halo-${k}"><stop offset="0" stop-color="${v}" stop-opacity="0.9"/>
    <stop offset="0.45" stop-color="${v}" stop-opacity="0.35"/><stop offset="1" stop-color="${v}" stop-opacity="0"/></radialGradient>`).join('')}
  <radialGradient id="halo-star"><stop offset="0" stop-color="#fff6b0" stop-opacity="0.95"/>
    <stop offset="0.5" stop-color="#ffd23f" stop-opacity="0.4"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>
  <linearGradient id="needles" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8a4a"/><stop offset="1" stop-color="#1d6136"/></linearGradient>
  <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b4024"/><stop offset="0.5" stop-color="#8a5634"/><stop offset="1" stop-color="#5a341c"/></linearGradient>
</defs>`;

// A wire from the middle out to one edge, drawn pointing up (north).
const arm = '<line class="cable" x1="50" y1="50" x2="50" y2="-2"/><line class="core" x1="50" y1="50" x2="50" y2="-2"/>';

function bulb(colour) {
  // Arm goes north; the bulb hangs from the middle towards the south.
  return `
    <circle class="halo" cx="50" cy="68" r="52" fill="url(#halo-${colour})"/>
    <line class="cable" x1="50" y1="34" x2="50" y2="-2"/><line class="core" x1="50" y1="34" x2="50" y2="-2"/>
    <rect class="socket" x="38" y="26" width="24" height="18" rx="4"/>
    <path class="glass" fill="${COLOURS[colour]}" d="M38 43 C26 58 32 80 50 96 C68 80 74 58 62 43 Z"/>
    <path class="shine" d="M43 52 C39 61 41 72 46 80"/>
    <path class="dim" d="M38 43 C26 58 32 80 50 96 C68 80 74 58 62 43 Z"/>`;
}

function wire(c) {
  let s = '';
  for (const d of DIRS) if (c.sol & d.bit) s += `<g transform="rotate(${angleOf(d.bit)} 50 50)">${arm}</g>`;
  if (armCount(c.sol) >= 3) s += '<circle class="knot" cx="50" cy="50" r="13"/>';
  else s += '<circle class="joint" cx="50" cy="50" r="9"/>';
  return s;
}

const starPath = (() => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 17 : 40;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(46 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
})();

function cellSvg(c) {
  const x = c.x * 100, y = c.y * 100;
  if (c.kind === 'plug') {
    return `<g class="cell plug" data-i="${c.i}" transform="translate(${x} ${y})">
      <rect x="22" y="0" width="56" height="100" fill="url(#bark)"/>
      <rect x="8" y="72" width="84" height="26" rx="6" class="pot"/>
      <line class="cable" x1="50" y1="-2" x2="50" y2="44"/><line class="core" x1="50" y1="-2" x2="50" y2="44"/>
      <rect class="plugbody" x="34" y="40" width="32" height="30" rx="7"/>
      <rect class="prong" x="40" y="68" width="6" height="10" rx="2"/><rect class="prong" x="54" y="68" width="6" height="10" rx="2"/>
      <circle class="led" cx="50" cy="55" r="5"/>
    </g>`;
  }
  const bg = `<rect class="needles" x="2" y="2" width="96" height="96" rx="16"/>`;
  if (c.kind === 'star') {
    return `<g class="cell star" data-i="${c.i}" transform="translate(${x} ${y})">${bg}
      <circle class="halo" cx="50" cy="46" r="60" fill="url(#halo-star)"/>
      <line class="cable" x1="50" y1="70" x2="50" y2="102"/><line class="core" x1="50" y1="70" x2="50" y2="102"/>
      <path class="starshape" d="${starPath}"/>
    </g>`;
  }
  const inner = c.kind === 'bulb'
    ? `<g transform="rotate(${angleOf(c.sol)} 50 50)">${bulb(c.colour)}</g>`
    : wire(c);
  const tape = c.taped ? '<rect class="tape" x="18" y="40" width="64" height="20" rx="3" transform="rotate(-30 50 50)"/>' : '';
  return `<g class="cell ${c.kind}${c.fixed ? ' fixed' : ''}" data-i="${c.i}" transform="translate(${x} ${y})">${bg}
    <g class="spin" style="transform: rotate(${c.spin * 90}deg)"><rect width="100" height="100" fill="none"/>${inner}</g>${tape}
  </g>`;
}

export function boardSvg(p) {
  // Bulbs and the star are drawn last so their glow sits over the wires.
  const order = p.cells.slice().sort((a, b) => (a.kind === 'wire' ? 0 : 1) - (b.kind === 'wire' ? 0 : 1));
  return `<svg class="board" viewBox="-6 -6 ${p.cols * 100 + 12} ${p.rows * 100 + 12}" role="img" aria-label="Christmas tree with fairy lights">
    ${defs}${order.map(cellSvg).join('')}</svg>`;
}

// Marks which cells have power and sets each turnable cell's rotation.
export function paint(svg, p, on) {
  for (const c of p.cells) {
    const g = svg.querySelector(`[data-i="${c.i}"]`);
    g.classList.toggle('on', on.has(c));
    const spin = g.querySelector('.spin');
    if (spin) spin.style.transform = `rotate(${c.spin * 90}deg)`;
  }
}
