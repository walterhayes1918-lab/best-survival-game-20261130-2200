# EMBERWOOD — Survive the Long Night

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/walterhayes1918-lab/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/walterhayes1918-lab/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete original survival game that runs offline in a desktop browser from
its own static files. You are a lone wanderer in Emberwood forest. Gather wood,
stone and berries by day, build a campfire and spike walls before dark, and hold
the firelight while wolves hunt through the night. Survive until the dawn of
Day 4 — and eat before hunger eats you.

## How to play

- **Move** with WASD or the arrow keys.
- **Click** (or press Space) to chop the nearest tree or rock, pick berries,
  and swing your axe at wolves.
- **E** eats a berry, **Q** eats meat. Hunger drains faster at night; starving
  drains health. Standing near a lit campfire while fed slowly heals you.
- **B** (or the buttons at the bottom, or keys 1 / 2) opens building: a
  **campfire** (6 wood + 3 stone) lights the dark and keeps wolves at bay, a
  **spike wall** (4 wood) blocks them and soaks their bites.
- **P** pauses, **M** mutes the synthesized WebAudio sounds.
- Wolves drop meat when slain. Berry bushes regrow. The pond slows you down.

Win by reaching the dawn of Day 4. Lose when your health reaches zero.

## The world

A seeded procedural forest (trees, rocks, berry bushes, a mill pond, clearings)
with a 90-second day/night cycle: bright day, orange dusk, and a dark night lit
only by your fire and the fireflies. `?seed=` picks a different forest;
`?shot=day|night|build|end` stages a frozen moment for screenshots.

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (balance), `random.js` (seeded RNG), `world.js` (forest
  generation and resources), `player.js` (movement, axe, eating, building),
  `enemies.js` (wolves), `render.js` (canvas drawing, light and HUD),
  `audio.js` (synthesized sounds), `input.js` (keyboard and mouse),
  `ui.js` (objectives and buttons), `shots.js` (staged screenshot states),
  `main.js` (game loop and day/night cycle).
- `main.ts` — the Node 22 entry program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with `buildDossier`.
- `screenshots/` — four real renders of the game in headless Chrome.

## Run it

Serve `game/` with any static server and open `index.html`, or run
`python3 -m http.server --directory game` and visit `http://localhost:8000/`.

## License

MIT — see [LICENSE](LICENSE).
