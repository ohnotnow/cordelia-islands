// The Bonnie Cordelia's trip: a Minter-dream render pipeline, gated to the
// secret island (main.ts routes the world draw through here only when
// onSecret). The five real islands never touch this code.
//
// The chain, all plain Canvas 2D on 320×240 offscreens — no WebGL, no
// filters, no getImageData in the hot path:
//
//   world frame → FEEDBACK (afterimage: the present bleeds into the past)
//              → R/G/B channel tints (multiply) → recombined additively with
//                oscillating offsets (chromatic wobble)
//              → drawn to screen in horizontal strips, each nudged by a sine
//                (the whole screen breathes)
//              → scanlines, vignette, grain, flicker, rare glitch bands.
//
// Intensity ramps with height climbed and time on the level, then a slow
// surge wave rides on top so the peaks are moments, not a constant wall —
// she must stay readable enough to climb (legibility is not negotiable).

const STRIP_H = 2; // warp granularity: 2px strips = 120 draws, cheap

function makeLayer(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = c.getContext("2d")!;
  cx.imageSmoothingEnabled = false;
  return [c, cx];
}

export class Trippy {
  private world: HTMLCanvasElement; // main.ts draws each frame's world here
  private worldCtx: CanvasRenderingContext2D;
  private feedback: HTMLCanvasElement; // the screen remembers
  private feedbackCtx: CanvasRenderingContext2D;
  private channels: [HTMLCanvasElement, CanvasRenderingContext2D][]; // R, G, B
  private composed: HTMLCanvasElement;
  private composedCtx: CanvasRenderingContext2D;
  private scanlines: HTMLCanvasElement; // static overlays, built once
  private vignette: HTMLCanvasElement;
  private timeBase: number | null = null; // elapsed at level entry, set on first draw

  constructor(private w: number, private h: number) {
    [this.world, this.worldCtx] = makeLayer(w, h);
    [this.feedback, this.feedbackCtx] = makeLayer(w, h);
    this.channels = [makeLayer(w, h), makeLayer(w, h), makeLayer(w, h)];
    [this.composed, this.composedCtx] = makeLayer(w, h);

    const [scan, scanCtx] = makeLayer(w, h);
    scanCtx.fillStyle = "#000";
    for (let y = 0; y < h; y += 3) scanCtx.fillRect(0, y, w, 1);
    this.scanlines = scan;

    // Slightly off-centre, per the playbook — symmetric vignettes read too clean.
    const [vig, vigCtx] = makeLayer(w, h);
    const g = vigCtx.createRadialGradient(w / 2 + 8, h / 2 - 6, h * 0.3, w / 2 + 8, h / 2 - 6, h * 0.85);
    g.addColorStop(0, "rgba(5, 4, 10, 0)");
    g.addColorStop(1, "rgba(5, 4, 10, 0.6)");
    vigCtx.fillStyle = g;
    vigCtx.fillRect(0, 0, w, h);
    this.vignette = vig;
  }

  // Fresh dream: forget the past (clear the feedback) and restart the ramp.
  reset() {
    this.feedbackCtx.globalAlpha = 1;
    this.feedbackCtx.globalCompositeOperation = "source-over";
    this.feedbackCtx.fillStyle = "#0d0b14";
    this.feedbackCtx.fillRect(0, 0, this.w, this.h);
    this.timeBase = null;
  }

  // main.ts draws the world (camera transform and all) into this instead of
  // the screen, then calls draw() to composite the trip onto the real ctx.
  frame(): CanvasRenderingContext2D {
    this.worldCtx.clearRect(0, 0, this.w, this.h);
    return this.worldCtx;
  }

  // climb: 0 at the island floor, 1 at the summit — the higher she gets, the
  // woozier the dream.
  draw(ctx: CanvasRenderingContext2D, elapsed: number, climb: number) {
    if (this.timeBase === null) this.timeBase = elapsed;
    const t = elapsed - this.timeBase; // seconds inside the dream
    const intensity = Math.min(1, Math.max(climb, t / 40));
    const surge = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9)); // peaks are moments
    const amp = (0.6 + 2 * intensity) * surge;

    // 1. Afterimage: fade the past toward the dream-dark, lay the present
    // over it translucently so ghosts of a moment ago shine through.
    const f = this.feedbackCtx;
    f.globalCompositeOperation = "source-over";
    f.globalAlpha = 1;
    f.fillStyle = `rgba(13, 11, 20, ${0.3 - 0.12 * intensity})`; // higher = longer trails
    f.fillRect(0, 0, this.w, this.h);
    f.globalAlpha = 0.8;
    f.drawImage(this.world, 0, 0);
    f.globalAlpha = 1;

    // 2. Split the feedback into R/G/B and recombine with a wobble. Additive
    // recombination restores full brightness wherever the channels agree, so
    // the image only fringes at edges — readable, but never quite solid.
    const tints = ["#f00", "#0f0", "#00f"];
    for (const [i, [, cc]] of this.channels.entries()) {
      cc.globalCompositeOperation = "source-over";
      cc.fillStyle = tints[i]!;
      cc.fillRect(0, 0, this.w, this.h);
      cc.globalCompositeOperation = "multiply";
      cc.drawImage(this.feedback, 0, 0);
    }
    const co = this.composedCtx;
    co.globalCompositeOperation = "source-over";
    co.fillStyle = "#000";
    co.fillRect(0, 0, this.w, this.h);
    co.globalCompositeOperation = "lighter";
    const rx = Math.round(amp * Math.sin(t * 1.3));
    const bx = Math.round(amp * Math.sin(t * 1.3 + Math.PI)); // blue pulls the other way
    const gy = Math.round(amp * 0.5 * Math.sin(t * 0.7));
    co.drawImage(this.channels[0]![0], rx, 0);
    co.drawImage(this.channels[1]![0], 0, gy);
    co.drawImage(this.channels[2]![0], bx, 0);

    // 3. To the screen in strips, each rolled sideways by a sine — the
    // breathing warp. Base fill first: additive strips over stale pixels glow.
    ctx.fillStyle = "#0a0a12";
    ctx.fillRect(0, 0, this.w, this.h);
    const warpAmp = amp * 0.9;
    for (let y = 0; y < this.h; y += STRIP_H) {
      const dx = Math.round(warpAmp * Math.sin(y * 0.035 + t * 1.1));
      ctx.drawImage(this.composed, 0, y, this.w, STRIP_H, dx, y, this.w, STRIP_H);
    }

    // 4. Rare glitch bands: a couple of slices knocked sideways for a frame.
    if (Math.random() > 0.985) {
      for (let i = 0; i < 2; i++) {
        const gyy = (Math.random() * this.h) | 0;
        const gh = 3 + ((Math.random() * 8) | 0);
        const off = ((Math.random() - 0.5) * 24 * (0.5 + intensity)) | 0;
        ctx.drawImage(this.composed, 0, gyy, this.w, gh, off, gyy, this.w, gh);
      }
    }

    // 5. CRT dressing: scanlines, vignette (breathing slightly), grain as
    // sparse pixel dust (never uniform), and a whisper of flicker.
    ctx.globalAlpha = 0.14;
    ctx.drawImage(this.scanlines, 0, 0);
    ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.4);
    ctx.drawImage(this.vignette, 0, 0);
    ctx.globalAlpha = 1;
    const grains = 50;
    for (let i = 0; i < grains; i++) {
      const gx = (Math.random() * this.w) | 0;
      const gyv = (Math.random() * this.h) | 0;
      ctx.globalAlpha = 0.03 + Math.random() * 0.05;
      ctx.fillStyle = Math.random() < 0.5 ? "#000" : "#fff";
      ctx.fillRect(gx, gyv, Math.random() < 0.2 ? 2 : 1, 1);
    }
    ctx.globalAlpha = 0.02 + 0.02 * Math.random(); // flicker
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalAlpha = 1;
  }
}
