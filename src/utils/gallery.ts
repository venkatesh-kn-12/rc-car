import { ChassisSubsystem, StudioPlate, ViewId } from '../types/studio';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 2.5;
export const ZOOM_STEP = 0.75;

export function getPlateById(plates: StudioPlate[], id: ViewId): StudioPlate {
  return plates.find((plate) => plate.id === id) ?? plates[0];
}

export function getAdjacentViewId(
  plates: StudioPlate[],
  currentId: ViewId,
  direction: 'next' | 'prev',
): ViewId {
  if (plates.length === 0) {
    return currentId;
  }
  const index = plates.findIndex((plate) => plate.id === currentId);
  if (index === -1) {
    return plates[0].id;
  }
  const offset = direction === 'next' ? 1 : -1;
  const nextIndex = (index + offset + plates.length) % plates.length;
  return plates[nextIndex].id;
}

export function clampComparePercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Math.min(96, Math.max(4, Math.round(value)));
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return MIN_ZOOM;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(zoom.toFixed(2))));
}

export function clampPanPercent(value: number, zoom: number): number {
  if (zoom <= MIN_ZOOM || !Number.isFinite(value)) {
    return 50;
  }
  const margin = Math.max(0, 50 - 50 / zoom);
  return Math.min(50 + margin, Math.max(50 - margin, value));
}

export function getSubsystemsForView(
  subsystems: ChassisSubsystem[],
  viewId: ViewId,
): Array<ChassisSubsystem & { position: { x: number; y: number } }> {
  return subsystems.flatMap((item) => {
    const position = item.positions[viewId];
    if (!position) {
      return [];
    }
    return [{ ...item, position }];
  });
}

export function getSubsystemById(
  subsystems: ChassisSubsystem[],
  id: string | null,
): ChassisSubsystem | null {
  if (!id) {
    return null;
  }
  return subsystems.find((item) => item.id === id) ?? null;
}

export function ensureDistinctCompareViews(
  plates: StudioPlate[],
  leftId: ViewId,
  rightId: ViewId,
  changedSide: 'left' | 'right',
): { leftId: ViewId; rightId: ViewId } {
  if (leftId !== rightId || plates.length < 2) {
    return { leftId, rightId };
  }
  const fallback = getAdjacentViewId(plates, leftId, 'next');
  return changedSide === 'left'
    ? { leftId, rightId: fallback }
    : { leftId: fallback, rightId };
}
