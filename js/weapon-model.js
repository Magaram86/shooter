import * as THREE from 'three';

import { createWeaponMaterials } from './weapon-materials.js';
import { addOptic } from './weapon-optic.js';

function smoothBevels(geometry) {
  const { position, normal } = geometry.attributes;
  const groups = new Map();
  for (let i = 0; i < position.count; i += 1) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)]
      .map(value => Math.round(value * 100000)).join(',');
    let group = groups.get(key);
    if (!group) {
      group = { indices: [], normals: [] };
      groups.set(key, group);
    }

    const direction = new THREE.Vector3().fromBufferAttribute(normal, i);
    group.indices.push({ index: i, direction });
    if (!group.normals.some(candidate => candidate.dot(direction) > 0.999)) {
      group.normals.push(direction);
    }
  }

  const average = new THREE.Vector3();
  for (const { indices, normals } of groups.values()) {
    for (const { index, direction } of indices) {
      average.set(0, 0, 0);
      for (const candidate of normals) {
        if (candidate.dot(direction) > 0.54) average.add(candidate);
      }
      average.normalize();
      normal.setXYZ(index, average.x, average.y, average.z);
    }
  }
}

function silhouette(parent, material, outline, width, bevel) {
  const shape = new THREE.Shape();
  for (const [index, point] of outline.entries()) {
    if (index === 0) shape.moveTo(...point);
    else if (point.length === 2) shape.lineTo(...point);
    else shape.bezierCurveTo(...point);
  }
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 16,
    steps: 1,
  });

  if (material.map || material.roughnessMap) {
    // Keep fine grain consistent along each panel.
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, (positions.getX(i) - min.x) / (max.x - min.x), (positions.getY(i) - min.y) / (max.y - min.y));
    }
  }

  smoothBevels(geometry);
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(Math.PI / 2);
  const piece = new THREE.Mesh(geometry, material);
  parent.add(piece);
  return piece;
}

function box(parent, material, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function roundPart(parent, material, radius, length, position, axis = 'length') {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 32);
  if (axis === 'length') geometry.rotateX(Math.PI / 2);
  else geometry.rotateZ(Math.PI / 2);
  const part = new THREE.Mesh(geometry, material);
  part.position.set(...position);
  parent.add(part);
}

export function buildModel(scene) {
  const model = new THREE.Group();
  scene.add(model);

  const surfaces = createWeaponMaterials(scene);
  const { steel, black, edges, wood } = surfaces;

  // Longitudinal profiles are in display space and serve only to shape the view model.
  silhouette(model, steel, [
    [-0.19, -0.056], [0.175, -0.056], [0.228, -0.025], [0.226, 0.043],
    [-0.144, 0.043], [-0.206, 0.014],
  ], 0.086, 0.008);
  silhouette(model, black, [
    [-0.193, 0.027], [-0.178, 0.074, -0.131, 0.078, -0.09, 0.077],
    [0.137, 0.077], [0.173, 0.077, 0.199, 0.068, 0.206, 0.042],
    [0.2, 0.035], [-0.193, 0.035],
  ], 0.073, 0.008);

  silhouette(model, wood, [
    [-0.48, -0.139], [-0.377, -0.132], [-0.31, -0.114, -0.278, -0.064, -0.213, -0.05],
    [-0.185, -0.041], [-0.195, 0.021], [-0.469, 0.005], [-0.491, -0.029],
  ], 0.074, 0.012);
  silhouette(model, wood, [
    [-0.155, -0.051], [-0.059, -0.053], [-0.106, -0.208],
    [-0.119, -0.225, -0.182, -0.219, -0.214, -0.198],
  ], 0.055, 0.01);
  silhouette(model, wood, [
    [0.21, -0.043], [0.265, -0.059], [0.44, -0.041], [0.474, -0.016],
    [0.456, 0.037], [0.241, 0.039], [0.209, 0.006],
  ], 0.08, 0.012);
  silhouette(model, wood, [
    [0.242, 0.04], [0.259, 0.071], [0.442, 0.074], [0.472, 0.053], [0.454, 0.03],
  ], 0.059, 0.008);

  silhouette(model, steel, [
    [0.03, -0.04], [0.151, -0.04], [0.152, -0.118, 0.188, -0.2, 0.23, -0.263],
    [0.193, -0.299], [0.167, -0.313], [0.095, -0.258, 0.042, -0.152, 0.03, -0.04],
  ], 0.059, 0.009);
  for (const side of [-1, 1]) {
    const ridge = silhouette(model, black, [
      [0.062, -0.08], [0.08, -0.086], [0.105, -0.173, 0.131, -0.231, 0.19, -0.275],
      [0.172, -0.282], [0.127, -0.243, 0.086, -0.176, 0.062, -0.08],
    ], 0.004, 0.002);
    ridge.position.x = side * 0.037;
    const seam = silhouette(model, black, [
      [-0.168, 0.034], [0.14, 0.034], [0.161, 0.027], [-0.154, 0.026],
    ], 0.004, 0.0015);
    seam.position.x = side * 0.043;
    const plate = silhouette(model, black, [
      [-0.109, -0.035], [0.066, -0.035], [0.09, -0.019], [-0.09, -0.019],
    ], 0.003, 0.003);
    plate.position.x = side * 0.045;
    for (const offset of [-0.143, -0.095, 0.13, 0.191]) {
      roundPart(model, edges, 0.0055, 0.004, [side * 0.049, -0.019, -offset], 'crosswise');
    }
    box(model, steel, [0.016, 0.041, 0.059], [side * 0.022, 0.074, -0.663]);
  }

  roundPart(model, black, 0.014, 0.36, [0, 0.008, -0.614]);
  roundPart(model, steel, 0.022, 0.058, [0, 0.008, -0.773]);
  roundPart(model, steel, 0.024, 0.035, [0, 0.021, -0.48]);
  roundPart(model, black, 0.01, 0.088, [0, 0.039, -0.499]);
  roundPart(model, black, 0.008, 0.025, [0, 0.008, -0.797]);
  box(model, steel, [0.054, 0.065, 0.028], [0, 0.041, -0.663]);
  box(model, edges, [0.011, 0.027, 0.014], [0, 0.087, -0.663]);
  const dot = addOptic(model, surfaces, box, roundPart);

  const flash = new THREE.Group();
  flash.name = 'muzzle-flash';
  flash.position.set(0, 0.008, -0.814);
  const glow = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.10, 0),
    new THREE.MeshBasicMaterial({ color: 0xffae59 }),
  );
  glow.scale.set(0.7, 0.55, 1.7);
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.075, 0),
    new THREE.MeshBasicMaterial({ color: 0xffefd0 }),
  );
  core.scale.set(0.62, 0.48, 1.9);
  core.position.z = -0.073;
  flash.add(glow, core);
  flash.visible = false;
  model.add(flash);

  const key = new THREE.DirectionalLight(0xffe6cc, 2.0);
  key.position.set(-2, 4, 3);
  const fill = new THREE.DirectionalLight(0x9ec9cf, 0.65);
  fill.position.set(0, 1, -3);
  scene.add(key, fill, new THREE.HemisphereLight(0xc8f1ec, 0x526776, 0.95));

  return { model, flash, dot };
}
