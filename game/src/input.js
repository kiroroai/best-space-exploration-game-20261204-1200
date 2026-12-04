// Keyboard and mouse input. DOM-free state object; the browser wiring lives in main.js.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    scan: false,
    beacon: null, // {x, y} world coords, or null
    beaconJustSet: false,
    paused: false,
    muted: false,
    anyKey: false,
    enterPressed: false,
    restartPressed: false,
    buyPressed: 0, // 1/2/3 = buy that upgrade track on the summary screen
  };
}

export const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'scan',
};

export function handleKeyDown(input, code) {
  input.anyKey = true;
  const mapped = KEYMAP[code];
  if (mapped) {
    input[mapped] = true;
    return 'move';
  }
  if (code === 'KeyP') { input.paused = !input.paused; return 'pause'; }
  if (code === 'KeyM') { input.muted = !input.muted; return 'mute'; }
  if (code === 'Enter') { input.enterPressed = true; return 'enter'; }
  if (code === 'KeyR') { input.restartPressed = true; return 'restart'; }
  if (code === 'Digit1') { input.buyPressed = 1; return 'buy'; }
  if (code === 'Digit2') { input.buyPressed = 2; return 'buy'; }
  if (code === 'Digit3') { input.buyPressed = 3; return 'buy'; }
  return null;
}

export function handleKeyUp(input, code) {
  const mapped = KEYMAP[code];
  if (mapped) input[mapped] = false;
}

export function clearEdgeFlags(input) {
  input.enterPressed = false;
  input.restartPressed = false;
  input.beaconJustSet = false;
  input.buyPressed = 0;
}
