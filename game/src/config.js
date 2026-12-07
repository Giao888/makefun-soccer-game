// Pocket Cup tuning: every number the game balances on lives here, so a
// tweak never means hunting through the physics or the painter.
export const WIDTH = 1280;
export const HEIGHT = 800;
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

// The pitch sits inside a street court: crowd dots ring it on all sides.
export const PITCH = {
  left: 76,
  top: 118,
  right: 1204,
  bottom: 694,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cx() { return (this.left + this.right) / 2; },
  get cy() { return (this.top + this.bottom) / 2; },
};

// Goals open on the left (away) and right (home) touchlines.
export const GOAL = {
  mouthHalf: 78,
  depth: 30,
  crossbarZ: 44,
  postR: 5,
};

export const PLAYER_R = 13;
export const BALL_R = 8;

// Speeds in pixels per second. The AI jogs a touch slower than the player's
// sprint, so a well-timed run beats the press.
export const SPEED = {
  jog: 208,
  sprint: 298,
  aiJog: 192,
  aiSprint: 262,
  slide: 430,
  gkDive: 640,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 34,
  jogRegen: 13,
  idleRegen: 24,
  minToSprint: 12,
};

export const BALL = {
  friction: 0.985,
  zGravity: 620,
  passSpeed: 560,
  shotBase: 430,
  shotCharge: 560,
  trapSpeed: 420,
  maxSpeed: 980,
};

export const TEAM = {
  home: {
    name: 'Harbor Cats',
    short: 'CATS',
    shirt: '#14b8a6',
    trim: '#0f766e',
    shorts: '#134e4a',
    skin: '#f2c89b',
  },
  away: {
    name: 'Rooftop Foxes',
    short: 'FOXES',
    shirt: '#f97316',
    trim: '#c2410c',
    shorts: '#7c2d12',
    skin: '#e8b88a',
  },
};

export const COLORS = {
  court: '#1d2b22',
  courtEdge: '#16211a',
  stripeA: '#3d9e57',
  stripeB: '#35854b',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  hud: 'rgba(10,18,14,0.82)',
  hudText: '#f8fafc',
  accent: '#facc15',
  ball: '#f8fafc',
  ballPatch: '#1e293b',
  shadow: 'rgba(0,0,0,0.35)',
  banner: '#facc15',
};

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};
