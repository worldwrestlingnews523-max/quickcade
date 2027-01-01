export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 360,
  height: 420,

  controls: {
    keys: 'Arrow keys to slide every tile',
    touch: 'Swipe to slide every tile',
  },

  // Change these numbers and save. The page reloads by itself.
  tuning: {
    size: 4, // tiles per side; try 5 for an easier game
    startTiles: 2,
    bigTileChance: 0.1, // chance that a new tile is a 2 instead of a 1
    slideSeconds: 0.1,
  },
};
