# Starfall Survey

[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dimah28/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dimah28/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Survey** — expedition of the ISV Kestrel. A complete space
exploration game that runs in a desktop browser from static files, no
network request. Fly one star map, scan six worlds, mind your fuel and the
asteroid belt, and bring the haul home.

## The game

- **Fly** the Kestrel with real thrust and drift: WASD or arrow keys to
  thrust, hold the mouse button to steer toward the pointer, Space to brake.
- **Survey six sites**: rocky Veyra (Ferrite), Ossa Minor (Basalt), ice
  world Tessaline (Water Ice), gas giant Keth-9 (Helium-3), the Halcyon
  derelict (Xenocrystal + a fuel cache), and the Pale Anomaly (Void Spore).
  Press **E** near a site to scan it — the further the site, the richer
  the haul, so the route is a decision.
- **Fuel is the clock**: thrust burns it, docking at Meridian Station
  refuels and repairs the hull. Run dry far from home and you drift.
- **The belt bites**: asteroids cost 12 hull a hit. Lose the hull and the
  signal is lost.
- **The ship's log** records every survey with its mission time, and the
  cargo hold lists the haul. Survey all six sites to complete the mission.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static server. Node 22, no
dependencies, no build step. Sound is synthesized with WebAudio — no
audio files.

## Screenshots

Staged deterministically with `?shot=start|play|scan|complete&seed=1`
(see `game/src/shots.js`, an autopilot that plays the real rules):

```sh
node serve.ts --port 8123
node shot.mjs 8123 screenshots start play scan complete
```

1. `1-title.jpg` — title over the live map
2. `2-flight.jpg` — mid-expedition, 3 of 6 surveyed
3. `3-scan.jpg` — scanning Ossa Minor, ring at 45%
4. `4-complete.jpg` — mission complete, 323 cr haul

## Layout

- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` (Node 22 stdlib only)
- `game/src/config.js` — tuning, palette, the star map
- `game/src/world.js` — flight, scanning, fuel/hull, belt, log, cargo
- `game/src/render.js` — all drawing: map, HUD, log panel, screens
- `game/src/input.js` — keyboard + pointer
- `game/src/audio.js` — WebAudio bleeps (scan, discovery, hit, dock)
- `game/src/shots.js` — autopilot screenshot staging
- `game/src/main.js` — boot + fixed-step loop
- `game/src/random.js` — seeded RNG for the starfield and belt
- `vendor/makefun-game.ts` — make.fun library, copied unchanged

Entry for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
"Make the best space exploration game" ($175, 50 paid places). MIT licensed.
