import * as THREE from 'three';

function createChalkboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Deep pine green chalkboard base
  ctx.fillStyle = '#1d4736';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle chalk smudge clouds
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const r = 40 + Math.random() * 110;
    const grad = ctx.createRadialGradient(x, y, 5, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.035)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Right vertical duty column (值日生)
  ctx.strokeStyle = 'rgba(248, 246, 238, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(860, 42, 120, 420);
  ctx.fillStyle = '#f8f6ee';
  ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ['值', '日', '生', '・', '小', '粉'].forEach((ch, idx) => {
    ctx.fillText(ch, 920, 96 + idx * 58);
  });

  // Left schedule header
  ctx.textAlign = 'left';
  ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#ffe082';
  ctx.fillText('三年二班  下課十分鐘！', 56, 98);

  // Cute chalk rules
  ctx.font = 'bold 28px "Noto Sans TC", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('★ 教室想像力大作戰規則：', 62, 165);
  ctx.font = '24px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#cfe8dc';
  ctx.fillText('1. 不准傷到同學（被點到要乖乖舉手！）', 72, 212);
  ctx.fillText('2. 橡皮筋・粉筆板擦・手指槍全開！', 72, 254);
  ctx.fillText('3. 老師走過來要立刻裝作寫數學題', 72, 296);

  // Playful math & stick-figure doodle
  ctx.strokeStyle = '#ff9aa2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(690, 215, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(690, 239);
  ctx.lineTo(690, 305);
  ctx.moveTo(690, 260);
  ctx.lineTo(750, 245); // finger gun pose!
  ctx.moveTo(690, 265);
  ctx.lineTo(652, 285);
  ctx.moveTo(690, 305);
  ctx.lineTo(665, 355);
  ctx.moveTo(690, 305);
  ctx.lineTo(718, 355);
  ctx.stroke();

  ctx.fillStyle = '#8ce0ff';
  ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
  ctx.fillText('砰！咻—', 755, 242);

  // Funny chalk equation
  ctx.fillStyle = '#fff5b8';
  ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
  ctx.fillText('1 + 1 = 田   (想像力 = ∞)', 72, 390);

  // Chalk stars
  ctx.fillStyle = '#ffd166';
  ctx.font = '32px sans-serif';
  ctx.fillText('★   ☆   ★', 580, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tile = 64;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#e6d7bd' : '#dfd0b4';
      ctx.fillRect(x * tile, y * tile, tile, tile);
      // Terrazzo speckles
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = s % 2 === 0 ? 'rgba(130,110,85,0.16)' : 'rgba(255,250,240,0.22)';
        ctx.fillRect(
          x * tile + Math.random() * tile,
          y * tile + Math.random() * tile,
          3,
          3
        );
      }
      ctx.strokeStyle = 'rgba(110,92,70,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x * tile, y * tile, tile, tile);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#3d2b1f';
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.strokeStyle = '#22262c';
    ctx.stroke();
  }
  // 3:10 PM afternoon recess!
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(185, 134);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ea5b2b';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(176, 86);
  ctx.stroke();

  ctx.fillStyle = '#22262c';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDesk(woodMat, metalMat, accentColor) {
  const group = new THREE.Group();

  // Desktop surface
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.72), woodMat);
  top.position.y = 0.76;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Under-desk cubby box
  const cubby = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 0.56), woodMat);
  cubby.position.y = 0.64;
  cubby.castShadow = true;
  group.add(cubby);

  // 4 metal legs
  const legGeo = new THREE.BoxGeometry(0.055, 0.72, 0.055);
  [
    [-0.52, 0.36, -0.28],
    [0.52, 0.36, -0.28],
    [-0.52, 0.36, 0.28],
    [0.52, 0.36, 0.28],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  });

  // Textbook & pencil case prop on desk
  const bookMat = new THREE.MeshToonMaterial({ color: accentColor });
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.24), bookMat);
  book.position.set(-0.24, 0.82, -0.06);
  book.rotation.y = 0.16;
  group.add(book);

  const pencilBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.05, 0.09),
    new THREE.MeshToonMaterial({ color: 0xf4a226 })
  );
  pencilBox.position.set(0.28, 0.825, 0.08);
  pencilBox.rotation.y = -0.18;
  group.add(pencilBox);

  // Wooden chair behind desk
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.46), woodMat);
  chairSeat.position.set(0, 0.46, 0.55);
  group.add(chairSeat);

  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.05), woodMat);
  chairBack.position.set(0, 0.78, 0.76);
  group.add(chairBack);

  const cLegGeo = new THREE.BoxGeometry(0.04, 0.45, 0.04);
  [
    [-0.22, 0.225, 0.36],
    [0.22, 0.225, 0.36],
    [-0.22, 0.225, 0.74],
    [0.22, 0.225, 0.74],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(cLegGeo, metalMat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  });

  return group;
}

function createWhiteboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Playful marker doodles
  ctx.strokeStyle = '#2c8bd6';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 175, 110);
  ctx.fillStyle = '#ea5b2b';
  ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
  ctx.fillText('安全掩體', 44, 92);

  ctx.strokeStyle = '#2d8a75';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(240, 190);
  ctx.quadraticCurveTo(330, 50, 455, 165);
  ctx.stroke();

  // Ricochet sketch arrows
  ctx.fillStyle = '#d9822b';
  ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
  ctx.fillText('反彈路線 ↗↘', 265, 232);
  ctx.fillStyle = '#525965';
  ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
  ctx.fillText('※ 下課禁止奔跑（大概）', 36, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMovableBoard(woodMat, metalMat, isCork = false) {
  const group = new THREE.Group();

  // Metal rolling legs & crossbar
  [-0.86, 0.86].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), metalMat);
    leg.position.set(lx, 0.98, 0);
    leg.castShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.44), metalMat);
    foot.position.set(lx, 0.07, 0);
    group.add(foot);

    [-0.17, 0.17].forEach((wz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), metalMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(lx, 0.045, wz);
      group.add(wheel);
    });
  });

  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 0.07), metalMat);
  crossbar.position.set(0, 0.44, 0);
  group.add(crossbar);

  // Solid lower wood kick-panel so rubber bands can bounce low too
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 0.06), woodMat);
  skirt.position.set(0, 0.62, 0);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Board frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.18, 0.09), isCork ? woodMat : metalMat);
  frame.position.set(0, 1.36, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Board face
  const faceMat = isCork
    ? new THREE.MeshToonMaterial({ color: 0xc2935b })
    : new THREE.MeshLambertMaterial({ map: createWhiteboardTexture() });
  const face = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.04, 0.11), faceMat);
  face.position.set(0, 1.36, 0);
  group.add(face);

  if (isCork) {
    // Colorful pinned memo notes on both sides
    const noteCols = [0xffe066, 0xff9aa2, 0x8ecae6, 0x95d5b2, 0xfffdf7];
    noteCols.forEach((col, idx) => {
      const note = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.32, 0.125),
        new THREE.MeshToonMaterial({ color: col })
      );
      note.position.set(-0.62 + idx * 0.31, 1.36 + (idx % 2 === 0 ? 0.14 : -0.14), 0);
      note.rotation.z = (idx % 2 === 0 ? -1 : 1) * 0.08;
      group.add(note);
    });
  } else {
    // Marker tray
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), metalMat);
    tray.position.set(0, 0.8, 0.08);
    group.add(tray);
  }

  return group;
}

function createBookcase(woodMat, darkWoodMat) {
  const group = new THREE.Group();

  // Main solid wooden shell
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.85, 0.54), woodMat);
  body.position.set(0, 0.925, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark trim top & sides
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.62), darkWoodMat);
  cap.position.set(0, 1.84, 0);
  group.add(cap);

  // Shelves & colorful rows of books protruding on both faces
  const bookColors = [0xea5b2b, 0x4ea8de, 0xf6bd60, 0x52b788, 0xf28482, 0x9b5de5, 0x2d8a75];
  [0.36, 0.82, 1.28, 1.66].forEach((sy, rowIdx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.05, 0.6), darkWoodMat);
    shelf.position.set(0, sy - 0.15, 0);
    group.add(shelf);

    for (let b = 0; b < 7; b++) {
      const bw = 0.13 + ((b + rowIdx) % 3) * 0.03;
      const bh = 0.24 + ((b * 2 + rowIdx) % 3) * 0.04;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.62),
        new THREE.MeshToonMaterial({ color: bookColors[(b + rowIdx * 2) % bookColors.length] })
      );
      book.position.set(-0.62 + b * 0.21, sy + bh * 0.5 - 0.12, 0);
      group.add(book);
    }
  });

  return group;
}

function createTVCart(metalMat) {
  const group = new THREE.Group();

  // Metal rolling cart frame
  const legGeo = new THREE.BoxGeometry(0.06, 1.28, 0.06);
  [
    [-0.58, 0.64, -0.34],
    [0.58, 0.64, -0.34],
    [-0.58, 0.64, 0.34],
    [0.58, 0.64, 0.34],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  // Lower & upper shelves
  [0.18, 0.72, 1.24].forEach((sy) => {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 0.78), metalMat);
    tray.position.set(0, sy, 0);
    tray.castShadow = true;
    tray.receiveShadow = true;
    group.add(tray);
  });

  // Classic VCR player on middle shelf
  const vcr = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.18, 0.52),
    new THREE.MeshToonMaterial({ color: 0x343a40 })
  );
  vcr.position.set(0, 0.84, 0);
  group.add(vcr);

  // Boxy CRT TV on top shelf!
  const tvBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.64, 0.7),
    new THREE.MeshToonMaterial({ color: 0x5c646d })
  );
  tvBody.position.set(0, 1.56, 0);
  tvBody.castShadow = true;
  tvBody.receiveShadow = true;
  group.add(tvBody);

  // Glossy retro dark teal screen on both front/back illusion
  const screenMat = new THREE.MeshToonMaterial({ color: 0x264653 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.48, 0.73), screenMat);
  screen.position.set(-0.04, 1.57, 0);
  group.add(screen);

  // Safety tie-down strap around CRT
  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.7, 0.74),
    new THREE.MeshToonMaterial({ color: 0xea5b2b })
  );
  strap.position.set(0.18, 1.56, 0);
  group.add(strap);

  return group;
}

function createStackedDeskCover(woodMat, metalMat) {
  const group = new THREE.Group();

  // Base desk
  const base = createDesk(woodMat, metalMat, 0x4ea8de);
  base.position.set(0, 0, -0.06);
  group.add(base);

  // Side shield board propped against the front
  const shieldBoard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.82, 0.08), woodMat);
  shieldBoard.position.set(0, 0.42, 0.34);
  shieldBoard.castShadow = true;
  shieldBoard.receiveShadow = true;
  group.add(shieldBoard);

  // Second stacked desk flipped sideways on top for chest-high fort!
  const upperTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.62, 0.09), woodMat);
  upperTop.position.set(0, 1.11, -0.02);
  upperTop.castShadow = true;
  upperTop.receiveShadow = true;
  group.add(upperTop);

  // Overturned chair legs sticking up playfully
  [-0.45, 0.45].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.055), metalMat);
    leg.position.set(lx, 1.11, -0.34);
    group.add(leg);
  });

  const bookPile = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.16, 0.28),
    new THREE.MeshToonMaterial({ color: 0xf4a226 })
  );
  bookPile.position.set(0.34, 0.88, 0.12);
  group.add(bookPile);

  return group;
}

function createLocker(colorHex) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshToonMaterial({ color: colorHex });
  const trimMat = new THREE.MeshToonMaterial({ color: 0x3f4750 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.05, 1.4), bodyMat);
  cabinet.position.set(0, 1.025, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Twin locker doors seam & handles
  const seam = new THREE.Mesh(new THREE.BoxGeometry(1.23, 1.9, 0.04), trimMat);
  seam.position.set(0, 1.02, 0);
  group.add(seam);

  [-0.14, 0.14].forEach((hz) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 0.05), trimMat);
    handle.position.set(0, 1.12, hz);
    group.add(handle);
  });

  // Top vent louver bar
  const vent = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.92), trimMat);
  vent.position.set(0, 1.84, 0);
  group.add(vent);

  return group;
}

/**
 * Builds the sunlit 3D afternoon classroom and returns colliders & animated props.
 */
export function buildClassroom(scene) {
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  // Warm golden afternoon sky & light atmospheric fog tuned for 3x larger hall
  scene.background = new THREE.Color(0xf8cf8a);
  scene.fog = new THREE.FogExp2(0xf5d9a8, 0.011);

  // Lighting: Golden hour sun streaming from left windows (-X)
  const hemiLight = new THREE.HemisphereLight(0xfff4d6, 0xb68d62, 0.96);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffd584, 1.55);
  sunLight.position.set(-16, 11, 3);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 45;
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16;
  sunLight.shadow.camera.bottom = -16;
  scene.add(sunLight);

  // Fill bounce lights across the spacious classroom
  const bounceLightFront = new THREE.PointLight(0xffe9be, 0.65, 28);
  bounceLightFront.position.set(3.5, 4.2, -7.0);
  scene.add(bounceLightFront);

  const bounceLightBack = new THREE.PointLight(0xffe9be, 0.5, 24);
  bounceLightBack.position.set(2.5, 4.2, 4.5);
  scene.add(bounceLightBack);

  // ~3.1x larger floor area (480 m² vs 155 m²)
  const W = 20.0; // X: -10.0 .. +10.0
  const H = 5.8;  // Y: 0 .. 5.8
  const D = 24.0; // Z: -14.0 (front chalkboard) .. +10.0 (back wall)
  const Z_FRONT = -14.0;
  const Z_BACK = 10.0;
  const Z_MID = (Z_FRONT + Z_BACK) / 2;

  // Materials
  const wallCreamMat = new THREE.MeshToonMaterial({ color: 0xf4ebd5 });
  const wallLowerMat = new THREE.MeshToonMaterial({ color: 0xd8cdb2 });
  const woodMat = new THREE.MeshToonMaterial({ color: 0xc58953 });
  const darkWoodMat = new THREE.MeshToonMaterial({ color: 0x8d582e });
  const metalMat = new THREE.MeshToonMaterial({ color: 0x4b535c });
  const ceilingMat = new THREE.MeshToonMaterial({ color: 0xfaf6ec });

  // Floor
  const floorTex = createFloorTexture();
  floorTex.repeat.set(9, 11);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, Z_MID);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, Z_MID);
  roomGroup.add(ceiling);

  // Front wall (chalkboard side)
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallCreamMat);
  frontWall.position.set(0, H / 2, Z_FRONT);
  frontWall.receiveShadow = true;
  roomGroup.add(frontWall);

  const frontWainscot = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.15), wallLowerMat);
  frontWainscot.position.set(0, 0.575, Z_FRONT + 0.01);
  roomGroup.add(frontWainscot);

  // Right wall is built later as segments with two doorways leading to the corridor.

  // Back wall + student cubby lockers
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallCreamMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, H / 2, Z_BACK);
  roomGroup.add(backWall);

  const backCabinet = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.05, 0.55), woodMat);
  backCabinet.position.set(0, 0.525, Z_BACK - 0.3);
  roomGroup.add(backCabinet);

  const backBulletin = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.75, 0.08),
    new THREE.MeshToonMaterial({ color: 0x2c6e49 })
  );
  backBulletin.position.set(0, 2.4, Z_BACK - 0.06);
  roomGroup.add(backBulletin);

  // Left wall with 6 tall sunlit windows (-X)
  const leftLowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.2, D), wallLowerMat);
  leftLowerWall.position.set(-W / 2, 0.6, Z_MID);
  roomGroup.add(leftLowerWall);

  const leftTopBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.1, D), wallCreamMat);
  leftTopBeam.position.set(-W / 2, H - 0.55, Z_MID);
  roomGroup.add(leftTopBeam);

  // Window pillars along left wall
  for (let z = Z_FRONT + 0.6; z <= Z_BACK - 0.4; z += 3.8) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, H, 0.48), wallCreamMat);
    pillar.position.set(-W / 2, H / 2, z);
    roomGroup.add(pillar);
  }

  // 6 Golden glowing window panes + diagonal volumetric sunbeams!
  const sunbeams = [];
  for (let i = 0; i < 6; i++) {
    const zPos = -11.5 + i * 3.8;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 3.4),
      new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0.54 })
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-W / 2 + 0.09, 2.95, zPos);
    roomGroup.add(glass);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 3.45), woodMat);
    sill.position.set(-W / 2 + 0.16, 1.22, zPos);
    roomGroup.add(sill);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.0), beamMat);
    beam.position.set(-6.2, 2.2, zPos + 0.5);
    beam.rotation.z = -0.48;
    beam.rotation.y = 0.18;
    roomGroup.add(beam);
    sunbeams.push(beam);
  }

  // Wide Double Chalkboard (Front Wall)
  const boardTex = createChalkboardTexture();
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 2.55, 0.09),
    new THREE.MeshLambertMaterial({ map: boardTex })
  );
  boardMesh.position.set(0, 2.45, Z_FRONT + 0.06);
  roomGroup.add(boardMesh);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.11, 0.26), darkWoodMat);
  tray.position.set(0, 1.15, Z_FRONT + 0.17);
  roomGroup.add(tray);

  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.11, 0.15), darkWoodMat);
  topTrim.position.set(0, 3.76, Z_FRONT + 0.08);
  roomGroup.add(topTrim);

  // Wall clock above chalkboard
  const clockMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.09, 28),
    new THREE.MeshLambertMaterial({ map: createClockTexture() })
  );
  clockMesh.rotation.x = Math.PI / 2;
  clockMesh.position.set(0, 4.55, Z_FRONT + 0.09);
  roomGroup.add(clockMesh);

  // Teacher Podium
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 0.92), woodMat);
  podium.position.set(3.4, 0.525, -11.6);
  podium.castShadow = true;
  podium.receiveShadow = true;
  roomGroup.add(podium);

  // Colorful art posters on right wall
  const posterColors = [0xffb703, 0x8ecae6, 0xff9aa2, 0x95d5b2, 0xf4a261, 0xb8c0ff];
  posterColors.forEach((col, i) => {
    const poster = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.25, 0.98),
      new THREE.MeshToonMaterial({ color: col })
    );
    poster.position.set(W / 2 - 0.05, 2.75, -8.2 + i * 2.3);
    roomGroup.add(poster);
  });

  // Student Desks (4 columns x 4 rows = 16 desks with generous wide dash aisles!)
  const colliders = [];
  const bookPalette = [0x4ea8de, 0xf28482, 0x52b788, 0xf4a261, 0x9b5de5, 0xf6bd60];
  const deskCols = [-6.4, -2.2, 2.2, 6.4];
  const deskRows = [-8.8, -4.8, -0.8, 3.2];

  deskRows.forEach((z, rIdx) => {
    deskCols.forEach((x, cIdx) => {
      const desk = createDesk(woodMat, metalMat, bookPalette[(rIdx * 4 + cIdx) % bookPalette.length]);
      desk.position.set(x, 0, z);
      roomGroup.add(desk);

      colliders.push({
        type: 'desk',
        box: new THREE.Box3(
          new THREE.Vector3(x - 0.62, 0, z - 0.4),
          new THREE.Vector3(x + 0.62, 0.8, z + 0.4)
        ),
      });
    });
  });

  // Podium collider
  colliders.push({
    type: 'podium',
    isTall: false,
    box: new THREE.Box3(
      new THREE.Vector3(3.4 - 0.9, 0, -11.6 - 0.48),
      new THREE.Vector3(3.4 + 0.9, 1.08, -11.6 + 0.48)
    ),
  });

  // 7 Authentic Classroom Standing/Crouching Cover Obstacles (placed in open aisles!)
  const coverMeshes = [podium, frontWall, backWall, leftLowerWall];
  const coverConfigs = [
    {
      mesh: createMovableBoard(woodMat, metalMat, false),
      pos: [-4.3, 0, -3.0],
      min: [-5.3, 0, -3.22],
      max: [-3.3, 1.95, -2.78],
    },
    {
      mesh: createMovableBoard(woodMat, metalMat, true),
      pos: [4.3, 0, -6.8],
      min: [3.3, 0, -7.02],
      max: [5.3, 1.95, -6.58],
    },
    {
      mesh: createStackedDeskCover(woodMat, metalMat),
      pos: [0.0, 0, -3.0],
      min: [-0.85, 0, -3.48],
      max: [0.85, 1.42, -2.52],
    },
    {
      mesh: createBookcase(woodMat, darkWoodMat),
      pos: [-4.3, 0, 1.2],
      min: [-5.15, 0, 0.86],
      max: [-3.45, 1.85, 1.54],
    },
    {
      mesh: createTVCart(metalMat),
      pos: [4.3, 0, 1.2],
      min: [3.6, 0, 0.76],
      max: [5.0, 1.88, 1.64],
    },
    {
      mesh: createLocker(0x6d9886),
      pos: [-8.8, 0, -5.0],
      min: [-9.5, 0, -5.7],
      max: [-8.1, 2.05, -4.3],
    },
    {
      mesh: createLocker(0x6b8cae),
      pos: [8.8, 0, -5.0],
      min: [8.1, 0, -5.7],
      max: [9.5, 2.05, -4.3],
    },
  ];

  coverConfigs.forEach(({ mesh, pos, min, max }) => {
    mesh.position.set(pos[0], pos[1], pos[2]);
    roomGroup.add(mesh);
    mesh.traverse((o) => {
      if (o.isMesh) coverMeshes.push(o);
    });
    colliders.push({
      type: 'cover',
      isTall: true,
      box: new THREE.Box3(
        new THREE.Vector3(min[0], min[1], min[2]),
        new THREE.Vector3(max[0], max[1], max[2])
      ),
    });
  });


  // ==================== RIGHT WALL WITH DOORWAYS + LONG CORRIDOR ====================
  const addWallBox = (x0, x1, y0, y1, z0, z1, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    // Avoid classroom furniture shadows bleeding onto the corridor-facing walls.
    m.receiveShadow = false;
    roomGroup.add(m);
    coverMeshes.push(m);
    if (solid) {
      colliders.push({
        type: 'wall',
        isTall: true,
        box: new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)),
      });
    }
    return m;
  };

  const DOOR_HALF = 0.85;
  const DOOR_H = 2.7;
  const doorZs = [-11.2, 6.2];
  const WX0 = W / 2 - 0.15;
  const WX1 = W / 2 + 0.15;
  const segEdges = [Z_FRONT - 0.3, doorZs[0] - DOOR_HALF, doorZs[0] + DOOR_HALF, doorZs[1] - DOOR_HALF, doorZs[1] + DOOR_HALF, Z_BACK + 0.3];
  const addInnerShadowFace = (y0, y1, z0, z1) => {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), wallCreamMat);
    face.rotation.y = -Math.PI / 2;
    face.position.set(WX0 - 0.005, (y0 + y1) / 2, (z0 + z1) / 2);
    face.receiveShadow = true;
    roomGroup.add(face);
  };
  addWallBox(WX0, WX1, 0, H, segEdges[0], segEdges[1], wallCreamMat).castShadow = true;
  addInnerShadowFace(0, H, segEdges[0], segEdges[1]);
  addWallBox(WX0, WX1, 0, H, segEdges[2], segEdges[3], wallCreamMat).castShadow = true;
  addInnerShadowFace(0, H, segEdges[2], segEdges[3]);
  addWallBox(WX0, WX1, 0, H, segEdges[4], segEdges[5], wallCreamMat).castShadow = true;
  addInnerShadowFace(0, H, segEdges[4], segEdges[5]);
  doorZs.forEach((dz) => {
    addWallBox(WX0, WX1, DOOR_H, H, dz - DOOR_HALF, dz + DOOR_HALF, wallCreamMat).castShadow = true;
    addInnerShadowFace(DOOR_H, H, dz - DOOR_HALF, dz + DOOR_HALF);
    [-1, 1].forEach((sd) => {
      addWallBox(WX0 - 0.03, WX1 + 0.03, 0, DOOR_H, dz + sd * DOOR_HALF - 0.05, dz + sd * DOOR_HALF + 0.05, darkWoodMat, false);
    });
    addWallBox(WX0 - 0.03, WX1 + 0.03, DOOR_H - 0.1, DOOR_H, dz - DOOR_HALF, dz + DOOR_HALF, darkWoodMat, false);
  });
  // Seal all 4 outer perimeter boundaries (classroom + corridor rectangle) with solid wall colliders
  addWallBox(-W / 2 - 0.4, WX1, 0, H, Z_FRONT - 0.4, Z_FRONT, wallCreamMat, true).visible = false;
  addWallBox(-W / 2 - 0.4, WX1, 0, H, Z_BACK, Z_BACK + 0.4, wallCreamMat, true).visible = false;
  addWallBox(-W / 2 - 0.4, -W / 2, 0, H, Z_FRONT - 0.4, Z_BACK + 0.4, wallCreamMat, true).visible = false;

  // Corridor: x 10.15..13.6, exact same length as classroom (z Z_FRONT..Z_BACK)
  const CX0 = WX1;
  const CX1 = 13.6;
  const CZ0 = Z_FRONT;
  const CZ1 = Z_BACK;
  const CW = CX1 - CX0;
  const CL = CZ1 - CZ0;
  const CMID_X = (CX0 + CX1) / 2;
  const CMID_Z = (CZ0 + CZ1) / 2;
  const corrTex = createFloorTexture();
  corrTex.repeat.set(2, 11);
  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(CW, CL), new THREE.MeshLambertMaterial({ map: corrTex, color: 0xdfe8ee }));
  corrFloor.rotation.x = -Math.PI / 2;
  corrFloor.position.set(CMID_X, 0.005, CMID_Z);
  // Keep corridor floor clean of shadows cast through the dividing wall by classroom furniture.
  corrFloor.receiveShadow = false;
  roomGroup.add(corrFloor);
  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(CW, CL), ceilingMat);
  corrCeil.rotation.x = Math.PI / 2;
  corrCeil.position.set(CMID_X, H, CMID_Z);
  roomGroup.add(corrCeil);
  const outerWallMat = new THREE.MeshToonMaterial({ color: 0xe9e1c8 });
  addWallBox(CX1, CX1 + 0.4, 0, H, CZ0 - 0.4, CZ1 + 0.4, outerWallMat);
  addWallBox(CX0 - 0.3, CX1 + 0.4, 0, H, CZ0 - 0.4, CZ0, outerWallMat);
  addWallBox(CX0 - 0.3, CX1 + 0.4, 0, H, CZ1, CZ1 + 0.4, outerWallMat);
  // Teal wainscot strip along the corridor wall
  const corrDado = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, CL), new THREE.MeshToonMaterial({ color: 0x6fa8a0 }));
  corrDado.position.set(CX1 - 0.02, 0.55, CMID_Z);
  roomGroup.add(corrDado);
  // Windows on the outer wall
  for (let i = 0; i < 4; i++) {
    const wz = CZ0 + 3.0 + i * 6.0;
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.7),
      new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.72 })
    );
    pane.rotation.y = -Math.PI / 2;
    pane.position.set(CX1 - 0.02, 2.55, wz);
    roomGroup.add(pane);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 2.4), darkWoodMat);
    frame.position.set(CX1 - 0.05, 2.55, wz);
    roomGroup.add(frame);
  }
  // Ceiling light panels + two soft lights
  for (let i = 0; i < 5; i++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.5), new THREE.MeshBasicMaterial({ color: 0xfffbe8 }));
    panel.position.set(CMID_X, H - 0.03, CZ0 + 2.4 + i * 4.8);
    roomGroup.add(panel);
  }
  [-8.0, 4.0].forEach((lz) => {
    const l = new THREE.PointLight(0xfff0d0, 0.55, 18);
    l.position.set(CMID_X, H - 0.5, lz);
    scene.add(l);
  });
  // Few obstacles: three lockers against the outer wall plus one low bench (all clear of doorways at -11.2 and 6.2)
  [[-8.2, 0x6d9886], [2.4, 0x6b8cae], [8.3, 0xc97b63]].forEach(([lz, color]) => {
    const lk = createLocker(color);
    lk.scale.set(0.5, 1, 0.9);
    lk.position.set(CX1 - 0.3, 0, lz);
    roomGroup.add(lk);
    lk.traverse((o) => { if (o.isMesh) coverMeshes.push(o); });
    colliders.push({
      type: 'cover',
      isTall: true,
      box: new THREE.Box3(new THREE.Vector3(CX1 - 0.6, 0, lz - 0.63), new THREE.Vector3(CX1, 2.05, lz + 0.63)),
    });
  });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 1.7), woodMat);
  bench.position.set(CX1 - 0.3, 0.225, -2.6);
  bench.castShadow = true;
  roomGroup.add(bench);
  coverMeshes.push(bench);
  colliders.push({
    type: 'bench',
    isTall: false,
    box: new THREE.Box3(new THREE.Vector3(CX1 - 0.55, 0, -3.45), new THREE.Vector3(CX1, 0.45, -1.75)),
  });

  // 3 Large Rotating Ceiling Fans
  const ceilingFans = [];
  [-8.5, -2.0, 4.5].forEach((fz) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, H - 0.42, fz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10), metalMat);
    stem.position.y = 0.2;
    fanGroup.add(stem);

    const bladesGroup = new THREE.Group();
    const bladeMat = new THREE.MeshToonMaterial({ color: 0xf7f2e7 });
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 1.55), bladeMat);
      blade.position.z = 0.8;
      const holder = new THREE.Group();
      holder.rotation.y = (b / 3) * Math.PI * 2;
      holder.add(blade);
      bladesGroup.add(holder);
    }
    fanGroup.add(bladesGroup);
    roomGroup.add(fanGroup);
    ceilingFans.push(bladesGroup);
  });

  // Floating sunlit dust motes across the larger hall
  const dustCount = 240;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * (W - 1.5);
    dustPos[i * 3 + 1] = 0.5 + Math.random() * (H - 1.0);
    dustPos[i * 3 + 2] = Z_FRONT + 0.8 + Math.random() * (D - 2.0);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfff1c1,
    size: 0.075,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  roomGroup.add(dustPoints);

  const bounds = {
    minX: -W / 2 + 0.3,
    maxX: CX1 - 0.3,
    minY: 0.08,
    maxY: H - 0.25,
    minZ: CZ0 + 0.25,
    maxZ: CZ1 - 0.7,
  };

  function update(dt, elapsed) {
    ceilingFans.forEach((fan, idx) => {
      fan.rotation.y += dt * (1.8 + idx * 0.25);
    });
    sunbeams.forEach((beam, idx) => {
      beam.material.opacity = 0.105 + Math.sin(elapsed * 0.8 + idx) * 0.022;
    });
    const pos = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      pos[i * 3 + 1] += Math.sin(elapsed * 0.7 + i) * dt * 0.06;
      pos[i * 3] += Math.cos(elapsed * 0.5 + i * 0.4) * dt * 0.04;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  return {
    bounds,
    colliders,
    coverMeshes,
    update,
  };
}
