// Game feel: particles, screen shake and floating text.
import { drawText } from './pixels.js';
import { random } from './util.js';

const MAX_PARTICLES = 400;

export class Effects {
  constructor(arcade) {
    this.arcade = arcade;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.clear();
  }

  clear() {
    this.particles = [];
    this.popups = [];
    this.shakeSize = 0;
  }

  /** Throw square particles out from a point. */
  burst(x, y, color, { count = 12, speed = 160, size = 5, life = 0.5, gravity = 300 } = {}) {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = random(0, Math.PI * 2);
      const push = random(speed * 0.3, speed);
      this.particles.push({
        x, y, color, gravity,
        vx: Math.cos(angle) * push,
        vy: Math.sin(angle) * push,
        size: random(size * 0.5, size),
        life, age: random(0, life * 0.3),
      });
    }
  }

  /** Rattle the screen. 4 is a knock, 12 is a crash. */
  shake(size) {
    if (!this.calm.matches) this.shakeSize = Math.max(this.shakeSize, size);
  }

  /** Float a word up from a point. */
  popup(text, x, y, color = this.arcade.colors.ink) {
    this.popups.push({ text, x, y, color, age: 0 });
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const popup of this.popups) popup.age += dt;
    this.popups = this.popups.filter((popup) => popup.age < 0.8);
    this.shakeSize = Math.max(0, this.shakeSize - this.shakeSize * 9 * dt - dt);
  }

  applyShake(ctx) {
    if (this.shakeSize < 0.2 || this.arcade.state === 'paused') return;
    ctx.translate(random(-1, 1) * this.shakeSize, random(-1, 1) * this.shakeSize);
  }

  draw(ctx) {
    // Games with a scrolling camera set this so effects stay in the world.
    const cameraX = this.arcade.game.cameraX ?? 0;
    for (const p of this.particles) {
      const size = p.size * (1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cameraX - size / 2, p.y - size / 2, size, size);
    }
    for (const popup of this.popups) {
      const rise = 26 * (1 - (1 - popup.age / 0.8) ** 2);
      drawText(ctx, popup.text, popup.x - cameraX, popup.y - rise, { size: 2, color: popup.color });
    }
  }
}
