import { Maximize2 } from 'lucide-react';
import { StudioPlate, ViewId } from '../types/studio';
import { StudioImage } from './StudioImage';

interface PlateGridProps {
  plates: StudioPlate[];
  activeViewId: ViewId;
  onSelectView: (id: ViewId) => void;
  onOpenLightbox: (id: ViewId) => void;
}

export function PlateGrid({
  plates,
  activeViewId,
  onSelectView,
  onOpenLightbox,
}: PlateGridProps) {
  return (
    <section id="views" className="scroll-mt-24 pt-16 sm:pt-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-hairline">
        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Four studio plates
          </h2>
          <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
            Every angle captured on the same seamless light-grey sweep with soft three-point lighting, matte black and vermilion bodywork, and zero branding.
          </p>
        </div>
        <p className="text-xs font-mono tabular-nums text-ink-muted shrink-0">
          4 views · 16:9 · 85 mm lens
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8">
        {plates.map((plate) => {
          const isActive = plate.id === activeViewId;
          return (
            <article key={plate.id} className="flex flex-col gap-3">
              <div
                className={`relative aspect-[16/9] rounded-lg overflow-hidden bg-sweep border transition-colors ${
                  isActive ? 'border-vermilion' : 'border-hairline hover:border-ink/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectView(plate.id)}
                  aria-label={`Select plate ${plate.plateNumber}: ${plate.title}`}
                  className="block w-full h-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:-outline-offset-2"
                >
                  <StudioImage
                    src={plate.imageSrc}
                    alt={plate.imageAlt}
                    fallbackTitle={plate.title}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out hover:scale-[1.02]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLightbox(plate.id)}
                  aria-label={`Open fullscreen lightbox for plate ${plate.plateNumber} ${plate.shortLabel}`}
                  className="absolute top-3 right-3 w-9 h-9 rounded-md bg-surface/90 border border-hairline text-ink flex items-center justify-center shadow-xs hover:bg-surface transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
                >
                  <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-ink-muted font-mono tabular-nums">
                    <span>Plate {plate.plateNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isActive ? 'text-vermilion font-medium' : ''}>
                      {isActive ? 'Viewing' : plate.shortLabel}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-ink truncate">
                    {plate.title}
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap shrink-0">
                  {plate.angleNote.split(' · ')[0]}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
