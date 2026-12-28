import * as THREE from 'three';
import {
  CAR_CONFIGURATIONS,
  CarConfiguration,
  ContractPartId,
  LayerGroupId,
  PARTS_BY_ID,
  RC_PARTS_CONTRACT,
} from '../data/rcContract';
import { RcMaterialLibrary } from './materials';
import {
  resolvePartVisualState,
  SELECTION_HIGHLIGHT_CONFIG,
  SelectionRole,
} from '../utils/selectionHighlight';

export interface AnimatedWheelRig {
  knuckle: THREE.Group;
  wheelMount: THREE.Group;
  spinGroup: THREE.Group;
  isFront: boolean;
  isLeft: boolean;
  basePos: THREE.Vector3;
  explodeSide: number;
}

export interface ExplodableAssembly {
  id: ContractPartId;
  layer: LayerGroupId;
  assemblyStep: number;
  group: THREE.Group;
  basePosition: THREE.Vector3;
  explodeVec: THREE.Vector3;
  anchorLocal: THREE.Vector3;
  meshes: THREE.Mesh[];
  sprites: THREE.Sprite[];
}

export interface DataFlowTrack {
  curve: THREE.CatmullRomCurve3;
  mesh: THREE.Mesh;
  speed: number;
  phase: number;
  kind: 'sensor' | 'control' | 'power';
}

export interface RcCarRig {
  root: THREE.Group;
  assemblies: Record<ContractPartId, ExplodableAssembly>;
  interactableMeshes: THREE.Mesh[];
  wheels: AnimatedWheelRig[];
  hubGroups: THREE.Group[];
  servoHorn: THREE.Group;
  tieRodBar: THREE.Mesh;
  leftTieRod: THREE.Mesh;
  rightTieRod: THREE.Mesh;
  spurGear: THREE.Mesh;
  pinionGear: THREE.Mesh;
  motorRotorRing: THREE.Mesh;
  sensorConeGroup: THREE.Group;
  suspensionArms: Array<{ group: THREE.Group; side: 1 | -1; baseRotX: number }>;
  coilSprings: THREE.Mesh[];
  bodyShellGroup: THREE.Group;
  leaderLines: THREE.LineSegments;
  connectionLines: THREE.LineSegments;
  dataFlowGroup: THREE.Group;
  dataFlowTracks: DataFlowTrack[];
  updateLeaderLines: () => void;
  updateConnectionLines: (
    selectedId: ContractPartId | null,
    connectedIds: ReadonlySet<ContractPartId>,
    hidden?: boolean,
  ) => void;
  setHighlight: (
    selectedId: ContractPartId | null,
    hoveredId: ContractPartId | null,
    connectedIds?: Set<ContractPartId>,
    extraFocusIds?: Set<ContractPartId>,
    options?: { isXray?: boolean; isIsolate?: boolean },
  ) => void;
  setHighlightClippingPlanes: (planes: THREE.Plane[]) => void;
  getPartBounds: (id: ContractPartId) => { center: THREE.Vector3; radius: number };
  prepareForExport: () => () => void;
  applyVisibility: (
    layers: Record<LayerGroupId, boolean>,
    shellVisible: boolean,
    isolatedPartId: ContractPartId | null,
  ) => void;
  dispose: () => void;
}

function tagAssembly(
  group: THREE.Group,
  id: ContractPartId,
  collector: THREE.Mesh[],
  spriteCollector?: THREE.Sprite[],
) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.isHelper) {
      obj.userData.partId = id;
      obj.castShadow = true;
      obj.receiveShadow = true;
      collector.push(obj);
    } else if (obj instanceof THREE.Sprite && spriteCollector) {
      obj.userData.partId = id;
      spriteCollector.push(obj);
    }
  });
}

/**
 * Builds an inverted-hull outline geometry by extruding vertices along smoothed averaged normals
 * so hard-edged bevels and boxes keep continuous silhouettes without cracking at corners.
 */
function createSmoothOutlineGeometry(
  sourceGeo: THREE.BufferGeometry,
  thickness: number,
): THREE.BufferGeometry {
  const srcPos = sourceGeo.getAttribute('position') as THREE.BufferAttribute;
  let srcNorm = sourceGeo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!srcNorm) {
    sourceGeo.computeVertexNormals();
    srcNorm = sourceGeo.getAttribute('normal') as THREE.BufferAttribute;
  }

  const count = srcPos.count;
  const accum = new Map<string, [number, number, number]>();
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(srcPos.getX(i) * 1000)},${Math.round(srcPos.getY(i) * 1000)},${Math.round(srcPos.getZ(i) * 1000)}`;
    const prev = accum.get(key);
    const nx = srcNorm.getX(i);
    const ny = srcNorm.getY(i);
    const nz = srcNorm.getZ(i);
    if (prev) {
      prev[0] += nx;
      prev[1] += ny;
      prev[2] += nz;
    } else {
      accum.set(key, [nx, ny, nz]);
    }
  }

  const outPositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = srcPos.getX(i);
    const y = srcPos.getY(i);
    const z = srcPos.getZ(i);
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    const avg = accum.get(key)!;
    const len = Math.hypot(avg[0], avg[1], avg[2]) || 1;
    outPositions[i * 3] = x + (avg[0] / len) * thickness;
    outPositions[i * 3 + 1] = y + (avg[1] / len) * thickness;
    outPositions[i * 3 + 2] = z + (avg[2] / len) * thickness;
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(outPositions, 3));
  const index = sourceGeo.getIndex();
  if (index) {
    outGeo.setIndex(index.clone());
  }
  return outGeo;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Generates a smooth, closed, manifold lofted BufferGeometry from cross-section rings.
 * Each section has an array of [y, z] points (same length, wound CCW looking from +X).
 */
function createLoftGeometry(
  sections: Array<{ x: number; pts: Array<[number, number]> }>,
  uScale = 1,
  vScale = 1,
): THREE.BufferGeometry {
  const numSec = sections.length;
  const numPts = sections[0].pts.length;
  const ringLen = numPts + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numSec; i++) {
    const sec = sections[i];
    const u = (i / Math.max(1, numSec - 1)) * uScale;
    // Duplicate seam vertex (j = numPts) with v = 1.0 so wrapped textures never reverse across the closing strip
    for (let j = 0; j < ringLen; j++) {
      const [y, z] = sec.pts[j % numPts];
      positions.push(sec.x, y, z);
      uvs.push(u, (j / numPts) * vScale);
    }
  }

  for (let i = 0; i < numSec - 1; i++) {
    const a0 = i * ringLen;
    const b0 = (i + 1) * ringLen;
    for (let j = 0; j < numPts; j++) {
      const a = a0 + j;
      const b = a0 + j + 1;
      const c = b0 + j + 1;
      const d = b0 + j;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Front cap (i = 0)
  let cy0 = 0;
  let cz0 = 0;
  for (const [y, z] of sections[0].pts) {
    cy0 += y;
    cz0 += z;
  }
  cy0 /= numPts;
  cz0 /= numPts;
  const frontCenterIdx = positions.length / 3;
  positions.push(sections[0].x, cy0, cz0);
  uvs.push(0, 0.5);
  for (let j = 0; j < numPts; j++) {
    indices.push(frontCenterIdx, j, j + 1);
  }

  // Rear cap (i = numSec - 1)
  const last = sections[numSec - 1];
  let cy1 = 0;
  let cz1 = 0;
  for (const [y, z] of last.pts) {
    cy1 += y;
    cz1 += z;
  }
  cy1 /= numPts;
  cz1 /= numPts;
  const backCenterIdx = positions.length / 3;
  positions.push(last.x, cy1, cz1);
  uvs.push(uScale, 0.5);
  const lastBase = (numSec - 1) * ringLen;
  for (let j = 0; j < numPts; j++) {
    indices.push(backCenterIdx, lastBase + j + 1, lastBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth rounded-superellipse cross-section ring [y, z] for sculpted car bodywork.
 */
function superEllipseRing(
  yBottom: number,
  yTop: number,
  halfWidthBottom: number,
  halfWidthTop: number,
  segments = 20,
  crown = 0.0,
  power = 2.4,
): Array<[number, number]> {
  const yMid = (yBottom + yTop) * 0.5;
  const ry = (yTop - yBottom) * 0.5;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const sgnC = Math.sign(ct);
    const sgnS = Math.sign(st);
    const nz = sgnC * Math.pow(Math.abs(ct), 2 / power);
    const ny = sgnS * Math.pow(Math.abs(st), 2 / power);
    const tHeight = (ny + 1) * 0.5;
    const hw = THREE.MathUtils.lerp(halfWidthBottom, halfWidthTop, tHeight);
    let y = yMid + ny * ry;
    if (ny > 0) y += crown * (1 - nz * nz);
    pts.push([y, nz * hw]);
  }
  return pts;
}

/**
 * Generates a cambered airfoil wing profile extruded along Z, centered in Z.
 */
function createAirfoilGeometry(
  chord: number,
  thickness: number,
  camber: number,
  span: number,
  bevelSize = 0.008,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = 14;
  // Upper surface (leading edge -> trailing edge)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = (u - 0.5) * chord;
    const yt = thickness * 0.5 * (Math.sqrt(Math.max(0, u)) * (1 - u) * 2.55);
    const yc = camber * 4 * u * (1 - u);
    const y = yc + yt;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Lower surface (trailing edge -> leading edge)
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const x = (u - 0.5) * chord;
    const yt = thickness * 0.5 * (Math.sqrt(Math.max(0, u)) * (1 - u) * 2.55);
    const yc = camber * 4 * u * (1 - u);
    shape.lineTo(x, yc - yt * 0.72);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.7,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -span * 0.5);
  return geo;
}

function createHelicalSpringGeometry(
  radius: number,
  height: number,
  turns: number,
  tubeRadius: number,
): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const totalSteps = turns * 18;
  for (let i = 0; i <= totalSteps; i++) {
    const t = i / totalSteps;
    const angle = t * turns * Math.PI * 2;
    points.push(
      new THREE.Vector3(Math.cos(angle) * radius, (t - 0.5) * height, Math.sin(angle) * radius),
    );
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, totalSteps, tubeRadius, 6, false);
}

function createSpurGearGeometry(
  outerR: number,
  innerR: number,
  teeth: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.42;
    const a3 = a0 + step * 0.65;
    const a4 = a0 + step * 0.85;
    const p0x = Math.cos(a0) * innerR;
    const p0y = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.34, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

function createRodBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  sharedGeo?: THREE.CylinderGeometry,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = sharedGeo ?? new THREE.CylinderGeometry(radius, radius, len, 10);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  if (sharedGeo) {
    mesh.scale.set(1, len, 1);
  }
  return mesh;
}

function createSidepodHalf(
  side: 1 | -1,
  materials: RcMaterialLibrary,
): THREE.Group {
  const podGroup = new THREE.Group();

  // Ground-hugging coke-bottle sidepod merged cleanly into monocoque waist (no floating gap)
  // and tapering sharply ahead of x=0.98 so the finned brushless motor is visibly exposed (Plates 02 & 03).
  const podSections = [
    { x: -0.45, pts: superEllipseRing(0.17, 0.39, 0.16, 0.15, 28, 0.012, 3.0) },
    { x: -0.32, pts: superEllipseRing(0.162, 0.455, 0.275, 0.26, 28, 0.02, 2.9) },
    { x: -0.06, pts: superEllipseRing(0.16, 0.495, 0.318, 0.305, 28, 0.022, 2.8) },
    { x: 0.24, pts: superEllipseRing(0.16, 0.505, 0.325, 0.305, 28, 0.02, 2.7) },
    { x: 0.52, pts: superEllipseRing(0.162, 0.48, 0.285, 0.26, 28, 0.016, 2.7) },
    { x: 0.74, pts: superEllipseRing(0.17, 0.435, 0.215, 0.19, 28, 0.012, 2.7) },
    { x: 0.92, pts: superEllipseRing(0.19, 0.375, 0.125, 0.11, 28, 0.008, 2.6) },
    { x: 0.99, pts: superEllipseRing(0.22, 0.325, 0.055, 0.048, 28, 0.004, 2.6) },
  ];
  const podGeo = createLoftGeometry(podSections, 1.0, 1.0);
  const podMesh = new THREE.Mesh(podGeo, materials.sidepodLiveryMat);
  podMesh.position.z = side * 0.445;
  podGroup.add(podMesh);

  // Sharp recessed vertical radiator intake mouth tucked into front undercut shoulder
  const inletShape = createRoundedRectShape(0.22, 0.155, 0.028);
  const inletGeo = new THREE.ExtrudeGeometry(inletShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  inletGeo.rotateY(Math.PI / 2);
  const inlet = new THREE.Mesh(inletGeo, materials.anodizedDark);
  inlet.position.set(-0.46, 0.285, side * 0.46);
  podGroup.add(inlet);

  // Thin outer vertical intake lip / bargeboard blade framing the scoop
  const lipGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.14, 0.21, 0.02), {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  lipGeo.translate(0, 0, -0.008);
  const lip = new THREE.Mesh(lipGeo, materials.matteBlackBody);
  lip.position.set(-0.42, 0.295, side * 0.59);
  lip.rotation.y = side * -0.14;
  podGroup.add(lip);

  // Horizontal carbon turning vane inside mouth
  const vane = new THREE.Mesh(
    createAirfoilGeometry(0.11, 0.01, 0.002, 0.19, 0.002),
    materials.carbonMat,
  );
  vane.position.set(-0.445, 0.285, side * 0.46);
  podGroup.add(vane);

  return podGroup;
}

export function buildRcCar(
  materials: RcMaterialLibrary,
  config: CarConfiguration = CAR_CONFIGURATIONS[0],
): RcCarRig {
  const wbScale = config.wheelbaseScale;
  const frontX = -1.26 * wbScale;
  const rearX = 1.29 * wbScale;
  const frontTrackZ = 0.94 * config.frontTrackScale;
  const rearTrackZ = 0.98;
  const sensorYOff = config.sensorHeightOffset;

  const root = new THREE.Group();
  root.name = `forma_rc_1_10_${config.id}`;

  const assemblies = {} as Record<ContractPartId, ExplodableAssembly>;
  const interactableMeshes: THREE.Mesh[] = [];
  const wheels: AnimatedWheelRig[] = [];
  const hubGroups: THREE.Group[] = [];
  const suspensionArms: Array<{ group: THREE.Group; side: 1 | -1; baseRotX: number }> = [];
  const coilSprings: THREE.Mesh[] = [];

  const createAssembly = (
    id: ContractPartId,
    anchor: [number, number, number] = [0, 0.35, 0],
  ): ExplodableAssembly => {
    const meta = PARTS_BY_ID.get(id)!;
    const group = new THREE.Group();
    group.name = meta.id;
    group.userData = {
      displayName: meta.displayName,
      function: meta.function,
      material: meta.material,
      approxMassGrams: meta.approxMassGrams,
      group: meta.group,
      explodeAxis: meta.explodeAxis,
      explodeDistance: meta.explodeDistance,
      connections: meta.connections,
    };
    const explodeVec = new THREE.Vector3(...meta.explodeAxis)
      .normalize()
      .multiplyScalar(meta.explodeDistance);
    root.add(group);
    const entry: ExplodableAssembly = {
      id,
      layer: meta.group,
      assemblyStep: meta.assemblyStep,
      group,
      basePosition: new THREE.Vector3(),
      explodeVec,
      anchorLocal: new THREE.Vector3(...anchor),
      meshes: [],
      sprites: [],
    };
    assemblies[id] = entry;
    return entry;
  };

  // --- 01. chassis_plate ---
  const chassisAsm = createAssembly('chassis_plate', [0, 0.16, 0]);
  const cX = wbScale;
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-1.84 * cX, -0.32);
  chassisShape.lineTo(-1.42 * cX, -0.32);
  chassisShape.lineTo(-1.02 * cX, -0.44);
  chassisShape.lineTo(-0.56, -0.44);
  chassisShape.lineTo(-0.34, -0.84);
  chassisShape.lineTo(0.86, -0.84);
  chassisShape.lineTo(1.06 * cX, -0.46);
  chassisShape.lineTo(1.6 * cX, -0.46);
  chassisShape.lineTo(1.7 * cX, -0.3);
  chassisShape.lineTo(1.7 * cX, 0.3);
  chassisShape.lineTo(1.6 * cX, 0.46);
  chassisShape.lineTo(1.06 * cX, 0.46);
  chassisShape.lineTo(0.86, 0.84);
  chassisShape.lineTo(-0.34, 0.84);
  chassisShape.lineTo(-0.56, 0.44);
  chassisShape.lineTo(-1.02 * cX, 0.44);
  chassisShape.lineTo(-1.42 * cX, 0.32);
  chassisShape.lineTo(-1.84 * cX, 0.32);
  chassisShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  chassisGeo.rotateX(Math.PI / 2);
  const chassisDeck = new THREE.Mesh(chassisGeo, materials.carbonMat);
  chassisDeck.position.y = 0.16;
  chassisAsm.group.add(chassisDeck);

  // Upper chamfered carbon spine deck brace
  const spineGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.74 * wbScale, 0.22, 0.04), {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  spineGeo.rotateX(Math.PI / 2);
  const spine = new THREE.Mesh(spineGeo, materials.carbonMat);
  spine.position.set(-0.22, 0.38, 0);
  chassisAsm.group.add(spine);

  // Machined chamfered aluminum bulkheads
  const fBulkGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.32, 0.56, 0.05), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  fBulkGeo.rotateX(Math.PI / 2);
  const fBulkhead = new THREE.Mesh(fBulkGeo, materials.anodizedDark);
  fBulkhead.position.set(frontX, 0.38, 0);
  chassisAsm.group.add(fBulkhead);

  const rBulkGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.38, 0.64, 0.06), {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  rBulkGeo.rotateX(Math.PI / 2);
  const rBulkhead = new THREE.Mesh(rBulkGeo, materials.anodizedDark);
  rBulkhead.position.set(rearX, 0.46, 0);
  chassisAsm.group.add(rBulkhead);

  // Sculpted lightening-hole carbon shock towers matching front 3/4 & cutaway plates
  const makeShockTower = (xPos: number, height: number, width: number) => {
    const towerShape = new THREE.Shape();
    towerShape.moveTo(-width * 0.5, 0);
    towerShape.lineTo(width * 0.5, 0);
    towerShape.lineTo(width * 0.44, height * 0.72);
    towerShape.quadraticCurveTo(width * 0.4, height, width * 0.28, height);
    towerShape.lineTo(width * 0.14, height * 0.8);
    towerShape.lineTo(-width * 0.14, height * 0.8);
    towerShape.lineTo(-width * 0.28, height);
    towerShape.quadraticCurveTo(-width * 0.4, height, -width * 0.44, height * 0.72);
    towerShape.closePath();

    // Machined lightening pockets
    for (const s of [-1, 1] as const) {
      const hole = new THREE.Path();
      hole.moveTo(s * width * 0.12, height * 0.2);
      hole.lineTo(s * width * 0.32, height * 0.2);
      hole.lineTo(s * width * 0.28, height * 0.56);
      hole.lineTo(s * width * 0.14, height * 0.48);
      hole.closePath();
      towerShape.holes.push(hole);
    }

    const g = new THREE.ExtrudeGeometry(towerShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 10,
    });
    g.rotateY(Math.PI / 2);
    g.translate(-0.018, 0, 0);
    const tower = new THREE.Mesh(g, materials.carbonMat);
    tower.position.set(xPos, 0.22, 0);
    return tower;
  };
  chassisAsm.group.add(makeShockTower(frontX, 0.31, 0.72));
  chassisAsm.group.add(makeShockTower(rearX, 0.48, 0.88));

  // Brushed aluminum mounting bracket rails along nose
  for (const s of [-1, 1] as const) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.04), materials.brushedAlu);
    rail.position.set(-1.58 * cX, 0.18, s * 0.26);
    chassisAsm.group.add(rail);
  }
  tagAssembly(chassisAsm.group, 'chassis_plate', chassisAsm.meshes);

  // --- 02. bumpers (razor-low airfoil front wing + rear diffuser bumper) ---
  const bumpersAsm = createAssembly('bumpers', [-1.92 * cX, 0.18, 0]);
  const mainPlaneGeo = createAirfoilGeometry(0.4, 0.016, 0.012, 1.88 * config.frontTrackScale, 0.002);
  const mainPlane = new THREE.Mesh(mainPlaneGeo, materials.matteBlackBody);
  mainPlane.position.set(-1.95 * cX, 0.108, 0);
  mainPlane.rotation.z = 0.045;
  bumpersAsm.group.add(mainPlane);

  for (const s of [-1, 1] as const) {
    // Low sweeping vermilion outer airfoil flap (trailing edge +X pitched UP for downforce)
    const flapGeo = createAirfoilGeometry(0.22, 0.013, 0.012, 0.58, 0.002);
    const flap = new THREE.Mesh(flapGeo, materials.vermilionBody);
    flap.position.set(-1.82 * cX, 0.162, s * 0.58 * config.frontTrackScale);
    flap.rotation.z = 0.22;
    flap.rotation.y = s * -0.08;
    bumpersAsm.group.add(flap);

    // Secondary low rear cascade strake matching top-down reference plate
    const cascadeGeo = createAirfoilGeometry(0.13, 0.01, 0.007, 0.48, 0.002);
    const cascade = new THREE.Mesh(cascadeGeo, materials.matteBlackBody);
    cascade.position.set(-1.7 * cX, 0.182, s * 0.61 * config.frontTrackScale);
    cascade.rotation.z = 0.28;
    bumpersAsm.group.add(cascade);

    // Thin sculpted swept front wing endplate
    const endShape = new THREE.Shape();
    endShape.moveTo(-0.27, -0.095);
    endShape.lineTo(0.29, -0.095);
    endShape.lineTo(0.27, 0.095);
    endShape.quadraticCurveTo(0.16, 0.115, 0.0, 0.088);
    endShape.lineTo(-0.22, 0.025);
    endShape.quadraticCurveTo(-0.28, 0.0, -0.27, -0.055);
    endShape.closePath();
    const endGeo = new THREE.ExtrudeGeometry(endShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    endGeo.translate(0, 0, -0.008);
    const endplate = new THREE.Mesh(endGeo, materials.matteBlackBody);
    endplate.position.set(-1.93 * cX, 0.18, s * 0.94 * config.frontTrackScale);
    bumpersAsm.group.add(endplate);

    // Lower footplate strake
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.012, 0.065),
      materials.carbonMat,
    );
    foot.position.set(-1.94 * cX, 0.088, s * 0.91 * config.frontTrackScale);
    bumpersAsm.group.add(foot);

    // Carbon swan-neck mounting pylon
    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(-0.1, 0);
    pylonShape.lineTo(0.14, 0);
    pylonShape.quadraticCurveTo(0.08, 0.14, 0.0, 0.16);
    pylonShape.lineTo(-0.12, 0.12);
    pylonShape.closePath();
    const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    pylonGeo.translate(0, 0, -0.011);
    const pylon = new THREE.Mesh(pylonGeo, materials.carbonMat);
    pylon.position.set(-1.82 * cX, 0.15, s * 0.18);
    bumpersAsm.group.add(pylon);
  }

  // Sculpted rear diffuser with bevelled strakes
  const diffGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.34, 0.8, 0.04), {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  diffGeo.rotateX(Math.PI / 2);
  const diffuser = new THREE.Mesh(diffGeo, materials.matteBlackBody);
  diffuser.position.set(1.6 * cX, 0.25, 0);
  bumpersAsm.group.add(diffuser);
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.018),
      materials.carbonMat,
    );
    fin.position.set(1.66 * cX, 0.19, i * 0.165);
    fin.rotation.z = 0.08;
    bumpersAsm.group.add(fin);
  }
  tagAssembly(bumpersAsm.group, 'bumpers', bumpersAsm.meshes);

  // --- 03. suspension_arms & 04. coil_over_shocks ---
  const suspArmsAsm = createAssembly('suspension_arms', [frontX, 0.24, 0.5]);
  const shocksAsm = createAssembly('coil_over_shocks', [frontX, 0.45, 0.52]);
  const sharedStrutGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 10);
  const coilGeo = createHelicalSpringGeometry(0.056, 0.26, 6, 0.013);
  const ballJointGeo = new THREE.SphereGeometry(0.032, 12, 10);

  const corners: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: frontX, z: -frontTrackZ, isFront: true },
    { x: frontX, z: frontTrackZ, isFront: true },
    { x: rearX, z: -rearTrackZ, isFront: false },
    { x: rearX, z: rearTrackZ, isFront: false },
  ];

  for (const c of corners) {
    const s = Math.sign(c.z) as 1 | -1;
    const armLen = Math.abs(c.z) - 0.36;
    const armGroup = new THREE.Group();
    armGroup.position.set(c.x, 0.22, s * 0.22);

    armGroup.add(
      createRodBetween(
        new THREE.Vector3(-0.18, 0, 0),
        new THREE.Vector3(0, -0.02, s * armLen),
        0.024,
        materials.anodizedDark,
        sharedStrutGeo,
      ),
      createRodBetween(
        new THREE.Vector3(0.18, 0, 0),
        new THREE.Vector3(0, -0.02, s * armLen),
        0.024,
        materials.anodizedDark,
        sharedStrutGeo,
      ),
      createRodBetween(
        new THREE.Vector3(-0.14, 0.16, 0.02 * s),
        new THREE.Vector3(0, 0.14, s * (armLen - 0.02)),
        0.02,
        materials.anodizedDark,
        sharedStrutGeo,
      ),
      createRodBetween(
        new THREE.Vector3(0.14, 0.16, 0.02 * s),
        new THREE.Vector3(0, 0.14, s * (armLen - 0.02)),
        0.02,
        materials.anodizedDark,
        sharedStrutGeo,
      ),
    );
    // Chrome pivot ball-studs at outboard wishbone tips
    for (const yOff of [-0.02, 0.14]) {
      const bj = new THREE.Mesh(ballJointGeo, materials.chromeSteel);
      bj.position.set(0, yOff, s * (armLen - (yOff > 0 ? 0.02 : 0)));
      armGroup.add(bj);
    }
    suspArmsAsm.group.add(armGroup);
    suspensionArms.push({ group: armGroup, side: s, baseRotX: 0 });

    const topPt = new THREE.Vector3(c.x, c.isFront ? 0.51 : 0.63, s * (c.isFront ? 0.31 : 0.34));
    const botPt = new THREE.Vector3(c.x, 0.24, s * (0.22 + armLen * 0.78));
    const shockGroup = new THREE.Group();
    const shockDir = new THREE.Vector3().subVectors(botPt, topPt);
    const shockLen = shockDir.length();
    shockGroup.position.copy(topPt).add(botPt).multiplyScalar(0.5);
    shockGroup.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      shockDir.clone().normalize(),
    );

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, shockLen * 0.56, 14),
      materials.anodizedBronze,
    );
    body.position.y = shockLen * 0.14;
    shockGroup.add(body);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.03, 14),
      materials.brushedAlu,
    );
    collar.position.y = shockLen * 0.22;
    shockGroup.add(collar);

    const lowerPerch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.038, 0.024, 14),
      materials.brushedAlu,
    );
    lowerPerch.position.y = -shockLen * 0.22;
    shockGroup.add(lowerPerch);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, shockLen * 0.85, 10),
      materials.chromeSteel,
    );
    shockGroup.add(shaft);

    const spring = new THREE.Mesh(coilGeo, materials.alloyRim);
    spring.position.y = -0.02;
    shockGroup.add(spring);
    coilSprings.push(spring);

    shocksAsm.group.add(shockGroup);
  }
  tagAssembly(suspArmsAsm.group, 'suspension_arms', suspArmsAsm.meshes);
  tagAssembly(shocksAsm.group, 'coil_over_shocks', shocksAsm.meshes);

  // --- 05. hubs & 19. wheels_slick_tyres ---
  const hubsAsm = createAssembly('hubs', [frontX, 0.33, frontTrackZ * 0.82]);
  const wheelsAsm = createAssembly('wheels_slick_tyres', [frontX, 0.33, frontTrackZ]);

  const wheelDefs = [
    { x: frontX, y: 0.33, z: -frontTrackZ, r: 0.33, w: 0.31, isFront: true, side: -1 as const },
    { x: frontX, y: 0.33, z: frontTrackZ, r: 0.33, w: 0.31, isFront: true, side: 1 as const },
    { x: rearX, y: 0.35, z: -rearTrackZ, r: 0.35, w: 0.39, isFront: false, side: -1 as const },
    { x: rearX, y: 0.35, z: rearTrackZ, r: 0.35, w: 0.39, isFront: false, side: 1 as const },
  ];

  const bearingGeo = new THREE.TorusGeometry(0.052, 0.012, 8, 18);

  for (const d of wheelDefs) {
    const hw = d.w * 0.5;
    const rInner = d.r * 0.64;

    // Hub assembly (machined upright, cross-drilled rotor, vermilion caliper, flanged bearing)
    const hubGroup = new THREE.Group();
    hubGroup.position.set(d.x, d.y, d.z);
    const uprightGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.14, 0.24, 0.03), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    uprightGeo.translate(0, 0, -0.035);
    const upright = new THREE.Mesh(uprightGeo, materials.anodizedDark);
    upright.position.z = -d.side * hw * 0.72;
    hubGroup.add(upright);

    const discGeo = new THREE.CylinderGeometry(rInner * 0.82, rInner * 0.82, 0.022, 28);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, materials.brakeDisc);
    disc.position.z = -d.side * hw * 0.54;
    hubGroup.add(disc);

    const caliperGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.1, 0.14, 0.024), {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    caliperGeo.translate(0, 0, -0.032);
    const caliper = new THREE.Mesh(caliperGeo, materials.vermilionBody);
    caliper.position.set(0.1, 0.055, -d.side * hw * 0.54);
    hubGroup.add(caliper);

    const bearing = new THREE.Mesh(bearingGeo, materials.chromeSteel);
    bearing.position.z = -d.side * hw * 0.62;
    hubGroup.add(bearing);

    hubsAsm.group.add(hubGroup);
    hubGroups.push(hubGroup);

    // Wheel & slick tyre assembly (deep-dish gunmetal 5-spoke alloy + glossy rounded slick)
    const knuckle = new THREE.Group();
    const wheelMount = new THREE.Group();
    const spinGroup = new THREE.Group();
    knuckle.add(wheelMount);
    wheelMount.add(spinGroup);
    knuckle.position.set(d.x, d.y, d.z);

    // Sharper square-shouldered glossy racing slick profile matching all 4 studio plates
    const profile = [
      new THREE.Vector2(rInner, -hw * 0.94),
      new THREE.Vector2(rInner + 0.025, -hw * 0.99),
      new THREE.Vector2(d.r * 0.9, -hw),
      new THREE.Vector2(d.r * 0.99, -hw * 0.89),
      new THREE.Vector2(d.r, -hw * 0.72),
      new THREE.Vector2(d.r, hw * 0.72),
      new THREE.Vector2(d.r * 0.99, hw * 0.89),
      new THREE.Vector2(d.r * 0.9, hw),
      new THREE.Vector2(rInner + 0.025, hw * 0.99),
      new THREE.Vector2(rInner, hw * 0.94),
      new THREE.Vector2(rInner, -hw * 0.94),
    ];
    const tyreGeo = new THREE.LatheGeometry(profile, 44);
    tyreGeo.rotateX(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(tyreGeo, materials.rubberSlick));

    // Stepped deep-dish gunmetal alloy barrel & crisp metallic outer rim lip
    const rimBarrelGeo = new THREE.CylinderGeometry(rInner * 1.02, rInner * 1.02, d.w * 0.88, 32, 1, true);
    rimBarrelGeo.rotateX(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(rimBarrelGeo, materials.alloyRim));

    const rimLipGeo = new THREE.TorusGeometry(rInner * 0.99, 0.011, 10, 32);
    const rimLip = new THREE.Mesh(rimLipGeo, materials.rimLipMat);
    rimLip.position.z = d.side * hw * 0.86;
    spinGroup.add(rimLip);

    const rimBackGeo = new THREE.CylinderGeometry(rInner * 0.97, rInner * 0.97, 0.038, 28);
    rimBackGeo.rotateX(Math.PI / 2);
    const rimBack = new THREE.Mesh(rimBackGeo, materials.anodizedDark);
    rimBack.position.z = -d.side * hw * 0.28;
    spinGroup.add(rimBack);

    // Concave tapered bevelled 5-spoke star matching studio plates
    const spokeShape = new THREE.Shape();
    spokeShape.moveTo(-0.026, 0.025);
    spokeShape.lineTo(0.026, 0.025);
    spokeShape.lineTo(0.024, rInner * 0.94);
    spokeShape.lineTo(-0.024, rInner * 0.94);
    spokeShape.closePath();
    const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    spokeGeo.translate(0, 0, -0.014);
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(spokeGeo, materials.alloyRim);
      const angle = (i / 5) * Math.PI * 2;
      spoke.rotation.z = angle;
      spoke.position.z = d.side * hw * 0.42;
      spoke.rotateX(d.side * -0.2);
      spinGroup.add(spoke);
    }

    const hubCapGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.06, 18);
    hubCapGeo.rotateX(Math.PI / 2);
    const hubCap = new THREE.Mesh(hubCapGeo, materials.alloyRim);
    hubCap.position.z = d.side * hw * 0.38;
    spinGroup.add(hubCap);

    const nutGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.048, 6);
    nutGeo.rotateX(Math.PI / 2);
    const nut = new THREE.Mesh(nutGeo, materials.chromeSteel);
    nut.position.z = d.side * hw * 0.54;
    spinGroup.add(nut);

    wheelsAsm.group.add(knuckle);
    wheels.push({
      knuckle,
      wheelMount,
      spinGroup,
      isFront: d.isFront,
      isLeft: d.side === -1,
      basePos: new THREE.Vector3(d.x, d.y, d.z),
      explodeSide: d.side,
    });
  }
  tagAssembly(hubsAsm.group, 'hubs', hubsAsm.meshes);
  tagAssembly(wheelsAsm.group, 'wheels_slick_tyres', wheelsAsm.meshes);

  // Subtle grounded contact shadow disc directly beneath each slick tyre (fades during explode / hides in isolate)
  const tyreShadowPatches: THREE.Mesh[] = [];
  const tyreShadowGeo = new THREE.PlaneGeometry(0.95, 0.66);
  for (const d of wheelDefs) {
    const patch = new THREE.Mesh(tyreShadowGeo, materials.tyreContactShadowMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(d.x, 0.011, d.z);
    patch.userData.isHelper = true;
    patch.renderOrder = 1;
    root.add(patch);
    tyreShadowPatches.push(patch);
  }

  // --- 06. steering_servo_linkage ---
  const servoAsm = createAssembly('steering_servo_linkage', [-0.74, 0.32, 0.13]);
  const servoBodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.32, 0.17, 0.025), {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  servoBodyGeo.rotateX(Math.PI / 2);
  const servoBody = new THREE.Mesh(servoBodyGeo, materials.matteBlackBody);
  servoBody.position.set(-0.74, 0.35, 0.13);
  servoAsm.group.add(servoBody);

  const servoCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.032, 0.17),
    materials.anodizedDark,
  );
  servoCap.position.set(-0.74, 0.372, 0.13);
  servoAsm.group.add(servoCap);

  const servoHorn = new THREE.Group();
  servoHorn.position.set(-0.84, 0.39, 0.13);
  const hornArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.19), materials.brushedAlu);
  hornArm.position.set(0, 0.01, -0.075);
  servoHorn.add(hornArm);
  servoHorn.add(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.032, 16), materials.alloyRim));
  servoAsm.group.add(servoHorn);

  const tieRodBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.78, 12),
    materials.brushedAlu,
  );
  tieRodBar.rotation.x = Math.PI / 2;
  tieRodBar.position.set(frontX + 0.12, 0.28, 0);
  servoAsm.group.add(tieRodBar);

  // Anodized vermilion-orange adjustable steering turnbuckles matching side profile plate
  const leftTieRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.46, 10),
    materials.wireOrange,
  );
  leftTieRod.rotation.x = Math.PI / 2;
  leftTieRod.position.set(frontX + 0.06, 0.29, -0.58);
  servoAsm.group.add(leftTieRod);

  const rightTieRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.46, 10),
    materials.wireOrange,
  );
  rightTieRod.rotation.x = Math.PI / 2;
  rightTieRod.position.set(frontX + 0.06, 0.29, 0.58);
  servoAsm.group.add(rightTieRod);
  tagAssembly(servoAsm.group, 'steering_servo_linkage', servoAsm.meshes);

  // --- 07. differential ---
  const diffAsm = createAssembly('differential', [rearX, 0.35, 0]);
  const diffCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.27, 24),
    materials.anodizedDark,
  );
  diffCase.rotation.x = Math.PI / 2;
  diffCase.position.set(rearX, 0.35, -0.02);
  diffAsm.group.add(diffCase);

  for (const s of [-1, 1] as const) {
    const outCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.14, 16),
      materials.chromeSteel,
    );
    outCup.rotation.x = Math.PI / 2;
    outCup.position.set(rearX, 0.35, s * 0.18);
    diffAsm.group.add(outCup);

    const diffBearing = new THREE.Mesh(bearingGeo, materials.brushedAlu);
    diffBearing.position.set(rearX, 0.35, s * 0.155);
    diffAsm.group.add(diffBearing);
  }
  tagAssembly(diffAsm.group, 'differential', diffAsm.meshes);

  // --- 08. drive_shafts ---
  const shaftsAsm = createAssembly('drive_shafts', [rearX, 0.35, 0.5]);
  for (const s of [-1, 1] as const) {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.64, 12),
      materials.chromeSteel,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(rearX, 0.35, s * 0.55);
    shaftsAsm.group.add(shaft);

    const joint = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 10),
      materials.anodizedDark,
    );
    joint.position.set(rearX, 0.35, s * 0.27);
    shaftsAsm.group.add(joint);

    const boot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.048, 0.065, 12),
      materials.strapFabric,
    );
    boot.rotation.x = Math.PI / 2;
    boot.position.set(rearX, 0.35, s * 0.33);
    shaftsAsm.group.add(boot);
  }
  tagAssembly(shaftsAsm.group, 'drive_shafts', shaftsAsm.meshes);

  // --- 09. spur_pinion_gears ---
  const gearsAsm = createAssembly('spur_pinion_gears', [rearX - 0.04, 0.36, 0.06]);
  const pinionGear = new THREE.Mesh(
    createSpurGearGeometry(0.082, 0.062, 12, 0.065),
    materials.brassStandoff,
  );
  pinionGear.position.set(rearX - 0.11, 0.38, 0.02);
  gearsAsm.group.add(pinionGear);

  const spurGear = new THREE.Mesh(
    createSpurGearGeometry(0.24, 0.21, 30, 0.065),
    materials.matteBlackBody,
  );
  spurGear.position.set(rearX, 0.35, 0.1);
  gearsAsm.group.add(spurGear);
  tagAssembly(gearsAsm.group, 'spur_pinion_gears', gearsAsm.meshes);

  // --- 10. brushless_motor (finned anodized can + copper stator ring) ---
  const motorAsm = createAssembly('brushless_motor', [rearX - 0.11, 0.38, -0.26]);
  const motorCan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.42, 28),
    materials.anodizedDark,
  );
  motorCan.rotation.x = Math.PI / 2;
  motorCan.position.set(rearX - 0.11, 0.38, -0.26);
  motorAsm.group.add(motorCan);

  // Cooling fins around motor can matching side profile plate
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.195, 0.018, 28),
      materials.anodizedDark,
    );
    fin.rotation.x = Math.PI / 2;
    fin.position.set(rearX - 0.11, 0.38, -0.26 + i * 0.045);
    motorAsm.group.add(fin);
  }

  // Visible wound copper stator ring inside rear vent
  const copperRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.028, 10, 22),
    materials.copperStator,
  );
  copperRing.position.set(rearX - 0.11, 0.38, -0.455);
  motorAsm.group.add(copperRing);

  const motorRotorRing = new THREE.Mesh(
    createSpurGearGeometry(0.15, 0.11, 10, 0.03),
    materials.vermilionBody,
  );
  motorRotorRing.position.set(rearX - 0.11, 0.38, -0.48);
  motorAsm.group.add(motorRotorRing);
  tagAssembly(motorAsm.group, 'brushless_motor', motorAsm.meshes);

  // --- 11. esc ---
  const escAsm = createAssembly('esc', [0.66, 0.34, -0.34]);
  const escBaseGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.38, 0.32, 0.03), {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  escBaseGeo.rotateX(Math.PI / 2);
  const escBase = new THREE.Mesh(escBaseGeo, materials.matteBlackBody);
  escBase.position.set(0.56, 0.33, -0.32);
  escAsm.group.add(escBase);

  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.068, 0.015),
      materials.anodizedDark,
    );
    fin.position.set(0.56, 0.362, -0.32 + i * 0.042);
    escAsm.group.add(fin);
  }

  for (const dz of [-0.08, 0.08]) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.11, 14),
      materials.anodizedDark,
    );
    cap.position.set(0.37, 0.285, -0.32 + dz);
    escAsm.group.add(cap);
  }

  const escLed = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), materials.ledAmber);
  escLed.position.set(0.39, 0.36, -0.44);
  escAsm.group.add(escLed);
  const escLedGlow = new THREE.Sprite(materials.ledGlowAmberMat);
  escLedGlow.position.copy(escLed.position);
  escLedGlow.scale.set(0.11, 0.11, 1);
  escAsm.group.add(escLedGlow);
  tagAssembly(escAsm.group, 'esc', escAsm.meshes);

  // --- 12. power_switch ---
  const switchAsm = createAssembly('power_switch', [0.32, 0.32, -0.48]);
  const swBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), materials.matteBlackBody);
  swBody.position.set(0.32, 0.24, -0.5);
  switchAsm.group.add(swBody);
  const swToggle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.05), materials.vermilionBody);
  swToggle.position.set(0.32, 0.31, -0.5);
  swToggle.rotation.z = 0.25;
  switchAsm.group.add(swToggle);
  const swLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), materials.ledGreen);
  swLed.position.set(0.36, 0.3, -0.54);
  switchAsm.group.add(swLed);
  const swLedGlow = new THREE.Sprite(materials.ledGlowGreenMat);
  swLedGlow.position.copy(swLed.position);
  swLedGlow.scale.set(0.1, 0.1, 1);
  switchAsm.group.add(swLedGlow);
  tagAssembly(switchAsm.group, 'power_switch', switchAsm.meshes);

  // --- 13. battery_2s_strap ---
  const lipoAsm = createAssembly('battery_2s_strap', [0.18, 0.32, 0.42]);
  const packGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.94, 0.42, 0.06), {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  packGeo.rotateX(Math.PI / 2);
  const lipoPack = new THREE.Mesh(packGeo, materials.batteryWrap);
  lipoPack.position.set(0.18, 0.39, 0.42);
  lipoAsm.group.add(lipoPack);

  const strapTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.46), materials.strapFabric);
  strapTop.position.set(0.18, 0.412, 0.42);
  lipoAsm.group.add(strapTop);
  const strapSideOut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.024), materials.strapFabric);
  strapSideOut.position.set(0.18, 0.29, 0.645);
  lipoAsm.group.add(strapSideOut);
  const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.036), materials.vermilionBody);
  pullTab.position.set(0.18, 0.23, 0.658);
  lipoAsm.group.add(pullTab);
  tagAssembly(lipoAsm.group, 'battery_2s_strap', lipoAsm.meshes);

  // --- 14. screws_standoffs (instanced stainless hex socket screw heads + brass standoffs) ---
  const screwsAsm = createAssembly('screws_standoffs', [0.04, 0.34, 0.1]);
  const dummy = new THREE.Object3D();
  const standoffGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.30, 6);
  const standoffPts: Array<[number, number]> = [
    [-0.28, -0.22],
    [0.36, -0.22],
    [-0.28, 0.22],
    [0.36, 0.22],
  ];
  for (const [sx, sz] of standoffPts) {
    const s = new THREE.Mesh(standoffGeo, materials.brassStandoff);
    s.position.set(sx, 0.33, sz);
    screwsAsm.group.add(s);
  }
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.026, 6);
  const boltCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 6; i++) {
    boltCoords.push([(-1.45 + i * 0.58) * wbScale, 0.172, -0.3]);
    boltCoords.push([(-1.45 + i * 0.58) * wbScale, 0.172, 0.3]);
  }
  for (let i = 0; i < 5; i++) {
    boltCoords.push([-0.22 + i * 0.25, 0.172, -0.74]);
    boltCoords.push([-0.22 + i * 0.25, 0.172, 0.74]);
  }
  // Shock tower & bulkhead corner cap screws
  for (const tx of [frontX, rearX]) {
    for (const sz of [-0.26, 0.26]) {
      boltCoords.push([tx - 0.03, 0.52, sz]);
      boltCoords.push([tx + 0.03, 0.52, sz]);
    }
  }
  const bolts = new THREE.InstancedMesh(boltGeo, materials.chromeSteel, boltCoords.length);
  boltCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    bolts.setMatrixAt(i, dummy.matrix);
  });
  bolts.instanceMatrix.needsUpdate = true;
  bolts.computeBoundingSphere();
  screwsAsm.group.add(bolts);
  tagAssembly(screwsAsm.group, 'screws_standoffs', screwsAsm.meshes);

  // --- 15. sbc_standoffs ---
  const sbcAsm = createAssembly('sbc_standoffs', [0.04, 0.51, 0]);
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.026, 0.52),
    materials.pcbMat,
  );
  pcb.position.set(0.04, 0.48, 0);
  sbcAsm.group.add(pcb);

  const hsBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.24), materials.anodizedDark);
  hsBase.position.set(0.02, 0.508, 0.02);
  sbcAsm.group.add(hsBase);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.014), materials.anodizedDark);
    fin.position.set(0.02, 0.545, 0.02 + i * 0.032);
    sbcAsm.group.add(fin);
  }

  const pinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.075, 6);
  const gpioPins = new THREE.InstancedMesh(pinGeo, materials.copperGold, 40);
  for (let i = 0; i < 20; i++) {
    for (let r = 0; r < 2; r++) {
      dummy.position.set(-0.26 + i * 0.031, 0.532, -0.2 + r * 0.03);
      dummy.updateMatrix();
      gpioPins.setMatrixAt(i * 2 + r, dummy.matrix);
    }
  }
  gpioPins.instanceMatrix.needsUpdate = true;
  gpioPins.computeBoundingSphere();
  sbcAsm.group.add(gpioPins);

  const port1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.12), materials.brushedAlu);
  port1.position.set(0.35, 0.54, -0.06);
  sbcAsm.group.add(port1);
  const port2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.072, 0.1), materials.brushedAlu);
  port2.position.set(0.36, 0.525, 0.12);
  sbcAsm.group.add(port2);

  const sbcLed = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), materials.ledGreen);
  sbcLed.position.set(-0.24, 0.515, 0.2);
  sbcAsm.group.add(sbcLed);
  const sbcLedGlow = new THREE.Sprite(materials.ledGlowGreenMat);
  sbcLedGlow.position.copy(sbcLed.position);
  sbcLedGlow.scale.set(0.095, 0.095, 1);
  sbcAsm.group.add(sbcLedGlow);
  tagAssembly(sbcAsm.group, 'sbc_standoffs', sbcAsm.meshes);

  // --- 16. distance_sensors (sleek wide rounded anodized 3-lens sensor bar) ---
  const sensorX = -2.02 * cX;
  const sensorY = 0.23 + sensorYOff;
  const sensorAsm = createAssembly('distance_sensors', [sensorX, sensorY, 0]);
  const sensorBarGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.125, 0.68, 0.048), {
    depth: 0.105,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  sensorBarGeo.rotateX(Math.PI / 2);
  const sensorBar = new THREE.Mesh(sensorBarGeo, materials.matteBlackBody);
  sensorBar.position.set(sensorX, sensorY + 0.052, 0);
  sensorAsm.group.add(sensorBar);

  if (sensorYOff > 0.02) {
    for (const sz of [-0.18, 0.18]) {
      const mast = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, sensorYOff + 0.04, 0.04),
        materials.anodizedDark,
      );
      mast.position.set(sensorX + 0.04, 0.22 + sensorYOff * 0.5, sz);
      sensorAsm.group.add(mast);
    }
  }

  for (const zOff of [-0.18, 0, 0.18]) {
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.034, 20),
      materials.anodizedDark,
    );
    bezel.rotation.z = Math.PI / 2;
    bezel.position.set(sensorX - 0.068, sensorY, zOff);
    sensorAsm.group.add(bezel);

    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 12),
      materials.sensorGlass,
    );
    lens.position.set(sensorX - 0.078, sensorY, zOff);
    lens.scale.set(0.45, 1, 1);
    sensorAsm.group.add(lens);
  }

  const sensorConeGroup = new THREE.Group();
  const fanGeo = new THREE.ConeGeometry(0.68, 1.45, 20, 1, true);
  fanGeo.rotateZ(-Math.PI / 2);
  fanGeo.translate(-0.72, 0, 0);
  const fanMesh = new THREE.Mesh(fanGeo, materials.sensorCone);
  fanMesh.scale.set(1, 0.26, 1);
  sensorConeGroup.position.set(sensorX - 0.08, sensorY, 0);
  sensorConeGroup.add(fanMesh);
  sensorConeGroup.visible = false;
  sensorAsm.group.add(sensorConeGroup);
  tagAssembly(sensorAsm.group, 'distance_sensors', sensorAsm.meshes);

  // --- 17. camera_nose (sleek faired nose camera pod) ---
  const camX = -1.3 * cX;
  const camAsm = createAssembly('camera_nose', [camX, 0.52, 0]);
  const camPodGeo = createLoftGeometry([
    { x: camX - 0.1, pts: superEllipseRing(0.44, 0.54, 0.07, 0.055, 16, 0.01, 2.2) },
    { x: camX, pts: superEllipseRing(0.43, 0.56, 0.095, 0.072, 16, 0.014, 2.2) },
    { x: camX + 0.14, pts: superEllipseRing(0.44, 0.51, 0.085, 0.05, 16, 0.008, 2.2) },
  ]);
  camAsm.group.add(new THREE.Mesh(camPodGeo, materials.matteBlackBody));

  const camBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.042, 0.06, 20),
    materials.anodizedDark,
  );
  camBarrel.rotation.z = Math.PI / 2;
  camBarrel.position.set(camX - 0.115, 0.495, 0);
  camAsm.group.add(camBarrel);
  const camLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 16, 12),
    materials.sensorGlass,
  );
  camLens.position.set(camX - 0.142, 0.495, 0);
  camLens.scale.set(0.45, 1, 1);
  camAsm.group.add(camLens);
  tagAssembly(camAsm.group, 'camera_nose', camAsm.meshes);

  // --- 18. wiring_harness (distinct 5-color curved spline bundles) ---
  const wiringAsm = createAssembly('wiring_harness', [0.35, 0.45, -0.05]);
  const camCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(camX + 0.08, 0.47, 0),
    new THREE.Vector3(-0.98 * cX, 0.44, -0.08),
    new THREE.Vector3(-0.58, 0.47, -0.06),
    new THREE.Vector3(-0.28, 0.55, 0),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(camCableCurve, 26, 0.015, 8, false), materials.wireYellow),
  );

  const sensorCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sensorX + 0.08, sensorY, 0.1),
    new THREE.Vector3(-1.35 * cX, 0.27, 0.14),
    new THREE.Vector3(-0.68, 0.34, 0.1),
    new THREE.Vector3(-0.26, 0.52, 0.12),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(sensorCableCurve, 26, 0.014, 8, false), materials.wireBlue),
  );

  const pwrRed = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.62, 0.34, 0.34),
    new THREE.Vector3(0.74, 0.4, 0.08),
    new THREE.Vector3(0.68, 0.36, -0.18),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(pwrRed, 22, 0.021, 8, false), materials.wireRed),
  );
  const pwrBlk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.62, 0.31, 0.41),
    new THREE.Vector3(0.78, 0.37, 0.12),
    new THREE.Vector3(0.72, 0.34, -0.18),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(pwrBlk, 22, 0.021, 8, false), materials.wireBlack),
  );

  const sbcToEscCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.5, -0.14),
    new THREE.Vector3(0.44, 0.555, -0.2),
    new THREE.Vector3(0.56, 0.43, -0.26),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(sbcToEscCurve, 22, 0.015, 8, false), materials.wireOrange),
  );

  // Signature braided black cable arches from rear SBC into ESC heatsink (Plate 04 cutaway, tucked cleanly under closed shell)
  for (let i = 0; i < 3; i++) {
    const zStart = -0.16 + i * 0.044;
    const zEnd = -0.34 + i * 0.055;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.5, zStart),
      new THREE.Vector3(0.36, 0.565 + (i === 1 ? 0.015 : 0), zStart - 0.08),
      new THREE.Vector3(0.49, 0.495, zEnd + 0.03),
      new THREE.Vector3(0.58, 0.395, zEnd),
    ]);
    wiringAsm.group.add(
      new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.015, 8, false), materials.wireBlack),
    );
  }

  const sbcToServoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.49, 0.15),
    new THREE.Vector3(-0.52, 0.47, 0.2),
    new THREE.Vector3(-0.74, 0.41, 0.19),
  ]);
  wiringAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(sbcToServoCurve, 20, 0.014, 8, false), materials.wireBlue),
  );

  const phaseCurveMain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.84, 0.34, -0.34),
    new THREE.Vector3(0.98 * cX, 0.56, -0.26),
    new THREE.Vector3(rearX - 0.16, 0.44, -0.18),
  ]);
  const phaseColors = [materials.wireBlack, materials.wireRed, materials.wireYellow];
  for (let i = 0; i < 3; i++) {
    const pc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, 0.34, -0.42 + i * 0.08),
      new THREE.Vector3(0.98 * cX, 0.57 + (i === 1 ? 0.03 : 0), -0.36 + i * 0.1),
      new THREE.Vector3(rearX - 0.16, 0.44, -0.26 + i * 0.09),
    ]);
    wiringAsm.group.add(
      new THREE.Mesh(new THREE.TubeGeometry(pc, 20, 0.016, 8, false), phaseColors[i]),
    );
  }
  tagAssembly(wiringAsm.group, 'wiring_harness', wiringAsm.meshes);

  // --- 20. body_shell (SCULPTED low-slung Formula bodywork matching all 4 studio reference plates) ---
  const bodyAsm = createAssembly('body_shell', [0, 0.6, 0]);
  const bodyShellGroup = bodyAsm.group;

  // 1) Sleek tapered nose cone & enclosing monocoque tub with exact UV livery (NO floating horseshoe collar).
  const noseLoftGeo = createLoftGeometry([
    { x: -1.96 * cX, pts: superEllipseRing(0.18, 0.232, 0.125, 0.11, 28, 0.01, 2.8) },
    { x: -1.78 * cX, pts: superEllipseRing(0.175, 0.305, 0.18, 0.16, 28, 0.018, 2.7) },
    { x: -1.42 * cX, pts: superEllipseRing(0.172, 0.415, 0.215, 0.188, 28, 0.022, 2.6) },
    { x: -0.96 * cX, pts: superEllipseRing(0.168, 0.505, 0.26, 0.232, 28, 0.024, 2.5) },
    { x: -0.52, pts: superEllipseRing(0.164, 0.568, 0.325, 0.295, 28, 0.02, 2.5) },
    { x: -0.24, pts: superEllipseRing(0.164, 0.585, 0.355, 0.325, 28, 0.012, 2.4) },
    { x: 0.34, pts: superEllipseRing(0.164, 0.598, 0.36, 0.325, 28, 0.012, 2.4) },
    { x: 0.72, pts: superEllipseRing(0.175, 0.58, 0.305, 0.25, 28, 0.014, 2.4) },
    { x: 0.98 * cX, pts: superEllipseRing(0.24, 0.515, 0.185, 0.135, 28, 0.012, 2.4) },
  ], 1.0, 1.0);
  bodyAsm.group.add(new THREE.Mesh(noseLoftGeo, materials.noseLiveryMat));

  // Seamless sculpted cockpit side coamings rising smoothly out of monocoque shoulders
  for (const s of [-1, 1] as const) {
    const coamingGeo = createLoftGeometry([
      { x: -0.36, pts: superEllipseRing(0.552, 0.576, 0.032, 0.024, 16, 0.004, 2.3) },
      { x: -0.16, pts: superEllipseRing(0.555, 0.618, 0.062, 0.038, 16, 0.008, 2.3) },
      { x: 0.14, pts: superEllipseRing(0.562, 0.672, 0.074, 0.044, 16, 0.01, 2.3) },
      { x: 0.34, pts: superEllipseRing(0.578, 0.702, 0.066, 0.04, 16, 0.01, 2.3) },
    ]);
    const coaming = new THREE.Mesh(coamingGeo, materials.matteBlackBody);
    coaming.position.z = s * 0.21;
    bodyAsm.group.add(coaming);

    // Subtle thin vermilion inner rim trim along rear half of cockpit lip (Plate 02)
    const rimStripGeo = createLoftGeometry([
      { x: -0.14, pts: superEllipseRing(0.605, 0.625, 0.022, 0.018, 12, 0.003, 2.2) },
      { x: 0.16, pts: superEllipseRing(0.642, 0.664, 0.024, 0.02, 12, 0.003, 2.2) },
      { x: 0.3, pts: superEllipseRing(0.668, 0.692, 0.026, 0.022, 12, 0.003, 2.2) },
    ]);
    const rimStrip = new THREE.Mesh(rimStripGeo, materials.vermilionBody);
    rimStrip.position.z = s * 0.172;
    bodyAsm.group.add(rimStrip);
  }

  // Dark recessed cockpit well floor sitting cleanly inside the coamings
  const cockpitWell = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.03, 0.32),
    materials.anodizedDark,
  );
  cockpitWell.position.set(0.0, 0.588, 0);
  bodyAsm.group.add(cockpitWell);

  // Sculpted dark matte headrest cushion fairing flush against the roll-hoop base (Plate 01)
  const headrestGeo = createLoftGeometry([
    { x: 0.18, pts: superEllipseRing(0.59, 0.725, 0.135, 0.105, 20, 0.016, 2.4) },
    { x: 0.34, pts: superEllipseRing(0.6, 0.745, 0.155, 0.115, 20, 0.018, 2.4) },
  ]);
  bodyAsm.group.add(new THREE.Mesh(headrestGeo, materials.matteBlackBody));

  // Two signature orange/red braided wire loops peeking out of the open cockpit (Plates 01 & 03)
  const cockpitWire1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.595, -0.07),
    new THREE.Vector3(-0.08, 0.652, -0.02),
    new THREE.Vector3(0.08, 0.625, 0.04),
    new THREE.Vector3(0.16, 0.598, 0.07),
  ]);
  bodyAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(cockpitWire1, 18, 0.011, 6, false), materials.wireOrange),
  );
  const cockpitWire2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 0.595, 0.06),
    new THREE.Vector3(-0.02, 0.642, 0.09),
    new THREE.Vector3(0.14, 0.598, 0.01),
  ]);
  bodyAsm.group.add(
    new THREE.Mesh(new THREE.TubeGeometry(cockpitWire2, 16, 0.009, 6, false), materials.wireRed),
  );

  // Sleek aerodynamic wing mirrors matching top-down reference plate
  for (const s of [-1, 1] as const) {
    const stem = new THREE.Mesh(
      createAirfoilGeometry(0.05, 0.012, 0.002, 0.085, 0.002),
      materials.matteBlackBody,
    );
    stem.rotation.x = s * 0.36;
    stem.position.set(-0.22, 0.57, s * 0.31);
    bodyAsm.group.add(stem);

    const mirrorGeo = createLoftGeometry([
      { x: -0.29, pts: superEllipseRing(0.575, 0.628, 0.04, 0.034, 14, 0.004, 2.2) },
      { x: -0.2, pts: superEllipseRing(0.57, 0.632, 0.045, 0.038, 14, 0.005, 2.2) },
    ]);
    const mirror = new THREE.Mesh(mirrorGeo, materials.vermilionBody);
    mirror.position.z = s * 0.345;
    bodyAsm.group.add(mirror);
  }

  // 2) Tall upright roll-hoop airbox scoop & sleek tapered engine cover (stops ahead of exposed motor!)
  const airboxLoftGeo = createLoftGeometry([
    { x: 0.32, pts: superEllipseRing(0.6, 0.945, 0.145, 0.105, 26, 0.022, 2.5) },
    { x: 0.44, pts: superEllipseRing(0.59, 0.975, 0.16, 0.115, 26, 0.022, 2.5) },
    { x: 0.66, pts: superEllipseRing(0.565, 0.875, 0.145, 0.088, 26, 0.016, 2.4) },
    { x: 0.9 * cX, pts: superEllipseRing(0.535, 0.72, 0.112, 0.055, 26, 0.01, 2.3) },
    { x: 1.15 * cX, pts: superEllipseRing(0.5, 0.605, 0.07, 0.03, 26, 0.006, 2.2) },
    { x: 1.32 * cX, pts: superEllipseRing(0.47, 0.53, 0.032, 0.016, 26, 0.002, 2.2) },
  ], 1.0, 1.0);
  bodyAsm.group.add(new THREE.Mesh(airboxLoftGeo, materials.airboxLiveryMat));

  // Recessed matte black intake opening flush on roll-hoop front face
  const intakeGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.13, 0.15, 0.03), {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  intakeGeo.rotateY(Math.PI / 2);
  const intakePocket = new THREE.Mesh(intakeGeo, materials.anodizedDark);
  intakePocket.position.set(0.295, 0.805, 0);
  bodyAsm.group.add(intakePocket);

  // Thin tapered matte-black dorsal aero fin above engine cover
  const finShape = new THREE.Shape();
  finShape.moveTo(0.6, 0.885);
  finShape.quadraticCurveTo(0.88, 0.77, 1.28 * cX, 0.615);
  finShape.lineTo(1.28 * cX, 0.535);
  finShape.lineTo(0.6, 0.7);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  finGeo.translate(0, 0, -0.007);
  bodyAsm.group.add(new THREE.Mesh(finGeo, materials.matteBlackBody));

  // 3) Low-slung dual-element airfoil rear wing matching Plate 02 & 03
  const rwMainGeo = createAirfoilGeometry(0.36, 0.018, 0.016, 1.12, 0.002);
  const rwMain = new THREE.Mesh(rwMainGeo, materials.vermilionBody);
  rwMain.position.set(1.88 * cX, 0.74, 0);
  rwMain.rotation.z = 0.2;
  bodyAsm.group.add(rwMain);

  const rwUpperGeo = createAirfoilGeometry(0.22, 0.014, 0.012, 1.1, 0.002);
  const rwUpper = new THREE.Mesh(rwUpperGeo, materials.vermilionBody);
  rwUpper.position.set(2.0 * cX, 0.885, 0);
  rwUpper.rotation.z = 0.34;
  bodyAsm.group.add(rwUpper);

  // Center wing divider fin tucked cleanly between main & upper blades
  const centerFin = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.135, 0.014),
    materials.matteBlackBody,
  );
  centerFin.position.set(1.96 * cX, 0.81, 0);
  centerFin.rotation.z = 0.22;
  bodyAsm.group.add(centerFin);

  for (const s of [-1, 1] as const) {
    const rwEndShape = new THREE.Shape();
    rwEndShape.moveTo(-0.28, -0.24);
    rwEndShape.lineTo(0.22, -0.18);
    rwEndShape.quadraticCurveTo(0.26, -0.06, 0.26, 0.16);
    rwEndShape.quadraticCurveTo(0.24, 0.23, 0.15, 0.23);
    rwEndShape.lineTo(-0.22, 0.21);
    rwEndShape.quadraticCurveTo(-0.28, 0.16, -0.28, 0.03);
    rwEndShape.closePath();
    const rwEndGeo = new THREE.ExtrudeGeometry(rwEndShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    rwEndGeo.translate(0, 0, -0.009);
    const rwEnd = new THREE.Mesh(rwEndGeo, materials.matteBlackBody);
    rwEnd.position.set(1.91 * cX, 0.77, s * 0.57);
    bodyAsm.group.add(rwEnd);

    // Subtle mounting rivet screws on rear wing endplates
    for (const [bx, by] of [[-0.08, 0.09], [0.09, 0.02], [-0.04, -0.08]]) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.028, 6),
        materials.alloyRim,
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(1.91 * cX + bx, 0.77 + by, s * 0.57);
      bodyAsm.group.add(bolt);
    }

    const rwPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.5, 0.02),
      materials.carbonMat,
    );
    rwPillar.position.set(1.79 * cX, 0.53, s * 0.17);
    rwPillar.rotation.z = -0.34;
    bodyAsm.group.add(rwPillar);
  }

  // 4) Ground-hugging coke-bottle sidepods merged into monocoque (both sides with diagonal white slash)
  bodyAsm.group.add(createSidepodHalf(-1, materials));
  bodyAsm.group.add(createSidepodHalf(1, materials));

  tagAssembly(bodyAsm.group, 'body_shell', bodyAsm.meshes);

  for (const id of Object.keys(assemblies) as ContractPartId[]) {
    interactableMeshes.push(...assemblies[id].meshes);
  }

  // --- Dynamic 3D Exploded / Tear-Out Leader Lines (20 parts + 4 individual wheels) ---
  const partIds = RC_PARTS_CONTRACT.map((p) => p.id);
  const leaderSegmentCount = partIds.length + 4;
  const leaderPositions = new Float32Array(leaderSegmentCount * 2 * 3);
  const leaderGeo = new THREE.BufferGeometry();
  leaderGeo.setAttribute('position', new THREE.BufferAttribute(leaderPositions, 3));
  const leaderLines = new THREE.LineSegments(leaderGeo, materials.leaderLineMat);
  leaderLines.name = 'exploded_leader_lines';
  leaderLines.userData.isHelper = true;
  leaderLines.visible = false;
  root.add(leaderLines);

  const updateLeaderLines = () => {
    const pos = leaderGeo.attributes.position as THREE.BufferAttribute;
    let anyOffset = false;
    partIds.forEach((id, i) => {
      if (id === 'wheels_slick_tyres') {
        pos.setXYZ(i * 2, 0, -100, 0);
        pos.setXYZ(i * 2 + 1, 0, -100, 0);
        return;
      }
      const asm = assemblies[id];
      const dSq = asm.group.position.distanceToSquared(asm.basePosition);
      if (dSq > 0.0008 && asm.group.visible) {
        anyOffset = true;
        pos.setXYZ(i * 2, asm.anchorLocal.x, asm.anchorLocal.y, asm.anchorLocal.z);
        pos.setXYZ(
          i * 2 + 1,
          asm.anchorLocal.x + asm.group.position.x,
          asm.anchorLocal.y + asm.group.position.y,
          asm.anchorLocal.z + asm.group.position.z,
        );
      } else {
        pos.setXYZ(i * 2, 0, -100, 0);
        pos.setXYZ(i * 2 + 1, 0, -100, 0);
      }
    });
    // Per-wheel radial leader lines back to each hub axle
    const wheelsVisible = assemblies.wheels_slick_tyres.group.visible;
    wheels.forEach((w, idx) => {
      const segIdx = partIds.length + idx;
      const dz = w.knuckle.position.z - w.basePos.z;
      if (wheelsVisible && Math.abs(dz) > 0.025) {
        anyOffset = true;
        pos.setXYZ(segIdx * 2, w.basePos.x, w.basePos.y, w.basePos.z);
        pos.setXYZ(
          segIdx * 2 + 1,
          w.knuckle.position.x,
          w.knuckle.position.y,
          w.knuckle.position.z,
        );
      } else {
        pos.setXYZ(segIdx * 2, 0, -100, 0);
        pos.setXYZ(segIdx * 2 + 1, 0, -100, 0);
      }
    });
    pos.needsUpdate = true;
    leaderLines.visible = anyOffset;
  };

  // --- Dynamic Steel-Blue Connection Lines (non-glowing, tracks torn-out positions) ---
  const maxConnSegments = 16;
  const connPositions = new Float32Array(maxConnSegments * 2 * 3);
  const connGeo = new THREE.BufferGeometry();
  connGeo.setAttribute('position', new THREE.BufferAttribute(connPositions, 3));
  const connectionLines = new THREE.LineSegments(connGeo, materials.connectionLineMat);
  connectionLines.name = 'part_connection_lines';
  connectionLines.userData.isHelper = true;
  connectionLines.renderOrder = 3;
  connectionLines.visible = false;
  root.add(connectionLines);

  const updateConnectionLines = (
    selectedId: ContractPartId | null,
    connectedIds: ReadonlySet<ContractPartId>,
    hidden = false,
  ) => {
    if (!selectedId || hidden || connectedIds.size === 0) {
      connectionLines.visible = false;
      return;
    }
    const selAsm = assemblies[selectedId];
    if (!selAsm || !selAsm.group.visible) {
      connectionLines.visible = false;
      return;
    }
    const sx = selAsm.anchorLocal.x + selAsm.group.position.x;
    const sy = selAsm.anchorLocal.y + selAsm.group.position.y;
    const sz = selAsm.anchorLocal.z + selAsm.group.position.z;

    const pos = connGeo.attributes.position as THREE.BufferAttribute;
    let seg = 0;
    for (const cid of connectedIds) {
      if (seg >= maxConnSegments) break;
      const cAsm = assemblies[cid];
      if (!cAsm || !cAsm.group.visible) continue;
      pos.setXYZ(seg * 2, sx, sy, sz);
      pos.setXYZ(
        seg * 2 + 1,
        cAsm.anchorLocal.x + cAsm.group.position.x,
        cAsm.anchorLocal.y + cAsm.group.position.y,
        cAsm.anchorLocal.z + cAsm.group.position.z,
      );
      seg += 1;
    }
    for (let i = seg; i < maxConnSegments; i++) {
      pos.setXYZ(i * 2, 0, -100, 0);
      pos.setXYZ(i * 2 + 1, 0, -100, 0);
    }
    pos.needsUpdate = true;
    connectionLines.visible = seg > 0;
  };

  // --- Animated Data-Flow Pulse Spheres (sensors -> SBC -> ESC/servo -> motor) ---
  const dataFlowGroup = new THREE.Group();
  dataFlowGroup.name = 'data_flow_pulses';
  dataFlowGroup.userData.isHelper = true;
  dataFlowGroup.visible = false;
  const pulseGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const dataFlowTracks: DataFlowTrack[] = [
    { curve: camCableCurve, mesh: new THREE.Mesh(pulseGeo, materials.dataPulseSensor), speed: 0.72, phase: 0.0, kind: 'sensor' },
    { curve: sensorCableCurve, mesh: new THREE.Mesh(pulseGeo, materials.dataPulseSensor), speed: 0.78, phase: 0.45, kind: 'sensor' },
    { curve: sbcToServoCurve, mesh: new THREE.Mesh(pulseGeo, materials.dataPulseControl), speed: 0.9, phase: 0.2, kind: 'control' },
    { curve: sbcToEscCurve, mesh: new THREE.Mesh(pulseGeo, materials.dataPulseControl), speed: 0.95, phase: 0.65, kind: 'control' },
    { curve: pwrRed, mesh: new THREE.Mesh(pulseGeo, materials.dataPulsePower), speed: 1.05, phase: 0.1, kind: 'power' },
    { curve: phaseCurveMain, mesh: new THREE.Mesh(pulseGeo, materials.dataPulsePower), speed: 1.25, phase: 0.5, kind: 'power' },
  ];
  for (const t of dataFlowTracks) {
    dataFlowGroup.add(t.mesh);
  }
  root.add(dataFlowGroup);

  // --- Non-Emissive Selection / Dimming / Dark Inverted-Hull Outline System ---
  // Original materials are NEVER mutated. Selected parts ALWAYS keep their exact original material.
  const originalMaterials = new Map<THREE.Mesh, THREE.Material>();
  const variantMaterialCache = new Map<string, THREE.Material>();
  const outlineGeoCache = new Map<string, THREE.BufferGeometry>();
  const outlineMatCache = new Map<string, THREE.MeshBasicMaterial>();
  const meshOutlines = new Map<THREE.Mesh, { mesh: THREE.Mesh; role: SelectionRole }>();
  let activeClipPlanes: THREE.Plane[] = [];

  for (const m of interactableMeshes) {
    originalMaterials.set(m, m.material as THREE.Material);
  }

  // Collect status LED sprites so they dim/hide alongside their parent assembly
  for (const id of Object.keys(assemblies) as ContractPartId[]) {
    const asm = assemblies[id];
    asm.sprites.length = 0;
    asm.group.traverse((obj) => {
      if (obj instanceof THREE.Sprite) {
        obj.userData.partId = id;
        asm.sprites.push(obj);
      }
    });
  }

  const getVariantMaterial = (
    base: THREE.Material,
    colorMultiplier: number,
    opacity: number,
    transparent: boolean,
    depthWrite: boolean,
  ): THREE.Material => {
    const key = `${base.uuid}_${colorMultiplier.toFixed(2)}_${opacity.toFixed(2)}_${transparent ? 1 : 0}_${depthWrite ? 1 : 0}`;
    let cached = variantMaterialCache.get(key);
    if (!cached) {
      cached = base.clone();
      if (
        cached instanceof THREE.MeshStandardMaterial ||
        cached instanceof THREE.MeshPhysicalMaterial
      ) {
        if (colorMultiplier !== 1) {
          cached.color.multiplyScalar(colorMultiplier);
        }
        // Dimmed / connected parts must never emit glow
        if (colorMultiplier < 1) {
          cached.emissive.setHex(0x000000);
          cached.emissiveIntensity = 0;
        }
      } else if (cached instanceof THREE.MeshBasicMaterial && colorMultiplier !== 1) {
        cached.color.multiplyScalar(colorMultiplier);
      }
      cached.transparent = transparent;
      cached.opacity = opacity;
      cached.depthWrite = depthWrite;
      cached.clippingPlanes = activeClipPlanes;
      cached.clipShadows = true;
      cached.needsUpdate = true;
      variantMaterialCache.set(key, cached);
    }
    return cached;
  };

  const getOutlineMaterial = (color: number, opacity: number): THREE.MeshBasicMaterial => {
    const key = `${color}_${opacity.toFixed(2)}`;
    let mat = outlineMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.BackSide,
        transparent: opacity < 1,
        opacity,
        depthWrite: false,
        toneMapped: false,
        clippingPlanes: activeClipPlanes,
      });
      outlineMatCache.set(key, mat);
    }
    return mat;
  };

  const ensureOutlineForMesh = (
    mesh: THREE.Mesh,
    role: SelectionRole,
    color: number,
    thickness: number,
    opacity: number,
  ) => {
    const existing = meshOutlines.get(mesh);
    const geoKey = `${mesh.geometry.uuid}_${thickness.toFixed(4)}`;
    let outlineGeo = outlineGeoCache.get(geoKey);
    if (!outlineGeo) {
      outlineGeo = createSmoothOutlineGeometry(mesh.geometry, thickness);
      outlineGeoCache.set(geoKey, outlineGeo);
    }
    const outlineMat = getOutlineMaterial(color, opacity);

    if (existing) {
      if (existing.mesh.geometry !== outlineGeo) existing.mesh.geometry = outlineGeo;
      existing.mesh.material = outlineMat;
      existing.mesh.renderOrder = role === 'selected' ? 2 : 0;
      existing.mesh.visible = true;
      existing.role = role;
      return;
    }

    const hull = new THREE.Mesh(outlineGeo, outlineMat);
    hull.name = `${mesh.name || 'part'}_outline`;
    hull.userData.isHelper = true;
    hull.userData.isOutline = true;
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.raycast = () => {};
    hull.renderOrder = role === 'selected' ? 2 : 0;
    mesh.add(hull);
    meshOutlines.set(mesh, { mesh: hull, role });
  };

  const clearOutlineForMesh = (mesh: THREE.Mesh) => {
    const existing = meshOutlines.get(mesh);
    if (existing) {
      existing.mesh.visible = false;
    }
  };

  const setHighlightClippingPlanes = (planes: THREE.Plane[]) => {
    activeClipPlanes = planes;
    for (const mat of variantMaterialCache.values()) {
      mat.clippingPlanes = planes;
      mat.clipShadows = true;
      mat.needsUpdate = true;
    }
    for (const mat of outlineMatCache.values()) {
      mat.clippingPlanes = planes;
      mat.needsUpdate = true;
    }
  };

  const setHighlight = (
    selectedId: ContractPartId | null,
    hoveredId: ContractPartId | null,
    connectedIds: Set<ContractPartId> = new Set(),
    extraFocusIds: Set<ContractPartId> = new Set(),
    options: { isXray?: boolean; isIsolate?: boolean } = {},
  ) => {
    const hasSelection = Boolean(selectedId) || extraFocusIds.size > 0;
    const isXray = Boolean(options.isXray);
    const isIsolate = Boolean(options.isIsolate);

    for (const id of Object.keys(assemblies) as ContractPartId[]) {
      const asm = assemblies[id];
      const visual = resolvePartVisualState(
        id,
        selectedId,
        hoveredId,
        connectedIds,
        extraFocusIds,
        {
          hasSelection,
          isIsolate,
          isXray,
          isBodyShell: id === 'body_shell',
        },
      );

      for (const mesh of asm.meshes) {
        const base = originalMaterials.get(mesh);
        if (!base) continue;

        if (visual.useOriginalMaterial) {
          mesh.material = base;
        } else {
          mesh.material = getVariantMaterial(
            base,
            visual.colorMultiplier,
            visual.opacity,
            visual.transparent,
            visual.depthWrite,
          );
        }
        mesh.renderOrder = visual.renderOrder;

        if (visual.outlineColor !== null && visual.outlineThickness > 0) {
          ensureOutlineForMesh(
            mesh,
            visual.role,
            visual.outlineColor,
            visual.outlineThickness,
            visual.outlineOpacity,
          );
        } else {
          clearOutlineForMesh(mesh);
        }
      }

      // Keep additive LED glow sprites strictly scoped to non-dimmed assemblies
      const showSprites =
        !hasSelection || visual.role === 'selected' || (!isIsolate && visual.role === 'connected');
      for (const sprite of asm.sprites) {
        sprite.visible = showSprites && (!isXray || visual.role === 'selected');
      }
    }
  };

  const getPartBounds = (id: ContractPartId): { center: THREE.Vector3; radius: number } => {
    const asm = assemblies[id];
    const box = new THREE.Box3();
    if (!asm) {
      return { center: new THREE.Vector3(0, 0.35, 0), radius: 1.0 };
    }
    asm.group.updateWorldMatrix(true, true);
    for (const mesh of asm.meshes) {
      if (mesh.userData.isHelper) continue;
      box.expandByObject(mesh);
    }
    if (box.isEmpty()) {
      const fallback = asm.anchorLocal.clone().add(asm.group.position);
      return { center: fallback, radius: 0.65 };
    }
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    return { center: sphere.center, radius: sphere.radius };
  };

  const prepareForExport = (): (() => void) => {
    const savedMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const hiddenHelpers: Array<{ obj: THREE.Object3D; prev: boolean }> = [];

    root.traverse((obj) => {
      if (obj.userData.isHelper) {
        hiddenHelpers.push({ obj, prev: obj.visible });
        obj.visible = false;
      }
    });
    for (const mesh of interactableMeshes) {
      const base = originalMaterials.get(mesh);
      if (base && mesh.material !== base) {
        savedMaterials.set(mesh, mesh.material);
        mesh.material = base;
      }
    }

    return () => {
      for (const { obj, prev } of hiddenHelpers) {
        obj.visible = prev;
      }
      for (const [mesh, mat] of savedMaterials.entries()) {
        mesh.material = mat;
      }
    };
  };

  const applyVisibility = (
    layers: Record<LayerGroupId, boolean>,
    shellVisible: boolean,
    isolatedPartId: ContractPartId | null,
  ) => {
    for (const id of Object.keys(assemblies) as ContractPartId[]) {
      const asm = assemblies[id];
      if (isolatedPartId) {
        asm.group.visible = id === isolatedPartId;
      } else if (id === 'body_shell') {
        asm.group.visible = layers.body && shellVisible;
      } else {
        asm.group.visible = layers[asm.layer];
      }
    }
    const showTyreShadows =
      assemblies.wheels_slick_tyres.group.visible &&
      (!isolatedPartId || isolatedPartId === 'wheels_slick_tyres');
    for (const patch of tyreShadowPatches) {
      patch.visible = showTyreShadows;
    }
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.LineSegments
      ) {
        geometries.add(obj.geometry);
      }
    });
    for (const geo of outlineGeoCache.values()) {
      geometries.add(geo);
    }
    for (const geo of geometries) {
      geo.dispose();
    }
    for (const mat of variantMaterialCache.values()) {
      mat.dispose();
    }
    for (const mat of outlineMatCache.values()) {
      mat.dispose();
    }
  };

  return {
    root,
    assemblies,
    interactableMeshes,
    wheels,
    hubGroups,
    servoHorn,
    tieRodBar,
    leftTieRod,
    rightTieRod,
    spurGear,
    pinionGear,
    motorRotorRing,
    sensorConeGroup,
    suspensionArms,
    coilSprings,
    bodyShellGroup,
    leaderLines,
    connectionLines,
    dataFlowGroup,
    dataFlowTracks,
    updateLeaderLines,
    updateConnectionLines,
    setHighlight,
    setHighlightClippingPlanes,
    getPartBounds,
    prepareForExport,
    applyVisibility,
    dispose,
  };
}

// Re-export config so callers stay decoupled from hardcoded hex values
export { SELECTION_HIGHLIGHT_CONFIG };
