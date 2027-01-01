// The arcade cabinet: runs the loop, owns the screen and menus, and hands a
// small toolbox (`g`) to your game. You rarely need to edit this file.
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Effects } from './effects.js';
import { createStore } from './store.js';
import { createScreens } from './screens.js';

const STEP = 1 / 60;
const MAX_STEPS = 5;

export class Arcade {
  constructor(Game, config) {
    this.Game = Game;
    this.config = config;
    this.colors = config.colors;
    this.width = config.width;
    this.height = config.height;

    this.canvas = document.querySelector('#screen');
    this.ctx = this.canvas.getContext('2d');
    this.store = createStore(config.slug);
    this.sound = new Sound(this.store);
    this.input = new Input(this.canvas, this);
    this.fx = new Effects(this);
    this.screens = createScreens(this);

    this.best = this.store.get('best', 0);
    this.score = 0;
    this.state = 'title';
    this.freezeTime = 0;
    this.endTimer = 0;
    this.result = null;
    this.leftover = 0;
    this.last = performance.now();

    this.game = new Game(this);
    this.screens.show('title');
    this.resize();

    addEventListener('resize', () => this.resize());
    addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    requestAnimationFrame((now) => this.frame(now));
  }

  // ---- Toolbox for your game ----------------------------------------------

  /** Add points. Pass x and y to float the number up from that spot. */
  addScore(points, x, y) {
    this.score += points;
    this.screens.setScore(this.score);
    if (x !== undefined) this.fx.popup(`+${points}`, x, y);
  }

  /** Text in the middle of the bar above the game, such as "LEVEL 2". */
  setStatus(text) {
    this.screens.setStatus(text);
  }

  /** Number of hearts shown in the bar above the game. */
  setLives(count) {
    this.screens.setLives(count);
  }

  /** Stop time for a moment. Around 0.05 makes a hit feel heavy. */
  freeze(seconds) {
    this.freezeTime = Math.max(this.freezeTime, seconds);
  }

  /** End the round. Pass { won: true } for a win screen. */
  end({ won = false } = {}) {
    if (this.state !== 'playing') return;
    this.state = 'ending';
    this.endTimer = 0.7;
    this.result = { won, newBest: this.score > this.best };
    if (this.result.newBest) {
      this.best = this.score;
      this.store.set('best', this.best);
    }
    this.sound.play(won ? 'win' : 'lose');
  }

  // ---- Menus ---------------------------------------------------------------

  start() {
    this.sound.unlock();
    this.score = 0;
    this.freezeTime = 0;
    this.leftover = 0;
    this.fx.clear();
    this.input.clear();
    this.screens.reset();
    this.game = new this.Game(this);
    this.state = 'playing';
    this.screens.hide();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.screens.show('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.input.clear();
    this.state = 'playing';
    this.screens.hide();
  }

  togglePause() {
    if (this.state === 'paused') this.resume();
    else this.pause();
  }

  // ---- Loop ----------------------------------------------------------------

  frame(now) {
    const elapsed = Math.min((now - this.last) / 1000, STEP * MAX_STEPS);
    this.last = now;
    this.leftover += elapsed;

    this.input.pollGamepad();
    if (this.state !== 'playing' && this.input.takeGamepadStart()) {
      this.screens.pressPrimary();
    }

    while (this.leftover >= STEP) {
      this.leftover -= STEP;
      this.step(STEP);
    }
    this.draw();
    requestAnimationFrame((next) => this.frame(next));
  }

  step(dt) {
    if (this.state === 'paused' || this.state === 'title') return;
    if (this.freezeTime > 0) {
      this.freezeTime -= dt;
      return;
    }
    this.fx.update(dt);
    if (this.state === 'playing') {
      this.game.update(dt);
      this.input.endStep();
    } else if (this.state === 'ending') {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        this.state = 'over';
        this.screens.show('over');
      }
    }
  }

  draw() {
    const { ctx, scale } = this;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    this.fx.applyShake(ctx);
    this.game.draw(ctx);
    ctx.restore();
    this.fx.draw(ctx);
  }

  resize() {
    const size = this.screens.fit(this.width, this.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(size.width * ratio);
    this.canvas.height = Math.round(size.height * ratio);
    this.scale = this.canvas.width / this.width;
  }
}
