import { solidAtPx } from "./level";
import { RAINBOW, type Rainbow } from "./rainbow";
import { ROOMBA_W, ROOMBA_H, type EnemyFrames } from "./sprites";

const SPEED = 30;
const HALF_W = 7;
const HEIGHT = 9; // flat wee thing
const KILL_WINDOW = RAINBOW.GROW + 0.2; // a rainbow only kills while being fired
const POOF_TIME = 0.3;
const POOF_DIRS = [
  [1, 0],
  [0.7, 0.7],
  [0, 1],
  [-0.7, 0.7],
  [-1, 0],
  [-0.7, -0.7],
  [0, -1],
  [0.7, -0.7],
] as const;
const POOF_COLOURS = ["#ffe23e", "#ffffff", "#f5a8c4"];

export class Enemy {
  x: number; // centre
  y: number; // feet
  dir: 1 | -1 = -1;
  animTime = 0;
  poofTime: number | null = null;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  get alive(): boolean {
    return this.poofTime === null;
  }

  get gone(): boolean {
    return this.poofTime !== null && this.poofTime > POOF_TIME;
  }

  update(dt: number, rainbows: Rainbow[]) {
    this.animTime += dt;
    if (!this.alive) {
      this.poofTime! += dt;
      return;
    }

    // Patrol: walk, turn at walls and platform edges.
    const nx = this.x + this.dir * SPEED * dt;
    const ahead = nx + this.dir * HALF_W;
    const wallAhead = solidAtPx(ahead, this.y - HEIGHT / 2);
    const groundAhead = solidAtPx(ahead, this.y + 1);
    if (wallAhead || !groundAhead) {
      this.dir = this.dir === 1 ? -1 : 1;
    } else {
      this.x = nx;
    }

    if (this.hitByRainbow(rainbows)) this.poofTime = 0;
  }

  // Two things kill: the materialising part of a rainbow being fired, and a
  // collapsing ring falling through us. A standing arch is scenery, and the
  // overhead crown arcs harmlessly over a floor-level enemy — the band
  // itself (or a foot, which runs to the base line) has to touch it.
  private hitByRainbow(rainbows: Rainbow[]): boolean {
    for (const rainbow of rainbows) {
      if (rainbow.collapsing) {
        if (this.overlapsBand(rainbow)) return true;
        continue;
      }
      if (rainbow.age >= KILL_WINDOW) continue;

      const span = RAINBOW.RADIUS * 2;
      const reach = span * Math.min(rainbow.age / RAINBOW.GROW, 1);
      const withinSweep =
        rainbow.dir > 0 ? this.x <= rainbow.x0 + reach : this.x >= rainbow.x0 + span - reach;
      if (withinSweep && this.overlapsBand(rainbow)) return true;
    }
    return false;
  }

  private overlapsBand(rainbow: Rainbow): boolean {
    const surface = rainbow.surfaceAt(this.x);
    if (surface === null) return false;
    const dx = Math.abs(this.x - rainbow.cx);
    const bandBottom = dx >= RAINBOW.RADIUS - 10 ? rainbow.y0 : surface + 10;
    return this.y >= surface && this.y - HEIGHT <= bandBottom;
  }

  draw(ctx: CanvasRenderingContext2D, frames: EnemyFrames) {
    if (this.alive) {
      const set = this.dir > 0 ? frames.right : frames.left;
      const frame = set[Math.floor(this.animTime * 6) % set.length]!;
      ctx.drawImage(frame, Math.round(this.x - ROOMBA_W / 2), Math.round(this.y - ROOMBA_H));
      return;
    }
    // Poof: a ring of sparkles flying outward.
    const t = this.poofTime!;
    const radius = 4 + t * 50;
    for (const [i, [dx, dy]] of POOF_DIRS.entries()) {
      ctx.fillStyle = POOF_COLOURS[i % POOF_COLOURS.length]!;
      ctx.fillRect(
        Math.round(this.x + dx * radius),
        Math.round(this.y - HEIGHT / 2 + dy * radius),
        2,
        2,
      );
    }
  }
}
