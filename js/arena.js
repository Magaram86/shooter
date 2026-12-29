import * as THREE from 'three';
import { addFloor, addSign, box, material } from './arena-geometry.js';
import { buildDayYard, buildLab } from './arena-layouts.js';

const HALL_WIDTH = 44;
const HALL_LENGTH = 52;
const HALL_HEIGHT = 10;
function buildFloor(scene, palette) {
  addFloor(scene, HALL_WIDTH, HALL_LENGTH);

  for (const x of [-5.2, 5.2]) {
    box(scene, palette.paint, [0.1, 0.009, 40], [x, 0.006, -2]);
    for (let z = -20; z < 22; z += 5) {
      box(scene, palette.paint, [0.35, 0.009, 0.09], [x + Math.sign(x) * 0.28, 0.006, z]);
    }
  }

  for (let z = -18; z <= 22; z += 4) {
    box(scene, palette.floorMark, [0.11, 0.009, 1.45], [0, 0.006, z]);
  }
}

function buildHall(scene, palette, addSolid) {
  const wallHeight = HALL_HEIGHT;
  for (const side of [-1, 1]) {
    const x = side * HALL_WIDTH / 2;
    const z = side * HALL_LENGTH / 2;
    addSolid(x, 0, 0, 0.45, wallHeight, HALL_LENGTH);
    addSolid(0, 0, z, HALL_WIDTH, wallHeight, 0.45);
    box(scene, palette.wall, [0.45, wallHeight, HALL_LENGTH], [x, wallHeight / 2, 0]);
    box(scene, palette.wall, [HALL_WIDTH, wallHeight, 0.45], [0, wallHeight / 2, z]);
    box(scene, palette.steel, [0.48, 0.7, HALL_LENGTH], [x - side * 0.18, 0.35, 0]);
  }
  box(scene, palette.wall, [HALL_WIDTH, 0.4, HALL_LENGTH], [0, wallHeight + 0.15, 0]);

  for (let z = -24; z <= 24; z += 8) {
    for (const x of [-21.15, 21.15]) {
      addSolid(x, 0, z, 0.65, wallHeight, 0.66);
      box(scene, palette.steel, [0.65, wallHeight, 0.66], [x, wallHeight / 2, z], true);
    }
    box(scene, palette.steel, [43.5, 0.57, 0.52], [0, wallHeight - 0.55, z], true);
  }

  for (const x of [-12, 12]) {
    box(scene, palette.steel, [0.28, 0.25, 50], [x, wallHeight - 1, 0]);
  }

  for (const x of [-12, 0, 12]) {
    addSolid(x, 0, -25.35, 7.6, 6.1, 0.65);
    box(scene, palette.steel, [7.6, 6.1, 0.43], [x, 3.05, -25.55]);
    box(scene, palette.door, [6.8, 5.5, 0.48], [x, 2.75, -25.35]);
    for (let y = 0.3; y < 5.5; y += 0.38) {
      box(scene, palette.steel, [6.8, 0.06, 0.1], [x, y, -25.06]);
    }
    box(scene, palette.orange, [0.24, 5.9, 0.38], [x - 3.65, 2.95, -25.14]);
    box(scene, palette.orange, [0.24, 5.9, 0.38], [x + 3.65, 2.95, -25.14]);
  }
  addSign(scene, 'СЕКТОР 07', 'ГРУЗОВОЙ ТЕРМИНАЛ', [0, 7.4, -25.65], 7.2, 2.7);
}

function addContainer(scene, palette, { x, z, y = 0, rotation = 0, surface, label }) {
  const container = new THREE.Group();
  container.position.set(x, y, z);
  container.rotation.y = rotation;
  scene.add(container);

  box(container, surface, [3.05, 2.8, 8], [0, 1.4, 0], true);
  for (const side of [-1, 1]) {
    const wallX = side * 1.54;
    for (let ribZ = -3.64; ribZ < 3.7; ribZ += 0.43) {
      box(container, surface, [0.13, 2.5, 0.17], [wallX, 1.4, ribZ]);
    }
    for (const railY of [0.13, 2.67]) {
      box(container, palette.steel, [0.22, 0.16, 8.13], [wallX, railY, 0]);
    }
    for (const endZ of [-4, 4]) {
      box(container, palette.steel, [0.23, 2.8, 0.22], [wallX, 1.4, endZ]);
    }
    box(container, palette.steel, [0.085, 2.32, 0.09], [side * 0.6, 1.4, 4.1]);
  }

  box(container, palette.steel, [0.07, 2.54, 0.08], [0, 1.4, 4.09]);
  box(container, palette.orange, [0.3, 0.08, 0.09], [0.51, 1.05, 4.14]);
  addSign(container, label, 'КОНТЕЙНЕР', [0, 1.87, 4.06], 1.15, 0.43, '#d3ece1');
}

function addCrate(scene, palette, x, z, size, base = 0) {
  box(scene, palette.crate, [size, size, size], [x, base + size / 2, z], true);
  for (const side of [-1, 1]) {
    const edgeX = x + side * size * 0.43;
    const edgeZ = z + side * size * 0.43;
    box(scene, palette.steel, [0.12, size, size + 0.025], [edgeX, base + size / 2, z]);
    box(scene, palette.steel, [size + 0.025, size, 0.12], [x, base + size / 2, edgeZ]);
  }
  box(scene, palette.paint, [size * 0.5, 0.11, 0.016], [x, base + size * 0.7, z + size / 2 + 0.013]);
}

function addLight(scene, fixture, { position, target, color, intensity, shadow = false }) {
  const light = new THREE.SpotLight(color, intensity, 32, Math.PI / 3.2, 0.56);
  light.position.set(...position);
  light.target.position.set(...target);
  light.castShadow = shadow;
  if (shadow) {
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.near = 0.7;
    light.shadow.camera.far = 29;
    light.shadow.bias = -0.00015;
    light.shadow.normalBias = 0.04;
  }
  scene.add(light, light.target);
  box(scene, fixture, [2.4, 0.1, 0.22], position);
}

function buildLighting(scene, palette) {
  scene.add(new THREE.HemisphereLight(0xbadfdd, 0x4b5047, 1.5));
  addLight(scene, palette.cold, {
    position: [-8, 8.8, 12], target: [-3, 0, 5], color: 0xb2eee7, intensity: 270, shadow: true,
  });
  addLight(scene, palette.warm, {
    position: [8, 8.8, 6], target: [5, 0, 3], color: 0xffc284, intensity: 320, shadow: true,
  });
  addLight(scene, palette.cold, {
    position: [-8, 8.8, -9], target: [-8, 0, -13], color: 0x7dc7d4, intensity: 220,
  });
  addLight(scene, palette.warm, {
    position: [8, 8.8, -13], target: [1, 2, -22], color: 0xffab68, intensity: 240,
  });
  const fill = new THREE.PointLight(0x92ced5, 62, 24);
  fill.position.set(-7, 5, 20);
  scene.add(fill);
}

function buildStation({ scenery, lighting, addSolid }) {
  const palette = {
    wall: material(0x414f4d),
    steel: material(0x252e2c, { metalness: 0.28 }),
    door: material(0x30433f),
    orange: material(0xa74724),
    paint: material(0xd19a4d),
    floorMark: material(0x8c9d93),
    green: material(0x25685d, { metalness: 0.18, roughness: 0.55 }),
    brick: material(0x9a4936, { metalness: 0.18, roughness: 0.62 }),
    crate: material(0x786042),
    cold: material(0xc8f6ee, { emissive: 0x9bf2e4, emissiveIntensity: 2 }),
    warm: material(0xffcf8a, { emissive: 0xffb168, emissiveIntensity: 2 }),
  };

  buildFloor(scenery, palette);
  buildHall(scenery, palette, addSolid);
  buildLighting(lighting, palette);
  const containers = [
    { x: 10.1, z: 5.7, rotation: -0.14, surface: palette.green, label: 'N-07' },
    { x: 10.1, z: 5.7, y: 2.8, rotation: -0.14, surface: palette.brick, label: 'N-09' },
    { x: 15.4, z: -6, surface: palette.brick, label: 'N-12' },
    { x: 9.4, z: -15, rotation: 0.16, surface: palette.green, label: 'N-14' },
    { x: -12, z: -9.7, rotation: 0.13, surface: palette.green, label: 'N-03' },
    { x: -16, z: 6, surface: palette.brick, label: 'N-04' },
  ];
  for (const container of containers) {
    const { x, y = 0, z, rotation = 0 } = container;
    addSolid(x, y, z, 3.31, 2.8, 8.29, rotation);
    addContainer(scenery, palette, container);
  }

  const crates = [
    [-7, 5, 2.2], [-9.1, 4.7, 1.9], [-7.3, 4.7, 1.3, 2.2],
    [6.6, -6.9, 1.9], [7, -9, 1.5], [-5.4, -16, 2.5],
    [13.5, 13, 2.3], [15.7, 12.35, 1.75], [13.5, 13, 1.4, 2.3],
  ];
  for (const [x, z, size, base = 0] of crates) {
    addSolid(x, base, z, size + 0.025, size, size + 0.025);
    addCrate(scenery, palette, x, z, size, base);
  }
}

const layouts = {
  station: {
    build: buildStation, background: 0x101c1d, fog: 0x182b2d, density: 0.021, exposure: 1.15,
    spawn: { x: 0, y: 0, z: 17.5 },
    battery: { x: 0, z: 11.8 },
    preview: { position: [-11.5, 6.3, 19.5], target: [-0.5, 2.8, -6.5] },
  },
  yard: {
    build: buildDayYard, background: 0x9ec8df, fog: 0xabc8d5, density: 0.0105, exposure: 1.02,
    spawn: { x: 1.6, y: 0, z: 18.5 },
    battery: { x: 1.6, z: 12.7 },
    preview: { position: [-13, 6.5, 21], target: [0.8, 3.3, -9] },
  },
  lab: {
    build: buildLab, background: 0xa2ccd6, fog: 0x6a8b99, density: 0.012, exposure: 1.03,
    spawn: { x: -0.75, y: 0, z: 18.1 },
    battery: { x: -0.75, z: 12.4 },
    preview: { position: [-9.2, 4.7, 21.3], target: [0.1, 2.6, -8] },
  },
};

function createLayout(layout, bounds) {
  const scenery = new THREE.Group();
  const lighting = new THREE.Group();
  const solids = [];
  function addSolid(x, bottom, z, width, height, depth, rotation = 0) {
    solids.push({
      x, z, bottom, top: bottom + height,
      halfWidth: width / 2, halfDepth: depth / 2,
      cos: Math.cos(rotation), sin: Math.sin(rotation),
    });
  }
  const background = layout.build({ scenery, lighting, bounds, addSolid }) ?? new THREE.Color(layout.background);
  return { scenery, lighting, solids, background };
}

export function createArena(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const scenery = new THREE.Group();
  const lighting = new THREE.Group();
  scene.add(scenery, lighting);
  const bounds = { width: HALL_WIDTH, length: HALL_LENGTH };
  const solids = [];
  const spawn = { x: 0, y: 0, z: 0 };
  const battery = { x: 0, z: 0 };
  const cachedLayouts = new Map();
  let selected = 'station';
  let preview = layouts[selected].preview;

  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 90);
  const foreground = new THREE.Scene();
  const foregroundCamera = new THREE.PerspectiveCamera(camera.fov, 1, 0.04, 5);
  let currentView = 'menu';
  let firstPerson = true;

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (currentView === 'menu') {
      camera.position.set(...preview.position);
      camera.lookAt(...preview.target);
    }
    camera.updateProjectionMatrix();
    foregroundCamera.aspect = camera.aspect;
    foregroundCamera.updateProjectionMatrix();
    render();
  }

  function render() {
    renderer.render(scene, camera);
    if (currentView === 'arena' && firstPerson) {
      renderer.clearDepth();
      renderer.autoClear = false;
      renderer.render(foreground, foregroundCamera);
      renderer.autoClear = true;
    }
  }

  function selectArena(id) {
    if (!Object.hasOwn(layouts, id)) return false;
    if (selected === id && cachedLayouts.has(id)) return false;
    const layout = layouts[id];
    if (!cachedLayouts.has(id)) cachedLayouts.set(id, createLayout(layout, bounds));
    const active = cachedLayouts.get(id);
    selected = id;
    preview = layout.preview;
    scenery.clear();
    scenery.add(active.scenery);
    lighting.clear();
    lighting.add(active.lighting);
    solids.splice(0, solids.length, ...active.solids);
    Object.assign(spawn, layout.spawn);
    Object.assign(battery, layout.battery);
    scene.background = active.background;
    scene.fog = new THREE.FogExp2(layout.fog, layout.density);
    renderer.toneMappingExposure = layout.exposure;
    renderer.shadowMap.needsUpdate = true;
    resize();
    return true;
  }

  selectArena('station');

  return {
    camera,
    scene,
    scenery,
    foreground,
    solids,
    bounds,
    spawn,
    battery,
    selectArena,
    render,
    resize,
    setFirstPerson(visible) {
      firstPerson = visible;
    },
    show(nextView) {
      currentView = nextView;
      resize();
    },
  };
}
