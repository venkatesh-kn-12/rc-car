import { useCallback, useEffect, useState } from 'react';
import { CHASSIS_SUBSYSTEMS, SPEC_GROUPS, STUDIO_PLATES } from './data/plates';
import { ChassisSubsystem, StudioPlate, ViewId, ViewerMode } from './types/studio';
import {
  ensureDistinctCompareViews,
  getAdjacentViewId,
  getPlateById,
} from './utils/gallery';
import { Header } from './components/Header';
import { StageViewer } from './components/StageViewer';
import { CompareSlider } from './components/CompareSlider';
import { PlateGrid } from './components/PlateGrid';
import { ArchitectureSection } from './components/ArchitectureSection';
import { SpecificationsSection } from './components/SpecificationsSection';
import { LightboxModal } from './components/LightboxModal';
import { ExternalFocusCommand, TeardownViewport } from './components/TeardownViewport';
import { BuildGuideSection } from './components/BuildGuideSection';
import { BuildGuideChapter } from './data/rcContract';

function triggerPlateDownload(plate: StudioPlate) {
  const link = document.createElement('a');
  link.href = plate.imageSrc;
  link.download = plate.downloadName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function App() {
  const [stageMode, setStageMode] = useState<'teardown' | 'plates'>('teardown');
  const [activeViewId, setActiveViewId] = useState<ViewId>(ViewId.FrontThreeQuarter);
  const [viewerMode, setViewerMode] = useState<ViewerMode>(ViewerMode.Single);
  const [compareViews, setCompareViews] = useState<{ leftId: ViewId; rightId: ViewId }>({
    leftId: ViewId.FrontThreeQuarter,
    rightId: ViewId.Cutaway,
  });
  const [showCallouts, setShowCallouts] = useState(false);
  const [activeSubsystemId, setActiveSubsystemId] = useState<string | null>(null);
  const [lightboxViewId, setLightboxViewId] = useState<ViewId | null>(null);
  const [externalCommand, setExternalCommand] = useState<ExternalFocusCommand | null>(null);

  const activePlate = getPlateById(STUDIO_PLATES, activeViewId);
  const lightboxPlate = lightboxViewId ? getPlateById(STUDIO_PLATES, lightboxViewId) : null;

  const handleSelectView = useCallback((id: ViewId) => {
    setStageMode('plates');
    setActiveViewId(id);
    setViewerMode(ViewerMode.Single);
    document.getElementById('teardown')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handlePrevView = useCallback(() => {
    setActiveViewId((current) => getAdjacentViewId(STUDIO_PLATES, current, 'prev'));
  }, []);

  const handleNextView = useCallback(() => {
    setActiveViewId((current) => getAdjacentViewId(STUDIO_PLATES, current, 'next'));
  }, []);

  const handleInspectSubsystem = useCallback((subsystem: ChassisSubsystem) => {
    const targetView = subsystem.positions[ViewId.Cutaway]
      ? ViewId.Cutaway
      : subsystem.primaryView;
    setStageMode('plates');
    setActiveViewId(targetView);
    setViewerMode(ViewerMode.Single);
    setShowCallouts(true);
    setActiveSubsystemId(subsystem.id);
    document.getElementById('teardown')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleOpenCutaway = useCallback(() => {
    setStageMode('plates');
    setActiveViewId(ViewId.Cutaway);
    setViewerMode(ViewerMode.Single);
    setShowCallouts(true);
    setActiveSubsystemId('single-board-computer');
    document.getElementById('teardown')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleOpenStepIn3D = useCallback((chapter: BuildGuideChapter) => {
    setStageMode('teardown');
    setExternalCommand({
      seq: Date.now(),
      cameraPreset: chapter.cameraPreset,
      explode: chapter.explode,
      shellVisible: chapter.shellVisible,
      focusPart: chapter.focusPart,
    });
    document.getElementById('teardown')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (lightboxViewId || stageMode !== 'plates') {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (event.key === 'ArrowRight') {
        handleNextView();
      } else if (event.key === 'ArrowLeft') {
        handlePrevView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxViewId, stageMode, handleNextView, handlePrevView]);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <Header
        activeLabel={activePlate.shortLabel}
        onDownload={() => triggerPlateDownload(activePlate)}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 sm:px-8">
        <section id="teardown" className="scroll-mt-16 pt-5 sm:pt-7 space-y-4">
          <div className="max-w-[1020px] mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-mono tabular-nums text-ink-muted">
                1:10 scale robotics education kit · Interactive 3D teardown & studio archive
              </p>
              <h1
                className="font-semibold tracking-tight text-ink leading-[1.08]"
                style={{
                  fontSize: 'clamp(1.65rem, 2.5vw, 2.25rem)',
                  textWrap: 'balance',
                }}
              >
                Open-wheel autonomous RC race car
              </h1>
            </div>

            <div
              role="tablist"
              aria-label="Choose stage view"
              className="inline-flex items-center gap-1 p-1 bg-surface border border-hairline rounded-lg shrink-0 self-start lg:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={stageMode === 'teardown'}
                onClick={() => setStageMode('teardown')}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                  stageMode === 'teardown'
                    ? 'bg-vermilion text-white'
                    : 'text-ink-secondary hover:text-ink hover:bg-canvas'
                }`}
              >
                3D Teardown
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stageMode === 'plates'}
                onClick={() => setStageMode('plates')}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                  stageMode === 'plates'
                    ? 'bg-ink text-white'
                    : 'text-ink-secondary hover:text-ink hover:bg-canvas'
                }`}
              >
                Studio Plates
              </button>
            </div>
          </div>

          {stageMode === 'teardown' ? (
            <div className="max-w-[1020px] mx-auto w-full space-y-3">
              <TeardownViewport externalCommand={externalCommand} />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted border-b border-hairline pb-4 print:hidden">
                <p>
                  20 named assemblies · MIT license · Approximate educational specs · <span className="font-mono text-ink">F</span> fullscreen · <span className="font-mono text-ink">H</span> hide controls · <span className="font-mono text-ink">Space</span> play/reassemble · <span className="font-mono text-ink">R</span> reset.
                </p>
                <div className="flex items-center gap-4 shrink-0 self-start sm:self-auto">
                  <a
                    href="/rc-car-tour-1080p.mp4"
                    download="forma-1-10-rc-car-tour-1080p.mp4"
                    className="text-ink hover:text-vermilion font-medium whitespace-nowrap"
                  >
                    Tour video (1080p)
                  </a>
                  <a
                    href="#build-guide"
                    className="text-ink hover:text-vermilion font-medium whitespace-nowrap"
                  >
                    Build guide ↓
                  </a>
                  <button
                    type="button"
                    onClick={() => setStageMode('plates')}
                    className="text-vermilion hover:text-vermilion-hover font-medium whitespace-nowrap cursor-pointer"
                  >
                    Studio plates →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-w-[1020px] mx-auto">
                <div
                  role="tablist"
                  aria-label="Select studio camera view"
                  className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-surface border border-hairline rounded-lg w-full sm:w-auto shrink-0"
                >
                  {STUDIO_PLATES.map((plate) => {
                    const isActive =
                      viewerMode === ViewerMode.Single && activeViewId === plate.id;
                    return (
                      <button
                        key={plate.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          setActiveViewId(plate.id);
                          setViewerMode(ViewerMode.Single);
                        }}
                        className={`px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                          isActive
                            ? 'bg-vermilion text-white'
                            : 'text-ink-secondary hover:text-ink hover:bg-canvas'
                        }`}
                      >
                        <span className="font-mono tabular-nums mr-1 opacity-80">
                          {plate.plateNumber}
                        </span>
                        {plate.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <StageViewer
                plate={activePlate}
                subsystems={CHASSIS_SUBSYSTEMS}
                showCallouts={showCallouts}
                activeSubsystemId={activeSubsystemId}
                onToggleCallouts={() => setShowCallouts((prev) => !prev)}
                onSelectSubsystem={(id) => setActiveSubsystemId(id)}
                onPrevView={handlePrevView}
                onNextView={handleNextView}
                onOpenLightbox={() => setLightboxViewId(activePlate.id)}
                mode={viewerMode}
                onChangeMode={setViewerMode}
              >
                <CompareSlider
                  plates={STUDIO_PLATES}
                  leftViewId={compareViews.leftId}
                  rightViewId={compareViews.rightId}
                  onChangeLeft={(leftId) =>
                    setCompareViews((prev) =>
                      ensureDistinctCompareViews(STUDIO_PLATES, leftId, prev.rightId, 'left'),
                    )
                  }
                  onChangeRight={(rightId) =>
                    setCompareViews((prev) =>
                      ensureDistinctCompareViews(STUDIO_PLATES, prev.leftId, rightId, 'right'),
                    )
                  }
                />
              </StageViewer>
            </div>
          )}
        </section>

        <PlateGrid
          plates={STUDIO_PLATES}
          activeViewId={activeViewId}
          onSelectView={handleSelectView}
          onOpenLightbox={(id) => setLightboxViewId(id)}
        />

        <ArchitectureSection
          subsystems={CHASSIS_SUBSYSTEMS}
          plates={STUDIO_PLATES}
          activeSubsystemId={activeSubsystemId}
          onInspectSubsystem={handleInspectSubsystem}
          onOpenCutaway={handleOpenCutaway}
        />

        <BuildGuideSection onOpenStepIn3D={handleOpenStepIn3D} />

        <SpecificationsSection groups={SPEC_GROUPS} />
      </main>

      <footer className="border-t border-hairline bg-canvas">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-muted">
          <p className="font-mono tabular-nums">
            Forma 1:10 · MIT license · Approximate generic specs · No logos or text
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {STUDIO_PLATES.map((plate) => (
              <button
                key={plate.id}
                type="button"
                onClick={() => handleSelectView(plate.id)}
                className="hover:text-ink transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 rounded-sm"
              >
                {plate.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </footer>

      <LightboxModal
        plate={lightboxPlate}
        onClose={() => setLightboxViewId(null)}
        onPrev={() =>
          setLightboxViewId((current) =>
            current ? getAdjacentViewId(STUDIO_PLATES, current, 'prev') : null,
          )
        }
        onNext={() =>
          setLightboxViewId((current) =>
            current ? getAdjacentViewId(STUDIO_PLATES, current, 'next') : null,
          )
        }
        onDownload={triggerPlateDownload}
      />
    </div>
  );
}
