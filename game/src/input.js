// Keyboard and pointer input. Held keys give a thrust vector; one-shot
// presses (start or restart, scan, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. Holding the mouse button thrusts toward the pointer.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_PAUSE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const BRAKE = new Set(['Space']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let brake = false;
  let pointerDown = false;
  let pointerX = 0;
  let pointerY = 0;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    if (BRAKE.has(event.code)) brake = true;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (BRAKE.has(event.code)) brake = false;
  });
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    brake = false;
    pointerDown = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    /**
     * Thrust vector for this frame, in field coordinates: keys first, else
     * toward the held pointer (scaled from the canvas to the 1280x720 field).
     */
    thrust(ship) {
      const kx = (right ? 1 : 0) - (left ? 1 : 0);
      const ky = (down ? 1 : 0) - (up ? 1 : 0);
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        return { ax: kx / len, ay: ky / len };
      }
      if (pointerDown) {
        const rect = canvas.getBoundingClientRect();
        const fx = ((pointerX - rect.left) / rect.width) * FIELD.width;
        const fy = ((pointerY - rect.top) / rect.height) * FIELD.height;
        const dx = fx - ship.x;
        const dy = fy - ship.y;
        const len = Math.hypot(dx, dy);
        if (len > 24) return { ax: dx / len, ay: dy / len };
      }
      return { ax: 0, ay: 0 };
    },
    brake() {
      return brake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
