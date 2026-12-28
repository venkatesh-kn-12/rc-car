import {
  CAMERA_PRESETS,
  CameraPresetId,
  ContractPartId,
  PARTS_BY_ID,
  RC_PARTS_CONTRACT,
  TOUR_ORDER,
} from '../data/rcContract';

export interface TelemetrySnapshot {
  throttlePercent: number;
  steerDeg: number;
  escPwmUs: number;
  servoPwmUs: number;
  rpm: number;
  speedKmh: number;
  batteryVolts: number;
  currentAmps: number;
  ackermannLeftRad: number;
  ackermannRightRad: number;
  wheelRadPerSec: number;
  sensorLeftMm: number;
  sensorCenterMm: number;
  sensorRightMm: number;
}

export function clampExplodeFactor(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function clampThrottle(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function clampSteer(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-30, Math.min(30, Math.round(value)));
}

export function computeAckermannAngles(
  steerDeg: number,
  wheelbaseM = 0.26,
  trackWidthM = 0.18,
): { leftRad: number; rightRad: number } {
  const clamped = clampSteer(steerDeg);
  if (Math.abs(clamped) < 0.01) {
    return { leftRad: 0, rightRad: 0 };
  }
  const delta = (clamped * Math.PI) / 180;
  const turnRadius = wheelbaseM / Math.tan(Math.abs(delta));
  const inner = Math.atan(wheelbaseM / Math.max(0.05, turnRadius - trackWidthM / 2));
  const outer = Math.atan(wheelbaseM / (turnRadius + trackWidthM / 2));

  if (delta > 0) {
    return { leftRad: inner, rightRad: outer };
  }
  return { leftRad: -outer, rightRad: -inner };
}

export function computeTelemetry(
  throttlePercent: number,
  steerDeg: number,
  wheelbaseScale = 1,
): TelemetrySnapshot {
  const throttle = clampThrottle(throttlePercent);
  const steer = clampSteer(steerDeg);
  const ratio = throttle / 100;

  const escPwmUs = Math.round(1500 + ratio * 500);
  const servoPwmUs = Math.round(1500 + (steer / 30) * 500);

  const rpm = Math.round(ratio * 26500);
  const speedKmh = Number((ratio * 39.2).toFixed(1));
  const currentAmps = Number((0.4 + ratio * 15.8).toFixed(1));
  const batteryVolts = Number(Math.max(6.8, 8.2 - ratio * 0.65).toFixed(2));
  const wheelRadPerSec = ratio * 110;

  const { leftRad, rightRad } = computeAckermannAngles(steer, 0.26 * wheelbaseScale, 0.18);

  // Generic approximate synthetic sensor readings reacting to steer angle
  const sensorCenterMm = Math.round(920 - Math.abs(steer) * 8 + (1 - ratio) * 180);
  const sensorLeftMm = Math.round(Math.max(180, 680 + steer * 11));
  const sensorRightMm = Math.round(Math.max(180, 680 - steer * 11));

  return {
    throttlePercent: throttle,
    steerDeg: steer,
    escPwmUs,
    servoPwmUs,
    rpm,
    speedKmh,
    batteryVolts,
    currentAmps,
    ackermannLeftRad: leftRad,
    ackermannRightRad: rightRad,
    wheelRadPerSec,
    sensorLeftMm,
    sensorCenterMm,
    sensorRightMm,
  };
}

export function computeAssemblyOrderFactor(
  explodeGlobal: number,
  assemblyStep: number,
  totalParts = RC_PARTS_CONTRACT.length,
): number {
  const g = clampExplodeFactor(explodeGlobal);
  if (g <= 0.001) return 0;
  if (g >= 0.999) return 1;
  // Staggered disassembly: higher assemblyStep (body_shell=20) lifts first, chassis_plate=1 stays grounded
  const normalizedOrder = 1 - (assemblyStep - 1) / Math.max(1, totalParts - 1);
  const start = normalizedOrder * 0.42;
  const span = 0.58;
  return Math.max(0, Math.min(1, (g - start) / span));
}

export function getTeardownPartById(id: ContractPartId | null) {
  if (!id) return null;
  return PARTS_BY_ID.get(id) ?? null;
}

export function getCameraPresetById(id: CameraPresetId) {
  return CAMERA_PRESETS.find((p) => p.id === id) ?? CAMERA_PRESETS[0];
}

export function getAdjacentTourPartId(
  currentId: ContractPartId | null,
  direction: 'prev' | 'next',
): ContractPartId {
  if (!currentId) {
    return TOUR_ORDER[0];
  }
  const idx = TOUR_ORDER.indexOf(currentId);
  if (idx === -1) return TOUR_ORDER[0];
  const delta = direction === 'next' ? 1 : -1;
  return TOUR_ORDER[(idx + delta + TOUR_ORDER.length) % TOUR_ORDER.length];
}
