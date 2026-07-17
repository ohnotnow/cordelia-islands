// John Waters Kitsch Mode's glitter: a capped field of twinkling sparkles
// drifting up the screen, plus a rainbow sparkle trail chasing Cordelia. Pure
// canvas primitives, no assets. Kept small, sparse and semi-transparent so it
// reads as fabulous shimmer without ever burying the gameplay underneath.

const HUES = ["#ff4747", "#ff9a2e", "#ffe23e", "#3ed06b", "#3b8bff", "#b06bf0", "#ffffff", "#f5a8c4"];
const pick = () => HUES[(Math.random() * HUES.length) | 0]!;

type Twinkle = { x: number; y: number; hue: string; phase: number; size: number; speed: number };
type Spark = { x: number; y: number; life: number; hue: string }; // world-space, trails Cordelia

const TRAIL_LIFE = 0.6;
const EMIT_EVERY = 0.04; // seconds between trail sparkles

export class Glitter {
  private twinkles: Twinkle[] = [];
  private trail: Spark[] = [];
  private emitAcc = 0;

  constructor(private w: number, private h: number, count = 36) {
    for (let i = 0; i < count; i++) this.twinkles.push(this.spawnTwinkle(Math.random() * h));
  }

  private spawnTwinkle(y: number): Twinkle {
    return { x: Math.random() * this.w, y, hue: pick(), phase: Math.random() * Math.PI * 2, size: Math.random() < 0.3 ? 2 : 1, speed: 3 + Math.random() * 4 };
  }

  // px/py are Cordelia's feet in WORLD space; the trail lingers where she was.
  update(dt: number, px: number, py: number) {
    for (const t of this.twinkles) {
      t.y -= 7 * dt; // drift gently upward
      if (t.y < -2) Object.assign(t, this.spawnTwinkle(this.h + 2));
    }
    this.emitAcc += dt;
    if (this.emitAcc >= EMIT_EVERY) {
      this.emitAcc = 0;
      this.trail.push({ x: px + (Math.random() * 12 - 6), y: py - 8 + (Math.random() * 12 - 6), life: TRAIL_LIFE, hue: pick() });
    }
    for (const s of this.trail) s.life -= dt;
    if (this.trail.length) this.trail = this.trail.filter((s) => s.life > 0);
  }

  // Drawn in screen space (after the world transform is restored). cameraY maps
  // the world-space trail onto the screen. HUD is drawn after this, so it stays
  // crisp on top.
  draw(ctx: CanvasRenderingContext2D, elapsed: number, cameraY: number) {
    for (const s of this.trail) {
      const sy = s.y - cameraY;
      if (sy < -2 || sy > this.h + 2) continue;
      ctx.globalAlpha = (s.life / TRAIL_LIFE) * 0.85;
      ctx.fillStyle = s.hue;
      ctx.fillRect(Math.round(s.x), Math.round(sy), 2, 2);
    }
    for (const t of this.twinkles) {
      const a = (Math.sin(elapsed * t.speed + t.phase) + 1) / 2;
      if (a < 0.15) continue;
      ctx.globalAlpha = a * 0.7;
      ctx.fillStyle = t.hue;
      const x = Math.round(t.x);
      const y = Math.round(t.y);
      ctx.fillRect(x, y, t.size, t.size);
      // bigger twinkles get a wee four-point sparkle at their brightest
      if (t.size > 1 && a > 0.6) {
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + t.size, y, 1, 1);
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + t.size, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
