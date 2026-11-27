// Keyboard and touch input. Jump is edge-triggered (one press = one jump or flap),
// dive is held. Actions are edge-triggered too, so a held key cannot double-start.
// The on-screen buttons are wired the same way, for touch players.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DIVE_KEYS = new Set(['ArrowDown', 'KeyS']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  let jumpQueued = false;
  let diveHeld = false;
  let actions = 0;

  function pressJump() {
    jumpQueued = true;
    actions |= ACTION_CONFIRM;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code)) {
      event.preventDefault();
      pressJump();
    } else if (DIVE_KEYS.has(event.code)) {
      event.preventDefault();
      diveHeld = true;
    } else if (PAUSE_KEYS.has(event.code)) {
      actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(event) {
    if (DIVE_KEYS.has(event.code)) diveHeld = false;
  }

  function onPointerDown(event) {
    event.preventDefault();
    pressJump();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  // The big touch buttons live in the page markup, not on the canvas.
  const jumpButton = document.getElementById('jump-btn');
  const pauseButton = document.getElementById('pause-btn');
  if (jumpButton) {
    jumpButton.addEventListener('pointerdown', onPointerDown);
  }
  if (pauseButton) {
    pauseButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      actions |= ACTION_PAUSE;
    });
  }

  return {
    /** True once for each jump press since the last call; also true on the first call. */
    takeJump() {
      const value = jumpQueued;
      jumpQueued = false;
      return value;
    },
    /** True while the dive key (or a dive hold) is down. */
    dive() {
      return diveHeld;
    },
    /** Bit flags of actions pressed since the last call. */
    takeActions() {
      const value = actions;
      actions = 0;
      return value;
    },
  };
}
