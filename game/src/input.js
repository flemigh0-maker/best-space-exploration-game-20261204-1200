// Keyboard and mouse, read as actions the loop consumes once per frame.
// Thrust: WASD or arrows (eight directions, with inertia). SPACE (hold): survey a nearby site.
// Click: scan pulse. ENTER / click on a title or end screen: start. P: pause. M: mute.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SURVEY = 4;
export const ACTION_SCAN = 8;
export const ACTION_MUTE = 16;

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'survey',
  Enter: 'confirm',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let clicked = false;
  let clickPoint = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    const action = KEYS[event.code];
    if (!action) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYS[event.code];
    if (action) held.delete(action);
  }
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    clickPoint = { ...mouse };
    clicked = true;
  }
  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  /** The thrust direction right now, from the held keys: {x, y} or null. */
  function direction() {
    let x = 0;
    let y = 0;
    if (held.has('left')) x -= 1;
    if (held.has('right')) x += 1;
    if (held.has('up')) y -= 1;
    if (held.has('down')) y += 1;
    return x === 0 && y === 0 ? null : { x, y };
  }

  /** One-shot actions since the last call; consuming them clears them. */
  function takeActions() {
    let actions = 0;
    if (pressed.has('confirm') || clicked) actions |= ACTION_CONFIRM;
    if (pressed.has('pause')) actions |= ACTION_PAUSE;
    if (pressed.has('mute')) actions |= ACTION_MUTE;
    if (clicked) actions |= ACTION_SCAN;
    pressed.clear();
    clicked = false;
    return actions;
  }

  function surveyHeld() {
    return held.has('survey');
  }

  function takeClick() {
    const point = clickPoint;
    clickPoint = null;
    return point;
  }

  return { direction, takeActions, surveyHeld, takeClick, mouse: () => mouse };
}
