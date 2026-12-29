import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * First-person camera controller combining:
 * 1) Mobile DeviceOrientationEvent gyroscope with one-tap Recenter calibration & EMA smoothing
 * 2) Desktop Pointer Lock mouse aim
 * 3) Direct mouse/touch drag aim fallback
 */
export class GyroAimController {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;

    this.camera.rotation.order = 'YXZ';

    // Target and smoothed Euler angles (radians)
    this.yaw = 0;
    this.pitch = -0.05;
    this.targetYaw = 0;
    this.targetPitch = -0.05;

    // Limits so player focuses naturally inside classroom
    this.freeYaw = true;
    this.maxYaw = 1.38;
    this.minPitch = -0.68;
    this.maxPitch = 0.72;

    // Recoil & screen shake
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shakeIntensity = 0;

    // Settings
    this.gyroSensitivity = 1.4;
    this.mouseSensitivity = 1.0;

    // Gyroscope state
    this.gyroEnabled = false;
    this.gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    this.hasGyroReading = false;
    this.baseQuatInv = null;
    this.latestDeviceQuat = new THREE.Quaternion();
    this.relQuat = new THREE.Quaternion();
    this.relEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.gyroYawOffset = 0;
    this.gyroPitchOffset = 0;

    // Drag fallback state
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.activePointerId = null;

    // Pointer lock state
    this.isPointerLocked = false;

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
      return { ok: false, reason: '此裝置或瀏覽器不支援陀螺儀，已自動使用滑鼠／觸控拖曳瞄準。' };
    }

    // iOS 13+ requires explicit user-gesture permission
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          return { ok: false, reason: '未取得動作感測器權限，請改用觸控拖曳瞄準。' };
        }
      } catch (err) {
        return { ok: false, reason: '需要 HTTPS 與使用者點擊才能授權陀螺儀。' };
      }
    }

    this.gyroEnabled = true;
    this.baseQuatInv = null;
    this.hasGyroReading = false;
    window.addEventListener('deviceorientation', this._onDeviceOrientation, true);
    return { ok: true };
  }

  disableGyro() {
    this.gyroEnabled = false;
    window.removeEventListener('deviceorientation', this._onDeviceOrientation, true);
    this.baseQuatInv = null;
  }

  recenter() {
    if (this.gyroEnabled && this.hasGyroReading) {
      this.baseQuatInv = this.latestDeviceQuat.clone().invert();
      this.gyroYawOffset = 0;
      this.gyroPitchOffset = 0;
    }
    this.targetYaw = 0;
    this.targetPitch = -0.05;
  }

  setFreeYaw(enabled) {
    this.freeYaw = enabled;
    if (!enabled) {
      this.targetYaw = THREE.MathUtils.clamp(this.targetYaw, -this.maxYaw, this.maxYaw);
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
    if (this.canvas.requestPointerLock) {
      try {
        this.canvas.requestPointerLock();
      } catch (_) {
        // Ignore on unsupported mobile browsers
      }
    }
  }

  _onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
  }

  _onDeviceOrientation(event) {
    if (!this.gyroEnabled) return;
    if (event.alpha == null || event.beta == null || event.gamma == null) return;

    const alpha = event.alpha * DEG2RAD;
    const beta = event.beta * DEG2RAD;
    const gamma = event.gamma * DEG2RAD;
    const orient = ((window.screen?.orientation?.angle ?? window.orientation ?? 0) || 0) * DEG2RAD;

    // Standard Three.js DeviceOrientation quaternion conversion
    const zee = new THREE.Vector3(0, 0, 1);
    const euler = new THREE.Euler(beta, alpha, -gamma, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 around X
    const q0 = new THREE.Quaternion().setFromAxisAngle(zee, -orient);
    q.multiply(q1);
    q.multiply(q0);

    this.latestDeviceQuat.copy(q);
    this.hasGyroReading = true;

    if (!this.baseQuatInv) {
      this.baseQuatInv = q.clone().invert();
    }

    // Relative rotation from calibrated center pose
    this.relQuat.copy(this.baseQuatInv).multiply(q);
    this.relEuler.setFromQuaternion(this.relQuat, 'YXZ');

    const rawYaw = this.relEuler.y * this.gyroSensitivity + this.gyroYawOffset;
    const rawPitch = this.relEuler.x * this.gyroSensitivity + this.gyroPitchOffset;

    this.targetYaw = this.freeYaw ? rawYaw : THREE.MathUtils.clamp(rawYaw, -this.maxYaw, this.maxYaw);
    this.targetPitch = THREE.MathUtils.clamp(rawPitch, this.minPitch, this.maxPitch);
  }

  _onMouseMove(event) {
    if (!this.isPointerLocked) return;
    const scale = 0.0022 * this.mouseSensitivity;
    const nextYaw = this.targetYaw - event.movementX * scale;
    this.targetYaw = this.freeYaw ? nextYaw : THREE.MathUtils.clamp(nextYaw, -this.maxYaw, this.maxYaw);
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - event.movementY * scale, this.minPitch, this.maxPitch);
  }

  _onPointerDown(event) {
    if (this.isPointerLocked || this.activePointerId !== null) return;
    // Allow drag-to-aim on canvas when not locked
    this.isDragging = true;
    this.dragMoved = false;
    this.activePointerId = event.pointerId;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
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

    const scale = 0.0036 * this.mouseSensitivity;
    if (this.gyroEnabled && this.hasGyroReading) {
      this.gyroYawOffset = this.freeYaw
        ? this.gyroYawOffset - dx * scale
        : THREE.MathUtils.clamp(this.gyroYawOffset - dx * scale, -0.9, 0.9);
      this.gyroPitchOffset = THREE.MathUtils.clamp(this.gyroPitchOffset - dy * scale, -0.5, 0.5);
    } else {
      const nextYaw = this.targetYaw - dx * scale;
      this.targetYaw = this.freeYaw ? nextYaw : THREE.MathUtils.clamp(nextYaw, -this.maxYaw, this.maxYaw);
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * scale, this.minPitch, this.maxPitch);
    }
  }

  _onPointerUp(event) {
    if (event.pointerId === this.activePointerId) {
      this.isDragging = false;
      this.activePointerId = null;
    }
  }

  update(dt, isIdleShowcase = false, elapsed = 0) {
    if (isIdleShowcase) {
      // Gentle nostalgic classroom pan on start screen
      this.camera.rotation.y = Math.sin(elapsed * 0.25) * 0.28;
      this.camera.rotation.x = -0.06 + Math.cos(elapsed * 0.18) * 0.04;
      this.camera.rotation.z = 0;
      return;
    }

    // Exponential smoothing for buttery aim
    const smooth = 1 - Math.exp(-dt * 18);
    this.yaw += (this.targetYaw - this.yaw) * smooth;
    this.pitch += (this.targetPitch - this.pitch) * smooth;

    // Decay recoil & camera shake
    const recoilDecay = Math.exp(-dt * 14);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;
    this.shakeIntensity *= Math.exp(-dt * 10);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    this.camera.rotation.y = this.yaw + this.recoilYaw + shakeX;
    this.camera.rotation.x = THREE.MathUtils.clamp(this.pitch + this.recoilPitch + shakeY, -1.1, 1.1);
    this.camera.rotation.z = -this.recoilYaw * 0.35;
  }

  getReadout() {
    return {
      yawDeg: Math.round(this.yaw * RAD2DEG),
      pitchDeg: Math.round(this.pitch * RAD2DEG),
      gyroActive: this.gyroEnabled && this.hasGyroReading,
      gyroRequested: this.gyroEnabled,
    };
  }
}
