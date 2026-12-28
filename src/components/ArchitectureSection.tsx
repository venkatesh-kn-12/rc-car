import { ArrowUpRight } from 'lucide-react';
import { ChassisSubsystem, StudioPlate, ViewId } from '../types/studio';
import { getPlateById } from '../utils/gallery';

interface ArchitectureSectionProps {
  subsystems: ChassisSubsystem[];
  plates: StudioPlate[];
  activeSubsystemId: string | null;
  onInspectSubsystem: (subsystem: ChassisSubsystem) => void;
  onOpenCutaway: () => void;
}

export function ArchitectureSection({
  subsystems,
  plates,
  activeSubsystemId,
  onInspectSubsystem,
  onOpenCutaway,
}: ArchitectureSectionProps) {
  return (
    <section id="architecture" className="scroll-mt-24 pt-20 sm:pt-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-hairline">
        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Chassis architecture
          </h2>
          <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
            Select any subsystem below to jump straight to its clearest studio view and highlight its location pin on the photograph.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCutaway}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-vermilion hover:text-vermilion-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm self-start sm:self-auto"
        >
          <span>Inspect cutaway layout</span>
          <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className="divide-y divide-hairline">
        {subsystems.map((item) => {
          const isSelected = activeSubsystemId === item.id;
          const bestView: StudioPlate = getPlateById(
            plates,
            item.positions[ViewId.Cutaway] ? ViewId.Cutaway : item.primaryView,
          );
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onInspectSubsystem(item)}
              className={`w-full text-left py-5 px-3 -mx-3 rounded-md grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2 ${
                isSelected ? 'bg-surface' : 'hover:bg-surface/60'
              }`}
            >
              <div className="md:col-span-4 flex items-baseline gap-3">
                <span
                  className={`font-mono tabular-nums text-xs shrink-0 ${
                    isSelected ? 'text-vermilion font-medium' : 'text-ink-muted'
                  }`}
                >
                  {item.index}
                </span>
                <span className="text-base font-semibold text-ink">{item.name}</span>
              </div>

              <div className="md:col-span-6 space-y-1">
                <p className="text-sm text-ink-secondary leading-relaxed">{item.summary}</p>
                <p className="text-xs text-ink-muted">{item.materialNote}</p>
              </div>

              <div className="md:col-span-2 flex md:justify-end items-center gap-1.5 text-xs font-mono text-ink-muted whitespace-nowrap">
                <span>{item.group}</span>
                <span aria-hidden="true">·</span>
                <span>{bestView.shortLabel}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
