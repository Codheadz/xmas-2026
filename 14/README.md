# Day 14: Light the Tree

Tap the wires on a Christmas tree to turn them, and join them all up to the
plug in the pot so every fairy light and the star come on.

- 10 trees, from 10 to 62 tiles, made fresh each game (`src/puzzle.js` grows a
  random spanning tree out from the plug; the loose ends are the bulbs).
- Stars per tree for taps against the fewest needed; best total kept.
- The conure's hint tapes the next wrong wire nearest the plug (caps the tree at 2 stars).
- `npm run dev`, then `art-preview.html` for the artwork; `node dev/check.mjs` checks the generator.
