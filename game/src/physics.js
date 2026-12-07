// Garuda Cup: ball physics, passing and shooting. Pure functions over the
// match state — no DOM, so Node tests drive them directly.
import {
  PITCH, GOAL_HALF, CROSSBAR_Z, NET_DEPTH, BALL_R, BALL_FRICTION,
  BALL_Z_GRAVITY, BALL_BOUNCE, BALL_Z_BOUNCE, PASS_SPEED, KICK_IMMUNITY,
  SHOOT_MIN_SPEED, SHOOT_MAX_SPEED, SHOOT_MIN_RISE, SHOOT_MAX_RISE, TEAMS,
} from './config.js';

const CY = PITCH.y + PITCH.h / 2;

/** Advance the ball one step: friction, height (gravity + bounce), walls. */
export function stepBall(ball, dt) {
  // Rolling friction: exponential decay, same at any frame rate.
  const keep = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.hypot(ball.vx, ball.vy) < 2) { ball.vx = 0; ball.vy = 0; }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a shot rises, gravity brings it back, it bounces once or twice.
  ball.vz -= BALL_Z_GRAVITY * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = ball.vz < -40 ? -ball.vz * BALL_Z_BOUNCE : 0;
  }

  // Top and bottom touchlines always bounce.
  if (ball.y < PITCH.y + BALL_R) { ball.y = PITCH.y + BALL_R; ball.vy = Math.abs(ball.vy) * BALL_BOUNCE; }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) { ball.y = PITCH.y + PITCH.h - BALL_R; ball.vy = -Math.abs(ball.vy) * BALL_BOUNCE; }

  // Goal lines: inside the mouth and under the crossbar the ball flies into
  // the net; anywhere else (or over the bar) it bounces off the line/post.
  const inMouth = Math.abs(ball.y - CY) < GOAL_HALF - 2;
  const underBar = ball.z < CROSSBAR_Z;
  if (ball.x < PITCH.x + BALL_R) {
    if (inMouth && underBar) {
      ball.x = Math.max(ball.x, PITCH.x - NET_DEPTH);
      ball.vx *= 0.9;
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * BALL_BOUNCE;
    }
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (inMouth && underBar) {
      ball.x = Math.min(ball.x, PITCH.x + PITCH.w + NET_DEPTH);
      ball.vx *= 0.9;
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE;
    }
  }
}

/** Which team scored, if the ball is in a net under the crossbar. */
export function checkGoal(ball) {
  if (ball.z >= CROSSBAR_Z) return null;
  if (Math.abs(ball.y - CY) >= GOAL_HALF) return null;
  if (ball.x > PITCH.x + PITCH.w) return 'home'; // Garuda attack right
  if (ball.x < PITCH.x) return 'away';
  return null;
}

/**
 * The best teammate to pass to in direction `dir` (unit vector): the most
 * aligned with the pass, near enough to reach, never the keeper unless no
 * outfielder is ahead. Falls back to the nearest outfield teammate.
 */
export function choosePassTarget(state, passer, dir) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p === passer || p.team !== passer.team) continue;
    const dx = p.x - passer.x;
    const dy = p.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx * dir.x + dy * dir.y) / dist;
    if (p.role === 'keeper' && align < 0.9) continue;
    const score = align * 2 - dist / 900;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (best) return best;
  let nearest = null;
  let nearestD = Infinity;
  for (const p of state.players) {
    if (p === passer || p.team !== passer.team || p.role === 'keeper') continue;
    const d = (p.x - passer.x) ** 2 + (p.y - passer.y) ** 2;
    if (d < nearestD) { nearestD = d; nearest = p; }
  }
  return nearest;
}

/** Pass: the ball travels to the receiver's lead point, then runs loose. */
export function passBall(state, passer, target) {
  const lead = 0.25;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / dist) * PASS_SPEED;
  state.ball.vy = (dy / dist) * PASS_SPEED;
  state.ball.vz = 0;
  state.owner = -1;
  state.kickT = KICK_IMMUNITY;
  state.lastTouch = passer.team;
  if (passer.team === 'home') state.stats.passesHome += 1;
  else state.stats.passesAway += 1;
}

/** Shoot at the opponent's goal: faster and higher the longer the charge. */
export function shootBall(state, player, power) {
  const p = Math.max(0.15, Math.min(1, power));
  const attack = TEAMS[player.team].attack;
  const goalX = attack > 0 ? PITCH.x + PITCH.w : PITCH.x;
  // Aim at the far post side of the goal from where the shooter stands.
  const aimY = CY + (player.y < CY ? GOAL_HALF * 0.55 : -GOAL_HALF * 0.55);
  const dx = goalX - state.ball.x;
  const dy = aimY - state.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = SHOOT_MIN_SPEED + (SHOOT_MAX_SPEED - SHOOT_MIN_SPEED) * p;
  state.ball.vx = (dx / dist) * speed;
  state.ball.vy = (dy / dist) * speed;
  state.ball.vz = SHOOT_MIN_RISE + (SHOOT_MAX_RISE - SHOOT_MIN_RISE) * p;
  state.owner = -1;
  state.kickT = KICK_IMMUNITY;
  state.lastTouch = player.team;
  if (player.team === 'home') state.stats.shotsHome += 1;
  else state.stats.shotsAway += 1;
}
