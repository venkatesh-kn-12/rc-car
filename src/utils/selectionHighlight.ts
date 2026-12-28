/**
 * Pure non-emissive selection highlight & animation helpers.
 * Zero white/brightening highlights — selected parts keep their original material,
 * non-selected parts dim with darkened color and lower opacity, and outlines are dark.
 */

export const SELECTION_HIGHLIGHT_CONFIG = {
  /** Opacity for unrelated dimmed parts (25–35% per spec). */
  dimOpacity: 0.28,
  /** Slightly higher opacity for connected parts so structural links read clearly. */
  connectedOpacity: 0.34,
  /** Color darkening multiplier for unrelated dimmed parts. */
  dimColorMultiplier: 0.5,
  /** Color darkening multiplier for connected parts (still darker than original). */
  connectedColorMultiplier: 0.62,
  /** Inverted-hull outline thickness in scene units. */
  selectedOutlineThickness: 0.013,
  connectedOutlineThickness: 0.008,
  hoverOutlineThickness: 0.007,
  /** Dark non-glowing outline colors (never white, never bright emissive). */
  selectedOutlineColor: 0x0f4c5c, // deep dark teal
  connectedOutlineColor: 0x3b607e, // muted dark blue-grey
  hoverOutlineColor: 0x1d2630, // subtle dark charcoal
  /** Colored connection & leader line colors (non-glowing). */
  connectionLineColor: 0x1e6091, // steel blue
  leaderLineColor: 0x334155, // slate dark
  /** Smooth tear-out animation duration in ms (300–500 ms ease-out). */
  tearOutDurationMs: 420,
} as const;

export type SelectionRole = 'normal' | 'selected' | 'connected' | 'hovered' | 'dimmed';

export interface MaterialVisualState {
  role: SelectionRole;
  useOriginalMaterial: boolean;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  colorMultiplier: number;
  renderOrder: number;
  outlineColor: number | null;
  outlineThickness: number;
  outlineOpacity: number;
}

/**
 * Smooth cubic ease-out for part tear-out / return animation (0..1 -> 0..1).
 */
export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

/**
 * Advances a normalized animation progress value (0..1) toward target (0 or 1).
 */
export function stepLinearProgress(
  current: number,
  target: number,
  dtSeconds: number,
  durationMs: number = SELECTION_HIGHLIGHT_CONFIG.tearOutDurationMs,
): number {
  const durationSec = Math.max(0.05, durationMs / 1000);
  const step = Math.max(0, dtSeconds) / durationSec;
  if (current < target) return Math.min(target, current + step);
  if (current > target) return Math.max(target, current - step);
  return target;
}

/**
 * Computes the effective visual state for a part given the current selection, hover,
 * connection set, extra focus set (guided tours), and view mode.
 *
 * Guarantees:
 * - Selected parts ALWAYS keep their original material (useOriginalMaterial = true).
 * - Hovered parts keep their original material with a subtle dark outline only.
 * - No brightening multiplier (> 1.0) or emissive boost is ever produced.
 */
export function resolvePartVisualState(
  partId: string,
  selectedId: string | null,
  hoveredId: string | null,
  connectedIds: ReadonlySet<string>,
  extraFocusIds: ReadonlySet<string>,
  options: {
    hasSelection: boolean;
    isIsolate: boolean;
    isXray: boolean;
    isBodyShell: boolean;
  },
): MaterialVisualState {
  const isSelected = partId === selectedId || extraFocusIds.has(partId);
  const isConnected = !isSelected && connectedIds.has(partId);
  const isHovered = partId === hoveredId && !isSelected;

  if (options.isIsolate && options.hasSelection) {
    if (isSelected) {
      return {
        role: 'selected',
        useOriginalMaterial: true,
        opacity: 1,
        transparent: false,
        depthWrite: true,
        colorMultiplier: 1,
        renderOrder: 2,
        outlineColor: SELECTION_HIGHLIGHT_CONFIG.selectedOutlineColor,
        outlineThickness: SELECTION_HIGHLIGHT_CONFIG.selectedOutlineThickness,
        outlineOpacity: 0.92,
      };
    }
    return {
      role: 'dimmed',
      useOriginalMaterial: false,
      opacity: 0,
      transparent: true,
      depthWrite: false,
      colorMultiplier: SELECTION_HIGHLIGHT_CONFIG.dimColorMultiplier,
      renderOrder: 0,
      outlineColor: null,
      outlineThickness: 0,
      outlineOpacity: 0,
    };
  }

  if (options.hasSelection) {
    if (isSelected) {
      return {
        role: 'selected',
        useOriginalMaterial: true,
        opacity: 1,
        transparent: false,
        depthWrite: true,
        colorMultiplier: 1,
        renderOrder: 2,
        outlineColor: SELECTION_HIGHLIGHT_CONFIG.selectedOutlineColor,
        outlineThickness: SELECTION_HIGHLIGHT_CONFIG.selectedOutlineThickness,
        outlineOpacity: 0.92,
      };
    }
    if (isConnected) {
      return {
        role: 'connected',
        useOriginalMaterial: false,
        opacity: SELECTION_HIGHLIGHT_CONFIG.connectedOpacity,
        transparent: true,
        depthWrite: false,
        colorMultiplier: SELECTION_HIGHLIGHT_CONFIG.connectedColorMultiplier,
        renderOrder: 0,
        outlineColor: SELECTION_HIGHLIGHT_CONFIG.connectedOutlineColor,
        outlineThickness: SELECTION_HIGHLIGHT_CONFIG.connectedOutlineThickness,
        outlineOpacity: 0.65,
      };
    }
    return {
      role: 'dimmed',
      useOriginalMaterial: false,
      opacity: options.isXray && options.isBodyShell
        ? Math.min(0.22, SELECTION_HIGHLIGHT_CONFIG.dimOpacity)
        : SELECTION_HIGHLIGHT_CONFIG.dimOpacity,
      transparent: true,
      depthWrite: false,
      colorMultiplier: SELECTION_HIGHLIGHT_CONFIG.dimColorMultiplier,
      renderOrder: 0,
      outlineColor: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineColor : null,
      outlineThickness: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineThickness : 0,
      outlineOpacity: isHovered ? 0.55 : 0,
    };
  }

  // No selection active: original materials preserved; X-Ray only dims body shell; hover adds dark outline only.
  if (options.isXray && options.isBodyShell) {
    return {
      role: isHovered ? 'hovered' : 'normal',
      useOriginalMaterial: false,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
      colorMultiplier: 1,
      renderOrder: 0,
      outlineColor: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineColor : null,
      outlineThickness: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineThickness : 0,
      outlineOpacity: isHovered ? 0.55 : 0,
    };
  }

  return {
    role: isHovered ? 'hovered' : 'normal',
    useOriginalMaterial: true,
    opacity: 1,
    transparent: false,
    depthWrite: true,
    colorMultiplier: 1,
    renderOrder: 1,
    outlineColor: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineColor : null,
    outlineThickness: isHovered ? SELECTION_HIGHLIGHT_CONFIG.hoverOutlineThickness : 0,
    outlineOpacity: isHovered ? 0.68 : 0,
  };
}

/**
 * Returns the effective per-part explode factor combining the global explode slider
 * with the individual selected part's tear-out progress.
 */
export function computeEffectiveExplodeFactor(
  globalPartFactor: number,
  tearOutProgress: number,
): number {
  const easedTearOut = easeOutCubic(tearOutProgress);
  return Math.max(globalPartFactor, easedTearOut);
}

/**
 * Computes a comfortable camera position & look target that frames a selected part
 * gently along the current viewing direction without zooming uncomfortably close.
 */
export function computeFramedCamera(
  partCenter: [number, number, number],
  currentCamPos: [number, number, number],
  currentTarget: [number, number, number],
  boundingRadius: number,
  fovDegrees = 34,
): { position: [number, number, number]; target: [number, number, number] } {
  const dx = currentCamPos[0] - currentTarget[0];
  const dy = currentCamPos[1] - currentTarget[1];
  const dz = currentCamPos[2] - currentTarget[2];
  const currentDist = Math.hypot(dx, dy, dz) || 5.2;

  const dirX = dx / currentDist;
  const dirY = dy / currentDist;
  const dirZ = dz / currentDist;

  const fovRad = (fovDegrees * Math.PI) / 180;
  const fitDist = (Math.max(0.45, boundingRadius) / Math.sin(fovRad * 0.5)) * 1.65;
  const desiredDist = Math.max(2.9, Math.min(6.4, Math.max(fitDist, currentDist * 0.72)));

  // Keep camera slightly elevated so inner parts stay readable against the floor sweep
  const elevMin = 0.24;
  const safeDirY = Math.max(elevMin, dirY);
  const len = Math.hypot(dirX, safeDirY, dirZ) || 1;

  return {
    target: [partCenter[0], partCenter[1], partCenter[2]],
    position: [
      partCenter[0] + (dirX / len) * desiredDist,
      Math.max(0.85, partCenter[1] + (safeDirY / len) * desiredDist),
      partCenter[2] + (dirZ / len) * desiredDist,
    ],
  };
}
