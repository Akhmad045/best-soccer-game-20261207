// Unit tests for Garuda Cup game logic (ball physics, passing, stamina,
// clock, goal detection, keeper positioning). Run: node --test test/game-logic.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PITCH, MATCH_SECONDS } from '../game/src/config.js';
import { createMatch, tickClock, resetKickoff, applyGoal } from '../game/src/state.js';
import { stepBall, checkGoal, choosePassTarget, shootBall, passBall } from '../game/src/physics.js';
import { keeperTarget, staminaStep } from '../game/src/ai.js';

const STEP = 1 / 60;

function ballAt(x, y, vx = 0, vy = 0, z = 0, vz = 0) {
  return { x, y, vx, vy, z, vz };
}

test('ball friction reduces speed over 1 second', () => {
  const b = ballAt(640, 360, 400, 0);
  const start = Math.hypot(b.vx, b.vy);
  for (let i = 0; i < 60; i++) stepBall(b, STEP);
  const end = Math.hypot(b.vx, b.vy);
  assert.ok(end < start * 0.7, `speed should decay: ${start} -> ${end}`);
  assert.ok(end > 0, 'ball should still be moving');
});

test('ball bounces off the top touchline (vy flips)', () => {
  const b = ballAt(640, PITCH.y + 2, 0, -300);
  stepBall(b, STEP);
  assert.ok(b.vy > 0, `vy should flip positive, got ${b.vy}`);
  assert.ok(b.y >= PITCH.y, 'ball should stay inside the pitch');
});

test('ball crossing the right goal line inside the mouth is a home goal', () => {
  const b = ballAt(PITCH.x + PITCH.w - 2, 360, 400, 0);
  stepBall(b, STEP);
  assert.equal(checkGoal(b), 'home');
});

test('ball crossing the goal line outside the mouth bounces, no goal', () => {
  const b = ballAt(PITCH.x + PITCH.w - 2, PITCH.y + 20, 400, 0);
  stepBall(b, STEP);
  assert.equal(checkGoal(b), null);
  assert.ok(b.vx < 0, `vx should flip negative, got ${b.vx}`);
  assert.ok(b.x <= PITCH.x + PITCH.w, 'ball should stay inside');
});

test('pass targeting picks the teammate most aligned with the facing direction', () => {
  const m = createMatch(7);
  const passer = m.players[1]; // Garuda outfielder
  passer.x = 640; passer.y = 360;
  // Put one teammate straight ahead (right) and one behind (left).
  const ahead = m.players[2]; ahead.x = 900; ahead.y = 360;
  const behind = m.players[3]; behind.x = 400; behind.y = 360;
  const target = choosePassTarget(m, passer, { x: 1, y: 0 });
  assert.equal(target, ahead);
});

test('stamina drains while sprinting and regenerates when not', () => {
  const p = { stamina: 100 };
  for (let i = 0; i < 60; i++) staminaStep(p, true, STEP);
  assert.ok(p.stamina < 80, `sprinting should drain stamina, got ${p.stamina}`);
  const drained = p.stamina;
  for (let i = 0; i < 60; i++) staminaStep(p, false, STEP);
  assert.ok(p.stamina > drained, 'resting should regenerate stamina');
  assert.ok(p.stamina <= 100, 'stamina caps at 100');
});

test('clock reaches 0 after 120 seconds of steps and phase becomes fulltime', () => {
  const m = createMatch(7);
  m.phase = 'play';
  for (let i = 0; i < MATCH_SECONDS / STEP; i++) tickClock(m, STEP);
  assert.ok(m.clock <= 0, `clock should reach 0, got ${m.clock}`);
  assert.equal(m.phase, 'fulltime');
});

test('keeper target lies on the line between ball and own-goal centre', () => {
  const m = createMatch(7);
  const keeper = m.players[0]; // Garuda keeper, defends the left goal
  const goalCentre = { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
  const target = keeperTarget(m, keeper);
  // Keeper stands a few steps off the line, toward the ball.
  const dx = target.x - goalCentre.x;
  const dy = target.y - goalCentre.y;
  const bx = m.ball.x - goalCentre.x;
  const by = m.ball.y - goalCentre.y;
  const cross = dx * by - dy * bx;
  const ballDist = Math.hypot(bx, by);
  assert.ok(Math.abs(cross) / ballDist < 2, `keeper should sit on the ball-goal line, cross=${cross}`);
  assert.ok(target.x >= PITCH.x && target.x <= PITCH.x + 130, 'keeper stays near its own goal');
});

test('shoot with full power rises and travels faster than a weak shot', () => {
  const m1 = createMatch(7);
  const p1 = m1.players[1]; p1.x = 640; p1.y = 360;
  m1.ball.x = 640; m1.ball.y = 360;
  shootBall(m1, p1, 1);
  const strong = { speed: Math.hypot(m1.ball.vx, m1.ball.vy), vz: m1.ball.vz };
  const m2 = createMatch(7);
  const p2 = m2.players[1]; p2.x = 640; p2.y = 360;
  m2.ball.x = 640; m2.ball.y = 360;
  shootBall(m2, p2, 0.2);
  const weak = { speed: Math.hypot(m2.ball.vx, m2.ball.vy), vz: m2.ball.vz };
  assert.ok(strong.vz > 0, 'a shot should rise');
  assert.ok(strong.speed > weak.speed, `full power ${strong.speed} should beat weak ${weak.speed}`);
  assert.ok(strong.vz > weak.vz, 'full power should rise higher');
});

test('kickoff reset puts the ball at centre and players in formation', () => {
  const m = createMatch(7);
  m.ball.x = 100; m.ball.y = 100; m.ball.vx = 500;
  m.players[1].x = 100; m.players[1].y = 100;
  resetKickoff(m, 'home');
  assert.equal(m.ball.x, PITCH.x + PITCH.w / 2);
  assert.equal(m.ball.y, PITCH.y + PITCH.h / 2);
  assert.equal(m.ball.vx, 0);
  assert.equal(m.ball.vy, 0);
  // Every player is back near its home spot.
  for (const p of m.players) {
    assert.ok(Math.abs(p.x - p.homeX) < 1 && Math.abs(p.y - p.homeY) < 1, 'player should be at home spot');
  }
});

test('applyGoal increments the score and starts a celebration', () => {
  const m = createMatch(7);
  m.phase = 'play';
  applyGoal(m, 'home');
  assert.equal(m.scoreHome, 1);
  assert.equal(m.phase, 'goal');
  assert.ok(m.celebrateT > 0, 'celebration timer should be set');
});

test('a pass travels instead of being re-trapped by the passer', async () => {
  const { stepMatch } = await import('../game/src/state.js');
  const m = createMatch(7);
  resetKickoff(m, 'home');
  const passer = m.players[4];
  m.owner = 4;
  m.ball.x = passer.x; m.ball.y = passer.y;
  m.ball.vx = 0; m.ball.vy = 0;
  const startX = passer.x;
  const startY = passer.y;
  stepMatch(m, { mx: 0, my: 0, sprint: false, pass: true, shoot: false, shootPower: 0, click: null }, STEP);
  assert.equal(m.owner, -1, 'the pass should release the ball');
  for (let i = 0; i < 30; i++) {
    stepMatch(m, { mx: 0, my: 0, sprint: false, pass: false, shoot: false, shootPower: 0, click: null }, STEP);
  }
  const moved = Math.hypot(m.ball.x - startX, m.ball.y - startY);
  assert.ok(moved > 120, `the pass should travel, only moved ${moved}`);
  assert.notEqual(m.owner, 4, 'the passer must not re-trap their own pass');
});

test('a fast shot flies past an outfielder standing in its path', async () => {
  const { stepMatch } = await import('../game/src/state.js');
  const m = createMatch(7);
  resetKickoff(m, 'home');
  m.ball.x = 600; m.ball.y = 360; m.ball.vx = 900; m.ball.vy = 0;
  m.players[6].x = 640; m.players[6].y = 360; // away defender in the shot's path
  m.owner = -1;
  for (let i = 0; i < 10; i++) {
    stepMatch(m, { mx: 0, my: 0, sprint: false, pass: false, shoot: false, shootPower: 0, click: null }, STEP);
    if (m.phase === 'goal') break;
  }
  assert.notEqual(m.owner, 6, 'the defender must not trap a 900 px/s shot');
  assert.ok(m.ball.x > 700 || m.phase === 'goal', `the shot should travel on, ball at ${m.ball.x}`);
});
