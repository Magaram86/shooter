import * as THREE from 'three';
import { buildModel } from './weapon-model.js';
import { OPTIC_HEIGHT } from './weapon-optic.js';

const CAPACITY = 30;
const SHOT_INTERVAL = 1 / 8;
const RELOAD_DURATION = 1.5;
const MARK_LIMIT = 50;
const FLASH_DURATION = 0.045;
const HIT_FEEDBACK_DURATION = 0.14;
const AIM_DURATION = 0.18;
const AIMED_FOV = 42;

export function createWeapon({ scene, scenery, foreground, camera, robots, onStatus, weaponMount }) {
  const { model, flash, dot } = buildModel(foreground);
  const carriedModel = model.clone();
  carriedModel.scale.setScalar(0.7);
  weaponMount.add(carriedModel);
  const carriedFlash = carriedModel.getObjectByName(flash.name);
  const raycaster = new THREE.Raycaster();
  raycaster.far = camera.far;
  const screenCenter = new THREE.Vector2();
  const wallHits = [];
  const targetHits = [];
  const aimPoint = new THREE.Vector3();
  const aimDirection = new THREE.Vector3();
  const marks = [];
  const markGeometry = new THREE.CircleGeometry(0.043, 10);
  const markMaterial = new THREE.MeshBasicMaterial({ color: 0x161715 });
  const markForward = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const normalFov = camera.fov;

  let markCursor = 0;
  let ammo = CAPACITY;
  let cooldown = 0;
  let reloadTime = 0;
  let flashTime = 0;
  let hitTime = 0;
  let kick = 0;
  let aimProgress = 0;
  let aimed = false;

  function report() {
    onStatus({ ammo, capacity: CAPACITY, reloading: reloadTime > 0, hit: hitTime > 0, aimed });
  }

  function placeMark(impact) {
    let mark = marks[markCursor];
    if (!mark) {
      mark = new THREE.Mesh(markGeometry, markMaterial);
      marks.push(mark);
      scene.add(mark);
    }
    markCursor = (markCursor + 1) % MARK_LIMIT;

    normalMatrix.getNormalMatrix(impact.object.matrixWorld);
    normal.copy(impact.face.normal).applyNormalMatrix(normalMatrix);
    if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
    mark.position.copy(impact.point).addScaledVector(normal, 0.012);
    mark.quaternion.setFromUnitVectors(markForward, normal);
    mark.visible = true;
  }

  function nearestImpact(shootables) {
    raycaster.intersectObject(scenery, true, wallHits);
    raycaster.intersectObjects(shootables, false, targetHits);
    const wall = wallHits[0];
    const target = targetHits[0];
    wallHits.length = 0;
    targetHits.length = 0;
    return target && (!wall || target.distance < wall.distance) ? target : wall;
  }

  function shoot(shoulderOrigin) {
    if (ammo === 0 || reloadTime > 0 || cooldown > 0) return;

    ammo -= 1;
    cooldown = SHOT_INTERVAL;
    flashTime = FLASH_DURATION;
    kick = 1;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(screenCenter, camera);
    const shootables = robots.shootables();
    if (shoulderOrigin) {
      // Use the center of the shoulder camera to choose the point, then check it from the player.
      const { ray } = raycaster;
      const advance = Math.max(0, aimPoint.subVectors(shoulderOrigin, ray.origin).dot(ray.direction));
      ray.origin.addScaledVector(ray.direction, advance);
      const focus = nearestImpact(shootables);
      if (focus) aimPoint.copy(focus.point);
      else ray.at(raycaster.far, aimPoint);
      aimDirection.subVectors(aimPoint, shoulderOrigin).normalize();
      raycaster.set(shoulderOrigin, aimDirection);
    }
    const impact = nearestImpact(shootables);
    if (impact) {
      if (shootables.includes(impact.object)) {
        robots.hit(impact.object);
        hitTime = HIT_FEEDBACK_DURATION;
      } else {
        placeMark(impact);
      }
    }
    report();
  }

  function applyAim(blend) {
    const fov = THREE.MathUtils.lerp(normalFov, AIMED_FOV, blend);
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function positionModel(blend) {
    const lerp = THREE.MathUtils.lerp;
    const reloadDip = reloadTime > 0 ? Math.sin(Math.PI * reloadTime / RELOAD_DURATION) : 0;
    model.position.set(
      lerp(Math.min(0.4, camera.aspect * 0.24), 0, blend),
      lerp(-0.245, -OPTIC_HEIGHT, blend) - reloadDip * 0.24,
      lerp(-0.94, -0.65, blend) + kick * lerp(0.073, 0.048, blend),
    );
    model.rotation.set(
      lerp(0.052, 0, blend) + kick * lerp(0.075, 0.032, blend) - reloadDip * 0.25,
      lerp(0.25, 0, blend),
      lerp(-0.035, 0, blend) - reloadDip * 0.24,
    );
    dot.value = THREE.MathUtils.smoothstep(blend, 0.7, 0.985);
    flash.visible = flashTime > 0;
    carriedModel.position.z = kick * 0.035;
    carriedModel.rotation.x = kick * 0.075 - reloadDip * 0.46;
    carriedFlash.visible = flash.visible;
  }

  return {
    reset() {
      ammo = CAPACITY;
      cooldown = reloadTime = flashTime = hitTime = kick = 0;
      aimProgress = 0;
      aimed = false;
      markCursor = 0;
      for (const mark of marks) mark.visible = false;
      applyAim(0);
      positionModel(0);
      report();
    },
    update(delta, { fire, reload, aim, shoulderOrigin }) {
      cooldown = Math.max(0, cooldown - delta);
      flashTime = Math.max(0, flashTime - delta);
      kick = Math.max(0, kick - delta * 8);

      if (hitTime > 0) {
        hitTime = Math.max(0, hitTime - delta);
        if (hitTime === 0) report();
      }
      if (reloadTime > 0) {
        reloadTime = Math.max(0, reloadTime - delta);
        if (reloadTime === 0) {
          ammo = CAPACITY;
          report();
        }
      }
      if (reload && ammo < CAPACITY && reloadTime === 0) {
        reloadTime = RELOAD_DURATION;
        report();
      }

      const direction = aim && reloadTime === 0 ? 1 : -1;
      aimProgress = THREE.MathUtils.clamp(aimProgress + direction * delta / AIM_DURATION, 0, 1);
      const blend = THREE.MathUtils.smoothstep(aimProgress, 0, 1);
      const sightsVisible = aimProgress >= 0.9;
      if (sightsVisible !== aimed) {
        aimed = sightsVisible;
        report();
      }
      applyAim(blend);
      if (fire) shoot(shoulderOrigin);
      positionModel(blend);
    },
  };
}
