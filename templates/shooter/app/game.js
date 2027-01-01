import { drawSprite, drawText, sprite } from './engine/pixels.js';
import { clamp, lerp, mix, overlaps, pick, random } from './engine/util.js';

const SHIP = [
  '.....aa.....',
  '.....aa.....',
  '....aaaa....',
  '....awwa....',
  '...aawwaa...',
  'c..aaaaaa..c',
  'c.aaaaaaaa.c',
  'aaaaaaaaaaaa',
  'aaa.aaaa.aaa',
  'a...b..b...a',
];
// Two frames each: wings up, wings down.
const MOTH = [
  ['bb........bb', 'bbb.i..i.bbb', '.bbb.bb.bbb.', '..bbbwwbbb..', '...bbbbbb...', '....bbbb....', '.....bb.....'],
  ['....i..i....', '.....bb.....', '..bbbwwbbb..', '.bbbbbbbbbb.', 'bbb.bbbb.bbb', 'bb...bb...bb', '............'],
];
const BEETLE = [
  ['.w......w.', '..w....w..', '...iiii...', '.cccwwccc.', 'ccicwwcicc', 'cccc..cccc', 'cicc..ccic', '.ccc..ccc.'],
  ['..w....w..', '..w....w..', '...iiii...', '..ccwwcc..', '.cicwwcic.', '.cccwwccc.', '.ciccccic.', '..cccccc..'],
];
const POWER_ICONS = {
  double: ['.a..a.', '.a..a.', 'aaaaaa', 'aaaaaa', '.a..a.', '.a..a.'],
  shield: ['aaaaaa', 'a.aa.a', 'a.aa.a', 'aaaaaa', '.aaaa.', '..aa..'],
};

const COLUMNS = 6;
const SAFE_SECONDS = 2;

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    const { hero, danger, reward, ink, bg } = g.colors;
    const palette = { a: hero, b: danger, c: reward, w: ink, i: bg };
    const paint = (frames, colors = palette) => frames.map((rows) => sprite(rows, colors));
    this.art = {
      ship: sprite(SHIP, { ...palette, w: bg }),
      moth: paint(MOTH, { ...palette, i: danger }),
      beetle: paint(BEETLE, { ...palette, w: mix(reward, ink, 0.6) }),
      double: sprite(POWER_ICONS.double, { a: bg }),
      shield: sprite(POWER_ICONS.shield, { a: bg }),
    };
    this.stars = Array.from({ length: 50 }, () => ({
      x: random(0, g.width), y: random(0, g.height), depth: random(0.2, 1),
    }));
    this.starColor = mix(g.colors.bg, g.colors.dim, 0.7);

    this.ship = { x: g.width / 2, y: g.height - 54, w: 26, h: 22 };
    this.shots = [];
    this.enemyShots = [];
    this.powers = [];
    this.lives = this.tune.lives;
    this.wave = 0;
    this.time = 0;
    this.reload = 0;
    this.double = 0;
    this.shield = false;
    this.safe = 0;
    g.setLives(this.lives);
    this.nextWave();
  }

  nextWave() {
    this.wave += 1;
    this.enemies = [];
    this.banner = 1.6;
    this.diveTimer = 3;
    this.g.setStatus(`WAVE ${this.wave}`);
    const rows = Math.min(2 + Math.ceil(this.wave / 2), 5);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const beetle = row < Math.floor(this.wave / 2);
        this.enemies.push({
          homeX: this.g.width / 2 + (column - (COLUMNS - 1) / 2) * 46,
          homeY: 54 + row * 36,
          x: column < COLUMNS / 2 ? -30 : this.g.width + 30,
          y: -40,
          w: 28, h: 20,
          kind: beetle ? 'beetle' : 'moth',
          health: beetle ? 2 : 1,
          state: 'arrive',
          delay: row * 0.25 + column * 0.06,
          flash: 0,
        });
      }
    }
  }

  update(dt) {
    this.time += dt;
    this.banner = Math.max(0, this.banner - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.double = Math.max(0, this.double - dt);
    for (const star of this.stars) {
      star.y += star.depth * 90 * dt;
      if (star.y > this.g.height) Object.assign(star, { y: -2, x: random(0, this.g.width) });
    }
    this.moveShip(dt);
    this.moveEnemies(dt);
    this.moveShots(dt);
    this.movePowers(dt);
    if (this.enemies.length === 0) {
      this.g.addScore(this.tune.wavePoints * this.wave, this.g.width / 2, this.g.height / 2 + 30);
      this.g.sound.play('power');
      this.nextWave();
    }
  }

  moveShip(dt) {
    const { g, tune, ship } = this;
    ship.x = clamp(g.input.steer(ship.x, tune.shipSpeed, dt), 20, g.width - 20);
    this.reload -= dt;
    if (this.reload > 0 || !g.input.down('action')) return;
    this.reload = tune.fireEvery;
    const barrels = this.double > 0 ? [-10, 10] : [0];
    for (const offset of barrels) this.shots.push({ x: ship.x + offset, y: ship.y - 16, w: 4, h: 14 });
    g.sound.play('shoot');
  }

  moveEnemies(dt) {
    const { g, tune, ship } = this;
    const sway = Math.sin(this.time * 0.9) * 34;

    this.diveTimer -= dt;
    if (this.diveTimer <= 0) {
      const ready = this.enemies.filter((enemy) => enemy.state === 'hold');
      if (ready.length) Object.assign(pick(ready), { state: 'dive', diveTime: 0 });
      this.diveTimer = Math.max(0.5, tune.diveEvery - this.wave * 0.2) * random(0.7, 1.2);
    }

    for (const enemy of this.enemies) {
      enemy.flash = Math.max(0, enemy.flash - dt);
      if (enemy.state === 'arrive') {
        enemy.delay -= dt;
        if (enemy.delay > 0) continue;
        const ease = 1 - Math.exp(-4 * dt);
        enemy.x = lerp(enemy.x, enemy.homeX + sway, ease);
        enemy.y = lerp(enemy.y, enemy.homeY, ease);
        if (Math.abs(enemy.y - enemy.homeY) < 1) enemy.state = 'hold';
      } else if (enemy.state === 'hold') {
        enemy.x = enemy.homeX + sway;
        enemy.y = enemy.homeY + Math.sin(this.time * 2 + enemy.homeX) * 3;
      } else {
        const wasAbove = enemy.diveTime < 0.5;
        enemy.diveTime += dt;
        enemy.y += (150 + this.wave * 10) * dt;
        enemy.x += Math.sin(enemy.diveTime * 4) * 90 * dt + Math.sign(ship.x - enemy.x) * 45 * dt;
        if (wasAbove && enemy.diveTime >= 0.5) this.enemyFire(enemy);
        if (enemy.y > g.height + 30) Object.assign(enemy, { state: 'arrive', y: -30, delay: 0.2 });
      }
      if (overlaps(ship, enemy)) {
        this.destroy(enemy);
        this.hitShip();
      }
    }
    this.enemies = this.enemies.filter((enemy) => enemy.health > 0);
  }

  enemyFire(enemy) {
    const { enemyShotSpeed } = this.tune;
    const angle = Math.atan2(this.ship.y - enemy.y, this.ship.x - enemy.x);
    this.enemyShots.push({
      x: enemy.x, y: enemy.y + 12, w: 7, h: 7,
      vx: Math.cos(angle) * enemyShotSpeed, vy: Math.sin(angle) * enemyShotSpeed,
    });
  }

  moveShots(dt) {
    const { g, tune, ship } = this;
    for (const shot of this.shots) {
      shot.y -= tune.shotSpeed * dt;
      const target = this.enemies.find((enemy) => enemy.health > 0 && overlaps(shot, enemy));
      if (!target) continue;
      shot.spent = true;
      target.health -= 1;
      target.flash = 0.08;
      if (target.health > 0) g.sound.play('bounce');
      else this.destroy(target);
    }
    this.shots = this.shots.filter((shot) => !shot.spent && shot.y > -20);
    this.enemies = this.enemies.filter((enemy) => enemy.health > 0);

    for (const shot of this.enemyShots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (this.safe === 0 && overlaps(shot, ship)) {
        shot.spent = true;
        this.hitShip();
      }
    }
    this.enemyShots = this.enemyShots.filter((shot) => !shot.spent && shot.y < g.height + 20);
  }

  destroy(enemy) {
    const { g, tune } = this;
    enemy.health = 0;
    g.addScore(enemy.state === 'dive' ? tune.diverPoints : tune.enemyPoints, enemy.x, enemy.y);
    g.sound.play('boom');
    g.fx.shake(3);
    g.fx.burst(enemy.x, enemy.y, enemy.kind === 'moth' ? g.colors.danger : g.colors.reward, { count: 14, speed: 200 });
    if (Math.random() < tune.powerChance) {
      this.powers.push({ x: enemy.x, y: enemy.y, w: 24, h: 24, kind: pick(['double', 'shield']) });
    }
  }

  movePowers(dt) {
    const { g, ship } = this;
    for (const power of this.powers) {
      power.y += 110 * dt;
      if (!overlaps(power, ship)) continue;
      power.taken = true;
      if (power.kind === 'double') this.double = this.tune.powerSeconds;
      else this.shield = true;
      g.sound.play('power');
      g.fx.popup(power.kind === 'double' ? 'DOUBLE SHOT' : 'SHIELD', clamp(ship.x, 70, g.width - 70), ship.y - 30);
    }
    this.powers = this.powers.filter((power) => !power.taken && power.y < g.height + 20);
  }

  hitShip() {
    const { g, ship } = this;
    if (this.safe > 0) return;
    this.safe = SAFE_SECONDS;
    g.fx.shake(10);
    g.freeze(0.07);
    if (this.shield) {
      this.shield = false;
      g.sound.play('hit');
      return;
    }
    this.lives -= 1;
    g.setLives(this.lives);
    g.sound.play('boom');
    g.fx.burst(ship.x, ship.y, g.colors.hero, { count: 28, speed: 280, size: 7 });
    if (this.lives <= 0) g.end();
  }

  draw(ctx) {
    const { g, ship, art } = this;
    ctx.fillStyle = this.starColor;
    for (const star of this.stars) {
      const size = star.depth > 0.7 ? 3 : 2;
      ctx.fillRect(star.x, star.y, size, size);
    }

    const beat = Math.floor(this.time * 5) % 2;
    for (const enemy of this.enemies) {
      if (enemy.flash > 0) ctx.globalAlpha = 0.4;
      drawSprite(ctx, art[enemy.kind][beat], enemy.x, enemy.y, 3);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = g.colors.hero;
    for (const shot of this.shots) ctx.fillRect(shot.x - 2, shot.y - 7, 4, 14);
    ctx.fillStyle = g.colors.danger;
    for (const shot of this.enemyShots) ctx.fillRect(shot.x - 4, shot.y - 4, 8, 8);
    for (const power of this.powers) {
      ctx.fillStyle = g.colors.reward;
      ctx.fillRect(power.x - 12, power.y - 12, 24, 24);
      drawSprite(ctx, art[power.kind], power.x, power.y, 3);
    }

    const blink = this.safe > 0 && Math.floor(this.safe * 12) % 2 === 0;
    if (this.lives > 0 && !blink) {
      drawSprite(ctx, art.ship, ship.x, ship.y, 3);
      ctx.fillStyle = g.colors.danger;
      ctx.fillRect(ship.x - 7, ship.y + 15, 4, 4 + beat * 5);
      ctx.fillRect(ship.x + 3, ship.y + 15, 4, 4 + beat * 5);
    }
    if (this.shield) {
      ctx.strokeStyle = g.colors.reward;
      ctx.lineWidth = 3;
      ctx.strokeRect(ship.x - 25, ship.y - 23, 50, 46);
    }
    if (this.banner > 0 && g.state === 'playing') {
      drawText(ctx, `WAVE ${this.wave}`, g.width / 2, g.height / 2, { size: 5, color: g.colors.ink });
    }
  }
}
