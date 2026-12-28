import { SpecGroup } from '../types/studio';

interface SpecificationsSectionProps {
  groups: SpecGroup[];
}

export function SpecificationsSection({ groups }: SpecificationsSectionProps) {
  return (
    <section id="specifications" className="scroll-mt-24 pt-20 sm:pt-24 pb-20">
      <div className="pb-8 border-b border-hairline space-y-1.5">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          Kit & studio specifications
        </h2>
        <p className="text-sm sm:text-[15px] text-ink-secondary max-w-xl">
          Hardware architecture and photography parameters documented across all four plates.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 pt-8">
        {groups.map((group) => (
          <div key={group.title} className="space-y-4">
            <h3 className="text-sm font-semibold text-ink">{group.title}</h3>
            <dl className="divide-y divide-hairline border-t border-hairline">
              {group.rows.map((row) => (
                <div
                  key={row.label}
                  className="py-3.5 flex items-baseline justify-between gap-6 text-sm"
                >
                  <dt className="text-ink-muted shrink-0">{row.label}</dt>
                  <dd className="text-ink text-right font-mono tabular-nums text-[13px]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
