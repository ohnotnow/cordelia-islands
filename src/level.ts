// Islands as data. "#" is a solid brick tile; grass is added to any brick
// with open sky above it. A level is a map (ASCII rows, COLS wide) plus its
// enemy spawns, diamond spots, an optional theme, and a name. The active
// level is held behind a module pointer so solidAt/solidAtPx (imported all
// over) keep their tiny call signatures — loadLevel flips the pointer.

import { buildProp, type PropName } from "./sprites";
import type { EnemyKind } from "./enemy";

export const TILE = 16;
export const COLS = 20;
export const WIDTH = COLS * TILE;
export const VIEW_H = 240; // the visible window onto the island

// Palette/tile treatment for an island. Filled in and consumed by the
// per-island theming issue; here it is a forward placeholder on `Level`.
export type Theme = {
  sky: string;
  brick: string;
  mortar: string;
  brickLight: string;
  brickDark: string;
  grass: string;
  grassDark: string;
  grassLight: string;
  cloud: string;
  water: string; // rgba, used by the rising-water hazard
};

export type Spawn = { tx: number; ty: number; kind: EnemyKind };
export type DiamondSpot = [tx: number, ty: number, colour: string];
export type Decoration = { grid: PropName; tx: number; ty: number };

export type Level = {
  name?: string;
  map: string[];
  spawns: Spawn[];
  diamonds: DiamondSpot[];
  theme?: Theme;
  decorations?: Decoration[];
};

// Island one, three screens high. Rest platforms sit 3 rows (48px) apart —
// beyond jump reach, so rainbows are the way up. Row 2 is the summit; rows
// 43-44 are the unbroken floor (no pits). SACROSANCT: this must reproduce
// today's game exactly (it is the regression guard for the level-set work).
const HOME_MAP = [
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

// Roombas/balls: feet sit on the top edge of tile row `ty`. Spiders: the
// thread hangs from the UNDERSIDE of platform row `ty`.
const HOME_SPAWNS: Spawn[] = [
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

// Six diamonds scattered up the climb; the last waits at the summit.
const HOME_DIAMONDS: DiamondSpot[] = [
  [11, 39, "#ffd23e"], // gold, on the first big platform
  [4, 35, "#3ed06b"], // emerald, a hop above the left ledge
  [10, 24, "#46c8f0"], // sky, mid-island
  [3, 27, "#b06bf0"], // amethyst, on the mid ledge
  [16, 12, "#ff6a6a"], // ruby, high right shelf
  [9, 1, "#f4f6ff"], // pearl, the summit prize
];

// ---------------------------------------------------------------------------
// The other four islands. Maps/spawns/diamonds were generated + validated from
// a compact platform spec (every rest platform 3 rows apart so the climb is
// rainbow-gated; unbroken 2-row floor; spawns on solid tiles; diamonds in open
// cells above platforms). Difficulty rises down the list; each has its own
// theme and a mix of the same three nemeses (reskinned by palette, no new
// species). Two are named themes: Ben Cordelia (Scottish) and Sakura Shores
// (Japanese).
// ---------------------------------------------------------------------------

const BEN_MAP = [
  "....................",
  ".......######.......",
  "....................",
  "....................",
  "..####..............",
  "....................",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  ".....#####..........",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "..........#####.....",
  "....................",
  "....................",
  "...#####............",
  "....................",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  "......#####.........",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "...........#####....",
  "....................",
  "....................",
  "....#####...........",
  "....................",
  "....................",
  "####################",
  "####################",
];

const SAKURA_MAP = [
  "....................",
  "......######........",
  "....................",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  "..#####.............",
  "....................",
  "....................",
  "..........#####.....",
  "....................",
  "....................",
  "...#####............",
  "....................",
  "....................",
  ".............######.",
  "....................",
  "....................",
  "......#####.........",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "...........#####....",
  "....................",
  "....................",
  "....#####...........",
  "....................",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  "..#####.............",
  "....................",
  "....................",
  ".........#####......",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  "####################",
  "####################",
];

const STARLIT_MAP = [
  "....................",
  ".......######.......",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "............#####...",
  "....................",
  "....................",
  "....#####...........",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  "..#####.............",
  "....................",
  "....................",
  ".........#####......",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  ".............#####..",
  "....................",
  "....................",
  ".....#####..........",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  "..#####.............",
  "....................",
  "....................",
  "..........#####.....",
  "....................",
  "....................",
  "...#####............",
  "....................",
  "....................",
  "............#####...",
  "....................",
  "....................",
  "####################",
  "####################",
];

const ALLY_BALLY_MAP = [
  "....................",
  "........#####.......",
  "....................",
  "....................",
  ".####...............",
  "....................",
  "....................",
  "...............####.",
  "....................",
  "....................",
  "......####..........",
  "....................",
  "....................",
  ".............####...",
  "....................",
  "....................",
  "..####..............",
  "....................",
  "....................",
  "..........####......",
  "....................",
  "....................",
  "...............####.",
  "....................",
  "....................",
  "...####.............",
  "....................",
  "....................",
  "...........####.....",
  "....................",
  "....................",
  ".####...............",
  "....................",
  "....................",
  "..............####..",
  "....................",
  "....................",
  "......####..........",
  "....................",
  "....................",
  "...............####.",
  "....................",
  "....................",
  "..####..............",
  "....................",
  "....................",
  "..........####......",
  "....................",
  "....................",
  "####################",
  "####################",
];

const SCOTTISH_THEME: Theme = {
  sky: "#b8c4d4", // pale highland haar
  brick: "#6b6f78",
  mortar: "#4a4e56",
  brickLight: "#9096a0",
  brickDark: "#3a3d44",
  grass: "#8a5fb0", // heather
  grassDark: "#5f3f80",
  grassLight: "#b98fd8",
  cloud: "#e8edf4",
  water: "rgba(70, 95, 130, 0.55)", // cold loch
};

const SAKURA_THEME: Theme = {
  sky: "#2e2a5c", // dusk indigo
  brick: "#c0392b", // torii red
  mortar: "#7a241b",
  brickLight: "#e05b4a",
  brickDark: "#5a1a13",
  grass: "#f2a0c0", // cherry blossom
  grassDark: "#d16b96",
  grassLight: "#ffd0e4",
  cloud: "#f4e4ec",
  water: "rgba(90, 60, 130, 0.55)",
};

const NIGHT_THEME: Theme = {
  sky: "#141633", // deep night
  brick: "#525da0", // moonlit stone (kept light for contrast on the dark sky)
  mortar: "#2a2f5c",
  brickLight: "#7f8ad0",
  brickDark: "#242850",
  grass: "#c0ccf0", // moonlight
  grassDark: "#8f9cd0",
  grassLight: "#e8eeff",
  cloud: "#dfe6ff",
  water: "rgba(40, 60, 120, 0.6)",
};

// Coulter's Candy — "ally bally bee, sittin' on yer mammy's knee, greetin' for
// a wee bawbee, tae buy some Coulter's Candy". A Scots sweetie-shop palette; not
// American "candy" but the aniseed sweetie of the Borders bairns' lullaby.
const SWEETIE_THEME: Theme = {
  sky: "#ffd9e8", // bubblegum
  brick: "#d24b88", // raspberry
  mortar: "#9e2e63",
  brickLight: "#f07aac",
  brickDark: "#7a1f48",
  grass: "#5fe0c0", // mint
  grassDark: "#2fae90",
  grassLight: "#a8f0dd",
  cloud: "#fff4fa",
  water: "rgba(230, 120, 180, 0.5)",
};

export const LEVELS: Level[] = [
  { name: "Home Island", map: HOME_MAP, spawns: HOME_SPAWNS, diamonds: HOME_DIAMONDS },
  {
    name: "Ben Cordelia",
    map: BEN_MAP,
    theme: SCOTTISH_THEME,
    spawns: [
      { tx: 3, ty: 4, kind: "roomba" },
      { tx: 7, ty: 10, kind: "roomba" },
      { tx: 5, ty: 22, kind: "roomba" },
      { tx: 15, ty: 7, kind: "spider" },
      { tx: 12, ty: 19, kind: "spider" },
      { tx: 3, ty: 31, kind: "spider" },
      { tx: 15, ty: 40, kind: "ball" },
    ],
    diamonds: [
      [3, 3, "#b98fd8"],
      [7, 9, "#3ed06b"],
      [3, 15, "#ffd23e"],
      [15, 24, "#46c8f0"],
      [13, 33, "#ff6a6a"],
      [9, 0, "#f4f6ff"],
    ],
    decorations: [
      { grid: "thistle", tx: 16, ty: 14 },
      { grid: "pine", tx: 1, ty: 25 },
      { grid: "thistle", tx: 8, ty: 32 },
    ],
  },
  {
    name: "Sakura Shores",
    map: SAKURA_MAP,
    theme: SAKURA_THEME,
    spawns: [
      { tx: 4, ty: 7, kind: "roomba" },
      { tx: 8, ty: 19, kind: "roomba" },
      { tx: 4, ty: 34, kind: "roomba" },
      { tx: 5, ty: 13, kind: "spider" },
      { tx: 6, ty: 28, kind: "spider" },
      { tx: 15, ty: 4, kind: "ball" },
      { tx: 11, ty: 37, kind: "ball" },
      { tx: 10, ty: 43, kind: "ball" },
    ],
    diamonds: [
      [15, 3, "#ffd0e4"],
      [5, 12, "#ffd23e"],
      [3, 21, "#46c8f0"],
      [6, 27, "#3ed06b"],
      [11, 36, "#ff6a6a"],
      [8, 0, "#f4f6ff"],
    ],
    decorations: [
      { grid: "torii", tx: 5, ty: 38 },
      { grid: "lantern", tx: 15, ty: 22 },
      { grid: "lantern", tx: 2, ty: 31 },
    ],
  },
  {
    name: "Starlit Summit",
    map: STARLIT_MAP,
    theme: NIGHT_THEME,
    spawns: [
      { tx: 3, ty: 4, kind: "roomba" },
      { tx: 4, ty: 16, kind: "roomba" },
      { tx: 7, ty: 28, kind: "roomba" },
      { tx: 5, ty: 40, kind: "roomba" },
      { tx: 6, ty: 10, kind: "spider" },
      { tx: 15, ty: 25, kind: "spider" },
      { tx: 12, ty: 37, kind: "spider" },
      { tx: 11, ty: 19, kind: "ball" },
      { tx: 16, ty: 31, kind: "ball" },
      { tx: 4, ty: 46, kind: "ball" },
      { tx: 15, ty: 46, kind: "roomba" },
    ],
    diamonds: [
      [3, 3, "#c0ccf0"],
      [16, 12, "#ffd23e"],
      [3, 21, "#46c8f0"],
      [16, 30, "#b06bf0"],
      [5, 39, "#ff6a6a"],
      [9, 0, "#f4f6ff"],
    ],
    decorations: [
      { grid: "lantern", tx: 15, ty: 20 },
      { grid: "pine", tx: 2, ty: 33 },
      { grid: "pine", tx: 16, ty: 43 },
    ],
  },
  {
    name: "Ally Bally Brae",
    map: ALLY_BALLY_MAP,
    theme: SWEETIE_THEME,
    spawns: [
      { tx: 2, ty: 4, kind: "roomba" },
      { tx: 3, ty: 16, kind: "roomba" },
      { tx: 12, ty: 28, kind: "roomba" },
      { tx: 3, ty: 43, kind: "roomba" },
      { tx: 7, ty: 10, kind: "spider" },
      { tx: 16, ty: 22, kind: "spider" },
      { tx: 15, ty: 34, kind: "spider" },
      { tx: 16, ty: 40, kind: "spider" },
      { tx: 14, ty: 13, kind: "ball" },
      { tx: 4, ty: 25, kind: "ball" },
      { tx: 7, ty: 37, kind: "ball" },
      { tx: 4, ty: 49, kind: "ball" },
      { tx: 15, ty: 49, kind: "ball" },
    ],
    diamonds: [
      [2, 3, "#a8f0dd"],
      [14, 12, "#ffd23e"],
      [16, 21, "#46c8f0"],
      [2, 30, "#b06bf0"],
      [16, 39, "#ff6a6a"],
      [11, 45, "#3ed06b"],
      [10, 0, "#f4f6ff"],
    ],
    decorations: [
      { grid: "lollipop", tx: 2, ty: 20 },
      { grid: "lollipop", tx: 16, ty: 31 },
      { grid: "lollipop", tx: 9, ty: 46 },
    ],
  },
];

// Fail fast on a mistyped map, per level (row widths must all be COLS).
function assertLevel(level: Level) {
  for (const [i, row] of level.map.entries()) {
    if (row.length !== COLS) {
      throw new Error(`Level "${level.name ?? "?"}" row ${i} is ${row.length} tiles, expected ${COLS}`);
    }
  }
}
for (const level of LEVELS) assertLevel(level);

// The secret sixth island — Cordelia's tuna-dream, reached only by a perfect
// run (every diamond on every island, no game-over). Held OUTSIDE `LEVELS` so
// the ordinary 0→4 progression can never index into it; the warp in main.ts
// loads it explicitly via activateSecret(). A dream version of a beloved
// Glasgow howff: pub sign, pint and dram by the door, bunting up the climb,
// and a swarm of feral dream-hoovers (the Hover Bovver nod). Every platform
// gap is exactly 3 rows — rainbow-gated the whole way up.
const SECRET_MAP = [
  "....................",
  "....................",
  "......########......",
  "....................",
  "....................",
  "..#####.............",
  "....................",
  "....................",
  "..............######",
  "....................",
  "....................",
  "....######..........",
  "....................",
  "....................",
  "............######..",
  "....................",
  "....................",
  "..######............",
  "....................",
  "....................",
  ".............######.",
  "....................",
  "....................",
  "...#####............",
  "....................",
  "....................",
  "..........########..",
  "....................",
  "....................",
  ".#####..............",
  "....................",
  "....................",
  "..............#####.",
  "....................",
  "....................",
  "....########........",
  "....................",
  "....................",
  "####################",
  "####################",
];

// Deep-not-pure black dream palette: muted plum brick, a magenta accent in
// the grass line, so the base image still reads once the trip warps it.
const DREAM_THEME: Theme = {
  sky: "#0d0b14",
  brick: "#5a3d78",
  mortar: "#3a2551",
  brickLight: "#7c5aa4",
  brickDark: "#2c1b3e",
  grass: "#c44bd1",
  grassDark: "#8a2f96",
  grassLight: "#ef7cf5",
  cloud: "#4a4066",
  water: "rgba(120, 40, 160, 0.55)",
};

export const SECRET_LEVEL: Level = {
  name: "The Bonnie Cordelia",
  map: SECRET_MAP,
  theme: DREAM_THEME,
  // The Hover Bovver swarm: six feral dream-hoovers (roomba reskins — same
  // machine, wilder dream), one spider on her thread, one ball by the door.
  spawns: [
    { tx: 5, ty: 11, kind: "roomba" },
    { tx: 14, ty: 14, kind: "roomba" },
    { tx: 4, ty: 17, kind: "roomba" },
    { tx: 12, ty: 26, kind: "roomba" },
    { tx: 10, ty: 38, kind: "roomba" },
    { tx: 16, ty: 38, kind: "roomba" },
    { tx: 16, ty: 8, kind: "spider" },
    { tx: 5, ty: 38, kind: "ball" },
  ],
  diamonds: [
    [8, 1, "#ef7cf5"],
    [17, 7, "#5ad0ff"],
    [6, 10, "#ffe23e"],
    [4, 16, "#ff6a6a"],
    [16, 19, "#3ed06b"],
    [13, 25, "#f4f6ff"],
    [3, 28, "#ff9a2e"],
  ],
  // The pub corner at the foot of the climb, bunting strung on the way up.
  decorations: [
    { grid: "pubsign", tx: 3, ty: 36 },
    { grid: "pint", tx: 7, ty: 37 },
    { grid: "dram", tx: 9, ty: 37 },
    { grid: "bunting", tx: 11, ty: 27 },
    { grid: "bunting", tx: 7, ty: 3 },
  ],
};
assertLevel(SECRET_LEVEL);

// Per-level geometry derived from the map: total height, the floor the player
// spawns on (top of the contiguous full-width base), and the summit line
// (top of the highest platform + 1). For island 0 these come out at exactly
// today's constants: spawnY = 43*16 = 688, summitY = 2*16+1 = 33.
export type LevelMetrics = { rows: number; height: number; spawnY: number; summitY: number };

function metricsFor(map: string[]): LevelMetrics {
  const rows = map.length;
  const full = "#".repeat(COLS);

  let summitRow = 0;
  for (let ty = 0; ty < rows; ty++) {
    if (map[ty]!.includes("#")) {
      summitRow = ty;
      break;
    }
  }

  let floorRow = rows - 1;
  for (let ty = rows - 1; ty >= 0; ty--) {
    if (map[ty] === full) floorRow = ty;
    else break;
  }

  return { rows, height: rows * TILE, summitY: summitRow * TILE + 1, spawnY: floorRow * TILE };
}

// The active level. loadLevel (in main.ts) flips this via activateLevel so
// every solidAt/solidAtPx caller sees the current island without threading
// the map through their signatures.
let current: Level = LEVELS[0]!;
let currentMetrics: LevelMetrics = metricsFor(current.map);

export function activateLevel(index: number): { level: Level; metrics: LevelMetrics } {
  current = LEVELS[index]!;
  currentMetrics = metricsFor(current.map);
  return { level: current, metrics: currentMetrics };
}

// Same pointer-flip, aimed at the secret island (which lives outside LEVELS).
export function activateSecret(): { level: Level; metrics: LevelMetrics } {
  current = SECRET_LEVEL;
  currentMetrics = metricsFor(current.map);
  return { level: current, metrics: currentMetrics };
}

export function solidAt(tx: number, ty: number): boolean {
  if (tx < 0 || tx >= COLS) return true; // side walls
  if (ty < 0) return false; // open sky above the screen
  if (ty >= currentMetrics.rows) return true; // safety floor
  return current.map[ty]![tx] === "#";
}

export function solidAtPx(x: number, y: number): boolean {
  return solidAt(Math.floor(x / TILE), Math.floor(y / TILE));
}

// Island one's exact colours. Any level without its own `theme` renders with
// these, so DEFAULT_THEME MUST stay pixel-identical to the original consts —
// it is the regression guard for the sacrosanct first island.
export const DEFAULT_THEME: Theme = {
  sky: "#2c59e6",
  brick: "#e78a28",
  mortar: "#b96314",
  brickLight: "#f7a94d",
  brickDark: "#a04f10",
  grass: "#2fae4c",
  grassDark: "#1d8038",
  grassLight: "#57d878",
  cloud: "#f4f7ff",
  water: "rgba(40, 110, 230, 0.55)", // consumed by the rising-water hazard
};

function drawBrickTile(ctx: CanvasRenderingContext2D, px: number, py: number, grassTop: boolean, t: Theme) {
  ctx.fillStyle = t.brick;
  ctx.fillRect(px, py, TILE, TILE);

  // mortar: three brick courses with staggered joints
  ctx.fillStyle = t.mortar;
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
  ctx.fillStyle = t.brickDark;
  ctx.fillRect(px + TILE - 1, py, 1, TILE);
  ctx.fillRect(px, py + TILE - 1, TILE, 1);
  if (!grassTop) {
    ctx.fillStyle = t.brickLight;
    ctx.fillRect(px, py, TILE, 1);
  }

  if (grassTop) {
    ctx.fillStyle = t.grass;
    ctx.fillRect(px, py, TILE, 4);
    ctx.fillStyle = t.grassDark;
    for (let lx = 2; lx < TILE; lx += 5) ctx.fillRect(px + lx, py + 3, 2, 1);
    ctx.fillStyle = t.grassLight;
    for (let lx = 1; lx < TILE; lx += 4) ctx.fillRect(px + lx, py, 1, 1);
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, t: Theme) {
  ctx.fillStyle = t.cloud;
  ctx.fillRect(x + 6, y, 16, 4);
  ctx.fillRect(x + 2, y + 4, 26, 5);
  ctx.fillRect(x, y + 9, 30, 4);
}

// A level never changes once built, so it is rendered once onto its own
// canvas. Takes the level explicitly (does not read the active pointer) and
// its theme (DEFAULT_THEME if the level defines none). Decorations are static
// background scenery painted behind the tiles.
export function buildLevelCanvas(level: Level): HTMLCanvasElement {
  const theme = level.theme ?? DEFAULT_THEME;
  const rows = level.map.length;
  const height = rows * TILE;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = theme.sky;
  ctx.fillRect(0, 0, WIDTH, height);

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
  for (const [cx, cy] of clouds) drawCloud(ctx, cx, cy, theme);

  // Themed background props (thistle, torii, ...) sit behind the tiles.
  if (level.decorations) {
    for (const deco of level.decorations) {
      ctx.drawImage(buildProp(deco.grid), deco.tx * TILE, deco.ty * TILE);
    }
  }

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (level.map[ty]![tx] !== "#") continue;
      const solidAbove = ty > 0 && level.map[ty - 1]![tx] === "#";
      drawBrickTile(ctx, tx * TILE, ty * TILE, !solidAbove, theme);
    }
  }
  return canvas;
}
