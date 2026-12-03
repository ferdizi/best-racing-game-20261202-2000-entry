# Ember Coast GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ferdizi/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ferdizi/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D canvas racing game, built for the make.fun "Make the best racing game" bounty. Six drivers with six different car silhouettes race three laps on two tracks: **Ember Coast** (a sunny coastal loop with a hairpin that punishes late braking) and **Neon Loop** (a night-city loop of long sweepers). The field rubber-bands so the race stays close to the flag.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). Pick a track with `1` / `2`, press `Enter`, wait for the lights, then drive with the arrow keys or WASD. Brake early for the hairpin. `R` races again.

- **Lap counter, speed readout, timer and minimap** are always on screen.
- **Drift:** steer hard at speed and the car steps out with smoke and skid marks.
- **Sound:** synthesised engine, tyre scrub and countdown beeps (WebAudio, no files).

## Layout

- `game/index.html` — the page; `game/src/` — one clear job per file (config, track geometry, cars, AI, race state, input, audio, particles, world rendering, HUD, bootstrap).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real browser renders: the cover (finish-line pack on the hairpin exit), the track-select menu, the Neon drift pack, and the results card.
