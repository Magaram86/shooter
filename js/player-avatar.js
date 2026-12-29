import * as THREE from 'three';

const JOINT = new THREE.SphereGeometry(1, 20, 14);
const PIN = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2);
const STRUT = new THREE.CylinderGeometry(0.0105, 0.0105, 1, 10);
const UP = new THREE.Vector3(0, 1, 0);

// Build a smooth shell from elliptical cross-sections along its height.
function shellGeometry(rings, segments = 28) {
  const vertices = [];
  const indices = [];
  for (const [height, width, depth, centerZ = 0] of rings) {
    for (let side = 0; side < segments; side += 1) {
      const angle = side / segments * 2 * Math.PI;
      vertices.push(width * Math.cos(angle), height, centerZ + depth * Math.sin(angle));
    }
  }

  for (let row = 0; row < rings.length - 1; row += 1) {
    for (let side = 0; side < segments; side += 1) {
      const index = row * segments + side;
      const next = row * segments + (side + 1) % segments;
      indices.push(index, index + segments, next, next, index + segments, next + segments);
    }
  }

  const bottom = vertices.length / 3;
  const top = bottom + 1;
  vertices.push(0, rings[0][0], rings[0][3] ?? 0);
  vertices.push(0, rings.at(-1)[0], rings.at(-1)[3] ?? 0);
  const last = (rings.length - 1) * segments;
  for (let side = 0; side < segments; side += 1) {
    const next = (side + 1) % segments;
    indices.push(bottom, side, next, top, last + next, last + side);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mesh(parent, material, geometry, position, scale = [1, 1, 1]) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(...position);
  piece.scale.set(...scale);
  piece.receiveShadow = true;
  parent.add(piece);
  return piece;
}

function shell(parent, material, rings, position = [0, 0, 0]) {
  return mesh(parent, material, shellGeometry(rings), position);
}

function ball(parent, material, position, scale) {
  return mesh(parent, material, JOINT, position, scale);
}

function segment(parent, material, from, to, geometry) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const axis = end.clone().sub(start);
  const piece = mesh(parent, material, geometry, start.lerp(end, 0.5).toArray());
  piece.scale.y = axis.length();
  piece.quaternion.setFromUnitVectors(UP, axis.normalize());
  return piece;
}

const ARM_SHELL = shellGeometry([
  [-0.5, 0.052, 0.049], [-0.43, 0.068, 0.061], [-0.2, 0.079, 0.073],
  [0.09, 0.071, 0.065], [0.35, 0.052, 0.053], [0.49, 0.038, 0.036],
]);

export function createPlayerAvatar(root) {
  const armor = new THREE.MeshPhysicalMaterial({
    color: 0x7d8c91, roughness: 0.49, metalness: 0.51, clearcoat: 0.16, clearcoatRoughness: 0.59,
  });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x303a40, roughness: 0.73, metalness: 0.33 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x9ca5a6, roughness: 0.44, metalness: 0.72 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xba623a, roughness: 0.53, metalness: 0.38 });
  const visor = new THREE.MeshPhysicalMaterial({ color: 0x122831, roughness: 0.25, metalness: 0.42, clearcoat: 0.7 });
  const signal = new THREE.MeshStandardMaterial({
    color: 0xb7e8e7, emissive: 0x41bdb4, emissiveIntensity: 1.2, roughness: 0.45,
  });

  shell(root, graphite, [
    [0.74, 0.12, 0.079], [0.78, 0.167, 0.108], [0.86, 0.172, 0.117], [0.92, 0.13, 0.097],
  ]);
  shell(root, armor, [
    [0.79, 0.111, 0.052, 0.067], [0.82, 0.154, 0.067, 0.09],
    [0.88, 0.131, 0.066, 0.092], [0.9, 0.087, 0.037, 0.072],
  ]);

  const upper = new THREE.Group();
  upper.position.y = 1.23;
  root.add(upper);
  shell(upper, graphite, [
    [-0.34, 0.11, 0.089], [-0.25, 0.126, 0.104], [-0.12, 0.17, 0.12], [0, 0.18, 0.119],
  ]);
  shell(upper, armor, [
    [-0.25, 0.132, 0.083], [-0.19, 0.147, 0.102], [-0.09, 0.21, 0.12, -0.006],
    [0.03, 0.234, 0.14, -0.015], [0.12, 0.218, 0.114],
    [0.18, 0.153, 0.093], [0.208, 0.076, 0.064],
  ]);

  // A segmented back assembly follows the tapered chest instead of sitting on top as a box.
  for (const side of [-1, 1]) {
    const back = shell(upper, graphite, [
      [-0.155, 0.034, 0.027], [-0.095, 0.062, 0.058], [0.025, 0.078, 0.065, 0.01],
      [0.087, 0.065, 0.050, 0.003], [0.13, 0.039, 0.029, -0.01],
    ], [side * 0.096, 0.008, 0.102]);
    back.rotation.z = side * -0.10;
    const vent = ball(upper, copper, [side * 0.112, 0.004, 0.171], [0.055, 0.013, 0.012]);
    vent.rotation.z = side * 0.17;
    ball(upper, alloy, [side * 0.133, 0.105, 0.137], [0.019, 0.019, 0.011]);
  }
  for (const y of [-0.118, -0.078, -0.038, 0.002, 0.042]) {
    ball(upper, alloy, [0, y, 0.14 + (y + 0.118) * 0.09], [0.025, 0.009, 0.017]);
  }
  ball(upper, signal, [0, 0.094, 0.148], [0.029, 0.010, 0.013]);

  ball(upper, graphite, [0, 0.23, 0], [0.075, 0.080, 0.071]);
  const head = new THREE.Group();
  head.position.y = 0.25;
  upper.add(head);
  shell(head, armor, [
    [0.011, 0.036, 0.051, -0.013], [0.043, 0.066, 0.079, -0.016],
    [0.091, 0.101, 0.104, -0.016], [0.153, 0.117, 0.115, -0.008],
    [0.216, 0.103, 0.102, 0.003], [0.252, 0.073, 0.077, 0.01],
    [0.27, 0.029, 0.033, 0.009],
  ]);
  shell(head, visor, [
    [0.081, 0.051, 0.024], [0.119, 0.091, 0.038],
    [0.169, 0.099, 0.043], [0.20, 0.079, 0.023],
  ], [0, 0, -0.095]);
  for (const side of [-1, 1]) {
    mesh(head, graphite, PIN, [side * 0.11, 0.142, 0.005], [0.029, 0.046, 0.046]);
    mesh(head, alloy, PIN, [side * 0.126, 0.142, 0.005], [0.012, 0.028, 0.028]);
    const eye = ball(head, signal, [side * 0.047, 0.158, -0.132], [0.034, 0.010, 0.013]);
    eye.rotation.y = side * 0.36;
  }
  ball(head, signal, [0, 0.153, 0.11], [0.045, 0.008, 0.014]);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.223, 0.075, -0.35);
  upper.add(weaponMount);

  const legs = [];
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.224, 0.093, -0.008];
    const elbow = side > 0 ? [0.322, -0.166, -0.094] : [-0.218, -0.089, -0.242];
    const wrist = side > 0 ? [0.226, -0.035, -0.262] : [0.129, 0.049, -0.58];
    ball(upper, graphite, shoulder, [0.091, 0.105, 0.105]);
    const pauldron = shell(upper, armor, [
      [-0.080, 0.054, 0.066], [-0.049, 0.084, 0.099], [0.009, 0.096, 0.11, 0.005],
      [0.052, 0.074, 0.091, 0.013], [0.075, 0.035, 0.059, 0.006],
    ], [side * 0.246, 0.131, 0.015]);
    pauldron.rotation.z = -side * 0.36;
    ball(upper, copper, [side * 0.265, 0.149, 0.117], [0.046, 0.011, 0.012]);
    segment(upper, armor, elbow, shoulder, ARM_SHELL);
    ball(upper, graphite, elbow, [0.069, 0.071, 0.067]);
    mesh(upper, alloy, PIN, [elbow[0] + side * 0.047, elbow[1], elbow[2]], [0.028, 0.033, 0.033]);
    segment(upper, armor, wrist, elbow, ARM_SHELL);
    ball(upper, graphite, wrist, [0.053, 0.057, 0.057]);
    const grip = [wrist[0] + (side < 0 ? 0.052 : 0), wrist[1] + 0.009, wrist[2] - 0.024];
    ball(upper, armor, grip, [0.044, 0.059, 0.039]);
    for (const offset of [-0.021, 0.002, 0.023]) {
      ball(upper, graphite, [grip[0] + offset, grip[1] + 0.012, grip[2] - 0.027], [0.010, 0.034, 0.014]);
    }

    const leg = new THREE.Group();
    leg.position.set(side * 0.123, 0.79, 0);
    root.add(leg);
    ball(leg, graphite, [0, 0, 0], [0.084, 0.094, 0.09]);
    shell(leg, armor, [
      [-0.35, 0.056, 0.068], [-0.285, 0.071, 0.081], [-0.15, 0.085, 0.093, -0.01],
      [-0.052, 0.086, 0.08], [0.01, 0.059, 0.06],
    ]);
    segment(leg, graphite, [side * 0.035, -0.085, 0.076], [side * 0.036, -0.27, 0.078], STRUT);
    const shin = new THREE.Group();
    shin.position.y = -0.35;
    leg.add(shin);
    ball(shin, graphite, [0, -0.005, 0], [0.064, 0.067, 0.061]);
    ball(shin, alloy, [0, -0.005, -0.049], [0.061, 0.056, 0.039]);
    shell(shin, armor, [
      [-0.35, 0.045, 0.052], [-0.295, 0.052, 0.066], [-0.16, 0.067, 0.085, 0.007],
      [-0.085, 0.068, 0.071], [-0.052, 0.048, 0.045],
    ]);
    segment(shin, graphite, [side * 0.036, -0.083, 0.064], [side * 0.024, -0.275, 0.055], STRUT);
    segment(shin, alloy, [side * 0.031, -0.15, 0.072], [side * 0.024, -0.266, 0.06], STRUT);
    const foot = new THREE.Group();
    foot.position.y = -0.365;
    shin.add(foot);
    ball(foot, graphite, [0, 0.014, 0.0], [0.055, 0.05, 0.069]);
    shell(foot, graphite, [
      [-0.073, 0.065, 0.119, -0.035], [-0.053, 0.068, 0.123, -0.035],
      [-0.019, 0.065, 0.111, -0.031], [0.018, 0.044, 0.079, -0.025],
    ]);
    ball(foot, armor, [0, -0.027, -0.097], [0.062, 0.023, 0.052]);
    legs.push({ leg, shin, foot });
  }

  return {
    upper, head, legs, weaponMount,
    setEnvironment(texture) {
      for (const material of [armor, graphite, alloy, copper, visor]) {
        material.envMap = texture;
        material.envMapIntensity = 0.57;
        material.needsUpdate = true;
      }
    },
  };
}
