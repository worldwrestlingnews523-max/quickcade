export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 640,
  height: 360,

  controls: {
    keys: 'Arrow keys to run, Space to jump',
    touch: 'Arrows to run, Jump to jump',
    pad: ['left', 'right', 'action'],
    actionLabel: 'Jump',
  },

  // Change these numbers and save. The page reloads by itself.
  // The levels are in levels.js.
  tuning: {
    lives: 3,
    runSpeed: 190,
    jumpSpeed: 540, // higher jumps further up
    gravity: 1500,
    enemySpeed: 46,
    coinPoints: 10,
    stompPoints: 50,
    levelPoints: 200,
  },
};
