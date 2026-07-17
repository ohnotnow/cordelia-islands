// The rising water hazard: creeps up from the bottom of each island, gentle
// at first then accelerating the longer you dawdle, and drowns Cordelia (a
// lost life) if her feet go under the surface. Reaching the summit freezes it
// for that island — beat the climb before the tide beats you. World-space, so
// it scrolls with the camera; themeable via the level's Theme.water colour.

import { WIDTH, VIEW_H } from "./level";

const BASE_RISE = 7; // px/s at the moment an island loads
const ACCEL = 1.4; // px/s^2 — the tide speeds up the longer you linger

export class Water {
  surfaceY: number; // world Y of the water top (smaller = higher up)
  private t = 0; // seconds since this island loaded

  constructor(startY: number) {
    this.surfaceY = startY;
  }

  // Called on every level load: park the surface back at the island floor.
  reset(startY: number) {
    this.surfaceY = startY;
    this.t = 0;
  }

  // Rise, unless frozen (the island has been cleared at the summit).
  update(dt: number, frozen: boolean) {
    if (frozen) return;
    this.t += dt;
    this.surfaceY -= (BASE_RISE + ACCEL * this.t) * dt;
  }

  // Are these feet under the surface?
  submerged(feetY: number): boolean {
    return feetY >= this.surfaceY;
  }

  // Filled in world space (the caller has already translated by -cameraY), so
  // it only paints from the surface down to the bottom of the current view.
  draw(ctx: CanvasRenderingContext2D, colour: string, cameraY: number, elapsed: number) {
    const top = this.surfaceY;
    const bottom = cameraY + VIEW_H;
    if (top >= bottom) return; // still below the visible window

    ctx.fillStyle = colour;
    ctx.fillRect(0, top, WIDTH, bottom - top + 2);

    // A wee animated wave crest riding the surface (1-2px shimmer).
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    for (let x = 0; x < WIDTH; x += 2) {
      const wy = Math.round(top + Math.sin(elapsed * 3 + x * 0.25) * 1.5);
      ctx.fillRect(x, wy, 2, 1);
    }
  }
}
