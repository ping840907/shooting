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
    // 兩手間的拉伸橡皮筋（蓄力時由 poseCharacter 更新）
    const stretch = part(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), band, 0, 0, 0);
    stretch.visible = false;
    root.add(stretch);
    root.userData.kaiBand = stretch;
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

  // Front chest + shoulders
  const body = new THREE.Group();
  body.position.set(0, 0.42, 0);
  const chestMesh = part(new THREE.CapsuleGeometry(0.17, 0.16, 4, 12), fur, 0, 0, 0.11, true);
  chestMesh.rotation.x = Math.PI / 2;
  body.add(chestMesh);
  // 胸前白斑
  const bellyFront = part(new THREE.SphereGeometry(0.125, 10, 8), white, 0, -0.075, 0.12);
  bellyFront.scale.set(0.95, 0.72, 1.1);
  body.add(bellyFront);
  root.add(body);

  // Articulated waist (midSpine) + hindquarters (rear) so Dog can curl into a true U-shape!
  const midSpine = new THREE.Group();
  midSpine.position.set(0, 0, 0.02);
  const waistMesh = part(new THREE.CapsuleGeometry(0.155, 0.14, 4, 10), fur, 0, 0, -0.09, true);
  waistMesh.rotation.x = Math.PI / 2;
  midSpine.add(waistMesh);
  const bellyMid = part(new THREE.SphereGeometry(0.11, 10, 8), white, 0, -0.075, -0.08);
  bellyMid.scale.set(0.9, 0.68, 1.05);
  midSpine.add(bellyMid);
  body.add(midSpine);

  const rear = new THREE.Group();
  rear.position.set(0, 0, -0.15);
  const hipMesh = part(new THREE.CapsuleGeometry(0.165, 0.14, 4, 12), fur, 0, 0.005, -0.09, true);
  hipMesh.rotation.x = Math.PI / 2;
  rear.add(hipMesh);
  const rumpCream = part(new THREE.SphereGeometry(0.12, 10, 8), white, 0, -0.04, -0.16);
  rumpCream.scale.set(1.0, 0.82, 0.72);
  rear.add(rumpCream);
  midSpine.add(rear);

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

  // 尾巴（掛載在 rear 後半身，捲成 U 字形時跟著屁股彎到正面同側！）
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, -0.2);
  const tailMesh = part(new THREE.CapsuleGeometry(0.038, 0.22, 4, 8), fur, 0, 0.11, 0);
  const tailTip = part(new THREE.SphereGeometry(0.045, 8, 8), white, 0, 0.22, 0);
  tail.add(tailMesh, tailTip);
  tail.rotation.x = -0.6;
  rear.add(tail);

  // 四條腿（前腳 FR/FL 掛於 body，後腳 BR/BL 掛於 rear，U 字形捲曲時自然跟著屁股擺動）
  const legs = [];
  [
    { parent: body, x: -0.1, y: -0.06, z: 0.2 },
    { parent: body, x: 0.1, y: -0.06, z: 0.2 },
    { parent: rear, x: -0.1, y: -0.06, z: -0.07 },
    { parent: rear, x: 0.1, y: -0.06, z: -0.07 },
  ].forEach(({ parent, x, y, z }) => {
    const g = limb(fur, 0.32, 0.055);
    g.position.set(x, y, z);
    g.add(part(new THREE.SphereGeometry(0.06, 8, 8), white, 0, -0.3, 0.015));
    parent.add(g);
    legs.push(g);
  });

  root.scale.setScalar(p.scale || 1);
  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.09, 0.26);
  skull.add(mouth);

  return {
    ctx,
    root,
    rig: { body, midSpine, rear, head, skull, tail, ears, legs, tongue, hand: mouth },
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
 * state: {
 *   dt, time, phase, walk(0..1),
 *   pitch(radians, +up / -down),
 *   charge(0..1, Kai rubber-band charge),
 *   action(null | 'primary' | 'fan' | 'megaball' | 'eraser' | 'barrier' | 'smoke_ult' | 'rapid' | 'paper_plane' | 'tailwhip' | 'pounce' | 'storm'),
 *   actionP(0..1),
 *   throwP(-1 或 0..1, legacy fallback),
 *   guard(null | 'cradle' | 'barrier' | 'shield' | 'catch'),
 *   pounce(bool),
 *   silenced(bool),
 *   flinch(0..1),
 *   down(bool)
 * }
 */
export function poseCharacter(model, state) {
  const {
    dt,
    time,
    phase = 0,
    walk = 0,
    pitch = 0,
    charge = 0,
    action = null,
    actionP = -1,
    throwP = -1,
    flinch = 0,
    down = false,
    guard = null,
    pounce = false,
    silenced = false,
  } = state;
  const k = 1 - Math.exp(-dt * 14);
  const kFast = Math.min(1, 1 - Math.exp(-dt * 24));
  const r = model.rig;
  const cyc = time * 9 + phase;
  const sw = Math.sin(cyc) * 0.6 * walk;
  const actP = actionP >= 0 ? Math.min(1, Math.max(0, actionP)) : -1;

  if (model.kind === 'dog') {
    const isStorm = action === 'storm';
    const isTailWhip = action === 'tailwhip' && actP >= 0;
    const isLick = action === 'primary' && actP >= 0;
    const isPounce = pounce || action === 'pounce';

    const gallopFreq = isStorm ? 22 : 11;
    const sw4 = Math.sin(time * gallopFreq + phase) * (isStorm ? 0.95 : 0.7) * (isStorm ? 1 : walk);
    const legTargets = down
      ? [-1.1, 0.9, -0.8, 1.2]
      : isPounce
        ? [-1.3, -1.3, 1.05, 1.05]
        : [sw4, -sw4, -sw4, sw4];

    // U-shaped curl during Tail Whip: bend midSpine & rear around to the front-right side
    // so the dog's butt swings up alongside its head/view to slap forward with its tail!
    const curl = isTailWhip ? Math.sin(actP * Math.PI) : 0;
    const bodyYaw = isTailWhip ? -0.22 * curl : 0;
    let bodyPitch = isPounce ? -0.35 : 0;
    if (isTailWhip) {
      bodyPitch = 0.08 * curl;
    } else if (isLick) {
      bodyPitch = 0.22 * Math.sin(actP * Math.PI);
    } else if (isStorm) {
      bodyPitch = -0.22;
    }

    const kLand = Math.min(1, 1 - Math.exp(-dt * 38));
    approach(r.body.rotation, 'x', down ? 0 : bodyPitch, isPounce ? kFast : kLand);
    approach(r.body.rotation, 'y', down ? 0 : bodyYaw, isTailWhip ? kFast : k);
    if (r.midSpine) {
      const spineTarget = down ? 0 : isTailWhip ? 1.18 * curl : isStorm ? Math.sin(time * 22 + phase) * 0.22 : Math.sin(time * 11 + phase) * 0.08 * walk;
      approach(r.midSpine.rotation, 'y', spineTarget, isTailWhip ? kFast : k);
    }
    if (r.rear) {
      const rearTarget = down ? 0 : isTailWhip ? 1.48 * curl : isStorm ? Math.sin(time * 22 + phase - 0.6) * 0.26 : Math.sin(time * 11 + phase - 0.5) * 0.1 * walk;
      approach(r.rear.rotation, 'y', rearTarget, isTailWhip ? kFast : k);
      approach(r.rear.rotation, 'z', down ? 0 : isTailWhip ? -0.18 * curl : 0, isTailWhip ? kFast : k);
      // Slight outward U-arc offset during Tail Whip so hindquarters never self-clip with chest
      approach(r.rear.position, 'x', down ? 0 : isTailWhip ? -0.16 * curl : 0, isTailWhip ? kFast : k);
      approach(r.rear.position, 'z', down ? -0.15 : isTailWhip ? -0.15 + 0.06 * curl : -0.15, isTailWhip ? kFast : k);
    }
    r.legs.forEach((l, i) => approach(l.rotation, 'x', legTargets[i], isPounce ? kFast : kLand));
    const hop = isLick ? Math.sin(actP * Math.PI) * 0.08 : isTailWhip ? curl * 0.07 : 0;
    const bob = down ? 0 : Math.abs(Math.sin(time * gallopFreq + phase)) * 0.03 * (isStorm ? 1 : walk) + Math.sin(time * 2.4 + phase) * 0.006;
    r.body.position.y = 0.42 + bob + hop;

    // Tail wag (violent whip forward-sideways from the U-bent butt during tailwhip, helicopter during storm)
    const wag = down
      ? 0
      : isTailWhip
        ? Math.sin(actP * Math.PI * 6) * 1.25
        : isStorm
          ? Math.sin(time * 28 + phase) * 1.05
          : Math.sin(time * (8 + walk * 6) + phase) * 0.55;
    approach(r.tail.rotation, 'y', wag, isTailWhip || isStorm ? 0.85 : 0.5);
    approach(r.tail.rotation, 'x', down ? 0.4 : isTailWhip ? -1.32 : -0.6, kFast);
    const tailScale = isTailWhip ? 1.55 : isStorm ? 1.2 : 1.0;
    approach(r.tail.scale, 'x', tailScale, kFast);
    approach(r.tail.scale, 'y', tailScale, kFast);
    approach(r.tail.scale, 'z', tailScale, kFast);

    r.ears.forEach((e, i) => {
      const flap = down
        ? 0
        : isStorm || isPounce
          ? 0.32
          : Math.sin(time * 4 + i) * 0.12 + walk * Math.sin(time * 11 + i) * 0.2;
      approach(e.rotation, 'z', e.userData.base + flap * (i === 0 ? -1 : 1), k);
    });

    // Tongue stretches out dramatically during Lick primary attack
    const tongueZ = down
      ? 1.4
      : isLick
        ? 1.2 + Math.sin(actP * Math.PI) * 1.65
        : guard === 'catch'
          ? 1.9
          : 1 + Math.max(0, Math.sin(time * 9 + phase)) * 0.35;
    r.tongue.scale.set(isLick ? 1.25 : 1, 1, tongueZ);
    r.tongue.rotation.y = isLick ? Math.sin(actP * Math.PI * 4) * 0.35 : 0;

    // Head pitch (look up/down) + action accents + dizzy wobble when silenced
    const clampedPitch = THREE.MathUtils.clamp(pitch, -0.85, 0.85);
    let headX = -clampedPitch * 0.85 + Math.sin(time * 1.5 + phase) * 0.04;
    if (isLick) {
      headX += -0.25 + Math.sin(actP * Math.PI) * 0.65;
    } else if (throwP >= 0) {
      headX += throwP < 0.45 ? -0.6 * ease(throwP / 0.45) : -0.6 + 0.95 * ease((throwP - 0.45) / 0.55);
    }
    headX += -flinch * 0.45;
    if (guard === 'catch') headX = -0.55 + Math.sin(time * 6) * 0.08;
    if (isPounce) headX = -0.3 - clampedPitch * 0.35;
    const headYaw = down
      ? 0
      : isTailWhip
        ? 0.22 * curl
        : silenced
          ? Math.sin(time * 7) * 0.25
          : Math.sin(time * 0.9 + phase) * 0.14 * (1 - walk);
    approach(r.head.rotation, 'x', down ? 0.3 : headX, k);
    approach(r.head.rotation, 'y', headYaw, isTailWhip ? kFast : k);
    approach(r.head.rotation, 'z', down ? 0 : (silenced ? Math.sin(time * 9) * 0.22 : 0), k);
    return;
  }

  // ---- 人形（阿凱／小粉／小翔）----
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
    approach(r.head.rotation, 'z', 0, k);
    approach(r.torso.rotation, 'x', 0, k);
    approach(r.torso.rotation, 'y', 0, k);
    return;
  }

  // 視角抬頭／低頭（pitch > 0 抬頭看上方 -> rotation.x 負值；pitch < 0 低頭看下方 -> rotation.x 正值）
  const clampedPitch = THREE.MathUtils.clamp(pitch, -1.15, 1.15);
  const headPitchX = -clampedPitch * 0.82;
  const torsoPitchX = -clampedPitch * 0.2;

  // 腿：走路擺動
  approach(r.legL.rotation, 'x', sw, k);
  approach(r.legR.rotation, 'x', -sw, k);
  approach(r.legL.rotation, 'z', 0, k);
  approach(r.legR.rotation, 'z', 0, k);

  let extraLift = 0;
  let torsoX = torsoPitchX - 0.25 * flinch;
  let torsoY = 0;
  const sway = Math.sin(time * 1.6 + phase) * 0.04;

  // 預設待機／走路手臂角度
  let armLx = armBaseL.x - sw * 0.8 + sway;
  let armLz = armBaseL.z + flinch * 0.5;
  let armRx = armBaseR.x + (isBang ? -clampedPitch * 0.72 + Math.sin(time * 2 + phase) * 0.04 : sw * 0.8 - sway);
  let armRz = armBaseR.z - flinch * 0.5;
  let armK = k;

  // 防禦類技能的雙臂姿勢（翻花繩／粉筆結界／空氣盾）
  const guardPose = {
    cradle: { x: -1.32 - clampedPitch * 0.55, z: 0.65 },
    barrier: { x: -1.55, z: 0.12 },
    shield: { x: -2.45, z: 0.42 },
  }[guard];

  if (guardPose) {
    armLx = guardPose.x;
    armLz = guardPose.z;
    armRx = guardPose.x;
    armRz = -guardPose.z;
    if (guard === 'cradle') {
      const weave = Math.sin(time * 7.5) * 0.09;
      armLx += weave;
      armRx -= weave;
      armLz += Math.cos(time * 7.5) * 0.06;
      armRz -= Math.cos(time * 7.5) * 0.06;
    } else if (guard === 'barrier') {
      armLx += Math.sin(time * 9) * 0.14;
      armRx -= Math.sin(time * 9) * 0.14;
    } else if (guard === 'shield') {
      const pulse = Math.sin(time * 6) * 0.08;
      armLz += pulse;
      armRz -= pulse;
      torsoX -= 0.1;
    }
  } else if (charge > 0.02 && model.kind === 'kai' && action !== 'fan_charge') {
    // 阿凱普攻蓄力：側身拉弓——左手前伸瞄準、右手向後拉開橡皮筋（兩手間有可見的繃緊橡皮筋）
    const c = Math.min(1, charge);
    const draw = 0.35 + c * 0.65;
    armLx = -1.5 - clampedPitch * 0.7;
    armLz = 0.42;
    armRx = -0.55 - clampedPitch * 0.25;
    armRz = -0.9 - draw * 0.55;
    torsoY = -0.8 * draw;
    torsoX += 0.05;
    armK = kFast;
  } else if (action && actP >= 0) {
    armK = kFast;
    if (action === 'primary') {
      if (model.kind === 'kai') {
        // 阿凱普攻彈射：左手穩住、右手從拉弓位瞬間放開，往前甩出再回彈收勢
        const snap = ease(Math.min(1, actP / 0.3));
        const settle = actP > 0.3 ? ease((actP - 0.3) / 0.7) : 0;
        armLx = THREE.MathUtils.lerp(-1.5 - clampedPitch * 0.65, armBaseL.x, settle);
        armLz = THREE.MathUtils.lerp(0.42, armBaseL.z, settle);
        armRx = THREE.MathUtils.lerp(-0.55, -1.35 - clampedPitch * 0.5, snap) + settle * 0.75;
        armRz = THREE.MathUtils.lerp(-1.45, -0.1, snap);
        torsoY = THREE.MathUtils.lerp(-0.8, 0.12, snap) * (1 - settle);
      } else if (model.kind === 'chalky') {
        // 小粉丟粉筆：快速右臂後拉並明確向前甩出延伸
        if (actP < 0.3) {
          const p = ease(actP / 0.3);
          armRx = THREE.MathUtils.lerp(armBaseR.x, 0.85, p);
          armRz = THREE.MathUtils.lerp(armBaseR.z, -0.35, p);
          torsoY = -0.32 * p;
        } else {
          const p = ease(Math.min(1, (actP - 0.3) / 0.4));
          armRx = THREE.MathUtils.lerp(0.85, -1.78 - clampedPitch * 0.55, p);
          armRz = THREE.MathUtils.lerp(-0.35, 0.08, p);
          torsoY = THREE.MathUtils.lerp(-0.32, 0.24, p);
        }
        armLx = -0.55;
        armLz = 0.38;
      } else if (model.kind === 'bang') {
        // 小翔手指槍「砰！」：右臂上揚後座 + 帥氣側身
        const kick = Math.sin(actP * Math.PI);
        armRx = armBaseR.x - clampedPitch * 0.72 - 0.65 * kick;
        armRz = -0.06;
        armLx = 0.28;
        armLz = 0.38 + kick * 0.14;
        torsoY = -0.18 * kick;
      }
    } else if (action === 'fan_charge') {
      // 阿凱技能1蓄力：雙掌高舉朝前張開蓄勢，隨蓄力值張開雙臂微往後蓄力
      const c = Math.min(1, charge);
      armLx = -1.72 - clampedPitch * 0.62;
      armRx = -1.72 - clampedPitch * 0.62;
      armLz = 0.22 + c * 0.34;
      armRz = -0.22 - c * 0.34;
      torsoX -= 0.16 * c;
    } else if (action === 'fan') {
      // 阿凱技能1：五指齊射（雙掌向前大張一口氣放出）
      const thrust = Math.sin(actP * Math.PI);
      armLx = -1.62 - clampedPitch * 0.62;
      armRx = -1.62 - clampedPitch * 0.62;
      armLz = 0.2 + thrust * 0.58;
      armRz = -0.2 - thrust * 0.58;
      torsoX += 0.22 * thrust;
    } else if (action === 'megaball') {
      // 阿凱絕招：橡皮筋大球（雙手高舉過頭猛力砸投）
      if (actP < 0.42) {
        const p = ease(actP / 0.42);
        armLx = THREE.MathUtils.lerp(armBaseL.x, -2.85, p);
        armRx = THREE.MathUtils.lerp(armBaseR.x, -2.85, p);
        armLz = 0.28;
        armRz = -0.28;
        torsoX -= 0.26 * p;
        extraLift = 0.06 * p;
      } else {
        const p = ease((actP - 0.42) / 0.58);
        armLx = THREE.MathUtils.lerp(-2.85, -0.75 - clampedPitch * 0.4, p);
        armRx = THREE.MathUtils.lerp(-2.85, -0.75 - clampedPitch * 0.4, p);
        armLz = 0.38;
        armRz = -0.38;
        torsoX += THREE.MathUtils.lerp(-0.26, 0.32, p);
      }
    } else if (action === 'eraser') {
      // 小粉技能1：板擦爆彈（高舉過頭重砸拋出）
      if (actP < 0.4) {
        const p = ease(actP / 0.4);
        armRx = THREE.MathUtils.lerp(armBaseR.x, -2.75, p);
        armRz = -0.25;
        armLx = -0.75 * p;
        armLz = 0.55 * p;
        torsoX -= 0.22 * p;
        torsoY = -0.28 * p;
      } else {
        const p = ease((actP - 0.4) / 0.6);
        armRx = THREE.MathUtils.lerp(-2.75, -0.55 - clampedPitch * 0.45, p);
        armRz = 0.1;
        armLx = 0.35 * p;
        armLz = 0.45;
        torsoX += THREE.MathUtils.lerp(-0.22, 0.3, p);
        torsoY = THREE.MathUtils.lerp(-0.28, 0.3, p);
      }
    } else if (action === 'barrier') {
      // 小粉技能2：粉筆結界（雙手前伸於身前水平拉開畫線，不張成 T-pose）
      const sweep = ease(Math.min(1, actP / 0.78));
      armLx = -1.62 - clampedPitch * 0.35;
      armRx = -1.62 - clampedPitch * 0.35;
      armLz = THREE.MathUtils.lerp(0.06, 0.52, sweep);
      armRz = THREE.MathUtils.lerp(-0.06, -0.52, sweep);
      torsoX += 0.14 * Math.sin(actP * Math.PI);
    } else if (action === 'smoke_ult') {
      // 小粉絕招：板擦大風暴（高舉雙手連續猛拍板擦）
      const clap = Math.abs(Math.sin(actP * Math.PI * 3));
      armLx = -2.55;
      armRx = -2.55;
      armLz = 0.08 + clap * 0.58;
      armRz = -0.08 - clap * 0.58;
      extraLift = Math.sin(actP * Math.PI) * 0.14;
      torsoX -= 0.14 * Math.sin(actP * Math.PI);
    } else if (action === 'rapid') {
      // 小翔技能1：雙指連發（左右手交替高速指槍後座）
      const beat = Math.sin(time * 28);
      armRx = -1.42 - clampedPitch * 0.72 - Math.max(0, beat) * 0.48;
      armLx = -1.42 - clampedPitch * 0.72 - Math.max(0, -beat) * 0.48;
      armRz = -0.14;
      armLz = 0.14;
      torsoY = beat * 0.14;
      torsoX += 0.1;
    } else if (action === 'paper_plane') {
      // 小翔絕招：紙飛機轟炸（俐落後拉蓄勢再高舉前拋放飛）
      if (actP < 0.28) {
        const p = ease(actP / 0.28);
        armRx = THREE.MathUtils.lerp(armBaseR.x, 0.75, p);
        armRz = -0.35;
        armLx = -1.25 * p;
        armLz = 0.28;
        torsoY = -0.35 * p;
        torsoX -= 0.18 * p;
      } else {
        const p = ease(Math.min(1, (actP - 0.28) / 0.36));
        armRx = THREE.MathUtils.lerp(0.75, -2.18 - clampedPitch * 0.5, p);
        armRz = -0.08;
        armLx = THREE.MathUtils.lerp(-1.25, 0.35, p);
        armLz = 0.42;
        torsoY = THREE.MathUtils.lerp(-0.35, 0.26, p);
        torsoX += THREE.MathUtils.lerp(-0.18, 0.14, p);
      }
    }
  } else if (throwP >= 0) {
    // 兼容舊版通用投擲進度
    armK = Math.min(1, k * 2.4);
    if (isBang) {
      armRx = armBaseR.x - clampedPitch * 0.72 - 0.55 * Math.sin(Math.min(1, throwP) * Math.PI);
    } else if (throwP < 0.5) {
      armRx = THREE.MathUtils.lerp(armBaseR.x, 1.0, ease(throwP / 0.5));
    } else {
      armRx = THREE.MathUtils.lerp(1.0, -1.8, ease((throwP - 0.5) / 0.5));
    }
  }

  model.root.position.y = Math.abs(Math.sin(cyc)) * 0.035 * walk + extraLift;
  r.torso.scale.y = 1 + Math.sin(time * 2.2 + phase) * 0.015;
  approach(r.torso.rotation, 'x', torsoX, k);
  approach(r.torso.rotation, 'y', torsoY, kFast);

  approach(r.armL.rotation, 'x', armLx, armK);
  approach(r.armL.rotation, 'z', armLz, armK);
  approach(r.armR.rotation, 'x', armRx, armK);
  approach(r.armR.rotation, 'z', armRz, armK);

  // 阿凱：兩手間的橡皮筋（蓄力時繃緊，放開瞬間彈回）
  const kaiBand = model.root.userData.kaiBand;
  if (kaiBand) {
    const drawing = charge > 0.02 && action !== 'fan_charge' && action !== 'fan' && !(action === 'primary' && actP > 0.12);
    const releasing = action === 'primary' && actP >= 0 && actP <= 0.12;
    kaiBand.visible = drawing || releasing;
    if (kaiBand.visible) {
      model.root.updateMatrixWorld(true);
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      r.armL.userData.hand.getWorldPosition(a);
      r.armR.userData.hand.getWorldPosition(b);
      model.root.worldToLocal(a);
      model.root.worldToLocal(b);
      const dir = b.clone().sub(a);
      const len = Math.max(0.05, dir.length());
      kaiBand.position.copy(a).addScaledVector(dir, 0.5);
      kaiBand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      const thin = releasing ? 1.5 : 1 - Math.min(1, charge) * 0.45;
      kaiBand.scale.set(thin, len, thin);
    }
  }

  // 頭部抬頭／低頭 + 受擊後仰 + 被封技時的暈眩左右晃動
  const headX = headPitchX - 0.3 * flinch;
  const headY = silenced ? Math.sin(time * 7.5) * 0.28 : Math.sin(time * 0.8 + phase) * 0.16 * (1 - walk);
  const headZ = silenced ? Math.sin(time * 9.5) * 0.22 : 0;
  approach(r.head.rotation, 'x', headX, kFast);
  approach(r.head.rotation, 'y', headY, k);
  approach(r.head.rotation, 'z', headZ, k);

  // 小翔的圍巾飄動（連發或移動時飄動更劇烈）
  if (r.torso.userData.scarfTail) {
    const scarfBoost = action === 'rapid' || action === 'paper_plane' ? 0.32 : 0;
    r.torso.userData.scarfTail.rotation.x = 0.18 + Math.sin(time * 5 + phase) * 0.12 + walk * 0.25 + scarfBoost;
  }
}
