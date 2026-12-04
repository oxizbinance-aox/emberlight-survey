// Emberlight Survey — input.js
// Keyboard and mouse state, kept in one place. Keys are tracked by code so
// the layout never matters; a click on the starfield sets a navigation
// waypoint the ship can steer toward on its own. Edge detection is explicit:
// `pressed` holds keys that went down since the last frame, and main.js
// calls endFrame() once per frame to clear it.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let waypoint = null;
  let clickCount = 0;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) { keys.delete(e.code); }
  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    waypoint = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      screen: true,
    };
    clickCount++;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    get thrust() { return keys.has('KeyW') || keys.has('ArrowUp'); },
    get retro() { return keys.has('KeyS') || keys.has('ArrowDown'); },
    get left() { return keys.has('KeyA') || keys.has('ArrowLeft'); },
    get right() { return keys.has('KeyD') || keys.has('ArrowRight'); },
    get scan() { return keys.has('KeyE') || keys.has('Space'); },
    // True once, on the frame the key went down.
    wasPressed(code) { return pressed.has(code); },
    peek(code) { return keys.has(code); },
    // Called once per frame by the game loop.
    endFrame() { pressed.clear(); },
    get waypoint() { return waypoint; },
    clearWaypoint() { waypoint = null; },
    get clickCount() { return clickCount; },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
