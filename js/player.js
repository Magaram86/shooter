const BODY_HEIGHT = 1.78;
export const EYE_HEIGHT = 1.65;
const RADIUS = 0.32;
const WALK_SPEED = 5.2;
const RUN_SPEED = 8.3;
const JUMP_SPEED = 10.1;
const GRAVITY = 19.5;
const MOUSE_SENSITIVITY = 0.002;
const MAX_PITCH = Math.PI / 2 - 0.04;
const MAX_STEP = 1 / 120;
const EPSILON = 0.00001;

function axisInterval(position, delta, halfSize) {
  if (Math.abs(delta) < EPSILON) {
    return Math.abs(position) < halfSize ? { enter: -Infinity, exit: Infinity } : null;
  }

  const first = (-halfSize - position) / delta;
  const second = (halfSize - position) / delta;
  return { enter: Math.min(first, second), exit: Math.max(first, second) };
}

function sweepSolid(player, solid, dx, dz) {
  if (player.y >= solid.top - EPSILON || player.y + BODY_HEIGHT <= solid.bottom + EPSILON) {
    return null;
  }

  const x = player.x - solid.x;
  const z = player.z - solid.z;
  const localDX = dx * solid.cos - dz * solid.sin;
  const localDZ = dx * solid.sin + dz * solid.cos;

  // Sweep the body center against the box expanded by the player's radius.
  const alongX = axisInterval(x * solid.cos - z * solid.sin, localDX, solid.halfWidth + RADIUS);
  const alongZ = axisInterval(x * solid.sin + z * solid.cos, localDZ, solid.halfDepth + RADIUS);
  if (!alongX || !alongZ) return null;

  const time = Math.max(alongX.enter, alongZ.enter);
  const exit = Math.min(alongX.exit, alongZ.exit);
  if (time < -EPSILON || time > 1 || exit <= Math.max(time, 0)) return null;

  if (alongX.enter >= alongZ.enter) {
    const sign = -Math.sign(localDX);
    return { time: Math.max(time, 0), nx: sign * solid.cos, nz: -sign * solid.sin };
  }

  const sign = -Math.sign(localDZ);
  return { time: Math.max(time, 0), nx: sign * solid.sin, nz: sign * solid.cos };
}

function moveHorizontally(player, solids, dx, dz) {
  // Resolve the first contact, then spend the remaining movement along its face.
  for (let contact = 0; contact < 3 && Math.hypot(dx, dz) > EPSILON; contact += 1) {
    let hit = null;
    for (const solid of solids) {
      const candidate = sweepSolid(player, solid, dx, dz);
      if (candidate && (!hit || candidate.time < hit.time)) hit = candidate;
    }

    if (!hit) {
      player.x += dx;
      player.z += dz;
      return;
    }

    player.x += dx * hit.time + hit.nx * EPSILON;
    player.z += dz * hit.time + hit.nz * EPSILON;
    const intoWall = dx * hit.nx + dz * hit.nz;
    dx = (dx - intoWall * hit.nx) * (1 - hit.time);
    dz = (dz - intoWall * hit.nz) * (1 - hit.time);
  }
}

function overlapsFootprint(player, solid) {
  const x = player.x - solid.x;
  const z = player.z - solid.z;
  return Math.abs(x * solid.cos - z * solid.sin) < solid.halfWidth + RADIUS - EPSILON
    && Math.abs(x * solid.sin + z * solid.cos) < solid.halfDepth + RADIUS - EPSILON;
}

function moveVertically(player, solids, delta) {
  player.velocityY -= GRAVITY * delta;
  const nextY = player.y + player.velocityY * delta;
  if (player.velocityY <= 0) {
    let floor = 0;
    for (const solid of solids) {
      if (solid.top <= player.y + EPSILON && overlapsFootprint(player, solid)) {
        floor = Math.max(floor, solid.top);
      }
    }

    player.grounded = nextY <= floor;
    player.y = Math.max(nextY, floor);
    if (player.grounded) player.velocityY = 0;
    return;
  }

  let ceiling = Infinity;
  for (const solid of solids) {
    if (solid.bottom >= player.y + BODY_HEIGHT - EPSILON && overlapsFootprint(player, solid)) {
      ceiling = Math.min(ceiling, solid.bottom - BODY_HEIGHT);
    }
  }

  player.y = Math.min(nextY, ceiling);
  if (nextY >= ceiling) player.velocityY = 0;
}

export function createPlayer(solids, spawn) {
  const player = { ...spawn, yaw: 0, pitch: 0, velocityY: 0, grounded: true };

  return {
    reset() {
      Object.assign(player, spawn, { yaw: 0, pitch: 0, velocityY: 0, grounded: true });
    },
    look(dx, dy) {
      player.yaw = (player.yaw - dx * MOUSE_SENSITIVITY) % (2 * Math.PI);
      player.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, player.pitch - dy * MOUSE_SENSITIVITY));
    },
    update(delta, input) {
      if (input.jump && player.grounded) {
        player.velocityY = JUMP_SPEED;
        player.grounded = false;
      }

      const forward = input.forward;
      const strafe = input.strafe;
      const speed = (input.run ? RUN_SPEED : WALK_SPEED) / Math.max(1, Math.hypot(forward, strafe));
      const sin = Math.sin(player.yaw);
      const cos = Math.cos(player.yaw);
      const vx = (strafe * cos - forward * sin) * speed;
      const vz = (-strafe * sin - forward * cos) * speed;
      const steps = Math.max(1, Math.ceil(delta / MAX_STEP));
      const step = delta / steps;

      for (let i = 0; i < steps; i += 1) {
        moveHorizontally(player, solids, vx * step, vz * step);
        moveVertically(player, solids, step);
      }
    },
    applyCamera(camera) {
      camera.position.set(player.x, player.y + EYE_HEIGHT, player.z);
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    },
  };
}
