import * as THREE from 'three';

// -------------------------------------------------------------
// Procedural 3D Model Generators for BharatPath AI (Three.js)
// High-Fidelity Indian Autonomous Driving Domain Models
// -------------------------------------------------------------

/**
 * Helper to generate a soft ambient-occlusion contact shadow plane
 */
let cachedShadowTexture: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTexture) return cachedShadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.5)');
    gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.2)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  cachedShadowTexture = new THREE.CanvasTexture(canvas);
  return cachedShadowTexture;
}

export function createContactShadowMesh(width: number, length: number, opacity = 0.6): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(length, width);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.003;
  mesh.name = 'ContactShadow';
  return mesh;
}

/**
 * 1. Indian Sacred Cow / Cattle (Zebu Bos Indicus)
 * Distinctive features: Pronounced hump, pendulous dewlap under neck, curved horns,
 * drooping ears, realistic hide markings, hooves, tail with tuft, and contact shadow.
 */
export function createCattleModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CattleModel';

  // Materials
  const hideMat = new THREE.MeshStandardMaterial({
    color: 0xe3d8c8, // Warm sandy cream
    roughness: 0.85,
    metalness: 0.05,
  });
  const darkHideMat = new THREE.MeshStandardMaterial({
    color: 0x6e5238, // Rich Indian brown patches
    roughness: 0.9,
  });
  const dewlapMat = new THREE.MeshStandardMaterial({
    color: 0xcca987, // Slightly darker folded dewlap
    roughness: 0.88,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x1f1f1f,
    roughness: 0.35,
    metalness: 0.2,
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.6,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

  // Main Barrel Torso
  const bodyGeo = new THREE.BoxGeometry(1.7, 0.95, 0.72);
  const body = new THREE.Mesh(bodyGeo, hideMat);
  body.position.set(0, 0.88, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Brown Patch on Flank
  const patchGeo = new THREE.BoxGeometry(0.7, 0.6, 0.74);
  const patch = new THREE.Mesh(patchGeo, darkHideMat);
  patch.position.set(-0.1, 0.9, 0);
  patch.castShadow = true;
  group.add(patch);

  // Distinctive Indian Zebu Cow Hump (Bos indicus thoracic hump)
  const humpGeo = new THREE.SphereGeometry(0.35, 16, 16);
  humpGeo.scale(1.2, 1.5, 0.85);
  const hump = new THREE.Mesh(humpGeo, darkHideMat);
  hump.position.set(-0.35, 1.45, 0);
  hump.castShadow = true;
  group.add(hump);

  // Neck
  const neckGeo = new THREE.BoxGeometry(0.55, 0.65, 0.48);
  neckGeo.rotateZ(Math.PI / 6);
  const neck = new THREE.Mesh(neckGeo, hideMat);
  neck.position.set(0.85, 1.18, 0);
  neck.castShadow = true;
  group.add(neck);

  // Iconic Pendulous Dewlap (folds of loose skin under throat characteristic of Indian Zebu breeds)
  const dewlapGeo = new THREE.BoxGeometry(0.5, 0.35, 0.12);
  dewlapGeo.rotateZ(-Math.PI / 8);
  const dewlap = new THREE.Mesh(dewlapGeo, dewlapMat);
  dewlap.position.set(0.75, 0.85, 0);
  dewlap.castShadow = true;
  group.add(dewlap);

  // Head
  const headGeo = new THREE.BoxGeometry(0.68, 0.46, 0.42);
  const head = new THREE.Mesh(headGeo, hideMat);
  head.position.set(1.18, 1.28, 0);
  head.castShadow = true;
  group.add(head);

  // Forehead marking patch
  const foreheadPatchGeo = new THREE.BoxGeometry(0.3, 0.15, 0.43);
  const foreheadPatch = new THREE.Mesh(foreheadPatchGeo, darkHideMat);
  foreheadPatch.position.set(1.15, 1.45, 0);
  group.add(foreheadPatch);

  // Eyes (Left & Right)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeL.position.set(1.25, 1.35, 0.22);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeR.position.set(1.25, 1.35, -0.22);
  group.add(eyeL, eyeR);

  // Muzzle / Snout
  const muzzleGeo = new THREE.BoxGeometry(0.36, 0.32, 0.34);
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x3d3228, roughness: 0.85 });
  const muzzle = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzle.position.set(1.54, 1.16, 0);
  muzzle.castShadow = true;
  group.add(muzzle);

  // Nostrils
  const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const n1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), nostrilMat);
  n1.position.set(1.72, 1.18, 0.08);
  const n2 = n1.clone();
  n2.position.set(1.72, 1.18, -0.08);
  group.add(n1, n2);

  // Horns (Curving back & upwards)
  const hornGeo = new THREE.ConeGeometry(0.065, 0.5, 10);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(1.08, 1.65, 0.22);
  hornL.rotation.set(-0.35, 0, 0.4);
  hornL.castShadow = true;
  const hornR = new THREE.Mesh(hornGeo, hornMat);
  hornR.position.set(1.08, 1.65, -0.22);
  hornR.rotation.set(0.35, 0, 0.4);
  hornR.castShadow = true;
  group.add(hornL, hornR);

  // Drooping Ears
  const earGeo = new THREE.BoxGeometry(0.28, 0.08, 0.14);
  const earL = new THREE.Mesh(earGeo, hideMat);
  earL.position.set(0.96, 1.32, 0.3);
  earL.rotation.set(-0.45, 0, -0.25);
  const earR = new THREE.Mesh(earGeo, hideMat);
  earR.position.set(0.96, 1.32, -0.3);
  earR.rotation.set(0.45, 0, -0.25);
  group.add(earL, earR);

  // 4 Legs with joints and dark hooves
  const upperLegGeo = new THREE.CylinderGeometry(0.095, 0.08, 0.42, 8);
  const lowerLegGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.42, 8);
  const hoofGeo = new THREE.BoxGeometry(0.14, 0.1, 0.14);

  const legPositions = [
    [0.55, 0.26],
    [0.55, -0.26],
    [-0.58, 0.26],
    [-0.58, -0.26],
  ];

  legPositions.forEach(([lx, lz]) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, 0, lz);

    const uLeg = new THREE.Mesh(upperLegGeo, hideMat);
    uLeg.position.set(0, 0.6, 0);
    uLeg.castShadow = true;
    legGroup.add(uLeg);

    const lLeg = new THREE.Mesh(lowerLegGeo, hideMat);
    lLeg.position.set(0, 0.22, 0);
    lLeg.castShadow = true;
    legGroup.add(lLeg);

    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(0, 0.05, 0);
    hoof.castShadow = true;
    legGroup.add(hoof);

    group.add(legGroup);
  });

  // Tail with tuft
  const tailGeo = new THREE.CylinderGeometry(0.03, 0.02, 0.7, 8);
  const tail = new THREE.Mesh(tailGeo, hideMat);
  tail.position.set(-0.9, 0.68, 0);
  tail.rotation.z = -0.32;
  tail.castShadow = true;
  group.add(tail);

  const tuftGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const tuft = new THREE.Mesh(tuftGeo, darkHideMat);
  tuft.position.set(-1.02, 0.34, 0);
  tuft.castShadow = true;
  group.add(tuft);

  // Realistic Soft Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(1.4, 2.2, 0.65);
  group.add(shadow);

  return group;
}

/**
 * 2. Indian Motorcycle / Hero Splendor Bike with Helmeted Rider
 */
export function createMotorcycleWithRider(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MotorcycleWithRider';

  // Materials
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 });
  const redTankMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2, metalness: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.1, metalness: 0.95 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const riderJacketMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.3 }); // High-vis yellow helmet
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  // Wheels (Front & Rear)
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 24);
  wheelGeo.rotateX(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.11, 16);
  rimGeo.rotateX(Math.PI / 2);

  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(-0.65, 0.32, 0);
  rearWheel.castShadow = true;
  const rearRim = new THREE.Mesh(rimGeo, chromeMat);
  rearWheel.add(rearRim);
  group.add(rearWheel);

  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0.7, 0.32, 0);
  frontWheel.castShadow = true;
  const frontRim = new THREE.Mesh(rimGeo, chromeMat);
  frontWheel.add(frontRim);
  group.add(frontWheel);

  // Chassis & Engine Block
  const engineGeo = new THREE.BoxGeometry(0.4, 0.3, 0.22);
  const engine = new THREE.Mesh(engineGeo, chromeMat);
  engine.position.set(-0.1, 0.38, 0);
  group.add(engine);

  // Fuel Tank (Sleek red tank)
  const tankGeo = new THREE.BoxGeometry(0.45, 0.22, 0.24);
  const tank = new THREE.Mesh(tankGeo, redTankMat);
  tank.position.set(0.15, 0.72, 0);
  tank.rotation.z = -0.15;
  tank.castShadow = true;
  group.add(tank);

  // Seat
  const seatGeo = new THREE.BoxGeometry(0.55, 0.1, 0.22);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(-0.35, 0.65, 0);
  group.add(seat);

  // Exhaust Pipe
  const exhaustGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.8, 12);
  exhaustGeo.rotateZ(Math.PI / 2);
  const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaust.position.set(-0.3, 0.22, 0.16);
  group.add(exhaust);

  // Handlebars & Headlight
  const forkGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.65, 10);
  forkGeo.rotateZ(-Math.PI / 7);
  const fork = new THREE.Mesh(forkGeo, chromeMat);
  fork.position.set(0.55, 0.55, 0);
  group.add(fork);

  const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8);
  barGeo.rotateX(Math.PI / 2);
  const handlebar = new THREE.Mesh(barGeo, chromeMat);
  handlebar.position.set(0.45, 0.85, 0);
  group.add(handlebar);

  // Front Headlight (Emissive beam)
  const lightGeo = new THREE.SphereGeometry(0.08, 16, 16);
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
  });
  const headlight = new THREE.Mesh(lightGeo, lightMat);
  headlight.position.set(0.68, 0.78, 0);
  group.add(headlight);

  // --- Helmeted Rider ---
  const riderGroup = new THREE.Group();
  riderGroup.position.set(-0.15, 0.7, 0);

  // Rider Legs (Straddling bike)
  const legGeo = new THREE.BoxGeometry(0.14, 0.45, 0.12);
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 });
  const legL = new THREE.Mesh(legGeo, jeansMat);
  legL.position.set(0.05, -0.05, 0.18);
  legL.rotation.set(0.2, 0, -0.2);
  const legR = new THREE.Mesh(legGeo, jeansMat);
  legR.position.set(0.05, -0.05, -0.18);
  legR.rotation.set(-0.2, 0, -0.2);
  riderGroup.add(legL, legR);

  // Rider Torso (Leaning slightly forward into riding position)
  const torsoGeo = new THREE.BoxGeometry(0.28, 0.48, 0.32);
  const torso = new THREE.Mesh(torsoGeo, riderJacketMat);
  torso.position.set(-0.05, 0.35, 0);
  torso.rotation.z = -0.25;
  torso.castShadow = true;
  riderGroup.add(torso);

  // Arms gripping handlebar
  const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8);
  armGeo.rotateZ(Math.PI / 4);
  const armL = new THREE.Mesh(armGeo, riderJacketMat);
  armL.position.set(0.22, 0.32, 0.2);
  const armR = new THREE.Mesh(armGeo, riderJacketMat);
  armR.position.set(0.22, 0.32, -0.2);
  riderGroup.add(armL, armR);

  // Rider Head & Helmet
  const helmetGeo = new THREE.SphereGeometry(0.17, 20, 20);
  const helmet = new THREE.Mesh(helmetGeo, helmetMat);
  helmet.position.set(0.05, 0.7, 0);
  helmet.castShadow = true;

  // Dark Visor
  const visorGeo = new THREE.BoxGeometry(0.12, 0.09, 0.22);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0.12, 0.7, 0);
  riderGroup.add(helmet, visor);

  group.add(riderGroup);

  // Realistic Soft Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(0.8, 1.8, 0.6);
  group.add(shadow);

  return group;
}

/**
 * 3. Indian Bajaj Auto-Rickshaw (Tuk-Tuk)
 * Triangular 3-wheeler, iconic yellow top, green body, open side cabin
 */
export function createAutoRickshawModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'AutoRickshawModel';

  const yellowRoofMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.2 });
  const greenBodyMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4, metalness: 0.3 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.52,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.1, metalness: 0.9 });

  // Chassis / Lower Frame
  const chassisGeo = new THREE.BoxGeometry(2.4, 0.4, 1.25);
  const chassis = new THREE.Mesh(chassisGeo, blackMat);
  chassis.position.set(0, 0.35, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Lower Green Body Panels
  const bodyGeo = new THREE.BoxGeometry(2.2, 0.55, 1.28);
  const body = new THREE.Mesh(bodyGeo, greenBodyMat);
  body.position.set(-0.1, 0.72, 0);
  body.castShadow = true;
  group.add(body);

  // Iconic Curved Yellow Roof Canopy
  const roofGeo = new THREE.CylinderGeometry(0.68, 0.7, 2.3, 16, 1, false, 0, Math.PI);
  roofGeo.rotateZ(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, yellowRoofMat);
  roof.position.set(-0.05, 1.55, 0);
  roof.castShadow = true;
  group.add(roof);

  // Cabin Roof Supports / Pillars
  const pillarGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8);
  const pFrontL = new THREE.Mesh(pillarGeo, blackMat);
  pFrontL.position.set(0.7, 1.25, 0.55);
  const pFrontR = new THREE.Mesh(pillarGeo, blackMat);
  pFrontR.position.set(0.7, 1.25, -0.55);
  const pRearL = new THREE.Mesh(pillarGeo, blackMat);
  pRearL.position.set(-0.95, 1.25, 0.55);
  const pRearR = new THREE.Mesh(pillarGeo, blackMat);
  pRearR.position.set(-0.95, 1.25, -0.55);
  group.add(pFrontL, pFrontR, pRearL, pRearR);

  // Windshield
  const windshieldGeo = new THREE.BoxGeometry(0.04, 0.55, 1.05);
  windshieldGeo.rotateZ(Math.PI / 12);
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0.82, 1.25, 0);
  group.add(windshield);

  // Front Single Wheel (Tuk-Tuk distinctive)
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 20);
  wheelGeo.rotateX(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, blackMat);
  frontWheel.position.set(0.95, 0.24, 0);
  frontWheel.castShadow = true;
  group.add(frontWheel);

  // Rear Twin Wheels
  const rearWheelL = new THREE.Mesh(wheelGeo, blackMat);
  rearWheelL.position.set(-0.75, 0.24, 0.65);
  rearWheelL.castShadow = true;
  const rearWheelR = new THREE.Mesh(wheelGeo, blackMat);
  rearWheelR.position.set(-0.75, 0.24, -0.65);
  rearWheelR.castShadow = true;
  group.add(rearWheelL, rearWheelR);

  // Driver Handlebar
  const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8);
  barGeo.rotateX(Math.PI / 2);
  const handlebar = new THREE.Mesh(barGeo, chromeMat);
  handlebar.position.set(0.48, 0.88, 0);
  group.add(handlebar);

  // Headlight
  const headLightGeo = new THREE.SphereGeometry(0.09, 12, 12);
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const headlight = new THREE.Mesh(headLightGeo, headLightMat);
  headlight.position.set(1.12, 0.72, 0);
  group.add(headlight);

  // Driver Seat & Passenger Bench
  const driverSeatGeo = new THREE.BoxGeometry(0.35, 0.15, 0.45);
  const driverSeat = new THREE.Mesh(driverSeatGeo, blackMat);
  driverSeat.position.set(0.18, 0.68, 0);
  const passSeatGeo = new THREE.BoxGeometry(0.5, 0.18, 1.1);
  const passSeat = new THREE.Mesh(passSeatGeo, blackMat);
  passSeat.position.set(-0.65, 0.68, 0);
  group.add(driverSeat, passSeat);

  // Realistic Soft Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(1.5, 2.5, 0.65);
  group.add(shadow);

  return group;
}

/**
 * 4. Realistic 3D Pothole (Negative-Voxel Crater)
 * Real recessed cavity with fractured asphalt rim geometry and water layer
 */
export function createPotholeModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PotholeModel';

  // Crater depression rim (broken jagged asphalt ring)
  const rimGeo = new THREE.RingGeometry(0.65, 1.25, 24);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.95,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(0, 0.01, 0);
  group.add(rim);

  // Recessed cavity crater plunging downwards (z < 0)
  const cavityGeo = new THREE.CylinderGeometry(0.85, 0.55, 0.35, 24, 1, true);
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x090d13,
    roughness: 0.98,
    side: THREE.DoubleSide,
  });
  const cavity = new THREE.Mesh(cavityGeo, cavityMat);
  cavity.position.set(0, -0.175, 0);
  group.add(cavity);

  // Crater Floor with muddy water reflection
  const waterGeo = new THREE.CircleGeometry(0.58, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.8,
    reflectivity: 0.9,
    clearcoat: 1.0,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(0, -0.22, 0);
  group.add(water);

  // Fractured Asphalt Debris Chunks around edge
  const chunkGeo = new THREE.DodecahedronGeometry(0.08);
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const r = 0.85 + (i % 3) * 0.12;
    const chunk = new THREE.Mesh(chunkGeo, chunkMat);
    chunk.position.set(Math.cos(angle) * r, 0.04, Math.sin(angle) * r);
    chunk.rotation.set(i * 0.4, i * 0.7, 0);
    group.add(chunk);
  }

  return group;
}

/**
 * 5. BharatPath Autonomous Ego Vehicle (Tesla Model 3 / Cyber Sedan)
 * Aerodynamic silhouette, glass roof, rotating alloy wheels, roof lidar pod
 */
export function createAutonomousCarModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'AutonomousCarModel';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Pearl White Multi-Coat
    roughness: 0.25,
    metalness: 0.3,
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    transparent: true,
    opacity: 0.72,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
  });
  const blackTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const wheelTireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.85 });

  // Main Car Body (Aerodynamic wedge)
  const bodyGeo = new THREE.BoxGeometry(4.2, 0.7, 1.85);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, 0.55, 0);
  body.castShadow = true;
  group.add(body);

  // Cabin & Glass Roof (Curved teardrop canopy)
  const cabinGeo = new THREE.BoxGeometry(2.1, 0.58, 1.55);
  const cabin = new THREE.Mesh(cabinGeo, darkGlassMat);
  cabin.position.set(-0.25, 1.15, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Front Hood Slant
  const hoodGeo = new THREE.BoxGeometry(1.2, 0.15, 1.75);
  hoodGeo.rotateZ(Math.PI / 14);
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(1.4, 0.82, 0);
  group.add(hood);

  // Wheels (Front & Rear, Left & Right)
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 24);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.23, 16);
  rimGeo.rotateX(Math.PI / 2);

  const wheelPositions = [
    [1.3, 0.34, 0.95],
    [1.3, 0.34, -0.95],
    [-1.3, 0.34, 0.95],
    [-1.3, 0.34, -0.95],
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelTireMat);
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(rim);
    group.add(wheel);
  });

  // Headlights (Signature Tesla LED strips)
  const lightGeo = new THREE.BoxGeometry(0.08, 0.06, 0.4);
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
  });
  const hlL = new THREE.Mesh(lightGeo, lightMat);
  hlL.position.set(2.05, 0.65, 0.65);
  const hlR = new THREE.Mesh(lightGeo, lightMat);
  hlR.position.set(2.05, 0.65, -0.65);
  group.add(hlL, hlR);

  // Tail lights
  const tailGeo = new THREE.BoxGeometry(0.06, 0.08, 0.45);
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.2,
  });
  const tlL = new THREE.Mesh(tailGeo, tailMat);
  tlL.position.set(-2.08, 0.68, 0.65);
  const tlR = new THREE.Mesh(tailGeo, tailMat);
  tlR.position.set(-2.08, 0.68, -0.65);
  group.add(tlL, tlR);

  // BharatPath Sensor Pod on Roof (Camera + Solid-State LiDAR)
  const sensorPodGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.1, 16);
  const sensorPod = new THREE.Mesh(sensorPodGeo, blackTrimMat);
  sensorPod.position.set(0.1, 1.48, 0);

  // Glowing Cyan Ring (LiDAR Active Pulse)
  const lidarRingGeo = new THREE.TorusGeometry(0.13, 0.02, 8, 24);
  lidarRingGeo.rotateX(Math.PI / 2);
  const lidarRingMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  const ring = new THREE.Mesh(lidarRingGeo, lidarRingMat);
  sensorPod.add(ring);
  group.add(sensorPod);

  // Realistic Soft Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(2.2, 4.4, 0.7);
  group.add(shadow);

  return group;
}

/**
 * 6. Indian Commercial / Private Passenger Car (Maruti Suzuki Swift / Dzire archetype)
 * Authentic sub-4-meter Indian compact sedan:
 * - Distinctive chrome front grille with badge
 * - Slanted halogen headlamps + fog lamps
 * - Metallic navy blue paint finish
 * - Front & rear Indian license plates ("DL 03 CA 2026")
 * - Side mirrors, windshield wipers, A/B/C pillar glasshouse
 * - Detailed wheels with alloy rims and rubber tires
 * - Ambient occlusion contact shadow
 */
export function createIndianCarModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'IndianCarModel';

  // Materials
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8, // Royal Pacific Blue Metallic
    roughness: 0.35,
    metalness: 0.45,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.1,
    metalness: 0.95,
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    transparent: true,
    opacity: 0.7,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const blackTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 });
  const numberPlateMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Main Chassis Lower Body (Sub-4m length = ~3.95m, width = 1.74m)
  const lowerBodyGeo = new THREE.BoxGeometry(3.95, 0.58, 1.74);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMat);
  lowerBody.position.set(0, 0.48, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Curved Passenger Cabin
  const cabinGeo = new THREE.BoxGeometry(2.1, 0.62, 1.52);
  const cabin = new THREE.Mesh(cabinGeo, darkGlassMat);
  cabin.position.set(-0.15, 1.05, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof Panel
  const roofGeo = new THREE.BoxGeometry(2.0, 0.06, 1.48);
  const roof = new THREE.Mesh(roofGeo, paintMat);
  roof.position.set(-0.15, 1.36, 0);
  roof.castShadow = true;
  group.add(roof);

  // Front Engine Hood (Slight rake forward)
  const hoodGeo = new THREE.BoxGeometry(1.05, 0.12, 1.68);
  hoodGeo.rotateZ(Math.PI / 18);
  const hood = new THREE.Mesh(hoodGeo, paintMat);
  hood.position.set(1.4, 0.76, 0);
  hood.castShadow = true;
  group.add(hood);

  // Rear Trunk Deck
  const trunkGeo = new THREE.BoxGeometry(0.78, 0.18, 1.68);
  const trunk = new THREE.Mesh(trunkGeo, paintMat);
  trunk.position.set(-1.55, 0.76, 0);
  trunk.castShadow = true;
  group.add(trunk);

  // Chrome Front Hexagonal Grille
  const grilleGeo = new THREE.BoxGeometry(0.08, 0.24, 0.85);
  const grille = new THREE.Mesh(grilleGeo, blackTrimMat);
  grille.position.set(1.98, 0.46, 0);
  const grilleBorder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.88), chromeMat);
  grilleBorder.position.set(1.97, 0.46, 0);
  group.add(grille, grilleBorder);

  // Headlamps (Clear Polycarbonate with dual projector reflector)
  const lampGeo = new THREE.BoxGeometry(0.12, 0.14, 0.38);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
    roughness: 0.1,
  });
  const lampL = new THREE.Mesh(lampGeo, lampMat);
  lampL.position.set(1.94, 0.62, 0.62);
  lampL.rotation.y = -0.15;
  const lampR = new THREE.Mesh(lampGeo, lampMat);
  lampR.position.set(1.94, 0.62, -0.62);
  lampR.rotation.y = 0.15;
  group.add(lampL, lampR);

  // Lower Bumper Fog Lamps
  const fogGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12);
  fogGeo.rotateZ(Math.PI / 2);
  const fogMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
  const fogL = new THREE.Mesh(fogGeo, fogMat);
  fogL.position.set(1.97, 0.25, 0.65);
  const fogR = new THREE.Mesh(fogGeo, fogMat);
  fogR.position.set(1.97, 0.25, -0.65);
  group.add(fogL, fogR);

  // Rear Tail Lights (Distinctive wrap-around C-shape red LED clusters)
  const tailGeo = new THREE.BoxGeometry(0.1, 0.18, 0.35);
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xdc2626,
    emissiveIntensity: 0.8,
  });
  const tlL = new THREE.Mesh(tailGeo, tailMat);
  tlL.position.set(-1.97, 0.66, 0.64);
  const tlR = new THREE.Mesh(tailGeo, tailMat);
  tlR.position.set(-1.97, 0.66, -0.64);
  group.add(tlL, tlR);

  // Indian License Plates ("DL 03 CA 2026")
  const plateGeo = new THREE.BoxGeometry(0.04, 0.11, 0.45);
  const plateFront = new THREE.Mesh(plateGeo, numberPlateMat);
  plateFront.position.set(2.0, 0.28, 0);
  const plateRear = new THREE.Mesh(plateGeo, numberPlateMat);
  plateRear.position.set(-2.0, 0.48, 0);
  group.add(plateFront, plateRear);

  // Side Mirrors (Left & Right)
  const mirrorGeo = new THREE.BoxGeometry(0.14, 0.1, 0.18);
  const mirrorL = new THREE.Mesh(mirrorGeo, paintMat);
  mirrorL.position.set(0.72, 0.92, 0.84);
  const mirrorR = new THREE.Mesh(mirrorGeo, paintMat);
  mirrorR.position.set(0.72, 0.92, -0.84);
  group.add(mirrorL, mirrorR);

  // 4 Realistic Wheels (Tire + 5-spoke Alloy Rim)
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 20);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.21, 16);
  rimGeo.rotateX(Math.PI / 2);

  const wheelPositions = [
    [1.2, 0.31, 0.88],
    [1.2, 0.31, -0.88],
    [-1.2, 0.31, 0.88],
    [-1.2, 0.31, -0.88],
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, alloyMat);
    wheel.add(rim);
    group.add(wheel);
  });

  // Soft Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(2.1, 4.2, 0.68);
  group.add(shadow);

  return group;
}

/**
 * 7. Iconic Indian Highway Heavy Goods Carrier (Tata 1613 / Ashok Leyland Truck)
 * Traditional decorated Indian highway lorry:
 * - Bright Saffron & Marigold hand-painted driver cabin
 * - Carved decorative wooden roof canopy crest ("Crown" visor)
 * - Heavy steel front bumper with yellow-black diagonal hazard stripes
 * - Vertical chrome exhaust chimney behind cab
 * - High wooden sideboard cargo bed with multi-tier painted panels
 * - "HORN OK PLEASE" rear panel & mudflaps
 * - Dual rear axle wheels (6 heavy tires)
 * - Full ambient contact shadow
 */
export function createIndianTruckModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'IndianTruckModel';

  // Materials
  const saffronCabMat = new THREE.MeshStandardMaterial({
    color: 0xea580c, // Bright Indian Saffron Orange
    roughness: 0.4,
    metalness: 0.2,
  });
  const yellowCrestMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15, // Golden Marigold Yellow
    roughness: 0.3,
    metalness: 0.1,
  });
  const turquoiseBodyMat = new THREE.MeshStandardMaterial({
    color: 0x0891b2, // Rich Turquoise Blue cargo bed
    roughness: 0.5,
    metalness: 0.2,
  });
  const woodPlankMat = new THREE.MeshStandardMaterial({
    color: 0xb45309, // Amber stained wood planks
    roughness: 0.8,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.9,
    metalness: 0.7,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.1,
    metalness: 0.95,
  });
  const hazardStripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.4,
  });
  const heavyTireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const wheelHubMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });

  // 1. Heavy Ladder Steel Chassis Frame
  const chassisGeo = new THREE.BoxGeometry(7.6, 0.45, 1.4);
  const chassis = new THREE.Mesh(chassisGeo, chassisMat);
  chassis.position.set(0, 0.55, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // 2. Driver Cabin (Forward-control COE cabin)
  const cabGeo = new THREE.BoxGeometry(1.8, 1.55, 2.3);
  const cab = new THREE.Mesh(cabGeo, saffronCabMat);
  cab.position.set(2.4, 1.55, 0);
  cab.castShadow = true;
  group.add(cab);

  // Traditional Carved Roof Crown / Visor (Ornate top canopy)
  const crestGeo = new THREE.BoxGeometry(1.9, 0.45, 2.45);
  const crest = new THREE.Mesh(crestGeo, yellowCrestMat);
  crest.position.set(2.4, 2.45, 0);
  crest.castShadow = true;
  group.add(crest);

  // Large Windshield (Two-piece split toughened glass)
  const windshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfdbfe,
    transparent: true,
    opacity: 0.56,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const glassGeo = new THREE.BoxGeometry(0.08, 0.65, 2.05);
  const windshield = new THREE.Mesh(glassGeo, windshieldMat);
  windshield.position.set(3.32, 1.7, 0);
  group.add(windshield);

  // Heavy Front Bumper with Yellow & Black Warning Stripes
  const bumperGeo = new THREE.BoxGeometry(0.35, 0.4, 2.45);
  const bumper = new THREE.Mesh(bumperGeo, hazardStripeMat);
  bumper.position.set(3.4, 0.45, 0);
  bumper.castShadow = true;
  group.add(bumper);

  // Front Circular Headlamps with Protective Metal Mesh Grille
  const lampGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16);
  lampGeo.rotateZ(Math.PI / 2);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.0,
  });
  const lampL = new THREE.Mesh(lampGeo, lampMat);
  lampL.position.set(3.52, 0.55, 0.85);
  const lampR = new THREE.Mesh(lampGeo, lampMat);
  lampR.position.set(3.52, 0.55, -0.85);
  group.add(lampL, lampR);

  // Vertical Chrome Exhaust Stack (behind cab on passenger side)
  const pipeGeo = new THREE.CylinderGeometry(0.07, 0.07, 2.6, 12);
  const exhaustPipe = new THREE.Mesh(pipeGeo, chromeMat);
  exhaustPipe.position.set(1.4, 2.1, 1.0);
  group.add(exhaustPipe);

  // Cylindrical Diesel Fuel Tank (under left chassis)
  const tankGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.3, 16);
  tankGeo.rotateZ(Math.PI / 2);
  const fuelTank = new THREE.Mesh(tankGeo, chromeMat);
  fuelTank.position.set(0.6, 0.55, 0.95);
  fuelTank.castShadow = true;
  group.add(fuelTank);

  // 3. Wooden Sideboard Cargo Bed (High-walled open payload container)
  const bedFloorGeo = new THREE.BoxGeometry(5.2, 0.15, 2.4);
  const bedFloor = new THREE.Mesh(bedFloorGeo, woodPlankMat);
  bedFloor.position.set(-0.95, 1.0, 0);
  bedFloor.castShadow = true;
  group.add(bedFloor);

  // Side Walls with Indian Truck Art multi-tier panels
  const wallGeo = new THREE.BoxGeometry(5.2, 1.4, 0.1);
  const wallL = new THREE.Mesh(wallGeo, turquoiseBodyMat);
  wallL.position.set(-0.95, 1.7, 1.15);
  wallL.castShadow = true;
  const wallR = new THREE.Mesh(wallGeo, turquoiseBodyMat);
  wallR.position.set(-0.95, 1.7, -1.15);
  wallR.castShadow = true;
  group.add(wallL, wallR);

  // Decorative Horizontal Yellow Striping on Cargo Walls
  const stripeGeo = new THREE.BoxGeometry(5.22, 0.12, 0.12);
  const stripeL = new THREE.Mesh(stripeGeo, yellowCrestMat);
  stripeL.position.set(-0.95, 1.75, 1.15);
  const stripeR = new THREE.Mesh(stripeGeo, yellowCrestMat);
  stripeR.position.set(-0.95, 1.75, -1.15);
  group.add(stripeL, stripeR);

  // Tailgate with "HORN OK PLEASE" Signboard
  const tailgateGeo = new THREE.BoxGeometry(0.1, 1.4, 2.4);
  const tailgate = new THREE.Mesh(tailgateGeo, yellowCrestMat);
  tailgate.position.set(-3.55, 1.7, 0);
  tailgate.castShadow = true;
  group.add(tailgate);

  const signBoardGeo = new THREE.BoxGeometry(0.12, 0.45, 1.8);
  const signBoardMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 }); // Bold Red Plate
  const signBoard = new THREE.Mesh(signBoardGeo, signBoardMat);
  signBoard.position.set(-3.56, 1.6, 0);
  group.add(signBoard);

  // Mudflaps with Reflectors
  const flapGeo = new THREE.BoxGeometry(0.04, 0.4, 0.5);
  const flapMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const flapL = new THREE.Mesh(flapGeo, flapMat);
  flapL.position.set(-3.45, 0.35, 0.85);
  const flapR = new THREE.Mesh(flapGeo, flapMat);
  flapR.position.set(-3.45, 0.35, -0.85);
  group.add(flapL, flapR);

  // 4. Heavy Truck Wheels (2 Steer + 4 Rear Dual Wheels)
  const truckTireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 24);
  truckTireGeo.rotateX(Math.PI / 2);
  const truckHubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.33, 16);
  truckHubGeo.rotateX(Math.PI / 2);

  // Front Steer Axle (x = 2.4)
  const frontWheelL = new THREE.Mesh(truckTireGeo, heavyTireMat);
  frontWheelL.position.set(2.4, 0.48, 1.05);
  frontWheelL.castShadow = true;
  frontWheelL.add(new THREE.Mesh(truckHubGeo, wheelHubMat));
  const frontWheelR = new THREE.Mesh(truckTireGeo, heavyTireMat);
  frontWheelR.position.set(2.4, 0.48, -1.05);
  frontWheelR.castShadow = true;
  frontWheelR.add(new THREE.Mesh(truckHubGeo, wheelHubMat));
  group.add(frontWheelL, frontWheelR);

  // Dual Rear Axles (x = -1.6 and x = -2.8)
  [-1.5, -2.7].forEach((axleX) => {
    // Left outer & inner
    const wL1 = new THREE.Mesh(truckTireGeo, heavyTireMat);
    wL1.position.set(axleX, 0.48, 1.15);
    wL1.castShadow = true;
    wL1.add(new THREE.Mesh(truckHubGeo, wheelHubMat));
    const wL2 = new THREE.Mesh(truckTireGeo, heavyTireMat);
    wL2.position.set(axleX, 0.48, 0.8);
    wL2.castShadow = true;

    // Right outer & inner
    const wR1 = new THREE.Mesh(truckTireGeo, heavyTireMat);
    wR1.position.set(axleX, 0.48, -1.15);
    wR1.castShadow = true;
    wR1.add(new THREE.Mesh(truckHubGeo, wheelHubMat));
    const wR2 = new THREE.Mesh(truckTireGeo, heavyTireMat);
    wR2.position.set(axleX, 0.48, -0.8);
    wR2.castShadow = true;

    group.add(wL1, wL2, wR1, wR2);
  });

  // Full Ground Ambient Occlusion Contact Shadow
  const shadow = createContactShadowMesh(2.8, 7.8, 0.72);
  group.add(shadow);

  return group;
}

/**
 * 8. Pedestrian Model (Indian Commuter / Pedestrian)
 * Realistic human figure with torso, shirt/kurta, trousers, head, and walking stride
 */
export function createPedestrianModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PedestrianModel';

  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.8 }); // Sky Blue
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }); // Charcoal
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9a6b47, roughness: 0.7 }); // Indian skin tone
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

  // Torso / Shirt
  const torsoGeo = new THREE.BoxGeometry(0.38, 0.55, 0.24);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 1.08, 0);
  torso.castShadow = true;
  group.add(torso);

  // Head & Neck
  const neckGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 1.38, 0);
  group.add(neck);

  const headGeo = new THREE.SphereGeometry(0.12, 16, 16);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.52, 0);
  head.castShadow = true;
  group.add(head);

  // Hair
  const hairGeo = new THREE.SphereGeometry(0.125, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.54, 0);
  group.add(hair);

  // Arms (Slight walking swing)
  const armGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.48, 8);
  const armL = new THREE.Mesh(armGeo, shirtMat);
  armL.position.set(0.08, 1.05, 0.22);
  armL.rotation.z = -0.25;
  armL.castShadow = true;

  const armR = new THREE.Mesh(armGeo, shirtMat);
  armR.position.set(-0.08, 1.05, -0.22);
  armR.rotation.z = 0.25;
  armR.castShadow = true;
  group.add(armL, armR);

  // Legs in Walking Stride
  const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.72, 8);
  const shoeGeo = new THREE.BoxGeometry(0.18, 0.08, 0.11);

  // Left Leg (Stepping forward)
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(0.12, 0.46, 0.1);
  legL.rotation.z = -0.2;
  legL.castShadow = true;
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(0.2, 0.04, 0.1);
  shoeL.castShadow = true;
  group.add(legL, shoeL);

  // Right Leg (Trailing back)
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(-0.12, 0.46, -0.1);
  legR.rotation.z = 0.2;
  legR.castShadow = true;
  const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
  shoeR.position.set(-0.2, 0.04, -0.1);
  shoeR.castShadow = true;
  group.add(legR, shoeR);

  // Soft Pedestrian Contact Shadow
  const shadow = createContactShadowMesh(0.8, 0.8, 0.55);
  group.add(shadow);

  return group;
}

/**
 * 9. Indian Traffic Police / PWD Road Barricade
 * Heavy welded steel frame with red/white diagonal reflective chevron caution panels
 */
export function createIndianBarricadeModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'IndianBarricadeModel';

  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2, metalness: 0.9 });

  // Outer Tubular Frame
  const frameBarGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.8, 12);
  frameBarGeo.rotateZ(Math.PI / 2);
  const topBar = new THREE.Mesh(frameBarGeo, pipeMat);
  topBar.position.set(0, 1.15, 0);
  const bottomBar = new THREE.Mesh(frameBarGeo, pipeMat);
  bottomBar.position.set(0, 0.35, 0);
  group.add(topBar, bottomBar);

  // Vertical End Posts
  const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 12);
  const postL = new THREE.Mesh(postGeo, pipeMat);
  postL.position.set(-0.9, 0.6, 0);
  const postR = new THREE.Mesh(postGeo, pipeMat);
  postR.position.set(0.9, 0.6, 0);
  group.add(postL, postR);

  // Triangular Support Feet (A-frame legs)
  const legGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8);
  [-0.9, 0.9].forEach((px) => {
    const footF = new THREE.Mesh(legGeo, steelMat);
    footF.position.set(px, 0.25, 0.25);
    footF.rotation.x = Math.PI / 6;
    footF.castShadow = true;
    const footB = new THREE.Mesh(legGeo, steelMat);
    footB.position.set(px, 0.25, -0.25);
    footB.rotation.x = -Math.PI / 6;
    footB.castShadow = true;
    group.add(footF, footB);
  });

  // Chevron Striped Caution Panel
  const panelGeo = new THREE.BoxGeometry(1.65, 0.55, 0.04);
  const panel = new THREE.Mesh(panelGeo, redMat);
  panel.position.set(0, 0.75, 0);
  panel.castShadow = true;
  group.add(panel);

  // Reflective White Diagonal Stripes
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.53, 0.05), whiteMat);
    stripe.position.set(i * 0.24, 0.75, 0);
    stripe.rotation.z = Math.PI / 5;
    group.add(stripe);
  }

  // Flashing Amber Hazard Beacon on top
  const beaconGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(0, 1.22, 0);
  group.add(beacon);

  // Ground Contact Shadow
  const shadow = createContactShadowMesh(1.0, 2.0, 0.55);
  group.add(shadow);

  return group;
}

/**
 * 10. Degraded Asphalt Rough Patch / Gravel Debris
 * Multi-layer eroded tarmac with aggregate stones
 */
export function createRoughPatchModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RoughPatchModel';

  const patchGeo = new THREE.PlaneGeometry(3.2, 1.8, 12, 8);
  patchGeo.rotateX(-Math.PI / 2);
  const patchMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.98,
  });
  const patch = new THREE.Mesh(patchGeo, patchMat);
  patch.position.set(0, 0.005, 0);
  patch.receiveShadow = true;
  group.add(patch);

  // Gravel rocks and aggregate clusters
  const pebbleGeo = new THREE.DodecahedronGeometry(0.06);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  for (let i = 0; i < 14; i++) {
    const pebble = new THREE.Mesh(pebbleGeo, pebbleMat);
    pebble.position.set((Math.random() - 0.5) * 2.6, 0.03, (Math.random() - 0.5) * 1.3);
    pebble.rotation.set(Math.random(), Math.random(), 0);
    pebble.castShadow = true;
    group.add(pebble);
  }

  return group;
}

