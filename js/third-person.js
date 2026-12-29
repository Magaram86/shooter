import * as THREE from 'three';
import { EYE_HEIGHT } from './player.js';
import { createPlayerAvatar } from './player-avatar.js';

const BOOM = new THREE.Vector3(0.82, 0.29, 3.38);
const CAMERA_RADIUS = 0.19;
const CLOSE_LIMIT = 1.0;
const UP = new THREE.Vector3(0, 1, 0);

function computeBounds(solids) {
  return solids.map(solid => {
    const height = solid.top - solid.bottom;
    const center = new THREE.Vector3(solid.x, (solid.top + solid.bottom) / 2, solid.z);
    const half = new THREE.Vector3(solid.halfWidth, height / 2, solid.halfDepth).addScalar(CAMERA_RADIUS);
    return {
      center, cos: solid.cos, sin: solid.sin,
      box: new THREE.Box3(half.clone().negate(), half),
    };
  });
}

export function createThirdPerson(scene, solids) {
  const root = new THREE.Group();
  root.name = 'player-avatar';
  root.visible = false;
  scene.add(root);
  const { upper, head, legs, weaponMount, setEnvironment } = createPlayerAvatar(root);

  let bounds = computeBounds(solids);
  const eye = new THREE.Vector3();
  const lastEye = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const contact = new THREE.Vector3();
  const ray = new THREE.Ray();
  let boomLength = BOOM.length();
  let stride = 0;
  let walking = 0;
  let tracking = false;

  function cameraClearance(desired) {
    let clear = desired;
    for (const bound of bounds) {
      const { center, cos, sin, box } = bound;
      const x = eye.x - center.x;
      const z = eye.z - center.z;
      ray.origin.set(x * cos - z * sin, eye.y - center.y, x * sin + z * cos);
      ray.direction.set(offset.x * cos - offset.z * sin, offset.y, offset.x * sin + offset.z * cos);
      if (box.containsPoint(ray.origin)) return 0;
      if (ray.intersectBox(box, contact)) {
        clear = Math.min(clear, Math.max(0, contact.distanceTo(ray.origin) - 0.04));
      }
    }
    if (offset.y < 0) clear = Math.min(clear, (eye.y - CAMERA_RADIUS) / -offset.y);
    return clear;
  }

  return {
    weaponMount,
    setEnvironment,
    setArena(solids) {
      bounds = computeBounds(solids);
    },
    hide() {
      root.visible = false;
    },
    reset() {
      tracking = false;
      stride = walking = 0;
      boomLength = BOOM.length();
      root.visible = false;
    },
    update(camera, delta, enabled) {
      eye.copy(camera.position);
      const distance = tracking ? Math.hypot(eye.x - lastEye.x, eye.z - lastEye.z) : 0;
      lastEye.copy(eye);
      tracking = true;
      if (!enabled) {
        root.visible = false;
        return null;
      }

      offset.copy(BOOM).applyQuaternion(camera.quaternion).normalize();
      const clear = cameraClearance(BOOM.length());
      boomLength = Math.min(clear, boomLength + 12 * delta);
      if (boomLength < CLOSE_LIMIT) {
        root.visible = false;
        return null;
      }

      root.visible = true;
      root.position.set(eye.x, eye.y - EYE_HEIGHT, eye.z);
      root.rotation.y = camera.rotation.y;
      head.rotation.x = camera.rotation.x * 0.45;
      walking = THREE.MathUtils.damp(walking, Math.min(1, distance / Math.max(delta * 5, 0.001)), 15, delta);
      stride += distance * 3.2;
      upper.rotation.x = camera.rotation.x * 0.53 + walking * 0.055;
      upper.rotation.z = Math.cos(stride) * walking * 0.032;
      for (const [index, { leg, shin, foot }] of legs.entries()) {
        const swing = Math.sin(stride + index * Math.PI);
        leg.rotation.x = swing * walking * 0.49;
        shin.rotation.x = -Math.max(0, swing + 0.2) * walking * 0.58;
        foot.rotation.x = -(leg.rotation.x + shin.rotation.x) * 0.64;
      }

      forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      focus.copy(eye).addScaledVector(forward, 22);
      camera.position.copy(eye).addScaledVector(offset, boomLength);
      camera.up.copy(UP);
      camera.lookAt(focus);
      return eye;
    },
  };
}
