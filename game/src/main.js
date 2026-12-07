// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, goal celebration and full time.
//
// ?seed=N fixes the match. ?shot=cover|goal|shot|fulltime (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createMatch, resetKickoff, stepMatch } from './state.js';
import { createInput, ACTION_CONFIRM, ACTION_PASS, ACTION_SHOOT_START, ACTION_SHOOT_RELEASE, ACTION_SWITCH, ACTION_RESTART } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_FULLTIME } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_CHARGE_SECONDS = 0.8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createMatch(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.ui, scene.t);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let shotCharge = 0;
  let charging = false;
  // Debug handle for automated playtests (read-only state inspection).
  window.__garuda = { state };

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    resetKickoff(state, 'home');
    screen = SCREEN_PLAY;
    shotCharge = 0;
    charging = false;
    announce('Kick off. Garuda FC against Komodo FC. Two minutes on the clock.');
  }

  function restart() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0 };
    state.clock = 120;
    startMatch();
  }

  function switchPlayer() {
    // Cycle to the next home outfielder, nearest the ball first.
    const order = [1, 2, 3, 4]
      .map((i) => state.players[i])
      .sort((a, b) => {
        const da = (a.x - state.ball.x) ** 2 + (a.y - state.ball.y) ** 2;
        const db = (b.x - state.ball.x) ** 2 + (b.y - state.ball.y) ** 2;
        return da - db;
      });
    const current = state.players[state.controlled];
    const at = order.indexOf(current);
    const next = order[(at + 1) % order.length];
    state.controlled = state.players.indexOf(next);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_FULLTIME || screen === SCREEN_GOAL)) {
      restart();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startMatch();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SWITCH) switchPlayer();
    if (actions & ACTION_SHOOT_START) charging = true;
    if (actions & ACTION_SHOOT_RELEASE && charging) {
      charging = false;
      pendingShoot = { power: Math.max(0.15, Math.min(1, shotCharge / SHOT_CHARGE_SECONDS)) };
      shotCharge = 0;
    }
    if (actions & ACTION_PASS) pendingPass = true;
    if (click) pendingClick = click;
  }

  let pendingPass = false;
  let pendingClick = null;
  let pendingShoot = null;

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the two sides knock the ball about behind the title.
      // The clock and score are frozen — the match has not started yet.
      const savedClock = state.clock;
      const savedHome = state.scoreHome;
      const savedAway = state.scoreAway;
      state.phase = 'play';
      stepMatch(state, null, STEP);
      state.clock = savedClock;
      state.scoreHome = savedHome;
      state.scoreAway = savedAway;
      state.phase = 'title';
      return;
    }
    if (charging) shotCharge = Math.min(SHOT_CHARGE_SECONDS, shotCharge + STEP);
    const move = input.moveVector();
    const human = {
      mx: move.x, my: move.y,
      sprint: input.sprinting(),
      pass: pendingPass,
      shoot: pendingShoot !== null,
      shootPower: pendingShoot ? pendingShoot.power : 0,
      click: pendingClick,
    };
    pendingPass = false;
    pendingClick = null;
    pendingShoot = null;
    const before = state.phase;
    stepMatch(state, human, STEP);
    if (state.phase === 'goal' && before === 'play') {
      screen = SCREEN_GOAL;
      const scorer = state.goalScorer === 'home' ? 'Garuda FC' : 'Komodo FC';
      announce(`Goal! ${scorer} score. ${state.scoreHome} ${state.scoreAway}.`);
    } else if (state.phase === 'play' && screen === SCREEN_GOAL) {
      screen = SCREEN_PLAY;
    } else if (state.phase === 'fulltime') {
      screen = SCREEN_FULLTIME;
      announce(`Full time. Garuda FC ${state.scoreHome}, Komodo FC ${state.scoreAway}. Press R to play again.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const ui = { power: charging ? Math.max(0.15, Math.min(1, shotCharge / SHOT_CHARGE_SECONDS)) : 0 };
    renderer.draw(state, screen, ui, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) charging = false;
  });

  announce('Garuda Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
