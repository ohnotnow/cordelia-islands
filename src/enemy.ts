import { TILE, WIDTH, solidAtPx } from "./level";
import { RAINBOW, type Rainbow } from "./rainbow";
import {
  ROOMBA_W,
  ROOMBA_H,
  SPIDER_W,
  SPIDER_H,
  BALL_W,
  BALL_H,
  type EnemyFrames,
} from "./sprites";

export type EnemyKind = "roomba" | "spider" | "ball";
export type EnemySprites = Record<EnemyKind, EnemyFrames>;

const ROOMBA_SPEED = 30;
const BALL_SPEED = 40;
const BALL_BOUNCE = 240; // sqrt(2 * gravity * 32px): a consistent ~2-tile apex
const GRAVITY = 900;
const SPIDER_MID = 27; // thread oscillation: anchor + MID +/- SWING
const SPIDER_SWING = 17;
const SPIDER_SPEED = 1.2; // radians/s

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

const DIMS: Record<EnemyKind, { w: number; h: number; halfW: number }> = {
  roomba: { w: ROOMBA_W, h: ROOMBA_H, halfW: 7 },
  spider: { w: SPIDER_W, h: SPIDER_H, halfW: 5 },
  ball: { w: BALL_W, h: BALL_H, halfW: 4 },
};

export class Enemy {
  x: number; // centre
  y: number; // feet / bottom
  kind: EnemyKind;
  dir: 1 | -1 = -1;
  vy = 0; // balls only
  anchorY = 0; // spiders only: underside of the platform the thread hangs from
  phase: number;
  animTime = 0;
  poofTime: number | null = null;

  constructor(x: number, y: number, kind: EnemyKind = "roomba", anchorY = 0) {
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.anchorY = anchorY;
    this.phase = x * 0.05;
  }

  get halfW(): number {
    return DIMS[this.kind].halfW;
  }

  get height(): number {
    return DIMS[this.kind].h;
  }

  get alive(): boolean {
    return this.poofTime === null;
  }

  get gone(): boolean {
    return this.poofTime !== null && this.poofTime > POOF_TIME;
  }

  // Returns how the enemy died this frame ("fire" | "collapse"), or null.
  update(dt: number, rainbows: Rainbow[]): "fire" | "collapse" | null {
    this.animTime += dt;
    if (!this.alive) {
      this.poofTime! += dt;
      return null;
    }

    if (this.kind === "roomba") this.patrol(dt);
    else if (this.kind === "spider") this.dangle();
    else this.bounce(dt);

    const killer = this.killingRainbow(rainbows);
    if (killer) {
      this.poofTime = 0;
      return killer.collapsing ? "collapse" : "fire";
    }
    return null;
  }

  // Roomba: walk, turn at walls and platform edges.
  private patrol(dt: number) {
    const nx = this.x + this.dir * ROOMBA_SPEED * dt;
    const ahead = nx + this.dir * this.halfW;
    const wallAhead = solidAtPx(ahead, this.y - this.height / 2);
    const groundAhead = solidAtPx(ahead, this.y + 1);
    if (wallAhead || !groundAhead) {
      this.dir = this.dir === 1 ? -1 : 1;
    } else {
      this.x = nx;
    }
  }

  // Spider: ride the silk thread up and down beneath the anchor.
  private dangle() {
    this.y = this.anchorY + SPIDER_MID + SPIDER_SWING * Math.sin(SPIDER_SPEED * this.animTime + this.phase);
  }

  // Ball: perpetual bouncing with a consistent apex; reverses at level edges.
  private bounce(dt: number) {
    this.x += this.dir * BALL_SPEED * dt;
    if (this.x < 8) {
      this.x = 8;
      this.dir = 1;
    } else if (this.x > WIDTH - 8) {
      this.x = WIDTH - 8;
      this.dir = -1;
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, 330);
    const ny = this.y + this.vy * dt;
    if (this.vy > 0) {
      const firstRow = Math.ceil(this.y / TILE);
      const lastRow = Math.floor(ny / TILE);
      for (let row = firstRow; row <= lastRow; row++) {
        const top = row * TILE;
        if (solidAtPx(this.x, top + 1)) {
          this.y = top;
          this.vy = -BALL_BOUNCE;
          return;
        }
      }
    }
    this.y = ny;
  }

  // Two things kill: the materialising part of a rainbow being fired, and a
  // collapsing ring falling through us. A standing arch is scenery.
  private killingRainbow(rainbows: Rainbow[]): Rainbow | null {
    for (const rainbow of rainbows) {
      if (rainbow.collapsing) {
        if (this.overlapsBand(rainbow)) return rainbow;
        continue;
      }
      if (rainbow.age >= KILL_WINDOW) continue;

      const span = RAINBOW.RADIUS * 2;
      const reach = span * Math.min(rainbow.age / RAINBOW.GROW, 1);
      const withinSweep =
        rainbow.dir > 0 ? this.x <= rainbow.x0 + reach : this.x >= rainbow.x0 + span - reach;
      if (withinSweep && this.overlapsBand(rainbow)) return rainbow;
    }
    return null;
  }

  private overlapsBand(rainbow: Rainbow): boolean {
    const surface = rainbow.surfaceAt(this.x);
    if (surface === null) return false;
    const dx = Math.abs(this.x - rainbow.cx);
    const bandBottom = dx >= RAINBOW.RADIUS - 10 ? rainbow.y0 : surface + 10;
    return this.y >= surface && this.y - this.height <= bandBottom;
  }

  draw(ctx: CanvasRenderingContext2D, sprites: EnemySprites) {
    if (this.alive) {
      if (this.kind === "spider") {
        // The silk thread, from the platform underside to her back.
        ctx.fillStyle = "rgba(244, 246, 255, 0.7)";
        ctx.fillRect(Math.round(this.x), this.anchorY, 1, Math.round(this.y - this.height - this.anchorY));
      }
      const dims = DIMS[this.kind];
      const set = this.dir > 0 ? sprites[this.kind].right : sprites[this.kind].left;
      const frame = set[Math.floor(this.animTime * 6) % set.length]!;
      ctx.drawImage(frame, Math.round(this.x - dims.w / 2), Math.round(this.y - dims.h));
      return;
    }
    // Poof: a ring of sparkles flying outward.
    const t = this.poofTime!;
    const radius = 4 + t * 50;
    for (const [i, [dx, dy]] of POOF_DIRS.entries()) {
      ctx.fillStyle = POOF_COLOURS[i % POOF_COLOURS.length]!;
      ctx.fillRect(
        Math.round(this.x + dx * radius),
        Math.round(this.y - this.height / 2 + dy * radius),
        2,
        2,
      );
    }
  }
}
