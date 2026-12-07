// Keyboard and mouse, turned into one control packet per frame. Edge flags
// (pass, tackle, shoot release, confirm, pause) fire once and are cleared by
// the caller reading them; held states (move, sprint, shoot charge) stay live.
import { KEYS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const down = new Set();
  const mouse = { x: 0, y: 0, held: false, clicked: false };
  let confirmPressed = false;
  let pausePressed = false;
  let passPressed = false;
  let tacklePressed = false;
  let shootReleased = false;

  function isDown(codes) {
    return codes.some((c) => down.has(c));
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    down.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      confirmPressed = true;
      passPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyJ') {
      // J starts a charge; the release below fires the shot.
    }
    if (event.code === 'KeyK') tacklePressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') pausePressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    down.delete(event.code);
    if (event.code === 'KeyJ' && !mouse.held) shootReleased = true;
  });
  window.addEventListener('blur', () => down.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    mouse.held = true;
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    if (mouse.held) shootReleased = true;
    mouse.held = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // One fresh control packet: move is a unit vector, aim is where a pass or
    // a charged shot is pointed (mouse when it moved, else facing).
    poll() {
      let mx = 0;
      let my = 0;
      if (isDown(KEYS.left)) mx -= 1;
      if (isDown(KEYS.right)) mx += 1;
      if (isDown(KEYS.up)) my -= 1;
      if (isDown(KEYS.down)) my += 1;
      const len = Math.hypot(mx, my) || 1;
      const control = {
        mx: mx / len,
        my: my / len,
        moving: mx !== 0 || my !== 0,
        sprint: down.has('ShiftLeft') || down.has('ShiftRight'),
        shootHeld: down.has('KeyJ') || mouse.held,
        shootReleased,
        passPressed,
        tacklePressed,
        aimX: mouse.x,
        aimY: mouse.y,
        mouseClicked: mouse.clicked,
        hasMouse: mouse.x !== 0 || mouse.y !== 0,
      };
      shootReleased = false;
      passPressed = false;
      tacklePressed = false;
      mouse.clicked = false;
      return control;
    },

    // Menu-level edges: start on the title screen, restart after full time,
    // pause and resume.
    takeActions() {
      let actions = 0;
      if (confirmPressed) actions |= ACTION_CONFIRM;
      if (pausePressed) actions |= ACTION_PAUSE;
      confirmPressed = false;
      pausePressed = false;
      return actions;
    },
  };
}
