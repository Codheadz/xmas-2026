# Day 17: Paws Off the Presents!

A 3D (three.js) Christmas Eve story in six chapters. Remi (golden retriever) and
Gus (Hoffmann's conure) are left home alone and set traps for two weasel
burglars, Rummage and Snatch. The reader taps, swipes, drags and wipes to help.

- `src/main.js`: the story, captions, interactions, camera and chapters
- `src/sets.js`: the house outside (see-through front-room window, hinged door), the living room, the van
- `src/cast3d.js`: the weasels and the owl constable
- `src/mascots3d.js`: Remi and Gus (copied from day 7)
- `src/audio.js`: synthesised music and effects (adapted from day 6)
- `preview.html`: spin-around preview of the new cast and sets (dev only)

Testing: `?scene=N` (0 to 5) starts at a chapter, `?demo` plays it by itself,
`?pause=K` stops at the K-th caption. `dev/film.mjs` records frames,
`dev/dragtest.mjs` drags the traps in chapter 3 with real pointer events.
