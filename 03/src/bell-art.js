// Jingle Bell Echo artwork: six bells hanging from a garland.
const COLOURS = [
  ['#e8404f', '#8f1824'], ['#f5873b', '#8a4208'], ['#ffc933', '#a87f00'],
  ['#4caf3f', '#1f5a1a'], ['#4a9be0', '#1b4f86'], ['#b678e0', '#5e2f86']
];

// Gradients shared by every bell. Must stay in the page (not display:none) to work.
export const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${COLOURS.map(([fill, edge], i) =>
  `<radialGradient id="bellg${i}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="${fill}"/><stop offset="1" stop-color="${edge}"/></radialGradient>`).join('')}</defs></svg>`;

export const bell = (i) => {
  const edge = COLOURS[i][1];
  return `<svg viewBox="0 0 100 130" aria-hidden="true">
<path d="M50 0V16" stroke="#3a2a1a" stroke-width="3"/>
<g class="swing">
<circle cx="50" cy="20" r="6" fill="none" stroke="${edge}" stroke-width="3"/>
<path d="M50 18C30 18 26 40 25 62C24 76 16 84 10 98H90C84 84 76 76 75 62C74 40 70 18 50 18Z" fill="url(#bellg${i})" stroke="${edge}" stroke-width="3" stroke-linejoin="round"/>
<path d="M10 98Q50 112 90 98Q90 106 84 106H16Q10 106 10 98Z" fill="${edge}"/>
<path d="M30 40Q31 58 27 74" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>
<circle cx="50" cy="114" r="9" fill="${edge}" stroke="#fff3" stroke-width="2"/>
</g></svg>`;
};

export const garland = `<svg viewBox="0 0 340 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8Q170 40 340 8" fill="none" stroke="#2c7a3f" stroke-width="10" stroke-linecap="round"/><path d="M0 8Q170 40 340 8" fill="none" stroke="#5fc16f" stroke-width="3" stroke-dasharray="4 7" stroke-linecap="round"/>${[30, 95, 170, 245, 310].map((x, i) =>
  `<circle cx="${x}" cy="${[16, 27, 31, 27, 16][i]}" r="5" fill="#d92838"/>`).join('')}</svg>`;
