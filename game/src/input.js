// Keyboard input: arrows / WASD to drive, Enter to start, 1/2 to pick a
// track on the menu, R to race again. One shared state object, read by the
// loop; keydown also wakes the audio engine on the first press.

export function createInput(onFirstKey) {
  const state = { up: false, down: false, left: false, right: false, enter: false, woke: false };
  const map = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Enter: 'enter',
  };
  function wake() {
    if (!state.woke) { state.woke = true; onFirstKey && onFirstKey(); }
  }
  window.addEventListener('keydown', (e) => {
    wake();
    const key = map[e.code];
    if (key) { state[key] = true; e.preventDefault(); }
    if (e.code === 'Digit1') state.trackPick = 0;
    if (e.code === 'Digit2') state.trackPick = 1;
    if (e.code === 'KeyR') state.restart = true;
  });
  window.addEventListener('keyup', (e) => {
    const key = map[e.code];
    if (key) state[key] = false;
  });
  window.addEventListener('blur', () => {
    state.up = state.down = state.left = state.right = false;
  });
  return state;
}
