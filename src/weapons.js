import * as THREE from 'three';
import { sound } from './audio.js';

const CHALK_COLORS = [0xffffff, 0xffe066, 0xff9aa2, 0x8ce0ff];
const RAINBOW_COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xff924c];

export class WeaponSystem {
  constructor(scene, camera, classroom, targetManager, viewmodels, aimController, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.classroom = classroom;
    this.targets = targetManager;
    this.viewmodels = viewmodels;
    this.aim = aimController;
    this.cb = callbacks; // { onScore, onComicPop, onHitmarker, onSmokeDepth, onShieldChange }

    this.projectiles = [];
    this.smokeClouds = [];
    this.tempEffects = [];
    this.chalkIndex = 0;

    // Active buffs
    this.rapidFireTimer = 0;
    this.rapidTickTimer = 0;
    this.rapidSide = 'right';
    this.shieldTimer = 0;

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

  isPointInSmoke(pos) {
    for (const cloud of this.smokeClouds) {
      const horiz = Math.hypot(pos.x - cloud.center.x, pos.z - cloud.center.z);
      if (horiz <= cloud.radius + 1.45 && Math.abs(pos.y - cloud.center.y) <= cloud.radius + 1.5) {
        return true;
      }
    }
    return false;
  }

  isPlayerInSmoke() {
    for (const cloud of this.smokeClouds) {
      if (cloud.center.distanceTo(this.camera.position) < cloud.radius + 3.2) {
        return true;
      }
    }
    return false;
  }

  _registerTargetHit(target, damage, worldPos, comicWord, comicColor, markDuration = 0) {
    const denyHalf = Boolean(target.isChalkyTarget && this.isPointInSmoke(worldPos));
    const res = this.targets.applyHit(target, damage, { markDuration, denyHalf });
    if (!res.hit) return;

    this.cb.onHitmarker();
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
        this.cb.onComicPop(comicWord, worldPos, comicColor, 1.0);
      }
    }
  }

  // ==================== KAI (橡皮筋神射手) ====================
  fireKaiPrimary(charge = 0.2) {
    sound.playRubberSnap(charge);
    this.viewmodels.triggerFireRecoil(0.12 + charge * 0.14);
    this.aim.addRecoil(0.018 + charge * 0.032, (Math.random() - 0.5) * 0.01);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();
    const speed = 18 + charge * 26;
    const damage = 26 + charge * 48;

    const bandMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.016, 8, 16),
      new THREE.MeshToonMaterial({ color: charge > 0.75 ? 0xff3b00 : 0xf48c06 })
    );
    bandMesh.position.copy(start);
    bandMesh.scale.set(1.5, 0.65, 1);
    this.scene.add(bandMesh);

    this.projectiles.push({
      kind: 'rubber',
      mesh: bandMesh,
      pos: start.clone(),
      vel: dir.multiplyScalar(speed),
      gravity: Math.max(1.2, 7.8 - charge * 6.0),
      damage,
      bouncesLeft: 0,
      life: 3.8,
      comic: charge > 0.75 ? '超強啪！！' : '啪！',
      color: '#ff9f43',
    });
  }

  castKaiSkill1() {
    // 5-band wooden ruler burst!
    this.viewmodels.triggerRulerBurst();
    const baseDir = this._getAimDir();
    const rightAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const upAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);

    const offsets = [-0.11, -0.055, 0, 0.055, 0.11];
    offsets.forEach((spread, idx) => {
      setTimeout(() => {
        sound.playRubberSnap(0.45);
        this.viewmodels.triggerFireRecoil(0.08);
        this.aim.addRecoil(0.015, (Math.random() - 0.5) * 0.012);

        const start = this.viewmodels.getMuzzleWorldPos(this.camera);
        const dir = baseDir
          .clone()
          .addScaledVector(rightAxis, spread)
          .addScaledVector(upAxis, (Math.random() - 0.5) * 0.035)
          .normalize();

        const mesh = new THREE.Mesh(
          new THREE.TorusGeometry(0.058, 0.015, 8, 14),
          new THREE.MeshToonMaterial({ color: RAINBOW_COLORS[idx % RAINBOW_COLORS.length] })
        );
        mesh.position.copy(start);
        this.scene.add(mesh);

        this.projectiles.push({
          kind: 'rubber',
          mesh,
          pos: start.clone(),
          vel: dir.multiplyScalar(25),
          gravity: 4.5,
          damage: 24,
          bouncesLeft: 0,
          life: 2.2,
          comic: '啪！',
          color: '#ffb703',
        });
      }, idx * 75);
    });

    const popPos = this.camera.position.clone().addScaledVector(baseDir, 2.8);
    this.cb.onComicPop('啪啪啪啪啪！', popPos, '#ff924c', 1.15);
  }

  castKaiSkill2() {
    // Ricochet golden rubber band (bounces up to 2 times!)
    sound.playRubberSnap(0.95);
    this.viewmodels.triggerFireRecoil(0.22);
    this.aim.addRecoil(0.038, 0);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();

    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.024, 10, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'ricochet',
      mesh,
      pos: start.clone(),
      lastTrailPos: start.clone(),
      vel: dir.multiplyScalar(26),
      gravity: 1.8,
      damage: 55,
      bouncesLeft: 2,
      life: 3.6,
      comic: '反彈咻啪！',
      color: '#ffd166',
    });
  }

  castKaiUlt() {
    // Giant Rainbow Rubber Band Ball!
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

    this.projectiles.push({
      kind: 'megaball',
      mesh: ballGroup,
      pos: start.clone(),
      vel,
      gravity: 13.5,
      damage: 75,
      bouncesLeft: 5,
      life: 5.5,
      comic: '咚！超級彈力！',
      color: '#ffca3a',
    });

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 3.2);
    this.cb.onComicPop('橡皮筋大球！', popPos, '#ffca3a', 1.3);
  }

  // ==================== CHALKY (值日生小粉) ====================
  fireChalkyPrimary() {
    sound.playChalkThrow();
    this.viewmodels.triggerFireRecoil(0.14);
    this.aim.addRecoil(0.018, 0);

    const colorHex = CHALK_COLORS[this.chalkIndex % CHALK_COLORS.length];
    this.chalkIndex++;
    this.viewmodels.setChalkColor(CHALK_COLORS[this.chalkIndex % CHALK_COLORS.length]);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera);
    const dir = this._getAimDir();

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.2, 10),
      new THREE.MeshToonMaterial({ color: colorHex })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);

    const vel = dir.multiplyScalar(21);
    vel.y += 1.2;

    this.projectiles.push({
      kind: 'chalk',
      mesh,
      pos: start.clone(),
      vel,
      gravity: 7.5,
      damage: 34,
      colorHex,
      bouncesLeft: 0,
      life: 2.6,
      comic: '叩！標記！',
      color: '#ffffff',
    });
  }

  _spawnChalkSmokeCloud(center, radius = 2.35, duration = 7.0, colorful = false) {
    const group = new THREE.Group();
    group.position.copy(center);
    group.position.y = Math.max(0.85, Math.min(2.6, center.y));

    const puffs = [];
    const puffCount = colorful ? 22 : 14;
    for (let i = 0; i < puffCount; i++) {
      const col = colorful
        ? CHALK_COLORS[i % CHALK_COLORS.length]
        : (i % 3 === 0 ? 0xf2f7f6 : 0xffffff);
      const puffMat = new THREE.MeshLambertMaterial({
        color: col,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const r = radius * (0.34 + Math.random() * 0.28);
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), puffMat);
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * radius * 1.1,
        (Math.random() - 0.45) * radius * 0.75,
        (Math.random() - 0.5) * radius * 1.1
      );
      puff.position.copy(offset);
      group.add(puff);
      puffs.push({ mesh: puff, basePos: offset, phase: Math.random() * Math.PI * 2 });
    }

    this.scene.add(group);
    this.smokeClouds.push({
      group,
      puffs,
      center: group.position.clone(),
      radius,
      life: duration,
      maxLife: duration,
      colorful,
    });

    this.cb.onComicPop(colorful ? '沙沙沙—！' : '咳咳！好濃的粉筆灰！', group.position.clone().add(new THREE.Vector3(0, 0.9, 0)), '#e5f6f2', 1.15);
  }

  castChalkySkill1() {
    // Throw spinning chalkboard eraser -> explodes into 3D chalk dust smoke!
    sound.playEraserClap();
    this.viewmodels.triggerEraserClap();
    this.aim.addRecoil(0.025, 0);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera, 'left');
    const dir = this._getAimDir();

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

    const vel = dir.multiplyScalar(17.5);
    vel.y += 3.0;

    this.projectiles.push({
      kind: 'eraser',
      mesh: eraserGroup,
      pos: start.clone(),
      vel,
      gravity: 11.5,
      damage: 25,
      bouncesLeft: 0,
      life: 2.2,
      comic: '拍拍！',
      color: '#ffffff',
    });

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.2);
    this.cb.onComicPop('拍拍！吃我板擦！', popPos, '#ffffff', 1.1);
  }

  castChalkySkill2() {
    // Glowing Chalk Line Barrier across the classroom floor!
    sound.playChalkLine();
    this.viewmodels.triggerFireRecoil(0.16);

    const dir = this._getAimDir();
    let targetZ = Math.max(-12.5, Math.min(6.0, this.camera.position.z + dir.z * 8.5));
    let targetX = THREE.MathUtils.clamp(this.camera.position.x + dir.x * 8.5, -7.5, 7.5);
    const linePos = new THREE.Vector3(targetX, 0.08, targetZ);

    const barrierGroup = new THREE.Group();
    barrierGroup.position.copy(linePos);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.05, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95 })
    );
    const glowWall = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.45),
      new THREE.MeshBasicMaterial({
        color: 0x8ce0ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    glowWall.position.y = 0.72;
    barrierGroup.add(bar, glowWall);
    this.scene.add(barrierGroup);

    this.tempEffects.push({
      kind: 'barrier',
      mesh: barrierGroup,
      life: 6.5,
      maxLife: 6.5,
    });

    // Mark & stun targets near the chalk line
    for (const t of this.targets.targets) {
      if (t.downTimer > 0) continue;
      const tPos = this.targets.getWorldCenter(t);
      if (tPos.distanceTo(linePos) < 3.8) {
        this._registerTargetHit(t, 38, tPos, '越線犯規！', '#ffe066', 8.0);
      }
    }

    this.cb.onComicPop('不准過這條線！', linePos.clone().add(new THREE.Vector3(0, 1.2, 0)), '#ffe066', 1.2);
  }

  castChalkyUlt() {
    // Great Cleaning Day: Chalkboard Blizzard!
    sound.playBlizzard();
    this.viewmodels.triggerEraserClap();
    this.aim.addShake(0.045);

    this._spawnChalkSmokeCloud(new THREE.Vector3(-3.4, 1.8, -5.2), 3.4, 8.0, true);
    this._spawnChalkSmokeCloud(new THREE.Vector3(3.4, 2.0, -7.4), 3.4, 8.0, true);
    this.targets.markAll(9.0);

    for (const t of this.targets.targets) {
      if (t.downTimer <= 0) {
        const tPos = this.targets.getWorldCenter(t);
        this._registerTargetHit(t, 45, tPos, '全場標記！', '#5de0c0', 9.0);
      }
    }

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 3.0);
    this.cb.onComicPop('大掃除・板擦暴風雪！', popPos, '#5de0c0', 1.3);
  }

  // ==================== BANG (中二指槍小翔) ====================
  fireBangPrimary(side = 'right', combo = 0, isRapid = false) {
    sound.playFingerBang(Math.min(combo, 10));
    this.viewmodels.triggerFireRecoil(isRapid ? 0.08 : 0.16);
    this.aim.addRecoil(isRapid ? 0.012 : 0.022, (Math.random() - 0.5) * 0.012);

    const start = this.viewmodels.getMuzzleWorldPos(this.camera, side);
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    const hitMeshes = this.targets.getRaycastMeshes();
    const hits = this.raycaster.intersectObjects(hitMeshes, false);

    let endPoint;
    if (hits.length > 0) {
      endPoint = hits[0].point.clone();
      const target = hits[0].object.userData.target;
      if (target) {
        const dmg = isRapid ? 20 : 38 + Math.min(combo * 3, 24);
        const word = isRapid ? '噠！' : (combo >= 3 ? '超準砰！！' : '砰！');
        this._registerTargetHit(target, dmg, endPoint, word, '#7cd4ff');
      }
    } else {
      endPoint = this.camera.position.clone().addScaledVector(this._getAimDir(), 28);
      this.cb.onComicPop(isRapid ? '咻！' : '砰！', endPoint.clone().lerp(start, 0.78), '#7cd4ff', 0.85);
    }

    const beamCol = combo >= 4 ? RAINBOW_COLORS[combo % RAINBOW_COLORS.length] : 0x5cc8ff;
    this._spawnBeamLine(start, endPoint, beamCol, isRapid ? 0.025 : 0.036, 0.18);
    this._spawnImpactParticles(endPoint, beamCol, isRapid ? 5 : 9, 2.8, 0.4);
  }

  castBangSkill1() {
    // Dual Finger-Gun Rapid Pew-Pew for 3.2s!
    this.rapidFireTimer = 3.2;
    this.rapidTickTimer = 0;
    this.viewmodels.triggerRapidMode(3.2);
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.5);
    this.cb.onComicPop('噠噠噠！雙指連發！', popPos, '#7cd4ff', 1.2);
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
    // Imagination Mega Finger Beam!
    sound.playMegaBeam();
    this.viewmodels.triggerBeamPose(0.95);
    this.aim.addRecoil(0.055, 0);
    this.aim.addShake(0.065);

    const dir = this._getAimDir();
    const start = this.camera.position.clone().add(new THREE.Vector3(0, -0.14, 0)).addScaledVector(dir, 0.7);
    const end = start.clone().addScaledVector(dir, 29);

    // Multi-layered rainbow comic laser!
    this._spawnBeamLine(start, end, 0xffffff, 0.14, 0.78);
    this._spawnBeamLine(start, end, 0x5cc8ff, 0.28, 0.72);
    this._spawnBeamLine(start, end, 0xffca3a, 0.38, 0.55);

    // Hit every target along the wide beam cylinder!
    const beamRay = new THREE.Ray(this.camera.position.clone(), dir);
    for (const t of this.targets.targets) {
      if (t.downTimer > 0) continue;
      const tPos = this.targets.getWorldCenter(t);
      const closest = new THREE.Vector3();
      beamRay.closestPointToPoint(tPos, closest);
      if (closest.distanceTo(tPos) < 1.85) {
        this._registerTargetHit(t, 120, tPos, '太犯規啦！！', '#ffca3a');
      }
    }

    this.cb.onComicPop('轟——！！想像力手指砲！', start.clone().addScaledVector(dir, 3.6), '#ffca3a', 1.38);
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

    // Tight, true close-up melee lick range!
    let hitAny = false;
    const damage = dashEmpowered ? 54 : 36;
    const lickLines = ['舔！好癢啦！', '不要舔臉！', '口水攻擊！', '哈哈好癢！'];

    for (const t of this.targets.targets) {
      if (t.downTimer > 0) continue;
      const tPos = this.targets.getWorldCenter(t);
      const toTarget = tPos.clone().sub(origin);
      const dist = toTarget.length();
      const dot = toTarget.normalize().dot(dir);

      if ((dist < 2.15 && dot > 0.56) || dist < 1.25) {
        const line = lickLines[Math.floor(Math.random() * lickLines.length)];
        this._registerTargetHit(t, damage, tPos, dashEmpowered ? '衝刺狂舔！！' : line, '#ff9aa2');
        this._spawnImpactParticles(tPos, 0xf28496, 10, 3.0, 0.45);
        hitAny = true;
      }
    }

    if (!hitAny) {
      this.cb.onComicPop('舔！', lickCenter.clone().addScaledVector(dir, 0.45), '#ff9aa2', 0.85);
    }

    return { hitAny };
  }

  castDogCatch() {
    // 3.5s active Mouth Catch stance: intercepts & completely nullifies incoming shots!
    sound.playDogCatchReady();
    this.dogCatchTimer = 3.5;
    this.viewmodels.setDogCatchVisual(true);
    if (this.cb.onCatchChange) this.cb.onCatchChange(true);

    // Prompt a nearby cardboard target to toss a mock shot so solo testers can catch right away!
    this.targets.triggerPromptShot(this.camera.position);

    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.2);
    this.cb.onComicPop('張嘴接住！來吧！', popPos, '#ffd166', 1.2);
  }

  cancelDogCatch() {
    if (this.dogCatchTimer > 0) {
      this.dogCatchTimer = 0;
      this.viewmodels.setDogCatchVisual(false);
      if (this.cb.onCatchChange) this.cb.onCatchChange(false);
    }
  }

  isDogCatchActive() {
    return (this.dogCatchTimer || 0) > 0;
  }

  spawnCatchBurst(pos) {
    this._spawnImpactParticles(pos, 0xffd166, 12, 3.4, 0.45);
    this._spawnImpactParticles(pos, 0xf28496, 6, 2.6, 0.4);
    this._spawnRingWave(pos, 0xffd166, 1.8, 0.32);
  }

  triggerDogPounceLand(landPos) {
    sound.playDogPounceLand();
    this.aim.addShake(0.042);
    this._spawnRingWave(landPos, 0xea9a2b, 2.4, 0.44);
    this._spawnRingWave(landPos, 0xf28496, 1.75, 0.35);
    this._spawnImpactParticles(landPos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xffd166, 12, 3.6, 0.5);

    let hitCount = 0;
    const damage = 72;
    for (const t of this.targets.targets) {
      if (t.downTimer > 0) continue;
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

  castDogUlt() {
    sound.playDogZoomies();
    this.zoomiesTimer = 5.5;
    this.zoomiesTick = 0;
    this.aim.addShake(0.032);
    this.viewmodels.triggerDogDash();
    const popPos = this.camera.position.clone().addScaledVector(this._getAimDir(), 2.5);
    this.cb.onComicPop('汪汪汪！暴風撒嬌！', popPos, '#ffd166', 1.32);
  }

  isZoomiesActive() {
    return (this.zoomiesTimer || 0) > 0;
  }

  // ==================== UPDATE SIMULATION ====================
  _explodeMegaBall(pos) {
    sound.playRubberBounce();
    this.aim.addShake(0.028);
    this._spawnRingWave(pos, 0xffca3a, 3.8, 0.5);
    this._spawnImpactParticles(pos, 0xff924c, 12, 4.0, 0.6);
    this.cb.onComicPop('咚！彈！', pos.clone().add(new THREE.Vector3(0, 0.4, 0)), '#ffca3a', 1.0);

    for (const t of this.targets.targets) {
      if (t.downTimer > 0) continue;
      const tPos = this.targets.getWorldCenter(t);
      if (tPos.distanceTo(pos) < 3.0) {
        this._registerTargetHit(t, 65, tPos, '被彈到了！', '#ff924c');
      }
    }
  }

  update(dt, elapsed, currentCombo) {
    // Rapid pew-pew timer
    if (this.rapidFireTimer > 0) {
      this.rapidFireTimer -= dt;
      this.rapidTickTimer -= dt;
      if (this.rapidTickTimer <= 0) {
        this.rapidTickTimer = 0.11;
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

    // School Dog Mouth Catch timer
    if (this.dogCatchTimer > 0) {
      this.dogCatchTimer -= dt;
      if (this.dogCatchTimer <= 0) {
        this.dogCatchTimer = 0;
        this.viewmodels.setDogCatchVisual(false);
        if (this.cb.onCatchChange) this.cb.onCatchChange(false);
      }
    }

    // Dog Zoomies frenzy auto-lick aura (tightened close-up radius)
    if (this.zoomiesTimer > 0) {
      this.zoomiesTimer -= dt;
      this.zoomiesTick = (this.zoomiesTick || 0) - dt;
      if (this.zoomiesTick <= 0) {
        this.zoomiesTick = 0.28;
        const dogPos = this.camera.position;
        this._spawnImpactParticles(
          dogPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, -0.35, (Math.random() - 0.5) * 1.1)),
          Math.random() > 0.5 ? 0xf28496 : 0xffd166,
          4,
          2.0,
          0.35
        );
        for (const t of this.targets.targets) {
          if (t.downTimer > 0) continue;
          const tPos = this.targets.getWorldCenter(t);
          if (Math.hypot(tPos.x - dogPos.x, tPos.z - dogPos.z) < 2.15) {
            sound.playDogLick();
            this.viewmodels.triggerDogLick();
            this._registerTargetHit(t, 34, tPos, '愛心狂舔！好癢！', '#ff9aa2');
          }
        }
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

      // Check target collisions
      let consumed = false;
      for (const t of this.targets.targets) {
        if (t.downTimer > 0) continue;
        const tPos = this.targets.getWorldCenter(t);
        const radius = t.hitRadius + (p.kind === 'megaball' ? 0.35 : 0.12);
        if (p.pos.distanceTo(tPos) < radius) {
          if (p.kind === 'eraser') {
            this._spawnChalkSmokeCloud(p.pos, 2.4, 7.0, false);
            this._registerTargetHit(t, p.damage, tPos, '拍拍！', '#ffffff', 7.0);
            consumed = true;
          } else if (p.kind === 'megaball') {
            this._explodeMegaBall(p.pos);
            p.vel.z *= -0.8;
            p.vel.y = Math.abs(p.vel.y) + 4;
            p.bouncesLeft--;
            if (p.bouncesLeft <= 0) consumed = true;
          } else {
            this._registerTargetHit(
              t,
              p.damage,
              tPos,
              p.comic,
              p.color,
              p.kind === 'chalk' ? 7.5 : 0
            );
            this._spawnImpactParticles(p.pos, p.colorHex ?? 0xffb703, 9, 3.0, 0.45);
            if (p.kind === 'ricochet' && p.bouncesLeft > 0) {
              p.vel.z *= -1;
              p.bouncesLeft--;
            } else {
              consumed = true;
            }
          }
          break;
        }
      }

      // Check classroom walls / floor / desk collisions
      if (!consumed) {
        let bounced = false;
        if (p.pos.y <= bounds.minY) {
          p.pos.y = bounds.minY;
          p.vel.y = Math.abs(p.vel.y) * 0.85;
          bounced = true;
        } else if (p.pos.y >= bounds.maxY) {
          p.pos.y = bounds.maxY;
          p.vel.y = -Math.abs(p.vel.y) * 0.85;
          bounced = true;
        }
        if (p.pos.x <= bounds.minX || p.pos.x >= bounds.maxX) {
          p.pos.x = THREE.MathUtils.clamp(p.pos.x, bounds.minX, bounds.maxX);
          p.vel.x *= -0.9;
          bounced = true;
        }
        if (p.pos.z <= bounds.minZ || p.pos.z >= bounds.maxZ) {
          p.pos.z = THREE.MathUtils.clamp(p.pos.z, bounds.minZ, bounds.maxZ);
          p.vel.z *= -0.9;
          bounced = true;
        }

        // Desk AABB collision
        if (!bounced) {
          for (const col of colliders) {
            if (col.box.containsPoint(p.pos)) {
              if (prevPos.y >= col.box.max.y - 0.08) {
                p.pos.y = col.box.max.y + 0.04;
                p.vel.y = Math.abs(p.vel.y) * 0.85;
              } else {
                p.vel.z *= -0.88;
                p.vel.x *= -0.88;
              }
              bounced = true;
              break;
            }
          }
        }

        if (bounced) {
          if (p.kind === 'eraser') {
            this._spawnChalkSmokeCloud(p.pos, 2.45, 7.0, false);
            consumed = true;
          } else if (p.kind === 'megaball') {
            this._explodeMegaBall(p.pos);
            p.bouncesLeft--;
            if (p.bouncesLeft <= 0) consumed = true;
          } else if (p.kind === 'ricochet' && p.bouncesLeft > 0) {
            sound.playRubberBounce();
            this._spawnBeamLine(p.lastTrailPos, p.pos, 0xffd166, 0.025, 0.65);
            p.lastTrailPos = p.pos.clone();
            p.bouncesLeft--;
            this.cb.onComicPop('彈！', p.pos.clone(), '#ffd166', 0.9);
          } else {
            if (p.kind === 'chalk') {
              sound.playChalkHit();
              this._spawnImpactParticles(p.pos, p.colorHex, 8, 2.2, 0.45);
              this.cb.onComicPop('叩！', p.pos.clone(), '#ffffff', 0.8);
            } else {
              this._spawnImpactParticles(p.pos, 0xf4a226, 5, 2.0, 0.35);
            }
            consumed = true;
          }
        }
      }

      if (consumed || p.life <= 0) {
        if (p.kind === 'eraser' && !consumed) {
          this._spawnChalkSmokeCloud(p.pos, 2.3, 6.5, false);
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update 3D Chalk Smoke Clouds
    let maxSmokeInfluence = 0;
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
        pf.mesh.material.opacity = 0.68 * alpha;
      });

      const dist = cloud.center.distanceTo(this.camera.position);
      if (dist < cloud.radius + 3.2) {
        maxSmokeInfluence = Math.max(maxSmokeInfluence, alpha * 0.75);
      }

      if (cloud.life <= 0) {
        this.scene.remove(cloud.group);
        this.smokeClouds.splice(i, 1);
      }
    }
    this.cb.onSmokeDepth(maxSmokeInfluence);

    // Update temporary beams, particles, rings, chalk barrier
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

  isShieldActive() {
    return this.shieldTimer > 0;
  }
}
