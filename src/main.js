// Prism Drift — game runtime: input, physics, objectives, camera, HUD & state flow.
import * as THREE from 'three';
import { AudioEngine } from './audio.js';
import { createHero } from './hero.js';
import { ParticleField, Shockwaves } from './particles.js';
import {
  createWorld, SPAWN, GATE_POS, GATE_ENTER_RADIUS, PLAY_RADIUS, TOTAL_SHARDS,
} from './world.js';
import { SHARD_PALETTE } from './actors.js';

// ── tunables ────────────────────────────────────────────────────
const TAU = Math.PI * 2;
const MOVE_SPEED = 6.5;
const ACCEL_GROUND = 14;
const ACCEL_AIR = 5.4;
const GRAVITY = 25;
const TERMINAL_VY = -27;
const JUMP_VY = 9.2;
const AIR_JUMP_VY = 8.5;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER = 0.15;
const DASH_SPEED = 16.5;
const DASH_DUR = 0.2;
const DASH_CD = 1.15;
const HERO_RADIUS = 0.34;
const STEP_UP = 0.3;
const HIT_GRACE = 1.75;
const MAX_SPARKS = 3;
const GATE_DAIS_TOP = 0.16;
const GATE_DAIS_RADIUS = 2.86;
const VOID_Y = -4.4;

const BEST_KEY = 'prismdrift.best.v1';

const PRISM_NAMES = [
  'First Light', 'Harbor Ember', 'Violet Hush', 'Coral Tide', 'Skyloom',
  'Gilded Whisper', 'Evening Star', 'Rosefire', 'Tideglass', 'Last Ember',
];

// ── tiny math helpers ───────────────────────────────────────────
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const rand = (a, b) => a + Math.random() * (b - a);

function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const tenth = Math.floor((s * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenth}`;
}

// ── DOM handles ─────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const app = $('app');
const canvas = $('game-canvas');
const dom = {
  boot: $('boot'), bootText: $('boot-text'),
  hud: $('hud'), tracker: $('tracker'), pips: $('pips'), prismCount: $('prism-count'),
  sparks: $('sparks'), timer: $('timer'), soundBtn: $('sound-btn'), pauseBtn: $('pause-btn'),
  objective: $('objective'), objectiveText: $('objective-text'),
  toast: $('toast'), toastText: $('toast-text'),
  banner: $('banner'), bannerKicker: $('banner-kicker'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
  dashChip: $('dash-chip'), dashFill: $('dash-fill'), dashState: $('dash-state'),
  damageFlash: $('damage-flash'),
  joystick: $('joystick'), joystickThumb: $('joystick-thumb'), jumpBtn: $('jump-btn'), dashBtn: $('dash-btn'),
  title: $('title-screen'), startBtn: $('start-btn'),
  pause: $('pause-screen'), pausePrisms: $('pause-prisms'), pauseTime: $('pause-time'), pauseSparks: $('pause-sparks'),
  resumeBtn: $('resume-btn'), pauseRestartBtn: $('pause-restart-btn'), pauseSoundBtn: $('pause-sound-btn'), pauseTitleBtn: $('pause-title-btn'),
  win: $('win-screen'), winTime: $('win-time'), winBest: $('win-best'), newBest: $('new-best'), winSparks: $('win-sparks'),
  rankBadge: $('rank-badge'), rankLetter: $('rank-letter'), winCopy: $('win-copy'),
  winRetryBtn: $('win-retry-btn'), winTitleBtn: $('win-title-btn'),
  lose: $('lose-screen'), loseCopy: $('lose-copy'), loseRetryBtn: $('lose-retry-btn'), loseTitleBtn: $('lose-title-btn'),
};
const sparkEls = Array.from(dom.sparks.querySelectorAll('.spark'));

// ── boot ────────────────────────────────────────────────────────
try {
  startGame();
} catch (error) {
  console.error('[Prism Drift] failed to start', error);
  if (dom.boot) {
    dom.boot.classList.add('is-error');
    dom.boot.classList.remove('is-hidden');
    if (dom.bootText) dom.bootText.textContent = 'THE SANCTUARY COULD NOT WAKE — WEBGL MAY BE UNAVAILABLE';
  }
}

function startGame() {
  // ── renderer / scene ─────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14143a);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 500);

  const world = createWorld(scene);
  const hero = createHero();
  scene.add(hero.root);
  scene.add(hero.shadow);
  hero.root.position.set(SPAWN.x, 0, SPAWN.z);
  hero.root.rotation.y = Math.PI;
  hero.shadow.position.set(SPAWN.x, 0.045, SPAWN.z);

  const particles = new ParticleField(scene, 420);
  const shockwaves = new Shockwaves(scene, 14);
  const audio = new AudioEngine();

  // ── surfaces for supporting the hero ─────────────────────────
  const surfaces = [
    { kind: 'arena', x: 0, z: 0, r: PLAY_RADIUS, top: 0 },
    { kind: 'dais', x: GATE_POS.x, z: GATE_POS.z, r: GATE_DAIS_RADIUS, top: GATE_DAIS_TOP },
    ...world.platforms.map((p) => ({ kind: 'pad', x: p.x, z: p.z, r: p.r + 0.08, top: p.top, id: p.id })),
  ];

  function topSurfaceAt(px, pz, maxTop = Infinity) {
    let best = null;
    for (let i = 0; i < surfaces.length; i++) {
      const s = surfaces[i];
      if (s.top > maxTop + 1e-5) continue;
      const dx = px - s.x; const dz = pz - s.z;
      if (dx * dx + dz * dz > s.r * s.r) continue;
      if (!best || s.top > best.top) best = s;
    }
    return best;
  }

  // ── UI setup ─────────────────────────────────────────────────
  const pips = [];
  for (let i = 0; i < TOTAL_SHARDS; i++) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    dom.pips.appendChild(pip);
    pips.push(pip);
  }

  let bestTime = null;
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw) { const v = parseFloat(raw); if (Number.isFinite(v) && v > 0) bestTime = v; }
  } catch { /* storage unavailable */ }

  function syncSoundUI() {
    document.body.classList.toggle('sound-muted', !audio.enabled);
    dom.soundBtn.setAttribute('aria-label', audio.enabled ? 'Mute sound' : 'Unmute sound');
    dom.soundBtn.setAttribute('aria-pressed', String(!audio.enabled));
    dom.pauseSoundBtn.textContent = `Sound: ${audio.enabled ? 'On' : 'Off'}`;
    dom.pauseSoundBtn.setAttribute('aria-pressed', String(!audio.enabled));
  }
  syncSoundUI();

  // ── state ────────────────────────────────────────────────────
  let state = 'boot';
  let worldTime = 0;
  let runTime = 0;
  let collected = 0;
  let sparks = MAX_SPARKS;
  let finished = false; // gate opened this run

  // player physics state
  const player = {
    x: SPAWN.x, y: 0, z: SPAWN.z,
    vx: 0, vy: 0, vz: 0,
    grounded: true, groundTop: 0,
    facing: Math.PI,
    airJumps: 1,
    coyote: 0,
    jumpBuffer: 0,
    hitCooldown: 0,
    dashTime: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: -1,
    dashId: 0,
    stepTimer: 0,
    jumpCutOk: false,
  };

  // camera rig
  const camFocus = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const camLook = new THREE.Vector3(0, 2, -1);
  const camStartPos = new THREE.Vector3();
  const camStartLook = new THREE.Vector3();
  const camDesiredPos = new THREE.Vector3();
  const camDesiredLook = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  let introT = 1;
  let shake = 0;
  let viewW = 1;
  let viewH = 1;
  let narrowness = 0;

  // input
  const keys = new Set();
  const joy = { x: 0, y: 0, pointerId: null };
  const JOY_DEAD = 0.14;

  // timers for UI
  let toastTimer = 0;
  let bannerTimer = 0;
  let quakeTimer = 0;
  let flashTimer = 0;
  let lastTimerText = '';
  let lastDashClass = null;
  let lastDashState = '';
  let loseTimer = 0;
  let winBurstTimer = 0;
  let objectiveMode = 0;

  // ── HUD helpers ──────────────────────────────────────────────
  function setObjective(text, mode = 0) {
    objectiveMode = mode;
    dom.objectiveText.textContent = text;
  }

  function updatePipsHud(popIndex = -1) {
    dom.prismCount.textContent = String(collected);
    for (let i = 0; i < pips.length; i++) {
      const on = i < collected;
      pips[i].classList.toggle('done', on);
      if (i === popIndex) {
        pips[i].classList.remove('pop');
        void pips[i].offsetWidth;
        pips[i].classList.add('pop');
        window.setTimeout(() => pips[i].classList.remove('pop'), 580);
      } else if (!on) {
        pips[i].classList.remove('pop');
      }
    }
    dom.tracker.classList.toggle('awake', collected >= TOTAL_SHARDS);
  }

  function updateSparksHud(quake = false) {
    for (let i = 0; i < sparkEls.length; i++) sparkEls[i].classList.toggle('lost', i >= sparks);
    dom.sparks.setAttribute('aria-label', `${sparks} spark${sparks === 1 ? '' : 's'} remaining`);
    if (quake) {
      dom.sparks.classList.remove('quaking');
      void dom.sparks.offsetWidth;
      dom.sparks.classList.add('quaking');
      window.clearTimeout(quakeTimer);
      quakeTimer = window.setTimeout(() => dom.sparks.classList.remove('quaking'), 480);
    }
  }

  function flashDamage() {
    dom.damageFlash.classList.add('flash');
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => dom.damageFlash.classList.remove('flash'), 110);
  }

  function showToast(text, variant = '', duration = 2200) {
    window.clearTimeout(toastTimer);
    dom.toastText.textContent = text;
    dom.toast.className = `toast show${variant ? ` ${variant}` : ''}`;
    toastTimer = window.setTimeout(() => { dom.toast.classList.remove('show'); }, duration);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    dom.toast.classList.remove('show');
  }

  function showBanner(kicker, title, sub, duration = 4400) {
    window.clearTimeout(bannerTimer);
    dom.bannerKicker.textContent = kicker;
    dom.bannerTitle.textContent = title;
    dom.bannerSub.textContent = sub;
    dom.banner.classList.add('show');
    bannerTimer = window.setTimeout(() => dom.banner.classList.remove('show'), duration);
  }

  function hideBanner() {
    window.clearTimeout(bannerTimer);
    dom.banner.classList.remove('show');
  }

  function updateTimerHud(force = false) {
    const text = formatTime(runTime);
    if (force || text !== lastTimerText) {
      lastTimerText = text;
      dom.timer.textContent = text;
    }
  }

  function updateDashHud() {
    const ready = player.dashCooldown <= 0 && player.dashTime <= 0;
    const ratio = ready ? 1 : clamp(1 - player.dashCooldown / DASH_CD, 0, 1);
    if (ratio !== lastDashClass) {
      lastDashClass = ratio;
      dom.dashFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
    }
    if (ready !== lastDashState) {
      lastDashState = ready;
      dom.dashState.textContent = ready ? 'READY' : 'CHARGING';
      dom.dashChip.classList.toggle('cooling', !ready);
    }
  }

  function setOverlay(el, show) {
    el.classList.toggle('is-hidden', !show);
    el.setAttribute('aria-hidden', String(!show));
  }

  function blurFocus() {
    const active = document.activeElement;
    if (active && typeof active.blur === 'function') active.blur();
  }

  // ── movement input ───────────────────────────────────────────
  function readInputVector() {
    let x = 0; let z = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
    let jx = joy.x; let jy = joy.y;
    const jm = Math.hypot(jx, jy);
    if (jm < JOY_DEAD) { jx = 0; jy = 0; } else if (jm > 1) { jx /= jm; jy /= jm; }
    x += jx; z += jy;
    const mag = Math.hypot(x, z);
    if (mag > 1) { x /= mag; z /= mag; }
    return { x, z, mag: Math.min(1, mag) };
  }

  function releaseInputs() {
    keys.clear();
    resetJoystick();
    for (const btn of [dom.jumpBtn, dom.dashBtn]) btn.classList.remove('is-down');
  }

  function resetJoystick() {
    joy.x = 0; joy.y = 0; joy.pointerId = null;
    dom.joystick.classList.remove('active');
    dom.joystickThumb.style.transform = 'translate(0px, 0px)';
  }

  // ── actions ──────────────────────────────────────────────────
  function requestJump() {
    if (state !== 'playing') return;
    player.jumpBuffer = JUMP_BUFFER;
  }

  function cutJump() {
    if (state !== 'playing') return;
    if (player.vy > 4.2 && !player.grounded) player.vy *= 0.56;
  }

  function requestDash() {
    if (state !== 'playing') return;
    if (player.dashCooldown > 0 || player.dashTime > 0) return;
    const inp = readInputVector();
    let dx; let dz;
    if (inp.mag > 0.2) { dx = inp.x / inp.mag; dz = inp.z / inp.mag; }
    else { dx = Math.sin(player.facing); dz = Math.cos(player.facing); }
    player.dashDirX = dx; player.dashDirZ = dz;
    player.dashTime = DASH_DUR;
    player.dashCooldown = DASH_CD;
    player.dashId += 1;
    player.vy = 0;
    player.facing = Math.atan2(dx, dz);
    hero.triggerDash();
    audio.dash();
    addShake(0.22);
    shockwaves.spawn({
      x: player.x, y: player.y + 0.02, z: player.z, color: 0x7ff4ff,
      r0: 0.25, r1: 1.5, duration: 0.34, opacity: 0.75,
    });
    particles.burst(player.x, player.y + 0.75, player.z, {
      count: 14, colors: [0x7ff4ff, 0xffffff, 0xffd27a], speed: 5.5, life: 0.42, size: 0.3,
      gravity: 1.5, up: 0.4, drag: 2.6,
    });
  }

  function addShake(v) { shake = Math.min(1, shake + v); }

  // ── run lifecycle ────────────────────────────────────────────
  function resetRunState() {
    collected = 0;
    sparks = MAX_SPARKS;
    runTime = 0;
    finished = false;
    loseTimer = 0;
    winBurstTimer = 0;
    objectiveMode = 0;

    player.x = SPAWN.x; player.y = 0; player.z = SPAWN.z;
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.grounded = true; player.groundTop = 0;
    player.facing = Math.PI;
    player.airJumps = 1;
    player.coyote = 0; player.jumpBuffer = 0;
    player.hitCooldown = 0;
    player.dashTime = 0; player.dashCooldown = 0;
    player.dashDirX = 0; player.dashDirZ = -1;
    player.stepTimer = 0;

    hero.reset();
    world.resetRun();
    particles.clear();
    shockwaves.clear();

    camFocus.set(SPAWN.x, 0, SPAWN.z);
    camLook.set(SPAWN.x * 0.6, 1.6, SPAWN.z - 4.5);
    shake = 0;
    introT = 1;

    hideToast();
    hideBanner();
    window.clearTimeout(flashTimer);
    dom.damageFlash.classList.remove('flash');
    dom.sparks.classList.remove('quaking');

    for (const pip of pips) { pip.classList.remove('done', 'pop'); }
    dom.tracker.classList.remove('awake');
    dom.objective.classList.remove('awake');
    dom.prismCount.textContent = '0';
    lastTimerText = '';
    lastDashClass = null;
    lastDashState = null;
    updateTimerHud(true);
    updateSparksHud(false);
    updateDashHud();
    setObjective('Gather all ten prisms', 0);
    releaseInputs();
    syncHeroTransform();
    updateShadow();
  }

  function beginRun() {
    if (state === 'playing' || state === 'dying' || state === 'boot') return;
    audio.unlock();
    camStartPos.copy(camera.position);
    camStartLook.copy(camLook);
    introT = 0;
    resetRunState();
    // resetRunState moves the focus; capture the intro from wherever the camera was.
    setOverlay(dom.title, false);
    setOverlay(dom.pause, false);
    setOverlay(dom.win, false);
    setOverlay(dom.lose, false);
    dom.hud.classList.remove('is-hidden');
    dom.hud.setAttribute('aria-hidden', 'false');
    state = 'playing';
    blurFocus();
    audio.uiClick();
    window.setTimeout(() => {
      if (state === 'playing' && collected === 0 && runTime < 2) {
        showToast('Ten prisms are waiting in the sanctuary', 'gold', 2600);
      }
    }, 550);
  }

  function restartRun() {
    if (state === 'win' || state === 'lose' || state === 'paused') beginRun();
  }

  function goTitle() {
    if (state === 'title') return;
    audio.uiClick();
    resetRunState();
    setOverlay(dom.pause, false);
    setOverlay(dom.win, false);
    setOverlay(dom.lose, false);
    setOverlay(dom.title, true);
    dom.hud.classList.add('is-hidden');
    dom.hud.setAttribute('aria-hidden', 'true');
    state = 'title';
    blurFocus();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    releaseInputs();
    dom.pausePrisms.textContent = `${collected} / ${TOTAL_SHARDS}`;
    dom.pauseTime.textContent = formatTime(runTime);
    dom.pauseSparks.textContent = `${sparks} / ${MAX_SPARKS}`;
    setOverlay(dom.pause, true);
    audio.uiClick();
    window.setTimeout(() => {
      if (state === 'paused') dom.resumeBtn.focus({ preventScroll: true });
    }, 60);
  }

  function resumeGame() {
    if (state !== 'paused') return;
    blurFocus();
    setOverlay(dom.pause, false);
    state = 'playing';
    audio.uiClick();
    resetScroll();
  }

  function resetScroll() {
    if (app.scrollTop !== 0) app.scrollTop = 0;
    if (app.scrollLeft !== 0) app.scrollLeft = 0;
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  }

  function toggleSound() {
    audio.toggle();
    syncSoundUI();
    if (audio.enabled) audio.uiClick();
  }

  // ── damage / loss ────────────────────────────────────────────
  function handleFall() {
    if (state !== 'playing') return;
    sparks = Math.max(0, sparks - 1);
    updateSparksHud(true);
    flashDamage();
    audio.hit();
    addShake(0.45);
    if (sparks <= 0) {
      // Bring the hero back for the defeat beat.
      player.x = SPAWN.x; player.z = SPAWN.z; player.y = 0;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.facing = Math.PI;
      syncHeroTransform();
      startLose();
      return;
    }
    particles.burst(SPAWN.x, 1.0, SPAWN.z, {
      count: 18, colors: [0x7ff4ff, 0xffffff, 0xb7a2ff], speed: 4.5, life: 0.7, size: 0.3,
      gravity: 1.5, up: 2.2, drag: 2.2,
    });
    shockwaves.spawn({ x: SPAWN.x, y: 0.03, z: SPAWN.z, color: 0x7ff4ff, r0: 0.3, r1: 2.4, duration: 0.55, opacity: 0.85 });
    player.x = SPAWN.x; player.z = SPAWN.z; player.y = 0.4;
    player.vx = 0; player.vz = 0; player.vy = 0;
    player.coyote = 0; player.jumpBuffer = 0; player.dashTime = 0;
    player.facing = Math.PI;
    player.hitCooldown = 1.6;
    camFocus.set(SPAWN.x, 0, SPAWN.z);
    showToast(`The void took a spark — ${sparks} left`, 'warn', 2400);
  }

  function takeHit(fromX, fromZ) {
    if (state !== 'playing' || player.hitCooldown > 0 || player.dashTime > 0) return;
    sparks = Math.max(0, sparks - 1);
    updateSparksHud(true);
    flashDamage();
    audio.hit();
    addShake(0.55);
    hero.triggerHit();
    const ang = Math.atan2(player.x - fromX, player.z - fromZ);
    let kx = Math.sin(ang); let kz = Math.cos(ang);
    if (!Number.isFinite(kx) || !Number.isFinite(kz) || (kx === 0 && kz === 0)) { kx = 0; kz = 1; }
    player.vx = kx * 8.2;
    player.vz = kz * 8.2;
    player.vy = 5.4;
    player.grounded = false;
    player.dashTime = 0;
    player.jumpBuffer = 0;
    player.coyote = 0;
    player.hitCooldown = HIT_GRACE;
    particles.burst(player.x, player.y + 0.9, player.z, {
      count: 22, colors: [0xff6a5c, 0xff9a88, 0xffd27a, 0xffffff], speed: 6.0, life: 0.7, size: 0.34,
      gravity: 4.5, up: 1.8, drag: 2.0,
    });
    shockwaves.spawn({
      x: player.x, y: player.y + 0.03, z: player.z, color: 0xff7d68,
      r0: 0.3, r1: 2.6, duration: 0.5, opacity: 0.9,
    });
    if (sparks <= 0) {
      startLose();
    } else {
      showToast(`A warden clipped your spark — ${sparks} left`, 'warn', 2300);
    }
    if (navigator.vibrate) { try { navigator.vibrate(55); } catch { /* unsupported */ } }
  }

  function startLose() {
    if (state !== 'playing') return;
    state = 'dying';
    loseTimer = 0;
    releaseInputs();
    player.vx = 0; player.vz = 0; player.vy = 0;
    player.dashTime = 0;
    audio.lose();
    addShake(0.35);
  }

  function showLoseOverlay() {
    state = 'lose';
    dom.loseCopy.textContent = `You gathered ${collected} of ${TOTAL_SHARDS} prism${collected === 1 ? '' : 's'}. Shake it off and step back into the light — the sanctuary remembers you.`;
    setOverlay(dom.lose, true);
    window.setTimeout(() => {
      if (state === 'lose') dom.loseRetryBtn.focus({ preventScroll: true });
    }, 80);
  }

  // ── collectibles / gate ──────────────────────────────────────
  function collectShard(shard) {
    shard.collected = true;
    shard.group.visible = false;
    collected += 1;
    updatePipsHud(collected - 1);
    audio.collect(collected);
    const sx = shard.group.position.x; const sy = shard.group.position.y; const sz = shard.group.position.z;
    const pal = shard.palette;
    particles.burst(sx, sy, sz, {
      count: 30, colors: [pal.base, pal.bright, 0xffffff, pal.base], speed: 5.4, life: 0.9, size: 0.36,
      gravity: 2.4, up: 1.6, spread: 0.2, drag: 1.9,
    });
    const support = topSurfaceAt(sx, sz, shard.baseY + 0.2);
    const groundY = support ? support.top : 0.02;
    shockwaves.spawn({
      x: sx, y: groundY + 0.02, z: sz, color: pal.base, r0: 0.32, r1: 2.1, duration: 0.55, opacity: 0.85,
    });
    addShake(0.1);
    if (collected >= TOTAL_SHARDS) {
      onAllCollected();
    } else {
      const name = PRISM_NAMES[(collected - 1) % PRISM_NAMES.length];
      showToast(`${name} recovered — ${collected} / ${TOTAL_SHARDS}`, collected >= 8 ? 'gold' : '', 2100);
    }
  }

  function onAllCollected() {
    if (finished) return;
    finished = true;
    world.openGate();
    audio.gateOpen();
    addShake(0.3);
    dom.objective.classList.add('awake');
    setObjective('The gateway is awake — head north', 1);
    showBanner('THE PATH IS OPEN', 'The gate is awake.', 'Drift north and step into the light', 4400);
    showToast('Every prism is home — the gateway calls', 'gold', 3200);
    const gx = GATE_POS.x; const gz = GATE_POS.z;
    for (let k = 0; k < 3; k++) {
      particles.burst(gx, 2.7, gz, {
        count: 26, colors: [0x7ff4ff, 0xffd27a, 0xb7a2ff, 0xffffff], speed: 6.5, life: 1.25,
        size: 0.42, gravity: 1.4, up: 1.2, spread: 1.8, drag: 1.5,
      });
    }
    shockwaves.spawn({ x: gx, y: 0.25, z: gz, color: 0x7ff4ff, r0: 0.8, r1: 6.4, duration: 1.05, opacity: 0.9 });
    shockwaves.spawn({ x: gx, y: 0.26, z: gz, color: 0xffd27a, r0: 0.5, r1: 4.4, duration: 0.8, opacity: 0.7 });
  }

  function computeRank(time) {
    if (time <= 95 && sparks === MAX_SPARKS) return 'S';
    if (time <= 145) return 'A';
    if (time <= 215) return 'B';
    return 'C';
  }

  function triggerWin() {
    if (state !== 'playing') return;
    state = 'win';
    releaseInputs();
    player.vx = 0; player.vz = 0; player.dashTime = 0;
    const t = runTime;
    const prevBest = bestTime;
    const isBest = prevBest === null || t < prevBest;
    if (isBest) {
      bestTime = t;
      try { localStorage.setItem(BEST_KEY, String(t)); } catch { /* ignore */ }
    }
    const rank = computeRank(t);
    dom.winTime.textContent = formatTime(t);
    dom.winBest.textContent = formatTime(bestTime);
    dom.newBest.classList.toggle('show', isBest);
    dom.winSparks.textContent = `${sparks} / ${MAX_SPARKS}`;
    dom.rankLetter.textContent = rank;
    dom.rankBadge.setAttribute('aria-label', `Rank ${rank}`);
    dom.rankBadge.dataset.rank = rank;
    const copies = {
      S: 'Every prism is singing again. Not a single spark wasted — the sky will remember that drift.',
      A: 'Every prism is singing again. Somewhere beyond the clouds, the sky feels a little lighter.',
      B: 'The sanctuary glows once more. A few bruises along the way, but the light made it home.',
      C: 'The light made it home. The wardens will remember your stubbornness, little courier.',
    };
    dom.winCopy.textContent = copies[rank];
    setOverlay(dom.win, true);
    audio.win();
    addShake(0.3);
    const gx = GATE_POS.x; const gz = GATE_POS.z;
    particles.burst(gx, 2.7, gz, {
      count: 44, colors: [0x7ff4ff, 0xffd27a, 0xff9a88, 0xb7a2ff, 0xffffff], speed: 8.5, life: 1.5,
      size: 0.44, gravity: 2.0, up: 2.0, spread: 1.2, drag: 1.3,
    });
    shockwaves.spawn({ x: gx, y: 0.25, z: gz, color: 0xffd27a, r0: 0.5, r1: 7.0, duration: 1.0, opacity: 0.9 });
    winBurstTimer = 0.35;
    window.setTimeout(() => {
      if (state === 'win') dom.winRetryBtn.focus({ preventScroll: true });
    }, 350);
    if (navigator.vibrate) { try { navigator.vibrate([35, 40, 70]); } catch { /* ignore */ } }
  }

  // ── collision resolution ─────────────────────────────────────
  const padColliders = world.platforms.map((p) => ({ x: p.x, z: p.z, r: p.r * 0.8 + HERO_RADIUS, top: p.top }));
  const solidColliders = world.colliders.map((c) => ({ x: c.x, z: c.z, r: c.r + 0.34 }));

  function pushOut(cx, cz, r) {
    const dx = player.x - cx; const dz = player.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2);
    let nx; let nz;
    if (d < 1e-4) { nx = 0; nz = 1; } else { nx = dx / d; nz = dz / d; }
    player.x = cx + nx * r;
    player.z = cz + nz * r;
    const vn = player.vx * nx + player.vz * nz;
    if (vn < 0) { player.vx -= vn * nx; player.vz -= vn * nz; }
  }

  function resolveHorizontalCollisions() {
    for (let i = 0; i < padColliders.length; i++) {
      const p = padColliders[i];
      if (player.y < p.top - 0.3) pushOut(p.x, p.z, p.r);
    }
    if (player.y < 3.7) {
      for (let i = 0; i < solidColliders.length; i++) {
        const c = solidColliders[i];
        pushOut(c.x, c.z, c.r);
      }
    }
  }

  // ── player update ────────────────────────────────────────────
  function updatePlayer(dt, time) {
    const p = player;
    const inp = readInputVector();

    // timers
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
    if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    // jumps (buffered, with coyote time & one air jump)
    if (p.jumpBuffer > 0) {
      if (p.grounded || p.coyote > 0) {
        p.vy = JUMP_VY;
        p.grounded = false;
        p.coyote = 0;
        p.airJumps = 1;
        p.jumpBuffer = 0;
        p.y += 0.02;
        hero.triggerJump();
        audio.jump();
        particles.burst(p.x, p.y + 0.08, p.z, {
          count: 9, colors: [0xbfe9ff, 0xffffff, 0x9fd4ff], speed: 2.3, life: 0.42, size: 0.24,
          gravity: 2.2, up: 0.9, spread: 0.26, drag: 2.4, alpha: 0.75,
        });
        shockwaves.spawn({
          x: p.x, y: p.groundTop ?? p.y, z: p.z, color: 0x8fe9ff,
          r0: 0.2, r1: 1.05, duration: 0.3, opacity: 0.6,
        });
      } else if (p.airJumps > 0) {
        p.airJumps -= 1;
        p.vy = AIR_JUMP_VY;
        p.jumpBuffer = 0;
        hero.triggerDoubleJump();
        audio.doubleJump();
        particles.burst(p.x, p.y + 0.35, p.z, {
          count: 18, colors: [0x7ff4ff, 0xffffff, 0xffd27a], speed: 3.6, life: 0.55, size: 0.3,
          gravity: 1.2, up: 0.5, spread: 0.3, drag: 2.2,
        });
        shockwaves.spawn({
          x: p.x, y: p.y + 0.08, z: p.z, color: 0xffd27a,
          r0: 0.22, r1: 1.5, duration: 0.38, opacity: 0.8,
        });
      }
    }

    // horizontal velocity
    const dashing = p.dashTime > 0;
    if (dashing) {
      p.dashTime = Math.max(0, p.dashTime - dt);
      p.vx = p.dashDirX * DASH_SPEED;
      p.vz = p.dashDirZ * DASH_SPEED;
      // dash trail
      particles.spawn(
        p.x + rand(-0.16, 0.16), p.y + rand(0.3, 1.35), p.z + rand(-0.16, 0.16),
        rand(-0.5, 0.5) - p.dashDirX * 1.2, rand(-0.2, 0.6), rand(-0.5, 0.5) - p.dashDirZ * 1.2,
        Math.random() < 0.35 ? 0xffd27a : 0x7ff4ff, rand(0.2, 0.38), rand(0.26, 0.44),
        { gravity: 0, drag: 2.2, alpha: 0.85 }
      );
      if (p.dashTime <= 0) { p.vx *= 0.52; p.vz *= 0.52; }
    } else {
      const tx = inp.x * MOVE_SPEED; const tz = inp.z * MOVE_SPEED;
      const hasInput = inp.mag > 0.01;
      if (hasInput) {
        const rate = p.grounded ? ACCEL_GROUND : ACCEL_AIR;
        p.vx = damp(p.vx, tx, rate, dt);
        p.vz = damp(p.vz, tz, rate, dt);
      } else {
        const rate = p.grounded ? 17 : 0.9;
        p.vx = damp(p.vx, 0, rate, dt);
        p.vz = damp(p.vz, 0, rate, dt);
      }
    }

    // facing
    if (dashing) {
      p.facing += angleDelta(p.facing, Math.atan2(p.dashDirX, p.dashDirZ)) * (1 - Math.exp(-26 * dt));
    } else if (inp.mag > 0.15) {
      p.facing += angleDelta(p.facing, Math.atan2(inp.x, inp.z)) * (1 - Math.exp(-15 * dt));
    }

    // horizontal integrate + collisions
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    resolveHorizontalCollisions();

    // vertical / support
    if (p.grounded) {
      const support = topSurfaceAt(p.x, p.z, p.y + STEP_UP);
      if (support && support.top >= p.y - 0.26) {
        p.y = support.top;
        p.groundTop = support.top;
        p.vy = 0;
        p.airJumps = 1;
      } else {
        p.grounded = false;
        p.coyote = COYOTE_TIME;
      }
    }
    if (!p.grounded) {
      const isDashing = p.dashTime > 0;
      if (isDashing) {
        p.vy = 0;
      } else {
        p.vy = Math.max(TERMINAL_VY, p.vy - GRAVITY * dt);
        const prevY = p.y;
        p.y += p.vy * dt;
        if (p.vy <= 0) {
          const s = topSurfaceAt(p.x, p.z, prevY + 0.06);
          if (s && p.y <= s.top) {
            const impact = -p.vy;
            p.y = s.top;
            p.groundTop = s.top;
            p.vy = 0;
            p.grounded = true;
            p.airJumps = 1;
            p.coyote = 0;
            onLand(impact, s);
          }
        }
      }
    }

    // subtle footstep dust while trotting
    const speed = Math.hypot(p.vx, p.vz);
    if (p.grounded && speed > 3.2 && p.dashTime <= 0) {
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = 0.16;
        particles.spawn(
          p.x + rand(-0.14, 0.14), p.y + 0.08, p.z + rand(-0.14, 0.14),
          rand(-0.5, 0.5), rand(0.3, 0.9), rand(-0.5, 0.5),
          0xbfe9ff, rand(0.16, 0.24), rand(0.3, 0.45), { gravity: 0.6, drag: 2.6, alpha: 0.42 }
        );
      }
    } else {
      p.stepTimer = 0;
    }

    // fell into the abyss
    if (p.y < VOID_Y) handleFall();
  }

  function onLand(impact, surface) {
    if (impact > 2.2) {
      hero.triggerLand(impact);
      audio.land(impact);
      const power = clamp(impact / 18, 0.2, 1);
      particles.burst(player.x, player.y + 0.08, player.z, {
        count: Math.round(6 + power * 14), colors: [0xbfe9ff, 0xffffff, 0x8fa8ff], speed: 1.6 + power * 3.2,
        life: 0.42 + power * 0.2, size: 0.22 + power * 0.12, gravity: 1.8, up: 0.4, spread: 0.3, drag: 2.8, alpha: 0.8,
      });
      if (impact > 10) {
        shockwaves.spawn({
          x: player.x, y: player.y + 0.03, z: player.z, color: surface && surface.kind === 'pad' ? 0xffd27a : 0x8fe9ff,
          r0: 0.22, r1: 0.9 + power * 1.5, duration: 0.4, opacity: 0.6,
        });
        addShake(0.05 + power * 0.14);
      }
    }
  }

  function checkShards() {
    for (let i = 0; i < world.shards.length; i++) {
      const s = world.shards[i];
      if (s.collected) continue;
      const dx = player.x - s.group.position.x;
      const dz = player.z - s.group.position.z;
      const dy = (player.y + 0.95) - s.group.position.y;
      if (dx * dx + dz * dz < 0.95 * 0.95 && Math.abs(dy) < 1.25) {
        collectShard(s);
        if (state !== 'playing') return;
      }
    }
  }

  function checkWardens() {
    const p = player;
    for (let i = 0; i < world.wardens.length; i++) {
      const w = world.wardens[i];
      const dx = p.x - w.x; const dz = p.z - w.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 1.05 * 1.05) continue;
      if (p.dashTime > 0) {
        // dash straight through danger
        if (w.lastDashId !== p.dashId) {
          w.lastDashId = p.dashId;
          w.pulse = 1;
          particles.burst(w.x, 1.1, w.z, {
            count: 14, colors: [0x7ff4ff, 0xffffff, 0xb7a2ff], speed: 4.2, life: 0.5, size: 0.3,
            gravity: 0.5, up: 0.6, spread: 0.3, drag: 2.4,
          });
        }
        continue;
      }
      if (p.hitCooldown > 0) continue;
      if (p.y > 1.38) continue; // cleanly above the warden
      takeHit(w.x, w.z);
      if (state !== 'playing') return;
    }
  }

  function checkGate() {
    if (!finished || !world.gate.open) return;
    if (world.gate.amount < 0.3) return;
    const dx = player.x - GATE_POS.x; const dz = player.z - GATE_POS.z;
    if (dx * dx + dz * dz < GATE_ENTER_RADIUS * GATE_ENTER_RADIUS) {
      triggerWin();
      return;
    }
    if (objectiveMode === 1) {
      const d2 = dx * dx + dz * dz;
      if (d2 < 7 * 7) {
        setObjective('Step into the light of the gateway', 2);
      }
    }
  }

  // ── hero & shadow presentation ───────────────────────────────
  function syncHeroTransform() {
    hero.root.position.set(player.x, player.y, player.z);
    hero.root.rotation.y = player.facing;
  }

  function updateShadow() {
    const support = topSurfaceAt(player.x, player.z, player.y + 0.05);
    if (!support) { hero.shadow.visible = false; return; }
    const h = Math.max(0, player.y - support.top);
    const s = clamp(1 - h * 0.11, 0.34, 1);
    hero.shadow.visible = true;
    hero.shadow.position.set(player.x, support.top + 0.04, player.z);
    hero.shadow.scale.setScalar(s);
    hero.shadow.material.opacity = 0.62 * clamp(1 - h * 0.12, 0.2, 1);
  }

  // ── camera ───────────────────────────────────────────────────
  function applyCamera(dt, mode) {
    const aspect = viewW / Math.max(1, viewH);
    narrowness = clamp((1.12 - aspect) / 0.66, 0, 1);
    const targetFov = state === 'title' || state === 'boot'
      ? (aspect < 0.9 ? 58 + narrowness * 10 : 48)
      : lerp(46, 60, narrowness);

    if (mode === 'title') {
      const az = 0.16 + Math.sin(worldTime * 0.09) * 0.2;
      const R = aspect < 0.9 ? 23.5 : 20.5;
      const h = (aspect < 0.9 ? 9.6 : 8.8) + Math.sin(worldTime * 0.14) * 0.45;
      camera.position.set(Math.sin(az) * R, h, Math.cos(az) * R - 0.4);
      const rightX = Math.cos(az); const rightZ = -Math.sin(az);
      const shift = aspect > 1.15 ? 4.3 : 0;
      camLook.set(-rightX * shift, aspect < 0.9 ? 2.6 : 2.1, -1.1 - rightZ * shift);
      camera.lookAt(camLook);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      particles.setViewport(renderer.domElement.height, camera.fov);
      return;
    }

    // gameplay rig
    const f = camFocus;
    const cx = clamp(player.x, -11, 11);
    const cz = clamp(player.z, -11.5, 11.5);
    if (state === 'win' || state === 'lose' || state === 'dying') {
      f.x = damp(f.x, clamp(player.x, -12, 12), 2.2, dt);
      f.z = damp(f.z, clamp(player.z, -12.5, 12.5), 2.2, dt);
    } else {
      f.x = damp(f.x, cx, 6.0, dt);
      f.z = damp(f.z, cz, 6.0, dt);
    }

    const camH = lerp(10.6, 15.8, narrowness);
    const camBack = lerp(11.9, 11.4, narrowness);
    const lookAhead = lerp(-2.5, -1.9, narrowness);
    const lookY = lerp(3.25, 0.85, narrowness);
    camDesiredPos.set(f.x, camH, f.z + camBack);
    camDesiredLook.set(f.x, lookY, f.z + lookAhead);

    if (introT < 1) {
      introT = Math.min(1, introT + dt / 0.85);
      const k = smooth(introT);
      camera.position.lerpVectors(camStartPos, camDesiredPos, k);
      camLook.lerpVectors(camStartLook, camDesiredLook, k);
    } else {
      camera.position.copy(camDesiredPos);
      camLook.copy(camDesiredLook);
    }
    camera.lookAt(camLook);

    if (shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.55;
      camera.position.y += (Math.random() - 0.5) * shake * 0.45;
      camera.rotation.z += (Math.random() - 0.5) * shake * 0.025;
      shake = damp(shake, 0, 6.5, dt);
    }

    camera.fov = targetFov;
    camera.updateProjectionMatrix();
    particles.setViewport(renderer.domElement.height, camera.fov);
  }

  // ── resize ───────────────────────────────────────────────────
  function resize() {
    resetScroll();
    viewW = Math.max(1, app.clientWidth || window.innerWidth);
    viewH = Math.max(1, app.clientHeight || window.innerHeight);
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const cap = coarse ? 1.75 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    particles.setViewport(renderer.domElement.height, camera.fov);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => window.setTimeout(resize, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  resize();

  // ── events ───────────────────────────────────────────────────
  function unlockAudio() {
    audio.unlock();
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });

  // start button
  dom.startBtn.addEventListener('click', () => { audio.unlock(); beginRun(); });
  // HUD
  dom.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
  dom.soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });
  // pause modal
  dom.resumeBtn.addEventListener('click', resumeGame);
  dom.pauseRestartBtn.addEventListener('click', () => { audio.uiClick(); beginRun(); });
  dom.pauseSoundBtn.addEventListener('click', toggleSound);
  dom.pauseTitleBtn.addEventListener('click', goTitle);
  // win modal
  dom.winRetryBtn.addEventListener('click', () => { audio.uiClick(); if (state === 'win') beginRun(); });
  dom.winTitleBtn.addEventListener('click', goTitle);
  // lose modal
  dom.loseRetryBtn.addEventListener('click', () => { audio.uiClick(); if (state === 'lose') beginRun(); });
  dom.loseTitleBtn.addEventListener('click', goTitle);

  // keyboard
  const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const activeIsButton = document.activeElement && document.activeElement.tagName === 'BUTTON';

    if (code === 'Escape' || code === 'KeyP') {
      if (state === 'playing') { pauseGame(); return; }
      if (state === 'paused') { resumeGame(); return; }
      return;
    }

    if (state === 'title') {
      if ((code === 'Enter' || code === 'Space') && !activeIsButton) { e.preventDefault(); audio.unlock(); beginRun(); }
      return;
    }
    if (state === 'win' || state === 'lose') {
      if (code === 'Enter' && !activeIsButton) { e.preventDefault(); beginRun(); }
      return;
    }
    if (state === 'paused') {
      if (code === 'Enter' && !activeIsButton) { e.preventDefault(); resumeGame(); }
      return;
    }
    if (state !== 'playing') return;

    if (MOVE_CODES.has(code)) keys.add(code);
    if (code === 'Space') {
      if (!activeIsButton) { requestJump(); }
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
      requestDash();
    }
    if (code === 'KeyM') { toggleSound(); }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') cutJump();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    resetJoystick();
    if (state === 'playing') pauseGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseInputs();
      if (state === 'playing') pauseGame();
    }
  });

  app.addEventListener('contextmenu', (e) => e.preventDefault());
  app.addEventListener('scroll', resetScroll, { passive: true });
  window.addEventListener('scroll', resetScroll, { passive: true });

  // ── touch joystick ───────────────────────────────────────────
  function updateJoystickFromEvent(e) {
    const rect = dom.joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.3;
    let dx = e.clientX - cx; let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
    joy.x = dx / maxR;
    joy.y = dy / maxR;
    dom.joystickThumb.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  dom.joystick.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    if (joy.pointerId !== null) return;
    joy.pointerId = e.pointerId;
    dom.joystick.classList.add('active');
    try { dom.joystick.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    updateJoystickFromEvent(e);
  });
  dom.joystick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joy.pointerId) return;
    e.preventDefault();
    updateJoystickFromEvent(e);
  });
  const joyEnd = (e) => {
    if (e.pointerId !== joy.pointerId) return;
    resetJoystick();
  };
  dom.joystick.addEventListener('pointerup', joyEnd);
  dom.joystick.addEventListener('pointercancel', joyEnd);
  dom.joystick.addEventListener('lostpointercapture', joyEnd);

  // action buttons
  function bindActionButton(btn, action) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state !== 'playing') return;
      btn.classList.add('is-down');
      action();
    });
    const up = () => btn.classList.remove('is-down');
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('click', (e) => e.preventDefault());
  }
  bindActionButton(dom.jumpBtn, requestJump);
  bindActionButton(dom.dashBtn, requestDash);

  // ── main loop ────────────────────────────────────────────────
  let last = performance.now();
  let rafId = 0;

  function updateHero(dt, defeated = false) {
    const sp = Math.hypot(player.vx, player.vz);
    const s = {
      speedRatio: player.dashTime > 0 ? 1 : clamp(sp / MOVE_SPEED, 0, 1),
      grounded: player.grounded,
      vy: player.vy,
      defeated,
      dashing: player.dashTime > 0,
    };
    if (state === 'title' || state === 'boot') {
      hero.update(dt, worldTime, { speedRatio: 0, grounded: true, vy: 0, defeated: false, dashing: false });
    } else {
      hero.update(dt, worldTime, s);
    }
    syncHeroTransform();
    updateShadow();
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);

    if (state === 'paused') {
      renderer.render(scene, camera);
      return;
    }

    if (state === 'boot' || state === 'title') {
      worldTime += dt;
      const speedUp = state === 'boot' ? 0.4 : 1;
      world.update(dt * speedUp, worldTime);
      updateHero(dt, false);
      hero.root.visible = true;
      particles.update(dt);
      shockwaves.update(dt);
      applyCamera(dt, 'title');
      renderer.render(scene, camera);
      if (state === 'boot') {
        state = 'title';
        dom.boot.classList.add('is-hidden');
        dom.hud.classList.add('is-hidden');
        dom.hud.setAttribute('aria-hidden', 'true');
        setOverlay(dom.title, true);
      }
      return;
    }

    if (state === 'playing') {
      worldTime += dt;
      runTime += dt;
      world.update(dt, worldTime);
      updatePlayer(dt, worldTime);
      if (state === 'playing') checkShards();
      if (state === 'playing') checkWardens();
      if (state === 'playing') checkGate();

      // invulnerability flicker
      hero.root.visible = !(player.hitCooldown > 0 && Math.sin(worldTime * 36) > 0.35);

      updateHero(dt, false);
      particles.update(dt);
      shockwaves.update(dt);
      applyCamera(dt, 'game');
      updateTimerHud(false);
      updateDashHud();
      if (objectiveMode === 2 || objectiveMode === 1) {
        if (finished && objectiveMode === 2) {
          const dx = player.x - GATE_POS.x; const dz = player.z - GATE_POS.z;
          if (dx * dx + dz * dz > 8.5 * 8.5) setObjective('The gateway is awake — head north', 1);
        }
      }
      renderer.render(scene, camera);
      return;
    }

    if (state === 'dying') {
      loseTimer += dt;
      worldTime += dt * 0.55;
      world.update(dt * 0.55, worldTime);
      particles.update(dt);
      shockwaves.update(dt);
      hero.root.visible = true;
      updateHero(dt, true);
      applyCamera(dt, 'game');
      renderer.render(scene, camera);
      if (loseTimer >= 0.95) showLoseOverlay();
      return;
    }

    if (state === 'win' || state === 'lose') {
      const slow = state === 'win' ? 0.55 : 0.3;
      worldTime += dt * slow;
      world.update(dt * slow, worldTime);
      particles.update(dt);
      shockwaves.update(dt);
      hero.root.visible = true;
      updateHero(dt, state === 'lose');
      applyCamera(dt, 'game');
      if (state === 'win') {
        winBurstTimer -= dt;
        if (winBurstTimer <= 0) {
          winBurstTimer = 0.42;
          particles.burst(
            GATE_POS.x + rand(-1.1, 1.1), rand(1.2, 3.6), GATE_POS.z + rand(-0.4, 0.4),
            {
              count: 12, colors: [0x7ff4ff, 0xffd27a, 0xff9a88, 0xb7a2ff, 0xffffff], speed: 3.2,
              life: 1.3, size: 0.34, gravity: 1.4, up: 1.5, spread: 0.5, drag: 1.4, alpha: 0.9,
            }
          );
        }
      }
      renderer.render(scene, camera);
    }
  }

  // Optional QA/debug hook (enabled with ?debug in the URL). Handy for automated checks.
  try {
    if (new URLSearchParams(window.location.search).has('debug')) {
      window.__prismDrift = {
        snapshot: () => ({
          state, x: player.x, y: player.y, z: player.z,
          grounded: player.grounded, vy: player.vy, facing: player.facing,
          collected, sparks, runTime, finished,
          gateOpen: world.gate.open, gateAmount: world.gate.amount,
          dashCooldown: player.dashCooldown, hitCooldown: player.hitCooldown,
          objective: dom.objectiveText.textContent,
          hudHidden: dom.hud.classList.contains('is-hidden'),
          titleHidden: dom.title.classList.contains('is-hidden'),
          pauseHidden: dom.pause.classList.contains('is-hidden'),
          winHidden: dom.win.classList.contains('is-hidden'),
          loseHidden: dom.lose.classList.contains('is-hidden'),
          banner: dom.banner.classList.contains('show'),
          rank: dom.rankLetter.textContent,
          best: bestTime,
          heroVisible: hero.root.visible,
          cam: {
            x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2),
            fov: +camera.fov.toFixed(1), aspect: +camera.aspect.toFixed(3),
            viewW, viewH, narrow: +narrowness.toFixed(2),
          },
          remaining: world.shards.filter((s) => !s.collected).map((s) => ({ x: s.def.x, y: s.def.y, z: s.def.z })),
          wardens: world.wardens.map((w) => ({ x: w.x, z: w.z })),
        }),
        teleport: (x, z, y = null) => {
          player.x = x; player.z = z;
          if (y !== null) { player.y = y; player.vy = 0; player.grounded = false; }
          camFocus.set(x, 0, z);
        },
        collectAll: () => { for (const s of world.shards) if (!s.collected) collectShard(s); },
        setSparks: (n) => { sparks = Math.max(0, Math.min(MAX_SPARKS, n)); updateSparksHud(n < MAX_SPARKS); },
        setTime: (t) => { runTime = t; },
        hurt: () => takeHit(player.x, player.z - 1),
        dash: () => requestDash(),
        jump: () => requestJump(),
      };
    }
  } catch { /* debug hook is optional */ }

  // prime the first frame
  resetRunState();
  camLook.set(0, 2.1, -1.1);
  applyCamera(0.016, 'title');
  renderer.render(scene, camera);
  last = performance.now();
  rafId = requestAnimationFrame(frame);
  void rafId;
}
