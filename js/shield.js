import * as THREE from 'three';
import { textTexture } from './arena-geometry.js';
import { EYE_HEIGHT } from './player.js';

const PICKUP_RADIUS = 0.80;

export function createShield(scene) {
  const pickup = new THREE.Group();
  pickup.name = 'shield-battery';
  pickup.visible = false;
  scene.add(pickup);
  const battery = new THREE.Group();
  pickup.add(battery);

  const frame = new THREE.MeshStandardMaterial({ color: 0x254244, metalness: 0.33, roughness: 0.48 });
  const charge = new THREE.MeshStandardMaterial({
    color: 0x70ffe0, emissive: 0x43f8ca, emissiveIntensity: 1.5, roughness: 0.35,
  });
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.41, 20), charge);
  battery.add(cell);
  for (const y of [-0.20, 0.20]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 20), frame);
    cap.position.y = y;
    battery.add(cap);
  }
  for (const x of [-0.14, 0.14]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.09), frame);
    strip.position.x = x;
    battery.add(strip);
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.014, 6, 32),
    new THREE.MeshBasicMaterial({ color: 0x56eec6 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.032;
  pickup.add(ring);

  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true,
    depthWrite: false,
    map: textTexture(128, 48, context => {
      context.fillStyle = '#102523ec';
      context.fillRect(0, 3, 128, 42);
      context.strokeStyle = '#71fcd8';
      context.strokeRect(1, 4, 126, 40);
      context.font = 'bold 25px monospace';
      context.fillStyle = '#a4ffeb';
      context.textAlign = 'center';
      context.fillText('ЩИТ', 64, 33);
    }),
  }));
  label.position.y = 0.98;
  label.scale.set(0.74, 0.28, 1);
  pickup.add(label);

  let available = false;
  let charged = false;
  let time = 0;

  return {
    reset({ x, z }) {
      pickup.position.set(x, 0, z);
      available = charged = false;
      time = 0;
      battery.rotation.y = 0;
      battery.position.y = 0.45;
      pickup.visible = false;
    },
    hide() {
      pickup.visible = false;
    },
    replenish() {
      available = true;
      pickup.visible = true;
    },
    isCharged() {
      return charged;
    },
    absorb() {
      if (!charged) return false;
      charged = false;
      return true;
    },
    update(delta, eye) {
      if (!available) return;
      time += delta;
      battery.position.y = 0.45 + Math.sin(time * 3.2) * 0.065;
      battery.rotation.y = time * 1.35;
      if (!charged && eye.y - EYE_HEIGHT < 0.76
        && Math.hypot(eye.x - pickup.position.x, eye.z - pickup.position.z) < PICKUP_RADIUS) {
        charged = true;
        available = false;
        pickup.visible = false;
      }
    },
  };
}
