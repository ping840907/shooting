import * as THREE from 'three';

const CLASSMATE_STYLES = [
  { name: '紙板小明', shirt: '#4ea8de', hat: '#ffd166', line: '算你贏啦！' },
  { name: '紙板小粉', shirt: '#2d8a75', hat: '#ffffff', line: '霧裡不算啦！', isChalkyTarget: true },
  { name: '紙板阿胖', shirt: '#52b788', hat: '#ff9f1c', line: '哎呀犯規！' },
  { name: '紙板班長', shirt: '#7b8cde', hat: '#e76f51', line: '好準喔！' },
  { name: '紙板美美', shirt: '#f28482', hat: '#f6bd60', line: '被點到了！' },
  { name: '紙板小粉', shirt: '#2d8a75', hat: '#ffe066', line: '煙這麼大輸一半！', isChalkyTarget: true },
];

function createCardboardTexture(style, tagged = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Cardboard kraft outline silhouette
  ctx.fillStyle = '#d9b382';
  ctx.strokeStyle = '#23262b';
  ctx.lineWidth = 8;

  // Rounded body card
  ctx.beginPath();
  ctx.roundRect(24, 18, 208, 286, 26);
  ctx.fill();
  ctx.stroke();

  // Shirt torso
  ctx.fillStyle = style.shirt;
  ctx.beginPath();
  ctx.roundRect(42, 168, 172, 122, 18);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.stroke();

  // Bullseye chalk target on chest
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 228, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 228, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffdd4a';
  ctx.beginPath();
  ctx.arc(128, 228, 6, 0, Math.PI * 2);
  ctx.fill();

  // Head circle
  ctx.fillStyle = '#ffe5c2';
  ctx.strokeStyle = '#23262b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 108, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Paper folded hat
  ctx.fillStyle = style.hat;
  ctx.beginPath();
  ctx.moveTo(68, 76);
  ctx.lineTo(128, 26);
  ctx.lineTo(188, 76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Face expression
  ctx.strokeStyle = '#23262b';
  ctx.fillStyle = '#23262b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (!tagged) {
    // Playful smiling face
    ctx.beginPath();
    ctx.arc(110, 104, 6, 0, Math.PI * 2);
    ctx.arc(146, 104, 6, 0, Math.PI * 2);
    ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = 'rgba(242, 132, 130, 0.55)';
    ctx.beginPath();
    ctx.arc(96, 118, 9, 0, Math.PI * 2);
    ctx.arc(160, 118, 9, 0, Math.PI * 2);
    ctx.fill();
    // Big grin
    ctx.beginPath();
    ctx.arc(128, 118, 18, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    // Surprised happy "X_X" / ">_<" tagged-out doodle!
    ctx.beginPath();
    ctx.moveTo(100, 96);
    ctx.lineTo(116, 112);
    ctx.moveTo(116, 96);
    ctx.lineTo(100, 112);
    ctx.moveTo(140, 96);
    ctx.lineTo(156, 112);
    ctx.moveTo(156, 96);
    ctx.lineTo(140, 112);
    ctx.stroke();

    ctx.fillStyle = '#ea5b2b';
    ctx.beginPath();
    ctx.arc(128, 132, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Name badge
  ctx.fillStyle = '#23262b';
  ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tagged ? style.line : style.name, 128, 294);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

    this._spawnCardboardClassmates();
    this._spawnPaperAirplanes();
  }

  _spawnCardboardClassmates() {
    const spots = [
      // Front chalkboard / podium zone
      { x: -4.2, z: -11.4, baseY: 0.72, swayAmp: 0.55, swaySpeed: 1.15 },
      { x: 0.0, z: -11.8, baseY: 0.72, swayAmp: 0.75, swaySpeed: 1.0 },
      { x: 3.4, z: -11.65, baseY: 1.02, swayAmp: 0.35, swaySpeed: 1.35 },
      // Mid-front desk rows
      { x: -6.4, z: -7.9, baseY: 0.72, swayAmp: 0.42, swaySpeed: 1.35 },
      { x: -2.2, z: -5.4, baseY: 0.72, swayAmp: 0.52, swaySpeed: 1.2 },
      { x: 6.4, z: -7.9, baseY: 0.72, swayAmp: 0.42, swaySpeed: 1.25 },
      // Mid-center & flanks (great for both ranged shots and dog flanking!)
      { x: 2.2, z: -1.4, baseY: 0.72, swayAmp: 0.55, swaySpeed: 1.1 },
      { x: -6.4, z: -1.4, baseY: 0.72, swayAmp: 0.45, swaySpeed: 1.4 },
      // Near-mid desks (quick dog melee test targets & close cover!)
      { x: -2.2, z: 2.6, baseY: 0.72, swayAmp: 0.38, swaySpeed: 1.3 },
      { x: 6.4, z: 2.6, baseY: 0.72, swayAmp: 0.4, swaySpeed: 1.2 },
    ];

    spots.forEach((spot, idx) => {
      const style = CLASSMATE_STYLES[idx % CLASSMATE_STYLES.length];
      const normalTex = createCardboardTexture(style, false);
      const taggedTex = createCardboardTexture(style, true);

      const pivot = new THREE.Group();
      pivot.position.set(spot.x, spot.baseY, spot.z);

      // Stand base
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.08, 0.24),
        new THREE.MeshToonMaterial({ color: 0x8d582e })
      );
      pivot.add(stand);

      // Hinged cardboard cutout so it flips flat when tagged out!
      const boardPivot = new THREE.Group();
      pivot.add(boardPivot);

      const frontMat = new THREE.MeshLambertMaterial({ map: normalTex });
      const backMat = new THREE.MeshToonMaterial({ color: 0xc9a273 });
      const materials = [backMat, backMat, backMat, backMat, frontMat, backMat];

      const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.08, 0.06), materials);
      cardMesh.position.y = 0.56;
      cardMesh.castShadow = true;
      boardPivot.add(cardMesh);

      // Chalk-mark glowing outline frame (visible even through chalk smoke!)
      const markOutline = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 1.2, 0.1),
        new THREE.MeshBasicMaterial({
          color: 0xffe66d,
          wireframe: true,
          depthTest: false,
          transparent: true,
          opacity: 0.95,
        })
      );
      markOutline.position.y = 0.56;
      markOutline.renderOrder = 20;
      markOutline.visible = false;
      boardPivot.add(markOutline);

      // Vibe bar floating above head
      const barBg = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.1),
        new THREE.MeshBasicMaterial({ color: 0x22262c, side: THREE.DoubleSide })
      );
      barBg.position.set(0, 1.24, 0.05);
      boardPivot.add(barBg);

      const barFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.06),
        new THREE.MeshBasicMaterial({ color: 0x52b788, side: THREE.DoubleSide })
      );
      barFill.position.set(0, 1.24, 0.06);
      boardPivot.add(barFill);

      this.scene.add(pivot);

      const targetObj = {
        id: `classmate-${idx}`,
        kind: 'cardboard',
        name: style.name,
        tagOutLine: style.line,
        isChalkyTarget: Boolean(style.isChalkyTarget),
        pivot,
        boardPivot,
        cardMesh,
        frontMat,
        normalTex,
        taggedTex,
        markOutline,
        barFill,
        baseX: spot.x,
        baseY: spot.baseY,
        baseZ: spot.z,
        swayAmp: spot.swayAmp,
        swaySpeed: spot.swaySpeed,
        phase: idx * 1.15,
        maxVibe: 100,
        vibe: 100,
        hitRadius: 0.58,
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
    if (target.kind === 'cardboard') {
      target.cardMesh.getWorldPosition(pos);
    } else {
      target.pivot.getWorldPosition(pos);
    }
    return pos;
  }

  getRaycastMeshes() {
    const meshes = [];
    for (const t of this.targets) {
      if (t.downTimer > 0) continue;
      if (t.kind === 'cardboard') {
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

    const bonus = target.markTimer > 0 ? 1.25 : 1;
    const denyMult = options.denyHalf ? 0.5 : 1;
    target.vibe = Math.max(0, target.vibe - amount * bonus * denyMult);
    target.flashTimer = 0.16;

    if (options.markDuration) {
      this.markTarget(target, options.markDuration);
    }

    if (target.kind === 'cardboard') {
      const ratio = target.vibe / target.maxVibe;
      target.barFill.scale.x = Math.max(0.001, ratio);
      target.barFill.position.x = -(1 - ratio) * 0.35;
      target.barFill.material.color.setHex(ratio > 0.45 ? 0x52b788 : 0xf4a226);
    }

    if (target.vibe <= 0) {
      target.downTimer = target.kind === 'airplane' ? 4.0 : 4.2;
      if (target.kind === 'cardboard') {
        target.frontMat.map = target.taggedTex;
        target.frontMat.needsUpdate = true;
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

  _spawnPaperWad(origin, playerPos) {
    const roll = Math.random();
    let mesh;
    let label = '紙團';
    let speed = 6.2;

    if (roll < 0.36) {
      mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.022, 8, 16),
        new THREE.MeshToonMaterial({ color: 0xf48c06 })
      );
      label = '橡皮筋';
      speed = 8.4;
    } else if (roll < 0.7) {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10),
        new THREE.MeshToonMaterial({ color: Math.random() > 0.5 ? 0xff9aa2 : 0xffe066 })
      );
      label = '粉筆';
      speed = 7.6;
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

    const dir = playerPos.clone().sub(origin);
    const dist = dir.length();
    dir.normalize();
    const travelTime = dist / speed;
    const vel = dir.multiplyScalar(speed);
    vel.y += 0.5 * 4.2 * travelTime; // soft lob arc aimed at player

    this.paperWads.push({
      mesh,
      vel,
      label,
      life: 4.8,
      bounced: false,
    });
  }

  /**
   * Prompts the nearest upright cardboard classmate to fire a playful mock shot
   * so players testing Catch/Shield/Barrier in solo prototype immediately get a shot to intercept!
   */
  triggerPromptShot(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.kind !== 'cardboard' || t.downTimer > 0) continue;
      const pos = this.getWorldCenter(t);
      const d = pos.distanceTo(playerPos);
      if (d > 2.2 && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (best) {
      const startPos = this.getWorldCenter(best);
      startPos.y += 0.28;
      this._spawnPaperWad(startPos, playerPos);
    }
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

      if (t.kind === 'cardboard') {
        if (t.downTimer > 0) {
          t.downTimer -= dt;
          t.boardPivot.rotation.x = THREE.MathUtils.lerp(t.boardPivot.rotation.x, -Math.PI / 2.1, dt * 10);
          if (t.downTimer <= 0) {
            t.vibe = t.maxVibe;
            t.frontMat.map = t.normalTex;
            t.frontMat.needsUpdate = true;
            t.barFill.scale.x = 1;
            t.barFill.position.x = 0;
            t.barFill.material.color.setHex(0x52b788);
          }
        } else {
          const recoilTilt = t.flashTimer > 0 ? -0.26 : 0;
          t.boardPivot.rotation.x = THREE.MathUtils.lerp(t.boardPivot.rotation.x, recoilTilt, dt * 12);
          t.pivot.position.x = t.baseX + Math.sin(elapsed * t.swaySpeed + t.phase) * t.swayAmp;
          const peekY = Math.sin(elapsed * 0.9 + t.phase * 1.7) * 0.14;
          t.pivot.position.y = t.baseY + peekY;

          if (isPlaying) {
            t.throwCooldown -= dt;
            if (t.throwCooldown <= 0) {
              t.throwCooldown = 7.5 + Math.random() * 6.5;
              const startPos = this.getWorldCenter(t);
              startPos.y += 0.25;
              this._spawnPaperWad(startPos, playerPos);
            }
          }
        }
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

    // Update incoming mock shots (rubber bands, chalk, paper wads)
    for (let i = this.paperWads.length - 1; i >= 0; i--) {
      const wad = this.paperWads[i];
      wad.life -= dt;
      wad.vel.y -= 4.2 * dt;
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
        this.scene.remove(wad.mesh);
        this.paperWads.splice(i, 1);
      }
    }
  }
}
