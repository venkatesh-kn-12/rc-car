import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { StudioPlate, ViewId } from '../types/studio';
import { clampComparePercent, getPlateById } from '../utils/gallery';
import { StudioImage } from './StudioImage';

interface CompareSliderProps {
  plates: StudioPlate[];
  leftViewId: ViewId;
  rightViewId: ViewId;
  onChangeLeft: (id: ViewId) => void;
  onChangeRight: (id: ViewId) => void;
}

export function CompareSlider({
  plates,
  leftViewId,
  rightViewId,
  onChangeLeft,
  onChangeRight,
}: CompareSliderProps) {
  const [splitPercent, setSplitPercent] = useState(50);

  const leftPlate = getPlateById(plates, leftViewId);
  const rightPlate = getPlateById(plates, rightViewId);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="flex items-center gap-2">
            <label htmlFor="compare-left" className="text-xs text-ink-muted whitespace-nowrap">
              Left plate
            </label>
            <select
              id="compare-left"
              value={leftViewId}
              onChange={(event) => onChangeLeft(event.target.value as ViewId)}
              className="bg-surface border border-hairline rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 cursor-pointer"
            >
              {plates.map((plate) => (
                <option key={plate.id} value={plate.id}>
                  {plate.plateNumber}. {plate.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <span className="text-ink-muted hidden sm:inline" aria-hidden="true">
            /
          </span>

          <div className="flex items-center gap-2">
            <label htmlFor="compare-right" className="text-xs text-ink-muted whitespace-nowrap">
              Right plate
            </label>
            <select
              id="compare-right"
              value={rightViewId}
              onChange={(event) => onChangeRight(event.target.value as ViewId)}
              className="bg-surface border border-hairline rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 cursor-pointer"
            >
              {plates.map((plate) => (
                <option key={plate.id} value={plate.id}>
                  {plate.plateNumber}. {plate.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
          Split {splitPercent}% · Drag divider to inspect
        </p>
      </div>

      <div
        data-testid="compare-stage"
        className="relative w-full aspect-[16/9] rounded-lg overflow-hidden bg-sweep select-none border border-hairline"
      >
        <StudioImage
          src={rightPlate.imageSrc}
          alt={rightPlate.imageAlt}
          fallbackTitle={rightPlate.title}
          priority
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
        >
          <StudioImage
            src={leftPlate.imageSrc}
            alt={leftPlate.imageAlt}
            fallbackTitle={leftPlate.title}
            priority
            className="absolute inset-0 w-full h-full object-cover"
          />
        </div>

        <div
          className="pointer-events-none absolute top-0 bottom-0 w-px bg-ink/70"
          style={{ left: `${splitPercent}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface border border-ink/20 shadow-md flex items-center justify-center text-ink">
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4 bg-ink/75 text-white px-2.5 py-1 rounded text-xs font-medium backdrop-blur-xs">
          {leftPlate.plateNumber} · {leftPlate.shortLabel}
        </div>
        <div className="pointer-events-none absolute bottom-3 right-3 sm:bottom-4 sm:right-4 bg-ink/75 text-white px-2.5 py-1 rounded text-xs font-medium backdrop-blur-xs">
          {rightPlate.plateNumber} · {rightPlate.shortLabel}
        </div>

        <input
          type="range"
          min={4}
          max={96}
          step={1}
          value={splitPercent}
          aria-label="Comparison split slider between left and right studio plates"
          onChange={(event) => setSplitPercent(clampComparePercent(Number(event.target.value)))}
          className="compare-range absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10 m-0"
        />
      </div>
    </div>
  );
}
