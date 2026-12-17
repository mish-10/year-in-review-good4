import { ArrowUpRight, Loader2 } from 'lucide-react';

export type WorkspaceSection = 'overview' | 'documents' | 'insights' | 'chat' | 'report';

interface TopBarProps {
  activeSection: WorkspaceSection;
  onNavigate: (section: WorkspaceSection) => void;
  hasDocuments: boolean;
  hasReport: boolean;
  isAnalyzing: boolean;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'documents', label: 'Documents' },
  { id: 'insights', label: 'Insights' },
  { id: 'chat', label: 'Ask AI' },
  { id: 'report', label: 'Report' },
];

export function TopBar({
  activeSection,
  onNavigate,
  hasDocuments,
  hasReport,
  isAnalyzing,
  onPrimaryAction,
}: TopBarProps) {
  const primaryLabel = isAnalyzing
    ? 'Analyzing...'
    : hasReport
      ? 'Download PDF'
      : hasDocuments
        ? 'Run Analysis'
        : 'Upload Files';

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#262A32] bg-[#090A0B]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="font-display text-lg font-bold tracking-tight text-[#F4F5F7] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#C8FF00] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00]"
        >
          Year-in-Review Analyst
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] ${
                  isActive ? 'text-[#C8FF00]' : 'text-[#A1A8B3] hover:text-[#F4F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#C8FF00]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-2 bg-[#C8FF00] px-4 py-2 text-xs font-semibold text-[#090A0B] rounded-md whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#d8ff4d] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090A0B]"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{primaryLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
