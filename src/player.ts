import { TILE, WIDTH, solidAtPx } from "./level";
import type { InputState } from "./input";
import type { Rainbow } from "./rainbow";

const SPEED = 85; // px/s walk speed
const GRAVITY = 900;
const JUMP_V = -262; // reaches ~2.2 tiles
const JUMP_CUT = -110; // releasing jump early caps upward speed
const MAX_FALL = 330;
const HALF_W = 6; // collision half-width
const HEIGHT = 14; // collision height (forgiving; the sprite is bigger)
const COLLAPSE_VY = 120; // land harder than this on a rainbow and it starts to break
const SUPPORT_TOLERANCE = 6; // how far the ground can fall away before we do
const STEP_UP = 12; // how high a rainbow surface can rise per step and keep us
// attached — big enough to walk up onto an arch's near-vertical feet, and to
// step from one arch onto the foot of a fresh one fired from atop it

type Support = { y: number; rainbow: Rainbow | null };

export class Player {
  x: number; // centre
  y: number; // feet
  vy = 0;
  dir: 1 | -1 = 1;
  grounded = false;
  onRainbow: Rainbow | null = null;
  moving = false;
  animTime = 0;
  fireCooldown = 0;
  invulnTime = 0; // post-hit mercy; ticks down here, awarded by main

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(dt: number, input: InputState, rainbows: Rainbow[]) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.invulnTime = Math.max(0, this.invulnTime - dt);

    // --- horizontal ---
    let vx = 0;
    if (input.left) {
      vx -= SPEED;
      this.dir = -1;
    }
    if (input.right) {
      vx += SPEED;
      this.dir = 1;
    }
    this.moving = vx !== 0;
    this.animTime = this.moving ? this.animTime + dt : 0;

    if (vx !== 0) {
      // Platforms are one-way, arcade rules: they only ever catch her from
      // above. No side collision, no head bumps — just the level edges.
      const nx = this.x + vx * dt;
      this.x = Math.min(Math.max(nx, HALF_W), WIDTH - HALF_W);
    }

    // --- vertical ---
    if (this.grounded) {
      const support = this.findSupport(rainbows);
      if (support) {
        this.y = support.y; // follow the ground (tile tops, rainbow arcs)
        this.onRainbow = support.rainbow;
      } else {
        this.grounded = false;
        this.onRainbow = null;
      }
    }

    if (this.grounded && input.jumpPressed) {
      this.vy = JUMP_V;
      this.grounded = false;
      this.onRainbow = null;
    }

    if (!this.grounded) {
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
      if (!input.jumpHeld && this.vy < JUMP_CUT) this.vy = JUMP_CUT;

      let ny = this.y + this.vy * dt;

      // Rising passes freely through platforms (one-way, arcade rules).
      if (this.vy >= 0) {
        // falling: land on the highest tile top or rainbow arc we cross
        let landY: number | null = null;
        let landRainbow: Rainbow | null = null;

        const firstRow = Math.ceil(this.y / TILE);
        const lastRow = Math.floor(ny / TILE);
        for (let row = firstRow; row <= lastRow; row++) {
          const top = row * TILE;
          if (solidAtPx(this.x - HALF_W + 1, top + 1) || solidAtPx(this.x + HALF_W - 1, top + 1)) {
            landY = top;
            break;
          }
        }

        for (const rainbow of rainbows) {
          if (!rainbow.solid) continue;
          const surface = rainbow.surfaceAt(this.x);
          if (surface === null) continue;
          // "+3": generous landings — if her paws are a whisker below the
          // surface as she crosses it, snap up rather than sliding through
          // the wedge beside a rainbow's foot.
          if (this.y <= surface + 3 && ny >= surface && (landY === null || surface < landY)) {
            landY = surface;
            landRainbow = rainbow;
          }
        }

        if (landY !== null) {
          // A hard airborne landing on a rainbow arms it: it stays standable
          // for a grace beat (time for a second jump off the top), then
          // falls. Walking onto an arch never comes through here — that's
          // findSupport — so strolling across is always safe.
          if (landRainbow && this.vy > COLLAPSE_VY) landRainbow.stomp();
          ny = landY;
          this.vy = 0;
          this.grounded = true;
          this.onRainbow = landRainbow;
        }
      }

      this.y = ny;
    }
  }

  // What is under our feet right now? Every surface competes — rainbow arcs
  // and exposed tile tops — and the highest eligible one wins. That way,
  // walking an arch that dips below a platform top steps her off onto the
  // platform instead of following the arch down through the bricks.
  private findSupport(rainbows: Rainbow[]): Support | null {
    let best: Support | null = null;
    const consider = (y: number, rainbow: Rainbow | null) => {
      if (this.y - y <= STEP_UP && y - this.y <= SUPPORT_TOLERANCE) {
        if (!best || y < best.y) best = { y, rainbow };
      }
    };

    for (const rainbow of rainbows) {
      if (!rainbow.solid) continue;
      const surface = rainbow.surfaceAt(this.x);
      if (surface !== null) consider(surface, rainbow);
    }

    // Exposed tile tops within reach of her feet. "Exposed" keeps internal
    // boundaries of thick walls (like the two-tile floor) from counting.
    const firstRow = Math.floor((this.y - STEP_UP) / TILE);
    const lastRow = Math.floor((this.y + SUPPORT_TOLERANCE) / TILE);
    const left = this.x - HALF_W + 1;
    const right = this.x + HALF_W - 1;
    for (let row = firstRow; row <= lastRow; row++) {
      const top = row * TILE;
      if (this.y - top > STEP_UP || top - this.y > SUPPORT_TOLERANCE) continue;
      const solidBelow = solidAtPx(left, top + 1) || solidAtPx(right, top + 1);
      const exposed = !solidAtPx(left, top - 1) && !solidAtPx(right, top - 1);
      if (solidBelow && exposed) consider(top, null);
    }

    return best;
  }

  get canFire(): boolean {
    return this.fireCooldown <= 0;
  }

  frameName(): string {
    if (!this.grounded) return "jump";
    if (this.moving) return Math.floor(this.animTime * 10) % 2 === 0 ? "run1" : "run2";
    return "stand";
  }
}
