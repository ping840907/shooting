import * as THREE from 'three';
import { CHARACTERS, CHARACTER_ORDER, getDossierTabHtml } from './characters.js';
import { sound } from './audio.js';
import { GyroAimController } from './gyro.js';
import { GamepadController } from './gamepad.js';
import { buildClassroom } from './classroom.js';
import { TargetManager } from './targets.js';
import { ViewmodelRig } from './viewmodels.js';
import { WeaponSystem } from './weapons.js';
import { MultiplayerClient, sanitizeNickname, sanitizeRoomCode } from './multiplayer.js';
import { RemotePlayerManager } from './remotePlayers.js';

// ==================== DOM REFERENCES ====================
const canvas = document.getElementById('game-canvas');
const startScreen = document.getElementById('start-screen');
const hud = document.getElementById('hud');
const selectedPreview = document.getElementById('selected-preview');
const comicLayer = document.getElementById('comic-layer');
const smokeOverlay = document.getElementById('smoke-overlay');
const shieldOverlay = document.getElementById('shield-overlay');
const silenceOverlay = document.getElementById('silence-overlay');
const cradleOverlay = document.getElementById('cradle-overlay');
const dashOverlay = document.getElementById('dash-overlay');

const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudOnline = document.getElementById('hud-online');
const hudRoomLabel = document.getElementById('hud-room-label');
const mpStatusBadge = document.getElementById('mp-status-badge');
const mpNicknameInput = document.getElementById('mp-nickname-input');
const mpRoomInput = document.getElementById('mp-room-input');
const mpNpcToggle = document.getElementById('mp-npc-toggle');
const btnMpJoin = document.getElementById('btn-mp-join');
const btnOpenRooms = document.getElementById('btn-open-rooms');
const btnHudRooms = document.getElementById('btn-hud-rooms');
const roomListModal = document.getElementById('room-list-modal');
const btnCloseRooms = document.getElementById('btn-close-rooms');
const roomLanStatus = document.getElementById('room-lan-status');
const roomLanOnlyToggle = document.getElementById('room-lan-only-toggle');
const btnRefreshRooms = document.getElementById('btn-refresh-rooms');
const btnRestartNetwork = document.getElementById('btn-restart-network');
const roomListBody = document.getElementById('room-list-body');
const roomCreateInput = document.getElementById('room-create-input');
const btnCreateRoom = document.getElementById('btn-create-room');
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
const btnFullscreen = document.getElementById('btn-fullscreen');
const settingsPopover = document.getElementById('settings-popover');
const gyroSensSlider = document.getElementById('gyro-sens-slider');
const gyroSensVal = document.getElementById('gyro-sens-val');
const mouseSensSlider = document.getElementById('mouse-sens-slider');
const mouseSensVal = document.getElementById('mouse-sens-val');
const comicPopToggle = document.getElementById('comic-pop-toggle');

const movePad = document.getElementById('move-pad');
const moveKnob = document.getElementById('move-knob');

const btnJump = document.getElementById('btn-jump');
const btnSkill1 = document.getElementById('btn-skill-1');
const btnSkill2 = document.getElementById('btn-skill-2');
const btnSkillUlt = document.getElementById('btn-skill-ult');
const btnFire = document.getElementById('btn-fire');
const s1Charges = document.getElementById('s1-charges');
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

const compactDef = document.getElementById('compact-def');
const compactDefKey = document.getElementById('compact-def-key');
const compactDefIcon = document.getElementById('compact-def-icon');
const compactDefName = document.getElementById('compact-def-name');
const compactDefBadge = document.getElementById('compact-def-badge');
const compactAtk = document.getElementById('compact-atk');
const compactAtkKey = document.getElementById('compact-atk-key');
const compactAtkIcon = document.getElementById('compact-atk-icon');
const compactAtkName = document.getElementById('compact-atk-name');
const compactAtkBadge = document.getElementById('compact-atk-badge');
const compactUlt = document.getElementById('compact-ult');
const compactUltKey = document.getElementById('compact-ult-key');
const compactUltIcon = document.getElementById('compact-ult-icon');
const compactUltName = document.getElementById('compact-ult-name');
const compactUltBadge = document.getElementById('compact-ult-badge');
const compactJumpKey = document.getElementById('compact-jump-key');

const dossierModal = document.getElementById('dossier-modal');
const dossierBody = document.getElementById('dossier-body');

// ==================== THREE.JS SETUP ====================
const viewportEl = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
canvas.style.width = '';
canvas.style.height = '';
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.08, 90);
const HOME_POS = new THREE.Vector3(0, 1.12, 7.2);
const DOG_EYE_HEIGHT = 0.74;
const HUMAN_EYE_HEIGHT = 1.12;
camera.position.copy(HOME_POS);
scene.add(camera);

const classroom = buildClassroom(scene);
const aimController = new GyroAimController(camera, canvas, {
  onPointerLockChange: (locked) => {
    if (!locked && state.primaryHeldSources.has('mouse')) {
      releasePrimaryAction('mouse');
    }
    updateAimTip();
  },
});
aimController.setFreeYaw(true);
const viewmodels = new ViewmodelRig(camera);

// ==================== CHARACTER MOVEMENT PROFILES ====================
const MOVE_PROFILES = {
  kai: { speed: 4.8, chargeSpeed: 3.4, eyeHeight: HUMAN_EYE_HEIGHT, knobIcon: '🎯' },
  chalky: { speed: 5.0, chargeSpeed: 5.0, eyeHeight: HUMAN_EYE_HEIGHT, knobIcon: '🖍️' },
  bang: { speed: 5.1, chargeSpeed: 5.1, eyeHeight: HUMAN_EYE_HEIGHT, knobIcon: '👉' },
  dog: { speed: 5.5, chargeSpeed: 5.5, eyeHeight: DOG_EYE_HEIGHT, knobIcon: '🐾' },
};

// ==================== GAME STATE ====================
const DOG_MAX_POUNCE_CHARGES = 3;
const JUMP_VELOCITY = 6.2;
const JUMP_GRAVITY = 17.5;

const state = {
  mode: 'menu', // 'menu' | 'playing'
  activeChar: 'kai',
  score: 0,
  combo: 0,
  comboTimer: 0,
  audioEnabled: true,
  hideComicPops: false,
  isCharging: false,
  chargeTime: 0,
  kaiQueuedRatio: null,
  kaiOverstretched: false,
  kaiFanCharging: false,
  kaiFanChargeTime: 0,
  kaiFanHeldSources: new Set(),
  primaryHeldSources: new Set(), // 'gamepad' | 'button' | 'mouse' -> allows simultaneous multi-input hold!
  primaryCd: 0,
  silenceTimer: 0,
  localHitFlashTimer: 0,
  localMarkedTimer: 0,
  localMoveSpeed: 0,
  localAnim: { action: null, t: 0, dur: 0 },
  mpSendAccum: 0,
  inputMode: 'touch', // 'touch' | 'keyboard' | 'gamepad'
  jump: { offset: 0, velY: 0, grounded: true },
  cooldowns: {
    kai: { skill1: 0, skill2: 0, ult: 0 },
    chalky: { skill1: 0, skill2: 0, ult: 0 },
    bang: { skill1: 0, skill2: 0, ult: 0 },
    dog: { skill1: 0, skill2: 0, ult: 0 },
  },
  // School Dog sole movement skill: 3-charge 360° omnidirectional Pounce
  dog: {
    pounceCharges: DOG_MAX_POUNCE_CHARGES,
    pounceRechargeTimer: 0,
    pounceActive: false,
    pounceTime: 0,
    pounceDuration: 0.4,
    pounceVel: new THREE.Vector3(),
  },
  // Set of physical KeyboardEvent.code values currently held down (IME & multi-key safe!)
  pressedCodes: new Set(),
  padVec: { x: 0, y: 0 }, // x: right(+), y: forward(+)
  hitmarkerTimer: 0,
};

try {
  state.hideComicPops = localStorage.getItem('recess_hide_comic_pops') === '1';
} catch (_) {
  state.hideComicPops = false;
}
if (comicPopToggle) comicPopToggle.checked = state.hideComicPops;
comicLayer.classList.toggle('hidden', state.hideComicPops);

// ==================== COMIC ONOMATOPOEIA POPUPS ====================
function spawnComicPop(text, worldPos, bgColor = '#ffd166', scale = 1.0) {
  if (state.hideComicPops) return;
  let x = window.innerWidth * 0.5;
  let y = window.innerHeight * 0.42;

  if (worldPos) {
    const projected = worldPos.clone().project(camera);
    if (projected.z < 1) {
      x = (projected.x * 0.5 + 0.5) * window.innerWidth;
      y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    }
  }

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
let weapons = null;

let lastCradleReflectAt = -9;
function triggerKaiCradleReflect(worldPos, shotLabel = '投射物', attackerName = '') {
  const now = performance.now() / 1000;
  if (now - lastCradleReflectAt < 0.16) return false;
  lastCradleReflectAt = now;
  sound.playCradleReflect();
  viewmodels.triggerCradleSnap();
  if (weapons) weapons.spawnReflectedShot(worldPos, shotLabel);
  state.score += 55;
  hudScore.textContent = String(state.score);
  const label = attackerName
    ? `翻花繩彈回${attackerName}的${shotLabel}！+55`
    : `翻花繩彈回${shotLabel}！+55`;
  spawnComicPop(label, worldPos, '#ffd166', 1.22);
  return true;
}

function handleEnemyHitPlayer(result, worldPos, shotLabel = '投射物') {
  if (result === 'reflected') {
    triggerKaiCradleReflect(worldPos, shotLabel);
  } else if (result === 'silenced') {
    state.silenceTimer = Math.max(state.silenceTimer, 2.2);
    interruptPrimary();
    aimController.addShake(0.028);
    sound.playRubberOof();
    spawnComicPop(`🐾 被小黃尾巴掃暈！暫時無法出招！`, null, '#c084fc', 1.15);
  } else if (result === 'blocked') {
    sound.playShieldBounce();
    state.score += 50;
    hudScore.textContent = String(state.score);
    spawnComicPop(`防護罩彈開${shotLabel}！+50`, worldPos, '#5cc8ff', 1.15);
  } else if (state.activeChar === 'chalky' && weapons && weapons.isPlayerInSmoke()) {
    aimController.addShake(0.01);
    sound.playChalkDeny();
    spawnComicPop(`霧裡不認帳！只輸一半！`, null, '#e5f6f2', 1.12);
  } else {
    aimController.addShake(0.025);
    sound.playChalkHit();
    spawnComicPop(`${shotLabel}敲到頭！咚！`, null, '#fff5d6', 1.0);
  }
}

const targetManager = new TargetManager(scene, handleEnemyHitPlayer);
const remotePlayers = new RemotePlayerManager(scene, targetManager);

let savedRoom = 'PUBLIC';
let savedName = `同學${Math.floor(100 + Math.random() * 900)}`;
let savedNpcs = true;
const urlParams = new URLSearchParams(location.search);
const urlRoom = urlParams.get('room');
const urlNpcs = urlParams.get('npcs');
try {
  savedRoom = sanitizeRoomCode(urlRoom || localStorage.getItem('recess_mp_room') || 'PUBLIC');
  savedName = sanitizeNickname(localStorage.getItem('recess_mp_name') || savedName);
  if (urlNpcs === '0' || urlNpcs === 'false') {
    savedNpcs = false;
  } else if (urlNpcs === '1' || urlNpcs === 'true') {
    savedNpcs = true;
  } else {
    savedNpcs = localStorage.getItem('recess_mp_npcs') !== '0';
  }
} catch (_) {
  if (urlRoom) savedRoom = sanitizeRoomCode(urlRoom);
  if (urlNpcs === '0' || urlNpcs === 'false') savedNpcs = false;
}
if (mpRoomInput) mpRoomInput.value = savedRoom;
if (mpNicknameInput) mpNicknameInput.value = savedName;
if (mpNpcToggle) mpNpcToggle.checked = savedNpcs;
targetManager.setNpcEnabled(savedNpcs);

function updateMultiplayerStatusUI(info) {
  if (!info) return;
  const total = info.totalOnline || 1;
  const direct = info.p2pCount > 0;
  if (hudOnline) hudOnline.textContent = direct ? `⚡${total}` : String(total);
  if (hudRoomLabel) {
    hudRoomLabel.textContent = direct
      ? 'LAN直連'
      : (info.room === 'PUBLIC' ? '教室在線' : `房 ${info.room}`);
  }
  if (!mpStatusBadge) return;
  if (info.status === 'connected') {
    const modeTag = direct ? '⚡ LAN直連・' : '🟢 ';
    mpStatusBadge.textContent = `${modeTag}教室 ${info.room}・${total} 人在線`;
  } else if (info.status === 'connecting') {
    mpStatusBadge.textContent = `🟡 連線教室 ${info.room} 中…`;
  } else if (info.status === 'error') {
    mpStatusBadge.textContent = `⚪ 切換節點重連中（可單機遊玩）`;
  } else {
    mpStatusBadge.textContent = `⚪ 離線模式`;
  }
}

function handleRemoteHitReceived(msg) {
  if (state.mode !== 'playing') return;
  const attackerPos = Array.isArray(msg.attackerPos) && msg.attackerPos.length === 3
    ? new THREE.Vector3(msg.attackerPos[0], msg.attackerPos[1], msg.attackerPos[2])
    : null;
  const hitPos = Array.isArray(msg.hitPos) && msg.hitPos.length === 3
    ? new THREE.Vector3(msg.hitPos[0], msg.hitPos[1], msg.hitPos[2])
    : null;
  const fromName = msg.fromName || '同學';
  const shotLabel = msg.shotLabel || '攻擊';

  if (attackerPos && weapons && weapons.isPointInKaiCradleFront(attackerPos)) {
    triggerKaiCradleReflect(hitPos, shotLabel, fromName);
    return;
  }
  if (msg.guardedByCradle) return;
  if (weapons && weapons.isShieldActive()) {
    sound.playShieldBounce();
    spawnComicPop(`防護罩擋下${fromName}的${shotLabel}！`, null, '#5cc8ff', 1.12);
    return;
  }

  // No knockdown system yet: trigger hit flash, mark, silence, shake, and comic pop!
  state.localHitFlashTimer = 0.22;
  if (msg.markDuration > 0) {
    state.localMarkedTimer = Math.max(state.localMarkedTimer, msg.markDuration);
  }
  if (msg.silenceDuration > 0) {
    state.silenceTimer = Math.max(state.silenceTimer, Math.min(2.2, msg.silenceDuration));
    interruptPrimary();
    aimController.addShake(0.028);
    sound.playRubberOof();
    spawnComicPop(`🐾 被「${fromName}」尾巴掃暈！`, null, '#c084fc', 1.15);
    return;
  }
  if (state.activeChar === 'chalky' && weapons && weapons.isPlayerInSmoke('player-chalky')) {
    aimController.addShake(0.01);
    sound.playChalkDeny();
    spawnComicPop(`霧裡不認帳！只輸一半！`, null, '#e5f6f2', 1.08);
    return;
  }
  aimController.addShake(0.022);
  sound.playChalkHit();
  spawnComicPop(`被「${fromName}」${shotLabel}打到了！`, null, '#fff5d6', 1.0);
}

const multiplayer = new MultiplayerClient({
  onStatusChange: updateMultiplayerStatusUI,
  onRemoteState: (msg) => {
    if (!msg?.from || multiplayer.blockedPeers.has(msg.from)) return;
    remotePlayers.upsertState(msg);
    if (weapons) weapons.syncRemoteObjects(`remote:${msg.from}`, msg.barriers, msg.smokes);
  },
  onRemoteFx: (msg) => {
    if (!msg?.from || multiplayer.blockedPeers.has(msg.from)) return;
    if (msg?.kind) remotePlayers.triggerActionFromFx(msg.from, msg.kind);
    if (weapons) weapons.spawnRemoteFx(msg);
  },
  onRemoteLeave: (peerId) => {
    remotePlayers.removePlayer(peerId);
  },
  onHit: handleRemoteHitReceived,
  onRoomConfig: (cfg) => {
    const enabled = Boolean(cfg.npcs);
    targetManager.setNpcEnabled(enabled);
    if (mpNpcToggle) mpNpcToggle.checked = enabled;
    if (state.mode === 'playing') {
      spawnComicPop(enabled ? '🎯 房間已開啟標靶 NPC' : '🎯 房間已關閉標靶 NPC', null, '#e5f6f2', 0.95);
    }
  },
  onRoomListUpdate: (rooms) => {
    renderRoomList(rooms);
  },
  onKicked: (byName) => {
    const backBtn = document.getElementById('btn-back-menu');
    if (backBtn && state.mode === 'playing') backBtn.click();
    if (mpStatusBadge) mpStatusBadge.textContent = `🚫 已被 ${byName} 移出教室`;
  },
});
multiplayer.setName(savedName);
multiplayer.setRoomConfig(savedNpcs, false);
const isQaScreenshotMode = import.meta.env.DEV && new URLSearchParams(window.location.search).has('qa');
if (!isQaScreenshotMode) {
  multiplayer.start(savedRoom);
}

if (import.meta.env.DEV) {
  window.__targets = targetManager;
  window.__inspect = {
    enterPlay: (char = 'kai') => {
      selectCharacter(char);
      state.mode = 'playing';
      startScreen.classList.add('hidden');
      hud.classList.remove('hidden');
      hud.setAttribute('aria-hidden', 'false');
      resizeRenderer();
      const eyeH = (MOVE_PROFILES[char] || MOVE_PROFILES.kai).eyeHeight;
      camera.position.set(0, eyeH, 7.2);
      aimController._applyCameraRotation(0, 0);
    },
    setChar: (char) => selectCharacter(char),
    setFirstPersonPose: (char, mode) => {
      selectCharacter(char);
      state.isCharging = false;
      state.kaiFanCharging = false;
      viewmodels.setCharge(0);
      viewmodels.setKaiFanCharge(0);
      viewmodels.setKaiCradleVisual(false);
      viewmodels.setShieldVisual(false);
      viewmodels.fiveFingerTimer = 0;
      viewmodels.clapTimer = 0;
      viewmodels.rapidTimer = 0;
      viewmodels.beamTimer = 0;
      viewmodels.lickTimer = 0;
      viewmodels.pounceTimer = 0;
      viewmodels.tailWhipTimer = 0;
      if (mode === 'kai_charge') { state.isCharging = true; state.chargeTime = 0.75; viewmodels.setCharge(0.8); }
      else if (mode === 'kai_fan_charge') { state.kaiFanCharging = true; state.kaiFanChargeTime = 0.75; viewmodels.setKaiFanCharge(0.85); }
      else if (mode === 'kai_fan') { viewmodels.fiveFingerTimer = 0.25; }
      else if (mode === 'kai_cradle') { viewmodels.setKaiCradleVisual(true); }
      else if (mode === 'chalky_clap') { viewmodels.clapTimer = 0.3; }
      else if (mode === 'bang_rapid') { viewmodels.rapidTimer = 2.0; }
      else if (mode === 'bang_shield') { viewmodels.setShieldVisual(true); }
      else if (mode === 'dog_lick') { viewmodels.lickTimer = 0.12; }
      else if (mode === 'dog_pounce') { viewmodels.pounceTimer = 0.3; }
      else if (mode === 'dog_tailwhip') { viewmodels.tailWhipDuration = 0.52; viewmodels.tailWhipTimer = 0.26; }
    },
    poseThirdPerson: (kind, opts = {}) => {
      // Spawn/update a clean showcase remote player right in front of the camera for visual inspection!
      const id = 'inspect-model';
      remotePlayers.clearAll();
      targetManager.setNpcEnabled(false);
      viewmodels.root.visible = false;
      hud.classList.add('hidden');
      camera.position.set(0, 1.15, 3.2);
      aimController._applyCameraRotation(0, -0.06);
      remotePlayers.upsertState({
        from: id,
        name: `${kind}:${opts.action || opts.guard || (opts.charge ? 'charge' : 'idle')}`,
        char: kind,
        x: 0,
        y: 0,
        z: 0.7,
        yaw: opts.yaw ?? 0.38,
        pitch: opts.pitch ?? 0,
        speed: opts.speed ?? 0,
        charge: opts.charge ?? 0,
        action: opts.action ?? null,
        actionP: opts.actionP ?? -1,
        pounce: Boolean(opts.pounce),
        storm: Boolean(opts.storm),
        guard: opts.guard ?? null,
        silenced: Boolean(opts.silenced),
      });
      // Advance a few frames so lerp settles immediately
      for (let i = 0; i < 30; i++) remotePlayers.update(0.05, 1.5 + i * 0.05);
    },
    renderOnce: () => {
      renderer.render(scene, camera);
    },
    tickFirstPerson: (steps = 20) => {
      for (let i = 0; i < steps; i++) viewmodels.update(0.03, 1.0 + i * 0.03);
      renderer.render(scene, camera);
    },
    restoreHud: () => {
      viewmodels.root.visible = true;
      hud.classList.remove('hidden');
      remotePlayers.clearAll();
    },
  };
  const qaMode = new URLSearchParams(location.search).get('qa');
  if (qaMode && /^sheet[123]$/.test(qaMode)) {
    setTimeout(() => {
      const sheet = document.createElement('canvas');
      sheet.id = 'qa-sheet';
      sheet.width = 1280;
      sheet.height = 720;
      sheet.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;background:#111;';
      document.body.appendChild(sheet);
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#14191f';
      ctx.fillRect(0, 0, 1280, 720);

      const drawTile = (idx, cols, rows, label) => {
        const w = Math.floor(1280 / cols);
        const h = Math.floor(720 / rows);
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = col * w;
        const y = row * h;
        ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = 'rgba(18, 22, 28, 0.86)';
        ctx.fillRect(x + 2, y + 2, w - 4, 28);
        ctx.fillStyle = '#ffe066';
        ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
        ctx.fillText(label, x + 10, y + 21);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      };

      if (qaMode === 'sheet1') {
        window.__inspect.enterPlay('kai');
        hud.classList.add('hidden');
        const list = [
          ['kai', 'kai_charge', '1P Kai Charge'],
          ['kai', 'kai_fan_charge', '1P Kai 5-Finger Charge'],
          ['kai', 'kai_cradle', '1P Kai Cradle'],
          ['chalky', 'chalky_clap', '1P Chalky Clap'],
          ['bang', 'bang_rapid', '1P Bang Rapid'],
          ['bang', 'bang_shield', '1P Bang Shield'],
          ['dog', 'dog_lick', '1P Dog Lick'],
          ['dog', 'dog_pounce', '1P Dog Pounce'],
          ['dog', 'dog_tailwhip', '1P Dog TailWhip (U)'],
        ];
        list.forEach(([ch, m, label], i) => {
          window.__inspect.setFirstPersonPose(ch, m);
          const steps = m.startsWith('dog_') || m === 'chalky_clap' ? 2 : 18;
          window.__inspect.tickFirstPerson(steps);
          drawTile(i, 3, 3, label);
        });
      } else if (qaMode === 'sheet2') {
        window.__inspect.enterPlay('kai');
        const list = [
          ['kai', { charge: 0.9, yaw: 0.45 }, '3P Kai Charge (No Ruler)'],
          ['kai', { action: 'fan_charge', actionP: 0.5, charge: 0.9, yaw: 0.35 }, '3P Kai 5-Finger Charge'],
          ['kai', { guard: 'cradle', yaw: 0.35 }, '3P Kai Cradle'],
          ['kai', { action: 'megaball', actionP: 0.35, yaw: 0.4 }, '3P Kai Megaball'],
          ['chalky', { action: 'primary', actionP: 0.7, yaw: 0.45 }, '3P Chalky Primary'],
          ['chalky', { action: 'eraser', actionP: 0.35, yaw: 0.4 }, '3P Chalky Eraser'],
          ['chalky', { action: 'barrier', actionP: 0.6, yaw: 0.35 }, '3P Chalky Barrier'],
          ['chalky', { action: 'smoke_ult', actionP: 0.5, yaw: 0.35 }, '3P Chalky Smoke Ult'],
        ];
        list.forEach(([k, opts, label], i) => {
          window.__inspect.poseThirdPerson(k, opts);
          window.__inspect.renderOnce();
          drawTile(i, 4, 2, label);
        });
      } else if (qaMode === 'sheet3') {
        window.__inspect.enterPlay('kai');
        const list = [
          ['bang', { action: 'primary', actionP: 0.5, yaw: 0.45 }, '3P Bang Primary'],
          ['bang', { action: 'rapid', actionP: 0.5, yaw: 0.35 }, '3P Bang Rapid'],
          ['bang', { guard: 'shield', yaw: 0.35 }, '3P Bang Shield'],
          ['bang', { action: 'paper_plane', actionP: 0.7, yaw: 0.45 }, '3P Bang Paper Plane'],
          ['dog', { action: 'primary', actionP: 0.5, yaw: 0.55 }, '3P Dog Lick'],
          ['dog', { action: 'tailwhip', actionP: 0.5, yaw: -0.55 }, '3P Dog TailWhip (U)'],
          ['dog', { pounce: true, yaw: 0.75 }, '3P Dog Pounce'],
          ['kai', { silenced: true, pitch: 0.6, yaw: 0.35 }, '3P Silenced + LookUp'],
        ];
        list.forEach(([k, opts, label], i) => {
          window.__inspect.poseThirdPerson(k, opts);
          window.__inspect.renderOnce();
          drawTile(i, 4, 2, label);
        });
      }
      sheet.dataset.ready = '1';
    }, 350);
  }
  // ?demo=enemy：每 3.2 秒讓所有標靶角色輪流施放招式（僅開發環境，方便視覺檢查）
  if (new URLSearchParams(location.search).get('demo') === 'enemy') {
    const order = { kai: ['primary', 'fan', 'cradle'], chalky: ['primary', 'eraser', 'barrier'], bang: ['primary', 'rapid', 'shield'], dog: ['primary', 'pounce', 'tailwhip'] };
    let n = 0;
    setInterval(() => {
      targetManager.targets.forEach((t, i) => {
        if (t.kind === 'character' && !t.isRemotePlayer) targetManager.debugForceAction(i, order[t.charKind][n % 3]);
      });
      n++;
    }, 3200);
  }
}

targetManager.onGuardBlock = (target, worldPos, text) => {
  spawnComicPop(text, worldPos, '#dbeafe', 1.05);
};

weapons = new WeaponSystem(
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
    onEnemyHitPlayer: handleEnemyHitPlayer,
    onHitmarker: () => {
      state.hitmarkerTimer = 0.14;
      hitmarker.classList.add('is-hit');
    },
    onSmokeDepth: (depth, inOwnSmoke = false) => {
      const active = depth > 0.12;
      smokeOverlay.classList.toggle('is-active', active);
      smokeOverlay.style.opacity = depth > 0.05 ? String(Math.min(0.85, depth)) : '0';
      const banner = document.getElementById('smoke-banner');
      if (banner) {
        banner.classList.toggle('hidden', !(active && inOwnSmoke && state.activeChar === 'chalky'));
      }
    },
    onShieldChange: (active) => {
      shieldOverlay.classList.toggle('is-active', active);
    },
    onDogStormEnd: (endPos) => {
      viewmodels.root.visible = true;
      reticle.classList.remove('hidden');
      camera.position.set(endPos.x, DOG_EYE_HEIGHT, endPos.z);
      camera.rotation.order = 'YXZ';
      aimController._applyCameraRotation(0, 0);
      spawnComicPop('呼～撒嬌風暴結束！', null, '#ffd166', 1.0);
    },
    onCradleChange: (active) => {
      cradleOverlay.classList.toggle('is-active', active);
    },
    onLocalFx: (fx) => {
      if (state.mode === 'playing') multiplayer.sendFx(fx);
    },
    onRemotePlayerHit: (target, payload) => {
      multiplayer.sendHit(target.peerId, payload);
    },
  }
);
targetManager.setWeaponSystem(weapons);

// ==================== GAMEPAD CONTROLLER ====================
const gamepadController = new GamepadController({
  onLookDelta: (dyaw, dpitch) => aimController._applyLookDelta(dyaw, dpitch),
  onPrimaryPress: () => startPrimaryAction('gamepad'),
  onPrimaryRelease: () => releasePrimaryAction('gamepad'),
  onSkill: (slot) => {
    if (slot === 'defense') {
      castSkill(state.activeChar === 'dog' ? 'skill1' : 'skill2');
    } else if (slot === 'attack') {
      if (state.activeChar === 'kai') {
        startKaiFanCharge('gamepad');
      } else {
        castSkill(state.activeChar === 'dog' ? 'skill2' : 'skill1');
      }
    } else {
      castSkill(slot);
    }
  },
  onSkillRelease: (slot) => {
    if (slot === 'attack' && state.activeChar === 'kai') {
      releaseKaiFanCharge('gamepad');
    }
  },
  onJump: () => triggerJump(),
  onSelectChar: (charId) => selectCharacter(charId),
  onRecenter: () => {
    aimController.recenter();
    spawnComicPop('🎯 視角已校準！', null, '#e5f6f2', 0.95);
  },
  onStartPlay: () => {
    const startBtn = document.getElementById('btn-start-play');
    if (startBtn) startBtn.click();
  },
  onBackMenu: () => {
    const backBtn = document.getElementById('btn-back-menu');
    if (backBtn) backBtn.click();
  },
  onConnectionChange: (connected) => {
    if (connected) {
      state.inputMode = 'gamepad';
    } else if (state.inputMode === 'gamepad') {
      state.inputMode = 'touch';
    }
    syncTouchHudVisibility();
    spawnComicPop(connected ? '🎮 遊戲手把已連線！' : '🎮 遊戲手把已斷線', null, connected ? '#5de0c0' : '#e5e7eb', 1.0);
  },
});

function syncTouchHudVisibility() {
  const isGamepad = gamepadController.connected;
  const hideTouchHud = isGamepad || state.inputMode === 'keyboard';
  hud.classList.toggle('is-touch-hud-hidden', hideTouchHud);
  updateCompactSkillLabels();
}

function updateCompactSkillLabels() {
  if (!compactDefKey) return;
  const char = state.activeChar;
  const c = CHARACTERS[char];
  const isDog = char === 'dog';
  const isGamepad = gamepadController.connected;

  const defSkill = isDog ? c.skills.skill1 : c.skills.skill2;
  const atkSkill = isDog ? c.skills.skill2 : c.skills.skill1;
  const ultSkill = c.skills.ult;

  compactDefKey.textContent = isGamepad ? 'LT' : (isDog ? 'Q' : 'E');
  compactDefIcon.textContent = defSkill.icon;
  compactDefName.textContent = defSkill.name;

  compactAtkKey.textContent = isGamepad ? 'RB' : (isDog ? 'E' : 'Q');
  compactAtkIcon.textContent = atkSkill.icon;
  compactAtkName.textContent = atkSkill.name;

  compactUltKey.textContent = isGamepad ? 'Y/LB' : 'F';
  compactUltIcon.textContent = ultSkill.icon;
  compactUltName.textContent = ultSkill.name;

  compactJumpKey.textContent = isGamepad ? 'A' : 'Space';
}

// ==================== UNIVERSAL PLAYER MOVEMENT & COLLISION ====================
function getMoveInputLocal() {
  let right = state.padVec.x + gamepadController.moveRight;
  let forward = state.padVec.y + gamepadController.moveForward;
  const codes = state.pressedCodes;
  if (codes.has('KeyD') || codes.has('ArrowRight')) right += 1;
  if (codes.has('KeyA') || codes.has('ArrowLeft')) right -= 1;
  if (codes.has('KeyW') || codes.has('ArrowUp')) forward += 1;
  if (codes.has('KeyS') || codes.has('ArrowDown')) forward -= 1;
  const len = Math.hypot(right, forward);
  if (len > 1) {
    right /= len;
    forward /= len;
  }
  return { right, forward, len: Math.min(1, len) };
}

function getHorizontalBasis() {
  const yaw = aimController.yaw;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
  return { forward, right };
}

// Highest standable surface (desk tops) under the player that the feet can step onto.
function getSupportHeight(pos, feetY) {
  let h = 0;
  for (const col of classroom.colliders) {
    if (col.type !== 'desk') continue;
    const b = col.box;
    if (pos.x < b.min.x - 0.06 || pos.x > b.max.x + 0.06 || pos.z < b.min.z - 0.06 || pos.z > b.max.z + 0.06) continue;
    if (b.max.y <= feetY + 0.12 && b.max.y > h) h = b.max.y;
  }
  return h;
}

function resolvePlayerPosition(pos, allowOverLowDesks = false, barriers = [], activeChar = null, feetY = 0) {
  const { bounds, colliders } = classroom;
  const pad = 0.48;
  pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX + pad, bounds.maxX - pad);
  pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ + 0.9, bounds.maxZ - pad);

  const radius = 0.42;
  for (const col of colliders) {
    // Allow Dog Pounce to leap over low desks/podium, but still block on tall cover!
    if (allowOverLowDesks && !col.isTall && col.box.max.y <= 1.15) continue;
    // Overhead collider (e.g. door lintel) does not block a player walking underneath.
    if (col.box.min.y > feetY + 1.5) continue;
    // Feet above a desk top: walk across it instead of colliding with its side.
    if (col.type === 'desk' && feetY >= col.box.max.y - 0.08) continue;
    const b = col.box;
    const closestX = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x);
    const closestZ = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        const toLeft = Math.abs(pos.x - b.min.x);
        const toRight = Math.abs(b.max.x - pos.x);
        const toFront = Math.abs(pos.z - b.min.z);
        const toBack = Math.abs(b.max.z - pos.z);
        const minEdge = Math.min(toLeft, toRight, toFront, toBack);
        if (minEdge === toLeft) pos.x = b.min.x - radius;
        else if (minEdge === toRight) pos.x = b.max.x + radius;
        else if (minEdge === toFront) pos.z = b.min.z - radius;
        else pos.z = b.max.z + radius;
      }
    }
  }

  // Block passage through Chalky's fixed 3-person-wide Chalk Barriers for non-casters (caster can pass through!)
  const playerOwnerId = activeChar === 'chalky' ? 'player-chalky' : null;
  for (const bar of barriers) {
    if (bar.owner && bar.owner === playerOwnerId) continue;
    const relX = pos.x - bar.center.x;
    const relZ = pos.z - bar.center.z;
    const lx = relX * bar.right.x + relZ * bar.right.z;
    const lz = relX * bar.forward.x + relZ * bar.forward.z;

    const clampedX = THREE.MathUtils.clamp(lx, -bar.halfWidth, bar.halfWidth);
    const clampedZ = THREE.MathUtils.clamp(lz, -bar.halfThick, bar.halfThick);
    const dx = lx - clampedX;
    const dz = lz - clampedZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      let pushX = 0;
      let pushZ = 0;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pushX = (dx / dist) * push;
        pushZ = (dz / dist) * push;
      } else {
        pushZ = lz >= 0 ? (bar.halfThick + radius - lz) : -(bar.halfThick + radius + lz);
      }
      pos.x += bar.right.x * pushX + bar.forward.x * pushZ;
      pos.z += bar.right.z * pushX + bar.forward.z * pushZ;
    }
  }

  // Final clamp so collider/barrier pushes can never eject the player outside the rectangular map boundary.
  pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX + pad, bounds.maxX - pad);
  pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ + 0.9, bounds.maxZ - pad);
}

function triggerJump() {
  if (state.mode !== 'playing') return false;
  if (state.dog.pounceActive) return false;
  if (weapons && weapons.isDogStormActive()) return false;
  if (!state.jump.grounded) return false;
  sound.ensureContext();
  state.jump.grounded = false;
  state.jump.velY = JUMP_VELOCITY;
  return true;
}

function executeDogPounce() {
  const d = state.dog;
  if (d.pounceActive || d.pounceCharges <= 0) return false;

  d.pounceCharges--;
  if (d.pounceRechargeTimer <= 0) {
    d.pounceRechargeTimer = CHARACTERS.dog.skills.skill1.cooldown;
  }

  const input = getMoveInputLocal();
  const { forward, right } = getHorizontalBasis();
  const worldDir = new THREE.Vector3();
  let label = '飛身撲擊！汪！';

  if (input.len > 0.12) {
    worldDir.addScaledVector(forward, input.forward).addScaledVector(right, input.right).normalize();
    if (Math.abs(input.right) > Math.abs(input.forward) * 1.2) {
      label = input.right > 0 ? '右側飛撲！汪！' : '左側飛撲！汪！';
    } else if (input.forward < -0.3) {
      label = '後躍飛撲！汪！';
    } else {
      label = '飛身撲擊！汪！';
    }
  } else {
    worldDir.copy(forward);
  }

  sound.playDogPounceLaunch();
  viewmodels.triggerDogPounce(d.pounceDuration);

  d.pounceActive = true;
  d.pounceTime = 0;
  d.pounceVel.copy(worldDir).multiplyScalar(11.8);

  const popPos = camera.position.clone().addScaledVector(forward, 2.2);
  spawnComicPop(label, popPos, '#f2b450', 1.12);
  return true;
}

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
  cancelKaiFanCharge();
  state.chargeTime = 0;
  state.kaiQueuedRatio = null;
  state.kaiOverstretched = false;
  state.primaryHeldSources.clear();
  btnFire.classList.remove('is-charging');
  viewmodels.setCharge(0);
  viewmodels.setCharacter(charId);

  const isDog = charId === 'dog';
  const profile = MOVE_PROFILES[charId] || MOVE_PROFILES.kai;
  s1Charges.classList.toggle('hidden', !isDog);
  moveKnob.textContent = profile.knobIcon;
  moveKnob.style.background = CHARACTERS[charId].color;

  if (!isDog) {
    state.dog.pounceActive = false;
    if (weapons.isDogStormActive()) {
      weapons.cancelDogStorm(false);
      viewmodels.root.visible = true;
      reticle.classList.remove('hidden');
      camera.rotation.order = 'YXZ';
      aimController._applyCameraRotation(0, 0);
    }
    dashOverlay.classList.remove('is-active');
  }
  if (charId !== 'kai') {
    weapons.cancelKaiSkills();
  }
  if (charId !== 'bang') {
    weapons.cancelBangRapid();
  }

  // Dynamic fan layout: bottom = Defense/Movement, middle = Attack, top = Ultimate
  if (isDog) {
    btnSkill1.dataset.fanSlot = 'bottom'; // 飛身撲擊 (Movement)
    btnSkill2.dataset.fanSlot = 'middle'; // 搖尾巴 (Attack)
    btnSkillUlt.dataset.fanSlot = 'top';  // 暴風撒嬌 (Ult)
  } else {
    btnSkill2.dataset.fanSlot = 'bottom'; // Defense
    btnSkill1.dataset.fanSlot = 'middle'; // Attack
    btnSkillUlt.dataset.fanSlot = 'top';  // Ult
  }

  const c = CHARACTERS[charId];

  document.querySelectorAll('.hero-card').forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.char === charId);
  });
  renderStartPreview(charId);

  document.querySelectorAll('.switch-chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.char === charId);
  });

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

  updateAimTip();
  updateCompactSkillLabels();

  if (state.mode === 'playing') {
    if (isDog) sound.playDogBark(true);
    spawnComicPop(`換人！${c.name}`, null, c.color, 1.0);
  }
}

function updateAimTip() {
  if (!aimTip) return;
  const charId = state.activeChar;
  const lockPrefix = aimController.isPointerLocked
    ? '🎯 FPS 滑鼠已鎖定（ESC 釋放游標）｜'
    : '點擊畫面鎖定滑鼠瞄準（或拖曳／陀螺儀）｜';
  const tips = {
    kai: `${lockPrefix}WASD 移動・Space 跳躍｜長按蓄力真實彈射（每彈減半）｜Q 五指齊射｜E 翻花繩（持續・僅正面）｜F 橡皮筋大球`,
    chalky: `${lockPrefix}WASD 移動・Space 跳躍｜Q 板擦造霧標記｜E 身前畫結界｜F 自身大霧`,
    bang: `${lockPrefix}WASD 移動・Space 跳躍｜零延遲手指槍（7 發倒靶）｜E 空氣盾・Q 極速雙指連發`,
    dog: `${lockPrefix}WASD 定向・Space 跳躍｜Q / Shift 360° 飛撲｜E 搖尾巴封鎖出招｜F 俯瞰暴風撒嬌`,
  };
  aimTip.textContent = tips[charId] || tips.kai;
}

function updateCooldownUI() {
  const char = state.activeChar;
  const cds = state.cooldowns[char];

  if (char === 'dog') {
    s1Charges.textContent = String(state.dog.pounceCharges);
    if (state.dog.pounceCharges <= 0 && state.dog.pounceRechargeTimer > 0.05) {
      btnSkill1.classList.add('on-cooldown');
      s1Cd.textContent = state.dog.pounceRechargeTimer.toFixed(1);
    } else {
      btnSkill1.classList.remove('on-cooldown');
      s1Cd.textContent = '';
    }
  } else {
    if (cds.skill1 > 0.05) {
      btnSkill1.classList.add('on-cooldown');
      s1Cd.textContent = cds.skill1.toFixed(1);
    } else {
      btnSkill1.classList.remove('on-cooldown');
      s1Cd.textContent = '';
    }
  }

  [
    [btnSkill2, s2Cd, cds.skill2],
    [btnSkillUlt, ultCd, cds.ult],
  ].forEach(([btn, label, val]) => {
    if (val > 0.05) {
      btn.classList.add('on-cooldown');
      label.textContent = val.toFixed(1);
    } else {
      btn.classList.remove('on-cooldown');
      label.textContent = '';
    }
  });

  // Sustained Cat's Cradle active highlight
  const cradleOn = char === 'kai' && weapons.isKaiCradleActive();
  btnSkill2.classList.toggle('is-active-toggle', cradleOn);

  // Sync unobtrusive compact keybind bar (for Gamepad / Keyboard mode)
  if (compactDef) {
    const isDog = char === 'dog';
    const defCd = isDog
      ? (state.dog.pounceCharges <= 0 ? state.dog.pounceRechargeTimer : 0)
      : cds.skill2;
    const atkCd = isDog ? cds.skill2 : cds.skill1;
    const ultCdVal = cds.ult;

    compactDef.classList.toggle('on-cooldown', defCd > 0.05);
    compactDef.classList.toggle('is-active-toggle', cradleOn);
    compactDefBadge.textContent = isDog
      ? (defCd > 0.05 ? `${defCd.toFixed(1)}s` : `×${state.dog.pounceCharges}`)
      : (cradleOn ? '展開中' : (defCd > 0.05 ? `${defCd.toFixed(1)}s` : ''));

    compactAtk.classList.toggle('on-cooldown', atkCd > 0.05);
    compactAtkBadge.textContent = atkCd > 0.05 ? `${atkCd.toFixed(1)}s` : '';

    compactUlt.classList.toggle('on-cooldown', ultCdVal > 0.05);
    compactUltBadge.textContent = ultCdVal > 0.05 ? `${ultCdVal.toFixed(1)}s` : '';
  }

  // Visual lock feedback for mutually exclusive primary & skills / silence / dog storm
  const isSilenced = state.silenceTimer > 0;
  const silencedOrStorm = isSilenced || weapons.isDogStormActive();
  btnFire.classList.toggle('is-locked', isPrimaryLocked());
  btnSkill1.classList.toggle('is-locked', silencedOrStorm);
  btnSkill2.classList.toggle('is-locked', silencedOrStorm);
  btnSkillUlt.classList.toggle('is-locked', silencedOrStorm);

  btnFire.classList.toggle('is-silenced', isSilenced);
  btnSkill1.classList.toggle('is-silenced', isSilenced);
  btnSkill2.classList.toggle('is-silenced', isSilenced);
  btnSkillUlt.classList.toggle('is-silenced', isSilenced);
  if (compactDef) {
    compactDef.classList.toggle('is-silenced', isSilenced);
    compactAtk.classList.toggle('is-silenced', isSilenced);
    compactUlt.classList.toggle('is-silenced', isSilenced);
    if (isSilenced) {
      const rem = `${state.silenceTimer.toFixed(1)}s`;
      compactDefBadge.textContent = `🚫${rem}`;
      compactAtkBadge.textContent = `🚫${rem}`;
      compactUltBadge.textContent = `🚫${rem}`;
    }
  }
}

// ==================== COMBAT ACTIONS ====================
let lastLockHintAt = 0;
function showLockHint(text) {
  const now = performance.now();
  if (now - lastLockHintAt < 650) return;
  lastLockHintAt = now;
  spawnComicPop(text, null, '#e5e7eb', 0.9);
}

function isPrimaryLocked() {
  if (state.silenceTimer > 0) return true;
  if (state.kaiFanCharging) return true;
  if (weapons.isDogStormActive()) return true;
  if (state.activeChar === 'kai' && weapons.isKaiSkillBusy()) return true;
  if (state.activeChar === 'bang' && weapons.isBangRapidActive()) return true;
  return false;
}

function cancelKaiFanCharge() {
  if (!state.kaiFanCharging && state.kaiFanHeldSources.size === 0) return;
  state.kaiFanCharging = false;
  state.kaiFanChargeTime = 0;
  state.kaiFanHeldSources.clear();
  btnSkill1.classList.remove('is-charging');
  viewmodels.setKaiFanCharge(0);
}

function startKaiFanCharge(source = 'button') {
  if (state.mode !== 'playing' || state.activeChar !== 'kai') return;
  sound.ensureContext();
  if (state.silenceTimer > 0) {
    showLockHint('🚫 被小黃封技中，暫時無法使用技能！');
    return;
  }
  if (state.cooldowns.kai.skill1 > 0) return;
  cancelKaiCradleWithCooldown(false);
  interruptPrimary();
  state.kaiFanHeldSources.add(source);
  if (!state.kaiFanCharging) {
    state.kaiFanCharging = true;
    state.kaiFanChargeTime = 0;
    btnSkill1.classList.add('is-charging');
  }
}

function releaseKaiFanCharge(source = 'button') {
  state.kaiFanHeldSources.delete(source);
  if (!state.kaiFanCharging || state.kaiFanHeldSources.size > 0) return;
  const ratio = Math.min(1, state.kaiFanChargeTime / 0.9);
  state.kaiFanCharging = false;
  state.kaiFanChargeTime = 0;
  btnSkill1.classList.remove('is-charging');
  viewmodels.setKaiFanCharge(0);
  if (state.mode !== 'playing' || state.activeChar !== 'kai' || state.silenceTimer > 0) return;
  if (state.cooldowns.kai.skill1 > 0) return;
  state.cooldowns.kai.skill1 = CHARACTERS.kai.skills.skill1.cooldown;
  triggerLocalAnim('fan', 0.5);
  weapons.castKaiSkill1(ratio);
}

/**
 * 按下技能時立刻中斷目前的普攻（蓄力／按住連射），而不是鎖住技能。
 * 技能施放期間普攻仍會被技能鎖住，需放開後重新按下才會再攻擊。
 */
function interruptPrimary() {
  state.kaiQueuedRatio = null;
  state.kaiOverstretched = false;
  state.primaryHeldSources.clear();
  if (state.isCharging) {
    state.isCharging = false;
    state.chargeTime = 0;
    btnFire.classList.remove('is-charging');
    viewmodels.setCharge(0);
  }
}

function beginKaiCharge() {
  if (state.isCharging || state.activeChar !== 'kai' || state.mode !== 'playing') return;
  if (weapons.isKaiSkillBusy()) return;
  state.isCharging = true;
  state.chargeTime = 0;
  state.kaiQueuedRatio = null;
  btnFire.classList.add('is-charging');
}

function cancelKaiCradleWithCooldown(showPop = false) {
  if (weapons.isKaiCradleActive() && weapons.cancelKaiCradle()) {
    state.cooldowns.kai.skill2 = CHARACTERS.kai.skills.skill2.cooldown;
    if (showPop) spawnComicPop('翻花繩收起！', null, '#ffd166', 0.95);
    return true;
  }
  return false;
}

function startPrimaryAction(source = 'button') {
  if (state.mode !== 'playing') return;
  sound.ensureContext();
  if (state.silenceTimer > 0) {
    showLockHint('🐾 被尾巴掃暈中，暫時無法出招！');
    return;
  }
  if (weapons.isDogStormActive()) {
    showLockHint('暴風撒嬌進行中！');
    return;
  }
  state.primaryHeldSources.add(source);
  if (isPrimaryLocked()) {
    showLockHint(state.activeChar === 'kai' ? '技能施放中無法普攻！' : '雙指連發中無法普攻！');
    return;
  }
  if (state.activeChar === 'kai') {
    cancelKaiCradleWithCooldown(true);
    state.kaiOverstretched = false;
    beginKaiCharge();
  } else {
    fireInstantPrimary();
  }
}

function triggerLocalAnim(action, dur = 0.45) {
  state.localAnim.action = action;
  state.localAnim.t = 0;
  state.localAnim.dur = dur;
}

function releasePrimaryAction(source = 'button') {
  state.primaryHeldSources.delete(source);
  if (state.primaryHeldSources.size === 0) {
    state.kaiOverstretched = false;
  }
  if (state.mode !== 'playing') return;
  if (state.activeChar === 'kai' && state.isCharging && state.primaryHeldSources.size === 0) {
    state.isCharging = false;
    btnFire.classList.remove('is-charging');
    const ratio = Math.min(1, state.chargeTime / 0.95);
    state.chargeTime = 0;
    viewmodels.setCharge(0);
    if (weapons.isKaiSkillBusy() || state.silenceTimer > 0) return;
    if (state.primaryCd <= 0) {
      state.primaryCd = CHARACTERS.kai.skills.primary.cooldown;
      triggerLocalAnim('primary', 0.26);
      weapons.fireKaiPrimary(ratio);
    } else {
      // Buffer quick-tap release so it fires the instant the short cooldown finishes
      state.kaiQueuedRatio = ratio;
    }
  }
}

function fireInstantPrimary() {
  if (isPrimaryLocked()) return;
  if (state.primaryCd > 0) return;
  const char = state.activeChar;
  state.primaryCd = CHARACTERS[char].skills.primary.cooldown;
  if (char === 'kai') {
    cancelKaiCradleWithCooldown(true);
    triggerLocalAnim('primary', 0.26);
    weapons.fireKaiPrimary(0.08);
  } else if (char === 'chalky') {
    triggerLocalAnim('primary', 0.31);
    weapons.fireChalkyPrimary();
  } else if (char === 'bang') {
    triggerLocalAnim('primary', 0.21);
    weapons.fireBangPrimary('right', state.combo, false);
  } else if (char === 'dog') {
    triggerLocalAnim('primary', 0.24);
    weapons.fireDogPrimary(false);
  }
}

function castSkill(slot) {
  if (state.mode !== 'playing') return;
  sound.ensureContext();
  if (state.silenceTimer > 0) {
    showLockHint('🚫 被小黃封技中，暫時無法使用技能！');
    return;
  }
  if (weapons.isDogStormActive()) {
    showLockHint('暴風撒嬌進行中！');
    return;
  }
  const char = state.activeChar;
  const cds = state.cooldowns[char];

  // Kai sustained Cat's Cradle toggle off -> enters 2.0s cooldown AFTER manual cancellation
  if (char === 'kai' && slot === 'skill2' && weapons.isKaiCradleActive()) {
    cancelKaiCradleWithCooldown(true);
    return;
  }

  if (char === 'dog' && slot === 'skill1') {
    if (state.dog.pounceActive) return;
    interruptPrimary();
    executeDogPounce();
    return;
  }

  if (cds[slot] > 0) return;

  // Kai Cradle does NOT enter cooldown on activation; only on cancel/interrupt
  if (!(char === 'kai' && slot === 'skill2')) {
    if (char === 'kai') {
      cancelKaiCradleWithCooldown(false);
    }
    cds[slot] = CHARACTERS[char].skills[slot].cooldown;
  }

  // 技能成功施放 → 立刻停用當前普攻（蓄力／按住連發）
  interruptPrimary();

  if (char === 'kai') {
    if (slot === 'skill1') {
      triggerLocalAnim('fan', 0.5);
      weapons.castKaiSkill1();
    }
    if (slot === 'skill2') weapons.castKaiSkill2();
    if (slot === 'ult') {
      triggerLocalAnim('megaball', 0.62);
      weapons.castKaiUlt();
    }
  } else if (char === 'chalky') {
    if (slot === 'skill1') {
      triggerLocalAnim('eraser', 0.62);
      weapons.castChalkySkill1();
    }
    if (slot === 'skill2') {
      triggerLocalAnim('barrier', 0.55);
      weapons.castChalkySkill2();
    }
    if (slot === 'ult') {
      triggerLocalAnim('smoke_ult', 0.68);
      weapons.castChalkyUlt();
    }
  } else if (char === 'bang') {
    if (slot === 'skill1') weapons.castBangSkill1();
    if (slot === 'skill2') weapons.castBangSkill2();
    if (slot === 'ult') {
      triggerLocalAnim('paper_plane', 0.65);
      weapons.castBangUlt();
    }
  } else if (char === 'dog') {
    if (slot === 'skill2') {
      triggerLocalAnim('tailwhip', 0.55);
      weapons.castDogTailWhip();
    }
    if (slot === 'ult') {
      state.dog.pounceActive = false;
      state.jump = { offset: 0, velY: 0, grounded: true };
      weapons.castDogUlt();
      viewmodels.root.visible = false;
      reticle.classList.add('hidden');
    }
  }
}

/**
 * Binds a HUD action button for true multi-touch simultaneous input:
 * fires immediately on pointerdown (even while another finger holds #move-pad or #btn-fire),
 * while keeping standard click support for keyboard accessibility / automated clicks without double-triggering.
 */
function bindMultiTouchButton(el, handler) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.dataset.lastPtrAt = String(Date.now());
    el.blur();
    handler();
  });
  el.addEventListener('click', (e) => {
    const last = Number(el.dataset.lastPtrAt || 0);
    if (Date.now() - last < 380) return;
    e.stopPropagation();
    el.blur();
    handler();
  });
}

// ==================== VIRTUAL DIRECTION PAD (ALL CHARACTERS) ====================
let padPointerId = null;

function updatePadFromPointer(clientX, clientY) {
  const rect = movePad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  state.padVec.x = dx / maxR;
  state.padVec.y = -dy / maxR;
}

function resetPad() {
  padPointerId = null;
  state.padVec.x = 0;
  state.padVec.y = 0;
  moveKnob.style.transform = 'translate(-50%, -50%)';
}

movePad.addEventListener('pointerdown', (e) => {
  if (padPointerId !== null) return;
  e.preventDefault();
  e.stopPropagation();
  padPointerId = e.pointerId;
  movePad.setPointerCapture(e.pointerId);
  updatePadFromPointer(e.clientX, e.clientY);
});

movePad.addEventListener('pointermove', (e) => {
  if (e.pointerId !== padPointerId) return;
  e.preventDefault();
  updatePadFromPointer(e.clientX, e.clientY);
});

movePad.addEventListener('pointerup', (e) => {
  if (e.pointerId === padPointerId) resetPad();
});

movePad.addEventListener('pointercancel', (e) => {
  if (e.pointerId === padPointerId) resetPad();
});

// ==================== DOSSIER MODAL ====================
let currentDossierTab = 'concept';
function openDossier(tab = currentDossierTab) {
  currentDossierTab = tab;
  state.pressedCodes.clear();
  state.primaryHeldSources.clear();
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
  bindMultiTouchButton(chip, () => selectCharacter(chip.dataset.char));
});

if (mpNicknameInput) {
  mpNicknameInput.addEventListener('change', () => {
    const clean = sanitizeNickname(mpNicknameInput.value);
    mpNicknameInput.value = clean;
    multiplayer.setName(clean);
    try {
      localStorage.setItem('recess_mp_name', clean);
    } catch (_) {
      // Ignore storage errors
    }
  });
}

if (mpNpcToggle) {
  mpNpcToggle.addEventListener('change', () => {
    const enabled = mpNpcToggle.checked;
    targetManager.setNpcEnabled(enabled);
    multiplayer.setRoomConfig(enabled, true);
    try {
      localStorage.setItem('recess_mp_npcs', enabled ? '1' : '0');
    } catch (_) {
      // Ignore storage errors
    }
  });
}

function joinOrSwitchRoom(rawRoomCode, npcsOverride = null) {
  const cleanName = sanitizeNickname(mpNicknameInput ? mpNicknameInput.value : savedName);
  const cleanRoom = sanitizeRoomCode(rawRoomCode);
  const npcsEnabled = typeof npcsOverride === 'boolean' ? npcsOverride : (mpNpcToggle ? mpNpcToggle.checked : true);
  if (mpNicknameInput) mpNicknameInput.value = cleanName;
  if (mpRoomInput) mpRoomInput.value = cleanRoom;
  if (mpNpcToggle && typeof npcsOverride === 'boolean') mpNpcToggle.checked = npcsEnabled;
  targetManager.setNpcEnabled(npcsEnabled);
  multiplayer.setName(cleanName);
  remotePlayers.clearAll();
  multiplayer.switchRoom(cleanRoom, npcsEnabled);
  try {
    localStorage.setItem('recess_mp_name', cleanName);
    localStorage.setItem('recess_mp_room', cleanRoom);
    localStorage.setItem('recess_mp_npcs', npcsEnabled ? '1' : '0');
  } catch (_) {
    // Ignore storage errors
  }
}

let isRoomScanning = false;

function renderRoomList(rooms = multiplayer.getDiscoveredRooms()) {
  if (!roomListBody || !roomListModal || roomListModal.classList.contains('hidden')) return;
  const lanOnly = Boolean(roomLanOnlyToggle && roomLanOnlyToggle.checked);
  const hasLanTag = Boolean(multiplayer.lanTag);
  const visibleRooms = lanOnly && hasLanTag ? rooms.filter((r) => r.isSameLan || r.isCurrent) : rooms;
  const otherLanCount = rooms.filter((r) => !r.isCurrent && r.isSameLan).length;

  if (roomLanStatus) {
    if (isRoomScanning) {
      roomLanStatus.textContent = '🔍 正在探尋同區網內的教室…';
    } else if (hasLanTag) {
      roomLanStatus.textContent = `⚡ 已偵測區網特徵・發現 ${otherLanCount} 間其他同 LAN 教室`;
    } else {
      roomLanStatus.textContent = `🌐 顯示所有可探尋教室（共 ${rooms.length} 間）`;
    }
  }

  roomListBody.innerHTML = '';

  // Current room remote players list with kick/block button
  const currentPeersMap = new Map();
  for (const p of multiplayer.getCurrentRoomPeers()) {
    currentPeersMap.set(p.id, { ...p, fromRemote: false });
  }
  for (const [id, rp] of remotePlayers.players.entries()) {
    if (multiplayer.blockedPeers.has(id)) continue;
    const prev = currentPeersMap.get(id);
    currentPeersMap.set(id, {
      id,
      name: rp.name || prev?.name || '同學',
      directP2P: prev?.directP2P || false,
      lastSeen: prev?.lastSeen || Date.now(),
      fromRemote: true,
    });
  }
  if (currentPeersMap.size > 0) {
    const playersSection = document.createElement('div');
    playersSection.className = 'room-players-section';
    const title = document.createElement('div');
    title.className = 'room-players-title';
    title.textContent = `👥 目前教室內的其他玩家（${currentPeersMap.size} 人）`;
    playersSection.appendChild(title);

    for (const peer of currentPeersMap.values()) {
      const row = document.createElement('div');
      row.className = 'room-player-row';

      const info = document.createElement('div');
      info.className = 'room-player-info';
      const nameSpan = document.createElement('strong');
      nameSpan.textContent = peer.name;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'room-player-meta';
      const shortId = peer.id.slice(-4);
      metaSpan.textContent = `${peer.directP2P ? '⚡ LAN直連' : '☁️ 中繼'} · #${shortId}`;
      info.appendChild(nameSpan);
      info.appendChild(metaSpan);

      const kickBtn = document.createElement('button');
      kickBtn.type = 'button';
      kickBtn.className = 'room-kick-btn';
      kickBtn.textContent = '🚫 踢除';
      bindMultiTouchButton(kickBtn, () => {
        multiplayer.kickPeer(peer.id);
        renderRoomList();
      });

      row.appendChild(info);
      row.appendChild(kickBtn);
      playersSection.appendChild(row);
    }
    roomListBody.appendChild(playersSection);
  }

  for (const room of visibleRooms) {
    const card = document.createElement('div');
    card.className = `room-card${room.isSameLan ? ' is-lan' : ''}${room.isCurrent ? ' is-current' : ''}`;

    const main = document.createElement('div');
    main.className = 'room-card-main';

    const top = document.createElement('div');
    top.className = 'room-card-top';

    const codePill = document.createElement('span');
    codePill.className = 'room-code-pill';
    codePill.textContent = room.room;
    top.appendChild(codePill);

    const netTag = document.createElement('span');
    netTag.className = `room-tag ${room.isSameLan ? 'room-tag-lan' : 'room-tag-cloud'}`;
    netTag.textContent = room.isSameLan ? '⚡ 同區網 LAN' : '☁️ 雲端';
    top.appendChild(netTag);

    const npcTag = document.createElement('span');
    npcTag.className = 'room-tag room-tag-npc';
    npcTag.textContent = room.npcs ? '🎯 標靶開' : '🚫 無標靶';
    top.appendChild(npcTag);

    if (room.isCurrent) {
      const curTag = document.createElement('span');
      curTag.className = 'room-tag room-tag-current';
      curTag.textContent = '目前房間';
      top.appendChild(curTag);
    }

    const meta = document.createElement('div');
    meta.className = 'room-card-meta';
    const namesText = room.names && room.names.length > 0 ? room.names.join('、') : '教室內同學';
    meta.textContent = `👥 ${room.playerCount} 人在線・${namesText}`;

    main.appendChild(top);
    main.appendChild(meta);

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'room-join-action';
    if (room.isCurrent) {
      actionBtn.textContent = '已在房內';
      actionBtn.disabled = true;
    } else {
      actionBtn.textContent = '加入房間';
      bindMultiTouchButton(actionBtn, () => {
        joinOrSwitchRoom(room.room, room.npcs);
        closeRoomListModal();
      });
    }

    card.appendChild(main);
    card.appendChild(actionBtn);
    roomListBody.appendChild(card);
  }

  if (visibleRooms.length <= 1 && !isRoomScanning) {
    const empty = document.createElement('div');
    empty.className = 'room-empty-state';
    empty.textContent = lanOnly && hasLanTag
      ? '目前同區網內尚未發現其他教室。請確認同學已開啟此頁面並連在同一個 Wi-Fi / 熱點，再按上方「🔄 手動刷新探尋」；或取消勾選「僅顯示同 LAN」查看所有線上教室。'
      : '目前尚未發現其他開放中的教室，可按上方「🔄 手動刷新探尋」重新掃描，或在下方輸入自訂房號開新房！';
    roomListBody.appendChild(empty);
  }
}

async function triggerManualRoomRefresh() {
  if (isRoomScanning) return;
  isRoomScanning = true;
  if (btnRefreshRooms) {
    btnRefreshRooms.disabled = true;
    btnRefreshRooms.textContent = '🔄 探尋中…';
  }
  renderRoomList();
  try {
    await multiplayer.discoverRooms(750);
  } finally {
    isRoomScanning = false;
    if (btnRefreshRooms) {
      btnRefreshRooms.disabled = false;
      btnRefreshRooms.textContent = '🔄 手動刷新探尋';
    }
    renderRoomList();
  }
}

function openRoomListModal() {
  if (!roomListModal) return;
  roomListModal.classList.remove('hidden');
  renderRoomList();
  triggerManualRoomRefresh();
}

function closeRoomListModal() {
  if (!roomListModal) return;
  roomListModal.classList.add('hidden');
}

if (btnMpJoin) {
  bindMultiTouchButton(btnMpJoin, () => {
    joinOrSwitchRoom(mpRoomInput ? mpRoomInput.value : 'PUBLIC');
  });
}

if (btnOpenRooms) {
  bindMultiTouchButton(btnOpenRooms, () => openRoomListModal());
}

if (btnHudRooms) {
  bindMultiTouchButton(btnHudRooms, () => openRoomListModal());
}

if (btnCloseRooms) {
  bindMultiTouchButton(btnCloseRooms, () => closeRoomListModal());
}

if (roomListModal) {
  roomListModal.addEventListener('pointerdown', (e) => {
    if (e.target === roomListModal) {
      e.preventDefault();
      closeRoomListModal();
    }
  });
  roomListModal.addEventListener('click', (e) => {
    if (e.target === roomListModal) closeRoomListModal();
  });
}

if (btnRefreshRooms) {
  bindMultiTouchButton(btnRefreshRooms, () => triggerManualRoomRefresh());
}

if (btnRestartNetwork) {
  bindMultiTouchButton(btnRestartNetwork, () => {
    if (btnRestartNetwork.disabled) return;
    btnRestartNetwork.disabled = true;
    btnRestartNetwork.textContent = '⚡ 重啟中…';
    remotePlayers.clearAll();
    multiplayer.restart(multiplayer.room);
    renderRoomList();
    if (state.mode === 'playing') {
      spawnComicPop('⚡ 已重啟連線機制！', null, '#ffd166', 1.0);
    }
    setTimeout(() => {
      btnRestartNetwork.disabled = false;
      btnRestartNetwork.textContent = '⚡ 重啟連線';
      triggerManualRoomRefresh();
    }, 650);
  });
}

if (roomLanOnlyToggle) {
  roomLanOnlyToggle.addEventListener('change', () => renderRoomList());
}

if (btnCreateRoom) {
  bindMultiTouchButton(btnCreateRoom, () => {
    const raw = roomCreateInput ? roomCreateInput.value.trim() : '';
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomSuffix = '';
    for (let i = 0; i < 4; i++) {
      randomSuffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const code = raw ? sanitizeRoomCode(raw) : `LAN${randomSuffix}`;
    if (roomCreateInput) roomCreateInput.value = '';
    joinOrSwitchRoom(code);
    closeRoomListModal();
  });
}

document.getElementById('btn-start-play').addEventListener('click', () => {
  sound.ensureContext();
  sound.playSchoolBell();
  if (mpNicknameInput) {
    const cleanName = sanitizeNickname(mpNicknameInput.value);
    mpNicknameInput.value = cleanName;
    multiplayer.setName(cleanName);
    try {
      localStorage.setItem('recess_mp_name', cleanName);
    } catch (_) {
      // Ignore
    }
  }
  if (isMobileLikeDevice()) {
    enterFullscreenAndLandscape();
  }
  state.mode = 'playing';
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  hud.setAttribute('aria-hidden', 'false');
  resizeRenderer();
  const eyeH = (MOVE_PROFILES[state.activeChar] || MOVE_PROFILES.kai).eyeHeight;
  const spawnX = HOME_POS.x + (Math.random() - 0.5) * 4.5;
  const spawnZ = HOME_POS.z + (Math.random() - 0.5) * 1.8;
  camera.position.set(spawnX, eyeH, spawnZ);
  resolvePlayerPosition(camera.position, false, weapons.chalkBarriers, state.activeChar);
  aimController.recenter();
  state.mpSendAccum = 1; // Send initial presence immediately!
  spawnComicPop('噹—噹—下課啦！', null, '#ffd166', 1.25);

  setTimeout(() => {
    if (aimTip) aimTip.style.opacity = '0.72';
  }, 6000);
});

document.getElementById('btn-back-menu').addEventListener('click', () => {
  if (document.pointerLockElement) document.exitPointerLock();
  state.mode = 'menu';
  multiplayer.sendLeaveClassroom();
  state.pressedCodes.clear();
  state.primaryHeldSources.clear();
  state.isCharging = false;
  cancelKaiFanCharge();
  state.chargeTime = 0;
  state.kaiQueuedRatio = null;
  state.kaiOverstretched = false;
  btnFire.classList.remove('is-charging');
  viewmodels.setCharge(0);
  resetPad();
  hud.classList.add('hidden');
  hud.setAttribute('aria-hidden', 'true');
  startScreen.classList.remove('hidden');
  settingsPopover.classList.add('hidden');
  dashOverlay.classList.remove('is-active');
  silenceOverlay.classList.remove('is-active');
  state.silenceTimer = 0;
  state.localHitFlashTimer = 0;
  state.localMarkedTimer = 0;
  state.jump = { offset: 0, velY: 0, grounded: true };
  weapons.cancelDogStorm(false);
  viewmodels.root.visible = true;
  reticle.classList.remove('hidden');
  camera.rotation.order = 'YXZ';
  weapons.cancelKaiSkills();
  weapons.cancelBangRapid();
  camera.position.copy(HOME_POS);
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

btnGyroToggle.addEventListener('click', async () => {
  sound.ensureContext();
  btnGyroToggle.blur();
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

bindMultiTouchButton(btnRecenter, () => {
  aimController.recenter();
  spawnComicPop('🎯 視角已校準！', null, '#e5f6f2', 0.95);
});

btnAudioToggle.addEventListener('click', () => {
  btnAudioToggle.blur();
  state.audioEnabled = !state.audioEnabled;
  sound.setEnabled(state.audioEnabled);
  btnAudioToggle.textContent = state.audioEnabled ? '🔊' : '🔇';
});

btnSettingsToggle.addEventListener('click', () => {
  btnSettingsToggle.blur();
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

if (comicPopToggle) {
  comicPopToggle.addEventListener('change', () => {
    state.hideComicPops = comicPopToggle.checked;
    try {
      localStorage.setItem('recess_hide_comic_pops', state.hideComicPops ? '1' : '0');
    } catch (_) {
      // Ignore storage errors (e.g. private browsing)
    }
    comicLayer.classList.toggle('hidden', state.hideComicPops);
    if (state.hideComicPops) {
      comicLayer.innerHTML = '';
    }
  });
}

// Multi-touch simultaneous skill & jump buttons (work while holding #move-pad or #btn-fire!)
if (btnJump) bindMultiTouchButton(btnJump, () => triggerJump());

let skill1PointerId = null;
btnSkill1.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnSkill1.dataset.lastPtrAt = String(Date.now());
  btnSkill1.blur();
  if (state.activeChar === 'kai') {
    if (skill1PointerId !== null) return;
    skill1PointerId = e.pointerId;
    btnSkill1.setPointerCapture(e.pointerId);
    startKaiFanCharge('button');
  } else {
    castSkill('skill1');
  }
});
btnSkill1.addEventListener('pointerup', (e) => {
  if (e.pointerId === skill1PointerId) {
    skill1PointerId = null;
    releaseKaiFanCharge('button');
  }
});
btnSkill1.addEventListener('pointercancel', (e) => {
  if (e.pointerId === skill1PointerId) {
    skill1PointerId = null;
    releaseKaiFanCharge('button');
  }
});
btnSkill1.addEventListener('click', (e) => {
  const last = Number(btnSkill1.dataset.lastPtrAt || 0);
  if (Date.now() - last < 380) return;
  e.stopPropagation();
  btnSkill1.blur();
  castSkill('skill1');
});

bindMultiTouchButton(btnSkill2, () => castSkill('skill2'));
bindMultiTouchButton(btnSkillUlt, () => castSkill('ult'));

// Hold any skill/jump button and slide the finger to steer the camera (independent pointerId per button).
function bindSlideAim(el) {
  if (!el) return;
  let pid = null;
  let lx = 0;
  let ly = 0;
  let ptype = 'touch';
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId;
    lx = e.clientX;
    ly = e.clientY;
    ptype = e.pointerType || 'touch';
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || state.mode !== 'playing') return;
    e.preventDefault();
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    lx = e.clientX;
    ly = e.clientY;
    aimController.applyDragDelta(dx, dy, ptype);
  });
  const end = (e) => { if (e.pointerId === pid) pid = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
[btnSkill1, btnSkill2, btnSkillUlt, btnJump].forEach(bindSlideAim);

// Independent pointerId tracking on Fire button so other fingers never cancel fire/charge,
// and sliding from the Fire button in any direction directly steers the 1:1 FPS camera!
let firePointerId = null;
let fireLastX = 0;
let fireLastY = 0;
let firePointerType = 'touch';

btnFire.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (firePointerId !== null) return;
  btnFire.blur();
  firePointerId = e.pointerId;
  fireLastX = e.clientX;
  fireLastY = e.clientY;
  firePointerType = e.pointerType || 'touch';
  btnFire.setPointerCapture(e.pointerId);
  btnFire.dataset.lastPtrAt = String(Date.now());
  startPrimaryAction('button');
});

btnFire.addEventListener('pointermove', (e) => {
  if (e.pointerId !== firePointerId || state.mode !== 'playing') return;
  e.preventDefault();
  e.stopPropagation();
  const dx = e.clientX - fireLastX;
  const dy = e.clientY - fireLastY;
  fireLastX = e.clientX;
  fireLastY = e.clientY;
  aimController.applyDragDelta(dx, dy, firePointerType);
});

btnFire.addEventListener('pointerup', (e) => {
  if (e.pointerId === firePointerId) {
    firePointerId = null;
    releasePrimaryAction('button');
  }
});

btnFire.addEventListener('pointercancel', (e) => {
  if (e.pointerId === firePointerId) {
    firePointerId = null;
    releasePrimaryAction('button');
  }
});

// Programmatic/keyboard fallback click on Fire button
btnFire.addEventListener('click', (e) => {
  const last = Number(btnFire.dataset.lastPtrAt || 0);
  if (Date.now() - last < 380) return;
  e.stopPropagation();
  fireInstantPrimary();
});

// Standard FPS canvas mouse controls (Click-to-Lock Pointer Lock + 1:1 drag fallback)
canvas.addEventListener('mousedown', (e) => {
  if (state.mode !== 'playing' || !dossierModal.classList.contains('hidden')) return;
  if (e.button !== 0) return;
  if (aimController.isPointerLocked) {
    startPrimaryAction('mouse');
  }
});

canvas.addEventListener('mouseup', (e) => {
  if (state.mode !== 'playing' || !dossierModal.classList.contains('hidden')) return;
  if (e.button !== 0) return;
  if (aimController.isPointerLocked) {
    releasePrimaryAction('mouse');
  } else if (!aimController.dragMoved) {
    if (aimController.activePointerType === 'mouse') {
      aimController.requestPointerLock();
    } else {
      fireInstantPrimary();
    }
  }
});

canvas.addEventListener('contextmenu', (e) => {
  if (state.mode === 'playing') e.preventDefault();
});

window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !gamepadController.connected && state.inputMode !== 'touch') {
    state.inputMode = 'touch';
    syncTouchHudVisibility();
  }
}, { passive: true });

// Physical KeyboardEvent.code multi-key handler (works simultaneously across chords, Shift, & Chinese IME!)
window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (!dossierModal.classList.contains('hidden')) {
    if (e.code === 'Escape') closeDossier();
    return;
  }
  if (roomListModal && !roomListModal.classList.contains('hidden')) {
    if (e.code === 'Escape') closeRoomListModal();
    return;
  }
  if (state.mode !== 'playing') return;

  if (!gamepadController.connected && state.inputMode !== 'keyboard' && e.code !== 'Escape') {
    state.inputMode = 'keyboard';
    syncTouchHudVisibility();
  }

  const code = e.code;
  const wasDown = state.pressedCodes.has(code);
  state.pressedCodes.add(code);

  if (code === 'Space' || code.startsWith('Arrow')) {
    e.preventDefault();
  }

  // Trigger discrete actions once per physical press without blocking any other held key!
  if (!wasDown) {
    if (code === 'Digit1') selectCharacter('kai');
    else if (code === 'Digit2') selectCharacter('chalky');
    else if (code === 'Digit3') selectCharacter('bang');
    else if (code === 'Digit4') selectCharacter('dog');
    else if (code === 'KeyQ') {
      if (state.activeChar === 'kai') startKaiFanCharge('keyboard');
      else castSkill('skill1');
    }
    else if ((code === 'ShiftLeft' || code === 'ShiftRight') && state.activeChar === 'dog') castSkill('skill1');
    else if (code === 'KeyE') castSkill('skill2');
    else if (code === 'KeyF') castSkill('ult');
    else if (code === 'KeyR') {
      aimController.recenter();
      spawnComicPop('🎯 視角已校準！', null, '#e5f6f2', 0.95);
    } else if (code === 'Space') {
      triggerJump();
    }
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  state.pressedCodes.delete(code);
  if (code === 'KeyQ') {
    releaseKaiFanCharge('keyboard');
  }
});

// Prevent stuck keys when window loses focus
function clearAllHeldInputs() {
  state.pressedCodes.clear();
  state.kaiQueuedRatio = null;
  state.kaiOverstretched = false;
  cancelKaiFanCharge();
  skill1PointerId = null;
  if (state.primaryHeldSources.size > 0) {
    state.primaryHeldSources.clear();
    if (state.isCharging) {
      state.isCharging = false;
      state.chargeTime = 0;
      btnFire.classList.remove('is-charging');
      viewmodels.setCharge(0);
    }
  }
  firePointerId = null;
  resetPad();
}

window.addEventListener('blur', clearAllHeldInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearAllHeldInputs();
});

function isMobileLikeDevice() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return coarse || mobileUA;
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

const FS_ENTER_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const FS_EXIT_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

function syncFullscreenButton() {
  if (!btnFullscreen) return;
  const active = Boolean(getFullscreenElement());
  btnFullscreen.classList.toggle('is-on', active);
  btnFullscreen.innerHTML = active ? FS_EXIT_SVG : FS_ENTER_SVG;
  btnFullscreen.title = active ? '離開全螢幕' : '切換全螢幕與橫向模式';
}

let lastViewportW = 0;
let lastViewportH = 0;
let lastDpr = 0;

function resizeRenderer() {
  // Always let CSS (#viewport { inset: 0 } + #game-canvas { 100% x 100% }) control display size
  if (canvas.style.width || canvas.style.height) {
    canvas.style.width = '';
    canvas.style.height = '';
  }
  const rect = viewportEl ? viewportEl.getBoundingClientRect() : null;
  const width = Math.max(1, Math.round(rect && rect.width > 0 ? rect.width : window.innerWidth));
  const height = Math.max(1, Math.round(rect && rect.height > 0 ? rect.height : window.innerHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (width === lastViewportW && height === lastViewportH && dpr === lastDpr) return;
  lastViewportW = width;
  lastViewportH = height;
  lastDpr = dpr;

  renderer.setPixelRatio(dpr);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

async function enterFullscreenAndLandscape(showFallbackTip = false) {
  const docEl = document.documentElement;
  const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
  let entered = Boolean(getFullscreenElement());
  if (req && !entered) {
    try {
      const res = docEl.requestFullscreen
        ? docEl.requestFullscreen({ navigationUI: 'hide' })
        : docEl.webkitRequestFullscreen();
      if (res && typeof res.then === 'function') await res;
      entered = Boolean(getFullscreenElement());
    } catch (_) {
      entered = false;
    }
  }
  if (screen.orientation && typeof screen.orientation.lock === 'function') {
    try {
      await screen.orientation.lock('landscape');
    } catch (_) {
      // Orientation lock requires fullscreen support (e.g. Android Chrome)
    }
  }
  if (!entered && showFallbackTip) {
    spawnComicPop('此瀏覽器不支援全螢幕，請橫拿或加入主畫面', null, '#ffe066', 0.9);
  }
  syncFullscreenButton();
  resizeRenderer();
}

async function exitFullscreenMode() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (exit && getFullscreenElement()) {
    try {
      const res = exit.call(document);
      if (res && typeof res.then === 'function') await res;
    } catch (_) {
      // Ignore
    }
  }
  if (screen.orientation && typeof screen.orientation.unlock === 'function') {
    try {
      screen.orientation.unlock();
    } catch (_) {
      // Ignore
    }
  }
  syncFullscreenButton();
  resizeRenderer();
}

if (btnFullscreen) {
  btnFullscreen.addEventListener('click', () => {
    btnFullscreen.blur();
    if (getFullscreenElement()) {
      exitFullscreenMode();
    } else {
      enterFullscreenAndLandscape(true);
    }
  });
}

function handleViewportChange() {
  syncFullscreenButton();
  resizeRenderer();
  // Mobile browsers sometimes report final dimensions a tick after rotation/fullscreen
  setTimeout(resizeRenderer, 120);
  setTimeout(resizeRenderer, 360);
}

window.addEventListener('resize', handleViewportChange);
window.addEventListener('orientationchange', handleViewportChange);
document.addEventListener('fullscreenchange', handleViewportChange);
document.addEventListener('webkitfullscreenchange', handleViewportChange);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', handleViewportChange);
}
if (typeof ResizeObserver !== 'undefined' && viewportEl) {
  new ResizeObserver(() => resizeRenderer()).observe(viewportEl);
}
resizeRenderer();
syncFullscreenButton();

// ==================== INITIALIZE & MAIN LOOP ====================
selectCharacter('kai');

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const stormActive = weapons.isDogStormActive();
  gamepadController.update(dt, state.mode, aimController.mouseSensitivity);
  classroom.update(dt, elapsed);
  if (!stormActive) {
    aimController.update(dt, state.mode !== 'playing', elapsed);
  }

  if (state.silenceTimer > 0) {
    state.silenceTimer = Math.max(0, state.silenceTimer - dt);
  }
  const showLocalSilence = state.silenceTimer > 0 && state.mode === 'playing';
  silenceOverlay.classList.toggle('is-active', showLocalSilence);
  if (showLocalSilence) {
    const banner = silenceOverlay.querySelector('.silence-banner');
    if (banner) {
      banner.textContent = `🚫 技能封鎖中！剩餘 ${state.silenceTimer.toFixed(1)}s（被小黃搖尾巴掃中）`;
    }
  }

  // Universal 360° player movement + Jump + Dog 3-charge Pounce / Overhead Storm
  if (state.mode === 'playing') {
    const d = state.dog;

    // Recharge dog pounce charges (up to 3)
    if (d.pounceCharges < DOG_MAX_POUNCE_CHARGES) {
      d.pounceRechargeTimer -= dt;
      if (d.pounceRechargeTimer <= 0) {
        d.pounceCharges++;
        if (d.pounceCharges < DOG_MAX_POUNCE_CHARGES) {
          d.pounceRechargeTimer = CHARACTERS.dog.skills.skill1.cooldown;
        } else {
          d.pounceRechargeTimer = 0;
        }
      }
    }

    if (stormActive) {
      // Overhead bird's-eye camera watching the actual 3D dog storm; directional pad nudges the ring center!
      viewmodels.root.visible = false;
      reticle.classList.add('hidden');
      const input = getMoveInputLocal();
      if (input.len > 0.05) {
        weapons.nudgeDogStormCenter(input.right, input.forward, dt);
      }
      const storm = weapons.getDogStormState();
      const desiredCamPos = new THREE.Vector3(storm.center.x, 7.6, storm.center.z + 3.8);
      camera.position.lerp(desiredCamPos, 1 - Math.exp(-dt * 8));
      camera.lookAt(storm.center.x, 0.35, storm.center.z);
      viewmodels.setRunSpeed(0);
      dashOverlay.classList.add('is-active');
    } else {
      const input = getMoveInputLocal();
      const { forward, right } = getHorizontalBasis();
      const profile = MOVE_PROFILES[state.activeChar] || MOVE_PROFILES.kai;
      const isDog = state.activeChar === 'dog';
      const baseSpeed = state.activeChar === 'kai' && state.isCharging ? profile.chargeSpeed : profile.speed;

      const moveVec = new THREE.Vector3();
      const inPounce = isDog && d.pounceActive;

      if (input.len > 0.05 && !inPounce) {
        moveVec.addScaledVector(forward, input.forward).addScaledVector(right, input.right);
        moveVec.multiplyScalar(baseSpeed * dt);
      }

      let pounceY = null;
      if (inPounce) {
        d.pounceTime += dt;
        const pRatio = Math.min(1, d.pounceTime / d.pounceDuration);
        moveVec.addScaledVector(d.pounceVel, dt);
        pounceY = DOG_EYE_HEIGHT + Math.sin(pRatio * Math.PI) * 1.15;

        if (pRatio >= 1) {
          d.pounceActive = false;
          camera.position.y = DOG_EYE_HEIGHT;
          state.mpSendAccum = 1;
          // Clear stale pounce:true in multiplayer._lastLocalState BEFORE sendFx('dog_pounce') flushes it!
          if (multiplayer._lastLocalState) {
            multiplayer._lastLocalState.pounce = false;
            multiplayer._lastLocalState.y = 0;
          }
          const landPos = camera.position.clone();
          landPos.y = 0.14;
          weapons.triggerDogPounceLand(landPos);
        }
      }

      camera.position.x += moveVec.x;
      camera.position.z += moveVec.z;
      const allowOverLowDesks = inPounce;
      resolvePlayerPosition(camera.position, allowOverLowDesks, weapons.chalkBarriers, state.activeChar, state.jump.offset);

      // Universal jump physics; state.jump.offset = feet height above the floor (desk tops are standable).
      const support = inPounce ? 0 : getSupportHeight(camera.position, state.jump.offset);
      if (!inPounce) {
        if (state.jump.grounded) {
          if (support < state.jump.offset - 0.001) {
            state.jump.grounded = false;
            state.jump.velY = 0;
          } else {
            state.jump.offset = support;
          }
        }
        if (!state.jump.grounded) {
          state.jump.velY -= JUMP_GRAVITY * dt;
          state.jump.offset += state.jump.velY * dt;
          if (state.jump.velY <= 0 && state.jump.offset <= support) {
            state.jump.offset = support;
            state.jump.velY = 0;
            state.jump.grounded = true;
          }
        }
      }
      if (inPounce && d.pounceTime >= d.pounceDuration) {
        state.jump.offset = getSupportHeight(camera.position, 0.7);
        state.jump.grounded = true;
        state.jump.velY = 0;
      }
      const targetY = pounceY !== null ? pounceY : profile.eyeHeight + state.jump.offset;

      const runSpeed = moveVec.length() / Math.max(dt, 0.001);
      state.localMoveSpeed = runSpeed;
      viewmodels.setRunSpeed(runSpeed);
      const bobFreq = isDog ? 16 : 11;
      const bobAmp = isDog ? 0.024 : 0.016;
      const bob = !inPounce && state.jump.grounded && runSpeed > 0.5 ? Math.sin(elapsed * bobFreq) * bobAmp : 0;
      const desiredY = targetY + bob;
      if (inPounce || !state.jump.grounded || Math.abs(camera.position.y - desiredY) < 0.004) {
        camera.position.y = desiredY;
      } else {
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, 1 - Math.exp(-dt * 26));
      }

      dashOverlay.classList.toggle('is-active', inPounce);
    }

    // Advance local 3rd-person cast animation timer
    if (state.localAnim.action) {
      state.localAnim.t += dt;
      if (state.localAnim.t >= state.localAnim.dur) {
        state.localAnim.action = null;
        state.localAnim.t = 0;
        state.localAnim.dur = 0;
      }
    }

    // Fire buffered Kai quick-tap release the instant cooldown ends (if no Kai skill is active)
    if (state.activeChar === 'kai' && state.kaiQueuedRatio !== null && state.primaryCd <= 0 && !isPrimaryLocked()) {
      const queued = state.kaiQueuedRatio;
      state.kaiQueuedRatio = null;
      state.primaryCd = CHARACTERS.kai.skills.primary.cooldown;
      triggerLocalAnim('primary', 0.26);
      weapons.fireKaiPrimary(queued);
    }

    // Ensure Kai begins charging immediately whenever primary is held (unless overstretched or skill active)
    if (
      state.activeChar === 'kai' &&
      !state.isCharging &&
      !state.kaiOverstretched &&
      !isPrimaryLocked() &&
      state.primaryHeldSources.size > 0
    ) {
      beginKaiCharge();
    }

    // Continuous auto-fire while holding Fire for non-charge characters (blocked during Bang Rapid Fire / silence / storm)
    if (state.primaryHeldSources.size > 0 && state.activeChar !== 'kai' && !isPrimaryLocked() && state.primaryCd <= 0) {
      fireInstantPrimary();
    }

    // Sync local player transform, status, & persistent skill objects (33 Hz over LAN P2P, 16 Hz MQTT fallback)
    state.mpSendAccum += dt;
    const syncInterval = multiplayer.hasDirectP2P() ? 0.03 : 0.06;
    if (state.mpSendAccum >= syncInterval) {
      state.mpSendAccum = 0;
      const r2 = (n) => Math.round(n * 100) / 100;
      const synced = weapons.getLocalSyncedObjects();
      const extra = {};
      if (synced.barriers.length > 0) extra.barriers = synced.barriers;
      if (synced.smokes.length > 0) extra.smokes = synced.smokes;
      if (stormActive) {
        const s = weapons.getDogStormState();
        multiplayer.sendState({
          x: r2(s.pos.x),
          y: 0,
          z: r2(s.pos.z),
          yaw: r2(s.yaw),
          pitch: 0,
          char: 'dog',
          speed: 10,
          charge: 0,
          action: 'storm',
          actionP: 0.5,
          pounce: true,
          storm: true,
          stormCenter: [r2(s.center.x), r2(s.center.z), r2(s.radius)],
          guard: null,
          silenced: false,
          marked: state.localMarkedTimer > 0,
          hitFlash: state.localHitFlashTimer > 0,
          ...extra,
        });
      } else {
        const profile = MOVE_PROFILES[state.activeChar] || MOVE_PROFILES.kai;
        const feetY = Math.max(0, camera.position.y - profile.eyeHeight);
        const guard = weapons.isKaiCradleActive() ? 'cradle' : (weapons.isShieldActive() ? 'shield' : null);
        const isFanCharge = state.activeChar === 'kai' && state.kaiFanCharging;
        const chargeAmt = state.activeChar === 'kai' && state.isCharging
          ? r2(Math.min(1, state.chargeTime / 0.95))
          : isFanCharge
            ? r2(Math.min(1, state.kaiFanChargeTime / 0.9))
            : 0;
        const isRapid = state.activeChar === 'bang' && weapons.isBangRapidActive();
        const animAction = isRapid ? 'rapid' : isFanCharge ? 'fan_charge' : state.localAnim.action;
        const animP = isRapid || isFanCharge
          ? 0.5
          : state.localAnim.action && state.localAnim.dur > 0
            ? r2(Math.min(1, state.localAnim.t / state.localAnim.dur))
            : -1;
        multiplayer.sendState({
          x: r2(camera.position.x),
          y: r2(feetY),
          z: r2(camera.position.z),
          yaw: r2(aimController.yaw + Math.PI),
          pitch: r2(aimController.pitch),
          char: state.activeChar,
          speed: r2(state.localMoveSpeed),
          charge: chargeAmt,
          action: animAction,
          actionP: animP,
          pounce: Boolean(
            state.activeChar === 'dog' &&
            state.dog.pounceActive &&
            state.dog.pounceTime < state.dog.pounceDuration * 0.85
          ),
          storm: false,
          guard,
          silenced: state.silenceTimer > 0,
          marked: state.localMarkedTimer > 0,
          hitFlash: state.localHitFlashTimer > 0,
          ...extra,
        });
      }
    }
  } else {
    camera.position.lerp(HOME_POS, 1 - Math.exp(-dt * 4));
    state.localMoveSpeed = 0;
    viewmodels.setRunSpeed(0);
    dashOverlay.classList.remove('is-active');
  }

  if (state.localHitFlashTimer > 0) state.localHitFlashTimer = Math.max(0, state.localHitFlashTimer - dt);
  if (state.localMarkedTimer > 0) state.localMarkedTimer = Math.max(0, state.localMarkedTimer - dt);

  viewmodels.update(dt, elapsed);
  remotePlayers.update(dt, elapsed);
  targetManager.update(
    dt,
    elapsed,
    weapons.getPlayerHitPosition(),
    state.mode === 'playing',
    weapons.isShieldActive(),
    false,
    weapons.isKaiCradleActive(),
    classroom.colliders,
    (p0, p1, label) => weapons.checkBarrierHitSegment(p0, p1, label, 'enemy')
  );
  weapons.update(dt, elapsed, state.combo);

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

  if (state.activeChar === 'kai' && state.isCharging) {
    state.chargeTime += dt;
    const ratio = state.chargeTime / 0.95;
    const clamped = Math.min(1, ratio);
    const previewPts = Math.round(10 + Math.pow(clamped, 1.35) * 65);
    viewmodels.setCharge(ratio);

    const dashTotal = 150.8;
    reticleCharge.style.strokeDashoffset = String(dashTotal * (1 - clamped));
    passiveBarFill.style.width = `${clamped * 100}%`;
    passiveLabel.textContent = `蓄力 ${Math.round(clamped * 100)}%｜命中 +${previewPts} 分`;

    if (state.chargeTime > 30.0) {
      state.isCharging = false;
      state.chargeTime = 0;
      state.kaiOverstretched = true;
      state.primaryHeldSources.clear();
      btnFire.classList.remove('is-charging');
      viewmodels.setCharge(0);
      passiveLabel.textContent = CHARACTERS.kai.passiveName;
      sound.playRubberOof();
      aimController.addShake(0.032);
      spawnComicPop('哎呀！彈到自己大拇指！', null, '#ff9aa2', 1.05);
    }
  } else if (state.activeChar === 'kai' && state.kaiFanCharging) {
    if (state.silenceTimer > 0) {
      cancelKaiFanCharge();
    } else {
      state.kaiFanChargeTime += dt;
      const clamped = Math.min(1, state.kaiFanChargeTime / 0.9);
      viewmodels.setKaiFanCharge(clamped);
      const dashTotal = 150.8;
      reticleCharge.style.strokeDashoffset = String(dashTotal * (1 - clamped));
      passiveBarFill.style.width = `${clamped * 100}%`;
      passiveLabel.textContent = `五指齊射蓄力 ${Math.round(clamped * 100)}%｜放開齊射！`;
    }
  } else {
    reticleCharge.style.strokeDashoffset = '150.8';
    passiveLabel.textContent = CHARACTERS[state.activeChar].passiveName;
    if (state.activeChar === 'kai') {
      passiveBarFill.style.width = '0%';
    } else if (state.activeChar === 'chalky') {
      const markedCount = targetManager.targets.filter((t) => t.markTimer > 0 && t.downTimer <= 0).length;
      passiveBarFill.style.width = `${Math.min(100, (markedCount / 10) * 100)}%`;
    } else if (state.activeChar === 'bang') {
      passiveBarFill.style.width = `${Math.min(100, state.combo * 14)}%`;
    } else {
      const pct = weapons.isDogStormActive()
        ? (weapons.getDogStormState().timer / 5.5) * 100
        : (state.dog.pounceCharges / DOG_MAX_POUNCE_CHARGES) * 100;
      passiveBarFill.style.width = `${Math.min(100, pct)}%`;
    }
  }

  if (state.mode === 'playing') {
    updateCooldownUI();
    const info = aimController.getReadout();
    gyroReadout.textContent = info.gyroActive
      ? `陀螺儀 ${info.yawDeg}°, ${info.pitchDeg}°`
      : (info.pointerLocked
        ? `FPS鎖定 ${info.yawDeg}°, ${info.pitchDeg}°`
        : `視角 ${info.yawDeg}°, ${info.pitchDeg}°`);
  }

  renderer.render(scene, camera);
}

animate();
