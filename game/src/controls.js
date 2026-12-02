// Keyboard and pointer input. Arrow keys / WASD steer the moth; Space, Enter
// or a held mouse button fires sparks; P or Escape pauses. One-shot presses
// (start, restart, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const PRESS_START = 1;
export const PRESS_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const FIRE = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createControls(target) {
  const held = { up: false, down: false, left: false, right: false, fire: false };
  let pressed = 0;
  // Where the pointer is, in CSS pixels relative to the canvas; the moth
  // steers toward it while the pointer is down.
  const pointer = { x: 0, y: 0, down: false, seen: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (FIRE.has(event.code)) {
      held.fire = true;
      if (!event.repeat) pressed |= PRESS_START;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) pressed |= PRESS_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (FIRE.has(event.code)) held.fire = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.fire = false;
    pointer.down = false;
  });

  target.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = true;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.down = true;
    pointer.seen = true;
    held.fire = true;
    pressed |= PRESS_START;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
    held.fire = false;
  });

  return {
    /** Steering vector from the held keys, each component -1, 0 or 1. */
    keys() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    firing() {
      return held.fire || pointer.down;
    },
    pointer() {
      return pointer;
    },
    /** The one-shot presses since the last call, as PRESS_* flags. */
    takePresses() {
      const taken = pressed;
      pressed = 0;
      return taken;
    },
  };
}
