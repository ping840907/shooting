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

/**
 * Builds the sunlit 3D afternoon classroom and returns colliders & animated props.
 */
export function buildClassroom(scene) {
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  // Warm golden afternoon sky & light atmospheric fog
  scene.background = new THREE.Color(0xf8cf8a);
  scene.fog = new THREE.FogExp2(0xf5d9a8, 0.022);

  // Lighting: Golden hour sun streaming from left windows (-X)
  const hemiLight = new THREE.HemisphereLight(0xfff4d6, 0xb68d62, 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffd584, 1.55);
  sunLight.position.set(-10, 7.5, 2.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 26;
  sunLight.shadow.camera.left = -10;
  sunLight.shadow.camera.right = 10;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  scene.add(sunLight);

  // Fill bounce light from chalkboard side
  const bounceLight = new THREE.PointLight(0xffe9be, 0.55, 18);
  bounceLight.position.set(2.5, 3.2, -3.5);
  scene.add(bounceLight);

  const W = 11.4; // X: -5.7 .. +5.7
  const H = 4.6;  // Y: 0 .. 4.6
  const D = 13.6; // Z: -7.8 (front chalkboard) .. +5.8 (back wall)
  const Z_FRONT = -7.8;
  const Z_BACK = 5.8;

  // Materials
  const wallCreamMat = new THREE.MeshToonMaterial({ color: 0xf4ebd5 });
  const wallLowerMat = new THREE.MeshToonMaterial({ color: 0xd8cdb2 });
  const woodMat = new THREE.MeshToonMaterial({ color: 0xc58953 });
  const darkWoodMat = new THREE.MeshToonMaterial({ color: 0x8d582e });
  const metalMat = new THREE.MeshToonMaterial({ color: 0x4b535c });
  const ceilingMat = new THREE.MeshToonMaterial({ color: 0xfaf6ec });

  // Floor
  const floorTex = createFloorTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (Z_FRONT + Z_BACK) / 2);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, (Z_FRONT + Z_BACK) / 2);
  roomGroup.add(ceiling);

  // Front wall (chalkboard side)
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallCreamMat);
  frontWall.position.set(0, H / 2, Z_FRONT);
  frontWall.receiveShadow = true;
  roomGroup.add(frontWall);

  // Lower wainscoting strip on front & right wall
  const frontWainscot = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.1), wallLowerMat);
  frontWainscot.position.set(0, 0.55, Z_FRONT + 0.01);
  roomGroup.add(frontWainscot);

  // Right wall (corridor side with upper transom windows & sliding door)
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallCreamMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(W / 2, H / 2, (Z_FRONT + Z_BACK) / 2);
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  // Classroom door on right-front wall
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 1.25), darkWoodMat);
  doorFrame.position.set(W / 2 - 0.06, 1.25, -5.6);
  roomGroup.add(doorFrame);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 1.0, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.65 })
  );
  doorGlass.position.set(W / 2 - 0.06, 1.72, -5.6);
  roomGroup.add(doorGlass);

  // Back wall
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallCreamMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, H / 2, Z_BACK);
  roomGroup.add(backWall);

  // Left wall with tall sunlit windows (-X)
  const leftLowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, D), wallLowerMat);
  leftLowerWall.position.set(-W / 2, 0.575, (Z_FRONT + Z_BACK) / 2);
  roomGroup.add(leftLowerWall);

  const leftTopBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, D), wallCreamMat);
  leftTopBeam.position.set(-W / 2, H - 0.425, (Z_FRONT + Z_BACK) / 2);
  roomGroup.add(leftTopBeam);

  // Window pillars along left wall
  for (let z = Z_FRONT + 0.5; z <= Z_BACK - 0.5; z += 3.2) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, H, 0.45), wallCreamMat);
    pillar.position.set(-W / 2, H / 2, z);
    roomGroup.add(pillar);
  }

  // Golden glowing window panes + diagonal volumetric sunbeams!
  const sunbeams = [];
  for (let i = 0; i < 4; i++) {
    const zPos = -5.7 + i * 3.2;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 2.55),
      new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0.55 })
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-W / 2 + 0.08, 2.42, zPos);
    roomGroup.add(glass);

    // Window wooden sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 2.85), woodMat);
    sill.position.set(-W / 2 + 0.14, 1.16, zPos);
    roomGroup.add(sill);

    // Diagonal golden sunbeam shaft
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.4), beamMat);
    beam.position.set(-2.9, 1.7, zPos + 0.4);
    beam.rotation.z = -0.48;
    beam.rotation.y = 0.18;
    roomGroup.add(beam);
    sunbeams.push(beam);
  }

  // Chalkboard (Front Wall)
  const boardTex = createChalkboardTexture();
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.2, 0.08),
    new THREE.MeshLambertMaterial({ map: boardTex })
  );
  boardMesh.position.set(0, 2.2, Z_FRONT + 0.06);
  roomGroup.add(boardMesh);

  // Wooden chalkboard frame & chalk tray
  const tray = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.1, 0.24), darkWoodMat);
  tray.position.set(0, 1.07, Z_FRONT + 0.16);
  roomGroup.add(tray);

  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.1, 0.14), darkWoodMat);
  topTrim.position.set(0, 3.33, Z_FRONT + 0.08);
  roomGroup.add(topTrim);

  // Wall clock above chalkboard
  const clockMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.08, 28),
    new THREE.MeshLambertMaterial({ map: createClockTexture() })
  );
  clockMesh.rotation.x = Math.PI / 2;
  clockMesh.position.set(0, 3.92, Z_FRONT + 0.08);
  roomGroup.add(clockMesh);

  // Teacher Podium
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.02, 0.85), woodMat);
  podium.position.set(2.3, 0.51, -6.15);
  podium.castShadow = true;
  podium.receiveShadow = true;
  roomGroup.add(podium);

  // Poster boards on right wall
  const posterColors = [0xffb703, 0x8ecae6, 0xff9aa2, 0x95d5b2];
  posterColors.forEach((col, i) => {
    const poster = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.0, 0.78),
      new THREE.MeshToonMaterial({ color: col })
    );
    poster.position.set(W / 2 - 0.04, 2.35, -3.2 + i * 1.45);
    roomGroup.add(poster);
  });

  // Student Desks (3 columns x 3 rows) with collision AABBs
  const colliders = [];
  const bookPalette = [0x4ea8de, 0xf28482, 0x52b788, 0xf4a261, 0x9b5de5, 0xf6bd60];
  const deskCols = [-3.1, 0, 3.1];
  const deskRows = [-4.3, -2.0, 0.3];

  deskRows.forEach((z, rIdx) => {
    deskCols.forEach((x, cIdx) => {
      // Leave slight open sightline right in front of player (player is at z = 3.1)
      const desk = createDesk(woodMat, metalMat, bookPalette[(rIdx * 3 + cIdx) % bookPalette.length]);
      desk.position.set(x, 0, z);
      roomGroup.add(desk);

      colliders.push({
        type: 'desk',
        box: new THREE.Box3(
          new THREE.Vector3(x - 0.62, 0, z - 0.4),
          new THREE.Vector3(x + 0.62, 0.85, z + 0.4)
        ),
      });
    });
  });

  // Podium collider
  colliders.push({
    type: 'podium',
    box: new THREE.Box3(
      new THREE.Vector3(2.3 - 0.78, 0, -6.15 - 0.45),
      new THREE.Vector3(2.3 + 0.78, 1.05, -6.15 + 0.45)
    ),
  });

  // Ceiling fans
  const ceilingFans = [];
  [-3.8, 0.4].forEach((fz) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, H - 0.35, fz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 10), metalMat);
    stem.position.y = 0.16;
    fanGroup.add(stem);

    const bladesGroup = new THREE.Group();
    const bladeMat = new THREE.MeshToonMaterial({ color: 0xf7f2e7 });
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 1.15), bladeMat);
      blade.position.z = 0.6;
      const holder = new THREE.Group();
      holder.rotation.y = (b / 3) * Math.PI * 2;
      holder.add(blade);
      bladesGroup.add(holder);
    }
    fanGroup.add(bladesGroup);
    roomGroup.add(fanGroup);
    ceilingFans.push(bladesGroup);
  });

  // Floating sunlit dust motes
  const dustCount = 140;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * (W - 1.2);
    dustPos[i * 3 + 1] = 0.5 + Math.random() * (H - 1.0);
    dustPos[i * 3 + 2] = Z_FRONT + 0.8 + Math.random() * (D - 2.0);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfff1c1,
    size: 0.065,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  roomGroup.add(dustPoints);

  const bounds = {
    minX: -W / 2 + 0.25,
    maxX: W / 2 - 0.25,
    minY: 0.08,
    maxY: H - 0.2,
    minZ: Z_FRONT + 0.22,
    maxZ: Z_BACK - 0.25,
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
    update,
  };
}
