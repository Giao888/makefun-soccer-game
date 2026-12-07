// Canvas painting: the striped street pitch, goals and nets, the crowd ring,
// players in readable kits, the ball with its trail and shadow, the
// scoreboard and clock, and the title, pause, goal and full-time screens.
import { COLORS, GOAL, HEIGHT, PITCH, TEAM, WIDTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#a78bfa', '#38bdf8', '#f472b6', '#a3e635'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, state) {
  // Court surround.
  ctx.fillStyle = COLORS.court;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = COLORS.courtEdge;
  ctx.fillRect(0, 0, WIDTH, PITCH.top - 8);
  // Green stripes, alternating down the pitch.
  const stripes = 10;
  const sw = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.stripeA : COLORS.stripeB;
    ctx.fillRect(PITCH.left + i * sw, PITCH.top, sw + 1, PITCH.height);
  }
  // Touchlines and markings.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.cy - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.cy - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH.cy, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
}

function drawGoal(ctx, side) {
  const x0 = side === 0 ? PITCH.left : PITCH.right;
  const dir = side === 0 ? -1 : 1;
  const top = PITCH.cy - GOAL.mouthHalf;
  const bottom = PITCH.cy + GOAL.mouthHalf;
  // Net: a pale mesh box behind the line.
  ctx.fillStyle = 'rgba(226,232,240,0.28)';
  ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), top, GOAL.depth, GOAL.mouthHalf * 2);
  ctx.strokeStyle = 'rgba(226,232,240,0.7)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const y = top + (GOAL.mouthHalf * 2 * i) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.min(x0, x0 + dir * GOAL.depth), y);
    ctx.lineTo(Math.max(x0, x0 + dir * GOAL.depth), y);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i += 1) {
    const x = x0 + (dir * GOAL.depth * i) / 3;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x0 - GOAL.postR, top - GOAL.postR, GOAL.postR * 2, GOAL.postR * 2);
  ctx.fillRect(x0 - GOAL.postR, bottom - GOAL.postR, GOAL.postR * 2, GOAL.postR * 2);
  ctx.fillRect(x0 + dir * GOAL.depth - 3, top - 3, 6, 6);
  ctx.fillRect(x0 + dir * GOAL.depth - 3, bottom - 3, 6, 6);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x0, bottom);
  ctx.stroke();
}

function drawCrowd(ctx, state) {
  const bounce = state.cheer;
  for (const fan of state.crowd) {
    const hop = Math.abs(Math.sin(state.time * 6 + fan.phase)) * 7 * bounce;
    ctx.fillStyle = CROWD_COLORS[fan.hue];
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - hop, fan.size, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - hop - fan.size - 2, fan.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cheer meter: how loud the crowd is right now.
  ctx.fillStyle = 'rgba(10,18,14,0.7)';
  roundRect(ctx, 24, HEIGHT - 34, 190, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CROWD', 34, HEIGHT - 23);
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, 84, HEIGHT - 29, 116 * Math.max(0.08, state.cheer), 12, 6);
  ctx.fill();
}

function drawPlayer(ctx, p, state) {
  const team = p.team === 0 ? TEAM.home : TEAM.away;
  const sliding = p.slide > 0;
  const diving = p.dive > 0;
  // Shadow.
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (p.controlled && state.phase === 'play') {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20 + Math.sin(state.time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle with trim ring, shorts arc, direction tick.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 12, p.y + p.faceY * 12);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Goalkeeper gloves: white cuffs.
  if (p.role === 'GK') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(p.x - 9, p.y + 8, 3.5, 0, Math.PI * 2);
    ctx.arc(p.x + 9, p.y + 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Slide/dive stretch: a dust puff behind.
  if (sliding || diving) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - p.faceX * 14, p.y - p.faceY * 14, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name tag for the controlled player.
  if (p.controlled && state.phase === 'play') {
    ctx.fillStyle = 'rgba(10,18,14,0.75)';
    const label = `${p.name}  #${p.num}`;
    ctx.font = 'bold 11px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, p.x - w / 2, p.y - 36, w, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, p.x, p.y - 28);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail: fading dots of where the ball has been.
  for (let i = 0; i < b.trail.length; i += 1) {
    const t = b.trail[i];
    const alpha = (i / b.trail.length) * 0.4;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 4 + (i / b.trail.length) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow on the ground, shrinking as the ball rises.
  const lift = b.z * 0.9;
  const shadowScale = Math.max(0.45, 1 - b.z / 220);
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 5, 9 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = b.y - lift;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.ballPatch;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.ballPatch;
  ctx.beginPath();
  ctx.arc(b.x - 2, by - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Shot power arc while charging.
  if (state.charging && state.charge > 0.02) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(b.x, by, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.charge);
    ctx.stroke();
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', b.x, by - 28);
  }
}

function drawScoreboard(ctx, state, clockText) {
  const w = 460;
  const x = (WIDTH - w) / 2;
  const y = 14;
  ctx.fillStyle = COLORS.hud;
  roundRect(ctx, x, y, w, 62, 12);
  ctx.fill();
  ctx.textBaseline = 'middle';
  // Home chip + name + score.
  ctx.fillStyle = TEAM.home.shirt;
  roundRect(ctx, x + 12, y + 14, 16, 16, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Harbor Cats', x + 36, y + 22);
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(state.homeScore), x + 196, y + 24);
  // Clock in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = state.overtime ? COLORS.accent : COLORS.hudText;
  ctx.fillText(clockText, x + w / 2, y + 24);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  ctx.fillText(state.overtime ? 'GOLDEN GOAL' : '2:00 MATCH', x + w / 2, y + 48);
  // Away score + name.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(String(state.awayScore), x + w - 196, y + 24);
  ctx.fillStyle = TEAM.away.shirt;
  roundRect(ctx, x + w - 28, y + 14, 16, 16, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Rooftop Foxes', x + w - 36, y + 22);
}

function drawStamina(ctx, state) {
  const p = state.controlled;
  if (!p) return;
  const x = 24;
  const y = HEIGHT - 66;
  ctx.fillStyle = 'rgba(10,18,14,0.7)';
  roundRect(ctx, x, y, 190, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPRINT', x + 10, y + 11);
  const frac = p.stamina / 100;
  ctx.fillStyle = frac > 0.35 ? '#4ade80' : '#f87171';
  roundRect(ctx, x + 62, y + 5, 116 * frac, 12, 6);
  ctx.fill();
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(10,18,14,0.7)';
  const hint = 'WASD move · Space pass · J / click shoot (hold to charge) · Shift sprint · S/K slide · P pause';
  ctx.font = '11px system-ui, sans-serif';
  const w = ctx.measureText(hint).width + 20;
  roundRect(ctx, WIDTH - w - 24, HEIGHT - 34, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText(hint, WIDTH - w - 14, HEIGHT - 23);
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const pop = Math.min(1, (2.4 - b.t) * 4);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(WIDTH / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, b.t);
  ctx.fillStyle = 'rgba(10,18,14,0.72)';
  roundRect(ctx, -230, -58, 460, 116, 16);
  ctx.fill();
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, 0, -12);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(b.sub, 0, 34);
  ctx.restore();
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8,14,11,0.62)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent || COLORS.hudText;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(title, WIDTH / 2, 250);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, 320 + i * 32);
  });
}

function drawTitle(ctx, state) {
  overlay(ctx, 'POCKET CUP', [
    '5-a-side street soccer — Harbor Cats vs Rooftop Foxes',
    'First to lead when the 2:00 clock runs out wins. Tied? Golden goal.',
    'WASD / arrows move · Space pass · J or click shoot (hold to charge)',
    'Shift sprint (watch stamina) · S or K slide tackle · P pause',
    '',
    'Press Enter or Space to kick off',
  ], COLORS.accent);
  ctx.fillStyle = 'rgba(248,250,252,0.8)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Street rules: the boards keep the ball in play — no throw-ins.', WIDTH / 2, 560);
}

function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['Take a breather. The Cats are waiting.', 'Press P or Enter to play on'], '#f8fafc');
}

function drawFullTime(ctx, state) {
  const homeWon = state.homeScore > state.awayScore;
  const title = state.homeScore === state.awayScore
    ? 'DRAW'
    : homeWon ? 'CATS WIN THE CUP!' : 'FOXES TAKE IT';
  const lines = [
    `Full time: Harbor Cats ${state.homeScore} — ${state.awayScore} Rooftop Foxes`,
  ];
  if (state.scorers.length === 0) lines.push('No goals — a goalless street classic.');
  else {
    const shown = state.scorers.slice(-8);
    for (const s of shown) {
      lines.push(`${s.minute}  ${s.name} (${s.team === 0 ? 'Cats' : 'Foxes'})`);
    }
    if (state.scorers.length > shown.length) lines.push(`… and ${state.scorers.length - shown.length} more`);
  }
  lines.push('', 'Press Enter or Space for a rematch');
  overlay(ctx, title, lines, homeWon ? TEAM.home.shirt : TEAM.away.shirt);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(state, screen, clockText) {
      ctx.save();
      if (state.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawPitch(ctx, state);
      drawGoal(ctx, 0);
      drawGoal(ctx, 1);
      drawCrowd(ctx, state);
      // Players sorted so the ball carrier paints above the rest.
      const players = [...state.players].sort((a, b) => (a === state.ball?.owner ? 1 : 0) - (b === state.ball?.owner ? 1 : 0));
      for (const p of players) drawPlayer(ctx, p, state);
      drawBall(ctx, state);
      drawScoreboard(ctx, state, clockText);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawStamina(ctx, state);
      drawBanner(ctx, state);
      ctx.restore();
      if (screen === SCREEN_TITLE) drawTitle(ctx, state);
      else if (screen === SCREEN_PAUSED) drawPaused(ctx);
      else if (screen === SCREEN_OVER) drawFullTime(ctx, state);
    },
  };
}
