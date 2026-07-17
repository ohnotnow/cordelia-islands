import { attachInput, readInput } from "./input";
import { buildCatFrames, buildDiamond, buildLifeIcon, buildRoombaFrames, CAT_SIZE } from "./sprites";
import { TILE, WIDTH, HEIGHT, VIEW_H, ENEMY_SPAWNS, buildLevelCanvas } from "./level";
import { Player } from "./player";
import { Enemy } from "./enemy";
import { Rainbow, RAINBOW } from "./rainbow";

const STEP = 1 / 60;
const MAX_RAINBOWS = 4;
const FIRE_COOLDOWN = 0.22;
const START_LIVES = 3;
const HURT_INVULN = 2; // seconds of blinking mercy after a hit
const SPAWN = { x: 40, y: 43 * 16 }; // bottom of the island
const SUMMIT_Y = 2 * 16 + 1; // standing at or above this counts as the top
const CAMERA_EASE = 8; // how eagerly the camera chases her, per second
const BANNER_COLOURS = ["#ff4747", "#ff9a2e", "#ffe23e", "#3ed06b", "#3b8bff", "#b06bf0"];

// Hot-reload guard: kill the previous loop and listeners before starting anew.
declare global {
  var __cordelia:
    | { raf: number; abort: AbortController; debug?: () => unknown; game?: Record<string, unknown> }
    | undefined;
}
if (globalThis.__cordelia) {
  cancelAnimationFrame(globalThis.__cordelia.raf);
  globalThis.__cordelia.abort.abort();
}
const abort = new AbortController();
globalThis.__cordelia = { raf: 0, abort };

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const catFrames = buildCatFrames();
const roombaFrames = buildRoombaFrames();
const lifeIcon = buildLifeIcon();
const levelCanvas = buildLevelCanvas();

// Six diamonds scattered up the climb; the last waits at the summit.
const DIAMOND_SPOTS: Array<[number, number, string]> = [
  [11, 39, "#ffd23e"], // gold, on the first big platform
  [4, 35, "#3ed06b"], // emerald, a hop above the left ledge
  [10, 24, "#46c8f0"], // sky, mid-island
  [3, 27, "#b06bf0"], // amethyst, on the mid ledge
  [16, 12, "#ff6a6a"], // ruby, high right shelf
  [9, 1, "#f4f6ff"], // pearl, the summit prize
];
const diamonds = DIAMOND_SPOTS.map(([tx, ty, colour]) => ({
  tx,
  ty,
  colour,
  collected: false,
  sprite: buildDiamond(colour),
}));

const player = new Player(SPAWN.x, SPAWN.y);
let rainbows: Rainbow[] = [];
let enemies: Enemy[] = ENEMY_SPAWNS.map((s) => new Enemy(s.tx * TILE + 8, s.ty * TILE));
let lives = START_LIVES;
let gameOver = false;
let islandClear = false;
let cameraY = HEIGHT - VIEW_H; // start looking at the bottom of the island
let elapsed = 0;

function respawnPlayer(invuln: number) {
  player.x = SPAWN.x;
  player.y = SPAWN.y;
  player.vy = 0;
  player.dir = 1;
  player.grounded = false;
  player.onRainbow = null;
  player.invulnTime = invuln;
}

function restart() {
  lives = START_LIVES;
  gameOver = false;
  islandClear = false;
  rainbows = [];
  enemies = ENEMY_SPAWNS.map((s) => new Enemy(s.tx * TILE + 8, s.ty * TILE));
  for (const diamond of diamonds) diamond.collected = false;
  respawnPlayer(0);
  cameraY = HEIGHT - VIEW_H;
}

function hurtPlayer() {
  lives -= 1;
  if (lives <= 0) {
    gameOver = true;
  } else {
    respawnPlayer(HURT_INVULN);
  }
}

attachInput(abort.signal);

function update(dt: number) {
  elapsed += dt;
  const input = readInput();

  if (gameOver) {
    if (input.jumpPressed) restart();
    return;
  }

  player.update(dt, input, rainbows);

  if (
    input.firePressed &&
    player.canFire &&
    rainbows.filter((r) => !r.collapsing).length < MAX_RAINBOWS
  ) {
    // Spawn tight against her front paws so a rainbow fired from atop
    // another one has its near foot effectively underfoot — no seam gap.
    rainbows.push(new Rainbow(player.x + player.dir * 2, player.y, player.dir));
    player.fireCooldown = FIRE_COOLDOWN;
  }

  for (const rainbow of rainbows) rainbow.update(dt);
  rainbows = rainbows.filter((r) => !r.dead && !r.fallenPast(HEIGHT));

  for (const enemy of enemies) enemy.update(dt, rainbows);
  enemies = enemies.filter((e) => !e.gone);

  // Touching a live roomba hurts (unless we're blinking from the last hit).
  if (player.invulnTime <= 0) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const overlapX = Math.abs(player.x - enemy.x) < 13;
      const overlapY = player.y >= enemy.y - 9 && player.y - 14 <= enemy.y;
      if (overlapX && overlapY) {
        hurtPlayer();
        break;
      }
    }
  }

  for (const diamond of diamonds) {
    if (diamond.collected) continue;
    const cx = diamond.tx * TILE + 8;
    const cy = diamond.ty * TILE + 8;
    if (Math.abs(player.x - cx) < 10 && Math.abs(player.y - 7 - cy) < 12) {
      diamond.collected = true;
    }
  }

  if (player.grounded && player.y <= SUMMIT_Y) islandClear = true;

  // The camera chases her with an ease, clamped to the island.
  const target = Math.min(Math.max(player.y - VIEW_H * 0.55, 0), HEIGHT - VIEW_H);
  cameraY += (target - cameraY) * Math.min(1, dt * CAMERA_EASE);
}

function render() {
  // World layers draw in world space, shifted by the camera; the canvas
  // clips to the 240px viewport. HUD and banners stay in screen space.
  const cam = Math.round(cameraY);
  ctx.save();
  ctx.translate(0, -cam);
  ctx.drawImage(levelCanvas, 0, 0);

  for (const [i, diamond] of diamonds.entries()) {
    if (diamond.collected) continue;
    const bob = Math.round(Math.sin(elapsed * 3 + i * 2) * 2);
    ctx.drawImage(diamond.sprite, diamond.tx * TILE + 4, diamond.ty * TILE + 4 + bob);
  }

  for (const rainbow of rainbows) rainbow.draw(ctx);

  for (const enemy of enemies) enemy.draw(ctx, roombaFrames);

  // Blink while invulnerable: skip the draw on alternate ticks.
  const blinking = player.invulnTime > 0 && Math.floor(elapsed * 10) % 2 === 0;
  if (!blinking) {
    const frames = player.dir > 0 ? catFrames.right : catFrames.left;
    const frame = frames[player.frameName()]!;
    ctx.drawImage(frame, Math.round(player.x - CAT_SIZE / 2), Math.round(player.y - CAT_SIZE));
  }

  ctx.restore();

  drawHud();
  if (islandClear) drawBanner("ISLAND CLEAR!", 78);
  if (diamonds.every((d) => d.collected)) drawBanner("PURRFECT!", 112);
  if (gameOver) drawGameOver();
}

function drawBanner(word: string, baseY: number) {
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  for (let i = 0; i < word.length; i++) {
    const x = WIDTH / 2 + (i - (word.length - 1) / 2) * 14;
    const y = baseY + Math.sin(elapsed * 5 + i * 0.7) * 5;
    ctx.fillStyle = "#26242e";
    ctx.fillText(word[i]!, x + 1, y + 2);
    ctx.fillStyle = BANNER_COLOURS[i % BANNER_COLOURS.length]!;
    ctx.fillText(word[i]!, x, y);
  }
}

function drawGameOver() {
  ctx.fillStyle = "rgba(10, 10, 26, 0.6)";
  ctx.fillRect(0, 0, WIDTH, VIEW_H);
  ctx.textAlign = "center";
  ctx.font = "bold 20px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText("GAME OVER", WIDTH / 2 + 1, 106);
  ctx.fillStyle = "#ff4747";
  ctx.fillText("GAME OVER", WIDTH / 2, 104);
  ctx.font = "bold 10px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText("PRESS Z TO TRY AGAIN", WIDTH / 2 + 1, 126);
  ctx.fillStyle = "#f4f6ff";
  ctx.fillText("PRESS Z TO TRY AGAIN", WIDTH / 2, 125);
}

function drawHud() {
  for (const [i, diamond] of diamonds.entries()) {
    ctx.globalAlpha = diamond.collected ? 1 : 0.25;
    ctx.drawImage(diamond.sprite, 6 + i * 11, 5);
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < lives; i++) {
    ctx.drawImage(lifeIcon, WIDTH - 14 - i * 11, 5);
  }

}

globalThis.__cordelia.game = {
  player,
  get rainbows() {
    return rainbows;
  },
  get enemies() {
    return enemies;
  },
};
globalThis.__cordelia.debug = () => ({
  x: Math.round(player.x),
  y: Math.round(player.y),
  vy: Math.round(player.vy),
  dir: player.dir,
  grounded: player.grounded,
  onRainbow: player.onRainbow !== null,
  rainbows: rainbows.map((r) => ({
    x0: Math.round(r.x0),
    y0: Math.round(r.y0),
    age: +r.age.toFixed(2),
    breaking: r.breakTimer !== null,
    collapsing: r.collapsing,
  })),
  enemies: enemies.map((e) => ({ x: Math.round(e.x), y: e.y, dir: e.dir, alive: e.alive })),
  collected: diamonds.filter((d) => d.collected).length,
  lives,
  gameOver,
  islandClear,
  cameraY: Math.round(cameraY),
  invuln: +player.invulnTime.toFixed(2),
});

let last = performance.now();
let accumulator = 0;

function frame(now: number) {
  accumulator += Math.min((now - last) / 1000, 0.1);
  last = now;
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  render();
  globalThis.__cordelia!.raf = requestAnimationFrame(frame);
}

globalThis.__cordelia.raf = requestAnimationFrame(frame);
