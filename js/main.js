import { createPlayer } from './player.js';
import { createUI } from './ui.js';

const canvas = document.querySelector('#arena-canvas');
const touchOnly = matchMedia('(pointer: coarse) and (hover: none)');
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space']);
const pressedKeys = new Set();
const lockError = 'Не удалось включить обзор мышью. Нажмите «Продолжить», чтобы попробовать снова.';

let view;
let player;
let robots;
let waves;
let shield;
let playerEye;
let weapon;
let thirdPerson;
let shoulderView = false;
let trainingRun = false;
let mode = 'menu';
let captureRequest = null;
let frame = 0;
let lastFrame = 0;
let jumpRequested = false;
let triggerHeld = false;
let aimHeld = false;
let aimToggled = false;
let shotRequested = false;
let reloadRequested = false;

const ui = createUI({ enterArena, resumeArena, leaveArena, selectArena, touchOnly });

function selectArena(id) {
  if (mode !== 'menu' || !view.selectArena(id)) return;
  robots.setArena(view.solids, view.bounds);
  thirdPerson.setArena(view.solids);
  ui.showSelectedArena(id);
}

function enterArena(training = trainingRun) {
  trainingRun = training;
  player.reset();
  thirdPerson.reset();
  shoulderView = false;
  view.setFirstPerson(true);
  player.applyCamera(view.camera);
  playerEye.copy(view.camera.position);
  waves.restart(playerEye, trainingRun, view.battery);
  ui.showHitEffects({ damage: 0, shield: 0 });
  weapon.reset();
  ui.showArena();
  mode = 'paused';
  resumeArena();
  view.show('arena');
}

function resumeArena() {
  if (mode !== 'paused' || captureRequest || touchOnly.matches) return;
  if (typeof canvas.requestPointerLock !== 'function') {
    ui.showPause('Этот браузер не поддерживает обзор мышью через Pointer Lock.');
    return;
  }

  const request = {};
  captureRequest = request;
  function reportFailure() {
    if (captureRequest === request) pause(lockError);
  }

  try {
    canvas.requestPointerLock()?.catch(reportFailure);
  } catch {
    reportFailure();
  }
}

function stopControls() {
  captureRequest = null;
  pressedKeys.clear();
  jumpRequested = false;
  aimHeld = aimToggled = triggerHeld = shotRequested = reloadRequested = false;
  cancelAnimationFrame(frame);
  frame = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

function pause(message) {
  mode = 'paused';
  stopControls();
  ui.showPause(message);
}

function leaveArena() {
  mode = 'menu';
  stopControls();
  robots.clear();
  shield.hide();
  thirdPerson.hide();
  weapon.reset();
  view.show('menu');
  ui.showMenu();
}

function finishArena(result) {
  mode = 'ended';
  stopControls();
  ui.showResult(result);
}

function pauseOnFocusLoss() {
  if (mode === 'playing' || captureRequest) pause();
}

function tick(timestamp) {
  const delta = Math.min(0.1, Math.max(0, (timestamp - lastFrame) / 1000));
  lastFrame = timestamp;
  player.update(delta, {
    forward: Number(pressedKeys.has('KeyW')) - Number(pressedKeys.has('KeyS')),
    strafe: Number(pressedKeys.has('KeyD')) - Number(pressedKeys.has('KeyA')),
    run: pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight'),
    jump: jumpRequested,
  });
  jumpRequested = false;
  player.applyCamera(view.camera);
  playerEye.copy(view.camera.position);
  const aiming = aimHeld || aimToggled;
  const shoulderOrigin = thirdPerson.update(view.camera, delta, shoulderView && !aiming);
  view.setFirstPerson(!shoulderOrigin);
  weapon.update(delta, {
    fire: triggerHeld || shotRequested,
    reload: reloadRequested,
    aim: aiming,
    shoulderOrigin,
  });
  shotRequested = reloadRequested = false;
  ui.showHitEffects(waves.update(delta, playerEye));
  view.render();
  if (mode === 'playing') frame = requestAnimationFrame(tick);
}

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas) {
    if (mode === 'playing') pause();
    return;
  }

  if (mode !== 'paused' || !captureRequest || document.hidden || !document.hasFocus()) {
    document.exitPointerLock();
    return;
  }

  captureRequest = null;
  mode = 'playing';
  ui.showArena();
  lastFrame = performance.now();
  frame = requestAnimationFrame(tick);
});

document.addEventListener('pointerlockerror', () => {
  if (captureRequest) pause(lockError);
});

document.addEventListener('mousemove', (event) => {
  if (mode === 'playing' && document.pointerLockElement === canvas) {
    player.look(event.movementX, event.movementY);
  }
});

document.addEventListener('mousedown', (event) => {
  if (mode !== 'playing' || document.pointerLockElement !== canvas) return;
  if (event.button === 0) {
    event.preventDefault();
    triggerHeld = shotRequested = true;
  } else if (event.button === 2) {
    event.preventDefault();
    aimHeld = true;
  }
});

document.addEventListener('mouseup', (event) => {
  if (event.button === 0) triggerHeld = false;
  if (event.button === 2) aimHeld = false;
});

document.addEventListener('contextmenu', (event) => {
  if (mode === 'playing' && document.pointerLockElement === canvas) event.preventDefault();
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && (mode === 'playing' || captureRequest)) {
    pause();
    return;
  }

  if (mode !== 'playing') return;
  if (event.code === 'KeyV') {
    event.preventDefault();
    if (!event.repeat) shoulderView = !shoulderView;
    return;
  }
  if (event.code === 'KeyQ') {
    event.preventDefault();
    if (!event.repeat) aimToggled = !aimToggled;
    return;
  }
  if (event.code === 'KeyR') {
    if (!event.repeat) reloadRequested = true;
    return;
  }
  if (!movementKeys.has(event.code)) return;
  event.preventDefault();
  if (event.repeat) return;
  pressedKeys.add(event.code);
  if (event.code === 'Space') jumpRequested = true;
});

window.addEventListener('keyup', (event) => pressedKeys.delete(event.code));
window.addEventListener('blur', pauseOnFocusLoss);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseOnFocusLoss();
});

async function start() {
  let createArena;
  let createRobots;
  let createWaves;
  let createShield;
  let createWeapon;
  let createThirdPerson;
  try {
    [{ createArena }, { createRobots }, { createWaves }, { createShield }, { createWeapon }, { createThirdPerson }] = await Promise.all([
      import('./arena.js'),
      import('./robots.js'),
      import('./waves.js'),
      import('./shield.js'),
      import('./weapon.js'),
      import('./third-person.js'),
    ]);
  } catch (error) {
    console.error('Ошибка загрузки модулей арены', error);
    ui.fail('Не удалось загрузить арену. Проверьте подключение к интернету и обновите страницу.');
    return;
  }

  try {
    view = createArena(canvas);
    player = createPlayer(view.solids, view.spawn);
    playerEye = view.camera.position.clone();
    thirdPerson = createThirdPerson(view.scene, view.solids);
    robots = createRobots({ ...view, onKill: () => waves.scoreKill() });
    shield = createShield(view.scene);
    waves = createWaves(robots, { shield, onStatus: ui.updateEncounter, onFinish: finishArena });
    weapon = createWeapon({ ...view, robots, onStatus: ui.updateWeapon, weaponMount: thirdPerson.weaponMount });
    thirdPerson.setEnvironment(view.foreground.environment);
    ui.ready();
    window.addEventListener('resize', view.resize);
    canvas.addEventListener('webglcontextlost', () => {
      mode = 'menu';
      stopControls();
      ui.fail('Связь с WebGL прервалась. Обновите страницу для повторного запуска.');
    });
  } catch (error) {
    console.error('Ошибка при запуске WebGL', error);
    ui.fail('Не удалось запустить 3D-арену. Проверьте поддержку WebGL 2 в браузере.');
  }
}

start();
