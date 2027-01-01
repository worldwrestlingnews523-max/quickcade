import { LEVELS } from './levels.js';
import { drawSprite, sprite } from './engine/pixels.js';
import { clamp, lerp, mix, overlaps } from './engine/util.js';

const TILE = 24;
const COYOTE = 0.09; // you can still jump this long after leaving a ledge
const JUMP_BUFFER = 0.12; // a jump pressed this early still counts on landing

const HERO_STAND = [
  '..aaaaaa..',
  '.aaaaaaaa.',
  '.aaaiaaia.',
  '.aaaiaaia.',
  '.aaaaaaaa.',
  '..aaaaaa..',
  '..cccccc..',
  '.cccccccc.',
  '.acccccca.',
  '..cccccc..',
  '..aa..aa..',
  '..aaa.aaa.',
];
const HERO_RUN = [
  ...HERO_STAND.slice(0, 10),
  '.aa....aa.',
  '.aaa...aaa',
];
const ENEMY = [
  '..bbbbbb..',
  '.bbbbbbbb.',
  'bbwwbbwwbb',
  'bbwibbwibb',
  'bbbbbbbbbb',
  'bbbbbbbbbb',
  '.bbbbbbbb.',
  '.ii....ii.',
];
const COIN = ['.cccc.', 'cc..cc', 'c.cc.c', 'c.cc.c', 'cc..cc', '.cccc.'];
const LANTERN = ['..ii..', '.iiii.', '.aaaa.', 'aawwaa', 'aawwaa', 'aawwaa', '.aaaa.', '.iiii.'];

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    const { hero, danger, reward, ink, bg } = g.colors;
    const palette = { a: hero, b: danger, c: reward, i: bg, w: ink };
    this.art = {
      stand: sprite(HERO_STAND, palette),
      run: sprite(HERO_RUN, palette),
      enemy: sprite(ENEMY, palette),
      coin: sprite(COIN, palette),
      lantern: sprite(LANTERN, { ...palette, i: ink }),
    };
    this.ground = mix(g.colors.panel, g.colors.dim, 0.35);
    this.grass = g.colors.dim;
    this.hills = mix(g.colors.bg, g.colors.panel, 0.55);
    this.lives = this.tune.lives;
    this.time = 0;
    this.loadLevel(0);
  }

  loadLevel(number) {
    this.level = number;
    const rows = LEVELS[number];
    this.columns = Math.max(...rows.map((row) => row.length));
    this.rows = rows.map((row) => [...row.padEnd(this.columns, '.')]);
    this.top = this.g.height - this.rows.length * TILE;
    this.coins = [];
    this.enemies = [];
    this.rows.forEach((row, r) => {
      row.forEach((tile, c) => {
        const x = c * TILE + TILE / 2;
        const y = this.top + r * TILE + TILE / 2;
        if (tile === 'P') this.startPoint = { x, y };
        if (tile === 'F') this.flag = { x, y };
        if (tile === 'o') this.coins.push({ x, y, w: 18, h: 18 });
        if (tile === 'e') this.enemies.push({ x, y: y + 4, w: 20, h: 16, direction: -1 });
      });
    });
    this.placePlayer();
    this.g.setStatus(`LEVEL ${number + 1}`);
    this.g.setLives(this.lives);
  }

  placePlayer() {
    this.player = {
      ...this.startPoint, w: 16, h: 22, vx: 0, vy: 0,
      onGround: false, sinceGround: 1, sinceJump: 1, facing: 1, stretch: 0,
    };
    this.cameraX = this.cameraTarget();
  }

  tileAt(x, y) {
    const column = Math.floor(x / TILE);
    const row = Math.floor((y - this.top) / TILE);
    if (column < 0 || column >= this.columns) return '#'; // walls at both ends
    return this.rows[row]?.[column] ?? '.';
  }

  update(dt) {
    this.time += dt;
    this.movePlayer(dt);
    this.moveEnemies(dt);
    this.collect();
    this.cameraX = lerp(this.cameraX, this.cameraTarget(), 1 - Math.exp(-7 * dt));
  }

  movePlayer(dt) {
    const { g, tune, player } = this;
    const { input } = g;

    const direction = Number(input.down('right')) - Number(input.down('left'));
    const grip = player.onGround ? 14 : 8;
    player.vx = lerp(player.vx, direction * tune.runSpeed, 1 - Math.exp(-grip * dt));
    if (direction) player.facing = direction;

    player.sinceGround += dt;
    player.sinceJump += dt;
    if (input.pressed('action', 'up')) player.sinceJump = 0;
    if (player.sinceJump < JUMP_BUFFER && player.sinceGround < COYOTE) {
      player.vy = -tune.jumpSpeed;
      player.sinceJump = 1;
      player.sinceGround = 1;
      player.stretch = 1;
      g.sound.play('jump');
    }
    // Let go early for a small hop.
    const rising = player.vy < 0 && !input.down('action', 'up');
    player.vy = Math.min(player.vy + tune.gravity * (rising ? 2 : 1) * dt, 720);
    player.stretch = lerp(player.stretch, 0, 1 - Math.exp(-10 * dt));

    this.slide(player, player.vx * dt);
    this.fall(player, player.vy * dt);

    const feet = player.y + player.h / 2;
    const spiked = [-6, 6].some((side) => this.tileAt(player.x + side, feet - 4) === '^');
    if (spiked || player.y > g.height + 40) this.loseLife();
  }

  /** Move sideways and stop at walls. */
  slide(body, distance) {
    body.x += distance;
    const side = body.x + Math.sign(distance) * (body.w / 2);
    const heights = [body.y - body.h / 2 + 1, body.y, body.y + body.h / 2 - 1];
    if (!heights.some((y) => this.tileAt(side, y) === '#')) return;
    const column = Math.floor(side / TILE);
    body.x = distance > 0 ? column * TILE - body.w / 2 - 0.01 : (column + 1) * TILE + body.w / 2 + 0.01;
    body.vx = 0;
  }

  /** Move up or down and land on floors. */
  fall(body, distance) {
    const before = body.y + body.h / 2;
    body.y += distance;
    const wasFalling = body.vy;
    const edges = [body.x - body.w / 2 + 1, body.x + body.w / 2 - 1];
    body.onGround = false;

    if (distance < 0) {
      const head = body.y - body.h / 2;
      if (edges.some((x) => this.tileAt(x, head) === '#')) {
        body.y = this.top + (Math.floor((head - this.top) / TILE) + 1) * TILE + body.h / 2;
        body.vy = 0;
      }
      return;
    }
    const feet = body.y + body.h / 2;
    const floor = this.top + Math.floor((feet - this.top) / TILE) * TILE;
    const lands = edges.some((x) => {
      const tile = this.tileAt(x, feet);
      return tile === '#' || (tile === '=' && before <= floor + 0.01);
    });
    if (!lands) return;
    body.y = floor - body.h / 2;
    body.vy = 0;
    body.onGround = true;
    body.sinceGround = 0;
    if (wasFalling > 300) {
      body.stretch = -0.7;
      this.g.fx.burst(body.x, floor, this.grass, { count: 5, speed: 70, size: 4, life: 0.3 });
    }
  }

  moveEnemies(dt) {
    const { g, tune, player } = this;
    for (const enemy of this.enemies) {
      enemy.x += enemy.direction * tune.enemySpeed * dt;
      const ahead = enemy.x + enemy.direction * 12;
      const wall = this.tileAt(ahead, enemy.y) === '#';
      const below = this.tileAt(ahead, enemy.y + TILE);
      if (wall || (below !== '#' && below !== '=')) enemy.direction *= -1;
    }
    const touched = this.enemies.find((enemy) => overlaps(player, enemy));
    if (!touched) return;
    if (player.vy > 0 && player.y + player.h / 2 < touched.y + 6) {
      this.enemies.splice(this.enemies.indexOf(touched), 1);
      player.vy = -tune.jumpSpeed * 0.65;
      player.stretch = 1;
      g.addScore(tune.stompPoints, touched.x, touched.y - 10);
      g.sound.play('hit');
      g.freeze(0.05);
      g.fx.shake(4);
      g.fx.burst(touched.x, touched.y, g.colors.danger);
    } else {
      this.loseLife();
    }
  }

  collect() {
    const { g, tune, player } = this;
    const coin = this.coins.find((item) => overlaps(player, item));
    if (coin) {
      this.coins.splice(this.coins.indexOf(coin), 1);
      g.addScore(tune.coinPoints, coin.x, coin.y);
      g.sound.play('coin');
      g.fx.burst(coin.x, coin.y, g.colors.reward, { count: 7, speed: 110, size: 4 });
    }
    if (player.x < this.flag.x - TILE / 2) return;
    g.addScore(tune.levelPoints, this.flag.x, this.flag.y);
    if (this.level + 1 === LEVELS.length) {
      g.end({ won: true });
    } else {
      g.sound.play('power');
      this.loadLevel(this.level + 1);
    }
  }

  loseLife() {
    const { g, player } = this;
    this.lives -= 1;
    g.setLives(this.lives);
    g.fx.shake(10);
    g.fx.burst(player.x, Math.min(player.y, g.height - 10), g.colors.hero, { count: 22, speed: 240 });
    if (this.lives <= 0) {
      player.gone = true;
      g.end();
      return;
    }
    g.sound.play('boom');
    this.placePlayer();
  }

  cameraTarget() {
    const lead = this.player.x + this.player.facing * 50 - this.g.width / 2;
    return clamp(lead, 0, this.columns * TILE - this.g.width);
  }

  draw(ctx) {
    const { player, art } = this;
    const camera = Math.round(this.cameraX);
    this.drawHills(ctx, camera);
    ctx.save();
    ctx.translate(-camera, 0);
    this.drawTiles(ctx, camera);

    for (const coin of this.coins) {
      drawSprite(ctx, art.coin, coin.x, coin.y + Math.sin(this.time * 4 + coin.x) * 2, 3);
    }
    drawSprite(ctx, art.lantern, this.flag.x, this.flag.y + Math.sin(this.time * 3) * 2 - 4, 4);
    for (const enemy of this.enemies) {
      const bob = Math.sin(this.time * 12 + enemy.x) > 0 ? 0 : -1;
      drawSprite(ctx, art.enemy, enemy.x, enemy.y + bob, 2, { flip: enemy.direction < 0 });
    }

    if (!player.gone) {
      const moving = player.onGround && Math.abs(player.vx) > 30;
      const image = !player.onGround || (moving && Math.floor(this.time * 12) % 2) ? art.run : art.stand;
      ctx.save();
      ctx.translate(player.x, player.y + player.h / 2);
      ctx.scale(1 - player.stretch * 0.18, 1 + player.stretch * 0.18);
      drawSprite(ctx, image, 0, -image.height, 2, { flip: player.facing < 0 });
      ctx.restore();
    }
    ctx.restore();
  }

  drawHills(ctx, camera) {
    ctx.fillStyle = this.hills;
    for (let i = -1; i < 8; i++) {
      const x = i * 150 - ((camera * 0.3) % 150);
      const index = i + Math.floor((camera * 0.3) / 150);
      const height = 90 + ((((index * 53) % 70) + 70) % 70);
      for (let step = 0; step < 5; step++) {
        const width = 170 - step * 30;
        ctx.fillRect(x + step * 15, this.g.height - (height * (step + 1)) / 5 - 30, width, height);
      }
    }
  }

  drawTiles(ctx, camera) {
    const { colors, width } = this.g;
    const first = Math.max(0, Math.floor(camera / TILE));
    const last = Math.min(this.columns - 1, Math.ceil((camera + width) / TILE));
    for (let r = 0; r < this.rows.length; r++) {
      for (let c = first; c <= last; c++) {
        const tile = this.rows[r][c];
        const x = c * TILE;
        const y = this.top + r * TILE;
        if (tile === '#') {
          ctx.fillStyle = this.ground;
          ctx.fillRect(x, y, TILE + 1, TILE + 1); // overlap hides hairline gaps
          if (this.rows[r - 1]?.[c] !== '#') {
            ctx.fillStyle = this.grass;
            ctx.fillRect(x, y, TILE + 1, 6);
            ctx.fillRect(x + ((c * 7) % 16), y + 6, 6, 4);
          }
        } else if (tile === '=') {
          ctx.fillStyle = this.grass;
          ctx.fillRect(x, y, TILE + 1, 8);
          ctx.fillStyle = this.ground;
          ctx.fillRect(x + 4, y + 8, TILE - 8, 4);
        } else if (tile === '^') {
          ctx.fillStyle = colors.danger;
          for (let spike = 0; spike < 3; spike++) {
            ctx.fillRect(x + spike * 8 + 3, y + 6, 2, 6);
            ctx.fillRect(x + spike * 8 + 2, y + 12, 4, 6);
            ctx.fillRect(x + spike * 8 + 1, y + 18, 6, 6);
          }
        }
      }
    }
  }
}
