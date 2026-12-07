// Garuda Cup: match state — the one place a match is created, reset and
// advanced. No DOM here: pure data so Node tests can drive it directly.
import {
  PITCH, MATCH_SECONDS, GOAL_CELEBRATE_SECONDS, FORMATION, NUMBERS,
  STAMINA_MAX, TEAMS, WALK_SPEED, SPRINT_SPEED,
  TACKLE_SECONDS, TRAP_MAX_SPEED, KEEPER_TRAP_MAX_SPEED,
} from './config.js';
import { stepBall, checkGoal, choosePassTarget, passBall, shootBall } from './physics.js';
import { aiMove, autopilotInput, staminaStep, canSprint } from './ai.js';

/** Small deterministic RNG (mulberry32) so staged screenshots repeat exactly. */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spotFor(team, index) {
  const f = FORMATION[index];
  const fx = team === 'home' ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
}

function makePlayer(team, index) {
  const spot = spotFor(team, index);
  return {
    team,
    role: index === 0 ? 'keeper' : index <= 2 ? 'defender' : index === 3 ? 'midfielder' : 'forward',
    num: NUMBERS[index],
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    vx: 0, vy: 0,
    faceX: TEAMS[team].attack, faceY: 0,
    stamina: STAMINA_MAX,
    tackleT: 0, holdT: 0, actT: 0,
  };
}

/** A fresh match: 5-a-side, Garuda FC at home, clock at 2:00, title screen. */
export function createMatch(seed = 1) {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(makePlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(makePlayer('away', i));
  return {
    seed,
    rng: createRng(seed),
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0 },
    owner: -1, // index into players, or -1 when the ball is loose
    prevOwner: -1, // owner on the previous step, for change-triggered switching
    kickT: 0, // trap immunity after a pass/shot, so the kicker cannot re-trap it
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | fulltime
    celebrateT: 0,
    goalScorer: null,
    controlled: 9, // home forward nearest the centre at kickoff
    lastTouch: 'home',
    kickoffTeam: 'home',
    crowd: 0, // 0 calm .. 1 erupting
    confetti: [],
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0 },
  };
}

/** Back to kickoff positions after a goal (or at the start of the match). */
export function resetKickoff(state, kickingTeam) {
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH.y + PITCH.h / 2;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.owner = -1;
  state.prevOwner = -1;
  state.kickoffTeam = kickingTeam;
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.faceX = TEAMS[p.team].attack; p.faceY = 0;
    p.stamina = STAMINA_MAX; p.tackleT = 0; p.holdT = 0;
  }
  // The kickoff taker is the forward of the kicking team; the human controls
  // the home forward when Garuda kick off, the nearest home player otherwise.
  const taker = state.players.find((p) => p.team === kickingTeam && p.role === 'forward');
  state.controlled = kickingTeam === 'home'
    ? state.players.indexOf(taker)
    : nearestHomeToBall(state);
  state.phase = 'play';
}

export function nearestHomeToBall(state) {
  let best = 5;
  let bestD = Infinity;
  for (let i = 0; i < 5; i++) {
    const p = state.players[i];
    const d = (p.x - state.ball.x) ** 2 + (p.y - state.ball.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** A goal: update the score, start the celebration, fire the crowd. */
export function applyGoal(state, team) {
  if (team === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  state.goalScorer = team;
  state.phase = 'goal';
  state.celebrateT = GOAL_CELEBRATE_SECONDS;
  state.owner = -1;
  state.crowd = 1;
  spawnConfetti(state);
}

function spawnConfetti(state) {
  const gx = state.goalScorer === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  state.confetti = [];
  for (let i = 0; i < 120; i++) {
    state.confetti.push({
      x: gx + (state.rng() - 0.5) * 120,
      y: PITCH.y + PITCH.h / 2 + (state.rng() - 0.5) * 200,
      vx: (state.rng() - 0.5) * 260,
      vy: -60 - state.rng() * 220,
      rot: state.rng() * Math.PI * 2,
      vr: (state.rng() - 0.5) * 12,
      color: ['#ffd23f', '#d92038', '#0e9b8a', '#ffffff', '#ff8c42'][i % 5],
      life: 1.6 + state.rng() * 0.8,
    });
  }
}

/** Count the clock down; at zero the match ends. Only runs during play. */
export function tickClock(state, dt) {
  if (state.phase !== 'play') return;
  state.clock -= dt;
  if (state.clock < 1e-9) state.clock = 0;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.owner = -1;
  }
}

/** Crowd excitement decays back to calm; confetti falls and fades. */
export function stepCelebration(state, dt) {
  state.crowd = Math.max(0, state.crowd - dt * 0.35);
  for (const c of state.confetti) {
    c.vy += 320 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 740);
  if (state.phase === 'goal') {
    state.celebrateT -= dt;
    if (state.celebrateT <= 0) resetKickoff(state, state.goalScorer === 'home' ? 'away' : 'home');
  }
}

function accelToward(player, wantX, wantY, dt) {
  const k = Math.min(1, 12 * dt);
  player.vx += (wantX - player.vx) * k;
  player.vy += (wantY - player.vy) * k;
}

function clampPlayer(player) {
  player.x = Math.max(PITCH.x + 13, Math.min(PITCH.x + PITCH.w - 13, player.x));
  player.y = Math.max(PITCH.y + 13, Math.min(PITCH.y + PITCH.h - 13, player.y));
}

/**
 * One fixed step of a live match. `human` is the controlled player's input
 * ({mx, my, sprint, pass, shoot, shootPower, click}) or null, in which case
 * the autopilot steers the home side (used by ?shot= staging). Handles
 * movement, stamina, possession, tackles, passes, shots, goals and the clock.
 */
export function stepMatch(state, human, dt) {
  if (state.phase === 'goal') { stepCelebration(state, dt); return; }
  if (state.phase !== 'play') { stepCelebration(state, dt); return; }
  tickClock(state, dt);
  if (state.phase !== 'play') return;
  state.kickT = Math.max(0, state.kickT - dt);
  for (const p of state.players) p.actT = Math.max(0, p.actT - dt);

  const input = human ?? autopilotInput(state);
  const me = state.players[state.controlled];

  // --- the controlled player (human or autopilot) ---
  const sprinting = input.sprint && canSprint(me);
  staminaStep(me, sprinting, dt);
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  const mag = Math.hypot(input.mx, input.my);
  // The input vector's length is a speed fraction: the autopilot slows to
  // a stop on the ball instead of running past it.
  const wantX = mag > 0 ? (input.mx / Math.max(1, mag)) * speed * Math.min(1, mag) : 0;
  const wantY = mag > 0 ? (input.my / Math.max(1, mag)) * speed * Math.min(1, mag) : 0;
  accelToward(me, wantX, wantY, dt);
  if (mag > 0.1) { me.faceX = input.mx / mag; me.faceY = input.my / mag; }

  // --- everyone else runs their AI ---
  for (let i = 0; i < state.players.length; i++) {
    if (i === state.controlled) continue;
    const p = state.players[i];
    const v = aiMove(state, p, dt);
    accelToward(p, v.x, v.y, dt);
    const vm = Math.hypot(p.vx, p.vy);
    if (vm > 20) { p.faceX = p.vx / vm; p.faceY = p.vy / vm; }
    if (p.role !== 'keeper') staminaStep(p, vm > WALK_SPEED + 10, dt);
  }

  // --- integrate positions ---
  for (const p of state.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampPlayer(p);
  }

  // --- possession: the ball sticks to its owner, a step ahead of them ---
  if (state.owner >= 0) {
    const owner = state.players[state.owner];
    state.ball.x = owner.x + owner.faceX * 20;
    state.ball.y = owner.y + owner.faceY * 20;
    state.ball.vx = owner.vx;
    state.ball.vy = owner.vy;
    if (state.ball.z > 0) {
      state.ball.vz -= 900 * dt;
      state.ball.z = Math.max(0, state.ball.z + state.ball.vz * dt);
      if (state.ball.z === 0) state.ball.vz = 0;
    }
    // An opponent glued to the carrier steals it after a short press.
    let thief = -1;
    let thiefD = Infinity;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.team === owner.team) continue;
      const d = Math.hypot(p.x - owner.x, p.y - owner.y);
      if (d < thiefD) { thiefD = d; thief = i; }
    }
    if (thief >= 0 && thiefD < 22) {
      state.players[thief].tackleT += dt;
      if (state.players[thief].tackleT > TACKLE_SECONDS) {
        state.owner = thief;
        state.lastTouch = state.players[thief].team;
        state.players[thief].tackleT = 0;
        state.players[thief].holdT = 0;
      }
    } else if (thief >= 0) state.players[thief].tackleT = 0;
  } else if (state.kickT <= 0) {
    // Loose ball: the nearest player within reach traps it — but only a
    // ball slow enough to control. A fast shot flies past an outfielder;
    // a keeper in its path parries it instead of catching it.
    let best = -1;
    let bestD = 27;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) {
      const p = state.players[best];
      const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
      const limit = p.role === 'keeper' ? KEEPER_TRAP_MAX_SPEED : TRAP_MAX_SPEED;
      if (ballSpeed <= limit) {
        state.owner = best;
        state.lastTouch = p.team;
        p.holdT = 0;
        p.actT = 0.8; // settle: the new owner holds the ball briefly before passing on
        state.ball.vx = 0; state.ball.vy = 0;
      } else if (p.role === 'keeper') {
        // Parry: the ball spills away from the goal, popped up a little.
        const away = p.team === 'home' ? 1 : -1;
        state.ball.vx = -state.ball.vx * 0.25 + away * 120;
        state.ball.vy = state.ball.vy * 0.3 + (state.rng() - 0.5) * 260;
        state.ball.vz = 70;
        state.lastTouch = p.team;
      }
    }
  }

  // --- the controlled player's actions (only with the ball) ---
  if (state.owner === state.controlled) {
    if (input.pass || input.click) {
      let target = null;
      if (input.click) {
        const dx = input.click.x - me.x;
        const dy = input.click.y - me.y;
        const d = Math.hypot(dx, dy) || 1;
        target = choosePassTarget(state, me, { x: dx / d, y: dy / d });
      } else {
        target = choosePassTarget(state, me, { x: me.faceX, y: me.faceY });
      }
      if (target) passBall(state, me, target);
    } else if (input.shoot) {
      shootBall(state, me, input.shootPower ?? 0.7);
    }
  }

  // --- the ball runs free, and a goal ends the move ---
  if (state.owner < 0) {
    stepBall(state.ball, dt);
    const goal = checkGoal(state.ball);
    if (goal) applyGoal(state, goal);
  }

  // --- auto-switch: control follows the ball, but only when possession
  // actually changes hands — never mid-run while the ball is loose, or
  // the player you are steering would keep changing under you.
  if (state.phase === 'play' && state.owner !== state.prevOwner) {
    if (state.owner >= 0 && state.players[state.owner].team === 'home') {
      state.controlled = state.players[state.owner].role === 'keeper'
        ? nearestHomeOutfielder(state)
        : state.owner;
    } else if (state.owner < 0) {
      state.controlled = nearestHomeOutfielder(state);
    }
    state.prevOwner = state.owner;
  }

  stepCelebration(state, dt);
}

function nearestHomeOutfielder(state) {
  let best = 1;
  let bestD = Infinity;
  for (let i = 1; i < 5; i++) {
    const p = state.players[i];
    const d = (p.x - state.ball.x) ** 2 + (p.y - state.ball.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
