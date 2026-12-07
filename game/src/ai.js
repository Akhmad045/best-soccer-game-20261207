// Garuda Cup: stamina, goalkeeper positioning and outfield AI, plus the
// autopilot that drives a side when no human is steering it (used by the
// ?shot= staging and by the away team). Pure functions over match state.
import {
  PITCH, GOAL_HALF, BOX_DEPTH, BOX_HALF, STAMINA_MAX, STAMINA_DRAIN,
  STAMINA_REGEN, SPRINT_MIN, WALK_SPEED, SPRINT_SPEED, KEEPER_SPEED,
  TACKLE_SECONDS, KEEPER_HOLD_SECONDS, TEAMS,
} from './config.js';
import { choosePassTarget, passBall, shootBall } from './physics.js';

const CY = PITCH.y + PITCH.h / 2;

/** Stamina: sprinting drains it, everything else regrows it, capped 0..100. */
export function staminaStep(player, sprinting, dt) {
  if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
  else player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
}

/** Can this player sprint right now? Needs stamina in the tank. */
export function canSprint(player) {
  return player.stamina > SPRINT_MIN;
}

/** Where the keeper should stand: on the line from the ball to the centre
 * of its own goal, a few steps off the line, never out of the box. */
export function keeperTarget(state, keeper) {
  const ownGoalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const attack = TEAMS[keeper.team].attack;
  const dx = state.ball.x - ownGoalX;
  const dy = state.ball.y - CY;
  const dist = Math.hypot(dx, dy) || 1;
  const standOff = 30;
  let x = ownGoalX + (dx / dist) * standOff;
  let y = CY + (dy / dist) * standOff;
  // Stay inside the box, between the posts.
  const minX = keeper.team === 'home' ? PITCH.x + 6 : PITCH.x + PITCH.w - BOX_DEPTH;
  const maxX = keeper.team === 'home' ? PITCH.x + BOX_DEPTH : PITCH.x + PITCH.w - 6;
  x = Math.max(minX, Math.min(maxX, x));
  y = Math.max(CY - BOX_HALF + 20, Math.min(CY + BOX_HALF - 20, y));
  // Face the ball.
  keeper.faceX = dx / dist;
  keeper.faceY = dy / dist;
  return { x, y };
}

/** Move a player toward a point at a speed; returns the velocity used. */
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { x: 0, y: 0 };
  const s = Math.min(speed, dist / dt);
  return { x: (dx / dist) * s, y: (dy / dist) * s };
}

function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

function goalDistance(player) {
  const gx = ownGoalX(player.team === 'home' ? 'away' : 'home');
  return Math.hypot(gx - player.x, CY - player.y);
}

/**
 * One AI decision for one outfield player: returns the velocity it wants.
 * The ball carrier dribbles upfield, shoots in range and passes when a
 * teammate is open; the nearest defender presses the carrier; the rest hold
 * shifted formation spots and mark; everyone chases a loose ball.
 */
export function aiMove(state, player, dt) {
  const ball = state.ball;
  const owner = state.owner >= 0 ? state.players[state.owner] : null;
  const myTeamHasIt = owner && owner.team === player.team;
  const speed = WALK_SPEED;
  // Fast running costs stamina, exactly like the human player's sprint:
  // an exhausted player can only walk until stamina comes back.
  const fast = canSprint(player) ? SPRINT_SPEED : WALK_SPEED;

  // The carrier: dribble toward goal, shoot in range, pass when pressed.
  // One decision per cooldown so the carrier does not pass every frame.
  if (owner === player) {
    if (player.role === 'keeper') {
      player.holdT += dt;
      if (player.holdT > KEEPER_HOLD_SECONDS) {
        const target = choosePassTarget(state, player, { x: TEAMS[player.team].attack, y: 0 });
        if (target) { passBall(state, player, target); player.holdT = 0; }
      }
      return { x: 0, y: 0 };
    }
    if (player.actT > 0) {
      const gx = ownGoalX(player.team === 'home' ? 'away' : 'home');
      return moveToward(player, gx, CY + (player.y - CY) * 0.5, fast, dt);
    }
    if (goalDistance(player) < 380 && ball.z === 0) {
      shootBall(state, player, 0.55 + state.rng() * 0.45);
      player.actT = 0.8;
      return { x: 0, y: 0 };
    }
    // Pressed by an opponent right on top of them? Usually pass to the
    // best open teammate — but sometimes dribble straight through the press.
    let pressed = false;
    for (const p of state.players) {
      if (p.team !== player.team && Math.hypot(p.x - player.x, p.y - player.y) < 34) pressed = true;
    }
    if (pressed && state.rng() < 0.45) {
      const target = choosePassTarget(state, player, { x: TEAMS[player.team].attack, y: 0 });
      if (target) { passBall(state, player, target); player.actT = 0.8; return { x: 0, y: 0 }; }
    }
    const gx = ownGoalX(player.team === 'home' ? 'away' : 'home');
    return moveToward(player, gx, CY + (player.y - CY) * 0.5, fast, dt);
  }

  // Loose ball: the nearest player of each side chases its intercept point.
  if (!owner) {
    let nearest = null;
    let nearestD = Infinity;
    for (const p of state.players) {
      if (p.team !== player.team || p.role === 'keeper') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    if (nearest === player) {
      const t = Math.min(0.5, Math.hypot(ball.x - player.x, ball.y - player.y) / Math.max(1, Math.hypot(ball.vx, ball.vy)));
      return moveToward(player, ball.x + ball.vx * t, ball.y + ball.vy * t, fast, dt);
    }
  }

  // Keeper: hold the ball–goal line, dive at a fast ball aimed at the goal —
  // cutting to where the ball will cross the line, not where it is now.
  // A loose ball in the box is the keeper's: rush it before a striker does.
  if (player.role === 'keeper') {
    const inBox = (player.team === 'home' ? ball.x < PITCH.x + BOX_DEPTH + 60 : ball.x > PITCH.x + PITCH.w - BOX_DEPTH - 60)
      && Math.abs(ball.y - CY) < BOX_HALF + 40;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (!owner && inBox && ballSpeed < 300) {
      return moveToward(player, ball.x, ball.y, KEEPER_SPEED * 1.5, dt);
    }
    const headingAtGoal = (player.team === 'home' ? ball.vx < -200 : ball.vx > 200)
      && Math.abs(ball.y - CY) < GOAL_HALF + 60;
    if (ballSpeed > 380 && headingAtGoal && Math.hypot(ball.x - player.x, ball.y - player.y) < 320) {
      const goalX = ownGoalX(player.team);
      const t = Math.max(0, (goalX - ball.x) / ball.vx);
      const interceptY = ball.y + ball.vy * Math.min(t, 0.6);
      return moveToward(player, goalX + (player.team === 'home' ? 14 : -14), interceptY, KEEPER_SPEED * 1.7, dt);
    }
    const t = keeperTarget(state, player);
    return moveToward(player, t.x, t.y, KEEPER_SPEED, dt);
  }

  // Opponent has it: the nearest outfielder presses the carrier.
  if (owner && owner.team !== player.team) {
    let nearest = null;
    let nearestD = Infinity;
    for (const p of state.players) {
      if (p.team !== player.team || p.role === 'keeper') continue;
      const d = Math.hypot(p.x - owner.x, p.y - owner.y);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    if (nearest === player) return moveToward(player, owner.x, owner.y, fast, dt);
    // The rest mark the nearest opponent, shifted toward their own goal.
    let mark = null;
    let markD = Infinity;
    for (const p of state.players) {
      if (p.team === player.team) continue;
      const d = Math.hypot(p.x - player.homeX, p.y - player.homeY);
      if (d < markD) { markD = d; mark = p; }
    }
    if (mark) return moveToward(player, mark.x * 0.7 + player.homeX * 0.3, mark.y * 0.7 + player.homeY * 0.3, speed, dt);
  }

  // We have it: spread out — push upfield from the home spot, make a run.
  if (myTeamHasIt) {
    const push = TEAMS[player.team].attack * 90;
    const tx = player.homeX + push;
    const ty = player.homeY + (ball.y - CY) * 0.25;
    return moveToward(player, tx, ty, speed, dt);
  }

  // Default: drift back to the formation spot.
  return moveToward(player, player.homeX, player.homeY, speed, dt);
}

/**
 * Autopilot for the human side (used by ?shot= staging): chases the ball,
 * dribbles toward goal, shoots in range, passes when pressed. Returns the
 * same input shape main.js reads: {mx, my, sprint, pass, shoot, shootPower}.
 */
export function autopilotInput(state) {
  const me = state.players[state.controlled];
  const ball = state.ball;
  const owner = state.owner >= 0 ? state.players[state.owner] : null;
  const gx = ownGoalX(me.team === 'home' ? 'away' : 'home');
  if (owner === me) {
    // Fresh off a trap, the carrier settles first — same pause the AI gets —
    // instead of passing the ball away the instant a defender closes in.
    if (me.actT > 0) {
      const gdx = gx - me.x;
      const gdy = (CY + (me.y - CY) * 0.5) - me.y;
      const gd = Math.hypot(gdx, gdy) || 1;
      return { mx: gdx / gd, my: gdy / gd, sprint: true, pass: false, shoot: false, shootPower: 0 };
    }
    if (goalDistance(me) < 380 && ball.z === 0) return { mx: 0, my: 0, sprint: false, pass: false, shoot: true, shootPower: 0.9 };
    let pressed = false;
    for (const p of state.players) {
      if (p.team !== me.team && Math.hypot(p.x - me.x, p.y - me.y) < 40) pressed = true;
    }
    // Pressed hard: sometimes slip a pass out, usually dribble through it.
    if (pressed && state.rng() < 0.45) return { mx: 0, my: 0, sprint: false, pass: true, shoot: false, shootPower: 0 };
    const dx = gx - me.x;
    const dy = (CY + (me.y - CY) * 0.5) - me.y;
    const d = Math.hypot(dx, dy) || 1;
    return { mx: dx / d, my: dy / d, sprint: true, pass: false, shoot: false, shootPower: 0 };
  }
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  // Slow down as a loose ball gets close, so the run ends on the ball —
  // but chase a carrier at full speed, or the tackle never arrives.
  const slow = owner ? 1 : Math.min(1, d / 80);
  return { mx: (dx / d) * slow, my: (dy / d) * slow, sprint: d > 30, pass: false, shoot: false, shootPower: 0 };
}
