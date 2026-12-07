# Garuda Cup — Monsoon Night Football: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an original 5-a-side arcade soccer game ("Garuda Cup — Monsoon Night Football") as a make.fun bounty entry: vanilla canvas 2D, no library, no network, playable in desktop Chrome, with screenshots staged from the same code.

**Architecture:** Pure game logic (config/state/physics/ai) with no DOM dependency, unit-tested in Node; thin DOM layer (input/render/main) for canvas + keyboard/mouse; `?shot=` staging replays the real step function with an autopilot so screenshots are real renders.

**Tech Stack:** Vanilla JS ES modules, HTML canvas 2D, Node 22 (tests + main.ts entrypoint), headless Chromium for screenshots/playtest.

**Spec:** Task handoff from coordinator (bounty best-soccer-game-20261207-1600, concept "Garuda Cup — Monsoon Night Football"); kit RULES.txt in `~/workspace/makefun/kits-20261207-2341/soccer-kit/best-soccer-game-20261207-1600-kit/`.

## Global Constraints

- game/ is plain static files, no network, no eval/new Function, no service worker, no cookies; game/index.html opens in desktop Chrome and plays.
- main.ts (Node 22 stdlib only) at repo root copies game/ + screenshots/ to /output and writes /output/dossier.json via buildDossier from vendor/makefun-game.ts (kit copy, UNCHANGED).
- screenshots/ 3–4 JPEG, first by name is the cover, each ≤256 KiB, long side ≤1280, short side ≥480; dossier ≤1.5 MiB.
- LICENSE OSI-approved (MIT) at root; repo public GitHub, owned by Akhmad045, with .makefun/owner.json wallet 6efyq5bhHAWw7eAhFCfuku5Y3SgsjdHheD9opuD3w4wU.
- README carries the THREE LIVE make.fun badges + bounty link + referral code 4g7knchf.
- Match: 2:00 clock, Garuda FC (red) vs Komodo FC (teal), 5-a-side, top-down pitch, goals at each end.
- Controls: WASD/arrows move, Shift sprint (stamina), Space pass, X/K shoot (hold to charge, shots rise with z-height + shadow), mouse click passes toward pointer, Q switch player, R restart, Enter/click start.
- main.ts must take its final content from ≥2 messages; at least one game file revised after first write.

## Review Focus

- Ball crossing the goal line outside the mouth must bounce, not score — test in physics.
- A shot staged for screenshots must freeze mid-flight with z > 0 — test in shots staging via step function.
- Sprint with empty stamina must not move faster than base speed — test in state.
- Keeper must never leave the goal area chasing the ball upfield — test in ai.
- Full-time must be reachable from a running clock in exactly 120 s of steps — test in state.

## File layout

Workdir: `~/workspace/makefun/entries-20261207-2341/soccer-game/`

- `game/index.html`, `game/package.json` ({"type":"module"} so Node tests can import game/src/*.js), `game/src/config.js`, `game/src/state.js`, `game/src/physics.js`, `game/src/ai.js`, `game/src/art.js`, `game/src/input.js`, `game/src/render.js`, `game/src/shots.js`, `game/src/main.js`
- `test/game-logic.mjs`, `docs/plan.md`, `shots.json`, `README.md`, `LICENSE`, `.makefun/owner.json`, `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `screenshots/1-cover.jpg`, `2-goal.jpg`, `3-shot.jpg`, `4-fulltime.jpg`

## Tasks

### Task 1: Tests first (TDD red)

**Files:**
- Create: `test/game-logic.mjs`

**Interfaces:**
- Consumes: `createMatch(seed)` from state.js; `stepBall(ball, dt)`, `checkGoal(ball)`, `choosePassTarget(state, passer, dir)`, `shootBall(state, player, power)` from physics.js; `keeperTarget(state, keeper)`, `staminaStep(player, sprinting, dt)` from ai.js/state.js.
- Produces: failing tests that define ball friction, bounce, goal detection, pass targeting, stamina, clock, keeper, shot rise, kickoff reset.

- [ ] Step 1: Write `test/game-logic.mjs` with 10 tests: (1) ball friction reduces speed over 1 s; (2) ball bounces off top touchline (vy flips); (3) ball crossing right goal line inside the mouth returns 'home' goal; (4) ball crossing the line outside the mouth bounces, no goal; (5) pass targeting picks the teammate most aligned with the facing direction; (6) stamina drains while sprinting and regenerates when not; (7) clock reaches 0 after 120 s of steps and phase becomes 'fulltime'; (8) keeper target lies on the line between ball and own-goal centre; (9) shoot with power 1 gives the ball vz > 0 and more speed than power 0.2; (10) kickoff reset puts the ball at centre and all players in formation.
- [ ] Step 2: Run `node --test test/game-logic.mjs`. Expected: FAIL (modules do not exist yet).

### Task 2: Config + state + physics (green)

**Files:**
- Create: `game/src/config.js`, `game/src/state.js`, `game/src/physics.js`

**Interfaces:**
- `config.js` exports PITCH (x, y, w, h, goalHalfWidth, box depth), MATCH_SECONDS = 120, speeds, stamina rates, team defs GARUDA/KOMODO.
- `state.js` exports `createMatch(seed)` → {scoreHome, scoreAway, clock, phase, players[10], ball, stats, rng}; `tickClock(state, dt)`; `resetKickoff(state, kickingTeam)`; `applyGoal(state, team)`.
- `physics.js` exports `stepBall(ball, dt)`, `checkGoal(ball)` → 'home'|'away'|null, `choosePassTarget(state, passer, dir)`, `shootBall(state, player, power)`, `passBall(state, passer, target)`.

- [ ] Step 1: Implement config.js (pitch 1280×720 canvas; pitch x 90..1190, y 110..610; goal mouth half-width 70; box depth 110/width 260; ball radius 9; player radius 13; walk 200 px/s, sprint 300 px/s; stamina drain 30/s, regen 15/s; match 120 s).
- [ ] Step 2: Implement state.js (5 per side: GK + 4 outfield, formations; ball at centre; clock 120; phase 'title'; stats shotsHome/shotsAway).
- [ ] Step 3: Implement physics.js (friction 0.98^per-step decay; wall bounce except goal mouth; post bounce at mouth edges; z gravity; pass = velocity toward receiver lead point; shoot = speed 500+500*power toward opponent goal with vz 180+260*power).
- [ ] Step 4: Run `node --test test/game-logic.mjs`. Expected: PASS (10/10).

### Task 3: AI

**Files:**
- Create: `game/src/ai.js`

**Interfaces:**
- Exports `keeperTarget(state, keeper)` → {x, y}; `aiMove(state, player, dt)` → {x, y} desired velocity; `autopilotInput(state)` → {move, sprint, pass, shoot} for the controlled side (used by shots.js and by AI when no human input).

- [ ] Step 1: Implement keeper positioning (on the ball–goal-centre line, clamped inside the box, dives: burst speed when a fast ball is close and heading at goal).
- [ ] Step 2: Implement outfield AI: nearest outfielder presses the carrier; others mark / hold formation spots; teammates spread and make runs toward space when their side has the ball.
- [ ] Step 3: Implement autopilotInput: chase ball, pass when a teammate is better placed, shoot when within 320 px of the opponent goal.
- [ ] Step 4: Re-run tests. Expected: PASS.

### Task 4: Art + render + input

**Files:**
- Create: `game/src/art.js`, `game/src/render.js`, `game/src/input.js`, `game/index.html`, `game/package.json`

**Interfaces:**
- `art.js` exports draw functions: `drawPitch(ctx)`, `drawCrowd(ctx, excitement, t)`, `drawPlayers(ctx, state)`, `drawBall(ctx, ball)`, `drawScoreboard(ctx, state)`, `drawBanner(ctx, text, sub)`, `drawConfetti(ctx, particles)`.
- `render.js` exports `draw(state, screen, ui)` and screen constants SCREEN_TITLE/PLAY/GOAL/FULLTIME.
- `input.js` exports `createInput(canvas)` → {takeActions(), moveVector(), pointer} with ACTION_PASS/SHOOT_START/SHOOT_RELEASE/SWITCH/RESTART/CONFIRM.

- [ ] Step 1: Implement art.js: striped mown pitch, marked lines (touchlines, halfway, centre circle + spot, penalty boxes + spots, corner arcs), goals with nets, crowd dots in the stands that jump with excitement, confetti particles, players as kit-coloured discs with numbers + facing tick + stamina ring on the controlled player, ball white with shadow offset by z, scoreboard top-centre (GAR score – score KOM + MM:SS clock).
- [ ] Step 2: Implement render.js: draws pitch, crowd, players, ball, scoreboard, then screen overlays (title with controls, GOAL! banner, full-time result with shots stats + "Press R").
- [ ] Step 3: Implement input.js: WASD/arrows, Shift sprint, Space pass, X/K shoot charge/release, Q switch, R restart, Enter/click confirm, mouse click = pass toward pointer.
- [ ] Step 4: Implement index.html (canvas #game 1280×720, module src ./src/main.js, dark page background, status line for screen readers).

### Task 5: Main loop + shot staging

**Files:**
- Create: `game/src/main.js`, `game/src/shots.js`, `shots.json`

**Interfaces:**
- `main.js`: boot, fixed 1/60 s step loop, screens title/play/goal/fulltime, kickoff reset after goals, full-time on clock 0, R restart; `?shot=cover|goal|shot|fulltime` stages the scene via shots.js and sets window.__shotReady.
- `shots.js` exports `stageShot(name, match)` → {screen, ui}: runs the real step function with autopilotInput from a fixed seed; cover = mid-match 1–0 at 1:23; goal = frozen at GOAL! celebration; shot = frozen mid-flight with ball z > 0; fulltime = clock run to 0 with a final score.

- [ ] Step 1: Implement main.js loop (auto-switch controlled player to nearest to ball on possession change; goal → 2.5 s celebration → kickoff; clock runs only in play).
- [ ] Step 2: Implement shots.js staging (deterministic seed 7; goal scene simulates until a goal, then holds celebration; shot scene simulates until ball z > 40 heading at goal; fulltime scene sets clock to 3 s and simulates to 0).
- [ ] Step 3: Write shots.json mapping the four screenshot names to their ?shot= queries.
- [ ] Step 4: Serve with `node serve.ts` and smoke-test each ?shot= URL in headless Chromium; confirm window.__shotReady and zero console errors.

### Task 6: Entrypoint, server, docs, license, claim

**Files:**
- Create: `main.ts`, `serve.ts`, `README.md`, `LICENSE`, `.makefun/owner.json`
- Copy: `vendor/makefun-game.ts` (kit copy, UNCHANGED)

**Interfaces:**
- `main.ts` modelled on starter/main.ts: copies game/ + screenshots/ to /output, writes dossier.json via buildDossier. Written in one message, then REVISED in a separate later message (add a success log line) so thinking_revised holds.
- `serve.ts` tiny static server for game/ (own wording, modelled on starter/serve.ts).

- [ ] Step 1: Write main.ts (first version).
- [ ] Step 2: Write serve.ts, README.md (three live badges verbatim + bounty link + referral 4g7knchf + how to play), LICENSE (MIT, SPDX line, Copyright (c) 2026 Akhmad045), .makefun/owner.json.
- [ ] Step 3: Copy vendor/makefun-game.ts from the kit unchanged (verify byte-identical with sha256).
- [ ] Step 4: Revise main.ts in a separate message (add success log line). Revise at least one game file after its first write (e.g. a render polish fix found in playtest).

### Task 7: Screenshots

**Files:**
- Create: `screenshots/1-cover.jpg`, `2-goal.jpg`, `3-shot.jpg`, `4-fulltime.jpg`

- [ ] Step 1: Capture each ?shot= scene at 1280×720 via headless Chromium (Playwright chromium or /opt/meta-chromium/chrome --headless --screenshot), JPEG quality ~85, verify each ≤256 KiB.
- [ ] Step 2: Read each image file and visually confirm: cover shows whole pitch, both goals, both teams, ball, scoreboard, clock; goal shows GOAL! banner + confetti + jumping crowd; shot shows the ball risen with shadow; fulltime shows result screen.
- [ ] Step 3: Re-capture after any final code edit; verify saved files are the fresh renders.

### Task 8: Local verification + playtest

- [ ] Step 1: `node --test test/game-logic.mjs` — all pass.
- [ ] Step 2: CDP/Playwright playtest with headless Chromium: title → start, move, pass, shoot, a goal scored, clock runs to full-time, result screen shows, restart works; ZERO console errors and ZERO failed network requests. Fix every bug found (each fix: failing test or reproduction first, per systematic-debugging).
- [ ] Step 3: `MAKEFUN_OUTPUT_DIR=/tmp/soccer-out1 node main.ts` and `/tmp/soccer-out2` — byte-identical trees (diff -r); dossier.json ≤1.5 MiB; game/ no external references (grep clean); no symlinks.
- [ ] Step 4: Verify screenshots are the fresh renders and visually inspected.

### Task 9: GitHub push (serialized)

**Files:**
- Create: `~/workspace/makefun/push-entry-20261207-2341-soccer.py` (modelled on push-entry-20261207-0341-point-and-click.py; copy its create_repo_serialized; repo Akhmad045/best-soccer-game-20261207; flock ~/workspace/makefun/.github-repo-create.lock; ≥60 s spacing; 60→180→600 s backoff; API-only push blob → tree → commit → ref; topics incl. makefun; homepage = bounty URL).

- [ ] Step 1: Write the push script.
- [ ] Step 2: Run it; verify every pushed file byte-identical via the API (tree blobs vs local hashes). No git fetch/checkout/status/log on remote objects.
- [ ] Step 3: Report repo URL + commit SHA to the coordinator. Do NOT bundle/check/submit.
