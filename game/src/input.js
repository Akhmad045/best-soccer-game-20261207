// Garuda Cup: keyboard + mouse input. One job: turn key and pointer events
// into the action bits and movement vector the match step reads each frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT_START = 4;
export const ACTION_SHOOT_RELEASE = 8;
export const ACTION_SWITCH = 16;
export const ACTION_RESTART = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let shootHeld = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'Space') actions |= ACTION_PASS;
    if (event.code === 'KeyX' || event.code === 'KeyK') {
      if (!shootHeld) { shootHeld = true; actions |= ACTION_SHOOT_START; }
    }
    if (event.code === 'KeyQ') actions |= ACTION_SWITCH;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if ((event.code === 'KeyX' || event.code === 'KeyK') && shootHeld) {
      shootHeld = false;
      actions |= ACTION_SHOOT_RELEASE;
    }
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    // Canvas backing store is scaled by devicePixelRatio; map to game units.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    click = {
      x: ((event.clientX - rect.left) * scaleX) / dpr,
      y: ((event.clientY - rect.top) * scaleY) / dpr,
    };
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  /** The movement vector this frame, from WASD/arrows, normalised. */
  function moveVector() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const dir = MOVE_KEYS[code];
      if (dir) { x += dir[0]; y += dir[1]; }
    }
    const mag = Math.hypot(x, y);
    if (mag === 0) return { x: 0, y: 0 };
    return { x: x / mag, y: y / mag };
  }

  function sprinting() {
    return keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  /** Actions queued since the last call, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last pointer click in game units, consumed on read. */
  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  return { moveVector, sprinting, takeActions, takeClick };
}
