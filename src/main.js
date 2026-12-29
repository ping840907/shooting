import * as THREE from 'three';
import { CHARACTERS, CHARACTER_ORDER, getDossierTabHtml } from './characters.js';
import { sound } from './audio.js';
import { GyroAimController } from './gyro.js';
import { buildClassroom } from './classroom.js';
import { TargetManager } from './targets.js';
import { ViewmodelRig } from './viewmodels.js';
import { WeaponSystem } from './weapons.js';

// ==================== DOM REFERENCES ====================
const canvas = document.getElementById('game-canvas');
const startScreen = document.getElementById('start-screen');
const hud = document.getElementById('hud');
const selectedPreview = document.getElementById('selected-preview');
const comicLayer = document.getElementById('comic-layer');
const smokeOverlay = document.getElementById('smoke-overlay');
const shieldOverlay = document.getElementById('shield-overlay');

const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const passiveLabel = document.getElementById('passive-label');
const passiveBarFill = document.getElementById('passive-bar-fill');
const reticle = document.getElementById('reticle');
const reticleCharge = document.getElementById('reticle-charge');
const hitmarker = document.getElementById('hitmarker');
const aimTip = document.getElementById('aim-tip');

const btnGyroToggle = document.getElementById('btn-gyro-toggle');
const btnRecenter = document.getElementById('btn-recenter');
const gyroReadout = document.getElementById('gyro-readout');
const btnAudioToggle = document.getElementById('btn-audio-toggle');
const btnSettingsToggle = document.getElementById('btn-settings-toggle');
const settingsPopover = document.getElementById('settings-popover');
const gyroSensSlider = document.getElementById('gyro-sens-slider');
const gyroSensVal = document.getElementById('gyro-sens-val');
const mouseSensSlider = document.getElementById('mouse-sens-slider');
const mouseSensVal = document.getElementById('mouse-sens-val');

const btnSkill1 = document.getElementById('btn-skill-1');
const btnSkill2 = document.getElementById('btn-skill-2');
const btnSkillUlt = document.getElementById('btn-skill-ult');
const btnFire = document.getElementById('btn-fire');
const s1Icon = document.getElementById('s1-icon');
const s1Name = document.getElementById('s1-name');
const s1Cd = document.getElementById('s1-cd');
const s2Icon = document.getElementById('s2-icon');
const s2Name = document.getElementById('s2-name');
const s2Cd = document.getElementById('s2-cd');
const ultIcon = document.getElementById('ult-icon');
const ultName = document.getElementById('ult-name');
const ultCd = document.getElementById('ult-cd');
const fireIcon = document.getElementById('fire-icon');
const fireLabel = document.getElementById('fire-label');

const dossierModal = document.getElementById('dossier-modal');
const dossierBody = document.getElementById('dossier-body');

// ==================== THREE.JS SETUP ====================
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.08, 60);
camera.position.set(0, 1.56, 3.15);
scene.add(camera);

const classroom = buildClassroom(scene);
const aimController = new GyroAimController(camera, canvas);
const viewmodels = new ViewmodelRig(camera);

// ==================== GAME STATE ====================
const state = {
  mode: 'menu', // 'menu' | 'playing'
  activeChar: 'kai',
  score: 0,
  combo: 0,
  comboTimer: 0,
  audioEnabled: true,
  isCharging: false,
  chargeTime: 0,
  primaryCd: 0,
  cooldowns: {
    kai: { skill1: 0, skill2: 0, ult: 0 },
    chalky: { skill1: 0, skill2: 0, ult: 0 },
    bang: { skill1: 0, skill2: 0, ult: 0 },
  },
  hitmarkerTimer: 0,
};

// ==================== COMIC ONOMATOPOEIA POPUPS ====================
function spawnComicPop(text, worldPos, bgColor = '#ffd166', scale = 1.0) {
  let x = window.innerWidth * 0.5;
  let y = window.innerHeight * 0.42;

  if (worldPos) {
    const projected = worldPos.clone().project(camera);
    if (projected.z < 1) {
      x = (projected.x * 0.5 + 0.5) * window.innerWidth;
      y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    }
  }

  // Clamp neatly within visible safe area
  x = Math.max(76, Math.min(window.innerWidth - 76, x + (Math.random() - 0.5) * 34));
  y = Math.max(82, Math.min(window.innerHeight - 130, y + (Math.random() - 0.5) * 26));

  const el = document.createElement('div');
  el.className = 'comic-pop';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.background = bgColor;
  el.style.color = '#22262c';
  el.style.fontSize = `${Math.round(20 * scale)}px`;
  el.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 18)}deg`);
  el.style.setProperty('--dur', `${Math.round(820 + scale * 160)}ms`);

  comicLayer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

// ==================== TARGETS & WEAPONS ====================
const targetManager = new TargetManager(scene, (result, worldPos) => {
  if (result === 'blocked') {
    sound.playShieldBounce();
    state.score += 50;
    hudScore.textContent = String(state.score);
    spawnComicPop('防護罩彈開！+50', worldPos, '#5cc8ff', 1.15);
  } else {
    aimController.addShake(0.025);
    sound.playChalkHit();
    spawnComicPop('紙團敲到頭！咚！', null, '#fff5d6', 1.0);
  }
});

const weapons = new WeaponSystem(
  scene,
  camera,
  classroom,
  targetManager,
  viewmodels,
  aimController,
  {
    onScore: (pts, isTagOut) => {
      state.combo = Math.min(99, state.combo + 1);
      state.comboTimer = 4.2;
      const mult = 1 + Math.min(state.combo - 1, 10) * 0.1;
      state.score += Math.round(pts * mult);
      hudScore.textContent = String(state.score);
      hudCombo.textContent = `x${state.combo}`;
      if (isTagOut) {
        aimController.addShake(0.015);
      }
    },
    onComicPop: spawnComicPop,
    onHitmarker: () => {
      state.hitmarkerTimer = 0.14;
      hitmarker.classList.add('is-hit');
    },
    onSmokeDepth: (depth) => {
      smokeOverlay.classList.toggle('is-active', depth > 0.12);
      smokeOverlay.style.opacity = depth > 0.05 ? String(Math.min(0.85, depth)) : '0';
    },
    onShieldChange: (active) => {
      shieldOverlay.classList.toggle('is-active', active);
    },
  }
);

// ==================== UI RENDERING ====================
function renderStartPreview(charId) {
  const c = CHARACTERS[charId];
  selectedPreview.innerHTML = `
    <div class="preview-top">
      <span class="preview-title">${c.name} — ${c.title}</span>
      <span class="preview-passive">被動：${c.passiveName}</span>
    </div>
    <div class="preview-skills">
      <div class="preview-skill-item">
        <strong>普攻｜${c.skills.primary.name}</strong>
        <span>${c.skills.primary.desc}</span>
      </div>
      <div class="preview-skill-item">
        <strong>Q｜${c.skills.skill1.name}</strong>
        <span>${c.skills.skill1.desc}</span>
      </div>
      <div class="preview-skill-item">
        <strong>E｜${c.skills.skill2.name}</strong>
        <span>${c.skills.skill2.desc}</span>
      </div>
      <div class="preview-skill-item">
        <strong>F｜${c.skills.ult.name}</strong>
        <span>${c.skills.ult.desc}</span>
      </div>
    </div>
  `;
}

function selectCharacter(charId) {
  if (!CHARACTERS[charId]) return;
  state.activeChar = charId;
  state.isCharging = false;
  state.chargeTime = 0;
  viewmodels.setCharge(0);
  viewmodels.setCharacter(charId);

  const c = CHARACTERS[charId];

  // Update start cards
  document.querySelectorAll('.hero-card').forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.char === charId);
  });
  renderStartPreview(charId);

  // Update HUD chips
  document.querySelectorAll('.switch-chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.char === charId);
  });

  // Update HUD skill buttons & theme
  passiveLabel.textContent = c.passiveName;
  passiveBarFill.style.background = c.color;
  reticle.className = `reticle reticle-${charId}`;
  btnFire.style.background = c.color;
  fireIcon.textContent = c.fireIcon;
  fireLabel.textContent = c.fireLabel;

  s1Icon.textContent = c.skills.skill1.icon;
  s1Name.textContent = c.skills.skill1.name;
  s2Icon.textContent = c.skills.skill2.icon;
  s2Name.textContent = c.skills.skill2.name;
  ultIcon.textContent = c.skills.ult.icon;
  ultName.textContent = c.skills.ult.name;

  if (aimTip) {
    const tips = {
      kai: '拖曳或雙擊鎖定瞄準｜長按空白鍵／開火鍵蓄力拉滿橡皮筋｜Q・E・F 施放技能',
      chalky: '拖曳或雙擊鎖定瞄準｜粉筆命中可穿霧標記目標｜Q 丟板擦煙幕・E 畫結界・F 暴風雪',
      bang: '拖曳或雙擊鎖定瞄準｜零延遲「砰！」手指槍｜Q 雙指連發・E 我有防護罩・F 手指砲',
    };
    aimTip.textContent = tips[charId] || tips.kai;
  }

  if (state.mode === 'playing') {
    spawnComicPop(`換人！${c.name}`, null, c.color, 1.0);
  }
}

function updateCooldownUI() {
  const cds = state.cooldowns[state.activeChar];
  const entries = [
    [btnSkill1, s1Cd, cds.skill1],
    [btnSkill2, s2Cd, cds.skill2],
    [btnSkillUlt, ultCd, cds.ult],
  ];
  entries.forEach(([btn, label, val]) => {
    if (val > 0.05) {
      btn.classList.add('on-cooldown');
      label.textContent = val.toFixed(1);
    } else {
      btn.classList.remove('on-cooldown');
      label.textContent = '';
    }
  });
}

// ==================== COMBAT ACTIONS ====================
function startPrimaryAction() {
  if (state.mode !== 'playing') return;
  sound.ensureContext();
  if (state.activeChar === 'kai') {
    if (state.primaryCd > 0) return;
    state.isCharging = true;
    state.chargeTime = 0;
    btnFire.classList.add('is-charging');
  } else {
    fireInstantPrimary();
  }
}

function releasePrimaryAction() {
  if (state.mode !== 'playing') return;
  if (state.activeChar === 'kai' && state.isCharging) {
    state.isCharging = false;
    btnFire.classList.remove('is-charging');
    const ratio = Math.min(1, state.chargeTime / 0.95);
    state.chargeTime = 0;
    viewmodels.setCharge(0);
    state.primaryCd = CHARACTERS.kai.skills.primary.cooldown;
    weapons.fireKaiPrimary(ratio);
  }
}

function fireInstantPrimary() {
  if (state.primaryCd > 0) return;
  const char = state.activeChar;
  state.primaryCd = CHARACTERS[char].skills.primary.cooldown;
  if (char === 'kai') {
    weapons.fireKaiPrimary(0.25);
  } else if (char === 'chalky') {
    weapons.fireChalkyPrimary();
  } else {
    weapons.fireBangPrimary('right', state.combo, false);
  }
}

function castSkill(slot) {
  if (state.mode !== 'playing') return;
  sound.ensureContext();
  const char = state.activeChar;
  const cds = state.cooldowns[char];
  if (cds[slot] > 0) return;

  cds[slot] = CHARACTERS[char].skills[slot].cooldown;

  if (char === 'kai') {
    if (slot === 'skill1') weapons.castKaiSkill1();
    if (slot === 'skill2') weapons.castKaiSkill2();
    if (slot === 'ult') weapons.castKaiUlt();
  } else if (char === 'chalky') {
    if (slot === 'skill1') weapons.castChalkySkill1();
    if (slot === 'skill2') weapons.castChalkySkill2();
    if (slot === 'ult') weapons.castChalkyUlt();
  } else if (char === 'bang') {
    if (slot === 'skill1') weapons.castBangSkill1();
    if (slot === 'skill2') weapons.castBangSkill2();
    if (slot === 'ult') weapons.castBangUlt();
  }
}

// ==================== DOSSIER MODAL ====================
let currentDossierTab = 'concept';
function openDossier(tab = currentDossierTab) {
  currentDossierTab = tab;
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  dossierModal.classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  dossierBody.innerHTML = getDossierTabHtml(tab);
}

function closeDossier() {
  dossierModal.classList.add('hidden');
}

// ==================== EVENT BINDINGS ====================
document.querySelectorAll('.hero-card').forEach((card) => {
  card.addEventListener('click', () => selectCharacter(card.dataset.char));
});

document.querySelectorAll('.switch-chip').forEach((chip) => {
  chip.addEventListener('click', () => selectCharacter(chip.dataset.char));
});

document.getElementById('btn-start-play').addEventListener('click', () => {
  sound.ensureContext();
  sound.playSchoolBell();
  state.mode = 'playing';
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  hud.setAttribute('aria-hidden', 'false');
  aimController.recenter();
  spawnComicPop('噹—噹—下課啦！', null, '#ffd166', 1.25);

  // Fade out desktop tip after 7s
  setTimeout(() => {
    if (aimTip) aimTip.style.opacity = '0.68';
  }, 6000);
});

document.getElementById('btn-back-menu').addEventListener('click', () => {
  if (document.pointerLockElement) document.exitPointerLock();
  state.mode = 'menu';
  hud.classList.add('hidden');
  hud.setAttribute('aria-hidden', 'true');
  startScreen.classList.remove('hidden');
  settingsPopover.classList.add('hidden');
});

document.getElementById('btn-open-dossier-start').addEventListener('click', () => openDossier('concept'));
document.getElementById('btn-open-dossier').addEventListener('click', () => openDossier('characters'));
document.getElementById('btn-close-dossier').addEventListener('click', closeDossier);
dossierModal.addEventListener('click', (e) => {
  if (e.target === dossierModal) closeDossier();
});
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => openDossier(btn.dataset.tab));
});

// Gyro toggle & recenter
btnGyroToggle.addEventListener('click', async () => {
  sound.ensureContext();
  if (aimController.gyroEnabled) {
    aimController.disableGyro();
    btnGyroToggle.classList.remove('is-on');
    btnGyroToggle.textContent = '📱 開啟陀螺儀';
    spawnComicPop('已切回手動拖曳', null, '#faf4e6', 0.9);
    return;
  }
  const res = await aimController.enableGyro();
  if (res.ok) {
    btnGyroToggle.classList.add('is-on');
    btnGyroToggle.textContent = '📱 陀螺儀 ON';
    spawnComicPop('陀螺儀瞄準啟動！', null, '#5de0c0', 1.0);
  } else {
    spawnComicPop('改用滑鼠／觸控瞄準', null, '#ffe066', 0.95);
    alert(res.reason);
  }
});

btnRecenter.addEventListener('click', () => {
  aimController.recenter();
  spawnComicPop('🎯 視角已校準！', null, '#e5f6f2', 0.95);
});

btnAudioToggle.addEventListener('click', () => {
  state.audioEnabled = !state.audioEnabled;
  sound.setEnabled(state.audioEnabled);
  btnAudioToggle.textContent = state.audioEnabled ? '🔊' : '🔇';
});

btnSettingsToggle.addEventListener('click', () => {
  settingsPopover.classList.toggle('hidden');
});

gyroSensSlider.addEventListener('input', () => {
  const v = parseFloat(gyroSensSlider.value);
  aimController.gyroSensitivity = v;
  gyroSensVal.textContent = `${v.toFixed(1)}x`;
});

mouseSensSlider.addEventListener('input', () => {
  const v = parseFloat(mouseSensSlider.value);
  aimController.mouseSensitivity = v;
  mouseSensVal.textContent = `${v.toFixed(1)}x`;
});

// On-screen skill & fire buttons
btnSkill1.addEventListener('click', () => castSkill('skill1'));
btnSkill2.addEventListener('click', () => castSkill('skill2'));
btnSkillUlt.addEventListener('click', () => castSkill('ult'));

btnFire.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startPrimaryAction();
});
window.addEventListener('pointerup', () => {
  if (state.isCharging) releasePrimaryAction();
});

// Canvas shooting (Pointer Lock or tap-to-shoot when not dragging)
canvas.addEventListener('mousedown', (e) => {
  if (state.mode !== 'playing' || !dossierModal.classList.contains('hidden')) return;
  if (e.button !== 0) return;
  if (aimController.isPointerLocked) {
    startPrimaryAction();
  }
});

canvas.addEventListener('mouseup', (e) => {
  if (state.mode !== 'playing' || !dossierModal.classList.contains('hidden')) return;
  if (e.button !== 0) return;
  if (aimController.isPointerLocked) {
    releasePrimaryAction();
  } else if (!aimController.dragMoved) {
    // Quick click without dragging -> fire directly!
    fireInstantPrimary();
  }
});

canvas.addEventListener('dblclick', () => {
  if (state.mode !== 'playing' || !dossierModal.classList.contains('hidden')) return;
  aimController.requestPointerLock();
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (!dossierModal.classList.contains('hidden')) {
    if (e.key === 'Escape') closeDossier();
    return;
  }
  if (state.mode !== 'playing') return;

  const key = e.key.toLowerCase();
  if (key === '1') selectCharacter('kai');
  else if (key === '2') selectCharacter('chalky');
  else if (key === '3') selectCharacter('bang');
  else if (key === 'q') castSkill('skill1');
  else if (key === 'e') castSkill('skill2');
  else if (key === 'f') castSkill('ult');
  else if (key === 'r') {
    aimController.recenter();
    spawnComicPop('🎯 視角已校準！', null, '#e5f6f2', 0.95);
  } else if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    startPrimaryAction();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    releasePrimaryAction();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==================== INITIALIZE & MAIN LOOP ====================
selectCharacter('kai');

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Update classroom, aim, viewmodels, targets, and weapons
  classroom.update(dt, elapsed);
  aimController.update(dt, state.mode !== 'playing', elapsed);
  viewmodels.update(dt, elapsed);
  targetManager.update(dt, elapsed, camera.position, state.mode === 'playing', weapons.isShieldActive());
  weapons.update(dt, elapsed, state.combo);

  // Cooldowns & timers
  state.primaryCd = Math.max(0, state.primaryCd - dt);
  CHARACTER_ORDER.forEach((id) => {
    const cds = state.cooldowns[id];
    cds.skill1 = Math.max(0, cds.skill1 - dt);
    cds.skill2 = Math.max(0, cds.skill2 - dt);
    cds.ult = Math.max(0, cds.ult - dt);
  });

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      hudCombo.textContent = 'x0';
    }
  }

  if (state.hitmarkerTimer > 0) {
    state.hitmarkerTimer -= dt;
    if (state.hitmarkerTimer <= 0) {
      hitmarker.classList.remove('is-hit');
    }
  }

  // Kai charge logic + funny overcharge rubber-band snap-back!
  if (state.activeChar === 'kai' && state.isCharging) {
    state.chargeTime += dt;
    const ratio = state.chargeTime / 0.95;
    viewmodels.setCharge(ratio);

    const dashTotal = 150.8;
    reticleCharge.style.strokeDashoffset = String(dashTotal * (1 - Math.min(1, ratio)));
    passiveBarFill.style.width = `${Math.min(100, ratio * 100)}%`;

    if (state.chargeTime > 1.65) {
      // Overstretched! Snaps back harmlessly onto thumb!
      state.isCharging = false;
      state.chargeTime = 0;
      btnFire.classList.remove('is-charging');
      viewmodels.setCharge(0);
      sound.playRubberOof();
      aimController.addShake(0.032);
      spawnComicPop('哎呀！彈到自己大拇指！', null, '#ff9aa2', 1.05);
    }
  } else {
    reticleCharge.style.strokeDashoffset = '150.8';
    if (state.activeChar === 'kai') {
      passiveBarFill.style.width = '0%';
    } else if (state.activeChar === 'chalky') {
      const markedCount = targetManager.targets.filter((t) => t.markTimer > 0 && t.downTimer <= 0).length;
      passiveBarFill.style.width = `${Math.min(100, (markedCount / 6) * 100)}%`;
    } else {
      passiveBarFill.style.width = `${Math.min(100, state.combo * 14)}%`;
    }
  }

  if (state.mode === 'playing') {
    updateCooldownUI();
    const info = aimController.getReadout();
    gyroReadout.textContent = info.gyroActive
      ? `陀螺儀 ${info.yawDeg}°, ${info.pitchDeg}°`
      : `視角 ${info.yawDeg}°, ${info.pitchDeg}°`;
  }

  renderer.render(scene, camera);
}

animate();
