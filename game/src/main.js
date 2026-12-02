// Boot and the one loop: input is read every frame, the arena advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// painter draws what is there. The game moves between four screens: title,
// play, paused and game over. Sound effects fire on the arena's events; the
// bass pulse runs while the game is playing.
//
// ?seed=N fixes the wisp pattern. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, TICK } from './tuning.js';
import { createRandom } from './random.js';
import { createArena, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_POP, EVENT_SHOOT, EVENT_WAVE } from './arena.js';
import { PRESS_PAUSE, PRESS_START, createControls } from './controls.js';
import { createSound } from './sound.js';
import { createPainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './painter.js';
import { stageShot } from './stages.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const arena = createArena(createRandom(seed));
const painter = createPainter(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, arena);
  let painted = 0;
  function paint() {
    painter.draw(arena.state, scene.screen, scene.best, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    arena.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.startMusic();
    announce(`Playing. Wave 1. ${arena.state.lives} lives.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.stopMusic();
    sound.gameOver();
    if (arena.state.score > best) {
      best = arena.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${arena.state.score}. Best ${best}.`);
  }

  function handlePresses() {
    const presses = controls.takePresses();
    if (presses & PRESS_START && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (presses & PRESS_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.stopMusic();
      announce('Paused.');
    } else if (presses & (PRESS_PAUSE | PRESS_START) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      sound.startMusic();
      announce('Playing.');
    }
  }

  function react(events) {
    if (events & EVENT_SHOOT) sound.shoot();
    if (events & EVENT_POP) sound.pop();
    if (events & EVENT_PICKUP) sound.pickup(arena.state.combo);
    if (events & EVENT_WAVE) {
      sound.wave();
      announce(`Wave ${arena.state.wave}.`);
    }
    if (events & EVENT_HIT) {
      sound.hit();
      announce(arena.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${arena.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      arena.step(TICK, { x: 0, y: 0 }, { down: false, seen: false, x: 0, y: 0 }, false, true);
      return;
    }
    const pointer = controls.pointer();
    // The painter works in field coordinates; the pointer arrives in window
    // pixels, so the painter maps it into the field.
    const at = painter.toField(pointer.x, pointer.y);
    const fieldPointer = { x: at.x, y: at.y, down: pointer.down, seen: pointer.seen };
    const events = arena.step(TICK, controls.keys(), fieldPointer, controls.firing(), false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handlePresses();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= TICK && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= TICK;
      }
    } else {
      accumulator = 0;
    }
    painter.draw(arena.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wisps fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.stopMusic();
      announce('Paused.');
    }
  });

  // M toggles the sound; it is a plain key, not part of the control set.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  announce('Ember Drift. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
