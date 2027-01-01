import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MAX_FPS_PITCH = Math.PI / 2 - 0.015; // ~89.1 deg up/down without gimbal flip

function normalizeAngleDeg(rad) {
  let deg = Math.round(rad * RAD2DEG) % 360;
  if (deg > 180) deg -= 360;
  if (deg <= -180) deg += 360;
  return deg;
}

/**
 * Standard FPS First-Person Camera Controller:
 * 1) Desktop Pointer Lock mouse look (raw 1:1, zero smoothing, ESC to release)
 * 2) Direct touch/mouse drag look fallback (raw 1:1, zero smoothing)
 * 3) Mobile DeviceOrientationEvent gyroscope using Player-Space quaternion delta with exponential smoothing
 */
export class GyroAimController {
  constructor(camera, canvas, callbacks = {}) {
    this.camera = camera;
    this.canvas = canvas;
    this.cb = callbacks; // { onPointerLockChange }

    this.camera.rotation.order = 'YXZ';

    // Direct FPS Euler angles (radians) — no sluggish smoothing lag
    this.yaw = 0;
    this.pitch = 0;

    // Standard FPS full 360° yaw & full ±89° pitch (no downward restriction)
    this.freeYaw = true;
    this.maxYaw = Math.PI;
    this.minPitch = -MAX_FPS_PITCH;
    this.maxPitch = MAX_FPS_PITCH;

    // Recoil & brief impact shake
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shakeIntensity = 0;

    // Settings
    this.gyroSensitivity = 1.4;
    this.mouseSensitivity = 1.0;
    this.gyroSmoothing = 18; // Exponential smoothing applied ONLY to gyroscope deltas

    // Gyroscope state (Player-Space incremental quaternion delta)
    this.gyroEnabled = false;
    this.gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    this.hasGyroReading = false;
    this.prevDeviceQuat = null;
    this.gyroPendingYaw = 0;
    this.gyroPendingPitch = 0;
    this.latestDeviceQuat = new THREE.Quaternion();
    this._deltaQuat = new THREE.Quaternion();
    this._invPrevQuat = new THREE.Quaternion();
    this._invCurQuat = new THREE.Quaternion();
    this._localUp = new THREE.Vector3();
    this._omegaLocal = new THREE.Vector3();

    // Direct drag fallback state (touch & unlocked mouse)
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.activePointerId = null;
    this.activePointerType = 'mouse';

    // Pointer lock state
    this.isPointerLocked = false;
    this._justLockedFrames = 0;

    this._onDeviceOrientation = this._onDeviceOrientation.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);

    this._bindEvents();
  }

  _bindEvents() {
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  async enableGyro() {
    if (!this.gyroSupported) {
      return { ok: false, reason: '此裝置或瀏覽器不支援陀螺儀，已自動使用滑鼠／觸控瞄準。' };
    }

    // iOS 13+ requires explicit user-gesture permission
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          return { ok: false, reason: '未取得動作感測器權限，請改用觸控滑動瞄準。' };
        }
      } catch (_) {
        return { ok: false, reason: '需要 HTTPS 與使用者點擊才能授權陀螺儀。' };
      }
    }

    this.gyroEnabled = true;
    this.prevDeviceQuat = null;
    this.hasGyroReading = false;
    this.gyroPendingYaw = 0;
    this.gyroPendingPitch = 0;
    window.addEventListener('deviceorientation', this._onDeviceOrientation, true);
    return { ok: true };
  }

  disableGyro() {
    this.gyroEnabled = false;
    window.removeEventListener('deviceorientation', this._onDeviceOrientation, true);
    this.prevDeviceQuat = null;
    this.hasGyroReading = false;
    this.gyroPendingYaw = 0;
    this.gyroPendingPitch = 0;
  }

  recenter() {
    if (this.gyroEnabled && this.hasGyroReading) {
      this.prevDeviceQuat = this.latestDeviceQuat.clone();
    }
    this.gyroPendingYaw = 0;
    this.gyroPendingPitch = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this._applyCameraRotation(0, 0);
  }

  setFreeYaw(enabled) {
    this.freeYaw = enabled;
    if (!enabled) {
      this.yaw = THREE.MathUtils.clamp(this.yaw, -this.maxYaw, this.maxYaw);
    }
  }

  addRecoil(pitchKick = 0.04, yawKick = 0) {
    this.recoilPitch += pitchKick;
    this.recoilYaw += yawKick;
  }

  addShake(amount = 0.03) {
    this.shakeIntensity = Math.min(0.12, this.shakeIntensity + amount);
  }

  requestPointerLock() {
    if (this.isPointerLocked || !this.canvas.requestPointerLock) return;
    try {
      const res = this.canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch (_) {
      // Ignore on unsupported mobile browsers or sandboxed environments
    }
  }

  _onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
    if (this.isPointerLocked) {
      this.isDragging = false;
      this.activePointerId = null;
      this._justLockedFrames = 1;
    }
    if (this.cb.onPointerLockChange) {
      this.cb.onPointerLockChange(this.isPointerLocked);
    }
  }

  _applyLookDelta(deltaYaw, deltaPitch) {
    const nextYaw = this.yaw + deltaYaw;
    this.yaw = this.freeYaw ? nextYaw : THREE.MathUtils.clamp(nextYaw, -this.maxYaw, this.maxYaw);
    this.pitch = THREE.MathUtils.clamp(this.pitch + deltaPitch, this.minPitch, this.maxPitch);
  }

  _onDeviceOrientation(event) {
    if (!this.gyroEnabled) return;
    if (event.alpha == null || event.beta == null || event.gamma == null) return;

    const alpha = event.alpha * DEG2RAD;
    const beta = event.beta * DEG2RAD;
    const gamma = event.gamma * DEG2RAD;
    const orient = ((window.screen?.orientation?.angle ?? window.orientation ?? 0) || 0) * DEG2RAD;

    // Convert device orientation into Three.js world-up (+Y) camera quaternion
    const zee = new THREE.Vector3(0, 0, 1);
    const euler = new THREE.Euler(beta, alpha, -gamma, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 around X
    const q0 = new THREE.Quaternion().setFromAxisAngle(zee, -orient);
    q.multiply(q1);
    q.multiply(q0);

    this.latestDeviceQuat.copy(q);
    this.hasGyroReading = true;

    if (!this.prevDeviceQuat) {
      this.prevDeviceQuat = q.clone();
      return;
    }

    // Player-Space incremental delta: dR = q_prev^-1 * q_cur
    this._invPrevQuat.copy(this.prevDeviceQuat).invert();
    this._deltaQuat.copy(this._invPrevQuat).multiply(q);
    this.prevDeviceQuat.copy(q);

    if (this._deltaQuat.w < 0) {
      this._deltaQuat.set(-this._deltaQuat.x, -this._deltaQuat.y, -this._deltaQuat.z, -this._deltaQuat.w);
    }

    const clampedW = THREE.MathUtils.clamp(this._deltaQuat.w, -1, 1);
    const angle = 2 * Math.acos(clampedW);
    // Guard against sensor wake/tab-resume spikes
    if (angle < 1e-5 || angle > 0.5) return;

    const sinHalf = Math.sqrt(Math.max(1e-10, 1 - clampedW * clampedW));
    const scaleAxis = angle / sinHalf;
    this._omegaLocal.set(
      this._deltaQuat.x * scaleAxis,
      this._deltaQuat.y * scaleAxis,
      this._deltaQuat.z * scaleAxis
    );

    // Local X = pitch (up/down); projection onto world-up in local frame = Player-Space yaw
    this._invCurQuat.copy(q).invert();
    this._localUp.set(0, 1, 0).applyQuaternion(this._invCurQuat);

    const deltaPitch = this._omegaLocal.x * this.gyroSensitivity;
    const deltaYaw = this._omegaLocal.dot(this._localUp) * this.gyroSensitivity;

    // Queue gyro delta so exponential smoothing applies ONLY to gyroscope movement
    this.gyroPendingYaw += deltaYaw;
    this.gyroPendingPitch += deltaPitch;
  }

  _onMouseMove(event) {
    if (!this.isPointerLocked) return;
    const mx = event.movementX || 0;
    const my = event.movementY || 0;
    // Ignore bogus browser jump spikes on pointer lock transition
    if (this._justLockedFrames > 0) {
      this._justLockedFrames--;
      if (Math.abs(mx) > 120 || Math.abs(my) > 120) return;
    }
    if (Math.abs(mx) > 350 || Math.abs(my) > 350) return;

    const scale = 0.0022 * this.mouseSensitivity;
    this._applyLookDelta(-mx * scale, -my * scale);
  }

  _onPointerDown(event) {
    if (this.isPointerLocked || this.activePointerId !== null) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.activePointerId = event.pointerId;
    this.activePointerType = event.pointerType || 'mouse';
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
  }

  applyDragDelta(dx, dy, pointerType = 'touch') {
    if (this.isPointerLocked) return;
    const scale = (pointerType === 'touch' ? 0.004 : 0.0032) * this.mouseSensitivity;
    this._applyLookDelta(-dx * scale, -dy * scale);
  }

  _onPointerMove(event) {
    if (!this.isDragging || event.pointerId !== this.activePointerId) return;
    const dx = event.clientX - this.lastPointerX;
    const dy = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;

    if (Math.abs(dx) + Math.abs(dy) > 2) {
      this.dragMoved = true;
    }

    this.applyDragDelta(dx, dy, this.activePointerType);
  }

  _onPointerUp(event) {
    if (event.pointerId === this.activePointerId) {
      this.isDragging = false;
      this.activePointerId = null;
    }
  }

  _applyCameraRotation(shakeX, shakeY) {
    this.camera.rotation.y = this.yaw + this.recoilYaw + shakeX;
    this.camera.rotation.x = THREE.MathUtils.clamp(
      this.pitch + this.recoilPitch + shakeY,
      this.minPitch,
      this.maxPitch
    );
    this.camera.rotation.z = -this.recoilYaw * 0.25;
  }

  update(dt, isIdleShowcase = false, elapsed = 0) {
    if (isIdleShowcase) {
      this.gyroPendingYaw = 0;
      this.gyroPendingPitch = 0;
      // Gentle nostalgic classroom pan on start screen
      this.camera.rotation.y = Math.sin(elapsed * 0.25) * 0.28;
      this.camera.rotation.x = -0.06 + Math.cos(elapsed * 0.18) * 0.04;
      this.camera.rotation.z = 0;
      return;
    }

    // Apply exponential smoothing ONLY to gyroscope deltas (mouse & drag remain raw 1:1)
    if (this.gyroPendingYaw !== 0 || this.gyroPendingPitch !== 0) {
      const smooth = 1 - Math.exp(-dt * this.gyroSmoothing);
      const stepYaw = Math.abs(this.gyroPendingYaw) < 1e-5 ? this.gyroPendingYaw : this.gyroPendingYaw * smooth;
      const stepPitch = Math.abs(this.gyroPendingPitch) < 1e-5 ? this.gyroPendingPitch : this.gyroPendingPitch * smooth;

      this.gyroPendingYaw -= stepYaw;
      this.gyroPendingPitch -= stepPitch;

      this._applyLookDelta(stepYaw, stepPitch);

      // Drop excess pending delta at angle limits so reversing direction stays immediate
      if (
        (this.pitch >= this.maxPitch && this.gyroPendingPitch > 0) ||
        (this.pitch <= this.minPitch && this.gyroPendingPitch < 0)
      ) {
        this.gyroPendingPitch = 0;
      }
      if (
        !this.freeYaw &&
        ((this.yaw >= this.maxYaw && this.gyroPendingYaw > 0) ||
          (this.yaw <= -this.maxYaw && this.gyroPendingYaw < 0))
      ) {
        this.gyroPendingYaw = 0;
      }
    }

    // Crisp recoil & camera shake recovery
    const recoilDecay = Math.exp(-dt * 18);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;
    if (Math.abs(this.recoilPitch) < 0.0002) this.recoilPitch = 0;
    if (Math.abs(this.recoilYaw) < 0.0002) this.recoilYaw = 0;

    this.shakeIntensity *= Math.exp(-dt * 14);
    if (this.shakeIntensity < 0.0002) this.shakeIntensity = 0;

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    this._applyCameraRotation(shakeX, shakeY);
  }

  getReadout() {
    return {
      yawDeg: normalizeAngleDeg(this.yaw),
      pitchDeg: Math.round(this.pitch * RAD2DEG),
      gyroActive: this.gyroEnabled && this.hasGyroReading,
      gyroRequested: this.gyroEnabled,
      pointerLocked: this.isPointerLocked,
    };
  }
}
