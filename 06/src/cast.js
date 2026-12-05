// New cast for A Christmas Carol: Scrooge the cat, Marley's ghost,
// Bob Cratchit and Tiny Tim (mice), and the hooded Ghost of Christmas Yet to Come.

const FUR = '#8f949c';
const FUR_DARK = '#5d626b';
const LINE = '#2a2d33';
const PALE = '#e1e3e8';

// Cat head shared by Scrooge and Marley. Eyes, mouth and hats go on top.
function catHead(fur, dark, inner) {
  return `
    <path d="M101 88 L94 28 L138 52Z" fill="${fur}"/>
    <path d="M199 88 L206 28 L162 52Z" fill="${fur}"/>
    <path d="M106 74 L102 42 L126 56Z" fill="${inner}" stroke="none"/>
    <path d="M194 74 L198 42 L174 56Z" fill="${inner}" stroke="none"/>
    <path d="M150 44 C106 44 92 74 94 104 C95 122 102 136 111 146 L102 157 L124 152 C132 157 141 160 150 160 C159 160 168 157 176 152 L198 157 L189 146 C198 136 205 122 206 104 C208 74 194 44 150 44Z" fill="${fur}"/>
    <path d="M140 50 L143 68 M150 47 L150 68 M160 50 L157 68 M95 104 l14 3 M97 118 l13 -1 M205 104 l-14 3 M203 118 l-13 -1" fill="none" stroke="${dark}"/>`;
}

/**
 * Ebenezer Scrooge, a thin grey tabby.
 * outfit: 'coat' | 'gown'.  hat: 'top' | 'night' | ''.
 * All three faces are drawn; the wrapper's class picks one
 * (default grumpy, or .scared / .happy).
 */
export function scrooge({ outfit = 'coat', hat = '', young = false } = {}) {
  // young: apprentice Scrooge at Fezziwig's (dark brows, no specs, green coat)
  const BROW = young ? FUR_DARK : '#f4f4f4';
  const COAT = young ? '#355a44' : '#2b2f3a';
  const sleeves = (fill) => `
      <path d="M118 156 C96 172 88 216 96 250 L118 250 C114 222 118 192 130 172Z" fill="${fill}"/>
      <path d="M182 156 C204 172 212 216 204 250 L182 250 C186 222 182 192 170 172Z" fill="${fill}"/>`;
  const clothes = outfit === 'gown' ? `
    <g class="gown">
      <path d="M116 150 C96 200 88 265 86 314 L214 314 C212 265 204 200 184 150Z" fill="#ece6d6" stroke="#8b8576"/>
      <path d="M110 230 L106 306 M150 200 L150 312 M190 230 L194 306" fill="none" stroke="#c9c2b0" stroke-width="2"/>
      ${sleeves('#ece6d6').replaceAll('fill="#ece6d6"', 'fill="#ece6d6" stroke="#8b8576"')}
    </g>` : `
    <g class="coat">
      <path d="M116 150 C98 190 92 255 90 300 L210 300 C208 255 202 190 184 150Z" fill="${COAT}"/>
      <path d="M134 150 L150 212 L166 150Z" fill="#ece6d6"/>
      <path d="M134 150 L150 212 L126 194Z M166 150 L150 212 L174 194Z" fill="#3c4252"/>
      <path d="M150 212 L150 300" fill="none" stroke="#14161c"/>
      <g fill="#c9a227" stroke="#7a5d0f" stroke-width="2"><circle cx="160" cy="232" r="4"/><circle cx="160" cy="256" r="4"/><circle cx="160" cy="280" r="4"/></g>
      <path d="M150 160 L137 153 L137 167Z M150 160 L163 153 L163 167Z" fill="#141414"/>
      ${sleeves(COAT)}
    </g>`;
  const hats = {
    top: `
    <g class="tophat">
      <path d="M124 50 L128 -14 L172 -14 L176 50Z" fill="#1d1f26" stroke="#000"/>
      <path d="M125 36 H175 V47 H125Z" fill="#5a1d24" stroke="#000"/>
      <ellipse cx="150" cy="51" rx="44" ry="8" fill="#1d1f26" stroke="#000"/>
    </g>`,
    night: `
    <g class="nightcap">
      <path d="M98 74 C92 30 150 10 194 26 C226 40 246 74 248 118 C236 88 220 72 202 68 L202 76 Q150 56 98 76Z" fill="#ece6d6" stroke="#8b8576"/>
      <path d="M96 66 Q150 46 204 66 L204 80 Q150 60 96 80Z" fill="#d8d0bc" stroke="#8b8576"/>
      <circle cx="248" cy="122" r="9" fill="#ece6d6" stroke="#8b8576"/>
    </g>`,
  };
  return `<svg class="scrooge" viewBox="55 -30 210 365" role="img" aria-label="${young ? 'Young Scrooge' : 'Ebenezer Scrooge, a grumpy grey cat'}">
  <ellipse cx="150" cy="326" rx="72" ry="8" fill="#0004"/>
  <g stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path class="tail" d="M192 290 C236 296 266 262 256 222 C252 206 238 202 234 214 C244 238 236 270 192 272Z" fill="${FUR}"/>
    <path d="M241 228 l11 -3 M245 248 l12 1" fill="none" stroke="${FUR_DARK}"/>
    <path d="M114 290h28v26h-28zM158 290h28v26h-28z" fill="#3a3f4b"/>
    <ellipse cx="124" cy="318" rx="22" ry="10" fill="${FUR}"/>
    <ellipse cx="176" cy="318" rx="22" ry="10" fill="${FUR}"/>
    ${clothes}
    <circle cx="107" cy="254" r="12" fill="${PALE}"/>
    <circle cx="193" cy="254" r="12" fill="${PALE}"/>
    ${catHead(FUR, FUR_DARK, '#d9a3ad')}
  </g>
  <ellipse cx="139" cy="125" rx="16" ry="12" fill="${PALE}"/>
  <ellipse cx="161" cy="125" rx="16" ry="12" fill="${PALE}"/>
  <path d="M143 112 L157 112 L150 121Z" fill="#d98a9a" stroke="#8a4a58" stroke-width="2" stroke-linejoin="round"/>
  <path d="M126 122 L80 113 M126 129 L82 134 M174 122 L220 113 M174 129 L218 134" stroke="#f4f4f4" stroke-width="2" fill="none"/>
  <g class="f-grumpy">
    <ellipse cx="125" cy="96" rx="13" ry="11" fill="#d6e04f" stroke="${LINE}" stroke-width="2"/>
    <ellipse cx="127" cy="99" rx="3" ry="7" fill="#1a1a1a"/>
    <ellipse cx="175" cy="96" rx="13" ry="11" fill="#d6e04f" stroke="${LINE}" stroke-width="2"/>
    <ellipse cx="173" cy="99" rx="3" ry="7" fill="#1a1a1a"/>
    <path d="M108 80 H143 V99 L108 90Z M157 99 L192 90 V80 H157Z" fill="${FUR}"/>
    <path d="M110 90 L141 98 M159 98 L190 90" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <path d="M102 84 Q122 78 145 94 L141 84 Q120 70 102 76Z M198 84 Q178 78 155 94 L159 84 Q180 70 198 76Z" fill="${BROW}" stroke="#9aa0a8" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M150 121 V130 M134 141 Q150 129 166 141" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
  </g>
  <g class="f-scared">
    <circle cx="125" cy="95" r="15" fill="#d6e04f" stroke="${LINE}" stroke-width="2"/><circle cx="125" cy="95" r="4" fill="#1a1a1a"/>
    <circle cx="175" cy="95" r="15" fill="#d6e04f" stroke="${LINE}" stroke-width="2"/><circle cx="175" cy="95" r="4" fill="#1a1a1a"/>
    <path d="M104 72 Q122 58 144 70 L140 62 Q120 48 104 64Z M196 72 Q178 58 156 70 L160 62 Q180 48 196 64Z" fill="${BROW}" stroke="#9aa0a8" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M150 121 V128" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="150" cy="138" rx="8" ry="10" fill="#4a1d2a" stroke="${LINE}" stroke-width="2.5"/>
  </g>
  <g class="f-happy">
    <path d="M111 99 Q125 83 139 99 M161 99 Q175 83 189 99" stroke="${LINE}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M104 74 Q122 62 144 72 L140 64 Q120 52 104 66Z M196 74 Q178 62 156 72 L160 64 Q180 52 196 66Z" fill="${BROW}" stroke="#9aa0a8" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="113" cy="120" rx="8" ry="5" fill="#f2a0b0" opacity=".8"/><ellipse cx="187" cy="120" rx="8" ry="5" fill="#f2a0b0" opacity=".8"/>
    <path d="M150 121 V127 M132 128 Q150 154 168 128 Q150 134 132 128Z" fill="#7a2a3a" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>
  </g>
  ${young ? '' : `<path class="specs" d="M109 100 A16 16 0 0 0 141 100Z M159 100 A16 16 0 0 0 191 100Z M141 101 Q150 96 159 101" fill="#ffffff30" stroke="#c9a227" stroke-width="2.5" stroke-linejoin="round"/>`}
  ${hats[hat] || ''}
</svg>`;
}

// Links along a quadratic curve, for Marley's chain.
function chain(x0, y0, cx, cy, x1, y1, n) {
  let out = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    out += i % 2
      ? `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="2.5" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#7f93a8"/>`
      : `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="4.5" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="none"/>`;
  }
  return out;
}

const cashBox = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">
  <rect x="-14" y="-10" width="28" height="20" rx="3" fill="#a9b9cb"/><path d="M-14 -3 H14" fill="none"/>
  <circle cx="0" cy="3" r="2.5" fill="#3e4f63" stroke="none"/></g>`;
const padlock = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">
  <path d="M-6 -4 V-10 A6 6 0 0 1 6 -10 V-4" fill="none"/><rect x="-10" y="-4" width="20" height="16" rx="3" fill="#a9b9cb"/></g>`;

/** Jacob Marley's ghost: a see-through cat in chains, jaw tied up in a kerchief. */
export function marley() {
  const line = '#5b86b5';
  return `<svg class="marley" viewBox="40 15 235 315" role="img" aria-label="The ghost of Jacob Marley, a see-through cat wrapped in chains">
  <g class="ghost-body" stroke="${line}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M116 150 C94 200 84 250 76 300 Q92 288 102 308 Q116 290 130 314 Q146 292 160 316 Q174 292 188 314 Q204 290 214 306 Q226 288 236 298 C226 250 208 200 184 150Z" fill="#dcecff" fill-opacity=".85"/>
    <path d="M120 160 C96 150 76 126 70 100 L86 94 C94 118 110 134 130 142Z" fill="#dcecff"/>
    <path d="M180 160 C204 150 224 126 230 100 L214 94 C206 118 190 134 170 142Z" fill="#dcecff"/>
    <circle cx="76" cy="90" r="12" fill="#eef6ff"/><circle cx="224" cy="90" r="12" fill="#eef6ff"/>
    ${catHead('#dcecff', '#a9c6e6', '#c6d9f2')}
  </g>
  <g class="chains" stroke="#3e4f63" stroke-width="2.5" stroke-linejoin="round">
    ${chain(84, 192, 150, 250, 222, 206, 22)}
    ${chain(90, 264, 160, 226, 230, 262, 22)}
    ${cashBox(112, 220, -18)}${cashBox(196, 222, 16)}${padlock(158, 240, 0)}${cashBox(96, 268, 12)}${padlock(212, 256, -10)}
    <path d="M150 244 v22 M146 262 h-5 M146 256 h-5" fill="none"/>
  </g>
  <ellipse cx="139" cy="125" rx="16" ry="12" fill="#eef6ff"/>
  <ellipse cx="161" cy="125" rx="16" ry="12" fill="#eef6ff"/>
  <path d="M143 112 L157 112 L150 121Z" fill="#a9c6e6" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>
  <ellipse cx="126" cy="96" rx="12" ry="14" fill="#25405f"/><circle cx="127" cy="99" r="4.5" fill="#bff3ff"/>
  <ellipse cx="174" cy="96" rx="12" ry="14" fill="#25405f"/><circle cx="173" cy="99" r="4.5" fill="#bff3ff"/>
  <path d="M106 78 Q124 70 142 80 M194 78 Q176 70 158 80" fill="none" stroke="${line}" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse class="mouth" cx="150" cy="134" rx="7" ry="8" fill="#25405f"/>
  <!-- the kerchief tied round his jaw, bow on top -->
  <path d="M106 92 C102 176 198 176 194 92" fill="none" stroke="#f6f9ff" stroke-width="9" stroke-linecap="round"/>
  <path d="M106 92 C108 60 120 48 136 44 M194 92 C192 60 180 48 164 44" fill="none" stroke="#f6f9ff" stroke-width="9" stroke-linecap="round"/>
  <path d="M150 42 L128 28 L130 52Z M150 42 L172 28 L170 52Z" fill="#f6f9ff" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="150" cy="42" r="6" fill="#f6f9ff" stroke="${line}" stroke-width="2"/>
</svg>`;
}

/** A mouse in a shabby coat. Bob Cratchit by default; tim: true for Tiny Tim. */
export function mouse({ tim = false } = {}) {
  const coat = tim ? '#3f6aa1' : '#6b5440';
  const line = '#4a3a2e';
  const extras = tim ? `
      <path d="M118 120 C116 86 184 86 182 120 Q150 108 118 120Z" fill="#c8202f" stroke="#7d101b"/>
      <path d="M118 118 Q150 106 182 118 L182 126 Q150 114 118 126Z" fill="#e6e0d0" stroke="#9b947f" stroke-width="2"/>
      <circle cx="150" cy="86" r="9" fill="#f4f1e8" stroke="#9b947f" stroke-width="2"/>` : '';
  const scarf = tim ? `
    <path d="M120 188 Q150 204 180 188 L182 200 Q150 216 118 200Z" fill="#e3a54a" stroke="#8a5520" stroke-width="2.5"/>` : `
    <path d="M118 186 Q150 206 182 186 L184 202 Q150 222 116 202Z" fill="#f4f1e8" stroke="#a9a293" stroke-width="2.5"/>
    <path d="M162 204 L172 272 L156 274 L148 210Z" fill="#f4f1e8" stroke="#a9a293" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M158 274 v9 M162 273 v9 M166 273 v9 M170 272 v9" stroke="#a9a293" stroke-width="2" stroke-linecap="round"/>`;
  const crutch = tim ? `
    <path d="M196 212 L206 318" stroke="#5a3412" stroke-width="10" stroke-linecap="round"/>
    <path d="M196 212 L206 318" stroke="#a8692e" stroke-width="5" stroke-linecap="round"/>
    <path d="M184 212 H208" stroke="#5a3412" stroke-width="10" stroke-linecap="round"/>
    <path d="M184 212 H208" stroke="#a8692e" stroke-width="5" stroke-linecap="round"/>` : '';
  const body = `
  <ellipse cx="150" cy="320" rx="58" ry="7" fill="#0004"/>
  <path class="mtail" d="M182 300 C236 310 256 264 232 246 C222 240 212 250 220 258" fill="none" stroke="${line}" stroke-width="9" stroke-linecap="round"/>
  <path class="mtail" d="M182 300 C236 310 256 264 232 246 C222 240 212 250 220 258" fill="none" stroke="#e4a3a8" stroke-width="4" stroke-linecap="round"/>
  <g stroke="${line}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="130" cy="312" rx="18" ry="8" fill="#e8b4b8"/>
    <ellipse cx="170" cy="312" rx="18" ry="8" fill="#e8b4b8"/>
    <path d="M122 190 C108 222 104 276 106 306 L194 306 C196 276 192 222 178 190Z" fill="${coat}"/>
    <path d="M118 262 h16 v16 h-16z" fill="${tim ? '#c99a4a' : '#8a7055'}" stroke-dasharray="3 3" stroke-width="2"/>
    <g fill="#3b2a1e" stroke="none"><circle cx="150" cy="232" r="3"/><circle cx="150" cy="254" r="3"/><circle cx="150" cy="276" r="3"/></g>
    <path d="M124 196 C110 210 104 236 108 256 L124 256 C122 238 126 220 134 208Z" fill="${coat}"/>
    <path d="M176 196 C190 210 196 236 192 256 L176 256 C178 238 174 220 166 208Z" fill="${coat}"/>
    ${crutch}
    <circle cx="116" cy="260" r="9" fill="#e8b4b8"/><circle cx="184" cy="260" r="9" fill="#e8b4b8"/>
    <circle cx="110" cy="114" r="28" fill="#a08672"/><circle cx="190" cy="114" r="28" fill="#a08672"/>
    <circle cx="110" cy="114" r="17" fill="#e8b4b8" stroke="none"/><circle cx="190" cy="114" r="17" fill="#e8b4b8" stroke="none"/>
    <path d="M150 104 C118 104 106 128 108 150 C110 172 128 190 150 192 C172 190 190 172 192 150 C194 128 182 104 150 104Z" fill="#a08672"/>
    ${extras}
  </g>
  <ellipse cx="150" cy="172" rx="20" ry="14" fill="#d9c6b4"/>
  <circle cx="150" cy="163" r="6" fill="#e07a8a" stroke="${line}" stroke-width="2"/>
  <path d="M150 169 v6 M142 177 Q150 183 158 177" stroke="${line}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M136 168 L104 162 M136 173 L106 180 M164 168 L196 162 M164 173 L194 180" stroke="${line}" stroke-width="1.5" fill="none"/>
  <circle cx="133" cy="147" r="${tim ? 8.5 : 7}" fill="#1b120d"/><circle cx="135.5" cy="144" r="${tim ? 3 : 2.5}" fill="#fff"/>
  <circle cx="167" cy="147" r="${tim ? 8.5 : 7}" fill="#1b120d"/><circle cx="169.5" cy="144" r="${tim ? 3 : 2.5}" fill="#fff"/>
  ${scarf}`;
  // Tiny Tim is the same mouse, shrunk towards his feet
  return `<svg class="mouse" viewBox="70 70 200 260" role="img" aria-label="${tim ? 'Tiny Tim, a little mouse with a crutch' : 'Bob Cratchit, a mouse in a long white scarf'}">
  ${tim ? `<g transform="translate(150 320) scale(.74) translate(-150 -320)">${body}</g>` : body}
</svg>`;
}

/**
 * The Ghost of Christmas Yet to Come: a tall hooded robe. The clues
 * (a pale beak in the hood, a golden paw and tail) hint at who is inside.
 */
export function yetToCome() {
  return `<svg class="yet" viewBox="10 -20 270 360" role="img" aria-label="The Ghost of Christmas Yet to Come, a tall figure in a dark hooded robe">
  <ellipse cx="150" cy="330" rx="96" ry="8" fill="#0005"/>
  <path class="tail clue" d="M216 316 C240 318 258 300 254 284 C248 296 236 302 222 300Z" fill="#e3a54a" stroke="#8a5520" stroke-width="3" stroke-linejoin="round"/>
  <g stroke="#57527a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M98 128 C76 200 62 270 56 324 L80 314 L98 328 L118 314 L138 330 L160 314 L182 330 L204 314 L224 328 L246 316 C240 270 226 200 202 128Z" fill="#1d1c28"/>
    <path d="M122 170 L106 308 M150 162 V316 M178 170 L194 308" stroke="#36344c" fill="none"/>
    <path d="M112 158 C84 172 58 190 42 196 L48 218 C72 214 98 202 124 190Z" fill="#1d1c28"/>
    <path d="M150 -14 C126 2 82 36 80 100 C82 124 90 140 100 150 L200 150 C210 140 218 124 220 100 C218 50 190 18 150 -14Z" fill="#1d1c28"/>
    <path d="M150 30 C120 32 108 66 112 104 C115 128 130 140 150 140 C170 140 185 128 188 104 C192 66 180 30 150 30Z" fill="#050508" stroke="#36344c"/>
  </g>
  <ellipse class="clue" cx="36" cy="208" rx="14" ry="11" fill="#f4c56a" stroke="#8a5520" stroke-width="3"/>
  <path class="clue" d="M29 214v6M37 215v6" stroke="#8a5520" stroke-width="2.5" stroke-linecap="round"/>
  <!-- a glint of eye and a pale beak in the dark of the hood -->
  <circle class="glint" cx="152" cy="84" r="3" fill="#fff" opacity=".85"/>
  <path class="clue" d="M164 92 C178 92 182 110 172 122 C172 114 168 108 160 108 C164 104 165 98 164 92Z" fill="#eadcc2" opacity=".6"/>
</svg>`;
}
