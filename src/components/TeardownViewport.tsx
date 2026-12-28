import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SplitSquareHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  ContractPartId,
  GUIDED_TOURS,
  LAYER_GROUPS,
  LayerGroupId,
  RC_PARTS_CONTRACT,
  ViewRenderMode,
} from '../data/rcContract';
import { createRcMaterials, createStudioBackdropMaterial } from '../scene/materials';
import { buildRcCar, RcCarRig } from '../scene/buildRcCar';
import { exportObjectToGlb } from '../scene/exportGlb';
import { TeardownAudio } from '../scene/teardownAudio';
import {
  clampExplodeFactor,
  clampSteer,
  clampThrottle,
  computeAssemblyOrderFactor,
  computeTelemetry,
  getCameraPresetById,
  getTeardownPartById,
} from '../utils/teardownPhysics';
import {
  computeEffectiveExplodeFactor,
  computeFramedCamera,
  SELECTION_HIGHLIGHT_CONFIG,
  stepLinearProgress,
} from '../utils/selectionHighlight';
import { CompareViewport } from './CompareViewport';

type DockTab = 'teardown' | 'layers' | 'drive' | 'tours' | 'parts';

export interface ExternalFocusCommand {
  seq: number;
  cameraPreset: CameraPresetId;
  explode: number;
  shellVisible: boolean;
  focusPart?: ContractPartId;
}

interface TeardownViewportProps {
  externalCommand?: ExternalFocusCommand | null;
}

declare global {
  interface Window {
    rcTeardownAPI?: {
      setCommand: (cmd: { throttle?: number; steer?: number; dataFlow?: boolean }) => void;
      getTelemetry: () => ReturnType<typeof computeTelemetry>;
      getPartIds: () => ContractPartId[];
      selectPart: (id: ContractPartId | null) => void;
      setMode: (mode: ViewRenderMode) => void;
      setShellVisible: (visible: boolean) => void;
      setExplode: (value: number) => void;
    };
  }
}

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

const DEFAULT_LAYERS: Record<LayerGroupId, boolean> = {
  chassis: true,
  drivetrain: true,
  electronics: true,
  wiring: true,
  sensors: true,
  body: true,
};

function computeRenderPixelRatio(width: number, height: number, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  const nativeDpr = window.devicePixelRatio || 1;
  // Supersample embedded hardware views to at least 1080p sharpness, capped at 4K (3840px).
  const targetMinPr = width > 0 ? Math.min(2, 1920 / width) : 1;
  const desired = Math.min(3, Math.max(nativeDpr, targetMinPr));
  const maxSafeDim = 3840;
  const maxPrForCap = maxSafeDim / Math.max(width, height, 1);
  return Math.max(1, Math.min(desired, maxPrForCap));
}

export function TeardownViewport({ externalCommand }: TeardownViewportProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const carRigRef = useRef<RcCarRig | null>(null);
  const isSoftwareGlRef = useRef(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const fullViewActive = isFullscreen || pseudoFullscreen;

  const [explode, setExplode] = useState(0);
  const [explodePlaying, setExplodePlaying] = useState(false);
  const [shellVisible, setShellVisible] = useState(true);
  const [layers, setLayers] = useState<Record<LayerGroupId, boolean>>(DEFAULT_LAYERS);
  const [renderMode, setRenderMode] = useState<ViewRenderMode>('solid');
  const [clipOffset, setClipOffset] = useState(0.65);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState<ContractPartId | null>(null);
  const [focusHighlightIds, setFocusHighlightIds] = useState<ContractPartId[]>([]);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [dockTab, setDockTab] = useState<DockTab>('teardown');
  const [dockOpen, setDockOpen] = useState(true);
  const [throttle, setThrottle] = useState(0);
  const [steer, setSteer] = useState(0);
  const [dataFlowOn, setDataFlowOn] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const [activeStopIdx, setActiveStopIdx] = useState(0);
  const [autoIdleTour, setAutoIdleTour] = useState(false);
  const [fpsDisplay, setFpsDisplay] = useState<number>(60);
  const [glbStatus, setGlbStatus] = useState<string | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  const telemetry = computeTelemetry(throttle, steer);
  const selectedPart = getTeardownPartById(selectedPartId);
  const activeTour = GUIDED_TOURS.find((t) => t.id === activeTourId) ?? null;
  const activeStop = activeTour ? activeTour.stops[activeStopIdx] ?? null : null;

  const simRef = useRef({
    targetExplode: 0,
    currentExplode: 0,
    explodePlaying: false,
    explodeDirection: 1 as 1 | -1,
    shellVisible: true,
    layers: { ...DEFAULT_LAYERS },
    renderMode: 'solid' as ViewRenderMode,
    clipOffset: 0.65,
    selectedPartId: null as ContractPartId | null,
    focusHighlightIds: new Set<ContractPartId>(),
    connectedIds: new Set<ContractPartId>(),
    tearOutProgress: new Map<ContractPartId, number>(),
    hoveredPartId: null as ContractPartId | null,
    throttle: 0,
    steer: 0,
    dataFlowOn: false,
    targetSteerRadL: 0,
    targetSteerRadR: 0,
    currentSteerRadL: 0,
    currentSteerRadR: 0,
    wheelAngle: 0,
    flowClock: 0,
    bumpTime: -1,
    lastTickBucket: -1,
    camTransitionActive: false,
    camTargetPos: new THREE.Vector3(-4.55, 2.08, 4.18),
    camTargetLook: new THREE.Vector3(0, 0.08, 0),
    triggerRender: () => {},
    applySceneModes: () => {},
    framePart: (_id: ContractPartId) => {},
    setSound: (_on: boolean) => {},
    setVolume: (_v: number) => {},
    playClick: (_pitch?: number) => {},
    playSeparateTick: (_step?: number) => {},
    playServo: () => {},
    playBump: () => {},
    lastUserInteraction: performance.now(),
  });

  // Sync React state into mutable simulation ref without recreating WebGLRenderer
  useEffect(() => {
    simRef.current.targetExplode = explode;
    simRef.current.triggerRender();
  }, [explode]);

  useEffect(() => {
    simRef.current.explodePlaying = explodePlaying;
    if (explodePlaying && explode >= 0.99) simRef.current.explodeDirection = -1;
    else if (explodePlaying && explode <= 0.01) simRef.current.explodeDirection = 1;
    simRef.current.triggerRender();
  }, [explodePlaying, explode]);

  useEffect(() => {
    simRef.current.shellVisible = shellVisible;
    simRef.current.layers = layers;
    simRef.current.renderMode = renderMode;
    simRef.current.clipOffset = clipOffset;
    simRef.current.applySceneModes();
    simRef.current.triggerRender();
  }, [shellVisible, layers, renderMode, clipOffset, selectedPartId]);

  useEffect(() => {
    simRef.current.selectedPartId = selectedPartId;
    simRef.current.focusHighlightIds = new Set(focusHighlightIds);
    const connected = new Set<ContractPartId>();
    if (selectedPartId) {
      const meta = getTeardownPartById(selectedPartId);
      meta?.connections.forEach((c) => connected.add(c));
    }
    simRef.current.connectedIds = connected;
    simRef.current.applySceneModes();
    simRef.current.triggerRender();
  }, [selectedPartId, focusHighlightIds]);

  useEffect(() => {
    const t = computeTelemetry(throttle, steer);
    simRef.current.throttle = throttle;
    simRef.current.steer = steer;
    simRef.current.targetSteerRadL = t.ackermannLeftRad;
    simRef.current.targetSteerRadR = t.ackermannRightRad;
    simRef.current.dataFlowOn = dataFlowOn;
    simRef.current.triggerRender();
  }, [throttle, steer, dataFlowOn]);

  useEffect(() => {
    simRef.current.setSound(soundOn);
  }, [soundOn]);

  useEffect(() => {
    simRef.current.setVolume(volume);
  }, [volume]);

  const focusCamera = (
    position: [number, number, number],
    target: [number, number, number],
  ) => {
    simRef.current.camTargetPos.set(...position);
    simRef.current.camTargetLook.set(...target);
    simRef.current.camTransitionActive = true;
    simRef.current.triggerRender();
  };

  const applyTourStop = (tourId: string, stopIndex: number) => {
    const tour = GUIDED_TOURS.find((t) => t.id === tourId);
    if (!tour) return;
    const stop = tour.stops[stopIndex];
    if (!stop) return;
    setActiveTourId(tourId);
    setActiveStopIdx(stopIndex);
    setCompareMode(false);
    setExplodePlaying(false);
    setExplode(stop.explode);
    setShellVisible(stop.shellVisible);
    setRenderMode('solid');
    setFocusHighlightIds(stop.focusParts);
    setSelectedPartId(stop.focusParts[0] ?? null);
    if (typeof stop.dataFlowActive === 'boolean') setDataFlowOn(stop.dataFlowActive);
    if (typeof stop.throttle === 'number') setThrottle(stop.throttle);
    if (typeof stop.steer === 'number') setSteer(stop.steer);
    focusCamera(stop.cameraPosition, stop.cameraTarget);
    simRef.current.playClick(640);
  };

  // External Build Guide deep link
  useEffect(() => {
    if (!externalCommand) return;
    setCompareMode(false);
    setActiveTourId(null);
    setExplodePlaying(false);
    setRenderMode('solid');
    setLayers(DEFAULT_LAYERS);
    setShellVisible(externalCommand.shellVisible);
    setExplode(externalCommand.explode);
    setActivePreset(externalCommand.cameraPreset);
    const preset = getCameraPresetById(externalCommand.cameraPreset);
    if (externalCommand.focusPart) {
      const part = getTeardownPartById(externalCommand.focusPart);
      if (part) {
        setSelectedPartId(part.id);
        setFocusHighlightIds([]);
        focusCamera(part.cameraPosition, part.cameraTarget);
        return;
      }
    }
    setSelectedPartId(null);
    setFocusHighlightIds([]);
    focusCamera(preset.position, preset.target);
  }, [externalCommand]);

  // Expose window.rcTeardownAPI for external trained-model / simulation input
  useEffect(() => {
    window.rcTeardownAPI = {
      setCommand: ({ throttle: t, steer: s, dataFlow }) => {
        if (typeof t === 'number') setThrottle(clampThrottle(t));
        if (typeof s === 'number') setSteer(clampSteer(s));
        if (typeof dataFlow === 'boolean') setDataFlowOn(dataFlow);
      },
      getTelemetry: () => computeTelemetry(simRef.current.throttle, simRef.current.steer),
      getPartIds: () => RC_PARTS_CONTRACT.map((p) => p.id),
      selectPart: (id) => {
        setSelectedPartId(id);
        setFocusHighlightIds([]);
        if (id) {
          simRef.current.framePart(id);
        } else {
          const hero = getCameraPresetById(activePreset);
          focusCamera(hero.position, hero.target);
        }
      },
      setMode: (mode) => setRenderMode(mode),
      setShellVisible: (visible) => setShellVisible(visible),
      setExplode: (value) => {
        setExplodePlaying(false);
        setExplode(clampExplodeFactor(value));
      },
    };
    return () => {
      delete window.rcTeardownAPI;
    };
  }, [activePreset]);

  // Optional auto-play tour when idle for 18s
  useEffect(() => {
    if (!autoIdleTour || activeTourId || compareMode) return;
    const checker = window.setInterval(() => {
      if (performance.now() - simRef.current.lastUserInteraction > 18000) {
        applyTourStop(GUIDED_TOURS[0].id, 0);
      }
    }, 2000);
    return () => window.clearInterval(checker);
  }, [autoIdleTour, activeTourId, compareMode]);

  // Advance tour stop every 5.2s while a guided tour is playing
  useEffect(() => {
    if (!activeTour) return;
    const timer = window.setInterval(() => {
      setActiveStopIdx((idx) => {
        const next = (idx + 1) % activeTour.stops.length;
        applyTourStop(activeTour.id, next);
        return next;
      });
    }, 5200);
    return () => window.clearInterval(timer);
  }, [activeTour?.id]);

  // Sync native Fullscreen API state (e.g., when user presses browser Esc)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Lock body scroll during fallback viewport fullscreen so background page doesn't scroll
  useEffect(() => {
    if (!pseudoFullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [pseudoFullscreen]);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore exit errors inside restricted frames
      }
      setPseudoFullscreen(false);
      return;
    }
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    const el = stageRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Fallback when iframe permissions block native fullscreen
      }
    }
    setPseudoFullscreen(true);
  };

  // Keyboard shortcuts: H hides dock, F toggles fullscreen, R resets, Escape clears selection/tour/fullscreen, Space toggles explode playback
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      simRef.current.lastUserInteraction = performance.now();
      if (event.key === 'h' || event.key === 'H') setDockOpen((p) => !p);
      else if (event.key === 'f' || event.key === 'F') {
        void toggleFullscreen();
      } else if (event.key === 'r' || event.key === 'R') handleReset();
      else if (event.key === 'Escape') {
        setPseudoFullscreen(false);
        if (simRef.current.selectedPartId || focusHighlightIds.length > 0) {
          handleClearSelection();
        }
        setActiveTourId(null);
        if (renderMode === 'isolate') setRenderMode('solid');
      } else if (event.key === ' ') {
        event.preventDefault();
        setExplodePlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renderMode, pseudoFullscreen, activePreset, focusHighlightIds.length, explode]);

  const handleSelectPreset = (id: CameraPresetId) => {
    simRef.current.lastUserInteraction = performance.now();
    setCompareMode(false);
    setActiveTourId(null);
    setActivePreset(id);
    setExplodePlaying(false);
    const preset = getCameraPresetById(id);
    if (id === 'exploded') {
      setShellVisible(true);
      setExplode(1);
    } else if (id === 'cutaway') {
      setShellVisible(false);
      setExplode(0.15);
    } else if (id === 'hero' && explode > 0.8) {
      setExplode(0);
    }
    focusCamera(preset.position, preset.target);
    simRef.current.playClick(540);
  };

  const handleClearSelection = () => {
    simRef.current.lastUserInteraction = performance.now();
    setSelectedPartId(null);
    setFocusHighlightIds([]);
    if (renderMode === 'isolate') setRenderMode('solid');
    const preset = getCameraPresetById(activePreset === 'exploded' && explode < 0.1 ? 'hero' : activePreset);
    focusCamera(preset.position, preset.target);
    simRef.current.playClick(480);
  };

  const handleFocusPart = (id: ContractPartId) => {
    const part = getTeardownPartById(id);
    if (!part) return;
    simRef.current.lastUserInteraction = performance.now();
    setCompareMode(false);
    setActiveTourId(null);
    setExplodePlaying(false);
    // Toggle off smoothly if clicking the currently selected part again
    if (selectedPartId === id) {
      handleClearSelection();
      return;
    }
    setSelectedPartId(id);
    setFocusHighlightIds([]);
    simRef.current.framePart(id);
    simRef.current.playClick(680);
  };

  const handleReset = () => {
    simRef.current.lastUserInteraction = performance.now();
    setActiveTourId(null);
    setExplodePlaying(false);
    setSelectedPartId(null);
    setFocusHighlightIds([]);
    setCompareMode(false);
    setShellVisible(true);
    setLayers(DEFAULT_LAYERS);
    setRenderMode('solid');
    setExplode(0);
    setThrottle(0);
    setSteer(0);
    setDataFlowOn(false);
    setActivePreset('hero');
    const hero = getCameraPresetById('hero');
    focusCamera(hero.position, hero.target);
    simRef.current.playClick(460);
  };

  const handleExportGlb = async () => {
    if (!carRigRef.current) return;
    setGlbStatus('Exporting…');
    const restoreAfterExport = carRigRef.current.prepareForExport();
    try {
      const prevExplode = simRef.current.currentExplode;
      const res = await exportObjectToGlb(carRigRef.current.root, 'forma-1-10-rc-car-teardown.glb');
      setGlbStatus(`Saved ${(res.bytes / 1024).toFixed(0)} KB GLB`);
      if (prevExplode > 0) simRef.current.triggerRender();
      window.setTimeout(() => setGlbStatus(null), 3500);
    } catch {
      setGlbStatus('Export failed');
      window.setTimeout(() => setGlbStatus(null), 3000);
    } finally {
      restoreAfterExport();
    }
  };

  const handleTriggerBump = () => {
    simRef.current.bumpTime = 0;
    simRef.current.triggerRender();
    simRef.current.playBump();
  };

  // Mount Three.js scene while NOT in compareMode so WebGL context is cleanly disposed during Compare
  useEffect(() => {
    if (compareMode) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;
    const audio = new TeardownAudio();

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 560;

    const initPixelRatio = computeRenderPixelRatio(width, height, isSoftwareGl);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(initPixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D 20-part RC race car teardown');
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfd3d8);
    scene.fog = new THREE.Fog(0xd1d5da, 26, 62);

    const initAspect = width / height;
    const camera = new THREE.PerspectiveCamera(initAspect < 1 ? 60 : 34, initAspect, 0.1, 75);
    camera.position.set(-4.55, 2.08, 4.18);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Direct WebGL studio lighting rig (zero post-processing bloom pass -> zero white washout on any GPU).
    scene.add(new THREE.HemisphereLight(0xeef2f6, 0x7e838a, 0.5));
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.9);
    keyLight.position.set(-4.4, 6.8, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      const d = 4.4;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4e0f0, 0.7);
    rimLight.position.set(5.2, 3.8, -3.8);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.22);
    fillLight.position.set(3.0, 2.0, 5.0);
    scene.add(fillLight);

    const materials = createRcMaterials(renderer.capabilities.getMaxAnisotropy(), isSoftwareGl);

    // Seamless studio sweep gradient dome matching the cool mid-grey reference plates
    const backdropGeo = new THREE.SphereGeometry(42, 32, 20);
    const backdropMat = createStudioBackdropMaterial();
    const backdropDome = new THREE.Mesh(backdropGeo, backdropMat);
    scene.add(backdropDome);

    // Seamless shadow-receiving floor plane (no horizon edge seam against gradient dome)
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ color: 0x15181e, opacity: 0.34 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(10, 20, 0xb8bcc4, 0xc6cacf);
    gridHelper.position.y = 0.004;
    if (!Array.isArray(gridHelper.material)) {
      gridHelper.material.transparent = true;
      gridHelper.material.opacity = 0.14;
    }
    scene.add(gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 3.35),
      materials.shadowDiscMat,
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.008;
    scene.add(shadowPlane);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.65);

    const carRig = buildRcCar(materials);
    carRigRef.current = carRig;
    scene.add(carRig.root);
    simRef.current.currentExplode = simRef.current.targetExplode;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.08, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.5;
    controls.maxDistance = 13.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.update();

    controls.addEventListener('start', () => {
      simRef.current.camTransitionActive = false;
      simRef.current.lastUserInteraction = performance.now();
    });

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const framePart = (id: ContractPartId) => {
      const asm = carRig.assemblies[id];
      if (!asm) return;
      const bounds = carRig.getPartBounds(id);
      const isIso = simRef.current.renderMode === 'isolate';
      // Aim camera gently at the torn-out midpoint so the selected part stays comfortably framed
      const targetCenter = bounds.center.clone();
      if (!isIso && id !== 'wheels_slick_tyres') {
        targetCenter.addScaledVector(asm.explodeVec, 0.55);
      }
      const framed = computeFramedCamera(
        [targetCenter.x, targetCenter.y, targetCenter.z],
        [camera.position.x, camera.position.y, camera.position.z],
        [controls.target.x, controls.target.y, controls.target.z],
        bounds.radius,
        camera.fov,
      );
      simRef.current.camTargetPos.set(...framed.position);
      simRef.current.camTargetLook.set(...framed.target);
      simRef.current.camTransitionActive = true;
      requestRender();
    };
    simRef.current.framePart = framePart;

    const applySceneModes = () => {
      const sim = simRef.current;
      const isIsolate = sim.renderMode === 'isolate';
      const isXray = sim.renderMode === 'xray';
      const isolateId = isIsolate ? sim.selectedPartId : null;
      carRig.applyVisibility(sim.layers, sim.shellVisible, isolateId);

      // Keep shared original materials unmutated; apply clipping planes to originals + clones + outlines
      const planes = sim.renderMode === 'cutaway'
        ? (() => {
            clipPlane.constant = sim.clipOffset;
            return [clipPlane];
          })()
        : [];
      materials.setClippingPlanes(planes);
      carRig.setHighlightClippingPlanes(planes);

      const connected = new Set<ContractPartId>();
      if (sim.selectedPartId) {
        const meta = getTeardownPartById(sim.selectedPartId);
        meta?.connections.forEach((c) => connected.add(c));
      }
      sim.connectedIds = connected;

      carRig.setHighlight(
        sim.selectedPartId,
        sim.hoveredPartId,
        connected,
        sim.focusHighlightIds,
        { isXray, isIsolate },
      );
      carRig.updateConnectionLines(sim.selectedPartId, connected, isIsolate);
    };
    simRef.current.applySceneModes = applySceneModes;

    let rafId = 0;
    let timerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsAccum = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      } else {
        timerId = window.setTimeout(cb, 80);
      }
    };

    const stepSimulation = (dt: number): boolean => {
      const sim = simRef.current;
      let keepAnimating = false;

      // Explode timeline playback (auto ping-pong disassemble -> pause -> reassemble)
      if (sim.explodePlaying) {
        sim.targetExplode = Math.max(
          0,
          Math.min(1, sim.targetExplode + sim.explodeDirection * dt * 0.34),
        );
        if (sim.targetExplode >= 1) {
          sim.explodeDirection = -1;
        } else if (sim.targetExplode <= 0) {
          sim.explodeDirection = 1;
          sim.explodePlaying = false;
          setExplodePlaying(false);
        }
        setExplode(Number(sim.targetExplode.toFixed(2)));
        const bucket = Math.floor(sim.targetExplode * 10);
        if (bucket !== sim.lastTickBucket) {
          sim.lastTickBucket = bucket;
          audio.playSeparateTick(bucket);
        }
        keepAnimating = true;
      }

      const nextExplode = THREE.MathUtils.damp(sim.currentExplode, sim.targetExplode, 7.5, dt);
      if (Math.abs(nextExplode - sim.targetExplode) > 0.002) keepAnimating = true;
      sim.currentExplode =
        Math.abs(nextExplode - sim.targetExplode) <= 0.002 ? sim.targetExplode : nextExplode;

      // Staggered real-order assembly offsets + smooth 420ms ease-out individual tear-out
      const isIsolateMode = sim.renderMode === 'isolate';
      for (const id of Object.keys(carRig.assemblies) as ContractPartId[]) {
        const targetTear =
          !isIsolateMode && (id === sim.selectedPartId || sim.focusHighlightIds.has(id)) ? 1 : 0;
        const prevTear = sim.tearOutProgress.get(id) ?? 0;
        const nextTear = stepLinearProgress(
          prevTear,
          targetTear,
          dt,
          SELECTION_HIGHLIGHT_CONFIG.tearOutDurationMs,
        );
        if (Math.abs(nextTear - targetTear) > 0.0005 || Math.abs(nextTear - prevTear) > 0.0005) {
          keepAnimating = true;
        }
        sim.tearOutProgress.set(id, nextTear);

        if (id === 'wheels_slick_tyres') continue;
        const asm = carRig.assemblies[id];
        const globalFactor = computeAssemblyOrderFactor(sim.currentExplode, asm.assemblyStep);
        const factor = computeEffectiveExplodeFactor(globalFactor, nextTear);
        _tmpVec.copy(asm.explodeVec).multiplyScalar(factor);
        asm.group.position.copy(asm.basePosition).add(_tmpVec);
      }
      carRig.updateLeaderLines();
      carRig.updateConnectionLines(sim.selectedPartId, sim.connectedIds, isIsolateMode);

      // Steering & Ackermann front wheels
      sim.currentSteerRadL = THREE.MathUtils.damp(sim.currentSteerRadL, sim.targetSteerRadL, 10, dt);
      sim.currentSteerRadR = THREE.MathUtils.damp(sim.currentSteerRadR, sim.targetSteerRadR, 10, dt);
      if (
        Math.abs(sim.currentSteerRadL - sim.targetSteerRadL) > 0.002 ||
        Math.abs(sim.currentSteerRadR - sim.targetSteerRadR) > 0.002
      ) {
        keepAnimating = true;
      }
      const avgSteer = (sim.currentSteerRadL + sim.currentSteerRadR) * 0.5;
      carRig.servoHorn.rotation.y = avgSteer * 1.45;
      carRig.tieRodBar.position.z = avgSteer * 0.14;
      carRig.leftTieRod.position.z = -0.58 + avgSteer * 0.1;
      carRig.rightTieRod.position.z = 0.58 + avgSteer * 0.1;
      carRig.sensorConeGroup.visible =
        sim.selectedPartId === 'distance_sensors' ||
        sim.dataFlowOn ||
        sim.throttle > 0 ||
        Math.abs(sim.steer) > 0;
      carRig.sensorConeGroup.rotation.y = avgSteer * 0.35;

      // Throttle spin across gears & wheels
      if (sim.throttle > 0) {
        const telem = computeTelemetry(sim.throttle, sim.steer);
        sim.wheelAngle += Math.min(telem.wheelRadPerSec * 0.25, 22) * dt;
        carRig.spurGear.rotation.z = -sim.wheelAngle;
        carRig.pinionGear.rotation.z = sim.wheelAngle * 2.5;
        carRig.motorRotorRing.rotation.z = sim.wheelAngle * 2.5;
        keepAnimating = true;
      }
      audio.updateMotor(sim.throttle);

      // Animated data-flow pulses along real cable splines
      carRig.dataFlowGroup.visible = sim.dataFlowOn;
      if (sim.dataFlowOn) {
        sim.flowClock += dt;
        for (const tr of carRig.dataFlowTracks) {
          const t = (sim.flowClock * tr.speed + tr.phase) % 1;
          tr.curve.getPointAt(t, tr.mesh.position);
        }
        keepAnimating = true;
      }

      // Suspension bump pulse
      let bumpOffset = 0;
      if (sim.bumpTime >= 0) {
        sim.bumpTime += dt;
        if (sim.bumpTime > 1.3) sim.bumpTime = -1;
        else {
          bumpOffset = Math.sin(sim.bumpTime * 11) * Math.exp(-sim.bumpTime * 2.6) * 0.12;
          keepAnimating = true;
        }
      }
      for (const arm of carRig.suspensionArms) {
        arm.group.rotation.x = arm.baseRotX + arm.side * bumpOffset * 1.1;
      }
      const springScale = Math.max(0.72, Math.min(1.18, 1 - bumpOffset * 1.8));
      for (const spring of carRig.coilSprings) spring.scale.y = springScale;

      // Individual wheel radial explode / tear-out + Ackermann steer + spin + bump
      const wheelTearOut = sim.tearOutProgress.get('wheels_slick_tyres') ?? 0;
      const wheelFactor = computeEffectiveExplodeFactor(
        computeAssemblyOrderFactor(sim.currentExplode, 19),
        wheelTearOut,
      );
      for (const w of carRig.wheels) {
        w.knuckle.position.set(
          w.basePos.x,
          w.basePos.y + bumpOffset * 0.65,
          w.basePos.z + w.explodeSide * 0.64 * wheelFactor,
        );
        if (w.isFront) {
          w.knuckle.rotation.y = w.isLeft ? sim.currentSteerRadL : sim.currentSteerRadR;
        }
        w.spinGroup.rotation.z = -sim.wheelAngle;
      }

      // Camera damping
      if (sim.camTransitionActive) {
        _camPosTarget.copy(sim.camTargetPos);
        _camLookTarget.copy(sim.camTargetLook);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camLookTarget.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camLookTarget.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camLookTarget.z, 6, dt);
        if (
          camera.position.distanceTo(_camPosTarget) < 0.015 &&
          controls.target.distanceTo(_camLookTarget) < 0.015
        ) {
          camera.position.copy(_camPosTarget);
          controls.target.copy(_camLookTarget);
          sim.camTransitionActive = false;
        } else {
          keepAnimating = true;
        }
      }

      // Per-tyre contact shadow fade during explode / hide floor shadow disc in Isolate mode
      materials.shadowDiscMat.opacity = isIsolateMode ? 0 : 0.9 - sim.currentExplode * 0.34;
      materials.tyreContactShadowMat.opacity = isIsolateMode
        ? 0
        : Math.max(0, 0.88 * (1 - wheelFactor * 1.15));
      return keepAnimating;
    };

    const drawFrameSync = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      fpsFrames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.75) {
        setFpsDisplay(Math.round(fpsFrames / fpsAccum));
        fpsFrames = 0;
        fpsAccum = 0;
      }

      const keepAnimating = stepSimulation(dt);
      controls.update();
      renderer.render(scene, camera);
      return keepAnimating;
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const keepAnimating = drawFrameSync();

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepAnimating)) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);
    simRef.current.triggerRender = requestRender;
    simRef.current.setSound = (on: boolean) => audio.setEnabled(on);
    simRef.current.setVolume = (v: number) => audio.setVolume(v);
    simRef.current.playClick = (p?: number) => audio.playClick(p);
    simRef.current.playSeparateTick = (s?: number) => audio.playSeparateTick(s);
    simRef.current.playServo = () => audio.playServoChirp();
    simRef.current.playBump = () => audio.playSuspensionThump();

    // Pointer raycasting for click-to-select & hover cursor
    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    let lastHoverTime = 0;

    const pickPartAtEvent = (event: PointerEvent): ContractPartId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const targets = carRig.interactableMeshes.filter(
        (m) => m.visible && (!m.parent || m.parent.visible),
      );
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.partId as ContractPartId) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      simRef.current.lastUserInteraction = performance.now();
    };
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 65) return;
      lastHoverTime = now;
      const partId = pickPartAtEvent(e);
      if (partId !== simRef.current.hoveredPartId) {
        simRef.current.hoveredPartId = partId;
        renderer.domElement.style.cursor = partId ? 'pointer' : 'grab';
        applySceneModes();
        requestRender();
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const partId = pickPartAtEvent(e);
      if (partId) {
        const nextId = simRef.current.selectedPartId === partId ? null : partId;
        setSelectedPartId(nextId);
        setFocusHighlightIds([]);
        if (nextId) {
          framePart(nextId);
          audio.playClick(680);
        } else {
          const hero = getCameraPresetById('hero');
          simRef.current.camTargetPos.set(...hero.position);
          simRef.current.camTargetLook.set(...hero.target);
          simRef.current.camTransitionActive = true;
          audio.playClick(480);
        }
        requestRender();
      } else {
        if (simRef.current.selectedPartId) {
          setSelectedPartId(null);
          setFocusHighlightIds([]);
          const hero = getCameraPresetById('hero');
          simRef.current.camTargetPos.set(...hero.position);
          simRef.current.camTargetLook.set(...hero.target);
          simRef.current.camTransitionActive = true;
          requestRender();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const applySize = (w: number, h: number) => {
      if (w < 10 || h < 10) return;
      const pr = computeRenderPixelRatio(w, h, isSoftwareGl);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 1 ? 60 : 34;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
    };

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        applySize(entry.contentRect.width, entry.contentRect.height);
        requestRender();
      }
    });
    ro.observe(container);

    applySceneModes();
    drawFrameSync();
    requestRender();
    const postMountTimer = window.setTimeout(() => {
      if (disposed) return;
      applySize(container.clientWidth, container.clientHeight);
      drawFrameSync();
    }, 180);

    return () => {
      disposed = true;
      window.clearTimeout(postMountTimer);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      simRef.current.applySceneModes = () => {};
      simRef.current.triggerRender = () => {};
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      carRig.dispose();
      materials.dispose();
      backdropGeo.dispose();
      backdropMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      shadowPlane.geometry.dispose();
      envTarget.dispose();
      audio.dispose();
      renderer.dispose();
      carRigRef.current = null;
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compareMode]);

  if (compareMode) {
    return (
      <div
        ref={stageRef}
        className={
          fullViewActive
            ? 'fixed inset-0 z-50 w-screen h-screen bg-[#cfd3d8] flex flex-col p-3 gap-3 overflow-auto'
            : 'space-y-3'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-hairline rounded-lg px-3 py-2 text-xs shrink-0">
          <div className="flex items-center gap-2 font-medium text-ink">
            <SplitSquareHorizontal className="w-4 h-4 text-vermilion" />
            <span>Compare configurations · Orbit both cars in sync</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void toggleFullscreen();
              }}
              aria-label={fullViewActive ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-hairline bg-canvas hover:bg-surface text-ink cursor-pointer"
            >
              {fullViewActive ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{fullViewActive ? 'Exit full' : 'Fullscreen'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShellVisible((v) => !v)}
              className="px-2.5 py-1 rounded border border-hairline bg-canvas hover:bg-surface text-ink cursor-pointer"
            >
              {shellVisible ? 'Cutaway shells' : 'Show shells'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPseudoFullscreen(false);
                setCompareMode(false);
              }}
              className="px-2.5 py-1 rounded bg-ink text-white hover:bg-vermilion cursor-pointer"
            >
              Exit compare
            </button>
          </div>
        </div>
        <CompareViewport
          shellVisible={shellVisible}
          isSoftwareGl={isSoftwareGlRef.current}
          expanded={fullViewActive}
          initialSelectedPartId={selectedPartId}
        />
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      data-testid="teardown-stage"
      data-explode={explode.toFixed(2)}
      data-shell={shellVisible ? 'on' : 'off'}
      data-mode={renderMode}
      data-selected-part={selectedPartId ?? 'none'}
      data-throttle={throttle}
      data-steer={steer}
      data-flow={dataFlowOn ? 'on' : 'off'}
      data-fullscreen={fullViewActive ? 'on' : 'off'}
      className={
        fullViewActive
          ? 'fixed inset-0 z-50 w-screen h-screen bg-[#cfd3d8] overflow-hidden select-none'
          : 'relative w-full aspect-[16/10] sm:aspect-[16/9] min-h-[450px] max-h-[690px] rounded-lg overflow-hidden bg-[#cfd3d8] border border-hairline select-none'
      }
    >
      <div ref={mountRef} data-testid="teardown-canvas" className="w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#cfd3d8] text-ink p-6 text-center">
          <p className="text-sm font-medium">WebGL context paused — refresh or switch to Studio Plates.</p>
        </div>
      )}

      {/* Minimal top-left corner caption + Back to full view button when a part is selected */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-2 max-w-[calc(100%-136px)] sm:max-w-[72%]">
        <div className="pointer-events-none flex items-center gap-2 px-3 py-1.5 rounded-md bg-[rgba(255,255,255,0.9)] border border-hairline text-xs text-ink min-w-0">
          <span className="font-semibold shrink-0">3D Teardown</span>
          <span className="hidden sm:inline text-ink-muted" aria-hidden="true">·</span>
          <span className="hidden sm:inline font-mono tabular-nums text-ink-secondary truncate">
            {selectedPart ? `${selectedPart.index} ${selectedPart.displayName}` : '20 named nodes · Click any part'}
          </span>
        </div>
        {selectedPart && (
          <button
            type="button"
            onClick={handleClearSelection}
            data-testid="back-to-full-view"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0f4c5c] text-white text-[11px] font-medium hover:bg-[#0a3844] transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Back to full view</span>
          </button>
        )}
      </div>

      {/* Top-right compact action buttons: Fullscreen + Compare + Export GLB */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            void toggleFullscreen();
          }}
          title={fullViewActive ? 'Exit fullscreen (Esc / F)' : 'Open fullscreen view (F)'}
          aria-label={fullViewActive ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[rgba(255,255,255,0.92)] border border-hairline text-[11px] font-medium text-ink hover:bg-canvas cursor-pointer"
        >
          {fullViewActive ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{fullViewActive ? 'Exit' : 'Fullscreen'}</span>
        </button>
        <button
          type="button"
          onClick={() => setCompareMode(true)}
          title="Compare two car configurations side by side"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[rgba(255,255,255,0.92)] border border-hairline text-[11px] font-medium text-ink hover:bg-canvas cursor-pointer"
        >
          <SplitSquareHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Compare</span>
        </button>
        <button
          type="button"
          onClick={handleExportGlb}
          title="Download 3D scene as GLB with all 20 named nodes"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[rgba(20,20,19,0.9)] text-white text-[11px] font-medium hover:bg-vermilion cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{glbStatus ?? 'GLB'}</span>
        </button>
      </div>

      {/* Rich floating part inspector card (top-right below Compare/GLB so front nose stays clear) */}
      {selectedPart && !activeStop && (
        <div className="absolute top-14 right-3 sm:right-4 z-20 w-[min(276px,calc(100%-24px))] rounded-lg bg-[rgba(255,255,255,0.95)] border border-hairline shadow-sm p-2.5 text-xs space-y-1.5 max-h-[62%] overflow-y-auto">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono tabular-nums text-vermilion font-semibold">
                  {selectedPart.index}
                </span>
                <span className="font-semibold text-ink text-sm leading-tight">
                  {selectedPart.displayName}
                </span>
              </div>
              <p className="font-mono text-[10px] text-ink-muted mt-0.5">
                {selectedPart.id} · {selectedPart.group} · ≈{selectedPart.approxMassGrams} g
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearSelection}
              aria-label="Close part inspector"
              className="p-1 rounded hover:bg-canvas text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-ink-secondary leading-snug">{selectedPart.function}</p>

          <div className="text-[11px] space-y-1 border-t border-hairline pt-2">
            <div>
              <span className="font-medium text-ink">Material: </span>
              <span className="text-ink-secondary">{selectedPart.material}</span>
            </div>
            <ul className="list-disc pl-4 text-ink-secondary space-y-0.5">
              {selectedPart.specs.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
            <div className="rounded bg-[#fff4f2] border border-[#f5d0c9] p-1.5 text-[11px] text-[#8d2413] leading-snug">
              <strong>If it fails: </strong>
              {selectedPart.failureMode}
            </div>
          </div>

          {selectedPart.connections.length > 0 && (
            <div className="space-y-1 border-t border-hairline pt-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-ink-muted">
                <span className="inline-block w-2.5 h-0.5 bg-[#1e6091] rounded-full" aria-hidden="true" />
                <span>{selectedPart.connections.length} connected parts (steel-blue lines)</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedPart.connections.map((cid) => {
                  const meta = getTeardownPartById(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleFocusPart(cid)}
                      className="px-1.5 py-0.5 rounded bg-[#edf2f7] border border-[#cbd5e1] text-[10px] text-[#1e3a5f] hover:bg-[#dbeafe] transition-colors cursor-pointer"
                    >
                      {meta?.displayName ?? cid}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-hairline">
            <button
              type="button"
              onClick={() => setRenderMode((m) => (m === 'isolate' ? 'solid' : 'isolate'))}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                renderMode === 'isolate'
                  ? 'bg-[#0f4c5c] text-white border-[#0f4c5c]'
                  : 'bg-canvas text-ink border-hairline hover:bg-surface'
              }`}
            >
              <Focus className="w-3 h-3" />
              <span>{renderMode === 'isolate' ? 'Show all' : 'Isolate'}</span>
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-[10px] font-medium text-[#0f4c5c] hover:underline cursor-pointer"
            >
              Back to full view
            </button>
          </div>
        </div>
      )}

      {/* Guided tour subtitle banner */}
      {activeTour && activeStop && (
        <div
          data-testid="tour-subtitle"
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(680px,calc(100%-24px))] rounded-lg bg-[rgba(20,20,19,0.92)] text-white px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
        >
          <div className="space-y-0.5 min-w-0">
            <p className="font-mono text-[10px] text-[#ff937e]">
              {activeTour.title} · Stop {activeStopIdx + 1}/{activeTour.stops.length}
            </p>
            <p className="leading-snug">{activeStop.caption}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                applyTourStop(
                  activeTour.id,
                  (activeStopIdx - 1 + activeTour.stops.length) % activeTour.stops.length,
                )
              }
              aria-label="Previous tour stop"
              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                applyTourStop(activeTour.id, (activeStopIdx + 1) % activeTour.stops.length)
              }
              aria-label="Next tour stop"
              className="w-7 h-7 rounded bg-vermilion hover:bg-vermilion-hover flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTourId(null);
                setFocusHighlightIds([]);
              }}
              aria-label="Close guided tour"
              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible unified bottom control dock (solid rgba surface, no backdrop-blur over WebGL) */}
      <div
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5"
        style={{ width: 'min(990px, calc(100% - 20px))' }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          aria-expanded={dockOpen}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[rgba(20,20,19,0.88)] text-white text-[11px] font-medium hover:bg-vermilion transition-colors cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide controls</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show controls</span>
            </>
          )}
        </button>

        {dockOpen && (
          <div className="w-full rounded-lg bg-[rgba(255,255,255,0.95)] border border-hairline shadow-sm px-2.5 py-2 sm:px-3 space-y-2 text-ink">
            <div className="flex flex-col lg:flex-row lg:flex-nowrap lg:items-center lg:justify-between gap-2">
              <div
                role="tablist"
                aria-label="Teardown dock panels"
                className="inline-flex items-center p-0.5 bg-canvas rounded-md border border-hairline shrink-0 self-start overflow-x-auto max-w-full"
              >
                {([
                  ['teardown', 'Teardown'],
                  ['layers', 'Layers'],
                  ['drive', 'Live run'],
                  ['tours', 'Tours'],
                  ['parts', 'Parts'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={dockTab === id}
                    onClick={() => setDockTab(id)}
                    className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      dockTab === id
                        ? 'bg-ink text-white'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {dockTab === 'teardown' && (
                <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 flex-1 justify-between lg:justify-end min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExplodePlaying((p) => !p)}
                      aria-label={explodePlaying ? 'Pause exploded timeline' : 'Play exploded timeline'}
                      className="w-6 h-6 rounded border border-hairline flex items-center justify-center bg-surface hover:bg-canvas cursor-pointer"
                    >
                      {explodePlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                    <input
                      id="explode-slider"
                      type="range"
                      aria-label="Explode factor"
                      min={0}
                      max={100}
                      value={Math.round(explode * 100)}
                      onChange={(e) => {
                        setExplodePlaying(false);
                        setExplode(clampExplodeFactor(Number(e.target.value) / 100));
                      }}
                      className="w-20 accent-[#d9381e] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-ink-muted w-8 text-right">
                      {Math.round(explode * 100)}%
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShellVisible((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                      !shellVisible
                        ? 'bg-vermilion text-white border-vermilion'
                        : 'bg-surface text-ink-secondary border-hairline hover:text-ink'
                    }`}
                  >
                    {shellVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{shellVisible ? 'Shell off' : 'Shell on'}</span>
                  </button>

                  <div className="hidden md:flex items-center gap-0.5 border-l border-hairline pl-1.5 shrink-0">
                    {CAMERA_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`px-1.5 py-1 text-[11px] rounded whitespace-nowrap cursor-pointer ${
                          activePreset === preset.id
                            ? 'bg-canvas text-ink font-semibold'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 border-l border-hairline pl-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSoundOn((prev) => !prev)}
                      aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
                      className="w-7 h-7 rounded border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    </button>
                    {soundOn && (
                      <input
                        type="range"
                        aria-label="Audio volume"
                        min={0}
                        max={100}
                        value={Math.round(volume * 100)}
                        onChange={(e) => setVolume(Number(e.target.value) / 100)}
                        className="w-12 accent-[#d9381e] cursor-pointer"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      aria-label="Reset camera and state"
                      className="w-7 h-7 rounded border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <span className="hidden xl:inline font-mono tabular-nums text-[10px] text-ink-muted pl-1">
                      {fpsDisplay} fps
                    </span>
                  </div>
                </div>
              )}

              {dockTab === 'layers' && (
                <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end text-xs">
                  <div className="flex items-center gap-1 pr-2 border-r border-hairline">
                    <Layers className="w-3.5 h-3.5 text-ink-muted" />
                    {LAYER_GROUPS.map((lg) => (
                      <button
                        key={lg.id}
                        type="button"
                        onClick={() =>
                          setLayers((prev) => ({ ...prev, [lg.id]: !prev[lg.id] }))
                        }
                        aria-pressed={layers[lg.id]}
                        className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                          layers[lg.id]
                            ? 'bg-ink text-white border-ink'
                            : 'bg-canvas text-ink-muted border-hairline'
                        }`}
                      >
                        {lg.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['solid', 'xray', 'cutaway'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRenderMode(m)}
                        className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                          renderMode === m
                            ? 'bg-vermilion text-white border-vermilion'
                            : 'bg-surface text-ink-secondary border-hairline'
                        }`}
                      >
                        {m === 'xray' ? 'X-Ray' : m === 'cutaway' ? 'Cutaway' : 'Solid'}
                      </button>
                    ))}
                    {renderMode === 'cutaway' && (
                      <input
                        type="range"
                        aria-label="Cutaway clip plane offset"
                        min={-80}
                        max={110}
                        value={Math.round(clipOffset * 100)}
                        onChange={(e) => setClipOffset(Number(e.target.value) / 100)}
                        className="w-16 accent-[#d9381e] cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              )}

              {dockTab === 'drive' && (
                <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end text-xs">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="throttle-slider" className="text-[11px] font-medium text-ink-secondary">
                      Throttle
                    </label>
                    <input
                      id="throttle-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={throttle}
                      onChange={(e) => setThrottle(clampThrottle(Number(e.target.value)))}
                      className="w-16 sm:w-20 accent-[#d9381e] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-ink-muted w-8 text-right">
                      {throttle}%
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="steer-slider" className="text-[11px] font-medium text-ink-secondary">
                      Steer
                    </label>
                    <input
                      id="steer-slider"
                      type="range"
                      min={-30}
                      max={30}
                      value={steer}
                      onChange={(e) => {
                        setSteer(clampSteer(Number(e.target.value)));
                        simRef.current.playServo();
                      }}
                      className="w-16 sm:w-20 accent-[#d9381e] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-ink-muted w-8 text-right">
                      {steer > 0 ? `+${steer}` : steer}°
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDataFlowOn((v) => !v)}
                    aria-pressed={dataFlowOn}
                    className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                      dataFlowOn
                        ? 'bg-vermilion text-white border-vermilion'
                        : 'bg-surface text-ink-secondary border-hairline'
                    }`}
                  >
                    Data flow
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerBump}
                    className="px-2 py-1 text-[11px] font-medium rounded border border-hairline bg-surface hover:bg-canvas cursor-pointer"
                  >
                    Bump
                  </button>
                  <div className="hidden xl:flex items-center gap-2 text-[10px] font-mono tabular-nums text-ink-secondary border-l border-hairline pl-2">
                    <span>{telemetry.rpm.toLocaleString()} rpm</span>
                    <span>{telemetry.batteryVolts.toFixed(2)} V</span>
                    <span>L:{telemetry.sensorLeftMm} C:{telemetry.sensorCenterMm} R:{telemetry.sensorRightMm} mm</span>
                  </div>
                </div>
              )}

              {dockTab === 'tours' && (
                <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
                  {GUIDED_TOURS.map((tour) => (
                    <button
                      key={tour.id}
                      type="button"
                      onClick={() => applyTourStop(tour.id, 0)}
                      className={`px-2 py-1 text-[11px] rounded border whitespace-nowrap cursor-pointer ${
                        activeTourId === tour.id
                          ? 'bg-vermilion text-white border-vermilion'
                          : 'bg-surface text-ink-secondary border-hairline hover:text-ink'
                      }`}
                    >
                      {tour.title}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAutoIdleTour((v) => !v)}
                    aria-pressed={autoIdleTour}
                    className={`px-2 py-1 text-[11px] rounded border whitespace-nowrap cursor-pointer ${
                      autoIdleTour
                        ? 'bg-ink text-white border-ink'
                        : 'bg-canvas text-ink-muted border-hairline'
                    }`}
                  >
                    Idle auto
                  </button>
                </div>
              )}

              {dockTab === 'parts' && (
                <div className="flex items-center gap-1 overflow-x-auto flex-1 pb-0.5 min-w-0">
                  {RC_PARTS_CONTRACT.map((part) => (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => handleFocusPart(part.id)}
                      className={`px-2 py-1 text-[11px] rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedPartId === part.id
                          ? 'bg-vermilion text-white border-vermilion'
                          : 'bg-surface text-ink-secondary border-hairline hover:text-ink'
                      }`}
                    >
                      <span className="font-mono tabular-nums mr-1 opacity-75">{part.index}</span>
                      {part.displayName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
