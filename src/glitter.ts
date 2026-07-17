// Kitsch glitter, in two intensities.
//
// FABULOUS (the default): a capped field of twinkling sparkles drifting up the
// screen, plus a rainbow sparkle trail chasing Cordelia. Small, sparse, semi-
// transparent — fabulous shimmer that never buries the gameplay.
//
// MEGA FABULOUS: the drag-ball spectacular on top — a pulsing rainbow disco
// wash, sweeping disco-ball rays, a rainbow halo orbiting Cordelia, floating
// hearts, and turbo-charged sparkles. Everything stays translucent and AROUND
// the action so you can still see to play (legibility is not negotiable).
//
// All pure canvas primitives — no assets, no ctx.arc (dots, not curves).

const HUES = ["#ff4747", "#ff9a2e", "#ffe23e", "#3ed06b", "#3b8bff", "#b06bf0", "#ffffff", "#f5a8c4"];
const pick = () => HUES[(Math.random() * HUES.length) | 0]!;
const wheel = (t: number) => `hsl(${Math.floor(t) % 360}, 95%, 62%)`;

type Twinkle = { x: number; y: number; hue: string; phase: number; size: number; speed: number };
type Spark = { x: number; y: number; life: number; hue: string }; // world-space, trails Cordelia
type Heart = { x: number; y: number; vy: number; drift: number; hue: string; size: number };

const TRAIL_LIFE = 0.6;

export class Glitter {
  private twinkles: Twinkle[] = [];
  private trail: Spark[] = [];
  private hearts: Heart[] = [];
  private emitAcc = 0;
  private px = 0; // Cordelia's feet, world space (for the mega halo)
  private py = 0;

  constructor(private w: number, private h: number, count = 40) {
    for (let i = 0; i < count; i++) this.twinkles.push(this.spawnTwinkle(Math.random() * h));
  }

  private spawnTwinkle(y: number): Twinkle {
    return { x: Math.random() * this.w, y, hue: pick(), phase: Math.random() * Math.PI * 2, size: Math.random() < 0.35 ? 2 : 1, speed: 3 + Math.random() * 4 };
  }

  private spawnHeart(): Heart {
    return { x: Math.random() * this.w, y: this.h + 6, vy: 18 + Math.random() * 26, drift: (Math.random() - 0.5) * 24, hue: pick(), size: 4 + ((Math.random() * 3) | 0) };
  }

  update(dt: number, px: number, py: number, mega: boolean) {
    this.px = px;
    this.py = py;

    const emitEvery = mega ? 0.015 : 0.04; // mega leaves a thicker trail
    for (const t of this.twinkles) {
      t.y -= (mega ? 12 : 7) * dt; // mega sparkles rush upward
      if (t.y < -2) Object.assign(t, this.spawnTwinkle(this.h + 2));
    }
    this.emitAcc += dt;
    if (this.emitAcc >= emitEvery) {
      this.emitAcc = 0;
      const spread = mega ? 20 : 12;
      this.trail.push({ x: px + (Math.random() - 0.5) * spread, y: py - 8 + (Math.random() - 0.5) * spread, life: TRAIL_LIFE, hue: pick() });
    }
    for (const s of this.trail) s.life -= dt;
    if (this.trail.length) this.trail = this.trail.filter((s) => s.life > 0);

    if (mega) {
      while (this.hearts.length < 18) this.hearts.push(this.spawnHeart());
      for (const hrt of this.hearts) {
        hrt.y -= hrt.vy * dt;
        hrt.x += hrt.drift * dt;
        if (hrt.y < -8) Object.assign(hrt, this.spawnHeart());
      }
    }
  }

  // Screen-space pass (after the world transform is restored, before the HUD).
  draw(ctx: CanvasRenderingContext2D, elapsed: number, cameraY: number, mega: boolean) {
    if (mega) {
      this.drawDiscoWash(ctx, elapsed);
      this.drawDiscoRays(ctx, elapsed);
      this.drawHalo(ctx, elapsed, cameraY);
      this.drawHearts(ctx);
    }

    // sparkle trail
    for (const s of this.trail) {
      const sy = s.y - cameraY;
      if (sy < -2 || sy > this.h + 2) continue;
      ctx.globalAlpha = (s.life / TRAIL_LIFE) * (mega ? 1 : 0.85);
      ctx.fillStyle = s.hue;
      const sz = mega ? 4 : 2;
      ctx.fillRect(Math.round(s.x), Math.round(sy), sz, sz);
    }

    // twinkle field
    for (const t of this.twinkles) {
      const a = (Math.sin(elapsed * t.speed + t.phase) + 1) / 2;
      if (a < 0.15) continue;
      ctx.globalAlpha = a * (mega ? 0.95 : 0.7);
      ctx.fillStyle = t.hue;
      const x = Math.round(t.x);
      const y = Math.round(t.y);
      const size = mega ? t.size + 2 : t.size;
      ctx.fillRect(x, y, size, size);
      if ((size > 1 && a > 0.6) || mega) {
        // four-point sparkle
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + size, y, 1, 1);
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + size, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  // A subtle full-screen rainbow gradient washing the dancefloor, hue-cycling.
  private drawDiscoWash(ctx: CanvasRenderingContext2D, elapsed: number) {
    const g = ctx.createLinearGradient(0, 0, this.w, this.h);
    const base = elapsed * 70;
    for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, wheel(base + i * 72));
    ctx.globalAlpha = 0.1 + 0.03 * (0.5 + 0.5 * Math.sin(elapsed * 2)); // breathes 0.10-0.13, still readable
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalAlpha = 1;
  }

  // Sweeping beams from a wee disco ball at the top-centre.
  private drawDiscoRays(ctx: CanvasRenderingContext2D, elapsed: number) {
    const cx = this.w / 2;
    const cy = 6;
    const beams = 11;
    const len = this.h + 40;
    ctx.globalAlpha = 0.075;
    for (let i = 0; i < beams; i++) {
      const ang = (i / beams) * Math.PI * 2 + elapsed * 0.5;
      ctx.fillStyle = wheel(elapsed * 90 + i * 45);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - 0.06) * len, cy + Math.sin(ang - 0.06) * len);
      ctx.lineTo(cx + Math.cos(ang + 0.06) * len, cy + Math.sin(ang + 0.06) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // the ball itself: a wee checked nub
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 6; x++) {
        ctx.fillStyle = (x + y) % 2 ? "#cfd6ff" : "#8b93c8";
        ctx.fillRect(cx - 3 + x, cy - 2 + y, 1, 1);
      }
  }

  // Two counter-rotating rings of sparkle dots orbiting Cordelia, pulsing and
  // hue-cycling — a wee whirl of fabulousness around her.
  private drawHalo(ctx: CanvasRenderingContext2D, elapsed: number, cameraY: number) {
    const sx = this.px;
    const sy = this.py - 12 - cameraY;
    if (sy < -20 || sy > this.h + 20) return;
    ctx.globalAlpha = 0.85;
    // outer ring
    const outer = 20;
    for (let i = 0; i < outer; i++) {
      const ang = (i / outer) * Math.PI * 2 + elapsed * 2;
      const r = 26 + Math.sin(elapsed * 4) * 5;
      ctx.fillStyle = wheel(elapsed * 120 + i * (360 / outer));
      ctx.fillRect(Math.round(sx + Math.cos(ang) * r), Math.round(sy + Math.sin(ang) * r * 0.8), 2, 2);
    }
    // inner ring, spinning the other way
    const inner = 12;
    for (let i = 0; i < inner; i++) {
      const ang = (i / inner) * Math.PI * 2 - elapsed * 3;
      const r = 14 + Math.cos(elapsed * 5) * 3;
      ctx.fillStyle = wheel(elapsed * 160 + i * (360 / inner) + 180);
      ctx.fillRect(Math.round(sx + Math.cos(ang) * r), Math.round(sy + Math.sin(ang) * r * 0.8), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  private drawHearts(ctx: CanvasRenderingContext2D) {
    for (const hrt of this.hearts) {
      const x = Math.round(hrt.x);
      const y = Math.round(hrt.y);
      const s = hrt.size;
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = hrt.hue;
      // two bumps + body + point — a wee pixel heart
      ctx.fillRect(x, y, s, s);
      ctx.fillRect(x + s + 1, y, s, s);
      ctx.fillRect(x, y + s - 1, s * 2 + 1, s);
      ctx.fillRect(x + Math.floor(s / 2), y + s * 2 - 1, s + 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}
