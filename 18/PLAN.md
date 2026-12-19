# Day 18 plan: Toy Factory Dash (3D, three.js)

Agreed with Jon on 17 December 2026. Jon asked for a Frogger / Crossy Road
style lane-crossing game set in a toy factory. Build it as **our own design**:
use the usual outlined toon shapes from `src/mascots3d.js`. Avoid Crossy Road's
blocky voxel look, its names, characters and art.

Defaults (Jon didn't pick, these were my recommendations; mention them when
showing the preview so he can change them):
- **Endless** (score = rows hopped, best kept), not levels.
- **Remi hops**, Gus flies ahead and calls warnings.

## Folder state

- `18/` is a fresh copy of `starter.zip`, still unbound (no `projectId`).
- `three` is installed; `src/mascots3d.js` (Remi = `createDog`, Gus =
  `createConure`) is copied in. Remi and Gus are their names.
- `dev/shot.mjs` (one screenshot, port 9333) and `dev/film.mjs` (a frame
  every N ms, port 9334) are copied from day 17. Use 390×780 for phones.
- `src/main.js`, `src/styles.css` and `index.html` are still the starter's
  example: replace them.

## Steps

1. **Art preview first** (`preview.html` + `src/preview.js`, OrbitControls,
   like `17/preview.html`): the factory floor and lane types, the toy
   traffic, the elves (new characters), the stamping press, the glitter vat
   with conveyor belts and crates. Screenshot it, show Jon, **wait for
   approval**.
2. Build the game, test with `dev/film.mjs` and a demo/autoplay mode, check
   draw calls (`renderer.info.render.calls`; aim for a few hundred, use
   `InstancedMesh` for repeated things, only big things cast shadows).
3. Add the day 18 row to the root `CLAUDE.md` games table.
4. Ask before deploying; Jon usually wants it deployed and public.

## The game

Remi has slipped into Santa's toy factory on Christmas Eve and hops forward
through lanes of the factory floor, as far as he can. Gus flies ahead.

**Controls:** tap = hop forward; swipe left / right / back = hop that way.
Grid-based hops with a short arc and squash. Camera follows from behind and
above, angled so a tall phone screen shows several lanes ahead.

**Lane types** (mixed more and more as the score rises):
- **Toy traffic:** wind-up cars, clockwork trains on tracks, elves pushing
  trolleys. Hop through the gaps; getting hit costs a heart.
- **Conveyor belts over a glitter vat:** ride moving belts and crates across;
  falling into the glitter costs a heart. Riding off the edge of the screen
  also counts as a fall.
- **Stamping presses:** wrapping machines thump down in a rhythm; time the hop.
- **Paint spray lines:** robot arms sweep across; getting sprayed turns Remi
  pink for a moment and costs a heart.
- **Rest lanes:** safe workbenches and shelves.

**Pick-ups:** bows for points; now and then a golden bell that gives a heart
back.

**Rules:** 3 hearts. Short invulnerability blink after a hit, and Remi is put
back on the nearest safe tile. If Remi stands still too long, the night-shift
floor sweeper (a big roller) moves in from behind and nudges him forward (it
should feel like pressure, not an instant loss). Best score saved in
`localStorage`. Game over card with score, best and Play again.

**Cast:** Remi hops. Gus flies above and squawks "Now!" before trickier
lanes, and cheers milestones (every 25 rows). Elves are new: show them in the
preview first.

**Music:** synthesised "Jolly Old Saint Nicholas" or "Up on the Housetop"
(public domain). Reuse the instrument and song engine in `17/src/audio.js`
(the `SONGS` / `seq` format) and its sound effects (`bark`, `squawk`, `boing`,
`thud`, `jingle`, `collect`, ...). Day 17 used Jingle Bells and Deck the Halls.

## Useful pieces from earlier days

- `17/src/cast3d.js`: `toonTex` for textured toon materials, `STAR`
  geometry, and how new characters with `play`/`set`/`update` were built.
- `17/src/sets.js`: `present()`, `snowfall()`, `RoundedBoxGeometry` use,
  and the `shade()` helper that stops small props casting shadows.
- `07/src/main.js` (Sledge Run): an endless 3D runner with hearts, best
  score and swipe controls, and how scenery was recycled as you moved on.
- `12/src/main.js` (Frozen Pond): grid moves with swipes on a 3D board.
