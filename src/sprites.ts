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
  b: "#5ad0ff", // cyan gem (kitsch-mode bedazzling)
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

// The dream's Hover Bovver: the same dread hoover gone feral in Cordelia's
// tuna-dream — magenta shell, gold go-faster stripe, both LEDs blazing. A
// straight roomba RESKIN (same 16x10 grid, same behaviour); Minter's rogue
// mower, in homage. Frame 2 blinks the LEDs and rolls the wheels.
const DREAM_HOOVER_FRAMES: string[][] = [
  [
    ".....KKKKKK.....",
    "...KKvvvvvvKK...",
    "..KvvyyyyyyvvK..",
    ".KrvvvvvvvvvvrK.",
    ".KvvvvvvvvvvvvK.",
    "KkkkkkkkkkkkkkkK",
    "KkkkkkkkkkkkkkkK",
    ".KkkKKkkkkKKkkK.",
    "...KyK....KyK...",
    "...KKK....KKK...",
  ],
  [
    ".....KKKKKK.....",
    "...KKvvvvvvKK...",
    "..KvvyyyyyyvvK..",
    ".KvvvvvvvvvvvvK.",
    ".KrvvvvvvvvvvrK.",
    "KkkkkkkkkkkkkkkK",
    "KkkkkkkkkkkkkkkK",
    ".KkkKKkkkkKKkkK.",
    "...KkK....KkK...",
    "...KKK....KKK...",
  ],
];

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

// Background decoration props — static scenery painted into the level canvas
// behind the tiles, so a themed island reads as Scottish/Japanese/etc. rather
// than just recoloured bricks. Their own palette (nature + gate colours the
// cat palette lacks). Add to PROPS; the per-level `decorations` list places
// them. Background only: no collision, no new map characters.
const PROP_PALETTE: Record<string, string> = {
  p: "#9b4fd0", // thistle purple
  P: "#c98fe8", // light purple
  s: "#2f9c3f", // stem / pine green
  l: "#5fd06a", // light leaf green
  d: "#1d6e2a", // dark green shadow
  t: "#7a4a1e", // trunk brown
  r: "#d64535", // torii / lantern red
  R: "#9e2b20", // torii / lantern red (shadow)
  w: "#fff4fa", // paper / sweetie cream
  y: "#ffcf5a", // warm lantern glow
  k: "#3a2a2a", // lantern string
  c: "#ff8fc0", // sweetie pink
  C: "#e0559a", // sweetie deep pink
  a: "#e8a33c", // ale amber
  o: "#d99c2b", // whisky gold
  S: "#ccd3dd", // silver (the cat on the pub sign)
};

const PROPS = {
  // A Scottish thistle: spiky purple head on a leafy green stem. 8x12.
  thistle: [
    "..p..p..",
    ".pPppPp.",
    "pPPppPPp",
    ".pPPPPp.",
    ".pPPPPp.",
    "..pPPp..",
    "...ss...",
    "..lss...",
    "...ssl..",
    "...ss...",
    "..lss...",
    "...ss...",
  ],
  // A wee pine, layered boughs on a short trunk. 12x11.
  pine: [
    ".....ss.....",
    "....ssdd....",
    "...ssssdd...",
    "..ssssssdd..",
    "....ssdd....",
    "...ssssdd...",
    "..ssssssdd..",
    ".ssssssssdd.",
    ".....tt.....",
    ".....tt.....",
    ".....tt.....",
  ],
  // A torii gate: two red beams over two pillars. 14x12.
  torii: [
    "rrrrrrrrrrrrrr",
    ".RRRRRRRRRRRR.",
    "..rr......rr..",
    "..rr......rr..",
    ".rrrrrrrrrrrr.",
    ".rrrrrrrrrrrr.",
    "..rr......rr..",
    "..rr......rr..",
    "..rr......rr..",
    "..rr......rr..",
    "..rr......rr..",
    "..RR......RR..",
  ],
  // A hanging paper lantern, warm glow within a red frame. 10x12.
  lantern: [
    "....kk....",
    "...rrrr...",
    "..rwwwwr..",
    ".rwyyyywr.",
    ".rwyyyywr.",
    ".rwyyyywr.",
    "..rwwwwr..",
    "...rrrr...",
    "....yy....",
    "....yy....",
    "....y.....",
    "....y.....",
  ],
  // The Bonnie Cordelia's hanging pub sign: a gold-edged board on chains,
  // with a wee silver cat silhouette (tail up, of course). 12x11.
  pubsign: [
    "..k......k..",
    "..k......k..",
    ".yyyyyyyyyy.",
    ".ytttttttty.",
    ".ytStStttty.",
    ".ytSSSttSty.",
    ".ytSSStSSty.",
    ".ytSSSSSSty.",
    ".ytSSSSSSty.",
    ".ytttttttty.",
    ".yyyyyyyyyy.",
  ],
  // A pint of heavy: creamy head on amber ale. 8x10.
  pint: [
    ".kkkkkk.",
    ".kwwwwk.",
    ".kwwwwk.",
    ".kaaaak.",
    ".kaaaak.",
    ".kaaaak.",
    ".kaaaak.",
    ".kaaaak.",
    ".kaaaak.",
    ".kkkkkk.",
  ],
  // A wee dram in a rocks glass. 8x5.
  dram: [
    ".kkkkkk.",
    ".k....k.",
    ".kooook.",
    ".kooook.",
    ".kkkkkk.",
  ],
  // Dream bunting: pennants on a string, in sweetie colours. 30x4.
  bunting: [
    "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
    ".ccc..yyy..PPP..ccc..yyy..PPP.",
    ".ccc..yyy..PPP..ccc..yyy..PPP.",
    "..c....y....P....c....y....P..",
  ],
  // A sweetie-shop lollipop, pink swirl on a cream stick. 9x13.
  lollipop: [
    "...ccc...",
    "..cCwCc..",
    ".cwCcCwc.",
    ".cCcwcCc.",
    ".cwCcCwc.",
    "..cCwCc..",
    "...ccc...",
    "....w....",
    "....w....",
    "....w....",
    "....w....",
    "....w....",
    "....w....",
  ],
} as const;

export type PropName = keyof typeof PROPS;

export function buildProp(name: PropName): HTMLCanvasElement {
  return buildCanvas([...PROPS[name]], PROP_PALETTE);
}

export type EnemyFrames = { right: HTMLCanvasElement[]; left: HTMLCanvasElement[] };

function buildFramePair(frames: string[][]): EnemyFrames {
  const right = frames.map((rows) => buildCanvas(rows, PALETTE));
  return { right, left: right.map(flip) };
}

export function buildRoombaFrames(): EnemyFrames {
  return buildFramePair(ROOMBA_FRAMES);
}

export function buildDreamHooverFrames(): EnemyFrames {
  return buildFramePair(DREAM_HOOVER_FRAMES);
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

// Kitsch mode: the same Cordelia, bedazzled. Her ears and collar (any run of
// two-or-more pink pixels) become a repeating jewel pattern — pink, cyan,
// gold, deep-pink. The replace is length-preserving, so the grid stays exactly
// 24 wide and every draw call is unchanged; only the frame set differs.
const JEWELS = "pbyn";
const CAT_UPPER_FANCY = CAT_UPPER.map((row) =>
  row.replace(/p{2,}/g, (run) => run.split("").map((_, i) => JEWELS[i % JEWELS.length]).join("")),
);

function buildCatSet(upper: string[]): CatFrames {
  const right: Record<string, HTMLCanvasElement> = {};
  const left: Record<string, HTMLCanvasElement> = {};
  for (const [name, legs] of Object.entries(CAT_LEGS)) {
    right[name] = buildCanvas([...upper, ...legs], PALETTE);
    left[name] = flip(right[name]!);
  }
  return { right, left };
}

export function buildCatFrames(): CatFrames {
  return buildCatSet(CAT_UPPER);
}

export function buildFancyCatFrames(): CatFrames {
  return buildCatSet(CAT_UPPER_FANCY);
}

export function buildDiamond(colour: string): HTMLCanvasElement {
  return buildCanvas(DIAMOND, { ...PALETTE, C: colour, W: "#ffffff" });
}

// Fail fast on a mistyped prop grid (uneven rows / unknown palette char), the
// same way the other sprites are asserted — a typo throws at load, not later.
for (const name of Object.keys(PROPS) as PropName[]) buildProp(name);
