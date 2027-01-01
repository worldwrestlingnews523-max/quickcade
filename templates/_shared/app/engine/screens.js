// Everything around the game: the score bar, menus and on-screen buttons.
import { canSpell, iconSvg, textSvg } from './pixels.js';
import { mix, readable } from './util.js';

const ICONS = {
  pause: ['##.##', '##.##', '##.##', '##.##', '##.##'],
  soundOn: ['..#..#.', '.##...#', '###.#.#', '.##...#', '..#..#.'],
  soundOff: ['..#....', '.##.#.#', '###..#.', '.##.#.#', '..#....'],
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  left: ['...#.', '..##.', '.###.', '..##.', '...#.'],
  right: ['.#...', '.##..', '.###.', '.##..', '.#...'],
  up: ['.....', '..#..', '.###.', '#####', '.....'],
  down: ['.....', '#####', '.###.', '..#..', '.....'],
};

const find = (selector) => document.querySelector(selector);

/** Split a title into short lines so it can be drawn large. */
function titleLines(title) {
  const lines = [];
  for (const word of title.split(/\s+/)) {
    const last = lines.at(-1);
    if (last && `${last} ${word}`.length <= 9) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function setPixelText(element, text, lines = [text]) {
  element.setAttribute('aria-label', text);
  if (canSpell(text)) element.innerHTML = textSvg(lines);
  else element.textContent = text;
}

export function createScreens(arcade) {
  const { config, colors } = arcade;
  const overlay = find('#overlay');
  const heading = find('#heading');
  const message = find('#message');
  const detail = find('#detail');
  const primary = find('#primary');
  const secondary = find('#secondary');
  const pauseButton = find('#pause');
  const soundButton = find('#sound');
  const pad = find('#pad');
  const touch = matchMedia('(pointer: coarse)').matches;

  for (const [name, value] of Object.entries(colors)) {
    document.documentElement.style.setProperty(`--${name}`, value);
  }
  // The area around the game is always dark enough for the white score bar.
  const room = mix(readable('#ffffff', colors.bg, colors.ink), '#000000', 0.25);
  document.documentElement.style.setProperty('--room', room);
  document.documentElement.style.setProperty('--on-hero', readable(colors.hero, colors.bg, colors.ink));

  pauseButton.innerHTML = iconSvg(ICONS.pause);
  pauseButton.addEventListener('click', () => arcade.pause());
  soundButton.addEventListener('click', () => toggleSound());

  let onPrimary = () => {};
  primary.addEventListener('click', () => {
    arcade.sound.unlock();
    arcade.sound.play('click');
    onPrimary();
  });
  secondary.addEventListener('click', () => arcade.start());

  function paintSound() {
    soundButton.innerHTML = iconSvg(arcade.sound.muted ? ICONS.soundOff : ICONS.soundOn);
    soundButton.setAttribute('aria-pressed', String(arcade.sound.muted));
  }

  function toggleSound() {
    arcade.sound.toggle();
    arcade.sound.unlock();
    paintSound();
    arcade.sound.play('click');
  }

  function setScore(score) {
    setPixelText(find('#score'), String(score));
  }

  function setStatus(text) {
    const status = find('#status');
    status.hidden = !text;
    if (text) setPixelText(status, text);
  }

  function setLives(count) {
    const lives = find('#lives');
    lives.innerHTML = iconSvg(ICONS.heart).repeat(Math.max(0, count));
    lives.setAttribute('aria-label', `${count} lives left`);
  }

  function reset() {
    setScore(0);
    setStatus('');
    find('#lives').innerHTML = '';
  }

  function show(screen) {
    const { score, best, result } = arcade;
    message.hidden = false;
    secondary.hidden = screen !== 'paused';
    overlay.dataset.screen = screen;
    if (screen === 'title') {
      setPixelText(heading, config.title, titleLines(config.title));
      message.textContent = config.tagline;
      detail.textContent = touch ? config.controls.touch : config.controls.keys;
      primary.textContent = 'Play';
      onPrimary = () => arcade.start();
    } else if (screen === 'paused') {
      setPixelText(heading, 'Paused');
      message.hidden = true;
      detail.textContent = touch ? config.controls.touch : config.controls.keys;
      primary.textContent = 'Resume';
      onPrimary = () => arcade.resume();
    } else {
      setPixelText(heading, String(score));
      message.textContent = result.won ? 'You beat the game!' : 'Game over';
      detail.textContent = result.newBest ? 'New best score' : `Best score ${best}`;
      primary.textContent = 'Play again';
      onPrimary = () => arcade.start();
    }
    overlay.hidden = false;
    pauseButton.disabled = true;
    pad.classList.remove('live');
    // A short wait, so a player mashing the jump key does not skip the screen.
    primary.disabled = true;
    setTimeout(() => {
      primary.disabled = false;
      if (!overlay.hidden) primary.focus({ preventScroll: true });
    }, screen === 'over' ? 450 : 0);
  }

  function hide() {
    overlay.hidden = true;
    pauseButton.disabled = false;
    pad.classList.add('live');
    primary.blur();
  }

  // On-screen buttons, for games that list them under controls.pad.
  const buttons = config.controls.pad ?? [];
  pad.hidden = !touch || buttons.length === 0;
  for (const action of buttons) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `pad-${action}`;
    if (ICONS[action]) {
      button.innerHTML = iconSvg(ICONS[action]);
      button.setAttribute('aria-label', action);
    } else {
      button.textContent = config.controls.actionLabel ?? 'Go';
    }
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (arcade.state === 'playing') arcade.input.press(action, 'pad');
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(type, () => arcade.input.release(action, 'pad'));
    }
    pad.append(button);
  }
  pad.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Size the game to the largest space left on the page. */
  function fit(width, height) {
    const wide = innerWidth > innerHeight;
    document.body.classList.toggle('wide', wide);
    const hud = find('#hud').offsetHeight;
    const padHeight = pad.hidden || wide ? 0 : pad.offsetHeight;
    const style = getComputedStyle(document.body);
    const edgeX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const edgeY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const scale = Math.min((innerWidth - edgeX) / width, (innerHeight - edgeY - hud - padHeight) / height);
    const size = { width: Math.floor(width * scale), height: Math.floor(height * scale) };
    const cabinet = find('#cabinet');
    cabinet.style.setProperty('--w', `${size.width}px`);
    cabinet.style.setProperty('--h', `${size.height}px`);
    return size;
  }

  reset();
  paintSound();

  return {
    show, hide, reset, fit, setScore, setStatus, setLives, toggleSound,
    pressPrimary: () => primary.click(),
  };
}
