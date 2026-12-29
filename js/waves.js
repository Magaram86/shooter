const MAX_HEALTH = 100;
const TRAINING_HEALTH = 200;
const HIT_DAMAGE = 10;
const KILL_SCORE = 100;
const INTERMISSION = 5;
const ROBOT_CAP = 12;
const RECORD_KEY = 'shooter.highScore';
const TRAINING_RECORD_KEY = 'shooter.trainingHighScore';

function readRecord(key) {
  try {
    const stored = Number(localStorage.getItem(key));
    return Number.isSafeInteger(stored) && stored > 0 ? stored : 0;
  } catch {
    return 0;
  }
}

export function createWaves(robots, { shield, onStatus, onFinish }) {
  const sessionRecords = new Map();
  let training = false;
  let healthLimit = MAX_HEALTH;
  let health = MAX_HEALTH;
  let wave = 0;
  let score = 0;
  let unspawned = 0;
  let nextWave = null;
  let lastStatus = '';
  const effects = { damage: 0, shield: 0 };

  function report() {
    const remaining = unspawned + robots.count();
    const countdown = nextWave === null ? 0 : Math.ceil(nextWave);
    const shielded = shield.isCharged();
    const key = [health, healthLimit, wave, score, remaining, countdown, shielded].join('/');
    if (key === lastStatus) return;
    lastStatus = key;
    onStatus({ health, healthLimit, wave, score, remaining, countdown, shielded });
  }

  function startWave(eye) {
    wave += 1;
    unspawned = 3 + (wave - 1) * 2;
    nextWave = null;
    shield.replenish();
    fillSlots(eye);
  }

  function fillSlots(eye) {
    if (unspawned > 0) unspawned -= robots.spawn(Math.min(unspawned, ROBOT_CAP - robots.count()), eye);
  }

  function hurt() {
    if (health === 0) return;
    if (shield.absorb()) {
      effects.shield = 1;
      return;
    }
    health = Math.max(0, health - HIT_DAMAGE);
    effects.damage = 1;
    if (health === 0) {
      const key = training ? TRAINING_RECORD_KEY : RECORD_KEY;
      let record = Math.max(sessionRecords.get(key) ?? 0, readRecord(key));
      if (score > record) {
        record = score;
        sessionRecords.set(key, record);
        try {
          localStorage.setItem(key, String(record));
        } catch {
          // Keep the session record if storage is unavailable.
        }
      }
      onFinish({ score, wave, record, training });
    }
  }

  return {
    restart(eye, trainingRun, battery) {
      robots.clear();
      shield.reset(battery);
      training = trainingRun;
      healthLimit = training ? TRAINING_HEALTH : MAX_HEALTH;
      health = healthLimit;
      wave = score = effects.damage = effects.shield = 0;
      lastStatus = '';
      startWave(eye);
      report();
    },
    scoreKill() {
      if (health > 0) score += KILL_SCORE;
    },
    update(delta, eye) {
      if (health === 0) return effects;
      effects.damage = Math.max(0, effects.damage - delta / 0.42);
      effects.shield = Math.max(0, effects.shield - delta / 0.44);
      shield.update(delta, eye);
      robots.update(delta, eye, hurt);
      if (health > 0) {
        if (nextWave !== null) {
          nextWave = Math.max(0, nextWave - delta);
          if (nextWave === 0) startWave(eye);
        } else if (unspawned > 0 && robots.count() < ROBOT_CAP) {
          fillSlots(eye);
        } else if (robots.count() === 0 && unspawned === 0) {
          nextWave = INTERMISSION;
        }
      }
      report();
      return effects;
    },
  };
}
