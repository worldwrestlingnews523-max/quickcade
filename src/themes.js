// Seven colours per theme. To add a theme, copy a block and change the values.
//   bg      background            ink     text and the brightest marks
//   panel   large quiet areas     hero    the player and main buttons
//   dim     background details    danger  anything that hurts
//                                 reward  anything worth grabbing

export const THEMES = [
  {
    id: 'afterglow',
    name: 'Afterglow',
    colors: {
      bg: '#1b1638', panel: '#2d2458', dim: '#7468ad', ink: '#fff4dc',
      hero: '#ffc83d', danger: '#ff5a6e', reward: '#45d6c5',
    },
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    colors: {
      bg: '#06303b', panel: '#0e4856', dim: '#4d909a', ink: '#eafff8',
      hero: '#ffae52', danger: '#ff6b61', reward: '#86e7a8',
    },
  },
  {
    id: 'pocket',
    name: 'Pocket screen',
    colors: {
      bg: '#d3dfa0', panel: '#b9c884', dim: '#8ba35c', ink: '#1f3318',
      hero: '#2f5d2a', danger: '#4a3b12', reward: '#5f8a2e',
    },
  },
  {
    id: 'printshop',
    name: 'Print shop',
    colors: {
      bg: '#f2ecdf', panel: '#e0d6c2', dim: '#a99c86', ink: '#26211c',
      hero: '#d9481f', danger: '#1f5f8b', reward: '#3f8f54',
    },
  },
  {
    id: 'sherbet',
    name: 'Sherbet',
    colors: {
      bg: '#ffe2ea', panel: '#ffc8d8', dim: '#cf8fac', ink: '#451a3a',
      hero: '#d62a6e', danger: '#5b3fe0', reward: '#0b8f8f',
    },
  },
];

export function getTheme(id) {
  const theme = THEMES.find((item) => item.id === id);
  if (!theme) throw new Error(`There is no theme called "${id}".`);
  return theme;
}
