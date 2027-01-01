import { drawSprite, drawText, sprite } from './engine/pixels.js';
import { clamp, mix, overlaps, pick, random } from './engine/util.js';

const CAR = [
  '...aaaaaa...',
  '..aaaaaaaa..',
  '.waaassaaaw.',
  '.aaaassaaaa.',
  'iaaaassaaaai',
  'iaaaassaaaai',
  'iaaaassaaaai',
  '.aaaaaaaaaa.',
  '.aiiiiiiiia.',
  '.aaiiiiiiaa.',
  '.aaaassaaaa.',
  '.aaaassaaaa.',
  '.aaaassaaaa.',
  '.aaaassaaaa.',
  'iaaiiiiiiaai',
  'iaaaaaaaaaai',
  'iaaaassaaaai',
  '.aaaassaaaa.',
  '.bbaaaaaabb.',
  '..aaaaaaaa..',
];

const ROAD = { left: 44, right: 316 };
const SCALE = 3;
const SAFE_SECONDS = 1.6; // no crashes for this long after a hit

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    const { hero, danger, reward, ink, dim, bg } = g.colors;
    const paint = (body, stripe) => sprite(CAR, { a: body, s: stripe, i: mix(bg, '#000000', 0.45), w: ink, b: danger });
    this.art = {
      player: paint(hero, ink),
      traffic: [paint(reward, mix(reward, ink, 0.3)), paint(dim, mix(dim, ink, 0.3)), paint(ink, dim)],
    };
    this.road = g.colors.panel;
    this.verge = mix(g.colors.bg, g.colors.dim, 0.22);
    this.bush = mix(g.colors.bg, g.colors.dim, 0.5);

    this.laneWidth = (ROAD.right - ROAD.left) / this.tune.lanes;
    this.player = { x: g.width / 2, y: g.height - 90, w: 30, h: 56, tilt: 0 };
    this.cars = [];
    this.speed = this.tune.startSpeed;
    this.distance = 0;
    this.nextRow = 260; // distance until the next row of traffic
    this.streak = 0;
    this.safe = 0;
    this.lives = this.tune.lives;
    this.bushes = Array.from({ length: 12 }, (_, i) => ({
      x: i % 2 ? random(6, 30) : random(g.width - 30, g.width - 6),
      y: (i * g.height) / 12,
    }));
    g.setLives(this.lives);
  }

  laneCentre(lane) {
    return ROAD.left + this.laneWidth * (lane + 0.5);
  }

  update(dt) {
    const { g, tune, player } = this;
    this.speed = Math.min(this.speed + tune.speedGain * dt, tune.topSpeed);
    const travelled = this.speed * dt;
    const metres = Math.floor(this.distance / 40);
    this.distance += travelled;
    const gained = Math.floor(this.distance / 40) - metres;
    if (gained > 0) g.addScore(gained);
    g.setStatus(`${Math.round(this.speed / 3)} KM/H`);

    const before = player.x;
    const edge = player.w / 2 + 4;
    player.x = clamp(g.input.steer(player.x, tune.steerSpeed, dt), ROAD.left + edge, ROAD.right - edge);
    player.tilt += ((player.x - before) / dt / 2600 - player.tilt) * Math.min(1, 14 * dt);
    this.safe = Math.max(0, this.safe - dt);

    this.nextRow -= travelled * (1 - tune.trafficSpeed);
    if (this.nextRow <= 0) this.addRow();

    for (const car of this.cars) {
      car.y += travelled * (1 - tune.trafficSpeed);
      this.changeLane(car, dt);
      if (!car.passed && car.y > player.y + 20) this.pass(car);
    }
    const crash = this.safe === 0 && this.cars.find((car) => overlaps(player, car));
    if (crash) this.crash(crash);
    this.cars = this.cars.filter((car) => car.y < g.height + 60);

    for (const bush of this.bushes) {
      bush.y += travelled;
      if (bush.y > g.height + 20) bush.y -= g.height + 40;
    }
  }

  /** One row of traffic. There is always at least one open lane. */
  addRow() {
    const { lanes } = this.tune;
    const order = Array.from({ length: lanes }, (_, lane) => lane).sort(() => Math.random() - 0.5);
    const busy = Math.min(1 + Math.floor(random(0, 1.3 + this.distance / 14000)), lanes - 1);
    for (const lane of order.slice(0, busy)) {
      this.cars.push({
        x: this.laneCentre(lane), y: -60 - random(0, 24), w: 30, h: 56,
        lane, art: pick(this.art.traffic), passed: false, changeTo: null, wait: 0,
      });
    }
    // A lone car sometimes signals and then moves over.
    if (busy === 1 && this.distance > 5000 && Math.random() < 0.5) {
      const car = this.cars.at(-1);
      const options = [car.lane - 1, car.lane + 1].filter((lane) => lane >= 0 && lane < lanes);
      car.changeTo = pick(options);
      car.wait = 0.75;
    }
    this.nextRow = 225 + this.speed * 0.16 + random(0, 70);
  }

  changeLane(car, dt) {
    if (car.changeTo === null) return;
    car.wait -= dt;
    if (car.wait > 0) return;
    const target = this.laneCentre(car.changeTo);
    const step = 110 * dt;
    if (Math.abs(target - car.x) <= step) {
      car.x = target;
      car.lane = car.changeTo;
      car.changeTo = null;
    } else {
      car.x += Math.sign(target - car.x) * step;
    }
  }

  pass(car) {
    const { g, tune, player } = this;
    car.passed = true;
    const gap = Math.abs(car.x - player.x) - (car.w + player.w) / 2;
    if (gap > tune.nearMiss || gap < 0 || this.safe > 0) return;
    this.streak += 1;
    const side = Math.sign(car.x - player.x);
    g.addScore(tune.nearMissPoints * this.streak, player.x, player.y - 46);
    g.sound.play('coin', { pitch: 0.8 + Math.min(this.streak, 8) * 0.08 });
    g.fx.burst(player.x + side * 18, player.y, g.colors.hero, { count: 8, speed: 130, size: 4 });
  }

  crash(car) {
    const { g, player } = this;
    this.cars.splice(this.cars.indexOf(car), 1);
    this.lives -= 1;
    this.streak = 0;
    this.safe = SAFE_SECONDS;
    this.speed = Math.max(this.tune.startSpeed, this.speed * 0.6);
    g.setLives(this.lives);
    g.sound.play('boom');
    g.freeze(0.09);
    g.fx.shake(12);
    g.fx.burst((player.x + car.x) / 2, (player.y + car.y) / 2, g.colors.danger, { count: 26, speed: 300, size: 8 });
    if (this.lives <= 0) g.end();
  }

  draw(ctx) {
    const { g, player, art } = this;
    ctx.fillStyle = this.verge;
    ctx.fillRect(0, 0, g.width, g.height);
    ctx.fillStyle = this.bush;
    for (const bush of this.bushes) {
      ctx.fillRect(bush.x - 9, bush.y - 5, 18, 12);
      ctx.fillRect(bush.x - 5, bush.y - 10, 10, 20);
    }
    ctx.fillStyle = this.road;
    ctx.fillRect(ROAD.left, -20, ROAD.right - ROAD.left, g.height + 40);

    // Kerbs and lane marks scroll with the road.
    const scroll = this.distance % 48;
    for (let y = scroll - 48; y < g.height; y += 48) {
      ctx.fillStyle = g.colors.danger;
      ctx.fillRect(ROAD.left - 8, y, 8, 24);
      ctx.fillRect(ROAD.right, y, 8, 24);
      ctx.fillStyle = g.colors.ink;
      ctx.fillRect(ROAD.left - 8, y + 24, 8, 24);
      ctx.fillRect(ROAD.right, y + 24, 8, 24);
    }
    ctx.fillStyle = g.colors.dim;
    for (let lane = 1; lane < this.tune.lanes; lane++) {
      const x = ROAD.left + lane * this.laneWidth;
      for (let y = (this.distance % 64) - 64; y < g.height; y += 64) ctx.fillRect(x - 2, y, 4, 30);
    }

    for (const car of this.cars) {
      drawSprite(ctx, car.art, car.x, car.y, SCALE);
      if (car.changeTo !== null && Math.floor(car.wait * 10) % 2 === 0) {
        const side = Math.sign(car.changeTo - car.lane);
        ctx.fillStyle = g.colors.hero;
        ctx.fillRect(car.x + side * 15 - 4, car.y + 20, 8, 8);
        ctx.fillRect(car.x + side * 15 - 4, car.y - 28, 8, 8);
      }
    }

    const blink = this.safe > 0 && Math.floor(this.safe * 12) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.tilt);
      drawSprite(ctx, art.player, 0, 0, SCALE);
      ctx.restore();
    }
    if (this.streak > 1) {
      drawText(ctx, `CLOSE X${this.streak}`, g.width / 2, 26, { size: 3, color: g.colors.hero });
    }
  }
}
