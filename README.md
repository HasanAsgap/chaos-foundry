[![Chaos Foundry — physics sandbox](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/HasanAsgap/chaos-foundry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/HasanAsgap/chaos-foundry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# CHAOS FOUNDRY — a physics sandbox game

Build towers, launch carts, flood the foundry, and blow it all up. A complete
offline physics sandbox that runs from static files in a desktop browser —
no network requests, no build step, keyboard + mouse.

## What is inside

- **Falling-sand powder sim** — sand, water, lava, acid, gunpowder with real
  reactions (lava + water = stone + steam, lava ignites gunpowder, acid
  dissolves wood and metal).
- **Verlet rigid bodies** — boxes, crates, planks, steel balls, wheels, carts
  and ragdolls, with contact-weld stacking so towers stand, then topple as a
  unit when TNT goes off.
- **Gadgets** — TNT (chain reactions), magnets, black holes, fans, spring
  pads and portal pairs.
- **3 worlds** — Foundry (normal gravity), Skyworks (near zero-G), Floodgate
  (low gravity, water-heavy).
- **3 challenges with goals** — Tower (topple the flag into the drop zone),
  Bridge (roll the ball to the far pad), Target (sink the ball in the ring).
  Clearing a challenge pays 8,000 points.
- **Deterministic staged scenes** for screenshots: `?scene=hero|vehicle|magnet|challenge&freeze=N&seed=7`.

## Play

Open `game/index.html` in Chrome (or serve `game/` with any static server).
Drag to build, right-click to erase, mouse wheel changes brush size.
Hotkeys: `1–0`/`Q–X` tools, `Space` pause, `C` clear, `B` brush, `R` rotate,
`H` hide hints, `M` mute, `D` demo tower.

## Screenshots

![Tower mid-collapse](screenshots/01-hero-collapse.jpg)
![Demo tower, full toolbar](screenshots/02-demo-tower.jpg)
![Cart mid-flight off the ramp](screenshots/03-vehicle-flight.jpg)
![Tower challenge cleared — flag in the drop zone](screenshots/04-challenge-clear.jpg)

## Layout

- `game/` — the playable game (static HTML/CSS/JS, custom engine, no deps).
- `main.ts` — make.fun entrypoint: copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json`.
- `vendor/makefun-game.ts` — make.fun kit file, copied unchanged.
- `serve.ts` — tiny static server for local play-testing.

## License

MIT — see `LICENSE`.
