import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Link2,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BrandLogo } from './components/BrandLogo';
import { ExportMenu } from './components/ExportMenu';
import { HistoryPanel } from './components/HistoryPanel';
import { LegalModal, type LegalSectionId } from './components/LegalModal';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { PlaylistImage } from './components/PlaylistImage';
import { SiteFooter } from './components/SiteFooter';
import { SpeedLab } from './components/SpeedLab';
import { ThemePopover } from './components/ThemePopover';
import { SAMPLE_PLAYLISTS } from './data/samples';

const ChartsPanel = lazy(() =>
  import('./components/ChartsPanel').then((mod) => ({ default: mod.ChartsPanel }))
);
const VideoExplorer = lazy(() =>
  import('./components/VideoExplorer').then((mod) => ({ default: mod.VideoExplorer }))
);
import type {
  ActiveTab,
  BackdropStyle,
  GlassIntensity,
  HistoryEntry,
  PlaylistAnalysis,
  ThemeMode,
} from './types/playlist';
import {
  buildPlainTextSummary,
  computeDerivedStats,
  formatClock,
  formatCompactNumber,
  formatDurationCompact,
  formatHoursDecimal,
  formatNumber,
  formatSpeedLabel,
  safeYoutubeUrl,
} from './utils/format';
import {
  applyThemeToDocument,
  deriveSecondaryHex,
  THEME_PRESETS,
} from './utils/theme';

const STORAGE_KEYS = {
  themeMode: 'playlength_theme_mode',
  accentId: 'playlength_accent_id',
  customAccent: 'playlength_custom_accent',
  glassIntensity: 'playlength_glass_intensity',
  backdropStyle: 'playlength_backdrop_style',
  history: 'playlength_history_v1',
  speed: 'playlength_speed',
};

const NAV_TABS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'speeds', label: 'Speeds' },
  { id: 'insights', label: 'Insights' },
  { id: 'videos', label: 'Videos' },
  { id: 'history', label: 'History' },
];

const GLASS_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 36,
  mass: 0.9,
};

const VIEW_TRANSITION = {
  duration: 0.26,
  ease: [0.22, 1, 0.36, 1] as const,
};

function readStorage<T extends string>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(key);
    return (val as T) || fallback;
  } catch {
    return fallback;
  }
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHexColor(value: unknown, fallback = '#0a84ff'): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

function isValidHistoryEntry(item: unknown): item is HistoryEntry {
  if (!item || typeof item !== 'object') return false;
  const entry = item as Record<string, unknown>;
  if (
    typeof entry.playlistId !== 'string' ||
    !entry.playlistId.trim() ||
    typeof entry.playlistUrl !== 'string' ||
    !safeYoutubeUrl(entry.playlistUrl) ||
    typeof entry.title !== 'string' ||
    typeof entry.channelTitle !== 'string' ||
    typeof entry.totalVideos !== 'number' ||
    !Number.isFinite(entry.totalVideos) ||
    entry.totalVideos < 0 ||
    typeof entry.totalDurationSeconds !== 'number' ||
    !Number.isFinite(entry.totalDurationSeconds) ||
    entry.totalDurationSeconds < 0 ||
    typeof entry.analyzedAt !== 'string'
  ) {
    return false;
  }
  const data = entry.data as Record<string, unknown> | null | undefined;
  if (!data || typeof data !== 'object' || !Array.isArray(data.videos)) {
    return false;
  }
  if (typeof data.playlistUrl !== 'string' || !safeYoutubeUrl(data.playlistUrl)) {
    return false;
  }
  return data.videos.every(
    (v) =>
      v &&
      typeof v === 'object' &&
      typeof (v as { id?: unknown }).id === 'string' &&
      typeof (v as { title?: unknown }).title === 'string' &&
      typeof (v as { durationSeconds?: unknown }).durationSeconds === 'number' &&
      Number.isFinite((v as { durationSeconds: number }).durationSeconds) &&
      (v as { durationSeconds: number }).durationSeconds >= 0 &&
      typeof (v as { url?: unknown }).url === 'string' &&
      Boolean(safeYoutubeUrl((v as { url: string }).url))
  );
}

function readHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry).slice(0, 12);
  } catch {
    return [];
  }
}

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = readStorage<ThemeMode>(STORAGE_KEYS.themeMode, 'dark');
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
  });
  const [accentId, setAccentId] = useState<string>(() =>
    readStorage(STORAGE_KEYS.accentId, 'glacier')
  );
  const [customAccent, setCustomAccent] = useState<string>(() =>
    sanitizeHexColor(readStorage(STORAGE_KEYS.customAccent, '#0a84ff'))
  );
  const [glassIntensity, setGlassIntensity] = useState<GlassIntensity>(() => {
    const saved = readStorage<GlassIntensity>(STORAGE_KEYS.glassIntensity, 'liquid');
    return saved === 'subtle' || saved === 'balanced' || saved === 'liquid' ? saved : 'liquid';
  });
  const [backdropStyle, setBackdropStyle] = useState<BackdropStyle>(() => {
    const saved = readStorage<BackdropStyle>(STORAGE_KEYS.backdropStyle, 'glass');
    return saved === 'glass' || saved === 'spotlight' || saved === 'silk' || saved === 'pure'
      ? saved
      : 'glass';
  });
  const [themeOpen, setThemeOpen] = useState(false);

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  const [urlInput, setUrlInput] = useState('');
  const [analysis, setAnalysis] = useState<PlaylistAnalysis | null>(null);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [speed, setSpeed] = useState<number>(() => {
    const saved = Number(readStorage(STORAGE_KEYS.speed, '1'));
    return Number.isFinite(saved) && saved >= 0.5 && saved <= 3 ? saved : 1;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => readHistory());
  const [toast, setToast] = useState<string | null>(null);
  const [copiedQuick, setCopiedQuick] = useState(false);
  const [legalSection, setLegalSection] = useState<LegalSectionId | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const activePreset = useMemo(
    () => THEME_PRESETS.find((p) => p.id === accentId) ?? null,
    [accentId]
  );

  const activeAccent = accentId === 'custom' ? customAccent : activePreset?.accent ?? '#0a84ff';
  const activeSecondary =
    accentId === 'custom'
      ? deriveSecondaryHex(customAccent)
      : activePreset?.secondary ?? '#38bdf8';

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    applyThemeToDocument(themeMode, activeAccent, activeSecondary, glassIntensity);
    try {
      localStorage.setItem(STORAGE_KEYS.themeMode, themeMode);
      localStorage.setItem(STORAGE_KEYS.accentId, accentId);
      localStorage.setItem(STORAGE_KEYS.customAccent, customAccent);
      localStorage.setItem(STORAGE_KEYS.glassIntensity, glassIntensity);
      localStorage.setItem(STORAGE_KEYS.backdropStyle, backdropStyle);
    } catch {
      // Ignore storage quota issues
    }
  }, [themeMode, accentId, customAccent, glassIntensity, backdropStyle, activeAccent, activeSecondary]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.speed, String(speed));
    } catch {
      // Ignore
    }
  }, [speed]);

  // Spotlight shortcut: Cmd/Ctrl + K or "/" focuses the URL input from anywhere
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === '/' && !isTyping) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const persistHistory = useCallback((next: HistoryEntry[]) => {
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const handleAnalyze = useCallback(
    async (overrideUrl?: string) => {
      const target = (overrideUrl ?? urlInput).trim();
      if (!target) {
        setError('Paste a YouTube playlist link or playlist ID to analyze.');
        inputRef.current?.focus();
        return;
      }

      if (overrideUrl !== undefined) {
        setUrlInput(overrideUrl);
      }
      setError(null);
      setLoading(true);
      setThemeOpen(false);

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: target }),
        });

        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            payload && typeof payload.error === 'string'
              ? payload.error
              : res.status === 404 || res.status === 405
                ? 'The playlist analyzer service is unavailable on this deployment. Please redeploy with the API routes enabled.'
                : 'Could not analyze that playlist. Please check the link and try again.'
          );
        }

        const data = payload as PlaylistAnalysis;
        setAnalysis(data);
        setExcludedIds(new Set());
        setActiveTab('overview');

        const entry: HistoryEntry = {
          playlistId: data.playlistId,
          playlistUrl: data.playlistUrl,
          title: data.title,
          channelTitle: data.channelTitle,
          thumbnail: data.thumbnail,
          totalVideos: data.totalVideos,
          totalDurationSeconds: data.totalDurationSeconds,
          analyzedAt: data.fetchedAt,
          data,
        };
        const updatedHistory = [
          entry,
          ...history.filter((item) => item.playlistId !== data.playlistId),
        ].slice(0, 12);
        persistHistory(updatedHistory);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach YouTube right now. Please try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [urlInput, history, persistHistory]
  );

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrlInput(text.trim());
        setError(null);
        void handleAnalyze(text.trim());
      } else {
        showToast('Clipboard is empty');
      }
    } catch {
      showToast('Press Ctrl+V / Cmd+V to paste your link');
      inputRef.current?.focus();
    }
  };

  const handleQuickCopy = async () => {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary(analysis, selectedVideos, speed));
      setCopiedQuick(true);
      showToast('Copied summary to clipboard');
      setTimeout(() => setCopiedQuick(false), 1800);
    } catch {
      showToast('Clipboard access was blocked by the browser');
    }
  };

  const handleStartFresh = () => {
    setAnalysis(null);
    setUrlInput('');
    setExcludedIds(new Set());
    setError(null);
    setActiveTab('overview');
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleToggleVideo = useCallback((id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectRange = useCallback(
    (start: number, end: number) => {
      if (!analysis) return;
      const next = new Set<string>();
      for (const v of analysis.videos) {
        if (v.index < start || v.index > end) {
          next.add(v.id);
        }
      }
      setExcludedIds(next);
      showToast(`Showing videos #${start}–#${end}`);
    },
    [analysis, showToast]
  );

  const selectedVideos = useMemo(() => {
    if (!analysis) return [];
    return analysis.videos.filter((v) => !excludedIds.has(v.id));
  }, [analysis, excludedIds]);

  const stats = useMemo(() => computeDerivedStats(selectedVideos), [selectedVideos]);

  const playlistSafeUrl = analysis ? safeYoutubeUrl(analysis.playlistUrl) : null;
  const popularVideoSafeUrl = stats.mostPopularVideo
    ? safeYoutubeUrl(stats.mostPopularVideo.url)
    : null;

  const showCompactHero = Boolean(analysis) && activeTab !== 'history';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col">
        {/* Sculptural glass & ambient backdrop */}
        <AmbientBackdrop
          accent={activeAccent}
          secondary={activeSecondary}
          isDark={isDark}
          styleMode={backdropStyle}
        />

        {/* Floating macOS Liquid Glass Bar (3-zone contract) */}
        <div className="no-print sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
          <header className="liquid-nav-capsule mx-auto flex h-[56px] max-w-[1200px] items-center justify-between gap-3 rounded-full px-4 sm:h-[60px] sm:px-5 lg:gap-8">
            {/* Zone 1: Brand mark & wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('overview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="WatchSpan home"
              className="inline-flex items-center rounded-full transition-opacity hover:opacity-90 shrink-0"
            >
              <BrandLogo size="sm" />
            </button>

            {/* Zone 2: Fluid segmented lens navigation */}
            <nav
              aria-label="Primary sections"
              className="hidden items-center gap-0.5 rounded-full bg-slate-900/[0.06] p-1 md:flex dark:bg-white/[0.07]"
            >
              {NAV_TABS.map((tab) => {
                const disabled = !analysis && tab.id !== 'overview' && tab.id !== 'history';
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      disabled
                        ? 'cursor-not-allowed text-slate-500/45 dark:text-slate-500/50'
                        : active
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="navActiveLens"
                        transition={GLASS_SPRING}
                        className="liquid-lens absolute inset-0 rounded-full"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Compact unified appearance pill (instant dark/light + theme picker) */}
            <div className="flex items-center gap-1 rounded-full bg-slate-900/[0.06] p-1 dark:bg-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white/60 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/15 dark:hover:text-white"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                data-theme-trigger
                onClick={() => setThemeOpen((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-slate-800 transition-colors hover:bg-white/60 dark:text-slate-100 dark:hover:bg-white/15 whitespace-nowrap shrink-0"
              >
                <Palette className="h-3.5 w-3.5 accent-text" />
                Theme
              </button>
            </div>
          </header>

          {/* Compact mobile tab strip */}
          <div className="liquid-panel-subtle mx-auto mt-2 flex max-w-[1200px] items-center gap-1 overflow-x-auto rounded-full p-1 md:hidden">
            {NAV_TABS.map((tab) => {
              const disabled = !analysis && tab.id !== 'overview' && tab.id !== 'history';
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    disabled
                      ? 'text-slate-400/55 dark:text-slate-500/55'
                      : active
                        ? 'liquid-lens text-slate-950 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <ThemePopover
          open={themeOpen}
          onClose={() => setThemeOpen(false)}
          themeMode={themeMode}
          onThemeModeChange={setThemeMode}
          accentId={accentId}
          customAccent={customAccent}
          onSelectPreset={(id) => {
            setAccentId(id);
            const found = THEME_PRESETS.find((p) => p.id === id);
            if (found) setCustomAccent(found.accent);
          }}
          onCustomAccentChange={(hex) => {
            setCustomAccent(hex);
            setAccentId('custom');
          }}
          glassIntensity={glassIntensity}
          onGlassIntensityChange={setGlassIntensity}
          backdropStyle={backdropStyle}
          onBackdropStyleChange={setBackdropStyle}
        />

        <main
          className={`mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pb-16 sm:px-6 lg:px-8 ${
            !analysis && !loading && activeTab !== 'history'
              ? 'justify-center pt-12 sm:pt-16'
              : 'pt-8 sm:pt-10'
          }`}
        >
          {/* Fluid Hero + Spotlight Link Bar */}
          <section
            className={`no-print mx-auto w-full ${
              showCompactHero ? 'max-w-[1200px]' : 'max-w-[760px] text-center'
            }`}
          >
            <AnimatePresence initial={false}>
              {!showCompactHero && (
                <motion.div
                  key="hero-copy"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={VIEW_TRANSITION}
                  className="mb-9"
                >
                  <h1
                    className="mx-auto max-w-[680px] font-display text-[clamp(2.45rem,5.2vw,4rem)] font-bold leading-[1.05] tracking-[-0.036em] text-slate-950 dark:text-white"
                    style={{ textWrap: 'balance' }}
                  >
                    Know exactly how long any playlist takes.
                  </h1>
                  <p className="mx-auto mt-4 max-w-[540px] text-[15px] leading-relaxed text-slate-700 dark:text-slate-200/85 sm:text-[17px]">
                    Paste a public YouTube playlist link to see total runtime, average video length, the most-viewed video, and finish times at any playback speed.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Primary optical glass search capsule */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAnalyze();
              }}
              className="liquid-panel-strong flex flex-col gap-2 rounded-[28px] p-2 sm:flex-row sm:items-center sm:rounded-full"
            >
              <div className="relative flex flex-1 items-center">
                <Link2 className="pointer-events-none ml-4 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Paste YouTube playlist URL or ID…"
                  aria-label="YouTube playlist URL"
                  className="h-[52px] w-full rounded-full bg-transparent pl-3 pr-24 text-[15px] text-slate-950 placeholder:text-slate-500/80 focus:outline-none dark:text-white dark:placeholder:text-slate-400/85"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  {urlInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        setError(null);
                        inputRef.current?.focus();
                      }}
                      aria-label="Clear URL"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.08] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.14] dark:hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePasteClipboard()}
                      title="Paste link from clipboard and analyze"
                      className="glass-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      Paste
                    </button>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="accent-button inline-flex h-[52px] items-center justify-center gap-2 rounded-full px-7 text-[15px] font-semibold disabled:opacity-65 whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Analyzing
                  </>
                ) : (
                  <>
                    Analyze
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Sample playlist quick picks */}
            {!showCompactHero && !loading && activeTab !== 'history' && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {SAMPLE_PLAYLISTS.map((sample) => (
                  <motion.button
                    key={sample.url}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={GLASS_SPRING}
                    onClick={() => void handleAnalyze(sample.url)}
                    className="liquid-pill group inline-flex max-w-full items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <span className="truncate">{sample.label}</span>
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">· {sample.creator}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-950 dark:text-slate-400 dark:group-hover:text-white" />
                  </motion.button>
                ))}
              </div>
            )}

            {/* Inline error banner */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="mx-auto mt-5 flex max-w-2xl items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-left text-sm text-rose-800 backdrop-blur-xl dark:text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Main dynamic workspace */}
          <div className={showCompactHero ? 'mt-7' : 'mt-14 sm:mt-16'}>
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={VIEW_TRANSITION}
                >
                  <LoadingSkeleton />
                </motion.div>
              ) : activeTab === 'history' ? (
                <motion.div
                  key="history"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={VIEW_TRANSITION}
                >
                  <HistoryPanel
                    history={history}
                    onLoad={(entry) => {
                      setAnalysis(entry.data);
                      setUrlInput(entry.playlistUrl);
                      setExcludedIds(new Set());
                      setActiveTab('overview');
                      setError(null);
                    }}
                    onRemove={(id) => {
                      persistHistory(history.filter((h) => h.playlistId !== id));
                    }}
                    onClearAll={() => {
                      persistHistory([]);
                      showToast('Cleared saved history');
                    }}
                  />
                </motion.div>
              ) : !analysis ? (
                <motion.div
                  key="empty-preview"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={VIEW_TRANSITION}
                  className="mx-auto max-w-[1040px] space-y-6"
                >
                  {/* One clean unified glass capabilities strip with delicate hairline dividers */}
                  <div className="liquid-panel grid grid-cols-1 overflow-hidden rounded-[32px] sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        title: 'Total runtime',
                        body: 'Days, hours, minutes, and seconds across every playable video.',
                      },
                      {
                        title: 'Playback speeds',
                        body: 'Compare 1×, 1.5×, 1.75×, and 2× or dial from 0.5× to 3.0×.',
                      },
                      {
                        title: 'Popularity & charts',
                        body: 'Spot the most-viewed video, extremes, and duration breakdown.',
                      },
                      {
                        title: 'Ready to export',
                        body: 'Download CSV, JSON, or Markdown, copy a summary, or print.',
                      },
                    ].map((item, idx) => (
                      <div
                        key={item.title}
                        className={`border-slate-900/[0.07] p-6 sm:p-7 dark:border-white/[0.10] ${
                          idx < 3 ? 'border-b' : ''
                        } ${
                          idx < 2 ? 'sm:border-b' : 'sm:border-b-0'
                        } ${
                          idx % 2 === 0 ? 'sm:border-r' : 'sm:border-r-0'
                        } ${
                          idx < 3 ? 'lg:border-r' : 'lg:border-r-0'
                        } lg:border-b-0`}
                      >
                        <h2 className="font-display text-[15px] font-semibold text-slate-950 dark:text-white">
                          {item.title}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300/85">
                          {item.body}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Quick recent history pill strip if user has saved playlists */}
                  {history.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300/80">
                        Recent:
                      </span>
                      {history.slice(0, 3).map((entry) => (
                        <button
                          key={entry.playlistId}
                          type="button"
                          onClick={() => {
                            setAnalysis(entry.data);
                            setUrlInput(entry.playlistUrl);
                            setExcludedIds(new Set());
                            setActiveTab('overview');
                          }}
                          className="liquid-pill flex max-w-full min-w-0 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-left"
                        >
                          <PlaylistImage
                            src={entry.thumbnail}
                            alt={entry.title}
                            className="h-7 w-12 shrink-0 rounded-full shadow-sm"
                          />
                          <span className="max-w-[180px] min-w-0 truncate text-xs font-medium text-slate-900 dark:text-white">
                            {entry.title}
                          </span>
                          <span className="shrink-0 font-num text-[11px] text-slate-500 dark:text-slate-300 tabular">
                            {formatDurationCompact(entry.totalDurationSeconds)}
                          </span>
                        </button>
                      ))}
                      {history.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('history')}
                          className="text-xs font-medium text-slate-700 underline-offset-4 hover:underline dark:text-slate-200"
                        >
                          View all ({history.length})
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key={`results-${analysis.playlistId}-${activeTab}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={VIEW_TRANSITION}
                  className="space-y-6"
                >
                  {/* Playlist Header Card */}
                  <section className="liquid-panel relative z-20 flex flex-col gap-5 rounded-[32px] p-5 sm:flex-row sm:items-center sm:p-6">
                    <PlaylistImage
                      src={analysis.thumbnail}
                      alt={analysis.title}
                      className="aspect-video w-full shrink-0 rounded-[20px] shadow-md sm:h-[116px] sm:w-[206px]"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white sm:text-2xl">
                        {analysis.title}
                      </h2>
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300/85">
                        {analysis.channelTitle}
                        <span aria-hidden="true"> · </span>
                        {analysis.totalVideos} playable videos
                        {analysis.unavailableCount > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            {analysis.unavailableCount} unavailable skipped
                          </>
                        )}
                        {analysis.truncated && (
                          <>
                            <span aria-hidden="true"> · </span>
                            First 500 analyzed
                          </>
                        )}
                      </p>
                      <div className="no-print mt-3.5 flex flex-wrap items-center gap-3.5">
                        {playlistSafeUrl && (
                          <a
                            href={playlistSafeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold accent-text hover:underline whitespace-nowrap"
                          >
                            Open on YouTube
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleAnalyze(analysis.playlistUrl)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Refresh
                        </button>
                        <button
                          type="button"
                          onClick={handleStartFresh}
                          className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white whitespace-nowrap"
                        >
                          New playlist
                        </button>
                      </div>
                    </div>

                    <div className="no-print flex items-center gap-2 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => void handleQuickCopy()}
                        title="Copy plain-text summary"
                        className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
                      >
                        {copiedQuick ? (
                          <Check className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        Copy
                      </button>
                      <ExportMenu
                        analysis={analysis}
                        selectedVideos={selectedVideos}
                        speed={speed}
                        onNotify={showToast}
                      />
                    </div>
                  </section>

                  {excludedIds.size > 0 && (
                    <div className="liquid-panel-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                      <span className="tabular">
                        Showing totals for <strong>{stats.totalVideos}</strong> of{' '}
                        {analysis.videos.length} videos ({excludedIds.size} excluded).
                      </span>
                      <button
                        type="button"
                        onClick={() => setExcludedIds(new Set())}
                        className="font-semibold accent-text hover:underline"
                      >
                        Reset selection
                      </button>
                    </div>
                  )}

                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* 4 Core KPI Strip */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <MetricCard
                          label="Total videos"
                          value={formatNumber(stats.totalVideos)}
                          subtext={
                            analysis.listedCount > stats.totalVideos && excludedIds.size === 0
                              ? `${analysis.listedCount} listed on playlist`
                              : `${analysis.videos.length} loaded in total`
                          }
                        />
                        <MetricCard
                          label="Total duration (1×)"
                          value={formatDurationCompact(stats.totalDurationSeconds)}
                          subtext={formatHoursDecimal(stats.totalDurationSeconds)}
                        />
                        <MetricCard
                          label="Average per video"
                          value={formatDurationCompact(stats.avgDurationSeconds)}
                          subtext={`Median ${formatDurationCompact(stats.medianDurationSeconds)}`}
                        />
                        <MetricCard
                          label={`Watch time at ${formatSpeedLabel(speed)}`}
                          value={formatDurationCompact(stats.totalDurationSeconds / speed)}
                          subtext={
                            stats.hasViewData
                              ? `${formatCompactNumber(stats.totalViews)} total views`
                              : 'No public view counts'
                          }
                          accentValue
                        />
                      </div>

                      <SpeedLab
                        totalDurationSeconds={stats.totalDurationSeconds}
                        speed={speed}
                        onSpeedChange={setSpeed}
                        accent={activeAccent}
                        compact
                      />

                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
                        <div className="liquid-panel flex flex-col rounded-[32px] p-6 sm:p-7 lg:col-span-7">
                          <div className="mb-4 flex items-center justify-between gap-2">
                            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                              Most popular video
                            </h3>
                            {stats.mostPopularVideo && (
                              <span className="font-num text-xs text-slate-600 dark:text-slate-300/80 tabular">
                                #{stats.mostPopularVideo.index} in playlist
                              </span>
                            )}
                          </div>

                          {stats.mostPopularVideo ? (
                            <div className="flex flex-1 flex-col gap-5 sm:flex-row sm:items-center">
                              <PlaylistImage
                                src={stats.mostPopularVideo.thumbnail}
                                alt={stats.mostPopularVideo.title}
                                className="aspect-video w-full shrink-0 rounded-[20px] shadow-md sm:h-[132px] sm:w-[234px]"
                              />
                              <div className="min-w-0 flex-1">
                                <h4 className="line-clamp-2 font-display text-base font-semibold leading-snug text-slate-950 dark:text-white">
                                  {stats.mostPopularVideo.title}
                                </h4>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300/80">
                                  {stats.mostPopularVideo.author}
                                </p>
                                <p className="mt-3 font-num text-sm font-semibold text-slate-950 dark:text-white tabular">
                                  {formatNumber(stats.mostPopularVideo.views)} views
                                  <span className="mx-2 font-normal text-slate-400">·</span>
                                  {formatClock(stats.mostPopularVideo.durationSeconds)}
                                </p>
                                {popularVideoSafeUrl && (
                                  <a
                                    href={popularVideoSafeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="glass-chip no-print mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-slate-900 dark:text-white"
                                  >
                                    Watch on YouTube
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-1 items-center justify-center rounded-2xl bg-slate-900/[0.04] px-4 py-8 text-center text-sm text-slate-600 dark:bg-white/[0.05] dark:text-slate-300">
                              View counts were unavailable for this playlist.
                            </div>
                          )}
                        </div>

                        <div className="liquid-panel flex flex-col justify-between gap-5 rounded-[32px] p-6 sm:p-7 lg:col-span-5">
                          <div>
                            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                              Runtime range
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300/80">
                              Shortest and longest playable videos
                            </p>
                          </div>

                          <div className="space-y-4">
                            {stats.longestVideo && (
                              <ExtremeRow
                                label="Longest video"
                                title={stats.longestVideo.title}
                                meta={`#${stats.longestVideo.index} · ${formatClock(
                                  stats.longestVideo.durationSeconds
                                )}`}
                                url={stats.longestVideo.url}
                              />
                            )}
                            <div className="h-px bg-slate-900/[0.08] dark:bg-white/[0.10]" />
                            {stats.shortestVideo && (
                              <ExtremeRow
                                label="Shortest video"
                                title={stats.shortestVideo.title}
                                meta={`#${stats.shortestVideo.index} · ${formatClock(
                                  stats.shortestVideo.durationSeconds
                                )}`}
                                url={stats.shortestVideo.url}
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      <Suspense fallback={<DeferredPanelFallback heightClass="h-[340px]" />}>
                        <ChartsPanel
                          videos={selectedVideos}
                          totalDurationSeconds={stats.totalDurationSeconds}
                          speed={speed}
                          accent={activeAccent}
                          secondary={activeSecondary}
                          isDark={isDark}
                          showAll={false}
                        />
                      </Suspense>

                      <div className="no-print flex flex-wrap items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('insights')}
                          className="liquid-pill rounded-full px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                        >
                          View all charts
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('videos')}
                          className="liquid-pill rounded-full px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                        >
                          Browse all {analysis.videos.length} videos
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'speeds' && (
                    <div className="space-y-6">
                      <SpeedLab
                        totalDurationSeconds={stats.totalDurationSeconds}
                        speed={speed}
                        onSpeedChange={setSpeed}
                        accent={activeAccent}
                      />
                      <section className="liquid-panel rounded-[32px] p-6 sm:p-8">
                        <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                          Full speed reference table
                        </h3>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300/80">
                          Click any row to apply that speed everywhere.
                        </p>
                        <div className="mt-5 overflow-x-auto">
                          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-900/[0.08] text-xs font-medium text-slate-600 dark:border-white/[0.10] dark:text-slate-300/80">
                                <th className="pb-3 pl-3">Speed</th>
                                <th className="pb-3 text-right">Total time</th>
                                <th className="pb-3 text-right">Avg / video</th>
                                <th className="pb-3 pr-3 text-right">Time saved vs 1×</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
                              {[0.5, 0.75, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3].map(
                                (s) => {
                                  const dur = stats.totalDurationSeconds / s;
                                  const avg = stats.avgDurationSeconds / s;
                                  const saved = stats.totalDurationSeconds - dur;
                                  const active = Math.abs(speed - s) < 0.01;
                                  return (
                                    <tr
                                      key={s}
                                      onClick={() => setSpeed(s)}
                                      className={`cursor-pointer transition-colors hover:bg-white/40 dark:hover:bg-white/[0.07] ${
                                        active ? 'accent-tint font-semibold' : ''
                                      }`}
                                    >
                                      <td className="rounded-l-xl py-3 pl-3 font-num tabular">
                                        {formatSpeedLabel(s)}
                                      </td>
                                      <td className="py-3 text-right font-num tabular">
                                        {formatDurationCompact(dur)}
                                      </td>
                                      <td className="py-3 text-right font-num tabular text-slate-700 dark:text-slate-300">
                                        {formatDurationCompact(avg)}
                                      </td>
                                      <td className="rounded-r-xl py-3 pr-3 text-right font-num tabular text-slate-700 dark:text-slate-300">
                                        {saved > 1
                                          ? `-${formatDurationCompact(saved)}`
                                          : saved < -1
                                            ? `+${formatDurationCompact(Math.abs(saved))}`
                                            : 'Baseline'}
                                      </td>
                                    </tr>
                                  );
                                }
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  )}

                  {activeTab === 'insights' && (
                    <Suspense fallback={<DeferredPanelFallback heightClass="h-[520px]" />}>
                      <ChartsPanel
                        videos={selectedVideos}
                        totalDurationSeconds={stats.totalDurationSeconds}
                        speed={speed}
                        accent={activeAccent}
                        secondary={activeSecondary}
                        isDark={isDark}
                        showAll
                      />
                    </Suspense>
                  )}

                  {activeTab === 'videos' && (
                    <Suspense fallback={<DeferredPanelFallback heightClass="h-[440px]" />}>
                      <VideoExplorer
                        videos={analysis.videos}
                        excludedIds={excludedIds}
                        onToggleVideo={handleToggleVideo}
                        onIncludeAll={() => setExcludedIds(new Set())}
                        onSelectRange={handleSelectRange}
                        speed={speed}
                        hasViewData={analysis.hasViewData}
                      />
                    </Suspense>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>

        <SiteFooter
          hasAnalysis={Boolean(analysis)}
          onNavigateTab={setActiveTab}
          onOpenLegal={setLegalSection}
        />

        <LegalModal
          section={legalSection}
          onSelectSection={setLegalSection}
          onClose={() => setLegalSection(null)}
          historyCount={history.length}
          onClearHistory={() => {
            persistHistory([]);
            showToast('Cleared saved history');
          }}
        />

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={GLASS_SPRING}
              role="status"
              aria-live="polite"
              className="liquid-nav-capsule fixed bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full px-5 py-2.5 text-center text-sm font-medium text-slate-950 dark:text-white"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

function MetricCard({
  label,
  value,
  subtext,
  accentValue = false,
}: {
  label: string;
  value: string;
  subtext: string;
  accentValue?: boolean;
}) {
  return (
    <div className="liquid-panel liquid-interactive min-w-0 rounded-[28px] p-5 sm:p-6">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-300/80">{label}</p>
      <p
        className={`mt-2.5 font-num text-2xl font-semibold leading-tight tracking-tight tabular sm:text-[27px] ${
          accentValue ? 'accent-text' : 'text-slate-950 dark:text-white'
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-400 tabular">{subtext}</p>
    </div>
  );
}

function ExtremeRow({
  label,
  title,
  meta,
  url,
}: {
  label: string;
  title: string;
  meta: string;
  url: string;
}) {
  const safeUrl = safeYoutubeUrl(url);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300/80">{label}</p>
        <p className="mt-1 line-clamp-1 text-sm font-medium text-slate-950 dark:text-slate-100">
          {title}
        </p>
        <p className="mt-0.5 font-num text-xs text-slate-600 dark:text-slate-400 tabular">
          {meta}
        </p>
      </div>
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${title} on YouTube`}
          className="no-print mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-white/50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

function DeferredPanelFallback({ heightClass }: { heightClass: string }) {
  return (
    <div
      className={`liquid-panel ${heightClass} rounded-[32px] p-6 sm:p-7`}
      aria-busy="true"
      aria-label="Loading section"
    >
      <div className="skeleton-shimmer h-5 w-44 rounded-full" />
      <div className="skeleton-shimmer mt-2.5 h-3.5 w-64 rounded-full" />
      <div className="skeleton-shimmer mt-6 h-[calc(100%-76px)] w-full rounded-2xl" />
    </div>
  );
}
