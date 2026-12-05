// Real traditional carols (all public domain), as the opening line of each tune.
// Six bells give the notes C D E F G A, enough for all three.
export const NOTES = ['C', 'D', 'E', 'F', 'G', 'A'];
export const FREQ = [523.25, 587.33, 659.25, 698.46, 783.99, 880];

const tune = (spec) => spec.split(' ').map((token) => {
  const [name, beats] = token.split(':');
  return { bell: NOTES.indexOf(name), beats: Number(beats) };
});

// rounds = how many notes the player has to repeat in each round (the tune grows)
export const CAROLS = [
  { name: 'Jingle Bells', rounds: [3, 6, 8, 11],
    notes: tune('E:1 E:1 E:2 E:1 E:1 E:2 E:1 G:1 C:1.5 D:.5 E:4') },
  { name: 'Silent Night', rounds: [2, 4, 6, 8],
    notes: tune('G:1.5 A:.5 G:1 E:3 G:1.5 A:.5 G:1 E:3') },
  { name: 'Deck the Halls', rounds: [2, 4, 6, 8],
    notes: tune('G:1.5 F:.5 E:1 D:1 C:1 D:1 E:1 C:2') }
];

export const ROUNDS = CAROLS.flatMap((carol, index) =>
  carol.rounds.map((count) => ({ carol: index, count })));
