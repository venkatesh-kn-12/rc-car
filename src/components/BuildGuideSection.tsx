import { Printer, ArrowUpRight, AlertTriangle } from 'lucide-react';
import {
  BUILD_GUIDE_CHAPTERS,
  BuildGuideChapter,
  RC_PARTS_CONTRACT,
  TOTAL_APPROX_MASS_GRAMS,
} from '../data/rcContract';

interface BuildGuideSectionProps {
  onOpenStepIn3D: (chapter: BuildGuideChapter) => void;
}

export function BuildGuideSection({ onOpenStepIn3D }: BuildGuideSectionProps) {
  return (
    <section
      id="build-guide"
      className="scroll-mt-16 py-12 sm:py-16 border-t border-hairline space-y-8 print:py-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-mono tabular-nums text-ink-muted">
            13 chapters · Approximate educational assembly guide · Linked to 3D views
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Build & classroom lab guide
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Every chapter opens directly to the matching camera preset, shell state, and exploded view above. Dimensions and weights (~{TOTAL_APPROX_MASS_GRAMS} g total) are approximate generic references—always verify wiring polarity and battery safety on physical hardware.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-hairline bg-surface hover:bg-canvas text-ink transition-colors cursor-pointer shrink-0 self-start sm:self-auto print:hidden"
        >
          <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Print / Save PDF</span>
        </button>
      </div>

      {/* Quick chapter index */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2">
        {BUILD_GUIDE_CHAPTERS.map((chapter, idx) => {
          const isLast = idx === BUILD_GUIDE_CHAPTERS.length - 1;
          return (
          <article
            key={chapter.id}
            className={`flex flex-col justify-between bg-surface border border-hairline rounded-lg p-5 space-y-4 print:break-inside-avoid ${
              isLast ? 'md:col-span-2 lg:col-span-3' : ''
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="font-mono tabular-nums text-xs text-vermilion font-medium">
                    Chapter {chapter.number}
                  </span>
                  <h3 className="text-base font-semibold text-ink leading-snug">
                    {chapter.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenStepIn3D(chapter)}
                  aria-label={`Open chapter ${chapter.number} ${chapter.title} in 3D view`}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-hairline bg-canvas hover:bg-ink hover:text-white transition-colors shrink-0 cursor-pointer print:hidden"
                >
                  <span>3D</span>
                  <ArrowUpRight className="w-3 h-3" strokeWidth={2} />
                </button>
              </div>

              <p className="text-xs text-ink-secondary leading-relaxed">
                {chapter.summary}
              </p>

              <ul
                className={`space-y-1.5 text-xs text-ink-secondary list-disc pl-4 leading-snug ${
                  isLast ? 'md:grid md:grid-cols-2 md:gap-x-8 md:space-y-0 md:gap-y-1.5' : ''
                }`}
              >
                {chapter.checklist.map((item, cIdx) => (
                  <li key={cIdx}>{item}</li>
                ))}
              </ul>

              {chapter.caution && (
                <div className="flex items-start gap-2 rounded bg-[#fff4f2] border border-[#f5d0c9] p-2.5 text-[11px] text-[#8d2413] leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={2} />
                  <span>{chapter.caution}</span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-hairline flex items-center justify-between text-[11px] font-mono tabular-nums text-ink-muted">
              <span>View: {chapter.cameraPreset}</span>
              <span>Explode: {Math.round(chapter.explode * 100)}%</span>
            </div>
          </article>
          );
        })}
      </div>

      {/* Compact Bill of Materials table (20 named nodes) */}
      <div className="bg-surface border border-hairline rounded-lg overflow-hidden print:break-before-page">
        <div className="px-5 py-3.5 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Bill of materials & GLB node contract ({RC_PARTS_CONTRACT.length} named nodes)
            </h3>
            <p className="text-xs text-ink-muted">
              Approximate educational values only · MIT license · No real manufacturer parts or part numbers
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-ink-secondary">
            Est. total ≈ {TOTAL_APPROX_MASS_GRAMS} g
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-canvas text-ink-muted font-mono text-[11px] border-b border-hairline">
                <th className="py-2 px-4 font-medium">#</th>
                <th className="py-2 px-4 font-medium">Node ID</th>
                <th className="py-2 px-4 font-medium">Part name</th>
                <th className="py-2 px-4 font-medium">Layer</th>
                <th className="py-2 px-4 font-medium">Material</th>
                <th className="py-2 px-4 font-medium text-right">Approx. mass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {RC_PARTS_CONTRACT.map((p) => (
                <tr key={p.id} className="hover:bg-canvas/50 transition-colors">
                  <td className="py-2 px-4 font-mono tabular-nums text-ink-muted">{p.index}</td>
                  <td className="py-2 px-4 font-mono text-[11px] text-vermilion">{p.id}</td>
                  <td className="py-2 px-4 font-medium text-ink">{p.displayName}</td>
                  <td className="py-2 px-4 capitalize text-ink-secondary">{p.group}</td>
                  <td className="py-2 px-4 text-ink-secondary">{p.material}</td>
                  <td className="py-2 px-4 font-mono tabular-nums text-right text-ink-secondary">
                    {p.approxMassGrams} g
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
