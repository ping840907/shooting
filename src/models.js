import * as THREE from 'three';

/**
 * 四位角色的全身程序化模型（純 Three.js 幾何，無外部素材）。
 *
 * 約定：
 *  - 模型原點在「腳底地面」，面向 +Z。
 *  - 角色的右手在 -X 側（面向 +Z 時）。
 *  - 回傳 model = { kind, root, rig, height, centerY, fallAxis, fallAngle, downLift, materials, face }
 *  - poseCharacter(model, state) 負責待機 / 走路 / 投擲 / 受擊 / 倒下動作。
 *  - setCharacterTagged / setCharacterFlash 切換「X_X 表情」與受擊閃紅。
 */

const SKIN = '#ffd9b3';

function makeMat(list, color, extra = {}) {
  const m = new THREE.MeshToonMaterial({ color, ...extra });
  list.push(m);
  return m;
}

function part(geo, mat, x = 0, y = 0, z = 0, shadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  return m;
}

/** 垂吊肢體：原點在關節（頂端），向 -Y 延伸。 */
function limb(mat, len, r, shadow = true) {
  const g = new THREE.Group();
  const body = part(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 4, 8), mat, 0, -len / 2, 0, shadow);
  g.add(body);
  return g;
}

function addFace(ctx, skull, { r, eyeX, eyeY, mouthY, cheekX }) {
  const dark = makeMat(ctx.mats, '#23262b');
  const normal = new THREE.Group();
  const tagged = new THREE.Group();
  const surfZ = (x, y) => Math.sqrt(Math.max(0.0001, r * r - x * x - y * y));

  // 眼睛
  const eyeGeo = new THREE.SphereGeometry(r * 0.15, 10, 8);
  [-1, 1].forEach((s) => {
    const e = part(eyeGeo, dark, s * eyeX, eyeY, surfZ(eyeX, eyeY) - r * 0.04);
    e.scale.set(1, 1.2, 0.55);
    normal.add(e);

    // X_X 眼
    const xz = surfZ(eyeX, eyeY) - r * 0.01;
    [Math.PI / 4, -Math.PI / 4].forEach((a) => {
      const bar = part(new THREE.BoxGeometry(r * 0.34, r * 0.07, r * 0.04), dark, s * eyeX, eyeY, xz);
      bar.rotation.z = a;
      tagged.add(bar);
    });
  });

  // 腮紅
  const cheekMat = makeMat(ctx.mats, '#f28482', { transparent: true, opacity: 0.6 });
  [-1, 1].forEach((s) => {
    const z = surfZ(cheekX, mouthY + r * 0.12);
    const c = part(new THREE.CircleGeometry(r * 0.13, 10), cheekMat, s * cheekX, mouthY + r * 0.12, z + 0.002);
    c.rotation.y = Math.atan2(s * cheekX, z);
    normal.add(c);
  });

  // 笑嘴
  const smile = part(new THREE.TorusGeometry(r * 0.2, r * 0.035, 6, 12, Math.PI), dark, 0, mouthY + r * 0.16, surfZ(0, mouthY) - r * 0.02);
  smile.rotation.z = Math.PI;
  normal.add(smile);

  // 被點到的「哇」嘴
  const oh = part(
    new THREE.SphereGeometry(r * 0.13, 8, 8),
    makeMat(ctx.mats, '#ea5b2b'),
    0,
    mouthY,
    surfZ(0, mouthY) - r * 0.03
  );
  oh.scale.set(1, 1.1, 0.5);
  tagged.add(oh);

  tagged.visible = false;
  skull.add(normal, tagged);
  ctx.face = { normal, tagged };
}

function addHairCap(ctx, skull, color, { r = 0.225, back = true } = {}) {
  const hairMat = makeMat(ctx.mats, color);
  const cap = part(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), hairMat, 0, 0.0, 0, true);
  skull.add(cap);
  if (back) {
    const rear = part(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat, 0, 0.005, -0.045, true);
    skull.add(rear);
  }
  return hairMat;
}

function addSpikes(skull, mat, list) {
  list.forEach(([x, y, z, rx, rz, h]) => {
    const s = part(new THREE.ConeGeometry(0.05, h, 6), mat, x, y, z);
    s.rotation.set(rx, 0, rz);
    skull.add(s);
  });
}

/* ------------------------------------------------------------------ */
/*  人形骨架（阿凱／小粉／小翔共用）                                    */
/* ------------------------------------------------------------------ */
function buildKid(kind, p) {
  const ctx = { mats: [], face: null };
  const root = new THREE.Group();
  const skin = makeMat(ctx.mats, p.skin || SKIN);
  const shirt = makeMat(ctx.mats, p.shirt);
  const pants = makeMat(ctx.mats, p.pants);
  const shoe = makeMat(ctx.mats, p.shoes);
  const white = makeMat(ctx.mats, '#ffffff');

  // ---- 腿 ----
  const legs = [-1, 1].map((s) => {
    const g = limb(p.legStyle === 'pants' ? pants : skin, 0.5, 0.066);
    g.position.set(s * 0.085, 0.5, 0);
    if (p.legStyle === 'shorts') {
      g.add(part(new THREE.CylinderGeometry(0.078, 0.082, 0.22, 10), pants, 0, -0.11, 0));
    }
    if (p.legStyle === 'skirt') {
      g.add(part(new THREE.CylinderGeometry(0.072, 0.072, 0.2, 10), white, 0, -0.4, 0));
    }
    g.add(part(new THREE.BoxGeometry(0.12, 0.07, 0.21), shoe, 0, -0.485, 0.04, true));
    root.add(g);
    return g;
  });
  const [legR, legL] = legs; // legR at -X

  if (p.legStyle === 'skirt') {
    root.add(part(new THREE.CylinderGeometry(0.15, 0.235, 0.22, 14), pants, 0, 0.44, 0, true));
  }

  // ---- 骨盆（補齊軀幹與雙腿之間的縫隙）----
  const pelvis = part(new THREE.SphereGeometry(0.15, 12, 8), p.legStyle === 'skirt' ? skin : pants, 0, 0.5, 0, true);
  pelvis.scale.set(1.05, 0.55, 0.78);
  root.add(pelvis);

  // ---- 軀幹 ----
  const torso = new THREE.Group();
  torso.position.set(0, 0.5, 0);
  const torsoMesh = part(new THREE.CapsuleGeometry(0.135, 0.2, 4, 10), shirt, 0, 0.24, 0, true);
  torsoMesh.scale.set(1, 1, 0.78);
  torso.add(torsoMesh);
  root.add(torso);

  // ---- 頭 ----
  const head = new THREE.Group();
  head.position.set(0, 0.48, 0);
  const skull = new THREE.Group();
  skull.position.set(0, 0.19, 0);
  head.add(skull);
  skull.add(part(new THREE.SphereGeometry(0.21, 20, 16), skin, 0, 0, 0, true));
  [-1, 1].forEach((s) => {
    const ear = part(new THREE.SphereGeometry(0.04, 8, 8), skin, s * 0.205, -0.01, 0);
    ear.scale.set(0.5, 1, 0.8);
    skull.add(ear);
  });
  addFace(ctx, skull, { r: 0.21, eyeX: 0.075, eyeY: -0.005, mouthY: -0.085, cheekX: 0.125 });
  torso.add(head);

  // ---- 手臂 ----
  const sleeveLen = p.sleeve || 0.14;
  const arms = [-1, 1].map((s) => {
    const g = limb(skin, 0.4, 0.048);
    g.position.set(s * 0.19, 0.42, 0);
    g.add(part(new THREE.CylinderGeometry(0.063, 0.068, sleeveLen, 10), shirt, 0, -sleeveLen / 2 - 0.005, 0, true));
    g.add(part(new THREE.SphereGeometry(0.056, 10, 8), skin, 0, -0.41, 0));
    const hand = new THREE.Object3D();
    hand.position.set(0, -0.42, 0);
    g.add(hand);
    g.userData.hand = hand;
    g.userData.base = { x: 0, z: s * 0.15 };
    g.rotation.z = s * 0.15;
    torso.add(g);
    return g;
  });
  const [armR, armL] = arms;

  // ---- 角色專屬造型 ----
  if (kind === 'kai') {
    const hair = addHairCap(ctx, skull, p.hair);
    addSpikes(skull, hair, [
      [0, 0.22, 0.02, 0, 0, 0.16],
      [-0.1, 0.19, 0.0, 0, 0.5, 0.15],
      [0.1, 0.19, 0.0, 0, -0.5, 0.15],
      [-0.14, 0.13, -0.03, 0, 0.95, 0.13],
      [0.14, 0.13, -0.03, 0, -0.95, 0.13],
      [0, 0.18, -0.1, -0.6, 0, 0.14],
    ]);
    // 袖口白條紋
    torso.add(part(new THREE.BoxGeometry(0.29, 0.05, 0.225), white, 0, 0.3, 0));
    // 手腕橡皮筋
    const band = makeMat(ctx.mats, '#ff8c1a');
    arms.forEach((a) => {
      const ring = part(new THREE.TorusGeometry(0.056, 0.014, 6, 12), band, 0, -0.33, 0);
      ring.rotation.x = Math.PI / 2;
      a.add(ring);
    });
    // 右手的大橡皮筋環
    const bigBand = part(new THREE.TorusGeometry(0.1, 0.014, 6, 16), band, 0, -0.02, 0.04);
    bigBand.rotation.y = Math.PI / 2;
    armR.userData.hand.add(bigBand);
    // 左手木尺
    const ruler = part(new THREE.BoxGeometry(0.045, 0.34, 0.012), makeMat(ctx.mats, '#e9c46a'), 0, -0.02, 0.03);
    ruler.rotation.x = -0.5;
    armL.userData.hand.add(ruler);
  } else if (kind === 'chalky') {
    const hair = addHairCap(ctx, skull, p.hair);
    [-1, 1].forEach((s) => {
      skull.add(part(new THREE.SphereGeometry(0.085, 10, 8), hair, s * 0.15, 0.17, -0.03, true));
    });
    // 值日生圍裙
    const apron = makeMat(ctx.mats, p.apron);
    torso.add(part(new THREE.BoxGeometry(0.22, 0.36, 0.03), apron, 0, 0.25, 0.1, true));
    // 口袋 + 粉筆
    torso.add(part(new THREE.BoxGeometry(0.13, 0.08, 0.02), makeMat(ctx.mats, '#1f6b59'), 0, 0.15, 0.12));
    ['#ffffff', '#ff9aa2', '#ffe066'].forEach((c, i) => {
      const chalk = part(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), makeMat(ctx.mats, c), -0.035 + i * 0.035, 0.2, 0.12);
      chalk.rotation.z = (i - 1) * 0.15;
      torso.add(chalk);
    });
    // 值日生紅臂章
    armL.add(part(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), makeMat(ctx.mats, '#e63946'), 0, -0.1, 0));
    armL.add(part(new THREE.BoxGeometry(0.02, 0.05, 0.145), white, 0, -0.1, 0));
    // 右手板擦
    const eraser = new THREE.Group();
    eraser.add(part(new THREE.BoxGeometry(0.15, 0.04, 0.075), makeMat(ctx.mats, '#2b2d42'), 0, -0.02, 0));
    eraser.add(part(new THREE.BoxGeometry(0.15, 0.03, 0.075), makeMat(ctx.mats, '#d9b382'), 0, 0.015, 0));
    eraser.position.set(0, -0.02, 0.05);
    eraser.rotation.x = -0.3;
    armR.userData.hand.add(eraser);
    armR.userData.eraser = eraser;
  } else if (kind === 'bang') {
    const hair = addHairCap(ctx, skull, p.hair);
    addSpikes(skull, hair, [
      [0, 0.22, 0.0, -0.3, 0, 0.18],
      [-0.1, 0.2, -0.02, -0.2, 0.55, 0.17],
      [0.1, 0.2, -0.02, -0.2, -0.55, 0.17],
      [-0.15, 0.13, -0.05, -0.2, 1.0, 0.15],
      [0.15, 0.13, -0.05, -0.2, -1.0, 0.15],
      [0, 0.16, -0.12, -0.9, 0, 0.17],
      [0.06, 0.2, 0.1, 0.5, -0.2, 0.13],
    ]);
    // 紅圍巾 + 飄尾
    const scarfMat = makeMat(ctx.mats, '#d62828');
    const scarf = part(new THREE.TorusGeometry(0.135, 0.04, 8, 16), scarfMat, 0, 0.46, 0, true);
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1, 0.8, 1);
    torso.add(scarf);
    const tail = part(new THREE.BoxGeometry(0.07, 0.34, 0.02), scarfMat, 0.07, 0.28, -0.125, true);
    tail.rotation.x = 0.18;
    torso.add(tail);
    torso.userData.scarfTail = tail;
    // 左眼眼罩
    const patchMat = makeMat(ctx.mats, '#111317');
    const patch = part(new THREE.SphereGeometry(0.052, 10, 8), patchMat, 0.075, -0.005, 0.185);
    patch.scale.set(1, 1, 0.45);
    skull.add(patch);
    const strap = part(new THREE.TorusGeometry(0.212, 0.008, 4, 24), patchMat, 0, 0.04, 0);
    strap.rotation.x = Math.PI / 2;
    strap.rotation.y = 0.12;
    skull.add(strap);
    // 右前臂繃帶 + 手指槍
    armR.add(part(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 10), white, 0, -0.29, 0));
    const fingerMat = skin;
    const index = part(new THREE.CylinderGeometry(0.016, 0.018, 0.1, 6), fingerMat, 0, -0.48, 0);
    armR.add(index);
    const thumb = part(new THREE.CylinderGeometry(0.014, 0.016, 0.06, 6), fingerMat, 0.0, -0.44, 0.03);
    thumb.rotation.x = -0.9;
    armR.add(thumb);
    armR.userData.hand.position.set(0, -0.54, 0);
    armR.userData.base = { x: -1.35, z: -0.04 };
    armR.rotation.set(-1.35, 0, -0.04);
  }

  root.scale.setScalar(p.scale || 0.95);
  return { ctx, root, rig: { torso, head, skull, armR, armL, legR, legL, hand: armR.userData.hand } };
}

/* ------------------------------------------------------------------ */
/*  校狗小黃（四足）                                                    */
/* ------------------------------------------------------------------ */
function buildDog(p) {
  const ctx = { mats: [], face: null };
  const root = new THREE.Group();
  const fur = makeMat(ctx.mats, p.fur);
  const furDark = makeMat(ctx.mats, p.ear);
  const white = makeMat(ctx.mats, '#fff7e6');
  const dark = makeMat(ctx.mats, '#23262b');

  const body = new THREE.Group();
  body.position.set(0, 0.42, 0);
  const torsoMesh = part(new THREE.CapsuleGeometry(0.17, 0.36, 4, 12), fur, 0, 0, 0, true);
  torsoMesh.rotation.x = Math.PI / 2;
  body.add(torsoMesh);
  // 肚子白斑
  const belly = part(new THREE.SphereGeometry(0.13, 10, 8), white, 0, -0.08, 0.05);
  belly.scale.set(1, 0.7, 1.4);
  body.add(belly);
  root.add(body);

  // 項圈 + 名牌
  const collar = part(new THREE.TorusGeometry(0.155, 0.025, 8, 16), makeMat(ctx.mats, '#d62828'), 0, 0.0, 0.26, true);
  body.add(collar);
  const tag = part(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10), makeMat(ctx.mats, '#ffd166'), 0, -0.16, 0.3);
  tag.rotation.x = Math.PI / 2;
  body.add(tag);

  // 頭
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.3);
  const skull = new THREE.Group();
  skull.position.set(0, 0.07, 0.06);
  head.add(skull);
  skull.add(part(new THREE.SphereGeometry(0.18, 18, 14), fur, 0, 0, 0, true));
  const snout = part(new THREE.SphereGeometry(0.1, 12, 10), white, 0, -0.05, 0.14);
  snout.scale.set(0.95, 0.8, 1.15);
  skull.add(snout);
  skull.add(part(new THREE.SphereGeometry(0.04, 8, 8), dark, 0, -0.025, 0.25));
  const tongue = part(new THREE.BoxGeometry(0.05, 0.012, 0.09), makeMat(ctx.mats, '#ff7a90'), 0, -0.105, 0.2);
  tongue.geometry.translate(0, 0, 0.04);
  tongue.position.z = 0.16;
  skull.add(tongue);
  addFace(ctx, skull, { r: 0.18, eyeX: 0.07, eyeY: 0.04, mouthY: -0.14, cheekX: 0.11 });
  // 小黃的嘴套用 snout，所以隱藏共用笑嘴的位置衝突（保留眼睛與腮紅）
  // 垂耳
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.14, 0.12, -0.02);
    const e = part(new THREE.CapsuleGeometry(0.05, 0.14, 4, 8), furDark, 0, -0.08, 0, true);
    g.add(e);
    g.rotation.z = s * 0.35;
    g.userData.base = s * 0.35;
    skull.add(g);
    return g;
  });
  body.add(head);

  // 尾巴
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, -0.32);
  const tailMesh = part(new THREE.CapsuleGeometry(0.035, 0.2, 4, 8), fur, 0, 0.1, 0);
  tail.add(tailMesh);
  tail.rotation.x = -0.6;
  body.add(tail);

  // 四條腿（FR, FL, BR, BL）
  const legs = [];
  [
    [-0.1, 0.42, 0.2],
    [0.1, 0.42, 0.2],
    [-0.1, 0.42, -0.2],
    [0.1, 0.42, -0.2],
  ].forEach(([x, y, z]) => {
    const g = limb(fur, 0.32, 0.055);
    g.position.set(x, y - 0.06, z);
    g.add(part(new THREE.SphereGeometry(0.06, 8, 8), white, 0, -0.3, 0.015));
    root.add(g);
    legs.push(g);
  });

  root.scale.setScalar(p.scale || 1);
  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.09, 0.26);
  skull.add(mouth);

  return {
    ctx,
    root,
    rig: { body, head, skull, tail, ears, legs, tongue, hand: mouth },
  };
}

/* ------------------------------------------------------------------ */
/*  公開 API                                                           */
/* ------------------------------------------------------------------ */
const PALETTES = {
  kai: [
    { shirt: '#4ea8de', pants: '#274472', shoes: '#f4f1de', hair: '#5a3825', legStyle: 'shorts' },
    { shirt: '#3a86ff', pants: '#1d3557', shoes: '#ffffff', hair: '#2b2d42', legStyle: 'shorts' },
    { shirt: '#5fd4c4', pants: '#2a6f6a', shoes: '#f4f1de', hair: '#7a4b2a', legStyle: 'shorts' },
  ],
  chalky: [
    { shirt: '#fdf6ec', pants: '#2d8a75', shoes: '#ffffff', hair: '#ff8fab', apron: '#2d8a75', legStyle: 'skirt' },
    { shirt: '#fff3c4', pants: '#3b7f6a', shoes: '#ffe8f0', hair: '#ffb3c6', apron: '#3aa085', legStyle: 'skirt' },
  ],
  bang: [
    { shirt: '#2b2d42', pants: '#4a4e69', shoes: '#d62828', hair: '#c9ced9', sleeve: 0.3, legStyle: 'pants' },
    { shirt: '#3a2f55', pants: '#30343f', shoes: '#ff7b00', hair: '#e0d7ff', sleeve: 0.3, legStyle: 'pants' },
  ],
  dog: [
    { fur: '#f2b450', ear: '#b8782a' },
    { fur: '#e9a23b', ear: '#8c5a22' },
  ],
};

export const CHARACTER_KINDS = ['kai', 'chalky', 'bang', 'dog'];

export function buildCharacterModel(kind, variant = 0) {
  const list = PALETTES[kind];
  const pal = list[variant % list.length];
  const built = kind === 'dog' ? buildDog(pal) : buildKid(kind, pal);
  const isDog = kind === 'dog';
  const scale = built.root.scale.y;
  return {
    kind,
    root: built.root,
    rig: built.rig,
    materials: built.ctx.mats,
    face: built.ctx.face,
    height: (isDog ? 0.92 : 1.42) * scale,
    centerY: (isDog ? 0.5 : 0.78) * scale,
    hitRadius: isDog ? 0.5 : 0.58,
    fallAxis: isDog ? 'z' : 'x',
    fallAngle: isDog ? Math.PI / 2 : -Math.PI / 2.1,
    downLift: isDog ? 0.17 : 0.11,
  };
}

export function setCharacterTagged(model, tagged) {
  model.face.normal.visible = !tagged;
  model.face.tagged.visible = tagged;
}

const _flashColor = new THREE.Color(0xb3261e);
const _noColor = new THREE.Color(0x000000);
export function setCharacterFlash(model, on) {
  for (const m of model.materials) {
    m.emissive.copy(on ? _flashColor : _noColor);
  }
}

function approach(obj, key, target, k) {
  obj[key] += (target - obj[key]) * k;
}

const ease = (t) => t * t * (3 - 2 * t);

/**
 * state: { dt, time, phase, walk(0..1), throwP(-1 或 0..1), flinch(0..1), down(bool) }
 */
export function poseCharacter(model, state) {
  const { dt, time, phase = 0, walk = 0, throwP = -1, flinch = 0, down = false, guard = null, pounce = false } = state;
  const k = 1 - Math.exp(-dt * 14);
  const r = model.rig;
  const cyc = time * 9 + phase;
  const sw = Math.sin(cyc) * 0.6 * walk;

  if (model.kind === 'dog') {
    const sw4 = Math.sin(time * 11 + phase) * 0.7 * walk;
    const legTargets = down ? [-1.1, 0.9, -0.8, 1.2] : pounce ? [-1.25, -1.25, 1.0, 1.0] : [sw4, -sw4, -sw4, sw4];
    approach(r.body.rotation, 'x', pounce ? -0.35 : 0, k);
    r.legs.forEach((l, i) => approach(l.rotation, 'x', legTargets[i], k));
    const bob = down ? 0 : Math.abs(Math.sin(time * 11 + phase)) * 0.03 * walk + Math.sin(time * 2.4 + phase) * 0.006;
    r.body.position.y = 0.42 + bob;
    // 尾巴狂甩
    const wag = down ? 0 : Math.sin(time * (8 + walk * 6) + phase) * 0.55;
    approach(r.tail.rotation, 'y', wag, 0.5);
    approach(r.tail.rotation, 'x', down ? 0.4 : -0.6, k);
    r.ears.forEach((e, i) => {
      const flap = down ? 0 : Math.sin(time * 4 + i) * 0.12 + walk * Math.sin(time * 11 + i) * 0.2;
      approach(e.rotation, 'z', e.userData.base + flap * (i === 0 ? -1 : 1), k);
    });
    // 喘氣的舌頭
    r.tongue.scale.set(1, 1, down ? 1.4 : guard === 'catch' ? 1.9 : 1 + Math.max(0, Math.sin(time * 9 + phase)) * 0.35);
    // 吐紙團：抬頭一甩
    let headX = Math.sin(time * 1.5 + phase) * 0.05;
    if (throwP >= 0) {
      headX = throwP < 0.45 ? -0.7 * ease(throwP / 0.45) : -0.7 + 1.1 * ease((throwP - 0.45) / 0.55);
    }
    headX += -flinch * 0.5;
    if (guard === 'catch') headX = -0.55 + Math.sin(time * 6) * 0.08;
    if (pounce) headX = -0.3;
    approach(r.head.rotation, 'x', down ? 0.3 : headX, k);
    approach(r.head.rotation, 'y', down ? 0 : Math.sin(time * 0.9 + phase) * 0.18 * (1 - walk), k);
    return;
  }

  // ---- 人形 ----
  const armBaseR = r.armR.userData.base;
  const armBaseL = r.armL.userData.base;
  const isBang = model.kind === 'bang';

  if (down) {
    approach(r.armL.rotation, 'x', -0.4, k);
    approach(r.armL.rotation, 'z', 1.25, k);
    approach(r.armR.rotation, 'x', -0.2, k);
    approach(r.armR.rotation, 'z', -1.25, k);
    approach(r.legL.rotation, 'x', -0.1, k);
    approach(r.legL.rotation, 'z', 0.3, k);
    approach(r.legR.rotation, 'x', 0.1, k);
    approach(r.legR.rotation, 'z', -0.3, k);
    approach(r.head.rotation, 'x', 0.2, k);
    approach(r.torso.rotation, 'x', 0, k);
    return;
  }

  // 腿：走路擺動
  approach(r.legL.rotation, 'x', sw, k);
  approach(r.legR.rotation, 'x', -sw, k);
  approach(r.legL.rotation, 'z', 0, k);
  approach(r.legR.rotation, 'z', 0, k);
  model.root.position.y = Math.abs(Math.sin(cyc)) * 0.035 * walk;

  // 軀幹呼吸
  r.torso.scale.y = 1 + Math.sin(time * 2.2 + phase) * 0.015;
  approach(r.torso.rotation, 'x', -0.25 * flinch, k);
  const sway = Math.sin(time * 1.6 + phase) * 0.04;

  // 防禦類技能的雙臂姿勢（翻花繩／粉筆結界／空氣盾）
  const guardPose = {
    cradle: { x: -1.25, z: 0.75 },
    barrier: { x: -1.55, z: 0.12 },
    shield: { x: -2.7, z: 0.3 },
  }[guard];

  // 左手
  approach(r.armL.rotation, 'x', guardPose ? guardPose.x : armBaseL.x - sw * 0.8 + sway, k);
  approach(r.armL.rotation, 'z', guardPose ? guardPose.z : armBaseL.z + flinch * 0.5, k);

  // 右手：待機 / 走路 / 投擲或手指槍後座
  let armRx = armBaseR.x + (isBang ? Math.sin(time * 2 + phase) * 0.04 : sw * 0.8 - sway);
  if (throwP >= 0) {
    if (isBang) {
      // 手指槍：砰！往上後座再回位
      armRx = armBaseR.x - 0.55 * Math.sin(Math.min(1, throwP) * Math.PI);
    } else if (throwP < 0.5) {
      armRx = THREE.MathUtils.lerp(armBaseR.x, 1.0, ease(throwP / 0.5)); // 向後蓄勢
    } else {
      armRx = THREE.MathUtils.lerp(1.0, -1.8, ease((throwP - 0.5) / 0.5)); // 往前甩出
    }
  }
  const armKR = throwP >= 0 ? Math.min(1, k * 2.4) : k;
  if (guardPose) armRx = guardPose.x;
  approach(r.armR.rotation, 'x', armRx, armKR);
  approach(r.armR.rotation, 'z', guardPose ? -guardPose.z : armBaseR.z - flinch * 0.5, k);
  if (guard === 'barrier') {
    // 粉筆結界：雙手像在空中畫線
    r.armL.rotation.x += Math.sin(time * 9) * 0.12;
    r.armR.rotation.x -= Math.sin(time * 9) * 0.12;
  }

  // 受擊後仰，平時頭微轉動
  approach(r.head.rotation, 'x', -0.3 * flinch, k);
  approach(r.head.rotation, 'y', Math.sin(time * 0.8 + phase) * 0.22 * (1 - walk), k);

  // 小翔的圍巾飄動
  if (r.torso.userData.scarfTail) {
    r.torso.userData.scarfTail.rotation.x = 0.18 + Math.sin(time * 5 + phase) * 0.12 + walk * 0.25;
  }
}
