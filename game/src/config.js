// Turkey Run — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to fit the
// window, so no rule below depends on the screen size. The turkey runs in place at a
// fixed x while the farm scrolls past from right to left.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  x: 220,
  width: 64,
  height: 58,
  /** Pixels the hitbox is inset on each side, so near misses feel fair. */
  hitInset: 10,
  jumpVelocity: -1050,
  flapVelocity: -880,
  gravity: 2400,
  /** How fast the turkey slams back down when the player holds dive. */
  diveVelocity: 1750,
  /** Seconds of flashing invulnerability after a hit. */
  invulnerable: 1.6,
  /** Extra jumps after the first: 1 means a double-flap. */
  extraJumps: 1,
};

export const LIVES = 3;

/** World speed in px/s: starts gentle, ramps with distance, caps out. */
export const SPEED = { start: 330, perMetre: 0.55, max: 760 };

/** One level every LEVEL_METRES metres of running; spawn gaps tighten per level. */
export const LEVEL = { metres: 350, max: 10 };

export const OBSTACLE = {
  /** Seconds between obstacle spawns at level 1, shrinking per level, floored. */
  interval: 1.5,
  intervalPerLevel: 0.09,
  minInterval: 0.72,
  jitter: 0.55,
  /** How close together two obstacles may be, in pixels of travel. */
  minGap: 300,
};

export const PICKUP = {
  cornPoints: 10,
  featherPoints: 50,
  cornInterval: 2.1,
  cornJitter: 1.1,
  featherInterval: 13,
  featherJitter: 5,
};

export const PALETTE = {
  skyTop: '#e8643c',
  skyMid: '#f58a4c',
  skyLow: '#ffc98a',
  sun: '#fff3c4',
  sunGlow: 'rgba(255, 243, 196, 0.35)',
  cloud: 'rgba(255, 244, 224, 0.85)',
  hillFar: '#a06a4a',
  hillNear: '#7d5233',
  barn: '#8e3b2f',
  barnRoof: '#6e2b22',
  tree: '#5d6b2f',
  treeTrunk: '#5a3d24',
  grass: '#9a8f3e',
  dirt: '#8a5a2b',
  dirtDark: '#74491f',
  fence: '#6b4423',
  hay: '#e0a83c',
  hayDark: '#b97f22',
  fox: '#d2691e',
  foxDark: '#a34d12',
  foxCream: '#f5e6cc',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5d8a',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9b45b',
  turkeyBody: '#7a4a21',
  turkeyDark: '#5d3517',
  turkeyTail: ['#c96a1e', '#e08a2e', '#a34d12', '#d2691e', '#8a4a1a'],
  turkeyHead: '#e8e0d0',
  turkeyBeak: '#e8a33c',
  turkeyWattle: '#d9382b',
  turkeyLeg: '#e8a33c',
  corn: '#f2c94c',
  cornHusk: '#5d8a3c',
  featherGold: '#ffd94d',
  featherGlow: 'rgba(255, 217, 77, 0.4)',
  shield: 'rgba(120, 200, 255, 0.55)',
  panel: 'rgba(38, 22, 12, 0.88)',
  panelEdge: '#e8a33c',
  text: '#fff6e8',
  muted: '#f0c98f',
  danger: '#ff5a3c',
  heart: '#e84a5f',
  heartEmpty: 'rgba(232, 74, 95, 0.25)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
/** Whether sound effects are on (this browser only). */
export const MUTE_KEY = 'turkey-run.muted';
