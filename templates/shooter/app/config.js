export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 360,
  height: 560,

  controls: {
    keys: 'Arrow keys to move, hold Space to fire',
    touch: 'Drag to move. You fire while touching.',
  },

  // Change these numbers and save. The page reloads by itself.
  tuning: {
    lives: 3,
    shipSpeed: 290,
    fireEvery: 0.2, // seconds between shots
    shotSpeed: 620,
    enemyShotSpeed: 210,
    diveEvery: 2.2, // seconds between dives on wave 1
    powerChance: 0.12, // 0 is never, 1 is every enemy
    powerSeconds: 9,
    enemyPoints: 20,
    diverPoints: 50,
    wavePoints: 100,
  },
};
