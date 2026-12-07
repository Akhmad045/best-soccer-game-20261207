// The screenshot scenes behind ?shot=cover|goal|shot|fulltime. Each one plays
// the real match forward from a fresh kickoff, steered by the same autopilot
// that drives the away team, so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { resetKickoff, stepMatch, applyGoal } from './state.js';
import { SCREEN_PLAY, SCREEN_GOAL, SCREEN_FULLTIME } from './render.js';

const MAX_SIM_SECONDS = 115;
const T = 4.2; // fixed crowd-animation time, so the frame repeats exactly

/** Run the real match until `predicate(state)` is true, or the cap runs out. */
function simulateUntil(state, predicate, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i++) {
    stepMatch(state, null, STEP);
    if (predicate(state)) return true;
  }
  return false;
}

function isGoal(state) {
  return state.phase === 'goal';
}

/**
 * Set `state` to the named scene (cover, goal, shot or fulltime; any other
 * name is cover) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  resetKickoff(state, 'home');

  if (name === 'goal') {
    // Play until someone scores, then freeze mid-celebration.
    if (!simulateUntil(state, isGoal, MAX_SIM_SECONDS)) applyGoal(state, 'home');
    state.celebrateT = 1.8;
    return { screen: SCREEN_GOAL, ui: { power: 0 }, t: T };
  }

  if (name === 'shot') {
    // Play until a shot is rising toward a goal, then freeze mid-flight.
    simulateUntil(
      state,
      (s) => s.ball.z > 60 && Math.abs(s.ball.vx) > 300,
      MAX_SIM_SECONDS,
    );
    return { screen: SCREEN_PLAY, ui: { power: 0.85 }, t: T };
  }

  if (name === 'fulltime') {
    // Play for a goal first, then run the last three seconds out.
    simulateUntil(state, isGoal, 100);
    if (state.phase === 'goal') {
      // Let the celebration finish and the match resume.
      simulateUntil(state, (s) => s.phase === 'play', 5);
    }
    state.clock = 3;
    simulateUntil(state, (s) => s.phase === 'fulltime', 10);
    return { screen: SCREEN_FULLTIME, ui: { power: 0 }, t: T };
  }

  // Cover: a goal, then a kickoff and a few seconds of open play, with the
  // clock set to 1:23 so the scoreboard reads mid-match.
  if (simulateUntil(state, isGoal, MAX_SIM_SECONDS)) {
    state.phase = 'play';
    state.celebrateT = 0;
    state.confetti = [];
    state.crowd = 0.25;
    resetKickoff(state, state.goalScorer === 'home' ? 'away' : 'home');
    state.clock = 83;
    simulateUntil(state, () => false, 4);
  } else {
    state.clock = 83;
  }
  return { screen: SCREEN_PLAY, ui: { power: 0 }, t: T };
}
