// Pocket Cup match state: players, ball physics, passing and shooting,
// stamina, slide tackles, goalkeeper dives, the clock, golden-goal overtime
// and the goal celebration. Street rules: boards keep the ball in play, so
// there are no throw-ins — the ball bounces off the court walls.
import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER_R, SPEED, STAMINA, STEP } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;

const HOME_NAMES = [
  { role: 'GK', name: 'Skip', num: 1 },
  { role: 'DF', name: 'Miso', num: 2 },
  { role: 'DF', name: 'Pip', num: 3 },
  { role: 'MF', name: 'Bramble', num: 7 },
  { role: 'FW', name: 'Tilly', num: 9 },
];
const AWAY_NAMES = [
  { role: 'GK', name: 'Rusty', num: 1 },
  { role: 'DF', name: 'Fern', num: 4 },
  { role: 'DF', name: 'Ash', num: 5 },
  { role: 'MF', name: 'Maple', num: 8 },
  { role: 'FW', name: 'Scout', num: 10 },
];

// Base shape as fractions of the pitch; home attacks right (+x), away left.
const SHAPE = [
  { fx: 0.07, fy: 0.5 },
  { fx: 0.30, fy: 0.26 },
  { fx: 0.30, fy: 0.74 },
  { fx: 0.52, fy: 0.5 },
  { fx: 0.70, fy: 0.5 },
];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    clock: MATCH_SECONDS,
    overtime: false,
    phase: 'play',
    homeScore: 0,
    awayScore: 0,
    scorers: [],
    players: [],
    ball: null,
    banner: null,
    shake: 0,
    cheer: 0.15,
    kickoffTeam: 0,
    goalTimer: 0,
    goalScorer: null,
    controlled: null,
    charge: 0,
    charging: false,
    lastAim: { x: PITCH.right, y: PITCH.cy },
    crowd: [],
    tuning: { gk: 1, aiShoot: 1 },
  };

  function makePlayers() {
    const players = [];
    for (let side = 0; side < 2; side += 1) {
      const names = side === 0 ? HOME_NAMES : AWAY_NAMES;
      for (let i = 0; i < 5; i += 1) {
        const s = SHAPE[i];
        const fx = side === 0 ? s.fx : 1 - s.fx;
        players.push({
          id: side * 5 + i,
          team: side,
          role: names[i].role,
          name: names[i].name,
          num: names[i].num,
          x: PITCH.left + fx * PITCH.width,
          y: PITCH.top + s.fy * PITCH.height,
          vx: 0,
          vy: 0,
          hx: PITCH.left + fx * PITCH.width,
          hy: PITCH.top + s.fy * PITCH.height,
          stamina: STAMINA.max,
          slide: 0,
          slideX: 0,
          slideY: 0,
          dive: 0,
          faceX: side === 0 ? 1 : -1,
          faceY: 0,
          controlled: false,
        });
      }
    }
    return players;
  }

  function makeCrowd() {
    const crowd = [];
    for (let i = 0; i < 110; i += 1) {
      const side = i % 4;
      let x;
      let y;
      if (side === 0) { x = rng.range(8, WIDTH_EDGE()); y = rng.range(6, PITCH.top - 14); }
      else if (side === 1) { x = rng.range(8, 1280 - 8); y = rng.range(PITCH.bottom + 14, 794); }
      else if (side === 2) { x = rng.range(8, PITCH.left - 16); y = rng.range(PITCH.top, PITCH.bottom); }
      else { x = rng.range(PITCH.right + 16, 1272); y = rng.range(PITCH.top, PITCH.bottom); }
      crowd.push({ x, y, hue: rng.int(6), phase: rng.range(0, Math.PI * 2), size: rng.range(3, 5.5) });
    }
    return crowd;
  }
  function WIDTH_EDGE() { return 1272; }

  function resetPositions(kickoffTeam) {
    state.players = makePlayers();
    const fw = state.players[kickoffTeam === 0 ? 4 : 9];
    state.ball = {
      x: PITCH.cx,
      y: PITCH.cy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      owner: fw,
      trail: [],
      lastTouch: fw,
      receiver: null,
    };
    state.controlled = state.players[3]; // Bramble, the home midfielder.
    state.controlled.controlled = true;
    state.charge = 0;
    state.charging = false;
    state.goalTimer = 0;
    state.banner = null;
  }

  function reset() {
    state.time = 0;
    state.clock = MATCH_SECONDS;
    state.overtime = false;
    state.phase = 'play';
    state.homeScore = 0;
    state.awayScore = 0;
    state.scorers = [];
    state.shake = 0;
    state.cheer = 0.15;
    state.kickoffTeam = 0;
    state.crowd = makeCrowd();
    state.tuning = { gk: 1, aiShoot: 1 };
    resetPositions(0);
  }

  function minuteLabel() {
    if (state.overtime) return 'GG';
    const elapsed = MATCH_SECONDS - Math.max(0, state.clock);
    return `${Math.floor(elapsed / 60) + 1}'`;
  }

  function awardGoal(scoringTeam, scorer) {
    if (scoringTeam === 0) state.homeScore += 1;
    else state.awayScore += 1;
    state.scorers.push({ team: scoringTeam, name: scorer.name, num: scorer.num, minute: minuteLabel() });
    state.phase = 'goal';
    state.goalTimer = 2.6;
    state.goalScorer = scorer;
    state.banner = { text: 'GOAL!', sub: `${scorer.name} scores for ${scoringTeam === 0 ? 'Harbor Cats' : 'Rooftop Foxes'}`, t: 2.4 };
    state.shake = 11;
    state.cheer = 1;
    state.ball.owner = null;
    state.ball.vx *= 0.15;
    state.ball.vy *= 0.15;
    state.ball.vz = 0;
    // Park the ball inside the net it crossed.
    const gx = scoringTeam === 0 ? PITCH.right + GOAL.depth - 8 : PITCH.left - GOAL.depth + 8;
    state.ball.x = gx;
    state.ball.y = clamp(state.ball.y, PITCH.cy - GOAL.mouthHalf + 12, PITCH.cy + GOAL.mouthHalf - 12);
    return EVENT_GOAL;
  }

  function checkGoal() {
    const b = state.ball;
    if (b.owner || b.z >= GOAL.crossbarZ) return 0;
    if (b.x < PITCH.left && Math.abs(b.y - PITCH.cy) < GOAL.mouthHalf) {
      return awardGoal(1, b.lastTouch && b.lastTouch.team === 1 ? b.lastTouch : state.players[9]);
    }
    if (b.x > PITCH.right && Math.abs(b.y - PITCH.cy) < GOAL.mouthHalf) {
      return awardGoal(0, b.lastTouch && b.lastTouch.team === 0 ? b.lastTouch : state.players[4]);
    }
    return 0;
  }

  function bounceBall() {
    const b = state.ball;
    if (b.x < PITCH.left) {
      if (Math.abs(b.y - PITCH.cy) < GOAL.mouthHalf && b.z < GOAL.crossbarZ) return;
      b.x = PITCH.left;
      b.vx = Math.abs(b.vx) * 0.6;
    } else if (b.x > PITCH.right) {
      if (Math.abs(b.y - PITCH.cy) < GOAL.mouthHalf && b.z < GOAL.crossbarZ) return;
      b.x = PITCH.right;
      b.vx = -Math.abs(b.vx) * 0.6;
    }
    if (b.y < PITCH.top) { b.y = PITCH.top; b.vy = Math.abs(b.vy) * 0.6; }
    else if (b.y > PITCH.bottom) { b.y = PITCH.bottom; b.vy = -Math.abs(b.vy) * 0.6; }
    // Keep the ball out of the net's side walls once it is inside a goal.
    if (b.x < PITCH.left - 4 && Math.abs(b.y - PITCH.cy) > GOAL.mouthHalf) b.x = PITCH.left - 4;
    if (b.x > PITCH.right + 4 && Math.abs(b.y - PITCH.cy) > GOAL.mouthHalf) b.x = PITCH.right + 4;
  }

  function nearestTeammateInDirection(from, team, fx, fy) {
    let best = null;
    let bestScore = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p === from) continue;
      const dx = p.x - from.x;
      const dy = p.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 1) continue;
      const dot = (dx * fx + dy * fy) / d;
      const angle = Math.acos(clamp(dot, -1, 1));
      const score = angle * 2.2 + d / 700;
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function doPass(from, control, audio) {
    let fx = from.faceX;
    let fy = from.faceY;
    if (control && (control.moving || control.hasMouse)) {
      if (control.moving) { fx = control.mx; fy = control.my; }
      else if (control.hasMouse) {
        const dx = control.aimX - from.x;
        const dy = control.aimY - from.y;
        const d = Math.hypot(dx, dy);
        if (d > 10) { fx = dx / d; fy = dy / d; }
      }
    }
    const target = nearestTeammateInDirection(from, from.team, fx, fy);
    if (!target) return;
    const b = state.ball;
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const flight = d / BALL.passSpeed;
    const tx = target.x + target.vx * flight;
    const ty = target.y + target.vy * flight;
    const td = Math.hypot(tx - from.x, ty - from.y) || 1;
    b.owner = null;
    b.receiver = target;
    b.vx = ((tx - from.x) / td) * BALL.passSpeed;
    b.vy = ((ty - from.y) / td) * BALL.passSpeed;
    b.vz = 0;
    b.z = 0;
    b.lastTouch = from;
    if (audio) audio.pass();
  }

  function doShoot(from, charge, audio, aimPoint) {
    const b = state.ball;
    const goalX = from.team === 0 ? PITCH.right : PITCH.left;
    let ty = PITCH.cy + (rng.next() - 0.5) * GOAL.mouthHalf * 2.1;
    let tx = goalX;
    if (aimPoint) { tx = aimPoint.x; ty = aimPoint.y; }
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const dirX = dx / d;
    const dirY = dy / d;
    // A defender right on the shooter, between them and the goal, blocks it:
    // the shot is deflected sideways instead of flying at the keeper.
    for (const q of state.players) {
      if (q.team === from.team) continue;
      const qd = dist(from.x, from.y, q.x, q.y);
      if (qd < 42) {
        const qx = (q.x - from.x) / (qd || 1);
        const qy = (q.y - from.y) / (qd || 1);
        if (qx * dirX + qy * dirY > 0.2) {
          const side = rng.next() < 0.5 ? 1 : -1;
          b.owner = null;
          b.receiver = null;
          b.vx = -dirY * side * 300;
          b.vy = dirX * side * 300;
          b.vz = 30;
          b.z = 0;
          b.lastTouch = from;
          state.charge = 0;
          state.charging = false;
          return;
        }
      }
    }
    const power = BALL.shotBase + BALL.shotCharge * charge;
    b.owner = null;
    b.receiver = null;
    b.vx = (dx / d) * power;
    b.vy = (dy / d) * power;
    b.vz = 80 + 300 * charge;
    b.z = 0;
    b.lastTouch = from;
    state.charge = 0;
    state.charging = false;
    if (audio) audio.kick(0.4 + 0.6 * charge);
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const sp = Math.min(speed, d / dt);
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.faceX = dx / d;
    p.faceY = dy / d;
  }

  function clampToPitch(p) {
    p.x = clamp(p.x, PITCH.left + PLAYER_R * 0.5, PITCH.right - PLAYER_R * 0.5);
    p.y = clamp(p.y, PITCH.top + PLAYER_R * 0.5, PITCH.bottom - PLAYER_R * 0.5);
  }

  function updateGoalkeeper(p, dt) {
    const b = state.ball;
    const ownGoalX = p.team === 0 ? PITCH.left : PITCH.right;
    const dir = p.team === 0 ? 1 : -1;
    // With the ball: hold it a beat, then distribute upfield to a teammate.
    if (b.owner === p) {
      p.holdT = (p.holdT ?? 0) + dt;
      if (p.holdT > 0.6) {
        p.holdT = 0;
        p.faceX = -dir;
        p.faceY = 0;
        doPass(p, null, null);
      }
      return;
    }
    p.holdT = 0;
    // Track the ball along the goal line, staying a step off it.
    const ty = clamp(PITCH.cy + (b.y - PITCH.cy) * 0.85, PITCH.cy - GOAL.mouthHalf + 14, PITCH.cy + GOAL.mouthHalf - 14);
    const tx = ownGoalX + dir * 16;
    if (p.dive > 0) {
      p.dive -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampToPitch(p);
      return;
    }
    const shotComing = !b.owner && !b.receiver && Math.hypot(b.vx, b.vy) > 500;
    const headingHere = (p.team === 0 && b.vx < 0) || (p.team === 1 && b.vx > 0);
    const close = dist(b.x, b.y, ownGoalX, PITCH.cy) < 300 + 120 * state.tuning.gk;
    if (shotComing && headingHere && close && rng.next() < 0.5 + 0.4 * state.tuning.gk) {
      // Dive at where the ball will cross the line, staying on the line:
      // the dive is mostly lateral, so the keeper never rockets past a post.
      const t = Math.abs((ownGoalX - b.x) / (b.vx || 1));
      const crossY = clamp(b.y + b.vy * t, PITCH.cy - GOAL.mouthHalf, PITCH.cy + GOAL.mouthHalf);
      const dx = (ownGoalX + dir * 16) - p.x;
      const dy = crossY - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * SPEED.gkDive;
      p.vy = (dy / d) * SPEED.gkDive;
      p.dive = 0.42;
      return;
    }
    movePlayer(p, tx, ty, dist(p.x, p.y, tx, ty) > 70 ? SPEED.aiSprint : SPEED.aiJog, dt);
    clampToPitch(p);
  }

  function updateOutfieldAI(p, dt) {
    const b = state.ball;
    const attackDir = p.team === 0 ? 1 : -1;
    const myBall = b.owner && b.owner.team === p.team;
    const theirBall = b.owner && b.owner.team !== p.team;
    const shift = myBall ? 90 : theirBall ? -70 : 0;
    const homeX = clamp(p.hx + shift * attackDir * (p.role === 'GK' ? 0 : p.role === 'FW' ? 1.4 : 1), PITCH.left + 20, PITCH.right - 20);
    const homeY = p.hy;

    // I have the ball: dribble up, pass under pressure, shoot in range.
    if (b.owner === p) {
      const goalX = p.team === 0 ? PITCH.right : PITCH.left;
      const goalDist = dist(p.x, p.y, goalX, PITCH.cy);
      let nearestFoe = Infinity;
      for (const q of state.players) if (q.team !== p.team) nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, q.x, q.y));
      if (goalDist < 240 && rng.next() < 0.0025 * state.tuning.aiShoot) {
        doShoot(p, 0.35 + rng.next() * 0.4, null, null);
        return;
      }
      if (nearestFoe < 44 && rng.next() < 0.12) {
        doPass(p, null, null);
        return;
      }
      const weave = Math.sin(state.time * 1.7 + p.id) * 40;
      movePlayer(p, p.x + attackDir * 120, PITCH.cy + (p.y - PITCH.cy) * 0.4 + weave * 0.2, SPEED.aiJog * 0.92, dt);
      clampToPitch(p);
      return;
    }

    // Nearest to a loose ball or the carrier: press it.
    let nearestMine = true;
    for (const q of state.players) {
      if (q.team === p.team && q !== p && q.role !== 'GK') {
        if (dist(q.x, q.y, b.x, b.y) < dist(p.x, p.y, b.x, b.y) - 6) { nearestMine = false; break; }
      }
    }
    if (nearestMine && (!b.owner || theirBall)) {
      const lead = 0.18;
      const tx = b.x + (b.vx || 0) * lead;
      const ty = b.y + (b.vy || 0) * lead;
      const sprint = dist(p.x, p.y, b.x, b.y) > 160;
      movePlayer(p, tx, ty, sprint ? SPEED.aiSprint : SPEED.aiJog, dt);
      clampToPitch(p);
      return;
    }

    // Otherwise hold the shape, pushing up when we attack, dropping when not.
    // After a teammate receives, make a run into space ahead of the ball.
    let tx = homeX;
    let ty = homeY;
    if (myBall && p.role !== 'DF') {
      tx = clamp(homeX + attackDir * 70, PITCH.left + 20, PITCH.right - 20);
      ty = clamp(homeY + (b.y > PITCH.cy ? 46 : -46) * (p.role === 'FW' ? 1 : 0.5), PITCH.top + 20, PITCH.bottom - 20);
    }
    movePlayer(p, tx, ty, SPEED.aiJog * 0.85, dt);
    clampToPitch(p);
  }

  function separatePlayers() {
    const ps = state.players;
    for (let i = 0; i < ps.length; i += 1) {
      for (let j = i + 1; j < ps.length; j += 1) {
        const a = ps[i];
        const b = ps[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function tryTrap() {
    const b = state.ball;
    if (b.owner) return;
    const speed = Math.hypot(b.vx, b.vy);
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      const d = dist(p.x, p.y, b.x, b.y);
      const reach = p.role === 'GK' ? 30 : 19;
      const limit = p === b.receiver ? 640 : p.role === 'GK' ? 820 : BALL.trapSpeed;
      if (d < reach && speed < limit && d < bestD) { best = p; bestD = d; }
    }
    if (best) {
      b.owner = best;
      b.receiver = null;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.z = 0;
      b.lastTouch = best;
      // The receiver becomes the controlled player for the home team.
      if (best.team === 0 && state.controlled !== best) switchControl(best);
    }
  }

  function switchControl(p) {
    if (state.controlled) state.controlled.controlled = false;
    state.controlled = p;
    p.controlled = true;
  }

  function autoSwitchControl() {
    const b = state.ball;
    // The ball carrier is always the controlled player on the home team.
    if (b.owner && b.owner.team === 0 && b.owner !== state.controlled) {
      switchControl(b.owner);
      return;
    }
    if (b.owner && b.owner.team === 0) return; // receiver trap already switches
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && best !== state.controlled) {
      const cur = dist(state.controlled.x, state.controlled.y, b.x, b.y);
      if (bestD < cur - 24) switchControl(best);
    }
  }

  // The autopilot that drives the controlled player in attract mode and in
  // the ?shot= scenes: chase the ball, pass under pressure, shoot in range.
  function autopilotControl(skill) {
    const p = state.controlled;
    const b = state.ball;
    const goalX = PITCH.right;
    const c = {
      mx: 0, my: 0, moving: false, sprint: false,
      shootHeld: false, shootReleased: false, chargeShot: 0.5,
      passPressed: false, tacklePressed: false,
      aimX: goalX, aimY: PITCH.cy, mouseClicked: false, hasMouse: false,
    };
    if (b.owner === p) {
      const goalDist = dist(p.x, p.y, goalX, PITCH.cy);
      let nearestFoe = Infinity;
      for (const q of state.players) if (q.team !== 0) nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, q.x, q.y));
      if (goalDist < skill.shootRange && rng.next() < 0.006 * skill.shootiness) {
        c.shootReleased = true;
        c.chargeShot = 0.4 + rng.next() * 0.35;
        return c;
      }
      if (nearestFoe < 46) { c.passPressed = true; return c; }
      const dx = goalX - p.x;
      const dy = (PITCH.cy - p.y) * 0.6 + Math.sin(state.time * 1.3 + p.id) * 30;
      const d = Math.hypot(dx, dy) || 1;
      c.mx = dx / d; c.my = dy / d; c.moving = true;
      c.sprint = p.stamina > 45 && goalDist > 220;
      return c;
    }
    // Chase the ball; slide in when right on the carrier.
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    c.mx = dx / d; c.my = dy / d; c.moving = true;
    c.sprint = d > 150 && p.stamina > 35;
    if (b.owner && b.owner.team === 1 && d < 34 && rng.next() < 0.02) c.tacklePressed = true;
    return c;
  }

  function updateControlled(p, control, dt, audio) {
    const b = state.ball;
    // Stamina: sprint drains, jogging refills.
    const wantSprint = control.sprint && control.moving && p.stamina > 0;
    const sprinting = wantSprint && p.stamina > STAMINA.minToSprint;
    if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
    else p.stamina = Math.min(STAMINA.max, p.stamina + (control.moving ? STAMINA.jogRegen : STAMINA.idleRegen) * dt);

    // Slide tackle: a burst in the move (or facing) direction.
    if (control.tacklePressed && p.slide <= 0) {
      p.slide = 0.34;
      const dx = control.moving ? control.mx : p.faceX;
      const dy = control.moving ? control.my : p.faceY;
      const d = Math.hypot(dx, dy) || 1;
      p.slideX = dx / d;
      p.slideY = dy / d;
      if (audio) audio.tackle();
    }
    if (p.slide > 0) {
      p.slide -= dt;
      p.x += p.slideX * SPEED.slide * dt;
      p.y += p.slideY * SPEED.slide * dt;
      p.faceX = p.slideX;
      p.faceY = p.slideY;
      // A slide that reaches the carrier knocks the ball loose.
      if (b.owner && b.owner.team === 1 && dist(p.x, p.y, b.owner.x, b.owner.y) < 26) {
        const carrier = b.owner;
        const dx = b.x - carrier.x;
        const dy = b.y - carrier.y;
        const d = Math.hypot(dx, dy) || 1;
        b.owner = null;
        b.receiver = null;
        b.vx = (dx / d) * 320 + (rng.next() - 0.5) * 160;
        b.vy = (dy / d) * 320 + (rng.next() - 0.5) * 160;
        b.vz = 40;
      }
      clampToPitch(p);
      return;
    }

    // Move (dribbling slows the carrier a little).
    const speed = (sprinting ? SPEED.sprint : SPEED.jog) * (b.owner === p ? 0.88 : 1);
    if (control.moving) {
      p.x += control.mx * speed * dt;
      p.y += control.my * speed * dt;
      p.faceX = control.mx;
      p.faceY = control.my;
    }
    p.vx = control.moving ? control.mx * speed : 0;
    p.vy = control.moving ? control.my * speed : 0;
    clampToPitch(p);

    if (b.owner !== p) return;
    if (control.hasMouse && (control.mouseClicked || control.shootHeld)) {
      state.lastAim = { x: control.aimX, y: control.aimY };
    }
    if (control.passPressed) {
      doPass(p, control, audio);
      control.passPressed = false;
      return;
    }
    // Shooting: hold J or mouse to charge, release to fire.
    if (control.shootHeld) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / 0.7);
    }
    if (control.shootReleased) {
      const charge = control.chargeShot !== undefined ? control.chargeShot : Math.max(0.15, state.charge);
      const aim = control.mouseClicked || control.shootHeld ? state.lastAim : null;
      doShoot(p, charge, audio, aim);
      control.shootReleased = false;
      control.chargeShot = undefined;
    }
  }

  function step(dt, control, attract, audio) {
    state.time += dt;
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    state.shake = Math.max(0, state.shake - dt * 22);
    state.cheer = Math.max(0.12, state.cheer - dt * 0.08);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      // Celebration drift: players jog toward the scorer, the crowd bounces.
      for (const p of state.players) {
        if (state.goalScorer && p.team === state.goalScorer.team && p !== state.goalScorer) {
          movePlayer(p, state.goalScorer.x + (rng.next() - 0.5) * 60, state.goalScorer.y + (rng.next() - 0.5) * 60, 60, dt);
        }
      }
      if (state.goalTimer <= 0) {
        state.kickoffTeam = state.goalScorer.team === 0 ? 1 : 0;
        resetPositions(state.kickoffTeam);
        state.phase = 'play';
      }
      return 0;
    }
    if (state.phase === 'over') return 0;

    // Clock.
    state.clock -= dt;
    if (state.clock <= 0) {
      if (state.homeScore === state.awayScore && !state.overtime) {
        state.overtime = true;
        state.clock = 0;
        state.banner = { text: 'GOLDEN GOAL', sub: 'Next goal wins the Cup', t: 2.6 };
        if (audio) audio.whistle('kickoff');
      } else {
        state.phase = 'over';
        state.banner = null;
        if (audio) audio.whistle('fulltime');
        return EVENT_FULLTIME;
      }
    }

    // Controlled player: human input, or the autopilot in attract mode.
    const ctrl = attract || !control ? autopilotControl({ shootRange: 300, shootiness: 1 }) : control;
    updateControlled(state.controlled, ctrl, dt, audio);

    // Everyone else plays their role.
    for (const p of state.players) {
      if (p === state.controlled) continue;
      if (p.role === 'GK') updateGoalkeeper(p, dt);
      else updateOutfieldAI(p, dt);
    }
    separatePlayers();

    // Ball.
    const b = state.ball;
    if (b.owner) {
      b.x = b.owner.x + b.owner.faceX * 17;
      b.y = b.owner.y + b.owner.faceY * 17;
      b.z = 0;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 10) b.trail.shift();
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.z > 0 || b.vz !== 0) {
        b.vz -= BALL.zGravity * dt;
        b.z += b.vz * dt;
        if (b.z <= 0) {
          b.z = 0;
          b.vz = Math.abs(b.vz) > 70 ? -b.vz * 0.35 : 0;
        }
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > BALL.maxSpeed) { b.vx *= BALL.maxSpeed / sp; b.vy *= BALL.maxSpeed / sp; }
      const f = Math.pow(BALL.friction, dt * 60);
      b.vx *= f;
      b.vy *= f;
      if (Math.abs(b.vx) < 4) b.vx = 0;
      if (Math.abs(b.vy) < 4) b.vy = 0;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 10) b.trail.shift();
      bounceBall();
      let event = checkGoal();
      if (event) {
        if (audio) { audio.cheer(1); audio.whistle('goal'); }
        return event;
      }
      tryTrap();
    }
    autoSwitchControl();
    return 0;
  }

  reset();

  return {
    state,
    reset,
    step,
    autopilotControl,
    clockText() {
      if (state.overtime) return 'GG';
      const s = Math.max(0, Math.ceil(state.clock));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    },
  };
}
