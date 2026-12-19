import { AnimatePresence, motion } from 'framer-motion';
import { Database, FileText, ShieldCheck, Trash2, X, AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

export type LegalSectionId = 'privacy' | 'terms' | 'disclaimer' | 'data';

interface LegalModalProps {
  section: LegalSectionId | null;
  onSelectSection: (section: LegalSectionId) => void;
  onClose: () => void;
  historyCount: number;
  onClearHistory: () => void;
}

const TABS: Array<{
  id: LegalSectionId;
  label: string;
  title: string;
  icon: typeof ShieldCheck;
}> = [
  { id: 'privacy', label: 'Privacy', title: 'Privacy Policy', icon: ShieldCheck },
  { id: 'terms', label: 'Terms', title: 'Terms of Service', icon: FileText },
  { id: 'disclaimer', label: 'Disclaimer', title: 'Disclaimer', icon: AlertTriangle },
  { id: 'data', label: 'Data & Storage', title: 'Data & Storage', icon: Database },
];

export function LegalModal({
  section,
  onSelectSection,
  onClose,
  historyCount,
  onClearHistory,
}: LegalModalProps) {
  useEffect(() => {
    if (!section) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [section, onClose]);

  const activeTab = TABS.find((t) => t.id === section) ?? TABS[0];

  return (
    <AnimatePresence>
      {section && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          {/* Dimmed glass scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-md"
          />

          {/* Modal sheet */}
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.9 }}
            className="liquid-panel-strong relative z-10 flex max-h-[min(86dvh,720px)] w-full max-w-[640px] flex-col overflow-hidden rounded-[30px]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-900/[0.08] px-6 pb-4 pt-6 dark:border-white/[0.10]">
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-brand text-xl font-bold tracking-[-0.025em] text-slate-950 dark:text-white"
                >
                  {activeTab.title}
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Last updated December 2026 · WatchSpan
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal notice"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.08] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Section switcher */}
            <div className="border-b border-slate-900/[0.07] px-6 py-3 dark:border-white/[0.08]">
              <div className="flex flex-wrap gap-1.5">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = tab.id === section;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectSection(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'accent-tint font-semibold'
                          : 'text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {section === 'privacy' && (
                <div className="space-y-4">
                  <p>
                    WatchSpan is designed to respect your privacy. We do not require accounts, set advertising cookies, run third-party trackers, or sell personal information.
                  </p>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Playlist Requests
                    </h3>
                    <p className="mt-1">
                      When you submit a playlist link or ID, our server validates it strictly against YouTube domains and retrieves public video metadata (titles, durations, thumbnails, and view counts where available). Recent playlist lookups are cached briefly in server memory (5 minutes) to reduce repeat requests and improve speed.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Local Preferences & History
                    </h3>
                    <p className="mt-1">
                      Your theme mode, accent color, backdrop style, playback speed preference, and recently analyzed playlists are stored exclusively inside your browser&apos;s local storage. They never leave your device unless you clear or export them yourself.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      External Links & Media
                    </h3>
                    <p className="mt-1">
                      Thumbnails load with <code className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-xs dark:bg-white/[0.09]">no-referrer</code> headers. Clicking any external video or playlist link opens YouTube in a new tab subject to YouTube&apos;s own privacy policy.
                    </p>
                  </div>
                </div>
              )}

              {section === 'terms' && (
                <div className="space-y-4">
                  <p>
                    By using WatchSpan, you agree to use the tool responsibly for analyzing publicly accessible YouTube playlists for personal planning, study, or reference.
                  </p>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Acceptable Use
                    </h3>
                    <p className="mt-1">
                      Do not submit automated bulk scraping traffic, attempt to bypass server rate limits, or supply non-YouTube URLs. Requests are rate-limited to keep the service fast and reliable for everyone.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Service Availability
                    </h3>
                    <p className="mt-1">
                      WatchSpan is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or exact accuracy. Changes to YouTube&apos;s public page structure, playlists exceeding 500 items, or missing metadata may affect returned totals.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Third-Party Content
                    </h3>
                    <p className="mt-1">
                      All video titles, thumbnails, channel names, and view counts remain the property of their respective creators and YouTube.
                    </p>
                  </div>
                </div>
              )}

              {section === 'disclaimer' && (
                <div className="space-y-4">
                  <p>
                    <strong>WatchSpan is an independent web utility.</strong> It is not affiliated with, endorsed by, sponsored by, or officially connected with YouTube, Google LLC, or any content creator featured in analyzed playlists.
                  </p>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Duration & Popularity Estimates
                    </h3>
                    <p className="mt-1">
                      Calculated totals include only publicly playable videos that report a duration. Private, deleted, members-only, upcoming, or region-locked videos may be skipped automatically. Public view counts are occasionally abbreviated or omitted by YouTube.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Trademarks
                    </h3>
                    <p className="mt-1">
                      &ldquo;YouTube&rdquo; and related logos are trademarks of Google LLC. All product names, logos, and brands mentioned are the property of their respective owners.
                    </p>
                  </div>
                </div>
              )}

              {section === 'data' && (
                <div className="space-y-4">
                  <p>
                    WatchSpan keeps zero user databases or cloud profiles. Everything saved between visits lives locally in your browser.
                  </p>
                  <div className="rounded-2xl border border-slate-900/[0.08] bg-slate-900/[0.03] p-4 dark:border-white/[0.10] dark:bg-white/[0.04]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Saved playlists in this browser
                        </p>
                        <p className="mt-0.5 font-num text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white tabular">
                          {historyCount} {historyCount === 1 ? 'playlist' : 'playlists'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={historyCount === 0}
                        onClick={onClearHistory}
                        className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-rose-600 disabled:cursor-not-allowed disabled:opacity-45 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Clear history
                      </button>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                      Stored Keys
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <li>• Appearance settings (light/dark/system, accent color, background style, glass depth)</li>
                      <li>• Last selected custom playback speed (0.5×–3.0×)</li>
                      <li>• Snapshots of up to 12 most recently analyzed playlists</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-slate-900/[0.08] px-6 py-4 dark:border-white/[0.10]">
              <button
                type="button"
                onClick={onClose}
                className="accent-button rounded-full px-5 py-2 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
