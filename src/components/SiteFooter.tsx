import type { ActiveTab } from '../types/playlist';
import { BrandLogo } from './BrandLogo';
import type { LegalSectionId } from './LegalModal';

interface SiteFooterProps {
  hasAnalysis: boolean;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenLegal: (section: LegalSectionId) => void;
}

export function SiteFooter({
  hasAnalysis,
  onNavigateTab,
  onOpenLegal,
}: SiteFooterProps) {
  const year = new Date().getFullYear();

  const workspaceLinks: Array<{ label: string; tab: ActiveTab; requiresAnalysis?: boolean }> = [
    { label: 'Overview', tab: 'overview' },
    { label: 'Speed Planner', tab: 'speeds', requiresAnalysis: true },
    { label: 'Charts & Insights', tab: 'insights', requiresAnalysis: true },
    { label: 'Video Explorer', tab: 'videos', requiresAnalysis: true },
    { label: 'Saved History', tab: 'history' },
  ];

  const legalLinks: Array<{ label: string; id: LegalSectionId }> = [
    { label: 'Privacy Policy', id: 'privacy' },
    { label: 'Terms of Service', id: 'terms' },
    { label: 'Disclaimer', id: 'disclaimer' },
    { label: 'Data & Storage', id: 'data' },
  ];

  return (
    <footer className="no-print relative z-10 mt-12 border-t border-slate-900/[0.08] bg-white/35 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-950/35">
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-8">
          {/* Brand summary */}
          <div className="md:col-span-6 lg:col-span-7">
            <button
              type="button"
              onClick={() => {
                onNavigateTab('overview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center text-left transition-opacity hover:opacity-90"
            >
              <BrandLogo size="md" />
            </button>
            <p className="mt-4 max-w-[360px] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Independent YouTube playlist analyzer built for accurate runtime totals, playback speed planning, visual insights, and clean local exports.
            </p>
          </div>

          {/* Workspace links */}
          <div className="grid grid-cols-2 gap-8 sm:max-w-sm md:col-span-6 md:max-w-none md:justify-self-end lg:col-span-5 lg:gap-16">
            <div>
              <h3 className="font-display text-xs font-semibold tracking-[0.02em] text-slate-950 dark:text-white">
                Workspace
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                {workspaceLinks.map((item) => {
                  const disabled = Boolean(item.requiresAnalysis && !hasAnalysis);
                  return (
                    <li key={item.tab}>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          onNavigateTab(item.tab);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`text-left transition-colors ${
                          disabled
                            ? 'cursor-not-allowed text-slate-400/70 dark:text-slate-600'
                            : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Legal & Privacy links */}
            <div>
              <h3 className="font-display text-xs font-semibold tracking-[0.02em] text-slate-950 dark:text-white">
                Legal &amp; Privacy
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                {legalLinks.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onOpenLegal(item.id)}
                      className="text-left text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom copyright & quick legal row */}
        <div className="mt-10 flex flex-col gap-4 border-t border-slate-900/[0.08] pt-6 text-xs text-slate-600 dark:border-white/[0.08] dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>© {year} WatchSpan. All rights reserved.</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
            <span>Not affiliated with YouTube or Google.</span>
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="transition-colors hover:text-slate-950 dark:hover:text-white"
            >
              Privacy
            </button>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="transition-colors hover:text-slate-950 dark:hover:text-white"
            >
              Terms
            </button>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="transition-colors hover:text-slate-950 dark:hover:text-white"
            >
              Disclaimer
            </button>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('data')}
              className="transition-colors hover:text-slate-950 dark:hover:text-white"
            >
              Data Notice
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
