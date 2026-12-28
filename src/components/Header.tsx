import { Download } from 'lucide-react';

interface HeaderProps {
  activeLabel: string;
  onDownload: () => void;
}

export function Header({ activeLabel, onDownload }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-canvas/95 backdrop-blur-sm border-b border-hairline print:hidden">
      <div className="max-w-[1360px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
        <a
          href="#teardown"
          className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
        >
          Forma 1:10
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary"
        >
          <a
            href="#teardown"
            className="hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
          >
            Teardown
          </a>
          <a
            href="#build-guide"
            className="hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
          >
            Build guide
          </a>
          <a
            href="#views"
            className="hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
          >
            Plates
          </a>
          <a
            href="#architecture"
            className="hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
          >
            Architecture
          </a>
          <a
            href="#specifications"
            className="hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-4 rounded-sm"
          >
            Specs
          </a>
        </nav>

        <button
          type="button"
          onClick={onDownload}
          aria-label={`Download ${activeLabel} studio photograph`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-ink text-white text-xs sm:text-sm font-medium rounded-md hover:bg-vermilion transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-vermilion focus-visible:outline-offset-2"
        >
          <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          <span>Download</span>
        </button>
      </div>
    </header>
  );
}
