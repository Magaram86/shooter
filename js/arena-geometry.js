import * as THREE from 'three';

const cube = new THREE.BoxGeometry(1, 1, 1);

export function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.79, ...options });
}

export function box(parent, surface, size, position, castsShadow = false) {
  const mesh = new THREE.Mesh(cube, surface);
  mesh.scale.set(...size);
  mesh.position.set(...position);
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function textTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function addSign(parent, text, caption, position, width, height, color = '#ffbd70') {
  const texture = textTexture(512, 192, (context) => {
    context.fillStyle = '#172423';
    context.fillRect(0, 0, 512, 192);
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.strokeRect(7, 7, 498, 178);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.font = 'bold 76px monospace';
    context.fillText(text, 256, 91);
    context.font = '26px monospace';
    context.fillText(caption, 256, 147);
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.32,
      roughness: 0.85,
    }),
  );
  sign.position.set(...position);
  parent.add(sign);
}

export function addFloor(scene, width, length, { color = 0x788681, tile = '#676e69' } = {}) {
  const texture = textTexture(256, 256, (context) => {
    context.fillStyle = tile;
    context.fillRect(0, 0, 256, 256);
    let seed = 19;
    for (let i = 0; i < 2600; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = seed & 255;
      const y = (seed >>> 8) & 255;
      context.fillStyle = i % 2 ? '#20221d38' : '#cdd2c935';
      context.fillRect(x, y, 1 + (seed >>> 24) % 4, 1);
    }
    context.strokeStyle = '#252d2b88';
    context.lineWidth = 3;
    context.strokeRect(0, 0, 256, 256);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(width / 4, length / 4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    material(color, { map: texture, roughness: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
}
