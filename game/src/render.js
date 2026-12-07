// Garuda Cup: the renderer — paints one frame for a screen. It reads the
// match state and the art helpers; it never changes the state.
import { CANVAS_W, CANVAS_H, TEAMS } from './config.js';
import {
  drawPitch, drawGoals, drawCrowd, drawPlayer, drawBall, drawConfetti,
  drawScoreboard, drawBanner, drawPowerMeter,
} from './art.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = CANVAS_W * dpr;
  canvas.height = CANVAS_H * dpr;
  ctx.scale(dpr, dpr);

  function drawWorld(state, t) {
    ctx.fillStyle = '#0b1a2b';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawCrowd(ctx, state.crowd, t);
    drawPitch(ctx);
    drawGoals(ctx);
    // Players sorted by y so nearer ones draw over farther ones.
    const players = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of players) drawPlayer(ctx, p, state.players[state.controlled] === p);
    drawBall(ctx, state.ball);
    drawConfetti(ctx, state.confetti);
    drawScoreboard(ctx, state);
  }

  function drawTitle(state, t) {
    drawWorld(state, t);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 20, 36, 0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('GARUDA CUP', CANVAS_W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Monsoon Night Football', CANVAS_W / 2, 248);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#ff8a8a';
    ctx.fillText('Garuda FC  vs  Komodo FC', CANVAS_W / 2, 300);
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '19px sans-serif';
    ctx.fillText('WASD / arrows — move      Shift — sprint      Space — pass', CANVAS_W / 2, 372);
    ctx.fillText('Hold X or K — charge a shot, release to shoot      Click — pass to pointer', CANVAS_W / 2, 402);
    ctx.fillText('Q — switch player      R — restart      2:00 on the clock, most goals wins', CANVAS_W / 2, 432);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px sans-serif';
    const pulse = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press Enter or click to kick off', CANVAS_W / 2, 512);
    ctx.restore();
  }

  function drawFulltime(state) {
    drawWorld(state, 0);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 20, 36, 0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const homeWon = state.scoreHome > state.scoreAway;
    const draw = state.scoreHome === state.scoreAway;
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('FULL TIME', CANVAS_W / 2, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`Garuda FC  ${state.scoreHome} – ${state.scoreAway}  Komodo FC`, CANVAS_W / 2, 258);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = draw ? '#cfe6ff' : homeWon ? '#ff8a8a' : '#4dd8c8';
    ctx.fillText(
      draw ? 'A draw under the monsoon rain.' : homeWon ? 'Garuda lift the cup!' : 'Komodo take the cup.',
      CANVAS_W / 2, 316,
    );
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      `Shots on goal — Garuda ${state.stats.shotsHome} · Komodo ${state.stats.shotsAway}    Passes — Garuda ${state.stats.passesHome} · Komodo ${state.stats.passesAway}`,
      CANVAS_W / 2, 372,
    );
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press R to play again', CANVAS_W / 2, 452);
    ctx.restore();
  }

  /** Paint the frame for `screen`; `ui` carries the shot-power meter. */
  function draw(state, screen, ui, t) {
    if (screen === SCREEN_TITLE) drawTitle(state, t);
    else if (screen === SCREEN_FULLTIME) drawFulltime(state);
    else {
      drawWorld(state, t);
      if (screen === SCREEN_GOAL) {
        const scorer = state.goalScorer === 'home' ? 'Garuda FC' : 'Komodo FC';
        drawBanner(ctx, 'GOAL!', `${scorer} score — ${state.scoreHome} : ${state.scoreAway}`);
      } else if (ui && ui.power > 0) {
        drawPowerMeter(ctx, ui.power);
      }
      if (screen === SCREEN_PLAY) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Space pass · X shoot · Shift sprint · Q switch', 24, 700);
        ctx.restore();
      }
    }
  }

  return { draw };
}
