import { Arcade } from './engine/arcade.js';
import config from './config.js';
import colors from './theme.js';
import Game from './game.js';

// Open the browser console and type `arcade` to poke at the running game.
window.arcade = new Arcade(Game, { ...config, colors });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Offline play is unavailable:', error.message);
  });
}
