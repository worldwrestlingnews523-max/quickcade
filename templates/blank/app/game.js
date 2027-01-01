// A complete game in one small file. Three parts matter:
//   constructor  runs once at the start of every round
//   update(dt)   moves things; runs 60 times a second, dt is always 1/60
//   draw(ctx)    paints one frame with the normal canvas commands
//
// `g` is the toolbox. See "The toolbox" in README.md for everything in it.
import { clamp, overlaps, random } from './engine/util.js';

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    this.player = { x: g.width / 2, y: g.height / 2, w: this.tune.playerSize, h: this.tune.playerSize };
    this.timeLeft = this.tune.roundSeconds;
    this.moveDot();
  }

  moveDot() {
    this.dot = { x: random(30, this.g.width - 30), y: random(30, this.g.height - 30), w: 14, h: 14 };
  }

  update(dt) {
    const { g, tune, player, dot } = this;
    const { input } = g;

    const dx = Number(input.down('right')) - Number(input.down('left'));
    const dy = Number(input.down('down')) - Number(input.down('up'));
    const half = tune.playerSize / 2;
    player.x = clamp(player.x + dx * tune.playerSpeed * dt, half, g.width - half);
    player.y = clamp(player.y + dy * tune.playerSpeed * dt, half, g.height - half);

    if (overlaps(player, dot)) {
      g.addScore(tune.dotPoints, dot.x, dot.y);
      g.sound.play('coin');
      g.fx.burst(dot.x, dot.y, g.colors.reward);
      this.moveDot();
    }

    this.timeLeft -= dt;
    g.setStatus(`TIME ${Math.max(0, Math.ceil(this.timeLeft))}`);
    if (this.timeLeft <= 0) g.end();
  }

  draw(ctx) {
    const { player, dot } = this;
    const { colors } = this.g;

    ctx.fillStyle = colors.reward;
    ctx.fillRect(dot.x - dot.w / 2, dot.y - dot.h / 2, dot.w, dot.h);

    ctx.fillStyle = colors.hero;
    ctx.fillRect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(player.x - 8, player.y - 8, 4, 8);
    ctx.fillRect(player.x + 4, player.y - 8, 4, 8);
  }
}
