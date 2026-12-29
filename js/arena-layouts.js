import * as THREE from 'three';
import { addFloor, addSign, box, material, textTexture } from './arena-geometry.js';

function boundary({ scenery, addSolid, bounds }, wall, height, collisionHeight = height) {
  const { width, length } = bounds;
  for (const sign of [-1, 1]) {
    const x = sign * width / 2;
    const z = sign * length / 2;
    addSolid(x, 0, 0, 0.6, collisionHeight, length + 0.6);
    addSolid(0, 0, z, width + 0.6, collisionHeight, 0.6);
    box(scenery, wall, [0.6, height, length + 0.6], [x, height / 2, 0], true);
    box(scenery, wall, [width + 0.6, height, 0.6], [0, height / 2, z], true);
  }
}

function obstacle({ scenery, addSolid }, surface, x, z, width, height, depth, base = 0) {
  addSolid(x, base, z, width, height, depth);
  return box(scenery, surface, [width, height, depth], [x, base + height / 2, z], true);
}

function sunlight(lighting) {
  lighting.add(new THREE.HemisphereLight(0xe4f6ff, 0xb9a47e, 1.65));
  const sun = new THREE.DirectionalLight(0xffe6be, 2.5);
  sun.position.set(-25, 30, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 34, bottom: -34, near: 0.5, far: 95 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.032;
  lighting.add(sun);
}

function daySky() {
  const sky = textTexture(1024, 512, context => {
    const gradient = context.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#4e87b8');
    gradient.addColorStop(0.31, '#80b9df');
    gradient.addColorStop(0.53, '#d3e1df');
    gradient.addColorStop(1, '#beac8f');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1024, 512);

    for (const [x, y, width, height] of [
      [75, 186, 128, 10], [194, 214, 116, 9], [312, 163, 138, 13],
      [500, 198, 157, 12], [687, 181, 133, 16], [841, 212, 160, 9], [997, 167, 107, 12],
    ]) {
      context.save();
      context.translate(x, y);
      context.scale(width, height);
      const mist = context.createRadialGradient(0, 0, 0.06, 0, 0, 1);
      mist.addColorStop(0, '#eff3e9a1');
      mist.addColorStop(0.42, '#f3f5ea65');
      mist.addColorStop(1, '#f3f5ea00');
      context.fillStyle = mist;
      context.fillRect(-1, -1, 2, 2);
      context.restore();
    }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  return sky;
}

export function buildDayYard(world) {
  const { scenery, lighting, bounds } = world;
  const concrete = material(0xcfb695);
  const mortar = material(0x9c8062);
  const cover = material(0xb9ab93);
  const steel = material(0x4c5c5b, { metalness: 0.32 });
  const teal = material(0x3c7f7f, { metalness: 0.21 });
  const terracotta = material(0xaa654e);
  const paint = material(0xb77633);
  const stripe = material(0xebe4cd);
  addFloor(scenery, bounds.width, bounds.length, { color: 0xbca888, tile: '#b2a389' });
  boundary(world, concrete, 4.7, 9);
  sunlight(lighting);

  for (const x of [-21.9, 21.9]) {
    for (const y of [5.08, 5.55]) box(scenery, steel, [0.07, 0.07, 52], [x, y, 0]);
    for (let z = -25; z <= 26; z += 5) box(scenery, steel, [0.11, 0.92, 0.11], [x, 5.10, z]);
  }
  for (const z of [-25.9, 25.9]) {
    for (const y of [5.08, 5.55]) box(scenery, steel, [44, 0.07, 0.07], [0, y, z]);
    for (let x = -21; x <= 22; x += 6) box(scenery, steel, [0.11, 0.92, 0.11], [x, 5.10, z]);
  }

  for (let x = -20; x <= 20; x += 8) {
    box(scenery, mortar, [0.32, 4.7, 0.12], [x, 2.35, -25.67]);
  }
  for (const x of [-21.68, 21.68]) {
    for (let z = -23; z <= 23; z += 7.6) {
      box(scenery, mortar, [0.10, 4.7, 0.30], [x, 2.35, z]);
    }
  }
  obstacle(world, steel, -5, -25.37, 10.5, 3.6, 0.35);
  for (let y = 0.18; y < 3.6; y += 0.25) {
    box(scenery, mortar, [10.5, 0.028, 0.055], [-5, y, -25.17]);
  }
  addSign(scenery, 'ДВОР 12', 'ДНЕВНАЯ ПЛОЩАДКА', [-5, 4.22, -25.67], 3.9, 1.05, '#e8d6a8');

  for (const [x, z, width, height, depth] of [
    [-4, 9.5, 6, 1.1, 1.2], [6.5, 6.5, 5, 1.25, 1.25], [-8, -4.5, 4.5, 1.28, 1.3],
    [5.5, -7, 1.45, 1.45, 5], [-2.8, -16.3, 5.7, 1.1, 1.25], [14, -2, 4, 1.05, 1.4],
  ]) {
    obstacle(world, cover, x, z, width, height, depth);
    box(scenery, paint, [width * 0.83, 0.16, 0.018], [x, height * 0.76, z + depth / 2 + 0.01]);
  }
  for (const [x, z, size, surface] of [
    [-14, 11, 2.5, terracotta], [-15.5, -3, 3.2, teal], [9, -15.7, 2.2, terracotta],
    [13.5, 13, 2.4, teal], [15.5, -12, 3.1, steel], [-13, -16.5, 2.4, steel],
  ]) {
    obstacle(world, surface, x, z, size, size * 0.83, size);
    for (const side of [-1, 1]) {
      box(scenery, steel, [0.13, size * 0.82, 0.055], [x + side * size * 0.43, size * 0.415, z + size / 2]);
    }
  }

  for (const x of [9.5, 17.5]) {
    for (const z of [-18.8, -8.8]) {
      obstacle(world, steel, x, z, 0.39, 5.1, 0.39);
      box(scenery, paint, [0.40, 0.45, 0.40], [x, 0.56, z]);
    }
  }
  obstacle(world, teal, 13.5, -13.8, 8.6, 0.24, 10.8, 5.1);
  for (let x = 9.6; x <= 17.5; x += 0.83) {
    box(scenery, steel, [0.09, 0.1, 10.8], [x, 5.08, -13.8]);
  }
  for (let z = -22; z < 22; z += 4) {
    for (const x of [-11.2, 0.5, 11.2]) {
      box(scenery, stripe, [0.085, 0.012, 1.45], [x, 0.007, z]);
    }
  }

  const silo = new THREE.CylinderGeometry(1, 1, 1, 24);
  for (const [x, z, radius, height] of [
    [-19, -31, 2.1, 8.4], [-13.9, -33.5, 2.5, 10.8], [9.5, -36, 3.6, 11.5], [19, -40, 3.4, 14],
  ]) {
    const tower = new THREE.Mesh(silo, radius < 3 ? steel : concrete);
    tower.scale.set(radius, height, radius);
    tower.position.set(x, height / 2, z);
    scenery.add(tower);
    const rim = new THREE.Mesh(silo, steel);
    rim.scale.set(radius * 1.025, 0.17, radius * 1.025);
    rim.position.set(x, height - 0.28, z);
    scenery.add(rim);
  }

  return daySky();
}

function labLighting(lighting, fixture) {
  lighting.add(new THREE.HemisphereLight(0xe5f8ff, 0x9eb7ba, 2.4));
  for (const z of [-13, 9]) {
    const light = new THREE.DirectionalLight(0xe2f8ff, 1.18);
    light.position.set(z > 0 ? 9 : -12, 9, z);
    light.target.position.set(z > 0 ? -7 : 6, 0, z - 7);
    if (z > 0) {
      light.castShadow = true;
      Object.assign(light.shadow.camera, { left: -32, right: 32, top: 31, bottom: -31, near: 0.5, far: 66 });
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.normalBias = 0.035;
    }
    lighting.add(light, light.target);
  }
  for (const x of [-12, 0, 12]) {
    for (const z of [-19, -7, 5, 17]) {
      box(lighting, fixture, [1.06, 0.12, 8.3], [x, 7.11, z]);
    }
  }
}

export function buildLab(world) {
  const { scenery, lighting, bounds, addSolid } = world;
  const ceramic = material(0xc4d1d1);
  const metal = material(0x42565d, { metalness: 0.32 });
  const equipment = material(0x69848a, { metalness: 0.26 });
  const accent = material(0x477f84);
  const amber = material(0xa96344);
  const fixture = material(0xd6f3ff, { emissive: 0xadf1ff, emissiveIntensity: 1.5 });
  const strip = material(0x66b2b3, { emissive: 0x499592, emissiveIntensity: 0.55 });
  const display = material(0x295363, { emissive: 0x133b47, emissiveIntensity: 0.4 });

  addFloor(scenery, bounds.width, bounds.length, { color: 0xa2b4ba, tile: '#96a9b0' });
  boundary(world, ceramic, 7.4);
  box(scenery, ceramic, [44, 0.25, 52], [0, 7.47, 0]);
  addSolid(0, 7.345, 0, 44, 0.25, 52);

  for (const x of [-21.62, 21.62]) {
    box(scenery, accent, [0.12, 0.94, 51], [x, 0.47, 0]);
    for (let z = -21; z <= 21; z += 7) {
      box(scenery, metal, [0.11, 6.2, 0.14], [x, 3.1, z]);
      box(scenery, strip, [0.09, 0.055, 5.1], [x, 5.95, z + 1.1]);
    }
  }
  for (const x of [-13, 0, 13]) {
    obstacle(world, metal, x, -25.42, 8.7, 4.6, 0.26);
    box(scenery, ceramic, [7.6, 4.1, 0.10], [x, 2.08, -25.26]);
    box(scenery, display, [4.8, 1.39, 0.035], [x, 2.34, -25.20]);
    box(scenery, strip, [5.3, 0.10, 0.035], [x, 3.43, -25.20]);
  }
  addSign(scenery, 'МОДУЛЬ 03', 'ЛАБОРАТОРИЯ', [0, 5.56, -25.67], 4.8, 1.5, '#a7eeee');

  for (const [x, z, width, height, depth, surface] of [
    [-8, 9, 6.6, 2.05, 1.1, accent], [8, 4, 6.8, 2.05, 1.1, accent],
    [-7, -4.7, 1.35, 2.05, 6.1, accent], [7, -9.5, 1.35, 2.05, 5.4, accent],
    [-10, -14, 6.2, 1.32, 2.25, ceramic], [10, -15.8, 5.8, 1.42, 2.0, ceramic],
    [15, 13.4, 3.5, 1.42, 2.65, equipment], [-16, 1, 3.5, 1.42, 2.65, equipment],
  ]) {
    obstacle(world, surface, x, z, width, height, depth);
    box(scenery, ceramic, [width + 0.06, 0.11, depth + 0.06], [x, height - 0.05, z]);
    box(scenery, metal, [width + 0.038, 0.21, depth + 0.038], [x, 0.10, z]);
  }

  for (const x of [-2.45, 2.45]) {
    const z = -10.8;
    obstacle(world, equipment, x, z, 2.45, 3.1, 3.5);
    box(scenery, ceramic, [2.50, 0.18, 3.56], [x, 3.02, z]);
    box(scenery, display, [1.85, 1.55, 0.08], [x, 1.88, z + 1.75]);
    for (const offset of [-0.38, 0, 0.38]) {
      box(scenery, strip, [1.43, 0.048, 0.08], [x, 1.88 + offset, z + 1.78]);
    }
  }
  for (const x of [-3.35, 3.35]) {
    box(scenery, accent, [0.095, 0.012, 42], [x, 0.006, -2]);
    for (const z of [-20, -7, 6, 19]) {
      box(scenery, amber, [0.62, 0.012, 0.09], [x, 0.007, z]);
    }
  }
  labLighting(lighting, fixture);
}
