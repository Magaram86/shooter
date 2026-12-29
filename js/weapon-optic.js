import * as THREE from 'three';

export const OPTIC_HEIGHT = 0.169;
const WINDOW_HALF_WIDTH = 0.0585;
const WINDOW_HALF_HEIGHT = 0.0538;
const WINDOW_CORNER = 0.011;

function screen(shape, halfWidth, halfHeight, corner) {
  shape.moveTo(-halfWidth + corner, -halfHeight);
  shape.lineTo(halfWidth - corner, -halfHeight);
  shape.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + corner);
  shape.lineTo(halfWidth, halfHeight - corner);
  shape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - corner, halfHeight);
  shape.lineTo(-halfWidth + corner, halfHeight);
  shape.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - corner);
  shape.lineTo(-halfWidth, -halfHeight + corner);
  shape.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + corner, -halfHeight);
  return shape;
}

export function addOptic(model, { black, edges }, box, roundPart) {
  const optic = new THREE.Group();
  optic.position.set(0, OPTIC_HEIGHT, -0.104);
  model.add(optic);

  const frame = screen(new THREE.Shape(), 0.064, 0.060, 0.016);
  frame.holes.push(screen(new THREE.Path(), WINDOW_HALF_WIDTH, WINDOW_HALF_HEIGHT, WINDOW_CORNER));
  const frameMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, {
    depth: 0.026, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 10,
  }), black);
  frameMesh.position.z = -0.020;
  optic.add(frameMesh);

  box(optic, black, [0.102, 0.030, 0.106], [0, -0.072, -0.025]);
  box(optic, edges, [0.084, 0.012, 0.104], [0, -0.087, -0.01]);
  for (const side of [-1, 1]) {
    roundPart(optic, edges, 0.011, 0.008, [side * 0.055, -0.062, -0.004], 'crosswise');
  }

  const glassHalfSize = new THREE.Vector2(WINDOW_HALF_WIDTH + 0.0008, WINDOW_HALF_HEIGHT + 0.0008);
  const glass = new THREE.Mesh(
    new THREE.ShapeGeometry(screen(new THREE.Shape(), glassHalfSize.x, glassHalfSize.y, WINDOW_CORNER), 12),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { dotStrength: { value: 0 }, glassHalfSize: { value: glassHalfSize } },
      vertexShader: `
        uniform vec2 glassHalfSize;
        varying vec4 clip;
        varying vec2 lens;
        void main() {
          lens = position.xy / glassHalfSize;
          clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = clip;
        }
      `,
      fragmentShader: `
        uniform float dotStrength;
        varying vec4 clip;
        varying vec2 lens;
        void main() {
          vec2 centered = clip.xy / clip.w;
          // The projected dot follows the camera ray, while the housing can recoil.
          vec2 pixels = centered / max(fwidth(centered), vec2(0.00001));
          float pixelDistance = length(pixels);
          float core = 1.0 - smoothstep(1.45, 2.45, pixelDistance);
          float glow = (1.0 - smoothstep(1.5, 6.0, pixelDistance)) * 0.52;
          float red = max(core, glow) * dotStrength;
          float edge = smoothstep(0.84, 1.0, max(abs(lens.x), abs(lens.y)));
          float glare = (1.0 - smoothstep(0.01, 0.28, abs(lens.x + lens.y * 1.65 + 0.6))) * 0.09;
          vec3 tint = mix(vec3(0.20, 0.49, 0.51), vec3(0.52, 0.68, 0.66), glare);
          vec3 light = mix(vec3(1.0, 0.13, 0.055), vec3(1.0, 0.54, 0.34), core);
          gl_FragColor = vec4(mix(tint, light, red), max(red, 0.035 + edge * 0.10 + glare));
        }
      `,
    }),
  );
  glass.position.z = 0.004;
  optic.add(glass);

  return glass.material.uniforms.dotStrength;
}
