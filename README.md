# Cordelia Islands

A wee browser platformer in loving homage to Taito's Rainbow Islands (1987), starring Cordelia, a real and extremely fluffy cat.

![Cordelia mid-climb, pursued by a robot hoover](docs/screenshot.png)

## What it is

You are Cordelia. You climb a tall island by firing rainbows, which are weapons, platforms and traps all at once. Fire one through an enemy and it pops in a puff of sparkles. Walk up a standing rainbow like a wee hill, or land on it hard and ride the collapse down onto whatever was underneath. The island scrolls as you climb. There are diamonds to collect on the way up, and a celebration waiting at the summit.

The enemies are drawn from the real Cordelia's actual nemeses: the robot hoover, spiders, and bouncy balls.

Everything here is original. The pixel art is hand-drawn (and stored as text, see below), the level is our own, and the music and sound effects are synthesised in the browser with WebAudio. Rainbow Islands belongs to Taito; this is a tribute, not a copy.

## Controls

| Key | Action |
| --- | ------ |
| Left / right arrows | scamper |
| Z | jump (hold for a full jump, tap for a hop) |
| X | fire a rainbow |
| M | mute |

Landing hard on a rainbow starts to break it: you have about half a second to jump off again before it falls away. Walking across one never breaks it.

## Getting started

You will need [bun](https://bun.sh/).

```bash
git clone git@github.com:ohnotnow/cordelia-islands.git
cd cordelia-islands
bun install
bun run dev
```

Then open http://localhost:3000 and press a key. Sound starts on the first key press, as browsers require.

## How it is put together

Plain TypeScript drawing to a single canvas at 320x240, scaled up with crisp pixels. No game engine and no runtime dependencies.

- `src/main.ts` - game loop, camera, score, HUD and wiring
- `src/player.ts` - Cordelia's physics; platforms are one-way, arcade rules, so she jumps up through them
- `src/rainbow.ts` - the rainbow itself: half-ring geometry, growth, expiry, stomping and collapse
- `src/enemy.ts` - the hoover patrols, the spiders dangle, the balls bounce
- `src/level.ts` - the island as an ASCII tile map
- `src/sprites.ts` - every sprite as a character grid with a named palette
- `src/audio.ts` - sound effects and the theme tune, all raw oscillators

The sprites being text means you can open `src/sprites.ts` and edit Cordelia's fur with a keyboard. Rows are length-checked at load, so a typo fails fast in the browser console.

There is also a small debug handle for the curious: in the browser console, `__cordelia.debug()` returns the live game state.

## Contributing

This is a small, personal, for-the-joy-of-it project, but you are welcome to fork it and tinker. There is no test suite; verification is playing it. If you spot a bug, an issue with a screenshot is perfect. That is how most of this game's physics got fixed.

## Licence

[MIT](LICENSE).
