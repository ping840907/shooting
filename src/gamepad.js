/**
 * Standard Gamepad API controller (Xbox / DualSense / Switch Pro / Android & iOS Bluetooth gamepads).
 *
 * Mapping (W3C Standard Gamepad):
 *  - Left Stick (axes 0, 1)        : 360° movement (and Dog Storm ring nudge)
 *  - Right Stick (axes 2, 3)       : 1:1 FPS camera look (radial deadzone + precision curve)
 *  - RT / R2 (btn 7)               : Primary fire / Kai hold-to-charge
 *  - LT / L2 (btn 6) or B (btn 1)  : Defense / Movement skill (Kai Cradle / Chalky Barrier / Bang Shield / Dog Pounce)
 *  - RB / R1 (btn 5) or X (btn 2)  : Attack skill (Kai 5-Finger / Chalky Eraser / Bang Rapid / Dog Tail Whip)
 *  - Y / Triangle (btn 3)          : Ultimate (F)
 *  - A / Cross (btn 0)             : Start play on menu; Jump in-game
 *  - D-Pad (btn 12/15/13/14)       : Quick switch character 1/2/3/4 (Kai / Chalky / Bang / Dog)
 *  - R3 (btn 11) / Back (btn 8)    : Recenter camera (R)
 *  - Start / Menu (btn 9)          : Start play from menu / Return to menu while playing
 */

const MOVE_DEADZONE = 0.16;
const LOOK_DEADZONE = 0.14;
const TRIGGER_THRESHOLD = 0.28;

function applyRadialDeadzone(x, y, deadzone) {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0, mag: 0 };
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled, mag: scaled };
}

function isBtnPressed(btn) {
  if (!btn) return false;
  if (typeof btn === 'number') return btn > TRIGGER_THRESHOLD;
  return Boolean(btn.pressed) || (typeof btn.value === 'number' && btn.value > TRIGGER_THRESHOLD);
}

export class GamepadController {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.connected = false;
    this.activeIndex = null;
    this.gamepadName = '';

    this.moveRight = 0;
    this.moveForward = 0;
    this.lookYawSpeed = 2.65; // rad/s at full stick deflection (scales with mouseSensitivity)
    this.lookPitchSpeed = 1.95;

    this._prev = {
      fire: false,
      defense: false,
      attack: false,
      ult: false,
      confirm: false,
      recenter: false,
      menu: false,
      char0: false,
      char1: false,
      char2: false,
      char3: false,
    };

    this._onConnected = this._onConnected.bind(this);
    this._onDisconnected = this._onDisconnected.bind(this);
    window.addEventListener('gamepadconnected', this._onConnected);
    window.addEventListener('gamepaddisconnected', this._onDisconnected);
  }

  _onConnected(e) {
    const gp = e.gamepad;
    if (!gp) return;
    this.activeIndex = gp.index;
    this.connected = true;
    this.gamepadName = gp.id || 'Gamepad';
    if (this.cb.onConnectionChange) {
      this.cb.onConnectionChange(true, this.gamepadName);
    }
  }

  _onDisconnected(e) {
    const gp = e.gamepad;
    if (gp && gp.index === this.activeIndex) {
      this._releaseAll();
      this.activeIndex = null;
      this.connected = false;
      this.gamepadName = '';
      if (this.cb.onConnectionChange) {
        this.cb.onConnectionChange(false, '');
      }
    }
  }

  _releaseAll() {
    this.moveRight = 0;
    this.moveForward = 0;
    if (this._prev.fire && this.cb.onPrimaryRelease) {
      this.cb.onPrimaryRelease();
    }
    for (const k of Object.keys(this._prev)) {
      this._prev[k] = false;
    }
  }

  _getActiveGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;

    if (this.activeIndex != null && pads[this.activeIndex] && pads[this.activeIndex].connected) {
      return pads[this.activeIndex];
    }

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected) {
        const wasConnected = this.connected;
        this.activeIndex = gp.index;
        this.connected = true;
        this.gamepadName = gp.id || 'Gamepad';
        if (!wasConnected && this.cb.onConnectionChange) {
          this.cb.onConnectionChange(true, this.gamepadName);
        }
        return gp;
      }
    }

    if (this.connected) {
      this._releaseAll();
      this.activeIndex = null;
      this.connected = false;
      this.gamepadName = '';
      if (this.cb.onConnectionChange) {
        this.cb.onConnectionChange(false, '');
      }
    }
    return null;
  }

  update(dt, mode, sensitivity = 1.0) {
    const gp = this._getActiveGamepad();
    if (!gp) {
      this.moveRight = 0;
      this.moveForward = 0;
      return;
    }

    const axes = gp.axes || [];
    const btns = gp.buttons || [];

    // Left stick -> 360° movement
    const move = applyRadialDeadzone(axes[0] || 0, axes[1] || 0, MOVE_DEADZONE);
    this.moveRight = move.x;
    this.moveForward = -move.y; // stick up is negative Y

    // Right stick -> 1:1 FPS camera look with smooth fine-aim response curve
    if (mode === 'playing') {
      const look = applyRadialDeadzone(axes[2] || 0, axes[3] || 0, LOOK_DEADZONE);
      if (look.mag > 0 && this.cb.onLookDelta) {
        // Blend linear + cubic curve for crisp micro-aim & fast 180° turns
        const curve = 0.35 + 0.65 * look.mag * look.mag;
        const deltaYaw = -look.x * curve * this.lookYawSpeed * sensitivity * dt;
        const deltaPitch = -look.y * curve * this.lookPitchSpeed * sensitivity * dt;
        this.cb.onLookDelta(deltaYaw, deltaPitch);
      }
    }

    const fireNow = isBtnPressed(btns[7]); // RT / R2
    const defenseNow = isBtnPressed(btns[6]) || isBtnPressed(btns[1]); // LT / L2 or B
    const attackNow = isBtnPressed(btns[5]) || isBtnPressed(btns[2]); // RB / R1 or X
    const ultNow = isBtnPressed(btns[3]) || isBtnPressed(btns[4]); // Y / Triangle or LB / L1
    const confirmNow = isBtnPressed(btns[0]); // A / Cross
    const recenterNow = isBtnPressed(btns[11]) || isBtnPressed(btns[8]); // R3 / Back
    const menuNow = isBtnPressed(btns[9]); // Start / Options

    // D-pad character quick-switch (Up: Kai, Right: Chalky, Down: Bang, Left: Dog)
    const char0Now = isBtnPressed(btns[12]);
    const char1Now = isBtnPressed(btns[15]);
    const char2Now = isBtnPressed(btns[13]);
    const char3Now = isBtnPressed(btns[14]);

    if (char0Now && !this._prev.char0) this.cb.onSelectChar?.('kai');
    if (char1Now && !this._prev.char1) this.cb.onSelectChar?.('chalky');
    if (char2Now && !this._prev.char2) this.cb.onSelectChar?.('bang');
    if (char3Now && !this._prev.char3) this.cb.onSelectChar?.('dog');

    if (mode === 'menu') {
      if ((confirmNow && !this._prev.confirm) || (menuNow && !this._prev.menu)) {
        this.cb.onStartPlay?.();
      }
    } else if (mode === 'playing') {
      if (fireNow && !this._prev.fire) {
        this.cb.onPrimaryPress?.();
      } else if (!fireNow && this._prev.fire) {
        this.cb.onPrimaryRelease?.();
      }

      if (defenseNow && !this._prev.defense) {
        this.cb.onSkill?.('defense');
      }
      if (attackNow && !this._prev.attack) {
        this.cb.onSkill?.('attack');
      } else if (!attackNow && this._prev.attack) {
        this.cb.onSkillRelease?.('attack');
      }
      if (ultNow && !this._prev.ult) {
        this.cb.onSkill?.('ult');
      }
      if (confirmNow && !this._prev.confirm) {
        this.cb.onJump?.();
      }
      if (recenterNow && !this._prev.recenter) {
        this.cb.onRecenter?.();
      }
      if (menuNow && !this._prev.menu) {
        this.cb.onBackMenu?.();
      }
    }

    this._prev.fire = fireNow;
    this._prev.defense = defenseNow;
    this._prev.attack = attackNow;
    this._prev.ult = ultNow;
    this._prev.confirm = confirmNow;
    this._prev.recenter = recenterNow;
    this._prev.menu = menuNow;
    this._prev.char0 = char0Now;
    this._prev.char1 = char1Now;
    this._prev.char2 = char2Now;
    this._prev.char3 = char3Now;
  }
}
