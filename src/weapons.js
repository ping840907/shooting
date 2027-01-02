import * as THREE from 'three';
import { sound } from './audio.js';
import { buildCharacterModel, poseCharacter } from './models.js';

const CHALK_COLORS = [0xffffff, 0xffe066, 0xff9aa2, 0x8ce0ff];
const RAINBOW_COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xff924c];
const DOG_STORM_SPEED = 27.0;

function intersectSegmentAABB(p0, p1, box, pad = 0.05) {
  const minX = box.min.x - pad;
  const maxX = box.max.x + pad;
  const minY = box.min.y - pad;
  const maxY = box.max.y + pad;
  const minZ = box.min.z - pad;
  const maxZ = box.max.z + pad;

  if (
    p0.x >= minX && p0.x <= maxX &&
    p0.y >= minY && p0.y <= maxY &&
    p0.z >= minZ && p0.z <= maxZ
  ) {
    const dMinX = p0.x - minX;
    const dMaxX = maxX - p0.x;
    const dMinY = p0.y - minY;
    const dMaxY = maxY - p0.y;
    const dMinZ = p0.z - minZ;
    const dMaxZ = maxZ - p0.z;
    const m = Math.min(dMinX, dMaxX, dMinY, dMaxY, dMinZ, dMaxZ);
    const normal = new THREE.Vector3();
    const point = p0.clone();
    if (m === dMinX) { normal.set(-1, 0, 0); point.x = minX; }
    else if (m === dMaxX) { normal.set(1, 0, 0); point.x = maxX; }
    else if (m === dMinY) { normal.set(0, -1, 0); point.y = minY; }
    else if (m === dMaxY) { normal.set(0, 1, 0); point.y = maxY; }
    else if (m === dMinZ) { normal.set(0, 0, -1); point.z = minZ; }
    else { normal.set(0, 0, 1); point.z = maxZ; }
    return { t: 0, normal, point };
  }

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;

  let tMin = 0;
  let tMax = 1;
  let hitAxis = -1;
  let hitSign = 0;

  const checkAxis = (p, d, minB, maxB, axis) => {
    if (Math.abs(d) < 1e-8) {
      return p >= minB && p <= maxB;
    }
    const invD = 1 / d;
    let t1 = (minB - p) * invD;
    let t2 = (maxB - p) * invD;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = axis;
      hitSign = sign;
    }
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (
    !checkAxis(p0.x, dx, minX, maxX, 0) ||
    !checkAxis(p0.y, dy, minY, maxY, 1) ||
    !checkAxis(p0.z, dz, minZ, maxZ, 2)
  ) {
    return null;
  }

  if (hitAxis === -1 || tMin < 0 || tMin > 1) return null;

  const normal = new THREE.Vector3();
  if (hitAxis === 0) normal.set(hitSign, 0, 0);
  else if (hitAxis === 1) normal.set(0, hitSign, 0);
  else normal.set(0, 0, hitSign);

  const point = new THREE.Vector3(
    p0.x + dx * tMin,
    p0.y + dy * tMin,
    p0.z + dz * tMin
  );
  return { t: tMin, normal, point };
}

function intersectSegmentOBB(p0, p1, barrier, pad = 0.06) {
  const c = barrier.center;
  const r = barrier.right;
  const f = barrier.forward;

  const rel0x = p0.x - c.x;
  const rel0z = p0.z - c.z;
  const rel1x = p1.x - c.x;
  const rel1z = p1.z - c.z;

  const lp0 = new THREE.Vector3(
    rel0x * r.x + rel0z * r.z,
    p0.y - c.y,
    rel0x * f.x + rel0z * f.z
  );
  const lp1 = new THREE.Vector3(
    rel1x * r.x + rel1z * r.z,
    p1.y - c.y,
    rel1x * f.x + rel1z * f.z
  );

  const hit = intersectSegmentAABB(lp0, lp1, barrier.localBox, pad);
  if (!hit) return null;

  const worldPoint = new THREE.Vector3(
    c.x + r.x * hit.point.x + f.x * hit.point.z,
    c.y + hit.point.y,
    c.z + r.z * hit.point.x + f.z * hit.point.z
  );
  return { t: hit.t, point: worldPoint };
}

let cachedBarrierTex = null;
function getChalkBarrierTexture() {
  if (cachedBarrierTex) return cachedBarrierTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, 'rgba(140, 224, 255, 0.24)');
  grad.addColorStop(0.5, 'rgba(93, 224, 192, 0.34)');
  grad.addColorStop(1, 'rgba(255, 224, 102, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Hand-drawn chalk border & diagonal hash
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.9)';
  ctx.lineWidth = 8;
  ctx.setLineDash([18, 10]);
  ctx.strokeRect(10, 10, 492, 364);

  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.setLineDash([10, 12]);
  for (let x = -200; x < 700; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 180, 368);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 252, 232, 0.95)';
  ctx.font = '900 48px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('不准過這條線！', 256, 170);
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.fillStyle = 'rgba(255, 230, 109, 0.95)';
  ctx.fillText('✕ 阻擋對手與投射物・自己可穿過 ✕', 256, 230);

  cachedBarrierTex = new THREE.CanvasTexture(canvas);
  return cachedBarrierTex;
}

export class WeaponSystem {
  constructor(scene, camera, classroom, targetManager, viewmodels, aimController, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.classroom = classroom;
    this.targets = targetManager;
    this.viewmodels = viewmodels;
    this.aim = aimController;
    this.cb = callbacks; // { onScore, onComicPop, onHitmarker, onSmokeDepth, onShieldChange, onDogStormEnd, onCradleChange }

    this.projectiles = [];
    this.smokeClouds = [];
    this.chalkBarriers = [];
    this.tempEffects = [];
    this.chalkIndex = 0;
    this._nextObjId = 1;

    // Active buffs & skill busy timers
    this.rapidFireTimer = 0;
    this.rapidTickTimer = 0;
    this.rapidSide = 'right';
    this.shieldTimer = 0;
    this.kaiCradleActive = false;
    this.kaiRulerBurstTimer = 0;
    this.kaiUltLockTimer = 0;

    // Overhead 3D full-body School Dog Storm Ultimate state
    this.dogStorm = {
      active: false,
      timer: 0,
      center: new THREE.Vector3(),
      radius: 4.5,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      model: null,
      ringMesh: null,
      swirlMesh: null,
      steerTimer: 0,
      targetPt: new THREE.Vector3(),
      hitCooldowns: new Map(),
    };

    this.raycaster = new THREE.Raycaster();
  }

  _getAimDir() {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyQuaternion(this.camera.quaternion).normalize();
    return dir;
  }

  _spawnImpactParticles(pos, colorHex, count = 10, spread = 2.6, life = 0.55) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.06),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
      );
      mesh.position.copy(pos);
      this.scene.add(mesh);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * spread,
        Math.random() * spread * 0.8 + 0.5,
        (Math.random() - 0.5) * spread
      );
      this.tempEffects.push({ kind: 'particle', mesh, vel, life, maxLife: life });
    }
  }

  _spawnRingWave(pos, colorHex, maxScale = 2.8, life = 0.45) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.32, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    mesh.position.copy(pos);
    mesh.position.y = Math.max(0.12, pos.y);
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);
    this.tempEffects.push({ kind: 'ring', mesh, maxScale, life, maxLife: life });
  }

  _spawnBeamLine(start, end, colorHex, width = 0.045, life = 0.22) {
    const dir = end.clone().sub(start);
    const len = dir.length();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(width, width, len, 8),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.scene.add(mesh);
    this.tempEffects.push({ kind: 'beam', mesh, life, maxLife: life });
  }

  isPointInSmoke(pos, ownerId = null) {
    for (const cloud of this.smokeClouds) {
      if (ownerId && cloud.ownerId !== ownerId) continue;
      const horiz = Math.hypot(pos.x - cloud.center.x, pos.z - cloud.center.z);
      if (horiz <= cloud.radius + 1.45 && Math.abs(pos.y - cloud.center.y) <= cloud.radius + 1.5) {
        return true;
      }
    }
    return false;
  }

  isPlayerInSmoke(ownerId = 'player-chalky') {
    for (const cloud of this.smokeClouds) {
      if (ownerId && cloud.ownerId !== ownerId) continue;
      if (cloud.center.distanceTo(this.camera.position) < cloud.radius + 2.2) {
        return true;
      }
    }
    return false;
  }

  _registerTargetHit(target, damage, worldPos, comicWord, comicColor, markDuration = 0, scoreOpts = {}, attackerPos = null) {
    // Only trigger Chalky's deny-half passive inside smoke clouds created by THAT specific Chalky
    const denyHalf = Boolean(target.isChalkyTarget && this.isPointInSmoke(worldPos, target.id));
    const res = this.targets.applyHit(target, damage, {
      markDuration,
      denyHalf,
      hitScore: scoreOpts.hitScore,
      tagOutBonus: scoreOpts.tagOutBonus,
      silenceDuration: scoreOpts.silenceDuration,
      attackerPos: attackerPos || this.camera.position,
    });
    if (!res.hit) {
      if (res.guarded) {
        const now = performance.now() / 1000;
        if (res.guardKind === 'cradle') {
          if (target.isRemotePlayer) {
            sound.playCradleReflect();
            this._spawnImpactParticles(worldPos, 0xffd166, 9, 3.0, 0.36);
            if (this.cb.onRemotePlayerHit && (!target.lastReflectAt || now - target.lastReflectAt > 0.16)) {
              target.lastReflectAt = now;
              this.cb.onRemotePlayerHit(target, {
                damage,
                guardedByCradle: true,
                shotLabel: scoreOpts.shotLabel || comicWord || '攻擊',
                attackerPos: (attackerPos || this.camera.position).toArray(),
                hitPos: worldPos.toArray(),
              });
            }
          } else if (!target.lastReflectAt || now - target.lastReflectAt > 0.45) {
            target.lastReflectAt = now;
            this._spawnEnemyReflectedShot(target, worldPos);
          }
        } else if (res.guardKind === 'shield') {
          sound.playShieldBounce();
          this._spawnImpactParticles(worldPos, 0x5cc8ff, 8, 3.0, 0.36);
        }
      }
      return;
    }

    this.cb.onHitmarker();
    if (res.isRemotePlayer && this.cb.onRemotePlayerHit) {
      this.cb.onRemotePlayerHit(target, {
        damage,
        shotLabel: scoreOpts.shotLabel || comicWord || '攻擊',
        markDuration,
        silenceDuration: scoreOpts.silenceDuration || 0,
        denyHalf: Boolean(res.deniedHalf),
        attackerPos: (attackerPos || this.camera.position).toArray(),
        hitPos: worldPos.toArray(),
      });
    }
    if (res.deniedHalf) {
      sound.playChalkDeny();
      this.cb.onScore(res.points, res.taggedOut);
      const label = res.taggedOut
        ? `霧裡不認帳！只輸一半 +${res.points}`
        : `煙霧不認帳！分數減半（輸一半）`;
      this.cb.onComicPop(label, worldPos, '#e5f6f2', res.taggedOut ? 1.22 : 1.08);
      if (res.taggedOut) {
        this._spawnImpactParticles(worldPos, 0x5de0c0, 14, 3.8, 0.7);
      }
      return;
    }

    if (res.taggedOut) {
      sound.playTargetTagOut();
      this.cb.onScore(res.points, true);
      this.cb.onComicPop(res.line, worldPos, '#ffd166', 1.25);
      this._spawnImpactParticles(worldPos, 0xffd166, 16, 4.2, 0.75);
    } else {
      sound.playTargetHit();
      this.cb.onScore(res.points, false);
      if (comicWord) {
        const displayWord = scoreOpts.showPoints ? `${comicWord} +${res.points}` : comicWord;
        this.cb.onComicPop(displayWord, worldPos, comicColor, scoreOpts.showPoints ? 1.08 : 1.0);
      }
    }
  }

  // ==================== KAI (橡皮筋神射手) ====================
  _spawnRubberBand({
    start,
    vel,
    charge = 0.08,
    team = 'player',
    ownerId = 'player-kai',
    colorHex = null,
    radius = null,
    tube = null,
    scale = null,
    gravity = null,
    damage = null,
    hitScore = null,
    tagOutBonus = null,
    showPoints = true,
    bouncesLeft = null,
    restitution = null,
    quietBounce = false,
    life = 4.2,
    comic = null,
    color = null,
    emitFx = true,
  }) {
    const c = THREE.MathUtils.clamp(charge, 0, 1);
    const bandColor = colorHex ?? (c >= 0.9 ? 0xff3b00 : (c >= 0.45 ? 0xff9f1c : 0xf48c06));
    const bandMesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius ?? (0.062 + c * 0.018), tube ?? (0.015 + c * 0.005), 8, 16),
      new THREE.MeshToonMaterial({ color: bandColor })
    );
    bandMesh.position.copy(start);
    if (scale) {
      bandMesh.scale.set(scale[0], scale[1], scale[2]);
    } else {
      bandMesh.scale.set(1.5, 0.65, 1);
    }
    this.scene.add(bandMesh);

    this.projectiles.push({
      kind: 'rubber',
      team,
      ownerId,
      mesh: bandMesh,
      pos: start.clone(),
      vel,
      gravity: gravity ?? Math.max(1.8, 7.6 - c * 5.2),
      damage: damage ?? Math.round(22 + c * 68 + (c >= 0.95 ? 10 : 0)),
      hitScore: hitScore ?? Math.round(10 + Math.pow(c, 1.35) * 65),
      tagOutBonus: tagOutBonus ?? Math.round(Math.pow(c, 1.35) * 45),
      showPoints,
      bouncesLeft: bouncesLeft ?? (c >= 0.6 ? 3 : 2),
      bounceCount: 0,
      restitution: restitution ?? (0.85 + c * 0.07),
      quietBounce,
      life,
      comic: comic ?? (c >= 0.9 ? '滿蓄啪！！' : (c >= 0.45 ? '蓄力啪！' : '啪！')),
      color: color ?? (c >= 0.9 ? '#ffca3a' : '#ff9f43'),
      colorHex: colorHex ?? (c >= 0.9 ? 0xffca3a : 0xffb703),
      shotLabel: '橡皮筋',
    });

    if (team === 'player' && emitFx && this.cb.onLocalFx) {
      this.cb.onLocalFx({
        kind: 'rubber',
        start: start.toArray(),
        vel: vel.toArray(),
        charge: c,
        colorHex: bandColor,
        radius: radius ?? (0.062 + c * 0.018),
        tube: tube ?? (0.015 + c * 0.005),
        scale: scale || [1.5, 0.65, 1],
        gravity: gravity ?? Math.max(1.8, 7.6 - c * 5.2),
        bouncesLeft: bouncesLeft ?? (c >= 0.6 ? 3 : 2),
        restitution: restitution ?? (0.85 + c * 0.07),
        life,
      });
    }
  }

  fireKaiPrimary(charge = 0.08) {
    const c = THREE.MathUtils.clamp(charge, 0, 1);
    sound.playRubberSnap(c);
    this.viewmodels.triggerFireRecoil(0.11 + c * 0.15);
    this.aim.addRecoil(0.016 + c * 0.032, (Math.random() - 0.5) * 0.01);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();
    const speed = 17 + c * 27;

    this._spawnRubberBand({
      start,
      vel: dir.multiplyScalar(speed),
      charge: c,
      team: 'player',
      ownerId: 'player-kai',
    });
  }

  castKaiSkill1(chargeRatio = 0) {
    // Open-palm 5-finger simultaneous burst with hold-to-charge:
    // Charging tightens spread, boosts speed, and increases damage & score!
    const c = THREE.MathUtils.clamp(chargeRatio, 0, 1);
    this.kaiRulerBurstTimer = 0.35;
    this.viewmodels.setKaiFanCharge(0);
    this.viewmodels.triggerFiveFingerBurst();
    sound.playRubberSnap(0.55 + c * 0.45);
    this.viewmodels.triggerFireRecoil(0.13 + c * 0.1);
    this.aim.addRecoil(0.022 + c * 0.02, 0);

    const baseDir = this._getAimDir();
    const rightAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const upAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const start = this.viewmodels.getMuzzleWorldPos(this.camera);

    const spreadScale = THREE.MathUtils.lerp(1.05, 0.45, c);
    const speed = 22 + c * 15;
    const damage = Math.round(18 + c * 14);
    const hitScore = Math.round(12 + c * 12);

    const spreads = [
      [-0.075, 0.018],
      [-0.038, -0.018],
      [0, 0.022],
      [0.038, -0.018],
      [0.075, 0.018],
    ];
    const burstBands = [];
    spreads.forEach(([sx, sy], idx) => {
      const dir = baseDir
        .clone()
        .addScaledVector(rightAxis, sx * spreadScale + (Math.random() - 0.5) * 0.01 * spreadScale)
        .addScaledVector(upAxis, sy * spreadScale + (Math.random() - 0.5) * 0.01 * spreadScale)
        .normalize();
      const bandStart = start.clone().addScaledVector(rightAxis, sx * 0.9);
      const bandVel = dir.multiplyScalar(speed);
      const colorHex = RAINBOW_COLORS[idx % RAINBOW_COLORS.length];

      this._spawnRubberBand({
        start: bandStart,
        vel: bandVel,
        charge: 0.35 + c * 0.65,
        team: 'player',
        ownerId: 'player-kai',
        colorHex,
        radius: 0.058,
        tube: 0.015,
        scale: [1, 1, 1],
        gravity: 4.5 - c * 1.4,
        damage,
        hitScore,
        tagOutBonus: 0,
        showPoints: false,
        bouncesLeft: 1,
        restitution: 0.82,
        quietBounce: true,
        life: 2.6,
        comic: c >= 0.75 ? '滿力五連啪！' : '啪！',
        color: '#ffb703',
        emitFx: false,
      });

      burstBands.push({
        start: bandStart.toArray(),
        vel: bandVel.toArray(),
        colorHex,
      });
    });

    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'rubber_burst', bands: burstBands });
    }

    const popPos = this.camera.position.clone().addScaledVector(baseDir, 2.8);
    this.cb.onComicPop('五指齊射！啪啪啪啪啪！', popPos, '#ff924c', 1.15);
  }

  castKaiSkill2() {
    // Sustained directional Cat's Cradle Reflect: stays active until manually toggled off or another action fires
    sound.playCradleOpen();
    this.kaiCradleActive = true;
    this.viewmodels.setKaiCradleVisual(true);
    if (this.cb.onCradleChange) this.cb.onCradleChange(true);

    // Prompt a nearby classmate target to toss a shot so solo players can reflect right away!
    this.targets.triggerPromptShot(this.camera.position);

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.3);
    this.cb.onComicPop('翻花繩展開！正面反彈！', popPos, '#ffd166', 1.2);
  }

  cancelKaiCradle() {
    if (this.kaiCradleActive) {
      this.kaiCradleActive = false;
      this.viewmodels.setKaiCradleVisual(false);
      if (this.cb.onCradleChange) this.cb.onCradleChange(false);
      return true;
    }
    return false;
  }

  cancelKaiSkills() {
    this.cancelKaiCradle();
    this.kaiRulerBurstTimer = 0;
    this.kaiUltLockTimer = 0;
  }

  isKaiCradleActive() {
    return Boolean(this.kaiCradleActive);
  }

  isPointInKaiCradleFront(worldPos) {
    if (!this.kaiCradleActive || !worldPos) return false;
    const toAttacker = worldPos.clone().sub(this.camera.position);
    if (toAttacker.lengthSq() < 1e-6) return true;
    return toAttacker.normalize().dot(this._getAimDir()) > 0.25;
  }

  isKaiSkillBusy() {
    return (this.kaiRulerBurstTimer || 0) > 0 || (this.kaiUltLockTimer || 0) > 0;
  }

  spawnReflectedShot(startPos, shotLabel = '紙團', team = 'player', ownerId = 'player-kai', customVel = null) {
    const dir = this._getAimDir();
    const spawnPos = startPos ? startPos.clone() : this.viewmodels.getMuzzleWorldPos(this.camera);
    const vel = customVel ? customVel.clone() : dir.multiplyScalar(25);

    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.025, 10, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    this._spawnRingWave(spawnPos, 0xff924c, 1.9, 0.34);
    this._spawnImpactParticles(spawnPos, 0xffd166, 12, 3.6, 0.45);

    this.projectiles.push({
      kind: 'reflected',
      team,
      ownerId,
      mesh,
      pos: spawnPos.clone(),
      vel,
      gravity: 3.2,
      damage: 65,
      hitScore: 48,
      tagOutBonus: 25,
      showPoints: true,
      bouncesLeft: 1,
      bounceCount: 0,
      restitution: 0.88,
      life: 3.2,
      comic: `反彈${shotLabel}！`,
      color: '#ffd166',
      colorHex: 0xffd166,
      shotLabel: `反彈${shotLabel}`,
    });

    if (team === 'player' && this.cb.onLocalFx) {
      this.cb.onLocalFx({
        kind: 'reflected',
        start: spawnPos.toArray(),
        vel: vel.toArray(),
        shotLabel,
      });
    }
  }

  castKaiUlt() {
    // Giant Rainbow Rubber Band Ball!
    this.kaiUltLockTimer = 0.42;
    sound.playRubberSnap(1.0);
    sound.playRubberBounce();
    this.viewmodels.triggerFireRecoil(0.32);
    this.aim.addRecoil(0.06, 0);
    this.aim.addShake(0.035);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();

    const ballGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 1),
      new THREE.MeshToonMaterial({ color: 0xf48c06 })
    );
    ballGroup.add(core);
    // Criss-crossing colorful rubber bands wrapped around the ball
    RAINBOW_COLORS.forEach((col, i) => {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.025, 6, 18),
        new THREE.MeshToonMaterial({ color: col })
      );
      torus.rotation.set(i * 0.65, i * 1.1, i * 0.4);
      ballGroup.add(torus);
    });
    ballGroup.position.copy(start);
    this.scene.add(ballGroup);

    const vel = dir.multiplyScalar(14.5);
    vel.y += 3.2;

    const fxId = this._nextObjId++;
    this.projectiles.push({
      kind: 'megaball',
      fxId,
      team: 'player',
      ownerId: 'player-kai',
      mesh: ballGroup,
      pos: start.clone(),
      vel,
      gravity: 13.5,
      damage: 0,
      bouncesLeft: 99,
      bounceCount: 0,
      fuseTimer: -1,
      restitution: 0.84,
      life: 7.0,
      comic: '咚！橡皮筋大球！',
      color: '#ffca3a',
    });

    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'megaball', id: fxId, start: start.toArray(), vel: vel.toArray() });
    }
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 3.2);
    this.cb.onComicPop('橡皮筋大球！', popPos, '#ffca3a', 1.3);
  }

  // ==================== CHALKY (值日生小粉) ====================
  _spawnChalkProjectile(start, vel, colorHex, team = 'player', ownerId = 'player-chalky') {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.2, 10),
      new THREE.MeshToonMaterial({ color: colorHex })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'chalk',
      team,
      ownerId,
      mesh,
      pos: start.clone(),
      vel,
      gravity: 7.5,
      damage: 34,
      colorHex,
      bouncesLeft: 0,
      life: 2.6,
      comic: '叩！',
      color: '#ffffff',
      shotLabel: '粉筆',
    });

    if (team === 'player' && this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'chalk', start: start.toArray(), vel: vel.toArray(), colorHex });
    }
  }

  fireChalkyPrimary() {
    sound.playChalkThrow();
    this.viewmodels.triggerFireRecoil(0.14);
    this.aim.addRecoil(0.018, 0);

    const colorHex = CHALK_COLORS[this.chalkIndex % CHALK_COLORS.length];
    this.chalkIndex++;
    this.viewmodels.setChalkColor(CHALK_COLORS[this.chalkIndex % CHALK_COLORS.length]);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();
    const vel = dir.multiplyScalar(21);
    vel.y += 1.2;

    this._spawnChalkProjectile(start, vel, colorHex, 'player', 'player-chalky');
  }

  _markTargetsInSmoke(center, radius, markDuration = 7.5, damage = 0, comicWord = '板擦標記！') {
    let markedCount = 0;
    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const horizDist = Math.hypot(tPos.x - center.x, tPos.z - center.z);
      if (horizDist <= radius + 0.95 && Math.abs(tPos.y - center.y) <= radius + 1.5) {
        markedCount++;
        if (damage > 0) {
          this._registerTargetHit(t, damage, tPos, comicWord, '#5de0c0', markDuration);
        } else {
          const wasMarked = t.markTimer > 0.2;
          this.targets.markTarget(t, markDuration);
          if (!wasMarked && comicWord) {
            this.cb.onComicPop(comicWord, tPos.clone().add(new THREE.Vector3(0, 0.55, 0)), '#ffe66d', 0.95);
          }
        }
      }
    }
    return markedCount;
  }

  _spawnChalkSmokeCloud(
    center,
    radius = 2.45,
    duration = 7.0,
    colorful = false,
    marksTargets = false,
    ownerId = 'player-chalky',
    syncId = null
  ) {
    const resolvedId = syncId != null ? syncId : (ownerId === 'player-chalky' ? this._nextObjId++ : null);
    if (resolvedId != null) {
      const existing = this.smokeClouds.find((c) => c.ownerId === ownerId && c.syncId === resolvedId);
      if (existing) {
        existing.life = Math.max(existing.life, duration);
        return existing;
      }
    }

    const group = new THREE.Group();
    group.position.copy(center);
    group.position.y = Math.max(0.85, Math.min(2.4, center.y));

    const puffs = [];
    const puffCount = colorful ? 28 : 14;
    for (let i = 0; i < puffCount; i++) {
      const col = colorful
        ? CHALK_COLORS[i % CHALK_COLORS.length]
        : (i % 3 === 0 ? 0xf2f7f6 : 0xffffff);
      const puffMat = new THREE.MeshLambertMaterial({
        color: col,
        transparent: true,
        opacity: colorful ? 0.66 : 0.72,
        depthWrite: false,
      });
      const r = radius * (colorful ? (0.24 + Math.random() * 0.18) : (0.34 + Math.random() * 0.28));
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), puffMat);
      const angle = (i / puffCount) * Math.PI * 2 + Math.random() * 0.5;
      const radial = colorful ? (0.22 + Math.random() * 0.72) * radius : Math.random() * radius * 0.65;
      const offset = new THREE.Vector3(
        Math.cos(angle) * radial,
        (Math.random() - 0.45) * Math.min(2.4, radius * 0.65),
        Math.sin(angle) * radial
      );
      puff.position.copy(offset);
      group.add(puff);
      puffs.push({ mesh: puff, basePos: offset, phase: Math.random() * Math.PI * 2 });
    }

    this.scene.add(group);
    const cloudObj = {
      syncId: resolvedId,
      group,
      puffs,
      center: group.position.clone(),
      radius,
      life: duration,
      maxLife: duration,
      colorful,
      marksTargets,
      ownerId,
    };
    this.smokeClouds.push(cloudObj);

    this.cb.onComicPop(
      colorful ? '大掃除濃霧！沙沙沙—！' : '咳咳！板擦濃霧！',
      group.position.clone().add(new THREE.Vector3(0, 0.9, 0)),
      '#e5f6f2',
      colorful ? 1.24 : 1.12
    );
    return cloudObj;
  }

  _detonateEraser(pos, directTarget = null, ownerId = 'player-chalky') {
    const radius = 2.45;
    const isPlayer = ownerId === 'player-chalky';
    const cloud = this._spawnChalkSmokeCloud(pos, radius, 7.0, false, isPlayer, ownerId);
    if (isPlayer) {
      if (this.cb.onLocalFx && cloud) {
        this.cb.onLocalFx({
          kind: 'smoke',
          id: cloud.syncId,
          pos: cloud.center.toArray(),
          radius,
          life: 7.0,
          colorful: false,
        });
      }
      if (directTarget) {
        const tPos = this.targets.getWorldCenter(directTarget);
        this._registerTargetHit(directTarget, 25, tPos, '拍拍！標記！', '#ffffff', 7.5);
      }
      this._markTargetsInSmoke(pos, radius, 7.5, 0, '板擦標記！');
    }
  }

  _spawnEraserProjectile(start, vel, team = 'player', ownerId = 'player-chalky') {
    const eraserGroup = new THREE.Group();
    const wood = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.07, 0.28),
      new THREE.MeshToonMaterial({ color: 0xc68b59 })
    );
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(0.144, 0.04, 0.284),
      new THREE.MeshToonMaterial({ color: 0x3b4248 })
    );
    felt.position.y = -0.05;
    eraserGroup.add(wood, felt);
    eraserGroup.position.copy(start);
    this.scene.add(eraserGroup);

    this.projectiles.push({
      kind: 'eraser',
      team,
      ownerId,
      mesh: eraserGroup,
      pos: start.clone(),
      vel,
      gravity: 11.5,
      damage: 25,
      bouncesLeft: 0,
      life: 2.4,
      comic: '拍拍！標記！',
      color: '#ffffff',
      shotLabel: '板擦',
    });

    if (team === 'player' && this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'eraser', start: start.toArray(), vel: vel.toArray() });
    }
  }

  castChalkySkill1() {
    // Throw spinning chalkboard eraser -> explodes into 3D chalk dust smoke & marks targets!
    sound.playEraserClap();
    this.viewmodels.triggerEraserClap();
    this.aim.addRecoil(0.025, 0);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera, 'left');
    const dir = this._getAimDir();
    const vel = dir.multiplyScalar(17.5);
    vel.y += 3.0;

    this._spawnEraserProjectile(start, vel, 'player', 'player-chalky');

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.2);
    this.cb.onComicPop('拍拍！吃我板擦！', popPos, '#ffffff', 1.1);
  }

  _createChalkBarrier(originPos, yaw, ownerId = 'player-chalky', distAhead = 2.4, syncId = null, duration = 5.0, exactCenter = null) {
    // Fixed Chalk Barrier right in front of caster (~3 people wide: 3.0m x 2.2m)
    // Nullifies opponent projectiles & blocks opponent passage; caster body & projectiles pass through!
    const resolvedId = syncId != null ? syncId : (ownerId === 'player-chalky' ? this._nextObjId++ : null);
    if (resolvedId != null) {
      const existing = this.chalkBarriers.find((b) => b.owner === ownerId && b.syncId === resolvedId);
      if (existing) {
        existing.life = Math.max(existing.life, duration);
        return existing.center.clone().setY(1.5);
      }
    }

    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

    const { bounds } = this.classroom;
    const bx = exactCenter
      ? THREE.MathUtils.clamp(exactCenter.x, bounds.minX + 1.1, bounds.maxX - 1.1)
      : THREE.MathUtils.clamp(originPos.x + forward.x * distAhead, bounds.minX + 1.1, bounds.maxX - 1.1);
    const bz = exactCenter
      ? THREE.MathUtils.clamp(exactCenter.z, bounds.minZ + 1.1, bounds.maxZ - 1.1)
      : THREE.MathUtils.clamp(originPos.z + forward.z * distAhead, bounds.minZ + 1.1, bounds.maxZ - 1.1);

    const width = 3.0; // ~3 people wide
    const height = 2.2;
    const halfWidth = width * 0.5;
    const halfThick = 0.14;

    const barrierGroup = new THREE.Group();
    barrierGroup.position.set(bx, 0, bz);
    barrierGroup.rotation.y = yaw;

    // Glowing floor chalk line
    const floorBar = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.06, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95 })
    );
    floorBar.position.y = 0.03;
    barrierGroup.add(floorBar);

    // Top glowing chalk rail
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.05, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x8ce0ff, transparent: true, opacity: 0.85 })
    );
    topBar.position.y = height;
    barrierGroup.add(topBar);

    // Left & right chalk pillars framing the 3-person-wide barrier
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0.92 });
    [-halfWidth, halfWidth].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, height, 10), pillarMat);
      pillar.position.set(px, height * 0.5, 0);
      barrierGroup.add(pillar);
    });

    // Main translucent chalk energy wall (also raycastable for hitscan blocking!)
    const wallMat = new THREE.MeshBasicMaterial({
      map: getChalkBarrierTexture(),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
    wallMesh.position.y = height * 0.5;
    barrierGroup.add(wallMesh);

    this.scene.add(barrierGroup);

    const barObj = {
      syncId: resolvedId,
      owner: ownerId,
      group: barrierGroup,
      wallMesh,
      center: new THREE.Vector3(bx, 0, bz),
      yaw,
      forward,
      right,
      halfWidth,
      height,
      halfThick,
      localBox: new THREE.Box3(
        new THREE.Vector3(-halfWidth, 0, -halfThick),
        new THREE.Vector3(halfWidth, height, halfThick)
      ),
      life: duration,
      maxLife: duration,
    };
    this.chalkBarriers.push(barObj);

    return new THREE.Vector3(bx, 1.5, bz);
  }

  castChalkySkill2() {
    sound.playChalkLine();
    this.viewmodels.triggerFireRecoil(0.16);
    const labelPos = this._createChalkBarrier(this.camera.position, this.aim.yaw, 'player-chalky', 2.4);
    const created = this.chalkBarriers[this.chalkBarriers.length - 1];
    if (this.cb.onLocalFx && created) {
      this.cb.onLocalFx({
        kind: 'barrier',
        id: created.syncId,
        bx: created.center.x,
        bz: created.center.z,
        yaw: created.yaw,
        life: created.life,
      });
    }

    // Prompt a nearby classmate target to shoot so solo players immediately see the barrier nullify it!
    this.targets.triggerPromptShot(this.camera.position);

    this.cb.onComicPop('粉筆結界！不准過線！', labelPos, '#ffe066', 1.2);
  }

  checkBarrierHitSegment(p0, p1, shotLabel = '投射物', shooterOwner = 'enemy') {
    for (const b of this.chalkBarriers) {
      if (b.owner && b.owner === shooterOwner) continue;
      const hit = intersectSegmentOBB(p0, p1, b, 0.08);
      if (hit) {
        sound.playChalkHit();
        this._spawnImpactParticles(hit.point, 0xffe066, 9, 2.8, 0.36);
        this._spawnImpactParticles(hit.point, 0x8ce0ff, 5, 2.2, 0.32);
        this.cb.onComicPop(`結界無效！擋下${shotLabel}`, hit.point, '#e5f6f2', 1.0);
        return hit.point;
      }
    }
    return null;
  }

  castChalkyUlt() {
    // Self-centered large chalk smoke dome (much larger than eraser smoke) that marks opponents inside it!
    sound.playBlizzard();
    this.viewmodels.triggerEraserClap();
    this.aim.addShake(0.045);

    const origin = this.camera.position.clone();
    origin.y = Math.max(1.2, origin.y);
    const ultRadius = 5.4; // >2.2x radius (~4.8x area) vs 2.45m eraser smoke

    const cloud = this._spawnChalkSmokeCloud(origin, ultRadius, 8.5, true, true);
    this._spawnRingWave(new THREE.Vector3(origin.x, 0.14, origin.z), 0x5de0c0, 5.2, 0.55);
    if (this.cb.onLocalFx && cloud) {
      this.cb.onLocalFx({
        kind: 'chalky_ult',
        id: cloud.syncId,
        pos: cloud.center.toArray(),
        life: 8.5,
      });
    }

    const markedCount = this._markTargetsInSmoke(origin, ultRadius, 8.5, 25, '大霧標記！');
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.8);
    const label = markedCount > 0
      ? `板擦大霧陣！標記 ${markedCount} 位對手！`
      : '板擦大霧陣！展開大範圍濃霧！';
    this.cb.onComicPop(label, popPos, '#5de0c0', 1.28);
  }

  // ==================== BANG (中二指槍小翔 — Nerfed: 5 hits to knock down) ====================
  fireBangPrimary(side = 'right', combo = 0, isRapid = false) {
    sound.playFingerBang(Math.min(combo, 10));
    this.viewmodels.triggerFireRecoil(isRapid ? 0.08 : 0.16);
    this.aim.addRecoil(isRapid ? 0.012 : 0.022, (Math.random() - 0.5) * 0.012);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera, side);
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    const hitMeshes = this.targets.getRaycastMeshes();
    const hits = this.raycaster.intersectObjects(hitMeshes, false);
    const coverMeshes = this.classroom.coverMeshes || [];
    const coverHits = coverMeshes.length > 0 ? this.raycaster.intersectObjects(coverMeshes, false) : [];
    const barrierMeshes = this.chalkBarriers.map((b) => b.wallMesh);
    const barrierHits = barrierMeshes.length > 0 ? this.raycaster.intersectObjects(barrierMeshes, false) : [];

    const firstTarget = hits[0] || null;
    const firstCover = coverHits[0] || null;
    const firstBarrier = barrierHits[0] || null;

    const blockedByBarrier = Boolean(
      firstBarrier &&
      (!firstTarget || firstBarrier.distance < firstTarget.distance) &&
      (!firstCover || firstBarrier.distance < firstCover.distance)
    );
    const blockedByCover = Boolean(
      !blockedByBarrier &&
      firstCover &&
      (!firstTarget || firstCover.distance < firstTarget.distance)
    );

    let endPoint;
    if (blockedByBarrier) {
      endPoint = firstBarrier.point.clone();
      this._spawnImpactParticles(endPoint, 0xffe066, 8, 2.6, 0.35);
      if (!isRapid) {
        this.cb.onComicPop('結界無效！', endPoint, '#e5f6f2', 0.92);
      }
    } else if (blockedByCover) {
      endPoint = firstCover.point.clone();
      if (!isRapid) {
        this.cb.onComicPop('噹！掩體！', endPoint, '#d8e2dc', 0.85);
      }
    } else if (firstTarget) {
      endPoint = firstTarget.point.clone();
      const target = firstTarget.object.userData.target;
      if (target) {
        // Primary and Rapid both deal 15 dmg/shot (7 hits per 100-vibe target)
        const dmg = 15;
        const scoreOpts = { hitScore: 4, tagOutBonus: -40 };
        const word = isRapid ? '噠！' : (combo >= 4 ? '連發砰！' : '砰！');
        this._registerTargetHit(target, dmg, endPoint, word, '#7cd4ff', 0, scoreOpts);
      }
    } else {
      endPoint = this.camera.position.clone().addScaledVector(this._getAimDir(), 28);
      this.cb.onComicPop(isRapid ? '咻！' : '砰！', endPoint.clone().lerp(start, 0.78), '#7cd4ff', 0.85);
    }

    const beamCol = combo >= 4 ? RAINBOW_COLORS[combo % RAINBOW_COLORS.length] : 0x5cc8ff;
    this._spawnBeamLine(start, endPoint, beamCol, isRapid ? 0.025 : 0.036, 0.18);
    this._spawnImpactParticles(endPoint, beamCol, isRapid ? 5 : 9, 2.8, 0.4);
    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({
        kind: 'beam',
        start: start.toArray(),
        end: endPoint.toArray(),
        colorHex: beamCol,
        width: isRapid ? 0.025 : 0.036,
        life: 0.18,
      });
    }
  }

  castBangSkill1() {
    // Dual Finger-Gun Rapid Pew-Pew for 3.2s!
    this.rapidFireTimer = 3.2;
    this.rapidTickTimer = 0;
    this.viewmodels.triggerRapidMode(3.2);
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.5);
    this.cb.onComicPop('噠噠噠！雙指連發！', popPos, '#7cd4ff', 1.2);
  }

  isBangRapidActive() {
    return (this.rapidFireTimer || 0) > 0;
  }

  cancelBangRapid() {
    if (this.rapidFireTimer > 0) {
      this.rapidFireTimer = 0;
      this.rapidTickTimer = 0;
      this.viewmodels.triggerRapidMode(0);
    }
  }

  castBangSkill2() {
    // "我有防護罩!" Imaginary Forcefield (4.5s)
    sound.playShieldUp();
    this.shieldTimer = 4.5;
    this.viewmodels.setShieldVisual(true);
    this.cb.onShieldChange(true);
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.4);
    this.cb.onComicPop('我有防護罩！', popPos, '#5cc8ff', 1.25);
  }

  castBangUlt() {
    // Imagination Mega Finger Beam (nerfed dmg/score & blocked by Chalk Barrier)
    sound.playMegaBeam();
    this.viewmodels.triggerBeamPose(0.95);
    this.aim.addRecoil(0.055, 0);
    this.aim.addShake(0.065);

    const dir = this._getAimDir();
    const start = this.camera.position.clone().add(new THREE.Vector3(0, -0.14, 0)).addScaledVector(dir, 0.7);
    let beamLength = 29;

    this.raycaster.set(this.camera.position.clone(), dir);
    const barrierMeshes = this.chalkBarriers.map((b) => b.wallMesh);
    const barrierHits = barrierMeshes.length > 0 ? this.raycaster.intersectObjects(barrierMeshes, false) : [];
    if (barrierHits.length > 0) {
      beamLength = Math.max(0.8, barrierHits[0].distance - 0.7);
      this._spawnImpactParticles(barrierHits[0].point, 0xffe066, 14, 3.6, 0.45);
      this.cb.onComicPop('結界無效！擋下手指砲！', barrierHits[0].point, '#e5f6f2', 1.15);
    }

    const end = start.clone().addScaledVector(dir, beamLength);

    // Multi-layered rainbow comic laser!
    this._spawnBeamLine(start, end, 0xffffff, 0.14, 0.78);
    this._spawnBeamLine(start, end, 0x5cc8ff, 0.28, 0.72);
    this._spawnBeamLine(start, end, 0xffca3a, 0.38, 0.55);
    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'ult_beam', start: start.toArray(), end: end.toArray() });
    }

    // Hit targets along the beam up to barrier clip distance
    const maxHitDist = barrierHits.length > 0 ? barrierHits[0].distance : 30;
    const beamRay = new THREE.Ray(this.camera.position.clone(), dir);
    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const along = tPos.clone().sub(this.camera.position).dot(dir);
      if (along < 0 || along > maxHitDist) continue;
      const closest = new THREE.Vector3();
      beamRay.closestPointToPoint(tPos, closest);
      if (closest.distanceTo(tPos) < 1.85) {
        this._registerTargetHit(t, 80, tPos, '手指砲命中！', '#ffca3a', 0, { hitScore: 24, tagOutBonus: -25 });
      }
    }

    this.cb.onComicPop('轟——！！想像力手指砲！', start.clone().addScaledVector(dir, Math.min(3.6, beamLength * 0.6)), '#ffca3a', 1.32);
  }

  // ==================== DOG (校狗小黃) ====================
  fireDogPrimary(dashEmpowered = false) {
    sound.playDogLick();
    this.viewmodels.triggerDogLick();
    this.aim.addRecoil(-0.015, (Math.random() - 0.5) * 0.014);

    const dir = this._getAimDir();
    const origin = this.camera.position.clone();
    const lickCenter = origin.clone().addScaledVector(dir, 0.95);
    lickCenter.y -= 0.08;

    // Pink heart/bubble splash particles right in front of muzzle!
    this._spawnImpactParticles(lickCenter, 0xf28496, 8, 2.0, 0.34);
    this._spawnImpactParticles(lickCenter, 0xffe066, 5, 1.8, 0.32);
    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'dog_lick', pos: lickCenter.toArray() });
    }

    // Tight, true close-up melee lick range (blocked by Chalky's Chalk Barrier!)
    let hitAny = false;
    let blockedByBarrier = false;
    const damage = dashEmpowered ? 54 : 36;
    const lickLines = ['舔！好癢啦！', '不要舔臉！', '口水攻擊！', '哈哈好癢！'];

    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const toTarget = tPos.clone().sub(origin);
      const dist = toTarget.length();
      const dot = toTarget.normalize().dot(dir);

      if ((dist < 2.15 && dot > 0.56) || dist < 1.25) {
        if (this.chalkBarriers.length > 0 && this.checkBarrierHitSegment(origin, tPos, '口水舔', 'player-dog')) {
          blockedByBarrier = true;
          continue;
        }
        const line = lickLines[Math.floor(Math.random() * lickLines.length)];
        this._registerTargetHit(t, damage, tPos, dashEmpowered ? '衝刺狂舔！！' : line, '#ff9aa2');
        this._spawnImpactParticles(tPos, 0xf28496, 10, 3.0, 0.45);
        hitAny = true;
      }
    }

    if (!hitAny && !blockedByBarrier) {
      this.cb.onComicPop('舔！', lickCenter.clone().addScaledVector(dir, 0.45), '#ff9aa2', 0.85);
    }

    return { hitAny };
  }

  castDogTailWhip() {
    // Swing U-shaped hindquarters & bushy tail at bottom-right; silences targets hit for 3.0s
    sound.playDogPounceLaunch();
    this.viewmodels.triggerDogTailWhip(0.52);
    this.aim.addRecoil(0.015, 0.025);

    const origin = this.camera.position.clone();
    const dir = this._getAimDir();
    const arcCenter = origin.clone().addScaledVector(dir, 1.35);
    arcCenter.y -= 0.16;

    this._spawnRingWave(arcCenter, 0xffd166, 2.2, 0.36);
    this._spawnImpactParticles(arcCenter, 0xf2b450, 9, 2.8, 0.38);
    this._spawnImpactParticles(arcCenter, 0xf28496, 6, 2.2, 0.34);
    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'dog_tail', pos: arcCenter.toArray() });
    }

    let hitAny = false;
    let blockedByBarrier = false;
    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const toTarget = tPos.clone().sub(origin);
      const dist = toTarget.length();
      const dot = toTarget.normalize().dot(dir);

      if ((dist < 3.1 && dot > 0.2) || dist < 1.7) {
        if (this.chalkBarriers.length > 0 && this.checkBarrierHitSegment(origin, tPos, '搖尾巴', 'player-dog')) {
          blockedByBarrier = true;
          continue;
        }
        this._registerTargetHit(
          t,
          28,
          tPos,
          '啪噠！封技 3 秒！',
          '#ff9aa2',
          0,
          { silenceDuration: 3.0 }
        );
        this._spawnImpactParticles(tPos, 0xff9ec4, 10, 3.0, 0.48);
        hitAny = true;
      }
    }

    if (!hitAny && !blockedByBarrier) {
      this.cb.onComicPop('甩尾！啪噠！', arcCenter.clone().addScaledVector(dir, 0.5), '#ffd166', 1.0);
    }
    return { hitAny };
  }

  triggerDogPounceLand(landPos) {
    sound.playDogPounceLand();
    this.aim.addShake(0.036);
    this._spawnRingWave(landPos, 0xea9a2b, 2.4, 0.44);
    this._spawnRingWave(landPos, 0xf28496, 1.75, 0.35);
    this._spawnImpactParticles(landPos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xffd166, 12, 3.6, 0.5);
    if (this.cb.onLocalFx) {
      this.cb.onLocalFx({ kind: 'dog_pounce', pos: landPos.toArray() });
    }

    let hitCount = 0;
    const damage = 24;
    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const horizDist = Math.hypot(tPos.x - landPos.x, tPos.z - landPos.z);
      if (horizDist < 2.15 && Math.abs(tPos.y - landPos.y) < 2.4) {
        this._registerTargetHit(t, damage, tPos, '撲倒！好重喔！', '#f2b450');
        hitCount++;
      }
    }

    if (hitCount === 0) {
      this.cb.onComicPop('撲！汪汪！', landPos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffd166', 1.05);
    }
    return hitCount;
  }

  _pickDogStormTarget(storm) {
    const candidates = this.targets.targets.filter((t) => {
      if (!this.targets.isTargetActive(t) || t.kind !== 'character') return false;
      const p = this.targets.getWorldCenter(t);
      return Math.hypot(p.x - storm.center.x, p.z - storm.center.z) <= storm.radius - 0.35;
    });
    if (candidates.length > 0 && Math.random() < 0.7) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const p = this.targets.getWorldCenter(pick);
      storm.targetPt.set(p.x, 0, p.z);
      return;
    }
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * (storm.radius - 0.6);
    storm.targetPt.set(storm.center.x + Math.cos(ang) * rad, 0, storm.center.z + Math.sin(ang) * rad);
  }

  castDogUlt() {
    sound.playDogZoomies();
    const s = this.dogStorm;
    if (s.active) this.cancelDogStorm(false);

    const { bounds } = this.classroom;
    const cx = THREE.MathUtils.clamp(this.camera.position.x, bounds.minX + 1.2, bounds.maxX - 1.2);
    const cz = THREE.MathUtils.clamp(this.camera.position.z, bounds.minZ + 1.5, bounds.maxZ - 1.2);

    s.center.set(cx, 0, cz);
    s.pos.set(cx, 0, cz);
    s.radius = 4.5;
    s.timer = 5.5;
    s.steerTimer = 0;
    s.hitCooldowns.clear();

    const dir = this._getAimDir();
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    s.vel.copy(dir).multiplyScalar(DOG_STORM_SPEED);
    s.yaw = Math.atan2(s.vel.x, s.vel.z);

    if (!s.model) {
      s.model = buildCharacterModel('dog', 0);
      this.scene.add(s.model.root);
    }
    s.model.root.visible = true;
    s.model.root.position.set(cx, 0, cz);
    s.model.root.rotation.y = s.yaw;

    if (!s.ringMesh) {
      s.ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(s.radius - 0.16, s.radius + 0.08, 48),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      s.ringMesh.rotation.x = -Math.PI / 2;
      this.scene.add(s.ringMesh);
    }
    s.ringMesh.visible = true;
    s.ringMesh.position.set(cx, 0.06, cz);

    if (!s.swirlMesh) {
      const swirlGroup = new THREE.Group();
      const t1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.78 })
      );
      t1.rotation.x = Math.PI / 2;
      t1.position.y = 0.45;
      const t2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.045, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xf28496, transparent: true, opacity: 0.65 })
      );
      t2.rotation.x = Math.PI / 2;
      t2.rotation.y = 0.4;
      t2.position.y = 0.72;
      swirlGroup.add(t1, t2);
      s.swirlMesh = swirlGroup;
      this.scene.add(swirlGroup);
    }
    s.swirlMesh.visible = true;
    s.swirlMesh.position.set(cx, 0, cz);

    s.active = true;
    this._pickDogStormTarget(s);
    this.cb.onComicPop('汪汪汪！暴風撒嬌亂竄！', new THREE.Vector3(cx, 1.4, cz), '#ffd166', 1.32);
  }

  cancelDogStorm(invokeEnd = true) {
    const s = this.dogStorm;
    if (!s.active) return;
    s.active = false;
    s.timer = 0;
    if (s.model) s.model.root.visible = false;
    if (s.ringMesh) s.ringMesh.visible = false;
    if (s.swirlMesh) s.swirlMesh.visible = false;
    if (invokeEnd && this.cb.onDogStormEnd) {
      this.cb.onDogStormEnd(s.pos.clone());
    }
  }

  isDogStormActive() {
    return Boolean(this.dogStorm.active);
  }

  getDogStormState() {
    return this.dogStorm;
  }

  nudgeDogStormCenter(moveRight, moveForward, dt) {
    const s = this.dogStorm;
    if (!s.active) return;
    const { bounds } = this.classroom;
    const nudgeSpeed = 2.6;
    const oldX = s.center.x;
    const oldZ = s.center.z;
    const newX = THREE.MathUtils.clamp(oldX + moveRight * nudgeSpeed * dt, bounds.minX + 1.2, bounds.maxX - 1.2);
    const newZ = THREE.MathUtils.clamp(oldZ - moveForward * nudgeSpeed * dt, bounds.minZ + 1.5, bounds.maxZ - 1.2);
    const dx = newX - oldX;
    const dz = newZ - oldZ;
    s.center.x = newX;
    s.center.z = newZ;
    s.targetPt.x += dx;
    s.targetPt.z += dz;
    if (s.ringMesh) {
      s.ringMesh.position.set(newX, 0.06, newZ);
    }
  }

  getPlayerHitPosition() {
    if (this.dogStorm.active) {
      return new THREE.Vector3(this.dogStorm.pos.x, 0.52, this.dogStorm.pos.z);
    }
    return new THREE.Vector3(
      this.camera.position.x,
      Math.max(0.42, this.camera.position.y - 0.3),
      this.camera.position.z
    );
  }

  // ==================== CLASSMATE ENEMY SKILLS (EXACT PLAYER PIPELINE) ====================
  _computeLobVelocity(origin, targetPos, speed, gravity, spread = 0.28, yawOffset = 0) {
    const aim = targetPos.clone();
    if (spread > 0) {
      aim.x += (Math.random() - 0.5) * spread * 2;
      aim.y += (Math.random() - 0.5) * spread;
      aim.z += (Math.random() - 0.5) * spread * 2;
    }
    const dir = aim.sub(origin);
    const dist = Math.max(0.5, dir.length());
    dir.normalize();
    if (yawOffset) {
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOffset);
    }
    const travelTime = Math.min(1.4, dist / speed);
    const vel = dir.multiplyScalar(speed);
    vel.y += 0.5 * gravity * travelTime;
    return vel;
  }

  _notifyEnemyHitPlayer(result, worldPos, label) {
    if (this.cb.onEnemyHitPlayer) {
      this.cb.onEnemyHitPlayer(result, worldPos, label);
    }
  }

  _spawnEnemyReflectedShot(target, worldPos) {
    sound.playCradleReflect();
    const spawnPos = worldPos ? worldPos.clone() : this.targets.getWorldCenter(target);
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.025, 10, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    this._spawnRingWave(spawnPos, 0xff924c, 1.9, 0.34);
    this._spawnImpactParticles(spawnPos, 0xffd166, 12, 3.6, 0.45);

    const vel = this._computeLobVelocity(spawnPos, this.camera.position, 22, 3.2, 0.25);
    this.projectiles.push({
      kind: 'reflected',
      team: 'enemy',
      ownerId: target.id,
      mesh,
      pos: spawnPos.clone(),
      vel,
      gravity: 3.2,
      damage: 0,
      bouncesLeft: 1,
      bounceCount: 0,
      restitution: 0.88,
      life: 3.2,
      comic: '反彈彈！',
      color: '#ffd166',
      colorHex: 0xffd166,
      shotLabel: '反彈橡皮筋',
    });
  }

  fireEnemyKaiPrimary(origin, targetPos, ownerId, charge = 0.38) {
    const c = THREE.MathUtils.clamp(charge, 0, 1);
    sound.playRubberSnap(c);
    const speed = 17 + c * 22;
    const gravity = Math.max(1.8, 7.6 - c * 5.2);
    const vel = this._computeLobVelocity(origin, targetPos, speed, gravity, 0.32);
    this._spawnRubberBand({
      start: origin,
      vel,
      charge: c,
      team: 'enemy',
      ownerId,
      bouncesLeft: c >= 0.6 ? 3 : 2,
      quietBounce: true,
      life: 3.6,
    });
  }

  fireEnemyKaiSkill1(origin, targetPos, ownerId) {
    // Open-palm 5-finger simultaneous burst with slight spread (matching player Kai Skill 1!)
    sound.playRubberSnap(0.65);
    const baseVel = this._computeLobVelocity(origin, targetPos, 23, 4.5, 0.14);
    const baseDir = baseVel.clone().normalize();
    const speed = baseVel.length();
    const rightAxis = new THREE.Vector3(-baseDir.z, 0, baseDir.x).normalize();
    const upAxis = new THREE.Vector3(0, 1, 0);

    const spreads = [
      [-0.075, 0.018],
      [-0.038, -0.018],
      [0, 0.022],
      [0.038, -0.018],
      [0.075, 0.018],
    ];
    spreads.forEach(([sx, sy], idx) => {
      const dir = baseDir
        .clone()
        .addScaledVector(rightAxis, sx + (Math.random() - 0.5) * 0.012)
        .addScaledVector(upAxis, sy + (Math.random() - 0.5) * 0.012)
        .normalize();
      this._spawnRubberBand({
        start: origin.clone().addScaledVector(rightAxis, sx * 0.9),
        vel: dir.multiplyScalar(speed),
        charge: 0.4,
        team: 'enemy',
        ownerId,
        colorHex: RAINBOW_COLORS[idx % RAINBOW_COLORS.length],
        radius: 0.058,
        tube: 0.015,
        scale: [1, 1, 1],
        gravity: 4.5,
        bouncesLeft: 1,
        restitution: 0.82,
        quietBounce: true,
        life: 2.6,
      });
    });
  }

  fireEnemyChalkyPrimary(origin, targetPos, ownerId) {
    sound.playChalkThrow();
    const colorHex = CHALK_COLORS[Math.floor(Math.random() * CHALK_COLORS.length)];
    const vel = this._computeLobVelocity(origin, targetPos, 19.5, 7.5, 0.34);
    this._spawnChalkProjectile(origin, vel, colorHex, 'enemy', ownerId);
  }

  castEnemyChalkySkill1(origin, targetPos, ownerId, casterPos) {
    // Same spinning chalkboard eraser -> explodes into real 7.0s 3D chalk smoke cloud (owned by this Chalky!)
    sound.playEraserClap();
    // Alternate between tossing near herself (to use her own smoke deny!) or toward the player
    const aimPoint =
      casterPos && Math.random() < 0.45
        ? casterPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.4, (Math.random() - 0.5) * 1.4))
        : targetPos;
    const vel = this._computeLobVelocity(origin, aimPoint, 14.5, 11.5, 0.45);
    this._spawnEraserProjectile(origin, vel, 'enemy', ownerId);
  }

  castEnemyChalkySkill2(casterPos, yaw, ownerId) {
    // Same real fixed 3.0m x 2.2m Chalk Barrier in front of this Chalky (5.0s)!
    // Note: enemy model faces +Z when yaw=0, while _createChalkBarrier forward is (-sin(yaw), -cos(yaw)),
    // so pass yaw + Math.PI to place the barrier right in front of the enemy Chalky facing the player.
    sound.playChalkLine();
    const labelPos = this._createChalkBarrier(casterPos, yaw + Math.PI, ownerId, 1.45);
    this.cb.onComicPop('粉筆結界！不准過線！', labelPos, '#ffe066', 1.05);
  }

  fireEnemyBangPrimary(origin, targetPos, ownerId, isRapid = false) {
    // Same zero-latency hitscan cyan laser beam as player Bang!
    sound.playFingerBang(isRapid ? 3 : 0);

    const aim = targetPos.clone();
    const spread = isRapid ? 0.55 : 0.36;
    aim.x += (Math.random() - 0.5) * spread * 2;
    aim.y += (Math.random() - 0.5) * spread;
    aim.z += (Math.random() - 0.5) * spread * 2;

    const dir = aim.sub(origin).normalize();
    const distToPlayer = origin.distanceTo(targetPos);

    this.raycaster.set(origin, dir);
    this.raycaster.far = 32;

    const coverMeshes = this.classroom.coverMeshes || [];
    const coverHits = coverMeshes.length > 0 ? this.raycaster.intersectObjects(coverMeshes, false) : [];
    const barrierMeshes = this.chalkBarriers.filter((b) => b.owner !== ownerId).map((b) => b.wallMesh);
    const barrierHits = barrierMeshes.length > 0 ? this.raycaster.intersectObjects(barrierMeshes, false) : [];

    const firstCover = coverHits[0] || null;
    const firstBarrier = barrierHits[0] || null;

    // Check closest approach of ray to player hit position (actual dog model during Storm!)
    const hitTarget = this.getPlayerHitPosition();
    const toPlayer = hitTarget.clone().sub(origin);
    const proj = toPlayer.dot(dir);
    let hitPlayerDist = Infinity;
    let closestPt = null;
    if (proj > 0.2 && proj < origin.distanceTo(hitTarget) + 1.2) {
      closestPt = origin.clone().addScaledVector(dir, proj);
      const perpDist = closestPt.distanceTo(hitTarget);
      const catchRadius = this.isKaiCradleActive() ? 1.25 : (this.isShieldActive() ? 1.05 : 0.62);
      if (perpDist <= catchRadius) {
        hitPlayerDist = proj;
      }
    }

    let endPoint;
    if (firstBarrier && firstBarrier.distance < hitPlayerDist && (!firstCover || firstBarrier.distance < firstCover.distance)) {
      endPoint = firstBarrier.point.clone();
      sound.playChalkHit();
      this._spawnImpactParticles(endPoint, 0xffe066, 8, 2.6, 0.35);
      if (!isRapid) {
        this.cb.onComicPop('結界無效！擋下手指槍', endPoint, '#e5f6f2', 0.95);
      }
    } else if (firstCover && firstCover.distance < hitPlayerDist) {
      endPoint = firstCover.point.clone();
    } else if (hitPlayerDist < Infinity && closestPt) {
      endPoint = closestPt;
      if (this.isPointInKaiCradleFront(origin)) {
        this._notifyEnemyHitPlayer('reflected', endPoint.clone(), '手指槍');
      } else if (this.isShieldActive()) {
        this._notifyEnemyHitPlayer('blocked', endPoint.clone(), '手指槍');
      } else {
        this._notifyEnemyHitPlayer('bonk', endPoint.clone(), '手指槍');
      }
    } else {
      endPoint = origin.clone().addScaledVector(dir, 26);
    }

    const beamCol = isRapid ? 0x7cd4ff : 0x5cc8ff;
    this._spawnBeamLine(origin, endPoint, beamCol, isRapid ? 0.025 : 0.036, 0.18);
    this._spawnImpactParticles(endPoint, beamCol, isRapid ? 5 : 8, 2.6, 0.38);
  }

  fireEnemyDogPrimary(origin, forwardDir, playerPos) {
    // Same close-range melee lick + pink heart & gold sparkle particles as player School Dog (blocked by Chalk Barrier!)
    const hitTarget = this.getPlayerHitPosition();
    sound.playDogLick();
    const lickCenter = origin.clone().addScaledVector(forwardDir, 0.65);
    this._spawnImpactParticles(lickCenter, 0xf28496, 8, 2.0, 0.34);
    this._spawnImpactParticles(lickCenter, 0xffe066, 5, 1.8, 0.32);

    const horizDist = Math.hypot(hitTarget.x - origin.x, hitTarget.z - origin.z);
    if (horizDist < 2.25) {
      if (this.chalkBarriers.length > 0 && this.checkBarrierHitSegment(origin, hitTarget, '小黃口水舔', 'enemy-dog')) {
        return;
      }
      if (this.isPointInKaiCradleFront(origin)) {
        this._notifyEnemyHitPlayer('reflected', lickCenter, '小黃口水舔');
      } else if (this.isShieldActive()) {
        this._notifyEnemyHitPlayer('blocked', lickCenter, '小黃口水舔');
      } else {
        this._notifyEnemyHitPlayer('bonk', lickCenter, '小黃口水舔');
      }
    } else {
      this.cb.onComicPop('舔！', lickCenter.clone().add(new THREE.Vector3(0, 0.45, 0)), '#ff9aa2', 0.88);
    }
  }

  fireEnemyDogTailWhip(origin, forwardDir, playerPos) {
    const hitTarget = this.getPlayerHitPosition();
    sound.playDogPounceLaunch();
    const arcCenter = origin.clone().addScaledVector(forwardDir, 0.9);
    this._spawnRingWave(arcCenter, 0xffd166, 2.0, 0.34);
    this._spawnImpactParticles(arcCenter, 0xf2b450, 8, 2.6, 0.36);

    const horizDist = Math.hypot(hitTarget.x - origin.x, hitTarget.z - origin.z);
    if (horizDist < 3.2) {
      if (this.chalkBarriers.length > 0 && this.checkBarrierHitSegment(origin, hitTarget, '小黃搖尾巴', 'enemy-dog')) {
        return;
      }
      if (this.isPointInKaiCradleFront(origin)) {
        this._notifyEnemyHitPlayer('reflected', arcCenter, '小黃搖尾巴');
      } else if (this.isShieldActive()) {
        this._notifyEnemyHitPlayer('blocked', arcCenter, '小黃搖尾巴');
      } else {
        this._notifyEnemyHitPlayer('silenced', arcCenter, '小黃搖尾巴');
      }
    } else {
      this.cb.onComicPop('甩尾！', arcCenter.clone().add(new THREE.Vector3(0, 0.45, 0)), '#ffd166', 0.9);
    }
  }

  triggerEnemyDogPounceLand(landPos, playerPos) {
    // Same orange + pink shockwave rings & sparkle burst as player School Dog Pounce!
    const hitTarget = this.getPlayerHitPosition();
    sound.playDogPounceLand();
    this._spawnRingWave(landPos, 0xea9a2b, 2.4, 0.44);
    this._spawnRingWave(landPos, 0xf28496, 1.75, 0.35);
    this._spawnImpactParticles(landPos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xffd166, 12, 3.6, 0.5);

    const horizDist = Math.hypot(hitTarget.x - landPos.x, hitTarget.z - landPos.z);
    if (horizDist < 2.25) {
      this._notifyEnemyHitPlayer('bonk', landPos.clone().add(new THREE.Vector3(0, 0.8, 0)), '小黃飛身撲擊');
    } else {
      this.cb.onComicPop('撲！汪汪！', landPos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffd166', 1.0);
    }
  }

  // ==================== UPDATE SIMULATION ====================
  _explodeMegaBallSplash(pos, dealDamage = true) {
    const splashRadius = 5.5;
    sound.playRubberSnap(1.0);
    sound.playRubberBounce();
    if (dealDamage) this.aim.addShake(0.055);
    this._spawnRingWave(pos, 0xffca3a, 5.4, 0.6);
    this._spawnRingWave(pos, 0xff595e, 4.1, 0.48);
    this._spawnImpactParticles(pos, 0xff924c, 18, 5.2, 0.72);
    this._spawnImpactParticles(pos, 0x1982c4, 10, 4.6, 0.62);
    this.cb.onComicPop('轟！橡皮筋大爆炸！', pos.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffca3a', 1.35);

    if (!dealDamage) return;
    for (const t of this.targets.targets) {
      if (!this.targets.isTargetActive(t)) continue;
      const tPos = this.targets.getWorldCenter(t);
      const dist = tPos.distanceTo(pos);
      if (dist <= splashRadius) {
        const falloff = 1 - Math.min(1, dist / splashRadius);
        const dmg = Math.round(30 + falloff * 95);
        const hitScore = Math.round(18 + falloff * 62);
        this._registerTargetHit(
          t,
          dmg,
          tPos,
          falloff > 0.65 ? '近距大炸裂！' : '濺射到了！',
          '#ff924c',
          0,
          { hitScore, showPoints: true },
          pos
        );
      }
    }
  }

  _resolveDogStormObstacles(storm) {
    const { bounds, colliders } = this.classroom;
    const radius = 0.46;

    // 1) Clamp inside storm circle
    const rx = storm.pos.x - storm.center.x;
    const rz = storm.pos.z - storm.center.z;
    const rDist = Math.hypot(rx, rz);
    const maxR = Math.max(0.8, storm.radius - radius);
    if (rDist > maxR && rDist > 1e-4) {
      const nx = -rx / rDist;
      const nz = -rz / rDist;
      storm.pos.x = storm.center.x - nx * maxR;
      storm.pos.z = storm.center.z - nz * maxR;
      const vn = storm.vel.x * nx + storm.vel.z * nz;
      if (vn < 0) {
        storm.vel.x -= 2 * vn * nx;
        storm.vel.z -= 2 * vn * nz;
      }
      storm.steerTimer = 0;
    }

    // 2) Classroom walls
    if (storm.pos.x < bounds.minX + radius) { storm.pos.x = bounds.minX + radius; storm.vel.x = Math.abs(storm.vel.x); storm.steerTimer = 0; }
    if (storm.pos.x > bounds.maxX - radius) { storm.pos.x = bounds.maxX - radius; storm.vel.x = -Math.abs(storm.vel.x); storm.steerTimer = 0; }
    if (storm.pos.z < bounds.minZ + radius) { storm.pos.z = bounds.minZ + radius; storm.vel.z = Math.abs(storm.vel.z); storm.steerTimer = 0; }
    if (storm.pos.z > bounds.maxZ - radius) { storm.pos.z = bounds.maxZ - radius; storm.vel.z = -Math.abs(storm.vel.z); storm.steerTimer = 0; }

    // 3) Classroom desks, podium & tall cover obstacles (blocks & bounces the dog!)
    for (const col of colliders) {
      const b = col.box;
      const cx = THREE.MathUtils.clamp(storm.pos.x, b.min.x, b.max.x);
      const cz = THREE.MathUtils.clamp(storm.pos.z, b.min.z, b.max.z);
      const dx = storm.pos.x - cx;
      const dz = storm.pos.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        let nx = 0;
        let nz = 0;
        if (distSq > 1e-5) {
          const d = Math.sqrt(distSq);
          nx = dx / d;
          nz = dz / d;
          storm.pos.x += nx * (radius - d);
          storm.pos.z += nz * (radius - d);
        } else {
          nx = storm.pos.x < (b.min.x + b.max.x) * 0.5 ? -1 : 1;
          storm.pos.x = nx < 0 ? b.min.x - radius : b.max.x + radius;
        }
        const vn = storm.vel.x * nx + storm.vel.z * nz;
        if (vn < 0) {
          storm.vel.x -= 2 * vn * nx;
          storm.vel.z -= 2 * vn * nz;
        }
        storm.steerTimer = 0;
      }
    }

    // 4) Chalky's Chalk Barriers block & bounce Dog Storm too!
    for (const bar of this.chalkBarriers) {
      const relX = storm.pos.x - bar.center.x;
      const relZ = storm.pos.z - bar.center.z;
      const lx = relX * bar.right.x + relZ * bar.right.z;
      const lz = relX * bar.forward.x + relZ * bar.forward.z;
      const cx = THREE.MathUtils.clamp(lx, -bar.halfWidth, bar.halfWidth);
      const cz = THREE.MathUtils.clamp(lz, -bar.halfThick, bar.halfThick);
      const dx = lx - cx;
      const dz = lz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        let lnx = 0;
        let lnz = 0;
        if (distSq > 1e-5) {
          const d = Math.sqrt(distSq);
          lnx = dx / d;
          lnz = dz / d;
          const push = radius - d;
          storm.pos.x += (bar.right.x * lnx + bar.forward.x * lnz) * push;
          storm.pos.z += (bar.right.z * lnx + bar.forward.z * lnz) * push;
        } else {
          lnz = lz >= 0 ? 1 : -1;
          const push = bar.halfThick + radius - Math.abs(lz);
          storm.pos.x += bar.forward.x * lnz * push;
          storm.pos.z += bar.forward.z * lnz * push;
        }
        const nx = bar.right.x * lnx + bar.forward.x * lnz;
        const nz = bar.right.z * lnx + bar.forward.z * lnz;
        const vn = storm.vel.x * nx + storm.vel.z * nz;
        if (vn < 0) {
          storm.vel.x -= 2 * vn * nx;
          storm.vel.z -= 2 * vn * nz;
        }
        storm.steerTimer = 0;
      }
    }
  }

  update(dt, elapsed, currentCombo) {
    // Rapid pew-pew timer (+50% faster cadence: 0.11s -> 0.073s, ~13.7 shots/sec)
    if (this.rapidFireTimer > 0) {
      this.rapidFireTimer -= dt;
      this.rapidTickTimer -= dt;
      while (this.rapidTickTimer <= 0 && this.rapidFireTimer > 0) {
        this.rapidTickTimer += 0.073;
        this.rapidSide = this.rapidSide === 'right' ? 'left' : 'right';
        this.fireBangPrimary(this.rapidSide, currentCombo, true);
      }
    }

    // Imaginary shield timer
    if (this.shieldTimer > 0) {
      this.shieldTimer -= dt;
      if (this.shieldTimer <= 0) {
        this.viewmodels.setShieldVisual(false);
        this.cb.onShieldChange(false);
      }
    }

    if (this.kaiRulerBurstTimer > 0) {
      this.kaiRulerBurstTimer = Math.max(0, this.kaiRulerBurstTimer - dt);
    }
    if (this.kaiUltLockTimer > 0) {
      this.kaiUltLockTimer = Math.max(0, this.kaiUltLockTimer - dt);
    }

    // Overhead 3D full-body School Dog Storm Ultimate simulation (2× speed + sub-stepped collisions)
    if (this.dogStorm.active) {
      const s = this.dogStorm;
      s.timer -= dt;
      s.steerTimer -= dt;
      if (s.steerTimer <= 0) {
        s.steerTimer = 0.24 + Math.random() * 0.16;
        this._pickDogStormTarget(s);
      }

      const toTgt = new THREE.Vector3(s.targetPt.x - s.pos.x, 0, s.targetPt.z - s.pos.z);
      if (toTgt.lengthSq() < 0.35) {
        this._pickDogStormTarget(s);
      } else {
        toTgt.normalize().multiplyScalar(DOG_STORM_SPEED);
        s.vel.lerp(toTgt, 1 - Math.exp(-dt * 14));
        if (s.vel.lengthSq() > 1) s.vel.setLength(DOG_STORM_SPEED);
      }

      const subSteps = 3;
      const subDt = dt / subSteps;
      for (let step = 0; step < subSteps; step++) {
        s.pos.x += s.vel.x * subDt;
        s.pos.z += s.vel.z * subDt;
        this._resolveDogStormObstacles(s);

        // Actual 3D dog model collision damage (blocked by enemy defense skills & directional Kai Cradle!)
        for (const t of this.targets.targets) {
          if (!this.targets.isTargetActive(t)) continue;
          const tPos = this.targets.getWorldCenter(t);
          const horizDist = Math.hypot(tPos.x - s.pos.x, tPos.z - s.pos.z);
          if (horizDist < t.hitRadius + 0.52 && Math.abs(tPos.y - 0.6) < 1.8) {
            const lastAt = s.hitCooldowns.get(t.id) || -9;
            if (elapsed - lastAt > 0.55) {
              s.hitCooldowns.set(t.id, elapsed);
              sound.playDogLick();
              this._registerTargetHit(
                t,
                38,
                tPos,
                '暴風撞飛！好癢！',
                '#ffd166',
                0,
                {},
                new THREE.Vector3(s.pos.x, 0.55, s.pos.z)
              );
              this._spawnImpactParticles(tPos, 0xffd166, 8, 3.2, 0.42);
            }
          }
        }
      }

      s.yaw = Math.atan2(s.vel.x, s.vel.z);
      s.model.root.position.set(s.pos.x, 0, s.pos.z);
      s.model.root.rotation.y = s.yaw;
      poseCharacter(s.model, { dt, time: elapsed, phase: 0, walk: 1, action: 'storm', pounce: true });

      s.swirlMesh.position.set(s.pos.x, 0, s.pos.z);
      s.swirlMesh.rotation.y += dt * 18;
      if (s.ringMesh) {
        s.ringMesh.position.set(s.center.x, 0.06, s.center.z);
        s.ringMesh.material.opacity = 0.55 + Math.sin(elapsed * 8) * 0.22;
      }

      if (Math.random() < 0.72) {
        this._spawnImpactParticles(
          new THREE.Vector3(s.pos.x + (Math.random() - 0.5) * 0.7, 0.35, s.pos.z + (Math.random() - 0.5) * 0.7),
          Math.random() > 0.5 ? 0xf28496 : 0xffd166,
          1,
          2.4,
          0.32
        );
      }

      if (s.timer <= 0) {
        this.cancelDogStorm(true);
      }
    }

    const { bounds, colliders } = this.classroom;

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;

      const prevPos = p.pos.clone();
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.x += dt * 14;
      p.mesh.rotation.y += dt * 11;

      // Delayed detonation fuse for Kai's Mega Ball after bounce #2
      let consumed = false;
      if (p.kind === 'megaball' && p.fuseTimer > 0) {
        p.fuseTimer -= dt;
        p.mesh.scale.setScalar(1 + Math.sin(elapsed * 40) * 0.22);
        if (p.fuseTimer <= 0) {
          const isLocal = p.team !== 'remote-fx';
          this._explodeMegaBallSplash(p.pos.clone(), isLocal);
          if (isLocal && this.cb.onLocalFx) {
            this.cb.onLocalFx({ kind: 'megaball_explode', id: p.fxId, pos: p.pos.toArray() });
          }
          consumed = true;
        }
      }

      // Check Chalky's fixed Chalk Barriers first: nullify non-caster projectiles passing through!
      const shooterOwner = p.ownerId || p.owner || 'other';
      if (!consumed && this.chalkBarriers.length > 0) {
        const labelMap = {
          rubber: '橡皮筋',
          reflected: '反彈彈',
          megaball: '橡皮筋大球',
          chalk: '粉筆',
          eraser: '板擦',
        };
        const barrierHitPt = this.checkBarrierHitSegment(
          prevPos,
          p.pos,
          p.shotLabel || labelMap[p.kind] || '投射物',
          shooterOwner
        );
        if (barrierHitPt) {
          consumed = true;
        }
      }

      // Check player collisions for enemy projectiles, or target collisions for player projectiles (skip remote-fx!)
      if (!consumed && p.team === 'enemy' && !p.bouncedByPlayer) {
        const playerHitPos = this.getPlayerHitPosition();
        const distToPlayer = p.pos.distanceTo(playerHitPos);
        const shotLabel = p.shotLabel || '投射物';
        if (this.isPointInKaiCradleFront(p.pos) && distToPlayer < 2.65) {
          this._notifyEnemyHitPlayer('reflected', p.pos.clone(), shotLabel);
          consumed = true;
        } else if (this.isShieldActive() && distToPlayer < 1.35) {
          p.bouncedByPlayer = true;
          p.vel.multiplyScalar(-1.6);
          p.vel.y = Math.abs(p.vel.y) + 2.5;
          this._notifyEnemyHitPlayer('blocked', p.pos.clone(), shotLabel);
        } else if (distToPlayer < 0.72) {
          if (p.kind === 'eraser') {
            this._detonateEraser(p.pos, null, shooterOwner);
          } else {
            this._spawnImpactParticles(p.pos, p.colorHex ?? 0xffb703, 8, 2.8, 0.38);
          }
          this._notifyEnemyHitPlayer('bonk', p.pos.clone(), shotLabel);
          consumed = true;
        }
      } else if (!consumed && p.team === 'remote-fx' && !p.bouncedByPlayer) {
        const playerHitPos = this.getPlayerHitPosition();
        const distToPlayer = p.pos.distanceTo(playerHitPos);
        const shotLabel = p.shotLabel || '投射物';
        if (this.isPointInKaiCradleFront(p.pos) && distToPlayer < 2.65) {
          this._notifyEnemyHitPlayer('reflected', p.pos.clone(), shotLabel);
          consumed = true;
        } else if (this.isShieldActive() && distToPlayer < 1.35) {
          p.bouncedByPlayer = true;
          p.vel.multiplyScalar(-1.6);
          p.vel.y = Math.abs(p.vel.y) + 2.5;
          sound.playShieldBounce();
          this._spawnImpactParticles(p.pos, 0x5cc8ff, 8, 3.0, 0.36);
        } else if (p.kind !== 'megaball') {
          // Check swept segment against local player's body capsule so fast shots (e.g. Kai rubber band)
          // stop cleanly upon hitting the local player instead of passing through and bouncing behind them!
          const seg = p.pos.clone().sub(prevPos);
          const segLenSq = seg.lengthSq();
          let hitLocalPlayer = false;
          if (segLenSq > 1e-8) {
            const tProj = THREE.MathUtils.clamp(playerHitPos.clone().sub(prevPos).dot(seg) / segLenSq, 0, 1);
            const closest = prevPos.clone().addScaledVector(seg, tProj);
            const dx = closest.x - playerHitPos.x;
            const dz = closest.z - playerHitPos.z;
            const dy = closest.y - playerHitPos.y;
            if (Math.hypot(dx, dz) < 0.66 && Math.abs(dy) < 0.88) {
              hitLocalPlayer = true;
            }
          } else if (distToPlayer < 0.72) {
            hitLocalPlayer = true;
          }

          if (hitLocalPlayer) {
            this._spawnImpactParticles(p.pos, p.kind === 'eraser' ? 0xffffff : (p.colorHex ?? 0xffb703), 8, 2.8, 0.38);
            consumed = true;
          } else {
            for (const t of this.targets.targets) {
              if (!this.targets.isTargetActive(t) || t.id === shooterOwner) continue;
              const tPos = this.targets.getWorldCenter(t);
              if (p.pos.distanceTo(tPos) < t.hitRadius + 0.12) {
                this._spawnImpactParticles(p.pos, p.kind === 'eraser' ? 0xffffff : (p.colorHex ?? 0xffb703), 7, 2.6, 0.36);
                consumed = true;
                break;
              }
            }
          }
        }
      } else if (!consumed && p.team !== 'enemy' && p.team !== 'remote-fx') {
        for (const t of this.targets.targets) {
          if (!this.targets.isTargetActive(t)) continue;
          const tPos = this.targets.getWorldCenter(t);
          const radius = t.hitRadius + (p.kind === 'megaball' ? 0.35 : 0.12);
          if (p.pos.distanceTo(tPos) < radius) {
            if (p.kind === 'eraser') {
              this._detonateEraser(p.pos, t, shooterOwner);
              consumed = true;
            } else if (p.kind === 'megaball') {
              // Mega Ball bounces do NOT deal damage; count toward bounce #2 delayed splash explosion
              sound.playRubberBounce();
              this._spawnImpactParticles(p.pos, 0xffca3a, 6, 2.4, 0.28);
              p.vel.z *= -0.78;
              p.vel.y = Math.abs(p.vel.y) + 3.2;
              p.pos.addScaledVector(p.vel.clone().normalize(), 0.45);
              p.bounceCount = (p.bounceCount || 0) + 1;
              if (p.bounceCount >= 2 && p.fuseTimer < 0) {
                p.fuseTimer = 0.52;
                this.cb.onComicPop('彈！彈！準備引爆！', p.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), '#ffca3a', 1.05);
              }
            } else {
              const isRubber = p.kind === 'rubber' || p.kind === 'reflected';
              const bounceCount = p.bounceCount || 0;
              // Kai ricochet: halve both damage & score on every bounce!
              const decay = isRubber ? Math.pow(0.5, bounceCount) : 1;
              const finalDmg = Math.max(1, Math.round(p.damage * decay));
              const scoreOpts = {
                hitScore: p.hitScore != null ? Math.max(1, Math.round(p.hitScore * decay)) : undefined,
                tagOutBonus: p.tagOutBonus != null ? Math.round(p.tagOutBonus * decay) : undefined,
                showPoints: Boolean(p.showPoints),
              };
              const hitWord = isRubber && bounceCount > 0 ? `反彈啪！（×${Math.round(decay * 100)}%）` : p.comic;
              // Chalk throw does NOT mark targets (only Eraser & Ult smoke mark!)
              this._registerTargetHit(
                t,
                finalDmg,
                tPos,
                hitWord,
                p.color,
                0,
                scoreOpts,
                prevPos
              );
              this._spawnImpactParticles(p.pos, p.colorHex ?? 0xffb703, 9, 3.0, 0.45);
              consumed = true;
            }
            break;
          }
        }
      }

      // Check classroom walls / floor / desks / tall covers using swept reflection
      if (!consumed) {
        let bestHit = null;
        const pad = p.kind === 'megaball' ? 0.24 : 0.05;
        const dx = p.pos.x - prevPos.x;
        const dy = p.pos.y - prevPos.y;
        const dz = p.pos.z - prevPos.z;

        const testPlane = (planeVal, p0Val, p1Val, dVal, nx, ny, nz) => {
          if (Math.abs(dVal) < 1e-8) return;
          const crossed = (nx + ny + nz > 0)
            ? (p1Val <= planeVal && p0Val >= planeVal - 0.04)
            : (p1Val >= planeVal && p0Val <= planeVal + 0.04);
          if (!crossed) return;
          const t = THREE.MathUtils.clamp((planeVal - p0Val) / dVal, 0, 1);
          if (!bestHit || t < bestHit.t) {
            bestHit = {
              t,
              normal: new THREE.Vector3(nx, ny, nz),
              point: new THREE.Vector3(prevPos.x + dx * t, prevPos.y + dy * t, prevPos.z + dz * t),
            };
          }
        };

        const inset = pad - 0.05;
        testPlane(bounds.minY + inset, prevPos.y, p.pos.y, dy, 0, 1, 0);
        testPlane(bounds.maxY - inset, prevPos.y, p.pos.y, dy, 0, -1, 0);
        testPlane(bounds.minX + inset, prevPos.x, p.pos.x, dx, 1, 0, 0);
        testPlane(bounds.maxX - inset, prevPos.x, p.pos.x, dx, -1, 0, 0);
        testPlane(bounds.minZ + inset, prevPos.z, p.pos.z, dz, 0, 0, 1);
        testPlane(bounds.maxZ - inset, prevPos.z, p.pos.z, dz, 0, 0, -1);

        for (const col of colliders) {
          const hit = intersectSegmentAABB(prevPos, p.pos, col.box, pad);
          if (hit && (!bestHit || hit.t < bestHit.t)) {
            bestHit = hit;
          }
        }

        if (!bestHit) {
          if (p.pos.y <= bounds.minY) bestHit = { t: 1, normal: new THREE.Vector3(0, 1, 0), point: p.pos.clone().setY(bounds.minY) };
          else if (p.pos.y >= bounds.maxY) bestHit = { t: 1, normal: new THREE.Vector3(0, -1, 0), point: p.pos.clone().setY(bounds.maxY) };
          else if (p.pos.x <= bounds.minX) bestHit = { t: 1, normal: new THREE.Vector3(1, 0, 0), point: p.pos.clone().setX(bounds.minX) };
          else if (p.pos.x >= bounds.maxX) bestHit = { t: 1, normal: new THREE.Vector3(-1, 0, 0), point: p.pos.clone().setX(bounds.maxX) };
          else if (p.pos.z <= bounds.minZ) bestHit = { t: 1, normal: new THREE.Vector3(0, 0, 1), point: p.pos.clone().setZ(bounds.minZ) };
          else if (p.pos.z >= bounds.maxZ) bestHit = { t: 1, normal: new THREE.Vector3(0, 0, -1), point: p.pos.clone().setZ(bounds.maxZ) };
        }

        if (bestHit) {
          const hitPoint = bestHit.point.clone();
          const vn = p.vel.dot(bestHit.normal);
          if (vn < 0) {
            p.vel.addScaledVector(bestHit.normal, -2 * vn);
          }
          // Kai rubber bands lose half their kinetic energy per bounce (v * sqrt(1/2)).
          p.vel.multiplyScalar(p.kind === 'rubber' || p.kind === 'reflected' ? Math.SQRT1_2 : (p.restitution ?? 0.86));
          if ((p.kind === 'rubber' || p.kind === 'reflected') && bestHit.normal.y < 0.5) {
            // Lost energy makes the band drop toward the floor after each bounce.
            p.vel.y -= 1.6;
          }
          p.pos.copy(bestHit.point).addScaledVector(bestHit.normal, 0.05);
          const remDt = Math.max(0, (1 - bestHit.t) * dt);
          p.pos.addScaledVector(p.vel, remDt);
          p.pos.x = THREE.MathUtils.clamp(p.pos.x, bounds.minX + 0.04, bounds.maxX - 0.04);
          p.pos.y = THREE.MathUtils.clamp(p.pos.y, bounds.minY + 0.04, bounds.maxY - 0.04);
          p.pos.z = THREE.MathUtils.clamp(p.pos.z, bounds.minZ + 0.04, bounds.maxZ - 0.04);
          p.mesh.position.copy(p.pos);

          if (p.kind === 'eraser') {
            if (p.team !== 'remote-fx') {
              this._detonateEraser(p.pos, null, shooterOwner);
            } else {
              this._spawnImpactParticles(hitPoint, 0xffffff, 8, 2.4, 0.4);
            }
            consumed = true;
          } else if (p.kind === 'megaball') {
            sound.playRubberBounce();
            this._spawnImpactParticles(hitPoint, 0xffca3a, 7, 2.6, 0.3);
            p.bounceCount = (p.bounceCount || 0) + 1;
            if (p.bounceCount >= 2 && p.fuseTimer < 0) {
              p.fuseTimer = 0.52;
              this.cb.onComicPop('彈！彈！準備引爆！', hitPoint.clone().add(new THREE.Vector3(0, 0.5, 0)), '#ffca3a', 1.05);
            }
          } else if ((p.kind === 'rubber' || p.kind === 'reflected') && p.bouncesLeft > 0) {
            sound.playRubberBounce();
            p.bouncesLeft--;
            p.bounceCount = (p.bounceCount || 0) + 1;
            this._spawnImpactParticles(hitPoint, p.colorHex ?? 0xffb703, 5, 2.4, 0.28);
            if (!p.quietBounce) {
              this.cb.onComicPop('彈！', hitPoint, '#ffd166', 0.86);
            }
          } else {
            if (p.kind === 'chalk') {
              sound.playChalkHit();
              this._spawnImpactParticles(hitPoint, p.colorHex, 8, 2.2, 0.45);
              if (p.team !== 'enemy') {
                this.cb.onComicPop('叩！', hitPoint, '#ffffff', 0.8);
              }
            } else {
              this._spawnImpactParticles(hitPoint, 0xf4a226, 5, 2.0, 0.35);
            }
            consumed = true;
          }
        }
      }

      if (consumed || p.life <= 0) {
        if (p.kind === 'eraser' && !consumed && p.team !== 'remote-fx') {
          this._detonateEraser(p.pos, null, shooterOwner);
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update 3D Chalk Smoke Clouds
    let maxSmokeInfluence = 0;
    let inOwnSmoke = false;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const cloud = this.smokeClouds[i];
      cloud.life -= dt;
      const fadeIn = Math.min(1, (cloud.maxLife - cloud.life) * 3.5);
      const fadeOut = Math.min(1, cloud.life / 1.4);
      const alpha = fadeIn * fadeOut;

      cloud.puffs.forEach((pf) => {
        const s = 0.65 + fadeIn * 0.55 + Math.sin(elapsed * 2 + pf.phase) * 0.08;
        pf.mesh.scale.setScalar(s);
        pf.mesh.position.x = pf.basePos.x + Math.sin(elapsed * 0.9 + pf.phase) * 0.16;
        pf.mesh.position.y = pf.basePos.y + Math.cos(elapsed * 0.8 + pf.phase) * 0.12;
        pf.mesh.material.opacity = (cloud.colorful ? 0.62 : 0.68) * alpha;
      });

      // Continuously mark any opponent standing inside eraser / ult smoke!
      if (cloud.marksTargets && cloud.life > 0.4) {
        this._markTargetsInSmoke(cloud.center, cloud.radius, 3.5, 0, null);
      }

      const dist = cloud.center.distanceTo(this.camera.position);
      if (dist < cloud.radius + 2.2) {
        maxSmokeInfluence = Math.max(maxSmokeInfluence, alpha * 0.72);
        if (cloud.ownerId === 'player-chalky') {
          inOwnSmoke = true;
        }
      }

      if (cloud.life <= 0) {
        this.scene.remove(cloud.group);
        this.smokeClouds.splice(i, 1);
      }
    }
    this.cb.onSmokeDepth(maxSmokeInfluence, inOwnSmoke);

    // Update Chalky's Fixed Chalk Barriers
    for (let i = this.chalkBarriers.length - 1; i >= 0; i--) {
      const b = this.chalkBarriers[i];
      b.life -= dt;
      const fade = b.life < 1.0 ? Math.max(0, b.life) : 1.0;
      const pulse = 0.82 + Math.sin(elapsed * 7 + i) * 0.08;
      b.group.children.forEach((c) => {
        if (c.material) {
          c.material.opacity = c === b.wallMesh ? 0.88 * pulse * fade : 0.92 * fade;
        }
      });

      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.chalkBarriers.splice(i, 1);
      }
    }

    // Update temporary beams, particles, rings
    for (let i = this.tempEffects.length - 1; i >= 0; i--) {
      const fx = this.tempEffects[i];
      fx.life -= dt;
      const ratio = Math.max(0, fx.life / fx.maxLife);

      if (fx.kind === 'particle') {
        fx.vel.y -= 7.5 * dt;
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.mesh.rotation.x += dt * 9;
        fx.mesh.material.opacity = ratio;
        fx.mesh.scale.setScalar(0.5 + ratio * 0.6);
      } else if (fx.kind === 'ring') {
        const scale = 1 + (1 - ratio) * fx.maxScale;
        fx.mesh.scale.setScalar(scale);
        fx.mesh.material.opacity = ratio * 0.85;
      } else if (fx.kind === 'beam') {
        fx.mesh.material.opacity = ratio;
      } else if (fx.kind === 'barrier') {
        fx.mesh.children.forEach((c) => {
          if (c.material) c.material.opacity = Math.min(0.95, ratio * 1.4) * (c === fx.mesh.children[1] ? 0.24 : 1);
        });
      }

      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.tempEffects.splice(i, 1);
      }
    }
  }

  getLocalSyncedObjects() {
    const r2 = (n) => Math.round(n * 100) / 100;
    const barriers = [];
    for (const b of this.chalkBarriers) {
      if (b.owner === 'player-chalky' && b.syncId != null && b.life > 0.15) {
        barriers.push({
          id: b.syncId,
          bx: r2(b.center.x),
          bz: r2(b.center.z),
          yaw: r2(b.yaw ?? 0),
          life: r2(b.life),
        });
      }
    }
    const smokes = [];
    for (const c of this.smokeClouds) {
      if (c.ownerId === 'player-chalky' && c.syncId != null && c.life > 0.25) {
        smokes.push({
          id: c.syncId,
          x: r2(c.center.x),
          y: r2(c.center.y),
          z: r2(c.center.z),
          r: r2(c.radius),
          life: r2(c.life),
          colorful: Boolean(c.colorful),
        });
      }
    }
    return { barriers, smokes };
  }

  syncRemoteObjects(ownerId, barriers, smokes) {
    if (Array.isArray(barriers)) {
      for (const b of barriers) {
        if (!b || b.id == null || !(b.life > 0.1)) continue;
        this._createChalkBarrier(
          new THREE.Vector3(b.bx, 0, b.bz),
          b.yaw ?? 0,
          ownerId,
          0,
          b.id,
          b.life,
          new THREE.Vector3(b.bx, 0, b.bz)
        );
      }
    }
    if (Array.isArray(smokes)) {
      for (const c of smokes) {
        if (!c || c.id == null || !(c.life > 0.15)) continue;
        this._spawnChalkSmokeCloud(
          new THREE.Vector3(c.x, c.y, c.z),
          c.r ?? 2.45,
          c.life,
          Boolean(c.colorful),
          false,
          ownerId,
          c.id
        );
      }
    }
  }

  spawnRemoteFx(msg) {
    if (!msg || !msg.kind) return;
    const ownerId = `remote:${msg.from}`;
    const vec = (arr) => (Array.isArray(arr) && arr.length === 3 ? new THREE.Vector3(arr[0], arr[1], arr[2]) : null);

    if (msg.kind === 'rubber') {
      const start = vec(msg.start);
      const vel = vec(msg.vel);
      if (!start || !vel) return;
      sound.playRubberSnap(msg.charge ?? 0.3);
      this._spawnRubberBand({
        start,
        vel,
        charge: msg.charge ?? 0.3,
        team: 'remote-fx',
        ownerId,
        colorHex: msg.colorHex,
        radius: msg.radius,
        tube: msg.tube,
        scale: msg.scale,
        gravity: msg.gravity,
        bouncesLeft: msg.bouncesLeft ?? 2,
        restitution: msg.restitution ?? 0.86,
        quietBounce: true,
        life: msg.life ?? 3.5,
      });
    } else if (msg.kind === 'rubber_burst' && Array.isArray(msg.bands)) {
      sound.playRubberSnap(0.65);
      for (const b of msg.bands) {
        const start = vec(b.start);
        const vel = vec(b.vel);
        if (!start || !vel) continue;
        this._spawnRubberBand({
          start,
          vel,
          charge: 0.4,
          team: 'remote-fx',
          ownerId,
          colorHex: b.colorHex,
          radius: 0.058,
          tube: 0.015,
          scale: [1, 1, 1],
          gravity: 4.5,
          bouncesLeft: 1,
          restitution: 0.82,
          quietBounce: true,
          life: 2.6,
        });
      }
    } else if (msg.kind === 'megaball') {
      const start = vec(msg.start);
      const vel = vec(msg.vel);
      if (!start || !vel) return;
      sound.playRubberBounce();
      const ballGroup = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.26, 1),
        new THREE.MeshToonMaterial({ color: 0xf48c06 })
      );
      ballGroup.add(core);
      RAINBOW_COLORS.forEach((col, i) => {
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(0.27, 0.025, 6, 18),
          new THREE.MeshToonMaterial({ color: col })
        );
        torus.rotation.set(i * 0.65, i * 1.1, i * 0.4);
        ballGroup.add(torus);
      });
      ballGroup.position.copy(start);
      this.scene.add(ballGroup);
      this.projectiles.push({
        kind: 'megaball',
        fxId: msg.id ?? null,
        team: 'remote-fx',
        ownerId,
        mesh: ballGroup,
        pos: start.clone(),
        vel,
        gravity: 13.5,
        damage: 0,
        bouncesLeft: 99,
        bounceCount: 0,
        fuseTimer: -1,
        restitution: 0.84,
        life: 7.0,
        comic: '咚！橡皮筋大球！',
        color: '#ffca3a',
      });
    } else if (msg.kind === 'megaball_explode') {
      const pos = vec(msg.pos);
      if (!pos) return;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.kind === 'megaball' && p.team === 'remote-fx' && p.ownerId === ownerId && (msg.id == null || p.fxId === msg.id)) {
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
      this._explodeMegaBallSplash(pos, false);
    } else if (msg.kind === 'chalk') {
      const start = vec(msg.start);
      const vel = vec(msg.vel);
      if (!start || !vel) return;
      sound.playChalkThrow();
      this._spawnChalkProjectile(start, vel, msg.colorHex ?? 0xffffff, 'remote-fx', ownerId);
    } else if (msg.kind === 'eraser') {
      const start = vec(msg.start);
      const vel = vec(msg.vel);
      if (!start || !vel) return;
      sound.playEraserClap();
      this._spawnEraserProjectile(start, vel, 'remote-fx', ownerId);
    } else if (msg.kind === 'smoke') {
      const pos = vec(msg.pos);
      if (!pos) return;
      this._spawnChalkSmokeCloud(pos, msg.radius ?? 2.45, msg.life ?? 7.0, Boolean(msg.colorful), false, ownerId, msg.id ?? null);
    } else if (msg.kind === 'barrier') {
      sound.playChalkLine();
      if (typeof msg.bx === 'number' && typeof msg.bz === 'number') {
        const center = new THREE.Vector3(msg.bx, 0, msg.bz);
        this._createChalkBarrier(center, msg.yaw ?? 0, ownerId, 0, msg.id ?? null, msg.life ?? 5.0, center);
      } else {
        const pos = vec(msg.pos);
        if (!pos) return;
        this._createChalkBarrier(pos, msg.yaw ?? 0, ownerId, 2.4, msg.id ?? null, msg.life ?? 5.0);
      }
    } else if (msg.kind === 'chalky_ult') {
      const pos = vec(msg.pos);
      if (!pos) return;
      sound.playBlizzard();
      this._spawnChalkSmokeCloud(pos, 5.4, msg.life ?? 8.5, true, false, ownerId, msg.id ?? null);
      this._spawnRingWave(new THREE.Vector3(pos.x, 0.14, pos.z), 0x5de0c0, 5.2, 0.55);
    } else if (msg.kind === 'beam') {
      const start = vec(msg.start);
      const end = vec(msg.end);
      if (!start || !end) return;
      sound.playFingerBang(1);
      this._spawnBeamLine(start, end, msg.colorHex ?? 0x5cc8ff, msg.width ?? 0.036, msg.life ?? 0.18);
      this._spawnImpactParticles(end, msg.colorHex ?? 0x5cc8ff, 5, 2.4, 0.34);
    } else if (msg.kind === 'ult_beam') {
      const start = vec(msg.start);
      const end = vec(msg.end);
      if (!start || !end) return;
      sound.playMegaBeam();
      this._spawnBeamLine(start, end, 0xffffff, 0.14, 0.78);
      this._spawnBeamLine(start, end, 0x5cc8ff, 0.28, 0.72);
      this._spawnBeamLine(start, end, 0xffca3a, 0.38, 0.55);
    } else if (msg.kind === 'dog_lick') {
      const pos = vec(msg.pos);
      if (!pos) return;
      sound.playDogLick();
      this._spawnImpactParticles(pos, 0xf28496, 8, 2.0, 0.34);
      this._spawnImpactParticles(pos, 0xffe066, 5, 1.8, 0.32);
    } else if (msg.kind === 'dog_tail') {
      const pos = vec(msg.pos);
      if (!pos) return;
      sound.playDogPounceLaunch();
      this._spawnRingWave(pos, 0xffd166, 2.2, 0.36);
      this._spawnImpactParticles(pos, 0xf2b450, 9, 2.8, 0.38);
    } else if (msg.kind === 'reflected') {
      const start = vec(msg.start);
      const vel = vec(msg.vel);
      if (!start || !vel) return;
      sound.playCradleReflect();
      this.spawnReflectedShot(start, msg.shotLabel || '投射物', 'remote-fx', ownerId, vel);
    } else if (msg.kind === 'dog_pounce') {
      const pos = vec(msg.pos);
      if (!pos) return;
      sound.playDogPounceLand();
      this._spawnRingWave(pos, 0xea9a2b, 2.4, 0.44);
      this._spawnRingWave(pos, 0xf28496, 1.75, 0.35);
    }
  }

  isShieldActive() {
    return this.shieldTimer > 0;
  }
}
