import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AutonomousVehicle,
  CameraMode,
  CandidateTrajectory,
  ReplanningEvent,
  RoadHazard,
  RoadModel,
  RoadUser,
} from '../types';
import {
  createAutonomousCarModel,
  createAutoRickshawModel,
  createCattleModel,
  createIndianBarricadeModel,
  createIndianCarModel,
  createIndianTruckModel,
  createMotorcycleWithRider,
  createPedestrianModel,
  createPotholeModel,
  createRoughPatchModel,
} from '../utils/procedural3DModels';

interface ThreeDSimulationCanvasProps {
  road: RoadModel;
  hazards: RoadHazard[];
  roadUsers: RoadUser[];
  vehicle: AutonomousVehicle;
  candidateTrajectories: CandidateTrajectory[];
  selectedTrajectory: CandidateTrajectory;
  replanningEvent: ReplanningEvent;
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  showPaths: boolean;
  showSafetyZones: boolean;
  showPredictions: boolean;
  showHeatmap: boolean;
}

// Pre-allocated math helpers to avoid GC churn in the render loop
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tire wear lanes
    const wearGrad = ctx.createLinearGradient(0, 0, 0, 512);
    wearGrad.addColorStop(0.0, 'rgba(30,34,40,0.4)');
    wearGrad.addColorStop(0.25, 'rgba(20,23,28,0.22)');
    wearGrad.addColorStop(0.5, 'rgba(58,64,72,0.18)');
    wearGrad.addColorStop(0.75, 'rgba(20,23,28,0.22)');
    wearGrad.addColorStop(1.0, 'rgba(30,34,40,0.4)');
    ctx.fillStyle = wearGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Fine aggregate mineral grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const shade = 40 + Math.floor(Math.random() * 42);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }

    // Occasional faint hairline cracks
    ctx.strokeStyle = 'rgba(18, 20, 24, 0.35)';
    ctx.lineWidth = 1;
    for (let c = 0; c < 6; c++) {
      let cx = Math.random() * 512;
      let cy = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 7; s++) {
        cx += (Math.random() - 0.5) * 28;
        cy += (Math.random() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createShoulderTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8b7355';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 110 + Math.floor(Math.random() * 55);
      const g = 90 + Math.floor(Math.random() * 48);
      const b = 65 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHeatmapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0.0, 'rgba(239, 68, 68, 0.72)');
    grad.addColorStop(0.45, 'rgba(245, 158, 11, 0.38)');
    grad.addColorStop(0.8, 'rgba(245, 158, 11, 0.1)');
    grad.addColorStop(1.0, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadsideTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const leafColors = [0x3f6a34, 0x4b7d3b, 0x35592b];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.2, 8), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  tree.add(trunk);

  const canopyOffsets = [
    [0, 3.0, 0, 1.35],
    [0.65, 2.6, 0.4, 0.95],
    [-0.6, 2.7, -0.35, 1.0],
    [0.15, 3.7, -0.25, 0.9],
  ];
  canopyOffsets.forEach(([x, y, z, r], i) => {
    const foliage = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({
        color: leafColors[i % leafColors.length],
        roughness: 0.88,
      }),
    );
    foliage.position.set(x, y, z);
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    tree.add(foliage);
  });

  tree.scale.setScalar(scale);
  return tree;
}

function buildRibbonGeometry(
  waypoints: { x: number; y: number }[],
  halfWidth: number,
  yOffset: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const count = waypoints.length;

  for (let i = 0; i < count; i++) {
    const p = waypoints[i];
    const prev = waypoints[Math.max(0, i - 1)];
    const next = waypoints[Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.y - prev.y;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;

    positions.push(p.x + nx * halfWidth, yOffset, p.y + nz * halfWidth);
    positions.push(p.x - nx * halfWidth, yOffset, p.y - nz * halfWidth);

    if (i < count - 1) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = i * 2 + 2;
      const d = i * 2 + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export const ThreeDSimulationCanvas: React.FC<ThreeDSimulationCanvasProps> = ({
  road,
  hazards,
  roadUsers,
  vehicle,
  candidateTrajectories,
  selectedTrajectory,
  replanningEvent,
  cameraMode,
  onCameraModeChange,
  showPaths,
  showSafetyZones,
  showPredictions,
  showHeatmap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);

  // Scene sub-groups rebuilt cleanly on state/scenario changes
  const envGroupRef = useRef<THREE.Group | null>(null);
  const pathGroupRef = useRef<THREE.Group | null>(null);
  const predictionGroupRef = useRef<THREE.Group | null>(null);
  const safetyGroupRef = useRef<THREE.Group | null>(null);
  const heatmapGroupRef = useRef<THREE.Group | null>(null);
  const egoCarRef = useRef<THREE.Group | null>(null);

  const userMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const hazardMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const texturesRef = useRef<{
    asphalt?: THREE.CanvasTexture;
    shoulder?: THREE.CanvasTexture;
    heatmap?: THREE.CanvasTexture;
  }>({});

  // Mutable refs read inside the continuous rAF loop (zero React re-renders!)
  const vehicleRef = useRef<AutonomousVehicle>(vehicle);
  vehicleRef.current = vehicle;
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const onCameraModeChangeRef = useRef(onCameraModeChange);
  onCameraModeChangeRef.current = onCameraModeChange;
  const lastEgoXRef = useRef<number>(vehicle.x);

  // One-time WebGL setup
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcbd8e6);
    scene.fog = new THREE.FogExp2(0xcbd8e6, 0.009);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 260);
    camera.position.set(vehicleRef.current.x - 10, 4.6, vehicleRef.current.y + 0.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    // Studio environment map for crisp metallic & glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    texturesRef.current = {
      asphalt: createAsphaltTexture(maxAniso),
      shoulder: createShoulderTexture(maxAniso),
      heatmap: createHeatmapTexture(),
    };

    container.replaceChildren(renderer.domElement);

    // WebGL context loss/restore guards
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Orbit controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 2.5;
    controls.maxDistance = 90;
    controls.target.set(vehicleRef.current.x + 12, 0.6, vehicleRef.current.y);
    controls.update();
    controlsRef.current = controls;

    // When the user manually drags or zooms, switch to Orbit mode so camera never fights them
    const handleControlStart = () => {
      if (cameraModeRef.current !== 'ORBIT') {
        cameraModeRef.current = 'ORBIT';
        onCameraModeChangeRef.current('ORBIT');
      }
    };
    controls.addEventListener('start', handleControlStart);

    // Warm/Cool 3-point outdoor lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdceeff, 0x7d6b52, 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4df, 1.85);
    sunLight.position.set(24, 34, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);
    sunLightRef.current = sunLight;

    const rimLight = new THREE.DirectionalLight(0xbad4f0, 0.45);
    rimLight.position.set(-20, 16, -24);
    scene.add(rimLight);

    // Scene layer groups
    const envGroup = new THREE.Group();
    const pathGroup = new THREE.Group();
    const predictionGroup = new THREE.Group();
    const safetyGroup = new THREE.Group();
    const heatmapGroup = new THREE.Group();
    scene.add(envGroup, heatmapGroup, safetyGroup, predictionGroup, pathGroup);
    envGroupRef.current = envGroup;
    pathGroupRef.current = pathGroup;
    predictionGroupRef.current = predictionGroup;
    safetyGroupRef.current = safetyGroup;
    heatmapGroupRef.current = heatmapGroup;

    // Persistent ego vehicle model
    const egoCar = createAutonomousCarModel();
    egoCar.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    scene.add(egoCar);
    egoCarRef.current = egoCar;

    // Resize observer for responsive container
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, entry.contentRect.width);
        const h = Math.max(320, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Animation loop with software WebGL pacing guard
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = (now?: number) => {
      if (disposed) return;
      const current = typeof now === 'number' ? now : performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (current - lastTime) / 1000));
      lastTime = current;

      const v = vehicleRef.current;
      const jumped = Math.abs(v.x - lastEgoXRef.current) > 12;
      lastEgoXRef.current = v.x;

      // Update ego vehicle smoothly
      if (egoCarRef.current) {
        egoCarRef.current.position.set(v.x, 0, v.y);
        egoCarRef.current.rotation.y = -(v.headingDeg * Math.PI) / 180;
      }

      // Move sun shadow frustum with ego car
      if (sunLightRef.current) {
        sunLightRef.current.position.set(v.x + 22, 34, 18);
        sunLightRef.current.target.position.set(v.x + 10, 0, 0);
        sunLightRef.current.target.updateMatrixWorld();
      }

      // Smooth damped camera tracking (never fights user in ORBIT mode)
      const mode = cameraModeRef.current;
      if (mode === 'CHASE') {
        _targetCamPos.set(v.x - 10.5, 4.4, v.y * 0.72);
        _targetLookAt.set(v.x + 15, 0.7, v.y * 0.85);
        if (jumped) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 7, dt);
        }
      } else if (mode === 'COCKPIT') {
        const rad = (v.headingDeg * Math.PI) / 180;
        _targetCamPos.set(v.x + Math.cos(rad) * 0.45, 1.32, v.y + Math.sin(rad) * 0.45);
        _targetLookAt.set(v.x + Math.cos(rad) * 28, 0.75, v.y + Math.sin(rad) * 28);
        if (jumped) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
        } else {
          camera.position.lerp(_targetCamPos, Math.min(1, dt * 12));
          controls.target.lerp(_targetLookAt, Math.min(1, dt * 12));
        }
      } else if (mode === 'TOP_DOWN') {
        _targetCamPos.set(v.x + 16, 36, v.y + 0.01);
        _targetLookAt.set(v.x + 16, 0, v.y);
        if (jumped) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 6, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 6, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 6, dt);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick());
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      texturesRef.current.asphalt?.dispose();
      texturesRef.current.shoulder?.dispose();
      texturesRef.current.heatmap?.dispose();
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  // Rebuild road & roadside environment whenever scenario road dimensions change
  useEffect(() => {
    const envGroup = envGroupRef.current;
    if (!envGroup) return;

    while (envGroup.children.length > 0) {
      const child = envGroup.children.pop()!;
      disposeObject3D(child);
      envGroup.remove(child);
    }

    const roadLen = road.lengthMeters || 120;
    const roadW = road.widthMeters || 7.4;
    const shoulderW = road.shoulderWidth || 1.4;
    const totalLen = roadLen + 140;

    // Far surrounding terrain extending smoothly into horizon fog
    const terrainGeo = new THREE.PlaneGeometry(totalLen + 120, 220);
    terrainGeo.rotateX(-Math.PI / 2);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x8f9473,
      roughness: 0.96,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.set(roadLen / 2, -0.06, 0);
    terrain.receiveShadow = true;
    envGroup.add(terrain);

    // Asphalt surface with procedural texture
    const asphaltTex = texturesRef.current.asphalt;
    if (asphaltTex) {
      asphaltTex.repeat.set(Math.max(4, Math.round(roadLen / 8)), 1);
      asphaltTex.needsUpdate = true;
    }
    const roadGeo = new THREE.PlaneGeometry(roadLen + 60, roadW);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex || null,
      color: asphaltTex ? 0xffffff : 0x3b4048,
      roughness: 0.88,
      metalness: 0.05,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(roadLen / 2 + 10, 0, 0);
    roadMesh.receiveShadow = true;
    envGroup.add(roadMesh);

    // Gravel shoulders
    const shoulderTex = texturesRef.current.shoulder;
    if (shoulderTex) {
      shoulderTex.repeat.set(Math.max(8, Math.round(roadLen / 6)), 1);
      shoulderTex.needsUpdate = true;
    }
    const shoulderGeo = new THREE.PlaneGeometry(roadLen + 60, shoulderW);
    shoulderGeo.rotateX(-Math.PI / 2);
    const shoulderMat = new THREE.MeshStandardMaterial({
      map: shoulderTex || null,
      color: shoulderTex ? 0xffffff : 0x8b7355,
      roughness: 0.96,
    });
    const leftShoulder = new THREE.Mesh(shoulderGeo, shoulderMat);
    leftShoulder.position.set(roadLen / 2 + 10, -0.015, -roadW / 2 - shoulderW / 2);
    leftShoulder.receiveShadow = true;
    const rightShoulder = new THREE.Mesh(shoulderGeo, shoulderMat);
    rightShoulder.position.set(roadLen / 2 + 10, -0.015, roadW / 2 + shoulderW / 2);
    rightShoulder.receiveShadow = true;
    envGroup.add(leftShoulder, rightShoulder);

    // Painted edge lines (slightly worn)
    if (road.laneDividers.length > 0) {
      const edgeGeo = new THREE.PlaneGeometry(roadLen + 40, 0.14);
      edgeGeo.rotateX(-Math.PI / 2);
      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const leftEdge = new THREE.Mesh(edgeGeo, edgeMat);
      leftEdge.position.set(roadLen / 2 + 5, 0.01, -roadW / 2 + 0.15);
      const rightEdge = new THREE.Mesh(edgeGeo, edgeMat);
      rightEdge.position.set(roadLen / 2 + 5, 0.01, roadW / 2 - 0.15);
      envGroup.add(leftEdge, rightEdge);

      // Dashed centerline dividers matching scenario definition
      const dashGeo = new THREE.PlaneGeometry(3.2, 0.14);
      dashGeo.rotateX(-Math.PI / 2);
      const dashMat = new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      for (const seg of road.laneDividers) {
        if (seg.length < 2) continue;
        const startX = seg[0].x;
        const endX = seg[seg.length - 1].x;
        for (let x = startX + 2; x < endX - 2; x += 7.5) {
          const dash = new THREE.Mesh(dashGeo, dashMat);
          dash.position.set(x, 0.012, 0);
          envGroup.add(dash);
        }
      }
    }

    // Finish gate strip marking corridor goal
    const finishX = roadLen - 10;
    const finishGeo = new THREE.PlaneGeometry(0.9, roadW);
    finishGeo.rotateX(-Math.PI / 2);
    const finishMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const finishStrip = new THREE.Mesh(finishGeo, finishMat);
    finishStrip.position.set(finishX, 0.015, 0);
    envGroup.add(finishStrip);

    // Roadside trees & reflector bollards for spatial speed reference
    const postGeo = new THREE.BoxGeometry(0.14, 0.65, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
    const postBandMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (let x = 8; x < roadLen + 15; x += 18) {
      const zBase = roadW / 2 + shoulderW + 0.35;
      [-1, 1].forEach((side) => {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(x, 0.32, side * zBase);
        post.castShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.15), postBandMat);
        band.position.set(x, 0.5, side * zBase);
        envGroup.add(post, band);
      });
    }

    // Natural trees staggered along both sides
    for (let x = 6; x < roadLen + 35; x += 22) {
      const leftOffset = (x % 44 === 6 ? 1.8 : 4.2);
      const treeL = createRoadsideTree(0.85 + ((x * 13) % 5) * 0.08);
      treeL.position.set(x + ((x * 7) % 6), 0, -(roadW / 2 + shoulderW + leftOffset));
      envGroup.add(treeL);

      const treeR = createRoadsideTree(0.9 + ((x * 11) % 4) * 0.09);
      treeR.position.set(x + 9, 0, roadW / 2 + shoulderW + 2.6 + ((x * 5) % 3));
      envGroup.add(treeR);
    }
  }, [road]);

  // Synchronize road users, hazards, paths, safety zones, predictions & heatmap
  useEffect(() => {
    const scene = sceneRef.current;
    const pathGroup = pathGroupRef.current;
    const predictionGroup = predictionGroupRef.current;
    const safetyGroup = safetyGroupRef.current;
    const heatmapGroup = heatmapGroupRef.current;
    if (!scene || !pathGroup || !predictionGroup || !safetyGroup || !heatmapGroup) return;

    // 1. Sync Road Users (add, update, remove defunct!)
    const activeUserIds = new Set<string>();
    for (const u of roadUsers) {
      activeUserIds.add(u.id);
      let mesh = userMeshesRef.current.get(u.id);
      if (!mesh) {
        if (u.class === 'animal') mesh = createCattleModel();
        else if (u.class === 'bike' || u.class === 'cyclist') mesh = createMotorcycleWithRider();
        else if (u.class === 'auto') mesh = createAutoRickshawModel();
        else if (u.class === 'truck') mesh = createIndianTruckModel();
        else if (u.class === 'pedestrian') mesh = createPedestrianModel();
        else mesh = createIndianCarModel();

        mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        scene.add(mesh);
        userMeshesRef.current.set(u.id, mesh);
      }
      mesh.position.set(u.x, 0, u.y);
      mesh.rotation.y = -(u.headingDeg * Math.PI) / 180;
    }

    userMeshesRef.current.forEach((mesh, id) => {
      if (!activeUserIds.has(id)) {
        scene.remove(mesh);
        disposeObject3D(mesh);
        userMeshesRef.current.delete(id);
      }
    });

    // 2. Sync Hazards (add, update, AND remove defunct hazards on scenario switch/reset!)
    const activeHazardIds = new Set<string>();
    for (const h of hazards) {
      activeHazardIds.add(h.id);
      let hMesh = hazardMeshesRef.current.get(h.id);
      if (!hMesh) {
        if (h.type === 'pothole') hMesh = createPotholeModel();
        else if (h.type === 'barricade') hMesh = createIndianBarricadeModel();
        else hMesh = createRoughPatchModel();

        hMesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        scene.add(hMesh);
        hazardMeshesRef.current.set(h.id, hMesh);
      }
      hMesh.position.set(h.x, 0, h.y);
    }

    hazardMeshesRef.current.forEach((mesh, id) => {
      if (!activeHazardIds.has(id)) {
        scene.remove(mesh);
        disposeObject3D(mesh);
        hazardMeshesRef.current.delete(id);
      }
    });

    // 3. Clear & rebuild dynamic overlays cleanly
    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children.pop()!;
        disposeObject3D(child);
        group.remove(child);
      }
    };

    clearGroup(pathGroup);
    clearGroup(predictionGroup);
    clearGroup(safetyGroup);
    clearGroup(heatmapGroup);

    // 3a. Candidate & Selected Trajectories
    if (showPaths) {
      for (const traj of candidateTrajectories) {
        if (traj.waypoints.length < 2) continue;
        const isSelected = selectedTrajectory && traj.id === selectedTrajectory.id;

        if (isSelected) {
          const ribbonGeo = buildRibbonGeometry(traj.waypoints, 0.72, 0.05);
          const ribbonColor =
            selectedTrajectory.id === 'EMERGENCY_STOP' ? 0xef4444 : 0x0ea5e9;
          const ribbonMat = new THREE.MeshBasicMaterial({
            color: ribbonColor,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          });
          pathGroup.add(new THREE.Mesh(ribbonGeo, ribbonMat));

          const centerPts = traj.waypoints.map((p) => new THREE.Vector3(p.x, 0.08, p.y));
          const lineGeo = new THREE.BufferGeometry().setFromPoints(centerPts);
          const lineMat = new THREE.LineBasicMaterial({
            color: selectedTrajectory.id === 'EMERGENCY_STOP' ? 0xfca5a5 : 0xe0f2fe,
          });
          pathGroup.add(new THREE.Line(lineGeo, lineMat));
        } else {
          const pts = traj.waypoints.map((p) => new THREE.Vector3(p.x, 0.04, p.y));
          const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const lineColor = !traj.isFeasible
            ? 0xef4444
            : traj.costBreakdown.totalCost > 0.3
            ? 0xf59e0b
            : 0x10b981;
          const lineMat = new THREE.LineBasicMaterial({
            color: lineColor,
            transparent: true,
            opacity: !traj.isFeasible ? 0.45 : 0.35,
          });
          pathGroup.add(new THREE.Line(lineGeo, lineMat));
        }
      }
    }

    // 3b. Multi-hypothesis Prediction Branches
    if (showPredictions) {
      for (const u of roadUsers) {
        for (const pred of u.predictedTrajectories) {
          if (pred.points.length === 0) continue;
          const pts = [
            new THREE.Vector3(u.x, 0.14, u.y),
            ...pred.points.map((pt) => new THREE.Vector3(pt.x, 0.14, pt.y)),
          ];
          const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const isPrimary = pred.probability >= 0.45;
          const color =
            u.isEvasiveAction || u.nearHazardId ? 0xf97316 : isPrimary ? 0x0284c7 : 0x64748b;
          const mat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: isPrimary ? 0.85 : 0.45,
          });
          predictionGroup.add(new THREE.Line(lineGeo, mat));

          const last = pts[pts.length - 1];
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(isPrimary ? 0.16 : 0.1, 8, 8),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isPrimary ? 0.85 : 0.45 }),
          );
          dot.position.copy(last);
          predictionGroup.add(dot);
        }
      }
    }

    // 3c. Dynamic Safety Margin Rings
    if (showSafetyZones) {
      // Ego vehicle safety ring
      const egoRingGeo = new THREE.RingGeometry(2.15, 2.35, 36);
      egoRingGeo.rotateX(-Math.PI / 2);
      const egoRing = new THREE.Mesh(
        egoRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0x0ea5e9,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      egoRing.position.set(vehicle.x, 0.03, vehicle.y);
      safetyGroup.add(egoRing);

      for (const u of roadUsers) {
        const radius = Math.max(1.0, u.dynamicSafetyMargin);
        const ringGeo = new THREE.RingGeometry(radius - 0.12, radius, 32);
        ringGeo.rotateX(-Math.PI / 2);
        const isHigh = u.uncertainty === 'high' || u.isEvasiveAction;
        const ringMat = new THREE.MeshBasicMaterial({
          color: isHigh ? 0xef4444 : u.uncertainty === 'medium' ? 0xf59e0b : 0x10b981,
          transparent: true,
          opacity: isHigh ? 0.55 : 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(u.x, 0.03, u.y);
        safetyGroup.add(ring);
      }
    }

    // 3d. Ground Risk Heatmap
    if (showHeatmap && texturesRef.current.heatmap) {
      const heatTex = texturesRef.current.heatmap;
      for (const h of hazards) {
        const size = Math.max(h.width, h.length) * (h.severity === 'high' ? 3.2 : 2.3);
        const geo = new THREE.PlaneGeometry(size, size);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          map: heatTex,
          transparent: true,
          opacity: h.severity === 'high' ? 0.72 : 0.48,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        });
        const plane = new THREE.Mesh(geo, mat);
        plane.position.set(h.x, 0.025, h.y);
        heatmapGroup.add(plane);
      }

      for (const u of roadUsers) {
        const radius = Math.max(2.6, u.dynamicSafetyMargin * 1.9);
        const geo = new THREE.PlaneGeometry(radius, radius);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          map: heatTex,
          transparent: true,
          opacity: u.uncertainty === 'high' || u.isEvasiveAction ? 0.55 : 0.25,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        });
        const plane = new THREE.Mesh(geo, mat);
        plane.position.set(u.x, 0.022, u.y);
        heatmapGroup.add(plane);
      }
    }
  }, [
    roadUsers,
    hazards,
    candidateTrajectories,
    selectedTrajectory,
    vehicle.x,
    vehicle.y,
    showPaths,
    showSafetyZones,
    showPredictions,
    showHeatmap,
  ]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full cursor-grab active:cursor-grabbing bg-[#cbd8e6]"
    />
  );
};
