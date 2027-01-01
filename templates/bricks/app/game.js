import { LEVELS } from './levels.js';
import { drawText } from './engine/pixels.js';
import { clamp, mix, overlaps, pick, random, readable } from './engine/util.js';

const COLUMNS = 8;
const MARGIN = 14;
const TOP = 46;
const GAP = 4;
const BRICK_HEIGHT = 20;
const BALL = 10;
const MAX_BALLS = 12;

const BONUSES = {
  wide: 'WIDE',
  multi: 'MULTI',
  slow: 'SLOW',
};

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    const { reward, danger, ink, hero } = g.colors;
    this.brickColors = { 1: reward, 2: danger, 3: mix(danger, ink, 0.55) };
    this.bonusText = readable(hero, g.colors.bg, ink);
    this.bat = { x: g.width / 2, y: g.height - 40, w: this.tune.batWidth, h: 12 };
    this.lives = this.tune.lives;
    g.setLives(this.lives);
    this.loadLevel(0);
  }

  loadLevel(number) {
    this.level = number;
    this.g.setStatus(`LEVEL ${number + 1}`);
    const width = (this.g.width - MARGIN * 2 + GAP) / COLUMNS;
    this.bricks = LEVELS[number].flatMap((row, r) =>
      [...row].flatMap((tile, c) => (tile === '.' ? [] : [{
        x: MARGIN + width * c + (width - GAP) / 2,
        y: TOP + r * (BRICK_HEIGHT + GAP),
        w: width - GAP,
        h: BRICK_HEIGHT,
        hits: Number(tile),
        flash: 0,
      }])));
    this.newBall();
  }

  newBall() {
    this.balls = [{ x: this.bat.x, y: this.bat.y - 12, w: BALL, h: BALL, vx: 0, vy: 0, stuck: true }];
    this.bonuses = [];
    this.wide = 0;
    this.slow = 0;
  }

  get speed() {
    const normal = this.tune.ballSpeed + this.level * this.tune.speedPerLevel;
    return this.slow > 0 ? normal * 0.68 : normal;
  }

  update(dt) {
    const { g, tune, bat } = this;
    this.wide = Math.max(0, this.wide - dt);
    this.slow = Math.max(0, this.slow - dt);
    const width = tune.batWidth * (this.wide > 0 ? 1.55 : 1);
    bat.w += (width - bat.w) * Math.min(1, 12 * dt);
    bat.x = clamp(g.input.steer(bat.x, tune.batSpeed, dt), bat.w / 2, g.width - bat.w / 2);

    for (const brick of this.bricks) brick.flash = Math.max(0, brick.flash - dt);
    for (const ball of this.balls) {
      if (ball.stuck) {
        ball.x = bat.x;
        if (g.input.pressed('action')) this.launch(ball);
      } else {
        // Two half steps stop a fast ball from skipping through a brick.
        this.moveBall(ball, dt / 2);
        this.moveBall(ball, dt / 2);
      }
    }
    this.balls = this.balls.filter((ball) => ball.y < g.height + 20);
    this.moveBonuses(dt);

    if (this.balls.length === 0) this.loseLife();
    else if (this.bricks.length === 0) this.clearLevel();
  }

  launch(ball) {
    ball.stuck = false;
    this.aim(ball, random(-0.4, 0.4));
    this.g.sound.play('bounce');
  }

  /** Send a ball upwards. 0 is straight up; 1 is nearly flat. */
  aim(ball, angle) {
    ball.vx = Math.sin(angle);
    ball.vy = -Math.cos(angle);
  }

  moveBall(ball, dt) {
    const { g, bat } = this;
    const half = BALL / 2;
    const step = this.speed * dt;

    ball.x += ball.vx * step;
    if (ball.x < half || ball.x > g.width - half) {
      ball.x = clamp(ball.x, half, g.width - half);
      ball.vx *= -1;
      g.sound.play('bounce');
    }
    const side = this.hitBrick(ball);
    if (side) {
      ball.x = side.x - Math.sign(ball.vx) * ((side.w + BALL) / 2 + 0.01);
      ball.vx *= -1;
    }

    ball.y += ball.vy * step;
    if (ball.y < half) {
      ball.y = half;
      ball.vy = Math.abs(ball.vy);
      g.sound.play('bounce');
    }
    const face = this.hitBrick(ball);
    if (face) {
      ball.y = face.y - Math.sign(ball.vy) * ((face.h + BALL) / 2 + 0.01);
      ball.vy *= -1;
    }

    if (ball.vy > 0 && overlaps(ball, bat)) {
      ball.y = bat.y - (bat.h + BALL) / 2;
      // The further from the middle of the bat, the sharper the angle.
      this.aim(ball, clamp((ball.x - bat.x) / (bat.w / 2), -1, 1) * 1.05);
      g.sound.play('bounce', { pitch: 0.7 });
      g.fx.burst(ball.x, bat.y - 6, g.colors.hero, { count: 5, speed: 80, size: 4, life: 0.3 });
    }
  }

  hitBrick(ball) {
    const { g, tune } = this;
    const brick = this.bricks.find((item) => overlaps(ball, item));
    if (!brick) return null;
    const color = this.brickColors[brick.hits];
    brick.hits -= 1;
    brick.flash = 0.09;
    g.addScore(tune.brickPoints);
    g.sound.play(brick.hits ? 'bounce' : 'coin', { pitch: random(0.9, 1.1) });
    if (brick.hits === 0) {
      this.bricks.splice(this.bricks.indexOf(brick), 1);
      g.fx.burst(brick.x, brick.y, color, { count: 12, speed: 170, size: 7 });
      g.fx.shake(2);
      if (Math.random() < tune.bonusChance) {
        this.bonuses.push({ x: brick.x, y: brick.y, w: 50, h: 18, kind: pick(Object.keys(BONUSES)) });
      }
    }
    return brick;
  }

  moveBonuses(dt) {
    const { g, tune, bat } = this;
    for (const bonus of this.bonuses) {
      bonus.y += 120 * dt;
      if (!overlaps(bonus, bat)) continue;
      bonus.taken = true;
      g.sound.play('power');
      if (bonus.kind === 'wide') this.wide = tune.bonusSeconds;
      if (bonus.kind === 'slow') this.slow = tune.bonusSeconds;
      if (bonus.kind === 'multi') this.splitBalls();
    }
    this.bonuses = this.bonuses.filter((bonus) => !bonus.taken && bonus.y < g.height + 20);
  }

  splitBalls() {
    const extra = this.balls.filter((ball) => !ball.stuck).flatMap((ball) =>
      [-0.5, 0.5].map((angle) => {
        const copy = { ...ball };
        this.aim(copy, angle);
        return copy;
      }));
    this.balls = [...this.balls, ...extra].slice(0, MAX_BALLS);
  }

  loseLife() {
    const { g } = this;
    this.lives -= 1;
    g.setLives(this.lives);
    g.fx.shake(8);
    if (this.lives <= 0) {
      g.end();
      return;
    }
    g.sound.play('hit');
    this.newBall();
  }

  clearLevel() {
    const { g, tune } = this;
    g.addScore(tune.levelPoints, g.width / 2, g.height / 2);
    if (this.level + 1 === LEVELS.length) {
      g.end({ won: true });
      return;
    }
    g.sound.play('power');
    this.loadLevel(this.level + 1);
  }

  draw(ctx) {
    const { g, bat } = this;
    const { colors } = g;
    for (const brick of this.bricks) {
      const left = brick.x - brick.w / 2;
      const top = brick.y - brick.h / 2;
      ctx.fillStyle = brick.flash > 0 ? colors.ink : this.brickColors[brick.hits];
      ctx.fillRect(left, top, brick.w, brick.h);
      // One notch per extra hit the brick can take.
      ctx.fillStyle = colors.bg;
      for (let i = 1; i < brick.hits; i++) ctx.fillRect(left + i * 8 - 2, top + 7, 4, 6);
    }

    for (const bonus of this.bonuses) {
      ctx.fillStyle = colors.hero;
      ctx.fillRect(bonus.x - bonus.w / 2, bonus.y - bonus.h / 2, bonus.w, bonus.h);
      drawText(ctx, BONUSES[bonus.kind], bonus.x, bonus.y, { size: 1.5, color: this.bonusText });
    }

    ctx.fillStyle = colors.hero;
    ctx.fillRect(bat.x - bat.w / 2, bat.y - bat.h / 2, bat.w, bat.h);
    ctx.fillStyle = colors.ink;
    ctx.fillRect(bat.x - bat.w / 2, bat.y - bat.h / 2, 8, bat.h);
    ctx.fillRect(bat.x + bat.w / 2 - 8, bat.y - bat.h / 2, 8, bat.h);

    for (const ball of this.balls) ctx.fillRect(ball.x - BALL / 2, ball.y - BALL / 2, BALL, BALL);
  }
}
