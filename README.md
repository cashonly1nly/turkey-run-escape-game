# Turkey Run — A Thanksgiving Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/cashonly1nly/turkey-run-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/cashonly1nly/turkey-run-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A complete, original 2D side-scrolling runner for make.fun bounty `turkey-run-game-01` ($250 total; entries close 2026-11-29 02:00 UTC, no entry fee). Thanksgiving is coming and you are the main course: sprint away from the farm at dusk, leap fences and hay bales, dodge foxes and the farmer himself, grab corn for points and golden feathers for a shield — three lives, a speed that keeps rising, and a best score to chase.

## Play it

Serve `game/` with any static server and open `index.html` — for example, from this directory:

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules run from static files in any desktop browser. Everything is drawn with canvas vector art and CSS; sound effects are synthesized with the Web Audio API.

## Controls

| Input | Action |
|---|---|
| Space / ↑ / W | Jump — press again in the air to flap (double jump) |
| ↓ / S | Dive down fast |
| P / Esc | Pause |
| M | Mute / unmute |
| Tap / click | Jump (on-screen JUMP button on touch devices) |

## The escape

- **Obstacles:** wooden fences and hay bales to leap, foxes that dart toward you, and the farmer himself stalking in from the right. Touching one costs a life — unless a golden feather's shield takes the hit instead.
- **Pickups:** corn cobs (+10) in arcs over the track, and golden feathers (+50) floating high up — only a well-timed double-flap reaches them. Each feather also grants a shield that absorbs one hit.
- **Speed & levels:** the run gets faster with every metre, and each level tightens the obstacle spacing. Dodging a fox or the farmer earns a +5 bonus.
- **Lives & score:** three lives, a brief flash of invulnerability after each hit, and the score is distance plus pickups. The best score is kept in the browser between visits.
- **Screenshots:** the four images in `screenshots/` are real renders of the game, staged by `game/src/shots.js` (`?shot=start|play|feather|end`) and captured with `node shots.mjs`.

## Files

- `game/index.html` — the page, touch buttons and styles
- `game/src/main.js` — boot, fixed-step loop, screens (title / play / paused / game over)
- `game/src/world.js` — the runner simulation: physics, spawning, collisions, score
- `game/src/render.js` — all canvas drawing: dusk sky, parallax farm, turkey, fox, farmer
- `game/src/input.js` — keyboard and touch input
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files)
- `game/src/shots.js` — autopilot staging for the screenshots
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded random source (`?seed=N` replays the same farm)
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
