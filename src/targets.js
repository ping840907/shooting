import * as THREE from 'three';
import { buildCharacterModel, poseCharacter, setCharacterFlash, setCharacterTagged } from './models.js';

const THROW_DURATION = 0.6;

// 標靶角色會隨機使用與玩家完全相同的普攻與技能（不含絕招），頻率偏低。
// 防禦類技能（翻花繩 3.2s／空氣盾 4.5s）期間，玩家攻擊會觸發對應反彈／彈開；
// 小粉的粉筆結界則直接透過 WeaponSystem 生成真實的 3m×2.2m 固定結界（5 秒）。
const ENEMY_MOVESETS = {
  kai: [
    { id: 'primary', w: 5, dur: 0.6 },
    { id: 'fan', w: 2, dur: 0.55, cd: 14 }, // 五指齊射（一口氣射出 5 發微散射彩虹橡皮筋）
    { id: 'cradle', w: 2, dur: 3.2, cd: 16 }, // 翻花繩反彈（3.2 秒，僅防禦正面）
  ],
  chalky: [
    { id: 'primary', w: 5, dur: 0.6 },
    { id: 'eraser', w: 2, dur: 0.75, cd: 15 }, // 拍板擦煙幕（真實 7 秒 3D 濃霧，帶自身不認帳）
    { id: 'barrier', w: 2, dur: 0.65, cd: 17 }, // 粉筆結界（真實 3m×2.2m 固定屏障 5 秒）
  ],
  bang: [
    { id: 'primary', w: 5, dur: 0.55 },
    { id: 'rapid', w: 2, dur: 3.2, cd: 16 }, // 雙指噠噠噠（3.2 秒雙手連發零延遲雷射）
    { id: 'shield', w: 2, dur: 4.5, cd: 17 }, // 我有防護罩（4.5 秒）
  ],
  dog: [
    { id: 'primary', w: 4, dur: 0.55, maxDist: 3.2 }, // 近戰口水舔（與玩家相同近距範圍）
    { id: 'pounce', w: 3, dur: 1.2, cd: 12, minDist: 2.2, maxDist: 14 }, // 飛身撲擊（含真實落地衝擊波）
    { id: 'tailwhip', w: 2, dur: 0.6, cd: 14, maxDist: 3.4 }, // 搖尾巴（較長近戰，掃中短暫封鎖技能與攻擊）
  ],
};
const GUARD_IDS = { cradle: 'cradle', shield: 'shield' };
const GUARD_TEXT = {
  cradle: '翻花繩反彈！',
  shield: '我有防護罩！',
};

export function createGuardVisual(kind, model) {
  const g = new THREE.Group();
  if (kind === 'kai') {
    // Non-spinning front-only curved Cat's Cradle shield facing +Z (±65° matching dot > 0.25)
    const arcRadius = 0.74;
    const halfArc = Math.PI * 0.36;
    const arcLen = halfArc * 2;
    const shieldH = 1.06;

    // 1) Translucent curved shield panel strictly in front of Kai
    const panel = new THREE.Mesh(
      new THREE.CylinderGeometry(arcRadius, arcRadius, shieldH, 18, 1, true, -halfArc, arcLen),
      new THREE.MeshBasicMaterial({
        color: 0xffa94d,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    g.add(panel);

    // 2) Top & bottom bright orange curved arc rims + left/right edge posts
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b, side: THREE.DoubleSide });
    const rimGeo = new THREE.CylinderGeometry(arcRadius + 0.01, arcRadius + 0.01, 0.045, 18, 1, true, -halfArc, arcLen);
    const rimTop = new THREE.Mesh(rimGeo, rimMat);
    rimTop.position.y = shieldH * 0.5 - 0.01;
    const rimBot = new THREE.Mesh(rimGeo, rimMat);
    rimBot.position.y = -shieldH * 0.5 + 0.01;
    g.add(rimTop, rimBot);

    const postGeo = new THREE.CylinderGeometry(0.022, 0.022, shieldH, 8);
    const edgeX = arcRadius * Math.sin(halfArc);
    const edgeZ = arcRadius * Math.cos(halfArc);
    const postL = new THREE.Mesh(postGeo, rimMat);
    postL.position.set(-edgeX, 0, edgeZ);
    const postR = new THREE.Mesh(postGeo, rimMat);
    postR.position.set(edgeX, 0, edgeZ);
    g.add(postL, postR);

    // 3) Crisscrossed Cat's Cradle rubber-band web stretched across the front arc
    const webR = arcRadius + 0.01;
    const arcPt = (theta, y) => new THREE.Vector3(webR * Math.sin(theta), y, webR * Math.cos(theta));
    const orangeMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const addBand = (pA, pB, mat) => {
      const dir = pB.clone().sub(pA);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, dir.length(), 6), mat);
      band.position.copy(pA).add(pB).multiplyScalar(0.5);
      band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      g.add(band);
    };

    const tEdge = Math.PI * 0.34;
    const tl = arcPt(-tEdge, 0.42);
    const tr = arcPt(tEdge, 0.42);
    const bl = arcPt(-tEdge, -0.42);
    const br = arcPt(tEdge, -0.42);
    const tc = arcPt(0, 0.44);
    const bc = arcPt(0, -0.44);
    const ml = arcPt(-tEdge * 0.52, 0);
    const mr = arcPt(tEdge * 0.52, 0);

    // Upper & lower horizontal cords + X diagonals + inner diamond
    addBand(tl, tr, orangeMat);
    addBand(bl, br, orangeMat);
    addBand(tl, br, goldMat);
    addBand(tr, bl, goldMat);
    addBand(tc, ml, orangeMat);
    addBand(tc, mr, orangeMat);
    addBand(bc, ml, orangeMat);
    addBand(bc, mr, orangeMat);
    addBand(ml, mr, goldMat);

    // 4) Ground directional sector arc highlighting the front-only defense zone
    const floorArc = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.86, 18, 1, -Math.PI / 2 - halfArc, arcLen),
      new THREE.MeshBasicMaterial({
        color: 0xff922b,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    floorArc.rotation.x = -Math.PI / 2;
    floorArc.position.y = -(model.centerY + 0.04) + 0.05;
    g.add(floorArc);

    g.position.set(0, model.centerY + 0.04, 0);
  } else if (kind === 'bang') {
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x7cd4ff, transparent: true, opacity: 0.24, depthWrite: false })
    );
    g.add(bubble);
    g.position.set(0, model.centerY, 0);
  }
  g.visible = false;
  return g;
}

// 10 位同學角色靶：每位都是四位主角之一的「分身」，帶有基礎動作（待機／踱步／投擲／受擊／倒下）
let _silenceBadgeTexture = null;
function getSilenceBadgeTexture() {
  if (_silenceBadgeTexture) return _silenceBadgeTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const x = 10;
  const y = 8;
  const w = 236;
  const h = 50;
  const r = 24;
  const roundRect = (ox, oy) => {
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

  ctx.fillStyle = '#1f1033';
  roundRect(4, 4);
  ctx.fill();

  ctx.fillStyle = '#9333ea';
  roundRect(0, 0);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fde047';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Noto Sans TC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🚫 封技中！', 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _silenceBadgeTexture = tex;
  return tex;
}

export function createSilenceVisual(model) {
  const group = new THREE.Group();
  const h = model.height;

  // 1) Rotating purple prohibition halo + slash + 3 orbiting dizzy stars right above head
  const halo = new THREE.Group();
  halo.position.set(0, h + 0.14, 0);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.94 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  halo.add(ring);

  const slash = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.055, 0.055),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  slash.rotation.y = Math.PI / 4;
  halo.add(slash);

  const starGeo = new THREE.OctahedronGeometry(0.085, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(Math.cos(a) * 0.56, 0.04, Math.sin(a) * 0.56);
    halo.add(star);
  }
  group.add(halo);

  // 2) Sweeping purple lock aura around body
  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.032, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.78 })
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.set(0, h * 0.5, 0);
  group.add(auraRing);

  // 3) Always-readable comic sprite badge above nameplate/HP bar
  const badge = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSilenceBadgeTexture(),
      transparent: true,
      depthTest: false,
    })
  );
  badge.scale.set(1.28, 0.36, 1);
  badge.position.set(0, h + 0.84, 0);
  badge.renderOrder = 28;
  group.add(badge);

  group.userData = { halo, auraRing, badge, baseHeight: h };
  group.visible = false;
  return group;
}

export function updateSilenceVisual(silenceGroup, elapsed) {
  if (!silenceGroup || !silenceGroup.visible) return;
  const { halo, auraRing, badge, baseHeight } = silenceGroup.userData || {};
  if (halo) {
    halo.rotation.y = elapsed * 4.8;
    halo.position.y = baseHeight + 0.14 + Math.sin(elapsed * 7) * 0.04;
  }
  if (auraRing) {
    const sweep = 0.5 + 0.5 * Math.sin(elapsed * 6.5);
    auraRing.position.y = 0.2 + sweep * (baseHeight * 0.78);
    auraRing.rotation.z = -elapsed * 3.5;
    const s = 0.92 + Math.sin(elapsed * 10) * 0.12;
    auraRing.scale.set(s, s, 1);
  }
  if (badge) {
    const pop = 1 + Math.sin(elapsed * 9) * 0.08;
    badge.scale.set(1.28 * pop, 0.36 * pop, 1);
    badge.position.y = baseHeight + 0.84 + Math.sin(elapsed * 5.5) * 0.04;
  }
}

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
    this.weaponSystem = null;
    this.targets = [];
    this.onGuardBlock = null;
    this.npcsEnabled = true;

    this._spawnClassmates();
    this._spawnPaperAirplanes();
  }

  setWeaponSystem(weaponSystem) {
    this.weaponSystem = weaponSystem;
  }

  isTargetActive(t) {
    if (!t || t.downTimer > 0) return false;
    if (!t.isRemotePlayer && !this.npcsEnabled) return false;
    return true;
  }

  setNpcEnabled(enabled) {
    this.npcsEnabled = Boolean(enabled);
    for (const t of this.targets) {
      if (t.isRemotePlayer) continue;
      t.pivot.visible = this.npcsEnabled;
      if (!this.npcsEnabled) {
        t.action = null;
        t.guardKind = null;
        t.guardTimer = 0;
        t.silenceTimer = 0;
        t.markTimer = 0;
        if (t.guardMesh) t.guardMesh.visible = false;
        if (t.silenceMesh) t.silenceMesh.visible = false;
        if (t.markOutline) t.markOutline.visible = false;
      }
    }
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

      // Silence / skill-lock status visual (shown when hit by Dog's Tail Whip)
      const silenceMesh = createSilenceVisual(model);
      pivot.add(silenceMesh);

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
        skillCd: { fan: 0, cradle: 0, eraser: 0, barrier: 0, rapid: 0, shield: 0, pounce: 0, tailwhip: 0 },
        guardTimer: 0,
        guardKind: null,
        guardMesh,
        silenceTimer: 0,
        silenceMesh,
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
      if (!this.isTargetActive(t)) continue;
      if (t.kind === 'character') {
        meshes.push(t.cardMesh);
      } else {
        meshes.push(...t.pivot.children.filter((c) => c !== t.markOutline));
      }
    }
    return meshes;
  }

  markTarget(target, duration = 7.5) {
    if (!this.isTargetActive(target)) return;
    target.markTimer = Math.max(target.markTimer, duration);
    target.markOutline.visible = true;
  }

  markAll(duration = 8.5) {
    for (const t of this.targets) {
      if (this.isTargetActive(t)) this.markTarget(t, duration);
    }
  }

  applyHit(target, amount, options = {}) {
    if (!this.isTargetActive(target)) return { hit: false, taggedOut: false };

    // 標靶角色正在使用防禦技能：翻花繩（僅正面）／空氣盾 → 攻擊無效
    if (target.guardTimer > 0) {
      let blocks = true;
      if (target.guardKind === 'cradle' && options.attackerPos) {
        const fx = Math.sin(target.pivot.rotation.y);
        const fz = Math.cos(target.pivot.rotation.y);
        const ax = options.attackerPos.x - target.pivot.position.x;
        const az = options.attackerPos.z - target.pivot.position.z;
        const len = Math.hypot(ax, az);
        if (len > 1e-4) {
          const dot = (ax * fx + az * fz) / len;
          if (dot <= 0.25) blocks = false;
        }
      }
      if (blocks) {
        const now = performance.now() / 1000;
        if (this.onGuardBlock && now - target.lastGuardMsgAt > 0.35) {
          target.lastGuardMsgAt = now;
          this.onGuardBlock(target, this.getWorldCenter(target), GUARD_TEXT[target.guardKind]);
        }
        return { hit: false, taggedOut: false, guarded: true, guardKind: target.guardKind };
      }
    }

    const bonus = target.markTimer > 0 ? 1.25 : 1;
    const denyMult = options.denyHalf ? 0.5 : 1;
    target.flashTimer = 0.16;

    if (options.markDuration) {
      this.markTarget(target, options.markDuration);
    }

    if (options.silenceDuration > 0 && target.kind === 'character') {
      target.silenceTimer = Math.max(target.silenceTimer, options.silenceDuration);
      if (!target.isRemotePlayer) {
        target.action = null;
        target.guardKind = null;
        target.guardTimer = 0;
        if (target.guardMesh) target.guardMesh.visible = false;
      }
    }

    // Remote human players: no knockdown system yet — register hit feedback & score only!
    if (target.isRemotePlayer) {
      const rawHitPts = options.hitScore != null ? options.hitScore : amount * 0.4;
      const pts = Math.max(1, Math.round(rawHitPts * denyMult));
      return {
        hit: true,
        taggedOut: false,
        isRemotePlayer: true,
        points: pts,
        deniedHalf: Boolean(options.denyHalf),
      };
    }

    target.vibe = Math.max(0, target.vibe - amount * bonus * denyMult);

    if (target.kind === 'character' && target.barFill) {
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

  _fireAction(t, id, playerPos, shotIndex = 0) {
    const ws = this.weaponSystem;
    if (!ws) return;
    const origin = this._handWorldPos(t);
    if (id === 'primary') {
      if (t.charKind === 'kai') {
        ws.fireEnemyKaiPrimary(origin, playerPos, t.id, 0.25 + Math.random() * 0.55);
      } else if (t.charKind === 'chalky') {
        ws.fireEnemyChalkyPrimary(origin, playerPos, t.id);
      } else if (t.charKind === 'bang') {
        ws.fireEnemyBangPrimary(origin, playerPos, t.id, false);
      } else if (t.charKind === 'dog') {
        const fwd = new THREE.Vector3(Math.sin(t.pivot.rotation.y), 0, Math.cos(t.pivot.rotation.y)).normalize();
        ws.fireEnemyDogPrimary(origin, fwd, playerPos);
      }
    } else if (id === 'fan') {
      ws.fireEnemyKaiSkill1(origin, playerPos, t.id);
    } else if (id === 'tailwhip') {
      const fwd = new THREE.Vector3(Math.sin(t.pivot.rotation.y), 0, Math.cos(t.pivot.rotation.y)).normalize();
      ws.fireEnemyDogTailWhip(origin, fwd, playerPos);
    } else if (id === 'eraser') {
      ws.castEnemyChalkySkill1(origin, playerPos, t.id, t.pivot.position);
    } else if (id === 'barrier') {
      ws.castEnemyChalkySkill2(t.pivot.position, t.pivot.rotation.y, t.id);
    } else if (id === 'rapid') {
      // Alternate left/right hands during Bang's 3.2s dual finger-gun rapid fire
      const handObj = shotIndex % 2 === 1 && t.model.rig.armL?.userData?.hand
        ? t.model.rig.armL.userData.hand
        : t.model.rig.hand;
      const muzzle = new THREE.Vector3();
      handObj.getWorldPosition(muzzle);
      ws.fireEnemyBangPrimary(muzzle, playerPos, t.id, true);
    }
  }

  /** 推進一個進行中的角色動作；回傳是否正在「撲擊衝刺」。 */
  _runAction(t, a, dt, playerPos) {
    let dashing = false;
    if (a.id === 'primary' || a.id === 'eraser' || a.id === 'barrier' || a.id === 'fan' || a.id === 'tailwhip') {
      if (!a.fired && a.t >= a.dur * 0.65) {
        a.fired = true;
        this._fireAction(t, a.id, playerPos);
      }
    } else if (a.id === 'rapid') {
      // Exact 3.2s dual finger-gun rapid fire (fair readable cadence ~4.5 shots/sec for enemy)
      const due = a.t < 0.2 ? 0 : Math.min(13, Math.floor((a.t - 0.2) / 0.22) + 1);
      while (a.shots < due) {
        this._fireAction(t, 'rapid', playerPos, a.shots);
        a.shots++;
      }
    } else if (a.id === 'pounce') {
      const dx = playerPos.x - t.pivot.position.x;
      const dz = playerPos.z - t.pivot.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (a.t >= 0.22 && a.t < 0.68) {
        dashing = true;
        if (dist > 1.7) {
          t.offX += (dx / dist) * 10 * dt;
          t.offZ += (dz / dist) * 10 * dt;
          const len = Math.hypot(t.offX, t.offZ);
          if (len > 4.8) {
            t.offX *= 4.8 / len;
            t.offZ *= 4.8 / len;
          }
        }
        t.jumpY = Math.sin(((a.t - 0.22) / 0.46) * Math.PI) * 0.55;
      } else {
        t.jumpY = 0;
        if (!a.hit && a.t >= 0.68) {
          a.hit = true;
          if (this.weaponSystem) {
            const landPos = new THREE.Vector3(t.pivot.position.x, t.baseY + 0.08, t.pivot.position.z);
            this.weaponSystem.triggerEnemyDogPounceLand(landPos, playerPos);
          }
        }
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
    if (options.length === 0) return;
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
   * Prompts the nearest upright ranged classmate character to fire their real primary attack
   * so players testing Catch/Shield/Barrier/Cradle in solo prototype immediately get a shot to intercept!
   */
  triggerPromptShot(playerPos) {
    if (!this.npcsEnabled) return;
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.isRemotePlayer || t.kind !== 'character' || t.charKind === 'dog' || t.downTimer > 0 || t.action) continue;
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
    if (!this.npcsEnabled) return;
    for (const t of this.targets) {
      if (t.isRemotePlayer) continue;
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

        if (t.silenceTimer > 0) {
          t.silenceTimer = Math.max(0, t.silenceTimer - dt);
        }
        if (t.silenceMesh) {
          t.silenceMesh.visible = t.silenceTimer > 0 && !isDown;
          if (t.silenceMesh.visible) {
            updateSilenceVisual(t.silenceMesh, elapsed);
          }
        }

        let dashing = false;
        if (isDown) {
          t.downTimer -= dt;
          t.action = null;
          t.silenceTimer = 0;
          if (t.silenceMesh) t.silenceMesh.visible = false;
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
          if (t.silenceTimer > 0) {
            t.action = null;
          } else if (t.action) {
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
          const pulse = 1 + Math.sin(elapsed * 8) * 0.02;
          t.guardMesh.scale.setScalar(pulse);
        }

        // 各種動作的姿勢參數 + 抬頭低頭視角
        let throwP = -1;
        let actionId = null;
        let actionP = -1;
        if (act) {
          actionId = act.id === 'pounce' ? (dashing ? 'pounce' : null) : act.id;
          actionP = Math.min(1, act.t / Math.max(0.05, act.dur));
          if (act.id === 'primary' || act.id === 'fan' || act.id === 'eraser' || act.id === 'tailwhip') {
            throwP = actionP;
          } else if (act.id === 'rapid' && act.t > 0.15 && act.t < act.dur - 0.05) {
            throwP = ((act.t - 0.15) % 0.27) / 0.27;
          }
        }
        const horizDist = Math.max(0.5, Math.hypot(playerPos.x - t.pivot.position.x, playerPos.z - t.pivot.position.z));
        const eyeY = t.pivot.position.y + m.height * 0.84;
        const lookPitch = isDown ? 0 : THREE.MathUtils.clamp(Math.atan2(playerPos.y - eyeY, horizDist), -0.9, 0.9);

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
          pitch: lookPitch,
          action: actionId,
          actionP,
          throwP,
          guard: act && act.id === 'barrier' ? 'barrier' : t.guardKind,
          pounce: dashing,
          silenced: t.silenceTimer > 0,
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
  }
}
