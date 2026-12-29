// ============================================================
// DANIAL 3D AI Office — Adegan kantor 3D (Three.js r160)
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_PRESETS, AGENT_DEFAULTS, STATUS_LABELS } from './config.js';
import {
  createFloorTexture,
  createRugTexture,
  createSkylineTexture,
  createBoardSurface,
  createMonitorSurface,
} from './textures.js';
import { createAgentActor } from './agents.js';

const ROOM = {
  minX: -11.5,
  maxX: 11.5,
  minZ: -8.3,
  maxZ: 8.3,
  wallH: 6.6,
  meetX: 0,
  meetZ: 0.4,
};

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeStandard(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.08, ...opts });
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function initScene3D({ container, labelsLayer, onAgentClick }) {
  if (!container) throw new Error('Kontainer 3D tidak ditemukan.');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    if (!renderer || !renderer.getContext()) throw new Error('Konteks WebGL tidak tersedia.');
  } catch (err) {
    throw new Error(
      'WebGL tidak didukung atau diblokir di browser ini. Aktifkan akselerasi grafis atau gunakan browser modern (Chrome, Edge, Firefox, Safari).',
    );
  }

  const initW = Math.max(1, container.clientWidth || 800);
  const initH = Math.max(1, container.clientHeight || 600);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initW, initH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('aria-label', 'Kantor 3D DANIAL 3D AI Office');
  container.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const onContextLost = (event) => {
    event.preventDefault();
    console.warn('Konteks WebGL hilang.');
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  // ====================== SCENE, CAMERA, LIGHTS ======================

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1120);
  scene.fog = new THREE.Fog(0x0b1120, 32, 78);

  const camera = new THREE.PerspectiveCamera(45, initW / initH, 0.1, 180);
  camera.position.set(...CAMERA_PRESETS.iso.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.75;
  controls.panSpeed = 0.8;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 4.5;
  controls.maxDistance = 44;
  controls.minPolarAngle = 0.1;
  controls.maxPolarAngle = 1.46;
  controls.target.set(...CAMERA_PRESETS.iso.target);
  controls.update();

  const hemi = new THREE.HemisphereLight(0xa9c6ff, 0x1a2238, 0.9);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfff0dc, 2.1);
  dirLight.position.set(13, 19, 11);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 60;
  dirLight.shadow.camera.left = -18;
  dirLight.shadow.camera.right = 18;
  dirLight.shadow.camera.top = 18;
  dirLight.shadow.camera.bottom = -18;
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.03;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const fillLight = new THREE.DirectionalLight(0x5b8def, 0.55);
  fillLight.position.set(-14, 10, -7);
  scene.add(fillLight);

  // ====================== BAHAN & HELPER ======================

  const matWall = makeStandard(0x14213a, { roughness: 0.92 });
  const matWallTrim = makeStandard(0x0c1628, { roughness: 0.85 });
  const matWallCap = makeStandard(0x1c2d4c, { roughness: 0.7, metalness: 0.2 });
  const matMetal = makeStandard(0x2a3a55, { roughness: 0.32, metalness: 0.78 });
  const matDark = makeStandard(0x0a1322, { roughness: 0.62, metalness: 0.25 });
  const matDarkSoft = makeStandard(0x101c30, { roughness: 0.8 });

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const addBox = (w, h, d, mat, x, y, z, parent = worldGroup, { cast = true, receive = true } = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  const addCylinder = (rt, rb, h, seg, mat, x, y, z, parent = worldGroup, { cast = true, receive = true } = {}) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  // ====================== PLATFORM LANTAI ======================

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floorTex = createFloorTexture();
  floorTex.anisotropy = maxAniso;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xffffff,
    roughness: 0.7,
    metalness: 0.14,
  });

  const slab = addBox(23, 0.56, 16.6, matDarkSoft, 0, -0.28, 0, worldGroup, { cast: false });
  slab.receiveShadow = true;

  const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(23, 16.6), floorMat);
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(0, 0.004, 0);
  floorPlane.receiveShadow = true;
  worldGroup.add(floorPlane);

  // Tepian bevel & garis neon tipis
  addBox(23.5, 0.16, 17.1, makeStandard(0x091222, { roughness: 0.6, metalness: 0.3 }), 0, -0.62, 0, worldGroup, {
    cast: false,
  });
  addBox(22.4, 0.3, 16.0, makeStandard(0x060c17, { roughness: 0.8 }), 0, -0.86, 0, worldGroup, { cast: false });
  const rimGlow = new THREE.Mesh(
    new THREE.BoxGeometry(23.54, 0.026, 17.14),
    new THREE.MeshBasicMaterial({ color: 0x1d4e80, toneMapped: false }),
  );
  rimGlow.position.set(0, -0.535, 0);
  worldGroup.add(rimGlow);

  // Karpet area rapat
  const rugTex = createRugTexture();
  rugTex.anisotropy = maxAniso;
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(4.35, 72),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95, metalness: 0 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(ROOM.meetX, 0.016, ROOM.meetZ);
  rug.receiveShadow = true;
  worldGroup.add(rug);

  // ====================== DINDING BELAKANG & KIRI ======================

  const wallH = ROOM.wallH;
  // Dinding belakang (z = -8.3)
  addBox(23, wallH, 0.32, matWall, 0, wallH / 2, ROOM.minZ - 0.16);
  addBox(23, 0.26, 0.09, matWallTrim, 0, 0.13, ROOM.minZ + 0.035);
  addBox(23.1, 0.15, 0.44, matWallCap, 0, wallH + 0.06, ROOM.minZ - 0.16);

  // Dinding kiri (x = -11.5)
  addBox(0.32, wallH, 16.6, matWall, ROOM.minX - 0.16, wallH / 2, 0);
  addBox(0.09, 0.26, 16.6, matWallTrim, ROOM.minX + 0.035, 0.13, 0);
  addBox(0.44, 0.15, 16.7, matWallCap, ROOM.minX - 0.16, wallH + 0.06, 0);

  // Garis panel dinding
  for (let x = -9; x <= 9; x += 3) {
    addBox(0.05, wallH - 0.6, 0.02, matWallTrim, x, wallH / 2, ROOM.minZ + 0.012, worldGroup, { cast: false });
  }
  for (let z = -6; z <= 6; z += 3) {
    addBox(0.02, wallH - 0.6, 0.05, matWallTrim, ROOM.minX + 0.012, wallH / 2, z, worldGroup, { cast: false });
  }

  // ====================== JENDELA KACA + PEMANDANGAN ======================

  const skyTex = createSkylineTexture();
  skyTex.anisotropy = maxAniso;

  function buildWindow(width, height) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }),
    );
    glass.position.z = 0.02;
    g.add(glass);
    const frameMat = matDark;
    const bar = (bw, bh, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.16), frameMat);
      m.position.set(x, y, 0.06);
      m.castShadow = true;
      g.add(m);
    };
    bar(width + 0.3, 0.15, 0, height / 2 + 0.075);
    bar(width + 0.3, 0.15, 0, -height / 2 - 0.075);
    bar(0.15, height + 0.3, -width / 2 - 0.075, 0);
    bar(0.15, height + 0.3, width / 2 + 0.075, 0);
    bar(0.07, height, 0, 0);
    bar(width, 0.07, 0, 0);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.1, 0.36), matMetal);
    sill.position.set(0, -height / 2 - 0.17, 0.13);
    sill.castShadow = true;
    g.add(sill);
    return g;
  }

  const winBackL = buildWindow(3.4, 2.9);
  winBackL.position.set(-7.5, 3.65, ROOM.minZ + 0.01);
  worldGroup.add(winBackL);
  const winBackR = buildWindow(3.4, 2.9);
  winBackR.position.set(7.6, 3.65, ROOM.minZ + 0.01);
  worldGroup.add(winBackR);

  const winLeftA = buildWindow(3.4, 2.9);
  winLeftA.rotation.y = Math.PI / 2;
  winLeftA.position.set(ROOM.minX + 0.01, 3.65, -4.0);
  worldGroup.add(winLeftA);
  const winLeftB = buildWindow(3.4, 2.9);
  winLeftB.rotation.y = Math.PI / 2;
  winLeftB.position.set(ROOM.minX + 0.01, 3.65, 2.0);
  worldGroup.add(winLeftB);

  // Cahaya lembut dari jendela
  const winLightL = new THREE.PointLight(0x7fb4ff, 7, 10, 1.8);
  winLightL.position.set(-7.5, 3.5, ROOM.minZ + 1.2);
  scene.add(winLightL);
  const winLightR = new THREE.PointLight(0x7fb4ff, 7, 10, 1.8);
  winLightR.position.set(7.6, 3.5, ROOM.minZ + 1.2);
  scene.add(winLightR);

  // ====================== PAPAN TULIS BESAR ======================

  const boardSurface = createBoardSurface();
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0.3, 3.36, ROOM.minZ + 0.02);
  worldGroup.add(boardGroup);

  const boardFrame = addBox(6.98, 4.12, 0.16, makeStandard(0x0a1322, { roughness: 0.45, metalness: 0.4 }), 0, 0, 0.06, boardGroup);
  boardFrame.castShadow = true;
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.62, 3.72),
    new THREE.MeshBasicMaterial({ map: boardSurface.texture, toneMapped: false }),
  );
  boardFace.position.set(0, 0, 0.146);
  boardGroup.add(boardFace);

  const boardBezelTop = addBox(6.82, 0.035, 0.05, new THREE.MeshBasicMaterial({ color: 0x2f66a3, toneMapped: false }), 0, 1.96, 0.16, boardGroup, { cast: false });
  const boardBezelBottom = addBox(6.82, 0.035, 0.05, new THREE.MeshBasicMaterial({ color: 0x2f66a3, toneMapped: false }), 0, -1.96, 0.16, boardGroup, { cast: false });
  void boardBezelTop;
  void boardBezelBottom;

  // Lampu bar atas papan
  addBox(6.3, 0.07, 0.2, new THREE.MeshBasicMaterial({ color: 0xd7e6fb, toneMapped: false }), 0, 2.16, 0.18, boardGroup, { cast: false });
  // Baki & spidol
  addBox(6.4, 0.07, 0.28, matMetal, 0, -1.9, 0.2, boardGroup);
  const markerColors = [0xf59e0b, 0x38bdf8, 0x10b981, 0xf87171];
  markerColors.forEach((c, i) => {
    const marker = addBox(0.24, 0.055, 0.055, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), -1.8 + i * 0.42, -1.835, 0.2, boardGroup, { cast: false });
    marker.rotation.y = 0.12 * (i - 1.5);
  });

  const boardLight = new THREE.PointLight(0xcfe0ff, 10, 9, 1.6);
  boardLight.position.set(0.3, 3.7, ROOM.minZ + 1.9);
  scene.add(boardLight);

  // ====================== RAK BUKU ======================

  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-11.22, 0, 5.4);
  shelfGroup.rotation.y = Math.PI / 2;
  worldGroup.add(shelfGroup);

  const shelfMat = makeStandard(0x1a2a44, { roughness: 0.75 });
  addBox(2.4, 3.0, 0.04, makeStandard(0x0e192c, { roughness: 0.9 }), 0, 1.5, -0.23, shelfGroup);
  addBox(0.07, 3.0, 0.5, shelfMat, -1.165, 1.5, 0, shelfGroup);
  addBox(0.07, 3.0, 0.5, shelfMat, 1.165, 1.5, 0, shelfGroup);
  const shelfYs = [0.6, 1.2, 1.8, 2.4, 2.98];
  shelfYs.forEach((y) => addBox(2.32, 0.06, 0.48, shelfMat, 0, y, 0, shelfGroup));

  const bookPalette = [0xf59e0b, 0x38bdf8, 0xa855f7, 0x10b981, 0xf87171, 0xfacc15, 0x60a5fa, 0xfb7185, 0x2dd4bf, 0xc084fc];
  const rand = makeRng(90210);
  const bookMatCache = new Map();
  const getBookMat = (color) => {
    if (!bookMatCache.has(color)) bookMatCache.set(color, makeStandard(color, { roughness: 0.72 }));
    return bookMatCache.get(color);
  };
  shelfYs.slice(0, 4).forEach((shelfY, rowIdx) => {
    let x = -1.06;
    const topY = shelfY + 0.03;
    while (x < 1.04) {
      const thickness = 0.07 + rand() * 0.07;
      const height = 0.32 + rand() * 0.2;
      if (rand() > 0.14) {
        const color = bookPalette[Math.floor(rand() * bookPalette.length)];
        const book = new THREE.Mesh(new THREE.BoxGeometry(thickness, height, 0.3 + rand() * 0.06), getBookMat(color));
        book.position.set(x + thickness / 2, topY + height / 2, 0.06 + rand() * 0.04);
        book.castShadow = true;
        book.receiveShadow = true;
        shelfGroup.add(book);
      }
      x += thickness + 0.015;
    }
    // Tumpukan buku berbaring di ujung rak
    if (rowIdx % 2 === 0) {
      for (let k = 0; k < 2; k += 1) {
        const color = bookPalette[(rowIdx * 3 + k * 2 + 1) % bookPalette.length];
        const flat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), getBookMat(color));
        flat.position.set(0.72, topY + 0.035 + k * 0.075, 0.1);
        flat.rotation.y = (k - 0.5) * 0.22;
        flat.castShadow = true;
        shelfGroup.add(flat);
      }
    }
  });

  // ====================== TANAMAN POT GEOMETRIS ======================

  const plantGroups = [];
  function buildPlant(scale, seed, potColor = 0x2a3b57) {
    const g = new THREE.Group();
    const foliage = new THREE.Group();
    const rng = makeRng(seed);
    const potMat = makeStandard(potColor, { roughness: 0.65, metalness: 0.15 });
    addCylinder(0.34, 0.26, 0.46, 12, potMat, 0, 0.23, 0, g);
    addCylinder(0.36, 0.36, 0.07, 12, matDark, 0, 0.465, 0, g);
    addCylinder(0.29, 0.29, 0.03, 12, makeStandard(0x1b2b20, { roughness: 1 }), 0, 0.495, 0, g, { cast: false });
    addCylinder(0.045, 0.06, 0.8, 8, makeStandard(0x3f5a3a, { roughness: 0.9 }), 0, 0.9, 0, g);
    const greens = [0x2f9e6b, 0x38b27a, 0x1f7a55, 0x4ec98b];
    for (let i = 0; i < 6; i += 1) {
      const size = 0.25 + rng() * 0.2;
      const mat = makeStandard(greens[Math.floor(rng() * greens.length)], { roughness: 0.85, flatShading: true });
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), mat);
      const angle = (i / 6) * Math.PI * 2 + rng() * 0.5;
      const radius = 0.18 + rng() * 0.2;
      leaf.position.set(Math.cos(angle) * radius, 1.25 + rng() * 0.5, Math.sin(angle) * radius);
      leaf.scale.set(1, 0.85 + rng() * 0.3, 1);
      leaf.rotation.set(rng() * 2, rng() * 2, rng() * 2);
      leaf.castShadow = true;
      foliage.add(leaf);
    }
    g.add(foliage);
    g.scale.setScalar(scale);
    worldGroup.add(g);
    plantGroups.push({ foliage, phase: seed * 0.7 });
    return g;
  }

  buildPlant(1.05, 11).position.set(-10.35, 0, -7.25);
  buildPlant(0.95, 23, 0x24344e).position.set(10.4, 0, -7.2);
  buildPlant(1.0, 37, 0x2c3e5c).position.set(10.25, 0, 7.15);
  buildPlant(0.9, 41, 0x23314a).position.set(-10.25, 0, 7.25);

  // ====================== AREA RAPAT TENGAH ======================

  const meetingGroup = new THREE.Group();
  meetingGroup.position.set(ROOM.meetX, 0, ROOM.meetZ);
  worldGroup.add(meetingGroup);

  addCylinder(1.08, 1.16, 0.08, 36, matDark, 0, 0.045, 0, meetingGroup);
  addCylinder(0.44, 0.88, 0.78, 28, makeStandard(0x1a2a46, { roughness: 0.4, metalness: 0.55 }), 0, 0.44, 0, meetingGroup);
  const tableTop = addCylinder(1.95, 1.95, 0.14, 56, makeStandard(0x1a2a45, { roughness: 0.32, metalness: 0.5 }), 0, 0.86, 0, meetingGroup);
  tableTop.receiveShadow = true;
  const tableEdge = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.045, 10, 72),
    makeStandard(0x33547f, { roughness: 0.28, metalness: 0.75 }),
  );
  tableEdge.rotation.x = Math.PI / 2;
  tableEdge.position.y = 0.86;
  tableEdge.castShadow = true;
  meetingGroup.add(tableEdge);

  // Cincin aksen permukaan meja
  const tableAccent = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.02, 6, 72),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, toneMapped: false }),
  );
  tableAccent.rotation.x = Math.PI / 2;
  tableAccent.position.y = 0.936;
  meetingGroup.add(tableAccent);

  // Cincin holografik (berdenyut saat rapat aktif)
  const holoGroup = new THREE.Group();
  holoGroup.position.y = 0.985;
  meetingGroup.add(holoGroup);
  const holoMatA = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const holoMatB = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const holoRingA = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.045, 8, 96), holoMatA);
  holoRingA.rotation.x = Math.PI / 2;
  holoGroup.add(holoRingA);
  const holoRingB = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.025, 8, 72), holoMatB);
  holoRingB.rotation.x = Math.PI / 2;
  holoGroup.add(holoRingB);
  const holoOuter = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.018, 6, 96), holoMatB);
  holoOuter.rotation.x = Math.PI / 2;
  holoGroup.add(holoOuter);

  // Penanda titik rapat tiap agen
  const spotRings = new Map();
  AGENT_DEFAULTS.forEach((def) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 40),
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.meeting.x, 0.022, def.meeting.z);
    worldGroup.add(ring);
    spotRings.set(def.id, ring);
  });

  // Lampu gantung di atas meja rapat
  const pendantLights = [];
  [-1.35, 0, 1.35].forEach((dx, i) => {
    const g = new THREE.Group();
    g.position.set(dx, 0, ROOM.meetZ);
    addCylinder(0.012, 0.012, 1.45, 6, matDark, 0, 6.67, 0, g, { cast: false });
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.36, 22, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1a2a45, roughness: 0.5, metalness: 0.45, side: THREE.DoubleSide }),
    );
    shade.position.y = 5.85;
    shade.castShadow = true;
    g.add(shade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe6b8, toneMapped: false }),
    );
    bulb.position.y = 5.76;
    g.add(bulb);
    const light = new THREE.PointLight(0xffd8a0, 15, 10, 1.7);
    light.position.y = 5.62;
    g.add(light);
    pendantLights.push({ light, base: 15, phase: i * 1.3 });
    worldGroup.add(g);
  });

  const meetingAccentLight = new THREE.PointLight(0x38bdf8, 10, 9, 1.8);
  meetingAccentLight.position.set(0, 1.4, ROOM.meetZ);
  scene.add(meetingAccentLight);

  // ====================== MEJA KERJA & AKTOR AGEN ======================

  const actorEntries = new Map();
  const deskEntries = new Map();
  const pickTargets = [];

  function buildDesk(cfg, monitorSurface) {
    const g = new THREE.Group();
    g.position.set(cfg.desk.x, 0, cfg.desk.z);
    g.rotation.y = cfg.desk.yaw;
    worldGroup.add(g);

    const accentColor = cfg.color;
    const matAccent = makeStandard(accentColor, {
      roughness: 0.42,
      metalness: 0.25,
      emissive: new THREE.Color(accentColor),
      emissiveIntensity: 0.38,
    });
    const matAccentSoft = makeStandard(new THREE.Color(accentColor).multiplyScalar(0.55).getHex(), { roughness: 0.75 });
    const neonMat = new THREE.MeshBasicMaterial({ color: accentColor, toneMapped: false });
    const matTop = makeStandard(0x1c2c48, { roughness: 0.48, metalness: 0.28 });

    // Meja
    const top = addBox(2.35, 0.08, 1.05, matTop, 0, 0.95, 0.98, g);
    top.castShadow = true;
    top.receiveShadow = true;
    addBox(2.1, 0.032, 0.034, neonMat, 0, 0.885, 1.505, g, { cast: false });
    [[-1.02, 0.55], [1.02, 0.55], [-1.02, 1.41], [1.02, 1.41]].forEach(([lx, lz]) => {
      addCylinder(0.036, 0.036, 0.9, 10, matMetal, lx, 0.45, lz, g);
    });
    addBox(2.02, 0.045, 0.045, matMetal, 0, 0.3, 0.98, g);
    addBox(0.05, 0.045, 0.8, matMetal, -1.02, 0.3, 0.98, g);
    addBox(0.05, 0.045, 0.8, matMetal, 1.02, 0.3, 0.98, g);

    // Desk mat, keyboard, mouse, cangkir
    addBox(1.02, 0.016, 0.52, matAccentSoft, 0, 0.996, 0.72, g, { cast: false });
    addBox(0.62, 0.035, 0.2, matDark, 0, 1.012, 0.66, g);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), matDark);
    mouse.scale.set(0.8, 0.6, 1.2);
    mouse.position.set(0.5, 1.02, 0.68);
    mouse.castShadow = true;
    g.add(mouse);
    addCylinder(0.075, 0.06, 0.15, 14, matAccent, 0.9, 1.085, 1.06, g);
    const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 16, Math.PI), matAccent);
    cupHandle.position.set(0.975, 1.085, 1.06);
    cupHandle.rotation.z = -Math.PI / 2;
    g.add(cupHandle);

    // Lampu meja
    addCylinder(0.11, 0.13, 0.04, 16, matMetal, -0.88, 1.0, 1.08, g);
    const stem = addCylinder(0.02, 0.022, 0.6, 8, matMetal, -0.82, 1.28, 1.02, g);
    stem.rotation.z = -0.28;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.19, 16, 1, true), matAccent);
    shade.position.set(-0.68, 1.56, 0.96);
    shade.rotation.z = -0.65;
    shade.castShadow = true;
    g.add(shade);
    const lampLight = new THREE.PointLight(accentColor, 4.5, 3.4, 2);
    lampLight.position.set(-0.66, 1.5, 0.9);
    g.add(lampLight);

    // Kursi kerja
    addBox(0.62, 0.08, 0.58, matDarkSoft, 0, 0.5, -0.38, g);
    const backrest = addBox(0.62, 0.74, 0.09, matDarkSoft, 0, 0.92, -0.67, g);
    backrest.rotation.x = -0.09;
    addBox(0.5, 0.07, 0.025, matAccent, 0, 1.08, -0.62, g, { cast: false });
    addCylinder(0.035, 0.035, 0.42, 8, matMetal, 0, 0.25, -0.38, g);
    addCylinder(0.3, 0.35, 0.05, 18, matDark, 0, 0.03, -0.38, g);

    // Monitor miring dengan layar dinamis
    const monitor = new THREE.Group();
    monitor.position.set(0, 1.66, 1.22);
    monitor.rotation.y = Math.PI;
    g.add(monitor);
    const bezel = addBox(1.28, 0.76, 0.06, makeStandard(0x070d18, { roughness: 0.4, metalness: 0.35 }), 0, 0, 0, monitor);
    bezel.castShadow = true;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.17, 0.66),
      new THREE.MeshBasicMaterial({ map: monitorSurface.texture, toneMapped: false }),
    );
    screen.position.z = 0.036;
    monitor.add(screen);
    addCylinder(0.035, 0.05, 0.32, 10, matDark, 0, -0.5, -0.02, monitor);
    addBox(0.52, 0.036, 0.28, matDark, 0, -0.675, -0.04, monitor);

    return {
      group: g,
      accentMats: [matAccent, matAccentSoft, neonMat],
      lights: [lampLight],
      monitorSurface,
    };
  }

  function createLabel(cfg) {
    const root = document.createElement('div');
    root.className = 'agent-tag';
    root.style.display = 'none';
    const chip = document.createElement('div');
    chip.className = 'agent-chip';
    chip.dataset.status = 'idle';
    const dot = document.createElement('span');
    dot.className = 'agent-dot';
    dot.style.background = cfg.color;
    const nameEl = document.createElement('span');
    nameEl.className = 'agent-name';
    nameEl.textContent = cfg.name;
    const statusEl = document.createElement('span');
    statusEl.className = 'agent-status-text';
    statusEl.textContent = STATUS_LABELS.idle;
    chip.append(dot, nameEl, statusEl);
    const bubble = document.createElement('div');
    bubble.className = 'agent-bubble';
    root.append(bubble, chip);
    if (labelsLayer) labelsLayer.appendChild(root);
    return { root, chip, dot, nameEl, statusEl, bubble };
  }

  function updateMonitor(entry, timeSec) {
    if (!entry.actor.monitor) return;
    entry.actor.monitor.update({
      name: entry.cfg.name,
      role: entry.cfg.role,
      color: entry.cfg.color,
      status: entry.status,
      message: entry.message || '',
      time: timeSec,
    });
  }

  AGENT_DEFAULTS.forEach((cfg) => {
    const monitorSurface = createMonitorSurface(cfg);
    const desk = buildDesk(cfg, monitorSurface);
    deskEntries.set(cfg.id, desk);

    const places = {
      desk: { pos: new THREE.Vector3(cfg.desk.x, 0, cfg.desk.z), yaw: cfg.desk.yaw },
      meeting: { pos: new THREE.Vector3(cfg.meeting.x, 0, cfg.meeting.z), yaw: cfg.meeting.yaw },
    };
    const actor = createAgentActor(cfg, monitorSurface, places);
    scene.add(actor.group);

    actor.group.traverse((obj) => {
      if (obj.isMesh && obj.name !== 'halo') {
        obj.userData.agentId = cfg.id;
        pickTargets.push(obj);
      }
    });

    const entry = {
      cfg: { ...cfg },
      actor,
      desk,
      label: createLabel(cfg),
      status: 'idle',
      message: '',
    };
    actorEntries.set(cfg.id, entry);
    updateMonitor(entry, 0);
  });

  // ====================== STATUS & KONFIGURASI AGEN ======================

  function setAgentStatus(id, status, message = '') {
    const entry = actorEntries.get(id);
    if (!entry) return;
    const allowed = ['idle', 'walking', 'working', 'speaking', 'done'];
    const safeStatus = allowed.includes(status) ? status : 'idle';
    entry.status = safeStatus;
    entry.message = String(message ?? '');
    entry.label.chip.dataset.status = safeStatus;
    entry.label.statusEl.textContent = STATUS_LABELS[safeStatus] || STATUS_LABELS.idle;
    entry.label.bubble.textContent = entry.message;
    const showBubble = Boolean(entry.message) && (safeStatus === 'speaking' || safeStatus === 'working');
    entry.label.bubble.classList.toggle('show', showBubble);
    entry.label.root.classList.toggle('is-bubble-open', showBubble);
    entry.actor.setStatus(safeStatus);
    updateMonitor(entry, performance.now() / 1000);
  }

  function refreshAgent(cfg) {
    const entry = actorEntries.get(cfg.id);
    if (!entry) return;
    entry.cfg = { ...entry.cfg, ...cfg };
    entry.actor.applyConfig(entry.cfg);
    entry.label.nameEl.textContent = entry.cfg.name;
    entry.label.dot.style.background = entry.cfg.color;
    const desk = deskEntries.get(cfg.id);
    if (desk) {
      desk.accentMats.forEach((mat) => {
        if (mat.color) mat.color.set(cfg.color);
        if (mat.emissive) mat.emissive.set(cfg.color);
      });
      desk.lights.forEach((light) => light.color.set(cfg.color));
    }
    const ring = spotRings.get(cfg.id);
    if (ring) ring.material.color.set(cfg.color);
    updateMonitor(entry, performance.now() / 1000);
  }

  function getAgentConfigs() {
    return [...actorEntries.values()].map((e) => ({ ...e.cfg }));
  }

  function goToPlace(id, place) {
    const entry = actorEntries.get(id);
    if (!entry) return Promise.resolve(false);
    return entry.actor.goToPlace(place);
  }

  function goAllTo(place) {
    return Promise.all([...actorEntries.values()].map((e) => e.actor.goToPlace(place)));
  }

  // ====================== PAPAN TULIS & RAPAT ======================

  const boardState = {
    topic: '',
    status: 'Standby',
    progress: 0,
    activeAgentId: null,
    modeLabel: 'Manual Rp 0',
  };

  function pushBoardSurface() {
    boardSurface.update({
      ...boardState,
      agents: getAgentConfigs().map((a) => ({ id: a.id, name: a.name, color: a.color })),
    });
  }

  function setBoard(patch = {}) {
    Object.assign(boardState, patch);
    pushBoardSurface();
  }

  let meetingActive = false;
  let holoLevel = 0;
  function setMeetingActive(active) {
    meetingActive = Boolean(active);
  }

  // ====================== KAMERA ======================

  let tween = null;

  function tweenCamera(toPos, toTarget, dur = 0.9) {
    tween = {
      t: 0,
      dur,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(toPos[0], toPos[1], toPos[2]),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(toTarget[0], toTarget[1], toTarget[2]),
    };
  }

  controls.addEventListener('start', () => {
    tween = null;
  });

  function setCameraPreset(name) {
    const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.iso;
    tweenCamera(preset.pos, preset.target, 0.95);
  }

  function focusAgent(id) {
    const entry = actorEntries.get(id);
    if (!entry) return;
    const p = entry.actor.group.position;
    const yaw = entry.actor.group.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const toTarget = [p.x, 1.35, p.z];
    let px = p.x + fx * 3.7 + fz * 1.4;
    let pz = p.z + fz * 3.7 - fx * 1.4;
    px = Math.max(-10.2, Math.min(10.2, px));
    pz = Math.max(-7.2, Math.min(7.2, pz));
    tweenCamera([px, 3.05, pz], toTarget, 0.85);
  }

  // ====================== MODE HEMAT PERFORMA ======================

  let perfMode = false;
  let monitorInterval = 0.42;

  function setPerfMode(enabled) {
    perfMode = Boolean(enabled);
    renderer.setPixelRatio(perfMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !perfMode;
    renderer.shadowMap.needsUpdate = true;
    dirLight.castShadow = !perfMode;
    hemi.intensity = perfMode ? 1.05 : 0.9;
    winLightL.intensity = perfMode ? 0 : 7;
    winLightR.intensity = perfMode ? 0 : 7;
    boardLight.intensity = perfMode ? 6 : 10;
    meetingAccentLight.intensity = perfMode ? 0 : 10;
    pendantLights.forEach((p) => {
      p.light.intensity = perfMode ? 8 : p.base;
    });
    monitorInterval = perfMode ? 1.4 : 0.42;
    resize();
  }

  // ====================== INTERAKSI POINTER (RAYCASTER) ======================

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downInfo = null;
  let hoverCheck = 0;

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickAgentAt(event) {
    updatePointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData && obj.userData.agentId) return obj.userData.agentId;
        obj = obj.parent;
      }
    }
    return null;
  }

  const onPointerDown = (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    downInfo = { x: event.clientX, y: event.clientY, t: performance.now() };
  };
  const onPointerUp = (event) => {
    if (!downInfo) return;
    const moved = Math.hypot(event.clientX - downInfo.x, event.clientY - downInfo.y);
    const elapsed = performance.now() - downInfo.t;
    downInfo = null;
    if (moved > 7 || elapsed > 700) return;
    const id = pickAgentAt(event);
    if (id && typeof onAgentClick === 'function') onAgentClick(id);
  };
  const onPointerMove = (event) => {
    if (downInfo) return;
    const now = performance.now();
    if (now - hoverCheck < 90) return;
    hoverCheck = now;
    const id = pickAgentAt(event);
    canvas.style.cursor = id ? 'pointer' : 'grab';
  };
  const onPointerLeave = () => {
    if (!downInfo) canvas.style.cursor = '';
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);

  // ====================== RESIZE & LOOP ======================

  const BASE_FOV = 45;
  const FIT_ASPECT = 0.95;

  function resize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const h = Math.max(1, container.clientHeight || window.innerHeight || 1);
    camera.aspect = w / h;
    // Layar sempit/portrait: lebarkan FOV vertikal agar seluruh kantor tetap terlihat
    const baseHalf = Math.tan((BASE_FOV * Math.PI) / 360);
    const fov =
      camera.aspect < FIT_ASPECT
        ? Math.min(78, (Math.atan((baseHalf * FIT_ASPECT) / camera.aspect) * 360) / Math.PI)
        : BASE_FOV;
    if (Math.abs(camera.fov - fov) > 0.01) camera.fov = fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(perfMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
  }
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let elapsed = 0;
  let rafId = 0;
  let disposed = false;
  let monitorTimer = 0;
  const labelVec = new THREE.Vector3();

  // Offset label (px) agar chip tidak saling menimpa saat agen duduk di meja rapat
  const LABEL_OFFSET = { researcher: [0, -32] };

  function updateLabels() {
    if (!labelsLayer) return;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    actorEntries.forEach((entry) => {
      const pos = entry.actor.group.position;
      labelVec.set(pos.x, 2.08, pos.z);
      labelVec.project(camera);
      const visible =
        labelVec.z > -1 && labelVec.z < 1 && labelVec.x > -1.08 && labelVec.x < 1.08 && labelVec.y > -1.12 && labelVec.y < 1.1;
      const root = entry.label.root;
      if (!visible) {
        if (root.style.display !== 'none') root.style.display = 'none';
        return;
      }
      if (root.style.display === 'none') root.style.display = '';
      const offset = LABEL_OFFSET[entry.cfg.id] || [0, 0];
      const x = (labelVec.x * 0.5 + 0.5) * w + offset[0];
      const y = (-labelVec.y * 0.5 + 0.5) * h + offset[1];
      root.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    actorEntries.forEach((entry) => {
      entry.actor.update(dt, elapsed);
    });

    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur);
      const k = easeInOutCubic(tween.t);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
      if (tween.t >= 1) tween = null;
    }
    controls.update();

    // Cincin holografik
    holoLevel += ((meetingActive ? 1 : 0) - holoLevel) * Math.min(1, dt * 3);
    const pulse = 1 + Math.sin(elapsed * 2.4) * 0.028 * holoLevel;
    holoGroup.scale.set(pulse, 1, pulse);
    const wave = Math.sin(elapsed * 2.4);
    holoMatA.opacity = 0.12 + holoLevel * (0.32 + wave * 0.12);
    holoMatB.opacity = 0.08 + holoLevel * (0.24 + Math.sin(elapsed * 2.4 + 1.3) * 0.1);
    holoOuter.rotation.z = elapsed * 0.25;
    holoRingB.rotation.z = -elapsed * 0.4;
    tableAccent.material.opacity = 0.4 + holoLevel * (0.25 + wave * 0.1);

    if (!perfMode) {
      plantGroups.forEach((p) => {
        p.foliage.rotation.z = Math.sin(elapsed * 0.9 + p.phase) * 0.035;
        p.foliage.rotation.x = Math.sin(elapsed * 0.7 + p.phase * 1.3) * 0.02;
      });
      pendantLights.forEach((p) => {
        p.light.intensity = p.base * (1 + Math.sin(elapsed * 1.6 + p.phase) * 0.04);
      });
    }

    // Monitor agen aktif diperbarui berkala (animasi mengetik/berbicara)
    monitorTimer += dt;
    if (monitorTimer >= monitorInterval) {
      monitorTimer = 0;
      actorEntries.forEach((entry) => {
        if (entry.status === 'working' || entry.status === 'speaking') {
          updateMonitor(entry, elapsed);
        }
      });
    }

    updateLabels();
    renderer.render(scene, camera);
  }

  // Nilai awal
  applyInitialSettings();

  function applyInitialSettings() {
    pushBoardSurface();
    setPerfMode(false);
    setCameraPreset('iso');
    tween = null;
    camera.position.set(...CAMERA_PRESETS.iso.pos);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.update();
  }

  animate();

  function dispose() {
    disposed = true;
    cancelAnimationFrame(rafId);
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    controls.dispose();

    actorEntries.forEach((entry) => {
      entry.label.root.remove();
      entry.actor.dispose();
    });
    actorEntries.clear();
    deskEntries.clear();

    const disposedTex = new Set();
    const disposedMat = new Set();
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m || disposedMat.has(m)) return;
          disposedMat.add(m);
          if (m.map && !disposedTex.has(m.map)) {
            disposedTex.add(m.map);
            m.map.dispose?.();
          }
          m.dispose?.();
        });
      }
    });
    renderer.dispose();
    canvas.remove();
  }

  return {
    setAgentStatus,
    refreshAgent,
    getAgentConfigs,
    goToPlace,
    goAllTo,
    setBoard,
    setMeetingActive,
    setCameraPreset,
    focusAgent,
    setPerfMode,
    dispose,
  };
}
