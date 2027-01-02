import * as THREE from 'three';
import { buildCharacterModel, poseCharacter, setCharacterFlash } from './models.js';
import { createGuardVisual, createSilenceVisual, updateSilenceVisual } from './targets.js';

const CHAR_BADGE_COLORS = {
  kai: '#ea5b2b',
  chalky: '#2a9d8f',
  bang: '#3b82f6',
  dog: '#e59a24',
};

function createNameplateSprite(text, accentHex = '#2a9d8f') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Comic pill with dark ink outline + shadow
  const x = 14;
  const y = 10;
  const w = 292;
  const h = 50;
  const r = 24;

  const drawRoundRect = (ox, oy) => {
    ctx.beginPath();
    ctx.moveTo(x + r + ox, y + oy);
    ctx.lineTo(x + w - r + ox, y + oy);
    ctx.quadraticCurveTo(x + w + ox, y + oy, x + w + ox, y + r + oy);
    ctx.lineTo(x + w + ox, y + h - r + oy);
    ctx.quadraticCurveTo(x + w + ox, y + h + oy, x + w - r + ox, y + h + oy);
    ctx.lineTo(x + r + ox, y + h + oy);
    ctx.quadraticCurveTo(x + ox, y + h + oy, x + ox, y + h - r + oy);
    ctx.lineTo(x + ox, y + r + oy);
    ctx.quadraticCurveTo(x + ox, y + oy, x + r + ox, y + oy);
    ctx.closePath();
  };

  ctx.fillStyle = '#22262c';
  drawRoundRect(4, 4);
  ctx.fill();

  ctx.fillStyle = '#faf4e6';
  drawRoundRect(0, 0);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#22262c';
  ctx.stroke();

  // Accent player dot on left
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(42, 35, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#22262c';
  ctx.stroke();

  // Nickname text
  ctx.fillStyle = '#22262c';
  ctx.font = '900 26px "Noto Sans TC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 172, 36, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.38, 0.33, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function createStormSwirl() {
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
  swirlGroup.visible = false;
  return swirlGroup;
}

/**
 * Manages 3D representations of remote human players inside the shared classroom.
 * Each remote player is registered directly in TargetManager.targets with `isRemotePlayer: true`
 * so every weapon/skill hit check works natively, WITHOUT a knockdown/KO system.
 */
export class RemotePlayerManager {
  constructor(scene, targetManager) {
    this.scene = scene;
    this.targets = targetManager;
    this.players = new Map(); // peerId -> remote record
  }

  getCount() {
    return this.players.size;
  }

  _buildVisualBundle(charKind, name) {
    const safeKind = ['kai', 'chalky', 'bang', 'dog'].includes(charKind) ? charKind : 'kai';
    const model = buildCharacterModel(safeKind, 0);
    const isDog = safeKind === 'dog';

    const bodyPivot = new THREE.Group();
    bodyPivot.add(model.root);

    // Generous raycast capsule / box matching player models
    const proxyGeo = isDog
      ? new THREE.BoxGeometry(0.56, 0.76, 1.0)
      : new THREE.CapsuleGeometry(0.34, model.height - 0.56, 4, 8);
    const cardMesh = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
    cardMesh.position.y = isDog ? 0.42 : model.height / 2;
    bodyPivot.add(cardMesh);

    const markOutline = new THREE.Mesh(
      isDog ? new THREE.BoxGeometry(0.66, 0.88, 1.14) : new THREE.BoxGeometry(0.82, model.height + 0.16, 0.66),
      new THREE.MeshBasicMaterial({
        color: 0xffe66d,
        wireframe: true,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      })
    );
    markOutline.position.y = isDog ? 0.44 : model.height / 2;
    markOutline.renderOrder = 20;
    markOutline.visible = false;
    bodyPivot.add(markOutline);

    const guardMesh = createGuardVisual(safeKind, model);
    const silenceMesh = createSilenceVisual(model);
    const stormSwirl = createStormSwirl();

    const nameplate = createNameplateSprite(name, CHAR_BADGE_COLORS[safeKind]);
    nameplate.position.set(0, model.height + 0.46, 0);

    return {
      charKind: safeKind,
      model,
      bodyPivot,
      cardMesh,
      markOutline,
      guardMesh,
      silenceMesh,
      stormSwirl,
      nameplate,
    };
  }

  _disposeVisualBundle(bundle) {
    if (!bundle) return;
    if (bundle.nameplate?.material?.map) {
      bundle.nameplate.material.map.dispose();
      bundle.nameplate.material.dispose();
    }
  }

  upsertState(msg) {
    const peerId = msg.from;
    if (!peerId) return;
    const now = performance.now() / 1000;
    const charKind = ['kai', 'chalky', 'bang', 'dog'].includes(msg.char) ? msg.char : 'kai';
    const displayName = String(msg.name || '同學').slice(0, 12);

    let rp = this.players.get(peerId);
    if (!rp) {
      const pivot = new THREE.Group();
      pivot.position.set(msg.x ?? 0, msg.y ?? 0, msg.z ?? 5);
      pivot.rotation.y = msg.yaw ?? Math.PI;
      const bundle = this._buildVisualBundle(charKind, displayName);
      pivot.add(
        bundle.bodyPivot,
        bundle.guardMesh,
        bundle.silenceMesh,
        bundle.stormSwirl,
        bundle.nameplate
      );
      this.scene.add(pivot);

      const targetObj = {
        id: `remote:${peerId}`,
        peerId,
        isRemotePlayer: true,
        kind: 'character',
        charKind: bundle.charKind,
        name: displayName,
        tagOutLine: `${displayName} 被點到了！`,
        isChalkyTarget: bundle.charKind === 'chalky',
        pivot,
        bodyPivot: bundle.bodyPivot,
        boardPivot: bundle.bodyPivot,
        model: bundle.model,
        cardMesh: bundle.cardMesh,
        markOutline: bundle.markOutline,
        guardTimer: 0,
        guardKind: null,
        guardMesh: bundle.guardMesh,
        silenceTimer: 0,
        silenceMesh: bundle.silenceMesh,
        lastGuardMsgAt: -9,
        maxVibe: 100,
        vibe: 100,
        hitRadius: bundle.model.hitRadius + 0.06,
        downTimer: 0, // Always 0: no knockdown system!
        markTimer: 0,
        flashTimer: 0,
        points: 100,
      };
      bundle.cardMesh.userData.target = targetObj;
      this.targets.targets.push(targetObj);

      const stormRing = new THREE.Mesh(
        new THREE.RingGeometry(4.34, 4.58, 48),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      stormRing.rotation.x = -Math.PI / 2;
      stormRing.position.set(msg.x ?? 0, 0.06, msg.z ?? 5);
      stormRing.visible = false;
      this.scene.add(stormRing);

      rp = {
        peerId,
        name: displayName,
        bundle,
        target: targetObj,
        stormRing,
        stormCenter: Array.isArray(msg.stormCenter) ? msg.stormCenter : null,
        goalPos: new THREE.Vector3(msg.x ?? 0, msg.y ?? 0, msg.z ?? 5),
        goalYaw: msg.yaw ?? Math.PI,
        goalPitch: typeof msg.pitch === 'number' ? msg.pitch : 0,
        curPitch: typeof msg.pitch === 'number' ? msg.pitch : 0,
        walkSpeed: msg.speed ?? 0,
        charge: typeof msg.charge === 'number' ? msg.charge : 0,
        action: typeof msg.action === 'string' ? msg.action : null,
        actionP: typeof msg.actionP === 'number' ? msg.actionP : -1,
        fxAction: null,
        fxActionT: 0,
        fxActionDur: 0,
        pounce: Boolean(msg.pounce),
        storm: Boolean(msg.storm),
        guard: msg.guard || null,
        silenced: Boolean(msg.silenced),
        marked: Boolean(msg.marked),
        hitFlash: Boolean(msg.hitFlash),
        throwP: typeof msg.throwP === 'number' ? msg.throwP : -1,
        flashOn: false,
        phase: Math.random() * Math.PI * 2,
        lastSeenAt: now,
      };
      this.players.set(peerId, rp);
      return;
    }

    rp.lastSeenAt = now;
    rp.goalPos.set(msg.x ?? rp.goalPos.x, msg.y ?? rp.goalPos.y, msg.z ?? rp.goalPos.z);
    if (typeof msg.yaw === 'number') rp.goalYaw = msg.yaw;
    if (typeof msg.pitch === 'number') rp.goalPitch = msg.pitch;
    rp.walkSpeed = msg.speed ?? 0;
    rp.charge = typeof msg.charge === 'number' ? msg.charge : 0;
    rp.action = typeof msg.action === 'string' ? msg.action : null;
    rp.actionP = typeof msg.actionP === 'number' ? msg.actionP : -1;
    rp.pounce = Boolean(msg.pounce);
    rp.storm = Boolean(msg.storm);
    rp.stormCenter = Array.isArray(msg.stormCenter) ? msg.stormCenter : null;
    rp.guard = msg.guard || null;
    rp.silenced = Boolean(msg.silenced);
    rp.marked = Boolean(msg.marked);
    rp.hitFlash = Boolean(msg.hitFlash);
    rp.throwP = typeof msg.throwP === 'number' ? msg.throwP : -1;

    // Rebuild avatar if remote player switched character or changed nickname
    if (charKind !== rp.bundle.charKind || displayName !== rp.name) {
      const old = rp.bundle;
      rp.target.pivot.remove(
        old.bodyPivot,
        old.guardMesh,
        old.silenceMesh,
        old.stormSwirl,
        old.nameplate
      );
      this._disposeVisualBundle(old);

      const next = this._buildVisualBundle(charKind, displayName);
      rp.bundle = next;
      rp.name = displayName;
      rp.target.charKind = next.charKind;
      rp.target.name = displayName;
      rp.target.tagOutLine = `${displayName} 被點到了！`;
      rp.target.isChalkyTarget = next.charKind === 'chalky';
      rp.target.bodyPivot = next.bodyPivot;
      rp.target.boardPivot = next.bodyPivot;
      rp.target.model = next.model;
      rp.target.cardMesh = next.cardMesh;
      rp.target.markOutline = next.markOutline;
      rp.target.guardMesh = next.guardMesh;
      rp.target.silenceMesh = next.silenceMesh;
      rp.target.hitRadius = next.model.hitRadius + 0.06;
      next.cardMesh.userData.target = rp.target;
      rp.target.pivot.add(
        next.bodyPivot,
        next.guardMesh,
        next.silenceMesh,
        next.stormSwirl,
        next.nameplate
      );
    }
  }

  triggerActionFromFx(peerId, fxKind) {
    const rp = this.players.get(peerId);
    if (!rp || !fxKind) return;
    if (fxKind === 'dog_pounce') {
      // dog_pounce FX is sent on LANDING -> immediately end airborne pounce pose!
      rp.pounce = false;
      if (rp.fxAction === 'pounce') rp.fxAction = null;
      return;
    }
    const map = {
      rubber: { action: 'primary', dur: 0.26 },
      rubber_burst: { action: 'fan', dur: 0.5 },
      megaball: { action: 'megaball', dur: 0.62 },
      chalk: { action: 'primary', dur: 0.31 },
      eraser: { action: 'eraser', dur: 0.62 },
      barrier: { action: 'barrier', dur: 0.55 },
      chalky_ult: { action: 'smoke_ult', dur: 0.68 },
      beam: { action: 'primary', dur: 0.21 },
      ult_beam: { action: 'paper_plane', dur: 0.65 },
      dog_lick: { action: 'primary', dur: 0.24 },
      dog_tail: { action: 'tailwhip', dur: 0.55 },
    };
    const spec = map[fxKind];
    if (!spec) return;
    rp.fxAction = spec.action;
    rp.fxActionT = 0;
    rp.fxActionDur = spec.dur;
  }

  removePlayer(peerId) {
    const rp = this.players.get(peerId);
    if (!rp) return;
    this.scene.remove(rp.target.pivot);
    if (rp.stormRing) this.scene.remove(rp.stormRing);
    this._disposeVisualBundle(rp.bundle);
    const idx = this.targets.targets.indexOf(rp.target);
    if (idx !== -1) this.targets.targets.splice(idx, 1);
    this.players.delete(peerId);
  }

  clearAll() {
    for (const id of [...this.players.keys()]) {
      this.removePlayer(id);
    }
  }

  update(dt, elapsed) {
    const now = performance.now() / 1000;
    const kPos = 1 - Math.exp(-dt * 15);
    const kYaw = 1 - Math.exp(-dt * 16);

    for (const [id, rp] of [...this.players.entries()]) {
      if (now - rp.lastSeenAt > 7.0) {
        this.removePlayer(id);
        continue;
      }

      const t = rp.target;
      const b = rp.bundle;

      // Smooth position, yaw & head pitch interpolation (fast Y settle on landing!)
      t.pivot.position.x += (rp.goalPos.x - t.pivot.position.x) * kPos;
      t.pivot.position.z += (rp.goalPos.z - t.pivot.position.z) * kPos;
      const kY = rp.goalPos.y <= 0.05 && !rp.pounce ? Math.min(1, 1 - Math.exp(-dt * 36)) : kPos;
      t.pivot.position.y += (rp.goalPos.y - t.pivot.position.y) * kY;
      let diff = rp.goalYaw - t.pivot.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      t.pivot.rotation.y += diff * kYaw;
      rp.curPitch += (rp.goalPitch - rp.curPitch) * kYaw;

      // Guard visual & hit-check state (Kai front-only Cradle or Bang Air Shield)
      t.guardKind = rp.guard === 'cradle' || rp.guard === 'shield' ? rp.guard : null;
      t.guardTimer = t.guardKind ? 1.0 : 0;
      b.guardMesh.visible = Boolean(t.guardKind);
      if (t.guardKind) {
        b.guardMesh.rotation.z = b.guardMesh.userData.spin ? elapsed * 1.5 : 0;
        b.guardMesh.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.02);
      }

      // Silence status visual (combine remote self-reported silence & local feedback timer)
      if (t.silenceTimer > 0) t.silenceTimer = Math.max(0, t.silenceTimer - dt);
      const showSilence = rp.silenced || t.silenceTimer > 0;
      b.silenceMesh.visible = showSilence;
      if (showSilence) {
        updateSilenceVisual(b.silenceMesh, elapsed);
      }

      // Chalk mark outline (visible through chalk smoke!)
      if (t.markTimer > 0) t.markTimer = Math.max(0, t.markTimer - dt);
      b.markOutline.visible = rp.marked || t.markTimer > 0;

      // Dog Storm swirling rings + floor arena circle
      b.stormSwirl.visible = Boolean(rp.storm);
      if (rp.storm) {
        b.stormSwirl.rotation.y += dt * 18;
      }
      if (rp.stormRing) {
        rp.stormRing.visible = Boolean(rp.storm && rp.stormCenter);
        if (rp.stormRing.visible) {
          rp.stormRing.position.set(rp.stormCenter[0], 0.06, rp.stormCenter[1]);
          rp.stormRing.material.opacity = 0.52 + Math.sin(elapsed * 8) * 0.22;
        }
      }

      // Hit flash feedback (NO knockdown!)
      if (t.flashTimer > 0) t.flashTimer = Math.max(0, t.flashTimer - dt);
      const flashOn = rp.hitFlash || t.flashTimer > 0;
      if (flashOn !== rp.flashOn) {
        rp.flashOn = flashOn;
        setCharacterFlash(b.model, flashOn);
      }

      // Always upright — no knockdown system!
      t.downTimer = 0;
      t.vibe = t.maxVibe;

      // Advance FX-triggered local playback timer for snappy cast animations
      let activeAction = rp.storm ? 'storm' : rp.action;
      let activeActionP = rp.storm ? 0.5 : rp.actionP;
      if (rp.fxAction) {
        rp.fxActionT += dt;
        if (rp.fxActionT >= rp.fxActionDur) {
          rp.fxAction = null;
        } else if (!activeAction || activeAction === 'primary') {
          activeAction = rp.fxAction;
          activeActionP = Math.min(1, rp.fxActionT / Math.max(0.05, rp.fxActionDur));
        }
      }

      const walkAmt = rp.storm ? 1 : Math.min(1, rp.walkSpeed / 4.2);
      poseCharacter(b.model, {
        dt,
        time: elapsed,
        phase: rp.phase,
        walk: walkAmt,
        pitch: rp.curPitch,
        charge: rp.charge,
        action: activeAction,
        actionP: activeActionP,
        throwP: rp.throwP,
        guard: t.guardKind,
        pounce: rp.pounce || rp.storm,
        silenced: showSilence,
        flinch: flashOn ? 0.9 : 0,
        down: false,
      });
    }
  }
}
