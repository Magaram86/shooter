const arenaLabels = {
  station: ['Грузовая', 'станция', 'Ночной склад с контейнерами и узкими проходами'],
  yard: ['Солнечный', 'двор', 'Открытая площадка с широкими проходами и низкими укрытиями'],
  lab: ['Белый', 'модуль', 'Светлая лаборатория с перегородками и оборудованием'],
};

export function createUI({ enterArena, resumeArena, leaveArena, selectArena, touchOnly }) {
  const startScreen = document.querySelector('#start-screen');
  const arenaScreen = document.querySelector('#arena-screen');
  const pauseScreen = document.querySelector('#pause-screen');
  const resultScreen = document.querySelector('#result-screen');
  const playButton = document.querySelector('#play-button');
  const arenaButtons = [...document.querySelectorAll('.arena-options button')];
  const firstTitle = document.querySelector('#arena-title-first');
  const secondTitle = document.querySelector('#arena-title-second');
  const arenaDescription = document.querySelector('#arena-description');
  const trainingButton = document.querySelector('#training-button');
  const resumeButton = document.querySelector('#resume-button');
  const menuButton = document.querySelector('#menu-button');
  const retryButton = document.querySelector('#retry-button');
  const resultMenuButton = document.querySelector('#result-menu-button');
  const loadStatus = document.querySelector('#load-status');
  const pauseStatus = document.querySelector('#pause-status');
  const combatHud = document.querySelector('#combat-hud');
  const reticle = document.querySelector('#reticle');
  const magazine = document.querySelector('#magazine');
  const ammoCount = document.querySelector('#ammo-count');
  const ammoCapacity = document.querySelector('#ammo-capacity');
  const weaponStatus = document.querySelector('#weapon-status');
  const damageOverlay = document.querySelector('#damage-overlay');
  const shieldOverlay = document.querySelector('#shield-overlay');
  const shieldValue = document.querySelector('#shield-value');
  const healthValue = document.querySelector('#health-value');
  const healthMeter = document.querySelector('#health-meter');
  const waveValue = document.querySelector('#wave-value');
  const robotsValue = document.querySelector('#robots-value');
  const scoreValue = document.querySelector('#score-value');
  const waveCountdown = document.querySelector('#wave-countdown');
  const resultScore = document.querySelector('#result-score');
  const resultRecord = document.querySelector('#result-record');
  const resultRecordLabel = document.querySelector('#result-record-label');
  const resultWave = document.querySelector('#result-wave');
  let lastDamage = 0;
  let lastShield = 0;

  function play(training) {
    if (!touchOnly.matches) enterArena(training);
  }
  playButton.addEventListener('click', () => play(false));
  trainingButton.addEventListener('click', () => play(true));
  for (const button of arenaButtons) {
    button.addEventListener('click', () => selectArena(button.dataset.arena));
  }
  retryButton.addEventListener('click', () => play());
  resumeButton.addEventListener('click', resumeArena);
  menuButton.addEventListener('click', leaveArena);
  resultMenuButton.addEventListener('click', leaveArena);
  touchOnly.addEventListener('change', () => {
    if (touchOnly.matches && !arenaScreen.hidden) leaveArena();
  });

  function showMenu() {
    arenaScreen.hidden = true;
    pauseScreen.hidden = true;
    resultScreen.hidden = true;
    startScreen.hidden = false;
    playButton.focus();
  }

  return {
    ready() {
      loadStatus.textContent = '';
      playButton.disabled = false;
      trainingButton.disabled = false;
      for (const button of arenaButtons) button.disabled = false;
    },
    fail(message) {
      loadStatus.textContent = message;
      playButton.disabled = true;
      trainingButton.disabled = true;
      for (const button of arenaButtons) button.disabled = true;
      showMenu();
    },
    showMenu,
    showSelectedArena(id) {
      const [first, second, description] = arenaLabels[id];
      firstTitle.textContent = first;
      secondTitle.textContent = second;
      arenaDescription.textContent = description;
      arenaScreen.setAttribute('aria-label', first + ' ' + second);
      for (const button of arenaButtons) {
        button.setAttribute('aria-pressed', String(button.dataset.arena === id));
      }
    },
    showArena() {
      startScreen.hidden = true;
      arenaScreen.hidden = false;
      pauseScreen.hidden = true;
      resultScreen.hidden = true;
      combatHud.hidden = false;
    },
    showPause(message = '') {
      startScreen.hidden = true;
      arenaScreen.hidden = false;
      pauseScreen.hidden = false;
      combatHud.hidden = true;
      pauseStatus.textContent = message;
      resumeButton.focus();
    },
    showResult({ score, wave, record, training }) {
      combatHud.hidden = true;
      pauseScreen.hidden = true;
      resultScreen.hidden = false;
      resultScore.textContent = score;
      resultWave.textContent = wave;
      resultRecord.textContent = record;
      resultRecordLabel.textContent = training ? 'Рекорд тренировки' : 'Рекорд';
      retryButton.focus();
    },
    updateEncounter({ health, healthLimit, wave, score, remaining, countdown, shielded }) {
      healthValue.textContent = health;
      healthMeter.max = healthLimit;
      healthMeter.optimum = healthLimit;
      healthMeter.low = healthLimit * 0.3;
      healthMeter.value = health;
      shieldValue.textContent = shielded ? '1/1' : '0/1';
      shieldValue.dataset.charged = String(shielded);
      waveValue.textContent = wave;
      scoreValue.textContent = score;
      robotsValue.textContent = remaining;
      waveCountdown.hidden = countdown === 0;
      if (countdown > 0) {
        const message = 'Следующая волна через ' + countdown + ' с';
        if (waveCountdown.textContent !== message) waveCountdown.textContent = message;
      }
    },
    showHitEffects({ damage, shield }) {
      if (damage !== lastDamage) {
        lastDamage = damage;
        damageOverlay.style.opacity = damage;
      }
      if (shield !== lastShield) {
        lastShield = shield;
        shieldOverlay.style.opacity = shield;
      }
    },
    updateWeapon({ ammo, capacity, reloading, hit, aimed }) {
      ammoCount.textContent = ammo;
      ammoCapacity.textContent = '/ ' + capacity;
      reticle.dataset.hit = String(hit);
      reticle.dataset.aimed = String(aimed);
      magazine.dataset.state = reloading ? 'reloading' : ammo === 0 ? 'empty' : 'ready';
      const message = reloading ? 'Перезарядка…' : ammo === 0 ? 'Перезарядить · R' : '';
      if (weaponStatus.textContent !== message) weaponStatus.textContent = message;
    },
  };
}
