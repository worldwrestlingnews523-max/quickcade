// One set of actions, whatever the player is holding: keyboard, mouse,
// touch, on-screen buttons or a gamepad.
//
//   input.down('left')            held right now
//   input.pressed('action')       went down since the last step
//   input.steer(x, speed, dt)     move x with the keys, or towards the pointer
//   input.swipe                   'left' | 'right' | 'up' | 'down' | null

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'action', KeyZ: 'action', Enter: 'action',
};

const PAD_BUTTONS = { 0: 'action', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const SWIPE_DISTANCE = 24;
const STICK_DEADZONE = 0.35;

export class Input {
  constructor(canvas, arcade) {
    this.canvas = canvas;
    this.arcade = arcade;
    this.held = new Map(); // action -> Set of things holding it
    this.justPressed = new Set();
    this.pointer = { x: arcade.width / 2, y: arcade.height / 2, down: false, active: false };
    this.swipe = null;
    this.swipeFrom = null;
    this.padWasDown = new Set();
    this.gamepadStart = false;
    this.listen();
  }

  down(...actions) {
    return actions.some((action) => this.held.get(action)?.size > 0);
  }

  pressed(...actions) {
    return actions.some((action) => this.justPressed.has(action));
  }

  steer(x, speed, dt) {
    const direction = Number(this.down('right')) - Number(this.down('left'));
    if (direction !== 0) return x + direction * speed * dt;
    if (!this.pointer.active) return x;
    const reach = speed * 1.8 * dt;
    return x + Math.max(-reach, Math.min(reach, this.pointer.x - x));
  }

  press(action, source) {
    if (!this.held.has(action)) this.held.set(action, new Set());
    const sources = this.held.get(action);
    if (sources.has(source)) return;
    sources.add(source);
    this.justPressed.add(action);
    if (source !== 'pointer') this.pointer.active = false;
  }

  release(action, source) {
    this.held.get(action)?.delete(source);
  }

  clear() {
    this.held.clear();
    this.endStep();
    this.swipeFrom = null;
    this.pointer.down = false;
    this.pointer.active = false;
  }

  endStep() {
    this.justPressed.clear();
    this.swipe = null;
  }

  listen() {
    addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'Escape' || event.code === 'KeyP') {
        if (!event.repeat) this.arcade.togglePause();
        return;
      }
      if (event.code === 'KeyM' && !event.repeat) {
        this.arcade.screens.toggleSound();
        return;
      }
      const action = KEYS[event.code];
      if (!action || this.arcade.state !== 'playing') return;
      event.preventDefault();
      if (!event.repeat) this.press(action, event.code);
    });
    addEventListener('keyup', (event) => {
      const action = KEYS[event.code];
      if (action) this.release(action, event.code);
    });

    addEventListener('pointerdown', (event) => {
      if (this.arcade.state !== 'playing' || event.target.closest('button')) return;
      this.movePointer(event);
      this.pointer.down = true;
      this.swipeFrom = { x: event.clientX, y: event.clientY };
      this.press('action', 'pointer');
    });
    addEventListener('pointermove', (event) => {
      if (this.arcade.state !== 'playing') return;
      if (event.pointerType !== 'mouse' && !this.pointer.down) return;
      this.movePointer(event);
      this.trackSwipe(event);
    });
    for (const type of ['pointerup', 'pointercancel']) {
      addEventListener(type, (event) => {
        this.pointer.down = false;
        this.swipeFrom = null;
        this.release('action', 'pointer');
        // A lifted finger should not keep steering.
        if (event.pointerType !== 'mouse') this.pointer.active = false;
      });
    }
  }

  movePointer(event) {
    const box = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - box.left) / box.width) * this.arcade.width;
    this.pointer.y = ((event.clientY - box.top) / box.height) * this.arcade.height;
    this.pointer.active = true;
  }

  trackSwipe(event) {
    if (!this.swipeFrom) return;
    const dx = event.clientX - this.swipeFrom.x;
    const dy = event.clientY - this.swipeFrom.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
    if (Math.abs(dx) > Math.abs(dy)) this.swipe = dx > 0 ? 'right' : 'left';
    else this.swipe = dy > 0 ? 'down' : 'up';
    this.swipeFrom = null; // one swipe per touch
  }

  pollGamepad() {
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    if (!pad) return;
    const now = new Set();
    for (const [index, action] of Object.entries(PAD_BUTTONS)) {
      if (pad.buttons[index]?.pressed) now.add(action);
    }
    const [x = 0, y = 0] = pad.axes;
    if (x < -STICK_DEADZONE) now.add('left');
    if (x > STICK_DEADZONE) now.add('right');
    if (y < -STICK_DEADZONE) now.add('up');
    if (y > STICK_DEADZONE) now.add('down');
    if (pad.buttons[9]?.pressed) now.add('start');

    for (const action of now) {
      if (this.padWasDown.has(action)) continue;
      if (action === 'start' && this.arcade.state === 'playing') this.arcade.pause();
      else if (action === 'start' || action === 'action') this.gamepadStart = true;
      if (action !== 'start' && this.arcade.state === 'playing') this.press(action, 'gamepad');
    }
    for (const action of this.padWasDown) {
      if (!now.has(action)) this.release(action, 'gamepad');
    }
    this.padWasDown = now;
    if (this.arcade.state === 'playing') this.gamepadStart = false;
  }

  takeGamepadStart() {
    const was = this.gamepadStart;
    this.gamepadStart = false;
    return was;
  }
}
