// Mascot artwork, reused from day 2 (corrected tongue), with costume options
// for the Christmas Carol ghosts.

export function retriever({ present = false } = {}) {
  const cape = present ? `
    <!-- Ghost of Christmas Present: green mantle trimmed with white fur -->
    <path d="M106 150 C76 182 62 240 64 272 L100 272 C96 240 102 200 122 170Z" fill="#2e7d3a" stroke="#174a20"/>
    <path d="M194 150 C224 182 238 240 236 272 L200 272 C204 240 198 200 178 170Z" fill="#2e7d3a" stroke="#174a20"/>
    <path d="M120 172 C104 200 98 240 100 272M180 172 C196 200 202 240 200 272" fill="none" stroke="#fff" stroke-width="9"/>
    <path d="M100 158 Q150 200 200 158 L196 180 Q150 216 104 180Z" fill="#fff" stroke="#c5cfe0"/>` : `
    <path d="M104 160 Q150 196 196 160 L192 175 Q150 208 108 175Z" fill="#c8202f"/>
    <circle cx="150" cy="196" r="10" fill="#ffd447"/>
    <path d="M144 198h12" fill="none"/>`;
  const wreath = present ? `
  <!-- holly crown with icicles -->
  <g class="crown">
    <path d="M118 60 l4 13 l4 -13ZM138 63 l4 16 l4 -16ZM158 63 l4 16 l4 -16ZM178 60 l4 13 l4 -13Z" fill="#e8f6ff" stroke="#9cc3de" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="150" cy="52" rx="44" ry="11" fill="none" stroke="#1f6b2c" stroke-width="9"/>
    <g fill="#2f8f3c" stroke="#174a20" stroke-width="2">
      <path d="M106 52 q8 -12 18 -6 q-8 10 -18 6Z"/><path d="M128 42 q10 -8 18 0 q-10 8 -18 0Z"/>
      <path d="M154 42 q10 -8 18 0 q-10 8 -18 0Z"/><path d="M176 46 q10 -6 18 6 q-10 4 -18 -6Z"/>
      <path d="M116 60 q10 -4 16 4 q-10 6 -16 -4Z"/><path d="M168 64 q6 -8 16 -4 q-6 10 -16 4Z"/>
    </g>
    <g fill="#d61f2c" stroke="#7d101b" stroke-width="1.5"><circle cx="126" cy="49" r="4"/><circle cx="150" cy="41" r="4"/><circle cx="156" cy="47" r="3.5"/><circle cx="182" cy="54" r="4"/><circle cx="140" cy="63" r="3.5"/></g>
  </g>` : '';
  const aura = present ? `
  <defs><radialGradient id="presentAura"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".8"/><stop offset=".6" stop-color="#ffcf5a" stop-opacity=".25"/><stop offset="1" stop-color="#ffcf5a" stop-opacity="0"/></radialGradient></defs>
  <circle class="aura" cx="150" cy="150" r="150" fill="url(#presentAura)"/>` : '';
  return `<svg viewBox="${present ? '20 0 260 295' : '45 30 250 262'}" role="img" aria-label="${present ? 'Ghost of Christmas Present (the golden retriever)' : 'Golden retriever'}">
  <defs>
    <radialGradient id="fur" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#f4c56a"/><stop offset="1" stop-color="#d9953a"/></radialGradient>
  </defs>
  ${aura}
  <ellipse cx="150" cy="278" rx="100" ry="10" fill="#0004"/>
  <g stroke="#8a5520" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path class="tail" d="M205 245 C250 250 285 215 270 170 C267 188 258 190 262 178 C246 196 248 208 236 205 C238 218 222 222 205 222Z" fill="#e3a54a"/>
    <ellipse cx="97" cy="238" rx="37" ry="35" fill="#d9953a"/>
    <ellipse cx="203" cy="238" rx="37" ry="35" fill="#d9953a"/>
    <path d="M110 150 C80 185 82 245 100 268 L200 268 C218 245 220 185 190 150Z" fill="url(#fur)"/>
    <path d="M118 170 Q150 190 182 170 Q184 195 172 200 L178 212 L164 212 L162 228 L150 216 L138 228 L136 212 L122 212 L128 200 Q116 195 118 170Z" fill="#fbe0a6" stroke="none"/>
    <path d="M118 212 L116 264 M147 225 L147 264 M153 225 L153 264 M182 212 L184 264" fill="none"/>
    <ellipse cx="128" cy="267" rx="23" ry="12" fill="#f4c56a"/>
    <ellipse cx="172" cy="267" rx="23" ry="12" fill="#f4c56a"/>
    <path d="M121 269v7M133 269v7M167 269v7M179 269v7" fill="none"/>
    ${cape}
    <path d="M150 42 C99 42 87 82 90 116 C92 152 117 178 150 178 C183 178 208 152 210 116 C213 82 201 42 150 42Z" fill="url(#fur)"/>
    <path class="ear-l" d="M108 62 C74 62 58 105 62 142 C64 164 85 165 94 148 C104 128 101 100 120 74Z" fill="#c97f2c"/>
    <path class="ear-r" d="M192 62 C226 62 242 105 238 142 C236 164 215 165 206 148 C196 128 199 100 180 74Z" fill="#c97f2c"/>
  </g>
  <ellipse cx="150" cy="136" rx="39" ry="28" fill="#fbe0a6"/>
  <path d="M125 151 Q150 172 175 151 Q163 160 150 148 Q137 160 125 151Z" fill="#5a2c20"/>
  <g class="tongue">
    <path d="M137 156 C137 170 137 183 150 183 C163 183 163 170 163 156 Q150 150 137 156Z" fill="#f27d8b" stroke="#a83e52" stroke-width="3" stroke-linejoin="round"/>
    <path d="M150 158v15" fill="none" stroke="#c9566a" stroke-width="2.5" stroke-linecap="round"/>
  </g>
  <path d="M132 114 Q150 106 168 114 Q168 128 150 134 Q132 128 132 114Z" fill="#2d1c16"/>
  <ellipse cx="143" cy="115" rx="6" ry="3" fill="#fff7"/>
  <path d="M150 133v15M123 150 Q137 163 150 148 Q163 163 177 150" fill="none" stroke="#6b3d1a" stroke-width="3" stroke-linecap="round"/>
  <g fill="#2d1c16"><ellipse cx="122" cy="100" rx="9" ry="11"/><ellipse cx="178" cy="100" rx="9" ry="11"/></g>
  <g fill="#fff"><circle cx="125" cy="96" r="3.5"/><circle cx="181" cy="96" r="3.5"/></g>
  <path d="M111 83 Q121 75 132 81M168 81 Q179 75 189 83" fill="none" stroke="#a8661f" stroke-width="3.5" stroke-linecap="round"/>
  ${wreath}
</svg>`;
}

export function conure({ past = false } = {}) {
  const hat = past ? '' : `
    <path d="M170 65 C170 28 196 14 214 22 C190 14 148 20 132 66 C148 40 158 48 170 65Z" fill="#c8202f" stroke="#7d101b"/>
    <path d="M170 66 C172 30 214 16 230 62Z" fill="#d92838" stroke="#7d101b"/>
    <path d="M166 62 Q198 40 236 59 Q244 70 233 74 Q200 57 170 76 Q158 74 166 62Z" fill="#fff" stroke="#c5cfe0"/>
    <circle cx="132" cy="68" r="13" fill="#fff" stroke="#c5cfe0"/>`;
  const glow = past ? `
  <defs>
    <radialGradient id="pastAura"><stop offset="0" stop-color="#fffbe0" stop-opacity=".9"/><stop offset=".55" stop-color="#fff3a8" stop-opacity=".35"/><stop offset="1" stop-color="#fff3a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="pastJet" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff6b0"/><stop offset="1" stop-color="#ffd84a" stop-opacity=".2"/></linearGradient>
  </defs>
  <circle class="aura" cx="160" cy="130" r="150" fill="url(#pastAura)"/>` : '';
  // Ghost of Christmas Past: a jet of light from the crown and a sprig of holly
  const jet = past ? `<path class="light-jet" d="M200 -28 C186 10 180 36 200 58 C220 36 214 10 200 -28Z" fill="url(#pastJet)" stroke="none"/>` : '';
  const holly = past ? `
    <g stroke="#174a20" stroke-width="2">
      <path d="M176 62 q-8 -14 4 -24 q6 14 -4 24Z" fill="#2f8f3c"/><path d="M178 64 q8 -14 24 -10 q-8 14 -24 10Z" fill="#2f8f3c"/>
      <circle cx="175" cy="66" r="4.5" fill="#d61f2c" stroke="#7d101b"/><circle cx="183" cy="68" r="4.5" fill="#d61f2c" stroke="#7d101b"/>
    </g>` : '';
  return `<svg viewBox="${past ? '10 -40 285 305' : '20 10 265 255'}" role="img" aria-label="${past ? 'Ghost of Christmas Past (the Hoffmann’s conure)' : 'Hoffmann’s conure in a Santa hat'}">
  ${glow}
  <g class="bird" stroke="#1f4a25" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M110 180 L28 248 L52 246 L46 262 L72 245 L80 255 L140 200Z" fill="#8e2f34" stroke="#511a1d"/>
    <path d="M118 188 L52 246M126 195 L72 245" fill="none" stroke="#b9525a"/>
    <path d="M205 92 C245 120 238 185 195 210 C160 231 112 218 100 188 C112 160 135 138 160 120Z" fill="#4caf3f"/>
    <path d="M206 140 C232 150 224 188 198 204 C181 213 166 210 158 204 C186 192 198 168 206 140Z" fill="#7cc84a" stroke="none"/>
    <path d="M160 216v14l-8 7M160 230l9 7M185 211v14l-8 7M185 225l9 7" fill="none" stroke="#5c5560" stroke-width="5"/>
    ${jet}
    <circle cx="202" cy="100" r="47" fill="#5cc24a"/>
    <path d="M158 84 C164 48 232 40 246 84 C225 70 190 70 158 84Z" fill="#456b34" stroke="none"/>
    <path d="M168 106 C174 91 198 94 203 107 C202 123 180 129 170 119Z" fill="#d9482b" stroke="none"/>
    <path d="M176 109l9 2M181 118l9 -1M189 103l7 4" fill="none" stroke="#f08a3c" stroke-width="2.5"/>
    <circle cx="219" cy="95" r="14" fill="#fff" stroke="#c9c9c9" stroke-width="2"/>
    <circle cx="221" cy="95" r="8.5" fill="#1b120d" stroke="none"/>
    <circle cx="224" cy="92" r="3" fill="#fff" stroke="none"/>
    <path d="M241 98 C266 94 277 118 258 140 C259 128 251 122 240 123 C246 115 246 106 241 98Z" fill="#eadcc2" stroke="#7a6650"/>
    <path d="M240 123 C251 122 257 129 253 135 C245 139 238 133 240 123Z" fill="#cfbd9e" stroke="#7a6650"/>
    <path d="M243 102 q16 3 18 17" fill="none" stroke="#fff8ea"/>
    ${hat}${holly}
    <g class="wing">
      <path d="M180 142 C150 112 90 108 42 130 C58 136 56 144 50 150 C68 150 70 158 64 166 C84 163 88 170 86 178 C122 190 166 176 180 142Z" fill="#2f7fc4" stroke="#17456f"/>
      <path d="M180 142 C153 114 105 112 68 130 C80 137 77 143 72 149 C87 149 89 156 85 163 C101 161 105 167 103 173 C137 183 169 170 180 142Z" fill="#ffd91f" stroke="#a87f00"/>
      <path d="M180 142 C163 120 132 117 110 128 C119 133 118 138 114 142 C126 142 128 147 126 152 C145 161 170 160 180 142Z" fill="#3f9c36"/>
      <path d="M92 142l22 6M104 156l24 4M127 137q15 9 31 4" fill="none" stroke-width="2.5"/>
    </g>
  </g>
</svg>`;
}
