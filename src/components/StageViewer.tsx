import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ChassisSubsystem, StudioPlate, ViewId, ViewerMode } from '../types/studio';
import {
  clampPanPercent,
  clampZoom,
  getSubsystemsForView,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEP,
} from '../utils/gallery';
import { StudioImage } from './StudioImage';

interface StageViewerProps {
  plate: StudioPlate;
  subsystems: ChassisSubsystem[];
  showCallouts: boolean;
  activeSubsystemId: string | null;
  onToggleCallouts: () => void;
  onSelectSubsystem: (id: string) => void;
  onPrevView: () => void;
  onNextView: () => void;
  onOpenLightbox: () => void;
  mode: ViewerMode;
  onChangeMode: (mode: ViewerMode) => void;
  children?: React.ReactNode;
}

export function StageViewer({
  plate,
  subsystems,
  showCallouts,
  activeSubsystemId,
  onToggleCallouts,
  onSelectSubsystem,
  onPrevView,
  onNextView,
  onOpenLightbox,
  mode,
  onChangeMode,
  children,
}: StageViewerProps) {
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 50, y: 50 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setZoom(MIN_ZOOM);
    setPan({ x: 50, y: 50 });
  }, [plate.id, mode]);

  const callouts = getSubsystemsForView(subsystems, plate.id);
  const activeSubsystem =
    callouts.find((item) => item.id === activeSubsystemId) ?? callouts[0] ?? null;

  const handleZoomToggle = () => {
    setZoom((prev) => {
      if (prev >= MAX_ZOOM) {
        setPan({ x: 50, y: 50 });
        return MIN_ZOOM;
      }
      return clampZoom(prev + ZOOM_STEP);
    });
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= MIN_ZOOM || !stageRef.current) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = ((event.clientX - rect.left) / rect.width) * 100;
    const yPct = ((event.clientY - rect.top) / rect.height) * 100;
    setPan({
      x: clampPanPercent(xPct, zoom),
      y: clampPanPercent(yPct, zoom),
    });
  };

  const isZoomed = zoom > MIN_ZOOM;
  const activeViewLabel = plate.id === ViewId.Cutaway ? 'chassis cutaway' : plate.label.toLowerCase();

  return (
    <div className="space-y-3 max-w-[1020px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Viewer display mode"
          className="inline-flex items-center p-1 bg-surface border border-hairline rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === ViewerMode.Single}
            onClick={() => onChangeMode(ViewerMode.Single)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
              mode === ViewerMode.Single
                ? 'bg-ink text-white'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Single plate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === ViewerMode.Compare}
            onClick={() => onChangeMode(ViewerMode.Compare)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
              mode === ViewerMode.Compare
                ? 'bg-ink text-white'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Compare views
          </button>
        </div>

        {mode === ViewerMode.Single && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleCallouts}
              aria-pressed={showCallouts}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                showCallouts
                  ? 'bg-vermilion text-white border-vermilion hover:bg-vermilion-hover'
                  : 'bg-surface text-ink-secondary border-hairline hover:text-ink hover:border-ink/30'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{showCallouts ? 'Hide callouts' : 'Show callouts'}</span>
            </button>

            <button
              type="button"
              onClick={handleZoomToggle}
              aria-label={isZoomed ? 'Reset or increase zoom level' : 'Zoom in to inspect detail'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-surface border border-hairline text-ink-secondary hover:text-ink hover:border-ink/30 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
            >
              {isZoomed ? (
                <ZoomOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              ) : (
                <ZoomIn className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              )}
              <span className="font-mono tabular-nums">{zoom.toFixed(zoom % 1 === 0 ? 0 : 2)}×</span>
            </button>

            <button
              type="button"
              onClick={onOpenLightbox}
              aria-label={`Open ${activeViewLabel} fullscreen lightbox`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-surface border border-hairline text-ink-secondary hover:text-ink hover:border-ink/30 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          </div>
        )}
      </div>

      {mode === ViewerMode.Compare ? (
        children
      ) : (
        <div className="space-y-3">
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            data-testid="main-stage"
            className={`relative w-full aspect-[16/9] rounded-lg overflow-hidden bg-sweep border border-hairline group ${
              isZoomed ? 'cursor-move' : 'cursor-zoom-in'
            }`}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('button')) {
                return;
              }
              if (isZoomed) {
                setZoom(MIN_ZOOM);
                setPan({ x: 50, y: 50 });
              } else {
                setZoom(1.75);
              }
            }}
          >
            <div
              className="absolute inset-0 transition-transform duration-200 ease-out"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: `${pan.x}% ${pan.y}%`,
              }}
            >
              <StudioImage
                key={plate.id}
                src={plate.imageSrc}
                alt={plate.imageAlt}
                fallbackTitle={plate.title}
                priority
                className="w-full h-full object-cover"
              />

              {showCallouts &&
                callouts.map((item) => {
                  const isActive = activeSubsystem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectSubsystem(item.id)}
                      aria-label={`Inspect ${item.index} ${item.name}`}
                      aria-pressed={isActive}
                      style={{
                        left: `${item.position.x}%`,
                        top: `${item.position.y}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[11px] font-mono tabular-nums font-medium border shadow-sm transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                        isActive
                          ? 'bg-vermilion text-white border-white scale-110 z-20'
                          : 'bg-ink/85 text-white border-white/80 hover:bg-vermilion hover:scale-105 z-10'
                      }`}
                    >
                      {item.index}
                    </button>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={onPrevView}
              aria-label="Previous studio view"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 text-ink border border-hairline flex items-center justify-center shadow-sm hover:bg-surface transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onNextView}
              aria-label="Next studio view"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 text-ink border border-hairline flex items-center justify-center shadow-sm hover:bg-surface transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pt-0.5 border-b border-hairline pb-4">
            <div className="max-w-2xl space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted font-mono tabular-nums">
                <span>Plate {plate.plateNumber} of 04</span>
                <span aria-hidden="true">·</span>
                <span>{plate.cameraSpec}</span>
                <span aria-hidden="true">·</span>
                <span>{plate.angleNote}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-ink">
                {plate.title}
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {showCallouts && activeSubsystem
                  ? `${activeSubsystem.index}. ${activeSubsystem.name} — ${activeSubsystem.summary}`
                  : plate.description}
              </p>
            </div>

            <div className="flex flex-row md:flex-col items-start md:items-end justify-between gap-1 text-xs text-ink-muted shrink-0">
              <span>{plate.lightingNote}</span>
              <span>{plate.aspectNote}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
