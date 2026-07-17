# Cordelia Islands — project guide for Claude

A browser platformer in homage to Taito's Rainbow Islands (1987), starring Cordelia, the developer's real silver-grey cat. Plain TypeScript drawing to one `<canvas>` (320×240 logical, scaled up with crisp pixels), served by Bun. No game engine, no runtime dependencies. Repo: github.com/ohnotnow/cordelia-islands (public, MIT, owner `ohnotnow`).

Read this first, then `ait` and `ant` for the deeper "what" and "why" (see **Where the reasoning lives** below). You should not need to deep-dive the code to get oriented.

## Running and verifying

```bash
bun run dev        # bun --hot index.ts → http://localhost:3000
bunx tsc --noEmit  # typecheck (there is no test suite — see below)
```

- **Always run with `bun --hot` (i.e. `bun run dev`), never plain `bun index.ts`.** Plain `bun index.ts` bundles the frontend once at startup and then serves stale code forever — you will edit files and see no change. If behaviour seems not to update, confirm the served bundle actually contains your change (`curl -s localhost:3000 | grep -o '/_bun/[^"]*\.js'` then grep that chunk for a new symbol) and restart the server if in doubt.
- **There is no test suite, by design** (a fun project). Do not add one or write "write tests" issues. Verify changes by *playing*: drive the running game with `playwright-cli` and read live state from the in-page debug handle rather than guessing from screenshots.
- **Debug handle:** `globalThis.__cordelia.debug()` returns live game state (player x/y/vy/grounded, rainbows, enemies, score, lives, camera, flags). `globalThis.__cordelia.game` exposes the live `player`, `rainbows`, and `enemies` for staging test scenarios. This is the primary verification tool — instrument, don't screenshot-archaeology.

## Architecture (all under `src/`)

- `main.ts` — the game loop (fixed 1/60 timestep), camera, score/HUD, `restart()`, `spawnEnemies()`, diamond list, state flags (`islandClear`, `gameOver`, etc.), the HMR guard, and the debug handle.
- `player.ts` — Cordelia's physics: walk/jump with release-cut, one-way platforms, rainbow surface-following, respawn.
- `rainbow.ts` — the rainbow: half-ring (semicircle) geometry, growth sweep, expiry with blink, stomp→break→collapse.
- `enemy.ts` — a single `Enemy` class with a `kind` switch: `roomba` (patrols), `spider` (dangles on a thread), `ball` (bounces). Shared kill/poof/draw.
- `level.ts` — the island as an ASCII `MAP` (character grid), `TILE`/`COLS`/`ROWS`, `ENEMY_SPAWNS`, `solidAt`/`solidAtPx`, and `buildLevelCanvas()` which pre-renders the whole island once.
- `sprites.ts` — every sprite as a character grid + a named `PALETTE`; `buildCanvas()` renders a grid to a canvas. Rows are length-asserted at load, so a typo fails fast in the browser console.
- `audio.ts` — all sound: SFX (jump/land/fire/collect/pop/collapse/hurt/fanfare) and an original chip theme loop, synthesised with WebAudio oscillators. Lazily unlocked on first keydown (autoplay policy).
- `input.ts` — keyboard state (held + edge-triggered presses).
- `index.ts` (root) — the Bun server. `index.html` (root) — page shell, canvas, controls legend.

## Core mechanics and invariants (do not regress these)

- **The rainbow is the heart.** It is weapon, platform, and collapsing trap. If a change makes firing/climbing rainbows feel worse, it is the wrong change. Geometry is a **half-annulus** ('n' shape, vertical feet flat on the base line), drawn per-column with circle maths — never `ctx.arc()` (it anti-aliases and fights the pixel look).
- **Platforms are one-way (arcade rules).** She jumps up *through* them and lands on top; there is no side collision and no head-bump. Sprites visually overlap brick when passing through — that is authentic, not a bug.
- **Traversal model (three rules, keep it this small):** platforms only catch from above; every surface (rainbow arcs + exposed tile tops) competes for her feet and the highest eligible one wins; walking never breaks a rainbow, a hard *jump*-landing does.
- **Stomp grace:** landing hard on a rainbow arms it — it stays solid and juddering for ~0.45s (`BREAK_DELAY`) so you can jump off again, then it falls. This is the arcade climbing rhythm.
- **Respawn:** losing a life respawns at the nearest safe ledge at-or-below where she fell (not the island base). Only game-over → restart returns to the bottom.
- **Enemies are Cordelia's real-life nemeses** — robot hoover, spiders, bouncy balls. Keep new enemy designs in that register (household nemeses, not generic monsters); a Loch Ness monster would break the lore. Only the materialising part of a fired rainbow, or a collapsing one, kills; a standing arch is scenery.

## Conventions

- **Homage, not clone.** All art/levels/music are original; the arcade screenshots (gitignored, not in the repo) are tone references only. Never use Taito assets. Rainbow Islands is Taito's.
- **Art is text.** Sprites stay character grids in `sprites.ts`; palettes stay named. Editable in any editor, diffable, no asset pipeline.
- **Simple over clever; YAGNI.** Plain canvas, small modules, no dependencies, no engine.
- **Chunky and legible.** Big readable pixels, high-contrast HUD — the developer has limited eyesight; low-contrast UI is a defect.
- **British English** throughout.
- **Playful tone is welcome** — PURRFECT! banners, sparkles, cat puns. This is a joyful project.

## Bun specifics

- Use `bun` / `bun run` / `bun install` / `bun --hot` — never node/npm/pnpm/vite/ts-node.
- Server is `Bun.serve()` with an HTML import (`import index from "./index.html"`); Bun's bundler transpiles `src/*.ts` referenced from the HTML. No webpack/esbuild/vite.
- Bun auto-loads `.env`; no dotenv. (There are no secrets in this project.)
- Note: this is **plain TypeScript + canvas — no React**, despite what generic Bun scaffolding suggests.

## Where the reasoning lives (`ait` + `ant`)

The full "what" and "why" are tracked, not in code comments. Use them before big changes:

- **`ait`** (issue tracker) — epics/tasks. Round two ("from toy to game") is closed; **round three** (`rainbow-vEmzD`: five themed islands incl. Scottish + Japanese, rising water, and a "John Waters Kitsch Mode" of fancier art + glitter) is open. `ait ready` for what's next; `ait show <id>` for a spec; closed issues carry verification notes worth reading.
- **`ant`** (notebook) — the *why*. `ant foundation` (project vision — what it is and isn't), plus ADRs: one-way platforms, rainbow geometry (sine→half-ring), the "Enemy cast" lore, and the round-three decisions note. Read `ant foundation` at session start.

## Working notes / gotchas learned the hard way

- `playwright-cli eval` takes a **single JS expression** — use the comma operator for multi-step, or multi-statement strings SyntaxError silently.
- Per-command playwright latency (~0.3s) aliases fast game state and is long enough for a rainbow to expire (6s) or a patrolling enemy to kill an idle player. **Stage multi-step browser tests in one command chain**, and when scripting kills, restart first and vaporise stray enemies (`e.poofTime = 99`) or a frozen game-over state silently no-ops everything after.
- After a server restart + reload, the first playwright eval can run in the dead pre-reload page context (mutations lost, return value looks fine) — do a throwaway read eval first, then read back staged state before trusting it.
- Git writes are blocked for the agent in this environment (by the developer's policy). Hand the developer the `git add/commit/push` commands rather than retrying.
