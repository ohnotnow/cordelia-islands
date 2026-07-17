// Hand-pixelled art, drawn as character grids so it can be tweaked in a text
// editor. Each character maps to a palette colour; "." is transparent.

const PALETTE: Record<string, string> = {
  K: "#3a3644", // outline
  s: "#ccd3dd", // silver fluff
  g: "#a5adbd", // mid grey (shadow side, tail, back)
  d: "#7f889b", // dark grey (forehead markings)
  w: "#ffffff", // white (bib, muzzle, tail tip)
  e: "#3ec96e", // green eyes
  k: "#26242e", // pupil / mouth
  p: "#f5a8c4", // pink (inner ears, collar)
  n: "#e26088", // deep pink (nose, heart tag)
  y: "#ffd23e", // gold sparkle
  r: "#ff4b4b", // roomba LED
  v: "#d855e8", // bouncy ball (vivid magenta — deliberately not a diamond colour)
};

// Cordelia, facing right, 24x24. Big fluffy head, plumed tail held high on
// the left, white bib and muzzle, heart tag on her collar. The head/body
// (rows 0-17) is shared between frames; only the legs (rows 18-23) change.
const CAT_UPPER = [
  ".........KK.......KK....",
  "........KssK.....KssK...",
  "........KspsK...KspsK...",
  ".KK....KsppsK..KsppsK...",
  ".KwwK...KssssssssssssK..",
  "KwwsK..KssssssssssssssK.",
  "KwssK..KssseeessseeessK.",
  ".KssK..KsssekwsssekwssK.",
  ".KssK..KsssekksssekkssK.",
  ".KsgK..KssssssssssssssK.",
  ".KggK..KsssssswwnnwwwwK.",
  ".KggK..KsssssswwwwwwwwK.",
  "..KgK..KsssssswwkwwwwwK.",
  "..KgK..KssssssswwwwwwwK.",
  "..KgK...KsssssswwwwwwK..",
  "...KggK.KppppppppppK....",
  "........KggggwnnwwwK....",
  "........KggggwwwwwwK....",
];

const CAT_LEGS: Record<string, string[]> = {
  stand: [
    "........KggK.KwwK.......",
    "........KggK.KwwK.......",
    "........KggK.KwwK.......",
    "........KggK.KwwK.......",
    ".......KsssK.KsssK......",
    ".......KKKKK.KKKKK......",
  ],
  run1: [
    ".......KggK...KwwK......",
    "......KgK.......KwK.....",
    ".....KgK.........KwK....",
    ".....KsK.........KsK....",
    "....KssK.........KssK...",
    "....KKKK.........KKKK...",
  ],
  run2: [
    "........KggK.KwwK.......",
    ".........KgK.KwK........",
    ".........KgK.KwK........",
    "........KssK.KssK.......",
    "........KKKK.KKKK.......",
    "........................",
  ],
  jump: [
    "........KggK.KwwK.......",
    ".......KssK...KssK......",
    "........KK.....KK.......",
    "........................",
    "........................",
    "........................",
  ],
};

// The dread robot hoover, Cordelia's arch-nemesis. 16x10, facing right
// (LED at the front). Frame 2 blinks the LED and turns the wheel spokes.
const ROOMBA_FRAMES: string[][] = [
  [
    ".....KKKKKK.....",
    "...KKddddddKK...",
    "..KddggggggddK..",
    ".KddggggggggggK.",
    ".KddgggggggggrK.",
    "KkkkkkkkkkkkkkkK",
    "KkkkkkkkkkkkkkkK",
    ".KkkKKkkkkKKkkK.",
    "...KdK....KdK...",
    "...KKK....KKK...",
  ],
  [
    ".....KKKKKK.....",
    "...KKddddddKK...",
    "..KddggggggddK..",
    ".KddggggggggggK.",
    ".KddgggggggggdK.",
    "KkkkkkkkkkkkkkkK",
    "KkkkkkkkkkkkkkkK",
    ".KkkKKkkkkKKkkK.",
    "...KkK....KkK...",
    "...KKK....KKK...",
  ],
];

export const ROOMBA_W = 16;
export const ROOMBA_H = 10;

// A wee spider dangling on her silk thread, 12x10. Frame 2 wiggles the legs.
const SPIDER_FRAMES: string[][] = [
  [
    ".K........K.",
    "..K......K..",
    "...KkkkkK...",
    "..KkkkkkkK..",
    ".KkkwkkwkkK.",
    ".KkkkkkkkkK.",
    ".KkkkkkkkkK.",
    "..KkkkkkkK..",
    "..K.KkkK.K..",
    ".K........K.",
  ],
  [
    "..K......K..",
    ".K........K.",
    "...KkkkkK...",
    "..KkkkkkkK..",
    ".KkkwkkwkkK.",
    ".KkkkkkkkkK.",
    ".KkkkkkkkkK.",
    "..KkkkkkkK..",
    ".K..KkkK..K.",
    "..K......K..",
  ],
];

export const SPIDER_W = 12;
export const SPIDER_H = 10;

// The fearsome bouncy ball, 8x8. Frame 2 rolls the highlight round.
const BALL_FRAMES: string[][] = [
  [
    "..KKKK..",
    ".KwwvvK.",
    "KwwvvvvK",
    "KwvvvvvK",
    "KvvvvvnK",
    "KvvvvnnK",
    ".KvvnnK.",
    "..KKKK..",
  ],
  [
    "..KKKK..",
    ".KnnvvK.",
    "KnnvvvvK",
    "KnvvvvvK",
    "KvvvvwvK",
    "KvvvwwvK",
    ".KvvwwK.",
    "..KKKK..",
  ],
];

export const BALL_W = 8;
export const BALL_H = 8;

export type EnemyFrames = { right: HTMLCanvasElement[]; left: HTMLCanvasElement[] };

function buildFramePair(frames: string[][]): EnemyFrames {
  const right = frames.map((rows) => buildCanvas(rows, PALETTE));
  return { right, left: right.map(flip) };
}

export function buildRoombaFrames(): EnemyFrames {
  return buildFramePair(ROOMBA_FRAMES);
}

export function buildSpiderFrames(): EnemyFrames {
  return buildFramePair(SPIDER_FRAMES);
}

export function buildBallFrames(): EnemyFrames {
  return buildFramePair(BALL_FRAMES);
}

// A tiny Cordelia face for the lives HUD, 8x8.
const LIFE_ICON = [
  ".K....K.",
  "KsK..KsK",
  "KssssssK",
  "KsessesK",
  "KssnnssK",
  ".KssssK.",
  "..KKKK..",
  "........",
];

export function buildLifeIcon(): HTMLCanvasElement {
  return buildCanvas(LIFE_ICON, PALETTE);
}

// A wee collectable diamond, 8x8. "C" is replaced per-colour at build time.
const DIAMOND = [
  "...KK...",
  "..KCCK..",
  ".KCWCCK.",
  "KCWCCCCK",
  ".KCCCCK.",
  "..KCCK..",
  "...KK...",
  "........",
];

export const CAT_SIZE = 24;

export type CatFrames = {
  right: Record<string, HTMLCanvasElement>;
  left: Record<string, HTMLCanvasElement>;
};

function buildCanvas(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
  const height = rows.length;
  const width = rows[0]!.length;
  for (const [i, row] of rows.entries()) {
    if (row.length !== width) throw new Error(`Sprite row ${i} is ${row.length} chars, expected ${width}`);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y]![x]!;
      if (ch === ".") continue;
      const colour = palette[ch];
      if (!colour) throw new Error(`Sprite row ${y} col ${x}: unknown palette char "${ch}"`);
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function flip(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(source.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

export function buildCatFrames(): CatFrames {
  const right: Record<string, HTMLCanvasElement> = {};
  const left: Record<string, HTMLCanvasElement> = {};
  for (const [name, legs] of Object.entries(CAT_LEGS)) {
    right[name] = buildCanvas([...CAT_UPPER, ...legs], PALETTE);
    left[name] = flip(right[name]!);
  }
  return { right, left };
}

export function buildDiamond(colour: string): HTMLCanvasElement {
  return buildCanvas(DIAMOND, { ...PALETTE, C: colour, W: "#ffffff" });
}
