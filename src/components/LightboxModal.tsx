import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { StudioPlate } from '../types/studio';
import { StudioImage } from './StudioImage';

interface LightboxModalProps {
  plate: StudioPlate | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDownload: (plate: StudioPlate) => void;
}

export function LightboxModal({
  plate,
  onClose,
  onPrev,
  onNext,
  onDownload,
}: LightboxModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (plate && !dialog.open) {
      dialog.showModal();
    } else if (!plate && dialog.open) {
      dialog.close();
    }
  }, [plate]);

  useEffect(() => {
    if (!plate) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [plate, onNext, onPrev]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-label={plate ? `${plate.title} fullscreen viewer` : 'Studio lightbox'}
      className="m-auto w-screen max-w-[1440px] max-h-screen bg-[#111110] text-white p-0 border-0 backdrop:bg-black/85 open:flex open:flex-col"
    >
      {plate && (
        <div className="flex flex-col w-full h-full max-h-screen">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
            <div className="min-w-0">
              <p className="text-xs font-mono tabular-nums text-white/60">
                Plate {plate.plateNumber} of 04 · {plate.cameraSpec}
              </p>
              <h2 className="text-base sm:text-lg font-semibold truncate">
                {plate.title}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onDownload(plate)}
                aria-label={`Download ${plate.shortLabel} image`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} />
                <span className="hidden sm:inline">Download</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close fullscreen viewer"
                className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center p-4 sm:p-8 min-h-0">
            <StudioImage
              key={plate.id}
              src={plate.imageSrc}
              alt={plate.imageAlt}
              fallbackTitle={plate.title}
              priority
              className="max-w-full max-h-[76vh] w-auto h-auto object-contain rounded"
            />

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous plate in fullscreen viewer"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next plate in fullscreen viewer"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
            >
              <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
