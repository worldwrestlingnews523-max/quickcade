import { canMove, emptyCells, makeTile, slide } from './board.js';
import { drawText, textWidth } from './engine/pixels.js';
import { lerp, mix, pick, readable } from './engine/util.js';

const MARGIN = 14;
const GAP = 8;
const WAYS = ['left', 'right', 'up', 'down'];

export default class Game {
  constructor(g) {
    this.g = g;
    this.tune = g.config.tuning;
    const { size } = this.tune;
    const { panel, reward, hero, danger, ink } = g.colors;
    this.cell = (g.width - MARGIN * 2 - GAP * (size - 1)) / size;
    this.top = (g.height - (g.width - MARGIN * 2)) / 2;
    this.empty = mix(g.colors.bg, panel, 0.6);

    // Tiles warm up as they grow.
    this.ramp = [
      mix(panel, reward, 0.35), mix(panel, reward, 0.7), reward,
      mix(reward, hero, 0.5), hero, mix(hero, danger, 0.5),
      danger, mix(danger, ink, 0.35), mix(danger, ink, 0.7), ink,
    ];

    this.tiles = [];
    this.joined = []; // tiles on their way into another tile
    this.from = new Map(); // where each tile started this slide
    this.pops = new Map(); // tiles that are growing or bouncing
    this.slideTime = 1;
    this.highest = 1;
    for (let i = 0; i < this.tune.startTiles; i++) this.addTile();
    g.setStatus('BIGGEST 1');
  }

  addTile() {
    const space = pick(emptyCells(this.tiles, this.tune.size));
    const tile = makeTile(Math.random() < this.tune.bigTileChance ? 2 : 1, space.column, space.row);
    this.tiles.push(tile);
    this.pops.set(tile.id, { age: 0, fresh: true });
  }

  update(dt) {
    const { g, tune } = this;
    for (const [id, pop] of this.pops) {
      pop.age += dt / 0.16;
      if (pop.age >= 1) this.pops.delete(id);
    }

    if (this.slideTime < 1) {
      this.slideTime += dt / tune.slideSeconds;
      if (this.slideTime >= 1) this.finishSlide();
      return;
    }
    const way = WAYS.find((name) => g.input.pressed(name)) ?? g.input.swipe;
    if (way) this.tryMove(way);
  }

  tryMove(way) {
    const { g, tune } = this;
    const result = slide(this.tiles, way, tune.size);
    if (!result.moved) return;
    this.from = new Map(this.tiles.map((tile) => [tile.id, tile]));
    this.tiles = result.tiles;
    this.joined = result.joined;
    this.points = result.points;
    this.slideTime = 0;
    g.sound.play('move');
  }

  finishSlide() {
    const { g, tune } = this;
    this.slideTime = 1;
    for (const tile of this.tiles.filter((item) => item.merged)) {
      const { x, y } = this.centre(tile);
      this.pops.set(tile.id, { age: 0, fresh: false });
      g.fx.burst(x, y, this.color(tile.rank), { count: 8, speed: 140, size: 7 });
      if (tile.rank > this.highest) {
        this.highest = tile.rank;
        g.setStatus(`BIGGEST ${tile.rank}`);
        if (tile.rank >= 5) {
          g.sound.play('power');
          g.fx.shake(5);
        }
      }
    }
    if (this.points) {
      g.addScore(this.points);
      g.sound.play('coin', { pitch: 0.7 + Math.min(Math.log2(this.points), 10) * 0.06 });
    }
    this.joined = [];
    this.addTile();
    if (!canMove(this.tiles, tune.size)) g.end();
  }

  color(rank) {
    return this.ramp[Math.min(rank, this.ramp.length) - 1];
  }

  centre({ column, row }) {
    const step = this.cell + GAP;
    return {
      x: MARGIN + column * step + this.cell / 2,
      y: this.top + row * step + this.cell / 2,
    };
  }

  draw(ctx) {
    const { size } = this.tune;
    ctx.fillStyle = this.empty;
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const { x, y } = this.centre({ column, row });
        this.block(ctx, x, y, this.cell);
      }
    }
    const progress = 1 - (1 - Math.min(1, this.slideTime)) ** 2;
    for (const tile of this.joined) this.drawTile(ctx, tile, tile.rank, progress);
    for (const tile of this.tiles) {
      // A joined tile shows its old number until the slide is over.
      const sliding = this.slideTime < 1 && tile.merged;
      this.drawTile(ctx, tile, sliding ? tile.rank - 1 : tile.rank, progress);
    }
  }

  drawTile(ctx, tile, rank, progress) {
    const end = this.centre(tile);
    const start = this.centre(this.from.get(tile.id) ?? tile);
    const x = lerp(start.x, end.x, progress);
    const y = lerp(start.y, end.y, progress);
    const pop = this.pops.get(tile.id);
    let scale = 1;
    if (pop) scale = pop.fresh ? pop.age : 1 + Math.sin(pop.age * Math.PI) * 0.16;
    const color = this.color(rank);
    ctx.fillStyle = color;
    this.block(ctx, x, y, this.cell * scale);
    const label = String(rank);
    const textSize = Math.min(7, (this.cell * 0.66) / textWidth(label, 1)) * scale;
    drawText(ctx, label, x, y, { size: textSize, color: readable(color, this.g.colors.bg, this.g.colors.ink) });
  }

  /** A square with stepped corners. */
  block(ctx, x, y, size) {
    const notch = size * 0.07;
    const left = x - size / 2;
    const top = y - size / 2;
    ctx.fillRect(left + notch, top, size - notch * 2, size);
    ctx.fillRect(left, top + notch, size, size - notch * 2);
  }
}
