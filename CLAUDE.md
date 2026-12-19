# Christmas 2026: a mini game every day

Shared notes for the daily folders (`01/`, `02/`, ...). Each folder also has
its own Sandbox `CLAUDE.md`.

## The plan

- A new Christmas themed mini game each day of December 2026, starting on the 1st.
- Every game must be mobile friendly.
- Each game can feature a Hoffmann's conure, a golden retriever, or both.
- Each day is a **separate app** with its own folder and link (Jon's choice,
  over one shared advent calendar app).
- Start a new day from a fresh copy of `starter.zip`. Never copy an earlier
  day's folder: its `sandbox.json` is bound to that day's live app.
- Propose an idea first. Show new artwork as a preview for approval before
  building a game around it.

## Style: days 7 to 13 are 3D (three.js)

Jon's choice on 5 December: the next seven days use three.js (installed
from npm and bundled by Vite) instead of the 2D SVG and canvas style.
The mascots need 3D versions, built from simple shapes in code. Show them
as a preview for approval first, then reuse them on each 3D day. Keep scenes
low-poly and limit the pixel ratio so they run smoothly on phones.

- 3D mascots, approved 5 December: `07/src/mascots3d.js` (`createDog`,
  `createConure`, `createSledge`, plus the `maker`/`toon` helpers for outlined
  toon-shaded parts). Copy this file into each new 3D day.
- Spin-around preview with every animation: `07/mascots-preview.html`.
- No Blender: everything is built from simple shapes in code.
- Watch draw calls (`renderer.info.render.calls`). Day 7 started at 765 and
  dropped to about 310 once the scenery trees became an `InstancedMesh`.

Day 14 went back to 2D SVG (Jon's choice on 14 December); day 16 was 3D
again (the mascots stand in the strip below a steep top-down board, leaning
back towards the camera). Day 17 was a 3D story with detailed sets. For new
days, ask Jon which style to use.

Day 17 also added reusable 3D pieces: `17/src/cast3d.js` (weasel burglars,
owl constable, `toonTex` for textured toon materials) and `17/src/sets.js`
(the house with a see-through window and opening door, a furnished living
room with evening/midnight/morning lighting, a van, snowfall).

Day 18 added `18/src/factory.js`: four elf looks (`createElf`, with walk, push,
wave, cheer and sleep), toy traffic, a floor sweeper, and `bakeTree(root)`, which
merges the meshes inside each animation pivot into one mesh per material, so a
character costs a handful of draw calls and still animates. The art preview is
`18/preview.html`.

## Mascots

Approved on 1 December. Reuse them rather than redrawing.

- Names (Jon, 16 December): the dog is **Remi**, the conure is **Gus**.

- Artwork (SVG, drawn in code): `02/src/art.js`. It has the corrected dog
  tongue; `01` still has the old one. The tongue animation's
  `transform-origin` in `02/src/styles.css` goes with it.
- Animation styles: the "mascot animation" section of `01/src/styles.css`.
  `01/src/main.js` shows how they're triggered.
- Preview page with the original animations: `01/art-preview.html`
- The conure is a **Hoffmann's**: broad yellow wing patch, blue flight
  feathers, red ear patch, pale horn-coloured beak, plain green chest.

## Games so far

Check this before proposing a game. Don't repeat a main mechanic, even with a
different theme, unless Jon asks. After building a day's game, add its row,
and fill in the live link once it's deployed.

| Day | Game | Main mechanic | What happens | Live link |
|---|---|---|---|---|
| 1 | Special Delivery | Drag to catch and dodge falling items | The dog catches the conure's drops and dodges coal | https://74041ee4.sandbox.jonhearn.com/ |
| 2 | Snowball Sums | Number target puzzle | Combine numbered snowballs with + −, then × and ÷, to make each house number; the dog delivers the present and the conure gives hints | https://4459ac36.sandbox.jonhearn.com/ |
| 3 | Jingle Bell Echo | Repeat the pattern (sound and colour memory) | The conure plays the opening line of a real carol (Jingle Bells, Silent Night, Deck the Halls) on six bells; the player rings it back as it grows | https://1a5381cb.sandbox.jonhearn.com/ |
| 4 | Wrap It Up | Drag-and-fit shape puzzle | Cover every square of each present with pieces of wrapping paper (tap to turn, drag to place); 8 presents from 3×3 to 5×6; the conure gives hints | https://02a5306d.sandbox.jonhearn.com/ |
| 5 | Christmas Word Search | Drag-to-select word search | Five themed puzzles (Tree, Kitchen, Winter, North Pole, Pets) from 7×7 to 9×10; every puzzle mixes across, down and diagonal words (more diagonals later, backwards from puzzle 4); the conure flashes a hint letter | https://241c05a9.sandbox.jonhearn.com/ |
| 6 | A Christmas Carol | Interactive animated story (one tap, drag or wipe per scene) | Dickens retold in five staves with a cat Scrooge, mouse Cratchits, the conure as Christmas Past and the dog as Christmas Present (both under Yet to Come's hood); synthesised carols and sound effects | https://c6f1dafd.sandbox.jonhearn.com/ |
| 7 | Sledge Run | Swipe-to-steer 3D downhill runner (first three.js day) | The dog sledges down an endless hill, dodging trees, snowmen and rocks, grabbing presents and jumping ramps; the conure flies alongside calling "Go left!" or "Go right!"; 3 hearts, speed builds, best score kept | https://e50aac56.sandbox.jonhearn.com/ |
| 8 | Tree Topper Stack | Timed-tap stacking (3D) | Presents slide across the top of a tower on a snowy stump; tap to drop, overhangs are chopped off, three perfect drops in a row make the present grow again; the conure cheers and puts a star on top at the end while the dog watches; best tower kept | https://77bfbe18.sandbox.jonhearn.com/ |
| 9 | Wreath Flight | Drag-to-fly through hoops (3D, up/down and sideways) | The conure flies over a snowy village at dusk through floating wreaths (a guide ring glows gold when lined up); the middle scores a perfect, a streak builds a ×5 multiplier, stars trail between wreaths, grumpy snow clouds and missed wreaths cost hearts, every 10th wreath is golden and gives a heart back; the dog runs below and barks; "We Wish You a Merry Christmas" waltz | https://6a74bb9f.sandbox.jonhearn.com/ |
| 10 | Advent Pairs | Match the pairs (tap two doors, remember what's behind them) (3D) | An advent calendar on a mantelpiece; the conure flies to each tapped door and pulls it open by the knob; matches stay open, wrong pairs shut; four calendars from 12 to all 24 doors, stars for few tries, a streak bonus, one golden pair, one peek per calendar; the dog woofs by the fire; music-box "O Christmas Tree"; public | https://4e55f4a8.sandbox.jonhearn.com/ |
| 11 | Snowball Toss | Flick-to-throw aiming with arcing physics (3D) | Flick up to throw snowballs across a snowy garden (longer flick = further, tilt = aim, short dotted guide); knock hats off snowmen, hit painted cut-outs (elf, gingerbread, reindeer, penguin) popping up behind snow banks and the present on a toy sledge; streaks up to ×4; the conure hovers by the gold-star target (×3); the dog fetches misses and mustn't be hit; three 40 s rounds, the last one windy; bell "Good King Wenceslas"; public | https://5d43e13f.sandbox.jonhearn.com/ |
| 12 | Frozen Pond | Ice-sliding grid puzzle (swipe; slide until blocked) (3D) | The dog slides across a frozen pond to pick up presents; rocks, snowmen, trees and holes stop it, snow patches stop it on the spot, cracked ice breaks once crossed; 12 ponds (5×6 to 7×10, up to 3 presents) generated and checked by a BFS solver (`12/dev/gen.mjs`, `12/dev/check.mjs`); stars for the fewest moves, undo/restart, the conure's hint arrow (caps at 2 stars); music-box "O Come, All Ye Faithful"; public | https://cfcdc395.sandbox.jonhearn.com/ |
| 13 | Snowman Roll | Steer a growing rolling ball (drag joystick) (3D) | Roll a snowball round a snowy garden; it scoops up the snow it rolls over (leaving a grassy trail) and grows; get the bottom, middle and head each into its size band (size bar, ghost ball at the ring) and roll it into the yellow ring to stack them; hard bumps knock snow off; candy canes and presents stick to the ball for points; three gardens (open lawn with a path, hedges with a narrow gate, village green with a slippery pond and deep drifts) against the clock; the conure drops on the top hat, the dog chases the ball; plucked "Joy to the World"; public | https://e0561f86.sandbox.jonhearn.com/ |
| 14 | Light the Tree | Rotate-the-tiles circuit puzzle (tap to turn; connect everything to the source) (back to 2D SVG) | Tap wire tiles on a tiered Christmas tree to turn them and join every tile to the plug in the pot; loose ends are fairy bulbs that light up (rising chime) and the star tops it; 10 trees (10 to 62 tiles) generated fresh each game as a random spanning tree (`14/dev/check.mjs`); a few taped tiles start right; stars for taps against par; the conure's hint tapes the next wrong wire nearest the plug (caps at 2 stars); the dog and conure cheer; lighting every bulb wins even with a spare wire left over; progress saved so a reload carries on; "Ding Dong Merrily" bells; public | https://cb4ad0ec.sandbox.jonhearn.com/ |
| 15 | Cookie Merge | Swipe-to-merge sliding tiles (2048-style) (2D SVG) | Swipe a 4×4 baking tray; two matching treats bake into the next of 11 (Sugar Star, Candy Cane, Peppermint, Mince Pie, Gingerbread Man, Tree Cookie, Cupcake, Yule Log, Christmas Pudding, Gingerbread House, Grand Christmas Cake); a recipe strip shows treats found and the next one as a silhouette; the conure announces new treats, the dog cheers big bakes; 3 undos per tray (also offered when the tray fills up); keep baking after the cake; tray and best score saved; rules checked by `15/dev/check.mjs`; music-box "The First Noel"; public | https://60ea07bb.sandbox.jonhearn.com/ |
| 16 | Untangle the Lights | Drag-the-points untangle puzzle (planar graph; move bulbs until no wires cross) (3D) | A string of Christmas lights lies tangled on a snowy lawn at night; drag bulbs until no wires cross (crossed wires pulse red, a bulb sitting on a wire counts too); a bulb lights up once its wires are clear, all lit wins; 8 strings (6 to 15 bulbs; 21 was too hard) generated fresh from random straight lines so each has a solution, scrambled round a ring (`16/dev/check.mjs`); stars for moves against the bulb count; undo/restart; the conure's hint flies over and carries a bulb to a better spot (caps at 2 stars; repeated hints always finish); the dog watches the moving bulb and cheers; string in progress saved; music-box "Hark! The Herald Angels Sing"; public | https://352dc255.sandbox.jonhearn.com/ |
| 17 | Paws Off the Presents! | Interactive animated story (3D; one tap, swipe, drag or wipe per beat) | An original home-alone Christmas Eve story in six chapters: the family rushes to the airport (swipe the van away) and leaves Remi and Gus behind; two weasel burglars, Rummage and Snatch, plot at the fence (tap Gus to eavesdrop); Gus's crayon map (drag four traps onto it); at midnight the reader springs an icy step, tennis balls, tinsel and a snowball; Remi barks the street awake, wipe the frosty window to see Constable Owl make the arrest; on Christmas morning the stolen sack is found and the heroes get gold medals; synthesised Jingle Bells, Deck the Halls and an original tiptoe theme; public | https://5c87d49f.sandbox.jonhearn.com/ |
| 18 | Toy Factory Dash | Lane-crossing hopper (tap to hop forward, swipe left/right/back) (3D) | Remi hops through Santa's toy factory on Christmas Eve, as far as he can (endless; score = rows + 5 per bow, best kept); lanes are made as he goes: wind-up cars and elves pushing trolleys, clockwork trains (the signal flashes first), conveyor-belt rafts and crates over a pink glitter vat (falling in or riding off the edge costs a heart), wrapping presses that shake then slam, and robot paint arms that spray him pink/green/blue; workbench lanes with toy blockers; bows for points, golden bells give a heart back; 3 hearts with a blink after a hit; the night-shift floor sweeper (sleepy elf driver) creeps up and nudges him forward if he dawdles; Gus flies ahead calling "Now!", "Train coming!", "Behind you!" and every 25 rows; new elves in `18/src/factory.js` (with `bakeTree()` to merge meshes per pivot); `?demo` autoplays; about 370 to 500 draw calls; "Up on the Housetop"; public | https://654f495b.sandbox.jonhearn.com/ |

Day 5 was first Squawk the Word (Wordle-style guessing). Jon found it not fun, so it was
replaced in the same app by the word search. The old source is in `_retired/squawk-the-word/`.

### Ideas not used yet

| Idea | Main mechanic | Summary |
|---|---|---|
| Bauble Thief | Visual memory | Memorise the tree, then spot which bauble the conure took |
| Paw-some Words | Letter wheel | Swipe a wreath of letters to make words the dog fetches. Needs a good dictionary. Word games may need care: Jon didn't enjoy the Wordle-style one |

## Sandbox

- Updating an existing app worked on 1 December (`01`, version 1 to 2, same
  link) using `begin_update_deployment` and `finalize_update_deployment`. The
  starter's `CLAUDE.md` and skill still say updates aren't supported. Confirm
  with Jon before updating a live app.
- Make an app public with `set_project_visibility` (`visibility: "public"`,
  `confirmProjectName` = the app's exact name). It worked on day 14.

## Testing tip

Headless Chrome on Windows can take screenshots from WSL. On day 1 it barely
ran animation frames, so the test drove `requestAnimationFrame` with a timer.
The canvas also came out blank in some shots until it was copied into an
image (`toDataURL`) before capture.

On day 7 (three.js) `--virtual-time-budget` screenshots stalled on a page
that animates nonstop. `07/dev/shot.mjs` works better: it starts headless
Chrome with a debugging port, waits in real time, can run JS first (for
example `__game.start()`) and saves a screenshot. Run one at a time because
they share a port. Use a 390×780 viewport for phone checks.
