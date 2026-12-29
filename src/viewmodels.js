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
    this.clapTimer = 0;
    this.rulerTimer = 0;
    this.rapidTimer = 0;
    this.beamTimer = 0;
    this.shieldTimer = 0;
    this.lickTimer = 0;
    this.pounceTimer = 0;
    this.dashAnimTimer = 0;
    this.runSpeed = 0;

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
    group.position.set(0.32, -0.32, -0.58);

    // Forearm sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.36, 12), SLEEVE_KAI);
    sleeve.rotation.x = Math.PI / 2.2;
    sleeve.position.set(0.03, -0.08, 0.25);
    group.add(sleeve);

    // Palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.13), SKIN_MAT);
    group.add(palm);

    // Pointing index finger (barrel of rubber band gun)
    const indexFinger = createFinger(0.022, 0.16);
    indexFinger.rotation.x = Math.PI / 2;
    indexFinger.position.set(-0.02, 0.03, -0.14);
    group.add(indexFinger);

    // Thumb hammer upright
    const thumb = createFinger(0.024, 0.09);
    thumb.rotation.x = 0.2;
    thumb.position.set(-0.045, 0.09, -0.02);
    group.add(thumb);

    // Curled fingers
    for (let i = 0; i < 3; i++) {
      const f = createFinger(0.02, 0.06);
      f.rotation.z = Math.PI / 2;
      f.position.set(0.01, -0.02 - i * 0.025, -0.03);
      group.add(f);
    }

    // Dynamic stretched rubber band mesh!
    const bandMat = new THREE.MeshToonMaterial({ color: 0xf48c06 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 8, 22), bandMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(-0.025, 0.075, -0.12);
    band.scale.set(1.6, 0.55, 1.0);
    group.add(band);

    // Wooden 30cm ruler that swings in for Skill 1
    const rulerGroup = new THREE.Group();
    const ruler = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.015, 0.52),
      new THREE.MeshToonMaterial({ color: 0xd9a05b })
    );
    ruler.position.set(-0.18, 0.04, -0.18);
    rulerGroup.add(ruler);
    // 5 colorful rubber bands wrapped on ruler
    [0xea5b2b, 0xf4a226, 0x2a9d8f, 0xe76f51, 0xf6bd60].forEach((col, i) => {
      const rb = new THREE.Mesh(
        new THREE.BoxGeometry(0.064, 0.024, 0.018),
        new THREE.MeshToonMaterial({ color: col })
      );
      rb.position.set(-0.18, 0.04, -0.34 + i * 0.045);
      rulerGroup.add(rb);
    });
    rulerGroup.visible = false;
    group.add(rulerGroup);

    return { group, band, bandMat, rulerGroup };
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
    leftPaw.position.set(-0.29, -0.31, -0.52);
    group.add(leftPaw);

    const rightPaw = makePaw(1);
    rightPaw.position.set(0.29, -0.31, -0.52);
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

    // Golden intercept catch ring shimmering in front of snout when Catch stance is active
    const catchAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.016, 10, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.72,
      })
    );
    catchAura.position.set(0, -0.1, -0.68);
    catchAura.visible = false;
    group.add(catchAura);

    return { group, leftPaw, rightPaw, tongueGroup, catchAura };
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

  triggerFireRecoil(strength = 0.18) {
    this.recoil = Math.min(0.45, this.recoil + strength);
  }

  triggerRulerBurst() {
    this.rulerTimer = 0.75;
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
    this.lickTimer = 0.28;
  }

  triggerDogDash() {
    this.dashAnimTimer = 0.34;
  }

  triggerDogPounce(duration = 0.46) {
    this.pounceTimer = duration;
  }

  setDogCatchVisual(active) {
    this.models.dog.catchAura.visible = active;
    this.dogCatchActive = active;
  }

  triggerDogChomp() {
    this.chompTimer = 0.22;
    this.recoil = 0.18;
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
      const stretch = 1 + this.chargeRatio * 1.45;
      m.band.scale.set(1.6 * stretch, Math.max(0.25, 0.55 - this.chargeRatio * 0.22), 1.0);
      m.band.position.z = -0.12 + this.chargeRatio * 0.08;
      // Tremble when nearly overcharged!
      const jitter = this.chargeRatio > 0.78 ? (Math.random() - 0.5) * 0.015 : 0;
      m.group.position.x = 0.32 + jitter;
      m.bandMat.color.setHex(this.chargeRatio > 0.85 ? 0xff2e00 : 0xf48c06);

      if (this.rulerTimer > 0) {
        this.rulerTimer -= dt;
        m.rulerGroup.visible = true;
        m.rulerGroup.rotation.z = Math.sin(elapsed * 32) * 0.08;
      } else {
        m.rulerGroup.visible = false;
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
        m.right.spark.visible = Math.sin(elapsed * 55) > 0;
        m.left.spark.visible = Math.sin(elapsed * 55) <= 0;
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
      const sprintFreq = this.dashAnimTimer > 0 ? 34 : (this.runSpeed > 0.3 ? 18 : 4.5);
      const sprintAmp = this.dashAnimTimer > 0 ? 0.11 : (this.runSpeed > 0.3 ? 0.065 : 0.012);

      if (this.dashAnimTimer > 0) this.dashAnimTimer -= dt;
      if (this.chompTimer > 0) this.chompTimer -= dt;

      if (this.pounceTimer > 0) {
        this.pounceTimer -= dt;
        // Both paws raised high ready to playfully pounce!
        m.leftPaw.position.set(-0.24, -0.11, -0.62);
        m.rightPaw.position.set(0.24, -0.11, -0.62);
        m.leftPaw.rotation.x = 0.55;
        m.rightPaw.rotation.x = 0.55;
      } else if (this.dogCatchActive) {
        // Alert ready-to-catch crouch paws
        const pulse = Math.sin(elapsed * 12) * 0.018;
        m.leftPaw.position.set(-0.26, -0.24 + pulse, -0.58);
        m.rightPaw.position.set(0.26, -0.24 - pulse, -0.58);
        m.leftPaw.rotation.x = 0.28;
        m.rightPaw.rotation.x = 0.28;
      } else {
        const wave = Math.sin(elapsed * sprintFreq);
        m.leftPaw.position.set(-0.29, -0.31 + wave * sprintAmp, -0.52 - wave * sprintAmp * 0.8);
        m.rightPaw.position.set(0.29, -0.31 - wave * sprintAmp, -0.52 + wave * sprintAmp * 0.8);
        m.leftPaw.rotation.x = THREE.MathUtils.lerp(m.leftPaw.rotation.x, wave * 0.18, dt * 14);
        m.rightPaw.rotation.x = THREE.MathUtils.lerp(m.rightPaw.rotation.x, -wave * 0.18, dt * 14);
      }

      if (m.catchAura.visible) {
        m.catchAura.rotation.z += dt * 3.2;
        const chompScale = this.chompTimer > 0 ? 1.35 : (1 + Math.sin(elapsed * 8) * 0.07);
        m.catchAura.scale.setScalar(chompScale);
      }

      if (this.lickTimer > 0) {
        this.lickTimer -= dt;
        const t = 1 - this.lickTimer / 0.28;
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
