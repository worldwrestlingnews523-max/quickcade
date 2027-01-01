export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 360,
  height: 540,

  controls: {
    keys: 'Mouse or arrow keys to move, Space to launch',
    touch: 'Drag to move, tap to launch',
  },

  // Change these numbers and save. The page reloads by itself.
  // The levels are in levels.js.
  tuning: {
    lives: 3,
    batWidth: 72,
    batSpeed: 420,
    ballSpeed: 300,
    speedPerLevel: 22,
    bonusChance: 0.16, // 0 is never, 1 is every brick
    bonusSeconds: 10,
    brickPoints: 10,
    levelPoints: 200,
  },
};
