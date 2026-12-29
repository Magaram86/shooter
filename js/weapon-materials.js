import * as THREE from 'three';

function canvasTexture(width, height, paint, colorSpace = THREE.SRGBColorSpace) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 4;
  return texture;
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function woodGrain() {
  return canvasTexture(1024, 256, (context) => {
    const random = seededRandom(127);
    const stain = context.createLinearGradient(0, 0, 0, 256);
    stain.addColorStop(0, '#553320');
    stain.addColorStop(0.27, '#75482e');
    stain.addColorStop(0.72, '#683b25');
    stain.addColorStop(1, '#4d3021');
    context.fillStyle = stain;
    context.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 390; i += 1) {
      const y = random() * 256;
      const length = 200 + random() * 1024;
      const start = random() * 1024 - 300;
      const bend = 5 + random() * 28;
      const knot = Math.sin(y / 26) * 11;
      context.beginPath();
      context.moveTo(start, y);
      context.bezierCurveTo(start + length * 0.35, y + bend + knot,
        start + length * 0.65, y - bend * 0.5, start + length, y + knot);
      context.strokeStyle = i % 4 === 0 ? '#d2996740' : '#2c1a173e';
      context.lineWidth = 0.45 + random() ** 3 * 2.4;
      context.stroke();
    }
  });
}

function metalGrain() {
  return canvasTexture(512, 512, (context) => {
    const random = seededRandom(81);
    const pixels = context.createImageData(512, 512);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shade = 173 + random() * 62;
      pixels.data[i] = shade;
      pixels.data[i + 1] = shade;
      pixels.data[i + 2] = shade;
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    for (let i = 0; i < 360; i += 1) {
      const x = random() * 512;
      const y = random() * 512;
      context.fillStyle = i % 2 === 0 ? '#ffffff28' : '#22222224';
      context.fillRect(x, y, 4 + random() * 70, 0.4 + random() * 0.8);
    }
  }, THREE.NoColorSpace);
}

export function createWeaponMaterials(scene) {
  const environment = canvasTexture(512, 256, (context) => {
    const ambient = context.createLinearGradient(0, 0, 0, 256);
    ambient.addColorStop(0, '#53656d');
    ambient.addColorStop(0.35, '#485458');
    ambient.addColorStop(0.52, '#2f3b39');
    ambient.addColorStop(1, '#151c1c');
    context.fillStyle = ambient;
    context.fillRect(0, 0, 512, 256);
    const lights = [
      [75, 43, 82, '#e8d1b3'],
      [330, 66, 65, '#95b6c3'],
      [485, 102, 39, '#c78d60'],
    ];
    for (const [x, y, size, color] of lights) {
      const panel = context.createRadialGradient(x, y, size * 0.08, x, y, size);
      panel.addColorStop(0, color);
      panel.addColorStop(1, color + '00');
      context.fillStyle = panel;
      context.fillRect(x - size, y - size, size * 2, size * 2);
    }
  });
  environment.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = environment;
  scene.environmentIntensity = 0.73;

  const roughnessMap = metalGrain();
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0x4c5556, metalness: 0.76, roughness: 0.56, roughnessMap }),
    black: new THREE.MeshStandardMaterial({ color: 0x272d2e, metalness: 0.52, roughness: 0.64, roughnessMap }),
    edges: new THREE.MeshStandardMaterial({ color: 0x626765, metalness: 0.74, roughness: 0.53, roughnessMap }),
    wood: new THREE.MeshPhysicalMaterial({
      color: 0xc3aa98, map: woodGrain(), roughness: 0.54, clearcoat: 0.24, clearcoatRoughness: 0.52,
    }),
  };
}
