// Wrapping paper patterns and paper pieces, drawn in code.

export const CELL = 28; // drawing units per square

const PAPERS = [
  ['stripe', '#d8353f', '<path d="M-4 10L10 -4M-4 20L20 -4M0 28L28 0M10 32L32 10M20 32L32 20" stroke="#fff" stroke-width="4" opacity=".85"/>'],
  ['dots', '#2f8f4e', '<circle cx="7" cy="7" r="3.2" fill="#ffe9a8"/><circle cx="21" cy="21" r="3.2" fill="#ffe9a8"/>'],
  ['stars', '#2c4f9e', '<path d="M14 5l2.4 5 5.4.6-4 3.7 1.1 5.4L14 17.1 9.1 19.7l1.1-5.4-4-3.7 5.4-.6z" fill="#ffd447"/>'],
  ['plaid', '#a8262f', '<rect x="0" y="9" width="28" height="7" fill="#000" opacity=".28"/><rect x="9" y="0" width="7" height="28" fill="#000" opacity=".28"/><rect x="0" y="12" width="28" height="2" fill="#ffe9a8" opacity=".8"/><rect x="12" y="0" width="2" height="28" fill="#ffe9a8" opacity=".8"/>'],
  ['holly', '#f4eddc', '<circle cx="14" cy="14" r="3.4" fill="#d8353f"/><path d="M7 20q4-8 7-1M21 20q-4-8-7-1" fill="#2f8f4e" stroke="#2f8f4e" stroke-width="3" stroke-linecap="round"/>'],
  ['candy', '#f4eddc', '<path d="M-4 10L10 -4M-4 20L20 -4M0 28L28 0M10 32L32 10M20 32L32 20" stroke="#2f8f4e" stroke-width="5"/>'],
  ['snow', '#5aa0d8', '<circle cx="7" cy="8" r="3" fill="#fff"/><circle cx="21" cy="14" r="2.2" fill="#fff"/><circle cx="11" cy="23" r="2.6" fill="#fff"/>'],
];
export const PATTERNS = PAPERS.map((p) => p[0]);

export const defs = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  PAPERS.map(([k, bg, draw]) =>
    `<pattern id="p-${k}" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="${bg}"/>${draw}</pattern>`).join('') +
  '</defs></svg>';

// a paper piece: squares with no gaps between them and an outline round the edge
export function pieceSvg(cells, pat) {
  const has = (x, y) => cells.some((c) => c[0] === x && c[1] === y);
  const w = Math.max(...cells.map((c) => c[0])) + 1;
  const h = Math.max(...cells.map((c) => c[1])) + 1;
  const C = CELL;
  const squares = cells.map(([x, y]) =>
    `<rect x="${x * C}" y="${y * C}" width="${C + 0.5}" height="${C + 0.5}" fill="url(#p-${pat})"/>`).join('');
  const edge = cells.flatMap(([x, y]) => {
    const X = x * C, Y = y * C, out = [];
    if (!has(x, y - 1)) out.push(`M${X} ${Y}h${C}`);
    if (!has(x, y + 1)) out.push(`M${X} ${Y + C}h${C}`);
    if (!has(x - 1, y)) out.push(`M${X} ${Y}v${C}`);
    if (!has(x + 1, y)) out.push(`M${X + C} ${Y}v${C}`);
    return out;
  }).join('');
  return `<svg viewBox="0 0 ${w * C} ${h * C}" preserveAspectRatio="none">${squares}` +
    `<path d="${edge}" stroke="#000a" stroke-width="3" stroke-linecap="square" fill="none"/></svg>`;
}

// ribbon and bow over a board of bw x bh pixels with squares of `cell` pixels
export function ribbon(bw, bh, cell) {
  const s = cell / CELL;
  return `<svg width="${bw}" height="${bh}" viewBox="0 0 ${bw} ${bh}" style="overflow:visible">
    <rect x="${bw / 2 - 6 * s}" y="${-10}" width="${12 * s}" height="${bh + 20}" fill="#ffd447cc" stroke="#b8860b" stroke-width="2"/>
    <rect x="${-10}" y="${bh / 2 - 6 * s}" width="${bw + 20}" height="${12 * s}" fill="#ffd447cc" stroke="#b8860b" stroke-width="2"/>
    <g transform="translate(${bw / 2} ${bh / 2}) scale(${0.7 * s})">
      <path d="M0 0C-22-34-52-30-46-8-42 8-14 6 0 0Z" fill="#ffd447" stroke="#b8860b" stroke-width="3"/>
      <path d="M0 0C22-34 52-30 46-8 42 8 14 6 0 0Z" fill="#ffd447" stroke="#b8860b" stroke-width="3"/>
      <circle r="9" fill="#e8b92b" stroke="#b8860b" stroke-width="3"/></g></svg>`;
}
