import { attachInput, readInput } from "./input";
import {
  buildBallFrames,
  buildCatFrames,
  buildDiamond,
  buildLifeIcon,
  buildRoombaFrames,
  buildSpiderFrames,
  CAT_SIZE,
} from "./sprites";
import { TILE, ROWS, WIDTH, HEIGHT, VIEW_H, ENEMY_SPAWNS, buildLevelCanvas, solidAtPx } from "./level";
import { Player } from "./player";
import { Enemy, type EnemySprites } from "./enemy";
import { Rainbow, RAINBOW } from "./rainbow";
import { unlockAudio, toggleMute, audioState, sfx } from "./audio";

const STEP = 1 / 60;
const MAX_RAINBOWS = 4;
const FIRE_COOLDOWN = 0.22;
const START_LIVES = 3;
const HURT_INVULN = 2; // seconds of blinking mercy after a hit
const SPAWN = { x: 40, y: 43 * 16 }; // bottom of the island
const SUMMIT_Y = 2 * 16 + 1; // standing at or above this counts as the top
const CAMERA_EASE = 8; // how eagerly the camera chases her, per second
const POINTS = { fire: 100, collapse: 300, diamond: 500 };
const HIGH_SCORE_KEY = "cordelia-rainbow-highscore";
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
const enemySprites: EnemySprites = {
  roomba: buildRoombaFrames(),
  spider: buildSpiderFrames(),
  ball: buildBallFrames(),
};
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

// Spiders hang from the underside of their platform row; others stand on top.
function spawnEnemies(): Enemy[] {
  return ENEMY_SPAWNS.map((s) => {
    const x = s.tx * TILE + 8;
    if (s.kind === "spider") {
      const anchorY = (s.ty + 1) * TILE;
      return new Enemy(x, anchorY + 27, "spider", anchorY);
    }
    const enemy = new Enemy(x, s.ty * TILE, s.kind);
    if (s.kind === "ball") enemy.dir = 1; // head away from the spawn first
    return enemy;
  });
}

const player = new Player(SPAWN.x, SPAWN.y);
let rainbows: Rainbow[] = [];
let enemies: Enemy[] = spawnEnemies();
let lives = START_LIVES;
let gameOver = false;
let islandClear = false;
let purrfect = false;
let cameraY = HEIGHT - VIEW_H; // start looking at the bottom of the island
let elapsed = 0;
let score = 0;
let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
let wasGrounded = true;

function addScore(points: number) {
  score += points;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
  }
}

// Arcade rules: losing a life doesn't undo the climb. Respawn on the nearest
// safe ledge at-or-below where she fell; only a fresh game starts at the base.
function findRespawnSpot(x: number, y: number): { x: number; y: number } {
  const cx = Math.min(Math.max(x, 8), WIDTH - 8);
  for (let row = Math.max(0, Math.floor(y / TILE)); row < ROWS; row++) {
    const top = row * TILE;
    if (solidAtPx(cx, top + 1) && !solidAtPx(cx, top - 1)) return { x: cx, y: top };
  }
  return SPAWN;
}

function respawnPlayer(invuln: number, near?: { x: number; y: number }) {
  const spot = near ? findRespawnSpot(near.x, near.y) : SPAWN;
  player.x = spot.x;
  player.y = spot.y;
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
  purrfect = false;
  score = 0;
  rainbows = [];
  enemies = spawnEnemies();
  for (const diamond of diamonds) diamond.collected = false;
  respawnPlayer(HURT_INVULN); // a blinking grace to get your bearings
  cameraY = HEIGHT - VIEW_H;
}

function hurtPlayer() {
  lives -= 1;
  if (lives <= 0) {
    gameOver = true;
    sfx.gameOver();
  } else {
    sfx.hurt();
    respawnPlayer(HURT_INVULN, { x: player.x, y: player.y });
  }
}

player.invulnTime = HURT_INVULN; // grace on first load too

attachInput(abort.signal);
// Browsers only allow audio after a user gesture; every keydown (re)unlocks.
window.addEventListener("keydown", () => unlockAudio(), { signal: abort.signal });

function update(dt: number) {
  elapsed += dt;
  const input = readInput();

  if (input.mutePressed) toggleMute();

  if (gameOver) {
    if (input.jumpPressed) restart();
    return;
  }

  const collapsingBefore = rainbows.filter((r) => r.collapsing).length;

  // Victory bounce: once the island is clear she hops for joy on her own —
  // the player still steers left and right. jumpHeld stays true throughout
  // so the release-cut never trims her celebratory arcs.
  const effectiveInput = islandClear
    ? { ...input, jumpPressed: input.jumpPressed || player.grounded, jumpHeld: true }
    : input;

  player.update(dt, effectiveInput, rainbows);

  // Jump/land sounds from grounded transitions (a real jump leaves fast).
  if (wasGrounded && !player.grounded && player.vy < -100) sfx.jump();
  if (!wasGrounded && player.grounded) sfx.land();
  wasGrounded = player.grounded;

  if (
    input.firePressed &&
    player.canFire &&
    rainbows.filter((r) => !r.collapsing).length < MAX_RAINBOWS
  ) {
    // Spawn tight against her front paws so a rainbow fired from atop
    // another one has its near foot effectively underfoot — no seam gap.
    rainbows.push(new Rainbow(player.x + player.dir * 2, player.y, player.dir));
    player.fireCooldown = FIRE_COOLDOWN;
    sfx.fire();
  }

  for (const rainbow of rainbows) rainbow.update(dt);
  rainbows = rainbows.filter((r) => !r.dead && !r.fallenPast(HEIGHT));
  if (rainbows.filter((r) => r.collapsing).length > collapsingBefore) sfx.collapse();

  for (const enemy of enemies) {
    const kill = enemy.update(dt, rainbows);
    if (kill) {
      addScore(POINTS[kill]);
      sfx.pop();
    }
  }
  enemies = enemies.filter((e) => !e.gone);

  // Touching any live nemesis hurts (unless we're blinking from the last hit).
  if (player.invulnTime <= 0) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const overlapX = Math.abs(player.x - enemy.x) < 6 + enemy.halfW;
      const overlapY = player.y >= enemy.y - enemy.height && player.y - 14 <= enemy.y;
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
      addScore(POINTS.diamond);
      sfx.collect();
    }
  }

  if (!purrfect && diamonds.every((d) => d.collected)) {
    purrfect = true;
    sfx.fanfare();
  }

  if (!islandClear && player.grounded && player.y <= SUMMIT_Y) {
    islandClear = true;
    sfx.fanfare();
  }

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

  for (const enemy of enemies) enemy.draw(ctx, enemySprites);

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

  // Score top-centre, arcade style; high score dimmed above it.
  ctx.textAlign = "center";
  ctx.font = "bold 8px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText(`HI ${String(highScore).padStart(6, "0")}`, WIDTH / 2 + 1, 11);
  ctx.fillStyle = "rgba(244, 246, 255, 0.55)";
  ctx.fillText(`HI ${String(highScore).padStart(6, "0")}`, WIDTH / 2, 10);
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText(String(score).padStart(6, "0"), WIDTH / 2 + 1, 23);
  ctx.fillStyle = "#f4f6ff";
  ctx.fillText(String(score).padStart(6, "0"), WIDTH / 2, 22);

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
  enemies: enemies.map((e) => ({
    x: Math.round(e.x),
    y: Math.round(e.y),
    dir: e.dir,
    kind: e.kind,
    alive: e.alive,
  })),
  collected: diamonds.filter((d) => d.collected).length,
  lives,
  gameOver,
  islandClear,
  cameraY: Math.round(cameraY),
  invuln: +player.invulnTime.toFixed(2),
  score,
  highScore,
  audio: audioState(),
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
