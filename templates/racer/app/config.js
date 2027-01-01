export default {
  title: '{{title}}',
  tagline: '{{tagline}}',
  slug: '{{slug}}',

  // The game draws on a screen of this size; the engine scales it to fit.
  width: 360,
  height: 560,

  controls: {
    keys: 'Left and right arrows or the mouse to steer',
    touch: 'Drag left and right to steer',
  },

  // Change these numbers and save. The page reloads by itself.
  tuning: {
    lives: 3,
    lanes: 4,
    startSpeed: 330,
    topSpeed: 760,
    speedGain: 7, // added every second
    steerSpeed: 330,
    trafficSpeed: 0.4, // how fast traffic drives, as a share of your speed
    nearMiss: 20, // gap in pixels that counts as a near miss
    nearMissPoints: 25, // times the current streak
  },
};
