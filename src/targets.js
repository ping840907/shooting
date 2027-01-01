import * as THREE from 'three';
import { buildCharacterModel, poseCharacter, setCharacterFlash, setCharacterTagged } from './models.js';

const THROW_DURATION = 0.6;

// 標靶角色會隨機使用「自己角色」的普攻與技能（不含絕招），頻率偏低。
// 防禦類技能（翻花繩／粉筆結界／空氣盾／接招）期間，玩家打到他會被擋下。
const ENEMY_MOVESETS = {
  kai: [
    { id: 'primary', w: 5, dur: 0.6 },
    { id: 'fan', w: 2, dur: 0.8, cd: 14 }, // 木尺五連發
    { id: 'cradle', w: 2, dur: 2.6, cd: 16 }, // 翻花繩反彈
  ],
  chalky: [
    { id: 'primary', w: 5, dur: 0.6 },
    { id: 'eraser', w: 2, dur: 0.75, cd: 14 }, // 拍板擦煙幕
    { id: 'barrier', w: 2, dur: 2.6, cd: 16 }, // 粉筆結界
  ],
  bang: [
    { id: 'primary', w: 5, dur: 0.6 },
    { id: 'rapid', w: 2, dur: 1.35, cd: 14 }, // 雙指噠噠噠
    { id: 'shield', w: 2, dur: 2.6, cd: 16 }, // 我有防護罩
  ],
  dog: [
    { id: 'primary', w: 4, dur: 0.6 },
    { id: 'pounce', w: 2, dur: 1.2, cd: 14, minDist: 3, maxDist: 11 }, // 飛身撲擊
    { id: 'catch', w: 2, dur: 2.6, cd: 16 }, // 接招狂舔
  ],
};
const GUARD_IDS = { cradle: 'cradle', barrier: 'barrier', shield: 'shield', catch: 'catch' };
const GUARD_TEXT = {
  cradle: '翻花繩彈開！',
  barrier: '粉筆結界擋下！',
  shield: '空氣盾擋下！',
  catch: '被一口接住了！',
};
const PRIMARY_SHOT = { kai: 'band', chalky: 'chalk', bang: 'finger', dog: 'heart' };
const PUFF_GEO = new THREE.SphereGeometry(0.3, 8, 6);

function createGuardVisual(kind, model) {
  const g = new THREE.Group();
  if (kind === 'kai') {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff8c1a });
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 6, 28), mat);
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 6, 28), mat);
    b.scale.set(1, 0.55, 1);
    b.rotation.z = Math.PI / 4;
    const c = b.clone();
    c.rotation.z = -Math.PI / 4;
    g.add(a, b, c);
    g.position.set(0, model.centerY + 0.05, 0.6);
    g.userData.spin = true;
  } else if (kind === 'chalky') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.3, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xfff6c9, transparent: true, opacity: 0.3, depthWrite: false })
    );
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(wall.geometry),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    g.add(wall, frame);
    g.position.set(0, 0.7, 1.0);
  } else if (kind === 'bang') {
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x7cd4ff, transparent: true, opacity: 0.22, depthWrite: false })
    );
    g.add(bubble);
    g.position.set(0, model.centerY, 0);
  } else {
    const ring = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9aa2, transparent: true, opacity: 0.24, depthWrite: false })
    );
    g.add(ring);
    g.position.set(0, 0.55, 0.45);
  }
  g.visible = false;
  return g;
}

// 10 位同學角色靶：每位都是四位主角之一的「分身」，帶有基礎動作（待機／踱步／投擲／受擊／倒下）
const CLASSMATE_ROSTER = [
  { kind: 'kai', variant: 0, name: '橡皮筋小凱', line: '算你贏啦！' },
  { kind: 'chalky', variant: 0, name: '值日生小粉', line: '霧裡不算啦！' },
  { kind: 'bang', variant: 0, name: '指槍小翔', line: '我的右手...暴走了！' },
  { kind: 'dog', variant: 0, name: '校狗小黃', line: '汪！被點到了！' },
  { kind: 'kai', variant: 1, name: '彈弓阿豪', line: '哎呀犯規！' },
  { kind: 'chalky', variant: 1, name: '黑板小美', line: '煙這麼大輸一半！' },
  { kind: 'bang', variant: 1, name: '暗黑小宇', line: '好準喔！' },
  { kind: 'dog', variant: 1, name: '隔壁班小黑黃', line: '嗚汪～投降！' },
  { kind: 'kai', variant: 2, name: '尺尺小傑', line: '被點到了！' },
  { kind: 'bang', variant: 0, name: '影分身小翔', line: '這不是我的極限！' },
];

const AIRPLANE_PALETTES = [
  { body: 0x1d4ed8, stripe: 0xffd166, keel: 0x1e3a8a, trim: 0x0f172a }, // Cobalt Blue + Gold
  { body: 0xdc2626, stripe: 0xffd166, keel: 0x991b1b, trim: 0x1f2937 }, // Crimson Red + Gold
  { body: 0x0f766e, stripe: 0xff924c, keel: 0x134e4a, trim: 0x0f172a }, // Deep Teal + Coral
];

function createPaperAirplaneMesh(palette = AIRPLANE_PALETTES[0]) {
  const group = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({ color: palette.body, side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshToonMaterial({ color: palette.stripe, side: THREE.DoubleSide });
  const keelMat = new THREE.MeshToonMaterial({ color: palette.keel, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshBasicMaterial({ color: palette.trim });

  // Built with sharp nose tip at +Z (+0.66) and wide delta tail at -Z (-0.42)
  // so Object3D.lookAt(nextPos) always points the nose strictly forward!
  const wingGeo = new THREE.BufferGeometry();
  const vertices = new Float32Array([
    // Left wing
    0, 0, 0.66,
    -0.5, 0.05, -0.42,
    0, -0.02, -0.3,
    // Right wing
    0, 0, 0.66,
    0, -0.02, -0.3,
    0.5, 0.05, -0.42,
  ]);
  wingGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  wingGeo.computeVertexNormals();
  const wingMesh = new THREE.Mesh(wingGeo, mat);
  group.add(wingMesh);

  // Under-belly keel fin (high contrast when viewed from below!)
  const keelGeo = new THREE.BufferGeometry();
  const keelVerts = new Float32Array([
    0, 0, 0.66,
    0, -0.2, -0.28,
    0, -0.02, -0.3,
  ]);
  keelGeo.setAttribute('position', new THREE.BufferAttribute(keelVerts, 3));
  keelGeo.computeVertexNormals();
  const keelMesh = new THREE.Mesh(keelGeo, keelMat);
  group.add(keelMesh);

  // Bold center racing stripe along spine (visible from both top and bottom)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.68), stripeMat);
  stripe.position.set(0, 0.012, 0.06);
  group.add(stripe);

  // Bright nose tip cone so flight direction is unmistakable
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), stripeMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 0.58);
  group.add(nose);

  // High-contrast dark ink leading-edge rails aligned exactly along the delta wings
  const addEdge = (a, b) => {
    const dir = b.clone().sub(a);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dir.length(), 6), trimMat);
    rail.position.copy(a).add(b).multiplyScalar(0.5);
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(rail);
  };
  const nosePt = new THREE.Vector3(0, 0, 0.66);
  addEdge(nosePt, new THREE.Vector3(-0.5, 0.05, -0.42));
  addEdge(nosePt, new THREE.Vector3(0.5, 0.05, -0.42));

  return group;
}

export class TargetManager {
  constructor(scene, onPaperWadHitPlayer) {
    this.scene = scene;
    this.onPaperWadHitPlayer = onPaperWadHitPlayer;
    this.targets = [];
    this.paperWads = [];
    this.puffs = [];
    this.onGuardBlock = null;

    this._spawnClassmates();
    this._spawnPaperAirplanes();
  }

  _spawnClassmates() {
    const spots = [
      // Front chalkboard / podium zone
      { x: -4.2, z: -11.4, baseY: 0, swayAmp: 0.55, swaySpeed: 1.15 },
      { x: 0.0, z: -11.8, baseY: 0, swayAmp: 0.75, swaySpeed: 1.0 },
      { x: 3.4, z: -11.65, baseY: 1.05, swayAmp: 0.3, swaySpeed: 1.35 }, // standing on the podium
      // Mid-front desk rows
      { x: -6.4, z: -7.0, baseY: 0, swayAmp: 0.42, swaySpeed: 1.35 },
      { x: -2.2, z: -6.6, baseY: 0, swayAmp: 0.52, swaySpeed: 1.2 },
      { x: 6.4, z: -6.8, baseY: 0, swayAmp: 0.42, swaySpeed: 1.25 },
      // Mid-center & flanks (great for both ranged shots and dog flanking!)
      { x: 2.2, z: -2.8, baseY: 0, swayAmp: 0.55, swaySpeed: 1.1 },
      { x: -6.4, z: -2.8, baseY: 0, swayAmp: 0.45, swaySpeed: 1.4 },
      // Near-mid aisles (quick dog melee test targets & close cover!)
      { x: -2.2, z: 1.4, baseY: 0, swayAmp: 0.38, swaySpeed: 1.3 },
      { x: 6.4, z: 1.4, baseY: 0, swayAmp: 0.4, swaySpeed: 1.2 },
    ];

    spots.forEach((spot, idx) => {
      const style = CLASSMATE_ROSTER[idx % CLASSMATE_ROSTER.length];
      const model = buildCharacterModel(style.kind, style.variant);

      const pivot = new THREE.Group();
      pivot.position.set(spot.x, spot.baseY, spot.z);
      pivot.rotation.y = 0;

      // Body pivot: falls over when tagged out
      const bodyPivot = new THREE.Group();
      pivot.add(bodyPivot);
      bodyPivot.add(model.root);

      // Invisible hit proxy (generous capsule / box) that raycasts against the whole character
      const isDog = style.kind === 'dog';
      const proxyGeo = isDog
        ? new THREE.BoxGeometry(0.5, 0.7, 0.95)
        : new THREE.CapsuleGeometry(0.3, model.height - 0.6, 4, 8);
      const cardMesh = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
      cardMesh.position.y = isDog ? 0.4 : model.height / 2;
      bodyPivot.add(cardMesh);

      // Chalk-mark glowing outline frame (visible even through chalk smoke!)
      const markOutline = new THREE.Mesh(
        isDog ? new THREE.BoxGeometry(0.62, 0.85, 1.1) : new THREE.BoxGeometry(0.78, model.height + 0.14, 0.62),
        new THREE.MeshBasicMaterial({
          color: 0xffe66d,
          wireframe: true,
          depthTest: false,
          transparent: true,
          opacity: 0.95,
        })
      );
      markOutline.position.y = isDog ? 0.42 : model.height / 2;
      markOutline.renderOrder = 20;
      markOutline.visible = false;
      bodyPivot.add(markOutline);

      // Vibe bar floating above head (always faces the player along with the pivot yaw)
      const barY = model.height + 0.3;
      const barBg = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.1),
        new THREE.MeshBasicMaterial({ color: 0x22262c, side: THREE.DoubleSide })
      );
      barBg.position.set(0, barY, 0);
      pivot.add(barBg);

      const barFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.06),
        new THREE.MeshBasicMaterial({ color: 0x52b788, side: THREE.DoubleSide })
      );
      barFill.position.set(0, barY, 0.01);
      pivot.add(barFill);

      const guardMesh = createGuardVisual(style.kind, model);
      pivot.add(guardMesh);

      this.scene.add(pivot);

      const targetObj = {
        id: `classmate-${idx}`,
        kind: 'character',
        charKind: style.kind,
        name: style.name,
        tagOutLine: style.line,
        isChalkyTarget: style.kind === 'chalky',
        pivot,
        bodyPivot,
        boardPivot: bodyPivot,
        model,
        cardMesh,
        markOutline,
        barFill,
        baseX: spot.x,
        baseY: spot.baseY,
        baseZ: spot.z,
        swayAmp: spot.swayAmp,
        swaySpeed: spot.swaySpeed,
        swayClock: idx * 1.7,
        walkAmt: 0,
        action: null,
        skillCd: { fan: 0, cradle: 0, eraser: 0, barrier: 0, rapid: 0, shield: 0, pounce: 0, catch: 0 },
        guardTimer: 0,
        guardKind: null,
        guardMesh,
        lastGuardMsgAt: -9,
        offX: 0,
        offZ: 0,
        jumpY: 0,
        flashOn: false,
        phase: idx * 1.15,
        maxVibe: 100,
        vibe: 100,
        hitRadius: model.hitRadius,
        downTimer: 0,
        markTimer: 0,
        flashTimer: 0,
        throwCooldown: 5 + idx * 1.9,
        points: 100,
      };
      cardMesh.userData.target = targetObj;
      this.targets.push(targetObj);
    });
  }


  _spawnPaperAirplanes() {
    [
      { radiusX: 6.8, radiusZ: 5.0, centerZ: -4.8, height: 3.6, speed: 0.72, phase: 0 },
      { radiusX: 5.5, radiusZ: 4.2, centerZ: -7.5, height: 4.2, speed: -0.88, phase: 2.3 },
      { radiusX: 7.4, radiusZ: 4.6, centerZ: 0.2, height: 3.85, speed: 0.65, phase: 4.1 },
    ].forEach((cfg, idx) => {
      const plane = createPaperAirplaneMesh(AIRPLANE_PALETTES[idx % AIRPLANE_PALETTES.length]);
      plane.scale.setScalar(1.15);
      this.scene.add(plane);

      const markOutline = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 8, 8),
        new THREE.MeshBasicMaterial({
          color: 0x8ce0ff,
          wireframe: true,
          depthTest: false,
          transparent: true,
          opacity: 0.9,
        })
      );
      markOutline.renderOrder = 20;
      markOutline.visible = false;
      plane.add(markOutline);

      const targetObj = {
        id: `airplane-${idx}`,
        kind: 'airplane',
        name: '紙飛機',
        tagOutLine: '迫降啦！',
        pivot: plane,
        boardPivot: plane,
        cardMesh: plane.children[0],
        markOutline,
        cfg,
        maxVibe: 40,
        vibe: 40,
        hitRadius: 0.48,
        downTimer: 0,
        markTimer: 0,
        flashTimer: 0,
        points: 180,
      };
      plane.children.forEach((c) => {
        c.userData.target = targetObj;
      });
      this.targets.push(targetObj);
    });
  }

  getWorldCenter(target) {
    const pos = new THREE.Vector3();
    target.pivot.getWorldPosition(pos);
    if (target.kind === 'character') {
      pos.y += target.model.centerY;
    }
    return pos;
  }

  getRaycastMeshes() {
    const meshes = [];
    for (const t of this.targets) {
      if (t.downTimer > 0) continue;
      if (t.kind === 'character') {
        meshes.push(t.cardMesh);
      } else {
        meshes.push(...t.pivot.children.filter((c) => c !== t.markOutline));
      }
    }
    return meshes;
  }

  markTarget(target, duration = 7.5) {
    target.markTimer = Math.max(target.markTimer, duration);
    target.markOutline.visible = true;
  }

  markAll(duration = 8.5) {
    for (const t of this.targets) {
      if (t.downTimer <= 0) this.markTarget(t, duration);
    }
  }

  applyHit(target, amount, options = {}) {
    if (target.downTimer > 0) return { hit: false, taggedOut: false };

    // 標靶角色正在使用防禦技能：翻花繩／粉筆結界／空氣盾／接招 → 攻擊無效
    if (target.guardTimer > 0) {
      const now = performance.now() / 1000;
      if (this.onGuardBlock && now - target.lastGuardMsgAt > 0.35) {
        target.lastGuardMsgAt = now;
        this.onGuardBlock(target, this.getWorldCenter(target), GUARD_TEXT[target.guardKind]);
      }
      return { hit: false, taggedOut: false, guarded: true };
    }

    const bonus = target.markTimer > 0 ? 1.25 : 1;
    const denyMult = options.denyHalf ? 0.5 : 1;
    target.vibe = Math.max(0, target.vibe - amount * bonus * denyMult);
    target.flashTimer = 0.16;

    if (options.markDuration) {
      this.markTarget(target, options.markDuration);
    }

    if (target.kind === 'character') {
      const ratio = target.vibe / target.maxVibe;
      target.barFill.scale.x = Math.max(0.001, ratio);
      target.barFill.position.x = -(1 - ratio) * 0.35;
      target.barFill.material.color.setHex(ratio > 0.45 ? 0x52b788 : 0xf4a226);
    }

    if (target.vibe <= 0) {
      target.downTimer = target.kind === 'airplane' ? 4.0 : 4.2;
      if (target.kind === 'character') {
        setCharacterTagged(target.model, true);
      }
      const baseTagPts = Math.max(10, target.points + (options.tagOutBonus || 0));
      const pts = Math.max(1, Math.round(baseTagPts * denyMult));
      return {
        hit: true,
        taggedOut: true,
        points: pts,
        line: target.tagOutLine,
        deniedHalf: Boolean(options.denyHalf),
      };
    }

    const rawHitPts = options.hitScore != null ? options.hitScore : amount * 0.4;
    const pts = Math.max(1, Math.round(rawHitPts * denyMult));
    return {
      hit: true,
      taggedOut: false,
      points: pts,
      deniedHalf: Boolean(options.denyHalf),
    };
  }

  _spawnPaperWad(origin, playerPos, opts = {}) {
    let kind = opts.kind;
    if (!kind) {
      const roll = Math.random();
      kind = roll < 0.36 ? 'band' : roll < 0.7 ? 'chalk' : 'wad';
    }
    let mesh;
    let label;
    let speed;
    let grav = 4.2;
    let puff = false;

    if (kind === 'band') {
      mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.022, 8, 16),
        new THREE.MeshToonMaterial({ color: 0xf48c06 })
      );
      label = '橡皮筋';
      speed = 9;
    } else if (kind === 'chalk') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10),
        new THREE.MeshToonMaterial({ color: [0xff9aa2, 0xffe066, 0xffffff][Math.floor(Math.random() * 3)] })
      );
      label = '粉筆';
      speed = 8;
    } else if (kind === 'eraser') {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.05, 0.09),
        [0xd9b382, 0xd9b382, 0x2b2d42, 0xfffef5, 0xd9b382, 0xd9b382].map((c) => new THREE.MeshToonMaterial({ color: c }))
      );
      label = '板擦';
      speed = 6.8;
      puff = true;
    } else if (kind === 'finger') {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7cd4ff }));
      label = '手指子彈';
      speed = 15;
      grav = 0.8;
    } else if (kind === 'heart') {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshToonMaterial({ color: 0xff6b9d }));
      label = '愛心舔舔';
      speed = 7.5;
    } else {
      mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.12, 0),
        new THREE.MeshToonMaterial({ color: 0xfffef5 })
      );
      label = '紙團';
      speed = 6.6;
    }

    mesh.position.copy(origin);
    this.scene.add(mesh);

    const aim = playerPos.clone();
    const spread = opts.spread || 0;
    if (spread > 0) {
      aim.x += (Math.random() - 0.5) * spread * 2;
      aim.y += (Math.random() - 0.5) * spread;
      aim.z += (Math.random() - 0.5) * spread * 2;
    }
    const dir = aim.sub(origin);
    const dist = dir.length();
    dir.normalize();
    if (opts.yaw) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), opts.yaw);
    const travelTime = dist / speed;
    const vel = dir.multiplyScalar(speed);
    vel.y += 0.5 * grav * travelTime; // soft lob arc aimed at player

    this.paperWads.push({
      mesh,
      vel,
      label,
      grav,
      puff,
      life: 4.8,
      bounced: false,
    });
  }

  _spawnPuff(pos) {
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(
        PUFF_GEO,
        new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.7, depthWrite: false })
      );
      mesh.position.set(pos.x + (Math.random() - 0.5) * 0.5, Math.max(0.25, pos.y) + Math.random() * 0.3, pos.z + (Math.random() - 0.5) * 0.5);
      this.scene.add(mesh);
      this.puffs.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8),
        life: 1.0,
      });
    }
  }

  _fireAction(t, id, playerPos) {
    const origin = this._handWorldPos(t);
    if (id === 'primary') {
      this._spawnPaperWad(origin, playerPos, { kind: PRIMARY_SHOT[t.charKind] });
    } else if (id === 'fan') {
      [-0.36, -0.18, 0, 0.18, 0.36].forEach((yaw) => this._spawnPaperWad(origin, playerPos, { kind: 'band', yaw }));
    } else if (id === 'eraser') {
      this._spawnPaperWad(origin, playerPos, { kind: 'eraser' });
    } else if (id === 'rapid') {
      this._spawnPaperWad(origin, playerPos, { kind: 'finger', spread: 0.6 });
    }
  }

  /** 推進一個進行中的角色動作；回傳是否正在「撲擊衝刺」。 */
  _runAction(t, a, dt, playerPos) {
    let dashing = false;
    if (a.id === 'primary' || a.id === 'fan' || a.id === 'eraser') {
      if (!a.fired && a.t >= a.dur * 0.7) {
        a.fired = true;
        this._fireAction(t, a.id, playerPos);
      }
    } else if (a.id === 'rapid') {
      const due = a.t < 0.25 ? 0 : Math.min(4, Math.floor((a.t - 0.25) / 0.27) + 1);
      while (a.shots < due) {
        a.shots++;
        this._fireAction(t, 'rapid', playerPos);
      }
    } else if (a.id === 'pounce') {
      const dx = playerPos.x - t.pivot.position.x;
      const dz = playerPos.z - t.pivot.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (a.t >= 0.25 && a.t < 0.6) {
        dashing = true;
        if (dist > 1.8) {
          t.offX += (dx / dist) * 9 * dt;
          t.offZ += (dz / dist) * 9 * dt;
          const len = Math.hypot(t.offX, t.offZ);
          if (len > 4.5) {
            t.offX *= 4.5 / len;
            t.offZ *= 4.5 / len;
          }
        }
        t.jumpY = Math.sin(((a.t - 0.25) / 0.35) * Math.PI) * 0.4;
        if (!a.hit && dist <= 2.1) {
          a.hit = true;
          if (this.onPaperWadHitPlayer) this.onPaperWadHitPlayer('bonk', this._handWorldPos(t), '撲擊');
        }
      } else {
        t.jumpY = 0;
      }
    }
    return dashing;
  }

  /** 開發／測試用：強制指定某位標靶角色立刻施放某個招式。 */
  debugForceAction(index, id) {
    const t = this.targets[index];
    const o = t && ENEMY_MOVESETS[t.charKind]?.find((m) => m.id === id);
    if (!o) return false;
    t.downTimer = 0;
    t.action = { id: o.id, t: 0, dur: o.dur, fired: false, shots: 0, hit: false };
    return true;
  }

  _chooseAction(t, playerPos) {
    const dist = Math.hypot(playerPos.x - t.pivot.position.x, playerPos.z - t.pivot.position.z);
    const options = ENEMY_MOVESETS[t.charKind].filter(
      (o) =>
        (!o.cd || t.skillCd[o.id] <= 0) &&
        (o.minDist == null || dist >= o.minDist) &&
        (o.maxDist == null || dist <= o.maxDist)
    );
    let total = options.reduce((n, o) => n + o.w, 0);
    let roll = Math.random() * total;
    let pick = options[0];
    for (const o of options) {
      roll -= o.w;
      if (roll <= 0) {
        pick = o;
        break;
      }
    }
    if (pick.cd) t.skillCd[pick.id] = pick.cd;
    t.action = { id: pick.id, t: 0, dur: pick.dur, fired: false, shots: 0, hit: false };
  }

  /**
   * Prompts the nearest upright classmate character to fire a playful mock shot
   * so players testing Catch/Shield/Barrier in solo prototype immediately get a shot to intercept!
   */
  triggerPromptShot(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.kind !== 'character' || t.downTimer > 0 || t.action) continue;
      const pos = this.getWorldCenter(t);
      const d = pos.distanceTo(playerPos);
      if (d > 2.2 && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (best) this._startThrow(best);
  }

  _startThrow(t) {
    t.action = { id: 'primary', t: 0, dur: THROW_DURATION, fired: false, shots: 0, hit: false };
  }

  _handWorldPos(t) {
    const pos = new THREE.Vector3();
    t.model.rig.hand.getWorldPosition(pos);
    return pos;
  }

  update(
    dt,
    elapsed,
    playerPos,
    isPlaying,
    shieldActive,
    catchActive = false,
    cradleActive = false,
    colliders = [],
    checkBarrierHit = null
  ) {
    for (const t of this.targets) {
      if (t.markTimer > 0) {
        t.markTimer -= dt;
        t.markOutline.visible = t.markTimer > 0 && t.downTimer <= 0;
      }

      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
      }

      if (t.kind === 'character') {
        const m = t.model;
        const isDown = t.downTimer > 0;

        let dashing = false;
        if (isDown) {
          t.downTimer -= dt;
          t.action = null;
          t.offX *= Math.exp(-dt * 4);
          t.offZ *= Math.exp(-dt * 4);
          t.jumpY = 0;
          t.pivot.position.y = t.baseY;
          if (t.downTimer <= 0) {
            t.vibe = t.maxVibe;
            setCharacterTagged(m, false);
            t.barFill.scale.x = 1;
            t.barFill.position.x = 0;
            t.barFill.material.color.setHex(0x52b788);
          }
        } else {
          // 來回踱步（只在站立時累積時間，倒下再起身不會瞬移）
          t.swayClock += dt;
          const ang = t.swayClock * t.swaySpeed + t.phase;
          t.pivot.position.x = t.baseX + Math.sin(ang) * t.swayAmp + t.offX;
          t.pivot.position.z = t.baseZ + t.offZ;
          const vx = Math.abs(Math.cos(ang) * t.swaySpeed * t.swayAmp);

          // 轉身面向玩家
          const want = Math.atan2(playerPos.x - t.pivot.position.x, playerPos.z - t.pivot.position.z);
          let diff = want - t.pivot.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          t.pivot.rotation.y += diff * (1 - Math.exp(-dt * 6));

          for (const k of Object.keys(t.skillCd)) {
            if (t.skillCd[k] > 0) t.skillCd[k] -= dt;
          }

          let walkTarget = Math.min(1, vx / 0.7);
          if (t.action) {
            walkTarget = 0;
            t.action.t += dt;
            dashing = this._runAction(t, t.action, dt, playerPos);
            if (t.action.t >= t.action.dur) t.action = null;
          } else if (isPlaying) {
            t.throwCooldown -= dt;
            if (t.throwCooldown <= 0) {
              t.throwCooldown = 7 + Math.random() * 6;
              this._chooseAction(t, playerPos);
            }
          }

          if (!dashing) {
            // 撲擊後慢慢跳回原位
            const k = Math.exp(-dt * 2.5);
            t.offX *= k;
            t.offZ *= k;
            if (!t.action || t.action.id !== 'pounce') t.jumpY = 0;
            if (Math.hypot(t.offX, t.offZ) > 0.35) walkTarget = 1;
          }
          t.pivot.position.y = t.baseY + t.jumpY;
          t.walkAmt += (walkTarget - t.walkAmt) * (1 - Math.exp(-dt * 8));
        }

        // 防禦技能狀態（期間打到他會被擋下）與視覺效果
        const act = t.action;
        t.guardKind = act && GUARD_IDS[act.id] ? act.id : null;
        t.guardTimer = t.guardKind ? act.dur - act.t : 0;
        t.guardMesh.visible = Boolean(t.guardKind);
        if (t.guardKind) {
          t.guardMesh.rotation.z = t.guardMesh.userData.spin ? elapsed * 1.5 : 0;
          const pulse = 1 + Math.sin(elapsed * 8) * 0.03;
          t.guardMesh.scale.setScalar(pulse);
        }

        // 各種動作的姿勢參數
        let throwP = -1;
        if (act) {
          if (act.id === 'primary' || act.id === 'fan' || act.id === 'eraser') {
            throwP = Math.min(1, act.t / act.dur);
          } else if (act.id === 'rapid' && act.t > 0.15 && act.t < act.dur - 0.05) {
            throwP = ((act.t - 0.15) % 0.27) / 0.27;
          }
        }

        // 倒下／起身
        const kFall = 1 - Math.exp(-dt * 9);
        const body = t.bodyPivot;
        const axis = m.fallAxis;
        const other = axis === 'x' ? 'z' : 'x';
        body.rotation[axis] += ((isDown ? m.fallAngle : 0) - body.rotation[axis]) * kFall;
        body.rotation[other] += (0 - body.rotation[other]) * kFall;
        body.position.y += ((isDown ? m.downLift : 0) - body.position.y) * kFall;

        const flashOn = t.flashTimer > 0;
        if (flashOn !== t.flashOn) {
          t.flashOn = flashOn;
          setCharacterFlash(m, flashOn);
        }

        poseCharacter(m, {
          dt,
          time: elapsed,
          phase: t.phase,
          walk: t.walkAmt,
          throwP,
          guard: t.guardKind,
          pounce: dashing,
          flinch: Math.min(1, Math.max(0, t.flashTimer) / 0.16),
          down: isDown,
        });
      } else {
        if (t.downTimer > 0) {
          t.downTimer -= dt;
          t.pivot.position.y -= dt * 1.6;
          t.pivot.rotation.z += dt * 7;
          t.pivot.visible = t.downTimer > 1.8;
          if (t.downTimer <= 0) {
            t.vibe = t.maxVibe;
            t.pivot.visible = true;
            t.pivot.rotation.z = 0;
          }
        } else {
          // Reversed flight orbit; mesh nose is on +Z so lookAt(nextPos) flies strictly nose-first!
          const angle = -elapsed * t.cfg.speed + t.cfg.phase;
          const x = Math.cos(angle) * t.cfg.radiusX;
          const z = t.cfg.centerZ + Math.sin(angle) * t.cfg.radiusZ;
          const y = t.cfg.height + Math.sin(elapsed * 2.1 + t.cfg.phase) * 0.22;
          const nextAngle = angle - 0.08 * Math.sign(t.cfg.speed);
          const nextX = Math.cos(nextAngle) * t.cfg.radiusX;
          const nextZ = t.cfg.centerZ + Math.sin(nextAngle) * t.cfg.radiusZ;
          const nextY = t.cfg.height + Math.sin((elapsed + 0.08) * 2.1 + t.cfg.phase) * 0.22;
          t.pivot.position.set(x, y, z);
          t.pivot.lookAt(nextX, nextY, nextZ);
        }
      }
    }

    // Chalk-dust puffs left by enemy eraser throws
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(1 + (1 - p.life) * 1.6);
      p.mesh.material.opacity = Math.max(0, p.life) * 0.7;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.puffs.splice(i, 1);
      }
    }

    // Update incoming mock shots (rubber bands, chalk, paper wads)
    for (let i = this.paperWads.length - 1; i >= 0; i--) {
      const wad = this.paperWads[i];
      wad.life -= dt;
      wad.vel.y -= (wad.grav ?? 4.2) * dt;
      const prevWadPos = wad.mesh.position.clone();
      wad.mesh.position.addScaledVector(wad.vel, dt);
      wad.mesh.rotation.x += dt * 8;
      wad.mesh.rotation.y += dt * 6;

      // Nullify incoming shots hitting Chalky's Chalk Barrier
      if (checkBarrierHit) {
        const hitPt = checkBarrierHit(prevWadPos, wad.mesh.position, wad.label);
        if (hitPt) {
          wad.life = 0;
        }
      }

      // Block incoming shots behind tall classroom cover
      if (wad.life > 0) {
        for (const col of colliders) {
          if (col.isTall && col.box.containsPoint(wad.mesh.position)) {
            wad.life = 0;
            break;
          }
        }
      }

      const distToPlayer = wad.mesh.position.distanceTo(playerPos);
      if (wad.life > 0 && !wad.bounced) {
        if (cradleActive && distToPlayer < 2.65) {
          // Kai Cat's Cradle Reflect: intercept & sling back as a live reflected shot!
          if (this.onPaperWadHitPlayer) {
            this.onPaperWadHitPlayer('reflected', wad.mesh.position.clone(), wad.label);
          }
          wad.life = 0;
        } else if (catchActive && distToPlayer < 2.75) {
          // School Dog Mouth Catch: cleanly catch & nullify shot so it has zero effect!
          if (this.onPaperWadHitPlayer) {
            this.onPaperWadHitPlayer('caught', wad.mesh.position.clone(), wad.label);
          }
          wad.life = 0;
        } else if (shieldActive && distToPlayer < 1.35) {
          wad.bounced = true;
          wad.vel.multiplyScalar(-1.6);
          wad.vel.y = Math.abs(wad.vel.y) + 2.5;
          if (this.onPaperWadHitPlayer) {
            this.onPaperWadHitPlayer('blocked', wad.mesh.position.clone(), wad.label);
          }
        } else if (distToPlayer < 0.72) {
          if (this.onPaperWadHitPlayer) {
            this.onPaperWadHitPlayer('bonk', wad.mesh.position.clone(), wad.label);
          }
          wad.life = 0;
        }
      }

      if (wad.life <= 0 || wad.mesh.position.y < 0.05) {
        if (wad.puff) this._spawnPuff(wad.mesh.position);
        this.scene.remove(wad.mesh);
        this.paperWads.splice(i, 1);
      }
    }
  }
}
