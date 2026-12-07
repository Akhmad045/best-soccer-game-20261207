// Garuda Cup: everything drawn on the canvas — the monsoon-night pitch,
// the stands and their crowd, the players, the ball and its shadow, the
// scoreboard, banners and confetti. Pure drawing: no game logic here.
import { PITCH, GOAL_HALF, BOX_DEPTH, BOX_HALF, SPOT_DIST, CANVAS_W, TEAMS } from './config.js';

const CY = PITCH.y + PITCH.h / 2;

/** The pitch: mown stripes, marked lines, boxes, spots, corner arcs. */
export function drawPitch(ctx) {
  // Night grass, mown in alternating stripes.
  ctx.save();
  ctx.fillStyle = '#1d7a37';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = '#1a6d31';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  // A few monsoon puddles catching the floodlights.
  ctx.fillStyle = 'rgba(180, 220, 255, 0.10)';
  ctx.beginPath(); ctx.ellipse(420, 300, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(880, 460, 90, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(640, 180, 55, 16, 0, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Touchlines and goal lines.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, CY, 80, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, CY, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - BOX_DEPTH,
      CY - BOX_HALF, BOX_DEPTH, BOX_HALF * 2,
    );
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - 55,
      CY - 100, 55, 200,
    );
    ctx.beginPath(); ctx.arc(gx + dir * SPOT_DIST, CY, 4, 0, Math.PI * 2); ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * SPOT_DIST, CY, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
    [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a1); ctx.stroke();
  }
  ctx.restore();
}

/** The goals: white posts and a net drawn as a fine mesh. */
export function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    ctx.save();
    // Net.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const y = CY - GOAL_HALF + (i * GOAL_HALF * 2) / 6;
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + dir * 26, y); ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      const x = gx + dir * (i * 26) / 3;
      ctx.beginPath(); ctx.moveTo(x, CY - GOAL_HALF); ctx.lineTo(x, CY + GOAL_HALF); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, CY - GOAL_HALF); ctx.lineTo(gx, CY + GOAL_HALF);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, CY - GOAL_HALF, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, CY + GOAL_HALF, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/**
 * The stands: four banks of spectator dots around the pitch. Dots jump
 * higher the more excited the crowd is (a goal sets excitement to 1).
 */
export function drawCrowd(ctx, excitement, t) {
  ctx.save();
  // Stand boards.
  ctx.fillStyle = '#12263f';
  ctx.fillRect(20, 30, CANVAS_W - 40, 56);
  ctx.fillRect(20, 634, CANVAS_W - 40, 56);
  ctx.fillRect(20, 110, 52, 500);
  ctx.fillRect(1208, 110, 52, 500);
  // Advertising hoardings with the cup's own sponsors (fictional), kept
  // clear of the scoreboard in the middle.
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('GARUDA CUP  •  MONSOON NIGHT FOOTBALL', 420, 54);
  ctx.textAlign = 'left';
  ctx.fillText('NASI GORENG ENERGY DRINK  •  BATIK AIRLINES', 860, 54);
  const dots = ['#ff5a5a', '#ffd23f', '#7fd4ff', '#ffffff', '#ff9de2', '#9dff8a'];
  let i = 0;
  const jump = (x, y, phase) => {
    const lift = excitement * (6 + 6 * Math.abs(Math.sin(t * 9 + phase)));
    ctx.fillStyle = dots[i % dots.length];
    i += 1;
    ctx.beginPath(); ctx.arc(x, y - lift, 3.4, 0, Math.PI * 2); ctx.fill();
  };
  for (let x = 100; x < 1180; x += 14) {
    jump(x, 76, x * 0.11);
    jump(x, 650, x * 0.13 + 2);
  }
  for (let y = 140; y < 600; y += 14) {
    jump(46, y, y * 0.09);
    jump(1234, y, y * 0.07 + 1);
  }
  ctx.restore();
}

/** One player: kit disc, number, facing tick, stamina ring when controlled. */
export function drawPlayer(ctx, p, controlled) {
  const team = TEAMS[p.team];
  ctx.save();
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 4, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Kit.
  ctx.fillStyle = team.kit;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 17, p.y + p.faceY * 17);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Controlled-player ring + stamina arc.
  if (controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = p.stamina < 25 ? '#ff5a5a' : '#7dff8a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 23, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.stroke();
  }
  ctx.restore();
}

/** The ball: a shadow on the grass, then the ball itself lifted by z. */
export function drawBall(ctx, ball) {
  ctx.save();
  const lift = ball.z;
  const shadowScale = Math.max(0.45, 1 - lift / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 3, 10 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ball.x, by, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Classic pentagon patches.
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath(); ctx.arc(ball.x, by, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x - 6, by - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 6, by - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x, by + 6, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Confetti pieces from a goal celebration. */
export function drawConfetti(ctx, pieces) {
  ctx.save();
  for (const c of pieces) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
  ctx.restore();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The scoreboard, top centre: names, score, clock. */
export function drawScoreboard(ctx, state) {
  ctx.save();
  const w = 420;
  const x = (CANVAS_W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8, 20, 36, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ff6b6b';
  ctx.textAlign = 'right';
  ctx.fillText('GARUDA', x + 118, y + 23);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.scoreHome}  –  ${state.scoreAway}`, x + w / 2, y + 23);
  ctx.fillStyle = '#4dd8c8';
  ctx.textAlign = 'left';
  ctx.fillText('KOMODO', x + w - 118, y + 23);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 17px monospace, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtClock(state.clock), x + w / 2, y + 62);
  ctx.restore();
}

/** Big centre banner (GOAL!, FULL TIME, ...) with a smaller line under it. */
export function drawBanner(ctx, big, small) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8, 20, 36, 0.72)';
  ctx.fillRect(0, 268, CANVAS_W, 132);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(big, CANVAS_W / 2, 312);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText(small, CANVAS_W / 2, 362);
  ctx.restore();
}

/** Shot-power meter, drawn on the grass near the bottom of the pitch. */
export function drawPowerMeter(ctx, power) {
  ctx.save();
  const w = 200;
  const x = (CANVAS_W - w) / 2;
  const y = 584;
  ctx.fillStyle = 'rgba(8, 20, 36, 0.85)';
  ctx.beginPath(); ctx.roundRect(x - 10, y - 8, w + 20, 30, 8); ctx.fill();
  ctx.fillStyle = '#22384f';
  ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = power > 0.75 ? '#ff5a5a' : '#ffd23f';
  ctx.fillRect(x, y, w * power, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', CANVAS_W / 2, y - 16);
  ctx.restore();
}
