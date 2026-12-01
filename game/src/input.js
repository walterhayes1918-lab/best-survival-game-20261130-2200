// input.js — keyboard and mouse state, translated into game intent.
// The game polls this each frame; clicks are delivered as one-shot events
// so a single click never fires twice.

/** Create the input state and bind it to the canvas and window. */
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseX: 0,
    mouseY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    // One-shot actions, consumed by the game loop each frame.
    clickQueued: false,
    clickX: 0,
    clickY: 0,
    keyPressed: [],
    keysDown: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (KEYMAP[event.code]) {
      input[KEYMAP[event.code]] = true;
      event.preventDefault();
    }
    if (!event.repeat) input.keyPressed.push(event.code);
    input.keysDown.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (KEYMAP[event.code]) input[KEYMAP[event.code]] = false;
    input.keysDown.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.keysDown.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.clickQueued = true;
  });
  // Keep the page from selecting text while the player clicks to chop.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** Take the keys pressed since the last frame; clears the queue. */
export function takeKeyPresses(input) {
  const pressed = input.keyPressed;
  input.keyPressed = [];
  return pressed;
}

/** Take a queued click, if any; clears it. */
export function takeClick(input) {
  if (!input.clickQueued) return null;
  input.clickQueued = false;
  return { x: input.clickX, y: input.clickY };
}

/** True when a point in screen space falls inside a rectangle. */
export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
