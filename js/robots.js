import * as THREE from 'three';
import { createNavigation } from './robot-navigation.js';

const WARNING_TIME = 0.5;
const FIRE_RANGE = 17;
const HOLD_RANGE = 6.2;
const SPEED = 2.45;
const MUZZLE_HEIGHT = 1.24;
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_JOINT = new THREE.SphereGeometry(1, 10, 7);

function part(parent, material, size, position, geometry = UNIT_BOX) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildUnit(group, surfaces, serial) {
  const root = new THREE.Group();
  root.name = 'enemy-robot';
  root.visible = false;
  group.add(root);
  const { frame, shell, copper, lens, beam } = surfaces;
  const torso = part(root, shell, [0.59, 0.48, 0.35], [0, 1.03, 0]);
  const head = part(root, frame, [0.35, 0.26, 0.30], [0, 1.40, -0.02]);
  const eye = part(root, lens, [0.245, 0.086, 0.025], [0, 1.41, -0.18]);
  part(root, copper, [0.64, 0.13, 0.32], [0, 1.19, 0.02]);
  part(root, frame, [0.41, 0.18, 0.29], [0, 0.74, 0]);
  const emitter = part(root, lens, [0.087, 0.087, 0.037], [0.36, 1.04, -0.28], UNIT_JOINT);
  part(root, frame, [0.15, 0.16, 0.43], [0.36, 1.04, -0.06]);
  part(root, shell, [0.15, 0.34, 0.15], [-0.36, 1.0, -0.02]);
  const legs = [-0.15, 0.15].map(x => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.66, 0);
    part(leg, shell, [0.18, 0.33, 0.20], [0, -0.16, 0.02]);
    part(leg, frame, [0.16, 0.27, 0.18], [0, -0.43, 0]);
    part(leg, copper, [0.2, 0.10, 0.30], [0, -0.60, -0.065]);
    root.add(leg);
    return leg;
  });
  const stroke = new THREE.BufferGeometry();
  stroke.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
  const trace = new THREE.Line(stroke, beam);
  trace.visible = false;
  trace.frustumCulled = false;
  group.add(trace);
  const hitMeshes = [];
  root.traverse(object => {
    if (object.isMesh) hitMeshes.push(object);
  });
  return { root, serial, hitMeshes, eye, emitter, torso, head, legs, trace,
    health: 0, cooldown: 0, charge: 0, flicker: 0, traceTime: 0, stride: 0 };
}

export function createRobots({ scene, solids, bounds, onKill }) {
  const group = new THREE.Group();
  scene.add(group);
  const surfaces = {
    frame: new THREE.MeshStandardMaterial({ color: 0x383839, roughness: 0.6, metalness: 0.3 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x746d59, roughness: 0.59, metalness: 0.38 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xa36938, roughness: 0.57, metalness: 0.35 }),
    lens: new THREE.MeshStandardMaterial({ color: 0xffaa62, emissive: 0xc36a27, emissiveIntensity: 1.55 }),
    warning: new THREE.MeshBasicMaterial({ color: 0xff6429 }),
    impact: new THREE.MeshBasicMaterial({ color: 0xf0f6dd }),
    beam: new THREE.LineBasicMaterial({ color: 0xffba70, transparent: true, opacity: 0.77 }),
  };
  let nav = createNavigation(solids, bounds);
  const units = [];
  const hitLookup = new Map();
  const next = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  let active = 0;

  function acquire() {
    const available = units.find(unit => unit.health === 0);
    if (available) return available;
    const unit = buildUnit(group, surfaces, units.length);
    units.push(unit);
    for (const mesh of unit.hitMeshes) hitLookup.set(mesh, unit);
    return unit;
  }

  function orient(unit, dx, dz, delta) {
    if (Math.abs(dx) + Math.abs(dz) < 0.001) return;
    const yaw = Math.atan2(-dx, -dz);
    const difference = yaw - unit.root.rotation.y;
    unit.root.rotation.y += Math.atan2(Math.sin(difference), Math.cos(difference)) * Math.min(1, delta * 11);
  }

  function walk(unit, eye, delta) {
    const origin = unit.root.position;
    if (!nav.directionFrom(origin.x, origin.z, next)) return false;
    let dx = next.x - origin.x;
    let dz = next.z - origin.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.02) return false;

    dx /= length;
    dz /= length;
    for (const other of units) {
      if (other === unit || other.health === 0) continue;
      const gapX = origin.x - other.root.position.x;
      const gapZ = origin.z - other.root.position.z;
      const gap = Math.hypot(gapX, gapZ);
      if (gap > 0.01 && gap < 0.85) {
        const push = (0.85 - gap) / 0.85;
        dx += gapX / gap * push;
        dz += gapZ / gap * push;
      }
    }

    const step = Math.min(length, SPEED * delta) / Math.max(1, Math.hypot(dx, dz));
    const x = origin.x + dx * step;
    const z = origin.z + dz * step;
    if (nav.canWalk(x, z) && Math.hypot(eye.x - x, eye.z - z) > 0.75) {
      origin.x = x;
      origin.z = z;
      orient(unit, dx, dz, delta);
      unit.stride += step * 8;
      return true;
    }
    return false;
  }

  function setLights(unit) {
    const material = unit.flicker > 0 ? surfaces.impact : unit.charge > 0 ? surfaces.warning : surfaces.lens;
    unit.eye.material = material;
    unit.emitter.material = material;
    unit.torso.material = unit.flicker > 0 ? surfaces.impact : surfaces.shell;
    unit.head.material = unit.flicker > 0 ? surfaces.impact : surfaces.frame;
  }

  function fire(unit, eye, onHurt) {
    const positions = unit.trace.geometry.attributes.position;
    positions.setXYZ(0, muzzle.x, muzzle.y, muzzle.z);
    positions.setXYZ(1, eye.x, eye.y, eye.z);
    positions.needsUpdate = true;
    unit.traceTime = 0.095;
    unit.trace.visible = true;
    unit.cooldown = 1.8 + (unit.serial % 5) * 0.15;
    onHurt();
  }

  return {
    count: () => active,
    setArena(solids, bounds) {
      nav = createNavigation(solids, bounds);
    },
    spawn(amount, eye) {
      if (amount <= 0) return 0;
      nav.updateGoal(eye.x, eye.z);
      let spawned = 0;
      for (; spawned < amount; spawned += 1) {
        let rank = Infinity;
        let spawn;
        for (const point of nav.spawnCells) {
          const distance = Math.hypot(eye.x - point.x, eye.z - point.z);
          if (distance < 7 || !nav.canReach(point.x, point.z)) continue;
          if (units.some(unit => unit.health > 0
            && Math.hypot(unit.root.position.x - point.x, unit.root.position.z - point.z) < 3.6)) continue;
          const weight = Math.abs(distance - 16) + Math.random() * 5;
          if (weight < rank) {
            rank = weight;
            spawn = point;
          }
        }
        if (!spawn) break;
        const unit = acquire();
        unit.root.position.set(spawn.x, 0, spawn.z);
        unit.root.rotation.y = Math.atan2(spawn.x - eye.x, spawn.z - eye.z);
        unit.health = 3;
        unit.charge = unit.traceTime = unit.flicker = unit.stride = 0;
        unit.cooldown = 0.9 + (unit.serial % 5) * 0.19;
        for (const leg of unit.legs) leg.rotation.x = 0;
        unit.root.visible = true;
        unit.trace.visible = false;
        setLights(unit);
        unit.root.updateMatrixWorld(true);
        active += 1;
      }
      return spawned;
    },
    clear() {
      active = 0;
      for (const unit of units) {
        unit.health = unit.traceTime = 0;
        unit.root.visible = unit.trace.visible = false;
      }
    },
    shootables() {
      return units.filter(unit => unit.health > 0).flatMap(unit => unit.hitMeshes);
    },
    hit(mesh) {
      const unit = hitLookup.get(mesh);
      unit.health -= 1;
      if (unit.health === 0) {
        unit.root.visible = false;
        active -= 1;
        onKill();
      } else {
        unit.flicker = 0.095;
        setLights(unit);
      }
    },
    update(delta, eye, onHurt) {
      if (active > 0) nav.updateGoal(eye.x, eye.z);
      for (const unit of units) {
        if (unit.traceTime > 0) {
          unit.traceTime = Math.max(0, unit.traceTime - delta);
          unit.trace.visible = unit.traceTime > 0;
        }
        if (unit.health === 0) continue;

        const position = unit.root.position;
        const dx = eye.x - position.x;
        const dz = eye.z - position.z;
        const range = Math.hypot(dx, dz);
        unit.cooldown = Math.max(0, unit.cooldown - delta);
        unit.flicker = Math.max(0, unit.flicker - delta);
        muzzle.set(position.x + dx / Math.max(0.01, range) * 0.22, MUZZLE_HEIGHT,
          position.z + dz / Math.max(0.01, range) * 0.22);
        const clear = range <= FIRE_RANGE && (unit.charge > 0 || range < HOLD_RANGE || unit.cooldown === 0)
          && nav.hasClearShot(muzzle, eye);

        if (unit.charge > 0) {
          if (!clear) {
            unit.charge = 0;
            unit.cooldown = 0.55;
          } else {
            unit.charge = Math.max(0, unit.charge - delta);
            if (unit.charge === 0) fire(unit, eye, onHurt);
          }
        } else if (clear && unit.cooldown === 0) {
          unit.charge = WARNING_TIME;
        }

        if (unit.charge > 0 || (clear && range < HOLD_RANGE)) {
          orient(unit, dx, dz, delta);
        } else {
          walk(unit, eye, delta);
        }
        for (const [index, leg] of unit.legs.entries()) {
          const pose = Math.sin(unit.stride + index * Math.PI) * 0.39;
          leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, unit.charge > 0 ? 0 : pose, 15, delta);
        }
        setLights(unit);
      }
    },
  };
}
