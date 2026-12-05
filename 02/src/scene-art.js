// Snowball Sums artwork, as approved in art-preview.html.

// Gradients shared by the snowballs. Must stay in the page (not display:none) to work.
export const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="snow" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#e6f0ff"/><stop offset="1" stop-color="#a9c1e8"/></radialGradient>
<radialGradient id="gold" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fff8cf"/><stop offset="1" stop-color="#ffc933"/></radialGradient>
</defs></svg>`;

export const snowball = (n) => `<svg viewBox="0 0 100 100" aria-hidden="true">
<ellipse cx="50" cy="92" rx="32" ry="5" fill="#0003"/>
<path class="snow" d="M50 6C63 5 70 11 77 17C88 23 95 36 93 49C95 63 87 76 77 82C70 91 59 93 49 92C36 94 27 88 20 81C10 73 5 62 7 49C5 36 13 23 23 17C30 9 39 5 50 6Z" stroke-width="3"/>
<path d="M22 66q8 12 22 15M72 22q9 6 11 15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="${n > 999 ? 28 : 38}" font-weight="800" fill="#14315e">${n}</text></svg>`;

const WALLS = [['#b5493c','#4a1c18'],['#3f7d8c','#17343c'],['#d9a441','#6b4a0e'],['#6d5a96','#2c2145'],['#4f7f4a','#1e381c'],['#c96f8a','#5e2638'],['#8a6242','#3d2716'],['#d8d3c4','#6e6757']];
const ROOFS = ['#2b3a5e','#6e2f2a','#2f4f3a','#4a3b57','#3b3b44'];
const DOORS = [['#1f6b45','#0d3320'],['#a3202f','#4f0b13'],['#1f4f8a','#0b2547'],['#6b4423','#33200f']];

const roofs = {
  gable: { fill: 'M12 92L110 20L208 92Z', snow: 'M8 90L110 14L212 90Q196 100 186 86Q172 90 166 76Q150 80 142 62Q128 66 110 42Q94 64 78 62Q70 80 54 76Q48 92 34 86Q22 100 8 90Z' },
  steep: { fill: 'M20 92L110 4L200 92Z', snow: 'M16 90L110 -2L204 90Q188 98 178 80Q165 82 157 62Q143 66 134 45Q122 48 110 28Q98 48 86 45Q77 66 63 62Q55 82 42 80Q32 98 16 90Z' },
  round: { fill: 'M12 92C20 20 200 20 208 92Z', snow: 'M12 88C22 14 198 14 208 88Q196 98 186 78Q172 86 162 62Q146 72 132 52Q120 66 108 50Q94 68 80 54Q70 74 54 64Q48 86 32 78Q24 98 12 88Z' },
  flat: { fill: 'M18 92L50 40H170L202 92Z', snow: 'M44 44Q46 32 58 34H162Q174 32 176 44Q166 56 154 46Q144 60 130 46Q118 56 104 46Q92 62 78 46Q68 56 58 46Q50 56 44 44Z' }
};

const windows = {
  square: (x) => `<rect x="${x}" y="112" width="34" height="34"/><path d="M${x+17} 112v34M${x} 129h34" stroke-width="3"/>`,
  round: (x) => `<circle cx="${x+17}" cy="129" r="19"/><path d="M${x+17} 110v38M${x-2} 129h38" stroke-width="3"/>`,
  arched: (x) => `<path d="M${x} 150V124Q${x+17} 98 ${x+34} 124V150Z"/><path d="M${x+17} 111v39M${x} 132h34" stroke-width="3"/>`,
  tall: (x) => `<rect x="${x+5}" y="104" width="24" height="52" rx="3"/><path d="M${x+17} 104v52M${x+5} 130h24" stroke-width="3"/>`
};

const bulbs = ['#ff4d4d','#ffd447','#4dd2ff','#6dff7a'];
const extras = {
  lights: () => `<path d="M30 94Q50 108 70 96Q90 108 110 96Q130 108 150 96Q170 108 190 94" fill="none" stroke="#16321f" stroke-width="2"/>` +
    [40,50,60,80,90,100,120,130,140,160,170,180].map((x,i) => `<circle cx="${x}" cy="${i%3===1?102:100}" r="3.5" fill="${bulbs[i%4]}"/>`).join(''),
  wreath: () => `<circle cx="110" cy="108" r="8" fill="none" stroke="#3f9c36" stroke-width="6"/><circle cx="110" cy="116" r="3.5" fill="#d92838"/>`,
  tree: () => `<g transform="translate(256 186)"><path d="M0 -62L18 -36H8L24 -16H-24L-8 -36H-18Z" fill="#1f6b45" stroke="#0d3320" stroke-width="2"/><rect x="-4" y="-16" width="8" height="14" fill="#6b4423"/><circle cx="-6" cy="-28" r="3" fill="#ff4d4d"/><circle cx="8" cy="-22" r="3" fill="#ffd447"/><path d="M0 -72l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7Z" fill="#ffd447"/></g>`,
  snowman: () => `<g transform="translate(256 186)" stroke="#7f9bc9" stroke-width="2"><circle cy="-14" r="15" fill="#fff"/><circle cy="-36" r="10" fill="#fff"/><path d="M-9 -45h18M-6 -45v-11h12v11" fill="#222" stroke="#222"/><path d="M0 -36l12 3-12 2Z" fill="#f08a3c" stroke="none"/><circle cx="-3" cy="-39" r="1.6" fill="#222" stroke="none"/><circle cx="4" cy="-39" r="1.6" fill="#222" stroke="none"/><path d="M-9 -28Q0 -23 9 -28" fill="none" stroke="#d92838" stroke-width="4"/></g>`
};

const chimneyTop = (roof) => ({ flat: 14, round: 22 })[roof] ?? 30;

// A random look for each house. Wall colour, roof shape and windows always differ from the last one.
export function randomStyle(last, random = Math.random) {
  const pick = (list, avoid) => {
    const choices = list.filter((item) => item !== avoid);
    return choices[Math.floor(random() * choices.length)];
  };
  // only one thing fits in the yard: the dog covers the left side
  const yard = pick(['tree', 'snowman', null]);
  return {
    wall: pick(WALLS, last?.wall),
    roofColour: pick(ROOFS),
    door: pick(DOORS),
    roof: pick(Object.keys(roofs), last?.roof),
    window: pick(Object.keys(windows), last?.window),
    chimney: pick([46, 150, 0]),
    extra: [...['lights', 'wreath'].filter(() => random() < 0.5), ...(yard ? [yard] : [])]
  };
}

export const house = ({ wall, roofColour, door, roof, window, chimney, extra }) => `<svg viewBox="0 0 220 190" aria-hidden="true">
${chimney ? `<rect x="${chimney}" y="${chimneyTop(roof)}" width="24" height="${85 - chimneyTop(roof)}" fill="#8e3b32" stroke="#4a1c18" stroke-width="3"/><rect x="${chimney - 4}" y="${chimneyTop(roof) - 4}" width="32" height="10" rx="5" fill="#fff"/>` : ''}
<rect x="28" y="86" width="164" height="100" fill="${wall[0]}" stroke="${wall[1]}" stroke-width="3"/>
<path d="${roofs[roof].fill}" fill="${roofColour}" stroke="#101a33" stroke-width="3" stroke-linejoin="round"/>
<path d="${roofs[roof].snow}" fill="#fff" stroke="#b9cbea" stroke-width="2"/>
<g fill="#ffd66b" stroke="#fff" stroke-width="4">${windows[window](40)}${windows[window](146)}</g>
<path d="M87 186V122Q110 100 133 122V186Z" fill="${door[0]}" stroke="${door[1]}" stroke-width="3"/>
<circle class="plaque" cx="110" cy="136" r="19" stroke="#c98a00" stroke-width="4"/>
<text class="door-number" x="110" y="137" text-anchor="middle" dominant-baseline="central" font-size="21" font-weight="800"></text>
<circle cx="125" cy="165" r="4" fill="#ffd447"/>
${extra.map((name) => extras[name]()).join('')}
<rect x="0" y="183" width="220" height="7" rx="3.5" fill="#eef4ff"/></svg>`;

export const present = `<svg viewBox="0 0 100 100" aria-hidden="true">
<g stroke="#7d101b" stroke-width="3" stroke-linejoin="round">
<rect x="14" y="40" width="66" height="52" rx="4" fill="#d92838"/><rect x="9" y="30" width="76" height="16" rx="4" fill="#e8404f"/></g>
<rect x="40" y="30" width="14" height="62" fill="#ffd447"/>
<path d="M47 30C30 4 10 20 47 30C84 20 64 4 47 30Z" fill="#ffd447" stroke="#a87f00" stroke-width="3"/>
<path d="M60 52L72 62" stroke="#fff" stroke-width="2"/>
<g transform="rotate(8 76 74)"><path d="M58 74L68 62H96V86H68Z" fill="#fff3c4" stroke="#a87f00" stroke-width="2.5" stroke-linejoin="round"/><circle cx="66" cy="74" r="2.5" fill="#a87f00"/>
<text class="tag-number" x="82" y="75" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="800" fill="#7d101b"></text></g></svg>`;
