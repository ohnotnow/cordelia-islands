// The rainbow: fired forward as an arch, sweeps into existence, then stands
// as a one-way platform until it expires (blinking as a warning first).
//
// Shape: a half-annulus (half ring) — the original's 'n' silhouette, with
// vertical sides and feet sitting flat on the base line. Drawn per-column
// with circle maths rather than ctx.arc(), which anti-aliases and fights
// the pixel-art look.

export const RAINBOW = {
  RADIUS: 28, // outer radius; the arch spans 2 * RADIUS
  GROW: 0.15, // seconds to sweep into existence
  LIFE: 6, // seconds until it vanishes
  BLINK: 1.0, // final seconds spent flickering
};

const BANDS = ["#ff4747", "#ff9a2e", "#ffe23e", "#3ed06b", "#3b8bff"];
const BAND_THICKNESS = 2;
const SPAN = RAINBOW.RADIUS * 2;

const COLLAPSE_SPEED = 260; // px/s the ring falls once it gives way
const BREAK_DELAY = 0.45; // grace after a stomp — long enough for a second jump

export class Rainbow {
  x0: number; // left edge
  y0: number; // base line the feet sit on
  dir: 1 | -1;
  age = 0;
  collapsing = false;
  breakTimer: number | null = null; // ticking down after a stomp

  constructor(frontX: number, footY: number, dir: 1 | -1) {
    this.dir = dir;
    this.x0 = dir > 0 ? frontX : frontX - SPAN;
    this.y0 = footY;
  }

  get cx(): number {
    return this.x0 + RAINBOW.RADIUS;
  }

  update(dt: number) {
    if (this.collapsing) {
      this.y0 += COLLAPSE_SPEED * dt; // the ring just falls
      return;
    }
    if (this.breakTimer !== null) {
      // Breaking: still standable, shaking, about to give way. Age freezes —
      // a stomp commits the rainbow to falling, not fading.
      this.breakTimer -= dt;
      if (this.breakTimer <= 0) this.collapsing = true;
      return;
    }
    this.age += dt;
  }

  // Stomped from above: hold for a grace beat (time enough to jump off the
  // top, as the arcade allowed), then fall out of the sky.
  stomp() {
    if (this.breakTimer === null && !this.collapsing) this.breakTimer = BREAK_DELAY;
  }

  get solid(): boolean {
    return !this.collapsing && this.age >= RAINBOW.GROW && this.age < RAINBOW.LIFE;
  }

  get dead(): boolean {
    return !this.collapsing && this.age >= RAINBOW.LIFE;
  }

  // A collapsing ring is removed once its crown has fallen past this line.
  fallenPast(y: number): boolean {
    return this.collapsing && this.y0 - RAINBOW.RADIUS > y;
  }

  // Top of the ring at a given x, or null if x is off the arch. The outer
  // circle is the standing surface; near the ends it plunges to the base,
  // which lets the player walk up onto a grounded arch like a wee hill.
  surfaceAt(x: number): number | null {
    const dx = x - this.cx;
    if (Math.abs(dx) > RAINBOW.RADIUS) return null;
    return this.y0 - Math.sqrt(RAINBOW.RADIUS * RAINBOW.RADIUS - dx * dx);
  }

  draw(ctx: CanvasRenderingContext2D) {
    const blinking =
      !this.collapsing && this.breakTimer === null && this.age > RAINBOW.LIFE - RAINBOW.BLINK;
    if (blinking && Math.floor(this.age * 14) % 2 === 0) return;

    // A breaking rainbow judders side to side as a warning.
    const shake = this.breakTimer !== null ? (Math.floor(this.breakTimer * 30) % 2 === 0 ? 1 : -1) : 0;

    // While growing, only the swept-out portion exists (from the firing side).
    const grown = Math.min(this.age / RAINBOW.GROW, 1);
    const from = this.dir > 0 ? 0 : Math.round(SPAN * (1 - grown));
    const to = this.dir > 0 ? Math.round(SPAN * grown) : SPAN;

    for (let i = from; i < to; i++) {
      const dx = i + 0.5 - RAINBOW.RADIUS; // column centre, relative to cx
      for (let b = 0; b < BANDS.length; b++) {
        const outer = RAINBOW.RADIUS - b * BAND_THICKNESS;
        const inner = outer - BAND_THICKNESS;
        if (Math.abs(dx) >= outer) continue;
        const top = this.y0 - Math.sqrt(outer * outer - dx * dx);
        // Below the band's inner circle the column is either the next band
        // (nearer the crown) or, out in the feet, solid colour to the base.
        const bottom =
          Math.abs(dx) < inner ? this.y0 - Math.sqrt(inner * inner - dx * dx) : this.y0;
        const height = Math.round(bottom) - Math.round(top);
        if (height <= 0) continue;
        ctx.fillStyle = BANDS[b]!;
        ctx.fillRect(this.x0 + i + shake, Math.round(top), 1, height);
      }
    }

    // A wee sparkle on the leading tip while it sweeps out.
    if (grown < 1) {
      const tipX = this.x0 + (this.dir > 0 ? to : from);
      const tipY = this.surfaceAt(Math.min(Math.max(tipX, this.x0), this.x0 + SPAN));
      if (tipY !== null) {
        ctx.fillStyle = "#ffe23e";
        ctx.fillRect(tipX - 1, Math.round(tipY) + 2, 3, 3);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(tipX, Math.round(tipY) + 3, 1, 1);
      }
    }
  }
}
