// Garuda Cup — Monsoon Night Football: tuning constants and team definitions.
// One job: every number the rest of the game shares, in one place.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const STEP = 1 / 60;

// The pitch, top-down, goals at the left and right ends.
export const PITCH = {
  x: 90,
  y: 110,
  w: 1100,
  h: 500,
};
// Half the width of a goal mouth (mouth is 140 px tall, centred on the pitch).
export const GOAL_HALF = 70;
// Penalty box: depth from the goal line, half-height.
export const BOX_DEPTH = 120;
export const BOX_HALF = 150;
// Penalty spot distance from the goal line.
export const SPOT_DIST = 84;
// A shot only counts as a goal while the ball is below the crossbar height.
export const CROSSBAR_Z = 26;
// How far into the net a scored ball travels before the net stops it.
export const NET_DEPTH = 28;

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATE_SECONDS = 2.5;

export const BALL_R = 9;
export const PLAYER_R = 13;
export const WALK_SPEED = 215;
export const SPRINT_SPEED = 315;
export const PLAYER_ACCEL = 2400;
export const KEEPER_SPEED = 260;
export const BALL_FRICTION = 1.1; // exponential decay rate per second
export const BALL_Z_GRAVITY = 900;
export const BALL_BOUNCE = 0.6; // wall bounce keeps 60% of speed
export const BALL_Z_BOUNCE = 0.45;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 30; // per second while sprinting
export const STAMINA_REGEN = 15; // per second while not sprinting
export const SPRINT_MIN = 5; // need this much stamina to start sprinting

export const PASS_SPEED = 540;
export const SHOOT_MIN_SPEED = 520;
export const SHOOT_MAX_SPEED = 1000;
export const SHOOT_MIN_RISE = 140;
export const SHOOT_MAX_RISE = 460;
export const TACKLE_SECONDS = 0.5; // opponent pressed against the carrier steals
export const KEEPER_HOLD_SECONDS = 0.25; // keeper distributes this long after a catch — quick, or a striker tackles them in the mouth
export const KICK_IMMUNITY = 0.25; // seconds after a pass/shot during which nobody can trap the ball
export const TRAP_MAX_SPEED = 420; // a ball faster than this cannot be trapped — it flies past
export const KEEPER_TRAP_MAX_SPEED = 650; // a keeper can smother a ball up to this fast

export const TEAMS = {
  home: { name: 'Garuda FC', short: 'GAR', kit: '#d92038', trim: '#ffffff', attack: 1 },
  away: { name: 'Komodo FC', short: 'KOM', kit: '#0e9b8a', trim: '#ffe9a8', attack: -1 },
};

// Formation spots as fractions of the pitch (home defends left, attacks right).
// Order: goalkeeper, defender, defender, midfielder, forward.
export const FORMATION = [
  { fx: 0.04, fy: 0.5 },
  { fx: 0.24, fy: 0.26 },
  { fx: 0.24, fy: 0.74 },
  { fx: 0.44, fy: 0.36 },
  { fx: 0.46, fy: 0.64 },
];
export const NUMBERS = [1, 4, 5, 8, 9];
