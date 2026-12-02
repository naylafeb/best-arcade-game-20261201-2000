// The game's rules and state, with no drawing and no browser in it: the moth,
// the pool of frost wisps, sparks and embers, wave spawning, collisions, the
// combo multiplier, score, lives and waves. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after
// createArena returns.

import { ARENA, COMBO, EMBER, LIVES, MOTH, POOL, SPARK, WAVE, WISP } from './tuning.js';
import { range } from './random.js';

export const KIND_WISP = 0;
export const KIND_EMBER = 1;

export const EVENT_SHOOT = 1;
export const EVENT_POP = 2;
export const EVENT_PICKUP = 4;
export const EVENT_HIT = 8;
export const EVENT_WAVE = 16;
export const EVENT_OVER = 32;

function circleHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const reach = a.radius + b.radius;
  return dx * dx + dy * dy < reach * reach;
}

export function createArena(random) {
  const moth = {
    x: ARENA.width / 2,
    y: ARENA.height - 120,
    vx: 0,
    vy: 0,
    radius: MOTH.radius,
    angle: -Math.PI / 2,
    cooldown: 0,
    invulnerable: 0,
  };
  const wisps = [];
  for (let i = 0; i < POOL.wisps; i += 1) {
    wisps.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: WISP.radius, phase: 0, speed: 0 });
  }
  const sparks = [];
  for (let i = 0; i < POOL.sparks; i += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: SPARK.radius, life: 0 });
  }
  const embers = [];
  for (let i = 0; i < POOL.embers; i += 1) {
    embers.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: EMBER.radius, kind: KIND_EMBER, pulse: 0 });
  }
  const state = {
    moth,
    wisps,
    sparks,
    embers,
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    toSpawn: 0,
    spawnTimer: 0,
    breather: 0,
    elapsed: 0,
    shake: 0,
    dangerGrabs: 0,
    wispsPopped: 0,
  };

  function reset() {
    moth.x = ARENA.width / 2;
    moth.y = ARENA.height - 120;
    moth.vx = 0;
    moth.vy = 0;
    moth.angle = -Math.PI / 2;
    moth.cooldown = 0;
    moth.invulnerable = 0;
    for (const wisp of wisps) wisp.active = false;
    for (const spark of sparks) spark.active = false;
    for (const ember of embers) ember.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.shake = 0;
    state.dangerGrabs = 0;
    state.wispsPopped = 0;
    beginWave(1);
  }

  function beginWave(number) {
    state.wave = number;
    state.toSpawn = WAVE.baseCount + WAVE.perWave * (number - 1);
    state.spawnTimer = 0.4;
    state.breather = 0;
  }

  function waveSpeed() {
    return Math.min(WISP.maxSpeed, WISP.baseSpeed + WISP.speedPerWave * (state.wave - 1));
  }

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function spawnWisp() {
    const wisp = free(wisps);
    if (wisp === null) return;
    wisp.active = true;
    wisp.x = range(random, 40, ARENA.width - 40);
    wisp.y = -30;
    wisp.vx = 0;
    wisp.vy = range(random, waveSpeed() * 0.8, waveSpeed() * 1.2);
    wisp.phase = random() * Math.PI * 2;
    wisp.speed = wisp.vy;
  }

  function dropEmbers(x, y) {
    const count = 2 + (random() < 0.5 ? 1 : 0);
    for (let i = 0; i < count; i += 1) {
      const ember = free(embers);
      if (ember === null) return;
      ember.active = true;
      ember.x = x + range(random, -14, 14);
      ember.y = y + range(random, -10, 10);
      ember.vx = range(random, -50, 50);
      ember.vy = range(random, 20, 70);
      ember.pulse = random() * Math.PI * 2;
    }
  }

  function nearestWisp() {
    let best = null;
    let bestDistance = Infinity;
    for (const wisp of wisps) {
      if (!wisp.active) continue;
      const dx = wisp.x - moth.x;
      const dy = wisp.y - moth.y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = wisp;
      }
    }
    return best;
  }

  function fireSpark() {
    const spark = free(sparks);
    if (spark === null) return false;
    const target = nearestWisp();
    const angle = target === null ? moth.angle : Math.atan2(target.y - moth.y, target.x - moth.x);
    moth.angle = angle;
    spark.active = true;
    spark.x = moth.x + Math.cos(angle) * (moth.radius + 6);
    spark.y = moth.y + Math.sin(angle) * (moth.radius + 6);
    spark.vx = Math.cos(angle) * MOTH.bulletSpeed;
    spark.vy = Math.sin(angle) * MOTH.bulletSpeed;
    spark.life = SPARK.life;
    return true;
  }

  /** Is any live wisp close enough to `x, y` that grabbing here is risky? */
  function nearWisp(x, y) {
    for (const wisp of wisps) {
      if (!wisp.active) continue;
      const dx = wisp.x - x;
      const dy = wisp.y - y;
      if (dx * dx + dy * dy < 110 * 110) return true;
    }
    return false;
  }

  function popWisp(wisp) {
    wisp.active = false;
    state.wispsPopped += 1;
    dropEmbers(wisp.x, wisp.y);
  }

  function collectEmber(ember) {
    ember.active = false;
    if (state.comboTimer > 0) state.combo = Math.min(COMBO.max, state.combo + 1);
    else state.combo = 1;
    state.comboTimer = COMBO.window;
    let points = EMBER.points * state.combo;
    if (nearWisp(ember.x, ember.y)) {
      points += EMBER.dangerBonus * state.combo;
      state.dangerGrabs += 1;
    }
    state.score += points;
  }

  function hitMoth() {
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 0.35;
    moth.invulnerable = MOTH.invulnerable;
    moth.x = ARENA.width / 2;
    moth.y = ARENA.height - 120;
    moth.vx = 0;
    moth.vy = 0;
  }

  function waveCleared() {
    for (const wisp of wisps) if (wisp.active) return false;
    return state.toSpawn === 0;
  }

  /**
   * One fixed step. `steer` is {x, y} from the keys (-1..1) and `pointer`
   * is where the mouse is (the moth steers toward it while the pointer is
   * down). With `attract` set (the title screen's backdrop) wisps drift and
   * embers fall but nothing is shot, scored or lost.
   */
  function step(dt, steer, pointer, firing, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (moth.invulnerable > 0) moth.invulnerable = Math.max(0, moth.invulnerable - dt);
    if (moth.cooldown > 0) moth.cooldown = Math.max(0, moth.cooldown - dt);

    // Steering: keys first; while the pointer is held the moth chases it.
    let ax = steer.x;
    let ay = steer.y;
    if (pointer.down && pointer.seen) {
      const dx = pointer.x - moth.x;
      const dy = pointer.y - moth.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 12) {
        ax = dx / distance;
        ay = dy / distance;
      } else {
        ax = 0;
        ay = 0;
      }
    }
    const length = Math.hypot(ax, ay);
    if (length > 1) {
      ax /= length;
      ay /= length;
    }
    moth.vx += (ax * MOTH.speed - moth.vx) * Math.min(1, MOTH.turn * dt);
    moth.vy += (ay * MOTH.speed - moth.vy) * Math.min(1, MOTH.turn * dt);
    moth.x = Math.min(ARENA.width - moth.radius, Math.max(moth.radius, moth.x + moth.vx * dt));
    moth.y = Math.min(ARENA.height - moth.radius, Math.max(moth.radius, moth.y + moth.vy * dt));
    if (length > 0.1) moth.angle = Math.atan2(moth.vy, moth.vx);

    if (!attract && firing && moth.cooldown === 0) {
      if (fireSpark()) {
        moth.cooldown = MOTH.fireCooldown;
        events |= EVENT_SHOOT;
      }
    }

    // Waves: spawn on a timer, then a breather, then the next wave.
    if (state.toSpawn > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnWisp();
        state.toSpawn -= 1;
        state.spawnTimer = Math.max(0.35, 0.9 - state.wave * 0.05);
      }
    } else if (waveCleared()) {
      if (state.breather === 0) state.breather = WAVE.breather;
      state.breather -= dt;
      if (state.breather <= 0) {
        beginWave(state.wave + 1);
        events |= EVENT_WAVE;
      }
    }

    // Wisps drift down, wobble, and hunt the moth a little harder each wave.
    const hunt = WISP.hunt + WISP.huntPerWave * (state.wave - 1);
    for (const wisp of wisps) {
      if (!wisp.active) continue;
      wisp.phase += dt * 2;
      const dx = moth.x - wisp.x;
      const dy = moth.y - wisp.y;
      const distance = Math.hypot(dx, dy) || 1;
      wisp.vx = Math.sin(wisp.phase) * WISP.wobble * 40 + (dx / distance) * hunt;
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;
      if (wisp.y > ARENA.height + 40) wisp.active = false;
    }

    // Sparks fly straight and die at the edge or after their life.
    for (const spark of sparks) {
      if (!spark.active) continue;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
      if (spark.life <= 0 || spark.x < -20 || spark.x > ARENA.width + 20 || spark.y < -20 || spark.y > ARENA.height + 20) {
        spark.active = false;
      }
    }

    // Sparks pop wisps.
    for (const spark of sparks) {
      if (!spark.active) continue;
      for (const wisp of wisps) {
        if (wisp.active && circleHit(spark, wisp)) {
          spark.active = false;
          popWisp(wisp);
          events |= EVENT_POP;
          break;
        }
      }
    }

    // Embers drift down and slide toward a close moth (a small magnet pull).
    for (const ember of embers) {
      if (!ember.active) continue;
      ember.pulse += dt * 5;
      const dx = moth.x - ember.x;
      const dy = moth.y - ember.y;
      const distance = Math.hypot(dx, dy);
      if (distance < EMBER.magnetRadius && distance > 1) {
        ember.vx += (dx / distance) * 320 * dt;
        ember.vy += (dy / distance) * 320 * dt;
      }
      ember.vx *= 1 - 1.5 * dt;
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt + EMBER.fallSpeed * dt * 0.4;
      if (ember.y > ARENA.height + 20) ember.active = false;
    }

    if (!attract) {
      for (const ember of embers) {
        if (ember.active && circleHit(ember, moth)) {
          collectEmber(ember);
          events |= EVENT_PICKUP;
        }
      }
      if (moth.invulnerable === 0) {
        for (const wisp of wisps) {
          if (wisp.active && circleHit(wisp, moth)) {
            popWisp(wisp);
            hitMoth();
            events |= EVENT_HIT;
            if (state.lives === 0) events |= EVENT_OVER;
            break;
          }
        }
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, nearestWisp };
}
