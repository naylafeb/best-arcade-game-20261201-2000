// Ember Drift — every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical field; the painter scales it to the
// window, so no rule below depends on the screen size.

export const ARENA = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const TICK = 1 / 60;

export const MOTH = {
  radius: 18,
  speed: 460,
  turn: 14,
  fireCooldown: 0.22,
  invulnerable: 2,
  bulletSpeed: 720,
};

export const LIVES = 3;

/** A frost wisp: drifts down, hunts the moth a little, pops into embers. */
export const WISP = {
  radius: 20,
  baseSpeed: 70,
  speedPerWave: 12,
  hunt: 26,
  huntPerWave: 4,
  maxSpeed: 260,
  wobble: 0.9,
};

export const EMBER = {
  radius: 9,
  fallSpeed: 120,
  points: 25,
  dangerBonus: 25,
  magnetRadius: 110,
};

export const SPARK = { radius: 6, life: 0.9 };

/** Combo: each ember collected within COMBO_WINDOW of the last raises the
 * multiplier one step (to x8); a hit resets it to x1. */
export const COMBO = { window: 3, max: 8 };

/** Wave N fields 5 + 3N wisps; a short breather separates waves. */
export const WAVE = { baseCount: 5, perWave: 3, breather: 2.5, max: 99 };

/** How many wisps, sparks and embers can exist at once; pools allocated at boot. */
export const POOL = { wisps: 48, sparks: 64, embers: 96 };

export const PALETTE = {
  backdrop: '#0b0714',
  skyTop: '#1a0f2e',
  skyBottom: '#0b0714',
  emberGlow: '#ff9a3c',
  emberCore: '#ffd166',
  frost: '#7fe7ff',
  frostDark: '#3aa7c9',
  moth: '#ffb347',
  mothWing: '#ff7847',
  spark: '#fff3b0',
  text: '#f5efff',
  muted: '#a89ec4',
  danger: '#ff5d73',
  panel: '#1d1433',
  panelEdge: '#4a3670',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-drift.best';
