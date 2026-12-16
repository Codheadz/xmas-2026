// The treat ladder: two of a kind bake into the next one up.
// Each treat is drawn in a 100×100 box and sits on its tile's coloured plate.
const O = 'stroke-linejoin="round" stroke-linecap="round"';

export const TREATS = [
  null, // tier 0 is an empty spot on the tray
  {
    name: 'Sugar Star', bg: '#fdf3d6', ink: '#8a6400',
    svg: `<path d="M50 20 L58 40 L79 41 L63 55 L68 76 L50 64 L32 76 L37 55 L21 41 L42 40Z" fill="#ffd447" stroke="#b07a00" stroke-width="4" ${O}/>
      <path d="M44 40 L49 30" stroke="#fff8" stroke-width="4" ${O}/>
      <g fill="#fff"><circle cx="76" cy="24" r="3"/><circle cx="24" cy="74" r="2.5"/></g>`,
  },
  {
    name: 'Candy Cane', bg: '#ffe6ea', ink: '#9b1626',
    svg: `<g fill="none" ${O}>
      <path d="M58 84 V36 A13 13 0 0 0 32 36 V42" stroke="#7d101b" stroke-width="17"/>
      <path d="M58 84 V36 A13 13 0 0 0 32 36 V42" stroke="#fff" stroke-width="11"/>
      <path d="M58 84 V36 A13 13 0 0 0 32 36 V42" stroke="#d92838" stroke-width="11" stroke-linecap="butt" stroke-dasharray="6 7"/>
      <path d="M53 78 V40" stroke="#fff9" stroke-width="2.5"/></g>`,
  },
  {
    name: 'Peppermint', bg: '#e3f3ff', ink: '#1d5a8c',
    svg: `<g ${O}>
      <path d="M26 50 L8 37 L11 50 L8 63Z M74 50 L92 37 L89 50 L92 63Z" fill="#cfe9ff" stroke="#7aa6c9" stroke-width="3"/>
      <circle cx="50" cy="50" r="26" fill="#fff" stroke="#9b1626" stroke-width="4"/>
      <circle cx="50" cy="50" r="12" fill="none" stroke="#e02a3a" stroke-width="22" stroke-dasharray="9.42 9.42" transform="rotate(10 50 50)"/>
      <circle cx="50" cy="50" r="4" fill="#fff"/>
      <path d="M36 36 Q42 31 49 30" fill="none" stroke="#fff" stroke-width="3.5"/></g>`,
  },
  {
    name: 'Mince Pie', bg: '#fbe8cf', ink: '#7a4a12',
    svg: `<g stroke="#7a4a12" stroke-width="3.5" ${O}>
      <path d="M18 54 L26 78 L74 78 L82 54Z" fill="#d9953a"/>
      <path d="M30 60v14M42 61v15M54 61v15M66 60v14" fill="none" stroke="#b5741f" stroke-width="3"/>
      <ellipse cx="50" cy="54" rx="33" ry="13" fill="#f0c070"/>
      <ellipse cx="50" cy="54" rx="33" ry="13" fill="none" stroke="#e0a858" stroke-width="5" stroke-dasharray="2 6"/>
      <path d="M50 40 L54 48 L63 49 L56 55 L58 64 L50 59 L42 64 L44 55 L37 49 L46 48Z" fill="#f7d38a" stroke-width="3"/></g>
      <g fill="#fff"><circle cx="34" cy="50" r="1.8"/><circle cx="66" cy="52" r="1.8"/><circle cx="58" cy="44" r="1.5"/><circle cx="40" cy="58" r="1.5"/></g>`,
  },
  {
    name: 'Gingerbread Man', bg: '#f6dfc4', ink: '#6b3d1a',
    svg: `<g stroke="#6b3d1a" stroke-width="3.5" fill="#c47a3a" ${O}>
      <path d="M42 38 L28 45 Q18 50 23 57 Q27 61 37 55 L37 62 L29 78 Q26 86 34 87 Q40 87 43 80 L50 69 L57 80 Q60 87 66 87 Q74 86 71 78 L63 62 L63 55 Q73 61 77 57 Q82 50 72 45 L58 38Z"/>
      <circle cx="50" cy="27" r="14"/></g>
      <g fill="none" stroke="#fff" stroke-width="2.5" ${O}>
      <path d="M26 50 q3 3 0 6M74 50 q-3 3 0 6M31 79 q4 3 9 1M60 80 q5 2 9 -1"/>
      <path d="M43 31 Q50 37 57 31"/></g>
      <g fill="#2d1c16"><circle cx="45" cy="24" r="2.6"/><circle cx="55" cy="24" r="2.6"/></g>
      <g fill="#d92838" stroke="#7d101b" stroke-width="1.5"><circle cx="50" cy="48" r="3.2"/><circle cx="50" cy="58" r="3.2"/></g>`,
  },
  {
    name: 'Tree Cookie', bg: '#dcf2d4', ink: '#226b2c',
    svg: `<defs><path id="tc" d="M50 16 L66 40 L59 40 L74 62 L26 62 L41 40 L34 40Z"/></defs>
      <rect x="44" y="60" width="12" height="18" rx="3" fill="#c47a3a" stroke="#6b3d1a" stroke-width="3.5"/>
      <use href="#tc" fill="none" stroke="#6b3d1a" stroke-width="14" ${O}/>
      <use href="#tc" fill="none" stroke="#e8b26a" stroke-width="8" ${O}/>
      <use href="#tc" fill="#3fa046" stroke="#2c7a32" stroke-width="1.5" ${O}/>
      <path d="M42 34 Q52 38 58 33M36 48 Q50 54 64 47" fill="none" stroke="#fff" stroke-width="2.5" ${O}/>
      <g stroke="#0004" stroke-width="1"><circle cx="44" cy="42" r="3" fill="#ffd447"/><circle cx="58" cy="54" r="3" fill="#d92838"/><circle cx="40" cy="56" r="3" fill="#3b8fd9"/><circle cx="54" cy="27" r="2.6" fill="#d92838"/></g>
      <path d="M50 8 L52.5 13.5 L58 14 L54 18 L55 23.5 L50 20.5 L45 23.5 L46 18 L42 14 L47.5 13.5Z" fill="#ffd447" stroke="#b07a00" stroke-width="2" ${O}/>`,
  },
  {
    name: 'Cupcake', bg: '#ffe0ee', ink: '#9c2a62',
    svg: `<g stroke="#7d101b" stroke-width="3.5" ${O}>
      <path d="M26 54 L33 86 L67 86 L74 54Z" fill="#d92838"/>
      <path d="M38 56 L41 86M50 56 V86M62 56 L59 86" fill="none" stroke="#fff" stroke-width="4"/></g>
      <g stroke="#c9a7b9" stroke-width="3" fill="#fff" ${O}>
      <path d="M22 56 Q18 44 32 42 Q32 30 46 32 Q50 20 62 28 Q76 28 72 42 Q84 46 78 56Z"/>
      <path d="M34 44 Q44 48 54 42M58 36 Q64 40 66 46" fill="none" stroke-width="2.5"/></g>
      <path d="M50 21 Q54 12 62 10" fill="none" stroke="#3f7a2a" stroke-width="3" ${O}/>
      <circle cx="49" cy="24" r="8" fill="#e0202f" stroke="#7d101b" stroke-width="3"/>
      <circle cx="46" cy="21" r="2.2" fill="#fff9"/>
      <g stroke-width="3.5" ${O}><path d="M30 50l4 -2" stroke="#3b8fd9"/><path d="M44 52l4 1" stroke="#ffb400"/><path d="M60 50l3 -3" stroke="#3fa046"/><path d="M68 52l4 1" stroke="#d92838"/><path d="M40 38l3 -3" stroke="#3fa046"/><path d="M62 39l4 2" stroke="#3b8fd9"/></g>`,
  },
  {
    name: 'Yule Log', bg: '#ecdcc8', ink: '#5a3418',
    svg: `<g stroke="#3e2210" stroke-width="3.5" ${O}>
      <path d="M22 40 H74 A12 18 0 0 1 74 76 H22Z" fill="#7a4520"/>
      <path d="M32 48 q10 4 20 0 q8 -3 16 1M30 60 q12 5 26 0M28 70 q14 3 30 -1" fill="none" stroke="#4e2a12" stroke-width="3"/>
      <ellipse cx="22" cy="58" rx="12" ry="18" fill="#a5672f"/>
      <path d="M22 58 m-1 0 a3 4 0 1 1 4 3 a6 8 0 1 1 -9 -7 a9 12 0 1 1 14 11" fill="none" stroke="#f3e2c6" stroke-width="3"/>
      <path d="M40 40 Q52 34 64 40 Q60 46 56 42 Q52 47 46 42 Q43 46 40 40Z" fill="#fff" stroke="#c5cfe0" stroke-width="2"/>
      <path d="M58 30 Q66 20 76 26 Q70 28 72 32 Q66 30 64 36 Q62 31 58 30Z" fill="#2f8a3a" stroke="#1b5222" stroke-width="2.5"/>
      <path d="M58 30 Q50 18 40 24 Q46 26 44 30 Q50 28 52 34 Q55 29 58 30Z" fill="#3fa046" stroke="#1b5222" stroke-width="2.5"/></g>
      <g fill="#d92838" stroke="#7d101b" stroke-width="1.5"><circle cx="56" cy="34" r="3.6"/><circle cx="62" cy="36" r="3.6"/><circle cx="58" cy="39" r="3.6"/></g>
      <g fill="#fff"><circle cx="34" cy="44" r="1.6"/><circle cx="70" cy="52" r="1.6"/><circle cx="48" cy="66" r="1.6"/></g>`,
  },
  {
    name: 'Christmas Pudding', bg: '#f6d7c8', ink: '#6a2412',
    svg: `<ellipse cx="50" cy="82" rx="34" ry="6" fill="#d9dce8" stroke="#8a90a8" stroke-width="3"/>
      <g stroke="#2f160b" stroke-width="3.5" ${O}>
      <path d="M18 76 Q14 34 50 32 Q86 34 82 76Z" fill="#6a3416"/>
      <path d="M22 50 Q30 38 50 37 Q70 38 78 50 Q76 58 72 54 Q70 62 64 56 Q60 64 54 56 Q48 64 44 56 Q38 62 34 55 Q28 60 26 54 Q22 58 22 50Z" fill="#fffbe8" stroke="#c9bf9a" stroke-width="2.5"/>
      <path d="M50 36 Q60 22 72 28 Q66 30 68 35 Q60 33 58 40 Q55 35 50 36Z" fill="#2f8a3a" stroke="#1b5222" stroke-width="2.5"/>
      <path d="M50 36 Q40 22 28 28 Q34 30 32 35 Q40 33 42 40 Q45 35 50 36Z" fill="#3fa046" stroke="#1b5222" stroke-width="2.5"/></g>
      <g fill="#2a1208"><circle cx="34" cy="66" r="2.2"/><circle cx="48" cy="70" r="2.2"/><circle cx="64" cy="66" r="2.2"/><circle cx="56" cy="74" r="2"/><circle cx="40" cy="74" r="2"/><circle cx="72" cy="72" r="2"/></g>
      <g fill="#d92838" stroke="#7d101b" stroke-width="1.5"><circle cx="47" cy="33" r="3.8"/><circle cx="54" cy="33" r="3.8"/><circle cx="50.5" cy="28" r="3.8"/></g>`,
  },
  {
    name: 'Gingerbread House', bg: '#e2ecff', ink: '#2c3f7a',
    svg: `<g stroke="#5a2c12" stroke-width="3.5" ${O}>
      <rect x="24" y="48" width="52" height="38" fill="#c47a3a"/>
      <path d="M14 52 L50 20 L86 52Z" fill="#a8602a"/>
      <path d="M14 52 L50 20 L86 52 L80 54 Q76 60 72 54 Q68 60 64 54 L50 42 L36 54 Q32 60 28 54 Q24 60 20 54Z" fill="#fff" stroke="#c5cfe0" stroke-width="2.5"/>
      <path d="M43 86 V68 A7 7 0 0 1 57 68 V86Z" fill="#d92838" stroke="#7d101b"/>
      <rect x="29" y="58" width="10" height="10" fill="#ffe27a" stroke="#5a2c12" stroke-width="3"/>
      <rect x="61" y="58" width="10" height="10" fill="#ffe27a" stroke="#5a2c12" stroke-width="3"/>
      <rect x="66" y="22" width="9" height="16" fill="#8a4a20"/></g>
      <path d="M29 63h10M34 58v10M61 63h10M66 58v10" stroke="#5a2c12" stroke-width="2"/>
      <path d="M24 86 q4 -4 8 0 q4 -4 8 0M60 86 q4 -4 8 0 q4 -4 8 0" fill="none" stroke="#fff" stroke-width="2.5" ${O}/>
      <g stroke="#0003" stroke-width="1"><circle cx="40" cy="40" r="3" fill="#3fa046"/><circle cx="50" cy="32" r="3" fill="#ffd447"/><circle cx="60" cy="40" r="3" fill="#d92838"/><circle cx="54.5" cy="77" r="1.6" fill="#ffd447"/></g>
      <g fill="#fffc"><circle cx="72" cy="16" r="3"/><circle cx="78" cy="10" r="2.2"/></g>`,
  },
  {
    name: 'Grand Christmas Cake', bg: '#fff1a8', ink: '#7a5a00',
    svg: `<ellipse cx="50" cy="88" rx="40" ry="5" fill="#d9dce8" stroke="#8a90a8" stroke-width="3"/>
      <g stroke="#9aa3bf" stroke-width="3" fill="#fff" ${O}>
      <rect x="14" y="64" width="72" height="22" rx="4"/>
      <rect x="24" y="44" width="52" height="21" rx="4"/>
      <rect x="34" y="26" width="32" height="19" rx="4"/></g>
      <g fill="#d92838"><rect x="14" y="74" width="72" height="5"/><rect x="24" y="54" width="52" height="4.5"/><rect x="34" y="35" width="32" height="4"/></g>
      <g fill="none" stroke="#c5cfe0" stroke-width="2.5" ${O}><path d="M16 66 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0"/><path d="M26 46 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0"/></g>
      <g stroke="#1b5222" stroke-width="2" fill="#3fa046" ${O}><path d="M44 80 q-8 -6 -14 0 q6 4 14 0Z"/><path d="M56 80 q8 -6 14 0 q-6 4 -14 0Z"/></g>
      <g fill="#ffd447" stroke="#b07a00" stroke-width="1.5"><circle cx="50" cy="80" r="3.5"/></g>
      <path d="M50 4 L54 13 L64 14 L57 20 L59 30 L50 25 L41 30 L43 20 L36 14 L46 13Z" fill="#ffd447" stroke="#b07a00" stroke-width="3" ${O}/>
      <g fill="#fff"><circle cx="20" cy="22" r="2.5"/><circle cx="82" cy="30" r="3"/><circle cx="76" cy="12" r="2"/></g>`,
  },
];

export const TOP = TREATS.length - 1;

export const treatSvg = (tier) =>
  `<svg viewBox="0 0 100 100" aria-hidden="true">${TREATS[tier].svg}</svg>`;
