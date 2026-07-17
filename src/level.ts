// One hand-made island. "#" is a solid brick tile; grass is added to any
// brick with open sky above it.

export const TILE = 16;
export const COLS = 20;
export const ROWS = 45;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;
export const VIEW_H = 240; // the visible window onto the island

// One tall island, three screens high. Rest platforms sit 3 rows (48px)
// apart — beyond jump reach, so rainbows are the way up. Row 1 is the
// summit; rows 43-44 are the unbroken floor (no pits).
export const MAP = [
  "....................",
  "....................",
  "......########......",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  "..####..............",
  "....................",
  "....................",
  "........####........",
  "....................",
  "....................",
  "...............####.",
  "....................",
  "....................",
  ".####...............",
  "....................",
  "....................",
  "...........#####....",
  "....................",
  "....................",
  "...####.............",
  "....................",
  "....................",
  ".........####.......",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  ".......#####........",
  "....................",
  "....................",
  "..####..............",
  "....................",
  "....................",
  ".........######.....",
  "....................",
  "....................",
  "####################",
  "####################",
];

for (const [i, row] of MAP.entries()) {
  if (row.length !== COLS) throw new Error(`Level row ${i} is ${row.length} tiles, expected ${COLS}`);
}
if (MAP.length !== ROWS) throw new Error(`Level has ${MAP.length} rows, expected ${ROWS}`);

// Enemy spawn points. Roombas/balls: feet sit on the top edge of tile row
// `ty`. Spiders: the thread hangs from the UNDERSIDE of platform row `ty`.
export const ENEMY_SPAWNS: Array<{ tx: number; ty: number; kind: "roomba" | "spider" | "ball" }> = [
  { tx: 16, ty: 43, kind: "roomba" }, // ground floor
  { tx: 11, ty: 40, kind: "roomba" }, // first big platform
  { tx: 3, ty: 28, kind: "roomba" }, // mid-island ledge
  { tx: 13, ty: 19, kind: "roomba" }, // upper platform
  { tx: 16, ty: 31, kind: "roomba" }, // right-side shelf
  { tx: 10, ty: 25, kind: "spider" }, // dangles over the mid-island traverse
  { tx: 13, ty: 19, kind: "spider" }, // guards the approach to the upper platform
  { tx: 3, ty: 7, kind: "spider" }, // last dread before the summit
  { tx: 15, ty: 43, kind: "ball" }, // pings along the ground floor (starts far from spawn)
  { tx: 10, ty: 10, kind: "ball" }, // cascades down the island from on high
];

export function solidAt(tx: number, ty: number): boolean {
  if (tx < 0 || tx >= COLS) return true; // side walls
  if (ty < 0) return false; // open sky above the screen
  if (ty >= ROWS) return true; // safety floor
  return MAP[ty]![tx] === "#";
}

export function solidAtPx(x: number, y: number): boolean {
  return solidAt(Math.floor(x / TILE), Math.floor(y / TILE));
}

const SKY = "#2c59e6";
const BRICK = "#e78a28";
const MORTAR = "#b96314";
const BRICK_LIGHT = "#f7a94d";
const BRICK_DARK = "#a04f10";
const GRASS = "#2fae4c";
const GRASS_DARK = "#1d8038";
const GRASS_LIGHT = "#57d878";
const CLOUD = "#f4f7ff";

function drawBrickTile(ctx: CanvasRenderingContext2D, px: number, py: number, grassTop: boolean) {
  ctx.fillStyle = BRICK;
  ctx.fillRect(px, py, TILE, TILE);

  // mortar: three brick courses with staggered joints
  ctx.fillStyle = MORTAR;
  for (const ly of [4, 9, 14]) ctx.fillRect(px, py + ly, TILE, 1);
  for (const [lx, ly, h] of [
    [7, 0, 4],
    [3, 5, 4],
    [11, 5, 4],
    [7, 10, 4],
    [3, 15, 1],
    [11, 15, 1],
  ] as const) {
    ctx.fillRect(px + lx, py + ly, 1, h);
  }

  // bevel
  ctx.fillStyle = BRICK_DARK;
  ctx.fillRect(px + TILE - 1, py, 1, TILE);
  ctx.fillRect(px, py + TILE - 1, TILE, 1);
  if (!grassTop) {
    ctx.fillStyle = BRICK_LIGHT;
    ctx.fillRect(px, py, TILE, 1);
  }

  if (grassTop) {
    ctx.fillStyle = GRASS;
    ctx.fillRect(px, py, TILE, 4);
    ctx.fillStyle = GRASS_DARK;
    for (let lx = 2; lx < TILE; lx += 5) ctx.fillRect(px + lx, py + 3, 2, 1);
    ctx.fillStyle = GRASS_LIGHT;
    for (let lx = 1; lx < TILE; lx += 4) ctx.fillRect(px + lx, py, 1, 1);
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = CLOUD;
  ctx.fillRect(x + 6, y, 16, 4);
  ctx.fillRect(x + 2, y + 4, 26, 5);
  ctx.fillRect(x, y + 9, 30, 4);
}

// The level never changes, so it is rendered once onto its own canvas.
export function buildLevelCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const clouds: Array<[number, number]> = [
    [28, 36],
    [210, 84],
    [80, 150],
    [240, 260],
    [30, 340],
    [170, 420],
    [60, 520],
    [232, 600],
    [120, 660],
  ];
  for (const [cx, cy] of clouds) drawCloud(ctx, cx, cy);

  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (MAP[ty]![tx] !== "#") continue;
      drawBrickTile(ctx, tx * TILE, ty * TILE, !solidAt(tx, ty - 1));
    }
  }
  return canvas;
}
