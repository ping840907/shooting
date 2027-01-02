import * as THREE from 'three';

const SKIN_MAT = new THREE.MeshToonMaterial({ color: 0xf7cfa9 });
const SLEEVE_KAI = new THREE.MeshToonMaterial({ color: 0xea5b2b });
const SLEEVE_CHALKY = new THREE.MeshToonMaterial({ color: 0x2d8a75 });
const SLEEVE_BANG = new THREE.MeshToonMaterial({ color: 0x2c8bd6 });

const FUR_GOLD = new THREE.MeshToonMaterial({ color: 0xeba844 });
const FUR_CREAM = new THREE.MeshToonMaterial({ color: 0xfff1d0 });
const PAW_PINK = new THREE.MeshToonMaterial({ color: 0xf28496 });
const COLLAR_RED = new THREE.MeshToonMaterial({ color: 0xe04f4f });

function createFinger(radius, length) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 6, 10),
    SKIN_MAT
  );
  return mesh;
}

/**
 * First-person stylized 3D hands, classroom props, and School Dog paws.
 */
export class ViewmodelRig {
  constructor(camera) {
    this.root = new THREE.Group();
    camera.add(this.root);

    this.activeChar = 'kai';
    this.recoil = 0;
    this.chargeRatio = 0;
    this.fanChargeRatio = 0;
    this.clapTimer = 0;
    this.fiveFingerTimer = 0;
    this.rapidTimer = 0;
    this.beamTimer = 0;
    this.shieldTimer = 0;
    this.lickTimer = 0;
    this.pounceTimer = 0;
    this.dashAnimTimer = 0;
    this.tailWhipTimer = 0;
    this.tailWhipDuration = 0.52;
    this.runSpeed = 0;
    this.dogWalkLift = 0;
    this.kaiCradleActive = false;
    this.cradleSnapTimer = 0;

    this.models = {
      kai: this._buildKaiModel(),
      chalky: this._buildChalkyModel(),
      bang: this._buildBangModel(),
      dog: this._buildDogModel(),
    };

    Object.values(this.models).forEach((m) => this.root.add(m.group));
    this.setCharacter('kai');
  }

  _buildKaiModel() {
    const group = new THREE.Group();

    const rightHand = new THREE.Group();
    rightHand.position.set(0.32, -0.32, -0.58);

    // Forearm sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.36, 12), SLEEVE_KAI);
    sleeve.rotation.x = Math.PI / 2.2;
    sleeve.position.set(0.03, -0.08, 0.25);
    rightHand.add(sleeve);

    // Default fist group (hidden when open 5-finger palm is shown!)
    const fistGroup = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.13), SKIN_MAT);
    fistGroup.add(palm);

    // Pointing index finger (barrel of rubber band gun)
    const indexFinger = createFinger(0.022, 0.16);
    indexFinger.rotation.x = Math.PI / 2;
    indexFinger.position.set(-0.02, 0.03, -0.14);
    fistGroup.add(indexFinger);

    // Thumb hammer upright
    const thumb = createFinger(0.024, 0.09);
    thumb.rotation.x = 0.2;
    thumb.position.set(-0.045, 0.09, -0.02);
    fistGroup.add(thumb);

    // Curled fingers
    for (let i = 0; i < 3; i++) {
      const f = createFinger(0.02, 0.06);
      f.rotation.z = Math.PI / 2;
      f.position.set(0.01, -0.02 - i * 0.025, -0.03);
      fistGroup.add(f);
    }
    rightHand.add(fistGroup);

    // Dynamic stretched rubber band mesh!
    const bandMat = new THREE.MeshToonMaterial({ color: 0xf48c06 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 8, 22), bandMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(-0.025, 0.075, -0.12);
    band.scale.set(1.6, 0.55, 1.0);
    rightHand.add(band);

    // Open-palm 5-finger simultaneous rubber-band burst mesh mounted directly on the right wrist
    const palmFiveGroup = new THREE.Group();
    palmFiveGroup.position.set(0, 0.02, -0.02);
    const openPalm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.04), SKIN_MAT);
    palmFiveGroup.add(openPalm);
    const fiveColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xff924c];
    const fingerSpecs = [
      { x: -0.095, y: 0.01, rz: 0.92, len: 0.10 },
      { x: -0.055, y: 0.10, rz: 0.28, len: 0.12 },
      { x: -0.005, y: 0.125, rz: 0.05, len: 0.135 },
      { x: 0.045, y: 0.11, rz: -0.18, len: 0.12 },
      { x: 0.088, y: 0.075, rz: -0.45, len: 0.095 },
    ];
    fingerSpecs.forEach((fs, idx) => {
      const f = createFinger(0.017, fs.len);
      f.position.set(fs.x, fs.y, 0);
      f.rotation.z = fs.rz;
      palmFiveGroup.add(f);
      const rb = new THREE.Mesh(
        new THREE.TorusGeometry(0.025, 0.006, 6, 14),
        new THREE.MeshToonMaterial({ color: fiveColors[idx] })
      );
      rb.position.set(fs.x, fs.y + 0.025, -0.012);
      rb.rotation.x = Math.PI / 2;
      palmFiveGroup.add(rb);
    });
    palmFiveGroup.visible = false;
    rightHand.add(palmFiveGroup);

    group.add(rightHand);

    // Symmetric Left Hand (appears when charging 2-hand pull OR stretching Cat's Cradle!)
    const leftHand = new THREE.Group();
    leftHand.position.set(-0.32, -0.32, -0.58);
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.36, 12), SLEEVE_KAI);
    lSleeve.rotation.x = Math.PI / 2.2;
    lSleeve.position.set(-0.03, -0.08, 0.25);
    leftHand.add(lSleeve);
    const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.13), SKIN_MAT);
    leftHand.add(lPalm);
    [-0.04, 0, 0.04].forEach((fy, idx) => {
      const f = createFinger(0.02, 0.12 - idx * 0.01);
      f.rotation.z = -0.22;
      f.rotation.x = 0.25;
      f.position.set(0.045, fy + 0.03, -0.08);
      leftHand.add(f);
    });
    leftHand.visible = false;
    group.add(leftHand);

    // Stretched rubber band connecting Left Hand -> Right Hand during 2-hand primary charge
    const pullBandMat = new THREE.MeshToonMaterial({ color: 0xf48c06 });
    const pullBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 8), pullBandMat);
    pullBand.visible = false;
    group.add(pullBand);

    // 3D Rubber-Band Cat's Cradle Reflect Web
    const cradleGroup = new THREE.Group();
    cradleGroup.position.set(0, -0.18, -0.64);
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const stringAltMat = new THREE.MeshBasicMaterial({ color: 0xea5b2b });

    const addSegment = (p1, p2, mat = stringMat) => {
      const a = new THREE.Vector3(p1[0], p1[1], p1[2]);
      const b = new THREE.Vector3(p2[0], p2[1], p2[2]);
      const dir = b.clone().sub(a);
      const len = dir.length();
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, len, 6), mat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      cradleGroup.add(seg);
    };

    const TL = [-0.28, 0.11, 0];
    const TR = [0.28, 0.11, 0];
    const BR = [0.28, -0.11, 0];
    const BL = [-0.28, -0.11, 0];
    const MT = [0, 0.11, 0];
    const MB = [0, -0.11, 0];
    const ML = [-0.28, 0, 0];
    const MR = [0.28, 0, 0];
    // Outer rectangle
    addSegment(TL, TR, stringAltMat);
    addSegment(BL, BR, stringAltMat);
    addSegment(TL, BL, stringAltMat);
    addSegment(TR, BR, stringAltMat);
    // Inner cat's cradle diamond
    addSegment(MT, MR, stringMat);
    addSegment(MR, MB, stringMat);
    addSegment(MB, ML, stringMat);
    addSegment(ML, MT, stringMat);
    // X diagonals
    addSegment(TL, BR, stringMat);
    addSegment(BL, TR, stringMat);
    // Subtle warm elastic glow field
    const glowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.22),
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cradleGroup.add(glowPlane);
    cradleGroup.visible = false;
    group.add(cradleGroup);

    return { group, rightHand, fistGroup, leftHand, cradleGroup, band, bandMat, pullBand, pullBandMat, palmFiveGroup };
  }

  _buildChalkyModel() {
    const group = new THREE.Group();

    // Right hand holding colorful chalk stick
    const rightHand = new THREE.Group();
    rightHand.position.set(0.34, -0.32, -0.56);

    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.076, 0.34, 12), SLEEVE_CHALKY);
    rSleeve.rotation.x = Math.PI / 2.2;
    rSleeve.position.set(0.03, -0.09, 0.24);
    rightHand.add(rSleeve);

    const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.12), SKIN_MAT);
    rightHand.add(rPalm);

    const chalkMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const chalkStick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12), chalkMat);
    chalkStick.rotation.x = Math.PI / 2.4;
    chalkStick.rotation.z = 0.25;
    chalkStick.position.set(-0.04, 0.05, -0.09);
    rightHand.add(chalkStick);

    group.add(rightHand);

    // Left hand holding wooden felt chalkboard eraser!
    const leftHand = new THREE.Group();
    leftHand.position.set(-0.36, -0.34, -0.54);

    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.076, 0.34, 12), SLEEVE_CHALKY);
    lSleeve.rotation.x = Math.PI / 2.2;
    lSleeve.position.set(-0.03, -0.09, 0.24);
    leftHand.add(lSleeve);

    const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.12), SKIN_MAT);
    leftHand.add(lPalm);

    // Classic wooden-back chalkboard eraser
    const eraserWood = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.055, 0.22),
      new THREE.MeshToonMaterial({ color: 0xc68b59 })
    );
    eraserWood.position.set(0.04, 0.05, -0.07);
    leftHand.add(eraserWood);

    const eraserFelt = new THREE.Mesh(
      new THREE.BoxGeometry(0.114, 0.032, 0.222),
      new THREE.MeshToonMaterial({ color: 0x3b4248 })
    );
    eraserFelt.position.set(0.04, 0.012, -0.07);
    leftHand.add(eraserFelt);

    group.add(leftHand);

    return { group, rightHand, leftHand, chalkMat };
  }

  _buildBangModel() {
    const group = new THREE.Group();

    const makeFingerGun = (side = 1) => {
      const hand = new THREE.Group();
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.076, 0.34, 12), SLEEVE_BANG);
      sleeve.rotation.x = Math.PI / 2.2;
      sleeve.position.set(side * 0.02, -0.08, 0.25);
      hand.add(sleeve);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), SKIN_MAT);
      hand.add(palm);

      // Twin pointing fingers (index + middle)
      const f1 = createFinger(0.02, 0.16);
      f1.rotation.x = Math.PI / 2;
      f1.position.set(-side * 0.015, 0.032, -0.14);
      hand.add(f1);

      const f2 = createFinger(0.019, 0.15);
      f2.rotation.x = Math.PI / 2;
      f2.position.set(-side * 0.015, 0.0, -0.13);
      hand.add(f2);

      // Thumb hammer
      const thumb = createFinger(0.022, 0.085);
      thumb.rotation.x = 0.22;
      thumb.position.set(-side * 0.032, 0.085, -0.01);
      hand.add(thumb);

      // Imaginary fingertip sparkle tip
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.032, 0),
        new THREE.MeshBasicMaterial({ color: 0x7cd4ff, transparent: true, opacity: 0.9 })
      );
      spark.position.set(-side * 0.015, 0.02, -0.26);
      spark.visible = false;
      hand.add(spark);

      return { hand, spark };
    };

    const right = makeFingerGun(1);
    right.hand.position.set(0.32, -0.3, -0.56);
    group.add(right.hand);

    const left = makeFingerGun(-1);
    left.hand.position.set(-0.34, -0.34, -0.56);
    left.hand.visible = false;
    group.add(left.hand);

    // 3D Floating translucent chalk-blue shield ring in front of view
    const shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshBasicMaterial({
        color: 0x5cc8ff,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      })
    );
    shieldMesh.position.set(0, -0.05, -0.82);
    shieldMesh.visible = false;
    group.add(shieldMesh);

    return { group, right, left, shieldMesh };
  }

  _buildDogModel() {
    const group = new THREE.Group();

    const makePaw = (side = 1) => {
      const paw = new THREE.Group();
      // Golden furry foreleg
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12), FUR_GOLD);
      leg.rotation.x = Math.PI / 2.25;
      leg.position.set(0, -0.04, 0.14);
      paw.add(leg);

      // Soft cream paw mitten
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), FUR_CREAM);
      mitt.scale.set(1.05, 0.72, 1.25);
      mitt.position.set(0, -0.02, -0.04);
      paw.add(mitt);

      // Cute pink main pad + 3 toe beans visible when paws lift!
      const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), PAW_PINK);
      mainPad.scale.set(1.1, 0.6, 1.0);
      mainPad.position.set(0, -0.055, -0.05);
      paw.add(mainPad);

      [-0.036, 0, 0.036].forEach((tx, idx) => {
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), PAW_PINK);
        bean.position.set(tx, -0.048, -0.105 - (idx === 1 ? 0.01 : 0));
        paw.add(bean);
      });

      // Red collar cuff hint
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 14), COLLAR_RED);
      cuff.position.set(side * -0.02, -0.07, 0.22);
      paw.add(cuff);

      return paw;
    };

    const leftPaw = makePaw(-1);
    leftPaw.position.set(-0.28, -0.50, -0.52);
    group.add(leftPaw);

    const rightPaw = makePaw(1);
    rightPaw.position.set(0.28, -0.50, -0.52);
    group.add(rightPaw);

    // Playful pink cartoon tongue popping up from bottom center during licking!
    const tongueGroup = new THREE.Group();
    tongueGroup.position.set(0, -0.36, -0.46);

    const tongueBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.18, 6, 12), PAW_PINK);
    tongueBody.rotation.x = Math.PI / 2.2;
    tongueBody.scale.set(1.15, 1.0, 0.42);
    tongueBody.position.set(0, 0.02, -0.11);
    tongueGroup.add(tongueBody);

    tongueGroup.visible = false;
    group.add(tongueGroup);

    // U-shaped golden flank + hindquarters + wagging bushy tail curving around to the right side of camera view!
    const tailWhipGroup = new THREE.Group();
    tailWhipGroup.position.set(0.32, -0.34, -0.56);

    // Curved golden side-flank connecting from behind-right into the U-turn
    const flankCurve = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.24, 6, 12), FUR_GOLD);
    flankCurve.rotation.x = Math.PI / 2.4;
    flankCurve.rotation.z = -0.32;
    flankCurve.position.set(0.19, -0.07, 0.14);
    tailWhipGroup.add(flankCurve);

    // Plump U-bent butt facing forward-sideways alongside the camera
    const hip = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.2, 6, 12), FUR_GOLD);
    hip.rotation.z = Math.PI / 2.15;
    hip.rotation.y = -0.45;
    hip.position.set(0.05, -0.03, 0.02);
    tailWhipGroup.add(hip);

    const hipCream = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), FUR_CREAM);
    hipCream.scale.set(1.12, 0.88, 1.0);
    hipCream.position.set(-0.04, -0.06, -0.02);
    tailWhipGroup.add(hipCream);

    const hindPaw = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), FUR_CREAM);
    hindPaw.scale.set(1.1, 0.72, 1.25);
    hindPaw.position.set(0.11, -0.14, -0.06);
    tailWhipGroup.add(hindPaw);

    // Fluffy tail whipping vigorously across the front-right view
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.09, 0.0, -0.03);
    const tailShaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.28, 6, 10), FUR_GOLD);
    tailShaft.rotation.z = 0.62;
    tailShaft.rotation.x = -0.42;
    tailShaft.position.set(-0.09, 0.13, -0.11);
    tailPivot.add(tailShaft);

    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), FUR_CREAM);
    tailTip.position.set(-0.17, 0.25, -0.18);
    tailPivot.add(tailTip);

    tailWhipGroup.add(tailPivot);
    tailWhipGroup.visible = false;
    group.add(tailWhipGroup);

    return { group, leftPaw, rightPaw, tongueGroup, tailWhipGroup, tailPivot };
  }

  setCharacter(charId) {
    this.activeChar = charId;
    Object.entries(this.models).forEach(([id, model]) => {
      model.group.visible = id === charId;
    });
    this.recoil = 0.25; // quick swap pop
  }

  setChalkColor(hex) {
    this.models.chalky.chalkMat.color.setHex(hex);
  }

  setCharge(ratio) {
    this.chargeRatio = THREE.MathUtils.clamp(ratio, 0, 1.15);
  }

  setKaiFanCharge(ratio) {
    this.fanChargeRatio = THREE.MathUtils.clamp(ratio, 0, 1);
  }

  triggerFireRecoil(strength = 0.18) {
    this.recoil = Math.min(0.45, this.recoil + strength);
  }

  triggerFiveFingerBurst() {
    this.fiveFingerTimer = 0.45;
  }

  triggerEraserClap() {
    this.clapTimer = 0.55;
  }

  triggerRapidMode(duration) {
    this.rapidTimer = duration;
  }

  triggerBeamPose(duration) {
    this.beamTimer = duration;
  }

  setShieldVisual(active) {
    this.models.bang.shieldMesh.visible = active;
  }

  triggerDogLick() {
    this.lickTimer = 0.24;
  }

  triggerDogDash() {
    this.dashAnimTimer = 0.34;
  }

  triggerDogPounce(duration = 0.4) {
    this.pounceTimer = Math.max(0.14, duration * 0.82);
  }

  triggerDogTailWhip(duration = 0.52) {
    this.tailWhipDuration = duration;
    this.tailWhipTimer = duration;
  }

  setKaiCradleVisual(active) {
    const m = this.models.kai;
    m.cradleGroup.visible = active;
    m.leftHand.visible = active;
    this.kaiCradleActive = active;
  }

  triggerCradleSnap() {
    this.cradleSnapTimer = 0.24;
    this.recoil = 0.16;
  }

  setRunSpeed(speed) {
    this.runSpeed = speed;
  }

  getMuzzleWorldPos(camera, side = 'right') {
    const offset = side === 'left'
      ? new THREE.Vector3(-0.24, -0.18, -0.78)
      : new THREE.Vector3(0.24, -0.18, -0.78);
    return offset.applyMatrix4(camera.matrixWorld);
  }

  update(dt, elapsed) {
    this.recoil = Math.max(0, this.recoil - dt * 1.85);
    const bobX = Math.sin(elapsed * 2.2) * 0.008;
    const bobY = Math.cos(elapsed * 4.4) * 0.006;

    this.root.position.set(bobX, bobY - this.recoil * 0.05, this.recoil * 0.14);
    this.root.rotation.x = this.recoil * 0.65;

    if (this.activeChar === 'kai') {
      const m = this.models.kai;
      const c = Math.min(1, this.chargeRatio);
      const stretch = 1 + this.chargeRatio * 1.45;
      m.band.scale.set(1.6 * stretch, Math.max(0.25, 0.55 - this.chargeRatio * 0.22), 1.0);
      m.band.position.z = -0.12 + this.chargeRatio * 0.08;
      const jitter = this.chargeRatio > 0.78 ? (Math.random() - 0.5) * 0.015 : 0;
      m.bandMat.color.setHex(this.chargeRatio > 0.85 ? 0xff2e00 : 0xf48c06);

      if (this.cradleSnapTimer > 0) this.cradleSnapTimer = Math.max(0, this.cradleSnapTimer - dt);
      if (this.fiveFingerTimer > 0) this.fiveFingerTimer = Math.max(0, this.fiveFingerTimer - dt);

      const lerpK = 1 - Math.exp(-dt * 14);
      if (this.kaiCradleActive) {
        m.fistGroup.visible = true;
        m.leftHand.visible = true;
        m.cradleGroup.visible = true;
        m.pullBand.visible = false;
        m.palmFiveGroup.visible = false;
        m.band.visible = false;
        m.rightHand.position.x = THREE.MathUtils.lerp(m.rightHand.position.x, 0.27 + jitter, lerpK);
        m.rightHand.position.y = THREE.MathUtils.lerp(m.rightHand.position.y, -0.22, lerpK);
        m.rightHand.position.z = THREE.MathUtils.lerp(m.rightHand.position.z, -0.56, lerpK);
        m.leftHand.position.x = THREE.MathUtils.lerp(m.leftHand.position.x, -0.27, lerpK);
        m.leftHand.position.y = THREE.MathUtils.lerp(m.leftHand.position.y, -0.22, lerpK);
        m.leftHand.position.z = THREE.MathUtils.lerp(m.leftHand.position.z, -0.56, lerpK);

        const snapWave = this.cradleSnapTimer > 0 ? Math.sin((this.cradleSnapTimer / 0.24) * Math.PI) : 0;
        const hum = 1 + Math.sin(elapsed * 18) * 0.025 + snapWave * 0.16;
        m.cradleGroup.scale.set(1 + snapWave * 0.08, hum, 1);
        m.cradleGroup.position.z = -0.64 - snapWave * 0.07;
        m.cradleGroup.rotation.z = Math.sin(elapsed * 7) * 0.02;
      } else if (this.fanChargeRatio > 0.01) {
        // Clean single open-palm 5-finger hold-to-charge (hides default fist so there's no extra floating hand!)
        const fc = Math.min(1, this.fanChargeRatio);
        const fJitter = fc > 0.72 ? (Math.random() - 0.5) * 0.014 : 0;
        m.fistGroup.visible = false;
        m.leftHand.visible = false;
        m.cradleGroup.visible = false;
        m.pullBand.visible = false;
        m.band.visible = false;
        m.palmFiveGroup.visible = true;
        m.rightHand.position.x = THREE.MathUtils.lerp(m.rightHand.position.x, 0.14 + fc * 0.05 + fJitter, lerpK);
        m.rightHand.position.y = THREE.MathUtils.lerp(m.rightHand.position.y, -0.22 + fc * 0.04 + fJitter * 0.5, lerpK);
        m.rightHand.position.z = THREE.MathUtils.lerp(m.rightHand.position.z, -0.58 + fc * 0.12, lerpK);
        m.palmFiveGroup.scale.set(1 + fc * 0.16, 1 + fc * 0.14, 1);
      } else if (this.fiveFingerTimer > 0) {
        m.fistGroup.visible = false;
        m.leftHand.visible = false;
        m.cradleGroup.visible = false;
        m.pullBand.visible = false;
        m.band.visible = false;
        m.palmFiveGroup.visible = true;
        const push = Math.sin((this.fiveFingerTimer / 0.45) * Math.PI);
        m.rightHand.position.x = THREE.MathUtils.lerp(m.rightHand.position.x, 0.14, lerpK);
        m.rightHand.position.y = THREE.MathUtils.lerp(m.rightHand.position.y, -0.20, lerpK);
        m.rightHand.position.z = THREE.MathUtils.lerp(m.rightHand.position.z, -0.54 - push * 0.12, lerpK);
        m.palmFiveGroup.scale.setScalar(1 + push * 0.15);
      } else if (this.chargeRatio > 0.01) {
        // Two-hand rubber-band pull charge animation!
        m.fistGroup.visible = true;
        m.leftHand.visible = true;
        m.cradleGroup.visible = false;
        m.palmFiveGroup.visible = false;
        m.band.visible = false;
        m.pullBand.visible = true;

        const targetLX = -0.20;
        const targetLY = -0.24;
        const targetLZ = -0.62;
        const targetRX = 0.14 + c * 0.24 + jitter;
        const targetRY = -0.24 + jitter * 0.5;
        const targetRZ = -0.58 + c * 0.18;

        m.leftHand.position.set(
          THREE.MathUtils.lerp(m.leftHand.position.x, targetLX, lerpK),
          THREE.MathUtils.lerp(m.leftHand.position.y, targetLY, lerpK),
          THREE.MathUtils.lerp(m.leftHand.position.z, targetLZ, lerpK)
        );
        m.rightHand.position.set(
          THREE.MathUtils.lerp(m.rightHand.position.x, targetRX, lerpK),
          THREE.MathUtils.lerp(m.rightHand.position.y, targetRY, lerpK),
          THREE.MathUtils.lerp(m.rightHand.position.z, targetRZ, lerpK)
        );

        const a = new THREE.Vector3(m.leftHand.position.x + 0.06, m.leftHand.position.y + 0.04, m.leftHand.position.z - 0.06);
        const b = new THREE.Vector3(m.rightHand.position.x - 0.04, m.rightHand.position.y + 0.05, m.rightHand.position.z - 0.04);
        const seg = b.clone().sub(a);
        const dist = Math.max(0.05, seg.length());
        m.pullBand.position.copy(a).add(b).multiplyScalar(0.5);
        m.pullBand.scale.set(Math.max(0.65, 1.15 - c * 0.4), dist, Math.max(0.65, 1.15 - c * 0.4));
        m.pullBand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.normalize());
        m.pullBandMat.color.setHex(c > 0.85 ? 0xff2e00 : (c > 0.45 ? 0xff9f1c : 0xf48c06));
      } else {
        m.fistGroup.visible = true;
        m.leftHand.visible = false;
        m.cradleGroup.visible = false;
        m.pullBand.visible = false;
        m.palmFiveGroup.visible = false;
        m.band.visible = true;
        m.rightHand.position.x = THREE.MathUtils.lerp(m.rightHand.position.x, 0.32, lerpK) + jitter;
        m.rightHand.position.y = THREE.MathUtils.lerp(m.rightHand.position.y, -0.32, lerpK);
        m.rightHand.position.z = THREE.MathUtils.lerp(m.rightHand.position.z, -0.58, lerpK);
      }
    }

    if (this.activeChar === 'chalky') {
      const m = this.models.chalky;
      if (this.clapTimer > 0) {
        this.clapTimer -= dt;
        const clapWave = Math.abs(Math.sin(this.clapTimer * Math.PI * 3.8));
        m.leftHand.position.x = THREE.MathUtils.lerp(-0.36, -0.08, clapWave);
        m.rightHand.position.x = THREE.MathUtils.lerp(0.34, 0.08, clapWave);
        m.leftHand.position.y = -0.24;
      } else {
        m.leftHand.position.x = THREE.MathUtils.lerp(m.leftHand.position.x, -0.36, dt * 10);
        m.leftHand.position.y = THREE.MathUtils.lerp(m.leftHand.position.y, -0.34, dt * 10);
        m.rightHand.position.x = THREE.MathUtils.lerp(m.rightHand.position.x, 0.34, dt * 10);
      }
    }

    if (this.activeChar === 'bang') {
      const m = this.models.bang;
      if (this.rapidTimer > 0) {
        this.rapidTimer -= dt;
        m.left.hand.visible = true;
        m.right.hand.position.x = 0.3;
        m.left.hand.position.x = -0.3;
        m.right.spark.visible = Math.sin(elapsed * 78) > 0;
        m.left.spark.visible = Math.sin(elapsed * 78) <= 0;
      } else if (this.beamTimer > 0) {
        this.beamTimer -= dt;
        m.left.hand.visible = true;
        m.right.hand.position.x = THREE.MathUtils.lerp(m.right.hand.position.x, 0.08, dt * 14);
        m.left.hand.position.x = THREE.MathUtils.lerp(m.left.hand.position.x, -0.08, dt * 14);
        m.right.spark.visible = true;
        m.left.spark.visible = true;
        m.right.spark.scale.setScalar(1.6 + Math.sin(elapsed * 40) * 0.4);
      } else {
        m.left.hand.visible = false;
        m.right.hand.position.x = THREE.MathUtils.lerp(m.right.hand.position.x, 0.32, dt * 10);
        m.right.spark.visible = this.recoil > 0.1;
        m.right.spark.scale.setScalar(1);
      }
      if (m.shieldMesh.visible) {
        m.shieldMesh.rotation.y += dt * 1.2;
        m.shieldMesh.rotation.x += dt * 0.6;
      }
    }

    if (this.activeChar === 'dog') {
      const m = this.models.dog;
      const lerpK = 1 - Math.exp(-dt * 12);
      const isMoving = this.runSpeed > 0.3 || this.dashAnimTimer > 0;
      const sprintFreq = this.dashAnimTimer > 0 ? 22 : 14;
      this.dogWalkLift = THREE.MathUtils.lerp(this.dogWalkLift, isMoving ? 1 : 0, lerpK);

      if (this.dashAnimTimer > 0) this.dashAnimTimer -= dt;

      if (this.pounceTimer > 0) {
        this.pounceTimer -= dt;
        // Both paws peek up during pounce leap
        m.leftPaw.position.x = THREE.MathUtils.lerp(m.leftPaw.position.x, -0.24, lerpK);
        m.leftPaw.position.y = THREE.MathUtils.lerp(m.leftPaw.position.y, -0.22, lerpK);
        m.leftPaw.position.z = THREE.MathUtils.lerp(m.leftPaw.position.z, -0.60, lerpK);
        m.rightPaw.position.x = THREE.MathUtils.lerp(m.rightPaw.position.x, 0.24, lerpK);
        m.rightPaw.position.y = THREE.MathUtils.lerp(m.rightPaw.position.y, -0.22, lerpK);
        m.rightPaw.position.z = THREE.MathUtils.lerp(m.rightPaw.position.z, -0.60, lerpK);
        m.leftPaw.rotation.x = THREE.MathUtils.lerp(m.leftPaw.rotation.x, 0.48, lerpK);
        m.rightPaw.rotation.x = THREE.MathUtils.lerp(m.rightPaw.rotation.x, 0.48, lerpK);
      } else {
        // Completely hidden at -0.50 when idle; frame-rate-independent subtle peek only while walking/running
        const wave = Math.sin(elapsed * sprintFreq);
        const amp = (this.dashAnimTimer > 0 ? 0.062 : 0.052) * this.dogWalkLift;
        const baseY = THREE.MathUtils.lerp(-0.50, -0.408, this.dogWalkLift);
        const breath = Math.sin(elapsed * 3.2) * 0.004 * (1 - this.dogWalkLift);
        m.leftPaw.position.x = THREE.MathUtils.lerp(m.leftPaw.position.x, -0.28, lerpK);
        m.leftPaw.position.y = baseY + breath + wave * amp;
        m.leftPaw.position.z = THREE.MathUtils.lerp(m.leftPaw.position.z, -0.52, lerpK) - wave * 0.025 * this.dogWalkLift;
        m.rightPaw.position.x = THREE.MathUtils.lerp(m.rightPaw.position.x, 0.28, lerpK);
        m.rightPaw.position.y = baseY + breath - wave * amp;
        m.rightPaw.position.z = THREE.MathUtils.lerp(m.rightPaw.position.z, -0.52, lerpK) + wave * 0.025 * this.dogWalkLift;
        m.leftPaw.rotation.x = THREE.MathUtils.lerp(m.leftPaw.rotation.x, wave * 0.14 * this.dogWalkLift, lerpK);
        m.rightPaw.rotation.x = THREE.MathUtils.lerp(m.rightPaw.rotation.x, -wave * 0.14 * this.dogWalkLift, lerpK);
      }

      if (this.tailWhipTimer > 0) {
        this.tailWhipTimer = Math.max(0, this.tailWhipTimer - dt);
        const t = 1 - this.tailWhipTimer / Math.max(0.01, this.tailWhipDuration);
        const emerge = Math.sin(t * Math.PI);
        m.tailWhipGroup.visible = true;
        m.tailWhipGroup.position.set(
          0.34 - emerge * 0.14,
          -0.42 + emerge * 0.20,
          -0.54 - emerge * 0.08
        );
        m.tailWhipGroup.rotation.y = -0.3 + emerge * 0.52;
        m.tailPivot.rotation.y = Math.sin(t * Math.PI * 5) * 1.25;
        m.tailPivot.rotation.z = Math.cos(t * Math.PI * 5) * 0.34;
      } else {
        m.tailWhipGroup.visible = false;
      }

      if (this.lickTimer > 0) {
        this.lickTimer -= dt;
        const t = Math.min(1, Math.max(0, 1 - this.lickTimer / 0.24));
        const arc = Math.sin(t * Math.PI);
        m.tongueGroup.visible = true;
        m.tongueGroup.position.set(Math.sin(t * Math.PI * 2) * 0.06, -0.27 + arc * 0.16, -0.44 - arc * 0.22);
        m.tongueGroup.rotation.x = 0.25 - arc * 0.45;
        m.tongueGroup.rotation.z = Math.sin(t * Math.PI * 2) * 0.22;
      } else {
        m.tongueGroup.visible = false;
      }
    }
  }
}
