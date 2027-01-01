export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 360,
  height: 480,

  controls: {
    keys: 'Arrow keys to move',
    touch: 'Use the arrows to move',
    pad: ['left', 'right', 'up', 'down'],
  },

  // Change these numbers and save. The page reloads by itself.
  tuning: {
    playerSpeed: 230,
    playerSize: 32,
    roundSeconds: 30,
    dotPoints: 10,
  },
};
