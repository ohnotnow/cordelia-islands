import { attachInput, readInput } from "./input";
import {
  buildBallFrames,
  buildCatFrames,
  buildFancyCatFrames,
  buildDiamond,
  buildLifeIcon,
  buildRoombaFrames,
  buildSpiderFrames,
  buildDreamHooverFrames,
  CAT_SIZE,
} from "./sprites";
import { TILE, WIDTH, VIEW_H, LEVELS, activateLevel, activateSecret, buildLevelCanvas, solidAtPx, DEFAULT_THEME, type Level, type LevelMetrics, type Theme } from "./level";
import { Player } from "./player";
import { Enemy, type EnemySprites } from "./enemy";
import { Rainbow, RAINBOW } from "./rainbow";
import { Water } from "./water";
import { Glitter } from "./glitter";
import { Trippy } from "./trippy";
import { unlockAudio, toggleMute, audioState, sfx } from "./audio";

const STEP = 1 / 60;
const MAX_RAINBOWS = 4;
const FIRE_COOLDOWN = 0.22;
const START_LIVES = 3;
const HURT_INVULN = 2; // seconds of blinking mercy after a hit
const SPAWN_X = 40; // horizontal spawn (every island has a full bottom floor)
const ISLAND_CLEAR_BEAT = 1.6; // seconds the "ISLAND CLEAR!" beat holds before advancing
const CAMERA_EASE = 8; // how eagerly the camera chases her, per second
const POINTS = { fire: 100, collapse: 300, diamond: 500 };
const HIGH_SCORE_KEY = "cordelia-rainbow-highscore";
const KITSCH_KEY = "cordelia-kitsch";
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
const fancyCatFrames = buildFancyCatFrames();
const enemySprites: EnemySprites = {
  roomba: buildRoombaFrames(),
  spider: buildSpiderFrames(),
  ball: buildBallFrames(),
};
const lifeIcon = buildLifeIcon();
// In the dream the hoovers go feral (Hover Bovver!) — same machine, wilder
// paint job. Spiders and balls keep their looks; dreams distort selectively.
const dreamSprites: EnemySprites = { ...enemySprites, roomba: buildDreamHooverFrames() };
const glitter = new Glitter(WIDTH, VIEW_H);
const trippy = new Trippy(WIDTH, VIEW_H); // the secret island's dream pipeline
// Three kitsch tiers, cycled by K: 0 au naturel (plain — the DEFAULT, clean and
// legible), 1 Fabulous (bling + glitter), 2 Mega Fabulous (the full drag-ball
// spectacular). Starting plain lets the player ramp the fabulousness up as they
// like, K by K, rather than giving the kitsch away on load.
const KITSCH_MODES = ["au naturel", "FABULOUS", "MEGA FABULOUS"];
let kitschMode = ((): number => {
  const raw = localStorage.getItem(KITSCH_KEY);
  if (raw === null) return 0; // never set -> au naturel (plain) by default
  const v = Number(raw);
  return v === 1 || v === 2 ? v : 0; // "1" fabulous, "2" mega, legacy "0"/other -> plain
})();
let modeBannerTime = 0; // seconds left flashing the mode name after a toggle
let dreamBannerTime = 0; // seconds left announcing the secret island's name

type Diamond = {
  tx: number;
  ty: number;
  colour: string;
  collected: boolean;
  sprite: HTMLCanvasElement;
};

function buildDiamonds(spots: Level["diamonds"]): Diamond[] {
  return spots.map(([tx, ty, colour]) => ({ tx, ty, colour, collected: false, sprite: buildDiamond(colour) }));
}

// Spiders hang from the underside of their platform row; others stand on top.
function spawnEnemies(spawns: Level["spawns"]): Enemy[] {
  return spawns.map((s) => {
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

const player = new Player(SPAWN_X, 0);
const water = new Water(0);
let level = 0; // current island index into LEVELS
let currentLevel: Level = LEVELS[0]!;
let currentTheme: Theme = DEFAULT_THEME;
let levelCanvas: HTMLCanvasElement;
let levelRows = 0; // per-island geometry, set by loadLevel
let levelHeight = 0;
let spawnY = 0;
let summitY = 0;
let diamonds: Diamond[] = [];
let rainbows: Rainbow[] = [];
let enemies: Enemy[] = [];
let lives = START_LIVES;
let gameOver = false;
let gameWin = false;
let islandClear = false;
let purrfect = false;
// The secret: PURRFECT every island in one run, with no game-over, and the
// fifth summit warps to a hidden sixth island instead of the game-win.
let perfectRun = true; // still on course for the secret this run
let onSecret = false; // playing the secret island right now
let secretWin = false; // cleared it — the bragging-rights ending
let clearTimer = 0; // counts down the ISLAND CLEAR beat before advancing
let cameraY = 0;
let elapsed = 0;
let score = 0;
let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
let wasGrounded = true;

// Build (or rebuild) everything that belongs to one island: flip the level.ts
// pointer, re-render the level canvas, respawn enemies/diamonds, reset the
// per-island flags, and place Cordelia on the floor with a grace blink.
// Score and lives are game-global — deliberately left untouched here.
function loadLevel(i: number) {
  // Island one only ever loads on a fresh run (new game, or restart after a
  // win/game-over there), so this is where the secret goes back on the table.
  if (i === 0) perfectRun = true;
  level = i;
  onSecret = false;
  applyIsland(activateLevel(i));
}

// The warp. Same rebuild as loadLevel, pointed at the secret island. `level`
// is deliberately left at the fifth island, so a game-over in the dream wakes
// her back up on Ally Bally Brae rather than somewhere impossible.
function loadSecretLevel() {
  onSecret = true;
  trippy.reset(); // a fresh dream forgets the last one's afterimages
  dreamBannerTime = 3.5; // announce where the tuna took her
  applyIsland(activateSecret());
}

function applyIsland({ level: lv, metrics }: { level: Level; metrics: LevelMetrics }) {
  currentLevel = lv;
  currentTheme = lv.theme ?? DEFAULT_THEME;
  levelRows = metrics.rows;
  levelHeight = metrics.height;
  spawnY = metrics.spawnY;
  summitY = metrics.summitY;
  levelCanvas = buildLevelCanvas(lv);
  enemies = spawnEnemies(lv.spawns);
  diamonds = buildDiamonds(lv.diamonds);
  rainbows = [];
  islandClear = false;
  purrfect = false;
  clearTimer = 0;
  water.reset(levelHeight); // the tide starts at the island floor and climbs
  respawnPlayer(HURT_INVULN); // at the island floor, with a grace blink
  cameraY = Math.max(0, levelHeight - VIEW_H); // start looking at the bottom
}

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
  const ceiling = water.surfaceY - 2; // never respawn on a ledge under water
  // nearest exposed ledge at or below the fall point, but above the water
  for (let row = Math.max(0, Math.floor(y / TILE)); row < levelRows; row++) {
    const top = row * TILE;
    if (top >= ceiling) break; // gone under the tide; look upward instead
    if (solidAtPx(cx, top + 1) && !solidAtPx(cx, top - 1)) return { x: cx, y: top };
  }
  // fall point is under water: climb to the nearest dry ledge above the tide
  for (let row = Math.floor(ceiling / TILE); row >= 0; row--) {
    const top = row * TILE;
    if (solidAtPx(cx, top + 1) && !solidAtPx(cx, top - 1)) return { x: cx, y: top };
  }
  return { x: SPAWN_X, y: spawnY };
}

function respawnPlayer(invuln: number, near?: { x: number; y: number }) {
  const spot = near ? findRespawnSpot(near.x, near.y) : { x: SPAWN_X, y: spawnY };
  player.x = spot.x;
  player.y = spot.y;
  player.vy = 0;
  player.dir = 1;
  player.grounded = false;
  player.onRainbow = null;
  player.invulnTime = invuln;
}

// Death restarts on the SAME island (a kinder homage than the arcade's back-
// to-the-start); winning the whole game — normally or via the secret — starts
// a fresh run from island one. Either way lives and score reset.
function restart(toLevel: number) {
  lives = START_LIVES;
  gameOver = false;
  gameWin = false;
  secretWin = false;
  score = 0;
  loadLevel(toLevel);
}

function hurtPlayer() {
  lives -= 1;
  if (lives <= 0) {
    gameOver = true;
    perfectRun = false; // a lost game forfeits the secret for this run
    sfx.gameOver();
  } else {
    sfx.hurt();
    respawnPlayer(HURT_INVULN, { x: player.x, y: player.y });
  }
}

loadLevel(0); // first island: build canvas, spawn, place Cordelia, set camera

// DEV CHEAT — temporary, remove when testing's done: jump straight to an
// island with ?level=N (0-4), or into the dream with ?level=secret.
{
  const cheat = new URLSearchParams(location.search).get("level");
  if (cheat === "secret") loadSecretLevel();
  else if (cheat !== null) {
    const i = Number(cheat);
    if (Number.isInteger(i) && i >= 0 && i < LEVELS.length) loadLevel(i);
  }
}

attachInput(abort.signal);
// Browsers only allow audio after a user gesture; every keydown (re)unlocks.
window.addEventListener("keydown", () => unlockAudio(), { signal: abort.signal });

function update(dt: number) {
  elapsed += dt;
  const input = readInput();

  if (input.mutePressed) toggleMute();
  if (input.kitschPressed) {
    kitschMode = (kitschMode + 1) % 3; // Fabulous -> Mega -> au naturel -> ...
    localStorage.setItem(KITSCH_KEY, String(kitschMode));
    modeBannerTime = 1.4;
  }
  if (modeBannerTime > 0) modeBannerTime -= dt;
  if (dreamBannerTime > 0) dreamBannerTime -= dt;
  if (kitschMode >= 1) glitter.update(dt, player.x, player.y, kitschMode === 2); // fabulous even on the menus

  if (gameOver || gameWin || secretWin) {
    // Died -> retry this island; won (either ending) -> fresh run from island one.
    if (input.jumpPressed) restart(gameWin || secretWin ? 0 : level);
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
  rainbows = rainbows.filter((r) => !r.dead && !r.fallenPast(levelHeight));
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

  // Rising water: freezes once the summit is reached, drowns her (a life) if
  // her feet go under. Respawn is clamped above the tide (findRespawnSpot).
  water.update(dt, islandClear);
  if (player.invulnTime <= 0 && water.submerged(player.y)) hurtPlayer();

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

  if (!purrfect && diamonds.length > 0 && diamonds.every((d) => d.collected)) {
    purrfect = true;
    sfx.fanfare();
  }

  if (!islandClear && player.grounded && player.y <= summitY) {
    if (onSecret) {
      secretWin = true; // the dream's summit is the ending, not another island
      sfx.fanfare();
    } else {
      islandClear = true;
      clearTimer = ISLAND_CLEAR_BEAT;
      sfx.fanfare();
    }
  }

  // After the ISLAND CLEAR beat, advance to the next island — or, if that was
  // the last one, latch the game-win state (or, on a perfect run, warp to the
  // secret island instead). Score carries over; loadLevel resets the rest of
  // the per-island state.
  if (islandClear) {
    clearTimer -= dt;
    if (clearTimer <= 0) {
      if (!purrfect) perfectRun = false; // leaving a diamond behind forfeits the secret
      if (level + 1 < LEVELS.length) loadLevel(level + 1);
      else if (perfectRun) loadSecretLevel();
      else gameWin = true;
    }
  }

  // The camera chases her with an ease, clamped to the island.
  const target = Math.min(Math.max(player.y - VIEW_H * 0.55, 0), Math.max(0, levelHeight - VIEW_H));
  cameraY += (target - cameraY) * Math.min(1, dt * CAMERA_EASE);
}

function render() {
  // World layers draw in world space, shifted by the camera; the canvas
  // clips to the 240px viewport. HUD and banners stay in screen space.
  // On the secret island the world is drawn into the trip's buffer instead
  // and composited below; the five real islands render exactly as ever.
  const wctx = onSecret ? trippy.frame() : ctx;
  const cam = Math.round(cameraY);
  wctx.save();
  wctx.translate(0, -cam);
  wctx.drawImage(levelCanvas, 0, 0);

  for (const [i, diamond] of diamonds.entries()) {
    if (diamond.collected) continue;
    const bob = Math.round(Math.sin(elapsed * 3 + i * 2) * 2);
    wctx.drawImage(diamond.sprite, diamond.tx * TILE + 4, diamond.ty * TILE + 4 + bob);
  }

  for (const rainbow of rainbows) rainbow.draw(wctx);

  for (const enemy of enemies) enemy.draw(wctx, onSecret ? dreamSprites : enemySprites);

  // Blink while invulnerable: skip the draw on alternate ticks.
  const blinking = player.invulnTime > 0 && Math.floor(elapsed * 10) % 2 === 0;
  if (!blinking) {
    const set = kitschMode >= 1 ? fancyCatFrames : catFrames;
    const frames = player.dir > 0 ? set.right : set.left;
    const frame = frames[player.frameName()]!;
    wctx.drawImage(frame, Math.round(player.x - CAT_SIZE / 2), Math.round(player.y - CAT_SIZE));
  }

  // Water goes on last (still in world space) so it washes over anything it
  // has swallowed, including Cordelia when she is under the surface.
  water.draw(wctx, currentTheme.water, cameraY, elapsed);

  wctx.restore();

  if (onSecret) {
    // Woozier the higher she climbs: 0 at the island floor, 1 at the summit.
    const climb = Math.min(1, Math.max(0, (spawnY - player.y) / Math.max(1, spawnY - summitY)));
    trippy.draw(ctx, elapsed, climb);
  }

  // Glitter is a screen-space pass over the world but under the HUD.
  if (kitschMode >= 1) glitter.draw(ctx, elapsed, cameraY, kitschMode === 2);

  drawHud();
  if (islandClear && !gameWin) {
    drawBanner("ISLAND CLEAR!", 78);
    if (currentLevel.name) drawSubtitle(currentLevel.name, 96);
  }
  if (diamonds.length > 0 && diamonds.every((d) => d.collected)) drawBanner("PURRFECT!", 112);
  if (onSecret && dreamBannerTime > 0 && !secretWin) {
    drawBanner("THE BONNIE CORDELIA", 78); // the reveal: where the tuna took her
  }
  if (modeBannerTime > 0) drawBanner(KITSCH_MODES[kitschMode]!, 132); // flash the mode name on toggle
  if (gameOver) drawGameOver();
  if (gameWin) drawWin();
  if (secretWin) drawSecretWin();
}

function drawSubtitle(text: string, y: number) {
  ctx.textAlign = "center";
  ctx.font = "bold 9px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText(text, WIDTH / 2 + 1, y + 1);
  ctx.fillStyle = "#f4f6ff";
  ctx.fillText(text, WIDTH / 2, y);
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

// The secret ending: she climbed the dream. Clearly grander than the normal
// win — a firmament of twinkles, two banners of glory, and the proper Glasgow
// benediction. Z starts a fresh run from island one.
function drawSecretWin() {
  ctx.fillStyle = "rgba(18, 8, 30, 0.65)"; // dream-purple hush, not plain dark
  ctx.fillRect(0, 0, WIDTH, VIEW_H);
  // A slow firmament of twinkles behind the words (deterministic scatter,
  // sine-phased so they breathe rather than strobe).
  for (let i = 0; i < 28; i++) {
    const tx = (i * 89 + 23) % WIDTH;
    const ty = 20 + ((i * 53) % (VIEW_H - 40));
    const a = (Math.sin(elapsed * 2.2 + i * 1.7) + 1) / 2;
    if (a < 0.2) continue;
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = BANNER_COLOURS[i % BANNER_COLOURS.length]!;
    ctx.fillRect(tx, ty, 2, 2);
    ctx.fillRect(tx - 1, ty, 1, 1);
    ctx.fillRect(tx + 2, ty, 1, 1);
  }
  ctx.globalAlpha = 1;
  drawBanner("YE DID IT, HEN!", 88);
  drawBanner("PURE DEAD BRILLIANT", 116);
  drawSubtitle("Cordelia dreamt the whole thing", 140);
  ctx.textAlign = "center";
  ctx.font = "bold 10px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText("PRESS Z TO PLAY AGAIN", WIDTH / 2 + 1, 162);
  ctx.fillStyle = "#f4f6ff";
  ctx.fillText("PRESS Z TO PLAY AGAIN", WIDTH / 2, 161);
}

// All islands cleared: the celebratory end screen. Z starts a fresh run.
function drawWin() {
  ctx.fillStyle = "rgba(10, 10, 26, 0.6)";
  ctx.fillRect(0, 0, WIDTH, VIEW_H);
  drawBanner("YOU DID IT!", 100);
  ctx.textAlign = "center";
  ctx.font = "bold 10px monospace";
  ctx.fillStyle = "#26242e";
  ctx.fillText("PRESS Z TO PLAY AGAIN", WIDTH / 2 + 1, 130);
  ctx.fillStyle = "#f4f6ff";
  ctx.fillText("PRESS Z TO PLAY AGAIN", WIDTH / 2, 129);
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
  get diamonds() {
    return diamonds;
  },
  get levelCanvas() {
    return levelCanvas;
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
  diamondCount: diamonds.length,
  lives,
  gameOver,
  gameWin,
  islandClear,
  perfectRun,
  onSecret,
  secretWin,
  clearTimer: +clearTimer.toFixed(2),
  level,
  levelName: currentLevel.name,
  levelRows,
  spawnY,
  summitY,
  waterY: Math.round(water.surfaceY),
  cameraY: Math.round(cameraY),
  invuln: +player.invulnTime.toFixed(2),
  score,
  highScore,
  kitschMode,
  kitschName: KITSCH_MODES[kitschMode],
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
