// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh arena for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The play pilot fires at the
// nearest wisp and chases the nearest ember while keeping its distance from
// live wisps; the end pilot is careless — it never fires and drifts into the
// wisps, so it loses its lives as a hurried player does.

import { ARENA, TICK } from './tuning.js';
import { EVENT_OVER } from './arena.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 600;

/** How far a wisp may be, in pixels, before the pilot steers away from it. */
const KEEP_AWAY = 150;

function nearestEmber(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const ember of state.embers) {
    if (!ember.active) continue;
    const dx = ember.x - state.moth.x;
    const dy = ember.y - state.moth.y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = ember;
    }
  }
  return best;
}

function nearestWisp(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const wisp of state.wisps) {
    if (!wisp.active) continue;
    const dx = wisp.x - state.moth.x;
    const dy = wisp.y - state.moth.y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = wisp;
    }
  }
  return best;
}

function pilot(state, careful) {
  const moth = state.moth;
  const wisp = nearestWisp(state);
  // A wisp too close wins over everything: run from it.
  if (wisp !== null) {
    const dx = moth.x - wisp.x;
    const dy = moth.y - wisp.y;
    const distance = Math.hypot(dx, dy);
    if (distance < KEEP_AWAY) {
      return { steer: { x: dx / distance, y: dy / distance }, firing: careful };
    }
  }
  // Otherwise chase the nearest ember, or hold near the bottom centre.
  const ember = nearestEmber(state);
  const target = ember === null
    ? { x: ARENA.width / 2, y: ARENA.height - 140 }
    : { x: ember.x, y: ember.y };
  const dx = target.x - moth.x;
  const dy = target.y - moth.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 10) return { steer: { x: 0, y: 0 }, firing: careful };
  return { steer: { x: dx / distance, y: dy / distance }, firing: careful };
}

/**
 * Set `arena` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, arena) {
  arena.reset();
  if (name !== 'play' && name !== 'end') {
    const idle = { x: 0, y: 0 };
    const pointer = { down: false, seen: false, x: 0, y: 0 };
    for (let i = 0; i < START_SECONDS / TICK; i += 1) {
      arena.step(TICK, idle, pointer, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const careful = name === 'play';
  const pointer = { down: false, seen: false, x: 0, y: 0 };
  for (let i = 0; i < limit / TICK; i += 1) {
    const move = pilot(arena.state, careful);
    if (arena.step(TICK, move.steer, pointer, move.firing, false) & EVENT_OVER) break;
  }
  const over = arena.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: arena.state.score };
}
