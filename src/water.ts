// The rising water hazard: a slow, constant creep up from the bottom of each
// island (deliberately gentle — a background menace, not a chase), which
// drowns Cordelia (a lost life) if her feet go under the surface. A calm beat
// at the start, then a steady rise; reaching the summit freezes it for that
// island. World-space, so it scrolls with the camera; themeable via the
// level's Theme.water colour. Tuning knobs are the three consts below.

import { WIDTH, VIEW_H } from "./level";

const START_DELAY = 4; // seconds of calm at island load before the tide stirs
const RISE = 5; // px/s, CONSTANT — a slow, predictable creep, never a sudden sprint
const START_BUFFER = 48; // start the tide this far BELOW the floor, for a longer grace

export class Water {
  surfaceY: number; // world Y of the water top (smaller = higher up)
  private t = 0; // seconds since this island loaded

  constructor(startY: number) {
    this.surfaceY = startY;
  }

  // Called on every level load: park the surface a touch below the floor.
  reset(floorY: number) {
    this.surfaceY = floorY + START_BUFFER;
    this.t = 0;
  }

  // Rise at a constant creep, unless frozen (the summit has been reached).
  update(dt: number, frozen: boolean) {
    if (frozen) return;
    this.t += dt;
    if (this.t < START_DELAY) return; // a calm beat before the tide stirs
    this.surfaceY -= RISE * dt;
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
