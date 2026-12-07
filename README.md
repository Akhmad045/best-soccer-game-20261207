[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Akhmad045/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Akhmad045/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Garuda Cup — Monsoon Night Football

An original 5-a-side arcade soccer game, built for the [make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600) (referral code `4g7knchf`). Vanilla JavaScript on a 2D canvas — no library, no network, all art drawn in code.

**Garuda FC (red) vs Komodo FC (teal)** under the floodlights on a rainy night: a marked pitch with penalty boxes and spots, two goals with nets, a scoreboard and a 2:00 match clock. You control the Garuda player nearest the ball; the game auto-switches on possession changes, or press Q to switch yourself.

## How to play

- **WASD / arrows** — move
- **Shift** — sprint (drains stamina, shown as a ring around your player; it regrows when you ease off)
- **Space** — pass to the best teammate in the direction you face
- **Click** — pass toward the pointer
- **Hold X or K** — charge a shot (watch the power meter), release to shoot — shots rise off the grass, with a shadow that stays behind
- **Q** — switch player · **R** — restart · **Enter / click** — kick off

Score a goal and the crowd erupts — the stands jump, confetti falls, and a GOAL! banner goes up. Full time brings the result screen with shots and passes for both sides; press R to play again.

Teammates spread out and make runs when you have the ball; opponents press the carrier and mark; the goalkeeper holds the line between ball and goal and dives at fast shots. Tackle by pressing the carrier to win it back.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`game/index.html` opens in desktop Chrome and plays with no network request.

## Layout

- `game/src/config.js` — tuning constants and team definitions
- `game/src/state.js` — match state, kickoff, clock, goals, the fixed match step
- `game/src/physics.js` — ball physics, goal detection, passing, shooting
- `game/src/ai.js` — stamina, goalkeeper positioning, outfield AI, autopilot
- `game/src/art.js` — everything drawn: pitch, crowd, players, ball, scoreboard
- `game/src/input.js` — keyboard and mouse input
- `game/src/render.js` — one frame per screen (title, play, goal, full time)
- `game/src/shots.js` — screenshot staging: the same match code, autopilot-driven
- `game/src/main.js` — boot and the game loop
- `test/game-logic.mjs` — unit tests (`node --test test/game-logic.mjs`)

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` via `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
